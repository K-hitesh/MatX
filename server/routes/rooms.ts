// D:\Building Materials\project\server\routes\rooms.ts

import express, { Request, Response } from 'express';
import mongoose, { Document, Types, HydratedDocument, PopulatedDoc } from 'mongoose'; // Import HydratedDocument

// --- CRITICAL FIX: Use dynamic import for uuid for full ESM compatibility ---
// This pattern handles cases where static imports for CommonJS modules
// do not behave as expected in Node.js ESM environments.
let uuidv4: (options?: any) => string; // Declare uuidv4 with its expected type (a function that returns string)

// Use an Immediately Invoked Async Function Expression (IIAFE) to dynamically import 'uuid'.
// This ensures 'uuidv4' is assigned before any route handlers that might use it are invoked.
(async () => {
    try {
        const uuidModule = await import('uuid');
        uuidv4 = uuidModule.v4;
    } catch (error) {
        console.error("Failed to dynamically import 'uuid':", error);
        // In a production app, you might want a more robust error handling or exit strategy here
        // e.g., process.exit(1); if uuid is critical for server startup.
    }
})();
// --- END CRITICAL FIX ---

// --- START IMPORTS for models (default exports) ---
// These are runtime imports for the Mongoose models themselves.
import Room from '../models/Room.js';
import Product from '../models/Product.js';
import RoomMemory from '../models/RoomMemory.js';
import RoomSession from '../models/RoomSession.js';
import RoomShare from '../models/RoomShare.js';
// Assuming User model is also correctly exported as default
import User from '../models/User.js';
// --- END IMPORTS ---

// --- CRITICAL FIX: Corrected import paths for ALL interfaces from custom.d.ts ---
// All interfaces are now imported as types from the consolidated custom.d.ts.
// Removed redundant import from custom-express.d.js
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

const router = express.Router();

// Define interfaces for request bodies/params/query
interface GetRoomProductsParams {
    id: string; // Room ID
}

// Interface for product items within request bodies (to avoid implicit any)
// This matches the common structure of items in ShareRoomLayoutRequestBody and SaveRoomMemoryRequestBody
interface ProductRequestBodyItem {
    productId: string; // Client sends product ID
    position: number[];
    modelUrl: string;
    scale: number;
    rotation: number; // Corrected to single number based on common usage (e.g., index * 15)
    variantId?: string;
    x?: number;
    y?: number;
    name?: string;
    image?: string;
    price?: number;
}

// Interface for sharing a room layout (used by /share route)
interface ShareRoomLayoutRequestBody {
    roomType: string;
    screenshot: string; // Base64 or URL
    products: ProductRequestBodyItem[]; // Use the new interface here
    userId?: string; // Optional: if user is authenticated and sharing their own layout
}

// Interface for saving a detailed room memory (used by /memory/save route)
interface SaveRoomMemoryRequestBody {
    userId: string;
    roomName: string; // Name for this saved memory (e.g., "My Living Room Design 1")
    screenshot?: string;
    layoutItems: ProductRequestBodyItem[]; // Use the new interface here
    roomDimensions?: IRoomDimensions;
    roomType?: string;
}

interface LoadLastLayoutParams {
    userId: string;
}

interface GetMemoryParams {
    userId?: string;
    id?: string;
}

interface CreateRoomSessionRequestBody {
    userId: string;
    roomId: string;
    sessionData?: any;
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

interface GetSessionHistoryParams {
    userId: string;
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
    } catch (err: unknown) {
        handleError(res, err, 'Failed to load rooms');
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
    } catch (err: unknown) {
        handleError(res, err, 'Failed to load room');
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
    } catch (err: unknown) {
        handleError(res, err, 'Error fetching products for room');
    }
});

// ✅ Get all AR-enabled rooms
router.get('/ar/enabled', async (req: Request, res: Response) => {
    try {
        const rooms: HydratedDocument<IRoom>[] = await Room.find({ supportsAR: true }).exec();
        res.json(rooms);
    } catch (err: unknown) {
        handleError(res, err, 'Failed to load AR rooms');
    }
});

