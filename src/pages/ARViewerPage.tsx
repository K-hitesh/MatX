// src/pages/ARViewerPage.tsx - FINAL COMPREHENSIVE VERSION

import React, { useEffect, useState, useRef, useCallback } from 'react';
import { useParams, useNavigate, useLocation, useSearchParams } from 'react-router-dom';
import Webcam from 'react-webcam';
import { Toaster, toast } from 'react-hot-toast';
import { motion, AnimatePresence } from 'framer-motion';
import {
    Camera, RefreshCcw, Maximize, Palette, Ruler, X, Save, Video, LayoutGrid, ShoppingCart,
    UserPlus, Mic, FileText, Image as ImageIcon, Undo2, Redo2, ChevronLeft, ChevronRight,
    MessageSquareText, Volume2, ThumbsUp, ThumbsDown, Star, Target, Users, Menu, X as CloseIcon,
    XCircle, Trash2, Replace, Eye as EyeIcon, Zap, Lightbulb, TrendingUp, Sparkles, Scale, AlertCircle
} from 'lucide-react';
import * as THREE from 'three';
import { Canvas } from '@react-three/fiber';


// Import service functions
import { callGeminiAPI, getAIRecommendations, startSpeechRecognition, speakText, classifyRoomType as aiClassifyRoomType, detectExistingFurniture as aiDetectExistingFurniture, getSceneAnalysis, getAIOptimizedLayout, getAIFitSuggestion } from '../services/aiServices';
import { exportLayoutToPDF, stitch360RoomView } from '../services/exportServices';
import { connectMultiUserSocket, disconnectMultiUserSocket, emitSceneUpdate } from '../services/multiUserSocket';
import { analyticsService } from '../services/analyticsService';
import { useOffer } from '../context/OfferContext';

// Import UI components
import ARCanvasContent from '../components/ARCanvasContent';
import ProductManipulationControls from '../components/ProductManipulationControls';
import VideoOverlayCanvas from '../components/VideoOverlayCanvas';
import MiniMap from '../components/MiniMap';


// Dummy useAuth context (replace with your actual AuthProvider from context/AuthContext.tsx)
const useAuth = () => {
    const [user, setUser] = useState(null);
    const [token, setToken] = useState('dummy-token');
    const [loadingAuth, setLoadingAuth] = useState(true);

    useEffect(() => {
        const timer = setTimeout(() => {
            const loggedInUser = { _id: 'user123', name: 'Demo User', avatar: 'https://placehold.co/40x40/FF0000/FFFFFF?text=DU' };
            setUser(loggedInUser);
            setToken('mock-auth-token-123');
            setLoadingAuth(false);
            analyticsService.setUserInfo(loggedInUser._id, 'mock-auth-token-123');
        }, 1000);
        return () => clearTimeout(timer);
    }, []);
    return { user, token, loadingAuth };
};


// --- Animation Variants for Framer Motion ---
const buttonVariants = {
    hover: { scale: 1.05, boxShadow: "0px 4px 10px rgba(0,0,0,0.2)" },
    tap: { scale: 0.95 }
};

const sidebarVariants = {
    open: { x: 0, transition: { type: "spring", stiffness: 100, damping: 20 } },
    closed: { x: "-100%", transition: { type: "spring", stiffness: 100, damping: 20 } }
};


// --- Interfaces (Defined at top or imported from a shared types file) ---
export interface User {
    _id: string;
    name: string;
    avatar?: string;
}

export interface Hotspot {
    name: string;
    position: { x: number; y: number; z: number };
    info: string;
}

export interface Product {
    _id: string;
    name: string;
    arModel: {
        modelUrl: string;
        scale?: { x: number; y: number; z: number };
        position?: { x: number; y: number; z: number };
    };
    variants?: Array<{
        name: string;
        color: string;
        textureUrl?: string;
        materialName: string;
    }>;
    hotspots?: Hotspot[];
    category?: string;
    isArEnabled?: boolean;
    videoUrl?: string;
    images?: string[];
    specifications?: { [key: string]: string };
    stock?: number;
    price?: number;
    modelStatus?: 'not_started' | 'pending' | 'processing' | 'completed' | 'failed';
}

export interface LayoutItem {
    id: string;
    productId: string;
    modelUrl: string;
    position: number[];
    rotation: number[];
    scale: number;
    variantId?: string;
    product?: Product;
}

export interface CollaborationSession {
    _id: string;
    invitationCode: string;
    roomMemoryId: string;
    participants: { userId: string; role: 'editor' | 'viewer' }[];
    isCollaboratorEditor: boolean;
}

export interface RoomMemoryData {
    _id?: string;
    roomName: string;
    screenshotBase64?: string;
    layoutItems: Omit<LayoutItem, 'product'>[];
    userId?: string;
    createdAt?: string;
    updatedAt?: string;
}

export interface SceneAnalysisReport {
    score: {
        overall: number;
        layout: number;
        colorHarmony: number;
        spaceUtilization: number;
    };
    feedback: string[];
    suggestions: {
        productSwap?: { currentProductId: string; suggestedProductId: string; reason: string };
        rearrangement?: { layoutItemId: string; suggestedPosition: number[]; reason: string };
        colorChange?: { layoutItemId: string; suggestedColor: string; reason: string };
    };
}


// Dummy implementation for saving to MongoDB - this would be a real API call in production
const saveRoomMemory = async (roomData: RoomMemoryData) => {
    console.log("Simulating save to MongoDB with data:", roomData);
    await new Promise(resolve => setTimeout(resolve, 500));
    return { ...roomData, _id: `mock-memory-${Date.now()}` };
};


