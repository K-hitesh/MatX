// D:\Building Materials\project\server\routes\roomMemory.ts

import express, { Request, Response, NextFunction, RequestHandler } from 'express';
import mongoose, { Types, Document, PopulatedDoc, HydratedDocument } from 'mongoose';

// --- Corrected import paths for ALL interfaces from custom.d.ts ---
// All interfaces are correctly imported as types from the consolidated custom.d.ts.
import type {
    AuthenticatedRequest,
    IAuthUser,
    IUser,
    IRoom,
    IProduct,
    IRoomMemory,
    ILayoutItem,
    IRoomDimensions,
    IRoomSession,
    IRoomShare,
} from '../types/custom.js';

// --- START IMPORTS for models (default exports) ---
// These are runtime imports for the Mongoose models themselves.
import Room from '../models/Room.js';
import Product from '../models/Product.js';
import RoomMemory from '../models/RoomMemory.js'; // Model for saved room layouts/memories
import RoomSession from '../models/RoomSession.js'; // Model for active room sessions
import RoomShare from '../models/RoomShare.js';   // Model for publicly shared room layouts
// --- END IMPORTS ---

const router = express.Router();

// Define interfaces for request bodies/params/query (local to this file)
interface GetMemoryParams {
    userId?: string;
    id?: string; // For memory ID in view/delete routes
}

interface SaveRoomMemoryRequestBody {
    userId: string;
    roomName: string;
    screenshot?: string;
    layoutItems: Array<{ // Client's layout items - should match ILayoutItem data for creation
        productId: string;
        modelUrl: string;
        position: number[];
        rotation: number;
        scale: number;
        variantId?: string;
        x?: number;
        y?: number;
        name?: string;
        image?: string;
        price?: number;
    }>;
    roomDimensions?: IRoomDimensions;
    roomType?: string;
}

interface LightweightSaveRequestBody {
    userId: string;
    productId: string;
    roomType: string;
    screenshot: string;
    timestamp?: Date;
}

interface RoomSessionParams {
    userId?: string; // For filtering sessions by user
    sessionId: string; // For specific session operations
}

interface CreateRoomSessionRequestBody {
    userId: string;
    roomId: string;
    sessionData?: any; // Flexible data structure for session state
}

interface UpdateRoomSessionRequestBody {
    sessionData?: any;
    status?: 'active' | 'completed' | 'expired';
}

// Utility to handle error responses consistently
const handleError = (res: Response, error: unknown, message: string, statusCode: number = 500) => {
    console.error(`${message}:`, error);
    if (error instanceof Error) {
        res.status(statusCode).json({ message, error: error.message });
    } else {
        res.status(statusCode).json({ message, error: 'An unknown error occurred.' });
    }
};


// ✅ Save new room memory layout to RoomMemory model (detailed layout)
router.post('/save', async (req: Request<{}, {}, SaveRoomMemoryRequestBody>, res: Response) => {
    try {
        const { userId, roomName, screenshot, layoutItems, roomDimensions, roomType } = req.body;

        if (!userId || !mongoose.Types.ObjectId.isValid(userId) || !layoutItems || !roomName || !screenshot || !roomType) {
            return res.status(400).json({ message: 'Missing userId, layoutItems, roomName, screenshot, or roomType, or invalid userId.' });
        }
        if (!Array.isArray(layoutItems) || layoutItems.some(item => !mongoose.Types.ObjectId.isValid(item.productId))) {
            return res.status(400).json({ message: 'Invalid layoutItems array provided.' });
        }

        const productIds = layoutItems.map(item => new Types.ObjectId(item.productId));
        const products = await Product.find({ _id: { $in: productIds } }).exec();
        const productMap = new Map<string, HydratedDocument<IProduct>>(products.map(p => [p._id.toString(), p as HydratedDocument<IProduct>]));

        const itemsToSave: ILayoutItem[] = (await Promise.all(layoutItems.map(async item => {
            const productData: HydratedDocument<IProduct> | undefined = productMap.get(item.productId.toString());
            if (!productData) {
                console.warn(`Product with ID ${item.productId} not found for room memory. Skipping item.`);
                return null;
            }
            return {
                _id: new Types.ObjectId(), // Assign a new ObjectId for the subdocument
                productId: productData._id,
                product: productData._id, // Store ObjectId for the product reference, not the whole document
                position: item.position,
                modelUrl: item.modelUrl || productData.arModel?.modelUrl || '',
                scale: item.scale,
                rotation: item.rotation,
                variantId: item.variantId,
                x: item.x,
                y: item.y,
                name: item.name || productData.name,
                image: item.image || productData.images[0]?.url,
                price: item.price || productData.price,
            } as ILayoutItem;
        }))).filter(Boolean) as ILayoutItem[];

        if (itemsToSave.length === 0 && layoutItems.length > 0) {
            return res.status(400).json({ message: 'No valid products found for room memory to save.' });
        }

        const newMemory: HydratedDocument<IRoomMemory> = await RoomMemory.create({
            userId: new Types.ObjectId(userId),
            roomName,
            screenshot,
            layoutItems: itemsToSave,
            roomDimensions: roomDimensions || { width: 0, height: 0, depth: 0 } as IRoomDimensions,
            roomType: roomType
        });

        res.status(201).json({ success: true, message: 'Memory saved', session: newMemory });
    } catch (error: unknown) {
        handleError(res, error, 'Failed to save session');
    }
});

