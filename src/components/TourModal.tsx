import React, { useState, useEffect } from 'react';
import { X } from 'lucide-react';

const TourModal = () => {
  const [show, setShow] = useState(false);

  useEffect(() => {
    const seen = localStorage.getItem('seenTour');
    if (!seen) {
      setShow(true);
      localStorage.setItem('seenTour', 'true');
    }
  }, []);

  if (!show) return null;

  return (
    <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center">
      <div className="bg-white p-6 rounded-lg shadow-xl w-full max-w-md">
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-lg font-bold">👋 Welcome to BuildMart!</h2>
          <button onClick={() => setShow(false)}>
            <X />
          </button>
        </div>
        <p className="text-sm text-gray-600">
          You can view products in AR, check reviews, track orders, and download invoices.
        </p>
        <button
          onClick={() => setShow(false)}
          className="mt-4 w-full bg-blue-600 text-white py-2 rounded hover:bg-blue-700"
        >
          Got it!
        </button>
      </div>
    </div>
  );
};

export default TourModal;
