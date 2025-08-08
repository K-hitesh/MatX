// D:\Building Materials\project\server\routes\collaborationRoutes.ts

import express from 'express';
import mongoose, { Document, Types, PopulatedDoc } from 'mongoose'; // Import Document, Types, PopulatedDoc
import type { Request, Response, NextFunction } from 'express';

// Import necessary models - FIXING ALL RELATIVE IMPORT PATHS
import CollaborationSession from '../models/CollaborationSession.js'; // Corrected path
import Product from '../models/Product.js'; // Corrected path
import User from '../models/User.js'; // Corrected path

// Import types from custom.d.ts - FIXING ALL RELATIVE IMPORT PATHS
import type {
    AuthenticatedRequest,
    IProduct,
    IUser,
    IParticipant, // Ensure IParticipant is imported
    ICollaborationSession // Ensure ICollaborationSession is imported
} from '../types/custom.js'; // Corrected path

// Import middleware - FIXING ALL RELATIVE IMPORT PATHS
import { verifyToken, requireRole } from '../middleware/authMiddleware.js';

const router = express.Router();

// --- Request Body Interfaces ---
interface CreateSessionRequestBody {
    name: string;
    description?: string;
    ownerId: string; // User ID of the session owner
    productIds?: string[]; // Optional: Products to collaborate on
}

interface AddParticipantRequestBody {
    email: string;
    role: 'guest'; // Currently only guest role can be added
}

interface UpdateParticipantRoleRequestBody {
    userId: string;
    role: 'host' | 'guest'; // Can only be host/guest within session
}

// --- PUBLIC/CUSTOMER-FACING ROUTES ---

// @route   GET /api/collaboration/public/:sessionId
// @desc    Get public details of a collaboration session (e.g., for viewing shared designs)
// @access  Public (Anyone with link)
router.get('/public/:sessionId', async (req: Request<{ sessionId: string }>, res: Response) => {
    const { sessionId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(sessionId)) {
        return res.status(400).json({ message: 'Invalid session ID format.' });
    }

    try {
        // FIX: Explicitly cast to HydratedDocument for full type recognition with Mongoose methods
        const session: mongoose.HydratedDocument<ICollaborationSession> | null = await CollaborationSession.findById(sessionId)
            .populate('ownerId', 'name email avatar') // Populate owner info
            .populate('productIds', 'name images')    // Populate product info
            .exec();

        if (!session || !session.isPublic) {
            return res.status(404).json({ message: 'Public session not found or not enabled.' });
        }

        res.status(200).json({
            id: session._id,
            name: session.name,
            description: session.description,
            owner: session.ownerId,
            products: session.productIds, // This should now correctly reflect PopulatedDoc[]
            status: session.status,
            createdAt: session.createdAt
        });

    } catch (error: unknown) { // Standardize error variable
        console.error('Error fetching public collaboration session:', error);
        if (error instanceof Error) {
            res.status(500).json({ message: 'Failed to fetch public session.', error: error.message });
        } else {
            res.status(500).json({ message: 'Failed to fetch public session.', error: 'An unknown error occurred.' });
        }
    }
});


// --- AUTHENTICATED USER / ADMIN ROUTES ---

// @route   POST /api/collaboration/create
// @desc    Create a new collaboration session
// @access  Private (Authenticated User - any role can create a session)
router.post('/create', verifyToken, async (req: Request<{}, {}, CreateSessionRequestBody>, res: Response) => {
    const authReq = req as AuthenticatedRequest; // CRITICAL: Assert req type here
    const { name, description, ownerId, productIds } = req.body;

    if (!name || !ownerId || !mongoose.Types.ObjectId.isValid(ownerId)) {
        return res.status(400).json({ message: 'Session name and valid owner ID are required.' });
    }
    // Ensure the authenticated user is the owner
    if ((authReq.user?._id as mongoose.Types.ObjectId).toString() !== ownerId) {
        return res.status(403).json({ message: 'Unauthorized: You can only create sessions for yourself.' });
    }

    try {
        const newSession = new CollaborationSession({
            name,
            description,
            ownerId: new Types.ObjectId(ownerId),
            productIds: productIds?.map(id => new Types.ObjectId(id)),
            status: 'active',
            isPublic: false,
            participants: [{
                userId: new Types.ObjectId(ownerId),
                role: 'host',
                joinedAt: new Date()
            }]
        });

        await newSession.save();
        res.status(201).json({ message: 'Collaboration session created successfully.', session: newSession });

    } catch (error: unknown) { // Standardize error variable
        console.error('Error creating collaboration session:', error);
        if (error instanceof Error) {
            res.status(500).json({ message: 'Failed to create collaboration session.', error: error.message });
        } else {
            res.status(500).json({ message: 'Failed to create collaboration session.', error: 'An unknown error occurred.' });
        }
    }
});

