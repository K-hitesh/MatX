import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ShoppingCart, FileText, Info, Gift } from 'lucide-react';
import { useCart } from '../context/CartContext';
import toast from 'react-hot-toast';

const BundleOffersAndInvoice = () => {
  const { cartItems, totalAmount } = useCart();
  const [bundles, setBundles] = useState([]);
  const [invoice, setInvoice] = useState(null);
  const [showTour, setShowTour] = useState(false);

  useEffect(() => {
    const fetchBundles = async () => {
      try {
        const res = await fetch('http://localhost:7000/api/bundles');
        const data = await res.json();
        setBundles(data);
      } catch {
        toast.error('Failed to load bundle offers');
      }
    };
    fetchBundles();
  }, []);

  const generateInvoice = () => {
    const inv = {
      date: new Date().toLocaleString(),
      items: cartItems,
      total: totalAmount,
      invoiceId: `INV-${Date.now().toString().slice(-6)}`
    };
    setInvoice(inv);
  };

  const startTour = () => {
    setShowTour(true);
    setTimeout(() => setShowTour(false), 8000);
  };

  return (
    <section className="max-w-6xl mx-auto p-4">
      <div className="flex justify-between items-center mb-4">
        <h2 className="text-xl font-bold">🎁 Smart Offers & Invoice</h2>
        <button onClick={startTour} className="bg-blue-100 text-blue-700 px-4 py-1 rounded-lg text-sm">Start Tour</button>
      </div>

      {showTour && (
        <div className="mb-4 p-4 border border-blue-300 rounded bg-blue-50 text-sm animate-pulse">
          <p>🧭 Welcome! Explore smart bundles and auto-generated invoices here. You can save money and get detailed receipts for all purchases.</p>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
        <div className="bg-white shadow rounded-lg p-4">
          <h3 className="text-lg font-semibold mb-2 flex items-center gap-2"><Gift className="w-5 h-5" /> Bundle Offers</h3>
          {bundles.length ? bundles.map(bundle => (
            <div key={bundle._id} className="border-b py-2">
              <p className="font-medium">{bundle.title}</p>
              <p className="text-sm text-gray-600">Save ₹{bundle.discount} when you buy: {bundle.products.map(p => p.name).join(', ')}</p>
            </div>
          )) : <p className="text-sm text-gray-500">No offers available now.</p>}
        </div>

        <div className="bg-white shadow rounded-lg p-4">
          <h3 className="text-lg font-semibold mb-2 flex items-center gap-2"><FileText className="w-5 h-5" /> Invoice Generator</h3>
          <button onClick={generateInvoice} className="bg-blue-600 text-white px-4 py-2 rounded mb-3 hover:bg-blue-700">Generate Invoice</button>
          {invoice && (
            <div className="border p-3 rounded bg-gray-50">
              <p><strong>Invoice ID:</strong> {invoice.invoiceId}</p>
              <p><strong>Date:</strong> {invoice.date}</p>
              <ul className="list-disc pl-5 mt-2">
                {invoice.items.map((item, idx) => (
                  <li key={idx}>{item.name} × {item.quantity} - ₹{item.price * item.quantity}</li>
                ))}
              </ul>
              <p className="font-bold mt-2">Total: ₹{invoice.total}</p>
            </div>
          )}
        </div>
      </div>

      <div className="text-center">
        <Link to="/checkout" className="bg-green-600 text-white px-6 py-2 rounded inline-flex items-center gap-2">
          <ShoppingCart className="w-5 h-5" /> Proceed to Checkout
        </Link>
      </div>
    </section>
  );
};

export default BundleOffersAndInvoice;
