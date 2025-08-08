import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Search,
  BadgePercent,
  Heart,
  History,
  MessageSquareText,
  Star,
  BrainCircuit,
  User, // For profile avatar
  ShoppingCart, // For cart quick access
  Package, // For orders summary
  XCircle, // For cancelled orders
  CheckCircle, // For completed orders
  Camera, // For avatar upload icon
  KeyRound // For auth settings icon
} from 'lucide-react';
import CustomerLayout from '../../components/CustomerLayout';
import AddressManager from '../../components/AddressManager'; // Import AddressManager
import axios from 'axios'; // Import axios for API calls

// Custom Modal component (copied for consistency across the app)
const CustomModal: React.FC<{ message: string; onClose: () => void }> = ({ message, onClose }) => {
  return (
    <div className="fixed inset-0 bg-black bg-opacity-75 flex items-center justify-center z-[100]">
      <div className="bg-white p-6 rounded-lg shadow-xl text-center max-w-sm">
        <p className="text-lg font-semibold mb-4 text-gray-800">{message}</p>
        <button
          onClick={onClose}
          className="bg-blue-600 text-white px-5 py-2 rounded-md hover:bg-blue-700 transition duration-200"
        >
          OK
        </button>
      </div>
    </div>
  );
};

interface Product {
  _id: string;
  name: string;
  category: string;
  description: string;
  price: number;
  stock: number;
  image: string;
  rating: number;
  isActive: boolean;
  isDeal: boolean;
  views?: number;
}

interface Order {
  _id: string;
  totalAmount: number;
  status: 'Pending' | 'Processing' | 'Shipped' | 'Delivered' | 'Cancelled';
  createdAt: string;
  products: Array<{
    name: string;
    quantity: number;
  }>;
}

// Define UserProfile interface
interface UserProfile {
  name: string;
  email: string;
  phone: string;
  avatar: string;
  // Add other user fields as needed, e.g., userId
}

// Profile Edit Form Component
interface ProfileEditFormProps {
  userProfile: UserProfile;
  onSave: (updatedProfile: UserProfile) => void;
  onCancel: () => void;
  loading: boolean;
  setModalMessage: (message: string | null) => void;
}

const ProfileEditForm: React.FC<ProfileEditFormProps> = ({ userProfile, onSave, onCancel, loading, setModalMessage }) => {
  const [formData, setFormData] = useState(userProfile);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleAvatarChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      // In a real app, you would upload this file to a server/cloud storage
      // and get a URL back. For now, we'll use a placeholder or read as Data URL.
      const file = e.target.files[0];
      const reader = new FileReader();
      reader.onloadend = () => {
        setFormData(prev => ({ ...prev, avatar: reader.result as string }));
        setModalMessage('Avatar updated locally. Remember to implement server upload!');
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave(formData);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="flex items-center space-x-4">
        <div className="relative">
          <img src={formData.avatar} alt="Profile Avatar" className="w-24 h-24 rounded-full object-cover border-2 border-blue-400" />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="absolute bottom-0 right-0 bg-blue-600 p-2 rounded-full text-white shadow-md hover:bg-blue-700 transition"
            title="Change Avatar"
          >
            <Camera className="w-4 h-4" />
          </button>
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleAvatarChange}
            className="hidden"
            accept="image/*"
          />
        </div>
        <div>
          <label htmlFor="name" className="block text-sm font-medium text-gray-700">Name</label>
          <input
            type="text"
            id="name"
            name="name"
            value={formData.name}
            onChange={handleInputChange}
            className="mt-1 block w-full p-2 border border-gray-300 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500"
            required
          />
        </div>
      </div>
      <div>
        <label htmlFor="email" className="block text-sm font-medium text-gray-700">Email</label>
        <input
          type="email"
          id="email"
          name="email"
          value={formData.email}
          onChange={handleInputChange}
          className="mt-1 block w-full p-2 border border-gray-300 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500"
          required
        />
      </div>
      <div>
        <label htmlFor="phone" className="block text-sm font-medium text-gray-700">Phone</label>
        <input
          type="tel"
          id="phone"
          name="phone"
          value={formData.phone}
          onChange={handleInputChange}
          className="mt-1 block w-full p-2 border border-gray-300 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500"
          required
        />
      </div>
      <div className="flex justify-end space-x-3 mt-6">
        <button
          type="button"
          onClick={onCancel}
          className="px-5 py-2 bg-gray-200 text-gray-800 rounded-md hover:bg-gray-300 transition"
        >
          Cancel
        </button>
        <button
          type="submit"
          className="px-5 py-2 bg-blue-600 text-white rounded-md shadow-md hover:bg-blue-700 transition"
          disabled={loading}
        >
          {loading ? 'Saving...' : 'Save Changes'}
        </button>
      </div>
    </form>
  );
};


