import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import ProductCard from '../components/ProductCard';

const WishlistPage = ({ userId }) => {
  const [wishlist, setWishlist] = useState([]);
  const [loading, setLoading] = useState(true);

  const BASE_URL = import.meta.env.VITE_API_BASE;

  useEffect(() => {
    if (!userId) return;
    fetchWishlist();
  }, [userId]);

  const fetchWishlist = async () => {
    try {
      const res = await fetch(`${BASE_URL}/api/users/${userId}/wishlist`);
      if (!res.ok) throw new Error('Failed to fetch wishlist');
      const data = await res.json();
      setWishlist(Array.isArray(data) ? data : []);
    } catch (err) {
      toast.error('Could not load wishlist.');
      setWishlist([]);
    } finally {
      setLoading(false);
    }
  };

  const removeFromWishlist = async (productId) => {
    try {
      const res = await fetch(`${BASE_URL}/api/users/${userId}/wishlist/${productId}`, {
        method: 'DELETE',
      });
      if (!res.ok) throw new Error();
      setWishlist((prev) => prev.filter((p) => p._id !== productId));
      toast.success('Removed from wishlist');
    } catch {
      toast.error('Failed to remove item');
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center text-gray-500">
        Loading wishlist...
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 py-10">
      <h1 className="text-3xl font-bold mb-6">Your Wishlist</h1>

      {wishlist.length === 0 ? (
        <div className="text-gray-500 text-center py-10">
          <p>No items in your wishlist.</p>
          <Link to="/products" className="text-blue-600 hover:underline">
            Browse Products
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {wishlist.map((product) => (
            <div key={product._id} className="relative">
              <ProductCard product={product} />
              <button
                onClick={() => removeFromWishlist(product._id)}
                className="absolute top-2 right-2 bg-white text-red-500 p-1 rounded-full shadow"
              >
                &times;
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default WishlistPage;
