// D:\Building Materials\project\server\models\Offer.js

import mongoose from 'mongoose';
import { Schema } from 'mongoose';

const OfferSchema = new Schema({
    name: { type: String, required: true, trim: true, unique: true },
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    type: { type: String, enum: ['percentage', 'fixed_amount', 'free_shipping'], required: true },
    value: { type: Number, required: true, min: 0 },
    minOrderAmount: { type: Number, default: 0, min: 0 },
    maxDiscountAmount: { type: Number, default: 0, min: 0 },
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
    usageLimit: { type: Number, default: 0, min: 0 },
    usedCount: { type: Number, default: 0, min: 0 },
    isActive: { type: Boolean, default: true },
    applicableTo: { type: String, enum: ['all', 'categories', 'products'], default: 'all' },
    // FIX: Ensure default: [] for array fields to prevent 'undefined' issues
    applicableCategories: [{ 
        type: Schema.Types.ObjectId,
        ref: 'Category',
    }],
    applicableProducts: [{ 
        type: Schema.Types.ObjectId,
        ref: 'Product',
    }],
}, {
    timestamps: true 
});

const Offer = mongoose.model('Offer', OfferSchema);

export default Offer;