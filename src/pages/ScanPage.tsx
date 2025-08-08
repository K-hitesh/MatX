import React from 'react';
import QRCodeScanner from '../components/QRCodeScanner';

const ScanPage = () => {
  const handleScan = (data: string) => {
    alert(`Scanned: ${data}`);
    // You can process scanned data here
  };

  const handleError = (error: string) => {
    console.error('QR Scan Error:', error);
  };

  return (
    <div className="flex flex-col items-center justify-center min-h-screen p-4">
      <h1 className="text-2xl font-bold mb-4">Scan QR Code</h1>
      <QRCodeScanner onScan={handleScan} onError={handleError} />
    </div>
  );
};

export default ScanPage;
