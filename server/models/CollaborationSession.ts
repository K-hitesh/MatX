// D:\Building Materials\project\server\models\CollaborationSession.ts
import mongoose, { Document, Schema, Types, PopulatedDoc } from 'mongoose';
// FIX: Import IRoomMemory, IProduct, and IUser from your central types file (custom.d.ts)
import { IRoomMemory, IProduct, IUser } from '../types/custom.js';

// --- START INTERFACE DEFINITIONS ---

// Define interface for participant subdocument
export interface IParticipant extends Types.Subdocument {
    userId: PopulatedDoc<IUser, Types.ObjectId>;
    role: 'host' | 'guest'; // Keep consistent with custom.d.ts
    joinedAt: Date;
    leftAt?: Date;
}

// Main CollaborationSession Document Interface
export interface ICollaborationSession extends Document {
    _id: Types.ObjectId;
    name: string;
    description?: string;
    isPublic: boolean;
    status: 'active' | 'archived' | 'ended';
    // FIX: Using Types.ObjectId directly for productIds when not populated, or PopulatedDoc when it might be.
    // mongoose.Types.Array is for schema definition, not for the interface directly,
    // though the underlying type will be an array of ObjectIds or populated docs.
    productIds: (Types.ObjectId | PopulatedDoc<IProduct, Types.ObjectId>)[]; 
    roomMemoryId?: PopulatedDoc<IRoomMemory, Types.ObjectId>;
    ownerId: PopulatedDoc<IUser, Types.ObjectId>;
    invitationCode: string;
    participants: Types.DocumentArray<IParticipant>;
    isActive: boolean;
    expiresAt?: Date;
    createdAt: Date;
    updatedAt: Date;
}

// --- END INTERFACE DEFINITIONS ---

// Define Schemas for subdocuments
const ParticipantSchema = new mongoose.Schema<IParticipant>({
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true,
    },
    role: {
        type: String,
        enum: ['host', 'guest'],
        default: 'guest',
    },
    joinedAt: {
        type: Date,
        default: Date.now,
    },
    leftAt: {
        type: Date,
    },
}, { _id: false });

const CollaborationSessionSchema = new mongoose.Schema<ICollaborationSession>({
    name: { type: String, required: true },
    description: { type: String },
    isPublic: { type: Boolean, default: false },
    status: { type: String, enum: ['active', 'archived', 'ended'], default: 'active' },
    productIds: [{
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Product'
    }],
    roomMemoryId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'RoomMemory',
        unique: true,
        sparse: true,
    },
    ownerId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true,
    },
    invitationCode: {
        type: String,
        required: true,
        unique: true,
        default: () => Math.random().toString(36).substring(2, 10).toUpperCase(),
    },
    participants: [ParticipantSchema],
    isActive: {
        type: Boolean,
        default: true,
    },
    expiresAt: {
        type: Date,
    },
}, { timestamps: true });

CollaborationSessionSchema.pre('save', function(next) {
    if (this.isNew) {
        // createdAt is set automatically by timestamps:true
    } else {
        (this as ICollaborationSession).updatedAt = new Date();
    }
    next();
});


const CollaborationSession = mongoose.model<ICollaborationSession>('CollaborationSession', CollaborationSessionSchema);

export default CollaborationSession;