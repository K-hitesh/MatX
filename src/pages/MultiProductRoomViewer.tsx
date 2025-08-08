// src/pages/MultiProductRoomViewer.tsx
import React, { useEffect, useRef, useState } from 'react';
import Webcam from 'react-webcam';
import axios from 'axios';
import { ZoomIn, ZoomOut, RotateCcw, Save, Camera, PlusCircle, X } from 'lucide-react';

interface Product {
  _id: string;
  name: string;
  image: string;
}

interface LayoutItem {
  product: Product;
  x: number;
  y: number;
  scale: number;
  rotation: number;
}

const MultiProductRoomViewer = () => {
  const webcamRef = useRef<Webcam>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const [items, setItems] = useState<LayoutItem[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [showPicker, setShowPicker] = useState(false);
  const [draggingIndex, setDraggingIndex] = useState<number | null>(null);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });

  const userId = localStorage.getItem('userId') || 'guest';
  const roomType = 'Living Room';

  useEffect(() => {
    const fetchData = async () => {
      const BASE = import.meta.env.VITE_API_BASE || 'http://localhost:7000';
      const [layoutRes, productRes] = await Promise.all([
        axios.get(`${BASE}/api/layouts/get/${userId}/${roomType}`),
        axios.get(`${BASE}/api/products/ar/enabled`)
      ]);
      setItems(layoutRes.data?.items || []);
      setProducts(productRes.data || []);
    };
    fetchData();
  }, []);

  const handleMouseDown = (index: number, e: React.MouseEvent) => {
    setDraggingIndex(index);
    const rect = (e.currentTarget as HTMLImageElement).getBoundingClientRect();
    setDragOffset({
      x: e.clientX - rect.left - rect.width / 2,
      y: e.clientY - rect.top - rect.height / 2,
    });
  };

  const handleMouseUp = () => setDraggingIndex(null);

  const handleMouseMove = (e: React.MouseEvent) => {
    if (draggingIndex === null) return;
    const rect = (e.currentTarget as HTMLDivElement).getBoundingClientRect();
    const updated = [...items];
    updated[draggingIndex].x = e.clientX - rect.left - dragOffset.x;
    updated[draggingIndex].y = e.clientY - rect.top - dragOffset.y;
    setItems(updated);
  };

  const handleZoom = (i: number, factor: number) => {
    const updated = [...items];
    updated[i].scale = Math.max(0.1, updated[i].scale + factor);
    setItems(updated);
  };

  const handleRotate = (i: number) => {
    const updated = [...items];
    updated[i].rotation = (updated[i].rotation + 15) % 360;
    setItems(updated);
  };

  const saveLayout = async () => {
    const BASE = import.meta.env.VITE_API_BASE || 'http://localhost:7000';
    const payload = {
      userId,
      roomType,
      items: items.map(item => ({
        product: item.product._id,
        x: item.x,
        y: item.y,
        scale: item.scale,
        rotation: item.rotation,
      })),
    };
    try {
      await axios.post(`${BASE}/api/layouts/save`, payload);
      alert('✅ Layout saved!');
    } catch (err) {
      console.error(err);
      alert('❌ Save failed.');
    }
  };

  const captureScreenshot = () => {
    const video = webcamRef.current?.video;
    const canvas = canvasRef.current;
    if (!video || !canvas) return;

    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    items.forEach(item => {
      const img = new Image();
      img.src = item.product.image;
      img.onload = () => {
        const w = 150 * item.scale;
        const h = 150 * item.scale;
        ctx.save();
        ctx.translate(item.x, item.y);
        ctx.rotate((item.rotation * Math.PI) / 180);
        ctx.drawImage(img, -w / 2, -h / 2, w, h);
        ctx.restore();

        const url = canvas.toDataURL();
        const a = document.createElement('a');
        a.href = url;
        a.download = 'room-layout.png';
        a.click();
      };
    });
  };

  const addProductToRoom = (product: Product) => {
    setItems([
      ...items,
      {
        product,
        x: window.innerWidth / 2,
        y: window.innerHeight / 2,
        scale: 1,
        rotation: 0,
      },
    ]);
    setShowPicker(false);
  };

  return (
    <div
      className="relative w-full h-screen bg-black overflow-hidden"
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
    >
      <Webcam
        ref={webcamRef}
        audio={false}
        className="absolute top-0 left-0 w-full h-full object-cover"
        videoConstraints={{ facingMode: 'environment' }}
      />

      {items.map((item, i) => (
        <img
          key={i}
          src={item.product.image}
          alt={item.product.name}
          onMouseDown={(e) => handleMouseDown(i, e)}
          onMouseUp={handleMouseUp}
          style={{
            left: item.x,
            top: item.y,
            transform: `translate(-50%, -50%) scale(${item.scale}) rotate(${item.rotation}deg)`,
          }}
          className="absolute max-w-[20%] object-contain cursor-grab z-10"
        />
      ))}

      {/* Controls */}
      <div className="absolute bottom-4 left-1/2 -translate-x-1/2 bg-white/80 px-4 py-2 rounded-xl flex gap-4 z-20">
        <button onClick={() => setShowPicker(true)} title="Add Product" className="hover:text-blue-600">
          <PlusCircle size={20} />
        </button>
        <button onClick={saveLayout} title="Save Layout" className="hover:text-purple-600">
          <Save size={20} />
        </button>
        <button onClick={captureScreenshot} title="Screenshot" className="hover:text-green-600">
          <Camera size={20} />
        </button>
      </div>

      {/* Per-product controls */}
      {items.map((_, i) => (
        <div
          key={i}
          className="absolute bottom-24 right-4 z-20 flex flex-col gap-2 bg-black/70 p-2 rounded"
          style={{ top: `${i * 80 + 100}px` }}
        >
          <button onClick={() => handleZoom(i, 0.1)} className="text-white"><ZoomIn size={18} /></button>
          <button onClick={() => handleZoom(i, -0.1)} className="text-white"><ZoomOut size={18} /></button>
          <button onClick={() => handleRotate(i)} className="text-white"><RotateCcw size={18} /></button>
        </div>
      ))}

      <canvas ref={canvasRef} className="hidden" />

      {/* Product Picker Modal */}
      {showPicker && (
        <div className="absolute inset-0 bg-black/70 z-30 flex items-center justify-center">
          <div className="bg-white rounded-xl max-h-[80vh] w-[90vw] p-6 overflow-y-auto relative">
            <button
              onClick={() => setShowPicker(false)}
              className="absolute top-2 right-2 text-gray-600 hover:text-red-500"
            >
              <X size={20} />
            </button>
            <h2 className="text-xl font-semibold mb-4">Select a product to add</h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
              {products.map((product) => (
                <div
                  key={product._id}
                  onClick={() => addProductToRoom(product)}
                  className="cursor-pointer border rounded-lg p-2 hover:shadow-lg transition"
                >
                  <img src={product.image} alt={product.name} className="w-full h-32 object-contain" />
                  <p className="text-sm text-center mt-2">{product.name}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default MultiProductRoomViewer;
