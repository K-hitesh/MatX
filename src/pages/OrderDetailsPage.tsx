import React, { useState, useEffect, useCallback } from 'react';
import { useParams, Link } from 'react-router-dom';
import axios from 'axios';
// FIX: Adjusted path for CustomerLayout. Assuming it's directly in src/components.
// If CustomerLayout is in src/layouts, adjust to '../../layouts/CustomerLayout'
import CustomerLayout from "../components/CustomerLayout"; 
import { Package, Truck, XCircle, CheckCircle, Clock, MapPin, CreditCard, ShoppingBag } from 'lucide-react'; // Icons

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

interface OrderProduct {
  product: string; // Product ID
  name: string;
  price: number;
  quantity: number;
  image?: string; // Optional product image
}

interface ShippingAddress {
  fullName: string;
  addressLine1: string;
  addressLine2?: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  phoneNumber: string;
}

interface Order {
  _id: string;
  userId: string;
  products: OrderProduct[];
  totalAmount: number;
  status: 'Pending' | 'Processing' | 'Shipped' | 'Delivered' | 'Cancelled';
  createdAt: string;
  updatedAt: string;
  shippingAddress: ShippingAddress;
  paymentMethod: string; // e.g., 'Razorpay', 'COD'
  razorpayOrderId?: string;
  razorpayPaymentId?: string;
  // Add more fields like deliveryDate, trackingNumber etc.
}

const BASE_URL = 'http://localhost:7000'; // Your backend URL