// ✅ View memory layout by ID from RoomMemory
router.get('/view/:id', async (req: Request<GetMemoryParams>, res: Response) => {
    try {
        const memoryId = req.params.id;
        if (!memoryId || !mongoose.Types.ObjectId.isValid(memoryId)) {
            return res.status(400).json({ message: 'Invalid Memory ID format.' });
        }
        const memory: HydratedDocument<IRoomMemory> | null = await RoomMemory.findById(memoryId).populate('layoutItems.product').exec();
        if (!memory) return res.status(404).json({ message: 'Memory not found' });
        res.json(memory);
    } catch (error: unknown) {
        handleError(res, error, 'Failed to fetch memory');
    }
});

// ✅ View smart sorted layout (AI reorder by price)
router.get('/reorder/:id', async (req: Request<GetMemoryParams>, res: Response) => {
    try {
        const memoryId = req.params.id;
        if (!memoryId || !mongoose.Types.ObjectId.isValid(memoryId)) {
            return res.status(400).json({ message: 'Invalid Memory ID format.' });
        }
        const memory: HydratedDocument<IRoomMemory> | null = await RoomMemory.findById(memoryId).populate('layoutItems.product').exec();
        if (!memory) return res.status(404).json({ message: 'Memory not found' });

        const sortedItems = [...memory.layoutItems].sort((a: ILayoutItem, b: ILayoutItem) => {
            // Ensure 'product' is populated and then safely access 'price'
            const priceA = (a.product && typeof a.product !== 'string' ? (a.product as IProduct).price : 0) || 0;
            const priceB = (b.product && typeof b.product !== 'string' ? (b.product as IProduct).price : 0) || 0;
            return priceB - priceA;
        });

        res.json({ ...memory.toObject(), layoutItems: sortedItems });
    } catch (error: unknown) {
        handleError(res, error, 'Failed to reorder memory');
    }
});

// ✅ Get all RoomMemory entries for a user
router.get('/user/:userId', async (req: Request<GetMemoryParams>, res: Response) => {
    try {
        const { userId } = req.params;
        if (!userId || !mongoose.Types.ObjectId.isValid(userId)) {
            return res.status(400).json({ message: 'Invalid User ID format.' });
        }
        const memories: HydratedDocument<IRoomMemory>[] = await RoomMemory.find({ userId }).exec();
        res.json({ success: true, memories });
    } catch (error: unknown) {
        handleError(res, error, 'Failed to load user memories');
    }
});

// ✅ Delete a room memory by ID from RoomMemory
router.delete('/delete/:id', async (req: Request<GetMemoryParams>, res: Response) => {
    try {
        const memoryId = req.params.id;
        if (!memoryId || !mongoose.Types.ObjectId.isValid(memoryId)) {
            return res.status(400).json({ message: 'Invalid Memory ID format.' });
        }
        const deletedMemory: HydratedDocument<IRoomMemory> | null = await RoomMemory.findByIdAndDelete(memoryId).exec();
        if (!deletedMemory) {
            return res.status(404).json({ message: 'Room memory not found.' });
        }
        res.status(200).json({ success: true, message: 'Room memory deleted successfully.' });
    } catch (error: unknown) {
        handleError(res, error, 'Failed to delete room memory.');
    }
});


// ✅ LIGHTWEIGHT ROOM MEMORY SAVE & FETCH (product screenshot)
router.post('/simple-save', async (req: Request<{}, {}, LightweightSaveRequestBody>, res: Response) => {
    try {
        const { userId, productId, roomType, screenshot, timestamp } = req.body;
        if (!userId || !mongoose.Types.ObjectId.isValid(userId) || !productId || !mongoose.Types.ObjectId.isValid(productId) || !roomType || !screenshot) {
            return res.status(400).json({ message: 'Missing required fields or invalid IDs for lightweight memory save.' });
        }
        const memory: HydratedDocument<IRoomMemory> = await RoomMemory.create({
            userId: new Types.ObjectId(userId),
            productId: new Types.ObjectId(productId),
            roomType: roomType,
            screenshot,
            createdAt: timestamp || new Date(),
            layoutItems: [], // Lightweight save, so layoutItems is empty
        });
        res.status(201).json(memory);
    } catch (error: unknown) {
        handleError(res, error, 'Failed to save room memory');
    }
});

