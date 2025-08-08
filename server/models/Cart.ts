import mongoose, { Document, Schema, Types, PopulatedDoc } from 'mongoose';
import { IProduct } from '../types/custom.js'; // FIX: Import IProduct from custom.js

// Define the interface for an item within a cart
export interface ICartItem extends Types.Subdocument {
    productId: PopulatedDoc<IProduct, Types.ObjectId>; // Can be ObjectId or populated Product
    quantity: number;
    price: number; // Price at the time of adding to cart
    name?: string; // Snapshot of product name, optional
    image?: string; // Snapshot of product image, optional
}

// Main Cart Document Interface
export interface ICart extends Document {
    _id: Types.ObjectId;
    userId: Types.ObjectId; // Reference to the User
    items: Types.DocumentArray<ICartItem>; // Array of ICartItem subdocuments
    createdAt: Date;
    updatedAt: Date;
}

// Ensure schemas also align with interfaces:
const CartItemSchema = new Schema<ICartItem>({
    productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
    quantity: { type: Number, required: true, min: 1 },
    price: { type: Number, required: true },
    name: { type: String }, // Optional in schema
    image: { type: String }, // Optional in schema
}, { _id: false });

const CartSchema = new Schema<ICart>({
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    items: [CartItemSchema],
}, { timestamps: true });

const Cart = mongoose.model<ICart>('Cart', CartSchema);
export default Cart;