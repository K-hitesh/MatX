// controllers/roomSessionController.ts
import { Request, Response } from 'express';
import mongoose, { Types, HydratedDocument } from 'mongoose'; // Import Types and HydratedDocument

// --- FIX: Import IRoomSession from custom.d.ts (single source of truth for interfaces) ---
import type { IRoomSession } from '../types/custom.js';
// --- END FIX ---

import RoomSession from '../models/RoomSession.js'; // Import RoomSession model

// Define interfaces for request bodies if they are complex and you want strong typing
interface CreateSessionRequestBody {
    user: string; // Assuming user is an ObjectId string or similar
    room: string; // Assuming room is an ObjectId string or similar
    sessionData?: any; // Define a more specific type if known
    status?: string; // Define a union type if known, e.g., 'active' | 'inactive'
}

interface UpdateSessionRequestBody {
    sessionData?: any; // Define a more specific type if known
    status?: string; // Define a union type if known
    // Add any other updatable fields
}

// Create new session
export const createSession = async (req: Request<{}, {}, CreateSessionRequestBody>, res: Response) => {
    try {
        const { user, room, sessionData, status } = req.body;
        if (!user || !room) {
            return res.status(400).json({ message: 'Missing user or room' });
        }
        if (!mongoose.Types.ObjectId.isValid(user) || !mongoose.Types.ObjectId.isValid(room)) {
            return res.status(400).json({ message: 'Invalid user or room ID format.' });
        }

        // Create a new session document, explicitly type it as HydratedDocument<IRoomSession>
        const session: HydratedDocument<IRoomSession> = new RoomSession({
            user: new Types.ObjectId(user),
            room: new Types.ObjectId(room),
            sessionData,
            status
        });
        await session.save();

        res.status(201).json({ success: true, session });
    } catch (err: unknown) {
        console.error('Create session error:', err);
        if (err instanceof Error) {
            res.status(500).json({ message: 'Failed to create session', error: err.message });
        } else {
            res.status(500).json({ message: 'Failed to create session', error: 'An unknown error occurred.' });
        }
    }
};

// Get all sessions by user
export const getSessionsByUser = async (req: Request<{ userId: string }>, res: Response) => {
    try {
        const userId = req.params.userId;
        if (!mongoose.Types.ObjectId.isValid(userId)) {
            return res.status(400).json({ message: 'Invalid user ID format.' });
        }
        // Find sessions and sort them. Type the result with HydratedDocument<IRoomSession>[]
        const sessions: HydratedDocument<IRoomSession>[] = await RoomSession.find({ user: new Types.ObjectId(userId) })
            .sort({ updatedAt: -1 })
            .exec();
        res.json({ success: true, sessions });
    } catch (err: unknown) {
        console.error('Get sessions error:', err);
        if (err instanceof Error) {
            res.status(500).json({ message: 'Failed to get sessions', error: err.message });
        } else {
            res.status(500).json({ message: 'Failed to get sessions', error: 'An unknown error occurred.' });
        }
    }
};

// Update session by ID
export const updateSession = async (req: Request<{ id: string }, {}, UpdateSessionRequestBody>, res: Response) => {
    try {
        const sessionId = req.params.id;
        const updates = req.body;
        if (!mongoose.Types.ObjectId.isValid(sessionId)) {
            return res.status(400).json({ message: 'Invalid session ID format.' });
        }

        // Find and update session. Type the result with HydratedDocument<IRoomSession>
        const updatedSession: HydratedDocument<IRoomSession> | null = await RoomSession.findByIdAndUpdate(sessionId, updates, { new: true }).exec();
        if (!updatedSession) {
            return res.status(404).json({ message: 'Session not found' });
        }

        res.json({ success: true, updatedSession });
    } catch (err: unknown) {
        console.error('Update session error:', err);
        if (err instanceof Error) {
            res.status(500).json({ message: 'Failed to update session', error: err.message });
        } else {
            res.status(500).json({ message: 'Failed to update session', error: 'An unknown error occurred.' });
        }
    }
};

// Delete session by ID
export const deleteSession = async (req: Request<{ id: string }>, res: Response) => {
    try {
        const sessionId = req.params.id;
        if (!mongoose.Types.ObjectId.isValid(sessionId)) {
            return res.status(400).json({ message: 'Invalid session ID format.' });
        }
        // Find and delete session. Type the result with HydratedDocument<IRoomSession>
        const deleted: HydratedDocument<IRoomSession> | null = await RoomSession.findByIdAndDelete(sessionId).exec();
        if (!deleted) {
            return res.status(404).json({ message: 'Session not found' });
        }

        res.json({ success: true, message: 'Session deleted' });
    } catch (err: unknown) {
        console.error('Delete session error:', err);
        if (err instanceof Error) {
            res.status(500).json({ message: 'Failed to delete session', error: err.message });
        } else {
            res.status(500).json({ message: 'Failed to delete session', error: 'An unknown error occurred.' });
        }
    }
};
