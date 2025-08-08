// D:\Building Materials\project\server\routes\feedbackRoutes.ts

import express from 'express';
import type { Request, Response, NextFunction, RequestHandler } from 'express'; 
import mongoose, { Document, Types, PopulatedDoc, HydratedDocument } from 'mongoose'; 

// --- START MODEL IMPORTS (only default exports for models) ---
import Feedback from '../models/Feedback.js';
import User from '../models/User.js';
import Product from '../models/Product.js';
import Category from '../models/Category.js';
import GeneralSettings from '../models/GeneralSettings.js';
import IntegrationSettings from '../models/IntegrationSettings.js';
// --- END MODEL IMPORTS ---

// --- CRITICAL FIX: ALL INTERFACE IMPORTS FROM CUSTOM.D.TS ---
import type {
    AuthenticatedRequest,
    IFeedback,
    IUser,
    UserRole,
    IProduct,
    ICategory,
    IGeneralSettings,
    IIntegrationSettings,
    IProductRating 
} from '../types/custom.js'; 

// Auth middleware 
import { verifyToken, requireRole } from '../middleware/authMiddleware.js';

const router = express.Router();

// --- Helper for permissions based on UserRole ---
const roleHierarchy: { [key in UserRole]: number } = {
    'customer': 0, 'seller': 1, 'provider': 1, 'employee': 2, 'admin': 3, 'superadmin': 4,
};
const hasRequiredRole = (currentUserRole: UserRole | undefined, requiredLevel: 'employee' | 'admin' | 'superadmin'): boolean => {
    if (!currentUserRole) return false;
    return roleHierarchy[currentUserRole] >= roleHierarchy[requiredLevel];
};

// --- Interfaces for Request Bodies (from frontend) ---
interface SubmitFeedbackRequestBody {
    userId?: string;
    name?: string;
    email?: string;
    type: IFeedback['type'];
    subject?: string;
    message: string;
    productId?: string;
    rating?: number;
    isPublic?: boolean;
}

interface UpdateFeedbackStatusRequestBody {
    status: IFeedback['status'];
    adminNotes?: string;
}

interface UpdateGeneralSettingsRequestBody extends Partial<IGeneralSettings> {}
interface UpdateIntegrationSettingsRequestBody extends Partial<IGeneralSettings> {} // Assuming this was the intent as IGeneralSettings was used before


// --- Public / Customer-Facing Feedback Routes ---

// @route   POST /api/feedback/submit
router.post('/submit', async (req: Request<{}, {}, SubmitFeedbackRequestBody>, res: Response) => {
    const { userId, name, email, type, subject, message, productId, rating, isPublic } = req.body;

    if (!message || !type) {
        return res.status(400).json({ message: 'Message and feedback type are required.' });
    }
    if (!(req as AuthenticatedRequest).user && (!name || !email)) {
        return res.status(400).json({ message: 'Name and email are required for unauthenticated feedback.' });
    }
    if (rating !== undefined && (typeof rating !== 'number' || rating < 1 || rating > 5)) {
        return res.status(400).json({ message: 'Rating must be between 1 and 5.' });
    }
    if (productId && !mongoose.Types.ObjectId.isValid(productId)) {
        return res.status(400).json({ message: 'Invalid product ID format.' });
    }

    try {
        if (productId) {
            const product = await Product.findById(productId).exec();
            if (!product) {
                return res.status(404).json({ message: 'Product not found.' });
            }
        }

        const newFeedback = new Feedback({
            userId: (req as AuthenticatedRequest).user ? new Types.ObjectId((req as AuthenticatedRequest).user._id) : undefined,
            name: (req as AuthenticatedRequest).user?.name || name || 'Anonymous',
            email: (req as AuthenticatedRequest).user?.email || email || 'anonymous@example.com',
            type,
            subject,
            message,
            productId: productId ? new Types.ObjectId(productId) : undefined,
            rating,
            isPublic: isPublic ?? false,
            status: 'new',
        });

        const savedFeedback: HydratedDocument<IFeedback> = await newFeedback.save() as HydratedDocument<IFeedback>; // Keep this cast, it's often needed

        // If it's a product review, update the product's average rating
        if (savedFeedback.type === 'product_review' && savedFeedback.productId && savedFeedback.rating) {
            const productToUpdate = await Product.findById(savedFeedback.productId).exec();
            if (productToUpdate) {
                const publicReviews: HydratedDocument<IFeedback>[] = await Feedback.find({
                    productId: savedFeedback.productId,
                    type: 'product_review',
                    isPublic: true,
                    rating: { $exists: true, $ne: null },
                    status: 'resolved' 
                }).exec() as HydratedDocument<IFeedback>[]; // Keep this cast

                const totalRating = publicReviews.reduce((sum, review) => sum + (review.rating || 0), 0);
                const ratingCount = publicReviews.length;

                productToUpdate.rating = {
                    average: ratingCount > 0 ? totalRating / ratingCount : 0,
                    count: ratingCount
                } as IProductRating; 
                productToUpdate.markModified('rating'); 
                await productToUpdate.save();
            }
        }

        res.status(201).json({ message: 'Feedback submitted successfully. Thank you!', feedback: newFeedback });
    } catch (error: unknown) {
        console.error('Error submitting feedback:', error);
        if (error instanceof Error) {
            return res.status(500).json({ message: 'Failed to submit feedback.', error: error.message });
        } else {
            return res.status(500).json({ message: 'Failed to submit feedback.', error: 'An unknown error occurred.' });
        }
    }
});

