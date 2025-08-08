// D:\Building Materials\project\server\models\layout.ts
import mongoose, { Document, Schema, Types, PopulatedDoc } from 'mongoose';
import { IProduct } from '../types/custom.js'; // FIX: Import IProduct from custom.js

// --- CRITICAL FIX: Change ILayoutItem to extend Types.Subdocument ---
// This correctly types it as an embedded subdocument, providing _id and basic subdocument properties.
export interface ILayoutItem extends Types.Subdocument {
    _id: Types.ObjectId; // Explicitly include _id for subdocuments
    productId: Types.ObjectId; // This can remain as a direct reference
    product: PopulatedDoc<IProduct, Types.ObjectId>; // This is the full product object (when populated)

    x?: number;
    y?: number;
    scale: number;
    rotation: number;
    modelUrl: string; // This can be an override or derived from product.modelUrl
    position: number[];
    variantId?: string;
    name?: string;  // Added back for client-side display/snapshot
    image?: string; // Added back for client-side display/snapshot
    price?: number; // Added back for client-side display/snapshot
}

export interface ILayout extends Document {
    userId: Types.ObjectId;
    roomType: string;
    items: Types.DocumentArray<ILayoutItem>; // Array of layout items
    screenshot?: string; // Optional field for a screenshot of the layout
    createdAt: Date;
    updatedAt: Date;
}

const LayoutItemSchema = new Schema<ILayoutItem>({
    productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true }, // Store ObjectId, actual product populated later
    x: { type: Number },
    y: { type: Number },
    scale: { type: Number, required: true },
    rotation: { type: Number, required: true },
    modelUrl: { type: String, required: true },
    position: { type: [Number], required: true }, // Array of numbers e.g., [x, y, z]
    variantId: { type: String },
    name: { type: String },
    image: { type: String },
    price: { type: Number },
}, { _id: true }); // Ensure _id is generated for subdocuments if needed, default is true

const LayoutSchema = new Schema<ILayout>({
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    roomType: { type: String, required: true, lowercase: true },
    items: [LayoutItemSchema], // Define items as an array of LayoutItemSchema
    screenshot: { type: String }, // URL or base64 of the screenshot
}, { timestamps: true });

const Layout = mongoose.model<ILayout>('Layout', LayoutSchema);

export default Layout;