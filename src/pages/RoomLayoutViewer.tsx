import React, { useEffect, useRef, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import Webcam from 'react-webcam';
import axios from 'axios';
import {
  RotateCcw,
  Download,
  Undo,
  Volume2,
  VolumeX,
  ChevronLeft,
  ChevronRight,
  Bot,
} from 'lucide-react';
import { motion, useAnimation } from 'framer-motion';

interface LayoutItem {
  product: {
    _id: string;
    name: string;
    image: string;
    price?: number;
  };
  x: number;
  y: number;
  scale: number;
  rotation: number;
}

const RoomLayoutViewer = () => {
  const { memoryId } = useParams();
  const navigate = useNavigate();
  const webcamRef = useRef<Webcam>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const [items, setItems] = useState<LayoutItem[]>([]);
  const [currentStep, setCurrentStep] = useState(0);
  const [roomType, setRoomType] = useState('');
  const [replayKey, setReplayKey] = useState(Date.now());
  const [isReversed, setIsReversed] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [isSmartSort, setIsSmartSort] = useState(false);
  const cameraControls = useAnimation();

  const userId = localStorage.getItem('userId') || 'guest';
  const BASE = import.meta.env.VITE_API_BASE || 'http://localhost:7000';

  useEffect(() => {
    if (!memoryId) return;
    const endpoint = isSmartSort
      ? `${BASE}/api/rooms/memory/reorder/${memoryId}`
      : `${BASE}/api/rooms/memory/view/${memoryId}`;

    axios
      .get(endpoint)
      .then((res) => {
        setRoomType(res.data.roomType);
        setItems(res.data.items);
        setCurrentStep(1);
        speakProduct(res.data.items[0]);
      })
      .catch((err) => console.error('Failed to fetch memory layout:', err));
  }, [memoryId, replayKey, isSmartSort]);

  const visibleItems = isReversed
    ? [...items].reverse().slice(0, currentStep)
    : items.slice(0, currentStep);

  const goNext = () => {
    const next = Math.min(currentStep + 1, items.length);
    setCurrentStep(next);
    speakProduct(visibleItems[next - 1]);
  };

  const goPrev = () => {
    const prev = Math.max(currentStep - 1, 1);
    setCurrentStep(prev);
    speakProduct(visibleItems[prev - 1]);
  };

  const speakProduct = (item?: LayoutItem) => {
    if (isMuted || !item) return;
    const msg = new SpeechSynthesisUtterance(
      `${item.product.name}, priced at ₹${item.product.price || 'N/A'}`
    );
    msg.lang = 'en-IN';
    msg.rate = 0.9;
    window.speechSynthesis.speak(msg);
  };

  const resetTour = () => setReplayKey(Date.now());
  const toggleReverse = () => {
    setIsReversed(!isReversed);
    setReplayKey(Date.now());
  };
  const toggleMute = () => {
    window.speechSynthesis.cancel();
    setIsMuted(!isMuted);
  };
  const toggleSmartSort = () => setIsSmartSort((prev) => !prev);

  const captureTourImage = (save = false) => {
    const video = webcamRef.current?.video;
    const canvas = canvasRef.current;
    if (!video || !canvas) return;

    canvas.width = video.videoWidth * 2;
    canvas.height = video.videoHeight * 2;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    visibleItems.forEach((item) => {
      const img = new Image();
      img.src = item.product.image;
      img.onload = async () => {
        const w = 300 * item.scale;
        const h = 300 * item.scale;
        ctx.save();
        ctx.translate(item.x * 2, item.y * 2);
        ctx.rotate((item.rotation * Math.PI) / 180);
        ctx.drawImage(img, -w / 2, -h / 2, w, h);
        ctx.restore();

        const url = canvas.toDataURL();
        if (save) {
          await axios.post(`${BASE}/api/rooms/session`, {
            userId,
            roomType,
            screenshot: url,
            products: visibleItems.map((i) => i.product),
          });
          alert('🧠 Walkthrough saved to history!');
        } else {
          const a = document.createElement('a');
          a.href = url;
          a.download = 'room-tour.png';
          a.click();
        }
      };
    });
  };

  return (
    <div className="relative w-full h-screen bg-black overflow-hidden">
      <audio autoPlay loop muted={isMuted} src="/audio/ambient-tour.mp3" className="hidden" />

      <motion.div animate={cameraControls} className="absolute top-0 left-0 w-full h-full z-0 scale-110">
        <Webcam
          ref={webcamRef}
          audio={false}
          className="w-full h-full object-cover"
          videoConstraints={{ facingMode: 'environment' }}
        />
      </motion.div>

      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.5, duration: 1 }}
        className="absolute top-4 left-1/2 -translate-x-1/2 bg-white/90 text-black px-4 py-2 rounded-xl shadow z-20 text-sm font-medium"
      >
        Room Layout View - {roomType}
      </motion.div>

      {visibleItems.map((item, i) => (
        <motion.img
          key={i}
          src={item.product.image}
          alt={item.product.name}
          initial={{ opacity: 0, scale: 0.5 }}
          animate={{ opacity: 1, scale: item.scale }}
          transition={{ duration: 0.5 }}
          style={{
            left: item.x,
            top: item.y,
            transform: `translate(-50%, -50%) rotate(${item.rotation}deg)`,
          }}
          className="absolute max-w-[20%] object-contain z-10"
        />
      ))}

      {visibleItems.map((item, i) => (
        <motion.div
          key={`label-${i}`}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: i * 0.2 + 0.4 }}
          style={{ left: item.x, top: item.y + 90 }}
          className="absolute text-xs text-white bg-black/70 px-2 py-1 rounded z-20"
        >
          {item.product.name} {item.product.price ? ` - ₹${item.product.price}` : ''}
        </motion.div>
      ))}

      {/* CONTROLS */}
      <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-30 flex flex-col gap-2 items-center">
        <input
          type="range"
          min={0}
          max={items.length}
          value={currentStep}
          onChange={(e) => setCurrentStep(Number(e.target.value))}
          className="w-[300px]"
        />

        <div className="flex gap-2 mt-2 flex-wrap justify-center">
          <button onClick={goPrev} className="bg-gray-700 text-white px-3 py-2 rounded-full">
            <ChevronLeft size={18} />
          </button>
          <button onClick={goNext} className="bg-gray-700 text-white px-3 py-2 rounded-full">
            <ChevronRight size={18} />
          </button>
          <button onClick={resetTour} className="bg-yellow-600 text-white px-3 py-2 rounded-full">
            <RotateCcw size={18} />
          </button>
          <button onClick={toggleReverse} className="bg-purple-600 text-white px-3 py-2 rounded-full">
            <Undo size={18} />
          </button>
          <button onClick={() => captureTourImage(false)} className="bg-blue-600 text-white px-3 py-2 rounded-full">
            <Download size={18} />
          </button>
          <button onClick={() => captureTourImage(true)} className="bg-green-600 text-white px-3 py-2 rounded-full">
            💾
          </button>
          <button onClick={toggleMute} className="bg-gray-800 text-white px-3 py-2 rounded-full">
            {isMuted ? <VolumeX size={18} /> : <Volume2 size={18} />}
          </button>
          <button onClick={toggleSmartSort} className="bg-indigo-600 text-white px-3 py-2 rounded-full">
            <Bot size={18} /> {isSmartSort ? 'AI On' : 'AI Off'}
          </button>
          <button onClick={() => navigate('/room-tour')} className="bg-red-600 text-white px-3 py-2 rounded-full">
            ⛔
          </button>
        </div>
      </div>

      <canvas ref={canvasRef} className="hidden" />
    </div>
  );
};

export default RoomLayoutViewer;
