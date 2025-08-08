// src/pages/AdminModelUploader.tsx

import React, { useState, useEffect, useCallback } from 'react';
import { toast } from 'react-hot-toast';
import { useAuth, AuthContextType } from '../context/AuthContext';
import { Upload, Image as ImageIcon, CheckCircle, XCircle, Loader, MessageSquareText, LayoutGrid, Lightbulb } from 'lucide-react'; // Added MessageSquareText, LayoutGrid, Lightbulb
import { motion, AnimatePresence } from 'framer-motion';
import axios from 'axios'; // Import axios for API calls

// Simplified Product Interface for this component (should match relevant fields from your backend Product model)
interface Product {
    _id: string;
    name: string;
    images: { url: string; alt?: string; isPrimary?: boolean }[];
    sourceImagesFor3D?: string[];
    modelStatus?: 'not_started' | 'pending' | 'processing' | 'completed' | 'failed';
    arModel?: {
        modelUrl?: string;
    };
    isArEnabled?: boolean;
}

const AdminModelUploader: React.FC = () => {
    const { token, user } = useAuth() as AuthContextType;
    const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
    const [products, setProducts] = useState<Product[]>([]);
    const [files, setFiles] = useState<FileList | null>(null);
    const [uploading, setUploading] = useState(false);

    // NEW States for AI Layout Suggestion
    const [activeTab, setActiveTab] = useState<'3d_reconstruction' | 'ai_layout_suggestion'>('3d_reconstruction');
    const [roomDescription, setRoomDescription] = useState('');
    const [existingProductsInput, setExistingProductsInput] = useState(''); // Comma-separated product names
    const [desiredStyle, setDesiredStyle] = useState('');
    const [aiLayoutSuggestion, setAiLayoutSuggestion] = useState<string | null>(null);
    const [generatingSuggestion, setGeneratingSuggestion] = useState(false);


    // Fetch products to allow selection for 3D model generation
    const fetchProducts = useCallback(async () => {
        // We need to fetch products regardless of auth status for the dropdown to populate,
        // but the upload action itself will be restricted by admin role.
        try {
            const response = await fetch(`${import.meta.env.VITE_BACKEND_URL}/api/products`, {
                headers: {
                    // Include authorization header if your product list API is protected
                    // 'Authorization': `Bearer ${token}`, // Uncomment if /api/products is protected
                },
            });
            if (!response.ok) {
                throw new Error("Failed to fetch products.");
            }
            const data: Product[] = await response.json();
            setProducts(data);
        } catch (error: any) {
            toast.error(`Failed to fetch products: ${error.message}`);
        }
    }, []);

    useEffect(() => {
        if (token) {
            fetchProducts();
        }
    }, [fetchProducts, token]);


    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        setFiles(e.target.files);
    };

    const handleUpload = async () => {
        if (!selectedProduct) {
            toast.error("Please select a product first.");
            return;
        }
        if (!files || files.length === 0) {
            toast.error("Please select image files to upload.");
            return;
        }
        if (!user || user.role !== 'admin' || !token) {
            toast.error("You must be logged in as an administrator to perform this action.");
            return;
        }

        setUploading(true);
        const formData = new FormData();
        for (let i = 0; i < files.length; i++) {
            formData.append('product_2d_images', files[i]);
        }

        try {
            const response = await fetch(`${import.meta.env.VITE_BACKEND_URL}/api/products/${selectedProduct._id}/upload-2d-for-3d`, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${token}`,
                },
                body: formData,
            });

            const data = await response.json();

            if (response.ok) {
                toast.success(data.message || "Images uploaded, 3D reconstruction initiated!");
                setSelectedProduct(prev => prev ? { ...prev, modelStatus: data.modelStatus || 'pending' } : null);
                setTimeout(fetchProducts, 10000); // Re-fetch after 10 seconds to check status
            } else {
                toast.error(data.message || "Failed to initiate 3D reconstruction.");
            }
        } catch (error: any) {
            console.error("Upload error:", error);
            toast.error(`An error occurred during upload: ${error.message}`);
        } finally {
            setUploading(false);
            setFiles(null);
            const fileInput = document.getElementById('file-input') as HTMLInputElement;
            if (fileInput) fileInput.value = '';
        }
    };

    // NEW: Handle AI Layout Suggestion Submission
    const handleGenerateLayoutSuggestion = async () => {
        if (!user || user.role !== 'admin' || !token) {
            toast.error("You must be logged in as an administrator to use the AI Layout Designer.");
            return;
        }
        if (!roomDescription.trim() && !existingProductsInput.trim() && !desiredStyle.trim()) {
            toast.error("Please provide some details about the room or desired style for the AI.");
            return;
        }

        setGeneratingSuggestion(true);
        setAiLayoutSuggestion(null); // Clear previous suggestion

        try {
            const existingProductsArray = existingProductsInput.split(',').map(name => ({ name: name.trim() })).filter(p => p.name);

            const response = await axios.post(`${import.meta.env.VITE_BACKEND_URL}/api/ai/layout-suggestion`, {
                roomDescription: roomDescription.trim(),
                existingProductsInScene: existingProductsArray,
                desiredStyle: desiredStyle.trim(),
            }, {
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`,
                },
            });

            if (response.status === 200 && response.data.suggestion) {
                setAiLayoutSuggestion(response.data.suggestion);
                toast.success("AI layout suggestion generated!");
            } else {
                toast.error(response.data.message || "Failed to get AI layout suggestion.");
            }
        } catch (error: any) {
            console.error("AI Layout Suggestion error:", error);
            toast.error(`Error generating suggestion: ${error.message}`);
        } finally {
            setGeneratingSuggestion(false);
        }
    };


    // Determine status display for 3D reconstruction
    const getStatusDisplay = (status?: string) => {
        switch (status) {
            case 'not_started': return <span className="text-gray-500 flex items-center"><XCircle size={16} className="mr-1" /> Not Started</span>;
            case 'pending': return <span className="text-orange-500 flex items-center"><Loader size={16} className="mr-1 animate-spin" /> Pending...</span>;
            case 'processing': return <span className="text-blue-500 flex items-center"><Loader size={16} className="mr-1 animate-spin" /> Processing...</span>;
            case 'completed': return <span className="text-green-600 flex items-center"><CheckCircle size={16} className="mr-1" /> Completed!</span>;
            case 'failed': return <span className="text-red-600 flex items-center"><XCircle size={16} className="mr-1" /> Failed</span>;
            default: return <span className="text-gray-500 flex items-center">Unknown</span>;
        }
    };

    return (
        <div className="container mx-auto p-4 sm:p-6 lg:p-8">
            <div className="bg-white rounded-lg shadow-xl p-6 sm:p-8 my-8">
                <h1 className="text-3xl font-bold text-gray-800 mb-6">Admin Tools</h1>

                {/* Tab Navigation */}
                <div className="border-b border-gray-200 mb-6 flex space-x-4">
                    <button
                        onClick={() => setActiveTab('3d_reconstruction')}
                        className={`py-2 px-4 flex items-center gap-2 font-semibold transition-colors ${activeTab === '3d_reconstruction' ? 'border-b-2 border-blue-600 text-blue-600' : 'text-gray-600 hover:text-gray-900'}`}
                    >
                        <Upload size={20} /> 2D to 3D Reconstruction
                    </button>
                    <button
                        onClick={() => setActiveTab('ai_layout_suggestion')}
                        className={`py-2 px-4 flex items-center gap-2 font-semibold transition-colors ${activeTab === 'ai_layout_suggestion' ? 'border-b-2 border-blue-600 text-blue-600' : 'text-gray-600 hover:text-gray-900'}`}
                    >
                        <Lightbulb size={20} /> AI Layout Suggestion
                    </button>
                </div>

                {/* Tab Content */}
                <AnimatePresence mode="wait">
                    {activeTab === '3d_reconstruction' && (
                        <motion.div
                            key="3d_reconstruction_tab"
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -20 }}
                            transition={{ duration: 0.2 }}
                        >
                            <p className="text-gray-600 mb-6">
                                This feature allows you to upload multiple 2D images of a product, which will then be processed
                                (conceptually by an AI service) to generate a 3D model for AR viewing.
                            </p>

                            <div className="mb-6">
                                <label htmlFor="product-select" className="block text-gray-700 text-sm font-bold mb-2">
                                    Select Product for 3D Conversion:
                                </label>
                                <select
                                    id="product-select"
                                    className="block w-full p-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                                    value={selectedProduct?._id || ''}
                                    onChange={(e) => setSelectedProduct(products.find(p => p._id === e.target.value) || null)}
                                >
                                    <option value="">-- Select a Product --</option>
                                    {products.map(p => (
                                        <option key={p._id} value={p._id}>
                                            {p.name} (Current Status: {p.modelStatus ? p.modelStatus.replace('_', ' ').toUpperCase() : 'N/A'})
                                        </option>
                                    ))}
                                </select>
                                {selectedProduct && (
                                    <div className="mt-4 p-3 bg-gray-50 border border-gray-200 rounded-lg">
                                        <p className="text-gray-700 text-sm font-semibold mb-2">Selected Product Details:</p>
                                        <p className="text-gray-600 text-sm">Name: {selectedProduct.name}</p>
                                        <p className="text-gray-600 text-sm">AR Enabled: {selectedProduct.isArEnabled ? 'Yes' : 'No'}</p>
                                        <p className="text-gray-600 text-sm">3D Model Status: {getStatusDisplay(selectedProduct.modelStatus)}</p>
                                        {selectedProduct.arModel?.modelUrl && (
                                            <p className="text-gray-600 text-sm break-all">Model URL: <a href={selectedProduct.arModel.modelUrl} target="_blank" rel="noopener noreferrer" className="text-blue-500 hover:underline">{selectedProduct.arModel.modelUrl}</a></p>
                                        )}
                                        {selectedProduct.images && selectedProduct.images.length > 0 && (
                                            <div className="mt-3">
                                                <p className="text-gray-700 text-sm font-semibold">Current 2D Images:</p>
                                                <div className="flex flex-wrap gap-2 mt-1">
                                                    {selectedProduct.images.slice(0, 3).map((img, idx) => (
                                                        <img key={idx} src={img.url} alt={`Product ${idx}`} className="w-16 h-16 object-cover rounded-md" />
                                                    ))}
                                                    {selectedProduct.images.length > 3 && (
                                                        <span className="text-gray-500 text-xs self-center ml-2">+{selectedProduct.images.length - 3} more</span>
                                                    )}
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>

                            {selectedProduct && (
                                <div className="mb-6 p-4 border border-blue-200 bg-blue-50 rounded-lg">
                                    <h3 className="text-lg font-semibold text-blue-800 mb-3">Upload 2D Images for 3D Reconstruction</h3>
                                    <p className="text-sm text-blue-700 mb-4">
                                        Select multiple high-resolution images. For best results, capture the product from all angles (360 degrees).
                                    </p>
                                    <input
                                        id="file-input"
                                        type="file"
                                        multiple
                                        accept="image/*"
                                        onChange={handleFileChange}
                                        className="block w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100"
                                    />
                                    {files && files.length > 0 && (
                                        <p className="text-sm text-gray-600 mt-2">{files.length} files selected.</p>
                                    )}
                                    <button
                                        onClick={handleUpload}
                                        disabled={!files || files.length === 0 || uploading || !user || user.role !== 'admin'}
                                        className={`mt-4 w-full flex items-center justify-center space-x-2 py-3 px-4 rounded-lg font-semibold transition-colors ${
                                            uploading ? 'bg-gray-400 cursor-not-allowed' :
                                            (!user || user.role !== 'admin') ? 'bg-red-400 cursor-not-allowed' :
                                            'bg-blue-600 text-white hover:bg-blue-700'
                                        }`}
                                    >
                                        {uploading ? (
                                            <>
                                                <Loader size={20} className="animate-spin" /> <span>Uploading & Processing...</span>
                                            </>
                                        ) : (
                                            <>
                                                <Upload size={20} /> <span>Initiate 3D Reconstruction</span>
                                            </>
                                        )}
                                    </button>
                                    {!user || user.role !== 'admin' && (
                                        <p className="text-red-500 text-xs mt-2 text-center">Only administrators can initiate 3D model reconstruction.</p>
                                    )}
                                </div>
                            )}
                        </motion.div>
                    )}

                    {activeTab === 'ai_layout_suggestion' && (
                        <motion.div
                            key="ai_layout_suggestion_tab"
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -20 }}
                            transition={{ duration: 0.2 }}
                        >
                            <p className="text-gray-600 mb-6">
                                Describe your room and existing furniture, and our AI will suggest a layout plan.
                            </p>

                            <div className="space-y-4">
                                <div>
                                    <label htmlFor="room-description" className="block text-gray-700 text-sm font-bold mb-2">
                                        Room Description:
                                    </label>
                                    <textarea
                                        id="room-description"
                                        rows={4}
                                        className="block w-full p-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 resize-y"
                                        placeholder="E.g., 'A small living room with one long wall and a window on the opposite side.', 'A bedroom, 4x3 meters, with a large bed in the center.'"
                                        value={roomDescription}
                                        onChange={(e) => setRoomDescription(e.target.value)}
                                    ></textarea>
                                </div>
                                <div>
                                    <label htmlFor="existing-products" className="block text-gray-700 text-sm font-bold mb-2">
                                        Existing Products (comma-separated names):
                                    </label>
                                    <input
                                        type="text"
                                        id="existing-products"
                                        className="block w-full p-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                                        placeholder="E.g., 'sofa, armchair, TV stand'"
                                        value={existingProductsInput}
                                        onChange={(e) => setExistingProductsInput(e.target.value)}
                                    />
                                </div>
                                <div>
                                    <label htmlFor="desired-style" className="block text-gray-700 text-sm font-bold mb-2">
                                        Desired Style (Optional):
                                    </label>
                                    <input
                                        type="text"
                                        id="desired-style"
                                        className="block w-full p-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                                        placeholder="E.g., 'minimalist', 'cozy', 'industrial'"
                                        value={desiredStyle}
                                        onChange={(e) => setDesiredStyle(e.target.value)}
                                    />
                                </div>

                                <button
                                    onClick={handleGenerateLayoutSuggestion}
                                    disabled={generatingSuggestion || (!roomDescription.trim() && !existingProductsInput.trim() && !desiredStyle.trim()) || !user || user.role !== 'admin'}
                                    className={`mt-4 w-full flex items-center justify-center space-x-2 py-3 px-4 rounded-lg font-semibold transition-colors ${
                                        generatingSuggestion ? 'bg-gray-400 cursor-not-allowed' :
                                        (!user || user.role !== 'admin') ? 'bg-red-400 cursor-not-allowed' :
                                        'bg-blue-600 text-white hover:bg-blue-700'
                                    }`}
                                >
                                    {generatingSuggestion ? (
                                        <>
                                            <Loader size={20} className="animate-spin" /> <span>Generating Suggestion...</span>
                                        </>
                                    ) : (
                                        <>
                                            <MessageSquareText size={20} /> <span>Get AI Layout Suggestion</span>
                                        </>
                                    )}
                                </button>
                                {!user || user.role !== 'admin' && (
                                    <p className="text-red-500 text-xs mt-2 text-center">Only administrators can use the AI Layout Designer.</p>
                                )}

                                {aiLayoutSuggestion && (
                                    <motion.div
                                        initial={{ opacity: 0, y: 20 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        className="mt-6 p-4 bg-green-50 rounded-lg border border-green-200 text-left"
                                    >
                                        <h3 className="font-bold text-green-800 mb-2 flex items-center gap-2">
                                            <Lightbulb size={20} /> AI's Layout Suggestion:
                                        </h3>
                                        <p className="text-green-700 whitespace-pre-wrap">{aiLayoutSuggestion}</p>
                                    </motion.div>
                                )}
                            </div>
                        </motion.div>
                    )}
                </AnimatePresence>
            </div>
        </div>
    );
};

export default AdminModelUploader;