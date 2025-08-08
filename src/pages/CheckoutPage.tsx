import React, { useState, useRef } from 'react';
import { useCart } from '../context/CartContext';
import toast from 'react-hot-toast';
import { motion } from 'framer-motion';
import AddressManager, { Address } from '../components/AddressManager';

// Custom Modal component (copied for consistency)
const CustomModal: React.FC<{ message: string; onClose: () => void }> = ({ message, onClose }) => {
  return (
    <div className="fixed inset-0 bg-black bg-opacity-75 flex items-center justify-center z-[100]">
      <div className="bg-white p-6 rounded-lg shadow-xl text-center max-w-sm">
        <p className="text-lg font-semibold mb-4 text-gray-800">{message}</p>
        <button
          onClick={onClose}
          className="bg-blue-600 text-white px-5 py-2 rounded-md hover:bg-blue-700 transition duration-200"
        >
          OK
        </button>
      </div>
    </div>
  );
};

const CheckoutPage = () => {
  const { cartItems, clearCart } = useCart();
  const [agreed, setAgreed] = useState(false);
  const [orderId, setOrderId] = useState('');
  const printRef = useRef<HTMLDivElement>(null);

  // State to hold the selected address object
  const [selectedShippingAddress, setSelectedShippingAddress] = useState<Address | null>(null);
  const [modalMessage, setModalMessage] = useState<string | null>(null); // For custom modal messages

  const subtotal = cartItems.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const tax = subtotal * 0.18;
  const shipping = subtotal > 1000 ? 0 : 50;
  const totalAmount = subtotal + tax + shipping;

  // Use environment variable for Razorpay Key ID
  const RAZORPAY_KEY_ID = import.meta.env.VITE_RAZORPAY_KEY_ID;

  // Callback from AddressManager when an address is selected
  const handleAddressSelected = (address: Address | null) => {
    setSelectedShippingAddress(address);
    if (!address) {
      setModalMessage('Please select a shipping address to proceed.');
    }
  };

  const handlePayment = async () => {
    if (!agreed) {
      toast.error('Please agree to the terms & conditions');
      return;
    }
    if (!selectedShippingAddress) {
      toast.error('Please select a delivery address.');
      return;
    }
    if (totalAmount <= 0) {
      toast.error('Cart is empty or invalid total amount.');
      return;
    }

    // Ensure RAZORPAY_KEY_ID is available
    if (!RAZORPAY_KEY_ID) {
        console.error('Razorpay Key ID is missing from environment variables.');
        toast.error('Payment configuration error. Please try again later.');
        return;
    }

    try {
      const res = await fetch('http://localhost:7000/api/payment/razorpay', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ amount: totalAmount }),
      });

      const data = await res.json();
      if (!data.order) throw new Error('Failed to create Razorpay order.');

      const options = {
        key: RAZORPAY_KEY_ID, // Use environment variable
        amount: data.order.amount,
        currency: 'INR',
        name: 'BuildMart Store',
        description: 'Product Purchase',
        order_id: data.order.id,
        handler: async (response: any) => {
          try {
            toast.success('Payment successful!');
            clearCart();

            const orderDetails = {
              products: cartItems.map(({ productId, name, price, quantity }) => ({
                product: productId,
                name,
                price,
                quantity,
              })),
              totalAmount,
              // Use details from the selected shipping address
              shippingAddress: {
                fullName: selectedShippingAddress?.fullName,
                addressLine1: selectedShippingAddress?.addressLine1,
                addressLine2: selectedShippingAddress?.addressLine2,
                city: selectedShippingAddress?.city,
                state: selectedShippingAddress?.state,
                postalCode: selectedShippingAddress?.postalCode,
                country: selectedShippingAddress?.country,
                phoneNumber: selectedShippingAddress?.phoneNumber,
              },
              email: selectedShippingAddress?.phoneNumber ? `${selectedShippingAddress.phoneNumber}@example.com` : 'default@example.com',
              phone: selectedShippingAddress?.phoneNumber,
              razorpayOrderId: data.order.id,
              razorpayPaymentId: response.razorpay_payment_id,
            };

            // Note: We need to ensure the order API call includes the JWT token (likely stored in an httpOnly cookie, as per our security recommendations)
            const orderRes = await fetch('http://localhost:7000/api/orders', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' }, // We rely on cookies for auth here
              body: JSON.stringify(orderDetails),
            });

            const savedOrder = await orderRes.json();
            // We remove localStorage usage for order data here as well
            setOrderId(savedOrder._id);
            window.location.href = '/success'; // Redirect to success page
          } catch (saveOrderError) {
            console.error('Failed to save order after payment:', saveOrderError);
            toast.error('Failed to save order after payment.');
          }
        },
        prefill: {
          name: selectedShippingAddress?.fullName || 'Customer Name',
          email: selectedShippingAddress?.phoneNumber ? `${selectedShippingAddress.phoneNumber}@example.com` : 'default@example.com',
          contact: selectedShippingAddress?.phoneNumber,
        },
        theme: { color: '#6366F1' },
      };

      const rzp = new (window as any).Razorpay(options);
      rzp.open();
    } catch (paymentError) {
      console.error('Payment initiation failed:', paymentError);
      toast.error('Payment failed. Please try again.');
    }
  };

  const handleDownloadInvoice = async () => {
    try {
      // Note: We need a way to get the latest order ID after successful payment, 
      // which is currently stored in localStorage but should be fetched from the database or state.
      // Since orderId state is set after successful order save, we use that here.
      if (!orderId) {
        toast.error('No latest order found to download invoice.');
        return;
      }
      // Note: The /api/orders/invoice/:id route now requires authentication.
      const res = await fetch(`http://localhost:7000/api/orders/invoice/${orderId}`);
      if (!res.ok) {
        throw new Error(`HTTP error! status: ${res.status}`);
      }
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `invoice_${orderId}.pdf`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      toast.success('Invoice downloaded!');
    } catch (invoiceError) {
      console.error('Failed to download invoice:', invoiceError);
      toast.error('Failed to download invoice');
    }
  };

  if (cartItems.length === 0) {
    return (
      <motion.div className="text-center py-10 text-gray-500" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
        🛒 Your cart is empty. <br />
        <a href="/products" className="text-purple-600 underline">
          Shop now
        </a>
      </motion.div>
    );
  }

  return (
    <motion.div
      initial="hidden"
      animate="visible"
      variants={{
        hidden: { opacity: 0, y: 30 },
        visible: { opacity: 1, y: 0, transition: { duration: 0.6 } },
      }}
      className="max-w-5xl mx-auto px-4 py-10 font-inter"
    >
      <div className="flex items-center gap-4 mb-6">
        <img src="/logo.svg" alt="Logo" className="h-10" />
        <h1 className="text-3xl font-bold">Checkout</h1>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Order Summary Section */}
        <motion.div
          className="bg-white rounded-lg shadow p-6 space-y-4"
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: 0.2 }}
        >
          <h2 className="text-xl font-semibold">Order Summary</h2>

          {cartItems.map((item, idx) => (
            <motion.div
              key={item.productId}
              className="flex justify-between items-center"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.05 * idx }}
            >
              <div>
                <p className="font-medium">{item.name}</p>
                <p className="text-sm text-gray-500">
                  ₹{item.price} × {item.quantity}
                </p>
              </div>
              <div className="font-semibold">₹{item.price * item.quantity}</div>
            </motion.div>
          ))}

          <div className="border-t pt-4 space-y-1 text-sm text-gray-700">
            <div className="flex justify-between">
              <span>Subtotal</span>
              <span>₹{subtotal.toFixed(2)}</span>
            </div>
            <div className="flex justify-between">
              <span>Tax (18%)</span>
              <span>₹{tax.toFixed(2)}</span>
            </div>
            <div className="flex justify-between">
              <span>Shipping</span>
              <span>{shipping === 0 ? 'Free' : `₹${shipping}`}</span>
            </div>
            <div className="flex justify-between font-bold text-lg">
              <span>Total</span>
              <span>₹{totalAmount.toFixed(2)}</span>
            </div>
          </div>

          <label className="flex items-center gap-2 pt-4 text-sm">
            <input
              type="checkbox"
              checked={agreed}
              onChange={() => setAgreed(!agreed)}
              className="accent-purple-600"
            />
            I agree to the{' '}
            <a href="/terms" className="text-purple-600 underline">
              Terms & Conditions
            </a>{' '}
            and{' '}
            <a href="/privacy" className="text-purple-600 underline">
              Privacy Policy
            </a>
          </label>

          <motion.button
            onClick={handlePayment}
            className="w-full bg-green-600 text-white py-2 rounded hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed"
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            disabled={!agreed || !selectedShippingAddress || totalAmount <= 0}
          >
            Pay Securely with Razorpay
          </motion.button>

          {orderId && ( // Show download invoice button only if orderId exists
            <motion.button
              onClick={handleDownloadInvoice}
              className="w-full mt-2 bg-gray-700 text-white py-2 rounded hover:bg-gray-800"
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
            >
              🖨️ Download Invoice (PDF)
            </motion.button>
          )}

          <p className="text-xs text-center text-gray-500 pt-2">
            🔒 100% secure payment powered by Razorpay
          </p>
        </motion.div>

        {/* Delivery & Billing Info Section - Now uses AddressManager */}
        <motion.div
          className="bg-white rounded-lg shadow p-6 space-y-4"
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: 0.3 }}
        >
          <h2 className="text-xl font-semibold mb-4">Delivery & Billing Info</h2>
          <AddressManager
            initialSelectedAddressId={selectedShippingAddress?._id}
            onSelectAddress={handleAddressSelected}
            enableManagement={true} // Allow users to add/edit addresses directly here
          />
          {/* Removed manual address, email, phone inputs */}
          <div className="pt-4">
            <img src="https://placehold.co/128x64/E0E0E0/333333?text=Secure%20Payment" alt="Secure Payment" className="w-32" />
          </div>
        </motion.div>
      </div>

      <motion.div
        className="text-center text-xs text-gray-400 mt-10 space-x-4"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.6 }}
      >
        <a href="/terms" className="hover:underline">Terms of Service</a>
        <a href="/privacy" className="hover:underline">Privacy Policy</a>
        <a href="/help" className="hover:underline">Help</a>
      </motion.div>

      {/* Custom Alert Modal */}
      {modalMessage && <CustomModal message={modalMessage} onClose={() => setModalMessage(null)} />}
    </motion.div>
  );
};

export default CheckoutPage;