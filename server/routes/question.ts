// D:\Building Materials\project\server\routes\question.ts

import express, { Request, Response } from 'express';
import mongoose from 'mongoose'; // Import mongoose for ObjectId.isValid

// --- CRITICAL CORRECTION: Import QA model and its interfaces from models/QA.js ---
import QA, { IQA, IAnswer } from '../models/QA.js'; // Corrected import path and named exports
// --- END CRITICAL CORRECTION ---

const router = express.Router();

// Define interface for Ask Question request body
interface AskQuestionRequestBody {
    productId: string; // Changed from 'product' to 'productId' for consistency with IQA
    userId: string;    // Changed from 'askedBy' to 'userId' for consistency with IQA
    question: string;
}

// Define interface for Answer Question request body
interface AnswerQuestionRequestBody {
    text: string;
    answeredBy: string; // User ObjectId string
}

// @route POST /api/question/ask
// @desc Ask a question
// @access Public (or add authentication middleware)
router.post('/ask', async (req: Request<{}, {}, AskQuestionRequestBody>, res: Response) => {
  try {
    const { productId, userId, question } = req.body; // Use productId, userId

    // Basic validation
    if (!productId || !mongoose.Types.ObjectId.isValid(productId)) {
        return res.status(400).json({ message: 'Valid Product ID is required.' });
    }
    if (!userId || !mongoose.Types.ObjectId.isValid(userId)) { // Use userId
        return res.status(400).json({ message: 'Valid User ID (userId) is required.' });
    }
    if (!question) {
        return res.status(400).json({ message: 'Question text is required.' });
    }

    const q: IQA = await QA.create({ // Use QA model and IQA interface
        productId: new mongoose.Types.ObjectId(productId), // Convert to ObjectId
        userId: new mongoose.Types.ObjectId(userId),     // Convert to ObjectId
        question,
        askedAt: new Date(), // Set askedAt
        approved: false,     // Default to false
        isVisible: true,     // Default to true
    });
    res.status(201).json(q);
  } catch (err: unknown) {
    console.error('Error asking question:', err);
    if (err instanceof Error) {
      res.status(500).json({ error: err.message });
    } else {
      res.status(500).json({ error: 'An unknown error occurred.' });
    }
  }
});

// @route GET /api/question/product/:productId
// @desc Get all Q&A for a product
// @access Public
router.get('/product/:productId', async (req: Request<{ productId: string }>, res: Response) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.productId)) {
        return res.status(400).json({ message: 'Invalid Product ID format.' });
    }
    const qna: IQA[] = await QA.find({ productId: req.params.productId, isVisible: true }) // Use QA model and IQA interface
      .populate('userId', 'name') // Populate user name (askedBy is now userId)
      .populate('answer.answeredBy', 'name') // Populate answerer's name
      .exec();
    res.json(qna);
  } catch (err: unknown) {
    console.error('Error fetching Q&A for product:', err);
    if (err instanceof Error) {
      res.status(500).json({ error: err.message });
    } else {
      res.status(500).json({ error: 'An unknown error occurred.' });
    }
  }
});

// @route PUT /api/question/answer/:id
// @desc Admin: Answer a question
// @access Private (Admin only - assuming middleware is applied upstream)
router.put('/answer/:id', async (req: Request<{ id: string }, {}, AnswerQuestionRequestBody>, res: Response) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
        return res.status(400).json({ message: 'Invalid Question ID format.' });
    }
    const { text, answeredBy } = req.body;

    if (!text) return res.status(400).json({ message: 'Answer text is required.' });
    if (!answeredBy || !mongoose.Types.ObjectId.isValid(answeredBy)) {
        return res.status(400).json({ message: 'Valid User ID (answeredBy) is required.' });
    }

    const question: IQA | null = await QA.findById(req.params.id).exec(); // Use QA model and IQA interface
    if (!question) return res.status(404).json({ message: 'Question not found' });

    // --- CRITICAL FIX: Assign answer as an IAnswer object ---
    question.answer = { // Assign the whole object
        text,
        answeredBy: new mongoose.Types.ObjectId(answeredBy), // Convert to ObjectId
        answeredAt: new Date()
    } as IAnswer; // Cast to IAnswer to satisfy TypeScript
    // --- END CRITICAL FIX ---

    // Mark the `answer` subdocument as modified. This is crucial for Mongoose
    // to detect changes within embedded objects and save them.
    question.markModified('answer');

    await question.save();
    res.json(question);
  } catch (err: unknown) {
    console.error('Error answering question:', err);
    if (err instanceof Error) {
      res.status(500).json({ error: err.message });
    } else {
      res.status(500).json({ error: 'An unknown error occurred.' });
    }
  }
});

export default router;
