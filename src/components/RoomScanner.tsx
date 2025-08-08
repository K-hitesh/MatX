import React, { useRef, useState } from 'react';

const RoomScanner = ({ onDetect }: { onDetect: (info: string) => void }) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [scanning, setScanning] = useState(false);

  const startScan = async () => {
    setScanning(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true });
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.play();
      }
      setTimeout(() => {
        stream.getTracks().forEach(track => track.stop());
        const mockResult = 'Detected: Medium-sized Bedroom'; // 🧠 Later replace with real AI
        onDetect(mockResult);
        setScanning(false);
      }, 5000); // Mock detection after 5s
    } catch (err) {
      console.error('Camera access denied:', err);
      setScanning(false);
    }
  };

  return (
    <div className="border rounded p-4">
      <h3 className="text-lg font-bold mb-2">Scan Your Room</h3>
      <video ref={videoRef} className="w-full h-64 rounded bg-black mb-4" />
      <button
        onClick={startScan}
        disabled={scanning}
        className="bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700"
      >
        {scanning ? 'Scanning...' : 'Start Room Scan'}
      </button>
    </div>
  );
};

export default RoomScanner;
