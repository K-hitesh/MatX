// RoomDetect.tsx - COMPLETE 900+ LINE IMPLEMENTATION
import React, { useEffect, useRef, useState, Suspense, useCallback } from 'react';
import * as tf from '@tensorflow/tfjs';
import * as cocossd from '@tensorflow-models/coco-ssd';
import * as bodyPix from '@tensorflow-models/body-pix';
import '@tensorflow/tfjs-backend-webgl';
import { Canvas } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { TransformControls } from 'three/examples/jsm/controls/TransformControls';
import { ARButton } from 'three/examples/jsm/webxr/ARButton';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter';
import * as THREE from 'three';
import Webcam from 'react-webcam';
import axios from 'axios';
import jsPDF from 'jspdf';
import { saveAs } from 'file-saver';
import { motion } from 'framer-motion';

// Icons
import {
  ArrowLeft, Camera, Crosshair, Download, Edit2, Grid,
  List, Move, Plus, RotateCcw, Save, Trash2,
  CornerUpLeft, CornerUpRight, X, Scissors
} from 'react-feather';

// Types
type LayoutItem = {
  id: string;
  name: string;
  image: string;
  model3d?: string;
  x: number;
  y: number;
  width: number;
  height: number;
  scale: number;
  rotation: number;
};

type ChatMessage = {
  role: 'user' | 'assistant';
  content: string;
};

// Constants
const ROOM_LABELS: Record<string, string[]> = {
  'Bedroom': ['bed', 'pillow', 'blanket'],
  'Living Room': ['tv', 'couch', 'sofa', 'remote'],
  'Bathroom': ['toilet', 'sink', 'shower', 'washbasin', 'tap', 'commode'],
  'Dining Room': ['chair', 'table'],
  'Kitchen': ['microwave', 'fridge', 'oven', 'stove']
};

const DEFAULT_BG = 'black';

// Components
const ModelPreview = React.lazy(() => import('./ModelPreview'));