// @route   GET /api/feedback/public/product/:productId
router.get('/public/product/:productId', async (req: Request<{ productId: string }>, res: Response) => { 
    const { productId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(productId)) {
        return res.status(400).json({ message: 'Invalid product ID format.' });
    }

    try {
        const publicReviews: HydratedDocument<IFeedback>[] = await Feedback.find({
            productId: productId,
            type: 'product_review',
            isPublic: true,
            status: 'resolved',
        }).sort({ createdAt: -1 }).exec() as HydratedDocument<IFeedback>[]; // Keep this cast
        res.status(200).json(publicReviews); 
    } catch (error: unknown) {
        console.error('Error fetching public product reviews:', error);
        if (error instanceof Error) {
            return res.status(500).json({ message: 'Failed to fetch public product reviews.', error: error.message });
        } else {
            return res.status(500).json({ message: 'Failed to fetch public product reviews.', error: 'An unknown error occurred.' });
        }
    }
});


// --- ADMIN-SPECIFIC ROUTES ---

// @route   GET /api/admin/feedback/
router.get('/', verifyToken, requireRole('employee'), async (req: Request, res: Response) => { 
    const authReq = req as AuthenticatedRequest;
    const { status, type, productId } = authReq.query;

    const query: mongoose.FilterQuery<IFeedback> = {};
    if (status) query.status = status as IFeedback['status'];
    if (type) query.type = type as IFeedback['type'];
    if (productId && mongoose.Types.ObjectId.isValid(productId as string)) {
        query.productId = new Types.ObjectId(productId as string);
    }

    try {
        const feedbacks: HydratedDocument<IFeedback>[] = await Feedback.find(query)
            .populate('userId', 'name email')
            .populate('productId', 'name images')
            .sort({ createdAt: -1 })
            .exec() as HydratedDocument<IFeedback>[]; // Keep this cast
        res.status(200).json(feedbacks); 
    } catch (error: unknown) {
        console.error('Error fetching all feedback for admin:', error);
        if (error instanceof Error) {
            return res.status(500).json({ message: 'Failed to fetch feedback entries.', error: error.message });
        } else {
            return res.status(500).json({ message: 'Failed to fetch feedback entries.', error: 'An unknown error occurred.' });
        }
    }
});