const CustomerDashboard = () => {
  // Placeholder userId - in a real app, this would come from your authentication context
  const userId = 'test-user-id-123';
  const [products, setProducts] = useState<Product[]>([]);
  const [filteredProducts, setFilteredProducts] = useState<Product[]>([]);
  const [trendingProducts, setTrendingProducts] = useState<Product[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('dashboard');
  const [modalMessage, setModalMessage] = useState<string | null>(null);

  // New states for dashboard summary
  const [totalOrders, setTotalOrders] = useState(0);
  const [ongoingOrders, setOngoingOrders] = useState(0);
  const [cancelledOrders, setCancelledOrders] = useState(0);
  const [recentOrders, setRecentOrders] = useState<Order[]>([]);
  const [wishlistCount, setWishlistCount] = useState(0);

  // User Profile State
  const [userProfile, setUserProfile] = useState<UserProfile>({
    name: 'John Doe',
    email: 'john.doe@example.com',
    phone: '123-456-7890',
    avatar: 'https://placehold.co/80x80/E0E0E0/333333?text=JD', // Placeholder avatar
  });
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [profileLoading, setProfileLoading] = useState(false);


  // Fetch user profile data
  const fetchUserProfile = useCallback(async () => {
    setProfileLoading(true);
    try {
      // Replace with your actual API endpoint to fetch user profile
      const res = await axios.get(`http://localhost:7000/api/users/profile/${userId}`, {
        headers: { Authorization: `Bearer YOUR_AUTH_TOKEN` },
      });
      setUserProfile(res.data); // Assuming res.data matches UserProfile interface
    } catch (error) {
      console.error('Error fetching user profile:', error);
      setModalMessage('Failed to load profile data.');
    } finally {
      setProfileLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    fetchUserProfile();
  }, [fetchUserProfile]);


  // Update user profile data
  const updateUserProfile = useCallback(async (updatedProfile: UserProfile) => {
    setProfileLoading(true);
    try {
      // Replace with your actual API endpoint to update user profile
      await axios.put(`http://localhost:7000/api/users/profile/${userId}`, updatedProfile, {
        headers: { Authorization: `Bearer YOUR_AUTH_TOKEN` },
      });
      setUserProfile(updatedProfile);
      setIsEditingProfile(false);
      setModalMessage('Profile updated successfully!');
    } catch (error) {
      console.error('Error updating user profile:', error);
      setModalMessage('Failed to update profile. Please try again.');
    } finally {
      setProfileLoading(false);
    }
  }, [userId]);


  // Fetch products (for recommendations)
  useEffect(() => {
    const fetchProducts = async () => {
      try {
        const res = await fetch('http://localhost:7000/api/products'); // Assuming your product API is on 7000
        const data = await res.json();
        setProducts(data);
        setFilteredProducts(data); // Initialize filtered products
        setTrendingProducts(data.sort((a: Product, b: Product) => b.rating - a.rating).slice(0, 6));
      } catch (error) {
        console.error('Error fetching products:', error);
        setModalMessage('Failed to load product recommendations.');
      } finally {
        setLoading(false);
      }
    };
    fetchProducts();
  }, []);

  // Filter products based on search term
  useEffect(() => {
    const filterProducts = () => {
      const filtered = products.filter(p =>
        p.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        p.description.toLowerCase().includes(searchTerm.toLowerCase())
      );
      setFilteredProducts(filtered);
    };
    filterProducts();
  }, [products, searchTerm]);

  // Fetch recently viewed products from localStorage
  useEffect(() => {
    const recentIds = JSON.parse(localStorage.getItem('recentlyViewed') || '[]');
    const recent = products.filter(p => recentIds.includes(p._id));
    setRecentlyViewed(recent);
  }, [products]);

  // Fetch dashboard summary data (orders, wishlist count)
  useEffect(() => {
    const fetchDashboardSummary = async () => {
      try {
        // Fetch orders summary
        const ordersRes = await fetch(`http://localhost:7000/api/orders?userId=${userId}`, {
          headers: { Authorization: `Bearer YOUR_AUTH_TOKEN` }, // Replace with actual token
        });
        const ordersData = await ordersRes.json();
        const allOrders: Order[] = ordersData.orders || []; // Assuming ordersData.orders is the array
        setTotalOrders(allOrders.length);
        setOngoingOrders(allOrders.filter((o: Order) => ['Pending', 'Processing', 'Shipped'].includes(o.status)).length);
        setCancelledOrders(allOrders.filter((o: Order) => o.status === 'Cancelled').length);
        setRecentOrders(allOrders.slice(0, 5)); // Get last 5 orders

        // Fetch wishlist count (conceptual API)
        const wishlistRes = await fetch(`http://localhost:7000/api/wishlist/count?userId=${userId}`, {
          headers: { Authorization: `Bearer YOUR_AUTH_TOKEN` }, // Replace with actual token
        });
        const wishlistData = await wishlistRes.json();
        setWishlistCount(wishlistData.count || 0);

      } catch (error) {
        console.error('Error fetching dashboard summary:', error);
        setModalMessage('Failed to load dashboard summary.');
      }
    };

    if (userId) {
      fetchDashboardSummary();
    }
  }, [userId]);


  if (loading) {
    return (
      <CustomerLayout>
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-blue-600"></div>
        </div>
      </CustomerLayout>
    );
  }

  return (
    <CustomerLayout>
      <div className="space-y-8 p-4 sm:p-6 lg:p-8">
        {/* Hero Section */}
        <div className="bg-gradient-to-r from-blue-600 to-indigo-600 rounded-xl p-6 sm:p-8 text-white">
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8 }}>
            <h1 className="text-2xl sm:text-3xl font-bold mb-2">Welcome, {userProfile.name.split(' ')[0]}!</h1>
            <p className="mb-6 text-indigo-100 text-sm sm:text-base">Explore top-rated products and exclusive deals tailored for you.</p>
            <div className="relative max-w-md">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
              <input
                type="text"
                placeholder="Search for products..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-4 py-2 sm:py-3 rounded-lg text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-300"
              />
            </div>
          </motion.div>
        </div>

        {/* Dashboard Tabs */}
        <div className="flex border-b border-gray-200 mb-8 overflow-x-auto">
          <button
            className={`px-4 py-2 text-sm sm:text-base font-medium ${activeTab === 'dashboard' ? 'border-b-2 border-blue-600 text-blue-600' : 'text-gray-600 hover:text-gray-900'}`}
            onClick={() => setActiveTab('dashboard')}
          >
            Dashboard
          </button>
          <button
            className={`px-4 py-2 text-sm sm:text-base font-medium ${activeTab === 'profile' ? 'border-b-2 border-blue-600 text-blue-600' : 'text-gray-600 hover:text-gray-900'}`}
            onClick={() => setActiveTab('profile')}
          >
            Profile
          </button>
          <button
            className={`px-4 py-2 text-sm sm:text-base font-medium ${activeTab === 'orders' ? 'border-b-2 border-blue-600 text-blue-600' : 'text-gray-600 hover:text-gray-900'}`}
            onClick={() => setActiveTab('orders')}
          >
            My Orders
          </button>
          <button
            className={`px-4 py-2 text-sm sm:text-base font-medium ${activeTab === 'addresses' ? 'border-b-2 border-blue-600 text-blue-600' : 'text-gray-600 hover:text-gray-900'}`}
            onClick={() => setActiveTab('addresses')}
          >
            Address Book
          </button>
          <button
            className={`px-4 py-2 text-sm sm:text-base font-medium ${activeTab === 'auth-settings' ? 'border-b-2 border-blue-600 text-blue-600' : 'text-gray-600 hover:text-gray-900'}`}
            onClick={() => setActiveTab('auth-settings')}
          >
            Auth Settings
          </button>
        </div>

        {/* Tab Content */}
        {activeTab === 'dashboard' && (
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }} className="space-y-8">
            {/* Quick Access */}
            <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4 text-center">
              <Link to="/profile/orders" className="p-4 bg-white rounded-xl shadow hover:shadow-md transition">
                <History className="mx-auto mb-2 text-blue-600 w-6 h-6" />
                <p className="text-sm font-semibold">My Orders</p>
              </Link>
              <Link to="/wishlist" className="p-4 bg-white rounded-xl shadow hover:shadow-md transition">
                <Heart className="mx-auto mb-2 text-pink-500 w-6 h-6" />
                <p className="text-sm font-semibold">Wishlist ({wishlistCount})</p>
              </Link>
              <Link to="/offers" className="p-4 bg-white rounded-xl shadow hover:shadow-md transition">
                <BadgePercent className="mx-auto mb-2 text-green-600 w-6 h-6" />
                <p className="text-sm font-semibold">Offers</p>
              </Link>
              <Link to="/support" className="p-4 bg-white rounded-xl shadow hover:shadow-md transition">
                <MessageSquareText className="mx-auto mb-2 text-yellow-600 w-6 h-6" />
                <p className="text-sm font-semibold">Support</p>
              </Link>
              <Link to="/measure" className="p-4 bg-white rounded-xl shadow hover:shadow-md transition">
                <Star className="mx-auto mb-2 text-purple-600 w-6 h-6" />
                <p className="text-sm font-semibold">Measure in AR</p>
              </Link>
              <Link to="/context-suggest" className="p-4 bg-white rounded-xl shadow hover:shadow-md transition">
                <BrainCircuit className="mx-auto mb-2 text-purple-600 w-6 h-6" />
                <p className="text-sm font-semibold">Smart AR Suggest</p>
              </Link>
            </div>

            {/* Order Summary Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div className="bg-white rounded-xl shadow p-5 flex items-center space-x-4">
                <div className="p-3 bg-blue-100 rounded-full">
                  <Package className="w-6 h-6 text-blue-600" />
                </div>
                <div>
                  <p className="text-sm text-gray-500">Total Orders</p>
                  <p className="text-2xl font-bold text-gray-900">{totalOrders}</p>
                </div>
              </div>
              <div className="bg-white rounded-xl shadow p-5 flex items-center space-x-4">
                <div className="p-3 bg-yellow-100 rounded-full">
                  <History className="w-6 h-6 text-yellow-600" />
                </div>
                <div>
                  <p className="text-sm text-gray-500">Ongoing Orders</p>
                  <p className="text-2xl font-bold text-gray-900">{ongoingOrders}</p>
                </div>
              </div>
              <div className="bg-white rounded-xl shadow p-5 flex items-center space-x-4">
                <div className="p-3 bg-red-100 rounded-full">
                  <XCircle className="w-6 h-6 text-red-600" />
                </div>
                <div>
                  <p className="text-sm text-gray-500">Cancelled Orders</p>
                  <p className="text-2xl font-bold text-gray-900">{cancelledOrders}</p>
                </div>
              </div>
            </div>

            {/* Recent Orders Preview */}
            <div className="bg-white rounded-xl shadow p-6">
              <h2 className="text-2xl font-bold text-gray-900 mb-4">Recent Orders</h2>
              {recentOrders.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-gray-200">
                    <thead className="bg-gray-50">
                      <tr>
                        <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Order ID
                        </th>
                        <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Date
                        </th>
                        <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Total
                        </th>
                        <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Status
                        </th>
                        <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Items
                        </th>
                      </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-200">
                      {recentOrders.map(order => (
                        <tr key={order._id}>
                          <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">{order._id.substring(0, 8)}...</td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{new Date(order.createdAt).toLocaleDateString()}</td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">₹{order.totalAmount.toFixed(2)}</td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm">
                            <span className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${
                              order.status === 'Delivered' ? 'bg-green-100 text-green-800' :
                              order.status === 'Cancelled' ? 'bg-red-100 text-red-800' :
                              'bg-yellow-100 text-yellow-800'
                            }`}>
                              {order.status}
                            </span>
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                            {order.products.map(p => `${p.name} (x${p.quantity})`).join(', ')}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="text-gray-500 text-center py-4">No recent orders found.</p>
              )}
              <div className="text-center mt-6">
                <Link to="/profile/orders" className="text-blue-600 hover:underline font-semibold">View All Orders</Link>
              </div>
            </div>

            {/* Smart Recommendations */}
            <div className="space-y-4">
              <h2 className="text-2xl font-bold text-gray-900">🧠 Smart Recommendations</h2>
              <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
                {filteredProducts.length > 0 ? (
                  filteredProducts.map((product, index) => (
                    <motion.div
                      key={product._id}
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.5, delay: index * 0.05 }} // Reduced delay for faster animation
                      className="bg-white rounded-xl shadow-lg overflow-hidden hover:shadow-xl transition-shadow"
                    >
                      <img src={product.image} alt={product.name} className="w-full h-48 object-cover" />
                      <div className="p-5">
                        <div className="flex items-center justify-between mb-1">
                          <h3 className="text-lg font-semibold text-gray-900 truncate">{product.name}</h3>
                          <div className="flex items-center">
                            <Star className="w-4 h-4 text-yellow-400 fill-current" />
                            <span className="ml-1 text-sm text-gray-600">{product.rating}</span>
                          </div>
                        </div>
                        <p className="text-gray-500 text-sm mb-3 line-clamp-2">{product.description}</p>
                        <div className="flex items-center justify-between mb-3">
                          <div className="text-lg font-bold text-blue-600">₹{product.price}</div>
                          {product.isDeal && (
                            <span className="text-xs bg-red-100 text-red-600 px-2 py-0.5 rounded-full">Deal</span>
                          )}
                        </div>
                        <Link
                          to={`/products/${product._id}`}
                          className="block w-full text-center bg-blue-600 text-white py-2 rounded-lg font-semibold hover:bg-blue-700 transition"
                        >
                          View Details
                        </Link>
                      </div>
                    </motion.div>
                  ))
                ) : (
                  <p className="text-gray-500 text-center col-span-full py-10">No recommendations found matching your search.</p>
                )}
              </div>
            </div>
          </motion.div>
        )}

        {activeTab === 'profile' && (
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }} className="bg-white rounded-xl shadow p-6 space-y-6">
            <h2 className="text-2xl font-bold text-gray-900 mb-4">Your Profile</h2>
            {isEditingProfile ? (
              <ProfileEditForm
                userProfile={userProfile}
                onSave={updateUserProfile}
                onCancel={() => setIsEditingProfile(false)}
                loading={profileLoading}
                setModalMessage={setModalMessage}
              />
            ) : (
              <div className="space-y-4">
                <div className="flex items-center space-x-6">
                  <img src={userProfile.avatar} alt="Profile Avatar" className="w-24 h-24 rounded-full object-cover border-2 border-blue-400" />
                  <div>
                    <p className="text-xl font-semibold text-gray-900">{userProfile.name}</p>
                    <p className="text-gray-600">{userProfile.email}</p>
                    <p className="text-gray-600">{userProfile.phone}</p>
                    <button
                      onClick={() => setIsEditingProfile(true)}
                      className="mt-3 px-4 py-2 bg-blue-600 text-white rounded-md text-sm hover:bg-blue-700 transition"
                    >
                      Edit Profile
                    </button>
                  </div>
                </div>
                {/* Additional profile details can go here */}
              </div>
            )}
          </motion.div>
        )}

        {activeTab === 'orders' && (
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }} className="bg-white rounded-xl shadow p-6">
            <h2 className="text-2xl font-bold text-gray-900 mb-4">All Your Orders</h2>
            {/* This section would ideally fetch all orders with pagination/filters */}
            {recentOrders.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-gray-200">
                    <thead className="bg-gray-50">
                      <tr>
                        <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Order ID
                        </th>
                        <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Date
                        </th>
                        <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Total
                        </th>
                        <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Status
                        </th>
                        <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Items
                        </th>
                        <th scope="col" className="relative px-6 py-3">
                          <span className="sr-only">Actions</span>
                        </th>
                      </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-200">
                      {recentOrders.map(order => (
                        <tr key={order._id}>
                          <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">{order._id.substring(0, 8)}...</td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{new Date(order.createdAt).toLocaleDateString()}</td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">₹{order.totalAmount.toFixed(2)}</td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm">
                            <span className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${
                              order.status === 'Delivered' ? 'bg-green-100 text-green-800' :
                              order.status === 'Cancelled' ? 'bg-red-100 text-red-800' :
                              'bg-yellow-100 text-yellow-800'
                            }`}>
                              {order.status}
                            </span>
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                            {order.products.map(p => `${p.name} (x${p.quantity})`).join(', ')}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                            <Link to={`/profile/orders/${order._id}`} className="text-blue-600 hover:text-blue-900">View</Link>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="text-gray-500 text-center py-4">You haven't placed any orders yet.</p>
              )}
            <div className="text-center mt-6">
              <Link to="/products" className="text-blue-600 hover:underline font-semibold">Start Shopping</Link>
            </div>
          </motion.div>
        )}

        {activeTab === 'addresses' && (
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}>
            <AddressManager enableManagement={true} />
          </motion.div>
        )}

        {activeTab === 'auth-settings' && (
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }} className="bg-white rounded-xl shadow p-6 space-y-6">
            <h2 className="text-2xl font-bold text-gray-900 mb-4">Authentication Settings</h2>
            <div className="space-y-4">
              <p className="text-gray-700">Manage your password and security settings here.</p>
              <button
                onClick={() => setModalMessage('Password change functionality coming soon!')}
                className="px-4 py-2 bg-purple-600 text-white rounded-md text-sm hover:bg-purple-700 transition flex items-center"
              >
                <KeyRound className="w-4 h-4 mr-2" /> Change Password
              </button>
              {/* Add more auth settings like 2FA, linked accounts etc. */}
            </div>
          </motion.div>
        )}
      </div>

      {/* Custom Alert Modal */}
      {modalMessage && <CustomModal message={modalMessage} onClose={() => setModalMessage(null)} />}
    </CustomerLayout>
  );
};

export default CustomerDashboard;
