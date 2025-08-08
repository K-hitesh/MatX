// src/App.tsx - Production-Ready, Phase 3.5 Complete Final Version

import React, { useEffect, useState } from 'react'; // Added useState for conceptual pages
import { Routes, Route, useLocation, Link, useNavigate, useSearchParams } from 'react-router-dom'; // Added useNavigate, useSearchParams
import { Toaster, toast } from 'react-hot-toast'; // Import toast for DynamicOfferDisplay
import { motion, AnimatePresence } from 'framer-motion'; // For DynamicOfferDisplay animations
import { X } from 'lucide-react'; // For DynamicOfferDisplay close icon

// Import the global analytics service and offer context
import { analyticsService } from './services/analyticsService';
import { useOffer } from './context/OfferContext';

// Layout components (your existing imports)
import Header from './components/Header';
import Footer from './components/Footer';
import PrivateRoute from './components/PrivateRoute';
import TokenWatcher from './components/TokenWatcher';
import Breadcrumb from './components/common/Breadcrumb';
import ChatWidget from './components/common/ChatWidget';
import MobileAppBar from './components/common/MobileAppBar';
import SupportChatGlobal from './components/SupportChatGlobal';

// Pages - Public (your existing imports)
import ARViewerPage from './pages/ARViewerPage';
import HomePage from './pages/HomePage';
import ProductsPage from './pages/ProductsPage';
import ProductDetailPage from './pages/ProductDetailPage';
import CategoryPage from './pages/CategoryPage';
import OffersPage from './pages/OffersPage';
import SearchPage from './pages/SearchPage';
import CustomerLogin from './pages/auth/CustomerLogin';
import CustomerRegister from './pages/auth/CustomerRegister';
import SuccessPage from './pages/SuccessPage';
import RoomDetailPage from './pages/RoomDetailPage';
import PrivacyPolicy from './pages/PrivacyPolicy';
import TermsOfService from './pages/TermsOfService';
import Support from './pages/Support';
import NotFoundPage from './pages/NotFoundPage';
import RoomLayoutEditor from './components/RoomLayoutEditor';
import InvoicePreviewPage from './pages/InvoicePreviewPage';
import OrderTrackingPage from './pages/OrderTrackingPage';
import ReorderPage from './pages/ReorderPage';
import ARMeasurementPage from './pages/ARMeasurementPage';
import SupportChatPage from './pages/SupportChatPage';
import TrackingPage from './pages/TrackingPage';
import RoomLayoutViewer from './pages/RoomLayoutViewer';

// Pages - Protected (Existing)
import WishlistPage from './pages/WishlistPage';
import ProfilePage from './pages/ProfilePage';
import CheckoutPage from './pages/CheckoutPage';
import AdminDashboard from './pages/admin/AdminDashboard';
import CartPage from './pages/CartPage';
import RoomDetect from './pages/RoomDetect';
import RoomLayoutPlanner from './pages/RoomLayoutPlanner';
import AdminModelUploader from './pages/AdminModelUploader';
import ScanPage from './pages/ScanPage';

// NEW IMPORTS for Phase 1.2 (your existing imports)
import OrderHistoryPage from './pages/OrderHistoryPage';
import OrderDetailsPage from './pages/OrderDetailsPage';

// Viewer as component (your existing imports)
import RoomViewer from './components/RoomViewer';

// Customer Dashboard (your existing imports)
import CustomerDashboard from './pages/customer/CustomerDashboard';

// New Room & AR Pages (your existing imports)
import RoomTourPage from './pages/RoomTourPage';
import SharedRoomViewer from './pages/SharedRoomViewer';
import RoomAIDetect from './pages/RoomAIDetect';
import RoomMemoryPage from './pages/RoomMemoryPage';
import RoomTourViewer from './pages/RoomTourViewer';
import MultiProductRoomViewer from './pages/MultiProductRoomViewer';
import WelcomeNewUser from './pages/WelcomeNewUser'; // Corrected .js extension to .ts/.tsx in a TS project


// Mock product list, if 'yourProductList' is not defined elsewhere
const yourProductList = []; // Replace with real product list if needed by RoomLayoutEditor

// Global Dynamic Offer Display Component (Phase 3.5.2)
const DynamicOfferDisplay: React.FC = () => {
    const { offer, clearOffer } = useOffer();

    if (!offer) return null;

    return (
        <AnimatePresence>
            <motion.div
                initial={{ opacity: 0, y: 50 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 50 }}
                className="fixed bottom-5 left-1/2 -translate-x-1/2 p-4 bg-gradient-to-r from-purple-600 to-indigo-700 text-white rounded-lg shadow-xl z-50 text-center cursor-pointer max-w-sm"
                onClick={() => {
                    // Simulate offer acceptance
                    toast.success(`Offer claimed: ${offer.message}`);
                    analyticsService.trackEvent('offer_accepted', { ...offer, offer_action: 'accepted', product_id: offer.productId });
                    clearOffer();
                }}
            >
                <p className="font-bold text-lg">{offer.message}</p>
                {offer.discount !== undefined && offer.discount > 0 && (
                    <p className="text-sm mt-1">Get {offer.discount}% OFF!</p>
                )}
                {offer.cta_message && (
                    <p className="text-sm mt-2 underline">{offer.cta_message}</p>
                )}
                <button onClick={(e) => { e.stopPropagation(); clearOffer(); analyticsService.trackEvent('offer_declined', { ...offer, offer_action: 'declined' }); }} className="absolute top-1 right-1 text-white/80 hover:text-white">
                    <X size={16} />
                </button>
            </motion.div>
        </AnimatePresence>
    );
};


