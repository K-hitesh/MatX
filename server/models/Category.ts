// D:\Building Materials\project\server\src\models\Category.ts

import mongoose, { Document, Schema, Types, PopulatedDoc } from 'mongoose'; // Import PopulatedDoc

// --- START INTERFACE DEFINITION ---

export interface ICategory extends Document { // --- CRITICAL FIX: Add 'export' keyword here ---
    _id: Types.ObjectId; // CRITICAL FIX: _id is required as it extends Document
    name: string;
    slug: string;
    description?: string; // Optional
    imageUrl?: string; // Optional (matches required: false in schema)
    // CRITICAL FIX: Use ICategory directly for PopulatedDoc as it's defined within this file
    parentCategory?: PopulatedDoc<ICategory, Types.ObjectId> | null; // Optional, can be populated, or null
    createdAt: Date; // Added by timestamps: true
    updatedAt: Date; // Added by timestamps: true

    // --- CRITICAL: Add missing fields if they are used in code or schema ---
    sortOrder?: number; // Used in routes/categories.ts
    isActive?: boolean; // Used in routes/categories.ts and routes/products.ts
    icon?: string; // Used in seed.ts
    // --- END CRITICAL ---
}

// --- END INTERFACE DEFINITIONS ---

const CategorySchema = new mongoose.Schema<ICategory>({ // Apply ICategory interface to schema
    name: {
        type: String,
        required: true,
        trim: true,
        unique: true,
    },
    slug: {
        type: String,
        required: true,
        unique: true,
        lowercase: true,
        trim: true,
    },
    description: {
        type: String,
        trim: true,
    },
    imageUrl: {
        type: String,
        required: false, // Explicitly optional
    },
    parentCategory: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Category',
        default: null,
    },
    // Add missing fields from your schema or code usage
    sortOrder: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true },
    icon: { type: String } // If you have an icon field
}, { timestamps: true });

// Optional: Pre-save hook to generate slug if not provided
CategorySchema.pre('save', function (next) {
    const doc = this as ICategory; // Type 'this' as ICategory
    if (doc.isNew && !doc.slug && doc.name) {
        doc.slug = doc.name.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '');
    }
    next();
});

export default mongoose.model<ICategory>('Category', CategorySchema); // Apply ICategory to the model