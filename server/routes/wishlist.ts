// D:\Building Materials\project\server\routes\wishlist.ts

import express, { Request, Response, NextFunction, RequestHandler } from 'express';
import mongoose from 'mongoose'; // Import mongoose for ObjectId.isValid
import { Types, HydratedDocument } from 'mongoose'; // Import Types, HydratedDocument from mongoose

// --- FIX: Corrected import paths for all interfaces from custom.d.ts ---
import type {
    AuthenticatedRequest, // From custom.d.ts
    IUser,              // From custom.d.ts
    IProduct            // From custom.d.ts
} from '../types/custom.js'; // Corrected path

// Import Models (default exports)
import User from '../models/User.js';       // Import default User model
import Product from '../models/Product.js'; // Import default Product model

// Import middleware
import { verifyToken } from '../middleware/authMiddleware.js'; // Corrected path

const router = express.Router();


// @route   GET /api/wishlist
// @desc    Get user's wishlist
// @access  Private
const getWishlistHandler: RequestHandler = async (req: Request, res: Response) => {
    const authReq = req as AuthenticatedRequest;
    try {
        if (!authReq.user || !authReq.user._id) { // Use _id from IAuthUser
            return res.status(401).json({ message: 'User not authenticated.' });
        }
        // FIX: Cast user result to HydratedDocument<IUser>
        const user: HydratedDocument<IUser> | null = await User.findById(authReq.user._id).populate('wishlist').exec();
        if (!user) {
            return res.status(404).json({ message: 'User not found' });
        }
        res.json({ success: true, wishlist: user.wishlist });
    } catch (error: unknown) { // Standardize error variable
        console.error('Error fetching wishlist:', error);
        if (error instanceof Error) {
            res.status(500).json({ message: 'Failed to fetch wishlist', error: error.message });
        } else {
            res.status(500).json({ message: 'Failed to fetch wishlist', error: 'An unknown error occurred.' });
        }
    }
};
router.get('/', verifyToken, getWishlistHandler);

// @route   POST /api/wishlist/add/:productId
// @desc    Add product to wishlist
// @access  Private
const addProductToWishlistHandler: RequestHandler = async (req: Request, res: Response) => {
    const authReq = req as AuthenticatedRequest;
    try {
        const productId = authReq.params.productId;

        if (!authReq.user || !authReq.user._id) { // Use _id from IAuthUser
            return res.status(401).json({ message: 'User not authenticated.' });
        }
        if (!mongoose.Types.ObjectId.isValid(productId)) {
            return res.status(400).json({ message: 'Invalid Product ID format.' });
        }

        // FIX: Cast user and product results to HydratedDocument
        const user: HydratedDocument<IUser> | null = await User.findById(authReq.user._id).exec();
        const product: HydratedDocument<IProduct> | null = await Product.findById(productId).exec();

        if (!user) {
            return res.status(404).json({ message: 'User not found' });
        }
        if (!product) {
            return res.status(404).json({ message: 'Product not found' });
        }

        // Check if product already in wishlist
        // FIX: Explicitly type 'item' and use .equals for comparison
        if (user.wishlist.some((item: mongoose.Types.ObjectId) => item.equals(new Types.ObjectId(productId)))) {
            return res.status(400).json({ message: 'Product already in wishlist' });
        }

        user.wishlist.push(new Types.ObjectId(productId)); // Push ObjectId directly
        await user.save(); // save() will trigger the change

        // FIX: Cast updatedUser to HydratedDocument<IUser>
        const updatedUser: HydratedDocument<IUser> | null = await User.findById(authReq.user._id).populate('wishlist').exec();

        if (!updatedUser) {
            return res.status(500).json({ message: 'Failed to retrieve updated user data.' });
        }
        res.json({ success: true, message: 'Product added to wishlist', wishlist: updatedUser.wishlist });
    } catch (error: unknown) { // Standardize error variable
        console.error('Error adding to wishlist:', error);
        if (error instanceof Error) {
            res.status(500).json({ message: 'Failed to add product to wishlist', error: error.message });
        } else {
            res.status(500).json({ message: 'Failed to add product to wishlist', error: 'An unknown error occurred.' });
        }
    }
};
router.post('/add/:productId', verifyToken, addProductToWishlistHandler);

// @route   DELETE /api/wishlist/remove/:productId
// @desc    Remove product from wishlist
// @access  Private
const removeProductFromWishlistHandler: RequestHandler = async (req: Request, res: Response) => {
    const authReq = req as AuthenticatedRequest;
    try {
        const productId = authReq.params.productId;

        if (!authReq.user || !authReq.user._id) { // Use _id from IAuthUser
            return res.status(401).json({ message: 'User not authenticated.' });
        }
        if (!mongoose.Types.ObjectId.isValid(productId)) {
            return res.status(400).json({ message: 'Invalid Product ID format.' });
        }

        // FIX: Cast user result to HydratedDocument<IUser>
        const user: HydratedDocument<IUser> | null = await User.findById(authReq.user._id).exec();

        if (!user) {
            return res.status(404).json({ message: 'User not found' });
        }

        // FIX: Use DocumentArray.pull() with ObjectId instance for type safety
        const productObjectIdToRemove = new Types.ObjectId(productId);
        const initialWishlistLength = user.wishlist.length;

        user.wishlist.pull(productObjectIdToRemove); // This correctly uses the pull method of DocumentArray

        if (user.wishlist.length === initialWishlistLength) {
            return res.status(404).json({ message: 'Product not found in wishlist' });
        }

        await user.save();

        // FIX: Cast updatedUser to HydratedDocument<IUser>
        const updatedUser: HydratedDocument<IUser> | null = await User.findById(authReq.user._id).populate('wishlist').exec();

        if (!updatedUser) {
            return res.status(500).json({ message: 'Failed to retrieve updated user data.' });
        }
        res.json({ success: true, message: 'Product removed from wishlist', wishlist: updatedUser.wishlist });
    } catch (error: unknown) { // Standardize error variable
        console.error('Error removing from wishlist:', error);
        if (error instanceof Error) {
            res.status(500).json({ message: 'Failed to remove product from wishlist', error: error.message });
        } else {
            res.status(500).json({ message: 'Failed to remove product from wishlist', error: 'An unknown error occurred.' });
        }
    }
};
router.delete('/remove/:productId', verifyToken, removeProductFromWishlistHandler);

export default router;