import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { Toaster, toast } from 'react-hot-toast';
import { motion, AnimatePresence } from 'framer-motion';
// Removed unused icons: Paintbrush, Hammer, Lightbulb, Droplet, HardHat, UploadCloud, UserCircle, Clock, Target
import { ShoppingCart, Star, Home, Plus, Minus, XCircle, ChevronLeft, ChevronRight, Eye, Heart, MessageSquareText, Share2, ThumbsUp, ThumbsDown, Truck, Sparkles } from 'lucide-react';
import axios from 'axios';
import { useCart } from '../context/CartContext.js';
import { useAuth, AuthContextType } from '../context/AuthContext.js';

// --- Animation Variants for Framer Motion ---
const fadeVariants = {
    hidden: { opacity: 0, y: 20 },
    visible: (i = 0) => ({
        opacity: 1,
        y: 0,
        transition: { delay: i * 0.1, duration: 0.4 },
    }),
};

const itemSlideInVariants = {
    hidden: { opacity: 0, x: -50 },
    visible: { opacity: 1, x: 0, transition: { type: "spring", stiffness: 100, damping: 10 } },
};

const buttonVariants = {
    hover: { scale: 1.05, boxShadow: "0px 4px 10px rgba(0,0,0,0.2)" },
    tap: { scale: 0.95 }
};

const shimmerVariants = {
    animate: {
        backgroundPosition: ['-1000px 0', '1000px 0'],
        transition: {
            x: { repeat: Infinity, duration: 1.5, ease: "linear" }
        }
    }
};

// --- Interfaces (Aligned with your backend Product schema for relevant fields) ---
interface User {
    _id: string;
    name: string;
    avatar?: string;
    // Add other user properties if populated in reviews/QnA
}

interface Category {
    _id: string;
    name: string;
    slug: string;
}

interface ProductImage {
    url: string;
    alt?: string;
    isPrimary?: boolean;
}

interface Product {
    _id: string;
    name: string;
    description: string;
    price: number;
    originalPrice?: number;
    discount?: number;
    category: string | Category; // Can be ObjectId string or populated Category object
    subcategory?: string;
    type?: string;
    roomType?: string | { _id: string; name: string }; // Can be ObjectId string or populated Room object
    images: ProductImage[]; // Array of image objects
    arModel?: {
        modelUrl?: string;
        scale?: { x: number; y: number; z: number };
        position?: { x: number; y: number; z: number };
    };
    variants?: Array<{ // Assuming variants are defined separately from main product fields
        name: string;
        color: string;
        textureUrl?: string;
        materialName?: string;
    }>;
    hotspots?: Array<{
        name: string;
        position: { x: number; y: number; z: number };
        info: string;
    }>;
    isArEnabled?: boolean;
    videoUrl?: string; // If product has a video
    modelStatus?: 'not_started' | 'pending' | 'processing' | 'completed' | 'failed'; // Status of 3D conversion
    specifications?: {
        material?: string;
        dimensions?: { length?: number; width?: number; height?: number; unit?: string };
        weight?: { value?: number; unit?: string };
        color?: string; // Main product color, distinct from variant colors
        brand?: string;
        warranty?: string;
        colors?: string[]; // Explicitly defined as optional string array
        sizes?: string[]; // Explicitly defined as optional string array
    };
    stock: { // Stock is an object as per your schema
        quantity: number;
        unit: string;
        minOrderQuantity?: number;
    };
    rating?: { average?: number; count?: number }; // Rating is an object
    tags?: string[];
    isActive?: boolean;
    isFeatured?: boolean;
    isDeal?: boolean; // Mock for deal status
}

interface Review {
    _id: string;
    product: string;
    user: User; // User object should be populated from backend
    rating: number;
    review: string;
    images?: string[]; // URLs of review images
    createdAt: string;
    helpfulVotes?: number;
    unhelpfulVotes?: number;
}

interface QnAItem {
    _id: string;
    product: string;
    question: string;
    answer?: string;
    askedBy: User; // User object should be populated from backend
    answeredBy?: User | string;
    isAI?: boolean;
    timestamp?: string;
    approved?: boolean; // Based on your backend schema update
}


const BASE_URL = import.meta.env.VITE_API_BASE || 'http://localhost:7000';


// Breadcrumb Component
const Breadcrumb = ({ currentProduct }: { currentProduct: Product | null }) => {
    return (
        <nav className="text-sm text-gray-500 mb-6 font-inter">
            <motion.ol initial="hidden" animate="visible" variants={fadeVariants} className="list-none p-0 inline-flex">
                <motion.li variants={fadeVariants} className="flex items-center">
                    <Link to="/" className="text-blue-600 hover:underline flex items-center gap-1">
                        <Home className="w-4 h-4" /> Home
                    </Link>
                    {currentProduct && <span className="mx-2">/</span>}
                </motion.li>
                {currentProduct && (
                    <motion.li variants={fadeVariants} className="flex items-center">
                        <span className="text-gray-700 font-medium">{currentProduct.name}</span>
                    </motion.li>
                )}
            </motion.ol>
        </nav>
    );
};

