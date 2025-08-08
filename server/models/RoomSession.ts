// D:\Building Materials\project\server\models\RoomSession.ts

import mongoose, { Schema, Types, HydratedDocument } from 'mongoose';
// FIX: Import IRoomSession from custom.d.ts (single source of truth for interfaces)
import type { IRoomSession } from '../types/custom.js';

const RoomSessionSchema = new mongoose.Schema<IRoomSession>({
    // Explicitly define _id to help TypeScript inference,
    // even though Mongoose adds it by default.
    _id: { type: Schema.Types.ObjectId, auto: true }, // Ensure _id is explicitly defined as ObjectId

    user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true,
    },
    room: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Room',
        required: true,
    },
    sessionData: {
        type: Schema.Types.Mixed, // Use Schema.Types.Mixed for flexible data
        default: {},
    },
    status: {
        type: String,
        enum: ['active', 'completed', 'expired'],
        default: 'active',
    },
    // createdAt and updatedAt are handled by timestamps: true in schema options
    // No need to define them explicitly in the schema fields if timestamps: true is used
}, { timestamps: true }); // Mongoose handles createdAt and updatedAt automatically

// Update updatedAt on every save (if not using timestamps: true, or for custom logic)
// If timestamps: true is used, this pre-save hook might be redundant for `updatedAt` but harmless.
RoomSessionSchema.pre('save', function (next) {
    // Explicitly type 'this' as HydratedDocument<IRoomSession> for Mongoose document methods/properties.
    // This is generally safer than just IRoomSession as it includes Mongoose's runtime properties.
    (this as HydratedDocument<IRoomSession>).updatedAt = new Date();
    next();
});

// Optional: TTL index to auto-delete expired sessions after 7 days
RoomSessionSchema.index({ createdAt: 1 }, { expireAfterSeconds: 60 * 60 * 24 * 7 });

export default mongoose.model<IRoomSession>('RoomSession', RoomSessionSchema);
