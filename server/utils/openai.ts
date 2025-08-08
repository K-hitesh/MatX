// server/utils/openai.ts
import OpenAI from 'openai';
import dotenv from 'dotenv';

// Load environment variables from .env file
dotenv.config();

// Ensure OPENAI_API_KEY is defined in your .env file
const openaiApiKey = process.env.OPENAI_API_KEY;

if (!openaiApiKey) {
  console.error('❌ FATAL ERROR: OPENAI_API_KEY environment variable is not defined.');
  // In a production environment, you might want to exit the process here
  // to prevent your application from starting without a critical dependency.
  // process.exit(1);
}

const openai = new OpenAI({
  apiKey: openaiApiKey, // Use the safely accessed API key
});

export default openai;