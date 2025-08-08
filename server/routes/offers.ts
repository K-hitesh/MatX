// D:\Building Materials\project\server\routes\offers.ts

import express from 'express';
import type { Request, Response } from 'express';
import mongoose, { HydratedDocument, Types } from 'mongoose';

// Import necessary types from custom.d.ts
import type {
    AuthenticatedRequest, UserRole, IOffer, OfferApplicableTo, OfferType,
    ICategory, IProduct // Assuming you might populate these
} from '../types/custom.js';

// Import models
import Offer from '../models/offer.js';
import Category from '../models/Category.js'; // Assuming Category model exists for population
import Product from '../models/Product.js';   // Assuming Product model exists for population

// Import middleware
import { verifyToken, requireRole } from '../middleware/authMiddleware.js';

const router = express.Router();

// Helper to validate ObjectId (can be moved to a shared utils file if many routers use it)
function isValidObjectId(id: string): boolean {
    return mongoose.Types.ObjectId.isValid(id);
}

// --- Admin-Facing Offer Routes ---
// All these routes require 'admin' role as per your feature list.

// @route   GET /api/admin/offers
// @desc    Get all offers (for admin panel, with optional filters)
// @access  Private (Admin or higher)
router.get('/', requireRole('admin'), async (req: Request, res: Response) => {
    const { isActive, type, search } = req.query as {
        isActive?: 'true' | 'false' | 'all';
        type?: OfferType | 'all';
        search?: string;
    };

    const query: any = {};

    if (isActive !== undefined && isActive !== 'all') {
        query.isActive = isActive === 'true';
    }
    if (type && type !== 'all') {
        query.type = type;
    }
    if (search) {
        query.$or = [
            { name: { $regex: search, $options: 'i' } },
            { code: { $regex: search, $options: 'i' } },
        ];
    }

    try {
        // FIX: Explicitly cast the result of find() to HydratedDocument<IOffer>[]
        const offers: HydratedDocument<IOffer>[] = await Offer.find(query)
            .populate('applicableCategories', 'name')
            .populate('applicableProducts', 'name')
            .sort({ createdAt: -1 })
            .exec() as HydratedDocument<IOffer>[]; // Assert the type after exec()

        const formattedOffers = offers.map(offer => {
            const offerObj = offer.toObject(); // Get plain object for safe manipulation
            return {
                ...offerObj,
                // These are already handled by Mongoose population and .toObject() for basic types
                // We just ensure string conversion for IDs if they are objects.
                applicableCategories: (offerObj.applicableCategories as any[] || []).map((cat: any) => ({ 
                    _id: cat._id?.toString() || '', 
                    name: cat.name || '' 
                })),
                applicableProducts: (offerObj.applicableProducts as any[] || []).map((prod: any) => ({ 
                    _id: prod._id?.toString() || '', 
                    name: prod.name || '' 
                })),
                // Ensure dates are ISO strings for consistent frontend parsing
                startDate: offerObj.startDate?.toISOString(),
                endDate: offerObj.endDate?.toISOString(),
                createdAt: offerObj.createdAt?.toISOString(),
                updatedAt: offerObj.updatedAt?.toISOString(),
            };
        });

        res.status(200).json(formattedOffers);
    } catch (error: any) {
        console.error('Error fetching offers for admin:', error);
        res.status(500).json({ message: 'Failed to fetch offers.', error: error.message });
    }
});

