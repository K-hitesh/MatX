// D:\Building Materials\project\server\routes\cart.ts

import express, { Request, Response, NextFunction, RequestHandler } from 'express'; // Import RequestHandler
import mongoose from 'mongoose'; // Import mongoose for ObjectId.isValid and Types.ObjectId
// --- START CORRECTION for TS2835: Add .js extensions to relative imports ---
import Cart, { ICart, ICartItem } from '../models/Cart.js'; // Added .js, import ICart, ICartItem
import Product from '../models/Product.js'; // Product model is still imported from its model file
import { customerAuthMiddleware } from '../middleware/authMiddleware.js';
// --- CRITICAL FIX: Import AuthenticatedRequest and IProduct from custom.d.js ---
import { AuthenticatedRequest, IProduct } from '../types/custom.js'; // FIX: IProduct imported from custom.js
// --- END CORRECTION for TS2835 ---

const router = express.Router();

// @route GET /api/cart
// @desc Get user's cart
// @access Private (Customer only)
const getCartHandler: RequestHandler = async (req: Request, res: Response) => { // FIX: Use basic Request type
    const authReq = req as AuthenticatedRequest; // CRITICAL: Assert req type here
    try {
        if (!authReq.user || !authReq.user.id) {
            return res.status(401).json({ message: 'User not authenticated.' });
        }
        const cart: ICart | null = await Cart.findOne({ userId: authReq.user.id })
            .populate('items.productId', 'name price image')
            .exec();

        if (!cart) {
            return res.status(200).json({ items: [] });
        }
        res.json(cart);
    } catch (err: unknown) {
        console.error('Error fetching cart:', err);
        if (err instanceof Error) {
            res.status(500).json({ message: 'Server error', error: err.message });
        } else {
            res.status(500).json({ message: 'Server error', error: 'An unknown error occurred.' });
        }
    }
};
router.get('/', customerAuthMiddleware, getCartHandler);

// @route POST /api/cart/add
// @desc ADD/UPDATE item in cart
// @access Private (Customer only)
interface AddUpdateCartRequestBody {
    productId: string; // Assuming ObjectId string
    quantity: number;
}
const addUpdateCartHandler: RequestHandler = async (req: Request, res: Response) => { // FIX: Use basic Request type
    const authReq = req as AuthenticatedRequest; // CRITICAL: Assert req type here
    const { productId, quantity } = authReq.body as AddUpdateCartRequestBody; // Use authReq

    if (!authReq.user || !authReq.user.id) {
        return res.status(401).json({ message: 'User not authenticated.' });
    }

    if (!productId || !mongoose.Types.ObjectId.isValid(productId) || !quantity || quantity < 1) {
        return res.status(400).json({ message: 'Product ID and valid quantity are required' });
    }

    try {
        let cart: ICart | null = await Cart.findOne({ userId: authReq.user.id }).exec();
        // Casting product to IProduct for type safety after finding it
        const product: IProduct | null = await Product.findById(productId).exec() as IProduct | null; 

        if (!product) {
            return res.status(404).json({ message: 'Product not found' });
        }

        if (!cart) {
            cart = new Cart({ userId: authReq.user.id, items: [] });
        }

        const itemIndex = cart.items.findIndex(
            (item: ICartItem) => item.productId.toString() === productId
        );

        if (itemIndex > -1) {
            cart.items[itemIndex].quantity += quantity;
            cart.items[itemIndex].price = product.price; // Ensure price is present on IProduct
        } else {
            // Ensure IProduct has 'price' property, which it should based on your custom.d.ts
            cart.items.push({ productId: new mongoose.Types.ObjectId(productId), quantity, price: product.price });
        }

        await cart.save();
        res.status(200).json({ message: 'Cart updated', cart });
    } catch (err: unknown) {
        console.error('Error adding to cart:', err);
        if (err instanceof Error) {
            res.status(500).json({ message: 'Server error', error: err.message });
        } else {
            res.status(500).json({ message: 'Server error', error: 'An unknown error occurred.' });
        }
    }
};
router.post('/add', customerAuthMiddleware, addUpdateCartHandler);

// @route DELETE /api/cart/remove/:productId
// @desc REMOVE item from cart
// @access Private (Customer only)
const removeCartItemHandler: RequestHandler = async (req: Request, res: Response) => { // FIX: Use basic Request type
    const authReq = req as AuthenticatedRequest; // CRITICAL: Assert req type here
    const { productId } = authReq.params; // Use authReq

    if (!authReq.user || !authReq.user.id) {
        return res.status(401).json({ message: 'User not authenticated.' });
    }
    if (!productId || !mongoose.Types.ObjectId.isValid(productId)) {
        return res.status(400).json({ message: 'Product ID is required and must be valid.' });
    }

    try {
        const cart: ICart | null = await Cart.findOne({ userId: authReq.user.id }).exec();

        if (!cart) {
            return res.status(404).json({ message: 'Cart not found' });
        }

        const initialLength = cart.items.length;
        // Correct way to remove a subdocument from a DocumentArray in Mongoose
        // Find the item first, then use its _id
        const itemToRemove = cart.items.id(productId); 
        if (itemToRemove) {
            itemToRemove.deleteOne(); // Mongoose method to remove a subdocument
        }

        if (cart.items.length === initialLength) {
            // If length didn't change, means item was not found by its _id
            // However, the findIndex/pull approach in your original code works by comparing productId string
            // Let's ensure consistency. If you want to remove by productId, then filter is better
            cart.items = cart.items.filter(item => item.productId.toString() !== productId) as mongoose.Types.DocumentArray<ICartItem>;
            if (cart.items.length === initialLength) { // Re-check if length changed after filter
                return res.status(404).json({ message: 'Product not found in cart' });
            }
        }


        await cart.save();
        res.status(200).json({ message: 'Product removed from cart', cart });
    } catch (err: unknown) {
        console.error('Error removing from cart:', err);
        if (err instanceof Error) {
            res.status(500).json({ message: 'Server error', error: err.message });
        } else {
            res.status(500).json({ message: 'Server error', error: 'An unknown error occurred.' });
        }
    }
};
router.delete('/remove/:productId', customerAuthMiddleware, removeCartItemHandler);

// @route DELETE /api/cart/clear
// @desc CLEAR cart
// @access Private (Customer only)
const clearCartHandler: RequestHandler = async (req: Request, res: Response) => { // FIX: Use basic Request type
    const authReq = req as AuthenticatedRequest; // CRITICAL: Assert req type here
    try {
        if (!authReq.user || !authReq.user.id) {
            return res.status(401).json({ message: 'User not authenticated.' });
        }

        const cart: ICart | null = await Cart.findOne({ userId: authReq.user.id }).exec();
        if (cart) {
            cart.items = new mongoose.Types.DocumentArray<ICartItem>([]); // Clear the array by reassigning an empty DocumentArray
            await cart.save();
        }
        res.status(200).json({ message: 'Cart cleared' });
    } catch (err: unknown) {
        console.error('Error clearing cart:', err);
        if (err instanceof Error) {
            res.status(500).json({ message: 'Server error', error: err.message });
        } else {
            res.status(500).json({ message: 'Server error', error: 'An unknown error occurred.' });
        }
    }
};
router.delete('/clear', customerAuthMiddleware, clearCartHandler);

export default router;