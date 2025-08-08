// D:\Building Materials\project\server\models\Product.ts

import mongoose, { Document, Schema, Types, PopulatedDoc } from 'mongoose';
// FIX: Import ALL necessary interfaces and types for this model from custom.d.ts
import {
    ICategory,
    IRoom,
    IUser,
    IQA,
    ProductType,
    ProductModelStatus,
    IProductImage,
    IProductSpecifications,
    IProductStock,
    IARModel,
    ISeoData,
    IAiFaq,
    IProductRating,
    IProduct // <<< CRITICAL: IProduct is imported from custom.d.ts
} from '../types/custom.js'; // Correct path to custom.d.ts

// --- REMOVED: ALL DUPLICATE INTERFACE AND TYPE DEFINITIONS FROM HERE ---
// The following interfaces and types are *no longer defined* in this file.
// They are now defined only in `types/custom.d.ts` and imported above.
/*
export type ProductModelStatus = 'not_started' | 'pending' | 'processing' | 'completed' | 'failed';
export type ProductType = 'physical' | 'digital' | 'service';
export interface IProductImage extends Types.Subdocument { ... }
export interface IProductSpecifications extends Types.Subdocument { ... }
export interface IProductStock extends Types.Subdocument { ... }
export interface IARModel extends Types.Subdocument { ... }
export interface ISeoData extends Types.Subdocument { ... }
export interface IAiFaq extends Types.Subdocument { ... }
export interface IProductRating extends Types.Subdocument { ... }
export interface IProduct extends Document { ... }
*/

// --- START SCHEMA DEFINITIONS (using imported interfaces) ---

const ProductImageSchema = new mongoose.Schema<IProductImage>({
    url: { type: String, required: true },
    alt: { type: String },
    isPrimary: { type: Boolean, default: false }
}, { _id: false });

const ProductSpecificationsSchema = new mongoose.Schema<IProductSpecifications>({
    material: { type: String },
    dimensions: {
        length: { type: Number }, width: { type: Number }, height: { type: Number }, unit: { type: String }
    },
    weight: { value: { type: Number }, unit: { type: String } },
    color: { type: String },
    brand: { type: String },
    warranty: { type: String }
}, { _id: false });

const ProductStockSchema = new mongoose.Schema<IProductStock>({
    quantity: { type: Number, required: true, min: 0 },
    unit: { type: String, default: 'units' },
    minOrderQuantity: { type: Number, min: 1, default: 1 }
}, { _id: false });

const ARModelSchema = new mongoose.Schema<IARModel>({
    modelUrl: { type: String, required: true },
    textureUrl: { type: String },
    scale: {
        x: { type: Number, default: 1 },
        y: { type: Number, default: 1 },
        z: { type: Number, default: 1 }
    },
    position: {
        x: { type: Number, default: 0 },
        y: { type: Number, default: 0 },
        z: { type: Number, default: 0 }
    }
}, { _id: false });

const SeoDataSchema = new mongoose.Schema<ISeoData>({
    metaTitle: { type: String },
    metaDescription: { type: String },
    keywords: [{ type: String }]
}, { _id: false });

const AiFaqSchema = new mongoose.Schema<IAiFaq>({
    question: { type: String, required: true },
    answer: { type: String, required: true },
}, { _id: false });

const ProductRatingSchema = new mongoose.Schema<IProductRating>({
    average: { type: Number, default: 0, min: 0, max: 5 },
    count: { type: Number, default: 0, min: 0 }
}, { _id: false });


// Main Product Schema
const ProductSchema = new mongoose.Schema<IProduct>({
    name: { type: String, required: true, trim: true },
    description: { type: String, required: true },
    price: { type: Number, required: true, min: 0 },
    originalPrice: { type: Number, min: 0 },
    discount: { type: Number, min: 0, max: 100 },
    category: { type: mongoose.Schema.Types.ObjectId, ref: 'Category', required: true },
    subcategory: { type: mongoose.Schema.Types.ObjectId, ref: 'Category' },
    type: { type: String, required: true, enum: ['physical_product', 'service', 'digital_product', 'building_material'] as ProductType[], default: 'physical_product' },
    roomType: { type: mongoose.Schema.Types.ObjectId, ref: 'Room' },
    images: { type: [ProductImageSchema], default: [] },
    arModel: { type: ARModelSchema },
    isArEnabled: { type: Boolean, default: false },
    specifications: { type: ProductSpecificationsSchema },
    stock: { type: ProductStockSchema },
    tags: [{ type: String }],
    isFeatured: { type: Boolean, default: false },
    seoData: { type: SeoDataSchema },
    vendorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    modelStatus: {
        type: String,
        enum: ['not_started', 'pending', 'processing', 'completed', 'failed'] as ProductModelStatus[],
        default: 'not_started'
    },
    isActive: { type: Boolean, default: false },

    sourceImagesFor3D: [{ type: String }],
    aiSummary: { type: String },
    aiFaqs: { type: [AiFaqSchema], default: [] },

    qna: [{ type: mongoose.Schema.Types.ObjectId, ref: 'QA', default: [] }],

    rating: { type: ProductRatingSchema, default: () => ({ average: 0, count: 0 }) },
}, { timestamps: true });


// Index for text search
ProductSchema.index({ name: 'text', description: 'text', tags: 'text' });


const Product = mongoose.model<IProduct>('Product', ProductSchema);
export default Product;