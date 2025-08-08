import React, { useRef, useState } from 'react';
import Webcam from 'react-webcam';
import { Button } from '@/components/ui/button';

const ARMeasurementTool = () => {
  const webcamRef = useRef<any>(null);
  const [points, setPoints] = useState<{ x: number; y: number }[]>([]);
  const [measurement, setMeasurement] = useState<number | null>(null);
  const [scaleFactor, setScaleFactor] = useState<number>(0.0264); // ~2.64 cm per 100px for A4 reference

  const handleClick = (e: React.MouseEvent) => {
    const rect = (e.target as HTMLDivElement).getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    if (points.length === 2) setPoints([]);
    setPoints(prev => [...prev, { x, y }]);

    if (points.length === 1) {
      const dx = x - points[0].x;
      const dy = y - points[0].y;
      const pixels = Math.sqrt(dx * dx + dy * dy);
      const cm = pixels * scaleFactor;
      setMeasurement(parseFloat(cm.toFixed(2)));
    }
  };

  return (
    <div className="relative w-full h-[70vh]">
      <Webcam ref={webcamRef} className="w-full h-full object-cover rounded" />
      <div
        onClick={handleClick}
        className="absolute inset-0 cursor-crosshair"
      >
        {points.map((pt, i) => (
          <div
            key={i}
            className="absolute w-3 h-3 bg-red-500 rounded-full"
            style={{ left: pt.x, top: pt.y }}
          />
        ))}
        {measurement && (
          <div className="absolute top-4 left-4 bg-white text-black px-4 py-2 rounded shadow">
            📏 Measured: <b>{measurement} cm</b>
          </div>
        )}
      </div>
      <div className="absolute bottom-4 left-4 flex gap-2">
        <Button onClick={() => setPoints([])}>Reset</Button>
        <Button
          onClick={() => {
            const data = {
              points,
              cm: measurement,
              date: new Date().toISOString(),
            };
            const blob = new Blob([JSON.stringify(data, null, 2)], {
              type: 'application/json',
            });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = 'measurement.json';
            a.click();
          }}
        >
          Export as JSON
        </Button>
      </div>
    </div>
  );
};

export default ARMeasurementTool;
