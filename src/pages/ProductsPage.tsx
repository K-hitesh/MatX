import React, { useEffect, useState, useCallback } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
// FIX: Import Star and Camera from lucide-react
import { ShoppingCart, Heart, Search, Filter, ChevronDown, CheckCircle, XCircle, Star, Camera } from 'lucide-react';
import axios from 'axios';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext.js'; // Adjust path if needed
import RoomFilterBar from '../components/RoomFilterBar.js'; // adjust path if needed
import RoomViewer from '../components/RoomViewer.js'; // adjust path if needed

const BASE_URL = import.meta.env.VITE_API_BASE || 'http://localhost:7000';

// --- START: Basic Type Definitions for Frontend ---
// These should ideally come from shared types if you have a common types directory
// or from your backend's API response types.
interface IProductImage {
  url: string;
  alt?: string;
  isPrimary?: boolean;
}

interface IProductSpecifications {
  brand?: string;
  material?: string;
  // Add other specs if needed
}

interface Product {
  _id: string;
  name: string;
  price: number;
  images?: IProductImage[];
  specifications?: IProductSpecifications;
  // Add other product properties that your component might use
}

interface CartItem {
  productId: string;
  quantity: number;
  name: string;
  priceAtTimeOfAddition: number;
  image?: string;
}
// --- END: Basic Type Definitions ---


