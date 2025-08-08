// D:\Building Materials\project\server\routes\room.ts

import express, { Request, Response, NextFunction, RequestHandler } from 'express';
import mongoose, { Types, Document, PopulatedDoc, HydratedDocument } from 'mongoose';

import * as uuid from 'uuid';
const uuidv4 = uuid.v4;

// --- FIX: Corrected import paths for ALL interfaces from custom.d.ts ---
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
} from '../types/custom.js'; // All interfaces now from custom.d.ts

// --- START IMPORTS for models (default exports) ---
import Room from '../models/Room.js';
import Product from '../models/Product.js';
import RoomMemory from '../models/RoomMemory.js';
import RoomSession from '../models/RoomSession.js';
import RoomShare from '../models/RoomShare.js';
// --- END IMPORTS ---

const router = express.Router();

// Define interfaces for request bodies/params/query (local to this file)
interface GetRoomProductsParams {
    id: string; // Room ID
}

interface ShareRoomLayoutRequestBody {
    roomType: string;
    screenshot: string;
    products: Array<{ // Products array sent from client - matches ILayoutItem data for creation
        productId: string;
        position: number[];
        modelUrl: string;
        scale: number;
        rotation: number;
        variantId?: string;
        x?: number;
        y?: number;
        name?: string;
        image?: string;
        price?: number;
    }>;
    userId?: string;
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

interface LoadLastLayoutParams {
    userId: string;
}

interface GetMemoryParams {
    userId?: string;
    id?: string; // For memory ID in view/delete routes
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

interface RoomSessionParams {
    userId?: string;
    sessionId: string;
}

interface GetSharedRoomLayoutParams {
    shareId: string;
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

// ✅ Get all rooms (list view)
router.get('/', async (req: Request, res: Response) => {
    try {
        const rooms: HydratedDocument<IRoom>[] = await Room.find().select('name image tags supportsAR').exec();
        res.json(rooms);
    } catch (error: unknown) {
        handleError(res, error, 'Failed to load rooms');
    }
});

// ✅ Get room details by slug
router.get('/:slug', async (req: Request<{ slug: string }>, res: Response) => {
    try {
        const slug = req.params.slug.toLowerCase();
        const room: HydratedDocument<IRoom> | null = await Room.findOne({ name: new RegExp(`^${slug}$`, 'i') })
            .populate('featuredProducts')
            .exec();
        if (!room) return res.status(404).json({ message: 'Room not found' });
        res.json(room);
    } catch (error: unknown) {
        handleError(res, error, 'Failed to load room');
    }
});

// ✅ Get products for a room by ID (tags → type match)
router.get('/:id/products', async (req: Request<GetRoomProductsParams>, res: Response) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(400).json({ message: 'Invalid Room ID format.' });
        }
        const room: HydratedDocument<IRoom> | null = await Room.findById(req.params.id).exec();
        if (!room) return res.status(404).json({ message: 'Room not found' });

        const roomTags: string[] = room.tags.map(tag => tag.toString());

        const products: HydratedDocument<IProduct>[] = await Product.find({
            type: { $in: roomTags },
            isActive: true,
        }).exec();

        res.json(products);
    } catch (error: unknown) {
        handleError(res, error, 'Error fetching products for room');
    }
});

// ✅ Get all AR-enabled rooms
router.get('/ar/enabled', async (req: Request, res: Response) => {
    try {
        const rooms: HydratedDocument<IRoom>[] = await Room.find({ supportsAR: true }).exec();
        res.json(rooms);
    } catch (error: unknown) {
        handleError(res, error, 'Failed to load AR rooms');
    }
});

// ✅ Share a room layout (publicly)
router.post('/share', async (req: Request<{}, {}, ShareRoomLayoutRequestBody>, res: Response) => {
    try {
        const { roomType, screenshot, products, userId } = req.body;

        const shareCode = uuidv4().slice(0, 10);

        if (!roomType || !screenshot || !products) {
            return res.status(400).json({ message: 'Missing roomType, screenshot, or products for sharing.' });
        }
        if (!Array.isArray(products) || products.some(p => !mongoose.Types.ObjectId.isValid(p.productId))) {
            return res.status(400).json({ message: 'Invalid products array provided.' });
        }
        if (userId && !mongoose.Types.ObjectId.isValid(userId)) {
            return res.status(400).json({ message: 'Invalid userId format for sharing.' });
        }

        const layoutItemsToShare: ILayoutItem[] = (await Promise.all(products.map(async p => {
            const productData: HydratedDocument<IProduct> | null = await Product.findById(p.productId).exec();
            if (!productData) {
                console.warn(`Product with ID ${p.productId} not found for sharing. Skipping item.`);
                return null;
            }

            // FIX: Correctly assign product reference as ObjectId, and cast the object literal to ILayoutItem
            return {
                _id: new Types.ObjectId(),
                productId: productData._id, // Assign the ObjectId here
                product: productData._id, // Store ObjectId for the product reference, not the whole document
                position: p.position,
                modelUrl: p.modelUrl || productData.arModel?.modelUrl || '',
                scale: p.scale,
                rotation: p.rotation,
                variantId: p.variantId,
                x: p.x,
                y: p.y,
                name: p.name || productData.name,
                image: p.image || productData.images[0]?.url,
                price: p.price || productData.price,
            } as ILayoutItem;
        }))).filter(Boolean) as ILayoutItem[]; // Filter out any nulls if products were skipped

        if (layoutItemsToShare.length === 0 && products.length > 0) {
            return res.status(400).json({ message: 'No valid products found to share.' });
        }

        const newRoomShare: HydratedDocument<IRoomShare> = await RoomShare.create({
            shareCode,
            roomType,
            screenshot,
            layout: layoutItemsToShare,
            userId: userId ? new Types.ObjectId(userId) : undefined,
        });

        res.status(201).json({ success: true, shareId: newRoomShare.shareCode });
    } catch (error: unknown) {
        handleError(res, error, 'Failed to share room layout');
    }
});