// @route   POST /api/admin/offers
// @desc    Create a new offer
// @access  Private (Admin or higher)
router.post('/', requireRole('admin'), async (req: Request, res: Response) => {
    const { 
        name, code, type, value, minOrderAmount, maxDiscountAmount, 
        startDate, endDate, usageLimit, isActive, applicableTo, 
        applicableCategories, applicableProducts 
    } = req.body;

    // Basic validation
    if (!name || !code || !type || value === undefined || !startDate || !endDate) {
        return res.status(400).json({ message: 'Missing required offer fields: name, code, type, value, startDate, endDate.' });
    }
    if (!['percentage', 'fixed_amount', 'free_shipping'].includes(type)) {
        return res.status(400).json({ message: 'Invalid offer type. Must be "percentage", "fixed_amount", or "free_shipping".' });
    }
    if (value < 0 || minOrderAmount < 0 || maxDiscountAmount < 0 || usageLimit < 0) {
        return res.status(400).json({ message: 'Negative values are not allowed for offer value, amounts, or limits.' });
    }
    if (new Date(startDate) >= new Date(endDate)) {
        return res.status(400).json({ message: 'Offer end date must be after start date.' });
    }
    if (applicableTo && !['all', 'categories', 'products'].includes(applicableTo)) {
        return res.status(400).json({ message: 'Invalid applicableTo value. Must be "all", "categories", or "products".' });
    }
    // Conditional validation for applicableCategories/Products based on applicableTo
    if (applicableTo === 'categories' && (!applicableCategories || !Array.isArray(applicableCategories) || applicableCategories.length === 0)) {
        return res.status(400).json({ message: 'Applicable categories are required for category-specific offers and must be a non-empty array.' });
    }
    if (applicableTo === 'products' && (!applicableProducts || !Array.isArray(applicableProducts) || applicableProducts.length === 0)) {
        return res.status(400).json({ message: 'Applicable products are required for product-specific offers and must be a non-empty array.' });
    }

    try {
        // Validate and convert ObjectIds for categories/products
        const validatedCategories = applicableCategories?.filter(isValidObjectId).map((id: string) => new Types.ObjectId(id)) || [];
        const validatedProducts = applicableProducts?.filter(isValidObjectId).map((id: string) => new Types.ObjectId(id)) || [];

        // Check for unique code to prevent duplicates
        const existingOffer = await Offer.findOne({ code: code.toUpperCase() }).exec();
        if (existingOffer) {
            return res.status(409).json({ message: `Offer with code "${code.toUpperCase()}" already exists.` });
        }

        const newOffer = new Offer({
            name,
            code: code.toUpperCase(),
            type,
            value,
            minOrderAmount: minOrderAmount || 0,
            maxDiscountAmount: maxDiscountAmount !== undefined ? maxDiscountAmount : (type === 'percentage' ? 0 : value), 
            startDate: new Date(startDate),
            endDate: new Date(endDate),
            usageLimit: usageLimit || 0,
            isActive: isActive !== undefined ? isActive : true,
            applicableTo: applicableTo || 'all',
            applicableCategories: validatedCategories,
            applicableProducts: validatedProducts,
        });

        // FIX: Explicitly cast the result of save() to HydratedDocument<IOffer>
        const savedOffer: HydratedDocument<IOffer> = await newOffer.save() as HydratedDocument<IOffer>;
        res.status(201).json({ message: 'Offer created successfully.', offer: savedOffer });

    } catch (error: any) {
        console.error('Error creating offer:', error);
        res.status(500).json({ message: 'Failed to create offer.', error: error.message });
    }
});

// @route   GET /api/admin/offers/:id
// @desc    Get a single offer by ID
// @access  Private (Admin or higher)
router.get('/:id', requireRole('admin'), async (req: Request, res: Response) => {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
        return res.status(400).json({ message: 'Invalid offer ID format.' });
    }
    try {
        // FIX: Explicitly cast the result of findById() to HydratedDocument<IOffer> | null
        const offer: HydratedDocument<IOffer> | null = await Offer.findById(id)
            .populate('applicableCategories', 'name')
            .populate('applicableProducts', 'name')
            .exec() as HydratedDocument<IOffer> | null; // Assert the type after exec()

        if (!offer) {
            return res.status(404).json({ message: 'Offer not found.' });
        }
        res.status(200).json(offer);
    } catch (error: any) {
        console.error('Error fetching single offer:', error);
        res.status(500).json({ message: 'Failed to fetch offer.', error: error.message });
    }
});

