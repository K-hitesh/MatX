// D:\Building Materials\project\server\routes\contentRoutes.ts

import express, { Request, Response, NextFunction, RequestHandler } from 'express'; // Import RequestHandler
import mongoose from 'mongoose'; // For ObjectId validation
// --- START CORRECTION for TS2835: Add .js extensions to relative imports and TS2614: ICategory export ---
// FIX: Assuming ICategory is a named export from Category.js
import Category, { ICategory } from '../models/Category.js';
// --- CRITICAL FIX: Import AuthenticatedRequest from custom-express.d.ts ---
import { AuthenticatedRequest } from '../types/custom.d.js';
// --- END CORRECTION ---

const router = express.Router();

// --- REMOVED: Local AuthenticatedRequest interface definition ---
// This interface is now imported from '../types/custom-express.d.js'
// to ensure a single, consistent definition across the project. This is a necessary removal
// to resolve the TS2430 conflict.

// Define interface for Create Category request body
interface CreateCategoryRequestBody {
    name: string;
    slug: string;
    description?: string;
    imageUrl?: string;
    parentCategory?: string; // ObjectId string
}

// Define interface for Update Category request body
interface UpdateCategoryRequestBody {
    name?: string;
    slug?: string;
    description?: string;
    imageUrl?: string; // Should be imageUrl
    parentCategory?: string | null;
    isActive?: boolean;
}

// --- Category Management ---

// @route   GET /api/admin/content/categories
// @desc    Get all categories
// @access  Private (Admin only)
const getAllCategoriesHandler: RequestHandler = async (req: Request, res: Response) => { // FIX: Use basic Request type
    const authReq = req as AuthenticatedRequest; // CRITICAL: Assert req type here
    try {
        const categories: ICategory[] = await Category.find().sort({ name: 1 }).exec();
        res.status(200).json(categories);
    } catch (err: unknown) {
        console.error('Error fetching categories for admin:', err);
        if (err instanceof Error) {
            res.status(500).json({ message: 'Failed to fetch categories.', error: err.message });
        } else {
            res.status(500).json({ message: 'Failed to fetch categories.', error: 'An unknown error occurred.' });
        }
    }
};
router.get('/categories', getAllCategoriesHandler);

// @route   POST /api/admin/content/categories
// @desc    Create a new category
// @access  Private (Admin only)
const createCategoryHandler: RequestHandler = async (req: Request, res: Response) => { // FIX: Use basic Request type
    const authReq = req as AuthenticatedRequest; // CRITICAL: Assert req type here
    const { name, slug, description, imageUrl, parentCategory } = authReq.body as CreateCategoryRequestBody; // Use authReq.body

    if (!name || !slug) {
        return res.status(400).json({ message: 'Category name and slug are required.' });
    }
    const formattedSlug = slug.toLowerCase().replace(/\s+/g, '-');

    try {
        const existingCategory: ICategory | null = await Category.findOne({ slug: formattedSlug }).exec();
        if (existingCategory) {
            return res.status(400).json({ message: 'Category slug must be unique.' });
        }
        if (parentCategory && !mongoose.Types.ObjectId.isValid(parentCategory)) {
            return res.status(400).json({ message: 'Invalid parent category ID format.' });
        }

        const newCategory = new Category({
            name,
            slug: formattedSlug,
            description,
            imageUrl,
            parentCategory: parentCategory ? new mongoose.Types.ObjectId(parentCategory) : null,
        });
        await newCategory.save();
        res.status(201).json({ message: 'Category created successfully.', category: newCategory });
    } catch (err: unknown) {
        console.error('Error creating category:', err);
        if (err instanceof Error) {
            res.status(500).json({ message: 'Failed to create category.', error: err.message });
        } else {
            res.status(500).json({ message: 'Failed to create category.', error: 'An unknown error occurred.' });
        }
    }
};
router.post('/categories', createCategoryHandler);

// @route   PUT /api/admin/content/categories/:id
// @desc    Update an existing category
// @access  Private (Admin only)
const updateCategoryHandler: RequestHandler = async (req: Request, res: Response) => { // FIX: Use basic Request type
    const authReq = req as AuthenticatedRequest; // CRITICAL: Assert req type here
    const { id } = authReq.params; // Use authReq.params
    const { name, slug, description, imageUrl, parentCategory } = authReq.body as UpdateCategoryRequestBody; // Use authReq.body

    if (!mongoose.Types.ObjectId.isValid(id)) {
        return res.status(400).json({ message: 'Invalid category ID format.' });
    }
    if (!name || !slug) {
        return res.status(400).json({ message: 'Category name and slug are required.' });
    }
    const formattedSlug = slug.toLowerCase().replace(/\s+/g, '-');
    if (parentCategory && !mongoose.Types.ObjectId.isValid(parentCategory)) {
        return res.status(400).json({ message: 'Invalid parent category ID format.' });
    }

    try {
        const existingCategoryWithSlug: ICategory | null = await Category.findOne({ slug: formattedSlug, _id: { $ne: id } }).exec();
        if (existingCategoryWithSlug) {
            return res.status(400).json({ message: 'Category slug must be unique.' });
        }

        const updateFields: Partial<ICategory> = {
            name,
            slug: formattedSlug,
            description,
            imageUrl,
            parentCategory: parentCategory ? new mongoose.Types.ObjectId(parentCategory) : null,
        };

        const updatedCategory: ICategory | null = await Category.findByIdAndUpdate(
            id,
            updateFields,
            { new: true, runValidators: true }
        ).exec();

        if (!updatedCategory) {
            return res.status(404).json({ message: 'Category not found.' });
        }
        res.status(200).json({ message: 'Category updated successfully.', category: updatedCategory });
    } catch (err: unknown) {
        console.error('Error updating category:', err);
        if (err instanceof Error) {
            res.status(500).json({ message: 'Failed to update category.', error: err.message });
        } else {
            res.status(500).json({ message: 'Failed to update category.', error: 'An unknown error occurred.' });
        }
    }
};
router.put('/categories/:id', updateCategoryHandler);

