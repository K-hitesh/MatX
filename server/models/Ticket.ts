// D:\Building Materials\project\server\src\models\Ticket.js

import mongoose from 'mongoose';

const ticketCommentSchema = new mongoose.Schema({
    comment: { type: String, required: true, trim: true },
    commentedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true,
    },
    commentedAt: {
        type: Date,
        default: Date.now,
    },
});

const ticketSchema = new mongoose.Schema({
    ticketNumber: {
        type: String,
        required: true,
        unique: true,
        index: true,
    },
    userId: { // User who submitted the ticket
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true,
    },
    subject: {
        type: String,
        required: true,
        trim: true,
    },
    message: {
        type: String,
        required: true,
        trim: true,
    },
    status: {
        type: String,
        enum: ['open', 'in_progress', 'resolved', 'closed', 'reopened'],
        default: 'open',
    },
    priority: {
        type: String,
        enum: ['low', 'medium', 'high', 'urgent'],
        default: 'medium',
    },
    category: { // e.g., 'Order Issue', 'Product Inquiry', 'Technical Support', 'Billing'
        type: String,
        trim: true,
    },
    assignedTo: { // Employee/Admin assigned to the ticket
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
    },
    comments: [ticketCommentSchema], // Array of internal comments/updates
    resolvedAt: {
        type: Date,
    },
    closedAt: {
        type: Date,
    },
}, {
    timestamps: true, // Adds createdAt and updatedAt
});

// Pre-save hook to generate ticketNumber
ticketSchema.pre('save', async function (next) {
    if (this.isNew && !this.ticketNumber) {
        const date = new Date();
        const year = date.getFullYear().toString().slice(-2);
        const month = (date.getMonth() + 1).toString().padStart(2, '0');
        const day = date.getDate().toString().padStart(2, '0');

        // Find the count of tickets for today
        const count = await this.$model('Ticket').countDocuments({
            createdAt: {
                $gte: new Date(date.setHours(0, 0, 0, 0)),
                $lt: new Date(date.setHours(23, 59, 59, 999)),
            },
        });
        const paddedCount = (count + 1).toString().padStart(4, '0');
        this.ticketNumber = `TKT-${year}${month}${day}-${paddedCount}`;
    }
    next();
});

const Ticket = mongoose.model('Ticket', ticketSchema);

export default Ticket;