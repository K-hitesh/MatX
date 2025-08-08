import mongoose, { Document, Schema, Types } from 'mongoose';

export interface IAr extends Document { // <--- MUST HAVE 'export' HERE
    _id: Types.ObjectId;
    name: string;
    modelUrl: string;
    description?: string;
    createdAt: Date;
    updatedAt: Date;
}

const ArSchema = new Schema<IAr>({
    name: { type: String, required: true },
    modelUrl: { type: String, required: true },
    description: { type: String },
}, { timestamps: true });

const Ar = mongoose.model<IAr>('Ar', ArSchema);
export default Ar;