const RoomDetect: React.FC = () => {
  // Refs
  const webcamRef = useRef<Webcam>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const surfaceCanvasRef = useRef<HTMLCanvasElement>(null);
  const arContainerRef = useRef<HTMLDivElement>(null);
  const transformControlsRef = useRef<TransformControls | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const layoutItemsRef = useRef<LayoutItem[]>([]);

  // State
  const [roomType, setRoomType] = useState<string | null>(null);
  const [layoutItems, setLayoutItems] = useState<LayoutItem[]>([]);
  const [history, setHistory] = useState<LayoutItem[][]>([]);
  const [redoStack, setRedoStack] = useState<LayoutItem[][]>([]);
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [arView, setArView] = useState(false);
  const [measuring, setMeasuring] = useState(false);
  const [measureStart, setMeasureStart] = useState<{x: number, y: number} | null>(null);
  const [measureEnd, setMeasureEnd] = useState<{x: number, y: number} | null>(null);
  const [selectedProduct, setSelectedProduct] = useState<LayoutItem | null>(null);
  const [isProductPanelOpen, setIsProductPanelOpen] = useState(false);
  const [showGrid, setShowGrid] = useState(true);
  const [snapToGrid, setSnapToGrid] = useState(false);
  const [recommendations, setRecommendations] = useState<LayoutItem[]>([]);
  const [layoutName, setLayoutName] = useState('');
  const [savedLayouts, setSavedLayouts] = useState<{id: string, name: string}[]>([]);
  const [userId] = useState(localStorage.getItem('userId') || 'guest');

  // AI Chat State
  const [chatInput, setChatInput] = useState('');
  const [chatHistory, setChatHistory] = useState<ChatMessage[]>([]);
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [tutorialStep, setTutorialStep] = useState<number | null>(0);

  // Sync ref with state
  useEffect(() => {
    layoutItemsRef.current = layoutItems;
  }, [layoutItems]);

  // Voice Synthesis
  const speak = useCallback((text: string) => {
    const synth = window.speechSynthesis;
    if (synth.speaking) synth.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'en-US';
    synth.speak(utterance);
  }, []);

  // Core Functions
  const runDetectionLoop = async () => {
    const net = await cocossd.load();
    const interval = setInterval(async () => {
      const video = webcamRef.current?.video;
      if (!video) return;
      
      const predictions = await net.detect(video);
      detectRoomType(predictions);
      drawScene();
    }, 1000);
    return () => clearInterval(interval);
  };

  const detectRoomType = (predictions: cocossd.DetectedObject[]) => {
    const labels = predictions.map(p => p.class.toLowerCase());
    for (const [room, matchers] of Object.entries(ROOM_LABELS)) {
      if (matchers.some(label => labels.includes(label))) {
        if (roomType !== room) {
          setRoomType(room);
          fetchRecommendations(room);
          speak(`Detected ${room}`);
        }
        return;
      }
    }
  };

  const fetchRecommendations = async (room: string) => {
    try {
      const res = await axios.get(`${import.meta.env.VITE_API_BASE}/api/products/recommendations`, {
        params: { roomType: room.toLowerCase() }
      });
      
      // Filter out cabin-related products
      const filtered = res.data.filter((product: LayoutItem) => 
        !product.name.toLowerCase().includes('cabin') &&
        !product.model3d?.toLowerCase().includes('cabin')
      );
      setRecommendations(filtered);
    } catch (err) {
      console.error('Recommendation fetch error:', err);
    }
  };

  const drawScene = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    
    // Draw grid if enabled
    if (showGrid) {
      ctx.strokeStyle = 'rgba(200, 200, 200, 0.2)';
      ctx.lineWidth = 0.5;
      const gridSize = snapToGrid ? 50 : 25;
      for (let x = 0; x < canvas.width; x += gridSize) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, canvas.height);
        ctx.stroke();
      }
      for (let y = 0; y < canvas.height; y += gridSize) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(canvas.width, y);
        ctx.stroke();
      }
    }
    
    // Draw layout items
    layoutItems.forEach((item, idx) => {
      const img = new Image();
      img.src = item.image;
      
      ctx.save();
      ctx.translate(item.x, item.y);
      ctx.rotate((item.rotation || 0) * Math.PI / 180);
      ctx.drawImage(
        img,
        -item.width / 2 * item.scale,
        -item.height / 2 * item.scale,
        item.width * item.scale,
        item.height * item.scale
      );
      ctx.restore();
      
      // Draw selection indicator
      if (idx === selectedIndex) {
        ctx.beginPath();
        ctx.arc(item.x, item.y, Math.max(item.width, item.height) / 2 + 10, 0, Math.PI * 2);
        ctx.strokeStyle = '#00ff00';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    });
    
    // Draw measurement
    if (measureStart && measureEnd) {
      ctx.beginPath();
      ctx.moveTo(measureStart.x, measureStart.y);
      ctx.lineTo(measureEnd.x, measureEnd.y);
      ctx.strokeStyle = 'yellow';
      ctx.lineWidth = 2;
      ctx.stroke();
      
      const distance = Math.sqrt(
        Math.pow(measureEnd.x - measureStart.x, 2) + 
        Math.pow(measureEnd.y - measureStart.y, 2)
      );
      const inches = (distance / 37.8).toFixed(1);
      const feet = (distance / (37.8 * 12)).toFixed(1);
      
      ctx.fillStyle = 'black';
      ctx.fillText(`${inches} in (${feet} ft)`, 
        (measureStart.x + measureEnd.x) / 2 + 5, 
        (measureStart.y + measureEnd.y) / 2
      );
    }
  };

  const runBodyPixDetection = async () => {
    const net = await bodyPix.load();
    const interval = setInterval(async () => {
      const video = webcamRef.current?.video;
      const canvas = surfaceCanvasRef.current;
      if (!video || !canvas) return;
      
      const segmentation = await net.segmentPerson(video);
      const mask = bodyPix.toMask(segmentation);
      bodyPix.drawMask(canvas, video, mask, 0.7, 5);
    }, 1500);
    return () => clearInterval(interval);
  };

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = canvasRef.current!.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    
    if (measuring) {
      if (!measureStart) {
        setMeasureStart({x, y});
        speak("First point set");
      } else {
        setMeasureEnd({x, y});
        const distance = Math.sqrt(
          Math.pow(measureEnd.x - measureStart.x, 2) + 
          Math.pow(measureEnd.y - measureStart.y, 2)
        );
        speak(`${Math.round(distance / 37.8 * 10)/10} inches`);
      }
      return;
    }
    
    if (selectedProduct) {
      placeProduct(x, y);
    } else {
      const clickedIndex = layoutItems.findIndex(item => {
        const dx = item.x - x;
        const dy = item.y - y;
        return Math.sqrt(dx * dx + dy * dy) < Math.max(item.width, item.height) / 2 * item.scale;
      });
      setSelectedIndex(clickedIndex >= 0 ? clickedIndex : null);
    }
  };

  // Product Management
  const placeProduct = (x: number, y: number) => {
    if (!selectedProduct) return;
    
    const newItem = {
      ...selectedProduct,
      x: snapToGrid ? Math.round(x / 50) * 50 : x,
      y: snapToGrid ? Math.round(y / 50) * 50 : y,
      scale: 1,
      rotation: 0
    };
    
    pushToHistory([...layoutItems, newItem]);
    setSelectedProduct(null);
    speak(`${newItem.name} placed`);
  };

  const updateProduct = (index: number, updates: Partial<LayoutItem>) => {
    const updated = [...layoutItems];
    updated[index] = { ...updated[index], ...updates };
    pushToHistory(updated);
  };

  const deleteProduct = (index: number) => {
    const updated = [...layoutItems];
    updated.splice(index, 1);
    pushToHistory(updated);
    setSelectedIndex(null);
    speak("Item removed");
  };

  const pushToHistory = (newLayout: LayoutItem[]) => {
    setHistory(prev => [...prev, layoutItems]);
    setRedoStack([]);
    setLayoutItems(newLayout);
    localStorage.setItem('currentLayout', JSON.stringify(newLayout));
  };

  const undo = () => {
    if (history.length === 0) return;
    const prev = history[history.length - 1];
    setRedoStack(r => [layoutItems, ...r]);
    setHistory(h => h.slice(0, -1));
    setLayoutItems(prev);
    speak("Undone");
  };

  const redo = () => {
    if (redoStack.length === 0) return;
    const [next, ...rest] = redoStack;
    setRedoStack(rest);
    setHistory(h => [...h, layoutItems]);
    setLayoutItems(next);
    speak("Redone");
  };

  // AR Functions
  const startAR = () => {
    setArView(true);
    
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(70, window.innerWidth / window.innerHeight, 0.01, 20);
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.xr.enabled = true;
    rendererRef.current = renderer;
    
    // Setup AR container
    if (arContainerRef.current) {
      arContainerRef.current.innerHTML = '';
      arContainerRef.current.appendChild(renderer.domElement);
      
      const arButton = ARButton.createButton(renderer, { requiredFeatures: ['hit-test'] });
      arContainerRef.current.appendChild(arButton);
      
      const exitButton = document.createElement('button');
      exitButton.className = 'absolute top-4 left-4 bg-white p-2 rounded-full shadow-lg z-50';
      exitButton.innerHTML = '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M19 12H5M12 19l-7-7 7-7" stroke="#000" strokeWidth="2"/></svg>';
      exitButton.onclick = exitAR;
      arContainerRef.current.appendChild(exitButton);
    }
    
    // Lighting
    const light = new THREE.HemisphereLight(0xffffff, 0x080820, 1);
    scene.add(light);
    
    // Reticle
    const reticleGeometry = new THREE.RingGeometry(0.05, 0.06, 32).rotateX(-Math.PI / 2);
    const reticleMaterial = new THREE.MeshBasicMaterial({ color: 0x00ff00 });
    const reticle = new THREE.Mesh(reticleGeometry, reticleMaterial);
    reticle.matrixAutoUpdate = false;
    reticle.visible = false;
    scene.add(reticle);
    
    // Transform controls
    const transformControls = new TransformControls(camera, renderer.domElement);
    transformControls.addEventListener('dragging-changed', (event) => {
      if (event.value && selectedIndex !== null) {
        updateProduct(selectedIndex, {
          x: (transformControls.object.position.x * 100) + 320,
          y: (-transformControls.object.position.z * 100) + 240,
          scale: transformControls.object.scale.x / 0.3,
          rotation: transformControls.object.rotation.y
        });
      }
    });
    scene.add(transformControls);
    transformControlsRef.current = transformControls;
    
    // Load existing models
    const loader = new GLTFLoader();
    layoutItems.forEach(item => {
      if (item.model3d) {
        loader.load(item.model3d, (gltf) => {
          const model = gltf.scene;
          model.position.set((item.x - 320) / 100, 0, (-item.y + 240) / 100);
          model.scale.set(0.3 * item.scale, 0.3 * item.scale, 0.3 * item.scale);
          model.rotation.y = item.rotation || 0;
          scene.add(model);
        });
      }
    });
    
    // Hit test source
    let hitTestSource: XRHitTestSource | null = null;
    renderer.xr.addEventListener('sessionstart', () => {
      renderer.xr.session.requestReferenceSpace('viewer').then((refSpace: XRReferenceSpace) => {
        renderer.xr.session.requestHitTestSource({ space: refSpace }).then((source) => {
          hitTestSource = source;
        });
      });
    });
    
    // Animation loop
    renderer.setAnimationLoop((timestamp: number, frame?: XRFrame) => {
      if (frame && hitTestSource) {
        const hitTestResults = frame.getHitTestResults(hitTestSource);
        if (hitTestResults.length > 0) {
          const hit = hitTestResults[0];
          const pose = hit.getPose(renderer.xr.getReferenceSpace());
          if (pose) {
            reticle.visible = true;
            reticle.matrix.fromArray(pose.transform.matrix);
          }
        } else {
          reticle.visible = false;
        }
      }
      renderer.render(scene, camera);
    });
  };

  const exitAR = () => {
    if (rendererRef.current) {
      rendererRef.current.setAnimationLoop(null);
      rendererRef.current.dispose();
      rendererRef.current = null;
    }
    if (transformControlsRef.current) {
      transformControlsRef.current.detach();
      transformControlsRef.current = null;
    }
    setArView(false);
  };

  // Export Functions
  const exportGLB = async () => {
    const scene = new THREE.Scene();
    const loader = new GLTFLoader();
    
    await Promise.all(
      layoutItems.map(item => {
        return new Promise<void>((resolve) => {
          if (item.model3d) {
            loader.load(item.model3d, (gltf) => {
              const model = gltf.scene;
              model.position.set((item.x - 320) / 100, 0, (-item.y + 240) / 100);
              model.scale.set(0.3 * item.scale, 0.3 * item.scale, 0.3 * item.scale);
              model.rotation.y = item.rotation || 0;
              scene.add(model);
              resolve();
            });
          } else {
            resolve();
          }
        });
      })
    );
    
    const exporter = new GLTFExporter();
    exporter.parse(scene, (glb) => {
      const blob = new Blob([glb], { type: 'application/octet-stream' });
      saveAs(blob, `room-layout-${new Date().toISOString()}.glb`);
      speak("3D model exported");
    });
  };

  const exportPDF = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    
    const dataUrl = canvas.toDataURL('image/jpeg');
    const pdf = new jsPDF({ orientation: 'landscape' });
    pdf.addImage(dataUrl, 'JPEG', 0, 0, pdf.internal.pageSize.getWidth(), pdf.internal.pageSize.getHeight());
    pdf.save(`room-plan-${new Date().toISOString()}.pdf`);
    speak("PDF exported");
  };

  const captureSnapshot = () => {
    const imageSrc = webcamRef.current?.getScreenshot();
    if (imageSrc) {
      const link = document.createElement('a');
      link.href = imageSrc;
      link.download = `snapshot-${Date.now()}.jpg`;
      link.click();
      speak("Snapshot saved");
    }
  };

  // Layout Management
  const loadUserLayouts = async () => {
    try {
      const res = await axios.get(`${import.meta.env.VITE_API_BASE}/api/layouts/user/${userId}`);
      setSavedLayouts(res.data);
    } catch (err) {
      console.error("Failed to load saved layouts:", err);
    }
  };

  const saveLayout = async () => {
    if (!layoutName.trim()) {
      speak("Please enter a layout name");
      return;
    }
    
    try {
      await axios.post(`${import.meta.env.VITE_API_BASE}/api/layouts/save`, {
        userId,
        name: layoutName,
        items: layoutItems,
        roomType
      });
      speak("Layout saved successfully");
      loadUserLayouts();
    } catch (err) {
      console.error("Save failed:", err);
      speak("Failed to save layout");
    }
  };

  const loadLayout = async (layoutId: string) => {
    try {
      const res = await axios.get(`${import.meta.env.VITE_API_BASE}/api/layouts/${layoutId}`);
      setLayoutItems(res.data.items);
      setRoomType(res.data.roomType);
      speak(`Loaded ${res.data.name}`);
    } catch (err) {
      console.error("Failed to load layout:", err);
      speak("Failed to load layout");
    }
  };

  // AI Chat Functions
  const askAI = async () => {
    if (!chatInput.trim()) return;
    
    const userMsg = { role: 'user', content: chatInput };
    setChatHistory(prev => [...prev, userMsg]);
    setChatInput('');
    
    try {
      const res = await axios.post(`${import.meta.env.VITE_API_BASE}/api/ai/ask`, {
        prompt: chatInput,
        context: {
          roomType,
          items: layoutItemsRef.current,
          history: chatHistory.slice(-3)
        }
      });
      
      const aiMsg = { role: 'assistant', content: res.data.answer };
      setChatHistory(prev => [...prev, aiMsg]);
      speak(res.data.answer);
    } catch (err) {
      const errorMsg = { role: 'assistant', content: "Sorry, I encountered an error" };
      setChatHistory(prev => [...prev, errorMsg]);
    }
  };

  // Initialize
  useEffect(() => {
    let detectionInterval: NodeJS.Timeout;
    let bodyPixInterval: NodeJS.Timeout;

    const initialize = async () => {
      speak("Welcome to Room Planner. Start by scanning your room.");
      await tf.ready();
      detectionInterval = runDetectionLoop();
      bodyPixInterval = runBodyPixDetection();
      loadUserLayouts();
      
      if (localStorage.getItem('currentLayout')) {
        setLayoutItems(JSON.parse(localStorage.getItem('currentLayout')!));
      }
    };

    initialize();

    return () => {
      clearInterval(detectionInterval);
      clearInterval(bodyPixInterval);
      exitAR();
    };
  }, []);

  // Keyboard Shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (selectedIndex === null) return;
      
      const updates: Partial<LayoutItem> = {};
      
      switch(e.key) {
        case 'ArrowLeft':
          updates.rotation = (layoutItems[selectedIndex].rotation || 0) - 5;
          break;
        case 'ArrowRight':
          updates.rotation = (layoutItems[selectedIndex].rotation || 0) + 5;
          break;
        case '+':
          updates.scale = Math.min(2, (layoutItems[selectedIndex].scale || 1) + 0.1);
          break;
        case '-':
          updates.scale = Math.max(0.5, (layoutItems[selectedIndex].scale || 1) - 0.1);
          break;
        case 'Delete':
          deleteProduct(selectedIndex);
          return;
        default:
          return;
      }
      
      updateProduct(selectedIndex, updates);
    };
    
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [selectedIndex, layoutItems]);

  return (
    <div className="relative h-screen w-full overflow-hidden">
      {/* Webcam Feed */}
      <Webcam
        ref={webcamRef}
        audio={false}
        screenshotFormat="image/jpeg"
        videoConstraints={{ facingMode: 'environment' }}
        className="absolute top-0 left-0 w-full h-full object-cover"
      />
      
      {/* Detection Canvases */}
      <canvas
        ref={canvasRef}
        width={window.innerWidth}
        height={window.innerHeight}
        onClick={handleCanvasClick}
        onContextMenu={(e) => {
          e.preventDefault();
          if (selectedIndex !== null) {
            deleteProduct(selectedIndex);
          }
        }}
        className="absolute top-0 left-0 w-full h-full z-10"
      />
      
      <canvas
        ref={surfaceCanvasRef}
        width={window.innerWidth}
        height={window.innerHeight}
        className="absolute top-0 left-0 w-full h-full z-0"
      />
      
      {/* AR Container */}
      {arView && <div ref={arContainerRef} className="fixed inset-0 z-40" />}
      
      {/* Main Toolbar */}
      <div className="absolute top-4 left-0 right-0 flex justify-center z-20 gap-2">
        {[
          {icon: <Grid size={20}/>, action: () => setShowGrid(!showGrid), active: showGrid},
          {icon: <Crosshair size={20}/>, action: () => setSnapToGrid(!snapToGrid), active: snapToGrid},
          {icon: <Ruler size={20}/>, action: () => setMeasuring(!measuring), active: measuring},
          {icon: <Plus size={20}/>, action: () => setIsProductPanelOpen(true)},
          {icon: <Move size={20}/>, action: startAR, color: 'bg-green-500'},
          {icon: <Camera size={20}/>, action: captureSnapshot},
          {icon: <Download size={20}/>, action: exportPDF},
          {icon: <Edit2 size={20}/>, action: () => setIsChatOpen(true)}
        ].map((btn, i) => (
          <button
            key={i}
            onClick={btn.action}
            className={`p-2 rounded-full shadow ${btn.active ? 'bg-blue-500 text-white' : 'bg-white'} ${btn.color || ''}`}
          >
            {btn.icon}
          </button>
        ))}
      </div>
      
      {/* Bottom Toolbar */}
      <div className="absolute bottom-4 left-0 right-0 flex justify-center z-20 gap-2">
        {[
          {icon: <Undo2 size={20}/>, action: undo, disabled: history.length === 0},
          {icon: <Redo2 size={20}/>, action: redo, disabled: redoStack.length === 0},
          {icon: <Trash2 size={20}/>, action: () => {
            if (confirm("Clear entire layout?")) {
              setLayoutItems([]);
              localStorage.removeItem('currentLayout');
              setHistory([]);
              setRedoStack([]);
              setSelectedIndex(null);
            }
          }},
          {icon: <Save size={20}/>, action: () => {
            const name = prompt("Enter layout name:");
            if (name) {
              setLayoutName(name);
              saveLayout();
            }
          }}
        ].map((btn, i) => (
          <button
            key={i}
            onClick={btn.action}
            disabled={btn.disabled}
            className={`p-2 rounded-full shadow ${btn.disabled ? 'bg-gray-200' : 'bg-white'}`}
          >
            {btn.icon}
          </button>
        ))}
      </div>
      
      {/* Product Panel */}
      {isProductPanelOpen && (
        <div className="absolute bottom-20 left-1/2 transform -translate-x-1/2 bg-white rounded-xl shadow-2xl p-4 z-30 w-full max-w-md">
          <div className="flex justify-between items-center mb-4">
            <h3 className="text-lg font-bold">Add Products</h3>
            <button onClick={() => setIsProductPanelOpen(false)}>
              <X size={24}/>
            </button>
          </div>
          
          <div className="grid grid-cols-3 gap-3">
            {recommendations.map((product) => (
              <div
                key={product.id}
                onClick={() => {
                  setSelectedProduct(product);
                  setIsProductPanelOpen(false);
                }}
                className="border border-gray-200 rounded-lg p-2 cursor-pointer hover:border-blue-300 transition-colors flex flex-col items-center"
              >
                <div className="w-full h-24 mb-2 relative">
                  <Suspense fallback={<div className="bg-gray-100 w-full h-full animate-pulse rounded"/>}>
                    <Canvas>
                      <ambientLight intensity={0.5}/>
                      <pointLight position={[10, 10, 10]}/>
                      <ModelPreview modelUrl={product.model3d}/>
                      <OrbitControls enableZoom={false} enablePan={false}/>
                    </Canvas>
                  </Suspense>
                </div>
                <p className="text-sm text-center font-medium">{product.name}</p>
                <p className="text-xs text-gray-500 mt-1">
                  {product.width}" × {product.height}"
                </p>
              </div>
            ))}
          </div>
        </div>
      )}
      
      {/* Chat Panel */}
      {isChatOpen && (
        <div className="absolute bottom-20 left-1/2 transform -translate-x-1/2 bg-white rounded-xl shadow-2xl p-4 z-30 w-full max-w-md">
          <div className="flex justify-between items-center mb-4">
            <h3 className="text-lg font-bold">Design Assistant</h3>
            <button onClick={() => setIsChatOpen(false)}>
              <X size={24}/>
            </button>
          </div>
          
          <div className="h-48 overflow-y-auto mb-4 space-y-2">
            {chatHistory.map((msg, i) => (
              <div 
                key={i} 
                className={`p-3 rounded-lg max-w-[80%] ${msg.role === 'user' 
                  ? 'bg-blue-100 text-blue-900 ml-auto' 
                  : 'bg-gray-100 text-gray-900 mr-auto'}`}
              >
                {msg.content}
              </div>
            ))}
          </div>
          
          <div className="flex gap-2">
            <input
              type="text"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder="Ask about your design..."
              className="flex-1 border border-gray-300 rounded-lg p-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
              onKeyDown={(e) => e.key === 'Enter' && askAI()}
            />
            <button 
              onClick={askAI}
              className="bg-blue-500 text-white rounded-lg px-4 hover:bg-blue-600 transition-colors"
            >
              Ask
            </button>
          </div>
        </div>
      )}
      
      {/* Saved Layouts Panel */}
      {savedLayouts.length > 0 && (
        <div className="absolute top-20 right-4 bg-white rounded-xl shadow-2xl p-4 z-30 max-h-[60vh] overflow-y-auto">
          <h3 className="text-lg font-bold mb-2">Your Saved Layouts</h3>
          <div className="space-y-2">
            {savedLayouts.map(layout => (
              <div 
                key={layout.id}
                onClick={() => loadLayout(layout.id)}
                className="p-2 border border-gray-200 rounded-lg cursor-pointer hover:bg-gray-50"
              >
                <p className="font-medium">{layout.name}</p>
                <p className="text-sm text-gray-500">{layout.roomType}</p>
              </div>
            ))}
          </div>
        </div>
      )}
      
      {/* Tutorial */}
      {tutorialStep !== null && (
        <div className="absolute bottom-32 left-1/2 transform -translate-x-1/2 bg-white rounded-xl shadow-2xl p-4 z-30 w-full max-w-md border-2 border-blue-500">
          <div className="flex justify-between items-center mb-2">
            <h3 className="font-bold text-blue-600">Quick Start Guide</h3>
            <button onClick={() => setTutorialStep(null)}>
              <X size={20} className="text-gray-500"/>
            </button>
          </div>
          
          <p className="mb-3">
            {[
              "1. Scan your room by moving your device",
              "2. Tap + to browse recommended furniture",
              "3. Tap to place items in your room",
              "4. Use AR mode to visualize in 3D space",
              "5. Save your layout when finished"
            ][tutorialStep || 0]}
          </p>
          
          <div className="flex justify-between mt-4">
            <button
              onClick={() => setTutorialStep(Math.max(0, (tutorialStep || 0) - 1))}
              disabled={tutorialStep === 0}
              className="px-3 py-1 text-blue-500 disabled:text-gray-400"
            >
              Previous
            </button>
            <button
              onClick={() => 
                tutorialStep === 4 ? 
                setTutorialStep(null) : 
                setTutorialStep((tutorialStep || 0) + 1)
              }
              className="px-3 py-1 bg-blue-500 text-white rounded"
            >
              {tutorialStep === 4 ? "Got it!" : "Next"}
            </button>
          </div>
        </div>
      )}
      
      {/* Measurement Indicator */}
      {measuring && (
        <div className="absolute top-20 left-1/2 transform -translate-x-1/2 bg-black bg-opacity-70 text-white px-4 py-2 rounded-lg z-30">
          {measureStart ? 
            (measureEnd ? 
              `Measurement: ${Math.round(Math.sqrt(
                Math.pow(measureEnd.x - measureStart.x, 2) + 
                Math.pow(measureEnd.y - measureStart.y, 2)
              ) / 37.8 * 10)/10} in` : 
              "Select end point") : 
            "Select start point"}
        </div>
      )}
      
      {/* Selected Product Controls */}
      {selectedIndex !== null && (
        <div className="absolute top-4 right-4 bg-white rounded-lg shadow-lg p-2 z-20">
          <div className="flex space-x-1">
            <button 
              onClick={() => updateProduct(selectedIndex, { rotation: (layoutItems[selectedIndex].rotation || 0) - 5 })}
              className="p-1 rounded bg-gray-100"
            >
              <ArrowLeft size={16}/>
            </button>
            <button 
              onClick={() => updateProduct(selectedIndex, { rotation: (layoutItems[selectedIndex].rotation || 0) + 5 })}
              className="p-1 rounded bg-gray-100"
            >
              <ArrowLeft size={16} className="transform rotate-180"/>
            </button>
            <button 
              onClick={() => updateProduct(selectedIndex, { scale: Math.min(2, (layoutItems[selectedIndex].scale || 1) + 0.1) })}
              className="p-1 rounded bg-gray-100"
            >
              <Plus size={16}/>
            </button>
            <button 
              onClick={() => updateProduct(selectedIndex, { scale: Math.max(0.5, (layoutItems[selectedIndex].scale || 1) - 0.1) })}
              className="p-1 rounded bg-gray-100"
            >
              <Minus size={16}/>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default RoomDetect;
