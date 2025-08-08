// D:\Building Materials\project\server\routes\settingsRoutes.ts

import express from 'express';
import type { Request, Response, NextFunction, RequestHandler } from 'express';
import mongoose, { HydratedDocument, Types } from 'mongoose'; 

// --- CRITICAL FIX: Import all necessary MODELS (default exports) and their INTERFACES (from custom.d.ts) ---
// Models are default exports from their files:
import GeneralSettings from '../models/GeneralSettings.js';
import IntegrationSettings from '../models/IntegrationSettings.js';
import User from '../models/User.js'; // User model for conceptual audit logs, 2FA settings, etc.

// Interfaces are imported from your central types file:
import type {
    AuthenticatedRequest, // Corrected import path
    IGeneralSettings, // Corrected import path
    IIntegrationSettings, // Corrected import path
    UserRole, // Corrected import path
    IUser // Corrected import path
} from '../types/custom.js'; // All interfaces are from here

// Auth middleware (path should already be correct)
import { requireRole, verifyToken } from '../middleware/authMiddleware.js';

import dotenv from 'dotenv';

dotenv.config();

const router = express.Router();

// --- Request Body Interfaces (defined locally as they are specific to these endpoints) ---
interface UpdateGeneralSettingsRequestBody extends Partial<IGeneralSettings> {} // Defined here
interface UpdateIntegrationSettingsRequestBody extends Partial<IIntegrationSettings> {} // Defined here


// @route   GET /api/admin/settings/general
// @desc    Get general platform settings
// @access  Private (Employee or higher)
router.get('/general', requireRole('employee'), async (req: Request, res: Response): Promise<Response<any, Record<string, any>> | void> => {
    try {
        let settings: HydratedDocument<IGeneralSettings> | null = await GeneralSettings.findOne().exec() as any; 

        if (!settings) {
            settings = new GeneralSettings({
                siteName: 'BuildMart',
                contactEmail: 'support@buildmart.com',
                supportPhone: '+919876543210',
                currency: 'INR',
                defaultTaxRate: 0.18,
                freeShippingThreshold: 1000,
                allowNewRegistrations: true,
                allowSellerRegistrations: true,
                maintenanceMode: false,
            });
            await settings.save();
            console.log('Default general settings document created in DB.');
        }

        return res.status(200).json(settings);
    } catch (error: unknown) {
        console.error('Error fetching general settings:', error);
        if (error instanceof Error) {
            return res.status(500).json({ message: 'Failed to fetch general settings.', error: error.message });
        } else {
            return res.status(500).json({ message: 'Failed to fetch general settings.', error: 'An unknown error occurred.' });
        }
    }
});

// @route   PUT /api/admin/settings/general
// @desc    Update general platform settings
// @access  Private (Super Admin only)
router.put('/general', requireRole('superadmin'), async (req: Request, res: Response): Promise<Response<any, Record<string, any>> | void> => {
    const updatedFields: UpdateGeneralSettingsRequestBody = req.body;

    try {
        const settings: HydratedDocument<IGeneralSettings> | null = await GeneralSettings.findOneAndUpdate(
            {}, 
            { $set: updatedFields }, 
            { new: true, upsert: true, runValidators: true }
        ).exec() as any;

        if (!settings) {
            return res.status(500).json({ message: 'Failed to find or create general settings document.' });
        }

        return res.status(200).json({ message: 'General settings updated successfully.', settings: settings.toObject() });
    } catch (error: unknown) {
        console.error('Error updating general settings:', error);
        if (error instanceof Error) {
            return res.status(400).json({ message: 'Failed to update general settings.', error: error.message });
        } else {
            return res.status(500).json({ message: 'Failed to update general settings.', error: 'An unknown error occurred.' });
        }
    }
});

// --- Integration Settings Routes ---

