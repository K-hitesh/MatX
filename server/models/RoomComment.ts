// D:\Building Materials\project\server\models\RoomComment.ts

import mongoose, { Document, Schema, Types, PopulatedDoc } from 'mongoose'; // Import Document, Schema, Types, PopulatedDoc
import { IRoomMemory, IUser } from '../types/custom.js'; // FIX: Import IRoomMemory from custom.js

// --- START INTERFACE DEFINITION ---

// Define the RoomComment Document Interface
export interface IRoomComment extends Document {
    _id: Types.ObjectId; // Mongoose Document automatically has this, explicit for clarity
    roomMemoryId: PopulatedDoc<IRoomMemory, Types.ObjectId>; // Reference to the RoomMemory model
    userId: PopulatedDoc<IUser, Types.ObjectId>; // Reference to the User model
    comment: string;
    createdAt: Date;
    updatedAt: Date;
}

// --- END INTERFACE DEFINITION ---

const RoomCommentSchema = new mongoose.Schema<IRoomComment>({ // Apply IRoomComment interface to schema
    roomMemoryId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'RoomMemory', // Reference to your RoomMemory model
        required: true,
    },
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User', // IMPORTANT: Replace 'User' with the actual name of your User model if it's different (e.g., 'Customer', 'AuthUser')
        required: true,
    },
    comment: {
        type: String,
        required: true,
        trim: true,
        maxlength: 500, // Limit comment length
    },
    createdAt: {
        type: Date,
        default: Date.now,
    },
    updatedAt: {
        type: Date,
        default: Date.now,
    },
});

// Update `updatedAt` field on save
RoomCommentSchema.pre('save', function(next) {
    (this as IRoomComment).updatedAt = new Date(); // Explicitly cast 'this' to IRoomComment
    next();
});

const RoomComment = mongoose.model<IRoomComment>('RoomComment', RoomCommentSchema); // Apply IRoomComment to the model

export default RoomComment;