// D:\Building Materials\project\server\models\RoomMemory.ts
// THIS IS A HYPOTHETICAL FILE BASED ON YOUR ERROR MESSAGES.
// YOU NEED TO COMPARE THIS WITH YOUR ACTUAL FILE AND APPLY THE CORRECTION.

import mongoose, { Schema, Types, PopulatedDoc } from 'mongoose';
import {
    IUser,
    IProduct,
    ILayoutItem,
    IRoomDimensions,
    IRoomMemory // Crucial: Ensure IRoomMemory is imported
} from '../types/custom.js'; // All interfaces from custom.d.ts

// Define the RoomMemory Schema
// Ensure this schema accurately reflects the properties of IRoomMemory
const RoomMemorySchema = new mongoose.Schema<IRoomMemory>({
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    roomName: { type: String, required: true },
    description: { type: String }, // Assuming you added this to IRoomMemory
    screenshot: { type: String },
    layoutItems: [ // Array of ILayoutItem subdocuments
        new mongoose.Schema<ILayoutItem>({
            _id: { type: Types.ObjectId, default: () => new Types.ObjectId() }, // Explicitly define _id for subdocuments
            productId: { type: mongoose.Schema.Types.ObjectId, required: true },
            product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true }, // Reference to Product
            position: { type: [Number], required: true },
            modelUrl: { type: String, required: true },
            scale: { type: Number, required: true },
            rotation: { type: Number, required: true },
            variantId: { type: String },
            x: { type: Number },
            y: { type: Number },
            name: { type: String },
            image: { type: String },
            price: { type: Number },
        }, { _id: false }) // Set _id: false if you don't want Mongoose to add _id to subdocuments automatically, or true if you want it
    ],
    roomDimensions: { // Subdocument for room dimensions
        width: { type: Number, required: true, default: 0 },
        height: { type: Number, required: true, default: 0 },
        depth: { type: Number, required: true, default: 0 },
    },
    roomType: { type: String },
    productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product' }, // For simple-save
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product' }, // For simple-save, populated product
}, { timestamps: true });

// THE MOST LIKELY FIX FOR YOUR ERROR IS ON THE FOLLOWING LINE:
// Ensure that the type parameter passed to mongoose.model matches the schema's interface.
// It MUST be <IRoomMemory>, not <IRoomSession> or any other type.
const RoomMemory = mongoose.model<IRoomMemory>('RoomMemory', RoomMemorySchema);
export default RoomMemory;
