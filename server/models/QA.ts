// D:\Building Materials\project\server\src\models\QA.ts

import mongoose, { Document, Schema, Types, PopulatedDoc } from 'mongoose';
import { IProduct, IUser } from '../types/custom.js'; // FIX: Import IProduct from custom.js

// --- START INTERFACE DEFINITIONS ---

// Interface for the Answer subdocument
// CRITICAL FIX: Removed 'extends Types.Subdocument' from IAnswer
export interface IAnswer {
    text: string;
    answeredBy: PopulatedDoc<IUser, Types.ObjectId>; // Reference to the User who answered
    answeredAt: Date;
    _id?: mongoose.Types.ObjectId; // Add _id for subdocument
}

// Main QA Document Interface
export interface IQA extends Document { // Exported for use in other files
    _id: Types.ObjectId;
    productId: PopulatedDoc<IProduct, Types.ObjectId>; // Reference to the Product, can be populated
    userId?: PopulatedDoc<IUser, Types.ObjectId>; // Optional: Reference to the User who asked (if public Q&A from non-user)
    question: string;
    answer?: IAnswer; // Changed from string to IAnswer (optional, as it might be answered later)
    askedAt: Date;
    // removed answeredAt from top-level, as it's now inside IAnswer
    approved: boolean; // For admin approval
    isVisible?: boolean; // Added for filtering Q&A, consistent with routes/question.ts
    createdAt: Date; // Added by timestamps: true
    updatedAt: Date; // Added by timestamps: true
}

// --- END INTERFACE DEFINITIONS ---

// Define Schemas
const AnswerSchema = new Schema<IAnswer>({
    text: { type: String, required: true, trim: true },
    answeredBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    answeredAt: { type: Date, default: Date.now },
}, { _id: false }); // _id: false for embedded subdocuments

const QASchema = new Schema<IQA>({ // Apply IQA interface
    productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }, // Optional userId if anonymous questions are allowed
    question: { type: String, required: true, trim: true },
    answer: AnswerSchema, // Changed from String to AnswerSchema for embedded answer object
    askedAt: { type: Date, default: Date.now },
    // removed answeredAt from schema, as it's now inside AnswerSchema
    approved: { type: Boolean, default: false }, // Admin approval for public display
    isVisible: { type: Boolean, default: true }, // Default to true for visibility
}, { timestamps: true }); // Automatically adds createdAt and updatedAt

const QA = mongoose.model<IQA>('QA', QASchema);
export default QA;