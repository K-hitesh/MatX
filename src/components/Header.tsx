import React, { useState, useRef, useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import {
  Search,
  ShoppingCart,
  User,
  Menu,
  X,
  Camera,
  Package,
  Sun,
  Moon,
  Bell,
  Heart,
  Mic,
  LocateFixed,
  MessageCircle,
  Share2,
  LayoutGrid,
  Clock,
  Wallet,
  BadgeCheck,
  Smartphone,
} from 'lucide-react';
import { motion } from 'framer-motion';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';

const Header = () => {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [darkMode, setDarkMode] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const dropdownRef = useRef(null);
  const { user, logout, token } = useAuth();
  const { cartItems } = useCart();
  const cartCount = cartItems.reduce((total, item) => total + item.quantity, 0);

  const handleSearch = (e) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      navigate(`/search?q=${encodeURIComponent(searchQuery)}`);
      setSearchQuery('');
      setIsMobileMenuOpen(false);
    }
  };

  const handleLogout = () => {
    logout();
    setDropdownOpen(false);
    navigate('/login');
  };

  const toggleTheme = () => {
    setDarkMode(!darkMode);
    document.documentElement.classList.toggle('dark', !darkMode);
  };

  const breadcrumbs = location.pathname
    .split('/')
    .filter((x) => x)
    .map((crumb, i, arr) => (
      <span key={i}>
        <Link
          to={`/${arr.slice(0, i + 1).join('/')}`}
          className="text-gray-500 hover:underline text-sm"
        >
          {crumb.replace(/-/g, ' ')}
        </Link>
        {i < arr.length - 1 && <span className="mx-2">/</span>}
      </span>
    ));

  useEffect(() => {
    function handleClickOutside(event) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setDropdownOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    const checkTokenExpiry = () => {
      if (!token) return;
      try {
        const payload = JSON.parse(atob(token.split('.')[1]));
        const exp = payload.exp * 1000;
        if (Date.now() > exp) {
          logout();
          navigate('/login');
        }
      } catch (e) {
        logout();
        navigate('/login');
      }
    };
    checkTokenExpiry();
  }, [token, logout, navigate]);

  return (
    <header className="bg-white shadow-lg border-b sticky top-0 z-50 dark:bg-gray-900">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          <Link to="/" className="flex items-center space-x-2">
            <div className="bg-blue-600 p-2 rounded-lg">
              <Package className="w-6 h-6 text-white" />
            </div>
            <span className="text-2xl font-bold text-gray-900 dark:text-white">BuildMart</span>
          </Link>

          <div className="hidden md:flex flex-1 max-w-xl mx-8">
            <form onSubmit={handleSearch} className="w-full relative">
              <input
                type="text"
                placeholder="Search for building materials..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-4 pr-16 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <button type="submit" className="absolute top-1 right-1 bg-blue-600 p-2 rounded text-white">
                <Search className="w-5 h-5" />
              </button>
              <button type="button" className="absolute top-1 right-10 bg-gray-200 p-2 rounded">
                <Mic className="w-4 h-4" />
              </button>
            </form>
          </div>

          <nav className="hidden md:flex items-center space-x-6">
            <Link to="/products" className="text-gray-700 hover:text-blue-600 font-medium">Products</Link>
            <Link to="/offers" className="text-gray-700 hover:text-blue-600 font-medium">Offers</Link>
            <Link to="/wishlist" className="text-gray-700 hover:text-blue-600 font-medium">Wishlist</Link>
            <Link to="/compare" className="text-gray-700 hover:text-blue-600 font-medium">Compare</Link>
            <Link to="/room-memory" className="text-blue-600 hover:underline text-sm">My Room Memories</Link>
            <button onClick={toggleTheme} className="text-gray-700 hover:text-blue-600">
              {darkMode ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
            </button>
            <Link to="/notifications" className="text-gray-700 hover:text-blue-600 relative">
              <Bell className="w-5 h-5" />
              <span className="absolute -top-1 -right-1 bg-red-500 text-white text-xs rounded-full w-4 h-4 flex items-center justify-center">!</span>
            </Link>
            <Link to="/cart" className="relative text-gray-700 hover:text-blue-600">
              <ShoppingCart className="w-6 h-6" />
              {cartCount > 0 && (
                <span className="absolute -top-1 -right-1 bg-red-500 text-white text-xs rounded-full w-5 h-5 flex items-center justify-center">
                  {cartCount}
                </span>
              )}
            </Link>
            <Link to="/chat" className="text-gray-700 hover:text-blue-600">
              <MessageCircle className="w-5 h-5" />
            </Link>
            <Link to="/wallet" className="text-gray-700 hover:text-blue-600">
              <Wallet className="w-5 h-5" />
            </Link>
            <Link to="/share" className="text-gray-700 hover:text-blue-600">
              <Share2 className="w-5 h-5" />
            </Link>
            <Link to="/location" className="text-gray-700 hover:text-blue-600">
              <LocateFixed className="w-5 h-5" />
            </Link>

            {user ? (
              <div className="relative" ref={dropdownRef}>
                <button
                  onClick={() => setDropdownOpen((prev) => !prev)}
                  className="flex items-center space-x-2 text-gray-700 hover:text-blue-600 font-medium"
                >
                  <User className="w-6 h-6" />
                  <span>{user.name}</span>
                </button>
                {dropdownOpen && (
                  <div className="absolute right-0 mt-2 w-48 bg-white rounded-lg shadow-lg border z-50">
                    <Link to="/profile" className="block px-4 py-2 text-gray-700 hover:bg-gray-50">Profile</Link>
                    <Link to="/profile/orders" className="block px-4 py-2 text-gray-700 hover:bg-gray-50">Orders</Link>
                    <Link to="/wishlist" className="block px-4 py-2 text-gray-700 hover:bg-gray-50">Wishlist</Link>
                    <Link to="/seller" className="block px-4 py-2 text-gray-700 hover:bg-gray-50">Seller Panel</Link>
                    <button onClick={handleLogout} className="w-full text-left px-4 py-2 text-red-600 hover:bg-red-100">Logout</button>
                  </div>
                )}
              </div>
            ) : (
              <div className="flex items-center space-x-4">
                <Link to="/login" className="text-gray-700 hover:text-blue-600 font-medium">Login</Link>
                <Link to="/register" className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700">Register</Link>
              </div>
            )}
          </nav>

          <button onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)} className="md:hidden p-2 text-gray-700">
            {isMobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>

        <div className="py-2">{breadcrumbs}</div>

        {isMobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="md:hidden border-t bg-white"
          >
            <div className="py-4 space-y-4">
              <Link to="/products" className="block text-gray-700 hover:text-blue-600 font-medium">Products</Link>
              <Link to="/offers" className="block text-gray-700 hover:text-blue-600 font-medium">Offers</Link>
              <Link to="/cart" className="block text-gray-700 hover:text-blue-600 font-medium">Cart</Link>
              <Link to="/wishlist" className="block text-gray-700 hover:text-blue-600 font-medium">Wishlist</Link>
              <Link to="/compare" className="block text-gray-700 hover:text-blue-600 font-medium">Compare</Link>
              <Link to="/room-memory" className="block text-blue-600 hover:underline text-sm">My Room Memories</Link>
              {user ? (
                <>
                  <Link to="/profile" className="block text-gray-700 hover:text-blue-600 font-medium">Profile</Link>
                  <button onClick={handleLogout} className="block text-gray-700 hover:text-blue-600 font-medium">Logout</button>
                </>
              ) : (
                <>
                  <Link to="/login" className="block text-gray-700 hover:text-blue-600 font-medium">Login</Link>
                  <Link to="/register" className="block bg-blue-600 text-white px-4 py-2 rounded-lg text-center">Register</Link>
                </>
              )}
            </div>
          </motion.div>
        )}
      </div>

      <div className="fixed bottom-0 left-0 w-full bg-white border-t md:hidden flex justify-around py-2 z-50">
        <Link to="/" className="text-center">
          <LayoutGrid className="mx-auto w-5 h-5" />
          <span className="text-xs">Home</span>
        </Link>
        <Link to="/search" className="text-center">
          <Search className="mx-auto w-5 h-5" />
          <span className="text-xs">Search</span>
        </Link>
        <Link to="/cart" className="text-center relative">
          <ShoppingCart className="mx-auto w-5 h-5" />
          {cartCount > 0 && <span className="absolute -top-1 -right-2 bg-red-500 text-white text-xs rounded-full w-4 h-4 flex items-center justify-center">{cartCount}</span>}
          <span className="text-xs">Cart</span>
        </Link>
        <Link to="/chat" className="text-center">
          <MessageCircle className="mx-auto w-5 h-5" />
          <span className="text-xs">Chat</span>
        </Link>
        <Link to="/profile" className="text-center">
          <User className="mx-auto w-5 h-5" />
          <span className="text-xs">Me</span>
        </Link>
      </div>
    </header>
  );
};

export default Header;
