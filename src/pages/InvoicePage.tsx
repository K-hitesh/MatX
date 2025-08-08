import React, { useEffect, useState, useRef } from 'react';
import { useParams } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { ArrowLeft, Printer } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

const InvoicePage = () => {
  const { orderId } = useParams();
  const navigate = useNavigate();
  const printRef = useRef<HTMLDivElement>(null);
  const [order, setOrder] = useState<any>(null);
  const BASE_URL = import.meta.env.VITE_API_BASE;

  useEffect(() => {
    if (!orderId) return;
    fetch(`${BASE_URL}/api/orders/${orderId}`)
      .then((res) => res.json())
      .then(setOrder)
      .catch(() => setOrder(null));
  }, [orderId]);

  const handlePrint = () => {
    if (printRef.current) {
      const printContents = printRef.current.innerHTML;
      const printWindow = window.open('', '', 'width=900,height=700');
      if (printWindow) {
        printWindow.document.write('<html><head><title>Invoice</title></head><body>');
        printWindow.document.write(printContents);
        printWindow.document.write('</body></html>');
        printWindow.document.close();
        printWindow.print();
      }
    }
  };

  if (!order) return <div className="p-8">Loading...</div>;

  return (
    <div className="max-w-4xl mx-auto p-6 bg-white">
      <div className="flex justify-between mb-4">
        <Button variant="outline" onClick={() => navigate(-1)}>
          <ArrowLeft className="mr-2 h-4 w-4" /> Back
        </Button>
        <Button onClick={handlePrint}>
          <Printer className="mr-2 h-4 w-4" /> Print Invoice
        </Button>
      </div>

      <div ref={printRef} className="bg-white p-6 border rounded-md shadow">
        <h1 className="text-2xl font-bold mb-4">Invoice #{order._id}</h1>

        <div className="mb-6">
          <p><strong>Customer:</strong> {order.shipping.name}</p>
          <p><strong>Email:</strong> {order.shipping.email}</p>
          <p><strong>Address:</strong> {order.shipping.address}, {order.shipping.city}, {order.shipping.state}, {order.shipping.pincode}</p>
        </div>

        <table className="w-full text-left border-t border-b mb-6">
          <thead>
            <tr className="text-sm text-gray-700">
              <th className="py-2">Product</th>
              <th className="py-2">Qty</th>
              <th className="py-2">Price</th>
              <th className="py-2">Total</th>
            </tr>
          </thead>
          <tbody>
            {order.items.map((item: any, i: number) => (
              <tr key={i} className="text-sm border-t">
                <td className="py-2">{item.name}</td>
                <td className="py-2">{item.quantity}</td>
                <td className="py-2">₹{item.price}</td>
                <td className="py-2">₹{item.price * item.quantity}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="text-right">
          <p className="text-lg font-semibold">Total Amount: ₹{order.total}</p>
          <p className="text-sm text-gray-600">Payment Status: <strong>{order.paymentStatus}</strong></p>
          <p className="text-sm text-gray-600">Order Date: {new Date(order.createdAt).toLocaleDateString()}</p>
        </div>
      </div>
    </div>
  );
};

export default InvoicePage;
