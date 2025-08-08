// D:\Building Materials\project\server\routes\roomCommentRoutes.ts

import express, { Request, Response, NextFunction, RequestHandler } from 'express';
import mongoose, { Types, HydratedDocument, PopulatedDoc } from 'mongoose'; // Import Types and HydratedDocument

// --- CRITICAL FIX: Import ALL interfaces from custom.d.ts ---
// This ensures a single source of truth for your types and resolves TS2614 and TS2307 errors.
import type {
    AuthenticatedRequest,
    IUser,
    IRoomMemory,
    IRoomComment // Assuming IRoomComment is now defined in custom.d.ts
} from '../types/custom.js';

// --- START IMPORTS for models (default exports) ---
// These are runtime imports for the Mongoose models themselves.
import RoomComment from '../models/RoomComment.js';
import RoomMemory from '../models/RoomMemory.js';
// Assuming User model is also correctly exported as default
import User from '../models/User.js'; // Import User model for population, if not already imported
// --- END IMPORTS ---

// Assuming authMiddleware is correctly typed and exported
import { customerAuthMiddleware } from '../middleware/authMiddleware.js';

const router = express.Router();

// Define interface for Add Comment request body
interface AddCommentRequestBody {
    roomMemoryId: string; // ObjectId string
    comment: string;
}

// @route   POST /api/room-comments
// @desc    Add a new comment to a room memory
// @access  Private (customerAuthMiddleware)
const addCommentHandler: RequestHandler = async (req: Request, res: Response) => {
    // CRITICAL: Assert req type here to ensure req.user is available
    const authReq = req as AuthenticatedRequest;
    const { roomMemoryId, comment } = authReq.body as AddCommentRequestBody;
    const userId = authReq.user?._id; // Use _id from IAuthUser, which is Types.ObjectId

    if (!userId) {
        return res.status(401).json({ message: 'User not authenticated.' });
    }
    if (!mongoose.Types.ObjectId.isValid(roomMemoryId)) {
        return res.status(400).json({ message: 'Invalid room memory ID format.' });
    }
    if (!comment) {
        return res.status(400).json({ message: 'Comment text is required.' });
    }

    try {
        // Use HydratedDocument for RoomMemory fetch result
        const roomMemory: HydratedDocument<IRoomMemory> | null = await RoomMemory.findById(roomMemoryId).exec();
        if (!roomMemory) {
            return res.status(404).json({ message: 'Room memory not found.' });
        }

        const newComment: HydratedDocument<IRoomComment> = new RoomComment({
            roomMemoryId: new mongoose.Types.ObjectId(roomMemoryId),
            userId: new mongoose.Types.ObjectId(userId), // Ensure userId is ObjectId
            comment,
        });

        await newComment.save();
        // Populate userId with name and email, and ensure type is HydratedDocument<IRoomComment>
        const populatedComment: HydratedDocument<IRoomComment> | null = await RoomComment.findById(newComment._id)
            .populate('userId', 'name email')
            .exec();

        res.status(201).json(populatedComment);
    } catch (error: unknown) {
        console.error('Error adding room comment:', error);
        if (error instanceof Error) {
            res.status(500).json({ message: 'Failed to add comment.', error: error.message });
        } else {
            res.status(500).json({ message: 'Failed to add comment.', error: 'An unknown error occurred.' });
        }
    }
};
router.post('/', customerAuthMiddleware, addCommentHandler);

// @route   GET /api/room-comments/:roomMemoryId
// @desc    Get all comments for a specific room memory
// @access  Public (accessible for shared links)
const getCommentsHandler: RequestHandler = async (req: Request, res: Response) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.roomMemoryId)) {
            return res.status(400).json({ message: 'Invalid room memory ID format.' });
        }
        // Use HydratedDocument for comments fetch result
        const comments: HydratedDocument<IRoomComment>[] = await RoomComment.find({ roomMemoryId: req.params.roomMemoryId })
            .populate('userId', 'name email')
            .sort({ createdAt: 1 })
            .exec();

        res.json(comments);
    } catch (error: unknown) {
        console.error('Error fetching room comments:', error);
        if (error instanceof Error) {
            res.status(500).json({ message: 'Failed to fetch comments.', error: error.message });
        } else {
            res.status(500).json({ message: 'Failed to fetch comments.', error: 'An unknown error occurred.' });
        }
    }
};
router.get('/:roomMemoryId', getCommentsHandler);

// @route   DELETE /api/room-comments/:commentId
// @desc    Delete a specific comment
// @access  Private (customerAuthMiddleware) - Only owner of comment can delete
const deleteCommentHandler: RequestHandler = async (req: Request, res: Response) => {
    const authReq = req as AuthenticatedRequest; // CRITICAL: Assert req type here
    try {
        if (!mongoose.Types.ObjectId.isValid(authReq.params.commentId)) {
            return res.status(400).json({ message: 'Invalid comment ID format.' });
        }
        const userId = authReq.user?._id; // Use _id from IAuthUser
        if (!userId) {
            return res.status(401).json({ message: 'User not authenticated.' });
        }

        // Use HydratedDocument for comment fetch result
        const comment: HydratedDocument<IRoomComment> | null = await RoomComment.findById(authReq.params.commentId).exec();

        if (!comment) {
            return res.status(404).json({ message: 'Comment not found.' });
        }

        // Ensure comment.userId is compared as a string or ObjectId
        if (comment.userId.toString() !== userId.toString()) { // Compare ObjectIds as strings
            return res.status(403).json({ message: 'Unauthorized: You can only delete your own comments.' });
        }

        await RoomComment.deleteOne({ _id: authReq.params.commentId }).exec();
        res.json({ message: 'Comment deleted successfully.' });
    } catch (error: unknown) {
        console.error('Error deleting room comment:', error);
        if (error instanceof Error) {
            res.status(500).json({ message: 'Failed to delete comment.', error: error.message });
        } else {
            res.status(500).json({ message: 'Failed to delete comment.', error: 'An unknown error occurred.' });
        }
    }
};
router.delete('/:commentId', customerAuthMiddleware, deleteCommentHandler);

export default router;
