import React, { useEffect, useRef, useState } from 'react';
import axios from 'axios';
import { useSearchParams, Link } from 'react-router-dom';
import { RotateCcw, Trash, ZoomIn, ZoomOut, Save, Camera, LayoutDashboard } from 'lucide-react';
import html2canvas from 'html2canvas';
import RoomLayoutEditor from '@/components/RoomLayoutEditor'; // ✅ Import editor

const MOCK_USER_ID = 'user123';

const RoomLayoutPlanner = () => {
  const [products, setProducts] = useState<any[]>([]);
  const [items, setItems] = useState<any[]>([]);
  const [draggingId, setDraggingId] = useState<number | null>(null);
  const [searchParams] = useSearchParams();
  const roomType = searchParams.get('room');
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [background, setBackground] = useState<string | null>(null);
  const [showEditor, setShowEditor] = useState(false); // 👈 Editor toggle
  const plannerRef = useRef<HTMLDivElement>(null);

  const BASE_URL = import.meta.env.VITE_API_BASE || 'http://localhost:7000';

  useEffect(() => {
    if (!roomType) return;
    axios
      .get(`${BASE_URL}/api/layouts/recommend/${roomType}`)
      .then((res) => setProducts(res.data))
      .catch((err) => console.error(err));
  }, [roomType]);

  useEffect(() => {
    if (!roomType) return;
    axios
      .get(`${BASE_URL}/api/layouts/load`, {
        params: { userId: MOCK_USER_ID, roomType },
      })
      .then((res) => setItems(res.data))
      .catch(() => setItems([]));
  }, [roomType]);

  useEffect(() => {
    const bg = localStorage.getItem('roomScreenshot');
    if (bg) setBackground(bg);
  }, []);

  const addItem = (product: any) => {
    const id = Date.now();
    setItems((prev) => [
      ...prev,
      { id, product, x: 200, y: 200, scale: 1, rotation: 0 },
    ]);
  };

  const updateItem = (id: number, changes: Partial<typeof items[0]>) => {
    setItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, ...changes } : item))
    );
  };

  const removeItem = (id: number) =>
    setItems((prev) => prev.filter((item) => item.id !== id));

  const handleSaveLayout = async () => {
    if (!roomType) return alert('Room type is missing.');
    try {
      await axios.post(`${BASE_URL}/api/layouts/save`, {
        userId: MOCK_USER_ID,
        roomType,
        layout: items,
      });
      alert('💾 Layout saved successfully!');
    } catch {
      alert('❌ Failed to save layout');
    }
  };

  const handleExportImage = async () => {
    if (!plannerRef.current) return;
    const canvas = await html2canvas(plannerRef.current);
    const link = document.createElement('a');
    link.download = 'room-layout.jpg';
    link.href = canvas.toDataURL();
    link.click();
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (draggingId !== null) {
      updateItem(draggingId, {
        x: e.clientX - offset.x,
        y: e.clientY - offset.y,
      });
    }
  };

  const handleMouseUp = () => setDraggingId(null);

  return (
    <div className="relative w-full min-h-screen bg-gray-100">
      <h1 className="text-xl font-semibold px-4 pt-4">
        🛋️ Room Layout Planner - {roomType}
      </h1>

      <div className="px-4 py-2 flex items-center gap-4">
        <button
          onClick={handleSaveLayout}
          className="flex items-center gap-2 bg-green-600 text-white px-4 py-2 rounded hover:bg-green-700"
        >
          <Save size={18} />
          Save Layout
        </button>

        <button
          onClick={handleExportImage}
          className="flex items-center gap-2 bg-purple-600 text-white px-4 py-2 rounded hover:bg-purple-700"
        >
          <Camera size={18} />
          Export Layout
        </button>

        <button
          onClick={() => setShowEditor(true)}
          className="flex items-center gap-2 bg-pink-600 text-white px-4 py-2 rounded hover:bg-pink-700"
        >
          <LayoutDashboard size={18} />
          AI Auto Arrange
        </button>

        <Link
          to="/room-tour-viewer"
          className="flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700"
        >
          ▶️ Start Room Tour
        </Link>
      </div>

      <div className="p-4 flex gap-4 overflow-x-auto">
        {products.map((product) => (
          <div
            key={product._id}
            className="w-32 min-w-[8rem] bg-white rounded shadow p-2 text-center"
          >
            <img
              src={product.image}
              alt={product.name}
              className="w-full h-20 object-contain mb-1"
            />
            <p className="text-xs font-medium">{product.name}</p>
            <button
              onClick={() => addItem(product)}
              className="mt-1 text-xs bg-blue-500 text-white px-2 py-1 rounded"
            >
              Add to Room
            </button>
          </div>
        ))}
      </div>

      <div
        ref={plannerRef}
        className="relative w-full h-[70vh] bg-white border rounded m-4 overflow-hidden"
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
      >
        {background && (
          <img
            src={background}
            alt="room"
            className="absolute inset-0 w-full h-full object-cover z-0 pointer-events-none"
          />
        )}

        {items.map((item) => (
          <div
            key={item.id}
            className="absolute cursor-move z-10"
            style={{
              top: item.y,
              left: item.x,
              transform: `translate(-50%, -50%) scale(${item.scale}) rotate(${item.rotation}deg)`,
            }}
            onMouseDown={(e) => {
              setDraggingId(item.id);
              setOffset({
                x: e.clientX - item.x,
                y: e.clientY - item.y,
              });
            }}
          >
            <img
              src={item.product.image}
              alt={item.product.name}
              className="max-w-[120px]"
            />
            <div className="flex justify-center mt-1 gap-2">
              <button onClick={() => updateItem(item.id, { scale: item.scale + 0.1 })}>
                <ZoomIn size={16} />
              </button>
              <button
                onClick={() =>
                  updateItem(item.id, { scale: Math.max(0.1, item.scale - 0.1) })
                }
              >
                <ZoomOut size={16} />
              </button>
              <button onClick={() => updateItem(item.id, { rotation: (item.rotation + 15) % 360 })}>
                <RotateCcw size={16} />
              </button>
              <button onClick={() => removeItem(item.id)}>
                <Trash size={16} />
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* 🧠 Room Layout Editor Modal */}
      {showEditor && (
        <div className="fixed inset-0 bg-black bg-opacity-70 z-50 flex items-center justify-center p-8">
          <div className="relative bg-white rounded-xl shadow-xl w-full max-w-6xl h-[90vh] overflow-auto">
            <button
              onClick={() => setShowEditor(false)}
              className="absolute top-2 right-2 bg-red-600 text-white px-3 py-1 rounded"
            >
              Close
            </button>
            <RoomLayoutEditor products={products} />
          </div>
        </div>
      )}
    </div>
  );
};

export default RoomLayoutPlanner;