// ✅ AI reorder layout memory
router.get('/memory/reorder/:id', async (req: Request<{ id: string }>, res: Response) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(400).json({ message: 'Invalid Room Memory ID format.' });
        }
        // Fix: Cast memory to ensure .toObject() method is recognized
        const memory: HydratedDocument<IRoomMemory> | null = await RoomMemory.findById(req.params.id).populate('layoutItems.product').exec();
        if (!memory) return res.status(404).json({ message: 'Memory not found' });

        // Explicitly cast to Document if IRoomMemory doesn't already extend it in its definition
        // (IRoomMemory should extend mongoose.Document as per custom.d.ts, so this cast might be redundant but harmless)
        const memoryDoc = memory as HydratedDocument<IRoomMemory>;

        const layoutItems = memoryDoc.layoutItems.map((item: ILayoutItem, index: number) => {
            const productData = item.product && typeof item.product !== 'string' ? item.product as HydratedDocument<IProduct> : null;

            return {
                product: {
                    _id: productData?._id,
                    name: productData?.name || item.name,
                    image: productData?.images?.[0]?.url || '/no-image.png',
                    price: productData?.price || 0,
                    isArEnabled: productData?.isArEnabled || false,
                },
                x: 120 + index * 100,
                y: 200 + index * 70,
                scale: 1,
                rotation: index * 15,
            };
        });

        // FIX: Added explicit types for 'a' and 'b' parameters in sort function
        layoutItems.sort((a: { product: { isArEnabled: boolean; price: number; }; }, b: { product: { isArEnabled: boolean; price: number; }; }) => {
            const scoreA = (a.product.isArEnabled ? 1 : 0) * 100 + (a.product.price || 0);
            const scoreB = (b.product.isArEnabled ? 1 : 0) * 100 + (b.product.price || 0);
            return scoreB - scoreA;
        });

        res.json({ ...memoryDoc.toObject(), layoutItems: layoutItems });
    }
    catch (error: unknown) {
        handleError(res, error, 'Failed to reorder layout');
    }
});

// ✅ Get session history for a user
router.get('/session/:userId', async (req: Request<GetSessionHistoryParams>, res: Response) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.userId)) {
            return res.status(400).json({ message: 'Invalid User ID format.' });
        }
        const sessions: HydratedDocument<IRoomSession>[] = await RoomSession.find({ user: req.params.userId })
            .sort({ createdAt: -1 })
            .limit(20)
            .exec();
        // Explicitly cast _id for each session to Types.ObjectId to resolve TS2322 errors
        sessions.forEach(s => s._id = s._id as Types.ObjectId);
        res.json({ success: true, sessions });
    } catch (error: unknown) {
        handleError(res, error, 'Failed to fetch sessions');
    }
});