const ProductsPage = () => {
  const { user, token, loadingAuth } = useAuth(); // Get user and token from AuthContext
  const [products, setProducts] = useState<Product[]>([]); // FIX: Type products state
  const [searchParams, setSearchParams] = useSearchParams();
  const [loading, setLoading] = useState(true);
  const [userWishlist, setUserWishlist] = useState<string[]>([]); // State to hold user's wishlist IDs (array of strings)
  const [userCartItems, setUserCartItems] = useState<string[]>([]); // State to hold user's cart item IDs (array of strings)

  // Animation variants
  const containerVariants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: {
        staggerChildren: 0.05,
      },
    },
  };

  const itemVariants = {
    hidden: { opacity: 0, y: 20 },
    visible: { opacity: 1, y: 0 },
  };

  const buttonVariants = {
    hover: { scale: 1.05, boxShadow: "0px 4px 10px rgba(0,0,0,0.2)" },
    tap: { scale: 0.95 }
  };

  // Fetch Products
  const fetchProducts = useCallback(async () => {
    setLoading(true);
    try {
      const query = searchParams.toString();
      const res = await axios.get(`${BASE_URL}/api/products?${query}`);
      setProducts(res.data.products || []);
    } catch (err) {
      console.error("Error fetching products:", err);
      toast.error("Failed to load products.");
    } finally {
      setLoading(false);
    }
  }, [searchParams]);

  // Fetch User's Wishlist and Cart (for UI state)
  const fetchUserLists = useCallback(async () => {
    if (!user || !token) {
      setUserWishlist([]);
      setUserCartItems([]);
      return;
    }
    try {
      // Fetch Wishlist
      const wishlistRes = await axios.get(`${BASE_URL}/api/wishlist`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (wishlistRes.status === 200) {
        // Assuming wishlist items have a _id property
        setUserWishlist(wishlistRes.data.wishlist.map((item: { _id: string }) => item._id));
      }

      // Fetch Cart
      const cartRes = await axios.get(`${BASE_URL}/api/cart`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (cartRes.status === 200) {
        // Assuming cart items have a productId object with an _id property
        setUserCartItems(cartRes.data.cart.map((item: { productId: { _id: string } }) => item.productId._id));
      }

    } catch (error) {
      console.error("Error fetching user lists:", error);
      setUserWishlist([]);
      setUserCartItems([]);
    }
  }, [user, token]);

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  useEffect(() => {
    if (!loadingAuth) { // Only fetch user lists once auth state is determined
      fetchUserLists();
    }
  }, [loadingAuth, fetchUserLists]);


  const handleFilter = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const query: Record<string, string> = { // FIX: Type query object
      search: form.search.value,
      minPrice: form.minPrice.value,
      maxPrice: form.maxPrice.value,
      brand: form.brand.value,
      material: form.material.value,
    };

    const roomType = searchParams.get('roomType'); // retain selected room
    if (roomType) query.roomType = roomType;

    setSearchParams(query);
  };

  const handleRoomSelect = (room: string) => {
    const updated = new URLSearchParams(searchParams);
    if (room) updated.set('roomType', room);
    else updated.delete('roomType');
    setSearchParams(updated);
  };

  const handleAddToCart = async (product: Product) => { // FIX: Type product parameter
    if (!user || !token) {
      toast.error("Please log in to add items to your cart.");
      return;
    }
    try {
      const response = await axios.post(
        `${BASE_URL}/api/cart/add`,
        { productId: product._id, quantity: 1, name: product.name, priceAtTimeOfAddition: product.price, image: product.images?.[0]?.url },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (response.status === 200) {
        toast.success(`${product.name} added to cart!`);
        setUserCartItems(prev => [...prev, product._id]); // Optimistically update cart state
      } else {
        toast.error(response.data.message || 'Failed to add to cart.');
      }
    } catch (error) {
      console.error('Add to cart error:', error);
      toast.error('Failed to add to cart. Please try again.');
    }
  };

  const handleAddToWishlist = async (product: Product) => { // FIX: Type product parameter
    if (!user || !token) {
      toast.error("Please log in to add items to your wishlist.");
      return;
    }
    try {
      const response = await axios.post(
        `${BASE_URL}/api/wishlist/add/${product._id}`,
        {},
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (response.status === 200) {
        toast.success(`${product.name} added to wishlist!`);
        setUserWishlist(prev => [...prev, product._id]); // Optimistically update wishlist state
      } else {
        toast.error(response.data.message || 'Failed to add to wishlist.');
      }
    } catch (error) {
      console.error('Add to wishlist error:', error);
      toast.error('Failed to add to wishlist. Please try again.');
    }
  };

  const handleRemoveFromWishlist = async (productId: string) => { // FIX: Type productId parameter
    if (!user || !token) {
      toast.error("Please log in to manage your wishlist.");
      return;
    }
    try {
      const response = await axios.delete(`${BASE_URL}/api/wishlist/remove/${productId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (response.status === 200) {
        toast.success(response.data.message || 'Item removed from wishlist!');
        setUserWishlist(prev => prev.filter(id => id !== productId)); // Optimistically update wishlist state
      } else {
        toast.error(response.data.message || 'Failed to remove from wishlist.');
      (toast as any).info("Simulated AI Furniture Detection: No prominent furniture detected.");
      }
    } catch (error) {
      console.error('Remove from wishlist error:', error);
      toast.error('Failed to remove from wishlist. Please try again.');
    }
  };


  return (
    <div className="max-w-7xl mx-auto px-4 py-10">
      <motion.h1
        className="text-4xl font-bold mb-6 text-gray-800"
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
      >
        Explore Products
      </motion.h1>

      {/* 🏠 Room Filter Bar */}
      <RoomFilterBar
        selectedRoom={searchParams.get('roomType') || ''}
        onSelectRoom={handleRoomSelect}
      />

      {/* 🛋️ Virtual Room Viewer */}
      {searchParams.get('roomType') && products.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3, duration: 0.5 }}
          className="mb-10 p-6 bg-white rounded-xl shadow-lg"
        >
          <h2 className="text-xl font-bold mb-4 text-gray-800 flex items-center">
            <Camera size={24} className="mr-2 text-blue-500" /> Virtual {searchParams.get('roomType')} View
          </h2>
          <RoomViewer room={searchParams.get('roomType') || ''} products={products.slice(0, 5)} />
          <p className="text-sm text-gray-600 mt-4 text-center">
            (Showing first 5 products in a virtual room. Click a product to see details.)
          </p>
        </motion.div>
      )}

      {/* 🔍 Filters Form */}
      <motion.form
        onSubmit={handleFilter}
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.5, duration: 0.5 }}
        className="grid grid-cols-1 md:grid-cols-5 gap-4 mb-8 p-6 bg-white rounded-xl shadow-lg"
      >
        <input name="search" placeholder="Search products..." className="border p-2 rounded-lg focus:ring-2 focus:ring-blue-400" />
        <input name="minPrice" type="number" placeholder="Min Price ₹" className="border p-2 rounded-lg focus:ring-2 focus:ring-blue-400" />
        <input name="maxPrice" type="number" placeholder="Max Price ₹" className="border p-2 rounded-lg focus:ring-2 focus:ring-blue-400" />
        <input name="brand" placeholder="Brand" className="border p-2 rounded-lg focus:ring-2 focus:ring-blue-400" />
        <input name="material" placeholder="Material" className="border p-2 rounded-lg focus:ring-2 focus:ring-blue-400" />
        <motion.button
          type="submit"
          className="bg-purple-600 text-white px-4 py-2 rounded-lg hover:bg-purple-700 transition-all col-span-full md:col-span-1"
          variants={buttonVariants}
          whileHover="hover"
          whileTap="tap"
        >
          <Search size={18} className="inline-block mr-2" /> Apply Filters
        </motion.button>
      </motion.form>

      {loading ? (
        <div className="flex justify-center items-center h-48">
          <motion.div
            animate={{ rotate: 360 }}
            transition={{ repeat: Infinity, duration: 1 }}
            className="text-blue-500"
          >
            <Star size={48} /> {/* FIX: Star is now imported */}
          </motion.div>
          <p className="ml-4 text-lg text-gray-600">Loading Products...</p>
        </div>
      ) : products.length === 0 ? (
        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="text-gray-500 text-center text-lg mt-10"
        >
          No products found matching your criteria.
        </motion.p>
      ) : (
        <motion.div
          variants={containerVariants}
          initial="hidden"
          animate="visible"
          className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6"
        >
          {products.map((product: Product) => ( // FIX: Type product in map
            <motion.div
              key={product._id}
              variants={itemVariants}
              className="bg-white shadow-lg rounded-xl p-4 hover:shadow-xl transition-all duration-300 transform hover:-translate-y-1"
            >
              <Link to={`/products/${product._id}`} className="block">
                <img
                  src={product.images?.[0]?.url || 'https://placehold.co/400x300/E0E0E0/333333?text=No Image'}
                  alt={product.name}
                  className="h-40 w-full object-contain mb-4 rounded-md"
                />
                <h2 className="text-lg font-semibold text-gray-800 truncate mb-1">{product.name}</h2>
                <p className="text-gray-600 text-sm mb-2">{product.specifications?.brand || 'Brand: N/A'}</p>
                <p className="text-purple-600 font-bold text-xl mt-2">₹{product.price}</p>
              </Link>
              <div className="mt-4 flex justify-between gap-2">
                <motion.button
                  onClick={() => handleAddToCart(product)}
                  className="flex-1 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition-all flex items-center justify-center text-sm"
                  variants={buttonVariants}
                  whileHover="hover"
                  whileTap="tap"
                >
                  <ShoppingCart size={16} className="mr-2" /> Add to Cart
                </motion.button>
                {userWishlist.includes(product._id) ? (
                  <motion.button
                    onClick={() => handleRemoveFromWishlist(product._id)}
                    className="flex-1 bg-pink-200 text-pink-700 px-4 py-2 rounded-lg hover:bg-pink-300 transition-all flex items-center justify-center text-sm"
                    variants={buttonVariants}
                    whileHover="hover"
                    whileTap="tap"
                  >
                    <Heart size={16} className="mr-2 fill-current" /> Wishlisted
                  </motion.button>
                ) : (
                  <motion.button
                    onClick={() => handleAddToWishlist(product)}
                    className="flex-1 bg-gray-200 text-gray-700 px-4 py-2 rounded-lg hover:bg-gray-300 transition-all flex items-center justify-center text-sm"
                    variants={buttonVariants}
                    whileHover="hover"
                    whileTap="tap"
                  >
                    <Heart size={16} className="mr-2" /> Wishlist
                  </motion.button>
                )}
              </div>
              <Link
                to={`/ar-viewer/${product._id}`}
                className="mt-2 block bg-green-500 text-white px-4 py-2 rounded-lg hover:bg-green-600 transition-all text-center text-sm"
              >
                Try in AR
              </Link>
            </motion.div>
          ))}
        </motion.div>
      )}
    </div>
  );
};

export default ProductsPage;