const ARViewerPage: React.FC = () => {
    const { productId, memoryId } = useParams<{ productId?: string; memoryId?: string }>();
    const navigate = useNavigate();
    const location = useLocation();
    const [searchParams] = useSearchParams();
    const collaborationCode = searchParams.get('collaborationCode');
    const shareId = searchParams.get('shareId');

    const webcamRef = useRef<Webcam>(null);
    const videoRef = useRef<HTMLVideoElement>(null);
    const { user, token, loadingAuth } = useAuth();
    const { setOffer: setDynamicOffer, offer: currentDynamicOffer, clearOffer } = useOffer();


    const [liveARMode, setLiveARMode] = useState(false);
    const [product, setProduct] = useState<Product | null>(null);
    const [selectedProductId, setSelectedProductId] = useState<string | null>(productId || null);
    const [selectedLayoutItemId, setSelectedLayoutItemId] = useState<string | null>(null);
    const [allTourMemories, setAllTourMemories] = useState<string[]>([]);
    const [currentTourIndex, setCurrentTourIndex] = useState<number>(0);
    const [layoutProducts, setLayoutProducts] = useState<LayoutItem[]>([]);

    const [history, setHistory] = useState<LayoutItem[][]>([[]]);
    const [historyIndex, setHistoryIndex] = useState(0);
    const debounceTimeoutRef = useRef<NodeJS.Timeout | null>(null);
    const offerTimeoutRef = useRef<NodeJS.Timeout | null>(null);

    const isUpdatingRemotely = useRef(false);

    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [showWebcam, setShowWebcam] = useState(false);
    const [isMaximized, setIsMaximized] = useState(false);
    const [selectedVariant, setSelectedVariant] = useState<Product['variants'][0] | null>(null);
    const [productScale, setProductScale] = useState(0.5);
    const [measurementMode, setMeasurementMode] = useState(false);
    const [placementMode, setPlacementMode] = useState<'free' | 'floor' | 'wall' | 'advanced-snap'>('free');
    const [backgroundSource, setBackgroundSource] = useState<'webcam' | 'demo1' | 'demo2'>('demo1');
    const [similarProducts, setSimilarProducts] = useState<Product[]>([]);
    const [isColliding, setIsColliding] = useState(false);
    const [isRecordingTour, setIsRecordingTour] = useState(false);
    const [aiAvatarMessage, setAiAvatarMessage] = useState<string | null>(null);
    const [isAIAvatarSpeaking, setIsAIAvatarSpeaking] = useState(false);
    const [sizePreviewMode, setSizePreviewMode] = useState<'default' | 'small' | 'large'>('default');
    const [fitSuggestionAlert, setFitSuggestionAlert] = useState<{ message: string, type: 'success' | 'warning' } | null>(null);

    const [roomType, setRoomType] = useState<'bathroom' | 'living_room' | 'kitchen' | 'bedroom' | 'main_door'>('living_room');
    const [isBeforeMode, setIsBeforeMode] = useState(true);
    const [videoOverlayProduct, setVideoOverlayProduct] = useState<Product | null>(null);

    const [gameModeActive, setGameModeActive] = useState(false);
    const [gameTimer, setGameTimer] = useState(0);
    const [gameObjective, setGameObjective] = useState('');
    const [gameScore, setGameScore] = useState(0);
    const gameIntervalRef = useRef<NodeJS.Timeout | null>(null);

    const productGroupRef = useRef<THREE.Group>(null);

    const [detectedRealPlanes, setDetectedRealPlanes] = useState<THREE.Plane[]>([]);

    const [showMiniMap, setShowMiniMap] = useState(false);
    const [cameraPosition, setCameraPosition] = useState(new THREE.Vector3());
    const [cameraRotation, setCameraRotation] = useState(new THREE.Euler());
    const ROOM_DIMENSIONS = { width: 10, depth: 10 };

    const [currentCollaborationSession, setCurrentCollaborationSession] = useState<CollaborationSession | null>(null);
    const [isCollaboratorEditor, setIsCollaboratorEditor] = useState(false);
    const [isSidebarOpen, setIsSidebarOpen] = useState(false);

    // WebXR related states
    const [isWebXrSupported, setIsWebXrSupported] = useState(false);
    const [inWebXrSession, setInWebXrSession] = useState(false);
    const xrSessionRef = useRef<XRSession | null>(null);

    // Reference to the active video element for consistent access across callbacks
    const activeVideoElementRef = useRef<HTMLVideoElement | null>(null);
    useEffect(() => {
        if (liveARMode && webcamRef.current?.video) {
            activeVideoElementRef.current = webcamRef.current.video;
        } else if (!liveARMode && videoRef.current) {
            activeVideoElementRef.current = videoRef.current;
        } else {
            activeVideoElementRef.current = null;
        }
    }, [liveARMode, webcamRef, videoRef]);

    const BASE_API_URL = 'http://localhost:7000/api';

    const [userModels, setUserModels] = useState<Product[]>([]);
    const [userTextures, setUserTextures] = useState<Product[]>([]);
    const [analysisReport, setAnalysisReport] = useState<SceneAnalysisReport | null>(null);


    // Dummy product data
    const mockProducts: Product[] = [
        {
            _id: 'prod001',
            name: 'Damaged Helmet',
            arModel: {
                modelUrl: 'https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Models/master/2.0/DamagedHelmet/glTF/DamagedHelmet.gltf',
                scale: { x: 0.5, y: 0.5, z: 0.5 }
            },
            variants: [
                { name: 'Default', color: '#ffffff', materialName: 'default', textureUrl: undefined },
                { name: 'Gold', color: '#FFD700', materialName: 'gold', textureUrl: 'https://placehold.co/600x400/FFD700/FFFFFF?text=Gold+Texture' },
                { name: 'Silver', color: '#C0C0C0', materialName: 'silver', textureUrl: 'https://placehold.co/600x400/C0C0C0/000000?text=Silver+Texture' },
            ],
            isArEnabled: true,
            hotspots: [
                { name: 'Helmet Visor', position: { x: 0, y: 0.5, z: 0 }, info: 'High-impact resistance.' },
                { name: 'Ventilation', position: { x: 0.2, y: 0.2, z: 0 }, info: 'Optimized airflow.' },
            ],
            category: 'Headwear',
            price: 250,
            modelStatus: 'completed'
        },
        {
            _id: 'prod002',
            name: 'Flight Helmet',
            arModel: {
                modelUrl: 'https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Models/master/2.0/FlightHelmet/glTF/FlightHelmet.gltf',
                scale: { x: 0.8, y: 0.8, z: 0.8 }
            },
            variants: [
                { name: 'Standard', color: '#808080', materialName: 'standard', textureUrl: undefined },
                { name: 'Camo', color: '#556B2F', materialName: 'camo', textureUrl: undefined },
            ],
            isArEnabled: true,
            hotspots: [
                { name: 'Comms Unit', position: { x: 0.5, y: 0.3, z: 0 }, info: 'Integrated comms.' },
                { name: 'Oxygen Mask', position: { x: 0, y: 0.1, z: 0.8 }, info: 'Detachable oxygen mask.' },
            ],
            category: 'Headwear',
            price: 350,
            modelStatus: 'completed'
        },
        {
            _id: 'prod003',
            name: 'Lantern',
            arModel: {
                modelUrl: 'https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Models/master/2.0/Lantern/glTF/Lantern.gltf',
                scale: { x: 0.4, y: 0.4, z: 0.4 }
            },
            variants: [
                { name: 'Bronze', color: '#CD7F32', materialName: 'bronze', textureUrl: undefined },
            ],
            isArEnabled: true,
            category: 'Lighting',
            price: 120,
            modelStatus: 'completed'
        },
        {
            _id: 'tile001',
            name: 'White Marble Tile',
            arModel: { modelUrl: '', scale: {x:1, y:1, z:1}},
            variants: [
                { name: 'White Marble', color: '#F5F5DC', materialName: 'marble', textureUrl: 'https://placehold.co/600x400/F5F5DC/000000?text=White+Marble' },
            ],
            isArEnabled: false,
            category: 'Tiles',
            price: 15,
            modelStatus: 'completed'
        },
        {
            _id: 'tile002',
            name: 'Black Marble Tile',
            arModel: { modelUrl: '', scale: {x:1, y:1, z:1}},
            variants: [
                { name: 'Black Marble', color: '#000000', materialName: 'black_marble', textureUrl: 'https://placehold.co/600x400/000000/FFFFFF?text=Black+Marble' },
            ],
            isArEnabled: false,
            category: 'Paints',
            price: 18,
            modelStatus: 'completed'
        },
        {
            _id: 'prod004',
            name: 'Modern Sofa',
            arModel: { modelUrl: 'https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Models/master/2.0/Avocado/glTF/Avocado.gltf', scale: { x: 1, y: 1, z: 1 } },
            variants: [{ name: 'Grey', color: '#808080', materialName: 'default' }],
            isArEnabled: true,
            category: 'Furniture',
            price: 500,
            modelStatus: 'completed'
        }
    ];

    const allAvailableProducts = [...mockProducts, ...userModels];
    const allAvailableTextures = [...mockProducts, ...userTextures];


    const demoVideos: { [key: string]: string } = {
        bedroom: '/videos/bedroom-tour.mp4',
        living_room: '/videos/bedroom2-tour.mp4',
        kitchen: '/videos/bedroom-tour.mp4',
        bathroom: '/videos/bedroom2-tour.mp4',
        main_door: '/videos/main-door-tour.mp4',
        demo1: '/videos/bedroom-tour.mp4',
        demo2: '/videos/bedroom2-tour.mp4',
    };

    const trackARInteraction = useCallback(async (
        eventType: string,
        eventData?: Record<string, any>
    ) => {
        if (!user || !token) {
            console.warn("Analytics: User not authenticated. Skipping tracking.");
            return;
        }

        analyticsService.trackEvent(eventType, {
            ...eventData,
            user_id: user._id,
            current_mode: liveARMode ? 'live_ar' : 'video_overlay',
            current_product_id: product?._id,
            current_product_name: product?.name,
            current_room_memory_id: memoryId || currentCollaborationSession?.roomMemoryId,
            collaboration_session_id: currentCollaborationSession?._id,
            webxr_active: inWebXrSession,
            device: navigator.userAgent,
            product_category: product?.category,
            product_price: product?.price,
        });

    }, [user, token, memoryId, liveARMode, product, layoutProducts, currentCollaborationSession, inWebXrSession]);


    const loadPrivateRoomMemory = useCallback(async (id: string): Promise<RoomMemoryData | null> => {
        try {
            console.log("Simulating load from private room memory:", id);
            const dummyRoom = {
                _id: 'mem1', roomName: 'Test Room',
                layoutItems: [
                    { id: 'item1', productId: 'prod001', modelUrl: mockProducts[0].arModel.modelUrl, position: [0, -0.5, -2], rotation: [0, 0, 0], scale: 0.5 },
                ],
            };
            trackARInteraction('room_layout_loaded', { layoutId: id });
            return dummyRoom;
        } catch (error: any) {
            toast.error(`Error loading layout: ${error.message}`);
            return null;
        }
    }, [trackARInteraction, mockProducts]);

    const loadSharedRoomMemory = useCallback(async (id: string): Promise<RoomMemoryData | null> => {
        try {
            console.log(`Simulating loading shared room with ID: ${id}`);
            const dummySharedRoom = {
                _id: id, roomName: 'Shared Room',
                layoutItems: [
                    { id: 'item1', productId: 'prod002', modelUrl: mockProducts[1].arModel.modelUrl, position: [0.5, -0.5, -1], rotation: [0, 0, 0], scale: 0.8 },
                ],
            };
            trackARInteraction('shared_layout_loaded', { shareId: id });
            return dummySharedRoom;
        } catch (error: any) {
            toast.error(`Failed to load shared room: ${error.message}`);
            return null;
        }
    }, [trackARInteraction, mockProducts]);


    const loadCollaborationSession = useCallback(async (code: string): Promise<CollaborationSession | null> => {
        if (!user || !token) {
            toast.error('You must be logged in to join a collaboration session.');
            speakText('You must be logged in to join a collaboration session.');
            return null;
        }
        setLoading(true);
        try {
            console.log("Simulating join collaboration session:", code);
            const dummySession: CollaborationSession = {
                _id: 'collab1', invitationCode: code, roomMemoryId: 'mem1',
                participants: [{ userId: 'user123', role: 'editor' }, { userId: 'user456', role: 'viewer' }],
                isCollaboratorEditor: true,
            };
            setCurrentCollaborationSession(dummySession);
            setIsCollaboratorEditor(true);
            setAiAvatarMessage(`Joined collaboration session! You are a ${'editor'}.`);
            speakText(`Joined collaboration session! You are a ${'editor'}.`, () => {});
            toast.success("Joined collaboration session!");
            trackARInteraction('collaboration_joined', { sessionId: dummySession._id });

            const roomMemoryData = await loadPrivateRoomMemory(dummySession.roomMemoryId);
            if (roomMemoryData && roomMemoryData.layoutItems) {
                const populatedLayoutItems = roomMemoryData.layoutItems.map(item => ({
                    ...item,
                    product: mockProducts.find(p => p._id === item.productId)
                }));
                setLayoutProducts(populatedLayoutItems);
                setHistory([populatedLayoutItems]);
                setHistoryIndex(0);
            }
            return dummySession;
        } catch (err: any) {
            console.error("Error joining collaboration session:", err);
            setError(`Error joining collaboration: ${err.message}`);
            return null;
        } finally {
            setLoading(false);
        }
    }, [user, token, loadPrivateRoomMemory, trackARInteraction, mockProducts]);


    // --- Initial data fetch and collaboration session joining ---
    useEffect(() => {
        const initialLoad = async () => {
            if (loadingAuth) return;

            if (navigator.xr) {
                navigator.xr.isSessionSupported('immersive-ar').then(
                    (supported) => {
                        setIsWebXrSupported(supported);
                        console.log(`WebXR Immersive AR Supported: ${supported}`);
                        if (!supported) {
                            toast('WebXR AR not supported on this device/browser. Falling back to simulated AR.');
                        }
                    }
                ).catch(e => {
                    console.error("Error checking WebXR support:", e);
                    setIsWebXrSupported(false);
                });
            }


            if (collaborationCode && user && token) {
                console.log("Attempting to load collaboration session from URL.");
                await loadCollaborationSession(collaborationCode);
                navigate(location.pathname, { replace: true });
            } else {
                setLoading(true);
                setError(null);
                try {
                    let roomMemoryData = null;
                    if (memoryId) {
                        console.log("Loading from memoryId.");
                        const { allMemoryIds: allMemoryIdsFromState, initialIndex: initialIndexFromState } = location.state || {};
                        const initialIdx = (initialIndexFromState as number | undefined) || 0;

                        let currentMemoryIdToFetch = memoryId;
                        if (allMemoryIdsFromState && (allMemoryIdsFromState as string[]).length > 0) {
                            setAllTourMemories(allMemoryIdsFromState as string[]);
                            setCurrentTourIndex(initialIdx);
                            currentMemoryIdToFetch = (allMemoryIdsFromState as string[])[initialIdx];
                        }
                        roomMemoryData = await loadPrivateRoomMemory(currentMemoryIdToFetch);
                        setLiveARMode(true);
                    } else if (shareId) {
                        console.log("Loading from shareId.");
                        roomMemoryData = await loadSharedRoomMemory(shareId);
                        setLiveARMode(true);
                    } else if (productId) {
                        console.log("Loading from productId.");
                        const foundProduct = allAvailableProducts.find(p => p._id === productId);
                        if (foundProduct && foundProduct.isArEnabled && foundProduct.arModel?.modelUrl && foundProduct.modelStatus === 'completed') {
                            setProduct(foundProduct);
                            setSelectedProductId(foundProduct._id);
                            setProductScale(foundProduct.arModel.scale?.x || 0.5);
                            if (foundProduct.variants && foundProduct.variants.length > 0) {
                                setSelectedVariant(foundProduct.variants[0]);
                            }
                            const related = allAvailableProducts.filter(p => p.category === foundProduct.category && p._id !== foundProduct._id);
                            setSimilarProducts(related);
                            const initialLayoutItem: LayoutItem = {
                                id: 'initial-' + Date.now(),
                                productId: foundProduct._id,
                                modelUrl: foundProduct.arModel.modelUrl,
                                position: [0, 0, -2],
                                rotation: [0, 0, 0],
                                scale: (foundProduct.arModel.scale?.x || 0.5),
                                variantId: foundProduct.variants?.[0]?.name,
                                product: foundProduct
                            };
                            setLayoutProducts([initialLayoutItem]);
                            setSelectedLayoutItemId(initialLayoutItem.id);
                            setVideoOverlayProduct(allAvailableTextures.find(p => p.category === 'Tiles') || null);
                            setLiveARMode(true);
                        } else if (foundProduct && (foundProduct.modelStatus === 'pending' || foundProduct.modelStatus === 'processing')) {
                            toast.info(`3D model for ${foundProduct.name} is still processing. Please wait.`);
                            setError(`3D model for ${foundProduct.name} is still processing.`);
                        } else if (foundProduct && foundProduct.modelStatus === 'failed') {
                            toast.error(`3D model generation failed for ${foundProduct.name}. AR view not available.`);
                            setError(`3D model generation failed for ${foundProduct.name}.`);
                        } else {
                            toast.error(`Product with ID ${productId} not found or AR not enabled/model missing/status not completed.`);
                            setError(`Product with ID ${productId} not found or AR not enabled/model missing/status not completed.`);
                        }
                    } else {
                        console.log("Defaulting to video demo mode.");
                        setLiveARMode(false);
                        setShowWebcam(false);
                        setRoomType('living_room');
                        toast('Welcome to MatX AR Viewer! Select a product or load a room tour.');
                    }

                    if (roomMemoryData && roomMemoryData.layoutItems) {
                        console.log("Setting layout products from loaded data.");
                        const populatedLayoutItems = roomMemoryData.layoutItems.map(item => ({
                            ...item,
                            product: allAvailableProducts.find(p => p._id === item.productId)
                        }));
                        setLayoutProducts(populatedLayoutItems);
                        setProduct(populatedLayoutItems[0]?.product || null);
                        setSelectedProductId(populatedLayoutItems[0]?.productId || null);
                        setSelectedLayoutItemId(populatedLayoutItems[0]?.id || null);
                    }
                } catch (err: any) {
                    setError(`Initial load error: ${err.message}`);
                    toast.error(`Initial load error: ${err.message}`);
                } finally {
                    setLoading(false);
                }
            }
        };
        initialLoad();
    }, [collaborationCode, user, token, loadingAuth, memoryId, productId, shareId, location.state, location.search, navigate, loadCollaborationSession, loadPrivateRoomMemory, loadSharedRoomMemory, allAvailableProducts, allAvailableTextures]);


    // Effect to push layoutProducts to history when it changes (for Undo/Redo)
    useEffect(() => {
        const currentLayoutSerialized = JSON.stringify(layoutProducts);
        const historyCurrentSerialized = JSON.stringify(history[historyIndex]);

        if (currentLayoutSerialized !== historyCurrentSerialized && !isUpdatingRemotely.current) {
            if (debounceTimeoutRef.current) {
                clearTimeout(debounceTimeoutRef.current);
            }
            const currentLayoutSnapshot = JSON.parse(currentLayoutSerialized);
            debounceTimeoutRef.current = setTimeout(() => {
                setHistory(prevHistory => {
                    const newHistory = prevHistory.slice(0, historyIndex + 1);
                    if (JSON.stringify(newHistory[newHistory.length - 1]) !== JSON.stringify(currentLayoutSnapshot)) {
                        return [...newHistory, currentLayoutSnapshot];
                    }
                    return newHistory;
                });
                setHistoryIndex(prevIndex => prevIndex + 1);
                toast.success("Layout change recorded for Undo/Redo.");
            }, 300);
        }
    }, [layoutProducts, history, historyIndex]);

    useEffect(() => {
        const initialLayoutSerialized = JSON.stringify(layoutProducts);
        if (history.length === 0 || JSON.stringify(history[0]) !== initialLayoutSerialized) {
            setHistory([layoutProducts]);
            setHistoryIndex(0);
        }
    }, [memoryId, productId, shareId]);


    useEffect(() => {
        const currentActiveVideoElement = activeVideoElementRef.current;
        if (currentActiveVideoElement) {
            if (currentActiveVideoElement.paused) {
                currentActiveVideoElement.play().catch(error => console.error("Video play failed:", error));
            }
        }
    }, [activeVideoElementRef]);


    const canInteract = !memoryId && !shareId && !gameModeActive && (!currentCollaborationSession || isCollaboratorEditor);

    // --- WebXR Session Management ---
    const requestXrSession = async () => {
        if (!isWebXrSupported) {
            toast.error("Your device/browser does not support WebXR Immersive AR.");
            speakText("WebXR augmented reality is not supported here.");
            return;
        }
        try {
            const session = await navigator.xr!.requestSession('immersive-ar', {
                requiredFeatures: ['hit-test', 'dom-overlay', 'plane-detection', 'light-estimation'],
                domOverlay: { presenter: document.querySelector('#root') as Element }
            });
            xrSessionRef.current = session;
            setInWebXrSession(true);
            setLiveARMode(true);
            setShowWebcam(false);
            toast.success("Entered WebXR AR session!");
            speakText("Entered WebXR augmented reality session.");
            trackARInteraction('webxr_session_started');
            session.addEventListener('end', () => {
                xrSessionRef.current = null;
                setInWebXrSession(false);
                setLiveARMode(false);
                toast.info("WebXR AR session ended.");
                speakText("WebXR augmented reality session ended.");
                trackARInteraction('webxr_session_ended');
            });

            if (activeVideoElementRef.current) {
                const classifiedRoom = await aiClassifyRoomType(activeVideoElementRef.current);
                const detectedFurniture = await aiDetectExistingFurniture(activeVideoElementRef.current);
                setAiAvatarMessage(`AI analyzed your room: It's a ${classifiedRoom} with ${detectedFurniture.length > 0 ? detectedFurniture.join(', ') : 'no detectable furniture'}.`);
                speakText(`AI analyzed your room: It's a ${classifiedRoom}, with existing furniture like ${detectedFurniture.join(', ') || 'no detectable furniture'}.`);
                trackARInteraction('ai_room_analysis_on_xr_start', { roomType: classifiedRoom, detectedFurniture: detectedFurniture });
            }
        } catch (e) {
            toast.error(`Failed to start WebXR AR session: ${e}`);
            speakText("Failed to start WebXR augmented reality session.");
            setInWebXrSession(false);
        }
    };

    const endXrSession = () => {
        if (xrSessionRef.current) {
            xrSessionRef.current.end().catch(e => console.error("Error ending XR session:", e));
        }
    };

    const toggleARMode = (mode: 'live' | 'video') => {
        if (currentCollaborationSession) {
            toast.error("Cannot switch AR mode during a collaboration session.");
            speakText("Cannot switch AR mode during a collaboration session.");
            return;
        }
        if (mode === 'live') {
            setLiveARMode(true);
            setShowWebcam(true);
            toast.success('Switched to Live AR Camera Mode.');
            speakText('Switched to live camera mode.');
            trackARInteraction('mode_switched', { newMode: 'live_ar' });
        } else {
            setLiveARMode(false);
            setShowWebcam(false);
            setRoomType('living_room');
            toast.success('Switched to Interactive Video Overlay Mode.');
            speakText('Switched to interactive video overlay mode.');
            trackARInteraction('mode_switched', { newMode: 'video_overlay' });
        }
        setMeasurementMode(false);
        setSelectedLayoutItemId(null);
        setAiAvatarMessage(null);
        setGameModeActive(false);
        setProduct(null);
        setSelectedProductId(null);
        setSelectedLayoutItemId(null);
        setSizePreviewMode('default'); // Reset size preview mode
        if (inWebXrSession && xrSessionRef.current) {
            endXrSession();
        }
    };

    const handleBackgroundSourceChange = (source: 'webcam' | 'demo1' | 'demo2') => {
        if (currentCollaborationSession) {
            toast.error("Cannot change background source during a collaboration session.");
            speakText("Cannot change background source during a collaboration session.");
            return;
        }
        if (inWebXrSession) {
            toast.error("Cannot change video source during an active WebXR session.");
            speakText("Cannot change video source during an active WebXR session.");
            return;
        }
        setBackgroundSource(source);
        setShowWebcam(source === 'webcam');
        if (source === 'webcam') {
            toast.success('Switched to live webcam feed.');
            speakText('Switched to live webcam feed.');
        } else {
            toast(`Switched to demo video ${source.replace('demo', '')}.`);
            speakText(`Switched to demo video ${source.replace('demo', '')}.`);
        }
        trackARInteraction('background_source_changed', { newSource: source });
    };

    const toggleMaximize = () => {
        setIsMaximized(!isMaximized);
        speakText(isMaximized ? 'Minimizing view.' : 'Maximizing view.');
        trackARInteraction('view_maximized', { maximized: !isMaximized });
    };

    const handleScreenshot = useCallback(() => {
        const currentActiveVideoElement = activeVideoElementRef.current;
        const threeCanvas = document.querySelector('canvas');

        if (currentActiveVideoElement && threeCanvas instanceof HTMLCanvasElement) {
            const tempCanvas = document.createElement('canvas');
            const ctx = tempCanvas.getContext('2d');
            if (ctx) {
                tempCanvas.width = threeCanvas.width;
                tempCanvas.height = threeCanvas.height;

                ctx.drawImage(currentActiveVideoElement, 0, 0, tempCanvas.width, tempCanvas.height);
                ctx.drawImage(threeCanvas, 0, 0, tempCanvas.width, tempCanvas.height);

                const dataUrl = tempCanvas.toDataURL('image/png');
                const a = document.createElement('a');
                a.href = dataUrl;
                a.download = `matx-ar-screenshot-${Date.now()}.png`;
                document.body.appendChild(a);
                a.click();
                document.body.removeChild(a);
                toast.success('Screenshot captured and downloaded!');
                speakText('Screenshot captured and downloaded.');
                trackARInteraction('screenshot_captured');
            } else {
                toast.error('Could not create canvas context for screenshot.');
                speakText('Screenshot failed.');
            }
        } else {
            toast.error('No active video or 3D canvas to capture screenshot from.');
            speakText('Screenshot failed, no active view.');
        }
    }, [trackARInteraction, activeVideoElementRef]);


    const handleReset = () => {
        if (currentCollaborationSession) {
            toast.error("Cannot reset view during a collaboration session.");
            speakText("Cannot reset view during a collaboration session.");
            return;
        }
        if (inWebXrSession && xrSessionRef.current) {
            endXrSession();
        }

        setMeasurementMode(false);
        setPlacementMode('free');
        setIsColliding(false);
        setAiAvatarMessage(null);
        setIsBeforeMode(true);
        setVideoOverlayProduct(null);
        setGameModeActive(false);
        setShowMiniMap(false);
        setAnalysisReport(null);
        setSizePreviewMode('default');

        const currentInitialProduct = mockProducts.find(p => p._id === productId);
        if (currentInitialProduct && !memoryId && !shareId && liveARMode) {
            const initialLayoutItem: LayoutItem = {
                id: 'initial-' + Date.now(),
                productId: currentInitialProduct._id,
                modelUrl: currentInitialProduct.arModel.modelUrl,
                position: [0, 0, -2],
                rotation: [0, 0, 0],
                scale: (currentInitialProduct.arModel.scale?.x || 0.5),
                variantId: currentInitialProduct.variants?.[0]?.name,
                product: currentInitialProduct
            };
            setLayoutProducts([initialLayoutItem]);
            setSelectedLayoutItemId(initialLayoutItem.id);
            setProductScale(currentInitialProduct.arModel.scale?.x || 0.5);
            setSelectedVariant(currentInitialProduct.variants?.[0] || null);
        } else if (memoryId || shareId) {
            if (memoryId) handleTourNavigation('current');
            if (shareId) setLayoutProducts([]);
        } else {
            setLayoutProducts([]);
            setProduct(null);
            setSelectedProductId(null);
            setSelectedLayoutItemId(null);
            setVideoOverlayProduct(mockProducts.find(p => p.category === 'Tiles') || null);
            setRoomType('living_room');
            setLiveARMode(false);
            setShowWebcam(false);
        }
        toast.success('AR view reset.');
        speakText('AR view reset to initial state.');
        setHistory([[]]);
        setHistoryIndex(0);
        trackARInteraction('view_reset');
    };

    const handleVariantChange = (variant: Product['variants'][0]) => {
        if (currentCollaborationSession && !isCollaboratorEditor) {
            toast.error("Only editors can change product variants in a collaboration session.");
            speakText("Only editors can change product variants in a collaboration session.");
            return;
        }
        setSelectedVariant(variant);
        toast.success(`Switched to variant: ${variant.name}`);
        speakText(`Switched to variant ${variant.name}.`);

        if (liveARMode) {
            const newLayoutProducts = layoutProducts.map(item =>
                item.id === selectedLayoutItemId ? { ...item, variantId: variant.name } : item
            );
            setLayoutProducts(newLayoutProducts);
            trackARInteraction('product_variant_changed', { productId: selectedProductId, newVariant: variant.name });
        } else {
            if (videoOverlayProduct) {
                setVideoOverlayProduct(prev => prev ? { ...prev, variants: [variant] } : null);
                setIsBeforeMode(false);
                trackARInteraction('video_overlay_variant_changed', { newProductId: videoOverlayProduct._id, newProductName: videoOverlayProduct.name, newVariant: variant.name });
            }
        }
    };

    const handleProductSwap = (newProductId: string) => {
        if (currentCollaborationSession && !isCollaboratorEditor) {
            toast.error("Only editors can swap products in a collaboration session.");
            speakText("Only editors can swap products in a collaboration session.");
            return;
        }
        const newProduct = allAvailableProducts.find(p => p._id === newProductId);
        if (newProduct) {
            if (liveARMode && newProduct.isArEnabled) {
                if (newProduct.modelStatus !== 'completed') {
                    toast.error(`Cannot swap: 3D model for ${newProduct.name} is ${newProduct.modelStatus}.`);
                    speakText(`Cannot swap: 3D model for ${newProduct.name} is ${newProduct.modelStatus}.`);
                    return;
                }
                if (selectedLayoutItemId) {
                    const newLayoutProducts = layoutProducts.map(item =>
                        item.id === selectedLayoutItemId ? {
                            ...item,
                            productId: newProduct._id,
                            modelUrl: newProduct.arModel.modelUrl,
                            scale: (newProduct.arModel.scale?.x || 0.5),
                            variantId: newProduct.variants?.[0]?.name,
                            product: newProduct
                        } : item
                    );
                    setLayoutProducts(newLayoutProducts);
                } else {
                    const newItem: LayoutItem = {
                        id: 'new-' + Date.now(),
                        productId: newProduct._id,
                        modelUrl: newProduct.arModel.modelUrl,
                        position: [0, 0, -2],
                        rotation: [0, 0, 0],
                        scale: (newProduct.arModel.scale?.x || 0.5),
                        variantId: newProduct.variants?.[0]?.name,
                        product: newProduct
                    };
                    setLayoutProducts(prev => [...prev, newItem]);
                    setSelectedLayoutItemId(newItem.id);
                }
                setProduct(newProduct);
                setSelectedProductId(newProduct._id);
                setProductScale(newProduct.arModel.scale?.x || 0.5);
                setSelectedVariant(newProduct.variants && newProduct.variants.length > 0 ? newProduct.variants[0] : null);
                toast.success(`Swapped to ${newProduct.name}`);
                speakText(`Swapped to ${newProduct.name}.`);
                trackARInteraction('product_swapped', { oldProductId: selectedProductId, newProductId: newProduct._id, newProductName: newProduct.name });
            } else if (!liveARMode && !newProduct.isArEnabled) {
                setVideoOverlayProduct(newProduct);
                setSelectedVariant(newProduct.variants && newProduct.variants.length > 0 ? newProduct.variants[0] : null);
                setIsBeforeMode(false);
                trackARInteraction('video_overlay_product_swapped', { newProductId: newProduct._id, newProductName: newProduct.name });
            } else {
                toast.error("Cannot swap: Product type mismatch for current mode (AR vs. Video Overlay) or model not ready.");
                speakText("Cannot swap product. Type mismatch or model not ready.");
            }
        } else {
            toast.error('Product not found.');
            speakText('Product not found.');
        }
    };

    const handleTourNavigation = useCallback(async (direction: 'next' | 'prev' | 'current') => {
        if (currentCollaborationSession) {
            toast.error("Cannot navigate tour during a collaboration session.");
            speakText("Cannot navigate tour during a collaboration session.");
            return;
        }
        if (allTourMemories.length === 0) return;

        let newIndex = currentTourIndex;
        if (direction === 'next') {
            newIndex = (currentTourIndex + 1) % allTourMemories.length;
        } else if (direction === 'prev') {
            newIndex = (currentTourIndex - 1 + allTourMemories.length) % allTourMemories.length;
        }

        setCurrentTourIndex(newIndex);
        setLoading(true);
        setError(null);

        try {
            const nextMemoryId = allTourMemories[newIndex];
            const roomMemoryData = await loadPrivateRoomMemory(nextMemoryId);
            if (roomMemoryData && roomMemoryData.layoutItems && roomMemoryData.layoutItems.length > 0) {
                const populatedLayoutItems = roomMemoryData.layoutItems.map(item => ({
                    ...item,
                    position: item.position as number[],
                    rotation: item.rotation as number[],
                    product: mockProducts.find(p => p._id === item.productId)
                }));
                setLayoutProducts(populatedLayoutItems);
                setProduct(populatedLayoutItems[0]?.product || null);
                setSelectedProductId(populatedLayoutItems[0]?.productId || null);
                setSelectedLayoutItemId(populatedLayoutItems[0]?.id || null);
                toast.success(`Loaded room tour: ${roomMemoryData.roomName || 'Unnamed'}`);
                speakText(`Loaded room tour: ${roomMemoryData.roomName || 'Unnamed'}.`);
                setHistory([populatedLayoutItems]);
                setHistoryIndex(0);
                trackARInteraction('tour_navigated', { tourId: roomMemoryData._id, newIndex, newRoomName: roomMemoryData.roomName });
            } else {
                toast('Failed to fetch room memory or no items found for tour.');
                speakText('Failed to fetch room memory or no items found for tour.');
            }
        } catch (err: any) {
            console.error('Error navigating tour:', err);
            setError(`Error loading next room: ${err.message}`);
            toast.error(`Error loading next room: ${err.message}`);
            speakText(`Error loading next room.`);
        } finally {
            setLoading(false);
        }
    }, [allTourMemories, currentTourIndex, mockProducts, loadPrivateRoomMemory, trackARInteraction, currentCollaborationSession]);


    const handlePlaceNewProduct = useCallback(async (position: THREE.Vector3, rotation: THREE.Euler, scale: number) => {
        if (currentCollaborationSession && !isCollaboratorEditor) {
            toast.error("You do not have edit permissions in this collaboration session.");
            speakText("You do not have edit permissions in this collaboration session.");
            return;
        }
        if (!product) {
            toast('No product selected to place.');
            speakText('No product selected to place.');
            return;
        }

        let suggestedPosition = position;
        let suggestedRotation = rotation;
        let placementMessage = `Placed ${product.name}!`;

        if (activeVideoElementRef.current) {
            const classifiedRoom = await aiClassifyRoomType(activeVideoElementRef.current);
            const detectedFurniture = await aiDetectExistingFurniture(activeVideoElementRef.current);

            if (classifiedRoom === 'living_room' && product.category === 'Furniture') {
                const existingSofas = detectedFurniture.filter(item => item === 'sofa');
                if (existingSofas.length > 0) {
                    placementMessage = `Placed ${product.name} with your detected sofa.`;
                    speakText(`Placed ${product.name} with your detected sofa.`);
                }
            } else if (classifiedRoom === 'bedroom' && product.category === 'Lighting') {
                placementMessage = `Placed ${product.name} at a good spot for your bedroom.`;
                speakText(`Placed ${product.name} at a good spot for your bedroom.`);
                suggestedPosition.z -= 0.5;
            } else if (classifiedRoom === 'kitchen' && product.category === 'Lighting') {
                placementMessage = `Placed ${product.name} in your kitchen.`;
                speakText(`Placed ${product.name} in your kitchen.`);
                suggestedPosition.y = Math.max(suggestedPosition.y, 0.5);
            }

            if (classifiedRoom !== 'unknown' && detectedFurniture.length === 0) {
                toast.info(`Your ${classifiedRoom} looks a bit empty! How about adding more furniture?`);
                speakText(`Your ${classifiedRoom} looks a bit empty! How about adding more furniture?`);
            }
        }


        const newItem: LayoutItem = {
            id: 'item-' + Date.now(),
            productId: product._id,
            modelUrl: product.arModel?.modelUrl || '',
            position: suggestedPosition.toArray(),
            rotation: suggestedRotation.toArray().slice(0, 3),
            scale: scale,
            variantId: selectedVariant?.name,
            product: product
        };
        setLayoutProducts(prev => [...prev, newItem]);
        setSelectedLayoutItemId(newItem.id);
        toast.success(placementMessage);
        trackARInteraction('product_placed', { productId: product._id, position: newItem.position, scale: newItem.scale, variantId: newItem.variantId });
    }, [product, selectedVariant, setLayoutProducts, currentCollaborationSession, isCollaboratorEditor, trackARInteraction, activeVideoElementRef, aiClassifyRoomType, aiDetectExistingFurniture]);

    const handleUpdatePlacedProduct = useCallback((id: string, newPosition?: THREE.Vector3, newRotation?: THREE.Euler, newScale?: number) => {
        if (currentCollaborationSession && !isCollaboratorEditor) {
            toast.error("You do not have edit permissions in this collaboration session.");
            speakText("You do not have edit permissions in this collaboration session.");
            return;
        }
        setLayoutProducts(prev => prev.map(item => {
            if (item.id === id) {
                const updatedItem = {
                    ...item,
                    position: newPosition ? newPosition.toArray() : item.position,
                    rotation: newRotation ? newRotation.toArray().slice(0, 3) : item.rotation,
                    scale: newScale !== undefined ? newScale : item.scale,
                };
                if (selectedLayoutItemId !== null && selectedLayoutItemId === id) {
                    if (newScale !== undefined) setProductScale(newScale);
                }
                trackARInteraction('product_manipulated', {
                    productId: item.productId,
                    id: item.id,
                    oldPosition: item.position,
                    newPosition: updatedItem.position,
                    oldRotation: item.rotation,
                    newRotation: updatedItem.rotation,
                    oldScale: item.scale,
                    newScale: updatedItem.scale
                });
                return updatedItem;
            }
            return item;
        }));
    }, [selectedLayoutItemId, layoutProducts, trackARInteraction, currentCollaborationSession, isCollaboratorEditor]);

    const handleDeletePlacedProduct = useCallback((idToDelete: string) => {
        if (currentCollaborationSession && !isCollaboratorEditor) {
            toast.error("You do not have edit permissions in this collaboration session.");
            speakText("You do not have edit permissions in this collaboration session.");
            return;
        }
        const deletedProduct = layoutProducts.find(item => item.id === idToDelete);
        setLayoutProducts(prev => prev.filter(item => item.id !== idToDelete));
        if (selectedLayoutItemId === idToDelete) {
            setSelectedLayoutItemId(null);
            setProduct(null);
            setProductScale(0.5);
            setSelectedVariant(null);
        }
        toast.success("Product removed from scene.");
        speakText(`${deletedProduct?.product?.name || 'Product'} removed from scene.`);
        trackARInteraction('product_deleted', { productId: product?._id, id: idToDelete });
    }, [selectedLayoutItemId, setLayoutProducts, layoutProducts, trackARInteraction, currentCollaborationSession, isCollaboratorEditor, product]);

    const handleSelectPlacedProduct = useCallback((id: string) => {
        const item = layoutProducts.find(p => p.id === id);
        if (item && item.product) {
            if (selectedLayoutItemId && productSelectionTimers.current.has(selectedLayoutItemId)) {
                const startTime = productSelectionTimers.current.get(selectedLayoutItemId)!;
                const duration = (performance.now() - startTime) / 1000;
                trackARInteraction('product_view_duration', {
                    productId: selectedLayoutItemId,
                    duration: parseFloat(duration.toFixed(2))
                });
                productSelectionTimers.current.delete(selectedLayoutItemId);
            }
            setSelectedLayoutItemId(id);
            setProduct(item.product);
            setProductScale(item.scale);
            setSelectedVariant(item.product.variants?.find(v => v.name === item.variantId) || null);
            toast(`Selected ${item.product.name} for manipulation.`);
            speakText(`Selected ${item.product.name}.`);
            trackARInteraction('product_selected', { productId: item.productId, productName: item.product.name });
            productSelectionTimers.current.set(id, performance.now());
        }
    }, [layoutProducts, trackARInteraction, selectedLayoutItemId]);

    const productSelectionTimers = useRef(new Map<string, number>());
    useEffect(() => {
        const prevSelectedId = location.state?.prevSelectedLayoutItemId;
        if (prevSelectedId && productSelectionTimers.current.has(prevSelectedId)) {
            const startTime = productSelectionTimers.current.get(prevSelectedId)!;
            const duration = (performance.now() - startTime) / 1000;
            trackARInteraction('product_view_duration', {
                productId: prevSelectedId,
                duration: parseFloat(duration.toFixed(2))
            });
            productSelectionTimers.current.delete(prevSelectedId);
        }
        return () => {
            productSelectionTimers.current.forEach((startTime, id) => {
                const duration = (performance.now() - startTime) / 1000;
                trackARInteraction('product_view_duration', {
                    productId: id,
                    duration: parseFloat(duration.toFixed(2))
                });
            });
            productSelectionTimers.current.clear();
        };
    }, [selectedLayoutItemId, trackARInteraction, location.state]);


    const handleUndo = useCallback(() => {
        if (currentCollaborationSession && !isCollaboratorEditor) {
            toast.error("Only editors can use Undo/Redo in a collaboration session.");
            speakText("Only editors can use Undo/Redo in a collaboration session.");
            return;
        }
        if (historyIndex > 0) {
            const prevIndex = historyIndex - 1;
            setLayoutProducts(history[prevIndex]);
            setHistoryIndex(prevIndex);
            toast.success("Undo successful!");
            speakText("Undo successful.");
            trackARInteraction('undo_action');
        } else {
            toast("Nothing to undo.");
            speakText("Nothing to undo.");
        }
    }, [history, historyIndex, trackARInteraction, currentCollaborationSession, isCollaboratorEditor]);

    const handleRedo = useCallback(() => {
        if (currentCollaborationSession && !isCollaboratorEditor) {
            toast.error("Only editors can use Undo/Redo in a collaboration session.");
            speakText("Only editors can use Undo/Redo in a collaboration session.");
            return;
        }
        if (historyIndex < history.length - 1) {
            const nextIndex = historyIndex + 1;
            setLayoutProducts(history[nextIndex]);
            setHistoryIndex(nextIndex);
            toast.success("Redo successful!");
            speakText("Redo successful.");
            trackARInteraction('redo_action');
        } else {
            toast("Nothing to redo.");
            speakText("Nothing to redo.");
        }
    }, [history, historyIndex, trackARInteraction, currentCollaborationSession, isCollaboratorEditor]);


    const handleSaveLayout = async () => {
        if (!user) {
            toast.error('Please log in to save your room layout.');
            speakText('Please log in to save your room layout.');
            return;
        }
        if (layoutProducts.length === 0) {
            toast('No products placed to save layout.');
            speakText('No products placed to save layout.');
            return;
        }
        if (memoryId || shareId) {
            toast.error('Cannot save layout in tour viewing or shared mode. Please go to a product page to start a new layout.');
            speakText('Cannot save layout in tour viewing or shared mode.');
            return;
        }
        if (currentCollaborationSession) {
            toast.error("Saving layout directly is not available during a collaboration session. The session owner manages saving.");
            speakText("Saving layout directly is not available during a collaboration session.");
            return;
        }

        let screenshotBase64: string | undefined;
        const currentActiveVideoElement = activeVideoElementRef.current;

        if (currentActiveVideoElement) {
            const canvas = document.createElement('canvas');
            const ctx = canvas.getContext('2d');
            if (ctx) {
                canvas.width = currentActiveVideoElement.videoWidth || currentActiveVideoElement.width || 640;
                canvas.height = currentActiveVideoElement.videoHeight || currentActiveVideoElement.height || 480;
                ctx.drawImage(currentActiveVideoElement, 0, 0, canvas.width, canvas.height);
                const threeCanvas = document.querySelector('canvas');
                if (threeCanvas instanceof HTMLCanvasElement) {
                    ctx.drawImage(threeCanvas, 0, 0, canvas.width, canvas.height);
                }
                screenshotBase64 = canvas.toDataURL('image/jpeg', 0.8);
            }
        }

        const roomName = prompt('Enter a name for this room layout (e.g., "Living Room Setup"):');
        if (!roomName) {
            toast('Room name is required to save layout.');
            speakText('Room name is required to save layout.');
            return;
        }

        const layoutItemsToSave: Omit<LayoutItem, 'product'>[] = layoutProducts.map(item => ({
            id: item.id,
            productId: item.productId,
            modelUrl: item.modelUrl,
            position: item.position,
            rotation: item.rotation,
            scale: item.scale,
            variantId: item.variantId,
        }));

        try {
            const savedResult = await saveRoomMemory({
                roomName,
                screenshotBase64,
                layoutItems: layoutItemsToSave,
                userId: user?._id
            });
            if (savedResult && savedResult._id) {
                toast.success(`Room layout saved successfully to MongoDB! ID: ${savedResult._id}`);
                speakText(`Room layout ${roomName} saved successfully.`);
                trackARInteraction('layout_saved', { layoutId: savedResult._id, layoutName: roomName });
            } else {
                toast.success('Room layout saved successfully!');
                speakText('Room layout saved successfully.');
            }
        }
        catch (err: any) {
            console.error("Error during handleSaveLayout:", err);
            toast.error(`Error saving layout: ${err.message}`);
            speakText(`Error saving layout.`);
        }
    };

    const handleLoadLayout = async () => {
        if (!user) {
            toast.error('Please log in to load your room layout.');
            speakText('Please log in to load your room layout.');
            return;
        }
        if (memoryId || shareId || currentCollaborationSession) {
            toast.error('Cannot load layout during tour viewing, shared view, or a collaboration session. Please exit first.');
            speakText('Cannot load layout during tour viewing, shared view, or a collaboration session.');
            return;
        }

        const loadId = prompt('Enter the ID of the room layout to load (e.g., "652b7a9e00c3b01a2b123456"):');
        if (!loadId) {
            toast('Layout ID is required to load layout.');
            speakText('Layout ID is required to load layout.');
            return;
        }

        try {
            const loadedData = await loadPrivateRoomMemory(loadId);
            if (loadedData && loadedData.layoutItems && loadedData.layoutItems.length > 0) {
                const populatedLayoutItems = loadedData.layoutItems.map(item => ({
                    ...item,
                    position: item.position,
                    rotation: item.rotation,
                    product: mockProducts.find(p => p._id === item.productId)
                }));
                setLayoutProducts(populatedLayoutItems);
                if (populatedLayoutItems.length > 0) {
                    setProduct(populatedLayoutItems[0]?.product || null);
                    setSelectedProductId(populatedLayoutItems[0]?.productId || null);
                    setSelectedLayoutItemId(populatedLayoutItems[0]?.id || null);
                    setProductScale(populatedLayoutItems[0]?.scale || 0.5);
                    setSelectedVariant(populatedLayoutItems[0]?.product?.variants?.find(v => v.name === populatedLayoutItems[0]?.variantId) || null);
                }
                toast.success(`Loaded room layout "${loadedData.roomName}" loaded from MongoDB!`);
                speakText(`Loaded room layout ${loadedData.roomName}.`);
                trackARInteraction('layout_loaded_manual', { layoutId: loadId, layoutName: loadedData.roomName });
            } else {
                toast('No saved layout found for that ID, or data is empty.');
                speakText('No saved layout found for that ID, or data is empty.');
            }
        }
        catch (err: any) {
            console.error("Error during handleLoadLayout:", err);
            toast.error(`Error loading layout: ${err.message}`);
            speakText(`Error loading layout.`);
        }
    };


    const handleRotateProduct = useCallback((axis: 'x' | 'y' | 'z', direction: 1 | -1) => {
        if (currentCollaborationSession && !isCollaboratorEditor) {
            toast.error("You do not have edit permissions in this collaboration session.");
            speakText("You do not have edit permissions in this collaboration session.");
            return;
        }
        if (!selectedLayoutItemId) {
            toast.error("No product selected for rotation.");
            speakText("No product selected for rotation.");
            return;
        }
        const currentItem = layoutProducts.find(item => item.id === selectedLayoutItemId);
        if (!currentItem) return;

        const newRotation = new THREE.Euler(
            currentItem.rotation[0],
            currentItem.rotation[1],
            currentItem.rotation[2]
        );
        const angle = Math.PI / 8;
        if (axis === 'x') newRotation.x += direction * angle;
        if (axis === 'y') newRotation.y += direction * angle;
        if (axis === 'z') newRotation.z += direction * angle;

        handleUpdatePlacedProduct(selectedLayoutItemId, undefined, newRotation, undefined);
        toast.success(`Rotated product ${direction === 1 ? 'clockwise' : 'counter-clockwise'} on ${axis}-axis.`);
        speakText(`Product rotated ${direction === 1 ? 'clockwise' : 'counter-clockwise'} on ${axis}-axis.`);
    }, [selectedLayoutItemId, layoutProducts, handleUpdatePlacedProduct, currentCollaborationSession, isCollaboratorEditor]);

    const handleScaleProduct = useCallback((direction: 'up' | 'down') => {
        if (currentCollaborationSession && !isCollaboratorEditor) {
            toast.error("You do not have edit permissions in this collaboration session.");
            speakText("You do not have edit permissions in this collaboration session.");
            return;
        }
        if (!selectedLayoutItemId) {
            toast.error("No product selected for scaling.");
            speakText("No product selected for scaling.");
            return;
        }
        const currentItem = layoutProducts.find(item => item.id === selectedLayoutItemId);
        if (!currentItem) return;

        const scaleFactor = direction === 'up' ? 1.1 : 0.9;
        const newScale = currentItem.scale * scaleFactor;

        handleUpdatePlacedProduct(selectedLayoutItemId, undefined, undefined, newScale);
        toast.success(`Scaled product ${direction}.`);
        speakText(`Product scaled ${direction}.`);
    }, [selectedLayoutItemId, layoutProducts, handleUpdatePlacedProduct, currentCollaborationSession, isCollaboratorEditor]);


    const handleARGameMode = async () => {
        if (currentCollaborationSession && !isCollaboratorEditor) {
            toast.error("AR Game Mode is not available for viewers in a collaboration session.");
            speakText("AR Game Mode is not available for viewers in a collaboration session.");
            return;
        }
        if (!liveARMode) {
            toast.error("AR Game Mode is only available in Live AR Camera Mode.");
            speakText("AR Game Mode is only available in Live AR Camera Mode.");
            return;
        }
        if (gameModeActive) {
            toast.error("Game is already active!");
            speakText("Game is already active!");
            return;
        }
        if (!product || !product.isArEnabled) {
            toast.error("Please select an AR-enabled product to start the game.");
            speakText("Please select an AR-enabled product to start the game.");
            return;
        }
        if (memoryId || shareId) {
            toast.error("Game mode not available in tour viewing or shared mode.");
            speakText("Game mode not available in tour viewing or shared mode.");
            return;
        }
        if (!selectedLayoutItemId) {
            toast.error("Please place the selected product first to start the game.");
            speakText("Please place the selected product first to start the game.");
            return;
        }

        setGameModeActive(true);
        setGameTimer(20);
        setGameObjective(`Place the ${product.name || 'product'} on the floor!`);
        setGameScore(0);
        setAiAvatarMessage("Welcome to AR Placement Challenge! Place the selected product precisely to earn points!");
        setIsAIAvatarSpeaking(true);
        speakText("Welcome to AR Placement Challenge! Place the selected product precisely to earn points!");


        gameIntervalRef.current = setInterval(() => {
            setGameTimer(prev => {
                if (prev <= 1) {
                    if (gameIntervalRef.current) clearInterval(gameIntervalRef.current);
                    setGameModeActive(false);
                    setIsAIAvatarSpeaking(false);
                    const currentProductItem = layoutProducts.find(item => item.id === selectedLayoutItemId);
                    if (currentProductItem && currentProductItem.position[1] < -0.8) {
                        toast.success("Challenge Complete! You earned a Decorator Badge!");
                        speakText("Challenge Complete! You earned a Decorator Badge!");
                        setGameScore(100);
                        setAiAvatarMessage("Congratulations! You're a true AR decorator!");
                    } else {
                        toast.error("Time's up! Challenge Failed. Try again!");
                        speakText("Time's up! Challenge Failed. Try again!");
                        setAiAvatarMessage("Oh no, time ran out! Better luck next time.");
                    }
                    trackARInteraction('ar_game_ended', { score: gameScore, success: currentProductItem && currentProductItem.position[1] < -0.8 });
                    return 0;
                }
                return prev - 1;
            });
        }, 1000);
        trackARInteraction('ar_game_started', { objective: gameObjective });
    };


    const handleAddAllToCart = () => {
        if (!user) {
            toast.error('Please log in to add items to cart.');
            speakText('Please log in to add items to cart.');
            return;
        }
        if (layoutProducts.length === 0) {
            toast('No products placed to add to cart.');
            speakText('No products placed to add to cart.');
            return;
        }
        if (currentCollaborationSession) {
            toast.error("Adding to cart is not available during a collaboration session.");
            speakText("Adding to cart is not available during a collaboration session.");
            return;
        }
        const productIds = layoutProducts.map(item => item.productId);
        toast.success(`Added ${productIds.length} product(s) to cart! (IDs: ${productIds.join(', ')})`);
        speakText(`${productIds.length} products added to cart.`);
        trackARInteraction('add_all_to_cart', { productIds });
    };

    const handleVoiceControl = async () => {
        if (currentCollaborationSession && !isCollaboratorEditor) {
            toast.error("Voice Control for manipulation is not available for viewers in a collaboration session.");
            speakText("Voice Control for manipulation is not available for viewers in a collaboration session.");
            return;
        }
        if (!liveARMode) {
            toast.error("Voice Control is only available in Live AR Camera Mode.");
            speakText("Voice Control is only available in Live AR Camera Mode.");
            return;
        }
        toast.success('Voice control activated. Try saying "rotate left" or "make bigger".');
        setAiAvatarMessage("Listening for your command...");
        setIsAIAvatarSpeaking(true);

        startSpeechRecognition(
            async (command: string) => {
                setAiAvatarMessage(`Processing command: "${command}"...`);
                if (command.toLowerCase().includes("rotate left") && selectedLayoutItemId) {
                    handleRotateProduct('y', -1);
                    setAiAvatarMessage("Product rotated left!");
                } else if (command.toLowerCase().includes("rotate right") && selectedLayoutItemId) {
                    handleRotateProduct('y', 1);
                    setAiAvatarMessage("Product rotated right!");
                } else if (command.toLowerCase().includes("make bigger") && selectedLayoutItemId) {
                    handleScaleProduct('up');
                    setAiAvatarMessage("Product made bigger!");
                } else if (command.toLowerCase().includes("make smaller") && selectedLayoutItemId) {
                    handleScaleProduct('down');
                    setAiAvatarMessage("Product made smaller!");
                } else if (command.toLowerCase().includes("delete") && selectedLayoutItemId) {
                    handleDeletePlacedProduct(selectedLayoutItemId);
                    setAiAvatarMessage("Product deleted!");
                } else if (command.toLowerCase().includes("place") && product) {
                    handlePlaceNewProduct(new THREE.Vector3(0, 0, -2), new THREE.Euler(0, 0, 0), productScale);
                    setAiAvatarMessage("Product placed!");
                } else if (command.toLowerCase().includes("auto fit") && selectedLayoutItemId) {
                    handleAutoFitProduct();
                    setAiAvatarMessage("Attempting to auto-fit product.");
                }
                else if (command.toLowerCase().includes("cozy living room") || command.toLowerCase().includes("minimalist design")) {
                    setAiAvatarMessage("Thinking about your design preferences...");
                    await speakText(`Alright, I'll try to generate a ${command} design.`);
                    handleRoomPresets(command.toLowerCase().includes("cozy") ? 'Cozy' : 'Minimalist');
                    setAiAvatarMessage(`Here's a ${command} layout for you!`);
                } else if (command.toLowerCase().includes("what do you recommend")) {
                    handleAIRecommendations();
                } else if (command.toLowerCase().includes("measure distance")) {
                    setMeasurementMode(true);
                    setAiAvatarMessage("Measurement tool activated. Click two points on the floor to measure the distance.");
                } else if (command.toLowerCase().includes("hide map")) {
                    setShowMiniMap(false);
                    setAiAvatarMessage("Mini-map hidden.");
                } else if (command.toLowerCase().includes("show map")) {
                    setShowMiniMap(true);
                    setAiAvatarMessage("Mini-map shown.");
                }
                else {
                    const aiResponse = await callGeminiAPI(`User said: "${command}". Respond as a helpful AR home decor assistant. Also, consider the current products placed in the scene."`);
                    setAiAvatarMessage(aiResponse);
                }
                setIsAIAvatarSpeaking(false);
                trackARInteraction('voice_command', { command, action: 'processed' });
            },
            (error: any) => {
                console.error("Speech recognition error:", error);
                setAiAvatarMessage("Speech recognition failed. Please try again.");
                setIsAIAvatarSpeaking(false);
                trackARInteraction('voice_command_failed', { error: error.message });
            }
        );
    };

    const handleWallPaintPreview = () => {
        if (currentCollaborationSession && !isCollaboratorEditor) {
            toast.error("Wall Paint Preview is not available during a collaboration session.");
            speakText("Wall Paint Preview is not available during a collaboration session.");
            return;
        }
        if (!liveARMode) {
            toast.error("Wall Paint Preview is only available in Interactive Demo Video mode.");
            speakText("Wall Paint Preview is only available in Video Mode.");
            return;
        }
        if (!videoOverlayProduct) {
            const randomTile = allAvailableTextures.filter(p => p.category === 'Tiles')[0];
            if (randomTile) {
                setVideoOverlayProduct(randomTile);
                setIsBeforeMode(false);
                setAiAvatarMessage(`Applying ${randomTile.name} texture to the video!`);
                toast.success(`Applied ${randomTile.name} as wall paint!`);
                speakText(`Applying ${randomTile.name} texture to the video!`);
                trackARInteraction('wall_paint_applied', { productId: randomTile._id, productName: randomTile.name });
            } else {
                toast.error("No tile/paint products available for preview.");
                setAiAvatarMessage("Sorry, no textures available to preview at the moment.");
                speakText("Sorry, no textures available to preview at the moment.");
            }
        } else {
            setIsBeforeMode(prev => !prev);
            setAiAvatarMessage(isBeforeMode ? `Applying ${videoOverlayProduct.name} texture to the video!` : "Showing original video.");
            toast(isBeforeMode ? `Applied ${videoOverlayProduct.name} as wall paint!` : 'Showing original video.');
            speakText(isBeforeMode ? `Applying ${videoOverlayProduct.name} texture to the video!` : "Showing original video.");
            trackARInteraction('wall_paint_toggled', { showingOverlay: !isBeforeMode, productId: videoOverlayProduct._id });
        }
        setIsAIAvatarSpeaking(true);
        setTimeout(() => setIsAIAvatarSpeaking(false), 3000);
    };

    const handleAutoFitProduct = useCallback(() => {
        if (currentCollaborationSession && !isCollaboratorEditor) {
            toast.error("Auto-Fit is not available for viewers in a collaboration session.");
            speakText("Auto-Fit is not available for viewers in a collaboration session.");
            return;
        }
        if (!selectedLayoutItemId) {
            toast.error("Please select a product in the 3D scene to auto-fit.");
            speakText("Please select a product in the 3D scene to auto-fit.");
            return;
        }
        const currentItem = layoutProducts.find(item => item.id === selectedLayoutItemId);
        if (!currentItem || !currentItem.product) return;

        const newPosition = new THREE.Vector3(0, -0.5, 0);
        const newScale = 0.8;
        const newRotation = new THREE.Euler(0, currentItem.rotation[1], 0);

        handleUpdatePlacedProduct(selectedLayoutItemId, newPosition, newRotation, newScale);
        toast.success(`Auto-fitted ${currentItem.product.name} to a standard position.`);
        setAiAvatarMessage(`I've adjusted the ${currentItem.product.name} for a better fit!`);
        setIsAIAvatarSpeaking(true);
        speakText(`I've adjusted the ${currentItem.product.name} for a better fit!`);
        trackARInteraction('auto_fit_product', { productId: currentItem.productId, productName: currentItem.name, newPosition: newPosition.toArray(), newScale });
        setTimeout(() => setIsAIAvatarSpeaking(false), 3000);
    }, [selectedLayoutItemId, layoutProducts, handleUpdatePlacedProduct, trackARInteraction, currentCollaborationSession, isCollaboratorEditor]);

    const handleMultiUserCollaboration = () => {
        if (!user) {
            toast.error("Please log in to use multi-user collaboration.");
            speakText("Please log in to use multi-user collaboration.");
            return;
        }
        if (!liveARMode) {
            toast.error("Multi-User AR is only available in Live AR Camera Mode.");
            speakText("Multi-User AR is only available in Live AR Camera Mode.");
            return;
        }
        if (collaborationCode && currentCollaborationSession) {
            toast.error("Already in a collaboration session (via URL). To start a new one, please navigate directly without the collaboration code.");
            speakText("Already in a collaboration session.");
            return;
        }
        if (currentCollaborationSession && !collaborationCode) {
            disconnectMultiUserSocket();
            setCurrentCollaborationSession(null);
            setIsCollaboratorEditor(false);
            setAiAvatarMessage("Multi-user collaboration session ended.");
            speakText("Multi-user collaboration session ended.");
            trackARInteraction('collaboration_ended');
        } else {
            const newRoomId = `adhoc-room-${Date.now()}`;
            toast.success(`Creating new ad-hoc collaboration session. Share this code: ${newRoomId}`);
            speakText(`Creating new ad-hoc collaboration session. Share this code: ${newRoomId} to collaborate.`);

            const dummySession: CollaborationSession = {
                _id: newRoomId,
                invitationCode: newRoomId,
                roomMemoryId: layoutProducts.length > 0 ? (memoryId || `adhoc-room-memory-${newRoomId}`) : 'default-adhoc-room',
                participants: [{ userId: user._id, role: 'editor' }],
                isCollaboratorEditor: true,
            };
            setCurrentCollaborationSession(dummySession);
            setIsCollaboratorEditor(true);
            trackARInteraction('collaboration_session_created', { sessionId: newRoomId });

            setAiAvatarMessage("Multi-user collaboration session started! Changes will now sync with others in this room.");
            speakText("Multi-user collaboration session started!");
        }
        setIsAIAvatarSpeaking(true);
        setTimeout(() => setIsAIAvatarSpeaking(false), 3000);
    };

    const handleSendReaction = (reaction: string) => {
        if (!user || !currentCollaborationSession) {
            toast.error("Multi-user collaboration not active to send reactions.");
            speakText("Multi-user collaboration not active to send reactions.");
            return;
        }
        emitSceneUpdate({ type: 'reaction', userId: user._id, reaction, sessionId: currentCollaborationSession._id });
        toast(`You sent a '${reaction}' reaction!`);
        speakText(`You sent a ${reaction} reaction.`);
        trackARInteraction('sent_reaction', { reaction });
    };


    const handleToggleMiniMap = () => {
        if (!liveARMode) {
            toast.error("Mini-Map is only available in Live AR Camera Mode.");
            speakText("Mini-Map is only available in Live AR Camera Mode.");
            return;
        }
        setShowMiniMap(prev => !prev);
        toast(showMiniMap ? "Mini-Map hidden." : "Mini-Map shown!");
        speakText(showMiniMap ? "Mini-Map hidden." : "Mini-Map shown.");
        trackARInteraction('toggle_mini_map', { visible: !showMiniMap });
    };

    const handleAIOptimizeLayout = async () => {
        if (!canInteract || layoutProducts.length === 0) {
            toast.error("Cannot optimize layout. No products placed or user lacks permissions.");
            speakText("Cannot optimize layout. No products placed or user lacks permissions.");
            return;
        }

        toast.loading("AI is optimizing your layout...", { id: 'ai-optimize-layout' });
        setAiAvatarMessage("I'm generating an optimal layout for your products now!");
        setIsAIAvatarSpeaking(true);

        try {
            const currentLayout = layoutProducts.map(item => ({
                id: item.id,
                productId: item.productId,
                position: item.position,
                rotation: item.rotation,
                scale: item.scale,
                category: item.product?.category,
            }));

            const optimizedLayout = await getAIOptimizedLayout(currentLayout);

            const newLayoutItems = optimizedLayout.map(item => ({
                ...item,
                product: allAvailableProducts.find(p => p._id === item.productId)
            }));

            setLayoutProducts(newLayoutItems);
            toast.success("AI has optimized your layout!", { id: 'ai-optimize-layout' });
            speakText("Your layout has been optimized by the AI!");
            trackARInteraction('ai_layout_optimized', { originalLayoutCount: layoutProducts.length, newLayoutCount: newLayoutItems.length });
        } catch (error) {
            console.error("Error optimizing layout:", error);
            toast.error("AI optimization failed. Please try again.", { id: 'ai-optimize-layout' });
            speakText("AI optimization failed. Please try again.");
        } finally {
            setIsAIAvatarSpeaking(false);
        }
    };

    const handleMeasurementTaken = useCallback((distanceInCm: number) => {
        if (!product) {
            toast.error("Please select a product before measuring for fit suggestion.");
            speakText("Please select a product before measuring.");
            return;
        }

        toast.loading("Analyzing fit for selected product...", { id: 'ai-fit-suggestion' });
        setAiAvatarMessage("I'm analyzing the measured space for your selected product now!");
        setIsAIAvatarSpeaking(true);

        const selectedProductDimensions = {
            width: (product.arModel.scale?.x || 1) * 100,
            height: (product.arModel.scale?.y || 1) * 100,
            depth: (product.arModel.scale?.z || 1) * 100,
        };

        getAIFitSuggestion(distanceInCm, selectedProductDimensions)
            .then(suggestion => {
                setFitSuggestionAlert({
                    message: suggestion.message,
                    type: suggestion.isFit ? 'success' : 'warning'
                });
                
                if (suggestion.isFit && selectedLayoutItemId) {
                    const newLayoutProducts = layoutProducts.map(item =>
                        item.id === selectedLayoutItemId ? { ...item, scale: suggestion.suggestedScale } : item
                    );
                    setLayoutProducts(newLayoutProducts);
                }

                speakText(suggestion.message);
                setAiAvatarMessage(suggestion.message);
                trackARInteraction('ai_fit_suggestion', { suggestion_message: suggestion.message, measured_cm: distanceInCm });
            })
            .catch(error => {
                console.error("Error getting AI fit suggestion:", error);
                toast.error("Failed to get fit suggestion.", { id: 'ai-fit-suggestion' });
                speakText("Failed to get a fit suggestion.");
            })
            .finally(() => {
                setIsAIAvatarSpeaking(false);
                setMeasurementMode(false);
            });
    }, [product, trackARInteraction, selectedLayoutItemId, layoutProducts]);

    const handleProductCompatibility = useCallback(async (isCompatible: boolean, message: string) => {
        if (!canInteract) return;

        if (isCompatible) {
            setAiAvatarMessage(message);
        } else {
            setAiAvatarMessage(`Alert! ${message} Would you like a design recommendation?`);
            const recommendations = await getAIRecommendations({
                productsInScene: layoutProducts.map(item => ({ id: item.productId, name: item.product?.name, variant: item.variantId })),
                roomType
            });
            if (recommendations.length > 0) {
                setAiAvatarMessage(prev => `${prev}\nI recommend: ${recommendations.join(', ')}.`);
            }
        }
        setIsAIAvatarSpeaking(true);
        speakText(aiAvatarMessage || message, () => setIsAIAvatarSpeaking(false));
    }, [canInteract, layoutProducts, roomType]);


    useEffect(() => {
        let roomIdToConnect: string | undefined;

        if (currentCollaborationSession && user && token) {
            roomIdToConnect = currentCollaborationSession._id;

            connectMultiUserSocket("http://localhost:7000", user._id, roomIdToConnect, (sceneData: any) => {
                isUpdatingRemotely.current = true;

                if (sceneData.type === 'fullSceneUpdate') {
                    const newLayout: LayoutItem[] = sceneData.data.map(item => ({
                        ...item,
                        product: allAvailableProducts.find(p => p._id === item.productId)
                    }));
                    setLayoutProducts(newLayout);
                    toast(`Collaborator synced full scene.`);
                } else if (sceneData.type === 'productAdded') {
                    const newProduct: LayoutItem = {
                        id: sceneData.id,
                        productId: sceneData.productId,
                        modelUrl: sceneData.modelUrl,
                        position: sceneData.position,
                        rotation: sceneData.rotation,
                        scale: sceneData.scale,
                        variantId: sceneData.variantId,
                        product: allAvailableProducts.find(p => p._id === sceneData.productId)
                    };
                    setLayoutProducts(prev => {
                        if (!prev.find(item => item.id === newProduct.id)) {
                            return [...prev, newProduct];
                        }
                        return prev;
                    });
                    toast(`Collaborator added ${newProduct.product?.name || 'a product'}.`);
                } else if (sceneData.type === 'productMoved' || sceneData.type === 'productTransformed') {
                    setLayoutProducts(prev => prev.map(item => {
                        if (item.id === sceneData.id) {
                            return {
                                ...item,
                                position: sceneData.position || item.position,
                                rotation: sceneData.rotation || item.rotation,
                                scale: sceneData.scale || item.scale,
                            };
                        }
                        return item;
                    }));
                    toast(`Collaborator moved/transformed ${layoutProducts.find(p => p.id === sceneData.id)?.product?.name || 'a product'}.`);
                } else if (sceneData.type === 'productDeleted') {
                    setLayoutProducts(prev => prev.filter(item => item.id !== sceneData.id));
                    toast(`Collaborator deleted ${layoutProducts.find(p => p.id === sceneData.id)?.product?.name || 'a product'}.`);
                } else if (sceneData.type === 'reaction') {
                    toast(`Collaborator ${sceneData.userId} reacted: ${sceneData.reaction}`);
                }
            });
            setIsSidebarOpen(false);
        }

        return () => {
            if (roomIdToConnect) {
                disconnectMultiUserSocket();
            }
        };
    }, [currentCollaborationSession, user, token, allAvailableProducts, setLayoutProducts]);


    useEffect(() => {
        if (currentCollaborationSession && isCollaboratorEditor && !memoryId && !shareId && layoutProducts.length > 0) {
            if (isUpdatingRemotely.current) {
                isUpdatingRemotely.current = false;
                return;
            }
            emitSceneUpdate({
                roomId: currentCollaborationSession._id,
                type: 'fullSceneUpdate',
                data: layoutProducts.map(item => ({
                    id: item.id, productId: item.productId, modelUrl: item.modelUrl,
                    position: item.position, rotation: item.rotation, scale: item.scale,
                    variantId: item.variantId
                }))
            });
            trackARInteraction('scene_updated_collaboratively');
        }
    }, [layoutProducts, currentCollaborationSession, isCollaboratorEditor, memoryId, shareId, trackARInteraction]);


    useEffect(() => {
        if (gameModeActive && gameTimer > 0) {
            setAiAvatarMessage(`Game: ${gameObjective} - Time: ${gameTimer}s`);
        } else if (gameModeActive && gameTimer === 0) {
        }
    }, [gameModeActive, gameTimer, gameObjective]);
    
    const handleGenerativeDesign = async () => {
        if (!canInteract || layoutProducts.length > 0) {
            toast.error("Cannot create a new design. Please reset the scene first.");
            speakText("Please clear the scene before generating a new design.");
            return;
        }
    
        const prompt = prompt("What kind of room design do you want? (e.g., 'minimalist office', 'cozy bedroom')");
        if (!prompt) {
            toast("Design prompt is required.");
            speakText("Please provide a design prompt.");
            return;
        }
    
        toast.loading("Generating new design...", { id: 'ai-generative-design' });
        setAiAvatarMessage(`Generating a "${prompt}" design for you now!`);
        setIsAIAvatarSpeaking(true);
    
        try {
            const generatedLayout = await generateGenerativeDesign(prompt);
            const populatedLayoutItems = generatedLayout.map(item => ({
                ...item,
                product: allAvailableProducts.find(p => p._id === item.productId)
            }));
            setLayoutProducts(populatedLayoutItems);
            toast.success("AI has generated a new layout!", { id: 'ai-generative-design' });
            speakText("The AI has generated a new layout for you. Feel free to customize it!");
            trackARInteraction('ai_generative_design', { prompt, layoutItemCount: populatedLayoutItems.length });
        } catch (error) {
            console.error("Error generating design:", error);
            toast.error("AI design generation failed. Please try again.", { id: 'ai-generative-design' });
            speakText("AI design generation failed.");
        } finally {
            setIsAIAvatarSpeaking(false);
        }
    };


    if (loading || loadingAuth) return (
        <div className="flex justify-center items-center h-screen text-xl text-gray-600 font-inter">
            <motion.div
                animate={{ rotate: 360 }}
                transition={{ repeat: Infinity, duration: 1 }}
                className="text-blue-500 mr-4"
            >
                <Star size={48} />
            </motion.div>
            {loadingAuth ? "Authenticating..." : "Loading AR Viewer..."}
        </div>
    );
    if (error) return <div className="text-center mt-10 text-red-600">Error: {error}</div>;

    const currentProductName = product ? product.name : (memoryId || shareId ? `Tour/Shared: Room ${currentTourIndex + 1}` : 'AR Viewer');

    return (
        <div className={`relative w-full h-[80vh] bg-gray-100 flex flex-col items-center justify-center ${isMaximized ? 'h-screen' : 'h-[80vh]'} transition-all duration-300 ar-viewer-container`}>
            <Toaster />
            <h1 className="text-3xl font-bold mb-4 z-10">Try {currentProductName} in AR</h1>

            <AnimatePresence>
                {gameModeActive && (
                    <motion.div
                        initial={{ opacity: 0, y: -50 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -50 }}
                        className="absolute top-20 left-1/2 -translate-x-1/2 bg-yellow-500 text-white p-3 rounded-lg shadow-lg z-30 flex items-center gap-2"
                    >
                        <p>{gameObjective}</p>
                        <p>Time Left: {`${gameTimer}s`}</p>
                        <p>Score: {`${gameScore}`}</p>
                    </motion.div>
                )}
            </AnimatePresence>

            <AnimatePresence>
                {analysisReport && (
                    <motion.div
                        initial={{ opacity: 0, scale: 0.8 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.8 }}
                        className="absolute top-20 right-5 p-4 bg-white rounded-lg shadow-xl z-30 max-w-sm"
                    >
                        <h3 className="font-semibold text-lg flex items-center gap-2 text-purple-700">
                            <Zap size={20} /> AI Design Analysis
                        </h3>
                        <p className="mt-2 text-sm font-bold">Overall Score: <span className="text-blue-600">{analysisReport.score.overall}/100</span></p>
                        <div className="mt-2 text-xs">
                            <p className="flex justify-between">Layout: <span className="font-semibold">{analysisReport.score.layout}%</span></p>
                            <p className="flex justify-between">Color Harmony: <span className="font-semibold">{analysisReport.score.colorHarmony}%</span></p>
                            <p className="flex justify-between">Space Utilization: <span className="font-semibold">{analysisReport.score.spaceUtilization}%</span></p>
                        </div>
                        <h4 className="font-semibold text-md mt-3">Feedback:</h4>
                        <ul className="list-disc list-inside text-sm text-gray-700 mt-1">
                            {analysisReport.feedback.map((f, i) => (
                                <li key={i}>{f}</li>
                            ))}
                        </ul>
                        {analysisReport.suggestions.rearrangement && (
                             <motion.button
                                onClick={() => handleApplyAISuggestion('rearrangement')}
                                className="mt-4 w-full bg-blue-600 text-white py-2 px-4 rounded-md flex items-center justify-center gap-2"
                                variants={buttonVariants} whileHover="hover" whileTap="tap"
                             >
                                 <Lightbulb size={20} /> Apply Layout Suggestion
                             </motion.button>
                        )}
                        <button onClick={() => setAnalysisReport(null)} className="absolute top-1 right-1 text-gray-500 hover:text-gray-700">
                            <X size={16} />
                        </button>
                    </motion.div>
                )}
            </AnimatePresence>

            <AnimatePresence>
                {fitSuggestionAlert && (
                    <motion.div
                        initial={{ opacity: 0, y: -20 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -20 }}
                        className={`absolute bottom-20 left-1/2 -translate-x-1/2 p-4 rounded-lg shadow-lg z-30 flex items-center gap-2 ${fitSuggestionAlert.type === 'success' ? 'bg-green-600 text-white' : 'bg-yellow-500 text-gray-900'}`}
                    >
                        <AlertCircle size={20} />
                        <span>{fitSuggestionAlert.message}</span>
                        <button onClick={() => setFitSuggestionAlert(null)} className="ml-4 text-white/70 hover:text-white">
                             <X size={16} />
                        </button>
                    </motion.div>
                )}
            </AnimatePresence>

            <div className="absolute top-5 left-1/2 -translate-x-1/2 z-20 flex gap-4 p-3 bg-white rounded-lg shadow-lg">
                <motion.button
                    onClick={() => toggleARMode('live')}
                    className={`px-4 py-2 rounded-md font-semibold transition ${liveARMode ? 'bg-blue-600 text-white' : 'bg-gray-200 text-gray-700 hover:bg-gray-300'}`}
                    variants={buttonVariants} whileHover="hover" whileTap="tap"
                    disabled={!!currentCollaborationSession || inWebXrSession}
                >
                    Live AR Camera
                </motion.button>
                <motion.button
                    onClick={() => toggleARMode('video')}
                    className={`px-4 py-2 rounded-md font-semibold transition ${!liveARMode ? 'bg-blue-600 text-white' : 'bg-gray-200 text-gray-700 hover:bg-gray-300'}`}
                    variants={buttonVariants} whileHover="hover" whileTap="tap"
                    disabled={!!currentCollaborationSession || inWebXrSession}
                >
                    Interactive Demo Video
                </motion.button>
            </div>

            <motion.button
                className="absolute top-5 left-5 p-3 bg-white rounded-lg shadow-lg z-30"
                onClick={() => setIsSidebarOpen(!isSidebarOpen)}
                variants={buttonVariants} whileHover="hover" whileTap="tap"
            >
                {isSidebarOpen ? <CloseIcon size={24} /> : <Menu size={24} />}
            </motion.button>

            <AnimatePresence>
                {isSidebarOpen && (
                    <motion.div
                        initial="closed"
                        animate="open"
                        exit="closed"
                        variants={sidebarVariants}
                        className="absolute top-0 left-0 h-full w-64 bg-white p-4 shadow-xl z-20 overflow-y-auto"
                    >
                        <div className="flex justify-between items-center mb-4">
                            <h2 className="text-xl font-bold text-gray-800">AR Options</h2>
                            <button onClick={() => setIsSidebarOpen(false)} className="text-gray-500 hover:text-gray-700">
                                <CloseIcon size={24} />
                            </button>
                        </div>
                        <div className="space-y-4">
                            {currentCollaborationSession && (
                                <div className="p-3 bg-purple-100 text-purple-800 rounded-md text-sm font-medium flex flex-col items-start space-y-1">
                                    <div className="flex items-center gap-2">
                                        <Users size={16} /> <span>Session: {currentCollaborationSession.invitationCode}</span>
                                    </div>
                                    <span>Role: {isCollaboratorEditor ? 'Editor' : 'Viewer'}</span>
                                    <span>Participants: {currentCollaborationSession.participants.length}</span>
                                    <button onClick={() => {
                                        disconnectMultiUserSocket();
                                        setCurrentCollaborationSession(null);
                                        setIsCollaboratorEditor(false);
                                        toast.info("Left collaboration session.");
                                        speakText("Left collaboration session.");
                                        handleReset();
                                    }} className="px-2 py-1 mt-2 bg-purple-700 text-white rounded-md text-xs hover:bg-purple-800">Leave Session</button>
                                </div>
                            )}
                            {liveARMode ? (
                                <>
                                    {isWebXrSupported && (
                                        <motion.button
                                            onClick={inWebXrSession ? endXrSession : requestXrSession}
                                            className={`flex items-center gap-2 ${inWebXrSession ? 'text-red-700 hover:text-red-900' : 'text-blue-700 hover:text-blue-900'} transition font-bold`}
                                            variants={buttonVariants} whileHover="hover" whileTap="tap"
                                            disabled={!!currentCollaborationSession}
                                        >
                                            {inWebXrSession ? <X size={20} /> : <EyeIcon size={20} />} {inWebXrSession ? 'Exit WebXR AR' : 'Enter WebXR AR'}
                                        </motion.button>
                                    )}
                                    {!inWebXrSession && (
                                        <div className="flex items-center gap-2">
                                            <Video size={20} className="text-gray-600" />
                                            <select
                                                value={backgroundSource}
                                                onChange={(e) => handleBackgroundSourceChange(e.target.value as 'webcam' | 'demo1' | 'demo2')}
                                                className="p-2 rounded-md border border-gray-300 bg-gray-50 text-gray-800"
                                                disabled={!!currentCollaborationSession}
                                            >
                                                <option value="webcam">Live Webcam (Rear Cam)</option>
                                                <option value="demo1">Demo Video 1</option>
                                                <option value="demo2">Demo Video 2</option>
                                            </select>
                                        </div>
                                    )}
                                    <motion.button
                                        onClick={handleScreenshot}
                                        className="flex items-center gap-2 text-blue-600 hover:text-blue-800 transition"
                                        variants={buttonVariants} whileHover="hover" whileTap="tap"
                                    >
                                        <Camera size={20} /> Screenshot
                                    </motion.button>
                                    <motion.button
                                        onClick={() => setMeasurementMode(!measurementMode)}
                                        className={`flex items-center gap-2 transition ${measurementMode ? 'text-red-600' : 'text-cyan-600'} hover:text-cyan-800`}
                                        variants={buttonVariants}
                                        whileHover="hover" whileTap="tap"
                                        disabled={!!currentCollaborationSession}
                                    >
                                        <Ruler size={20} /> {measurementMode ? 'Cancel Measurement' : 'Measure Tool'}
                                    </motion.button>
                                    {!memoryId && !shareId && !gameModeActive && (
                                        <div className="space-y-2">
                                            <motion.button
                                                onClick={handleSaveLayout}
                                                className="flex items-center gap-2 text-green-600 hover:text-green-800 transition"
                                                variants={buttonVariants} whileHover="hover" whileTap="tap"
                                                disabled={!!currentCollaborationSession}
                                            >
                                                <Save size={20} /> Save Layout
                                            </motion.button>
                                            <motion.button
                                                onClick={handleLoadLayout}
                                                className="flex items-center gap-2 text-purple-600 hover:text-purple-800 transition"
                                                variants={buttonVariants} whileHover="hover" whileTap="tap"
                                                disabled={!!currentCollaborationSession || !!memoryId || !!shareId}
                                            >
                                                <LayoutGrid size={20} /> Load Layout
                                            </motion.button>
                                            <div className="flex items-center gap-2 pt-2 border-t border-gray-200">
                                                <motion.button
                                                    onClick={handleUndo}
                                                    className="btn btn-secondary p-2"
                                                    variants={buttonVariants} whileHover="hover" whileTap="tap"
                                                    title="Undo"
                                                    disabled={historyIndex === 0 || !canInteract}
                                                >
                                                    <Undo2 size={18} /> Undo
                                                </motion.button>
                                                <motion.button
                                                    onClick={handleRedo}
                                                    className="btn btn-secondary p-2"
                                                    variants={buttonVariants} whileHover="hover" whileTap="tap"
                                                    title="Redo"
                                                    disabled={historyIndex === history.length - 1 || !canInteract}
                                                >
                                                    <Redo2 size={18} /> Redo
                                                </motion.button>
                                            </div>
                                            <div className="flex items-center gap-2">
                                                <Target size={20} className="text-gray-600" />
                                                <select
                                                    value={placementMode}
                                                    onChange={(e) => setPlacementMode(e.target.value as 'free' | 'floor' | 'wall' | 'advanced-snap')}
                                                    className="p-2 rounded-md border border-gray-300 bg-gray-50 text-gray-800"
                                                    disabled={!canInteract}
                                                >
                                                    <option value="free">Free Placement</option>
                                                    <option value="floor">Place on Floor</option>
                                                    <option value="wall">Place on Wall</option>
                                                    <option value="advanced-snap">Advanced Snap (ML)</option>
                                                </select>
                                            </div>
                                            {allAvailableProducts.filter(p => p.isArEnabled).length > 0 && (
                                                <div className="flex items-center gap-2">
                                                    <Replace size={20} className="text-gray-600" />
                                                    <select
                                                        onChange={(e) => handleProductSwap(e.target.value)}
                                                        value={selectedProductId || ''}
                                                        className="p-2 rounded-md border border-gray-300 bg-gray-50 text-gray-800"
                                                        disabled={!canInteract}
                                                    >
                                                        <option value="">Select Product to Place</option>
                                                        {allAvailableProducts.filter(p => p.isArEnabled).map(simProd => (
                                                            <option key={simProd._id} value={simProd._id}>{simProd.name}</option>
                                                        ))}
                                                    </select>
                                                </div>
                                            )}
                                            <ProductManipulationControls
                                                selectedLayoutItemId={selectedLayoutItemId}
                                                handleRotateProduct={handleRotateProduct}
                                                handleScaleProduct={handleScaleProduct}
                                                handleDeletePlacedProduct={handleDeletePlacedProduct}
                                                isInteractive={canInteract}
                                            />
                                            <motion.button
                                                onClick={handleSceneAnalysis}
                                                className="flex items-center gap-2 text-fuchsia-600 hover:text-fuchsia-800 transition"
                                                variants={buttonVariants} whileHover="hover" whileTap="tap"
                                                disabled={!liveARMode || !canInteract}
                                            >
                                                <Zap size={20} /> AI Scene Analysis
                                            </motion.button>
                                        </div>
                                    )}
                                </>
                            ) : (
                                <div className="space-y-2">
                                    <h3 className="font-semibold text-gray-700">Video Mode Controls:</h3>
                                    <div className="flex items-center gap-2">
                                        <Video size={20} className="text-gray-600" />
                                        <select
                                            value={backgroundSource}
                                            onChange={(e) => handleBackgroundSourceChange(e.target.value as 'webcam' | 'demo1' | 'demo2')}
                                            className="p-2 rounded-md border border-gray-300 bg-gray-50 text-gray-800"
                                            disabled={!!currentCollaborationSession}
                                        >
                                            <option value="living_room">Living Room</option>
                                            <option value="bedroom">Bedroom</option>
                                            <option value="kitchen">Kitchen</option>
                                            <option value="bathroom">Bathroom</option>
                                            <option value="main_door">Main Door</option>
                                        </select>
                                    </div>
                                    <motion.button
                                        onClick={() => setIsBeforeMode(!isBeforeMode)}
                                        className="flex items-center gap-2 text-blue-600 hover:text-blue-800 transition"
                                        variants={buttonVariants} whileHover="hover" whileTap="tap"
                                        disabled={!!currentCollaborationSession}
                                    >
                                        {isBeforeMode ? 'Show Overlay' : 'Show Original'}
                                    </motion.button>
                                    <motion.button
                                        onClick={() => setVideoOverlayProduct(null)}
                                        className="flex items-center gap-2 text-red-600 hover:text-red-800 transition"
                                        variants={buttonVariants} whileHover="hover" whileTap="tap"
                                        disabled={!!currentCollaborationSession}
                                    >
                                        <Trash2 size={20} /> Reset Overlay
                                    </motion.button>
                                    <motion.button
                                        onClick={() => toggleARMode('live')}
                                        className="flex items-center gap-2 text-green-600 hover:text-green-800 transition"
                                        variants={buttonVariants} whileHover="hover" whileTap="tap"
                                        disabled={!!currentCollaborationSession}
                                    >
                                        <Camera size={20} /> Try in My Room
                                    </motion.button>
                                </div>
                            )}
                            <motion.button
                                onClick={handleReset}
                                className="flex items-center gap-2 text-gray-600 hover:text-gray-800 transition"
                                variants={buttonVariants} whileHover="hover" whileTap="tap"
                                disabled={!!currentCollaborationSession}
                            >
                                <RefreshCcw size={20} /> Reset View
                            </motion.button>

                            <motion.button onClick={toggleMaximize} className="flex items-center gap-2 text-gray-600 hover:text-gray-800 transition" variants={buttonVariants} whileHover="hover" whileTap="tap">
                                {isMaximized ? 'Minimize' : 'Maximize'}
                            </motion.button>

                            {(memoryId || shareId) && allTourMemories.length > 1 && (
                                <div className="flex items-center gap-2">
                                    <motion.button
                                        onClick={() => handleTourNavigation('prev')}
                                        className="p-2 bg-blue-500 text-white rounded-full hover:bg-blue-600 transition"
                                        variants={buttonVariants} whileHover="hover" whileTap="tap"
                                        disabled={!!currentCollaborationSession}
                                    >
                                        <ChevronLeft size={20} />
                                    </motion.button>
                                    <span className="text-sm text-gray-700">Room {`${currentTourIndex + 1} / ${allTourMemories.length}`}</span>
                                    <motion.button
                                        onClick={() => handleTourNavigation('next')}
                                        className="p-2 bg-blue-500 text-white rounded-full hover:bg-blue-600 transition"
                                        variants={buttonVariants} whileHover="hover" whileTap="tap"
                                        disabled={!!currentCollaborationSession}
                                    >
                                        <ChevronRight size={20} />
                                    </motion.button>
                                </div>
                            )}
                            <div className="space-y-2 pt-4 border-t border-gray-200 mt-4">
                                <h3 className="font-semibold text-gray-700">Advanced Features:</h3>
                                {isWebXrSupported && (
                                    <motion.button
                                        onClick={inWebXrSession ? endXrSession : requestXrSession}
                                        className={`flex items-center gap-2 ${inWebXrSession ? 'text-red-700 hover:text-red-900' : 'text-blue-700 hover:text-blue-900'} transition font-bold`}
                                        variants={buttonVariants} whileHover="hover" whileTap="tap"
                                        disabled={!!currentCollaborationSession}
                                    >
                                        {inWebXrSession ? <X size={20} /> : <EyeIcon size={20} />} {inWebXrSession ? 'Exit WebXR AR' : 'Enter WebXR AR'}
                                    </motion.button>
                                )}
                                <motion.button
                                    onClick={handleVoiceControl}
                                    className="flex items-center gap-2 text-orange-600 hover:text-orange-800 transition"
                                    variants={buttonVariants} whileHover="hover" whileTap="tap"
                                    disabled={!liveARMode || (!!currentCollaborationSession && !isCollaboratorEditor)}
                                >
                                    <Mic size={20} /> Voice Control
                                </motion.button>
                                <motion.button
                                    onClick={handleWallPaintPreview}
                                    className="flex items-center gap-2 text-pink-600 hover:text-pink-800 transition"
                                    variants={buttonVariants} whileHover="hover" whileTap="tap"
                                    disabled={!!currentCollaborationSession}
                                >
                                    <Palette size={20} /> Wall Paint Preview
                                </motion.button>
                                <motion.button
                                    onClick={handleAutoFitProduct}
                                    className="flex items-center gap-2 text-indigo-600 hover:text-indigo-800 transition"
                                    variants={buttonVariants} whileHover="hover" whileTap="tap"
                                    disabled={!canInteract}
                                >
                                    <Maximize size={20} /> Auto-Fit Product
                                </motion.button>
                                <motion.button
                                    onClick={handleMultiUserCollaboration}
                                    className={`flex items-center gap-2 transition ${currentCollaborationSession ? 'text-blue-500' : 'text-teal-600'} hover:text-teal-800`}
                                    variants={buttonVariants} whileHover="hover" whileTap="tap"
                                    disabled={!user || !liveARMode || !!memoryId || !!shareId}
                                >
                                    <UserPlus size={20} /> {currentCollaborationSession ? 'End Multi-User AR' : 'Start Multi-User AR'}
                                </motion.button>
                                 {currentCollaborationSession && user && (
                                    <div className="flex gap-2">
                                        <motion.button onClick={() => handleSendReaction('👍')} className="btn btn-secondary p-2" variants={buttonVariants} whileHover="hover" whileTap="tap" title="Thumbs Up">
                                            <ThumbsUp size={18} />
                                        </motion.button>
                                        <motion.button onClick={() => handleSendReaction('👎')} className="btn btn-secondary p-2" variants={buttonVariants} whileHover="hover" whileTap="tap" title="Thumbs Down">
                                            <ThumbsDown size={18} />
                                        </motion.button>
                                    </div>
                                )}
                                <motion.button
                                    onClick={handleARGameMode}
                                    className="flex items-center gap-2 text-yellow-600 hover:text-yellow-800 transition"
                                    variants={buttonVariants} whileHover="hover" whileTap="tap"
                                    disabled={!liveARMode || !!currentCollaborationSession || !!memoryId || !!shareId}
                                >
                                    <Target size={20} /> AR Game Mode
                                </motion.button>
                                <motion.button
                                    onClick={handleAddAllToCart}
                                    className="flex items-center gap-2 text-lime-600 hover:text-lime-800 transition"
                                    variants={buttonVariants} whileHover="hover" whileTap="tap"
                                    disabled={!!currentCollaborationSession}
                                >
                                    <ShoppingCart size={20} /> Add All to Cart
                                </motion.button>
                                <motion.button
                                    onClick={() => handleRoomPresets('Minimalist')}
                                    className="flex items-center gap-2 text-gray-600 hover:text-gray-800 transition"
                                    variants={buttonVariants} whileHover="hover" whileTap="tap"
                                    disabled={!liveARMode || !canInteract}
                                >
                                    <Star size={20} /> Room Presets
                                </motion.button>
                                <motion.button
                                    onClick={() => setMeasurementMode(!measurementMode)}
                                    className={`flex items-center gap-2 transition ${measurementMode ? 'text-red-600' : 'text-cyan-600'} hover:text-cyan-800`}
                                    variants={buttonVariants}
                                    whileHover="hover" whileTap="tap"
                                    disabled={!!currentCollaborationSession}
                                >
                                    <Ruler size={20} /> {measurementMode ? 'Cancel Measurement' : 'Measure Tool'}
                                </motion.button>
                                <motion.button
                                    onClick={handleAIOptimizeLayout}
                                    className="flex items-center gap-2 text-fuchsia-600 hover:text-fuchsia-800 transition"
                                    variants={buttonVariants} whileHover="hover" whileTap="tap"
                                    disabled={!liveARMode || !canInteract}
                                >
                                    <Sparkles size={20} /> AI Optimize Layout
                                </motion.button>
                                <motion.button
                                    onClick={handleToggleMiniMap}
                                    className="flex items-center gap-2 text-blue-600 hover:text-blue-800 transition"
                                    variants={buttonVariants} whileHover="hover" whileTap="hover"
                                    disabled={!liveARMode}
                                >
                                    <EyeIcon size={20} /> {showMiniMap ? 'Hide Mini-Map' : 'Show Mini-Map'}
                                </motion.button>
                                <motion.button
                                    onClick={handleRecordTour}
                                    className={`flex items-center gap-2 transition ${isRecordingTour ? 'text-red-600 animate-pulse' : 'text-purple-600'} hover:text-purple-800`}
                                    variants={buttonVariants} whileHover="hover" whileTap="tap"
                                    disabled={!!currentCollaborationSession}
                                >
                                    <Video size={20} /> {isRecordingTour ? 'Stop Recording' : 'Record AR Tour'}
                                </motion.button>
                                <motion.button
                                    onClick={() => handleAIConversation("Tell me about this product.")}
                                    className="flex items-center gap-2 text-emerald-600 hover:text-emerald-800 transition"
                                    variants={buttonVariants} whileHover="hover" whileTap="tap"
                                    disabled={!!currentCollaborationSession}
                                >
                                    <MessageSquareText size={20} /> AI Assistant
                                </motion.button>
                                {(memoryId || shareId) && (
                                    <motion.button
                                        onClick={handleAITourNarration}
                                        className="flex items-center gap-2 text-emerald-600 hover:text-emerald-800 transition"
                                        variants={buttonVariants} whileHover="hover" whileTap="hover"
                                        disabled={!!currentCollaborationSession}
                                    >
                                        <Volume2 size={20} /> AI Narrate Tour
                                    </motion.button>
                                )}
                                <motion.button
                                    onClick={() => handleAIRecommendations()}
                                    className="flex items-center gap-2 text-orange-400 hover:text-orange-600 transition"
                                    variants={buttonVariants} whileHover="hover" whileTap="tap"
                                    disabled={!liveARMode}
                                >
                                    <Star size={20} /> AI Recommendations
                                </motion.button>
                                <motion.button
                                    onClick={handleExportPDF}
                                    className="flex items-center gap-2 text-gray-600 hover:text-gray-800 transition"
                                    variants={buttonVariants} whileHover="hover" whileTap="tap"
                                    disabled={!!currentCollaborationSession}
                                >
                                    <FileText size={20} /> Export PDF/Brochure
                                </motion.button>
                                <motion.button
                                    onClick={handle360Stitching}
                                    className="flex items-center gap-2 text-blue-400 hover:text-blue-600 transition"
                                    variants={buttonVariants} whileHover="hover" whileTap="tap"
                                    disabled={!!currentCollaborationSession}
                                >
                                    <ImageIcon size={20} /> 360° Room Stitching
                                </motion.button>
                            </div>
                            <motion.button onClick={() => navigate(`/products/${productId || ''}`)} className="flex items-center gap-2 text-green-600 hover:text-green-800 transition mt-4" variants={buttonVariants} whileHover="hover" whileTap="tap">
                                <ChevronLeft size={20} /> Back to Product
                            </motion.button>
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>


            <AnimatePresence>
                {isColliding && (
                    <motion.div
                        initial={{ opacity: 0, y: -20 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -20 }}
                        className="absolute top-10 left-1/2 -translate-x-1/2 bg-red-600 text-white p-3 rounded-lg shadow-lg z-30 flex items-center gap-2"
                    >
                        <XCircle size={20} /> Object Collision Detected! Adjust placement.
                    </motion.div>
                )}
            </AnimatePresence>

            <AnimatePresence>
                {aiAvatarMessage && (
                    <motion.div
                        initial={{ opacity: 0, scale: 0.8 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.8 }}
                        className="absolute bottom-5 right-5 p-4 bg-blue-600 text-white rounded-lg shadow-xl z-30 max-w-xs"
                    >
                        <p className="font-semibold">AI Assistant:</p>
                        <p className="text-sm mt-1">{aiAvatarMessage}</p>
                        <button onClick={() => setAiAvatarMessage(null)} className="absolute top-1 right-1 text-white/70 hover:text-white">
                            <X size={16} />
                        </button>
                    </motion.div>
                )}
            </AnimatePresence>

            {selectedProductId && (
                <div className="absolute top-5 right-5 p-4 bg-white rounded-lg shadow-xl z-20 space-y-4">
                    <h3 className="font-semibold flex items-center gap-2"><Palette size={20} /> Colors & Materials</h3>
                    <div className="flex flex-wrap gap-3">
                        {mockProducts.find(p => p._id === selectedProductId)?.variants?.map((variant) => (
                            <div key={variant.name} className="text-center">
                                <motion.button
                                    onClick={() => handleVariantChange(variant)}
                                    className={`w-10 h-10 rounded-full border-2 transition-all duration-200 ${selectedVariant?.name === variant.name ? 'ring-4 ring-purple-500' : ''}`}
                                    style={{ backgroundColor: variant.color, border: `2px solid ${variant.color}` }}
                                    title={variant.name}
                                    variants={buttonVariants}
                                    whileHover="hover" whileTap="tap"
                                    disabled={!canInteract}
                                ></motion.button>
                                <span className="text-xs text-gray-600 block mt-1">{variant.name}</span>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            <AnimatePresence>
                {showMiniMap && liveARMode && (
                    <motion.div
                        initial={{ opacity: 0, x: 50 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: 50 }}
                        className="absolute top-5 left-5 z-20"
                    >
                        <MiniMap
                            layoutProducts={layoutProducts}
                            cameraPosition={cameraPosition}
                            cameraRotation={cameraRotation}
                            roomSize={ROOM_DIMENSIONS}
                        />
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
};

export default ARViewerPage;