// @route   GET /api/collaboration/my-sessions
// @desc    Get all collaboration sessions owned by or participated in by the authenticated user
// @access  Private (Authenticated User)
router.get('/my-sessions', verifyToken, async (req: Request, res: Response) => {
    const authReq = req as AuthenticatedRequest;
    const userId = (authReq.user?._id as mongoose.Types.ObjectId);

    if (!userId) {
        return res.status(401).json({ message: 'User ID not found in token.' });
    }

    try {
        // FIX: Explicitly cast to HydratedDocument for full type recognition
        const sessions: mongoose.HydratedDocument<ICollaborationSession>[] = await CollaborationSession.find({
            $or: [
                { ownerId: userId },
                { 'participants.userId': userId }
            ]
        })
        .populate('ownerId', 'name email avatar')
        .populate('productIds', 'name images')
        .exec();

        res.status(200).json(sessions);

    } catch (error: unknown) { // Standardize error variable
        console.error('Error fetching user sessions:', error);
        if (error instanceof Error) {
            res.status(500).json({ message: 'Failed to fetch sessions.', error: error.message }); // Changed 'err.message' to 'error.message'
        } else {
            res.status(500).json({ message: 'Failed to fetch sessions.', error: 'An unknown error occurred.' });
        }
    }
});

// @route   GET /api/collaboration/:sessionId
// @desc    Get a single collaboration session by ID (if user is owner or participant)
// @access  Private (Authenticated User - owner or participant)
router.get('/:sessionId', verifyToken, async (req: Request<{ sessionId: string }>, res: Response) => {
    const authReq = req as AuthenticatedRequest;
    const { sessionId } = req.params;
    const userId = (authReq.user?._id as mongoose.Types.ObjectId).toString();

    if (!mongoose.Types.ObjectId.isValid(sessionId)) {
        return res.status(400).json({ message: 'Invalid session ID format.' });
    }

    try {
        // FIX: Explicitly cast to HydratedDocument
        const session: mongoose.HydratedDocument<ICollaborationSession> | null = await CollaborationSession.findById(sessionId)
            .populate('ownerId', 'name email avatar')
            .populate('productIds', 'name images')
            .populate('participants.userId', 'name email avatar')
            .exec();

        if (!session) {
            return res.status(404).json({ message: 'Session not found.' });
        }

        const isOwner = (session.ownerId as PopulatedDoc<IUser, Types.ObjectId>)._id.toString() === userId;
        // Access participants using Mongoose's DocumentArray methods correctly
        const isParticipant = session.participants.some(p => (p.userId as PopulatedDoc<IUser, Types.ObjectId>)._id.toString() === userId);

        if (!isOwner && !isParticipant) {
            return res.status(403).json({ message: 'Access Denied: You are not authorized to view this session.' });
        }

        res.status(200).json(session);

    } catch (error: unknown) { // Standardize error variable
        console.error('Error fetching collaboration session:', error);
        if (error instanceof Error) {
            res.status(500).json({ message: 'Failed to fetch session.', error: error.message });
        } else {
            res.status(500).json({ message: 'Failed to fetch session.', error: 'An unknown error occurred.' });
        }
    }
});

