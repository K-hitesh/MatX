import React from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Star,
  ShoppingCart,
  Heart,
  Eye,
  Camera,
  Package,
  Bell
} from 'lucide-react';
import { useCart } from '../context/CartContext';
import toast from 'react-hot-toast';

interface Product {
  _id: string;
  name: string;
  description: string;
  price: number;
  originalPrice: number;
  discount: number;
  images: Array<{
    url: string;
    alt: string;
    isPrimary: boolean;
  }>;
  rating: {
    average: number;
    count: number;
  };
  isArEnabled: boolean;
  stock: {
    quantity: number;
    unit: string;
  };
}

interface ProductCardProps {
  product: Product;
}

const ProductCard: React.FC<ProductCardProps> = ({ product }) => {
  const primaryImage = product.images?.find((img) => img.isPrimary) || product.images?.[0];
  const discountPercentage = Math.round(((product.originalPrice - product.price) / product.originalPrice) * 100);
  const { addToCart } = useCart();

  const handleAddToCart = () => {
    if (product.stock.quantity < 1) {
      toast.error('Out of stock');
      return;
    }

    // Using the async addToCart from CartContext which now handles backend synchronization
    addToCart({
      productId: product._id,
      name: product.name,
      price: product.price,
      image: primaryImage?.url || '',
      quantity: 1 // Start with quantity 1
    });
    
    // Note: The toast success message is now handled inside the addToCart function in CartContext.tsx
  };

  const handleStockAlert = () => {
    toast.success('Subscribed for back-in-stock alerts');
  };

  return (
    <motion.div
      whileHover={{ y: -5 }}
      className="bg-white rounded-xl shadow-lg overflow-hidden group hover:shadow-xl transition-all duration-300"
    >
      <div className="relative overflow-hidden">
        <img
          src={primaryImage?.url || 'https://images.pexels.com/photos/1216589/pexels-photo-1216589.jpeg'}
          alt={product.name}
          className="w-full h-48 object-cover group-hover:scale-110 transition-transform duration-300"
        />

        {discountPercentage > 0 && (
          <div className="absolute top-3 left-3 bg-red-500 text-white px-2 py-1 rounded-full text-xs font-semibold">
            {discountPercentage}% OFF
          </div>
        )}

        {product.isArEnabled && (
          <div className="absolute top-3 right-3 bg-purple-500 text-white p-2 rounded-full">
            <Camera className="w-4 h-4" />
          </div>
        )}

        <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex items-center justify-center space-x-3">
          <Link
            to={`/products/${product._id}`}
            className="bg-white p-2 rounded-full hover:bg-gray-100 transition-colors"
          >
            <Eye className="w-5 h-5 text-gray-700" />
          </Link>
          {product.isArEnabled && (
            <Link
              to={`/ar-viewer/${product._id}`}
              className="bg-purple-500 p-2 rounded-full hover:bg-purple-600 transition-colors"
            >
              <Camera className="w-5 h-5 text-white" />
            </Link>
          )}
          <button className="bg-white p-2 rounded-full hover:bg-gray-100 transition-colors">
            <Heart className="w-5 h-5 text-gray-700" />
          </button>
        </div>
      </div>

      <div className="p-4">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center">
            <Star className="w-4 h-4 text-yellow-400 fill-current" />
            <span className="ml-1 text-sm text-gray-600">
              {product.rating?.average || 0} ({product.rating?.count || 0})
            </span>
          </div>
          <div className="text-xs text-gray-500 flex items-center">
            <Package className="w-3 h-3 mr-1" />
            {product.stock?.quantity} {product.stock?.unit}
          </div>
        </div>

        <h3 className="font-semibold text-gray-900 mb-2 line-clamp-2">
          {product.name}
        </h3>

        <p className="text-gray-600 text-sm mb-3 line-clamp-2">
          {product.description}
        </p>

        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center space-x-2">
            <span className="text-lg font-bold text-blue-600">
              ₹{product.price?.toLocaleString()}
            </span>
            {product.originalPrice > product.price && (
              <span className="text-sm text-gray-500 line-through">
                ₹{product.originalPrice?.toLocaleString()}
              </span>
            )}
          </div>
        </div>

        {/* Inventory Status */}
        <div className="mb-2 text-xs">
          {product.stock.quantity === 0 ? (
            <span className="text-red-600 font-semibold">Out of Stock</span>
          ) : product.stock.quantity < 5 ? (
            <span className="text-yellow-600 font-medium">
              Only {product.stock.quantity} left
            </span>
          ) : (
            <span className="text-green-600">In Stock</span>
          )}
        </div>

        {/* Back-in-stock alert */}
        {product.stock.quantity === 0 && (
          <button
            onClick={handleStockAlert}
            className="w-full text-blue-600 hover:underline text-xs mb-3 flex items-center justify-center"
          >
            <Bell className="w-4 h-4 mr-1" /> Notify me when back in stock
          </button>
        )}

        <div className="flex space-x-2">
          <button
            className="flex-1 bg-blue-600 text-white py-2 px-4 rounded-lg hover:bg-blue-700 transition-colors flex items-center justify-center"
            onClick={handleAddToCart}
          >
            <ShoppingCart className="w-4 h-4 mr-2" />
            Add to Cart
          </button>

          {product.isArEnabled && (
            <Link
              to={`/ar-viewer/${product._id}`}
              className="bg-purple-100 text-purple-600 p-2 rounded-lg hover:bg-purple-200 transition-colors"
            >
              <Camera className="w-5 h-5" />
            </Link>
          )}
        </div>
      </div>
    </motion.div>
  );
};

export default ProductCard;