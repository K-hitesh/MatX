// top unchanged imports
import React, { useEffect, useState, useRef } from 'react';
import { motion } from 'framer-motion';
import toast from 'react-hot-toast';
import { Link } from 'react-router-dom';

interface TrackingInfo {
  orderId: string;
  status: 'Confirmed' | 'Packed' | 'Shipped' | 'Out for Delivery' | 'Delivered';
  lastUpdated: string;
  expectedDelivery: string;
  trackingUrl?: string;
  carrierName?: string;
  trackingNumber?: string;
  deliveryProofImage?: string;
}

const steps = ['Confirmed', 'Packed', 'Shipped', 'Out for Delivery', 'Delivered'];

const TrackingPage: React.FC = () => {
  const [infoList, setInfoList] = useState<TrackingInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const [darkMode, setDarkMode] = useState(() => localStorage.getItem('darkMode') === 'true');
  const BASE = import.meta.env.VITE_API_BASE || 'http://localhost:7000';
  const userId = localStorage.getItem('userId');
  const prevStatusRef = useRef<Record<string, string>>({});
  const soundRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    soundRef.current = new Audio('/notification.mp3');
  }, []);

  const fetchTracking = async () => {
    try {
      const res = await fetch(`${BASE}/api/orders/user/${userId}/tracking`);
      const data = await res.json();
      const trackingData: TrackingInfo[] = data.tracking || [];

      trackingData.forEach((order) => {
        const prevStatus = prevStatusRef.current[order.orderId];
        if (
          prevStatus &&
          prevStatus !== order.status &&
          (order.status === 'Shipped' || order.status === 'Delivered')
        ) {
          notifyUser(order.orderId, order.status);
          if (soundRef.current) soundRef.current.play().catch(() => {});
        }
        prevStatusRef.current[order.orderId] = order.status;
      });

      setInfoList(trackingData);
    } catch {
      toast.error('Failed to load tracking info');
    } finally {
      setLoading(false);
    }
  };

  const notifyUser = (orderId: string, status: string) => {
    if (!('Notification' in window)) return;
    if (Notification.permission === 'granted') {
      new Notification(`Order ${orderId} update`, {
        body: `Your order is now "${status}"`,
      });
    } else if (Notification.permission !== 'denied') {
      Notification.requestPermission().then((perm) => {
        if (perm === 'granted') {
          new Notification(`Order ${orderId} update`, {
            body: `Your order is now "${status}"`,
          });
        }
      });
    }
  };

  useEffect(() => {
    if (!userId) return;
    fetchTracking();
    const interval = setInterval(fetchTracking, 60000);
    return () => clearInterval(interval);
  }, [userId]);

  const getEtaCountdown = (expectedDelivery: string) => {
    const now = new Date();
    const expected = new Date(expectedDelivery);
    const diff = expected.getTime() - now.getTime();
    if (diff <= 0) return 'Delivered or overdue';
    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
    const mins = Math.floor((diff / (1000 * 60)) % 60);
    return `${days}d ${hours}h ${mins}m left`;
  };

  const [askModalOpen, setAskModalOpen] = useState(false);
  const [activeOrderId, setActiveOrderId] = useState<string | null>(null);
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState('');
  const [loadingAnswer, setLoadingAnswer] = useState(false);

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

  useEffect(() => {
    localStorage.setItem('darkMode', darkMode.toString());
  }, [darkMode]);

  if (loading) {
    return (
      <div className={`py-20 text-center ${darkMode ? 'bg-gray-900 text-white' : ''}`}>
        <div className="animate-pulse">Loading tracking info...</div>
      </div>
    );
  }

  if (!infoList.length) {
    return (
      <div className={`py-20 text-center text-gray-500 ${darkMode ? 'bg-gray-900 text-gray-400' : ''}`}>
        No tracking information found.
      </div>
    );
  }

  return (
    <motion.div
      className={`max-w-5xl mx-auto px-4 py-10 ${darkMode ? 'bg-gray-900 text-white' : 'bg-white text-gray-900'}`}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
    >
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-3xl font-bold">Order Tracking</h1>
        <button
          className="px-3 py-1 rounded border border-gray-400"
          onClick={() => setDarkMode(d => !d)}
        >
          {darkMode ? '🌞 Light Mode' : '🌙 Dark Mode'}
        </button>
      </div>

      <div className="space-y-8">
        {infoList.map((info) => {
          const currentStep = steps.indexOf(info.status);

          return (
            <motion.div
              key={info.orderId}
              className={`border p-6 rounded-lg shadow ${darkMode ? 'bg-gray-800 border-gray-700' : 'bg-white'}`}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
            >
              <div className="flex justify-between mb-4 flex-wrap gap-3">
                <span className="font-semibold break-all">Order ID: {info.orderId}</span>
                <span className="text-sm text-gray-500 dark:text-gray-400">
                  Updated: {new Date(info.lastUpdated).toLocaleString()}
                </span>
              </div>

              <div className="flex items-center justify-between mb-6 max-w-md mx-auto flex-wrap gap-2">
                {steps.map((step, idx) => (
                  <div key={step} className="flex-1 text-center min-w-[60px]">
                    <div
                      className={`mx-auto mb-1 w-8 h-8 flex items-center justify-center rounded-full text-xs ${
                        idx <= currentStep ? 'bg-green-500 text-white' : 'bg-gray-300 text-gray-600'
                      }`}
                    >
                      {idx + 1}
                    </div>
                    <span className={`text-xs ${idx <= currentStep ? 'text-green-700' : 'text-gray-400'}`}>
                      {step}
                    </span>
                  </div>
                ))}
              </div>

              <div className="text-center mb-2">
                <span className="text-lg font-medium">Status:</span>{' '}
                <span className="text-blue-600 font-semibold">{info.status}</span>
              </div>

              <div className="text-center mb-4">
                <span className="text-sm text-gray-600">Expected Delivery:</span>{' '}
                <span className="font-medium">
                  {new Date(info.expectedDelivery).toLocaleDateString()} (
                  {getEtaCountdown(info.expectedDelivery)})
                </span>
              </div>

              {info.carrierName && info.trackingNumber && (
                <div className="text-center mb-4 text-sm">
                  Carrier: <strong>{info.carrierName}</strong>, Tracking #: <strong>{info.trackingNumber}</strong>
                </div>
              )}

              {info.trackingUrl && (
                <div className="text-center mb-4">
                  <a
                    href={info.trackingUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="underline text-indigo-600 hover:text-indigo-800"
                  >
                    View Carrier Tracking
                  </a>
                </div>
              )}

              <div className="text-center mb-4">
                <Link
                  to={`/invoice/${info.orderId}`}
                  className="underline text-purple-600 hover:text-purple-800"
                >
                  View Invoice
                </Link>
              </div>

              {info.deliveryProofImage && (
                <div className="text-center mb-4">
                  <img
                    src={info.deliveryProofImage}
                    alt="Delivery Proof"
                    className="mx-auto max-h-48 rounded border"
                  />
                  <p className="text-xs mt-1 text-gray-500">Delivery proof image</p>
                </div>
              )}

              <div className="flex justify-center gap-4 flex-wrap">
                <Link
                  to={`/support?order=${info.orderId}`}
                  className="underline text-indigo-600 hover:text-indigo-800 text-sm"
                >
                  Need Help?
                </Link>

                <button
                  onClick={() => openAskModal(info.orderId)}
                  className="underline text-black hover:text-gray-800 dark:text-white dark:hover:text-gray-300 text-sm"
                >
                  🧠 Ask AI
                </button>
              </div>
            </motion.div>
          );
        })}
      </div>

      {askModalOpen && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex justify-center items-center z-50 p-4">
          <motion.div
            className="bg-white dark:bg-gray-900 max-w-xl w-full rounded-lg p-6 shadow-lg"
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.8, opacity: 0 }}
          >
            <h2 className="text-xl font-bold mb-4 text-gray-900 dark:text-white">Ask AI About Your Order</h2>
            <input
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Ask a question..."
              className="w-full mb-3 p-2 border rounded dark:bg-gray-700 dark:text-white"
              onKeyDown={(e) => e.key === 'Enter' && askAI()}
              autoFocus
            />
            <div className="flex gap-2">
              <button
                onClick={askAI}
                className="bg-blue-600 text-white px-4 py-2 rounded disabled:opacity-60"
                disabled={loadingAnswer}
              >
                {loadingAnswer ? 'Thinking...' : 'Ask'}
              </button>
              <button
                onClick={() => setAskModalOpen(false)}
                className="px-4 py-2 rounded border"
              >
                Cancel
              </button>
            </div>
            {answer && (
              <div className="mt-4 bg-gray-50 dark:bg-gray-800 border p-3 rounded text-sm text-gray-800 dark:text-gray-200 whitespace-pre-wrap">
                {answer}
              </div>
            )}
          </motion.div>
        </div>
      )}
    </motion.div>
  );
};

export default TrackingPage;
