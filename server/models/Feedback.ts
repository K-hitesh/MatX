// D:\Building Materials\project\server\models\Feedback.ts

import mongoose, { Document, Schema, Types } from 'mongoose'; // Import Document, Schema, and Types

// --- START INTERFACE DEFINITION ---

// Define the Feedback Document Interface
// It extends Mongoose's Document to include Mongoose-specific properties like _id, save(), etc.
export interface IFeedback extends Document {
    userId?: Types.ObjectId; // Optional: if feedback is from a logged-in user
    name?: string;           // Name of the person submitting feedback (optional in TS, but conditionally required by schema)
    email?: string;          // Email of the person submitting feedback (optional in TS, but conditionally required by schema)
    type: 'bug_report' | 'feature_request' | 'general_inquiry' | 'product_review' | 'other'; // Union type for enum
    subject?: string;        // Short summary of the feedback
    message: string;         // Detailed feedback message
    productId?: Types.ObjectId; // Optional: if feedback is related to a specific product
    rating?: number;         // Optional: for reviews (e.g., 1-5 stars)
    status: 'new' | 'in_review' | 'resolved' | 'archived'; // Union type for enum
    adminNotes?: string;     // For internal admin notes
    isPublic: boolean;       // For product reviews, if they should be displayed publicly
    createdAt: Date;         // Added by timestamps: true
    updatedAt: Date;         // Added by timestamps: true
}

// --- END INTERFACE DEFINITION ---

const FeedbackSchema = new Schema<IFeedback>({ // Apply IFeedback interface to the schema
    userId: { // Optional: if feedback is from a logged-in user
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: false, // This is explicitly optional
    },
    name: { // Name of the person submitting feedback
        type: String,
        // --- START CORRECTION for TS2339: Property 'userId' does not exist on type 'Function | ...' ---
        // --- CORRECTION for TS7023: 'required' implicitly has return type 'any' ---
        required: function(this: IFeedback) { return !this.userId; }, // Explicitly type 'this' as IFeedback
        // --- END CORRECTION ---
    },
    email: { // Email of the person submitting feedback
        type: String,
        // --- START CORRECTION for TS2339 and TS7023 ---
        required: function(this: IFeedback) { return !this.userId; }, // Explicitly type 'this' as IFeedback
        // --- END CORRECTION ---
        lowercase: true,
    },
    type: {
        type: String,
        enum: ['bug_report', 'feature_request', 'general_inquiry', 'product_review', 'other'],
        default: 'general_inquiry',
        required: true,
    },
    subject: {
        type: String,
        trim: true,
        maxlength: 100,
    },
    message: {
        type: String,
        required: true,
        trim: true,
    },
    productId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Product',
        required: false,
    },
    rating: {
        type: Number,
        min: 1,
        max: 5,
        required: false,
    },
    status: {
        type: String,
        enum: ['new', 'in_review', 'resolved', 'archived'],
        default: 'new',
    },
    adminNotes: {
        type: String,
        required: false,
    },
    isPublic: {
        type: Boolean,
        default: false,
    },
}, { timestamps: true }); // Adds createdAt and updatedAt

const Feedback = mongoose.model<IFeedback>('Feedback', FeedbackSchema); // Apply IFeedback to the model

export default Feedback;