import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Camera,
  Truck,
  Shield,
  Award,
  Hammer,
  Wrench,
  Paintbrush,
  Zap,
  Home,
  Building,
  Sparkles,
  BrainCircuit
} from 'lucide-react';

import ProductCard from '../components/ProductCard';
import CameraSearch from '../components/CameraSearch';
import RecommendedProducts from '../components/RecommendedProducts';

const fadeIn = (delay = 0) => ({
  initial: { opacity: 0, y: 30 },
  animate: { opacity: 1, y: 0, transition: { delay, duration: 0.6 } }
});

const Matx = () => {
  const [featuredProducts, setFeaturedProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [showCameraSearch, setShowCameraSearch] = useState(false);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState(null);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    const BASE_URL = import.meta.env.VITE_API_BASE;
    try {
      const [productsRes, categoriesRes] = await Promise.all([
        fetch(`${BASE_URL}/api/products/featured/list`),
        fetch(`${BASE_URL}/api/categories`)
      ]);

      if (!productsRes.ok || !categoriesRes.ok)
        throw new Error('Failed to fetch data');

      const products = await productsRes.json();
      const cats = await categoriesRes.json();

      setFeaturedProducts(products);
      setCategories(cats.slice(0, 6));
      setLoading(false);
    } catch (error) {
      setFetchError(error.message || 'Unknown error');
      setLoading(false);
    }
  };

  const heroCategories = [
    { icon: <Hammer className="w-12 h-12" />, name: 'Tools & Hardware', count: '500+' },
    { icon: <Paintbrush className="w-12 h-12" />, name: 'Paints & Finishes', count: '300+' },
    { icon: <Building className="w-12 h-12" />, name: 'Structural Materials', count: '800+' },
    { icon: <Zap className="w-12 h-12" />, name: 'Electrical', count: '400+' },
    { icon: <Wrench className="w-12 h-12" />, name: 'Plumbing', count: '250+' },
    { icon: <Home className="w-12 h-12" />, name: 'Home Decor', count: '600+' }
  ];

  return (
    <motion.div initial="initial" animate="animate" className="bg-white">
      {/* Hero Banner */}
      <motion.section {...fadeIn()} className="bg-gradient-to-r from-blue-50 to-white py-20 text-center">
        <div className="max-w-4xl mx-auto px-6">
          <motion.h1 className="text-4xl md:text-5xl font-bold text-gray-900 mb-4">
            Welcome to Matx. Visualize Before You Buy.
          </motion.h1>
          <motion.p className="text-gray-600 text-lg mb-8" transition={{ delay: 0.2 }}>
            Discover innovative materials, view them in your space, and shop confidently with Matx.
          </motion.p>
          <motion.button
            onClick={() => setShowCameraSearch(true)}
            className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-3 rounded-lg shadow"
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
          >
            <Camera className="inline-block mr-2" /> Try Camera Search
          </motion.button>
        </div>
      </motion.section>

      {/* Categories */}
      <motion.section {...fadeIn(0.2)} className="py-10">
        <div className="max-w-6xl mx-auto px-4 grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-6">
          {heroCategories.map((cat, idx) => (
            <motion.div
              key={cat.name}
              className="bg-white border rounded-xl shadow p-4 text-center"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 * idx }}
            >
              <div className="text-blue-600 mb-2">{cat.icon}</div>
              <h3 className="text-sm font-medium text-gray-800">{cat.name}</h3>
              <p className="text-xs text-gray-500">{cat.count} items</p>
            </motion.div>
          ))}
        </div>
      </motion.section>

      {/* Browse by Room */}
      <motion.section {...fadeIn(0.3)} className="py-10 bg-blue-50">
        <div className="max-w-7xl mx-auto px-4">
          <motion.h2 className="text-xl font-semibold mb-6 flex items-center">
            <BrainCircuit className="w-5 h-5 mr-2 text-blue-600" /> Browse by Room
          </motion.h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
            {['Bedroom', 'Living Room', 'Dining Room', 'Bathroom'].map((room, idx) => (
              <motion.div
                key={room}
                whileHover={{ scale: 1.03 }}
                transition={{ delay: idx * 0.05 }}
              >
                <Link
                  to={`/room/${room.toLowerCase()}`}
                  className="rounded-xl bg-white hover:bg-blue-100 transition p-4 text-center font-medium border"
                >
                  {room}
                </Link>
              </motion.div>
            ))}
            <motion.div whileHover={{ scale: 1.05 }}>
              <Link
                to="/room-detect"
                className="rounded-xl bg-blue-100 hover:bg-blue-200 transition p-4 text-center font-medium text-blue-800 border"
              >
                🎯 Smart AI Room Detector
              </Link>
            </motion.div>
            <motion.div whileHover={{ scale: 1.05 }}>
              <Link
                to="/measure"
                className="rounded-xl bg-white hover:bg-blue-100 transition p-4 text-center font-medium border"
              >
                📏 AR Measurement Tool
              </Link>
            </motion.div>
            <motion.div whileHover={{ scale: 1.05 }}>
              <Link
                to="/context-suggest"
                className="rounded-xl bg-white hover:bg-blue-100 transition p-4 text-center font-medium border"
              >
                🧠 AR Context Suggestor
              </Link>
            </motion.div>
          </div>
        </div>
      </motion.section>

      {/* Featured Products */}
      <motion.section {...fadeIn(0.3)} className="py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <motion.div className="flex items-center justify-between mb-12">
            <div>
              <h2 className="text-3xl font-bold text-gray-900 mb-4">Featured Products</h2>
              <p className="text-gray-600">Handpicked products for your next project</p>
            </div>
            <Link to="/products" className="text-blue-600 hover:text-blue-700 font-semibold flex items-center">
              View All <ArrowRight className="ml-1 w-4 h-4" />
            </Link>
          </motion.div>

          {loading ? (
            <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
              {[...Array(8)].map((_, i) => (
                <motion.div key={i} className="bg-white rounded-xl shadow-lg p-6 animate-pulse" />
              ))}
            </div>
          ) : fetchError ? (
            <div className="text-red-600 font-semibold text-center py-10">
              Failed to load products: {fetchError}
            </div>
          ) : (
            <motion.div layout className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
              {featuredProducts.map((product, index) => (
                <motion.div
                  key={product._id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.5, delay: index * 0.1 }}
                >
                  <ProductCard product={product} />
                </motion.div>
              ))}
            </motion.div>
          )}
        </div>
      </motion.section>

      {/* Recommended Products */}
      <motion.section {...fadeIn(0.3)} className="py-10 bg-gray-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <motion.h2
            className="text-2xl font-bold text-gray-800 mb-6 flex items-center"
            whileInView={{ scale: [1, 1.1, 1], transition: { duration: 1.5, repeat: Infinity } }}
          >
            <Sparkles className="w-5 h-5 mr-2 text-yellow-500" /> Recommended for You
          </motion.h2>
          <RecommendedProducts userId={localStorage.getItem('userId') || ''} />
        </div>
      </motion.section>

      {/* Camera Search Modal */}
      {showCameraSearch && <CameraSearch onClose={() => setShowCameraSearch(false)} />}
    </motion.div>
  );
};

export default Matx;
