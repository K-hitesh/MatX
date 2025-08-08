// File: src/components/BundleSuggestion.tsx
import React from 'react';
import { Link } from 'react-router-dom';

const BundleSuggestion = ({ products = [], onAddBundle }) => {
  if (!products.length) return null;

  return (
    <div className="bg-white p-4 rounded-lg shadow-md mb-6">
      <h3 className="text-lg font-semibold mb-2">🔗 Bundle & Save</h3>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {products.map((product) => (
          <div key={product._id} className="border rounded p-2">
            <img src={product.image} alt={product.name} className="w-full h-24 object-contain" />
            <h4 className="text-sm font-medium mt-1">{product.name}</h4>
            <p className="text-xs text-gray-500">₹{product.price}</p>
            <button
              onClick={() => onAddBundle(product)}
              className="mt-2 w-full bg-blue-600 text-white py-1 text-sm rounded"
            >
              Add to Bundle
            </button>
          </div>
        ))}
      </div>
    </div>
  );
};

export default BundleSuggestion;
