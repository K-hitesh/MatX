// D:\Building Materials\project\server\models\Room.ts

import mongoose, { Schema, Types, PopulatedDoc } from 'mongoose';
// FIX: Import ALL necessary interfaces from custom.d.ts
import {
    IRoom, // The main IRoom interface
    ICategory, // ICategory for categories population
    IProduct // IProduct for featuredProducts population
} from '../types/custom.js'; // Corrected path to custom.d.ts

// --- REMOVED: Duplicate IRoom interface definition from here ---
// This entire block of code is removed as it's now defined only in `types/custom.d.ts`.
/*
export interface IRoom extends Document {
    _id: Types.ObjectId;
    name: string;
    categories: Types.DocumentArray<PopulatedDoc<ICategory, Types.ObjectId>>;
    image?: string;
    tags: Types.DocumentArray<string>;
    modelUrl?: string;
    supportsAR: boolean;
    description?: string;
    videoUrl?: string;
    featuredProducts: Types.DocumentArray<PopulatedDoc<IProduct, Types.ObjectId>>;
    aiDetectedKeywords: Types.DocumentArray<string>;
    createdAt: Date;
    updatedAt: Date;
}
*/

const RoomSchema = new mongoose.Schema<IRoom>({
    name: {
        type: String,
        required: true,
        unique: true,
        trim: true,
    },
    categories: [{
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Category',
    }],
    image: {
        type: String,
        default: '',
    },
    tags: [{
        type: String,
        trim: true,
        lowercase: true,
    }],
    modelUrl: {
        type: String,
        default: '',
    },
    supportsAR: {
        type: Boolean,
        default: false,
    },
    description: {
        type: String,
        default: '',
    },
    videoUrl: {
        type: String,
        default: '',
    },
    featuredProducts: [{
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Product',
    }],
    aiDetectedKeywords: [{
        type: String,
        trim: true,
        lowercase: true,
    }],
}, { timestamps: true });

const Room = mongoose.model<IRoom>('Room', RoomSchema);

export default Room;