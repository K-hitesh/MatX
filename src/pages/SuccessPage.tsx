import React, { useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import Modal from 'react-modal';
import { motion, AnimatePresence } from 'framer-motion';
import QRCode from 'react-qr-code';

const SuccessPage = () => {
  const { orderId } = useParams();
  const navigate = useNavigate();
  const [order, setOrder] = useState<any>(null);
  const [emailSent, setEmailSent] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [showQR, setShowQR] = useState(false);
  const [recommendations, setRecommendations] = useState([]);
  const BASE = import.meta.env.VITE_API_BASE;

  useEffect(() => {
    const timer = setTimeout(() => {
      navigate('/dashboard');
    }, 10000);
    return () => clearTimeout(timer);
  }, [navigate]);

  useEffect(() => {
    const fetchOrder = async () => {
      try {
        const res = await fetch(`${BASE}/orders/${orderId}`);
        const data = await res.json();
        setOrder(data.order);
        fetchRecommendations(data.order?.items || []);
        setShowPreview(true);
      } catch (error) {
        console.error('Error loading order:', error);
      }
    };
    fetchOrder();
  }, [orderId]);

  const fetchRecommendations = async (items: any[]) => {
    const types = items.map((item) => item.product?.type).join(',');
    const res = await fetch(`${BASE}/products/recommend?types=${types}`);
    const data = await res.json();
    setRecommendations(data.products || []);
  };

  const handleEmailInvoice = async () => {
    try {
      const res = await fetch(`${BASE}/invoice/${orderId}/email`, { method: 'POST' });
      const data = await res.json();
      alert(data.message || 'Invoice sent to your email!');
      setEmailSent(true);
    } catch (err) {
      console.error(err);
      alert('Failed to send invoice email.');
    }
  };

  const handlePrint = () => {
    const iframe = document.getElementById('invoice-frame') as HTMLIFrameElement;
    if (iframe?.contentWindow) {
      iframe.contentWindow.focus();
      iframe.contentWindow.print();
    }
  };

  const handleShare = () => {
    const url = `${window.location.origin}/invoice/${orderId}`;
    if (navigator.share) {
      navigator.share({ title: 'Invoice', url });
    } else {
      navigator.clipboard.writeText(url);
      alert('Invoice link copied to clipboard!');
    }
  };

  const shareOnWhatsApp = () => {
    const url = `${window.location.origin}/invoice/${orderId}`;
    const text = `Here’s your invoice: ${url}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank');
  };

  const downloadQR = () => {
    const canvas = document.querySelector('#qr-code canvas') as HTMLCanvasElement;
    const url = canvas.toDataURL();
    const a = document.createElement('a');
    a.href = url;
    a.download = `invoice-qr-${orderId}.png`;
    a.click();
  };

  const getDeliveryDate = () => {
    const date = new Date();
    date.setDate(date.getDate() + 5);
    return date.toDateString();
  };

  const deliverySteps = ['Confirmed', 'Packed', 'Shipped', 'Delivered'];
  const activeStep = deliverySteps.indexOf(order?.orderStatus || 'Confirmed');

  if (!order) {
    return <div className="text-center mt-10">Loading order details...</div>;
  }

  return (
    <motion.div className="max-w-4xl mx-auto mt-10 p-6 shadow rounded bg-white"
      initial={{ opacity: 0, y: 30 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5 }}
    >
      <h1 className="text-2xl font-semibold text-green-600 mb-2">🎉 Payment Successful!</h1>
      <p className="mb-4">Thank you for your purchase. You’ll be redirected shortly.</p>

      {/* Delivery Progress */}
      <div className="flex items-center justify-between mb-4">
        {deliverySteps.map((step, idx) => (
          <div key={step} className="flex-1 text-center">
            <div
              className={`w-8 h-8 mx-auto mb-1 rounded-full flex items-center justify-center 
              ${idx <= activeStep ? 'bg-green-500 text-white' : 'bg-gray-300'}`}
            >
              {idx + 1}
            </div>
            <span className={`text-xs ${idx <= activeStep ? 'text-green-700 font-bold' : 'text-gray-500'}`}>
              {step}
            </span>
          </div>
        ))}
      </div>

      {/* Order Summary */}
      <div className="bg-gray-50 p-4 rounded border text-sm sm:text-base">
        <p><strong>Order #:</strong> {order.orderNumber}</p>
        <p><strong>Status:</strong> {order.paymentStatus} | {order.orderStatus}</p>
        <p><strong>Estimated Delivery:</strong> {getDeliveryDate()}</p>
        <p><strong>To:</strong> {order.shippingAddress?.name}, {order.shippingAddress?.phone}</p>
        <p><strong>Address:</strong> {order.shippingAddress?.street}, {order.shippingAddress?.city}, {order.shippingAddress?.state} - {order.shippingAddress?.zipCode}</p>

        <div className="mt-4">
          {order.items.map((item: any, idx: number) => (
            <div key={idx} className="flex justify-between py-1 border-b text-sm">
              <span>
                {item.name} × {item.quantity}
                <Link to={`/ar-viewer/${item.product?._id}`} className="ml-2 text-blue-600 text-xs hover:underline">
                  Try in AR
                </Link>
              </span>
              <span>₹{item.total}</span>
            </div>
          ))}
        </div>

        <div className="mt-4 font-semibold text-sm">
          <div className="flex justify-between"><span>Subtotal:</span><span>₹{order.pricing.subtotal}</span></div>
          <div className="flex justify-between"><span>Tax:</span><span>₹{order.pricing.tax}</span></div>
          <div className="flex justify-between"><span>Shipping:</span><span>₹{order.pricing.shipping}</span></div>
          <div className="flex justify-between"><span>Discount:</span><span>-₹{order.pricing.discount}</span></div>
          <div className="flex justify-between border-t mt-2 pt-2 text-lg"><span>Total:</span><span>₹{order.pricing.total}</span></div>
        </div>
      </div>

      {/* Invoice Actions */}
      <div className="mt-6 flex flex-wrap gap-3 justify-center text-sm">
        <a href={`${BASE}/invoice/${order._id}/pdf`} target="_blank" className="btn btn-outline">Download Invoice</a>
        <button onClick={handleEmailInvoice} disabled={emailSent} className="btn btn-outline">
          {emailSent ? 'Invoice Sent ✅' : 'Email Invoice'}
        </button>
        <button onClick={() => setShowPreview(true)} className="btn btn-outline">Preview Invoice</button>
        <button onClick={handlePrint} className="btn btn-outline">🖨️ Print</button>
        <button onClick={handleShare} className="btn btn-outline">🔗 Share</button>
        <button onClick={shareOnWhatsApp} className="btn btn-outline">📱 WhatsApp</button>
        <button onClick={() => setShowQR(true)} className="btn btn-outline">📎 QR Code</button>
      </div>

      {/* Invoice Preview Modal */}
      <AnimatePresence>
        {showPreview && (
          <Modal
            isOpen={showPreview}
            onRequestClose={() => setShowPreview(false)}
            contentLabel="Invoice Preview"
            className="bg-white max-w-4xl mx-auto mt-20 p-6 shadow-lg rounded"
            overlayClassName="fixed inset-0 bg-black bg-opacity-50"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              transition={{ duration: 0.3 }}
            >
              <div className="flex justify-between items-center mb-4">
                <h2 className="text-xl font-bold">Invoice Preview</h2>
                <button onClick={() => setShowPreview(false)} className="text-red-600 font-bold text-xl">&times;</button>
              </div>
              <iframe
                id="invoice-frame"
                src={`/invoice/${order._id}`}
                className="w-full h-[70vh] rounded border"
                title="Invoice PDF"
              />
            </motion.div>
          </Modal>
        )}
      </AnimatePresence>

      {/* QR Code Modal */}
      <Modal
        isOpen={showQR}
        onRequestClose={() => setShowQR(false)}
        className="bg-white max-w-sm mx-auto mt-20 p-6 rounded shadow-lg text-center"
        overlayClassName="fixed inset-0 bg-black bg-opacity-40"
      >
        <h2 className="text-lg font-bold mb-4">Invoice QR Code</h2>
        <div id="qr-code" className="mx-auto bg-white p-4 rounded shadow">
          <QRCode value={`${window.location.origin}/invoice/${order._id}`} />
        </div>
        <button onClick={downloadQR} className="mt-4 bg-blue-600 text-white px-4 py-1 rounded">Download</button>
      </Modal>
    </motion.div>
  );
};

export default SuccessPage;
