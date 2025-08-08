// D:\Building Materials\project\server\src\models\ReturnRequest.js

import mongoose from 'mongoose';

const returnItemSchema = new mongoose.Schema({
    productId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Product',
        required: true,
    },
    orderItemId: { // Reference to the specific item in the original order
        type: mongoose.Schema.Types.ObjectId,
        required: true,
    },
    quantity: {
        type: Number,
        required: true,
        min: 1,
    },
    priceAtReturn: { // Price at which the item was purchased
        type: Number,
        required: true,
    },
    reason: {
        type: String,
        required: true,
        trim: true,
    },
    status: {
        type: String,
        enum: ['pending', 'approved', 'rejected', 'received', 'refunded'],
        default: 'pending',
    },
    refundAmount: {
        type: Number,
        default: 0,
    },
    image: { // Optional: URL for an image of the returned item condition
        type: String,
    },
    notes: { // Internal notes for the item
        type: String,
        trim: true,
    },
}, { _id: true }); // Ensure subdocuments get their own _id

const returnRequestSchema = new mongoose.Schema({
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true,
    },
    orderId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Order',
        required: true,
    },
    returnNumber: {
        type: String,
        required: true,
        unique: true,
        index: true,
    },
    items: [returnItemSchema], // Array of subdocuments
    requestDate: {
        type: Date,
        default: Date.now,
    },
    returnRequestStatus: { // Overall status of the return request
        type: String,
        enum: ['pending', 'approved', 'rejected', 'in_transit', 'received', 'refunded', 'completed'],
        default: 'pending',
    },
    refundStatus: { // Status of the refund process (e.g., 'pending', 'completed', 'failed')
        type: String,
        enum: ['created', 'authorized', 'captured', 'failed', 'refunded', 'partially_refunded'],
        default: 'created', // Or 'pending' depending on your payment gateway integration
    },
    totalRefundAmount: {
        type: Number,
        required: true,
        default: 0,
    },
    pickupAddress: { // Address for pickup if different from shipping
        addressLine1: { type: String, trim: true },
        addressLine2: { type: String, trim: true },
        city: { type: String, trim: true },
        state: { type: String, trim: true },
        postalCode: { type: String, trim: true },
        country: { type: String, trim: true },
    },
    tracking: { // Tracking details for return shipment
        trackingNumber: { type: String, trim: true },
        carrier: { type: String, trim: true },
        estimatedDelivery: { type: Date },
        updates: [
            {
                status: { type: String, enum: ['pending_pickup', 'out_for_delivery', 'attempted_delivery', 'delivered', 'delivery_failed', 'returned_to_sender'] },
                message: { type: String, trim: true },
                location: { type: String, trim: true },
                timestamp: { type: Date, default: Date.now },
                deliveryProofImage: { type: String },
                notes: { type: String },
            }
        ],
        currentStatus: { type: String },
    },
    notes: { // Customer notes for the return
        type: String,
        trim: true,
    },
    resolutionNotes: { // Admin/seller notes on resolution
        type: String,
        trim: true,
    },
    processedBy: { // Admin/employee who processed it
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
    },
    processedAt: {
        type: Date,
    },
}, {
    timestamps: true, // Adds createdAt and updatedAt
});

// Pre-save hook to generate returnNumber
returnRequestSchema.pre('save', async function (next) {
    if (this.isNew && !this.returnNumber) {
        const date = new Date();
        const year = date.getFullYear().toString().slice(-2);
        const month = (date.getMonth() + 1).toString().padStart(2, '0');
        const day = date.getDate().toString().padStart(2, '0');

        // Find the count of returns for today
        const count = await this.$model('ReturnRequest').countDocuments({
            createdAt: {
                $gte: new Date(date.setHours(0, 0, 0, 0)),
                $lt: new Date(date.setHours(23, 59, 59, 999)),
            },
        });
        const paddedCount = (count + 1).toString().padStart(4, '0');
        this.returnNumber = `RET-${year}${month}${day}-${paddedCount}`;
    }
    next();
});

const ReturnRequest = mongoose.model('ReturnRequest', returnRequestSchema);

export default ReturnRequest;