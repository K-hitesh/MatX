import React, { useEffect, useRef, useState } from 'react';
import Webcam from 'react-webcam';
import axios from 'axios';
import { RotateCcw, Download, Undo } from 'lucide-react';
import { motion, useAnimation } from 'framer-motion';
import { useParams } from 'react-router-dom';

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

const RoomTourViewer = () => {
  const webcamRef = useRef<Webcam>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [items, setItems] = useState<LayoutItem[]>([]);
  const [visibleItems, setVisibleItems] = useState<LayoutItem[]>([]);
  const [index, setIndex] = useState(0);
  const [replayKey, setReplayKey] = useState(Date.now());
  const [isReversed, setIsReversed] = useState(false);
  const [screenshot, setScreenshot] = useState<string | null>(null);

  const userId = localStorage.getItem('userId') || 'guest';
  //const urlParams = new URLSearchParams(window.location.search);
  //const roomType = urlParams.get('room') || 'Living Room';
const { memoryId } = useParams();

  const cameraControls = useAnimation();

  useEffect(() => {
    const fetchLayout = async () => {
      const BASE = import.meta.env.VITE_API_BASE || 'http://localhost:7000';
      const res = await axios.get(`${BASE}/api/layouts/get/${userId}/${roomType}`);
      setItems(res.data?.items || []);
    };
    fetchLayout();
  }, [replayKey]);

  useEffect(() => {
    if (!items.length) return;

    const direction = isReversed ? [...items].reverse() : items;

    setVisibleItems([]);
    setIndex(0);

    const interval = setInterval(() => {
      setVisibleItems((prev) => [...prev, direction[index]]);
      setIndex((prev) => prev + 1);
      if (index + 1 >= direction.length) clearInterval(interval);
    }, 1000);

    cameraControls.start({
      scale: [1.2, 1],
      x: [0, -20],
      transition: { duration: direction.length * 1.2, ease: 'easeInOut' },
    });

    return () => clearInterval(interval);
  }, [items, isReversed]);

  const resetTour = () => {
    setReplayKey(Date.now());
  };

  const toggleReverse = () => {
    setIsReversed(!isReversed);
    setReplayKey(Date.now());
  };

  const captureTourImage = (save = false) => {
    const video = webcamRef.current?.video;
    const canvas = canvasRef.current;
    if (!video || !canvas) return;

    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    visibleItems.forEach((item) => {
      const img = new Image();
      img.src = item.product.image;
      img.onload = async () => {
        const w = 150 * item.scale;
        const h = 150 * item.scale;
        ctx.save();
        ctx.translate(item.x, item.y);
        ctx.rotate((item.rotation * Math.PI) / 180);
        ctx.drawImage(img, -w / 2, -h / 2, w, h);
        ctx.restore();

        const url = canvas.toDataURL();
        if (save) {
          setScreenshot(url);
          await saveWalkthroughSession(url);
        } else {
          const a = document.createElement('a');
          a.href = url;
          a.download = 'room-tour.png';
          a.click();
        }
      };
    });
  };

  const saveWalkthroughSession = async (imageData: string) => {
    try {
      const BASE = import.meta.env.VITE_API_BASE || 'http://localhost:7000';
      await axios.post(`${BASE}/api/rooms/session`, {
        userId,
        roomType,
        screenshot: imageData,
        products: visibleItems.map((i) => i.product),
      });
      alert('🧠 Walkthrough saved to history!');
    } catch (err) {
      console.error('Failed to save walkthrough session', err);
    }
  };

  return (
    <div className="relative w-full h-screen bg-black overflow-hidden">
      <audio autoPlay loop src="/audio/ambient-tour.mp3" className="hidden" />

      <motion.div
        animate={cameraControls}
        className="absolute top-0 left-0 w-full h-full z-0 scale-110"
      >
        <Webcam
          ref={webcamRef}
          audio={false}
          className="w-full h-full object-cover"
          videoConstraints={{ facingMode: 'environment' }}
        />
      </motion.div>

      {visibleItems.map((item, i) => (
        <motion.img
          key={i}
          src={item.product.image}
          alt={item.product.name}
          initial={{ opacity: 0, scale: 0.5 }}
          animate={{ opacity: 1, scale: item.scale }}
          transition={{ duration: 0.5, delay: i * 0.2 }}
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

      <div className="absolute top-4 left-1/2 -translate-x-1/2 bg-white/90 text-black px-4 py-2 rounded-xl shadow z-20 text-sm font-medium">
        Room Tour Playback - {roomType}
      </div>

      <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-30 flex gap-4">
        <button
          onClick={resetTour}
          className="bg-yellow-600 text-white px-3 py-2 rounded-full hover:bg-yellow-700"
          title="Replay"
        >
          <RotateCcw size={18} />
        </button>
        <button
          onClick={toggleReverse}
          className="bg-purple-600 text-white px-3 py-2 rounded-full hover:bg-purple-700"
          title="Reverse Playback"
        >
          <Undo size={18} />
        </button>
        <button
          onClick={() => captureTourImage(false)}
          className="bg-blue-600 text-white px-3 py-2 rounded-full hover:bg-blue-700"
          title="Download Screenshot"
        >
          <Download size={18} />
        </button>
        <button
          onClick={() => captureTourImage(true)}
          className="bg-green-600 text-white px-3 py-2 rounded-full hover:bg-green-700"
          title="Save Tour Session"
        >
          💾
        </button>
      </div>

      <canvas ref={canvasRef} className="hidden" />
    </div>
  );
};

export default RoomTourViewer;
