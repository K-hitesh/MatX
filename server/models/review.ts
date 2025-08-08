// D:\Building Materials\project\server\models\review.ts

import mongoose, { Schema, Document, Types } from 'mongoose';

// --- IMPORTANT: Define and EXPORT IReview from this file ---
export interface IReview extends Document {
    _id: Types.ObjectId; // Ensure _id is explicitly typed as ObjectId
    product: Types.ObjectId;
    customer: Types.ObjectId;
    rating: number;
    comment: string;
    image?: string;
    isApproved: boolean; // This MUST be present and correctly typed
    createdAt: Date;
    updatedAt: Date;
}
// -----------------------------------------------------------

const ReviewSchema: Schema = new Schema({
    product: {
        type: Schema.Types.ObjectId,
        ref: 'Product',
        required: true,
    },
    customer: {
        type: Schema.Types.ObjectId,
        ref: 'User',
        required: true,
    },
    rating: {
        type: Number,
        required: true,
        min: 1,
        max: 5,
    },
    comment: {
        type: String,
        required: true,
    },
    image: {
        type: String,
    },
    // --- IMPORTANT: Ensure 'isApproved' is in the SCHEMA with a default value ---
    isApproved: {
        type: Boolean,
        default: false, // This ensures the property is always present
    },
    // -------------------------------------------------------------------------
}, { timestamps: true });

const Review = mongoose.model<IReview>('Review', ReviewSchema);
export default Review;
