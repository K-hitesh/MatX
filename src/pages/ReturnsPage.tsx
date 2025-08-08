// src/pages/ReturnsPage.tsx
import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import toast from 'react-hot-toast';

interface OrderItem {
  product: {
    _id: string;
    name: string;
    price: number;
    image?: string;
  };
  quantity: number;
  price: number;
}

interface Order {
  _id: string;
  createdAt: string;
  pricing: { subtotal: number; total: number };
  paymentStatus: string;
  orderStatus: string;
  items: OrderItem[];
}

const ReturnsPage: React.FC = () => {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const BASE = import.meta.env.VITE_API_BASE || 'http://localhost:7000';
  const userId = localStorage.getItem('userId');

  useEffect(() => {
    const fetchReturns = async () => {
      try {
        const res = await fetch(`${BASE}/api/orders/user/${userId}`);
        const data = await res.json();
        const returnOrders = data.orders.filter(
          (o: Order) => o.orderStatus === 'Return Requested'
        );
        setOrders(returnOrders);
      } catch {
        toast.error('Failed to load return orders');
      } finally {
        setLoading(false);
      }
    };

    fetchReturns();
  }, [userId]);

  const cancelReturn = async (orderId: string) => {
    try {
      const res = await fetch(`${BASE}/api/orders/${orderId}/cancel-return`, { method: 'PUT' });
      const data = await res.json();
      toast.success(data.message);
      setOrders((prev) => prev.filter((o) => o._id !== orderId));
    } catch {
      toast.error('Failed to cancel return');
    }
  };

  if (loading) return <div className="text-center py-20">Loading return orders...</div>;

  if (!orders.length) return <div className="text-center py-20 text-gray-500">No return requests found.</div>;

  return (
    <motion.div
      className="max-w-5xl mx-auto px-4 py-10"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
    >
      <h1 className="text-3xl font-bold mb-6">Return Requests</h1>

      <div className="space-y-6">
        {orders.map((order) => (
          <div
            key={order._id}
            className="border rounded-lg p-4 shadow bg-white"
          >
            <div className="flex justify-between items-center mb-2">
              <span className="font-medium text-gray-700">Order ID: {order._id}</span>
              <span className="text-sm text-gray-500">{new Date(order.createdAt).toLocaleString()}</span>
            </div>

            <div className="text-sm mb-2">
              <span className="font-semibold">Status:</span>{' '}
              <span className="text-orange-600 font-medium">{order.orderStatus}</span>
            </div>

            <ul className="list-disc list-inside text-sm mb-3">
              {order.items.map((item, idx) => (
                <li key={idx} className="flex justify-between break-all">
                  <span>
                    <Link to={`/products/${item.product._id}`} className="text-purple-600 hover:underline">
                      {item.product.name}
                    </Link>{' '}
                    × {item.quantity}
                  </span>
                  <span>₹{item.price * item.quantity}</span>
                </li>
              ))}
            </ul>

            <div className="text-right text-lg font-semibold mb-3">
              Total: ₹{order.pricing.total}
            </div>

            <div className="flex flex-wrap gap-4 text-sm">
              <Link to={`/invoice/${order._id}`} className="underline text-blue-600">
                View Invoice
              </Link>
              <Link to={`/order/${order._id}`} className="underline text-green-600">
                View Full Order
              </Link>
              <button
                onClick={() => cancelReturn(order._id)}
                className="underline text-red-600"
              >
                Cancel Return
              </button>
            </div>
          </div>
        ))}
      </div>
    </motion.div>
  );
};

export default ReturnsPage;