// @route   GET /api/admin/feedback/:id
router.get('/:id', verifyToken, requireRole('employee'), async (req: Request<{ id: string }>, res: Response) => { 
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
        return res.status(400).json({ message: 'Invalid feedback ID format.' });
    }

    try {
        const feedback: HydratedDocument<IFeedback> | null = await Feedback.findById(id)
            .populate('userId', 'name email')
            .populate('productId', 'name')
            .exec() as HydratedDocument<IFeedback> | null; // Keep this cast
        if (!feedback) {
            return res.status(404).json({ message: 'Feedback entry not found.' });
        }
        res.status(200).json(feedback); 
    } catch (error: unknown) {
        console.error('Error fetching single feedback for admin:', error);
        if (error instanceof Error) {
            return res.status(500).json({ message: 'Failed to fetch feedback details.', error: error.message });
        } else {
            return res.status(500).json({ message: 'Failed to fetch feedback details.', error: 'An unknown error occurred.' });
        }
    }
});

// @route   PATCH /api/admin/feedback/:id/status
router.patch('/:id/status', verifyToken, requireRole('admin'), async (req: Request<{ id: string }, {}, UpdateFeedbackStatusRequestBody>, res: Response) => { 
    const { id } = req.params;
    const { status, adminNotes } = req.body;

    const validStatuses: IFeedback['status'][] = ['new', 'in_review', 'resolved', 'archived'];
    if (!status || !validStatuses.includes(status)) {
        return res.status(400).json({ message: `Invalid status provided. Must be one of: ${validStatuses.join(', ')}.` });
    }
    if (!mongoose.Types.ObjectId.isValid(id)) {
        return res.status(400).json({ message: 'Invalid feedback ID format.' });
    }

    try {
        const feedbackToUpdate: HydratedDocument<IFeedback> | null = await Feedback.findById(id).exec() as HydratedDocument<IFeedback> | null; // Keep this cast
        if (!feedbackToUpdate) {
            return res.status(404).json({ message: 'Feedback entry not found.' });
        }

        feedbackToUpdate.status = status;
        if (adminNotes !== undefined) {
            feedbackToUpdate.moderatorNotes = adminNotes;
        }
        const updatedFeedback = await feedbackToUpdate.save(); 

        // If a product review is resolved/public, re-calculate product rating
        if (updatedFeedback.type === 'product_review' && updatedFeedback.productId && updatedFeedback.isPublic && updatedFeedback.status === 'resolved' && updatedFeedback.rating) {
            const product = await Product.findById(updatedFeedback.productId).exec();
            if (product) {
                const publicReviews: HydratedDocument<IFeedback>[] = await Feedback.find({
                    productId: updatedFeedback.productId,
                    type: 'product_review',
                    isPublic: true,
                    rating: { $exists: true, $ne: null },
                    status: 'resolved'
                }).exec() as HydratedDocument<IFeedback>[]; // Keep this cast
                const totalRating = publicReviews.reduce((sum, review) => sum + (review.rating || 0), 0);
                const ratingCount = publicReviews.length;
                product.rating = {
                    average: ratingCount > 0 ? totalRating / ratingCount : 0,
                    count: ratingCount
                } as IProductRating;
                product.markModified('rating');
                await product.save();
            }
        }

        res.status(200).json({ message: `Feedback ${id} status updated to ${status}.`, feedback: updatedFeedback }); 
    } catch (error: unknown) {
        console.error('Error updating feedback status:', error);
        if (error instanceof Error) {
            return res.status(500).json({ message: 'Failed to update feedback status.', error: error.message });
        } else {
            return res.status(500).json({ message: 'Failed to update feedback status.', error: 'An unknown error occurred.' });
        }
    }
});

