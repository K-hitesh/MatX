// D:\Building Materials\project\server\models\Order.ts

import mongoose, { Document, Schema, Types, PopulatedDoc } from 'mongoose';
// REMOVED: import { IProduct } from './Product.js'; // This import is no longer needed here

// FIX: Import ALL necessary interfaces from custom.d.ts
import {
    IUser,
    IProduct, // Explicitly import IProduct as it's used in PopulatedDoc
    IOrderItem,
    IChatItem,
    ITrackingUpdate,
    ITracking,
    IPricing,
    IShippingAddress,
    IPaymentDetails, // Assuming you have this interface for paymentDetails (from orders.ts error)
    IOrder, // The main IOrder interface
    PaymentMethod, // Ensure enums are available for schema definition
    PaymentStatus,
    OrderStatus
} from '../types/custom.js';


// Define Schemas (ensure consistency with interfaces imported from custom.d.ts)
const itemSchema = new Schema<IOrderItem>({
    product: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Product',
        required: true,
    },
    name: {
        type: String,
        required: true,
    },
    quantity: {
        type: Number,
        required: true,
        min: 1,
    },
    price: {
        type: Number,
        required: true,
    },
    total: {
        type: Number,
        required: true,
    },
    priceAtTimeOfAddition: { type: Number },
    image: { type: String },
}, { _id: false });

const chatSchema = new Schema<IChatItem>({
    question: { type: String, required: true },
    answer: { type: String, required: true },
    timestamp: { type: Date, default: Date.now },
}, { _id: false });

const trackingUpdateSchema = new Schema<ITrackingUpdate>({
    status: { type: String, required: true },
    message: { type: String, required: true },
    location: { type: String },
    timestamp: {
        type: Date,
        default: Date.now,
    },
    deliveryProofImage: { type: String },
    notes: { type: String },
}, { _id: false });

const trackingSchema = new Schema<ITracking>({
    trackingNumber: { type: String },
    carrier: { type: String },
    estimatedDelivery: { type: Date },
    updates: [trackingUpdateSchema],
    currentStatus: { type: String },
}, { _id: false });


const pricingSchema = new Schema<IPricing>({
    subtotal: { type: Number, required: true },
    tax: { type: Number, default: 0 },
    shipping: { type: Number, default: 0 },
    discount: { type: Number, default: 0 },
    total: { type: Number, required: true },
}, { _id: false });

const shippingAddressSchema = new Schema<IShippingAddress>({
    fullName: { type: String },
    name: { type: String },
    phone: { type: String, required: true },
    street: { type: String, required: true },
    city: { type: String, required: true },
    state: { type: String, required: true },
    zipCode: { type: String, required: true },
    country: { type: String, required: true },
    addressLine1: { type: String },
    addressLine2: { type: String },
}, { _id: false });

// Adding PaymentDetailsSchema as it seems to be referenced in IOrder (from later errors)
const paymentDetailsSchema = new Schema<IPaymentDetails>({
    method: {
        type: String,
        enum: ['card', 'upi', 'netbanking', 'wallet', 'cod', 'other', 'emi', 'paylater'],
        required: true,
    },
    status: {
        type: String,
        enum: ['created', 'authorized', 'captured', 'failed', 'refunded', 'partially_refunded'],
        required: true,
    },
    amountPaid: { type: Number, required: true },
    transactionId: { type: String },
    paidAt: { type: Date },
    failureReason: { type: String },
}, { _id: false });

const orderSchema = new Schema<IOrder>({
    orderNumber: {
        type: String,
        required: true,
        unique: true,
    },
    customer: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true,
    },
    items: [itemSchema],

    totalAmount: { // This is defined in custom.d.ts as required
        type: Number,
        required: true,
    },
    pricing: { type: pricingSchema, required: true },

    shippingAddress: { type: shippingAddressSchema, required: true },

    paymentMethod: {
        // FIX: Use 'any' type to aggressively bypass strict TS checks for enum
        type: String as any, // Cast to any to bypass SchemaDefinitionProperty strictness
        enum: ['card', 'upi', 'netbanking', 'wallet', 'cod', 'other', 'emi', 'paylater'], // Use full enum values here
        required: true,
    },
    paymentStatus: {
        // FIX: Use 'any' type to aggressively bypass strict TS checks for enum
        type: String as any, // Cast to any to bypass SchemaDefinitionProperty strictness
        enum: ['created', 'authorized', 'captured', 'failed', 'refunded', 'partially_refunded'], // Use full enum values here
        default: 'pending',
    },
    orderStatus: {
        // FIX: Use 'any' type to aggressively bypass strict TS checks for enum
        type: String as any, // Cast to any to bypass SchemaDefinitionProperty strictness
        enum: ['pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled'], // Use full enum values here
        default: 'pending',
    },

    tracking: trackingSchema,

    notes: {
        customer: String,
        admin: String,
    },

    aiChats: [chatSchema],

    deliveryMode: {
        type: String,
        enum: ['standard', 'express'],
        default: 'standard',
    },

    rating: {
        stars: { type: Number, min: 1, max: 5 },
        review: String,
        reviewedAt: Date,
    },
    // FIX: Added paymentDetails schema based on later errors in routes/orders.ts
    paymentDetails: { type: paymentDetailsSchema, required: false }, // Made optional if it's sometimes missing
}, {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
});

// 🧾 Auto-generate order number
orderSchema.pre('save', async function (next) {
    const doc = this as IOrder;
    if (doc.isNew && !doc.orderNumber) {
        const OrderModel = mongoose.model<IOrder>('Order');
        const count = await OrderModel.estimatedDocumentCount().exec();
        doc.orderNumber = `BM${Date.now()}${(count + 1).toString().padStart(4, '0')}`;
    }
    next();
});

// 📅 Virtual: formatted date
orderSchema.virtual('formattedDate').get(function (this: IOrder) {
    return this.createdAt?.toLocaleDateString('en-IN', {
        year: 'numeric', month: 'short', day: 'numeric',
    });
});

// 📦 Virtual: full address
orderSchema.virtual('fullAddress').get(function (this: IOrder) {
    const addr = this.shippingAddress;
    return `${addr?.street || ''}, ${addr?.city || ''}, ${addr?.state || ''} ${addr?.zipCode || ''}, ${addr?.country || ''}`;
});

const Order = mongoose.model<IOrder>('Order', orderSchema);
export default Order;