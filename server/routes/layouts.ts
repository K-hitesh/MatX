// D:\Building Materials\project\server\routes\layouts.ts

import express, { Request, Response } from 'express';
import mongoose from 'mongoose'; // Import mongoose for ObjectId.isValid

// --- START CORRECTION for TS2307 and TS2835: Correct import paths with .js extensions ---
import Product from '../models/Product.js'; // Corrected path and added .js
import Layout from '../models/layout.js'; // Added .js
// FIX: Import IProduct, ILayout, ILayoutItem, and IUser from custom.js
import { IProduct, ILayout, ILayoutItem, IUser } from '../types/custom.js';
// --- END CORRECTION ---

const router = express.Router();

// Define RoomRecommendations with an index signature to allow dynamic access
interface RoomRecommendations {
    [key: string]: string[];
    bedroom: string[];
    'living room': string[];
    'dining room': string[];
    bathroom: string[];
    kitchen: string[];
}

const roomRecommendations: RoomRecommendations = {
    bedroom: ['bed', 'wardrobe', 'lamp', 'side table'],
    'living room': ['sofa', 'coffee table', 'tv unit', 'bookshelf'],
    'dining room': ['dining table', 'chair', 'cabinet'],
    bathroom: ['mirror', 'cabinet', 'shelf'],
    kitchen: ['kitchen rack', 'stool', 'modular unit'],
};

// Define interface for query parameters for /recommend/:roomType
interface GetRecommendationParams {
    roomType: string;
}

// --- UPDATED INTERFACES FOR SAVE LAYOUT ---
// Define interface for the incoming layout item from the client
interface ClientLayoutItem {
    productId: string;
    modelUrl: string;
    position: number[];
    scale: number;
    rotation: number;
    variantId?: string;
    x?: number; // FIX: Activated x property
    y?: number; // FIX: Activated y property
    name?: string; // FIX: Activated name property
    image?: string; // FIX: Activated image property
    price?: number; // FIX: Activated price property
}

// Define interface for Save Layout request body
interface SaveLayoutRequestBody {
    userId: string; // ObjectId string
    roomType: string;
    layout: ClientLayoutItem[]; // Use the new ClientLayoutItem interface
    screenshot?: string; // Optional, added to match ILayout schema
}
// --- END UPDATED INTERFACES ---

// Define interface for Load Layout request query
interface LoadLayoutRequestQuery {
    userId: string;
    roomType: string;
}


// @route GET /api/layouts/recommend/:roomType
// @desc Recommend products based on room type
// @access Public
router.get('/recommend/:roomType', async (req: Request<GetRecommendationParams>, res: Response) => {
    const { roomType } = req.params;
    const normalizedRoomType = roomType.toLowerCase();
    const typeList = roomRecommendations[normalizedRoomType];

    if (!typeList) {
        return res.status(400).json({ message: 'Unsupported room type for recommendation.' });
    }

    try {
        const recommendations: mongoose.HydratedDocument<IProduct>[] = await Product.find({ // Use HydratedDocument
            type: { $in: typeList },
            isActive: true,
        })
            .limit(10)
            .sort({ price: 1 })
            .exec();

        if (recommendations.length === 0) {
            return res.status(404).json({ message: 'No recommendations found for this room type.' });
        }

        res.json(recommendations);
    } catch (error: unknown) {
        console.error('Error fetching recommendations:', error);
        if (error instanceof Error) {
            res.status(500).json({ message: 'Failed to fetch recommendations', error: error.message });
        } else {
            res.status(500).json({ message: 'Failed to fetch recommendations', error: 'An unknown error occurred.' });
        }
    }
});