// @route   PATCH /api/admin/feedback/:id/toggle-public
router.patch('/:id/toggle-public', verifyToken, requireRole('admin'), async (req: Request<{ id: string }>, res: Response) => {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
        return res.status(400).json({ message: 'Invalid feedback ID format.' });
    }

    try {
        const feedbackEntry: HydratedDocument<IFeedback> | null = await Feedback.findById(id).exec() as HydratedDocument<IFeedback> | null; // Keep this cast
        if (!feedbackEntry) {
            return res.status(404).json({ message: 'Feedback entry not found.' });
        }

        if (feedbackEntry.type !== 'product_review') {
            return res.status(400).json({ message: 'Cannot toggle public visibility for non-product review feedback types.' });
        }
        // Ensure review is resolved before making it public
        if (feedbackEntry.status !== 'resolved' && !feedbackEntry.isPublic) { 
            return res.status(400).json({ message: 'Only "resolved" product reviews can be made public.' });
        }

        feedbackEntry.isPublic = !feedbackEntry.isPublic;
        await feedbackEntry.save();

        // Recalculate product rating if visibility changed
        if (feedbackEntry.productId && feedbackEntry.rating) {
            const product = await Product.findById(feedbackEntry.productId).exec();
            if (product) {
                const publicReviews: HydratedDocument<IFeedback>[] = await Feedback.find({
                    productId: feedbackEntry.productId,
                    type: 'product_review',
                    isPublic: true,
                    rating: { $exists: true, $ne: null },
                    status: 'resolved'
                }).exec() as HydratedDocument<IFeedback>[]; // Keep this cast
                const totalRating = publicReviews.reduce((sum, review) => sum + (review.rating || 0), 0);
                const ratingCount = publicReviews.length;

                product.rating = {
                    average: ratingCount > 0 ? totalRating / ratingCount : 0,
                    count: ratingCount
                } as IProductRating;
                product.markModified('rating');
                await product.save();
            }
        }
        
        res.status(200).json({ 
            message: `Product review ${id} visibility toggled to ${feedbackEntry.isPublic ? 'public' : 'private'}.`,
            feedback: feedbackEntry
        });
    } catch (error: unknown) {
        console.error('Error toggling product review visibility:', error);
        if (error instanceof Error) {
            return res.status(500).json({ message: 'Failed to toggle public status.', error: error.message });
        } else {
            return res.status(500).json({ message: 'Failed to toggle public status.', error: 'An unknown error occurred.' });
        }
    }
});


// @route   DELETE /api/admin/feedback/:id
router.delete('/:id', verifyToken, requireRole('admin'), async (req: Request<{ id: string }>, res: Response) => {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
        return res.status(400).json({ message: 'Invalid feedback ID format.' });
    }

    try {
        const deletedFeedback: HydratedDocument<IFeedback> | null = await Feedback.findByIdAndDelete(id).exec() as HydratedDocument<IFeedback> | null; // Keep this cast
        if (!deletedFeedback) {
            return res.status(404).json({ message: 'Feedback entry not found.' });
        }

        if (deletedFeedback.type === 'product_review' && deletedFeedback.productId) {
            const product = await Product.findById(deletedFeedback.productId).exec();
            if (product) {
                const publicReviews: HydratedDocument<IFeedback>[] = await Feedback.find({
                    productId: deletedFeedback.productId,
                    type: 'product_review',
                    isPublic: true,
                    rating: { $exists: true, $ne: null },
                    status: 'resolved'
                }).exec() as HydratedDocument<IFeedback>[]; // Keep this cast
                const totalRating = publicReviews.reduce((sum, review) => sum + (review.rating || 0), 0);
                const ratingCount = publicReviews.length;

                product.rating = {
                    average: ratingCount > 0 ? totalRating / ratingCount : 0,
                    count: ratingCount
                } as IProductRating;
                product.markModified('rating');
                await product.save();
            }
        }

        res.status(200).json({ message: `Feedback ${id} deleted successfully.`, feedback: deletedFeedback }); 
    } catch (error: unknown) {
        console.error('Error deleting feedback:', error);
        if (error instanceof Error) {
            return res.status(500).json({ message: 'Failed to delete feedback.', error: error.message });
        } else {
            return res.status(500).json({ message: 'Failed to delete feedback.', error: 'An unknown error occurred.' });
        }
    }
});

