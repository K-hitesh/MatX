// D:\Building Materials\project\server\src\models\User.ts

import mongoose, { Schema, Document } from 'mongoose';
import bcrypt from 'bcryptjs';

// Import all necessary types from custom.d.ts to ensure a single source of truth.
import {
    UserRole,
    UserStatus,
    KycDocumentStatus, // <<< Ensure this is imported
    KycDocumentType,   // <<< Ensure this is imported
    IAddress,
    IKycDocument,      // <<< Ensure this is imported
    IPreferences,
    ICartItem,
    IUser
} from '../types/custom.js'; // <<< Make sure .js is here

// If IProduct is used for ref in CartItemSchema, and its model is in a separate file (e.g., models/Product.ts),
// you would import it like this:
// import Product from './Product.js'; // <<< If you have Product.ts, add .js here too


// SCHEMAS FOR SUBDOCUMENTS (using the defined interfaces imported from custom.d.ts)
const AddressSchema = new Schema<IAddress>({
    addressLine1: { type: String, required: true },
    addressLine2: { type: String },
    city: { type: String, required: true },
    state: { type: String, required: true },
    postalCode: { type: String, required: true },
    country: { type: String, required: true, default: 'India' },
}, { _id: false });

const KycDocumentSchema = new Schema<IKycDocument>({
    type: { type: String, required: true, enum: ['PAN Card', 'Aadhaar Card', 'GSTIN Certificate', 'Other'] },
    url: { type: String, required: true },
    status: {
        type: String,
        required: true,
        // Directly use the string literal types from KycDocumentStatus as the enum values
        enum: ['Pending', 'Approved', 'Rejected'] as KycDocumentStatus[], // <<< FIX IS HERE
        default: 'Pending' // Changed default to 'Pending' to match enum values case
    },
}, { _id: false });

const PreferencesSchema = new Schema<IPreferences>({
    notifications: {
        email: { type: Boolean, default: true },
        sms: { type: Boolean, default: true },
        push: { type: Boolean, default: true },
    },
    currency: { type: String, default: 'INR' },
    language: { type: String, default: 'en' },
}, { _id: false });

const CartItemSchema = new mongoose.Schema<ICartItem>({
    productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
    quantity: { type: Number, required: true, min: 1 },
    priceAtTimeOfAddition: { type: Number, required: true },
    name: { type: String },
    image: { type: String },
}, { _id: false });


// MAIN USER SCHEMA
const UserSchema = new mongoose.Schema<IUser>({
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    phone: { type: String, required: false, unique: true, sparse: true, trim: true },
    password: {
        type: String,
        required: function(this: IUser) { return !this.googleId; },
        select: false
    },
    role: { type: String, enum: ['customer', 'seller', 'employee', 'admin', 'superadmin', 'provider'], default: 'customer' },
    status: { type: String, enum: ['active', 'pending', 'suspended', 'rejected'], default: 'active' },
    address: { type: AddressSchema, required: false },
    optInEmails: { type: Boolean, default: true },
    referralCode: { type: String, sparse: true, unique: true },
    avatar: { type: String, default: 'https://placehold.co/100x100?text=Avatar' },
    preferences: { type: PreferencesSchema, default: () => ({}) },
    wishlist: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Product', default: [] }],
    cart: [{ type: CartItemSchema, default: [] }],
    lastCartUpdate: { type: Date, default: Date.now },
    abandonedCartEmailSent: { type: Boolean, default: false },
    isActive: { type: Boolean, default: true },
    emailVerified: { type: Boolean, default: false },
    phoneVerified: { type: Boolean, default: false },
    googleId: { type: String, sparse: true, unique: true },
    otp: { type: String, select: false },
    otpExpire: { type: Date, select: false },
    date: { type: Date, default: Date.now },
    kycDocuments: { type: [KycDocumentSchema], default: [] },
    companyName: { type: String, trim: true },
    gstin: { type: String, sparse: true, unique: true, trim: true },
}, { timestamps: true });

// MIDDLEWARE
UserSchema.pre('save', async function (next) {
    const user = this as IUser;
    if (user.isModified('password') && user.password) {
        const salt = await bcrypt.genSalt(10);
        user.password = await bcrypt.hash(user.password, salt);
    }
    next();
});

// CUSTOM METHODS
UserSchema.methods.comparePassword = async function (candidatePassword: string): Promise<boolean> {
    if (!this.password) return false;
    return bcrypt.compare(candidatePassword, this.password);
};

const User = mongoose.model<IUser>('User', UserSchema);
export default User;