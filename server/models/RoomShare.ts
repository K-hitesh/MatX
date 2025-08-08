// D:\Building Materials\project\server\models\RoomShare.ts

import mongoose, { Document, Schema, Types, PopulatedDoc } from 'mongoose'; // Import PopulatedDoc
import { ILayoutItem, IUser } from '../types/custom.js'; // FIX: Import ILayoutItem from custom.js

// --- START INTERFACE DEFINITION ---

// Define the RoomShare Document Interface
export interface IRoomShare extends Document {
    _id: Types.ObjectId; // Mongoose Document automatically has this, explicit for clarity
    roomMemoryId?: Types.ObjectId; // Optional, if a share might not always link to a RoomMemory
    shareCode: string;             // A short, unique identifier for the shareable URL
    roomType: string;              // FIX: Added to match usage in routes/room.ts
    screenshot: string;            // FIX: Added to match usage in routes/room.ts
    layout: Types.DocumentArray<ILayoutItem>; // FIX: Added layout array of ILayoutItem
    userId?: PopulatedDoc<IUser, Types.ObjectId>; // FIX: Added userId, with PopulatedDoc, to match usage
    expiresAt?: Date;
    createdAt: Date;
    updatedAt: Date; // Added by timestamps: true implicitly
}

// --- END INTERFACE DEFINITION ---

const RoomShareSchema = new Schema<IRoomShare>({
    roomMemoryId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'RoomMemory',
        required: false, // Changed to false, as per new interpretation where it might be optional
        unique: false, // Changed to false, a RoomMemory can be shared multiple times (e.g., if old /save duplicates /share)
    },
    shareCode: {
        type: String,
        required: true,
        unique: true,
        index: true,
    },
    roomType: { // FIX: Added to schema
        type: String,
        required: true,
    },
    screenshot: { // FIX: Added to schema
        type: String,
        required: true,
    },
    layout: { // FIX: Corrected syntax for inline array of subdocuments
        type: [{ // This is the correct way to define an array of subdocuments inline
            productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
            product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product' }, // For population
            x: { type: Number },
            y: { type: Number },
            modelUrl: { type: String },
            position: { type: [Number] },
            rotation: { type: Number }, // Single number rotation
            scale: { type: Number },
            variantId: { type: String },
            name: { type: String },
            image: { type: String },
            price: { type: Number },
        }],
        default: [],
        required: true, // Based on IRoomShare interface definition
    },
    userId: { // FIX: Added userId to schema
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: false, // Optional if some shares are anonymous or unlinked
    },
    expiresAt: {
        type: Date,
    },
}, { timestamps: true }); // Adding timestamps here. If already handled in routes for createdAt/updatedAt, ensure no duplication.

// Pre-save hook to generate a short shareId if not provided
RoomShareSchema.pre('save', async function(next) {
    const doc = this as mongoose.HydratedDocument<IRoomShare>; // FIX: Cast to HydratedDocument for full type safety

    if (doc.isNew && !doc.shareCode) { // Use 'shareCode' instead of 'shareId' if 'shareCode' is the property that needs generation
        let generatedCode: string = ''; // Changed variable name for clarity
        let isUnique = false;

        while (!isUnique) {
            generatedCode = Math.random().toString(36).substring(2, 10);
            const existing = await mongoose.model<IRoomShare>('RoomShare').findOne({ shareCode: generatedCode }).exec();
            if (!existing) {
                isUnique = true;
            }
        }
        doc.shareCode = generatedCode;
    }
    next();
});

const RoomShare = mongoose.model<IRoomShare>('RoomShare', RoomShareSchema);
export default RoomShare;