// @route   GET /api/admin/feedback/flagged-reports
router.get('/flagged-reports', verifyToken, requireRole('admin'), async (req: Request, res: Response) => {
    try {
        const newAndInReviewFeedback: HydratedDocument<IFeedback>[] = await Feedback.find({ status: { $in: ['new', 'in_review'] } })
            .populate('userId', 'name email')
            .populate('productId', 'name images')
            .sort({ createdAt: 1 }) 
            .limit(10) 
            .exec() as HydratedDocument<IFeedback>[]; // Keep this cast

        if (newAndInReviewFeedback.length > 0) {
            return res.status(200).json({
                message: 'Recent feedback for review (acting as "flagged reports").',
                reports: newAndInReviewFeedback
            });
        }

        // Fallback mock data if no actual new/in_review feedback exists
        // FIX: Directly cast the array of new Feedback instances to HydratedDocument<IFeedback>[]
        const mockFlaggedReports: HydratedDocument<IFeedback>[] = [
            new Feedback({ 
                _id: new Types.ObjectId(), 
                type: 'bug_report', 
                subject: 'Login broken on iOS', 
                message: 'App crashes when trying to login on iPhone 15.', 
                status: 'new', 
                createdAt: new Date(Date.now() - 3600 * 1000 * 24), 
                updatedAt: new Date(Date.now() - 3600 * 1000 * 24), 
                // For userId, if the model expects an ObjectId reference, provide it.
                // If your mock *response* needs to simulate a populated object, you might do:
                // userId: { _id: new Types.ObjectId(), name: 'Demo User', email: 'demo@example.com' } as PopulatedDoc<IUser, Types.ObjectId>,
                // However, directly constructing with { _id: ObjectId, name: '...', email: '...' } for a populated field
                // is not what Mongoose expects in the constructor. It expects the ObjectId reference.
                // If you want to simulate a populated document, you often need to mock the full HydratedDocument structure
                // or ensure your IFeedback can accept a partial IUser for userId (which it currently does not).
                // Sticking to just the ObjectId for the constructor:
                userId: new Types.ObjectId(), 
                isPublic: false, 
                moderatorNotes: 'Initial report' 
            }) as HydratedDocument<IFeedback>, // Explicitly cast each new Feedback instance
            new Feedback({ 
                _id: new Types.ObjectId(), 
                type: 'feature_request', 
                subject: 'Add dark mode', 
                message: 'Would love to see a dark mode option in the app settings.', 
                status: 'in_review', 
                createdAt: new Date(Date.now() - 3600 * 1000 * 48), 
                updatedAt: new Date(Date.now() - 3600 * 1000 * 48), 
                userId: new Types.ObjectId(), 
                isPublic: false, 
                moderatorNotes: 'Initial request' 
            }) as HydratedDocument<IFeedback> // Explicitly cast each new Feedback instance
        ];

        return res.status(200).json({
            message: 'No recent reports found, returning mock data for demonstration.',
            reports: mockFlaggedReports
        });

    } catch (error: unknown) {
        console.error('Error fetching flagged reports:', error);
        if (error instanceof Error) {
            return res.status(500).json({ message: 'Failed to fetch flagged reports.', error: error.message });
        } else {
            return res.status(500).json({ message: 'Failed to fetch flagged reports.', error: 'An unknown error occurred.' });
        }
    }
});


// --- Content Management Routes (Categories) ---
// These routes assume they are part of a larger admin content management section
// and are prefixed by something like /api/admin/content in the main admin.ts router

// @route   GET /api/admin/content/categories
router.get('/categories', verifyToken, requireRole('admin'), async (req: Request, res: Response) => {
    try {
        const categories: HydratedDocument<ICategory>[] = await Category.find().sort({ name: 1 }).exec();
        res.status(200).json(categories);
    } catch (error: unknown) {
        console.error('Error fetching categories:', error);
        if (error instanceof Error) {
            return res.status(500).json({ message: 'Failed to fetch categories.', error: error.message });
        } else {
            return res.status(500).json({ message: 'Failed to fetch categories.', error: 'An unknown error occurred.' });
        }
    }
});

