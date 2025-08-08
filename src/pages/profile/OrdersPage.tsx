import React, { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import Modal from 'react-modal';
import QRCode from 'react-qr-code';
import ChatButton from '../../components/ChatButton'; // Adjust path if needed

interface OrderItem {
  product: {
    _id: string;
    name: string;
    price: number;
    image?: string;
    type?: string;
  };
  quantity: number;
  price: number;
  total: number;
}

interface TrackingUpdate {
  status: string;
  message: string;
  timestamp: string;
  location?: string;
}

interface Order {
  _id: string;
  createdAt: string;
  pricing: { subtotal: number; total: number };
  paymentStatus: string;
  orderStatus: string;
  items: OrderItem[];
  orderNumber?: string;
  tracking?: {
    trackingNumber?: string;
    carrier?: string;
    estimatedDelivery?: string;
    updates?: TrackingUpdate[];
  };
}

const deliverySteps = ['Confirmed', 'Packed', 'Shipped', 'Delivered'];
Modal.setAppElement('#root');

const OrdersPage: React.FC = () => {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [expandedOrderId, setExpandedOrderId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [askModalOpen, setAskModalOpen] = useState(false);
  const [activeOrderId, setActiveOrderId] = useState<string | null>(null);
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState('');
  const [loadingAnswer, setLoadingAnswer] = useState(false);
  const [showQR, setShowQR] = useState(false);
  const [qrOrderId, setQrOrderId] = useState<string | null>(null);

  const BASE = import.meta.env.VITE_API_BASE || 'http://localhost:7000';
  const userId = localStorage.getItem('userId');

  useEffect(() => {
    if (!userId) {
      setError('User not logged in');
      setLoading(false);
      return;
    }

    const fetchOrders = async () => {
      try {
        const res = await fetch(`${BASE}/api/orders/user/${userId}`);
        const data = await res.json();
        setOrders(data.orders || data);
      } catch (err: any) {
        setError(err.message || 'Failed to load orders');
        toast.error('Failed to fetch orders');
      } finally {
        setLoading(false);
      }
    };

    fetchOrders();
  }, [userId]);

  const downloadInvoice = async (orderId: string) => {
    try {
      const res = await fetch(`${BASE}/invoice/${orderId}/pdf`);
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `Invoice-${orderId}.pdf`;
      a.click();
      window.URL.revokeObjectURL(url);
    } catch {
      toast.error('Failed to download invoice');
    }
  };

  const reorderItems = (order: Order) => {
    const cart = order.items.map((item) => ({
      productId: item.product._id,
      name: item.product.name,
      quantity: item.quantity,
      price: item.price,
    }));
    localStorage.setItem('reorderCart', JSON.stringify(cart));
    toast.success('Items added to cart for reorder');
  };

  const cancelOrder = async (orderId: string) => {
    try {
      const res = await fetch(`${BASE}/api/orders/${orderId}/cancel`, { method: 'PUT' });
      const data = await res.json();
      toast.success(data.message);
      setOrders((prev) => prev.map((o) => (o._id === orderId ? { ...o, orderStatus: 'Cancelled' } : o)));
    } catch {
      toast.error('Failed to cancel order');
    }
  };

  const requestReturn = async (orderId: string) => {
    try {
      const res = await fetch(`${BASE}/api/orders/${orderId}/return`, { method: 'PUT' });
      const data = await res.json();
      toast.success(data.message);
      setOrders((prev) => prev.map((o) => (o._id === orderId ? { ...o, orderStatus: 'Return Requested' } : o)));
    } catch {
      toast.error('Failed to request return');
    }
  };

  const openAskModal = (orderId: string) => {
    setActiveOrderId(orderId);
    setQuestion('');
    setAnswer('');
    setAskModalOpen(true);
  };

  const askAI = async () => {
    if (!question || !activeOrderId) return;
    setLoadingAnswer(true);
    try {
      const res = await fetch(`${BASE}/api/orders/${activeOrderId}/ask`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question }),
      });
      const data = await res.json();
      setAnswer(data.answer || 'No response from AI.');
    } catch {
      toast.error('Failed to fetch answer');
    } finally {
      setLoadingAnswer(false);
    }
  };

  const shareInvoice = (orderId: string) => {
    const url = `${window.location.origin}/invoice/${orderId}`;
    if (navigator.share) {
      navigator.share({ title: 'Invoice', url });
    } else {
      navigator.clipboard.writeText(url);
      toast.success('Invoice link copied!');
    }
  };

  const whatsappInvoice = (orderId: string) => {
    const url = `${window.location.origin}/invoice/${orderId}`;
    const msg = `Here’s your invoice: ${url}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank');
  };

  const openQRModal = (orderId: string) => {
    setQrOrderId(orderId);
    setShowQR(true);
  };

  const downloadQR = () => {
    const canvas = document.querySelector('#qr-download canvas') as HTMLCanvasElement;
    if (!canvas) {
      toast.error('QR code not found');
      return;
    }
    const url = canvas.toDataURL();
    const a = document.createElement('a');
    a.href = url;
    a.download = `invoice-qr-${qrOrderId}.png`;
    a.click();
  };

  const filteredOrders = orders.filter(
    (o) =>
      o._id.toLowerCase().includes(search.toLowerCase()) ||
      o.items.some((item) => item.product.name.toLowerCase().includes(search.toLowerCase()))
  );

  if (loading) return <div className="py-10 text-center animate-pulse">Loading your orders...</div>;
  if (!filteredOrders.length) return <div className="py-10 text-center text-gray-500">No orders found.</div>;

  return (
    <motion.div className="max-w-5xl mx-auto px-4 py-10" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
      <h1 className="text-3xl font-bold mb-2">My Orders</h1>
      <div className="mb-6">
        <Link to="/tracking" className="underline text-blue-600 hover:text-blue-800">📦 Track My Orders</Link>
      </div>

      <input
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="Search by order ID or product name"
        className="w-full mb-6 p-2 border rounded"
      />

      <div className="space-y-6">
        {filteredOrders.map((order) => {
          const activeStep = deliverySteps.indexOf(order.orderStatus);
          return (
            <motion.div
              key={order._id}
              className="border rounded-lg p-4 shadow bg-white"
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3 }}
            >
              <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center">
                <span className="font-semibold break-all">Order ID: {order._id}</span>
                <span className="text-sm text-gray-600 mt-2 sm:mt-0">
                  {new Date(order.createdAt).toLocaleString()}
                </span>
              </div>

              <p className="mt-1 font-semibold">
                Status:{' '}
                <span
                  className={`font-bold ${
                    order.orderStatus === 'Delivered'
                      ? 'text-green-600'
                      : order.orderStatus === 'Cancelled'
                      ? 'text-red-600'
                      : order.orderStatus === 'Return Requested'
                      ? 'text-orange-500'
                      : 'text-blue-600'
                  }`}
                >
                  {order.orderStatus}
                </span>
              </p>

              <p className="text-sm mb-2">
                <strong>Payment:</strong> {order.paymentStatus}
              </p>

              <div className="flex items-center justify-between mb-3 max-w-md mx-auto">
                {deliverySteps.map((step, idx) => (
                  <div key={step} className="flex-1 text-center">
                    <div
                      className={`w-8 h-8 mx-auto mb-1 rounded-full flex items-center justify-center text-xs 
                      ${idx <= activeStep ? 'bg-green-500 text-white' : 'bg-gray-300 text-gray-600'}`}
                    >
                      {idx + 1}
                    </div>
                    <span
                      className={`text-xs ${
                        idx <= activeStep ? 'text-green-700 font-semibold' : 'text-gray-400'
                      }`}
                    >
                      {step}
                    </span>
                  </div>
                ))}
              </div>

              <ul className="list-disc list-inside text-sm mb-3 max-h-44 overflow-y-auto">
                {order.items.map((item, idx) => (
                  <li key={idx} className="flex justify-between break-all">
                    <span>
                      <Link to={`/products/${item.product._id}`} className="text-purple-600 hover:underline">
                        {item.product.name}
                      </Link>{' '}
                      × {item.quantity}
                      <Link to={`/ar-viewer/${item.product._id}`} className="ml-2 text-blue-500 text-xs hover:underline">
                        Try in AR
                      </Link>
                    </span>
                    <span>₹{item.price * item.quantity}</span>
                  </li>
                ))}
              </ul>

              <div className="text-right font-semibold text-lg mb-2">Total: ₹{order.pricing.total}</div>

              {order.tracking?.trackingNumber && (
                <div className="mt-4 border border-blue-100 p-4 rounded bg-blue-50 text-sm">
                  <p className="font-semibold mb-2 text-blue-700">📦 Tracking Info</p>
                  <p><strong>Carrier:</strong> {order.tracking.carrier}</p>
                  <p><strong>Tracking #:</strong> {order.tracking.trackingNumber}</p>
                  <p><strong>Est. Delivery:</strong> {new Date(order.tracking.estimatedDelivery || '').toLocaleDateString()}</p>
                  {order.tracking.updates?.length > 0 && (
                    <div className="mt-2 space-y-2 max-h-40 overflow-y-auto">
                      {order.tracking.updates.map((u, idx) => (
                        <div key={idx} className="p-2 border rounded bg-white shadow-sm">
                          <div className="font-semibold text-gray-700">{u.status}</div>
                          <div className="text-xs text-gray-500">{new Date(u.timestamp).toLocaleString()}</div>
                          {u.message && <div className="text-sm">{u.message}</div>}
                          {u.location && <div className="text-xs italic text-gray-400">📍 {u.location}</div>}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              <div className="flex flex-wrap gap-3 text-sm mt-4">
                <button onClick={() => setExpandedOrderId(order._id === expandedOrderId ? null : order._id)} className="underline text-blue-600">
                  Toggle Preview
                </button>
                <Link to={`/invoice/${order._id}`} className="underline text-purple-600">View Full Invoice</Link>
                <button onClick={() => downloadInvoice(order._id)} className="underline text-green-600">Download PDF</button>
                <button onClick={() => reorderItems(order)} className="underline text-teal-600">Reorder</button>
                <button onClick={() => shareInvoice(order._id)} className="underline text-gray-700">🔗 Share</button>
                <button onClick={() => whatsappInvoice(order._id)} className="underline text-green-700">📱 WhatsApp</button>
                <button onClick={() => openQRModal(order._id)} className="underline text-black">📎 QR Code</button>
                <ChatButton orderId={order._id} />
                <Link to={`/support?order=${order._id}`} className="underline text-indigo-600">Support</Link>
                <Link to="/support-chat" className="underline text-blue-700">Chat with Support</Link>
                <button onClick={() => openAskModal(order._id)} className="underline text-black">🧠 Ask AI</button>
                {order.orderStatus === 'Delivered' && (
                  <>
                    <Link to={`/review/${order._id}`} className="underline text-pink-600">Review</Link>
                    <button onClick={() => requestReturn(order._id)} className="underline text-orange-600">Return</button>
                  </>
                )}
                {!['Shipped', 'Delivered', 'Cancelled'].includes(order.orderStatus) && (
                  <button onClick={() => cancelOrder(order._id)} className="underline text-red-600">Cancel</button>
                )}
              </div>

              {expandedOrderId === order._id && (
                <iframe src={`/invoice/${order._id}`} className="w-full h-96 mt-4 border rounded" title="Invoice" />
              )}
            </motion.div>
          );
        })}
      </div>

      {/* Ask AI Modal */}
      <Modal
        isOpen={askModalOpen}
        onRequestClose={() => setAskModalOpen(false)}
        contentLabel="Ask AI"
        className="bg-white max-w-xl mx-auto mt-20 p-6 rounded shadow-lg outline-none"
        overlayClassName="fixed inset-0 bg-black bg-opacity-40 flex justify-center items-start z-50"
      >
        <h2 className="text-xl font-bold mb-2">Ask AI About Your Order</h2>
        <input
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="Ask a question..."
          className="w-full mb-3 p-2 border rounded"
          onKeyDown={(e) => {
            if (e.key === 'Enter') askAI();
          }}
        />
        <button
          onClick={askAI}
          className="bg-blue-600 text-white px-4 py-1 rounded disabled:opacity-60"
          disabled={loadingAnswer}
        >
          {loadingAnswer ? 'Thinking...' : 'Ask'}
        </button>
        {answer && <div className="mt-4 bg-gray-50 border p-3 rounded text-sm">{answer}</div>}
      </Modal>

      {/* QR Modal */}
      <Modal
        isOpen={showQR}
        onRequestClose={() => setShowQR(false)}
        className="bg-white max-w-sm mx-auto mt-20 p-6 rounded shadow-lg text-center outline-none"
        overlayClassName="fixed inset-0 bg-black bg-opacity-40 flex justify-center items-start z-50"
      >
        <h2 className="text-lg font-bold mb-4">Invoice QR Code</h2>
        <div id="qr-download" className="mx-auto bg-white p-4 rounded shadow inline-block">
          <QRCode value={`${window.location.origin}/invoice/${qrOrderId}`} />
        </div>
        <button
          onClick={downloadQR}
          className="mt-4 bg-blue-600 text-white px-4 py-1 rounded hover:bg-blue-700 transition"
        >
          Download
        </button>
      </Modal>
    </motion.div>
  );
};

export default OrdersPage;
