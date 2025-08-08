import React, { useEffect, useRef, useState, useCallback } from 'react';
import Webcam from 'react-webcam';
import axios from 'axios';
import * as tf from '@tensorflow/tfjs';
import * as cocoSsd from '@tensorflow-models/coco-ssd';
import jsPDF from 'jspdf';

// Ensure <model-viewer> is loaded in your public/index.html or similar:
// <script type="module" src="https://ajax.googleapis.com/ajax/libs/model-viewer/1.13.0/model-viewer.min.js"></script>

// Type declarations for MediaPipe (if not globally available or using a specific npm package)
declare global {
  namespace selfieSegmentation {
    class SelfieSegmentation {
      constructor(config: { locateFile: (path: string) => string });
      setOptions(options: { modelSelection: number });
      onResults(results: (results: any) => void): void;
      send(input: { image: HTMLVideoElement }): Promise<void>;
    }
  }
}

const BASE_URL = 'http://localhost:7000';
const SNAP_THRESHOLD = 30;
const AUTOSAVE_DEBOUNCE_TIME = 3000; // 3 seconds

interface LayoutItem {
  product: string;
  image: string;
  name: string;
  price: number;
  isArEnabled: boolean;
  x: number;
  y: number;
  scale: number;
  rotation: number;
  visible: boolean;
  glbUrl?: string; // Added glbUrl for AR models
}

// Custom Modal component to replace alert()
const CustomModal: React.FC<{ message: string; onClose: () => void }> = ({ message, onClose }) => {
  return (
    <div className="fixed inset-0 bg-black bg-opacity-75 flex items-center justify-center z-[100]">
      <div className="bg-white p-6 rounded-lg shadow-xl text-center max-w-sm">
        <p className="text-lg font-semibold mb-4 text-gray-800">{message}</p>
        <button
          onClick={onClose}
          className="bg-blue-600 text-white px-5 py-2 rounded-md hover:bg-blue-700 transition duration-200"
        >
          OK
        </button>
      </div>
    </div>
  );
};

