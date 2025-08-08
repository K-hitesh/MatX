// D:\Building Materials\project\server\src\models\IntegrationSettings.ts

import mongoose, { Schema, Document } from 'mongoose';
import type { IIntegrationSettings } from 'custom.d.ts'; // Import from your centralized types

const RazorpaySettingsSchema = new Schema<IIntegrationSettings['razorpay']>({
    keyId: { type: String, default: '' },
    keySecret: { type: String, default: '', select: false }, // Store securely, never expose
    enabled: { type: Boolean, default: false },
});

const TwilioSettingsSchema = new Schema<IIntegrationSettings['twilio']>({
    accountSid: { type: String, default: '' },
    authToken: { type: String, default: '', select: false }, // Store securely
    phoneNumber: { type: String, default: '' },
    enabled: { type: Boolean, default: false },
});

const EmailServiceSettingsSchema = new Schema<IIntegrationSettings['emailService']>({
    host: { type: String, default: '' },
    port: { type: Number, default: 587 },
    user: { type: String, default: '' },
    pass: { type: String, default: '', select: false }, // Store securely
    senderEmail: { type: String, default: '' },
    enabled: { type: Boolean, default: false },
    provider: { type: String, default: 'Custom SMTP' },
});

const GoogleOAuthSettingsSchema = new Schema<IIntegrationSettings['googleOAuth']>({
    clientId: { type: String, default: '' },
    clientSecret: { type: String, default: '', select: false }, // Store securely
    enabled: { type: Boolean, default: false },
});


const IntegrationSettingsSchema = new Schema<IIntegrationSettings>({
    razorpay: { type: RazorpaySettingsSchema, default: {} },
    twilio: { type: TwilioSettingsSchema, default: {} },
    emailService: { type: EmailServiceSettingsSchema, default: {} },
    googleOAuth: { type: GoogleOAuthSettingsSchema, default: {} },
    // Add other integration settings here
}, { timestamps: true });

const IntegrationSettings = mongoose.model<IIntegrationSettings>('IntegrationSettings', IntegrationSettingsSchema);

export default IntegrationSettings;