// --- Product Image Carousel Component ---
const ProductImageCarousel: React.FC<{ images: ProductImage[]; videoUrl?: string }> = ({ images, videoUrl }) => {
    const [currentIndex, setCurrentIndex] = useState(0);
    const [isVideoPlaying, setIsVideoPlaying] = useState(false);
    const videoElementRef = useRef<HTMLVideoElement>(null);

    const goToPrevious = () => {
        setCurrentIndex((prevIndex) =>
            prevIndex === 0 ? allMedia.length - 1 : prevIndex - 1
        );
        setIsVideoPlaying(false);
    };

    const goToNext = () => {
        setCurrentIndex((prevIndex) =>
            prevIndex === allMedia.length - 1 ? 0 : prevIndex + 1
        );
        setIsVideoPlaying(false);
    };

    const handleThumbnailClick = (index: number) => {
        setCurrentIndex(index);
        setIsVideoPlaying(false);
    };

    const handleVideoHover = () => {
        if (videoElementRef.current) {
            videoElementRef.current.play().catch(e => console.error("Video play failed:", e));
            setIsVideoPlaying(true);
        }
    };

    const handleVideoLeave = () => {
        if (videoElementRef.current) {
            videoElementRef.current.pause();
            setIsVideoPlaying(false);
        }
    };

    const allMedia = [
        ...(videoUrl ? [{ url: videoUrl, type: 'video' }] : []),
        ...(images || []).map(img => ({ ...img, type: 'image' }))
    ];

    if (!allMedia || allMedia.length === 0) {
        return <div className="w-full h-96 bg-gray-200 rounded-xl flex items-center justify-center text-gray-500">No Media Available</div>;
    }

    return (
        <div className="relative w-full h-96 rounded-xl overflow-hidden shadow-lg group">
            <AnimatePresence initial={false}>
                {allMedia[currentIndex]?.type === 'video' ? (
                    <motion.video
                        key={currentIndex}
                        src={allMedia[currentIndex]?.url}
                        ref={videoElementRef}
                        autoPlay={isVideoPlaying}
                        muted
                        loop
                        playsInline
                        className="w-full h-full object-cover transform transition-transform duration-300 group-hover:scale-105"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.3 }}
                        onMouseEnter={handleVideoHover}
                        onMouseLeave={handleVideoLeave}
                    />
                ) : (
                    <motion.img
                        key={currentIndex}
                        src={allMedia[currentIndex]?.url}
                        alt={`Product image ${currentIndex + 1}`}
                        className="w-full h-full object-cover transform transition-transform duration-300 group-hover:scale-105"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.3 }}
                    />
                )}
            </AnimatePresence>

            {allMedia.length > 1 && (
                <>
                    <button
                        onClick={goToPrevious}
                        className="absolute left-2 top-1/2 -translate-y-1/2 bg-black bg-opacity-50 text-white p-2 rounded-full z-10 hover:bg-opacity-75 transition"
                    >
                        <ChevronLeft size={24} />
                    </button>
                    <button
                        onClick={goToNext}
                        className="absolute right-2 top-1/2 -translate-y-1/2 bg-black bg-opacity-50 text-white p-2 rounded-full z-10 hover:bg-opacity-75 transition"
                    >
                        <ChevronRight size={24} />
                    </button>
                </>
            )}

            <div className="absolute bottom-2 left-1/2 -translate-x-1/2 flex space-x-2 z-10">
                {allMedia.map((media, index) => (
                    <button
                        key={index}
                        onClick={() => handleThumbnailClick(index)}
                        className={`h-2 w-2 rounded-full transition-colors ${
                            index === currentIndex ? 'bg-white' : 'bg-gray-400'
                        }`}
                    />
                ))}
            </div>
        </div>
    );
};


