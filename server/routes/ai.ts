// D:\Building Materials\project\server\src\routes\ai.ts

import express, { Request, Response, NextFunction, RequestHandler } from 'express';
import dotenv from 'dotenv';
import { OpenAI } from 'openai';
import Product from '../models/Product.js'; // To fetch product details if needed
import { customerAuthMiddleware } from '../middleware/authMiddleware.js'; // Assuming authentication middleware
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import cloudinary from 'cloudinary';
// FIX: Corrected import to 'custom.d.ts' and using `import type`
import type { AuthenticatedRequest, IProduct } from 'custom.d.ts';

dotenv.config();
const router = express.Router();

// Ensure OPENAI_API_KEY is available and cast it to string
const OPENAI_API_KEY = process.env.OPENAI_API_KEY;
if (!OPENAI_API_KEY) {
    console.error('❌ FATAL ERROR: OPENAI_API_KEY environment variable is not set in routes/ai.ts!');
    process.exit(1);
}
const openai = new OpenAI({ apiKey: OPENAI_API_KEY });

// Helper to get __dirname in ES module scope
const currentFileUrl = import.meta.url;
// For Windows paths, need to remove 'file:///' prefix and ensure backslashes are handled
const __filename = path.resolve(currentFileUrl.replace('file:///', ''));
const __dirname = path.dirname(__filename);


// --- Multer Configuration for local temporary storage for AI image analysis ---
const aiUploadDir = path.join(__dirname, '..', '..', 'uploads', 'ai_analysis_images');
if (!fs.existsSync(aiUploadDir)) {
    fs.mkdirSync(aiUploadDir, { recursive: true });
}

const aiStorage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, aiUploadDir);
    },
    filename: (req, file, cb) => {
        cb(null, `ai-image-${Date.now()}${path.extname(file.originalname)}`);
    },
});

const aiUpload = multer({ storage: aiStorage });

// --- Cloudinary Configuration (if using for image uploads for AI analysis) ---
cloudinary.v2.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
});

// --- Mock AI Vision Service (CONCEPTUAL) ---
const simulateAIGenerateProductDetails = async (imageUrls: string[], productName: string): Promise<{ description: string; tags: string[] } | null> => {
    console.log(`[AI Product Details Service] Simulating generation for "${productName}" with ${imageUrls.length} images.`);
    await new Promise(resolve => setTimeout(resolve, 5000)); // Simulate 5-second processing

    if (Math.random() > 0.1) { // 90% chance of success
        const dummyDescription = `This high-quality ${productName.toLowerCase()} offers exceptional durability and a sleek design, perfect for modern living spaces. Its versatile nature makes it an ideal addition to any home decor, blending seamlessly with various styles. Enjoy comfort and elegance combined.`;
        const dummyTags = ['modern', 'durable', 'home decor', 'versatile', productName.toLowerCase().replace(/\s/g, '')];
        console.log(`[AI Product Details Service] Simulated description generated for ${productName}.`);
        return { description: dummyDescription, tags: dummyTags };
    } else {
        console.warn(`[AI Product Details Service] Simulated description generation failed for ${productName}.`);
        return null;
    }
};


// @route   POST /api/ai/chat
// @desc    General AI chat endpoint (existing)
// @access  Private (customerAuthMiddleware)
const chatRouteHandler: RequestHandler = async (req, res) => {
    const authReq = req as AuthenticatedRequest; // Assert req type here
    const { message, chatHistory } = authReq.body;

    try {
        const messages: OpenAI.Chat.Completions.ChatCompletionMessageParam[] = [
            { role: 'system', content: 'You are a helpful AR home decor assistant. Provide concise and friendly advice. Keep responses under 100 words.' },
            ...(chatHistory || []),
            { role: 'user', content: message }
        ];

        const completion = await openai.chat.completions.create({
            model: "gpt-3.5-turbo",
            messages: messages,
            max_tokens: 150,
        });

        const aiResponse = completion.choices[0].message.content;
        res.json({ response: aiResponse });
    } catch (error: unknown) {
        console.error('Error calling OpenAI chat API:', error);
        res.status(500).json({ message: 'Failed to get AI response', error: (error instanceof Error) ? error.message : 'An unknown error occurred' });
    }
};
router.post('/chat', customerAuthMiddleware, chatRouteHandler);