function App() {
    const userId = localStorage.getItem('userId'); // Assuming userId is stored in localStorage
    const location = useLocation(); // Hook to get current location object

    // --- Phase 3.5.1: Global Page View Tracking ---
    // This useEffect will fire on every route change
    useEffect(() => {
        analyticsService.trackEvent('page_view', { page_path: location.pathname, page_title: document.title });
    }, [location.pathname]); // Dependency on location.pathname ensures it tracks route changes

    return (
        <div className="min-h-screen bg-gray-50 flex flex-col font-inter">
            <Header />
            <TokenWatcher />
            <Breadcrumb />

            <main className="flex-grow pt-2 pb-20">
                <Routes>
                    {/* Public Routes */}
                    <Route path="/" element={<HomePage />} />
                    <Route path="/products" element={<ProductsPage />} />
                    <Route path="/products/:id" element={<ProductDetailPage />} />
                    <Route path="/category/:slug" element={<CategoryPage />} />
                    <Route path="/offers" element={<OffersPage />} />
                    <Route path="/search" element={<SearchPage />} />
                    <Route path="/ar-viewer/:productId" element={<ARViewerPage />} />
                    <Route path="/ar-tour/:memoryId" element={<ARViewerPage />} /> {/* ARViewerPage can handle tour playback too */}
                    <Route path="/room-viewer/:id" element={<RoomViewer />} />
                    <Route path="/login" element={<CustomerLogin />} />
                    <Route path="/register" element={<CustomerRegister />} />
                    <Route path="/welcome-new-user" element={<WelcomeNewUser />} />
                    <Route path="/privacy-policy" element={<PrivacyPolicy />} />
                    <Route path="/terms-of-service" element={<TermsOfService />} />
                    <Route path="/support" element={<Support />} />
                    <Route path="/success" element={<SuccessPage />} />
                    <Route path="/room/:roomName" element={<RoomDetailPage />} />
                    <Route path="/room-ai-detect" element={<RoomAIDetect />} />
                    <Route path="/multi-room-viewer" element={<MultiProductRoomViewer />} />
                    <Route path="/room-tour-playback" element={<RoomTourViewer />} />
                    <Route path="/room-layout-editor" element={<RoomLayoutEditor products={yourProductList} />} />
                    <Route path="/room-memory" element={<RoomMemoryPage />} />
                    <Route path="/invoice/:orderId" element={<InvoicePreviewPage />} />
                    <Route path="/checkout/success" element={<SuccessPage />} />
                    <Route path="/order-tracking/:orderId" element={<OrderTrackingPage />} />
                    <Route path="/reorder" element={<ReorderPage />} />
                    <Route path="/measure" element={<ARMeasurementPage />} />
                    <Route path="/support-chat" element={<SupportChatPage />} />
                    <Route path="/room-layout/:memoryId" element={<RoomLayoutViewer />} />
                    <Route path="/room-tour/shared/:shareId" element={<SharedRoomViewer />} />
                    <Route path="/room-tour" element={<RoomTourPage />} />
                    <Route path="/admin/upload-model" element={<AdminModelUploader />} />
                    <Route path="/scan" element={<ScanPage />} />
                    <Route path="*" element={<NotFoundPage />} />

                    {/* Protected Routes */}
                    <Route
                        path="/tracking"
                        element={
                            <PrivateRoute>
                                <TrackingPage />
                            </PrivateRoute>
                        }
                    />
                    <Route
                        path="/room-detect"
                        element={
                            <PrivateRoute>
                                <RoomDetect />
                            </PrivateRoute>
                        }
                    />
                    <Route
                        path="/room-layout"
                        element={
                            <PrivateRoute>
                                <RoomLayoutPlanner />
                            </PrivateRoute>
                        }
                    />
                    <Route
                        path="/wishlist"
                        element={
                            <PrivateRoute>
                                <WishlistPage userId={userId} />
                            </PrivateRoute>
                        }
                    />
                    <Route
                        path="/cart"
                        element={
                            <PrivateRoute>
                                <CartPage />
                            </PrivateRoute>
                        }
                    />
                    <Route
                        path="/checkout"
                        element={
                            <PrivateRoute>
                                <CheckoutPage />
                            </PrivateRoute>
                        }
                    />
                    <Route
                        path="/profile"
                        element={
                            <PrivateRoute>
                                <ProfilePage />
                            </PrivateRoute>
                        }
                    />
                    <Route
                        path="/customer/orders"
                        element={
                            <PrivateRoute>
                                <OrderHistoryPage />
                            </PrivateRoute>
                        }
                    />
                    <Route
                        path="/customer/orders/:orderId"
                        element={
                            <PrivateRoute>
                                <OrderDetailsPage />
                            </PrivateRoute>
                        }
                    />
                    <Route
                        path="/admin/*"
                        element={
                            <PrivateRoute>
                                <AdminDashboard />
                            </PrivateRoute>
                        }
                    />
                    <Route
                        path="/customer/dashboard"
                        element={
                            <PrivateRoute>
                                <CustomerDashboard />
                            </PrivateRoute>
                        }
                    />
                </Routes>
            </main>

            <Footer />
            <ChatWidget />
            <MobileAppBar />
            <Toaster position="top-right" />
            <SupportChatGlobal />
        </div>
    );
}

export default App;