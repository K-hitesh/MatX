// D:\Building Materials\project\server\routes\customer.ts

import express, { Request, Response, NextFunction, RequestHandler } from 'express'; // Import RequestHandler
// --- START CORRECTION for TS2307: Cannot find module ---
// Ensure this path is correct and the middleware file (authMiddleware.ts) exists.
// Assuming customerAuthMiddleware is a named export from authMiddleware.js.
import { customerAuthMiddleware } from '../middleware/authMiddleware.js'; // Added .js, assuming authMiddleware.ts exists and exports it
// --- CRITICAL FIX: Import AuthenticatedRequest from custom-express.d.ts ---
import { AuthenticatedRequest } from '../types/custom.d.js';
// --- END CORRECTION ---

const router = express.Router();

// --- REMOVED: Local AuthenticatedRequest interface definition ---
// This interface is now imported from '../types/custom-express.d.js'
// to ensure a single, consistent definition across the project.


// @route GET /api/customer/dashboard
// @desc Example protected route - customer dashboard
// @access Private (Customer only)
const getCustomerDashboardHandler: RequestHandler = (req: Request, res: Response) => { // FIX: Use basic Request type
    const authReq = req as AuthenticatedRequest; // CRITICAL: Assert req type here
    // Ensure req.user and req.user.name exist before accessing
    if (!authReq.user || !authReq.user.name) { // Use authReq
        return res.status(401).json({ message: 'Authentication failed: User data not found.' });
    }
    res.json({ message: `Welcome, ${authReq.user.name}`, user: authReq.user }); // Use authReq.user
};
router.get('/dashboard', customerAuthMiddleware, getCustomerDashboardHandler);

export default router;