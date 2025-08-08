// D:\Building Materials\project\server\models\ARInteraction.ts
import mongoose, { Document, Schema, Types, PopulatedDoc } from 'mongoose'; // Import PopulatedDoc
import { IUser, IProduct, IRoomMemory } from '../types/custom.js'; // FIX: Import IProduct and IRoomMemory from custom.js

// --- START INTERFACE DEFINITIONS ---

// Define interface for eventData subdocument (if it's a subdocument)
export interface IEventData {
    position?: number[]; // [x, y, z] for placement/movement
    rotation?: number[]; // [x, y, z] for rotation
    scale?: number;     // for scaling
    variant?: string;   // for variant changes
    hotspotName?: string; // for hotspot clicks
    measuredDistance?: number; // for measurement tool
    // Add other data points relevant to the eventType
}

// Define the main ARInteraction Document Interface
// It extends Mongoose's Document to include Mongoose-specific properties
export interface IARInteraction extends Document { // --- CRITICAL FIX: Add 'export' keyword here ---
    _id: Types.ObjectId;
    userId: PopulatedDoc<IUser, Types.ObjectId>; // Use PopulatedDoc for userId reference
    productId: PopulatedDoc<IProduct, Types.ObjectId>; // Use PopulatedDoc for productId reference
    roomMemoryId?: PopulatedDoc<IRoomMemory, Types.ObjectId> | null; // Optional, can be populated
    eventType: 'product_placed' | 'product_moved' | 'product_rotated' | 'product_scaled' |
               'hotspot_clicked' | 'variant_changed' | 'measurement_taken' | 'screenshot_taken' |
               'collaboration_joined'; // Union type for enum
    eventData?: IEventData; // Optional event data, use IEventData interface
    timestamp: Date;
    createdAt: Date; // Added by timestamps: true
    updatedAt: Date; // Added by timestamps: true
}

// --- END INTERFACE DEFINITIONS ---

// Define EventData Sub-Schema (if it's an embedded subdocument)
const EventDataSchema = new mongoose.Schema<IEventData>({
    position: { type: [Number] },
    rotation: { type: [Number] },
    scale: { type: Number },
    variant: { type: String },
    hotspotName: { type: String },
    measuredDistance: { type: Number },
}, { _id: false }); // _id: false for subdocuments

const ARInteractionSchema = new mongoose.Schema<IARInteraction>({ // Apply IARInteraction interface to schema
    userId: {
        type: mongoose.Schema.Types.ObjectId, // Use mongoose.Schema.Types.ObjectId
        ref: 'User',
        required: true,
    },
    productId: {
        type: mongoose.Schema.Types.ObjectId, // Use mongoose.Schema.Types.ObjectId
        ref: 'Product',
        required: true,
    },
    roomMemoryId: {
        type: mongoose.Schema.Types.ObjectId, // Use mongoose.Schema.Types.ObjectId
        ref: 'RoomMemory',
        default: null, // Default to null for optional field
    },
    eventType: {
        type: String,
        enum: [
            'product_placed', 'product_moved', 'product_rotated', 'product_scaled',
            'hotspot_clicked', 'variant_changed', 'measurement_taken', 'screenshot_taken',
            'collaboration_joined',
        ],
        required: true,
    },
    eventData: { // Use the defined schema for eventData
        type: EventDataSchema,
        default: {} // Default to empty object if it's an embedded subdocument
    },
    timestamp: {
        type: Date,
        default: Date.now,
    },
}, { timestamps: true }); // Automatically adds createdAt and updatedAt

// Add indexes for faster querying
ARInteractionSchema.index({ userId: 1, timestamp: -1 });
ARInteractionSchema.index({ productId: 1, eventType: 1 });
ARInteractionSchema.index({ roomMemoryId: 1, timestamp: -1 });

const ARInteraction = mongoose.model<IARInteraction>('ARInteraction', ARInteractionSchema); // Apply IARInteraction to the model

export default ARInteraction;