import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';

const ReorderPage = () => {
  const [items, setItems] = useState<any[]>([]);
  const navigate = useNavigate();

  useEffect(() => {
    const saved = localStorage.getItem('reorderItems');
    if (saved) {
      setItems(JSON.parse(saved));
    }
  }, []);

  const handleAddToCart = () => {
    const existing = JSON.parse(localStorage.getItem('cart') || '[]');
    const updated = [...existing, ...items];
    localStorage.setItem('cart', JSON.stringify(updated));
    navigate('/cart');
  };

  if (items.length === 0) {
    return (
      <div className="text-center py-20 text-gray-500">
        ⚠️ No reorder items found. <br />
        <a href="/products" className="text-purple-600 underline mt-2 block">
          Continue Shopping
        </a>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto px-4 py-10">
      <h1 className="text-2xl font-bold mb-4">Reorder Items</h1>
      <ul className="space-y-3">
        {items.map((item, index) => (
          <li key={index} className="flex justify-between bg-white p-3 shadow rounded">
            <span>{item.name} × {item.quantity}</span>
            <span>₹{item.price * item.quantity}</span>
          </li>
        ))}
      </ul>

      <div className="text-center mt-6">
        <button
          onClick={handleAddToCart}
          className="bg-purple-600 text-white px-6 py-2 rounded hover:bg-purple-700 transition"
        >
          Add All to Cart
        </button>
      </div>
    </div>
  );
};

export default ReorderPage;