// @route   PUT /api/admin/offers/:id
// @desc    Update an existing offer
// @access  Private (Admin or higher)
router.put('/:id', requireRole('admin'), async (req: Request, res: Response) => {
    const { id } = req.params;
    const { 
        name, code, type, value, minOrderAmount, maxDiscountAmount, 
        startDate, endDate, usageLimit, isActive, applicableTo, 
        applicableCategories, applicableProducts 
    } = req.body;

    if (!isValidObjectId(id)) {
        return res.status(400).json({ message: 'Invalid offer ID format.' });
    }

    // Basic validation (similar to create, but fields can be optional for partial updates)
    if (name === '' || code === '' || value < 0 || minOrderAmount < 0 || maxDiscountAmount < 0 || usageLimit < 0) {
        return res.status(400).json({ message: 'Invalid field values (e.g., empty strings for name/code, negative numbers).' });
    }
    if (type && !['percentage', 'fixed_amount', 'free_shipping'].includes(type)) {
        return res.status(400).json({ message: 'Invalid offer type.' });
    }
    if (startDate && endDate && new Date(startDate) >= new Date(endDate)) {
        return res.status(400).json({ message: 'End date must be after start date.' });
    }
    if (applicableTo && !['all', 'categories', 'products'].includes(applicableTo)) {
        return res.status(400).json({ message: 'Invalid applicableTo value.' });
    }
    // Conditional validation for applicableCategories/Products based on applicableTo
    if (applicableTo === 'categories' && (!applicableCategories || !Array.isArray(applicableCategories) || applicableCategories.length === 0)) {
        return res.status(400).json({ message: 'Applicable categories are required for category-specific offers.' });
    }
    if (applicableTo === 'products' && (!applicableProducts || !Array.isArray(applicableProducts) || applicableProducts.length === 0)) {
        return res.status(400).json({ message: 'Applicable products are required for product-specific offers.' });
    }

    try {
        // FIX: Explicitly cast the result of findById() to HydratedDocument<IOffer> | null
        const offerToUpdate: HydratedDocument<IOffer> | null = await Offer.findById(id).exec() as HydratedDocument<IOffer> | null;
        if (!offerToUpdate) {
            return res.status(404).json({ message: 'Offer not found.' });
        }

        // Check for unique code if changed
        if (code && code.toUpperCase() !== offerToUpdate.code) {
            const existingOfferWithCode = await Offer.findOne({ code: code.toUpperCase(), _id: { $ne: id } }).exec();
            if (existingOfferWithCode) {
                return res.status(409).json({ message: `Offer with code "${code.toUpperCase()}" already exists.` });
            }
            offerToUpdate.code = code.toUpperCase();
        }

        // Apply updates from request body only if they are provided
        if (name !== undefined) offerToUpdate.name = name;
        if (type !== undefined) offerToUpdate.type = type;
        if (value !== undefined) offerToUpdate.value = value;
        if (minOrderAmount !== undefined) offerToUpdate.minOrderAmount = minOrderAmount;
        if (maxDiscountAmount !== undefined) offerToUpdate.maxDiscountAmount = maxDiscountAmount;
        if (startDate !== undefined) offerToUpdate.startDate = new Date(startDate);
        if (endDate !== undefined) offerToUpdate.endDate = new Date(endDate);
        if (usageLimit !== undefined) offerToUpdate.usageLimit = usageLimit;
        if (isActive !== undefined) offerToUpdate.isActive = isActive;
        if (applicableTo !== undefined) offerToUpdate.applicableTo = applicableTo;
        
        // Handle applicable categories/products arrays. Explicitly ensure arrays are assigned or cleared.
        // FIX: Ensure applicableCategories and applicableProducts are arrays, even empty ones.
        if (applicableCategories !== undefined) {
            offerToUpdate.applicableCategories = applicableCategories.filter(isValidObjectId).map((id: string) => new Types.ObjectId(id));
        } else if (applicableTo === 'all') { // If changing to 'all' and no categories/products provided, clear existing applicable ones.
            (offerToUpdate.applicableCategories as Types.ObjectId[] | undefined) = []; // Explicitly clear/set to empty array
        }

        if (applicableProducts !== undefined) {
            offerToUpdate.applicableProducts = applicableProducts.filter(isValidObjectId).map((id: string) => new Types.ObjectId(id));
        } else if (applicableTo === 'all') { // If changing to 'all' and no categories/products provided, clear existing applicable ones.
            (offerToUpdate.applicableProducts as Types.ObjectId[] | undefined) = []; // Explicitly clear/set to empty array
        }

        const updatedOffer: HydratedDocument<IOffer> = await offerToUpdate.save() as HydratedDocument<IOffer>; // FIX: Assert type after save()
        res.status(200).json({ message: 'Offer updated successfully.', offer: updatedOffer });

    } catch (error: any) {
        console.error('Error updating offer:', error);
        res.status(500).json({ message: 'Failed to update offer.', error: error.message });
    }
});

// @route   DELETE /api/admin/offers/:id
// @desc    Delete an offer
// @access  Private (Admin or higher)
router.delete('/:id', requireRole('admin'), async (req: Request, res: Response) => {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
        return res.status(400).json({ message: 'Invalid offer ID format.' });
    }
    try {
        // FIX: Explicitly cast the result of findByIdAndDelete() to HydratedDocument<IOffer> | null
        const deletedOffer: HydratedDocument<IOffer> | null = await Offer.findByIdAndDelete(id).exec() as HydratedDocument<IOffer> | null;
        if (!deletedOffer) {
            return res.status(404).json({ message: 'Offer not found.' });
        }
        res.status(200).json({ message: 'Offer deleted successfully.', offer: deletedOffer });
    } catch (error: any) {
        console.error('Error deleting offer:', error);
        res.status(500).json({ message: 'Failed to delete offer.', error: error.message });
    }
});

// @route   PATCH /api/admin/offers/:id/toggle-active
// @desc    Toggle offer active status
// @access  Private (Admin or higher)
router.patch('/:id/toggle-active', requireRole('admin'), async (req: Request, res: Response) => {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
        return res.status(400).json({ message: 'Invalid offer ID format.' });
    }
    try {
        // FIX: Explicitly cast the result of findById() to HydratedDocument<IOffer> | null
        const offer: HydratedDocument<IOffer> | null = await Offer.findById(id).exec() as HydratedDocument<IOffer> | null;
        if (!offer) {
            return res.status(404).json({ message: 'Offer not found.' });
        }
        offer.isActive = !offer.isActive; // Toggle the active status
        const updatedOffer = await offer.save() as HydratedDocument<IOffer>; // FIX: Assert type after save()
        res.status(200).json({ 
            message: `Offer status toggled to ${updatedOffer.isActive ? 'active' : 'inactive'}.`, 
            offer: updatedOffer 
        });
    } catch (error: any) {
        console.error('Error toggling offer active status:', error);
        res.status(500).json({ message: 'Failed to toggle offer active status.', error: error.message });
    }
});


export default router;