// D:\Building Materials\project\server\controllers\productController.ts

import { Request, Response } from 'express';
// FIX: Import interfaces directly from custom.js where they are defined
import { IProduct, IProductSpecifications, IARModel, IAiFaq, IRoom } from '../types/custom.js'; // Corrected import paths
import Product from '../models/Product.js'; // Product model is still imported from its model file
import OpenAI from 'openai';
import { PopulatedDoc, Types } from 'mongoose'; // Import PopulatedDoc and Types for Mongoose

// Ensure process.env.OPENAI_API_KEY is defined and loaded (e.g., via dotenv)
// This check should ideally be done once at application startup (e.g., in index.ts)
// but repeating it in controllers provides immediate feedback if missing during development.
if (!process.env.OPENAI_API_KEY) {
  console.error('❌ FATAL ERROR: OPENAI_API_KEY environment variable is not defined.');
  // In a real app, you might want to exit or disable AI features gracefully
  // process.exit(1); // Consider uncommenting this in production for critical env vars
}

// Initialize the OpenAI client with your API key
const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

// 🔹 AI-generated summary
// Route to get an AI-generated summary for a product
export const getProductSummary = async (req: Request<{ id: string }>, res: Response) => {
  try {
    // Find the product by ID and populate its roomType to access its name
    const product: IProduct | null = await Product.findById(req.params.id)
        .populate('roomType', 'name') // Populate roomType field, selecting only the 'name'
        .exec(); // Execute the Mongoose query

    if (!product) {
      return res.status(404).json({ message: 'Product not found' });
    }

    // Safely convert product specifications to a JSON string if they exist
    const specificationsString = product.specifications ? JSON.stringify(product.specifications) : '';

    // Determine the room type name for the prompt, with a fallback
    let roomTypeName: string;
    // Use a type guard to safely access properties of the populated 'roomType'
    // product.roomType is PopulatedDoc<IRoom, Types.ObjectId>
    if (product.roomType && typeof product.roomType !== 'string' && 'name' in product.roomType) {
        roomTypeName = product.roomType.name; // Access 'name' safely if populated
    } else {
      roomTypeName = 'home use'; // Fallback if roomType is not populated or doesn't have a name
    }

    // Construct the prompt for the OpenAI API
    const prompt = `
Product: ${product.name}
Description: ${product.description}
Specifications: ${specificationsString}
Generate a brief summary with pros, cons, and ideal use for ${roomTypeName}.
    `;

    // Call the OpenAI API to create a chat completion (AI response)
    const response = await openai.chat.completions.create({
      model: 'gpt-4', // Specify the AI model to use (e.g., 'gpt-3.5-turbo', 'gpt-4')
      messages: [{ role: 'user', content: prompt }], // User's message (the prompt)
      temperature: 0.7, // Creativity level (0-1, higher is more creative)
      max_tokens: 300 // Maximum number of tokens (words/parts of words) in the response
    });

    // Extract the AI-generated summary, trimming whitespace
    const summary = response.choices[0].message?.content?.trim();
    if (!summary) {
        return res.status(500).json({ message: 'Failed to generate summary from AI. The AI response was empty.' });
    }

    // Send the summary back as a JSON response
    res.json({ summary });
  } catch (error: unknown) { // Catch any errors and explicitly type as 'unknown'
    console.error('getProductSummary error:', error);
    if (error instanceof Error) { // Check if the error is a standard Error object
      res.status(500).json({ message: 'Failed to get product summary: ' + error.message });
    } else {
      res.status(500).json({ message: 'Failed to get product summary: An unknown error occurred.' });
    }
  }
};

// 🔹 AI-generated FAQs
// Route to get AI-generated Frequently Asked Questions for a product
export const getProductFaqs = async (req: Request<{ id: string }>, res: Response) => {
  try {
    // Find the product by ID
    const product: IProduct | null = await Product.findById(req.params.id).exec();
    if (!product) {
      return res.status(404).json({ message: 'Product not found' });
    }

    // Construct the prompt for generating FAQs
    const prompt = `
Generate 5 frequently asked questions and answers about the product "${product.name}".
Make them informative and relevant to a buyer.
Format each FAQ as "Q: [Question]\nA: [Answer]\n\n".
    `;

    // Call the OpenAI API
    const response = await openai.chat.completions.create({
      model: 'gpt-4',
      messages: [{ role: 'user', content: prompt }],
      temperature: 0.7,
      max_tokens: 500
    });

    // Extract FAQ content and parse into an array of { question: string, answer: string }
    const faqsContent = response.choices[0].message?.content?.trim();
    if (!faqsContent) {
        return res.status(500).json({ message: 'Failed to generate FAQs from AI. The AI response was empty.' });
    }

    // Parse the FAQs content into structured objects
    const faqs: IAiFaq[] = []; // Use IAiFaq interface
    const faqPairs = faqsContent.split(/\n\n+/); // Split by one or more blank lines
    faqPairs.forEach(pair => {
      const qMatch = pair.match(/^Q:\s*(.*)$/m);
      const aMatch = pair.match(/^A:\s*(.*)$/m);
      if (qMatch && aMatch) {
        faqs.push({ question: qMatch[1].trim(), answer: aMatch[1].trim() } as IAiFaq); // Cast to IAiFaq
      }
    });

    // Send the generated FAQs back
    res.json({ faqs });
  } catch (error: unknown) {
    console.error('getProductFaqs error:', error);
    if (error instanceof Error) {
      res.status(500).json({ message: 'Failed to get product FAQs: ' + error.message });
    } else {
      res.status(500).json({ message: 'Failed to get product FAQs: An unknown error occurred.' });
    }
  }
};

// 🔹 AI-powered Q&A (dynamic)
// Route to answer a user's specific question about a product using AI
export const askProductQuestion = async (req: Request<{ id: string }, {}, { question: string }>, res: Response) => {
  try {
    const { question } = req.body; // Extract the user's question from the request body

    // Find the product by ID
    const product: IProduct | null = await Product.findById(req.params.id).exec();
    if (!product) {
      return res.status(404).json({ message: 'Product not found' });
    }

    // Safely convert product specifications to a JSON string
    const specificationsString = product.specifications ? JSON.stringify(product.specifications) : '';

    // Construct the prompt for answering the question
    const prompt = `
You are a helpful product assistant.
Product: ${product.name}
Description: ${product.description}
Specifications: ${specificationsString}
User question: "${question}"
Provide a helpful, accurate answer.
    `;

    // Call the OpenAI API
    const response = await openai.chat.completions.create({
      model: 'gpt-4',
      messages: [{ role: 'user', content: prompt }],
      temperature: 0.7,
      max_tokens: 250
    });

    // Extract the AI-generated answer
    const answer = response.choices[0].message?.content?.trim();
    if (!answer) {
        return res.status(500).json({ message: 'Failed to get answer from AI. The AI response was empty.' });
    }

    // Send the answer back
    res.json({ answer });
  } catch (error: unknown) {
    console.error('askProductQuestion error:', error);
    if (error instanceof Error) {
      res.status(500).json({ message: 'Failed to answer question: ' + error.message });
    } else {
      res.status(500).json({ message: 'Failed to answer question: An unknown error occurred.' });
    }
  }
};