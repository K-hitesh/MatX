import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, Trash2, Share2, Eye, MessageSquareText, Send, XCircle, LayoutGrid, Copy, UserPlus, Link as LinkIcon } from 'lucide-react';
import toast from 'react-hot-toast';
// Corrected import: Use the actual AuthContextType from your AuthContext.tsx
import { useAuth, AuthContextType } from '../context/AuthContext';
import { motion, AnimatePresence } from 'framer-motion';

// Interfaces for Room Memory and Product Placement
interface SavedProductPlacement {
    productId: string;
    modelUrl: string;
    position: [number, number, number];
    rotation: [number, number, number];
    scale: number;
    variantName?: string;
}

interface RoomMemory {
    _id: string;
    userId: string;
    name: string;
    description?: string;
    thumbnailUrl?: string;
    placementData: SavedProductPlacement[];
    roomDimensions?: {
        width: number;
        height: number;
        depth: number;
    };
    createdAt: string;
    updatedAt: string;
}

// Interface for Room Comment
interface RoomComment {
    _id: string;
    roomMemoryId: string;
    userId: {
        _id: string;
        name: string;
        email: string;
    };
    comment: string;
    createdAt: string;
    updatedAt: string;
}

// Type for data sent to backend save endpoint
interface RoomMemorySaveData {
    roomName: string;
    screenshotBase64?: string;
    layoutItems: Omit<SavedProductPlacement, 'product'>[];
    roomDimensions?: { width: number; height: number; depth: number };
    userId?: string;
}

// Interface for Collaboration Session
interface CollaborationSession {
    _id: string;
    roomMemoryId: string;
    ownerId: { _id: string; name: string; email: string };
    invitationCode: string;
    participants: Array<{
        userId: { _id: string; name: string; email: string };
        role: 'viewer' | 'editor';
        joinedAt: string;
    }>;
    isActive: boolean;
    expiresAt?: string;
    createdAt: string;
    updatedAt: string;
}


