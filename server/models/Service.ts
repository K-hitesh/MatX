// D:\Building Materials\project\server\models\Service.ts

import mongoose, { Document, Schema, Types, PopulatedDoc } from 'mongoose'; // Import PopulatedDoc
import { ICategory } from './Category.js'; // Import ICategory for category population (if category is ref)

// --- START INTERFACE DEFINITIONS ---

// Define interface for DynamicPricing subdocument
export interface IDynamicPricing {
    peakHours?: { // Optional as per schema default
        multiplier: number;
        hours: Array<{ start: string; end: string; }>;
    };
    weekendMultiplier: number;
}

// Main Service Document Interface
export interface IService extends Document {
    _id: Types.ObjectId;
    name: string;
    // FIX: Changed basePrice to price for consistency with routes/services.ts
    price: number; // Changed from basePrice
    // category is a string enum, not an ObjectId reference
    category: 'Home Repair' | 'Cleaning' | 'Appliance' | 'Beauty' | 'Wellness' | 'Pest Control'; // Union type for enum
    description: string;
    duration: number;
    image: string;
    rating: number;
    totalRatings: number;
    isActive: boolean;
    features: Types.DocumentArray<string>; // Array of strings
    dynamicPricing?: IDynamicPricing; // Optional, use IDynamicPricing interface
    createdAt: Date; // Added by timestamps: true
    updatedAt: Date; // Added by timestamps: true
}

// --- END INTERFACE DEFINITIONS ---

// Define Schemas (ensure consistency with interfaces)
const dynamicPricingSchema = new mongoose.Schema<IDynamicPricing>({
    peakHours: {
        multiplier: { type: Number, default: 1.2 },
        hours: [{
            start: { type: String },
            end: { type: String }
        }]
    },
    weekendMultiplier: { type: Number, default: 1.1 }
}, { _id: false }); // Embedded subdocument

const serviceSchema = new mongoose.Schema<IService>({ // Apply IService interface to schema
    name: {
        type: String,
        required: true,
        trim: true
    },
    category: {
        type: String,
        required: true,
        enum: ['Home Repair', 'Cleaning', 'Appliance', 'Beauty', 'Wellness', 'Pest Control']
    },
    description: {
        type: String,
        required: true
    },
    price: { // FIX: Changed basePrice to price for consistency with IService
        type: Number,
        required: true,
        min: 0
    },
    duration: {
        type: Number,
        required: true,
        min: 15
    },
    image: {
        type: String,
        required: true
    },
    rating: {
        type: Number,
        default: 0,
        min: 0,
        max: 5
    },
    totalRatings: {
        type: Number,
        default: 0
    },
    isActive: {
        type: Boolean,
        default: true
    },
    features: [{ // Array of strings
        type: String
    }],
    dynamicPricing: {
        type: dynamicPricingSchema, // Embed the dynamicPricingSchema
        default: {} // Default to empty object if not provided
    }
}, {
    timestamps: true
});

export default mongoose.model<IService>('Service', serviceSchema); // Apply IService to the model