// @route POST /api/layouts/save
// @desc Save layout for a room
// @access Public (or add authentication middleware)
router.post('/save', async (req: Request<{}, {}, SaveLayoutRequestBody>, res: Response) => {
    try {
        const { userId, roomType, layout, screenshot } = req.body;
        if (!userId || !mongoose.Types.ObjectId.isValid(userId) || !roomType || !layout) {
            return res.status(400).json({ message: 'Missing userId, roomType or layout, or invalid userId.' });
        }

        if (!Array.isArray(layout) || layout.some(item => !mongoose.Types.ObjectId.isValid(item.productId))) {
            return res.status(400).json({ message: 'Invalid layout array or product ID format within layout.' });
        }

        // --- CRITICAL FIX: Fetch products to create proper ILayoutItem structure ---
        const productIds = layout.map(item => new mongoose.Types.ObjectId(item.productId));
        const products: mongoose.HydratedDocument<IProduct>[] = await Product.find({ _id: { $in: productIds } }).exec();
        const productMap = new Map<string, mongoose.HydratedDocument<IProduct>>(products.map(p => [p._id.toString(), p]));

        const itemsToSave: ILayoutItem[] = layout.map(item => {
            const productData = productMap.get(item.productId.toString());
            if (!productData) {
                console.warn(`Product with ID ${item.productId} not found during layout save. Skipping item.`);
                return null;
            }

            return {
                productId: productData._id, // Assign the ObjectId from the fetched product
                product: productData._id, // FIX: Assign the ObjectId for the 'product' ref in schema
                x: item.x, // Now defined on ClientLayoutItem
                y: item.y, // Now defined on ClientLayoutItem
                scale: item.scale,
                rotation: item.rotation,
                modelUrl: item.modelUrl || productData.arModel?.modelUrl || '', // Corrected to productData.arModel?.modelUrl
                position: item.position,
                variantId: item.variantId,
                name: item.name, // Now defined on ClientLayoutItem
                image: item.image, // Now defined on ClientLayoutItem
                price: item.price, // Now defined on ClientLayoutItem
            } as ILayoutItem;
        }).filter(Boolean) as ILayoutItem[]; // Filter out any nulls if products were skipped

        if (itemsToSave.length === 0 && layout.length > 0) {
            return res.status(400).json({ message: 'No valid products found for layout items to save.' });
        }

        const filter = { userId: new mongoose.Types.ObjectId(userId), roomType: roomType.toLowerCase() };
        const update = { items: itemsToSave, screenshot }; // Include screenshot in update
        const options = { upsert: true, new: true, setDefaultsOnInsert: true };

        const savedLayout: mongoose.HydratedDocument<ILayout> | null = await Layout.findOneAndUpdate(filter, update, options).exec(); // Use HydratedDocument
        res.json({ message: 'Layout saved successfully', layout: savedLayout });
    } catch (err: unknown) {
        console.error('Error saving layout:', err);
        if (err instanceof Error) {
            res.status(500).json({ message: 'Failed to save layout', error: err.message });
        } else {
            res.status(500).json({ message: 'Failed to save layout', error: 'An unknown error occurred.' });
        }
    }
});

// @route GET /api/layouts/load
// @desc Load saved layout
// @access Public (or add authentication middleware)
router.get('/load', async (req: Request<{}, {}, {}, LoadLayoutRequestQuery>, res: Response) => {
    try {
        const { userId, roomType } = req.query;
        if (!userId || !mongoose.Types.ObjectId.isValid(userId) || !roomType) {
            return res.status(400).json({ message: 'Missing userId or roomType' });
        }

        const normalizedRoomType = roomType.toLowerCase();

        // Population is crucial here to get the full product details
        const layout: mongoose.HydratedDocument<ILayout> | null = await Layout.findOne({ // Use HydratedDocument
            userId,
            roomType: normalizedRoomType,
        }).populate('items.product').exec(); // Populates the 'product' field within each 'item'

        if (!layout) {
            return res.status(404).json({ message: 'Layout not found' });
        }

        res.json(layout.items);
    } catch (err: unknown) {
        console.error('Error loading layout:', err);
        if (err instanceof Error) {
            res.status(500).json({ message: 'Failed to load layout', error: err.message });
        } else {
            res.status(500).json({ message: 'Failed to load layout', error: 'An unknown error occurred.' });
        }
    }
});

export default router;