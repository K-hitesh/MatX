import React from 'react';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';

const InvoiceModal = ({ open, onClose, order }) => {
  const handlePrint = () => {
    const printContents = document.getElementById('invoice-content')?.innerHTML;
    const printWindow = window.open('', '', 'height=600,width=800');
    if (printWindow && printContents) {
      printWindow.document.write('<html><head><title>Invoice</title></head><body>');
      printWindow.document.write(printContents);
      printWindow.document.write('</body></html>');
      printWindow.document.close();
      printWindow.print();
    }
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-4xl bg-white">
        <div id="invoice-content" className="p-8 text-gray-900">
          {/* Header with logo */}
          <div className="flex items-center justify-between border-b pb-4 mb-6">
            <div className="flex items-center gap-4">
              <img src="/assets/matx-logo.png" alt="MatX Logo" className="h-12" />
              <h1 className="text-2xl font-bold text-blue-700">MatX Invoice</h1>
            </div>
            <div className="text-right text-sm">
              <p><strong>Order No:</strong> #{order.orderNumber}</p>
              <p><strong>Date:</strong> {new Date(order.createdAt).toLocaleDateString()}</p>
            </div>
          </div>

          {/* Customer Details */}
          <div className="mb-6">
            <h2 className="text-lg font-semibold mb-1">Customer Information</h2>
            <p><strong>Name:</strong> {order.shippingAddress.fullName}</p>
            <p><strong>Phone:</strong> {order.shippingAddress.phone}</p>
            <p><strong>Address:</strong> {order.shippingAddress.address}</p>
          </div>

          {/* Products */}
          <div className="mb-6">
            <h2 className="text-lg font-semibold mb-2">Items</h2>
            <table className="w-full text-sm border">
              <thead>
                <tr className="bg-gray-100 text-left">
                  <th className="p-2 border">Product</th>
                  <th className="p-2 border">Qty</th>
                  <th className="p-2 border">Price</th>
                  <th className="p-2 border">Total</th>
                </tr>
              </thead>
              <tbody>
                {order.products.map((item, i) => (
                  <tr key={i} className="border-t">
                    <td className="p-2 border">{item.name}</td>
                    <td className="p-2 border">{item.quantity}</td>
                    <td className="p-2 border">₹{item.price}</td>
                    <td className="p-2 border">₹{item.price * item.quantity}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Summary */}
          <div className="text-sm text-right space-y-1">
            <p><strong>Subtotal:</strong> ₹{order.subtotal}</p>
            <p><strong>Shipping:</strong> ₹{order.shippingCharge}</p>
            <p className="text-lg font-bold"><strong>Total:</strong> ₹{order.totalAmount}</p>
          </div>

          {/* Footer */}
          <div className="text-center text-xs mt-10 text-gray-500 border-t pt-4">
            Thank you for shopping with <strong>MatX</strong>. This is a computer-generated invoice.
          </div>
        </div>

        <div className="flex justify-end gap-3 mt-6">
          <Button variant="outline" onClick={handlePrint}>🖨 Print</Button>
          <Button onClick={handlePrint}>⬇ Download</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default InvoiceModal;