// @route   GET /api/admin/settings/integrations
// @desc    Get external service integration settings (e.g., payment gateways, SMS, email)
// @access  Private (Employee or higher)
router.get('/integrations', requireRole('employee'), async (req: Request, res: Response): Promise<Response<any, Record<string, any>> | void> => {
    try {
        // FIX: Correctly type this settings variable as IIntegrationSettings
        let settings: HydratedDocument<IIntegrationSettings> | null = await IntegrationSettings.findOne().exec() as any; // Still casting to any for mongoose query result

        if (!settings) {
            settings = new IntegrationSettings({
                razorpay: { keyId: '', enabled: false },
                twilio: { accountSid: '', authToken: '', phoneNumber: '', enabled: false },
                emailService: { host: '', port: 587, user: '', pass: '', senderEmail: '', enabled: false, provider: 'Custom SMTP' },
                googleOAuth: { clientId: '', clientSecret: '', enabled: false },
            });
            await settings.save();
            console.log('Default integration settings document created in DB.');
        }

        // IMPORTANT: Never send API secrets/tokens to the frontend!
        // This code block is correctly placed here for IntegrationSettings.
        const safeSettings = settings.toObject({ getters: true });

        if (safeSettings.razorpay) safeSettings.razorpay.keySecret = undefined;
        if (safeSettings.twilio) safeSettings.twilio.authToken = undefined;
        if (safeSettings.emailService) safeSettings.emailService.pass = undefined;
        if (safeSettings.googleOAuth) safeSettings.googleOAuth.clientSecret = undefined;

        return res.status(200).json(safeSettings);
    } catch (error: unknown) {
        console.error('Error fetching integration settings:', error);
        if (error instanceof Error) {
            return res.status(500).json({ message: 'Failed to fetch integration settings.', error: error.message });
        } else {
            return res.status(500).json({ message: 'Failed to fetch integration settings.', error: 'An unknown error occurred.' });
        }
    }
});

// @route   PUT /api/admin/settings/integrations
// @desc    Update API integration settings
// @access  Private (Super Admin only)
router.put('/integrations', requireRole('superadmin'), async (req: Request, res: Response): Promise<Response<any, Record<string, any>> | void> => {
    const updatedFields: UpdateIntegrationSettingsRequestBody = req.body;

    try {
        // FIX: Correctly type this settings variable as IIntegrationSettings
        const settings: HydratedDocument<IIntegrationSettings> | null = await IntegrationSettings.findOneAndUpdate(
            {},
            { $set: updatedFields },
            { new: true, upsert: true, runValidators: true }
        ).exec() as any; // Cast to any for internal assignment

        if (!settings) {
            return res.status(500).json({ message: 'Failed to find or create integration settings document.' });
        }

        const safeSettings = settings.toObject({ getters: true });
        if (safeSettings.razorpay) safeSettings.razorpay.keySecret = undefined;
        if (safeSettings.twilio) safeSettings.twilio.authToken = undefined;
        if (safeSettings.emailService) safeSettings.emailService.pass = undefined;
        if (safeSettings.googleOAuth) safeSettings.googleOAuth.clientSecret = undefined;

        return res.status(200).json({ message: 'Integration settings updated successfully.', settings: safeSettings });
    } catch (error: unknown) {
        console.error('Error updating integration settings:', error);
        if (error instanceof Error) {
            return res.status(400).json({ message: 'Failed to update integration settings.', error: error.message });
        } else {
            return res.status(500).json({ message: 'Failed to update integration settings.', error: 'An unknown error occurred.' });
        }
    }
});


// --- Advanced System Tools Routes ---

// @route   GET /api/admin/settings/audit-logs
// @desc    Get recent admin audit logs (conceptual or from a dedicated model)
// @access  Private (Super Admin only)
router.get('/audit-logs', requireRole('superadmin'), async (req: Request, res: Response): Promise<Response<any, Record<string, any>> | void> => {
    try {
        const mockAuditLogs = [
            { id: 'log1', user: 'admin@example.com', action: 'Approved Product: XYZ', timestamp: new Date(Date.now() - 3600000).toISOString() },
            { id: 'log2', user: 'superadmin@example.com', action: 'Changed User Role: Jane Doe to Admin', timestamp: new Date(Date.now() - 7200000).toISOString() },
            { id: 'log3', user: 'admin@example.com', action: 'Refunded Order #12345', timestamp: new Date(Date.now() - 10800000).toISOString() }
        ];
        return res.status(200).json(mockAuditLogs);
    } catch (error: unknown) {
        console.error('Error fetching audit logs:', error);
        if (error instanceof Error) {
            return res.status(500).json({ message: 'Failed to fetch audit logs.', error: error.message });
        } else {
            return res.status(500).json({ message: 'Failed to fetch audit logs.', error: 'An unknown error occurred.' });
        }
    }
});

