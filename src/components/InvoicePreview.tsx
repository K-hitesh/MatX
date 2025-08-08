import React, { useState, useEffect } from 'react';
import { Download, X } from 'lucide-react';

const InvoicePreview = ({ orderId }: { orderId: string }) => {
  const [show, setShow] = useState(false);
  const [invoiceData, setInvoiceData] = useState<any>(null);

  const openPreview = async () => {
    try {
      const res = await fetch(`/api/orders/${orderId}/invoice-data`);
      const data = await res.json();
      setInvoiceData(data);
      setShow(true);
    } catch {
      alert('Failed to load invoice data');
    }
  };

  const downloadPdf = async () => {
    const res = await fetch(`/api/orders/${orderId}/invoice`, {
      headers: { Accept: 'application/pdf' },
    });
    const blob = await res.blob();
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `invoice-${orderId}.pdf`;
    link.click();
  };

  const emailInvoice = async () => {
    try {
      const res = await fetch(`/api/orders/${orderId}/invoice/email`, {
        method: 'POST',
      });
      if (res.ok) {
        alert('Invoice sent to email');
      } else {
        alert('Failed to send invoice');
      }
    } catch (err) {
      console.error(err);
      alert('Error sending invoice');
    }
  };

  return (
    <>
      <button
        onClick={openPreview}
        className="mt-4 flex items-center gap-2 px-4 py-2 bg-gray-800 text-white rounded hover:bg-gray-700"
      >
        <Download size={16} /> Preview Invoice
      </button>

      {show && invoiceData && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center">
          <div className="bg-white w-full max-w-2xl rounded-lg shadow-lg p-6 relative print:bg-white">
            <button
              onClick={() => setShow(false)}
              className="absolute top-3 right-3 text-gray-500 hover:text-black print:hidden"
            >
              <X />
            </button>

            {/* Branding */}
            <div className="flex items-center gap-3 mb-6">
              <img src="/matx-logo.png" alt="MatX" className="w-10 h-10" />
              <h1 className="text-2xl font-bold text-gray-900">MatX Invoice</h1>
            </div>

            <div className="text-sm text-gray-700 space-y-1">
              <p><strong>Invoice #:</strong> {orderId}</p>
              <p><strong>Customer:</strong> {invoiceData.customerName}</p>
              <p><strong>Email:</strong> {invoiceData.email}</p>
              <p><strong>Date:</strong> {new Date(invoiceData.date).toLocaleDateString()}</p>
            </div>

            <hr className="my-4" />

            <table className="w-full text-sm">
              <thead>
                <tr className="text-left border-b font-semibold">
                  <th className="py-2">Item</th>
                  <th>Qty</th>
                  <th>Price</th>
                  <th>Total</th>
                </tr>
              </thead>
              <tbody>
                {invoiceData.items.map((item: any, i: number) => (
                  <tr key={i} className="border-b">
                    <td className="py-2">{item.name}</td>
                    <td>{item.quantity}</td>
                    <td>₹{item.price}</td>
                    <td>₹{item.quantity * item.price}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="text-right mt-4 font-semibold">
              Grand Total: ₹{invoiceData.total}
            </div>

            <div className="mt-6 flex justify-end gap-3 print:hidden">
              <button
                onClick={() => window.print()}
                className="px-4 py-2 border rounded hover:bg-gray-100"
              >
                Print
              </button>
              <button
                onClick={downloadPdf}
                className="px-4 py-2 bg-green-600 text-white rounded hover:bg-green-700"
              >
                Download PDF
              </button>
              <button
                onClick={emailInvoice}
                className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700"
              >
                Email Invoice
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default InvoicePreview;