// @route   POST /api/ai/layout-suggestion (Existing route)
// @desc    Generate AI-powered layout suggestions for a room
// @access  Private (customerAuthMiddleware)
const layoutSuggestionRouteHandler: RequestHandler = async (req, res) => {
    const authReq = req as AuthenticatedRequest; // Assert req type here
    const { roomDescription, existingProductsInScene, desiredStyle } = authReq.body;

    try {
        let prompt = `As an expert interior designer and space planner, suggest an optimal furniture layout for a room.`;

        if (roomDescription) {
            prompt += ` The user describes the room as: "${roomDescription}".`;
        } else {
            prompt += ` The user has not provided a detailed room description. Assume a standard rectangular room.`;
        }

        if (existingProductsInScene && existingProductsInScene.length > 0) {
            const productNames = existingProductsInScene.map((p: { name?: string }) => p.name || 'an item').join(', ');
            prompt += ` Existing furniture in the room includes: ${productNames}. Incorporate these into the layout.`;
        } else {
            prompt += ` There is no existing furniture.`;
        }

        if (desiredStyle) {
            prompt += ` The desired aesthetic style is: "${desiredStyle}".`;
        } else {
            prompt += ` The user has no specific style preference. Suggest a functional and aesthetically pleasing layout.`;
        }

        prompt += ` Provide a brief, actionable layout plan (e.g., "Place sofa against longest wall, coffee table 40cm in front, floor lamp in corner"). Focus on placement, flow, and key furniture types. Be concise, max 200 words. Do NOT suggest specific product IDs or prices.`;

        const completion = await openai.chat.completions.create({
            model: "gpt-3.5-turbo",
            messages: [{ role: 'user', content: prompt }],
            max_tokens: 250,
        });

        const aiSuggestion = completion.choices[0].message.content;
        res.json({ suggestion: aiSuggestion });

    } catch (error: unknown) {
        console.error('Error calling OpenAI for layout suggestion:', error);
        res.status(500).json({ message: 'Failed to get AI layout suggestion', error: (error instanceof Error) ? error.message : 'An unknown error occurred' });
    }
};
router.post('/layout-suggestion', customerAuthMiddleware, layoutSuggestionRouteHandler);


// @route   POST /api/ai/generate-product-details (NEW ROUTE)
// @desc    Generate product description and tags from 2D images using AI
// @access  Private (customerAuthMiddleware - assuming seller/admin role check is done in middleware or frontend)
const generateProductDetailsRouteHandler: RequestHandler = async (req, res) => {
    const authReq = req as AuthenticatedRequest;
    const files = authReq.files;
    const productName = authReq.body.productName || 'a product';

    if (!files || files.length === 0) {
        return res.status(400).json({ message: 'No image files uploaded for AI analysis.' });
    }

    try {
        const imageUrls: string[] = [];
        const newFilesToUpload = Array.isArray(files) ? files : (typeof files === 'object' && files !== null ? Object.values(files).flat() : []);

        for (const file of newFilesToUpload) {
            const uploadRes = await cloudinary.v2.uploader.upload(file.path, {
                folder: `buildmart/ai_product_analysis`,
                resource_type: 'image',
            });
            imageUrls.push(uploadRes.secure_url);
            fs.unlinkSync(file.path);
        }

        const aiGeneratedDetails = await simulateAIGenerateProductDetails(imageUrls, productName);

        if (aiGeneratedDetails) {
            res.status(200).json({
                message: 'AI generated product details successfully!',
                description: aiGeneratedDetails.description,
                tags: aiGeneratedDetails.tags,
            });
        } else {
            res.status(500).json({ message: 'AI failed to generate product details.' });
        }

    } catch (error: unknown) {
        console.error('Error in AI product details generation:', error);
        if (files) {
            const filesToClean = Array.isArray(files) ? files : (typeof files === 'object' && files !== null ? Object.values(files).flat() : []);
            filesToClean.forEach(file => {
                try { fs.unlinkSync(file.path); } catch (e: unknown) { console.error("Error cleaning up local file:", (e as Error).message); }
            });
        }
        res.status(500).json({ message: 'Failed to generate AI product details.', error: (error instanceof Error) ? error.message : 'An unknown error occurred' });
    }
};
router.post(
    '/generate-product-details',
    aiUpload.array('images', 5),
    customerAuthMiddleware,
    generateProductDetailsRouteHandler
);

export default router;