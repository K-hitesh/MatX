// File: src/components/reviews/AIReviewSummary.tsx
import React, { useEffect, useState } from 'react';
import toast from 'react-hot-toast';

const AIReviewSummary = ({ productId }: { productId: string }) => {
  const [summary, setSummary] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!productId) return;

    const fetchSummary = async () => {
      setLoading(true);
      try {
        const res = await fetch(`http://localhost:7000/api/products/${productId}/review-summary`);
        const data = await res.json();

        if (res.ok && data.summary) {
          setSummary(data.summary);
        } else {
          toast.error(data.message || 'Failed to load review summary');
        }
      } catch (error) {
        toast.error('Error fetching AI review summary');
      } finally {
        setLoading(false);
      }
    };

    fetchSummary();
  }, [productId]);

  if (loading) return <p className="text-sm text-gray-500">Summarizing reviews with AI...</p>;

  return (
    <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 my-4">
      <h3 className="text-lg font-semibold text-blue-700 mb-2">AI-Powered Review Summary</h3>
      <p className="text-sm text-gray-700 whitespace-pre-line">{summary || 'No summary available.'}</p>
    </div>
  );
};

export default AIReviewSummary;
