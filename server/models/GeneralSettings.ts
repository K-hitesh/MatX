// D:\Building Materials\project\server\src\models\GeneralSettings.ts

import mongoose, { Schema, Document } from 'mongoose';
import type { IGeneralSettings } from 'types/custom.d.ts'; // Import from your centralized types

const GeneralSettingsSchema = new Schema<IGeneralSettings>({
    siteName: { type: String, required: true, default: 'BuildMart' },
    contactEmail: { type: String, required: true, default: 'support@buildmart.com' },
    supportPhone: { type: String, default: '+919876543210' },
    currency: { type: String, default: 'INR' },
    defaultTaxRate: { type: Number, default: 0.18 },
    freeShippingThreshold: { type: Number, default: 1000 },
    allowNewRegistrations: { type: Boolean, default: true },
    allowSellerRegistrations: { type: Boolean, default: true },
    maintenanceMode: { type: Boolean, default: false },
    // Add any other general settings properties here
}, { timestamps: true });

const GeneralSettings = mongoose.model<IGeneralSettings>('GeneralSettings', GeneralSettingsSchema);

export default GeneralSettings;