const RoomViewer = () => {
  const userId = 'test-user';
  const webcamRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null); // For screenshots
  const segmentationCanvasRef = useRef<HTMLCanvasElement | null>(null); // For segmentation mask
  const measurementOverlayCanvasRef = useRef<HTMLCanvasElement | null>(null); // New canvas for measurement lines
  const containerRef = useRef<HTMLDivElement | null>(null);

  const [model, setModel] = useState<any>(null); // COCO-SSD model
  const [selfieSegmentation, setSelfieSegmentation] = useState<selfieSegmentation.SelfieSegmentation | null>(null); // MediaPipe model
  const [roomType, setRoomType] = useState('Generic');
  const [layoutItems, setLayoutItems] = useState<LayoutItem[]>([]);
  const [suggestedProducts, setSuggestedProducts] = useState<any[]>([]);
  const [undoStack, setUndoStack] = useState<LayoutItem[][]>([]);
  const [redoStack, setRedoStack] = useState<LayoutItem[][]>([]);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [selectedItemIndex, setSelectedItemIndex] = useState<number | null>(null);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  const [measurePoints, setMeasurePoints] = useState<{ x: number; y: number }[]>([]);
  const [distance, setDistance] = useState<number | null>(null); // Distance in pixels
  const [realWorldDistance, setRealWorldDistance] = useState<number | null>(null); // Distance in real units
  const [unit, setUnit] = useState<'cm' | 'inch'>('cm');
  const [pixelsPerUnit, setPixelsPerUnit] = useState<number>(50); // Calibration: 50 pixels = 1 unit (cm/inch)
  const [savedSnapshots, setSavedSnapshots] = useState<{ id: string; url: string }[]>([]);
  const [isDetecting, setIsDetecting] = useState(false);
  const [loadingMessage, setLoadingMessage] = useState<string | null>(null);
  const [showARModal, setShowARModal] = useState(false);
  const [selectedARProduct, setSelectedARProduct] = useState<LayoutItem | null>(null);
  const [modalMessage, setModalMessage] = useState<string | null>(null);
  const [showOnlyARProducts, setShowOnlyARProducts] = useState(false);
  const [showSurfaceDetection, setShowSurfaceDetection] = useState(false); // Toggle for surface visualization
  const [isMeasurementMode, setIsMeasurementMode] = useState(false); // Toggle for measurement mode
  const [aiLayoutSuggestions, setAiLayoutSuggestions] = useState<string | null>(null); // New: AI layout suggestions
  const [aiLayoutLoading, setAiLayoutLoading] = useState(false); // New: Loading state for AI layout

  // Load TensorFlow COCO-SSD model
  useEffect(() => {
    const loadCocoSsdModel = async () => {
      setLoadingMessage("Loading AI models...");
      await tf.ready();
      const loadedModel = await cocoSsd.load();
      setModel(loadedModel);
      setLoadingMessage(null);
    };
    loadCocoSsdModel();
  }, []);

  // Initialize MediaPipe Selfie Segmentation
  useEffect(() => {
    if (typeof (window as any).SelfieSegmentation !== 'undefined' && !selfieSegmentation) {
      const mpSelfieSegmentation = new (window as any).SelfieSegmentation({
        locateFile: (file: string) => `https://cdn.jsdelivr.net/npm/@mediapipe/selfie_segmentation/${file}`,
      });
      mpSelfieSegmentation.setOptions({ modelSelection: 1 }); // 0 for general, 1 for landscape
      setSelfieSegmentation(mpSelfieSegmentation);
    } else if (selfieSegmentation) {
      // If already initialized, do nothing
    } else {
      console.warn("MediaPipe SelfieSegmentation not found globally. Ensure script is loaded.");
      setModalMessage("MediaPipe library not loaded. Surface detection will not work.");
    }
  }, [selfieSegmentation]);


  // Start camera stream
  useEffect(() => {
    const startCamera = async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'environment' },
          audio: false,
        });
        if (webcamRef.current) webcamRef.current.srcObject = stream;
      } catch (err) {
        console.error('Error accessing camera:', err);
        setModalMessage('Failed to access camera. Please ensure camera permissions are granted.');
      }
    };
    startCamera();
  }, []);

  // Infer room type based on detected objects
  const inferRoomType = useCallback((labels: string[]) => {
    if (labels.includes('bed')) return 'Bedroom';
    if (labels.includes('couch') || labels.includes('tv')) return 'Living Room';
    if (labels.includes('dining table')) return 'Dining Room';
    if (labels.includes('toilet') || labels.includes('sink')) return 'Bathroom';
    if (labels.includes('oven') || labels.includes('refrigerator')) return 'Kitchen';
    return 'Generic';
  }, []);

  // Periodically detect room type using the AI model (COCO-SSD)
  useEffect(() => {
    if (!model || !webcamRef.current) return;

    let animationFrameId: number;

    const detectRoomType = async () => {
      if (webcamRef.current && webcamRef.current.readyState === 4) {
        setIsDetecting(true);
        setLoadingMessage("Detecting Room Type...");
        try {
          const predictions = await model.detect(webcamRef.current);
          const labels = predictions.map((p: any) => p.class);
          const inferred = inferRoomType(labels);
          if (inferred !== roomType) {
            setRoomType(inferred);
            console.log("Detected room type:", inferred);
          }
        } catch (error) {
          console.error("Error during object detection:", error);
        } finally {
          setIsDetecting(false);
          setLoadingMessage(null);
        }
      }
      animationFrameId = requestAnimationFrame(detectRoomType);
    };

    animationFrameId = requestAnimationFrame(detectRoomType);
    return () => cancelAnimationFrame(animationFrameId);
  }, [model, roomType, inferRoomType]);

  // Real Surface Detection (MediaPipe) and rendering
  useEffect(() => {
    if (!selfieSegmentation || !webcamRef.current || !segmentationCanvasRef.current) return;

    const video = webcamRef.current;
    const canvas = segmentationCanvasRef.current;
    const ctx = canvas.getContext('2d');

    if (!ctx) return;

    const renderSegmentation = (results: any) => {
      if (!ctx || !video || !canvas) return;

      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;

      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.save();

      // Draw the original video frame
      ctx.drawImage(results.image, 0, 0, canvas.width, canvas.height);

      if (showSurfaceDetection && results.segmentationMask) {
        ctx.globalCompositeOperation = 'destination-atop';
        ctx.drawImage(results.segmentationMask, 0, 0, canvas.width, canvas.height);

        ctx.globalCompositeOperation = 'source-over';
        ctx.fillStyle = 'rgba(0, 255, 0, 0.3)'; // Semi-transparent green
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }
      ctx.restore();
    };

    selfieSegmentation.onResults(renderSegmentation);

    const sendToMediaPipe = async () => {
      if (video.readyState === 4) {
        await selfieSegmentation.send({ image: video });
      }
      requestAnimationFrame(sendToMediaPipe);
    };

    sendToMediaPipe();
    return () => { /* Cleanup for requestAnimationFrame loop */ };
  }, [selfieSegmentation, showSurfaceDetection]);

  // Drawing measurement points and line
  useEffect(() => {
    const canvas = measurementOverlayCanvasRef.current;
    const ctx = canvas?.getContext('2d');

    if (!ctx || !canvas) return;

    if (webcamRef.current) {
      canvas.width = webcamRef.current.videoWidth;
      canvas.height = webcamRef.current.videoHeight;
    }

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    if (measurePoints.length > 0) {
      measurePoints.forEach(point => {
        ctx.beginPath();
        ctx.arc(point.x, point.y, 5, 0, 2 * Math.PI);
        ctx.fillStyle = 'red';
        ctx.fill();
        ctx.strokeStyle = 'white';
        ctx.lineWidth = 2;
        ctx.stroke();
      });

      if (measurePoints.length === 2) {
        ctx.beginPath();
        ctx.moveTo(measurePoints[0].x, measurePoints[0].y);
        ctx.lineTo(measurePoints[1].x, measurePoints[1].y);
        ctx.strokeStyle = 'red';
        ctx.lineWidth = 3;
        ctx.stroke();

        if (realWorldDistance !== null) {
          const midX = (measurePoints[0].x + measurePoints[1].x) / 2;
          const midY = (measurePoints[0].y + measurePoints[1].y) / 2;
          ctx.fillStyle = 'white';
          ctx.font = '16px Arial';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'bottom';
          ctx.fillText(`${realWorldDistance.toFixed(2)} ${unit}`, midX, midY - 10);
        }
      }
    }
  }, [measurePoints, realWorldDistance, unit]);


  // Fetch suggested products based on room type
  useEffect(() => {
    const fetchSuggestions = async () => {
      try {
        setLoadingMessage(`Fetching suggestions for ${roomType}...`);
        const res = await axios.get(`${BASE_URL}/api/products/suggest?roomType=${roomType}`);
        const productsWithGlb = res.data.map((p: any) => ({
          ...p,
          glbUrl: p.glbUrl || 'https://modelviewer.dev/shared-assets/models/Astronaut.glb',
          isArEnabled: p.isArEnabled !== undefined ? p.isArEnabled : true,
        }));
        setSuggestedProducts(productsWithGlb);
        setLoadingMessage(null);
      } catch (e) {
        console.warn('Suggestion fetch failed:', e);
        setLoadingMessage(null);
        setModalMessage('Failed to load product suggestions.');
      }
    };
    fetchSuggestions();
  }, [roomType]);

  // Auto-save layout with debounce
  useEffect(() => {
    const handler = setTimeout(() => {
      if (layoutItems.length > 0) {
        saveLayout(false);
      }
    }, AUTOSAVE_DEBOUNCE_TIME);

    return () => {
      clearTimeout(handler);
    };
  }, [layoutItems]); // eslint-disable-line react-hooks/exhaustive-deps -- saveLayout is memoized

  // Push current layout state to undo stack
  const pushUndo = useCallback(() => {
    setUndoStack(prev => [...prev, layoutItems]);
    setRedoStack([]);
  }, [layoutItems]);

  // Snap to nearby items or grid (simplified for now)
  const snapToNearby = useCallback((index: number, newX: number, newY: number) => {
    let snappedX = newX;
    let snappedY = newY;
    layoutItems.forEach((item, i) => {
      if (i !== index) {
        if (Math.abs(item.x - newX) < SNAP_THRESHOLD) snappedX = item.x;
        if (Math.abs(item.y - newY) < SNAP_THRESHOLD) snappedY = item.y;
      }
    });
    return { x: snappedX, y: snappedY };
  }, [layoutItems]);

  // Handle mouse move for dragging items (only if not in measurement mode)
  const handleMouseMove = useCallback((e: React.MouseEvent) => {
    if (dragIndex === null || !containerRef.current || isMeasurementMode) return;

    const rect = containerRef.current.getBoundingClientRect();
    const item = layoutItems[dragIndex];
    const itemWidth = 128 * item.scale;
    const itemHeight = 128 * item.scale;

    let newX = (e.clientX - rect.left - dragOffset.x);
    let newY = (e.clientY - rect.top - dragOffset.y);

    // Apply boundaries
    newX = Math.max(0, Math.min(newX, rect.width - itemWidth));
    newY = Math.max(0, Math.min(newY, rect.height - itemHeight));

    const snapped = snapToNearby(dragIndex, newX, newY);

    setLayoutItems(prev => {
      const updated = [...prev];
      updated[dragIndex] = { ...updated[dragIndex], x: snapped.x, y: snapped.y };
      return updated;
    });
  }, [dragIndex, dragOffset, layoutItems, snapToNearby, isMeasurementMode]);

  // Handle touch move for dragging items (only if not in measurement mode)
  const handleTouchMove = useCallback((e: React.TouchEvent) => {
    if (dragIndex === null || !containerRef.current || isMeasurementMode) return;

    const rect = containerRef.current.getBoundingClientRect();
    const item = layoutItems[dragIndex];
    const itemWidth = 128 * item.scale;
    const itemHeight = 128 * item.scale;

    let newX = (e.touches[0].clientX - rect.left - dragOffset.x);
    let newY = (e.touches[0].clientY - rect.top - dragOffset.y);

    // Apply boundaries
    newX = Math.max(0, Math.min(newX, rect.width - itemWidth));
    newY = Math.max(0, Math.min(newY, rect.height - itemHeight));

    const snapped = snapToNearby(dragIndex, newX, newY);

    setLayoutItems(prev => {
      const updated = [...prev];
      updated[dragIndex] = { ...updated[dragIndex], x: snapped.x, y: snapped.y };
      return updated;
    });
  }, [dragIndex, dragOffset, layoutItems, snapToNearby, isMeasurementMode]);

  // Handle click for measurement tool or item selection
  const handleClick = useCallback((e: React.MouseEvent) => {
    if (!containerRef.current) return;

    const rect = containerRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    if (isMeasurementMode) {
      const newPoints = [...measurePoints, { x, y }];
      if (newPoints.length === 2) {
        const dx = newPoints[0].x - newPoints[1].x;
        const dy = newPoints[0].y - newPoints[1].y;
        const pixelDistance = Math.sqrt(dx * dx + dy * dy);
        setDistance(pixelDistance); // Store pixel distance
        setRealWorldDistance(pixelDistance / pixelsPerUnit); // Calculate real-world distance
      }
      if (newPoints.length > 2) {
        setMeasurePoints([{ x, y }]); // Start new measurement
        setDistance(null);
        setRealWorldDistance(null);
      } else {
        setMeasurePoints(newPoints);
      }
    } else {
      // Original item selection logic (only if not dragging)
      if (dragIndex === null) {
        // Find if an item was clicked to select it
        const clickedItemIndex = layoutItems.findIndex(item => {
          // Simple hit test: check if click is within item's bounding box
          const itemRect = {
            x: item.x,
            y: item.y,
            width: 128 * item.scale,
            height: 128 * item.scale,
          };
          return x >= itemRect.x && x <= itemRect.x + itemRect.width &&
                 y >= itemRect.y && y <= itemRect.y + itemRect.height;
        });
        if (clickedItemIndex !== -1) {
          handleItemSelect(clickedItemIndex);
        } else {
          setSelectedItemIndex(null); // Deselect if clicking empty space
        }
      }
    }
  }, [isMeasurementMode, measurePoints, pixelsPerUnit, layoutItems, dragIndex, handleItemSelect]);


  // Clear measurement points and distance
  const clearMeasurements = useCallback(() => {
    setMeasurePoints([]);
    setDistance(null);
    setRealWorldDistance(null);
    setModalMessage('Measurements cleared.');
  }, []);

  // Save current layout to backend
  const saveLayout = useCallback(async (showAlert: boolean = true) => {
    try {
      await axios.post(`${BASE_URL}/api/rooms/layout`, { userId, layoutItems }, {
        headers: { Authorization: `Bearer YOUR_AUTH_TOKEN` }, // Add auth token
      });
      if (showAlert) {
        setModalMessage('Layout saved successfully!');
      }
    } catch (err) {
      console.error('Failed to save layout:', err);
      setModalMessage('Failed to save layout. Please ensure you are logged in.');
    }
  }, [userId, layoutItems]);

  // Load layout from backend
  const loadLayout = useCallback(async () => {
    try {
      setLoadingMessage("Loading saved layout...");
      const res = await axios.get(`${BASE_URL}/api/rooms/layout?userId=${userId}`, {
        headers: { Authorization: `Bearer YOUR_AUTH_TOKEN` }, // Add auth token
      });
      setLayoutItems(res.data.layoutItems || []);
      setLoadingMessage(null);
      setModalMessage('Layout loaded successfully!');
    } catch (err) {
      console.error('Failed to load layout:', err);
      setLoadingMessage(null);
      setModalMessage('Failed to load layout. Please ensure you are logged in.');
    }
  }, [userId]);

  // Handle AR preview for a product
  const handleARPreview = useCallback((item: LayoutItem) => {
    if (item.isArEnabled && item.glbUrl) {
      setSelectedARProduct(item);
      setShowARModal(true);
    } else {
      setModalMessage('AR is not enabled or GLB model is missing for this product.');
    }
  }, []);

  // Handle Undo action
  const handleUndo = useCallback(() => {
    if (undoStack.length > 0) {
      const lastState = undoStack[undoStack.length - 1];
      setUndoStack(prev => prev.slice(0, prev.length - 1));
      setRedoStack(prev => [...prev, layoutItems]);
      setLayoutItems(lastState);
      setModalMessage('Undo successful.');
    } else {
      setModalMessage('Nothing to undo.');
    }
  }, [undoStack, layoutItems]);

  // Handle Redo action
  const handleRedo = useCallback(() => {
    if (redoStack.length > 0) {
      const lastState = redoStack[redoStack.length - 1];
      setRedoStack(prev => prev.slice(0, prev.length - 1));
      setUndoStack(prev => [...prev, layoutItems]);
      setLayoutItems(lastState);
      setModalMessage('Redo successful.');
    } else {
      setModalMessage('Nothing to redo.');
    }
  }, [redoStack, layoutItems]);

  // Add a suggested product to the layout
  const addToLayout = useCallback((product: any) => {
    pushUndo();
    const newLayoutItem: LayoutItem = {
      product: product._id || product.id, // Assuming product has an _id or id
      image: product.image || 'https://placehold.co/128x128/000000/FFFFFF?text=Product',
      name: product.name,
      price: product.price,
      isArEnabled: product.isArEnabled !== undefined ? product.isArEnabled : true,
      glbUrl: product.glbUrl || 'https://modelviewer.dev/shared-assets/models/Astronaut.glb', // Placeholder GLB
      x: 50, // Initial position
      y: 50, // Initial position
      scale: 1,
      rotation: 0,
      visible: true,
    };
    setLayoutItems(prev => [...prev, newLayoutItem]);
    setModalMessage(`${product.name} added to layout.`);
  }, [pushUndo]);

  // New: Request AI Layout Suggestions
  const requestAiLayoutSuggestions = useCallback(async () => {
    setAiLayoutLoading(true);
    setAiLayoutSuggestions(null); // Clear previous suggestions
    try {
      // Prepare context for the AI
      const currentLayoutDescription = layoutItems.map(item => `${item.name} at (x:${item.x}, y:${item.y}) scaled ${item.scale}x and rotated ${item.rotation}deg`).join('; ');
      const availableProductsDescription = suggestedProducts.map(p => p.name).join(', ');

      // This endpoint needs to be implemented on your backend
      const res = await axios.post(`${BASE_URL}/api/ai/layout-suggestions`, {
        roomType,
        currentLayout: currentLayoutDescription,
        availableProducts: availableProductsDescription,
      }, {
        headers: { Authorization: `Bearer YOUR_AUTH_TOKEN` }, // Add auth token
      });
      setAiLayoutSuggestions(res.data.suggestion);
      setModalMessage('AI layout suggestions received!');
    } catch (error) {
      console.error('Failed to get AI layout suggestions:', error);
      setModalMessage('Failed to get AI layout suggestions. Please try again.');
      setAiLayoutSuggestions('Could not generate suggestions. Please try again later.');
    } finally {
      setAiLayoutLoading(false);
    }
  }, [roomType, layoutItems, suggestedProducts]);

  // Filtered suggested products based on AR support toggle
  const filteredSuggestedProducts = suggestedProducts.filter(product =>
    showOnlyARProducts ? product.isArEnabled : true
  );

  return (
    <div
      ref={containerRef}
      className="relative w-full h-screen bg-black overflow-hidden touch-none font-inter"
      onMouseMove={handleMouseMove}
      onMouseUp={() => setDragIndex(null)}
      onTouchMove={handleTouchMove}
      onTouchEnd={() => setDragIndex(null)}
      style={{ touchAction: 'none' }}
    >
      {/* Webcam Feed */}
      <video
        ref={webcamRef}
        autoPlay
        playsInline
        muted
        className="absolute inset-0 w-full h-full object-cover"
      />
      {/* Hidden Canvas for Screenshots */}
      <canvas ref={canvasRef} className="hidden" />
      {/* Canvas for Segmentation Overlay */}
      <canvas ref={segmentationCanvasRef} className="absolute inset-0 w-full h-full object-cover z-10 pointer-events-none" />
      {/* Canvas for Measurement Overlay */}
      <canvas ref={measurementOverlayCanvasRef} className="absolute inset-0 w-full h-full object-cover z-20" onClick={handleClick} />


      {/* Loading Overlay */}
      {isDetecting && (
        <div className="absolute inset-0 bg-black bg-opacity-70 flex items-center justify-center text-white text-xl z-50">
          {loadingMessage}
        </div>
      )}

      {/* Room Type Display */}
      <div className="absolute top-4 left-4 z-50 bg-purple-700 text-white px-4 py-2 rounded-lg shadow-lg">
        <span className="font-bold">Room Type:</span> {roomType}
      </div>

      {/* Saved Snapshots Section */}
      <div className="absolute bottom-4 left-4 z-50 space-y-2 p-3 bg-gray-800 bg-opacity-70 rounded-lg shadow-xl max-h-48 overflow-y-auto w-32">
        <button className="bg-indigo-600 text-white text-sm px-3 py-1 rounded-md shadow-md w-full hover:bg-indigo-700 transition" onClick={loadSnapshots}>
          📂 Load Snapshots
        </button>
        {savedSnapshots.length > 0 ? (
          savedSnapshots.map(snap => (
            <img
              key={snap.id}
              src={snap.url}
              alt="Saved snapshot"
              className="w-24 h-24 object-cover rounded-md border-2 border-gray-600 cursor-pointer hover:border-blue-400 transition"
              onClick={() => window.open(snap.url, '_blank')}
            />
          ))
        ) : (
          <p className="text-gray-400 text-xs text-center">No snapshots saved.</p>
        )}
      </div>

      {/* Main Action Buttons */}
      <div className="absolute bottom-4 right-4 z-50 space-y-2 p-3 bg-gray-800 bg-opacity-70 rounded-lg shadow-xl">
        <button className="bg-green-600 text-white text-sm px-4 py-2 rounded-md shadow-md w-full hover:bg-green-700 transition" onClick={() => saveLayout(true)}>
          💾 Save Layout
        </button>
        <button className="bg-blue-600 text-white text-sm px-4 py-2 rounded-md shadow-md w-full hover:bg-blue-700 transition" onClick={captureScreenshot}>
          📷 Capture Screenshot
        </button>
        <button className="bg-yellow-600 text-white text-sm px-4 py-2 rounded-md shadow-md w-full hover:bg-yellow-700 transition" onClick={exportAsPDF}>
          📄 Export as PDF
        </button>
        <button className="bg-purple-600 text-white text-sm px-4 py-2 rounded-md shadow-md w-full hover:bg-purple-700 transition" onClick={handleUndo} disabled={undoStack.length === 0}>
          ↩️ Undo
        </button>
        <button className="bg-purple-600 text-white text-sm px-4 py-2 rounded-md shadow-md w-full hover:bg-purple-700 transition" onClick={handleRedo} disabled={redoStack.length === 0}>
          ↪️ Redo
        </button>
        <button className="bg-orange-600 text-white text-sm px-4 py-2 rounded-md shadow-md w-full hover:bg-orange-700 transition" onClick={loadLayout}>
          🔄 Load Layout
        </button>
        <button
          className="bg-teal-600 text-white text-sm px-4 py-2 rounded-md shadow-md w-full hover:bg-teal-700 transition"
          onClick={requestAiLayoutSuggestions}
          disabled={aiLayoutLoading}
        >
          {aiLayoutLoading ? 'Getting AI Suggestions...' : '💡 Get AI Layout Suggestions'}
        </button>
      </div>

      {/* AI Layout Suggestions Display */}
      {aiLayoutSuggestions && (
        <div className="absolute top-1/2 right-4 -translate-y-1/2 z-50 p-3 bg-blue-800 bg-opacity-70 rounded-lg shadow-xl max-h-[calc(100vh-160px)] overflow-y-auto w-64 text-white">
          <h3 className="text-lg font-semibold mb-2">AI Layout Ideas:</h3>
          <p className="text-sm leading-relaxed">{aiLayoutSuggestions}</p>
          <button
            className="mt-3 px-3 py-1 bg-blue-600 text-white text-xs rounded-md hover:bg-blue-700 transition"
            onClick={() => setAiLayoutSuggestions(null)}
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Measurement Tools & Toggles */}
      <div className="absolute top-4 right-4 z-50 space-y-2 p-3 bg-gray-800 bg-opacity-70 rounded-lg shadow-xl">
        <button
          className={`text-white text-sm px-4 py-2 rounded-md shadow-md w-full transition ${isMeasurementMode ? 'bg-blue-600 hover:bg-blue-700' : 'bg-gray-600 hover:bg-gray-700'}`}
          onClick={() => setIsMeasurementMode(prev => !prev)}
        >
          {isMeasurementMode ? 'Exit Measure Mode' : '📏 Enter Measure Mode'}
        </button>
        <button className="bg-red-600 text-white text-sm px-4 py-2 rounded-md shadow-md w-full hover:bg-red-700 transition" onClick={clearMeasurements}>
          ❌ Clear Measurements
        </button>
        <div className="text-white text-sm text-center">
          {realWorldDistance !== null && <p>Distance: {realWorldDistance.toFixed(2)} {unit}</p>}
          {distance !== null && <p className="text-xs text-gray-300">({distance.toFixed(0)} pixels)</p>}
        </div>
        <div className="flex justify-center space-x-2">
          <button className={`px-4 py-2 rounded-md shadow-md transition ${unit === 'cm' ? 'bg-blue-500 text-white' : 'bg-gray-600 text-gray-200'}`} onClick={() => setUnit('cm')}>
            cm
          </button>
          <button className={`px-4 py-2 rounded-md shadow-md transition ${unit === 'inch' ? 'bg-blue-500 text-white' : 'bg-gray-600 text-gray-200'}`} onClick={() => setUnit('inch')}>
            inch
          </button>
        </div>
        <div className="text-white text-sm">
          <label htmlFor="pixelsPerUnit" className="block text-gray-300 text-xs mb-1">Pixels per {unit} (Calibration)</label>
          <input
            type="number"
            id="pixelsPerUnit"
            value={pixelsPerUnit}
            onChange={(e) => setPixelsPerUnit(Number(e.target.value))}
            className="w-full p-1 rounded-md bg-gray-700 text-white text-center"
            step="1"
            min="1"
          />
        </div>
        <button
          className={`text-white text-sm px-4 py-2 rounded-md shadow-md w-full transition ${showSurfaceDetection ? 'bg-blue-600 hover:bg-blue-700' : 'bg-gray-600 hover:bg-gray-700'}`}
          onClick={() => setShowSurfaceDetection(prev => !prev)}
        >
          {showSurfaceDetection ? 'Hide Surfaces' : '✨ Show Surfaces'}
        </button>
      </div>

      {/* Layout Items */}
      {layoutItems.map((item, index) => (
        item.visible && (
          <div
            key={item.product + '-' + index}
            className="absolute z-40"
            style={{
              left: item.x,
              top: item.y,
              transform: `scale(${item.scale}) rotate(${item.rotation}deg)`,
              cursor: isMeasurementMode ? 'not-allowed' : 'grab',
              border: selectedItemIndex === index && !isMeasurementMode ? '2px dashed yellow' : 'none',
              boxShadow: selectedItemIndex === index && !isMeasurementMode ? '0 0 10px rgba(255, 255, 0, 0.8)' : 'none',
              touchAction: 'none',
            }}
            onMouseDown={(e) => {
              if (!isMeasurementMode) {
                setDragIndex(index);
                setDragOffset({ x: e.clientX - item.x, y: e.clientY - item.y });
                handleItemSelect(index);
                pushUndo();
              }
            }}
            onTouchStart={(e) => {
              if (!isMeasurementMode) {
                setDragIndex(index);
                setDragOffset({ x: e.touches[0].clientX - item.x, y: e.touches[0].clientY - item.y });
                handleItemSelect(index);
                pushUndo();
              }
            }}
          >
            <img src={item.image} alt={item.name} className="w-32 h-32 object-cover rounded-lg" />
            {selectedItemIndex === index && !isMeasurementMode && (
              <>
                <button className="absolute -top-2 -right-2 bg-red-500 text-white text-xs p-1 rounded-full w-6 h-6 flex items-center justify-center cursor-pointer hover:bg-red-600 transition" onClick={(e) => { e.stopPropagation(); handleItemDelete(); }}>X</button>
                <button className="absolute -bottom-2 -right-2 bg-blue-500 text-white text-xs p-1 rounded-full w-6 h-6 flex items-center justify-center cursor-pointer hover:bg-blue-600 transition" onClick={(e) => { e.stopPropagation(); handleItemRotate(15); }}>↻</button>
                <button className="absolute -bottom-2 -left-2 bg-green-500 text-white text-xs p-1 rounded-full w-6 h-6 flex items-center justify-center cursor-pointer hover:bg-green-600 transition" onClick={(e) => { e.stopPropagation(); handleItemScale(0.1); }}>+</button>
                <button className="absolute -bottom-2 left-6 bg-green-500 text-white text-xs p-1 rounded-full w-6 h-6 flex items-center justify-center cursor-pointer hover:bg-green-600 transition" onClick={(e) => { e.stopPropagation(); handleItemScale(-0.1); }}>-</button>
                <button className="absolute -top-2 -left-2 bg-gray-500 text-white text-xs p-1 rounded-full w-6 h-6 flex items-center justify-center cursor-pointer hover:bg-gray-600 transition" onClick={(e) => { e.stopPropagation(); toggleItemVisibility(index); }}>
                  {item.visible ? '👁️' : '👁️‍🗨️'}
                </button>
                <button className="absolute -top-2 left-6 bg-yellow-500 text-white text-xs p-1 rounded-full w-6 h-6 flex items-center justify-center cursor-pointer hover:bg-yellow-600 transition" onClick={(e) => { e.stopPropagation(); handleARPreview(item); }}>
                  🕶️
                </button>
              </>
            )}
          </div>
        )
      ))}

      {/* Suggested Products Section */}
      <div className="absolute top-1/2 left-4 -translate-y-1/2 z-50 p-3 bg-gray-800 bg-opacity-70 rounded-lg shadow-xl max-h-[calc(100vh-160px)] overflow-y-auto w-48">
        <h3 className="text-white text-lg font-semibold mb-3">Suggested Products</h3>
        <div className="flex items-center mb-3">
          <input
            type="checkbox"
            id="arFilter"
            checked={showOnlyARProducts}
            onChange={() => setShowOnlyARProducts(!showOnlyARProducts)}
            className="mr-2"
          />
          <label htmlFor="arFilter" className="text-white text-sm">AR Enabled Only</label>
        </div>
        {filteredSuggestedProducts.length > 0 ? (
          filteredSuggestedProducts.map(product => (
            <div key={product._id || product.id} className="bg-gray-700 rounded-md p-2 mb-2 flex flex-col items-center">
              <img src={product.image || 'https://placehold.co/80x80/000000/FFFFFF?text=Product'} alt={product.name} className="w-20 h-20 object-cover rounded-md mb-2" />
              <p className="text-white text-sm text-center font-medium">{product.name}</p>
              <p className="text-gray-300 text-xs mb-2">₹{product.price?.toFixed(2) || 'N/A'}</p>
              <button
                className="bg-green-500 text-white text-xs px-3 py-1 rounded-md hover:bg-green-600 transition w-full"
                onClick={() => addToLayout(product)}
              >
                ➕ Add to Room
              </button>
            </div>
          ))
        ) : (
          <p className="text-gray-400 text-sm text-center">No suggestions.</p>
        )}
      </div>

      {/* AR Modal */}
      {showARModal && selectedARProduct && (
        <div className="fixed inset-0 bg-black bg-opacity-90 flex items-center justify-center z-[90]">
          <div className="relative w-full h-full max-w-4xl max-h-[80vh] flex flex-col items-center justify-center">
            <model-viewer
              src={selectedARProduct.glbUrl}
              alt={selectedARProduct.name}
              ar
              ar-modes="webxr scene-viewer quick-look"
              camera-controls
              touch-action="pan-y"
              shadow-intensity="1"
              auto-rotate
              className="w-full h-full"
            >
              <div slot="progress-bar" className="absolute bottom-0 left-0 w-full h-1 bg-blue-500"></div>
              <div slot="hotspot-dot" className="bg-white rounded-full w-3 h-3"></div>
            </model-viewer>
            <button
              className="absolute top-4 right-4 bg-red-600 text-white px-4 py-2 rounded-md shadow-lg hover:bg-red-700 transition z-50"
              onClick={() => setShowARModal(false)}
            >
              Close AR
            </button>
            <div className="absolute bottom-4 left-4 bg-gray-800 text-white p-3 rounded-lg shadow-lg z-50">
              <h4 className="font-bold text-lg">{selectedARProduct.name}</h4>
              <p>Price: ₹{selectedARProduct.price?.toFixed(2) || 'N/A'}</p>
            </div>
          </div>
        </div>
      )}

      {/* Custom Alert Modal */}
      {modalMessage && <CustomModal message={modalMessage} onClose={() => setModalMessage(null)} />}
    </div>
  );
};

export default RoomViewer;
