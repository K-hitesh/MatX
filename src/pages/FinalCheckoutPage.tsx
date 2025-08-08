// FinalCheckoutPage.tsx
import React, { useEffect, useState } from 'react';
import { useCart } from '@/context/CartContext';
import { useNavigate } from 'react-router-dom';
import BundleSuggestion from '@/components/BundleSuggestion';
import InvoicePreview from '@/components/InvoicePreview';
import OnboardingBanner from '@/components/OnboardingBanner';
import { getSmartBundles, getSavingsTips, generateInvoicePDF } from '@/utils/invoiceUtils';
import toast from 'react-hot-toast';

const FinalCheckoutPage = () => {
  const { cartItems, clearCart } = useCart();
  const [bundles, setBundles] = useState([]);
  const [tips, setTips] = useState<string[]>([]);
  const [invoiceData, setInvoiceData] = useState(null);
  const navigate = useNavigate();

  useEffect(() => {
    const fetchSuggestions = async () => {
      const smartBundles = await getSmartBundles(cartItems);
      const savings = await getSavingsTips(cartItems);
      setBundles(smartBundles);
      setTips(savings);
    };
    fetchSuggestions();
  }, [cartItems]);

  const handleConfirmOrder = async () => {
    const invoice = await generateInvoicePDF(cartItems);
    setInvoiceData(invoice);
    clearCart();
    toast.success('Order placed successfully!');
  };

  return (
    <div className="p-6 max-w-6xl mx-auto">
      <OnboardingBanner />

      <h1 className="text-3xl font-bold mb-4">🧾 Final Checkout Summary</h1>

      <div className="mb-6">
        <h2 className="text-xl font-semibold mb-2">Your Cart</h2>
        {cartItems.map(item => (
          <div key={item.productId} className="flex justify-between border-b py-2">
            <span>{item.name} (x{item.quantity})</span>
            <span>₹{item.price * item.quantity}</span>
          </div>
        ))}
      </div>

      {bundles.length > 0 && (
        <BundleSuggestion bundles={bundles} />
      )}

      {tips.length > 0 && (
        <div className="my-4 bg-yellow-100 p-3 rounded">
          <h3 className="font-semibold mb-1">🧠 Smart Savings Tips:</h3>
          <ul className="list-disc list-inside text-sm text-gray-700">
            {tips.map((tip, idx) => <li key={idx}>{tip}</li>)}
          </ul>
        </div>
      )}

      <button
        className="bg-blue-600 text-white px-6 py-2 rounded hover:bg-blue-700"
        onClick={handleConfirmOrder}
      >
        ✅ Confirm Order & Generate Invoice
      </button>

      {invoiceData && (
        <div className="mt-6">
          <InvoicePreview invoice={invoiceData} />
        </div>
      )}
    </div>
  );
};

export default FinalCheckoutPage;
