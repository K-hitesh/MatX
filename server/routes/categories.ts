import express, { Request, Response } from 'express'; // Import Request and Response types
import Category, { ICategory } from '../models/Category.js'; // --- CORRECTION 1: Add .js extension and import ICategory ---

const router = express.Router();

// @route GET /api/categories
// @desc Get all categories
// @access Public
router.get('/', async (req: Request, res: Response) => { // --- CORRECTION 2: Explicitly type req and res ---
  try {
    // Type the result with ICategory[] and add .exec()
    const categories: ICategory[] = await Category.find({ isActive: true })
      .sort({ sortOrder: 1, name: 1 })
      .exec(); // Add .exec()
    res.json(categories);
  } catch (error: unknown) { // --- CORRECTION 3: Explicitly type 'error' as unknown ---
    console.error('Error fetching all categories:', error);
    if (error instanceof Error) {
      res.status(500).json({ message: 'Server error', error: error.message });
    } else {
      res.status(500).json({ message: 'Server error', error: 'An unknown error occurred.' });
    }
  }
});

// @route GET /api/categories/:slug
// @desc Get category by slug
// @access Public
router.get('/:slug', async (req: Request<{ slug: string }>, res: Response) => { // --- CORRECTION 2: Explicitly type req and res ---
  try {
    // Type the result with ICategory | null and add .exec()
    const category: ICategory | null = await Category.findOne({
      slug: req.params.slug,
      isActive: true
    }).exec(); // Add .exec()

    if (!category) {
      return res.status(404).json({ message: 'Category not found' });
    }

    res.json(category);
  } catch (error: unknown) { // --- CORRECTION 3: Explicitly type 'error' as unknown ---
    console.error('Error fetching category by slug:', error);
    if (error instanceof Error) {
      res.status(500).json({ message: 'Server error', error: error.message });
    } else {
      res.status(500).json({ message: 'Server error', error: 'An unknown error occurred.' });
    }
  }
});

export default router;