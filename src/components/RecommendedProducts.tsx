import React, { useEffect, useState } from 'react';
import ProductCard from './ProductCard';
import toast from 'react-hot-toast';
import axios from 'axios';
import { Link } from 'react-router-dom';

const RecommendedProducts = ({ category, productId }: { category: string; productId: string }) => {
  const [recommended, setRecommended] = useState<any[]>([]);
  const [smartRecs, setSmartRecs] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  const userId = localStorage.getItem('userId');
  const room = localStorage.getItem('detectedRoom');
  const BASE = import.meta.env.VITE_API_BASE || 'http://localhost:7000';

  useEffect(() => {
    const fetchCategoryRecs = async () => {
      if (!category) return;
      setLoading(true);
      try {
        const res = await fetch(`${BASE}/api/products/recommended?category=${category}`);
        const data = await res.json();

        if (res.ok && Array.isArray(data.recommended)) {
          setRecommended(data.recommended);
        } else {
          toast.error(data.message || 'Failed to load recommendations');
        }
      } catch (err) {
        toast.error('Failed to fetch recommended products');
      } finally {
        setLoading(false);
      }
    };

    fetchCategoryRecs();
  }, [category]);

  useEffect(() => {
    const fetchSmartRecs = async () => {
      try {
        const res = await axios.get(`${BASE}/api/products/recommendations`, {
          params: { userId, room, productId },
        });
        setSmartRecs(res.data || []);
      } catch (err) {
        console.error('Smart recommendation fetch failed', err);
      }
    };

    if (productId) fetchSmartRecs();
  }, [productId]);

  return (
    <section className="py-8">
      {loading && <p className="text-center text-gray-600">Loading recommendations...</p>}

      {recommended.length > 0 && (
        <>
          <h2 className="text-2xl font-bold mb-4">Recommended for You</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6">
            {recommended.map((product) => (
              <ProductCard key={product._id} product={product} />
            ))}
          </div>
        </>
      )}

      {smartRecs.length > 0 && (
        <div className="mt-10 p-4 bg-white rounded shadow">
          <h3 className="text-lg font-semibold mb-4">🧠 You might also like</h3>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {smartRecs.map((p) => (
              <Link
                key={p._id}
                to={`/product/${p._id}`}
                className="border p-2 rounded hover:shadow"
              >
                <img src={p.image} alt={p.name} className="w-full h-32 object-contain" />
                <p className="text-sm font-medium mt-2">{p.name}</p>
                <p className="text-xs text-gray-500">₹{p.price}</p>
              </Link>
            ))}
          </div>
        </div>
      )}
    </section>
  );
};

export default RecommendedProducts;
