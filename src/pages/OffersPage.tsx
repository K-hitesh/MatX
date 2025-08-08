import React from 'react';
import { Link } from 'react-router-dom';
import Breadcrumb from '@/components/common/Breadcrumb';

const offers = [
  {
    id: '1',
    name: 'ACC Cement - 50kg',
    brand: 'ACC',
    image: '/images/cement.jpg',
    originalPrice: 420,
    discountedPrice: 360,
    rating: 4.3
  },
  {
    id: '2',
    name: 'JSW TMT Bar - 12mm',
    brand: 'JSW',
    image: '/images/steel.jpg',
    originalPrice: 490,
    discountedPrice: 430,
    rating: 4.6
  },
  // More offers here
];

const OffersPage = () => {
  return (
    <div className="max-w-7xl mx-auto px-4 py-10">
      <h1 className="text-3xl font-bold mb-6 text-purple-700">🔥 Today's Best Offers</h1>
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
        {offers.map(product => (
          <div key={product.id} className="bg-white shadow-lg rounded-lg p-4 relative hover:shadow-xl transition">
            <span className="absolute top-2 left-2 bg-red-500 text-white text-xs px-2 py-1 rounded">Deal</span>
            <Link to={`/products/${product.id}`}>
              <img src={product.image} alt={product.name} className="h-40 w-full object-contain mb-4" />
              <h2 className="text-lg font-semibold">{product.name}</h2>
              <p className="text-gray-600 text-sm">{product.brand}</p>
              <div className="flex items-center gap-2 mt-2">
                <span className="text-purple-600 font-bold text-lg">₹{product.discountedPrice}</span>
                <span className="line-through text-sm text-gray-500">₹{product.originalPrice}</span>
              </div>
              <p className="text-yellow-500 text-sm">⭐ {product.rating}</p>
            </Link>
            <div className="mt-4 flex justify-between gap-2">
              <button className="flex-1 bg-purple-600 text-white px-4 py-2 rounded hover:bg-purple-700">
                Add to Cart
              </button>
              <Link to={`/ar-viewer/${product.id}`} className="flex-1 bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700 text-center">
                Try It
              </Link>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default OffersPage;