const RoomTourPage: React.FC = () => {
    // Destructure properties from useAuth, matching your AuthContextType
    const { user, token, loadingAuth } = useAuth() as AuthContextType;
    const navigate = useNavigate();

    const [roomMemories, setRoomMemories] = useState<RoomMemory[]>([]);
    const [loading, setLoading] = useState<boolean>(true); // This loading state is for fetching room memories
    const [error, setError] = useState<string | null>(null);
    const [searchQuery, setSearchQuery] = useState<string>('');
    const [isDeleteModalOpen, setIsDeleteModalOpen] = useState<boolean>(false);
    const [memoryToDelete, setMemoryToDelete] = useState<string | null>(null);

    // States for Comments functionality
    const [selectedRoomMemoryForComments, setSelectedRoomMemoryForComments] = useState<RoomMemory | null>(null);
    const [comments, setComments] = useState<RoomComment[]>([]);
    const [newCommentText, setNewCommentText] = useState<string>('');
    const [isCommentsModalOpen, setIsCommentsModalOpen] = useState<boolean>(false);

    // State for Sorting
    const [sortOrder, setSortOrder] = useState<'latest' | 'oldest' | 'name-asc' | 'name-desc'>('latest');

    // States for Collaboration functionality
    const [isCollaborationModalOpen, setIsCollaborationModalOpen] = useState<boolean>(false);
    const [selectedRoomMemoryForCollaboration, setSelectedRoomMemoryForCollaboration] = useState<RoomMemory | null>(null);
    const [currentCollaborationSession, setCurrentCollaborationSession] = useState<CollaborationSession | null>(null);
    const [invitedUserIdentifier, setInvitedUserIdentifier] = useState<string>('');


    // Helper function to save a room memory (for duplication)
    const saveRoomMemory = useCallback(async (data: RoomMemorySaveData): Promise<RoomMemory | null> => {
        if (!user || !token) { // Use 'token' here
            toast.error('Authentication required to save room memories.');
            return null;
        }
        try {
            const response = await fetch(`${import.meta.env.VITE_BACKEND_URL}/api/room-memory/save`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`, // Use 'token' here
                },
                body: JSON.stringify({ ...data, userId: user._id }),
            });
            if (!response.ok) {
                const errorData = await response.json();
                throw new Error(errorData.message || 'Failed to save room memory to backend.');
            }
            const result: { message: string; roomMemory: RoomMemory } = await response.json();
            return result.roomMemory;
        } catch (error: any) {
            console.error("Error saving room memory to backend:", error);
            toast.error(`Error saving layout: ${error.message}`);
            return null;
        }
    }, [user, token]); // Dependency on 'token'

    const fetchRoomMemories = useCallback(async () => {
        // Use 'token' here
        if (!user || !token) {
            setError('User not authenticated.');
            setLoading(false);
            return;
        }

        try {
            const response = await fetch(`${import.meta.env.VITE_BACKEND_URL}/api/room-memory/user/${user._id}`, {
                headers: {
                    'Authorization': `Bearer ${token}`, // Use 'token' here
                    'Content-Type': 'application/json',
                },
            });

            if (!response.ok) {
                if (response.status === 404) {
                    setRoomMemories([]);
                    setLoading(false);
                    return;
                }
                const errorData = await response.json();
                throw new Error(errorData.message || `Error: ${response.statusText}`);
            }

            const data: RoomMemory[] = await response.json();
            setRoomMemories(data);
            setLoading(false);
        } catch (err: any) {
            console.error('Failed to fetch room memories:', err);
            setError(`Failed to load room memories: ${err.message}`);
            setLoading(false);
            toast.error('Failed to load room memories.');
        }
    }, [user, token]); // Dependency on 'token'

    useEffect(() => {
        // Use 'loadingAuth' from AuthContext to ensure user/token are loaded
        if (!loadingAuth) {
            if (user && token) {
                fetchRoomMemories();
            } else {
                setLoading(false);
                setError("Please log in to view your room memories.");
            }
        }
    }, [fetchRoomMemories, user, token, loadingAuth]); // Dependency on 'loadingAuth'

    const handleDeleteClick = (memoryId: string) => {
        setMemoryToDelete(memoryId);
        setIsDeleteModalOpen(true);
    };

    const confirmDelete = async () => {
        if (!memoryToDelete || !token) return; // Use 'token' here

        try {
            const response = await fetch(`${import.meta.env.VITE_BACKEND_URL}/api/room-memory/${memoryToDelete}`, {
                method: 'DELETE',
                headers: {
                    'Authorization': `Bearer ${token}`, // Use 'token' here
                },
            });

            if (!response.ok) {
                const errorData = await response.json();
                throw new Error(errorData.message || `Error: ${response.statusText}`);
            }

            setRoomMemories(prevMemories => prevMemories.filter(mem => mem._id !== memoryToDelete));
            toast.success('Room memory deleted successfully!');
        } catch (err: any) {
            console.error('Failed to delete room memory:', err);
            toast.error(`Failed to delete room memory: ${err.message}`);
        } finally {
            setIsDeleteModalOpen(false);
            setMemoryToDelete(null);
        }
    };

    const handleShareClick = async (memoryId: string) => {
        if (!user || !token) { // Use 'token' here
            toast.error('Please log in to share.');
            return;
        }

        try {
            const response = await fetch(`${import.meta.env.VITE_BACKEND_URL}/api/room-memory/share/${memoryId}`, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${token}`, // Use 'token' here
                    'Content-Type': 'application/json',
                },
            });

            if (!response.ok) {
                const errorData = await response.json();
                throw new Error(errorData.message || `Error: ${response.statusText}`);
            }

            const data = await response.json();
            const shareableUrl = data.shareUrl;

            await navigator.clipboard.writeText(shareableUrl);
            toast.success('Shareable link copied to clipboard!');
        } catch (err: any) {
            console.error('Failed to generate or copy share link:', err);
            toast.error(`Failed to share room memory: ${err.message}`);
        }
    };

    const handleViewARClick = (memoryId: string, index: number) => {
        const allMemoryIds = roomMemories.map(mem => mem._id);
        navigate('/ar-viewer', { state: { memoryId, allMemoryIds, initialIndex: index } });
    };

    const handleDuplicateMemory = async (memoryId: string) => {
        if (!user || !token) { // Use 'token' here
            toast.error('Please log in to duplicate room memories.');
            return;
        }

        const originalMemory = roomMemories.find(mem => mem._id === memoryId);
        if (!originalMemory) {
            toast.error('Original room memory not found.');
            return;
        }

        const duplicatedData: RoomMemorySaveData = {
            roomName: `${originalMemory.name} (Copy - ${new Date().toLocaleDateString()})`,
            screenshotBase64: originalMemory.thumbnailUrl,
            layoutItems: originalMemory.placementData.map(item => ({
                productId: item.productId,
                modelUrl: item.modelUrl,
                position: item.position,
                rotation: item.rotation,
                scale: item.scale,
                variantId: item.variantName,
            })),
            roomDimensions: originalMemory.roomDimensions
        };

        try {
            const newMemory = await saveRoomMemory(duplicatedData);
            if (newMemory) {
                setRoomMemories(prevMemories => [newMemory, ...prevMemories]);
                toast.success(`"${originalMemory.name}" duplicated successfully!`);
            }
        } catch (err) {
            // Error handling is inside saveRoomMemory
        }
    };


    // --- Comment Functions ---
    const fetchComments = useCallback(async (roomMemoryId: string) => {
        try {
            const response = await fetch(`${import.meta.env.VITE_BACKEND_URL}/api/room-comments/${roomMemoryId}`);
            if (!response.ok) {
                const errorData = await response.json();
                throw new Error(errorData.message || `Error: ${response.statusText}`);
            }
            const data: RoomComment[] = await response.json();
            setComments(data);
        } catch (err: any) {
            console.error('Failed to fetch comments:', err);
            toast.error(`Failed to load comments: ${err.message}`);
            setComments([]);
        }
    }, []);

    const handleOpenComments = (memory: RoomMemory) => {
        setSelectedRoomMemoryForComments(memory);
        fetchComments(memory._id);
        setIsCommentsModalOpen(true);
    };

    const handleAddComment = async () => {
        if (!newCommentText.trim()) {
            toast.error('Comment cannot be empty.');
            return;
        }
        if (!user || !token || !selectedRoomMemoryForComments?._id) { // Use 'token' here
            toast.error('Please log in to add comments or select a room memory.');
            return;
        }

        try {
            const response = await fetch(`${import.meta.env.VITE_BACKEND_URL}/api/room-comments`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`, // Use 'token' here
                },
                body: JSON.stringify({
                    roomMemoryId: selectedRoomMemoryForComments._id,
                    comment: newCommentText,
                }),
            });

            if (!response.ok) {
                const errorData = await response.json();
                throw new Error(errorData.message || `Error: ${response.statusText}`);
            }

            const addedComment: RoomComment = await response.json();
            setComments(prevComments => [...prevComments, addedComment]);
            setNewCommentText('');
            toast.success('Comment added successfully!');
        } catch (err: any) {
            console.error('Failed to add comment:', err);
            toast.error(`Failed to add comment: ${err.message}`);
        }
    };

    const handleDeleteComment = async (commentId: string) => {
        if (!user || !token || !selectedRoomMemoryForComments?._id) { // Use 'token' here
            toast.error('Authentication required to delete comments.');
            return;
        }

        if (window.confirm('Are you sure you want to delete this comment?')) {
            try {
                const response = await fetch(`${import.meta.env.VITE_BACKEND_URL}/api/room-comments/${commentId}`, {
                    method: 'DELETE',
                    headers: {
                        'Authorization': `Bearer ${token}`, // Use 'token' here
                    },
                });

                if (!response.ok) {
                    const errorData = await response.json();
                    throw new Error(errorData.message || `Error: ${response.statusText}`);
                }

                setComments(prevComments => prevComments.filter(comment => comment._id !== commentId));
                toast.success('Comment deleted successfully!');
            } catch (err: any) {
                console.error('Failed to delete comment:', err);
                toast.error(`Failed to delete comment: ${err.message}`);
            }
        }
    };

    // Collaboration Functions
    const handleOpenCollaboration = async (memory: RoomMemory) => {
        if (!user || !token) { // Use 'token' here
            toast.error('Please log in to start or join collaboration sessions.');
            return;
        }
        setSelectedRoomMemoryForCollaboration(memory);
        setCurrentCollaborationSession(null);
        setInvitedUserIdentifier('');

        try {
            const response = await fetch(`${import.meta.env.VITE_BACKEND_URL}/api/collaborate/create`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`, // Use 'token' here
                },
                body: JSON.stringify({ roomMemoryId: memory._id }),
            });

            if (!response.ok) {
                const errorData = await response.json();
                throw new Error(errorData.message || `Error: ${response.statusText}`);
            }

            const data: { message: string; session: CollaborationSession } = await response.json();
            setCurrentCollaborationSession(data.session);
            toast.success(data.message);
        } catch (err: any) {
            console.error('Failed to manage collaboration session:', err);
            toast.error(`Failed to manage collaboration: ${err.message}`);
        } finally {
            setIsCollaborationModalOpen(true);
        }
    };

    const handleInviteUser = async () => {
        if (!invitedUserIdentifier.trim()) {
            toast.error('Please enter a user ID, email, or name to invite.');
            return;
        }
        if (!user || !token || !currentCollaborationSession?._id) { // Use 'token' here
            toast.error('Not authenticated or no active collaboration session.');
            return;
        }

        try {
            const response = await fetch(`${import.meta.env.VITE_BACKEND_URL}/api/collaborate/invite`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`, // Use 'token' here
                },
                body: JSON.stringify({
                    sessionId: currentCollaborationSession._id,
                    invitedUserIdentifier: invitedUserIdentifier.trim(),
                    role: 'editor',
                }),
            });

            if (!response.ok) {
                const errorData = await response.json();
                throw new Error(errorData.message || `Error: ${response.statusText}`);
            }

            const data: { message: string; session: CollaborationSession } = await response.json();
            setCurrentCollaborationSession(data.session);
            setInvitedUserIdentifier('');
            toast.success(data.message);
        } catch (err: any) {
            console.error('Failed to invite user:', err);
            toast.error(`Failed to invite user: ${err.message}`);
        }
    };

    const handleJoinCollaborationSession = (invitationCode: string) => {
        navigate(`/ar-viewer?collaborationCode=${invitationCode}`);
        toast.success('Joining collaboration session...');
    };

    const handleCopyInvitationCode = (code: string) => {
        navigator.clipboard.writeText(code);
        toast.success('Invitation code copied to clipboard!');
    };


    // --- CRITICAL FIX: Define filteredMemories using useMemo ---
    // This ensures filteredMemories is always correctly derived and in scope
    const filteredMemories = useMemo(() => {
        return roomMemories.filter(memory =>
            memory.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
            (memory.description && memory.description.toLowerCase().includes(searchQuery.toLowerCase()))
        );
    }, [roomMemories, searchQuery]);


    // --- Then, define sortedAndFilteredMemories from filteredMemories using useMemo ---
    // This ensures sortedAndFilteredMemories is always correctly derived from filteredMemories
    const sortedAndFilteredMemories = useMemo(() => {
        return [...filteredMemories].sort((a, b) => {
            if (sortOrder === 'latest') {
                return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
            } else if (sortOrder === 'oldest') {
                return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
            } else if (sortOrder === 'name-asc') {
                return a.name.localeCompare(b.name);
            } else if (sortOrder === 'name-desc') {
                return b.name.localeCompare(a.name);
            }
            return 0;
        });
    }, [filteredMemories, sortOrder]);


    // Display loading state from AuthContext as well
    if (loadingAuth || loading) {
        return <div className="flex justify-center items-center h-screen text-lg">Loading room memories...</div>;
    }

    if (error) {
        return <div className="flex justify-center items-center h-screen text-red-500 text-lg">{error}</div>;
    }

    // Only show content if user is logged in
    if (!user) {
        return (
            <div className="flex justify-center items-center h-screen text-center text-gray-600 text-lg flex-col">
                <p className="mb-4">You need to be logged in to view your room memories.</p>
                <button
                    onClick={() => navigate('/login')}
                    className="bg-blue-600 text-white px-6 py-3 rounded-lg hover:bg-blue-700 transition-colors duration-200 shadow-lg"
                >
                    Log In
                </button>
            </div>
        );
    }


    return (
        <div className="min-h-screen bg-gray-100 p-4 sm:p-6 lg:p-8">
            <div className="max-w-7xl mx-auto bg-white rounded-lg shadow-xl p-6 sm:p-8">
                <div className="flex flex-col sm:flex-row justify-between items-center mb-6">
                    <h1 className="text-3xl sm:text-4xl font-bold text-gray-800 mb-4 sm:mb-0">Your Room Memories</h1>
                    <div className="flex space-x-3 items-center">
                        <div className="relative">
                            <input
                                type="text"
                                placeholder="Search memories..."
                                className="pl-10 pr-4 py-2 border border-gray-300 rounded-full focus:outline-none focus:ring-2 focus:ring-blue-500"
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                            />
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 w-5 h-5" />
                        </div>
                        {/* Sorting Dropdown */}
                        <div className="relative">
                            <select
                                value={sortOrder}
                                onChange={(e) => setSortOrder(e.target.value as typeof sortOrder)}
                                className="pl-3 pr-8 py-2 border border-gray-300 rounded-full focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                            >
                                <option value="latest">Sort: Latest</option>
                                <option value="oldest">Sort: Oldest</option>
                                <option value="name-asc">Sort: Name (A-Z)</option>
                                <option value="name-desc">Sort: Name (Z-A)</option>
                            </select>
                            <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-2 text-gray-700">
                                <svg className="fill-current h-4 w-4" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20"><path d="M9.293 12.95l.707.707L15.657 8l-1.414-1.414L10 10.828 5.757 6.586 4.343 8z"/></svg>
                            </div>
                        </div>
                    </div>
                </div>

                {roomMemories.length === 0 && !searchQuery ? (
                    <div className="text-center py-10">
                        <p className="text-gray-600 text-lg">You haven't saved any room memories yet.</p>
                        <p className="text-gray-500 mt-2">Start creating and saving your AR designs!</p>
                    </div>
                ) : sortedAndFilteredMemories.length === 0 && searchQuery ? (
                    <div className="text-center py-10 text-gray-600 text-lg">
                        No room memories found matching "{searchQuery}".
                    </div>
                ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                        <AnimatePresence>
                            {sortedAndFilteredMemories.map((memory, index) => (
                                <motion.div
                                    key={memory._id}
                                    layout
                                    initial={{ opacity: 0, scale: 0.9 }}
                                    animate={{ opacity: 1, scale: 1 }}
                                    exit={{ opacity: 0, scale: 0.9 }}
                                    transition={{ duration: 0.2 }}
                                    className="bg-gray-50 rounded-lg shadow-md hover:shadow-lg transition-shadow duration-200 overflow-hidden flex flex-col"
                                >
                                    <div className="relative w-full h-48 bg-gray-200 flex items-center justify-center text-gray-500 text-sm">
                                        {memory.thumbnailUrl ? (
                                            <img
                                                src={memory.thumbnailUrl}
                                                alt={memory.name}
                                                className="w-full h-full object-cover"
                                            />
                                        ) : (
                                            <LayoutGrid className="w-16 h-16" />
                                        )}
                                        <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent p-4 flex items-end">
                                            <h3 className="text-xl font-semibold text-white truncate">{memory.name}</h3>
                                        </div>
                                    </div>
                                    <div className="p-4 flex-grow">
                                        <p className="text-gray-600 text-sm mb-3 line-clamp-2">{memory.description || 'No description provided.'}</p>
                                        {/* Enhanced Quick Glance Details */}
                                        <p className="text-gray-500 text-xs mb-1">Items: {memory.placementData?.length || 0}</p>
                                        <p className="text-gray-400 text-xs">Last Updated: {new Date(memory.updatedAt).toLocaleDateString()} at {new Date(memory.updatedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</p>
                                        {memory.roomDimensions && memory.roomDimensions.width > 0 && (
                                             <p className="text-gray-400 text-xs mt-1">Room Size: W:{memory.roomDimensions.width.toFixed(2)}m H:{memory.roomDimensions.height.toFixed(2)}m D:{memory.roomDimensions.depth.toFixed(2)}m</p>
                                        )}
                                    </div>
                                    <div className="flex justify-end p-4 border-t border-gray-200 bg-white">
                                        <button
                                            onClick={() => handleViewARClick(memory._id, index)}
                                            className="text-blue-600 hover:text-blue-800 p-2 rounded-full hover:bg-blue-50 transition-colors duration-200 tooltip"
                                            data-tooltip-id="tooltip-view-ar"
                                            data-tooltip-content="View in AR"
                                        >
                                            <Eye className="w-5 h-5" />
                                        </button>
                                        <button
                                            onClick={() => handleShareClick(memory._id)}
                                            className="text-purple-600 hover:text-purple-800 p-2 rounded-full hover:bg-purple-50 transition-colors duration-200 tooltip"
                                            data-tooltip-id="tooltip-share"
                                            data-tooltip-content="Share Link"
                                        >
                                            <Share2 className="w-5 h-5" />
                                        </button>
                                        <button
                                            onClick={() => handleOpenComments(memory)}
                                            className="text-teal-600 hover:text-teal-800 p-2 rounded-full hover:bg-teal-50 transition-colors duration-200 tooltip"
                                            data-tooltip-id="tooltip-comments"
                                            data-tooltip-content="View Comments"
                                        >
                                            <MessageSquareText className="w-5 h-5" />
                                        </button>
                                        {/* Duplicate Button */}
                                        <button
                                            onClick={() => handleDuplicateMemory(memory._id)}
                                            className="text-gray-600 hover:text-gray-800 p-2 rounded-full hover:bg-gray-200 transition-colors duration-200 tooltip"
                                            data-tooltip-id="tooltip-duplicate"
                                            data-tooltip-content="Duplicate Memory"
                                        >
                                            <Copy className="w-5 h-5" />
                                        </button>
                                        {/* Collaborate Button */}
                                        <button
                                            onClick={() => handleOpenCollaboration(memory)}
                                            className="text-green-600 hover:text-green-800 p-2 rounded-full hover:bg-green-50 transition-colors duration-200 tooltip"
                                            data-tooltip-id="tooltip-collaborate"
                                            data-tooltip-content="Collaborate"
                                        >
                                            <UserPlus className="w-5 h-5" />
                                        </button>
                                        <button
                                            onClick={() => handleDeleteClick(memory._id)}
                                            className="text-red-600 hover:text-red-800 p-2 rounded-full hover:bg-red-50 transition-colors duration-200 tooltip"
                                            data-tooltip-id="tooltip-delete"
                                            data-tooltip-content="Delete Memory"
                                        >
                                            <Trash2 className="w-5 h-5" />
                                        </button>
                                    </div>
                                </motion.div>
                            ))}
                        </AnimatePresence>
                    </div>
                )}
            </div>

            {/* Delete Confirmation Modal */}
            <AnimatePresence>
                {isDeleteModalOpen && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="fixed inset-0 bg-black bg-opacity-50 flex justify-center items-center z-50"
                        onClick={() => setIsDeleteModalOpen(false)}
                    >
                        <motion.div
                            initial={{ scale: 0.9, y: 50 }}
                            animate={{ scale: 1, y: 0 }}
                            exit={{ scale: 0.9, y: 50 }}
                            className="bg-white p-6 rounded-lg shadow-xl max-w-sm w-full"
                            onClick={(e) => e.stopPropagation()}
                        >
                            <h2 className="text-xl font-bold mb-4">Confirm Deletion</h2>
                            <p className="mb-6 text-gray-700">Are you sure you want to delete this room memory? This action cannot be undone.</p>
                            <div className="flex justify-end space-x-3">
                                <button
                                    onClick={() => setIsDeleteModalOpen(false)}
                                    className="px-4 py-2 rounded-md border border-gray-300 text-gray-700 hover:bg-gray-100 transition-colors duration-200"
                                >
                                    Cancel
                                </button>
                                <button
                                    onClick={confirmDelete}
                                    className="px-4 py-2 rounded-md bg-red-600 text-white hover:bg-red-700 transition-colors duration-200"
                                >
                                    Delete
                                </button>
                            </div>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>

            {/* Comments Modal */}
            <AnimatePresence>
                {isCommentsModalOpen && selectedRoomMemoryForComments && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="fixed inset-0 bg-black bg-opacity-50 flex justify-center items-center z-50"
                        onClick={() => setIsCommentsModalOpen(false)}
                    >
                        <motion.div
                            initial={{ scale: 0.9, y: 50 }}
                            animate={{ scale: 1, y: 0 }}
                            exit={{ scale: 0.9, y: 50 }}
                            className="bg-white p-6 rounded-lg shadow-xl max-w-lg w-full h-[80vh] flex flex-col"
                            onClick={(e) => e.stopPropagation()}
                        >
                            <div className="flex justify-between items-center mb-4">
                                <h2 className="text-2xl font-bold text-gray-800">
                                    Comments for "{selectedRoomMemoryForComments.name}"
                                </h2>
                                <button
                                    onClick={() => setIsCommentsModalOpen(false)}
                                    className="text-gray-500 hover:text-gray-700 p-1 rounded-full hover:bg-gray-100"
                                >
                                    <XCircle size={24} />
                                </button>
                            </div>

                            {/* Comments List */}
                            <div className="flex-grow overflow-y-auto pr-4 mb-4 custom-scrollbar">
                                {comments.length === 0 ? (
                                    <p className="text-gray-600 text-center py-4">No comments yet. Be the first to comment!</p>
                                ) : (
                                    comments.map((comment) => (
                                        <div key={comment._id} className="bg-gray-100 p-3 rounded-lg mb-3 shadow-sm relative">
                                            <p className="text-gray-800 font-medium mb-1">{comment.comment}</p>
                                            <p className="text-gray-500 text-xs">
                                                By {comment.userId?.name || 'Unknown User'} on {new Date(comment.createdAt).toLocaleDateString()}
                                            </p>
                                            {/* Allow deletion only if current user is the comment owner */}
                                            {user && comment.userId && user._id === comment.userId._id && (
                                                <button
                                                    onClick={() => handleDeleteComment(comment._id)}
                                                    className="absolute top-2 right-2 text-red-500 hover:text-red-700"
                                                    title="Delete Comment"
                                                >
                                                    <Trash2 size={16} />
                                                </button>
                                            )}
                                        </div>
                                    ))
                                )}
                            </div>

                            {/* Add New Comment Form */}
                            {user ? (
                                <div className="border-t border-gray-200 pt-4 flex items-center">
                                    <textarea
                                        className="flex-grow p-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none h-20"
                                        placeholder="Add a new comment..."
                                        value={newCommentText}
                                        onChange={(e) => setNewCommentText(e.target.value)}
                                        rows={3}
                                    />
                                    <button
                                        onClick={handleAddComment}
                                        className="ml-3 bg-blue-600 text-white p-3 rounded-lg hover:bg-blue-700 transition-colors self-end"
                                        title="Send Comment"
                                    >
                                        <Send size={24} />
                                    </button>
                                </div>
                            ) : (
                                <p className="text-center text-gray-600 mt-4">Log in to add comments.</p>
                            )}
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>

            {/* Collaboration Modal */}
            <AnimatePresence>
                {isCollaborationModalOpen && selectedRoomMemoryForCollaboration && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="fixed inset-0 bg-black bg-opacity-50 flex justify-center items-center z-50"
                        onClick={() => setIsCollaborationModalOpen(false)}
                    >
                        <motion.div
                            initial={{ scale: 0.9, y: 50 }}
                            animate={{ scale: 1, y: 0 }}
                            exit={{ scale: 0.9, y: 50 }}
                            className="bg-white p-6 rounded-lg shadow-xl max-w-lg w-full"
                            onClick={(e) => e.stopPropagation()}
                        >
                            <div className="flex justify-between items-center mb-4">
                                <h2 className="text-2xl font-bold text-gray-800">
                                    Collaborate on "{selectedRoomMemoryForCollaboration.name}"
                                </h2>
                                <button
                                    onClick={() => setIsCollaborationModalOpen(false)}
                                    className="text-gray-500 hover:text-gray-700 p-1 rounded-full hover:bg-gray-100"
                                >
                                    <XCircle size={24} />
                                </button>
                            </div>

                            {currentCollaborationSession ? (
                                <div className="space-y-4">
                                    <div className="bg-blue-50 p-4 rounded-lg border border-blue-200">
                                        <p className="font-semibold text-blue-800 mb-2">Invitation Code:</p>
                                        <div className="flex items-center space-x-2">
                                            <code className="bg-blue-100 text-blue-900 p-2 rounded font-mono text-lg flex-grow">
                                                {currentCollaborationSession.invitationCode}
                                            </code>
                                            <button
                                                onClick={() => handleCopyInvitationCode(currentCollaborationSession.invitationCode)}
                                                className="p-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors"
                                            >
                                                <Copy size={18} />
                                            </button>
                                        </div>
                                        <p className="text-sm text-blue-700 mt-2">Share this code with others to invite them.</p>
                                    </div>

                                    <div className="border-t border-gray-200 pt-4">
                                        <p className="font-semibold text-gray-800 mb-2">Participants:</p>
                                        <ul className="list-disc list-inside space-y-1 text-gray-700">
                                            {currentCollaborationSession.participants.map(p => (
                                                <li key={p.userId._id}>
                                                    {p.userId.name} ({p.userId.email}) - {p.role}
                                                    {p.userId._id === user?._id && " (You)"}
                                                </li>
                                            ))}
                                        </ul>
                                    </div>

                                    <div className="border-t border-gray-200 pt-4">
                                        <p className="font-semibold text-gray-800 mb-2">Invite New User:</p>
                                        <div className="flex space-x-2">
                                            <input
                                                type="text"
                                                className="flex-grow p-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                                                placeholder="User ID, email, or name"
                                                value={invitedUserIdentifier}
                                                onChange={(e) => setInvitedUserIdentifier(e.target.value)}
                                            />
                                            <button
                                                onClick={handleInviteUser}
                                                className="bg-green-600 text-white px-4 py-2 rounded-md hover:bg-green-700 transition-colors"
                                            >
                                                Invite
                                            </button>
                                        </div>
                                    </div>

                                    <div className="border-t border-gray-200 pt-4 flex justify-end">
                                        <button
                                            onClick={() => handleJoinCollaborationSession(currentCollaborationSession.invitationCode)}
                                            className="bg-purple-600 text-white px-6 py-3 rounded-lg hover:bg-purple-700 transition-colors flex items-center space-x-2 shadow-md"
                                        >
                                            <LinkIcon size={20} /> <span>Join Session in AR</span>
                                        </button>
                                    </div>
                                </div>
                            ) : (
                                <div className="text-center py-8">
                                    <p className="text-gray-600 mb-4">Fetching collaboration session details...</p>
                                    {/* You could add a spinner here */}
                                </div>
                            )}
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
};

export default RoomTourPage;