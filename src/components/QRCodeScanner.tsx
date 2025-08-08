import React, { useEffect, useRef } from 'react';
import { Html5Qrcode } from 'html5-qrcode';

interface QRCodeScannerProps {
  onScan: (data: string) => void;
  onError?: (error: string) => void;
}

const QRCodeScanner: React.FC<QRCodeScannerProps> = ({ onScan, onError }) => {
  const scannerRef = useRef<Html5Qrcode | null>(null);

  useEffect(() => {
    const scanner = new Html5Qrcode('qr-reader');
    scannerRef.current = scanner;

    scanner
      .start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 250, height: 250 } },
        (decodedText) => {
          onScan(decodedText);
          scanner.stop(); // Auto stop on successful scan
        },
        (errorMessage) => {
          if (onError) onError(errorMessage);
        }
      )
      .catch((err) => {
        if (onError) onError(err.message || String(err));
      });

    return () => {
      scanner.stop().catch(() => {});
    };
  }, []);

  return (
    <div className="w-full flex justify-center items-center">
      <div id="qr-reader" style={{ width: '300px', height: '300px' }} />
    </div>
  );
};

export default QRCodeScanner;
