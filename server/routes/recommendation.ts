// D:\Building Materials\project\server\routes\recommendation.ts

import express, { Request, Response } from 'express';
import mongoose, { PopulatedDoc, HydratedDocument, Types } from 'mongoose'; // Import mongoose, PopulatedDoc, HydratedDocument

// FIX: Import interfaces from custom.js
import { IProduct, IOrder, IOrderItem } from '../types/custom.js';

// Import models as default imports (these are runtime values)
import Product from '../models/Product.js';
import Order from '../models/Order.js';

const router = express.Router();

// @route GET /api/recommendation/:userId
// @desc Get recommended products based on past orders
// @access Public (or add authentication middleware)
router.get('/:userId', async (req: Request<{ userId: string }>, res: Response) => {
    try {
        const { userId } = req.params;

        if (!mongoose.Types.ObjectId.isValid(userId)) {
            return res.status(400).json({ message: 'Invalid User ID format.' });
        }

        // Use HydratedDocument for userOrders type
        const userOrders: HydratedDocument<IOrder>[] = await Order.find({ customer: userId })
            .populate('items.product', '_id') // Populate only the _id of the product
            .exec();

        const purchasedProductIds = userOrders.flatMap(order =>
            order.items.map((item: IOrderItem) => {
                // FIX: Correctly handle PopulatedDoc type for item.product
                // item.product will be either a PopulatedDoc (containing IProduct) or an ObjectId.
                // We want the string representation of the ObjectId regardless.
                if (item.product instanceof mongoose.Types.ObjectId) {
                    return item.product.toString();
                } else if (item.product && typeof item.product === 'object' && '_id' in item.product) {
                    // It's a populated document (IProduct). Access its _id.
                    return item.product._id.toString();
                }
                // Fallback for unexpected types, though ideally should not happen if schema is correct
                return ''; 
            }).filter(id => id !== '') // Filter out any empty strings from unexpected types
        );

        // Use HydratedDocument for recommended products type
        const recommended: HydratedDocument<IProduct>[] = await Product.find({
            _id: { $nin: purchasedProductIds }, // Exclude already purchased products
            isActive: true,
        })
            .sort({ 'rating.average': -1 }) // Assuming 'rating' is an embedded object with an 'average' field
            .limit(6)
            .exec();

        res.json(recommended);
    } catch (err: unknown) {
        console.error('Recommendation Error:', err);
        if (err instanceof Error) {
            res.status(500).json({ message: 'Failed to get recommendations', error: err.message });
        } else {
            res.status(500).json({ message: 'Failed to get recommendations', error: 'An unknown error occurred.' });
        }
    }
});

export default router;