// --- Main Product Detail Page Component ---
const ProductDetailPage = () => {
    const { id } = useParams<{ id: string }>();
    const navigate = useNavigate();
    const [product, setProduct] = useState<Product | null>(null);
    const [qna, setQna] = useState<QnAItem[]>([]);
    const [reviews, setReviews] = useState<Review[]>([]);
    const [questionText, setQuestionText] = useState('');
    const [loading, setLoading] = useState(true);
    const [rating, setRating] = useState(5);
    const [reviewText, setReviewText] = useState('');
    const [imagesToUpload, setImagesToUpload] = useState<FileList | null>(null);
    const [activeTab, setActiveTab] = useState<'description' | 'qna' | 'reviews' | 'ai-designer'>('description');
    const [quantity, setQuantity] = useState(1);

    const { addToCart } = useCart();
    const { user, token, loadingAuth } = useAuth() as AuthContextType;
    const [isWishlisted, setIsWishlisted] = useState(false);
    const [selectedColor, setSelectedColor] = useState<string | null>(null);
    const [selectedSize, setSelectedSize] = useState<string | null>(null);

    const [deliveryDate, setDeliveryDate] = useState<string | null>(null);
    const [liveViewers, setLiveViewers] = useState(Math.floor(Math.random() * 50) + 10);

    const buyButtonRef = useRef<HTMLDivElement>(null);
    const [isStickyBuyButtonVisible, setIsStickyBuyButtonVisible] = useState(false);

    // Intersection Observer for sticky button
    useEffect(() => {
        const observer = new IntersectionObserver(
            ([entry]) => {
                setIsStickyBuyButtonVisible(!entry.isIntersecting);
            },
            { threshold: 0.1 }
        );

        if (buyButtonRef.current) {
            observer.observe(buyButtonRef.current);
        }

        return () => {
            if (buyButtonRef.current) {
                observer.unobserve(buyButtonRef.current);
            }
        };
    }, [product]);


    // Mock Live Viewer Counter
    useEffect(() => {
        const interval = setInterval(() => {
            setLiveViewers(prev => Math.max(1, prev + Math.floor(Math.random() * 3) - 1));
        }, 5000);
        return () => clearInterval(interval);
    }, []);


    // Fetch Product, Q&A, and Reviews from Backend
    const fetchProductData = useCallback(async () => {
        setLoading(true);
        try {
            const productRes = await axios.get(`${BASE_URL}/api/products/${id}`);
            if (productRes.status === 200 && productRes.data) {
                setProduct(productRes.data);
                // Initialize selected variants if available
                if (productRes.data.specifications?.colors && productRes.data.specifications.colors.length > 0) {
                    setSelectedColor(productRes.data.specifications.colors[0]);
                }
                if (productRes.data.specifications?.sizes && productRes.data.specifications.sizes.length > 0) {
                    setSelectedSize(productRes.data.specifications.sizes[0]);
                }
            } else {
                toast.error('Product not found.');
                setProduct(null);
            }
        } catch (err: any) {
            console.error('Error fetching product:', err);
            toast.error('Failed to load product details.');
            setProduct(null);
        } finally {
            setLoading(false);
        }
    }, [id]);

    const fetchQnA = useCallback(async () => {
        try {
            // Assuming QnA is fetched from /api/products/:id/qna/all
            const qnaRes = await axios.get(`${BASE_URL}/api/products/${id}/qna/all`);
            if (qnaRes.status === 200) {
                setQna(qnaRes.data || []);
            }
        } catch (err: any) {
            console.error('Error fetching Q&A:', err);
            toast.error('Failed to load Q&A.');
        }
    }, [id]);

    const fetchReviews = useCallback(async () => {
        try {
            const reviewsRes = await axios.get(`${BASE_URL}/api/reviews?productId=${id}`);
            if (reviewsRes.status === 200) {
                setReviews(reviewsRes.data.reviews || []);
            }
        } catch (err: any) {
            console.error('Error fetching reviews:', err);
            toast.error('Failed to load reviews.');
        }
    }, [id]);

    const fetchWishlistStatus = useCallback(async () => {
        if (!user || !token || !id) {
            setIsWishlisted(false);
            return;
        }
        try {
            const response = await axios.get(`${BASE_URL}/api/wishlist`, {
                headers: { Authorization: `Bearer ${token}` },
            });
            if (response.status === 200) {
                setIsWishlisted(response.data.wishlist.some((item: any) => item._id === id));
            }
        } catch (error: any) {
            console.error('Error fetching wishlist status:', error);
            setIsWishlisted(false);
        }
    }, [user, token, id]);


    useEffect(() => {
        if (id) {
            fetchProductData();
            fetchQnA();
            fetchReviews();
        }
    }, [id, fetchProductData, fetchQnA, fetchReviews]);

    useEffect(() => {
        if (!loadingAuth && id) {
            fetchWishlistStatus();
        }
    }, [loadingAuth, id, fetchWishlistStatus]);

    // Mock Delivery Date Estimator
    useEffect(() => {
        if (product) {
            const today = new Date();
            const deliveryDay = new Date(today);
            deliveryDay.setDate(today.getDate() + Math.floor(Math.random() * 5) + 2); // 2-6 days
            setDeliveryDate(deliveryDay.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }));
        }
    }, [product]);


    const submitQuestion = async () => {
        if (!questionText.trim()) {
            toast.error('Please enter a question.');
            return;
        }
        if (!user || !token) {
            toast.error('Please log in to ask a question.');
            return;
        }
        if (!id) {
            toast.error('Product ID not available to submit question.');
            return;
        }

        try {
            const response = await axios.post(`${BASE_URL}/api/products/${id}/ask`, {
                question: questionText.trim(),
            }, {
                headers: { Authorization: `Bearer ${token}` },
            });
            if (response.status === 200) {
                toast.success('Question submitted!');
                setQuestionText('');
                fetchQnA();
            } else {
                toast.error(response.data.message || 'Failed to submit question.');
            }
        } catch (error: any) {
            console.error('Submit question error:', error);
            toast.error('Failed to submit question. Please try again.');
        }
    };

    const submitReview = async () => {
        if (!reviewText.trim()) {
            toast.error('Please write a review.');
            return;
        }
        if (!user || !token) {
            toast.error('Please log in to submit a review.');
            return;
        }
        if (!id) {
            toast.error('Product ID not available to submit review.');
            return;
        }

        const formData = new FormData();
        formData.append('productId', id);
        formData.append('rating', rating.toString());
        formData.append('review', reviewText.trim());
        if (imagesToUpload) {
            for (let i = 0; i < imagesToUpload.length; i++) {
                formData.append('reviewImages', imagesToUpload[i]);
            }
        }

        try {
            const response = await axios.post(`${BASE_URL}/api/reviews/submit`, formData, {
                headers: {
                    Authorization: `Bearer ${token}`,
                    'Content-Type': 'multipart/form-data',
                },
            });
            if (response.status === 200) {
                toast.success('Review submitted!');
                setReviewText('');
                setImagesToUpload(null);
                setRating(5);
                fetchReviews();
            } else {
                toast.error(response.data.message || 'Failed to submit review.');
            }
        } catch (error: any) {
            console.error('Submit review error:', error);
            toast.error('Failed to submit review. Please try again.');
        }
    };

    const handleAddToCart = async () => {
        if (!product) return;
        if (!user || !token) {
            toast.error("Please log in to add items to your cart.");
            return;
        }
        try {
            const response = await axios.post(
                `${BASE_URL}/api/cart/add`,
                { productId: product._id, quantity: quantity, name: product.name, priceAtTimeOfAddition: product.price, image: product.images?.[0]?.url },
                { headers: { Authorization: `Bearer ${token}` } }
            );
            if (response.status === 200) {
                toast.success(`${product.name} added to cart!`);
            } else {
                toast.error(response.data.message || 'Failed to add to cart.');
            }
        } catch (error: any) {
            console.error('Add to cart error:', error);
            toast.error('Failed to add to cart. Please try again.');
        }
    };

    const handleToggleWishlist = async () => {
        if (!product) return;
        if (!user || !token) {
            toast.error("Please log in to manage your wishlist.");
            return;
        }
        try {
            let response;
            if (isWishlisted) {
                response = await axios.delete(`${BASE_URL}/api/wishlist/remove/${product._id}`, {
                    headers: { Authorization: `Bearer ${token}` },
                });
                if (response.status === 200) {
                    toast.success(`${product.name} removed from wishlist!`);
                    setIsWishlisted(false);
                }
            } else {
                response = await axios.post(`${BASE_URL}/api/wishlist/add/${product._id}`, {}, {
                    headers: { Authorization: `Bearer ${token}` },
                });
                if (response.status === 200) {
                    toast.success(`${product.name} added to wishlist!`);
                    setIsWishlisted(true);
                }
            }
        } catch (error: any) {
            console.error('Toggle wishlist error:', error);
            toast.error('Failed to update wishlist. Please try again.');
        }
    };

    const handleReviewVote = (reviewId: string, type: 'helpful' | 'unhelpful') => {
        if (!user) {
            toast.error("Please log in to vote on reviews.");
            return;
        }
        console.log(`User ${user._id} voted ${type} on review ${reviewId}`);
        toast.success(`Vote recorded! (Mock)`);
        setReviews(prevReviews => prevReviews.map(r => {
            if (r._id === reviewId) {
                return {
                    ...r,
                    helpfulVotes: type === 'helpful' ? (r.helpfulVotes || 0) + 1 : r.helpfulVotes,
                    unhelpfulVotes: type === 'unhelpful' ? (r.unhelpfulVotes || 0) + 1 : r.unhelpfulVotes,
                };
            }
            return r;
        }));
    };

    const handleShareProduct = () => {
        if (navigator.share) {
            navigator.share({
                title: product?.name,
                text: `Check out this amazing product: ${product?.name} on MatX!`,
                url: window.location.href,
            })
                .then(() => toast.success('Product shared successfully!'))
                .catch((error) => toast.error('Error sharing product.'));
        } else {
            navigator.clipboard.writeText(window.location.href);
            toast.success('Product link copied to clipboard!');
        }
    };

    const handleAskAIDesigner = () => {
        toast.info("AI Designer: This would open a chat interface powered by an AI model (like Gemini) to answer design questions related to this product.");
    };

    const handleTryOnWebcam = () => {
        toast.info("Try-On with Webcam: This would use advanced computer vision (e.g., MediaPipe Selfie Segmentation) to overlay the product onto your live webcam feed for a virtual try-on experience. Requires ML integration.");
    };

    const handle3DProductView = () => {
        toast.info("3D Product View: This would load a 3D model of the product using Three.js or <model-viewer> allowing you to rotate and inspect it in detail. (Already part of ARProduct/OrbitControls)");
    };


    if (loading) return (
        <div className="flex justify-center items-center h-screen text-xl text-gray-600 font-inter">
            <motion.div
                animate={{ rotate: 360 }}
                transition={{ repeat: Infinity, duration: 1 }}
                className="text-blue-500 mr-4"
            >
                <Star size={48} />
            </motion.div>
            Loading product details...
        </div>
    );
    if (!product) return <div className="p-8 text-red-500 text-center text-xl font-inter">Product not found. Please check the URL. To see a product, try navigating to `/products/mat001` (for paint) or `/products/mat002` (for a drill).</div>;

    return (
        <motion.div initial="hidden" animate="visible" variants={fadeVariants} className="max-w-7xl mx-auto px-4 py-8 font-inter">
            <Toaster />

            <Breadcrumb currentProduct={product} />

            <motion.div className="grid grid-cols-1 md:grid-cols-2 gap-8 bg-white p-6 rounded-xl shadow-lg" initial="hidden" animate="visible" variants={fadeVariants}>
                {/* Product Image Carousel */}
                <ProductImageCarousel images={product.images || []} videoUrl={product.videoUrl} />

                <motion.div className="space-y-4">
                    <h1 className="text-3xl font-bold mb-2 text-gray-900">{product.name}</h1>
                    {/* Safely access category name if populated */}
                    {typeof product.category === 'object' && product.category?.name && (
                        <p className="text-gray-600 text-lg">Category: {product.category.name}</p>
                    )}

                    {/* Live Viewer Counter */}
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        transition={{ delay: 0.5 }}
                        className="flex items-center text-blue-500 text-sm font-semibold"
                    >
                        <Eye size={16} className="mr-1 animate-pulse" /> {liveViewers} people viewing this right now!
                    </motion.div>

                    {/* Price & Deal */}
                    <p className="text-4xl font-bold text-green-600">₹{product.price.toFixed(2)}</p>
                    {product.isDeal && (
                        <motion.div
                            initial={{ opacity: 0, scale: 0.8 }}
                            animate={{ opacity: 1, scale: 1 }}
                            transition={{ type: "spring", stiffness: 200, damping: 10 }}
                            className="inline-block bg-red-100 text-red-800 text-sm font-medium px-3 py-1 rounded-full shadow-md flex items-center"
                        >
                            <Sparkles size={16} className="mr-1" /> Special Deal! Ends in: <span className="font-bold ml-1">00h 00m 00s</span>
                        </motion.div>
                    )}

                    <p className="text-gray-700 text-base leading-relaxed">{product.description}</p>

                    {/* Product Variants (Color/Size) */}
                    {(product.specifications?.colors && product.specifications.colors.length > 0) || (product.specifications?.sizes && product.specifications.sizes.length > 0) ? (
                        <div className="space-y-3 mt-4 p-4 border rounded-xl bg-gray-50">
                            <h3 className="text-lg font-semibold text-gray-800">Variants:</h3>
                            {product.specifications?.colors && product.specifications.colors.length > 0 && (
                                <div>
                                    <p className="text-gray-700 text-sm mb-1">Color:</p>
                                    <div className="flex gap-2">
                                        {product.specifications.colors.map(color => (
                                            <motion.button
                                                key={color}
                                                onClick={() => setSelectedColor(color)}
                                                className={`w-10 h-10 rounded-full border-2 transition-all duration-200 ${selectedColor === color ? 'border-blue-600 ring-4 ring-purple-500' : 'border-gray-300'}`}
                                                style={{ backgroundColor: color.toLowerCase().includes('white') ? '#f0f0f0' : color.toLowerCase().includes('black') ? '#333333' : color.toLowerCase() }}
                                                title={color}
                                                variants={buttonVariants}
                                                whileHover="hover"
                                                whileTap="tap"
                                            />
                                        ))}
                                    </div>
                                </div>
                            )}
                            {product.specifications?.sizes && product.specifications.sizes.length > 0 && (
                                <div>
                                    <p className="text-gray-700 text-sm mb-1">Size:</p>
                                    <div className="flex gap-2">
                                        {product.specifications.sizes.map(size => (
                                            <motion.button
                                                key={size}
                                                onClick={() => setSelectedSize(size)}
                                                className={`px-3 py-1 rounded-md border ${selectedSize === size ? 'border-blue-600 bg-blue-100 text-blue-800' : 'border-gray-300 text-gray-700'} transition-all duration-200`}
                                                variants={buttonVariants}
                                                whileHover="hover"
                                                whileTap="tap"
                                            >
                                                {size}
                                            </motion.button>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>
                    ) : null}

                    {/* Quantity Selector */}
                    <div className="flex items-center space-x-2 mt-4">
                        <button
                            onClick={() => setQuantity(prev => Math.max(1, prev - 1))}
                            className="p-2 bg-gray-200 rounded-full hover:bg-gray-300 transition"
                        >
                            <Minus size={20} />
                        </button>
                        <span className="text-xl font-semibold">{quantity}</span>
                        <button
                            onClick={() => setQuantity(prev => prev + 1)}
                            className="p-2 bg-gray-200 rounded-full hover:bg-gray-300 transition"
                        >
                            <Plus size={20} />
                        </button>
                        <span className="text-gray-600 ml-4">In Stock: {product.stock?.quantity ?? 'N/A'}</span>
                    </div>

                    {/* Action Buttons */}
                    <div className="flex items-center space-x-4 mt-4" ref={buyButtonRef}>
                        <motion.button
                            className="px-6 py-3 bg-blue-600 text-white rounded-xl hover:bg-blue-700 transition font-semibold flex items-center gap-2"
                            onClick={handleAddToCart}
                            variants={buttonVariants}
                            whileHover="hover"
                            whileTap="tap"
                        >
                            <ShoppingCart className="w-5 h-5" /> Add to Cart
                        </motion.button>

                        <motion.button
                            className={`px-6 py-3 rounded-xl transition font-semibold flex items-center gap-2 ${isWishlisted ? 'bg-pink-200 text-pink-700 hover:bg-pink-300' : 'border border-gray-300 text-gray-700 hover:bg-gray-100'}`}
                            onClick={handleToggleWishlist}
                            variants={buttonVariants}
                            whileHover="hover"
                            whileTap="tap"
                        >
                            <Heart size={20} className={isWishlisted ? 'fill-current text-pink-700' : 'text-gray-700'} /> {isWishlisted ? 'Wishlisted' : 'Add to Wishlist'}
                        </motion.button>

                        {/* AR Button: Check if AR is enabled and modelStatus is completed */}
                        {product.isArEnabled && product.arModel?.modelUrl && product.modelStatus === 'completed' ? (
                            <Link
                                to={`/ar-viewer/${product._id}`}
                                className="inline-block px-6 py-3 border border-blue-600 text-blue-600 rounded-xl hover:bg-blue-50 transition font-semibold"
                            >
                                Try It in AR
                            </Link>
                        ) : (
                            <span className="inline-block px-6 py-3 border border-gray-400 text-gray-600 rounded-xl font-semibold text-sm">
                                AR: {product.modelStatus?.replace('_', ' ').toUpperCase() || 'N/A'}
                            </span>
                        )}
                    </div>

                    {/* Delivery Date Estimator */}
                    {deliveryDate && (
                        <motion.div
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: 0.8 }}
                            className="mt-4 p-3 bg-blue-50 rounded-lg text-blue-800 flex items-center gap-2"
                        >
                            <Truck size={20} /> Estimated Delivery: <span className="font-semibold">{deliveryDate}</span>
                        </motion.div>
                    )}

                    {/* Stock Scarcity Warning */}
                    {product.stock && product.stock.quantity > 0 && product.stock.quantity <= 10 && (
                        <motion.div
                            initial={{ opacity: 0, scale: 0.9 }}
                            animate={{ opacity: 1, scale: 1 }}
                            transition={{ delay: 1, type: "spring", stiffness: 200 }}
                            className="mt-4 p-3 bg-red-50 rounded-lg text-red-800 flex items-center gap-2 font-semibold animate-pulse"
                        >
                            <XCircle size={20} /> Only {product.stock.quantity} left in stock! Order soon!
                        </motion.div>
                    )}

                    {/* Share Button */}
                    <motion.button
                        onClick={handleShareProduct}
                        className="mt-4 px-6 py-3 bg-gray-200 text-gray-700 rounded-xl hover:bg-gray-300 transition font-semibold flex items-center gap-2"
                        variants={buttonVariants}
                        whileHover="hover"
                        whileTap="tap"
                    >
                        <Share2 size={18} /> Share Product
                    </motion.button>

                    {/* AI Designer Button */}
                    <motion.button
                        onClick={handleAskAIDesigner}
                        className="mt-4 px-6 py-3 bg-purple-600 text-white rounded-xl hover:bg-purple-700 transition font-semibold flex items-center justify-center mx-auto gap-2"
                        variants={buttonVariants}
                        whileHover="hover"
                        whileTap="tap"
                    >
                        <MessageSquareText size={20} /> Ask AI Designer
                    </motion.button>

                    {/* Try-On with Webcam Button */}
                    <motion.button
                        onClick={handleTryOnWebcam}
                        className="mt-4 px-6 py-3 bg-teal-600 text-white rounded-xl hover:bg-teal-700 transition font-semibold flex items-center gap-2"
                        variants={buttonVariants}
                        whileHover="hover"
                        whileTap="tap"
                    >
                        <Eye size={18} /> Try-On with Webcam
                    </motion.button>

                    {/* 3D Product Rotation Button */}
                    <motion.button
                        onClick={handle3DProductView}
                        className="mt-4 px-6 py-3 bg-yellow-600 text-white rounded-xl hover:bg-yellow-700 transition font-semibold flex items-center gap-2"
                        variants={buttonVariants}
                        whileHover="hover"
                        whileTap="tap"
                    >
                        <Star size={18} /> 3D Product View
                    </motion.button>

                </motion.div>
            </motion.div>

            {/* Floating Sticky Buy Button */}
            <AnimatePresence>
                {isStickyBuyButtonVisible && (
                    <motion.div
                        initial={{ opacity: 0, y: 100 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: 100 }}
                        transition={{ type: "spring", stiffness: 200, damping: 20 }}
                        className="fixed bottom-0 left-0 right-0 bg-white shadow-2xl p-4 z-40 flex justify-center items-center gap-4 border-t border-gray-200"
                    >
                        <div className="flex items-center space-x-2">
                            <span className="text-xl font-bold text-gray-900">{product.name}</span>
                            <span className="text-2xl font-bold text-green-600">₹{product.price.toFixed(2)}</span>
                        </div>
                        <motion.button
                            className="px-8 py-3 bg-blue-600 text-white rounded-xl hover:bg-blue-700 transition font-semibold flex items-center gap-2"
                            onClick={handleAddToCart}
                            variants={buttonVariants}
                            whileHover="hover"
                            whileTap="tap"
                        >
                            <ShoppingCart className="w-5 h-5" /> Add to Cart
                        </motion.button>
                    </motion.div>
                )}
            </AnimatePresence>


            <div className="mt-12 border-b border-gray-200 flex space-x-8 overflow-x-auto">
                {['description', 'qna', 'reviews', 'ai-designer'].map((tab) => (
                    <button
                        key={tab}
                        onClick={() => setActiveTab(tab as any)}
                        className={`py-3 px-4 whitespace-nowrap transition-colors duration-200 ${activeTab === tab ? 'border-b-2 border-blue-600 text-blue-600 font-semibold' : 'text-gray-600 hover:text-gray-900'}`}
                    >
                        {tab.charAt(0).toUpperCase() + tab.slice(1)}
                    </button>
                ))}
            </div>

            <AnimatePresence mode="wait">
                {activeTab === 'description' && (
                    <motion.div key="desc" initial="hidden" animate="visible" variants={fadeVariants} className="mt-6 p-4 bg-white rounded-xl shadow-md">
                        <h2 className="text-2xl font-bold text-gray-900 mb-3">Product Description</h2>
                        <p className="text-gray-700 text-base leading-relaxed">{product.description}</p>
                    </motion.div>
                )}

                {activeTab === 'qna' && (
                    <motion.div key="qna" initial="hidden" animate="visible" variants={fadeVariants} className="mt-6 p-4 bg-white rounded-xl shadow-md">
                        <h2 className="text-2xl font-bold text-gray-900 mb-4">Product Questions & Answers</h2>
                        <div className="space-y-3 mb-6">
                            {(qna.length > 0) ? (
                                qna.map((q: QnAItem, _i: number) => (
                                    <motion.div key={q._id || `qna-${_i}`} className={`border p-3 rounded-lg bg-gray-50 border-gray-200`} custom={_i} initial="hidden" animate="visible" variants={fadeVariants}>
                                        <p className="font-semibold text-gray-800">Q: {q.question}</p>
                                        {q.answer && <p className={`mt-1 text-gray-700`}>A: {q.answer}</p>}
                                        {q.askedBy && <p className="text-xs text-gray-500 mt-1">Asked by: {typeof q.askedBy === 'object' ? q.askedBy.name : 'Anonymous'}</p>}
                                    </motion.div>
                                ))
                            ) : (
                                <p className="text-gray-500">No questions asked yet. Be the first to ask about this product!</p>
                            )}
                        </div>
                        <div className="mt-4 p-4 border rounded-xl bg-gray-50">
                            <h3 className="text-lg font-semibold mb-3">Ask a Question</h3>
                            <textarea
                                rows={3}
                                placeholder="E.g., 'Is this paint washable?', 'What material is this faucet made of?'"
                                value={questionText}
                                onChange={(e) => setQuestionText(e.target.value)}
                                className="border p-2 rounded w-full focus:ring-blue-500 focus:border-blue-500 resize-y"
                            />
                            <div className="flex justify-end space-x-3 mt-3">
                                <button
                                    onClick={submitQuestion}
                                    className="px-5 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition font-semibold"
                                    disabled={!questionText.trim() || !user}
                                >
                                    Submit Question
                                </button>
                            </div>
                            {!user && <p className="text-red-500 text-sm mt-2">Please log in to ask questions.</p>}
                        </div>
                    </motion.div>
                )}

                {activeTab === 'reviews' && (
                    <motion.div key="reviews" initial="hidden" animate="visible" variants={fadeVariants} className="mt-6 p-4 bg-white rounded-xl shadow-md space-y-4">
                        <h2 className="text-2xl font-bold text-gray-900">Customer Reviews</h2>
                        {reviews.length === 0 && <p className="text-gray-500">No reviews yet. Be the first to review this product!</p>}
                        {reviews.map((r, _i) => (
                            <motion.div key={r._id} className="border rounded-xl p-4 bg-white shadow" custom={_i} initial="hidden" animate="visible" variants={fadeVariants}>
                                <div className="flex justify-between items-center mb-2">
                                    <p className="font-semibold text-gray-800">Rating: {r.rating} ⭐</p>
                                    <span className="text-sm text-gray-500">{typeof r.user === 'object' ? r.user.name : 'Anonymous'}</span>
                                </div>
                                <p className="text-gray-700">{r.review}</p>
                                {r.images && r.images.length > 0 && (
                                    <div className="flex gap-3 mt-3 overflow-x-auto pb-2">
                                        {r.images.map((img: string, j: number) => (
                                            <img key={j} src={img} alt={`Review image ${j + 1}`} className="w-24 h-24 object-cover rounded-md shadow-sm" />
                                        ))}
                                    </div>
                                )}
                                <p className="text-xs text-gray-500 mt-2">Reviewed on: {new Date(r.createdAt).toLocaleDateString()}</p>
                                {/* Review Voting */}
                                <div className="flex items-center gap-3 mt-3 text-sm text-gray-600">
                                    Was this review helpful?
                                    <button onClick={() => handleReviewVote(r._id, 'helpful')} className="flex items-center gap-1 px-2 py-1 rounded-full bg-gray-100 hover:bg-gray-200 transition">
                                        <ThumbsUp size={16} /> {r.helpfulVotes || 0}
                                    </button>
                                    <button onClick={() => handleReviewVote(r._id, 'unhelpful')} className="flex items-center gap-1 px-2 py-1 rounded-full bg-gray-100 hover:bg-gray-200 transition">
                                        <ThumbsDown size={16} /> {r.unhelpfulVotes || 0}
                                    </button>
                                </div>
                            </motion.div>
                        ))}
                        <div className="mt-8 space-y-3 p-4 border rounded-xl bg-gray-50">
                            <h3 className="text-lg font-semibold mb-2">Write a Review</h3>
                            <label htmlFor="rating" className="block text-sm font-medium text-gray-700">Your Rating:</label>
                            <input type="number" id="rating" min="1" max="5" value={rating} onChange={(e) => setRating(+e.target.value)} className="border p-2 rounded w-20 focus:ring-blue-500 focus:border-blue-500" />
                            <textarea rows={4} placeholder="Share your experience with this product (e.g., quality, ease of use, value)..." value={reviewText} onChange={(e) => setReviewText(e.target.value)} className="w-full border p-2 rounded focus:ring-blue-500 focus:border-blue-500 resize-y" />
                            <label htmlFor="reviewImages" className="block text-sm font-medium text-gray-700">Upload Images (Optional):</label>
                            <input type="file" id="reviewImages" multiple accept="image/*" onChange={(e) => setImagesToUpload(e.target.files)} className="block w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100" />
                            <button
                                onClick={submitReview}
                                className="mt-3 px-5 py-2 bg-green-600 text-white rounded-md hover:bg-green-700 transition font-semibold"
                                disabled={!reviewText.trim() || !user}
                            >
                                Submit Review
                            </button>
                            {!user && <p className="text-red-500 text-sm mt-2">Please log in to submit a review.</p>}
                        </div>
                    </motion.div>
                )}

                {/* AI Designer Tab */}
                {activeTab === 'ai-designer' && (
                    <motion.div key="ai-designer" initial="hidden" animate="visible" variants={fadeVariants} className="mt-6 p-4 bg-white rounded-xl shadow-md text-center">
                        <h2 className="text-2xl font-bold text-gray-900 mb-4">AI Designer & Recommendations</h2>
                        <p className="text-gray-700 mb-4">
                            Get smart recommendations or ask our AI designer questions about this product and your space.
                        </p>
                        <motion.button
                            onClick={handleAskAIDesigner}
                            className="px-6 py-3 bg-purple-600 text-white rounded-xl hover:bg-purple-700 transition font-semibold flex items-center justify-center mx-auto gap-2"
                            variants={buttonVariants}
                            whileHover="hover"
                            whileTap="tap"
                        >
                            <MessageSquareText size={20} /> Ask AI a Question
                        </motion.button>

                        <h3 className="text-xl font-bold text-gray-900 mt-8 mb-4">You might also like:</h3>
                        {/* Smart Recommendations Slider (Mock) */}
                        <div className="flex overflow-x-auto gap-4 p-2">
                            {Array(5).fill(null).map((_, i) => (
                                <motion.div
                                    key={i}
                                    variants={itemSlideInVariants}
                                    className="flex-none w-48 bg-gray-50 rounded-lg shadow-sm p-3 text-center border border-gray-200"
                                >
                                    <img src={`https://placehold.co/100x100/E0E0E0/333333?text=Rec+${i + 1}`} alt="Recommended Product" className="w-full h-24 object-cover rounded-md mb-2" />
                                    <p className="font-semibold text-gray-800 text-sm">Recommended Item {i + 1}</p>
                                    <p className="text-green-600 text-xs">₹{Math.floor(Math.random() * 1000) + 100}</p>
                                </motion.div>
                            ))}
                        </div>

                        <h3 className="text-xl font-bold text-gray-900 mt-8 mb-4">Review Summary by AI:</h3>
                        <div className="p-4 bg-blue-50 rounded-lg text-blue-800 text-sm italic">
                            "Based on 150 reviews, customers frequently praise this product's **durability** and **easy installation**. Some noted that the **color was slightly different** than expected online. Overall, a **highly recommended** choice for DIY enthusiasts."
                        </div>

                    </motion.div>
                )}
            </AnimatePresence>
        </motion.div>
    );
};

export default ProductDetailPage;