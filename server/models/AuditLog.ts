// D:\Building Materials\project\server\src\models\AuditLog.ts
import mongoose, { Document, Schema } from 'mongoose';

// Define the interface for an AuditLog document
export interface IAuditLog extends Document {
    action: string; // e.g., 'USER_STATUS_UPDATE', 'PRODUCT_DELETED', 'ROLE_ASSIGNED', 'SETTINGS_UPDATED'
    actor: mongoose.Types.ObjectId; // The user who performed the action
    target?: mongoose.Types.ObjectId; // The user/product/order/setting document affected
    targetType?: string; // e.g., 'User', 'Product', 'Order', 'Setting'
    details: Record<string, any>; // Object containing specific changes or context (e.g., {oldStatus: 'pending', newStatus: 'active'})
    timestamp: Date;
    ipAddress?: string; // IP address of the actor
    userAgent?: string; // User-Agent string of the client
}

const AuditLogSchema: Schema = new Schema({
    action: { type: String, required: true },
    actor: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    target: { type: Schema.Types.ObjectId, refPath: 'targetType', required: false }, // Use refPath for dynamic reference
    targetType: { type: String, enum: ['User', 'Product', 'Order', 'Category', 'Setting', 'Payment', 'Feedback', 'General'], required: false }, // Broad types
    details: { type: Schema.Types.Mixed, default: {} }, // Mixed type for flexible details object
    timestamp: { type: Date, default: Date.now },
    ipAddress: { type: String },
    userAgent: { type: String }
});

// Index for faster querying by actor, target, or date range
AuditLogSchema.index({ actor: 1, timestamp: -1 });
AuditLogSchema.index({ target: 1, timestamp: -1 });

const AuditLog = mongoose.model<IAuditLog>('AuditLog', AuditLogSchema);
export default AuditLog;