// ✅ Share a room layout
router.post('/share', async (req: Request<{}, {}, ShareRoomLayoutRequestBody>, res: Response) => {
    try {
        const { roomType, screenshot, products, userId } = req.body;

        // Ensure uuidv4 is assigned before calling it
        if (typeof uuidv4 !== 'function') {
            throw new Error("UUID generator not initialized. Try restarting the server.");
        }
        const shareCode = uuidv4().slice(0, 10); // Use uuidv4 here

        if (!roomType || !screenshot || !products) {
            return res.status(400).json({ message: 'Missing roomType, screenshot, or products for sharing.' });
        }
        if (!Array.isArray(products) || products.some(p => !mongoose.Types.ObjectId.isValid(p.productId))) {
            return res.status(400).json({ message: 'Invalid products array provided.' });
        }
        if (userId !== undefined && userId !== null && !mongoose.Types.ObjectId.isValid(userId)) {
            return res.status(400).json({ message: 'Invalid userId format for sharing.' });
        }

        const layoutItemsToShare: ILayoutItem[] = (await Promise.all(products.map(async (p: ProductRequestBodyItem) => { // Explicit type for p
            const productData: HydratedDocument<IProduct> | null = await Product.findById(p.productId).exec();
            if (!productData) {
                console.warn(`Product with ID ${p.productId} not found for sharing. Skipping item.`);
                return null;
            }

            return {
                _id: new mongoose.Types.ObjectId(),
                productId: productData._id,
                product: productData._id as PopulatedDoc<IProduct, Types.ObjectId>, // Store ObjectId for the product reference, cast to PopulatedDoc for type safety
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
        }))).filter(Boolean) as ILayoutItem[];

        if (layoutItemsToShare.length === 0 && products.length > 0) {
            return res.status(400).json({ message: 'No valid products found to share.' });
        }

        const newRoomShare: HydratedDocument<IRoomShare> = await RoomShare.create({
            shareCode,
            roomType,
            screenshot,
            layout: layoutItemsToShare,
            userId: userId ? new mongoose.Types.ObjectId(userId) : undefined,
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

        const roomShare: HydratedDocument<IRoomShare> | null = await RoomShare.findOne({ shareCode: shareId })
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
        const { userId, roomName, screenshot, layoutItems, roomType } = req.body;

        if (!userId || !mongoose.Types.ObjectId.isValid(userId) || !layoutItems || !roomName || !screenshot || !roomType) {
            return res.status(400).json({ message: 'Missing userId, layoutItems, roomName, screenshot, or roomType, or invalid userId.' });
        }

        if (!Array.isArray(layoutItems) || layoutItems.some(item => !mongoose.Types.ObjectId.isValid(item.productId))) {
            return res.status(400).json({ message: 'Invalid layoutItems array provided.' });
        }

        const productIds = layoutItems.map(item => new mongoose.Types.ObjectId(item.productId));
        const products = await Product.find({ _id: { $in: productIds } }).exec();
        const productMap = new Map<string, HydratedDocument<IProduct>>(products.map(p => [p._id.toString(), p]));

        const itemsToSave: ILayoutItem[] = (await Promise.all(layoutItems.map(async (item: ProductRequestBodyItem) => { // Explicit type for item
            const productData = productMap.get(item.productId.toString());
            if (!productData) {
                console.warn(`Product with ID ${item.productId} not found during old layout save. Skipping item.`);
                return null;
            }

            return {
                _id: new mongoose.Types.ObjectId(),
                productId: productData._id,
                product: productData._id as PopulatedDoc<IProduct, Types.ObjectId>, // Store ObjectId for the product reference, cast to PopulatedDoc for type safety
                x: item.x,
                y: item.y,
                scale: item.scale,
                rotation: item.rotation,
                modelUrl: item.modelUrl || productData.arModel?.modelUrl || '',
                position: item.position,
                variantId: item.variantId,
                name: item.name || productData.name,
                image: productData.images[0]?.url,
                price: item.price || productData.price,
            } as ILayoutItem;
        }))).filter(Boolean) as ILayoutItem[];

        if (itemsToSave.length === 0 && layoutItems.length > 0) {
            return res.status(400).json({ message: 'No valid products found for old layout save.' });
        }

        // Ensure uuidv4 is assigned before calling it
        if (typeof uuidv4 !== 'function') {
            throw new Error("UUID generator not initialized. Try restarting the server.");
        }
        const newRoomShare: HydratedDocument<IRoomShare> = await RoomShare.create({
            shareCode: uuidv4().slice(0, 10), // Use uuidv4 here
            userId: new mongoose.Types.ObjectId(userId),
            roomType: roomType,
            layout: itemsToSave,
            screenshot: screenshot,
        });

        res.json({ success: true, shareId: newRoomShare.shareCode });
    } catch (err: unknown) {
        handleError(res, err, 'Failed to save layout');
    }
});


// ✅ Load last saved layout for user (from RoomShare)
router.get('/last/:userId', async (req: Request<LoadLastLayoutParams>, res: Response) => {
    try {
        const { userId } = req.params;
        if (!userId || !mongoose.Types.ObjectId.isValid(userId)) {
            return res.status(400).json({ message: 'Invalid User ID format.' });
        }
        const last: HydratedDocument<IRoomShare> | null = await RoomShare.findOne({ userId: new mongoose.Types.ObjectId(userId) })
            .sort({ createdAt: -1 })
            .populate('layout.product')
            .exec();

        if (!last) return res.status(404).json({ message: 'No saved layout found' });

        res.json({
            layout: last.layout,
            roomType: last.roomType,
            screenshot: last.screenshot,
        });
    } catch (err: unknown) {
        handleError(res, err, 'Failed to load layout');
    }
});

// ✅ Get all saved layouts (old memory style from RoomShare)
router.get('/memory/:userId', async (req: Request<GetMemoryParams>, res: Response) => {
    try {
        const { userId } = req.params;
        if (!userId || !mongoose.Types.ObjectId.isValid(userId)) {
            return res.status(400).json({ message: 'Invalid User ID format.' });
        }
        const memories: HydratedDocument<IRoomShare>[] = await RoomShare.find({ userId: new mongoose.Types.ObjectId(userId) })
            .populate('layout.product')
            .sort({ createdAt: -1 })
            .exec();
        res.json({ success: true, memories });
    } catch (err: unknown) {
        handleError(res, err, 'Failed to load memories');
    }
});

// ✅ Delete a saved memory by ID (old style from RoomShare)
router.delete('/memory/:id', async (req: Request<GetMemoryParams>, res: Response) => {
    try {
        const { id } = req.params;
        if (!id || !mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({ message: 'Invalid Memory ID format.' });
        }
        const deleted: HydratedDocument<IRoomShare> | null = await RoomShare.findByIdAndDelete(id).exec();
        if (!deleted) return res.status(404).json({ message: 'Memory not found' });
        res.json({ success: true });
    } catch (err: unknown) {
        handleError(res, err, 'Failed to delete memory');
    }
});

// ✅ Save new room memory layout to RoomMemory model (detailed layout)
router.post('/memory/save', async (req: Request<{}, {}, SaveRoomMemoryRequestBody>, res: Response) => {
    try {
        const { userId, roomName, screenshot, layoutItems, roomDimensions } = req.body;
        if (!userId || !mongoose.Types.ObjectId.isValid(userId) || !layoutItems || !roomName || !screenshot) {
            return res.status(400).json({ message: 'Missing required fields or invalid userId.' });
        }
        if (!Array.isArray(layoutItems) || layoutItems.some(item => !mongoose.Types.ObjectId.isValid(item.productId))) {
            return res.status(400).json({ message: 'Invalid layout items array provided.' });
        }

        // Fetch products to populate the 'product' field in ILayoutItem
        const productIds = layoutItems.map(item => new mongoose.Types.ObjectId(item.productId));
        const products = await Product.find({ _id: { $in: productIds } }).exec();
        const productMap = new Map<string, HydratedDocument<IProduct>>(products.map(p => [p._id.toString(), p]));

        const itemsToSave: ILayoutItem[] = (await Promise.all(layoutItems.map(async (item: ProductRequestBodyItem) => { // Explicit type for item
            const productData = productMap.get(item.productId.toString());
            if (!productData) {
                console.warn(`Product with ID ${item.productId} not found for room memory. Skipping item.`);
                return null;
            }
            return {
                _id: new mongoose.Types.ObjectId(),
                productId: productData._id,
                product: productData._id as PopulatedDoc<IProduct, Types.ObjectId>, // Store ObjectId for the product reference, cast to PopulatedDoc for type safety
                x: item.x,
                y: item.y,
                scale: item.scale,
                rotation: item.rotation,
                modelUrl: item.modelUrl || productData.arModel?.modelUrl || '',
                position: item.position,
                variantId: item.variantId,
                name: item.name || productData.name,
                image: productData.images[0]?.url,
                price: item.price || productData.price,
            } as ILayoutItem;
        }))).filter(Boolean) as ILayoutItem[];

        if (itemsToSave.length === 0 && layoutItems.length > 0) {
            return res.status(400).json({ message: 'No valid products found for room memory to save.' });
        }

        // Ensure uuidv4 is assigned before calling it
        if (typeof uuidv4 !== 'function') {
            throw new Error("UUID generator not initialized. Try restarting the server.");
        }
        const newMemory: HydratedDocument<IRoomMemory> = await RoomMemory.create({
            userId: new mongoose.Types.ObjectId(userId),
            roomName,
            screenshot,
            layoutItems: itemsToSave,
            roomDimensions: roomDimensions || { width: 0, height: 0, depth: 0 }
        });

        res.status(201).json({ success: true, message: 'Memory saved', session: newMemory });
    } catch (error: unknown) {
        handleError(res, error, 'Failed to save session');
    }
});

// ✅ View memory layout by ID from RoomMemory
router.get('/memory/view/:id', async (req: Request<GetMemoryParams>, res: Response) => {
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
router.get('/memory/reorder/:id', async (req: Request<GetMemoryParams>, res: Response) => {
    try {
        const memoryId = req.params.id;
        if (!memoryId || !mongoose.Types.ObjectId.isValid(memoryId)) {
            return res.status(400).json({ message: 'Invalid Memory ID format.' });
        }
        const memory: HydratedDocument<IRoomMemory> | null = await RoomMemory.findById(memoryId).populate('layoutItems.product').exec();
        if (!memory) return res.status(404).json({ message: 'Memory not found' });

        const sortedItems = [...memory.layoutItems].sort((a: ILayoutItem, b: ILayoutItem) => {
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
router.get('/memory/user/:userId', async (req: Request<GetMemoryParams>, res: Response) => {
    try {
        const { userId } = req.params;
        if (!userId || !mongoose.Types.ObjectId.isValid(userId)) {
            return res.status(400).json({ message: 'Invalid User ID format.' });
        }
        const memories: HydratedDocument<IRoomMemory>[] = await RoomMemory.find({ userId: new mongoose.Types.ObjectId(userId) }).sort({ createdAt: -1 }).exec();
        res.json({ success: true, memories });
    } catch (err: unknown) {
        handleError(res, err, 'Failed to load user memories');
    }
});

// ✅ Delete a room memory by ID from RoomMemory
router.delete('/memory/delete/:id', async (req: Request<GetMemoryParams>, res: Response) => {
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
    }
    catch (err: unknown) {
        handleError(res, err, 'Failed to delete room memory.');
    }
});


// ✅ LIGHTWEIGHT ROOM MEMORY SAVE & FETCH (product screenshot)
router.post('/memory/simple-save', async (req: Request<{}, {}, { userId: string; productId: string; roomType: string; screenshot: string; timestamp?: Date }>, res: Response) => {
    try {
        const { userId, productId, roomType, screenshot, timestamp } = req.body;
        if (!userId || !mongoose.Types.ObjectId.isValid(userId) || !productId || !mongoose.Types.ObjectId.isValid(productId) || !roomType || !screenshot) {
            return res.status(400).json({ message: 'Missing required fields or invalid IDs for lightweight memory save.' });
        }
        const memory: HydratedDocument<IRoomMemory> = await RoomMemory.create({
            userId: new mongoose.Types.ObjectId(userId),
            productId: new mongoose.Types.ObjectId(productId),
            roomType: roomType,
            screenshot,
            createdAt: timestamp || new Date(),
            layoutItems: [],
        });
        res.status(201).json(memory);
    } catch (err: unknown) {
        handleError(res, err, 'Failed to save room memory');
    }
});

router.get('/memory/simple/:userId', async (req: Request<GetMemoryParams>, res: Response) => {
    try {
        const { userId } = req.params;
        if (!userId || !mongoose.Types.ObjectId.isValid(userId)) {
            return res.status(400).json({ message: 'Invalid User ID format.' });
        }
        const memories: HydratedDocument<IRoomMemory>[] = await RoomMemory.find({ userId }).exec();
        res.json({ success: true, memories });
    } catch (err: unknown) {
        handleError(res, err, 'Failed to fetch room tour data');
    }
});

// ===== ROOM SESSION ROUTES =====
router.post('/session/create', async (req: Request<{}, {}, CreateRoomSessionRequestBody>, res: Response) => {
    try {
        const { userId, roomId, sessionData } = req.body;
        if (!userId || !mongoose.Types.ObjectId.isValid(userId) || !roomId || !mongoose.Types.ObjectId.isValid(roomId)) {
            return res.status(400).json({ message: 'userId and roomId are required and must be valid ObjectIds.' });
        }

        const newSession: HydratedDocument<IRoomSession> = await RoomSession.create({
            user: new mongoose.Types.ObjectId(userId),
            room: new mongoose.Types.ObjectId(roomId),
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
        const sessions: HydratedDocument<IRoomSession>[] = await RoomSession.find({ user: userId }).populate('room').sort({ updatedAt: -1 }).exec();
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
        const session: HydratedDocument<IRoomSession> | null = await RoomSession.findById(sessionId).populate('user room').exec();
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

        const updatedSession: HydratedDocument<IRoomSession> | null = await RoomSession.findByIdAndUpdate(sessionId, updateData, { new: true }).exec();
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
        const deletedSession: HydratedDocument<IRoomSession> | null = await RoomSession.findByIdAndDelete(sessionId).exec();
        if (!deletedSession) return res.status(404).json({ message: 'Session not found' });
        res.json({ success: true, message: 'Session deleted' });
    } catch (error: unknown) {
        handleError(res, error, 'Failed to delete session');
    }
});

export default router;
