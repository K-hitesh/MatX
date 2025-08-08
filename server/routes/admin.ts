// D:\Building Materials\project\server\routes\admin.ts (Main Admin Router)

import express from 'express';
import type { Request, Response, NextFunction } from 'express';

// Assuming verifyToken populates req.user with _id and role
import { verifyToken, requireRole } from '../middleware/authMiddleware.js'; // Ensure requireRole is imported!

// Import individual admin route modules
import user from './user.js';
import product from './products.js';
import order from './orders.js';
import payment from './payment.js';
import analytics from './analyticsRoutes.js';
import feedback from './feedbackRoutes.js';
import content from './contentRoutes.js';
import settings from './settingsRoutes.js';

const router = express.Router();

// --- MODIFIED: Inclusive middleware for general admin panel access ---
// This middleware acts as the first gate for ANY route under /api/admin/*
// It checks if the user's role is at least 'employee' (or higher: admin, superadmin).
const isAllowedAdminPanelAccess = (req: Request, res: Response, next: NextFunction) => {
    // req.user is populated by verifyToken
    if (req.user && (req.user.role === 'employee' || req.user.role === 'admin' || req.user.role === 'superadmin')) {
        next(); // User has sufficient role to access the admin panel namespace
    } else {
        console.log('Admin Panel Access Denied: User role:', req.user?.role);
        res.status(403).json({ message: 'Access Denied: Insufficient privileges for admin panel.' });
    }
};

// Apply verifyToken (to ensure user is authenticated)
// and then isAllowedAdminPanelAccess (to ensure they are an admin user type)
// for all routes mounted under /api/admin.
router.use(verifyToken as express.RequestHandler, isAllowedAdminPanelAccess as express.RequestHandler);

// --- Mount individual route modules ---
// All routes defined in these sub-modules will be prefixed with /api/admin/
// Granular role checks for specific endpoints are now handled *within* each of these sub-router files.
router.use('/users', user);
router.use('/products', product);
router.use('/orders', order);
router.use('/payments', payment);
router.use('/analytics', analytics);
router.use('/feedback', feedback);
router.use('/content', content);
router.use('/settings', settings);

export default router;