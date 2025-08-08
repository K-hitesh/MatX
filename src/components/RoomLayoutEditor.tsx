import React, { useEffect, useRef, useState } from 'react';
import html2canvas from 'html2canvas';
import {
  RotateCcw,
  Trash,
  ZoomIn,
  ZoomOut,
  Camera,
  Layers,
  FlipHorizontal,
  X,
} from 'lucide-react';
import { Link } from 'react-router-dom';

interface Product {
  _id: string;
  name: string;
  image: string;
  surface: 'wall' | 'floor';
}

interface Props {
  products: Product[];
  onUseLayout?: (layout: any[]) => void; // Optional callback to use layout
}

const RoomLayoutEditor: React.FC<Props> = ({ products, onUseLayout }) => {
  const canvasRef = useRef<HTMLDivElement>(null);
  const [items, setItems] = useState(
    products.map((p) => ({ ...p, x: 100, y: 100, scale: 1, rotation: 0, flipped: false, z: 1 }))
  );
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [offset, setOffset] = useState({ x: 0, y: 0 });

  const handleAutoArrange = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const canvasWidth = canvas.offsetWidth;
    const canvasHeight = canvas.offsetHeight;

    const placedRects: { x: number; y: number; width: number; height: number }[] = [];

    const getRandomNonOverlappingPosition = (
      width: number,
      height: number,
      area: 'wall' | 'floor'
    ) => {
      let tries = 0;
      while (tries < 100) {
        const x = Math.random() * (canvasWidth - width);
        const y =
          area === 'wall'
            ? Math.random() * (canvasHeight * 0.4 - height)
            : canvasHeight * 0.6 + Math.random() * (canvasHeight * 0.4 - height);

        const rect = { x, y, width, height };
        const overlaps = placedRects.some(
          (r) =>
            x < r.x + r.width &&
            x + width > r.x &&
            y < r.y + r.height &&
            y + height > r.y
        );

        if (!overlaps) {
          placedRects.push(rect);
          return { x, y };
        }
        tries++;
      }
      return { x: 0, y: 0 };
    };

    const newItems = items.map((item) => {
      const { x, y } = getRandomNonOverlappingPosition(120, 120, item.surface);
      return { ...item, x, y };
    });
    setItems(newItems);
  };

  const handleDownload = async () => {
    if (!canvasRef.current) return;
    const canvas = await html2canvas(canvasRef.current);
    const link = document.createElement('a');
    link.download = 'room-layout.png';
    link.href = canvas.toDataURL();
    link.click();
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!draggingId) return;
    setItems((prev) =>
      prev.map((item) =>
        item._id === draggingId
          ? { ...item, x: e.clientX - offset.x, y: e.clientY - offset.y }
          : item
      )
    );
  };

  const handleMouseUp = () => setDraggingId(null);

  const updateItem = (id: string, changes: Partial<typeof items[0]>) => {
    setItems((prev) => prev.map((item) => (item._id === id ? { ...item, ...changes } : item)));
  };

  const removeItem = (id: string) => {
    setItems((prev) => prev.filter((item) => item._id !== id));
  };

  const clearAll = () => setItems([]);

  useEffect(() => {
    handleAutoArrange();
  }, []);

  return (
    <div className="p-4 space-y-4">
      <div className="flex gap-4 flex-wrap">
        <button
          onClick={handleAutoArrange}
          className="bg-purple-600 text-white px-4 py-2 rounded shadow hover:bg-purple-700"
        >
          🧠 Auto Arrange
        </button>
        <button
          onClick={handleDownload}
          className="bg-green-600 text-white px-4 py-2 rounded shadow hover:bg-green-700"
        >
          📸 Export Layout
        </button>
        <button
          onClick={clearAll}
          className="bg-red-600 text-white px-4 py-2 rounded shadow hover:bg-red-700"
        >
          <X size={16} /> Clear All
        </button>
        {onUseLayout && (
          <button
            onClick={() => onUseLayout(items)}
            className="bg-blue-700 text-white px-4 py-2 rounded shadow hover:bg-blue-800"
          >
            ✅ Use This Layout
          </button>
        )}
        <Link
          to="/room-tour-viewer"
          className="bg-blue-600 text-white px-4 py-2 rounded shadow hover:bg-blue-700"
        >
          ▶️ Start AR Tour
        </Link>
      </div>

      <div
        id="layout-canvas"
        ref={canvasRef}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        className="relative w-full h-[80vh] border border-gray-300 rounded-xl bg-white overflow-hidden"
      >
        {items.map((item, index) => (
          <div
            key={item._id + '-' + index}
            className="product-box absolute p-2 rounded shadow bg-white flex flex-col items-center justify-center border border-gray-200"
            data-surface={item.surface}
            style={{
              width: 120,
              height: 120,
              left: item.x,
              top: item.y,
              transform: `translate(-50%, -50%) scale(${item.scale}) rotate(${item.rotation}deg)`,
              cursor: 'move',
              zIndex: item.z,
              transformOrigin: 'center',
            }}
            onMouseDown={(e) => {
              setDraggingId(item._id);
              setOffset({ x: e.clientX - item.x, y: e.clientY - item.y });
            }}
          >
            <img
              src={item.image}
              alt={item.name}
              className={`w-full h-[80px] object-contain ${item.flipped ? 'scale-x-[-1]' : ''}`}
            />
            <p className="text-xs mt-1 text-center">{item.name}</p>
            <div className="flex gap-1 mt-1">
              <button onClick={() => updateItem(item._id, { scale: item.scale + 0.1 })}>
                <ZoomIn size={16} />
              </button>
              <button onClick={() => updateItem(item._id, { scale: Math.max(0.1, item.scale - 0.1) })}>
                <ZoomOut size={16} />
              </button>
              <button onClick={() => updateItem(item._id, { rotation: (item.rotation + 15) % 360 })}>
                <RotateCcw size={16} />
              </button>
              <button onClick={() => updateItem(item._id, { flipped: !item.flipped })}>
                <FlipHorizontal size={16} />
              </button>
              <button onClick={() => updateItem(item._id, { z: item.z + 1 })}>
                <Layers size={16} />
              </button>
              <button onClick={() => removeItem(item._id)}>
                <Trash size={16} />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default RoomLayoutEditor;