// @route   DELETE /api/admin/content/categories/:id
// @desc    Delete a category
// @access  Private (Admin only)
const deleteCategoryHandler: RequestHandler = async (req: Request, res: Response) => { // FIX: Use basic Request type
    const authReq = req as AuthenticatedRequest; // CRITICAL: Assert req type here
    const { id } = authReq.params; // Use authReq.params
    if (!mongoose.Types.ObjectId.isValid(id)) {
        return res.status(400).json({ message: 'Invalid category ID format.' });
    }

    try {
        const deletedCategory: ICategory | null = await Category.findByIdAndDelete(id).exec();
        if (!deletedCategory) {
            return res.status(404).json({ message: 'Category not found.' });
        }
        res.status(200).json({ message: 'Category deleted successfully.', category: deletedCategory });
    } catch (err: unknown) {
        console.error('Error deleting category:', err);
        if (err instanceof Error) {
            res.status(500).json({ message: 'Failed to delete category.', error: err.message });
        } else {
            res.status(500).json({ message: 'Failed to delete category.', error: 'An unknown error occurred.' });
        }
    }
};
router.delete('/categories/:id', deleteCategoryHandler);


// --- Static Page Management (Conceptual - requires StaticPage model) ---
// @route   GET /api/admin/content/static-pages
// @desc    Get all static pages
// @access  Private (Admin only)
router.get('/static-pages', async (req: Request, res: Response) => { // Restore original code
    // import StaticPage, { IStaticPage } from '../models/StaticPage.js'; // Uncomment if you have this model
    try {
        // const pages = await StaticPage.find().sort({ title: 1 }) as IStaticPage[];
        // res.status(501).json({ message: 'Not Implemented: Get static pages (requires StaticPage model)' });
        res.status(501).json({ message: 'Not Implemented: Get static pages (requires StaticPage model)' });
    } catch (err: unknown) {
        console.error('Error fetching static pages:', err);
        res.status(500).json({ message: 'Failed to fetch static pages.', error: (err as Error).message });
    }
});

// @route   POST /api/admin/content/static-pages
// @desc    Create a new static page
// @access  Private (Admin only)
router.post('/static-pages', async (req: Request, res: Response) => { // Restore original code
    const { title, slug, content, metaDescription, keywords, isPublished } = req.body;
    // ... validation and creation logic ...
    res.status(501).json({ message: 'Not Implemented: Create static page' });
});

// @route   PUT /api/admin/content/static-pages/:id
// @desc    Update an existing static page
// @access  Private (Admin only)
router.put('/static-pages/:id', async (req: Request, res: Response) => { // Restore original code
    const { id } = req.params;
    const { title, slug, content, metaDescription, keywords, isPublished } = req.body;
    // ... validation and update logic ...
    res.status(501).json({ message: 'Not Implemented: Update static page' });
});

// @route   DELETE /api/admin/content/static-pages/:id
// @desc    Delete a static page
// @access  Private (Admin only)
router.delete('/static-pages/:id', async (req: Request, res: Response) => { // Restore original code
    const { id } = req.params;
    // ... deletion logic ...
    res.status(501).json({ message: 'Not Implemented: Delete static page' });
});


// --- Blog Post Management (Conceptual - requires BlogPost model) ---
// @route   GET /api/admin/content/blog-posts
// @desc    Get all blog posts
// @access  Private (Admin only)
router.get('/blog-posts', async (req: Request, res: Response) => { // Restore original code
    // import BlogPost, { IBlogPost } from '../models/BlogPost.js'; // Uncomment if you have this model
    try {
        // const posts = await BlogPost.find().sort({ publishDate: -1 }) as IBlogPost[];
        // res.status(501).json({ message: 'Not Implemented: Get blog posts (requires BlogPost model)' });
        res.status(501).json({ message: 'Not Implemented: Get blog posts (requires BlogPost model)' });
    } catch (err: unknown) {
        console.error('Error fetching blog posts:', err);
        res.status(500).json({ message: 'Failed to fetch blog posts.', error: (err as Error).message });
    }
});

// @route   POST /api/admin/content/blog-posts
// @desc    Create a new blog post
// @access  Private (Admin only)
router.post('/blog-posts', async (req: Request, res: Response) => { // Restore original code
    const { title, slug, content, author, tags, isPublished, publishDate } = req.body;
    // ... validation and creation logic ...
    res.status(501).json({ message: 'Not Implemented: Create blog post' });
});

// @route   PUT /api/admin/content/blog-posts/:id
// @desc    Update an existing blog post
// @access  Private (Admin only)
router.put('/blog-posts/:id', async (req: Request, res: Response) => { // Restore original code
    const { id } = req.params;
    const { title, slug, content, author, tags, isPublished, publishDate } = req.body;
    // ... validation and update logic ...
    res.status(501).json({ message: 'Not Implemented: Update blog post' });
});

// @route   DELETE /api/admin/content/blog-posts/:id
// @desc    Delete a blog post
// @access  Private (Admin only)
router.delete('/blog-posts/:id', async (req: Request, res: Response) => { // Restore original code
    const { id } = req.params;
    // ... deletion logic ...
    res.status(501).json({ message: 'Not Implemented: Delete blog post' });
});


export default router;