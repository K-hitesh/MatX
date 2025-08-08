// D:\Building Materials\project\server\routes\reviews.ts

import express, { Request, Response } from 'express';
import mongoose, { HydratedDocument, PopulatedDoc, Types } from 'mongoose'; // Import mongoose, HydratedDocument, PopulatedDoc, Types
import OpenAI from 'openai'; // Assuming OpenAI is directly imported here

// FIX: Import interfaces from custom.js -> Changed to custom (removed .js)
import { IReview, IUser, IProduct } from '../types/custom.js';

// Import models as default imports (these are runtime values)
import Review from '../models/review.js'; // Corrected casing to 'Review', added .js
import Product from '../models/Product.js'; // Product model (needed for product._id in review schema)


const router = express.Router();

// --- CRITICAL FIX: Ensure OPENAI_API_KEY is defined ---
const OPENAI_API_KEY = process.env.OPENAI_API_KEY;
if (!OPENAI_API_KEY) {
    console.error('❌ FATAL ERROR: OPENAI_API_KEY environment variable is not defined for Reviews API.');
    // In a real app, you might want to exit or disable AI features gracefully
    // process.exit(1);
}
const openai = new OpenAI({ apiKey: OPENAI_API_KEY });
// --- END CRITICAL FIX ---


// Define interface for Submit Review request body
interface SubmitReviewRequestBody {
    productId: string; // Changed from 'product' to 'productId' to match common naming
    userId: string; // Changed from 'user' to 'userId' to match common naming
    rating: number;
    comment: string;
    image?: string;
}

// @route GET /api/reviews/product/:productId
// @desc Fetch reviews for a product
// @access Public
router.get('/product/:productId', async (req: Request<{ productId: string }>, res: Response) => { // Type req, res
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.productId)) {
            return res.status(400).json({ message: 'Invalid Product ID format.' });
        }
        // Use HydratedDocument for reviews type
        const reviews: HydratedDocument<IReview>[] = await Review.find({ product: req.params.productId })
            .populate('customer', 'name') // Populate customer (assuming 'customer' field in Review model)
            .exec(); // Add .exec()
        res.json(reviews);
    } catch (err: unknown) { // Explicitly type 'err' as unknown
        console.error('Error fetching reviews:', err);
        if (err instanceof Error) {
            res.status(500).json({ error: 'Failed to fetch reviews: ' + err.message });
        } else {
            res.status(500).json({ error: 'Failed to fetch reviews: An unknown error occurred.' });
        }
    }
});

// @route POST /api/reviews
// @desc Submit new review or update existing
// @access Public (or add authentication middleware)
router.post('/', async (req: Request<{}, {}, SubmitReviewRequestBody>, res: Response) => { // Type req, res
    try {
        const { productId, userId, rating, comment, image } = req.body; // Destructure with corrected names

        // Basic validation
        if (!productId || !mongoose.Types.ObjectId.isValid(productId)) {
            return res.status(400).json({ message: 'Valid Product ID is required.' });
        }
        if (!userId || !mongoose.Types.ObjectId.isValid(userId)) {
            return res.status(400).json({ message: 'Valid User ID is required.' });
        }
        if (rating === undefined || rating < 1 || rating > 5) { // Check rating validity
            return res.status(400).json({ message: 'Rating must be between 1 and 5.' });
        }
        if (!comment) { // Check comment content
            return res.status(400).json({ message: 'Review comment is required.' });
        }

        // Find existing review by product and user
        const existing: HydratedDocument<IReview> | null = await Review.findOne({ product: productId, customer: userId }).exec(); // Use HydratedDocument, and 'customer' field

        if (existing) {
            existing.rating = rating;
            existing.comment = comment;
            existing.image = image;
            await existing.save();
            return res.json({ message: 'Review updated', review: existing });
        }

        // Create new review
        const newReview: HydratedDocument<IReview> = await Review.create({ // Type newReview as HydratedDocument<IReview>
            product: new mongoose.Types.ObjectId(productId), // Convert to ObjectId
            customer: new mongoose.Types.ObjectId(userId), // Convert to ObjectId
            rating,
            comment,
            image
        });
        res.status(201).json({ message: 'Review submitted', review: newReview });
    } catch (err: unknown) { // Explicitly type 'err' as unknown
        console.error('Error submitting review:', err);
        if (err instanceof Error) {
            res.status(500).json({ error: 'Failed to submit review: ' + err.message });
        } else {
            res.status(500).json({ error: 'Failed to submit review: An unknown error occurred.' });
        }
    }
});

// @route POST /api/reviews/summary/:productId
// @desc AI-powered review summary
// @access Public
router.post('/summary/:productId', async (req: Request<{ productId: string }>, res: Response) => { // Type req, res
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.productId)) {
            return res.status(400).json({ message: 'Invalid Product ID format.' });
        }
        const { productId } = req.params;
        // Use HydratedDocument for reviews type
        const reviews: HydratedDocument<IReview>[] = await Review.find({ product: productId }).exec();

        if (!reviews.length) {
            return res.status(404).json({ error: 'No reviews found to summarize' });
        }

        const combinedText = reviews.map(r => `${r.rating}⭐: ${r.comment}`).join('\n'); // Use 'comment'
        const prompt = `Summarize the customer feedback below in 2-3 helpful bullet points:\n${combinedText}`;

        const completion = await openai.chat.completions.create({ // Correct OpenAI API call
            model: 'gpt-4',
            messages: [{ role: 'user', content: prompt }],
        });

        const summary = completion.choices[0].message?.content; // Use optional chaining
        if (!summary) {
            return res.status(500).json({ error: 'AI could not generate a summary.' });
        }
        res.json({ summary });
    } catch (err: unknown) { // Explicitly type 'err' as unknown
        console.error('AI Summary Error:', err);
        if (err instanceof Error) {
            res.status(500).json({ error: 'Failed to summarize reviews: ' + err.message });
        } else {
            res.status(500).json({ error: 'Failed to summarize reviews: An unknown error occurred.' });
        }
    }
});

export default router;
