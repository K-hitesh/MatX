import React, { useState, useEffect, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { motion, AnimatePresence } from 'framer-motion';
import { ShoppingCart, Trash2, Plus, Minus, XCircle, Heart, Tag, Gift, Truck, Clock } from 'lucide-react'; // Added more icons
import axios from 'axios';
import { useCart } from '../context/CartContext.js'; // Adjust path
import { useAuth } from '../context/AuthContext.js'; // Adjust path

const BASE_URL = import.meta.env.VITE_API_BASE || 'http://localhost:7000';

const CartPage = () => {
  const { cartItems, updateCartItemQuantity, removeCartItem, getCartTotalPrice, getCartTotalItems } = useCart();
  const { user, token, loadingAuth } = useAuth();
  const navigate = useNavigate();

  const [loadingCart, setLoadingCart] = useState(true); // Separate loading for cart page
  const [couponCode, setCouponCode] = useState('');
  const [discountAmount, setDiscountAmount] = useState(0);

  // Fetch cart items from backend on component mount or user/token change
  const fetchCartItems = useCallback(async () => {
    if (!user || !token) {
      // If no user/token, assume local cart or empty cart for display purposes
      // In a real app, you'd load local storage cart or keep it empty.
      // For this demo, we'll just set loading to false.
      setLoadingCart(false);
      return;
    }
    setLoadingCart(true);
    try {
      const response = await axios.get(`${BASE_URL}/api/cart`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (response.status === 200) {
        // Assuming useCart context has a way to update its internal cartItems state
        // If not, you'd need to expose a setCartItems or similar method from CartContext
        // For now, we'll rely on the cartItems from context being updated by its internal logic
        // or by the add/remove/update functions.
        // If your CartContext doesn't fetch on mount, you might need to call a context.setCart(response.data.cart) here.
      }
    } catch (error) {
      console.error('Error fetching cart items for page:', error);
      toast.error('Failed to load cart items.');
    } finally {
      setLoadingCart(false);
    }
  }, [user, token]); // Removed setCartItems from dependencies to avoid infinite loop

  useEffect(() => {
    if (!loadingAuth) { // Fetch cart only after auth state is determined
      fetchCartItems();
    }
  }, [user, token, loadingAuth, fetchCartItems]); // Added fetchCartItems to dependencies

  // Handlers for cart actions (now making backend calls via useCart context)
  const handleUpdateQuantity = async (productId, newQuantity) => {
    if (!user || !token) {
      toast.error("Please log in to update your cart.");
      return;
    }
    await updateCartItemQuantity(productId, newQuantity); // Call context method
  };

  const handleRemoveItem = async (productId) => {
    if (!user || !token) {
      toast.error("Please log in to manage your cart.");
      return;
    }
    await removeCartItem(productId); // Call context method
  };

  const handleClearCart = async () => {
    if (!user || !token) {
      toast.error("Please log in to clear your cart.");
      return;
    }
    // Assuming clearCart in context makes API call
    await axios.post(`${BASE_URL}/api/cart/clear`, {}, { headers: { Authorization: `Bearer ${token}` } });
    toast.success("Cart cleared!");
    // Update local cart state or trigger re-fetch if context doesn't auto-update
  };

  const handleSaveForLater = async (item) => {
    if (!user || !token) {
      toast.error("Please log in to save items for later.");
      return;
    }
    try {
      // 1. Add to Wishlist
      const wishlistResponse = await axios.post(`${BASE_URL}/api/wishlist/add/${item.productId._id}`, {}, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (wishlistResponse.status === 200) {
        toast.success(`${item.name} saved for later!`);
        // 2. Remove from Cart
        await removeCartItem(item.productId._id); // Call context function to remove from cart
      } else {
        toast.error(wishlistResponse.data.message || 'Failed to save for later.');
      }
    } catch (error) {
      console.error('Save for later error:', error);
      toast.error('Failed to save for later. Please try again.');
    }
  };

  const handleApplyCoupon = async () => {
    if (!couponCode.trim()) {
      toast.error("Please enter a coupon code.");
      return;
    }
    setLoading(true);
    // Mock API call for coupon application
    setTimeout(() => {
      if (couponCode.toLowerCase() === 'newuser10') {
        const currentSubtotal = cartItems.reduce((sum, item) => sum + item.price * item.quantity, 0);
        setDiscountAmount(currentSubtotal * 0.1); // 10% discount
        toast.success("Coupon 'NEWUSER10' applied! You got 10% off!");
      } else {
        setDiscountAmount(0);
        toast.error("Invalid coupon code.");
      }
      setLoading(false);
    }, 500);
  };

  const subtotal = cartItems.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const shipping = subtotal > 500 ? 0 : 50; // Free shipping over ₹500
  const total = subtotal - discountAmount + shipping;

  const handleCheckout = () => {
    if (!user || !token) {
      toast.error('Please log in to proceed to checkout.');
      navigate('/login'); // Redirect to login page if not authenticated
    } else if (cartItems.length === 0) {
      toast.error('Your cart is empty. Add items before checking out.');
    } else {
      toast.success('Proceeding to checkout! (Simulated)');
      navigate('/checkout'); // Navigate to your actual checkout page
    }
  };

  if (loadingAuth || loadingCart) {
    return (
      <div className="flex justify-center items-center h-screen text-xl text-gray-600 font-inter">
        <motion.div
          animate={{ rotate: 360 }}
          transition={{ repeat: Infinity, duration: 1 }}
          className="text-blue-500 mr-4"
        >
          <ShoppingCart size={48} />
        </motion.div>
        Loading Cart...
      </div>
    );
  }

  if (!user) {
    return (
      <div className="flex flex-col justify-center items-center h-screen text-xl text-gray-700">
        <p className="mb-4">Please log in to view your cart.</p>
        <Link to="/login" className="px-6 py-3 bg-blue-600 text-white rounded-lg shadow-md hover:bg-blue-700">
          Login
        </Link>
      </div>
    );
  }

  return (
    <motion.div initial="hidden" animate="visible" variants={fadeVariants} className="max-w-4xl mx-auto px-4 py-8 font-inter">
      <Toaster />
      <h1 className="text-4xl font-bold text-gray-900 mb-8 text-center">Your Shopping Cart</h1>

      {cartItems.length === 0 ? (
        <motion.div 
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          className="bg-white p-6 rounded-xl shadow-md text-center"
        >
          <p className="text-gray-600 text-lg mb-4">Your cart is empty. Start adding some amazing products!</p>
          <Link to="/products" className="px-6 py-3 bg-blue-600 text-white rounded-xl hover:bg-blue-700 transition font-semibold">
            Start Shopping
          </Link>
        </motion.div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Cart Items List */}
          <div className="lg:col-span-2 space-y-4">
            <AnimatePresence>
              {cartItems.map(item => (
                <motion.div
                  key={item.productId._id} // Use _id from populated product
                  initial={{ opacity: 0, x: -50 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 50 }}
                  transition={{ duration: 0.3 }}
                  className="flex items-center bg-white p-4 rounded-xl shadow-md border border-gray-200"
                >
                  <img src={item.image} alt={item.name} className="w-24 h-24 object-cover rounded-md mr-4" />
                  <div className="flex-1">
                    <Link to={`/products/${item.productId._id}`} className="text-lg font-semibold text-gray-900 hover:underline line-clamp-1">
                      {item.name}
                    </Link>
                    <p className="text-green-700 font-bold text-xl mt-1">₹{(item.price * item.quantity).toFixed(2)}</p>
                    <p className="text-gray-500 text-sm">Unit Price: ₹{item.price.toFixed(2)}</p>
                    <div className="flex items-center mt-3">
                      <button
                        onClick={() => handleUpdateQuantity(item.productId._id, item.quantity - 1)}
                        className="p-1.5 bg-gray-200 text-gray-700 rounded-full hover:bg-gray-300 transition"
                        disabled={item.quantity <= 1}
                      >
                        <Minus size={16} />
                      </button>
                      <span className="mx-3 text-lg font-medium">{item.quantity}</span>
                      <button
                        onClick={() => handleUpdateQuantity(item.productId._id, item.quantity + 1)}
                        className="p-1.5 bg-gray-200 text-gray-700 rounded-full hover:bg-gray-300 transition"
                      >
                        <Plus size={16} />
                      </button>
                      <button
                        onClick={() => handleRemoveItem(item.productId._id)}
                        className="ml-auto p-1.5 text-red-500 hover:text-red-700 transition"
                      >
                        <XCircle size={20} />
                      </button>
                    </div>
                  </div>
                  <button
                    onClick={() => handleSaveForLater(item)}
                    className="ml-4 px-3 py-1 bg-yellow-100 text-yellow-800 rounded-lg text-sm hover:bg-yellow-200 transition"
                  >
                    Save for Later
                  </button>
                </motion.div>
              ))}
            </AnimatePresence>
          </div>

          {/* Cart Summary */}
          <div className="lg:col-span-1 bg-white p-6 rounded-xl shadow-md border border-blue-200 h-fit">
            <h2 className="text-2xl font-bold text-gray-900 mb-4">Order Summary</h2>
            <div className="flex justify-between items-center text-lg text-gray-700 mb-3">
              <span>Subtotal:</span>
              <span className="font-semibold">₹{subtotal.toFixed(2)}</span>
            </div>
            <div className="flex justify-between items-center text-lg text-gray-700 mb-3">
              <span>Shipping:</span>
              <span className="font-semibold">₹{shipping.toFixed(2)}</span>
            </div>
            <div className="flex justify-between items-center text-lg text-gray-700 mb-3">
              <span>Discount:</span>
              <span className="font-semibold text-green-600">− ₹{discountAmount.toFixed(2)}</span>
            </div>
            
            {/* Coupon Input */}
            <div className="flex items-center mt-4 mb-4">
              <input
                type="text"
                placeholder="Enter coupon code"
                value={couponCode}
                onChange={(e) => setCouponCode(e.target.value)}
                className="flex-1 border p-2 rounded-l-lg focus:ring-2 focus:ring-blue-400"
              />
              <button
                onClick={handleApplyCoupon}
                className="px-4 py-2 bg-blue-500 text-white rounded-r-lg hover:bg-blue-600 transition"
                disabled={loading}
              >
                Apply
              </button>
            </div>

            <div className="flex justify-between text-xl font-bold text-green-700 border-t border-gray-300 pt-4 mt-4">
              <span>Grand Total:</span>
              <span>₹{total.toFixed(2)}</span>
            </div>

            <button
              onClick={handleCheckout}
              className="mt-6 w-full px-6 py-3 bg-blue-600 text-white rounded-xl hover:bg-blue-700 transition font-semibold flex items-center justify-center gap-2"
            >
              <ShoppingCart className="w-5 h-5" /> Proceed to Checkout
            </button>
            <button
              onClick={handleClearCart}
              className="mt-3 w-full px-6 py-3 bg-red-500 text-white rounded-xl hover:bg-red-600 transition font-semibold flex items-center justify-center gap-2"
            >
              <Trash2 size={20} /> Clear Cart
            </button>
          </div>
        </div>
      )}
    </motion.div>
  );
};

// This is a placeholder for your actual App component structure.
// This App component is for demonstration purposes only within this single file.
// Your actual App.js/App.tsx should handle routing and context providers.
const App = () => {
  return (
    <Router>
      {/* These providers should actually wrap your entire app in App.js/App.tsx */}
      {/* <CartProvider> */}
      {/* <AuthProvider> */}
          {/* Global Header is rendered here, outside of Routes, so it appears on all pages */}
          {/* <Header /> */}
          <Routes>
            <Route path="/products/:id" element={<ProductDetailPage />} />
            {/* Other routes would go here */}
            <Route path="*" element={<div className="p-8 text-center text-xl font-inter text-red-600">404 - Page Not Found (Demo App)</div>} />
          </Routes>
      {/* </AuthProvider> */}
      {/* </CartProvider> */}
    </Router>
  );
};

export default App;
