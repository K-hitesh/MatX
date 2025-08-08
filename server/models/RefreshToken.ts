// D:\Building Materials\project\server\src\models\RefreshToken.ts
import mongoose from 'mongoose';

const RefreshTokenSchema = new mongoose.Schema({
    token: { type: String, required: true, unique: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    expiresAt: { type: Date, required: true },
    createdAt: { type: Date, default: Date.now },
    // Optional: Add more fields for better security/tracking
    ipAddress: { type: String },
    userAgent: { type: String },
    isValid: { type: Boolean, default: true } // For explicit invalidation
});

// Add index for faster lookup and expiration
RefreshTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

const RefreshToken = mongoose.model('RefreshToken', RefreshTokenSchema);
export default RefreshToken;