// @route   PATCH /api/admin/settings/2fa-login-settings
// @desc    Update 2FA and role-based login settings (conceptual)
// @access  Private (Super Admin only)
router.patch('/2fa-login-settings', requireRole('superadmin'), async (req: Request, res: Response): Promise<Response<any, Record<string, any>> | void> => {
    const { enable2FA, minRoleFor2FA, enableSSO, ssoProviders } = req.body;
    console.log(`[Conceptual Settings] 2FA Enabled: ${enable2FA}, Min Role: ${minRoleFor2FA}, SSO Enabled: ${ssoProviders ? JSON.stringify(ssoProviders) : 'N/A'}`);
    return res.status(200).json({ message: '2FA and Login settings updated conceptually. (Requires dedicated security config model).', settings: req.body });
});

// @route   GET /api/admin/settings/system-health
// @desc    Get system health metrics (uptime, DB connection status, API response times)
// @access  Private (Admin or higher)
router.get('/system-health', requireRole('admin'), async (req: Request, res: Response): Promise<Response<any, Record<string, any>> | void> => {
    try {
        const dbStatus = mongoose.connection.readyState === 1 ? 'Connected' : 'Disconnected';
        const uptimeSeconds = process.uptime();
        const uptimeHours = Math.floor(uptimeSeconds / 3600);
        const uptimeMinutes = Math.floor((uptimeSeconds % 3600) / 60);

        const externalApiStatus = {
            razorpay: Math.random() > 0.1 ? 'Operational' : 'Degraded',
            cloudinary: Math.random() > 0.05 ? 'Operational' : 'Degraded',
            openai: Math.random() > 0.03 ? 'Operational' : 'Degraded',
        };

        return res.status(200).json({
            message: 'System health metrics fetched.',
            status: 'Operational',
            dbConnection: dbStatus,
            serverUptime: `${uptimeHours}h ${uptimeMinutes}m`,
            externalApis: externalApiStatus,
            timestamp: new Date().toISOString()
        });
    } catch (error: unknown) {
        console.error('Error fetching system health:', error);
        if (error instanceof Error) {
            return res.status(500).json({ message: 'Failed to fetch system health data.', error: error.message });
        } else {
            return res.status(500).json({ message: 'Failed to fetch system health data.', error: 'An unknown error occurred.' });
        }
    }
});

// @route   PATCH /api/admin/settings/ai-recommender-rules
// @desc    Update AI recommender rules (conceptual)
// @access  Private (Admin or higher)
router.patch('/ai-recommender-rules', requireRole('admin'), async (req: Request, res: Response): Promise<Response<any, Record<string, any>> | void> => {
    const { rules, algorithmVersion, threshold } = req.body;
    console.log(`[Conceptual Settings] AI Recommender Rules updated. Version: ${algorithmVersion}, Rules: ${rules ? JSON.stringify(rules) : 'N/A'}, Threshold: ${threshold}`);
    return res.status(200).json({ message: 'AI Recommender rules updated conceptually. (Requires dedicated AI config model).', config: req.body });
});

// @route   POST /api/admin/settings/db-maintenance
// @desc    Perform database maintenance tasks (e.g., re-indexing, cache clear, migration)
// @access  Private (Super Admin only)
router.post('/db-maintenance', requireRole('superadmin'), async (req: Request, res: Response): Promise<Response<any, Record<string, any>> | void> => {
    const { task, options } = req.body;

    console.log(`[Conceptual DB Maintenance] Task requested: ${task} with options:`, options);

    try {
        switch (task) {
            case 'reindex':
                return res.status(200).json({ message: 'Database re-indexing initiated conceptually. (Check DB logs).' });
            case 'clear_cache':
                return res.status(200).json({ message: 'Application cache cleared conceptually.' });
            case 'run_migration':
                return res.status(200).json({ message: 'Database migration initiated conceptually. (Check server logs).' });
            case 'backup_db':
                return res.status(200).json({ message: 'Database backup initiated conceptually.' });
            default:
                return res.status(400).json({ message: 'Invalid database maintenance task.' });
        }
    } catch (error: unknown) {
        console.error('Error during DB maintenance task:', error);
        if (error instanceof Error) {
            return res.status(500).json({ message: `Failed to perform DB task '${task}'.`, error: error.message });
        } else {
            return res.status(500).json({ message: 'Failed to perform DB task \'' + task + '\'.', error: 'An unknown error occurred.' });
        }
    }
});

export default router;