// ✅ Get shared room layout by shareId
router.get('/shared/:shareId', async (req: Request<GetSharedRoomLayoutParams>, res: Response) => {
    try {
        const { shareId } = req.params;

        if (!shareId) {
            return res.status(400).json({ message: 'Share ID is required.' });
        }

        const roomShare: HydratedDocument<IRoomShare> | null = await RoomShare.findOne({ shareCode: shareId }) // Changed 'shareId' to 'shareCode' to match schema
            .populate('layout.product')
            .populate('userId', 'name')
            .exec();

        if (!roomShare) {
            return res.status(404).json({ message: 'Shared room layout not found or expired.' });
        }

        res.json({
            roomType: roomShare.roomType,
            screenshot: roomShare.screenshot,
            layout: roomShare.layout,
            sharedBy: roomShare.userId && typeof roomShare.userId !== 'string' && 'name' in roomShare.userId
                ? (roomShare.userId as IUser).name
                : 'Unknown User',
        });

    } catch (error: unknown) {
        handleError(res, error, 'Failed to retrieve shared room layout');
    }
});

// ✅ Save layout with userId (old memory - share based) - This route seems to duplicate /share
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
            // FIX: Correctly assign product reference as ObjectId, and cast the object literal to ILayoutItem
            return {
                _id: new Types.ObjectId(),
                productId: productData._id,
                product: productData._id, // Store ObjectId for the product reference
                x: item.x,
                y: item.y,
                scale: item.scale,
                rotation: item.rotation,
                modelUrl: item.modelUrl || productData.arModel?.modelUrl || '',
                position: item.position,
                variantId: item.variantId,
                name: item.name || productData.name,
                image: item.image || productData.images[0]?.url,
                price: item.price || productData.price,
            } as ILayoutItem;
        }))).filter(Boolean) as ILayoutItem[]; // Filter out any nulls if products were skipped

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


// ✅ Load last saved layout for user (from RoomShare)
router.get('/last/:userId', async (req: Request<LoadLastLayoutParams>, res: Response) => {
    try {
        const { userId } = req.params;
        if (!userId || !mongoose.Types.ObjectId.isValid(userId)) {
            return res.status(400).json({ message: 'Invalid User ID format.' });
        }
        const last: HydratedDocument<IRoomShare> | null = await RoomShare.findOne({ userId: new Types.ObjectId(userId) })
            .sort({ createdAt: -1 })
            .populate('layout.product')
            .exec();

        if (!last) return res.status(404).json({ message: 'No saved layout found' });

        res.json({
            layout: last.layout,
            roomType: last.roomType,
            screenshot: last.screenshot,
            sharedBy: last.userId && typeof last.userId !== 'string' && 'name' in last.userId
                ? (last.userId as IUser).name
                : 'Unknown User',
        });
    } catch (error: unknown) {
        handleError(res, error, 'Failed to load layout');
    }
});

// ✅ Get all saved layouts (old memory style from RoomShare)
router.get('/memory/:userId', async (req: Request<GetMemoryParams>, res: Response) => {
    try {
        const { userId } = req.params;
        if (!userId || !mongoose.Types.ObjectId.isValid(userId)) {
            return res.status(400).json({ message: 'Invalid User ID format.' });
        }
        const memories: HydratedDocument<IRoomMemory>[] = await RoomMemory.find({ userId }).exec(); // FIX: Correctly typed as IRoomMemory
        res.json({ success: true, memories });
    } catch (error: unknown) {
        handleError(res, error, 'Failed to load memories');
    }
});

// ✅ Delete a saved memory by ID from RoomShare
router.delete('/memory/delete/:id', async (req: Request<GetMemoryParams>, res: Response) => {
    try {
        const memoryId = req.params.id;
        if (!memoryId || !mongoose.Types.ObjectId.isValid(memoryId)) {
            return res.status(400).json({ message: 'Invalid Memory ID format.' });
        }
        const deleted: HydratedDocument<IRoomShare> | null = await RoomShare.findByIdAndDelete(memoryId).exec();
        if (!deleted) return res.status(404).json({ message: 'Memory not found' });
        res.json({ success: true });
    } catch (error: unknown) {
        handleError(res, error, 'Failed to delete memory');
    }
});