// @route   PATCH /api/collaboration/:sessionId/update-products
// @desc    Add or remove products from a session (Owner only)
// @access  Private (Session Owner)
router.patch('/:sessionId/update-products', verifyToken, async (req: Request<{ sessionId: string }, {}, { productIds: string[] }>, res: Response) => {
    const authReq = req as AuthenticatedRequest;
    const { sessionId } = req.params;
    const { productIds } = req.body;
    const userId = (authReq.user?._id as mongoose.Types.ObjectId).toString();

    if (!mongoose.Types.ObjectId.isValid(sessionId)) {
        return res.status(400).json({ message: 'Invalid session ID format.' });
    }
    if (!productIds || !Array.isArray(productIds) || productIds.some(id => !mongoose.Types.ObjectId.isValid(id))) {
        return res.status(400).json({ message: 'Invalid product IDs format.' });
    }

    try {
        // Use HydratedDocument type for 'session' to ensure proper Mongoose array methods
        const session: mongoose.HydratedDocument<ICollaborationSession> | null = await CollaborationSession.findById(sessionId).exec();
        if (!session) {
            return res.status(404).json({ message: 'Session not found.' });
        }
        if (session.ownerId.toString() !== userId) {
            return res.status(403).json({ message: 'Access Denied: Only the owner can update session products.' });
        }

        // FIX: Use splice to replace the array content while maintaining DocumentArray properties
        session.productIds.splice(0, session.productIds.length, ...productIds.map(id => new mongoose.Types.ObjectId(id)));
        session.markModified('productIds'); // Explicitly mark as modified

        await session.save();

        res.status(200).json({ message: 'Session products updated successfully.', session });

    } catch (error: unknown) { // Standardize error variable
        console.error('Error updating session products:', error);
        if (error instanceof Error) {
            res.status(500).json({ message: 'Failed to update session products.', error: error.message });
        } else {
            res.status(500).json({ message: 'Failed to update session products.', error: 'An unknown error occurred.' });
        }
    }
});

// @route   POST /api/collaboration/:sessionId/add-participant
// @desc    Add a participant to the session (Owner only)
// @access  Private (Session Owner)
router.post('/:sessionId/add-participant', verifyToken, async (req: Request<{ sessionId: string }, {}, AddParticipantRequestBody>, res: Response) => {
    const authReq = req as AuthenticatedRequest;
    const { sessionId } = req.params;
    const { email, role } = req.body;
    const userId = (authReq.user?._id as mongoose.Types.ObjectId).toString();

    if (!mongoose.Types.ObjectId.isValid(sessionId)) {
        return res.status(400).json({ message: 'Invalid session ID format.' });
    }
    if (!email || !role || role !== 'guest') {
        return res.status(400).json({ message: 'Valid email and role "guest" are required.' });
    }

    try {
        const session: mongoose.HydratedDocument<ICollaborationSession> | null = await CollaborationSession.findById(sessionId).exec();
        if (!session) {
            return res.status(404).json({ message: 'Session not found.' });
        }
        if (session.ownerId.toString() !== userId) {
            return res.status(403).json({ message: 'Access Denied: Only the owner can add participants.' });
        }

        const invitedUser = await User.findOne({ email }).exec() as IUser | null;
        if (!invitedUser) {
            return res.status(404).json({ message: 'Invited user not found with that email.' });
        }

        if ((invitedUser._id as mongoose.Types.ObjectId).toString() === session.ownerId.toString()) {
            return res.status(400).json({ message: 'Owner is already a participant.' });
        }

        // Access participants using Mongoose's DocumentArray methods correctly
        const isAlreadyParticipant = session.participants.some(p => (p.userId as PopulatedDoc<IUser, Types.ObjectId>)._id.toString() === (invitedUser._id as mongoose.Types.ObjectId).toString());
        if (isAlreadyParticipant) {
            return res.status(400).json({ message: 'User is already a participant in this session.' });
        }

        session.participants.push({
            userId: invitedUser._id,
            role: role,
            joinedAt: new Date(),
        } as IParticipant);
        session.markModified('participants');
        await session.save();

        res.status(200).json({ message: 'Participant added successfully.', session });

    } catch (error: unknown) { // Standardize error variable
        console.error('Error adding participant:', error);
        if (error instanceof Error) {
            res.status(500).json({ message: 'Failed to add participant.', error: error.message });
        } else {
            res.status(500).json({ message: 'Failed to add participant.', error: 'An unknown error occurred.' });
        }
    }
});

