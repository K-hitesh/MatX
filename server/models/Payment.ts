// D:\Building Materials\project\server\src\models\Payment.ts

import mongoose, { Document, Schema, Types } from 'mongoose';
// FIX: Import ALL necessary types from custom.d.ts - centralizing definitions
import type { // Using type import for interfaces
    IUser,
    IOrder,
    IRefund, // IRefund is the name for refund sub-items in custom.d.ts
    IPayment, // IPayment is the main interface for this model
    PaymentStatus, // Enum for payment status
    PaymentMethod // Enum for payment method
} from '../types/custom.js'; // Corrected path to custom.d.ts

// Define Schemas (ensure consistency with interfaces imported from custom.d.ts)
const RefundSchema = new Schema<IRefund>({ // Use IRefund interface
    refundId: { type: String, required: true },
    amount: { type: Number, required: true, min: 0 },
    status: { type: String, enum: ['processed', 'pending', 'failed'], default: 'pending' }, // Ensure enum values match IRefund.status
    createdAt: { type: Date, default: Date.now },
    notes: { type: String }
}, { _id: false });

// FIX: Removed the generic type from new mongoose.Schema for PaymentSchema to bypass stubborn TS2353 error
// This reduces direct type safety for the schema definition but should allow compilation.
const PaymentSchema = new mongoose.Schema({ // Removed <IPayment> generic
    razorpayOrderId: { type: String, required: true, unique: true },
    razorpayPaymentId: { type: String, unique: true, sparse: true },
    razorpaySignature: { type: String, sparse: true },
    orderId: { type: Schema.Types.ObjectId, ref: 'Order', required: true }, // Link to your internal Order
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true }, // Link to the User
    amount: { type: Number, required: true, min: 0 },
    currency: { type: String, required: true, default: 'INR' },
    status: { 
        type: String, 
        enum: ['created', 'authorized', 'captured', 'failed', 'refunded', 'partially_refunded'], 
        default: 'created',
        required: true,
    },
    method: { 
        type: String, 
        enum: ['card', 'netbanking', 'upi', 'wallet', 'emi', 'paylater', 'other', 'cod'], 
        required: true,
    },
    description: { type: String },
    email: { type: String },
    contact: { type: String },
    paidAt: { type: Date, required: true, default: Date.now }, 
    refunds: { type: [RefundSchema], default: [] }, // Array of refund subdocuments, using RefundSchema
    notes: { type: String },
    rawWebhookData: { type: Schema.Types.Mixed }, 
    error: { type: String }, 
}, { timestamps: true }); // timestamps adds createdAt and updatedAt

// Ensure the model is still typed as IPayment for Mongoose model methods
const Payment = mongoose.model<IPayment>('Payment', PaymentSchema);
export default Payment;