const OrderDetailsPage: React.FC = () => {
  const { orderId } = useParams<{ orderId: string }>(); // Get orderId from URL
  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [modalMessage, setModalMessage] = useState<string | null>(null);

  const fetchOrderDetails = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      // Replace with your actual API endpoint to fetch a single order
      const res = await axios.get(`${BASE_URL}/api/orders/${orderId}`, {
        headers: { Authorization: `Bearer YOUR_AUTH_TOKEN` }, // Replace with actual token
      });
      setOrder(res.data);
    } catch (err) {
      console.error('Error fetching order details:', err);
      setError('Failed to load order details. Please try again.');
      setModalMessage('Failed to load order details.');
    } finally {
      setLoading(false);
    }
  }, [orderId]);

  useEffect(() => {
    if (orderId) {
      fetchOrderDetails();
    }
  }, [orderId, fetchOrderDetails]);

  const getStatusIcon = (status: Order['status']) => {
    switch (status) {
      case 'Delivered': return <CheckCircle className="w-5 h-5 text-green-600" />;
      case 'Cancelled': return <XCircle className="w-5 h-5 text-red-600" />;
      case 'Shipped': return <Truck className="w-5 h-5 text-blue-600" />;
      case 'Processing': return <Clock className="w-5 h-5 text-yellow-600" />;
      default: return <Package className="w-5 h-5 text-gray-600" />;
    }
  };

  const getStatusColor = (status: Order['status']) => {
    switch (status) {
      case 'Delivered': return 'bg-green-100 text-green-800';
      case 'Cancelled': return 'bg-red-100 text-red-800';
      case 'Shipped': return 'bg-blue-100 text-blue-800';
      case 'Processing': return 'bg-yellow-100 text-yellow-800';
      case 'Pending': return 'bg-gray-100 text-gray-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  if (loading) {
    return (
      <CustomerLayout>
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-gray-900 mx-auto"></div>
          <p className="mt-4 text-gray-700">Loading order details...</p>
        </div>
      </CustomerLayout>
    );
  }

  if (error || !order) {
    return (
      <CustomerLayout>
        <div className="text-center py-10 text-gray-600">
          <p className="text-xl font-semibold mb-4">Order not found or an error occurred.</p>
          <Link to="/customer/dashboard?tab=orders" className="text-blue-600 hover:underline font-semibold">Back to Order History</Link>
        </div>
        {modalMessage && <CustomModal message={modalMessage} onClose={() => setModalMessage(null)} />}
      </CustomerLayout>
    );
  }

  return (
    <CustomerLayout>
      <div className="container mx-auto p-6 bg-white rounded-lg shadow-xl font-inter">
        <h1 className="text-3xl font-bold text-gray-900 mb-6 flex items-center gap-3">
          Order Details <span className="text-gray-500 text-xl">#{order._id.substring(0, 8)}...</span>
        </h1>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
          {/* Order Status Card */}
          <div className="lg:col-span-1 bg-gray-50 p-6 rounded-lg shadow-sm border border-gray-200">
            <h2 className="text-xl font-semibold text-gray-800 mb-4 flex items-center gap-2">
              <Package className="w-6 h-6 text-blue-600" /> Order Status
            </h2>
            <div className="flex items-center gap-3 text-lg font-medium">
              {getStatusIcon(order.status)}
              <span className={`${getStatusColor(order.status)} px-3 py-1 rounded-full`}>{order.status}</span>
            </div>
            <p className="text-sm text-gray-600 mt-2">Placed on: {new Date(order.createdAt).toLocaleString()}</p>
            {order.status !== 'Pending' && <p className="text-sm text-gray-600">Last updated: {new Date(order.updatedAt).toLocaleString()}</p>}
            {/* Add tracking number and "Track Order" button here */}
            {order.status === 'Shipped' && (
              <button
                onClick={() => setModalMessage('Tracking functionality coming soon!')}
                className="mt-4 px-4 py-2 bg-blue-600 text-white rounded-md text-sm hover:bg-blue-700 transition"
              >
                Track Order
              </button>
            )}
          </div>

          {/* Shipping Address Card */}
          <div className="lg:col-span-1 bg-gray-50 p-6 rounded-lg shadow-sm border border-gray-200">
            <h2 className="text-xl font-semibold text-gray-800 mb-4 flex items-center gap-2">
              <MapPin className="w-6 h-6 text-green-600" /> Shipping Address
            </h2>
            <p className="font-medium text-gray-800">{order.shippingAddress.fullName}</p>
            <p className="text-gray-600 text-sm">{order.shippingAddress.addressLine1}</p>
            {order.shippingAddress.addressLine2 && <p className="text-gray-600 text-sm">{order.shippingAddress.addressLine2}</p>}
            <p className="text-gray-600 text-sm">{order.shippingAddress.city}, {order.shippingAddress.state} {order.shippingAddress.postalCode}</p>
            <p className="text-gray-600 text-sm">{order.shippingAddress.country}</p>
            <p className="text-gray-600 text-sm">Phone: {order.shippingAddress.phoneNumber}</p>
          </div>

          {/* Payment Summary Card */}
          <div className="lg:col-span-1 bg-gray-50 p-6 rounded-lg shadow-sm border border-gray-200">
            <h2 className="text-xl font-semibold text-gray-800 mb-4 flex items-center gap-2">
              <CreditCard className="w-6 h-6 text-purple-600" /> Payment Summary
            </h2>
            <div className="flex justify-between text-gray-700 text-sm mb-2">
              <span>Payment Method:</span>
              <span className="font-medium">{order.paymentMethod}</span>
            </div>
            {order.razorpayPaymentId && (
              <div className="flex justify-between text-gray-700 text-sm mb-2">
                <span>Payment ID:</span>
                <span className="font-medium text-xs">{order.razorpayPaymentId.substring(0, 15)}...</span>
              </div>
            )}
            <div className="flex justify-between text-gray-700 text-sm mb-2">
              <span>Order Total:</span>
              <span className="font-bold text-lg text-blue-600">₹{order.totalAmount.toFixed(2)}</span>
            </div>
            <button
              onClick={() => setModalMessage('Invoice download functionality is available on the checkout success page!')}
              className="mt-4 px-4 py-2 bg-gray-700 text-white rounded-md text-sm hover:bg-gray-800 transition"
            >
              Download Invoice
            </button>
          </div>
        </div>

        {/* Products in Order */}
        <div className="bg-white p-6 rounded-lg shadow-md border border-gray-200">
          <h2 className="text-2xl font-bold text-gray-900 mb-4 flex items-center gap-2">
            <ShoppingBag className="w-6 h-6 text-orange-600" /> Products in this Order
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {order.products.map(product => (
              <div key={product.product} className="flex items-center space-x-4 p-3 border rounded-lg bg-gray-50">
                <img
                  src={product.image || `https://placehold.co/64x64/E0E0E0/333333?text=${product.name.substring(0, 2)}`}
                  alt={product.name}
                  className="w-16 h-16 object-cover rounded-md"
                />
                <div>
                  <h3 className="font-semibold text-gray-800">{product.name}</h3>
                  <p className="text-sm text-gray-600">Qty: {product.quantity}</p>
                  <p className="text-md font-bold text-blue-600">₹{(product.price * product.quantity).toFixed(2)}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-8 text-center">
          <Link to="/customer/dashboard?tab=orders" className="text-blue-600 hover:underline font-semibold">
            ← Back to Order History
          </Link>
        </div>
      </div>
      {modalMessage && <CustomModal message={modalMessage} onClose={() => setModalMessage(null)} />}
    </CustomerLayout>
  );
};

export default OrderDetailsPage;