// @route   POST /api/admin/content/categories
router.post('/categories', verifyToken, requireRole('admin'), async (req: Request, res: Response) => {
    const { name, slug, description, imageUrl, parentCategory } = req.body;

    if (!name || !slug) {
        return res.status(400).json({ message: 'Category name and slug are required.' });
    }
    if (parentCategory && !mongoose.Types.ObjectId.isValid(parentCategory)) {
        return res.status(400).json({ message: 'Invalid parent category ID format.' });
    }

    try {
        const existingCategory = await Category.findOne({ $or: [{ name: new RegExp(`^${name}$`, 'i') }, { slug: new RegExp(`^${slug}$`, 'i') }] }).exec();
        if (existingCategory) {
            return res.status(400).json({ message: 'Category with this name or slug already exists.' });
        }

        const newCategory = new Category({
            name,
            slug,
            description,
            imageUrl,
            parentCategory: parentCategory ? new Types.ObjectId(parentCategory) : undefined,
        });

        await newCategory.save();
        res.status(201).json({ message: 'Category created successfully.', category: newCategory });
    } catch (error: unknown) {
        console.error('Error creating category:', error);
        if (error instanceof Error) {
            res.status(500).json({ message: 'Failed to create category.', error: error.message });
        } else {
            res.status(500).json({ message: 'Failed to create category.', error: 'An unknown error occurred.' });
        }
    }
});

// @route   PUT /api/admin/content/categories/:id
router.put('/categories/:id', verifyToken, requireRole('admin'), async (req: Request, res: Response) => {
    const { id } = req.params;
    const { name, slug, description, imageUrl, parentCategory } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
        return res.status(400).json({ message: 'Invalid category ID format.' });
    }
    if (!name || !slug) {
        return res.status(400).json({ message: 'Category name and slug are required.' });
    }
    if (parentCategory && !mongoose.Types.ObjectId.isValid(parentCategory)) {
        return res.status(400).json({ message: 'Invalid parent category ID format.' });
    }

    try {
        const categoryToUpdate = await Category.findById(id).exec();
        if (!categoryToUpdate) {
            return res.status(404).json({ message: 'Category not found.' });
        }

        // Check for duplicate name/slug if changed (excluding current category)
        const existingDuplicate = await Category.findOne({
            $and: [
                { _id: { $ne: categoryToUpdate._id } },
                { $or: [{ name: new RegExp(`^${name}$`, 'i') }, { slug: new RegExp(`^${slug}$`, 'i') }] }
            ]
        }).exec();
        if (existingDuplicate) {
            return res.status(400).json({ message: 'Another category with this name or slug already exists.' });
        }

        categoryToUpdate.name = name;
        categoryToUpdate.slug = slug;
        categoryToUpdate.description = description;
        categoryToUpdate.imageUrl = imageUrl;
        categoryToUpdate.parentCategory = parentCategory ? new Types.ObjectId(parentCategory) : undefined;

        await categoryToUpdate.save();
        res.status(200).json({ message: 'Category updated successfully.', category: categoryToUpdate });
    } catch (error: unknown) {
        console.error('Error updating category:', error);
        if (error instanceof Error) {
            res.status(500).json({ message: 'Failed to update category.', error: error.message });
        } else {
            res.status(500).json({ message: 'Failed to update category.', error: 'An unknown error occurred.' });
        }
    }
});