// @route   PATCH /api/collaboration/:sessionId/remove-participant/:participantId
// @desc    Remove a participant from the session (Owner only)
// @access  Private (Session Owner)
router.patch('/:sessionId/remove-participant/:participantId', verifyToken, async (req: Request<{ sessionId: string, participantId: string }>, res: Response) => {
    const authReq = req as AuthenticatedRequest;
    const { sessionId, participantId } = req.params;
    const userId = (authReq.user?._id as mongoose.Types.ObjectId).toString();

    if (!mongoose.Types.ObjectId.isValid(sessionId) || !mongoose.Types.ObjectId.isValid(participantId)) {
        return res.status(400).json({ message: 'Invalid session or participant ID format.' });
    }

    try {
        const session: mongoose.HydratedDocument<ICollaborationSession> | null = await CollaborationSession.findById(sessionId).exec();
        if (!session) {
            return res.status(404).json({ message: 'Session not found.' });
        }
        if (session.ownerId.toString() !== userId) {
            return res.status(403).json({ message: 'Access Denied: Only the owner can remove participants.' });
        }

        if (session.ownerId.toString() === participantId) {
            return res.status(400).json({ message: 'Cannot remove session owner from this route.' });
        }

        const initialParticipantCount = session.participants.length;
        // FIX: Filter to create a new array, then use splice to replace content in the DocumentArray
        const updatedParticipants = session.participants.filter(
            (p: IParticipant) => (p.userId as mongoose.Types.ObjectId).toString() !== participantId
        );
        session.participants.splice(0, session.participants.length, ...updatedParticipants);
        session.markModified('participants'); // Explicitly mark as modified

        if (session.participants.length === initialParticipantCount) { // Check if length changed AFTER filter
            return res.status(404).json({ message: 'Participant not found in this session.' });
        }

        await session.save();

        res.status(200).json({ message: 'Participant removed successfully.', session });

    } catch (error: unknown) { // Standardize error variable
        console.error('Error removing participant:', error);
        if (error instanceof Error) {
            res.status(500).json({ message: 'Failed to remove participant.', error: error.message });
        } else {
            res.status(500).json({ message: 'Failed to remove participant.', error: 'An unknown error occurred.' });
        }
    }
});

// @route   DELETE /api/collaboration/:sessionId
// @desc    Delete a collaboration session (Owner or Super Admin only)
// @access  Private (Owner or Super Admin)
router.delete('/:sessionId', verifyToken, requireRole('superadmin'), async (req: Request<{ sessionId: string }>, res: Response) => {
    const authReq = req as AuthenticatedRequest;
    const { sessionId } = req.params;
    const userId = (authReq.user?._id as mongoose.Types.ObjectId).toString();

    if (!mongoose.Types.ObjectId.isValid(sessionId)) {
        return res.status(400).json({ message: 'Invalid session ID format.' });
    }

    try {
        const session = await CollaborationSession.findById(sessionId).exec();
        if (!session) {
            return res.status(404).json({ message: 'Session not found.' });
        }

        const isOwner = session.ownerId.toString() === userId;
        const isSuperAdmin = authReq.user?.role === 'superadmin';

        if (!isOwner && !isSuperAdmin) {
            return res.status(403).json({ message: 'Access Denied: Only the owner or a Super Admin can delete this session.' });
        }

        await CollaborationSession.findByIdAndDelete(sessionId).exec();
        res.status(200).json({ message: 'Collaboration session deleted successfully.' });

    } catch (error: unknown) { // Standardize error variable
        console.error('Error deleting collaboration session:', error);
        if (error instanceof Error) {
            res.status(500).json({ message: 'Failed to delete collaboration session.', error: error.message });
        } else {
            res.status(500).json({ message: 'Failed to delete collaboration session.', error: 'An unknown error occurred.' });
        }
    }
});


// @route   GET /api/collaboration/admin/all-sessions
// @desc    Get all sessions (Admin View)
// @access  Private (Admin or higher)
router.get('/admin/all-sessions', verifyToken, requireRole('admin'), async (req: Request, res: Response) => {
    try {
        // FIX: Explicitly cast to HydratedDocument for full type recognition
        const sessions: mongoose.HydratedDocument<ICollaborationSession>[] = await CollaborationSession.find()
            .populate('ownerId', 'name email')
            .populate('productIds', 'name')
            .exec();
        res.status(200).json(sessions);
    } catch (error: unknown) { // Standardize error variable
        console.error('Error fetching all sessions for admin:', error);
        if (error instanceof Error) {
            res.status(500).json({ message: 'Failed to fetch sessions.', error: error.message });
        } else {
            res.status(500).json({ message: 'Failed to fetch sessions.', error: 'An unknown error occurred.' });
        }
    }
});

export default router;