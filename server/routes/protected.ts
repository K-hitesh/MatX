import express, { Request, Response, NextFunction, RequestHandler } from 'express'; // Import RequestHandler
import jwt from 'jsonwebtoken';
import dotenv from 'dotenv'; // Import dotenv to load environment variables
// --- CRITICAL FIX: Import AuthenticatedRequest from custom-express.d.ts ---
import { AuthenticatedRequest } from '../types/custom.d.js';

dotenv.config(); // Load environment variables

const router = express.Router();

// --- CRITICAL FIX: Ensure JWT_SECRET is defined ---
const JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET) {
    console.error('❌ FATAL ERROR: JWT_SECRET environment variable is not defined for protected routes.');
    process.exit(1); // Exit if critical env var is missing
}
// --- END CRITICAL FIX ---


// --- REMOVED: Local AuthenticatedRequest interface definition ---
// This interface is now imported from '../types/custom-express.d.js'
// to ensure a single, consistent definition across the project.


// Middleware to verify JWT token
const authenticateToken: RequestHandler = (req: Request, res: Response, next: NextFunction) => { // FIX: Use basic Request type
    const authReq = req as AuthenticatedRequest; // CRITICAL: Assert req type here
    const authHeader = authReq.headers['authorization'];
    const token = authHeader?.split(' ')[1]; // Bearer <token>

    if (!token) {
        return res.status(401).json({ message: 'Access token missing' });
    }

    jwt.verify(token, JWT_SECRET, (err, user) => {
        if (err) {
            if (err instanceof jwt.TokenExpiredError) {
                return res.status(401).json({ message: 'Token expired' });
            }
            if (err instanceof jwt.JsonWebTokenError) {
                return res.status(403).json({ message: 'Invalid token' });
            }
            return res.status(500).json({ message: 'Authentication failed: ' + (err as Error).message });
        }
        // Assign and assert type to authReq.user
        authReq.user = user as AuthenticatedRequest['user'];
        next();
    });
};

// ✅ Example protected route
const testProtectedRouteHandler: RequestHandler = (req: Request, res: Response) => { // FIX: Use basic Request type
    const authReq = req as AuthenticatedRequest; // CRITICAL: Assert req type here
    if (!authReq.user) {
        return res.status(500).json({ message: 'User data not found after authentication.' });
    }
    res.json({
        message: 'Protected route is working',
        user: authReq.user
    });
};
router.get('/test', authenticateToken, testProtectedRouteHandler);

export default router;