import React, { useEffect, useRef, useState } from 'react';
import * as bodyPix from '@tensorflow-models/body-pix';
import * as cocoSsd from '@tensorflow-models/coco-ssd';
import '@tensorflow/tfjs-backend-webgl';
import * as tf from '@tensorflow/tfjs';
import Webcam from 'react-webcam';
import { Loader } from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';

const RoomAIDetect = () => {
  const webcamRef = useRef<Webcam>(null);
  const [posture, setPosture] = useState<string>('');
  const [surface, setSurface] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const productId = searchParams.get('product');

  useEffect(() => {
    let interval: NodeJS.Timer;

    const detect = async () => {
      await tf.ready();
      const segmentationNet = await bodyPix.load();
      const objectNet = await cocoSsd.load();
      setLoading(false);

      interval = setInterval(async () => {
        if (
          webcamRef.current &&
          webcamRef.current.video &&
          webcamRef.current.video.readyState === 4
        ) {
          const video = webcamRef.current.video;

          const segmentation = await segmentationNet.segmentPersonParts(video);
          const torsoPart = segmentation.data.includes(12) || segmentation.data.includes(13);
          const upperBodyPart = segmentation.data.includes(0) || segmentation.data.includes(1);

          if (torsoPart && upperBodyPart) {
            const postureStatus =
              segmentation.data.filter(p => p === 0 || p === 1).length >
              segmentation.data.filter(p => p === 12 || p === 13).length
                ? 'Standing'
                : 'Sitting';
            setPosture(postureStatus);
          }

          const predictions = await objectNet.detect(video);
          const floorObj = predictions.find(p => p.class === 'floor' || p.class === 'carpet');
          const wallObj = predictions.find(p => p.class === 'wall' || p.class === 'tv');

          if (wallObj) setSurface('Wall');
          else if (floorObj) setSurface('Floor');
        }
      }, 1500);
    };

    detect();
    return () => clearInterval(interval);
  }, []);

  const handleStartAR = () => {
    if (productId) {
      navigate(`/room-viewer/${productId}`, {
        state: { posture, surfaceType: surface, roomType: 'AI' },
      });
    } else {
      alert('Product ID missing in URL!');
    }
  };

  return (
    <div className="relative w-full min-h-screen bg-black text-white flex flex-col items-center justify-center overflow-hidden">
      <Webcam
        ref={webcamRef}
        audio={false}
        screenshotFormat="image/jpeg"
        className="absolute top-0 left-0 w-full h-full object-cover z-0"
        videoConstraints={{ facingMode: 'environment' }}
      />

      <AnimatePresence>
        {loading && (
          <motion.div
            key="loading"
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="text-center z-10"
          >
            <Loader className="animate-spin mb-2" />
            Loading AI Posture Detection...
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {!loading && (
          <motion.div
            key="results"
            initial={{ opacity: 0, y: 40 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="relative z-10 bg-white/90 text-black px-6 py-4 mt-4 rounded-xl shadow-xl text-center"
          >
            <motion.h2 layout className="text-lg font-semibold">
              🧍 Detected Posture: {posture || '...'}
            </motion.h2>
            <motion.h3 layout className="text-sm mt-1">
              🧱 Surface: {surface || '...'}
            </motion.h3>

            <motion.button
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              disabled={!posture || !surface}
              onClick={handleStartAR}
              className="mt-4 bg-black text-white px-4 py-2 rounded hover:bg-blue-600 transition disabled:opacity-50"
            >
              🚀 Start AR Viewer
            </motion.button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default RoomAIDetect;
