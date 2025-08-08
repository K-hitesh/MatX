// D:\Building Materials\project\server\routes\productQA.ts
import express, { Request, Response } from 'express';
import OpenAI from 'openai';
import mongoose, { HydratedDocument, Types } from 'mongoose'; // Import HydratedDocument and Types

// FIX: Import IProduct and IQA from custom.js
import { IProduct, IQA } from '../types/custom.js'; // IQA's userId will be made optional in custom.d.ts

import Product from '../models/Product.js'; // Product model
import QA from '../models/QA.js'; // QA model

const router = express.Router();

const OPENAI_API_KEY = process.env.OPENAI_API_KEY;
if (!OPENAI_API_KEY) {
    console.error('❌ FATAL ERROR: OPENAI_API_KEY environment variable is not defined for Product QA.');
    // process.exit(1); // Consider uncommenting in production for critical env vars
}
const openai = new OpenAI({ apiKey: OPENAI_API_KEY });

interface AskQuestionRequestBody {
    question: string;
}

// NOTE: If this route is called by an authenticated user, you might want to add `verifyToken` middleware
// and set `userId: authReq.user?._id` when creating newQA.
router.post('/:id/ask', async (req: Request<{ id: string }, {}, AskQuestionRequestBody>, res: Response) => {
    const { question } = req.body;
    const { id } = req.params;

    if (!question) {
        return res.status(400).json({ error: 'Question is required' });
    }
    if (!mongoose.Types.ObjectId.isValid(id)) {
        return res.status(400).json({ message: 'Invalid product ID format.' });
    }

    try {
        const product: HydratedDocument<IProduct> | null = await Product.findById(id).exec();
        if (!product) {
            return res.status(404).json({ error: 'Product not found' });
        }

        const prompt = `Answer this question about the product:\n\nProduct Name: ${product.name}\nDescription: ${product.description}\n\nQ: ${question}\nA:`;

        const chat = await openai.chat.completions.create({
            messages: [{ role: 'user', content: prompt }],
            model: 'gpt-3.5-turbo'
        });

        const answer = chat.choices[0].message?.content;
        if (!answer) {
            return res.status(500).json({ error: 'AI could not generate an answer.' });
        }

        // Define a placeholder/system user ID for AI answers.
        // In a real application, you'd fetch a dedicated AI user's ID from your database or config.
        const AI_ANSWERER_ID = process.env.AI_ANSWERER_ID || '60c72b2f9c1b4b001c8e4a1a'; // REPLACE with a real ObjectId for your AI user

        const newQA: HydratedDocument<IQA> = new QA({
            productId: new mongoose.Types.ObjectId(id),
            // userId: /* OPTIONAL: If the question is asked by a logged-in user, set req.user._id here */,
            question,
            answer: {
                text: answer,
                answeredBy: new mongoose.Types.ObjectId(AI_ANSWERER_ID), // Ensure this is a valid ObjectId from your DB
                answeredAt: new Date()
            },
            askedAt: new Date(),
            approved: true,
            isVisible: true,
        });
        await newQA.save();

        res.json({ question, answer });
    } catch (err: unknown) {
        console.error('Error in product QA:', err);
        if (err instanceof Error) {
            res.status(500).json({ error: 'Internal Server Error: ' + err.message });
        } else {
            res.status(500).json({ error: 'Internal Server Error: An unknown error occurred.' });
        }
    }
});

export default router;