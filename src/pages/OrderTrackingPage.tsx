import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { Clock, Truck, CheckCircle, PackageCheck } from 'lucide-react';

const statusIcons = {
  confirmed: <Clock className="text-yellow-500" />,
  shipped: <Truck className="text-blue-600" />,
  delivered: <CheckCircle className="text-green-600" />,
  processing: <PackageCheck className="text-indigo-500" />,
};

const OrderTrackingPage = () => {
  const { orderId } = useParams();
  const [tracking, setTracking] = useState(null);
  const BASE = import.meta.env.VITE_API_BASE;

  useEffect(() => {
    fetch(`${BASE}/orders/${orderId}/tracking`)
      .then(res => res.json())
      .then(data => setTracking(data.tracking));
  }, [orderId]);

  if (!tracking) return <div className="text-center mt-10">Loading tracking details...</div>;

  return (
    <div className="max-w-3xl mx-auto mt-10 p-6 bg-white rounded shadow">
      <h1 className="text-xl font-bold mb-4">Order Tracking</h1>

      <p><strong>Tracking #:</strong> {tracking.trackingNumber || '—'}</p>
      <p><strong>Carrier:</strong> {tracking.carrier || '—'}</p>
      <p><strong>Estimated Delivery:</strong> {tracking.estimatedDelivery
        ? new Date(tracking.estimatedDelivery).toDateString()
        : 'TBD'}
      </p>

      <div className="mt-6 border-t pt-4">
        <h2 className="text-lg font-semibold mb-2">Status Timeline</h2>
        {tracking.updates?.length > 0 ? (
          tracking.updates.map((u, idx) => (
            <div key={idx} className="flex items-start gap-4 mb-4">
              <div className="pt-1">{statusIcons[u.status] || <Clock />}</div>
              <div>
                <p className="font-semibold capitalize">{u.status}</p>
                <p className="text-sm text-gray-600">{u.message} {u.location && `(${u.location})`}</p>
                <p className="text-xs text-gray-500">{new Date(u.timestamp).toLocaleString()}</p>
              </div>
            </div>
          ))
        ) : (
          <p className="text-sm text-gray-600">No updates yet.</p>
        )}
      </div>

      <Link to="/dashboard" className="mt-6 inline-block text-blue-600 hover:underline">
        Back to Dashboard
      </Link>
    </div>
  );
};

export default OrderTrackingPage;
