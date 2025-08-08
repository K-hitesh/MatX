import React from 'react';
import { useParams } from 'react-router-dom';
import InvoicePreview from '@/components/InvoicePreview';

const InvoicePreviewPage = () => {
  const { orderId } = useParams();

  return (
    <div className="max-w-5xl mx-auto px-4 py-10">
      <h1 className="text-3xl font-bold mb-6">Invoice</h1>
      {orderId ? (
        <InvoicePreview orderId={orderId} />
      ) : (
        <p className="text-red-500">Order ID is missing or invalid.</p>
      )}
    </div>
  );
};

export default InvoicePreviewPage;