// @route   DELETE /api/admin/content/categories/:id
router.delete('/categories/:id', verifyToken, requireRole('admin'), async (req: Request, res: Response) => {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
        return res.status(400).json({ message: 'Invalid category ID format.' });
    }

    try {
        const productsCount = await Product.countDocuments({ category: id }).exec();
        const subcategoriesCount = await Category.countDocuments({ parentCategory: id }).exec();

        if (productsCount > 0) {
            return res.status(400).json({ message: `Cannot delete category: ${productsCount} products are linked to it.` });
        }
        if (subcategoriesCount > 0) {
            return res.status(400).json({ message: `Cannot delete category: ${subcategoriesCount} subcategories are linked to it.` });
        }

        const deletedCategory = await Category.findByIdAndDelete(id).exec();
        if (!deletedCategory) {
            return res.status(404).json({ message: 'Category not found.' });
        }
        res.status(200).json({ message: 'Category deleted successfully.', category: deletedCategory });
    } catch (error: unknown) {
        console.error('Error deleting category:', error);
        if (error instanceof Error) {
            res.status(500).json({ message: 'Failed to delete category.', error: error.message });
        } else {
            res.status(500).json({ message: 'Failed to delete category.', error: 'An unknown error occurred.' });
        }
    }
});


// --- Static Page Management (Live endpoints - requires StaticPage model) ---
// These routes assume a StaticPage model and collection exists
// You will need to create: D:\Building Materials\project\server\src\models\StaticPage.ts
// And import it: import StaticPage, { IStaticPage } from '../models/StaticPage.js';

// @route   GET /api/admin/content/static-pages
router.get('/static-pages', verifyToken, requireRole('admin'), async (req: Request, res: Response) => {
    try {
        res.status(501).json({ message: 'Not Implemented: Get static pages (requires StaticPage model)' });
    } catch (error: unknown) {
        console.error('Error fetching static pages:', error);
        if (error instanceof Error) {
            return res.status(500).json({ message: 'Failed to fetch static pages.', error: error.message });
        } else {
            return res.status(500).json({ message: 'Failed to fetch static pages.', error: 'An unknown error occurred.' });
        }
    }
});

// @route   POST /api/admin/content/static-pages
router.post('/static-pages', verifyToken, requireRole('admin'), async (req: Request, res: Response) => {
    res.status(501).json({ message: 'Not Implemented: Create static page' });
});

// @route   PUT /api/admin/content/static-pages/:id
router.put('/static-pages/:id', verifyToken, requireRole('admin'), async (req: Request, res: Response) => {
    res.status(501).json({ message: 'Not Implemented: Update static page' });
});

// @route   DELETE /api/admin/content/static-pages/:id
router.delete('/static-pages/:id', verifyToken, requireRole('admin'), async (req: Request, res: Response) => {
    res.status(501).json({ message: 'Not Implemented: Delete static page' });
});


// --- Blog Post Management (Live endpoints - requires BlogPost model) ---
// These routes assume a BlogPost model and collection exists
// You will need to create: D:\Building Materials\project\server\src\models\BlogPost.ts
// And import it: import BlogPost, { IBlogPost } from '../models/BlogPost.js';

// @route   GET /api/admin/content/blog-posts
router.get('/blog-posts', verifyToken, requireRole('admin'), async (req: Request, res: Response) => {
    try {
        res.status(501).json({ message: 'Not Implemented: Get blog posts (requires BlogPost model)' });
    } catch (error: unknown) {
        console.error('Error fetching blog posts:', error);
        if (error instanceof Error) {
            return res.status(500).json({ message: 'Failed to fetch blog posts.', error: error.message });
        } else {
            return res.status(500).json({ message: 'Failed to fetch blog posts.', error: 'An unknown error occurred.' });
        }
    }
});

// @route   POST /api/admin/content/blog-posts
router.post('/blog-posts', verifyToken, requireRole('admin'), async (req: Request, res: Response) => {
    res.status(501).json({ message: 'Not Implemented: Create blog post' });
});

// @route   PUT /api/admin/content/blog-posts/:id
router.put('/blog-posts/:id', verifyToken, requireRole('admin'), async (req: Request, res: Response) => {
    res.status(501).json({ message: 'Not Implemented: Update blog post' });
});

// @route   DELETE /api/admin/content/blog-posts/:id
router.delete('/blog-posts/:id', verifyToken, requireRole('admin'), async (req: Request, res: Response) => {
    res.status(501).json({ message: 'Not Implemented: Delete blog post' });
});


export default router;