// ✅ LIGHTWEIGHT ROOM MEMORY SAVE & FETCH (product screenshot)
router.post('/memory/simple-save', async (req: Request<{}, {}, { userId: string; productId: string; roomType: string; screenshot: string; timestamp?: Date }>, res: Response) => {
    try {
        const { userId, productId, roomType, screenshot, timestamp } = req.body;
        if (!userId || !mongoose.Types.ObjectId.isValid(userId) || !productId || !mongoose.Types.ObjectId.isValid(productId) || !roomType || !screenshot) {
            return res.status(400).json({ message: 'Missing required fields or invalid IDs for lightweight memory save.' });
        }
        const memory: HydratedDocument<IRoomMemory> = await RoomMemory.create({ // FIX: Correctly typed as IRoomMemory
            userId: new Types.ObjectId(userId),
            productId: new Types.ObjectId(productId),
            roomType: roomType,
            screenshot,
            createdAt: timestamp || new Date(),
            layoutItems: [],
        });
        res.status(201).json(memory);
    } catch (error: unknown) {
        handleError(res, error, 'Failed to save room memory');
    }
});

router.get('/memory/simple/:userId', async (req: Request<GetMemoryParams>, res: Response) => {
    try {
        const { userId } = req.params;
        if (!userId || !mongoose.Types.ObjectId.isValid(userId)) {
            return res.status(400).json({ message: 'Invalid User ID format.' });
        }
        const memories: HydratedDocument<IRoomMemory>[] = await RoomMemory.find({ userId }).exec(); // FIX: Correctly typed as IRoomMemory
        res.json(memories);
    } catch (error: unknown) {
        handleError(res, error, 'Failed to fetch room tour data');
    }
});

// ===== ROOM SESSION ROUTES =====
router.post('/session/create', async (req: Request<{}, {}, CreateRoomSessionRequestBody>, res: Response) => {
    try {
        const { userId, roomId, sessionData } = req.body;
        if (!userId || !mongoose.Types.ObjectId.isValid(userId) || !roomId || !mongoose.Types.ObjectId.isValid(roomId)) {
            return res.status(400).json({ message: 'userId and roomId are required and must be valid ObjectIds.' });
        }

        const newSession: HydratedDocument<IRoomSession> = await RoomSession.create({ // FIX: Correctly typed as IRoomSession
            user: new Types.ObjectId(userId),
            room: new Types.ObjectId(roomId),
            sessionData: sessionData || {},
            status: 'active',
        });
        // Explicitly cast _id to Types.ObjectId to resolve TS2322 error
        newSession._id = newSession._id as Types.ObjectId;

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
        const sessions: HydratedDocument<IRoomSession>[] = await RoomSession.find({ user: userId }).populate('room').sort({ updatedAt: -1 }).exec(); // FIX: Correctly typed as IRoomSession
        // Explicitly cast _id for each session to Types.ObjectId if errors persist
        sessions.forEach(s => s._id = s._id as Types.ObjectId);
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
        const session: HydratedDocument<IRoomSession> | null = await RoomSession.findById(sessionId).populate('user room').exec(); // FIX: Correctly typed as IRoomSession
        if (!session) return res.status(404).json({ message: 'Session not found' });
        // Explicitly cast _id to Types.ObjectId if errors persist
        session._id = session._id as Types.ObjectId;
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

        const updatedSession: HydratedDocument<IRoomSession> | null = await RoomSession.findByIdAndUpdate(sessionId, updateData, { new: true }).exec(); // FIX: Correctly typed as IRoomSession
        if (!updatedSession) return res.status(404).json({ message: 'Session not found' });
        // Explicitly cast _id to Types.ObjectId if errors persist
        updatedSession._id = updatedSession._id as Types.ObjectId;
        res.json({ success: true, session: updatedSession });
    } catch (error: unknown) {
        handleError(res, error, 'Failed to update session');
    }
});

router.delete('/session/:sessionId', async (req: Request<RoomSessionParams>, res: Response) => {
    try {
        const { sessionId } = req.params;
        if (!sessionId || !mongoose.Types.ObjectId.isValid(sessionId)) {
            return res.status(400).json({ message: 'Invalid session ID format.' });
        }
        const deletedSession: HydratedDocument<IRoomSession> | null = await RoomSession.findByIdAndDelete(sessionId).exec(); // FIX: Correctly typed as IRoomSession
        if (!deletedSession) return res.status(404).json({ message: 'Session not found' });
        res.json({ success: true, message: 'Session deleted' });
    } catch (error: unknown) {
        handleError(res, error, 'Failed to delete session');
    }
});

export default router;
