import React, { useEffect, useState } from 'react';

const ReviewSummary = ({ productId }: { productId: string }) => {
  const [summary, setSummary] = useState('');

  useEffect(() => {
    const fetchSummary = async () => {
      try {
        const res = await fetch(`/api/reviews/${productId}/summary`);
        const data = await res.json();
        setSummary(data.summary || '');
      } catch {
        setSummary('');
      }
    };
    fetchSummary();
  }, [productId]);

  if (!summary) return null;

  return (
    <div className="mt-6 bg-gray-50 p-4 rounded">
      <h3 className="font-semibold text-gray-800 mb-2">🤖 AI Review Summary</h3>
      <p className="text-sm text-gray-700">{summary}</p>
    </div>
  );
};

export default ReviewSummary;