router.get('/simple/:userId', async (req: Request<GetMemoryParams>, res: Response) => {
    try {
        const { userId } = req.params;
        if (!userId || !mongoose.Types.ObjectId.isValid(userId)) {
            return res.status(400).json({ message: 'Invalid User ID format.' });
        }
        const memories: HydratedDocument<IRoomMemory>[] = await RoomMemory.find({ userId }).exec();
        res.json(memories);
    } catch (error: unknown) {
        handleError(res, error, 'Failed to fetch room tour data');
    }
});

// ===== ROOM SESSION ROUTES =====
// FIX: These routes are for RoomSession and are correctly using RoomSession model.
// Added explicit casting for _id to Types.ObjectId to resolve TS2322 errors
// where _id was inferred as 'unknown'.

router.post('/session/create', async (req: Request<{}, {}, CreateRoomSessionRequestBody>, res: Response) => {
    try {
        const { userId, roomId, sessionData } = req.body;
        if (!userId || !mongoose.Types.ObjectId.isValid(userId) || !roomId || !mongoose.Types.ObjectId.isValid(roomId)) {
            return res.status(400).json({ message: 'userId and roomId are required and must be valid ObjectIds.' });
        }

        const newSession: HydratedDocument<IRoomSession> = await RoomSession.create({
            user: new Types.ObjectId(userId),
            room: new Types.ObjectId(roomId),
            sessionData: sessionData || {},
            status: 'active',
        });
        // Explicitly cast _id to Types.ObjectId if needed for further operations,
        // though the HydratedDocument type should handle it.
        // newSession._id = newSession._id as Types.ObjectId; // Example if direct assignment was problematic

        res.status(201).json({ success: true, session: newSession });
    } catch (error: unknown) {
        handleError(res, error, 'Failed to create room session');
    }
});

router.get('/sessions/user/:userId', async (req: Request<RoomSessionParams>, res: Response) => {
    try {
        const { userId } = req.params;
        if (!userId || !mongoose.Types.ObjectId.isValid(userId)) {
            return res.status(400).json({ message: 'Invalid user ID format.' });
        }
        const sessions: HydratedDocument<IRoomSession>[] = await RoomSession.find({ user: userId }).populate('room').sort({ updatedAt: -1 }).exec();
        // If errors persist, you might need to iterate and cast:
        // sessions.forEach(s => s._id = s._id as Types.ObjectId);
        res.json({ success: true, sessions });
    } catch (error: unknown) {
        handleError(res, error, 'Failed to get user sessions');
    }
});

router.get('/session/:sessionId', async (req: Request<RoomSessionParams>, res: Response) => {
    try {
        const { sessionId } = req.params;
        if (!sessionId || !mongoose.Types.ObjectId.isValid(sessionId)) {
            return res.status(400).json({ message: 'Invalid session ID format.' });
        }
        const session: HydratedDocument<IRoomSession> | null = await RoomSession.findById(sessionId).populate('user room').exec();
        if (!session) return res.status(404).json({ message: 'Session not found' });
        // session._id = session._id as Types.ObjectId; // Example if direct assignment was problematic
        res.json({ success: true, session });
    } catch (error: unknown) {
        handleError(res, error, 'Failed to get session');
    }
});

router.patch('/session/:sessionId', async (req: Request<RoomSessionParams, {}, UpdateRoomSessionRequestBody>, res: Response) => {
    try {
        const { sessionId } = req.params;
        if (!sessionId || !mongoose.Types.ObjectId.isValid(sessionId)) {
            return res.status(400).json({ message: 'Invalid session ID format.' });
        }
        const updateData: { sessionData?: any; status?: string; updatedAt: Date } = { updatedAt: new Date() };
        if (req.body.sessionData) updateData.sessionData = req.body.sessionData;
        if (req.body.status) updateData.status = req.body.status;

        const updatedSession: HydratedDocument<IRoomSession> | null = await RoomSession.findByIdAndUpdate(sessionId, updateData, { new: true }).exec();
        if (!updatedSession) return res.status(404).json({ message: 'Session not found' });
        // updatedSession._id = updatedSession._id as Types.ObjectId; // Example if direct assignment was problematic
        res.json({ success: true, session: updatedSession });
    }
    catch (error: unknown) {
        handleError(res, error, 'Failed to update session');
    }
});

router.delete('/session/:sessionId', async (req: Request<RoomSessionParams>, res: Response) => {
    try {
        const { sessionId } = req.params;
        if (!sessionId || !mongoose.Types.ObjectId.isValid(sessionId)) {
            return res.status(400).json({ message: 'Invalid session ID format.' });
        }
        const deletedSession: HydratedDocument<IRoomSession> | null = await RoomSession.findByIdAndDelete(sessionId).exec();
        if (!deletedSession) return res.status(404).json({ message: 'Session not found' });
        res.json({ success: true, message: 'Session deleted' });
    } catch (error: unknown) {
        handleError(res, error, 'Failed to delete session');
    }
});

export default router;
