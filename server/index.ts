// D:\Building Materials\project\server\src\index.ts

import dotenv from 'dotenv';
dotenv.config(); // THIS MUST BE AT THE VERY TOP OF YOUR APPLICATION ENTRY FILE

import express, { Request, Response, NextFunction } from 'express';
import mongoose from 'mongoose';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

// Socket.IO imports
import http from 'http';
import { Server as SocketIOServer } from 'socket.io';

import cors from 'cors';
import cookieParser from 'cookie-parser';

// --- SECURITY IMPORTS ---
import helmet from 'helmet'; // For setting various HTTP headers for security
import rateLimit from 'express-rate-limit'; // For API rate limiting
import mongoSanitize from 'express-mongo-sanitize'; // To prevent MongoDB Operator Injection
// import csurf from 'csurf'; // Optional: For CSRF protection (more complex setup)
// import morgan from 'morgan'; // For HTTP request logging (useful for monitoring)
// --- END SECURITY IMPORTS ---

// --- Local Route Imports ---
// Ensure these paths match your actual file structure and file names (.js extension for ES Modules)
import authRoutes from './routes/auth.js';
import productRoutes from './routes/products.js'; // Public product routes
import categoryRoutes from './routes/categories.js';
import orderRoutes from './routes/orders.js'; // Consolidated order management
import offerRoutes from './routes/offers.js'; // Offer management
import arRoutes from './routes/ar.js';
import wishlistRoutes from './routes/wishlist.js';
import recommendationRoutes from './routes/recommendation.js';
import questionRoutes from './routes/question.js';
import paymentRoutes from './routes/payment.js'; // Renamed to payments.js for consistency
import roomRoutes from './routes/rooms.js';
import roomSnapshotRoutes from './routes/roomSnapshot.js';
import layoutRoutes from './routes/layouts.js';
import protectedRoutes from './routes/protected.js'; // Example for non-admin protected routes
import invoiceRoutes from './routes/invoice.js'; // Specific invoice routes
import reviewRoutes from './routes/review.js';
import roomMemoryRoutes from './routes/roomMemory.js';
import siteHealthRoutes from './routes/siteHealth.js';
import roomSessionRoutes from './routes/roomSession.js';
import aiRoutes from './routes/ai.js';
import cartRoutes from './routes/cart.js';
import roomCommentRoutes from './routes/roomCommentRoutes.js';
import collaborationRoutes from './routes/collaborationRoutes.js';
import returnsRoutes from './routes/returns.js'; // Returns management (from our previous work)
// NEW: Import for tickets/support routes
import ticketRoutes from './routes/tickets.js'; // Assuming you will create this file for support tickets

// Admin-specific imports for top-level admin routes
// NOTE: Your 'admin.js' might import other sub-admin routes like 'users', 'feedback', etc.
// If so, make sure those are correctly defined and imported within your 'admin.js' file.
import adminRoutes from './routes/admin.js';
// If your 'user.ts' is a general user management file, import it here.
import userRoutes from './routes/user.js'; // Assuming user.js for general and admin user routes

// Imports for routes that might be mounted both publicly and under admin
// These should generally be designed to handle their own role checks internally if mounted publicly
import feedbackRoutes from './routes/feedbackRoutes.js';
import contentRoutes from './routes/contentRoutes.js';
import settingsRoutes from './routes/settingsRoutes.js';
import analyticsRoutes from './routes/analyticsRoutes.js';

// Abandoned cart checker cron job
import startAbandonedCartChecker from './cron/abandonedCartChecker.js';

// --- Helper to get __filename and __dirname in ES module scope ---
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const server = http.createServer(app);

// INITIALIZE SOCKET.IO SERVER WITH THE HTTP SERVER INSTANCE
export const io = new SocketIOServer(server, {
    cors: {
        origin: process.env.CLIENT_URL ? process.env.CLIENT_URL.split(',') : ["http://localhost:5173", "http://127.0.0.1:5173"],
        methods: ["GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS"],
        credentials: true
    }
});

// --- TEMPORARY DEBUG LOGS FOR ENVIRONMENT VARIABLES (Recommended to remove in production) ---
console.log('--- Environment Variables Loaded ---');
console.log('PORT:', process.env.PORT);
console.log('MONGO_URI:', process.env.MONGO_URI ? 'Loaded' : 'NOT LOADED');
console.log('EMAIL_HOST:', process.env.EMAIL_HOST);
console.log('EMAIL_PORT:', process.env.EMAIL_PORT);
console.log('EMAIL_USER:', process.env.EMAIL_USER);
console.log('EMAIL_PASS (first 5 chars):', process.env.EMAIL_PASS ? process.env.EMAIL_PASS.substring(0, 5) + '...' : 'NOT LOADED');
console.log('EMAIL_FROM:', process.env.EMAIL_FROM);
console.log('JWT_SECRET:', process.env.JWT_SECRET ? 'Loaded' : 'NOT LOADED');
console.log('REFRESH_TOKEN_SECRET:', process.env.REFRESH_TOKEN_SECRET ? 'Loaded' : 'NOT LOADED');
console.log('OTP_SECRET:', process.env.OTP_SECRET ? 'Loaded' : 'NOT LOADED');
console.log('RAZORPAY_KEY_ID:', process.env.RAZORPAY_KEY_ID ? 'Loaded' : 'NOT LOADED');
console.log('CLOUDINARY_CLOUD_NAME:', process.env.CLOUDINARY_CLOUD_NAME ? 'Loaded' : 'NOT LOADED');
console.log('CLOUDINARY_API_KEY:', process.env.CLOUDINARY_API_KEY ? 'Loaded' : 'NOT LOADED');
console.log('CLOUDINARY_API_SECRET:', process.env.CLOUDINARY_API_SECRET ? 'Loaded' : 'NOT LOADED');
console.log('TWILIO_ACCOUNT_SID:', process.env.TWILIO_ACCOUNT_SID ? 'Loaded' : 'NOT LOADED');
console.log('TWILIO_AUTH_TOKEN:', process.env.TWILIO_AUTH_TOKEN ? 'Loaded' : 'NOT LOADED');
console.log('TWILIO_PHONE_NUMBER:', process.env.TWILIO_PHONE_NUMBER ? 'Loaded' : 'NOT LOADED');
console.log('GOOGLE_CLIENT_ID:', process.env.GOOGLE_CLIENT_ID ? 'Loaded' : 'NOT LOADED');
console.log('OPENAI_API_KEY:', process.env.OPENAI_API_KEY ? 'Loaded' : 'NOT LOADED');
console.log('GEMINI_API_KEY:', process.env.GEMINI_API_KEY ? 'Loaded' : 'NOT LOADED');
console.log('CLIENT_URL:', process.env.CLIENT_URL ? 'Loaded' : 'NOT LOADED');
console.log('--- End Env Vars ---');


// CRITICAL: CORS Configuration MUST BE AT THE VERY TOP, EVEN BEFORE OTHER MIDDLEWARE
app.use(cors({
    origin: process.env.CLIENT_URL ? process.env.CLIENT_URL.split(',') : ['http://localhost:5173', 'http://127.0.0.1:5173'],
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'], // Keep Authorization for JWT headers if you use them elsewhere
}));

// Handle preflight requests (OPTIONS method) - Place right after app.use(cors())
app.options('*', cors());

// --- SECURITY MIDDLEWARE (ORDER MATTERS!) ---

// 1. Helmet: Secure Express apps by setting various HTTP headers
app.use(helmet());

// 2. Rate Limiting: Apply to all requests (adjust limits as needed)
const apiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 5000,
    message: 'Too many requests from this IP, please try again after 15 minutes',
    standardHeaders: true,
    legacyHeaders: false,
});
// Apply to all API calls. Consider more specific limiters for login routes.
app.use('/api/', apiLimiter);

// Optional: More aggressive rate limiter for authentication routes
const authLimiter = rateLimit({
    windowMs: 5 * 60 * 1000, // 5 minutes
    max: 100,
    message: 'Too many login attempts from this IP, please try again after 5 minutes',
    standardHeaders: true,
    legacyHeaders: false,
});
app.use('/api/auth/login', authLimiter);
app.use('/api/auth/register', authLimiter);

// 3. Body parsers (after CORS and Rate Limiting)
app.use(express.json({ limit: '50mb' })); // Parses JSON request bodies
app.use(express.urlencoded({ extended: true, limit: '50mb' })); // Parses URL-encoded request bodies
app.use(cookieParser()); // Parses cookies from request headers

// 4. Mongo Sanitize: Prevents MongoDB Operator Injection
// This should be used before any route handlers that process user input destined for MongoDB queries.
app.use(mongoSanitize({
    replaceWith: '_', // Replace forbidden characters with '_'
}));

// Optional: Request Logger (useful for debugging and production monitoring)
// app.use(morgan('combined')); // 'combined' for standard Apache-like log output

// Optional: CSRF Protection (more complex, consider adding later if needed, requires session management)
/*
const csrfProtection = csurf({ cookie: true });
app.use(csrfProtection); // Apply after cookie-parser and body-parser
router.use((req, res, next) => {
    res.cookie('XSRF-TOKEN', req.csrfToken()); // Set CSRF token in a cookie for frontend to read
    next();
});
*/

// --- END SECURITY MIDDLEWARE ---

// Static file serving
const publicDir = path.join(__dirname, '..', 'public'); // Go up one level from src/dist to server/public
app.use(express.static(publicDir));
app.use('/models', express.static(path.join(publicDir, 'models')));

// Directory creation logic (for uploads and public models)
const uploadsDir = path.join(__dirname, '..', 'uploads'); // Relative to dist/
const modelsDir = path.join(publicDir, 'models'); // Relative to public/

if (!fs.existsSync(uploadsDir)) {
    console.log(`Creating uploads directory: ${uploadsDir}`);
    fs.mkdirSync(uploadsDir, { recursive: true });
}
if (!fs.existsSync(modelsDir)) {
    console.log(`Creating models directory: ${modelsDir}`);
    fs.mkdirSync(modelsDir, { recursive: true });
}

// --- API ROUTES - Mount your top-level routers here ---
// Ensure all your route files are correctly imported and mounted.

// Public/General API routes
app.use('/api/auth', authRoutes);
app.use('/api/products', productRoutes);
app.use('/api/categories', categoryRoutes);
app.use('/api/orders', orderRoutes); // Customer-facing order routes
app.use('/api/offers', offerRoutes); // Customer-facing offer routes (e.g., to apply offers)
app.use('/api/ar', arRoutes);
app.use('/api/wishlist', wishlistRoutes);
app.use('/api/recommend', recommendationRoutes);
app.use('/api/questions', questionRoutes);
app.use('/api/payments', paymentRoutes); // General payment routes (e.g., initiating Razorpay order)
app.use('/api/rooms', roomRoutes);
app.use('/api/room-snapshots', roomSnapshotRoutes);
app.use('/api/layouts', layoutRoutes);
app.use('/api/protected', protectedRoutes);
app.use('/api/invoice', invoiceRoutes);
app.use('/api/reviews', reviewRoutes);
app.use('/api/room-memory', roomMemoryRoutes);
app.use('/api/site-health', siteHealthRoutes);
app.use('/api/room-sessions', roomSessionRoutes);
app.use('/api/ai', aiRoutes);
app.use('/api/cart', cartRoutes);
app.use('/api/room-comments', roomCommentRoutes);
app.use('/api/collaborate', collaborationRoutes);
app.use('/api/feedback', feedbackRoutes); // General feedback routes
app.use('/api/content', contentRoutes); // General content routes (e.g., public categories)
app.use('/api/settings', settingsRoutes); // General settings routes (if any public settings)
app.use('/api/analytics', analyticsRoutes); // General analytics routes (e.g., public tracking)

// --- Admin-specific API routes ---
// These are usually protected by admin middleware (which might be in admin.js itself)
// or by specific role checks within the mounted routers (like /api/admin/users)
app.use('/api/admin', adminRoutes); // This is likely your main admin router which then imports others.

// If you have specific admin routes that are NOT sub-routes of `adminRoutes`
// but directly accessed, mount them here.
// Example: If `userRoutes` contains both public user routes AND admin user routes,
// you might mount it like this:
app.use('/api/users', userRoutes); // Public user-related endpoints (e.g., profile)
app.use('/api/admin/users', userRoutes); // Admin user management (e.g., /api/admin/users/employees)

// Specific Admin API routes that handle Admin Panel logic (already include role checks)
app.use('/api/admin/orders', orderRoutes); // Admin order management (from orderRoutes)
app.use('/api/admin/offers', offerRoutes); // Admin offer management (from offerRoutes)
app.use('/api/admin/payments', paymentRoutes); // Admin payments management (from paymentRoutes)
app.use('/api/admin/returns', returnsRoutes); // Admin returns management (from returnsRoutes)
app.use('/api/admin/feedback', feedbackRoutes); // Admin feedback management (from feedbackRoutes)
app.use('/api/admin/content', contentRoutes); // Admin content management (from contentRoutes)
app.use('/api/admin/settings', settingsRoutes); // Admin settings management (from settingsRoutes)
app.use('/api/admin/analytics', analyticsRoutes); // Admin analytics data (from analyticsRoutes)
app.use('/api/admin/tickets', ticketRoutes); // NEW: Admin ticket management (from ticketsRoutes)


// Global error handler - Ensure no sensitive data in production
app.use((err: Error, req: express.Request, res: express.Response, next: express.NextFunction) => {
    console.error('🚨 Global error handler caught an error:');
    console.error('Error Message:', err.message);
    console.error('Error Stack:', err.stack); // Only in development environments!

    if (res.headersSent) {
        return next(err);
    }

    const statusCode = (err as any).status || 500;
    res.status(statusCode).json({
        message: err.message || 'Internal server error',
        // In production, NEVER send err.stack or full error object.
        error: process.env.NODE_ENV === 'development' ? err : {},
    });
});

// Connect to MongoDB and start server
const MONGO_URI = process.env.MONGO_URI;
const PORT = process.env.PORT || 7000;
// Re-check all critical environment variables again here for robustness
const EMAIL_HOST = process.env.EMAIL_HOST;
const EMAIL_PORT = process.env.EMAIL_PORT;
const EMAIL_USER = process.env.EMAIL_USER;
const EMAIL_PASS = process.env.EMAIL_PASS;
const EMAIL_FROM = process.env.EMAIL_FROM;
const JWT_SECRET = process.env.JWT_SECRET;
const REFRESH_TOKEN_SECRET = process.env.REFRESH_TOKEN_SECRET;
const OTP_SECRET = process.env.OTP_SECRET;

if (!MONGO_URI || !JWT_SECRET || !REFRESH_TOKEN_SECRET || !OTP_SECRET || !EMAIL_HOST || !EMAIL_PORT || !EMAIL_USER || !EMAIL_PASS || !EMAIL_FROM) {
    console.error('❌ FATAL ERROR: One or more critical environment variables are not defined. Application cannot start.');
    console.error('Missing: MONGO_URI, JWT_SECRET, REFRESH_TOKEN_SECRET, OTP_SECRET, EMAIL_HOST, EMAIL_PORT, EMAIL_USER, EMAIL_PASS, EMAIL_FROM. Please set them in your .env file.');
    process.exit(1);
}

mongoose
    .connect(MONGO_URI)
    .then(() => {
        console.log('✅ Connected to MongoDB');
        server.listen(PORT, () => {
            console.log(`🚀 Backend HTTP server listening on http://localhost:${PORT}`);
            console.log(`✅ Socket.IO server is attached and ready on http://localhost:${PORT}`);
            // Call startAbandonedCartChecker here if it's imported at the top
            startAbandonedCartChecker();
        });
    })
    .catch((err: unknown) => {
        console.error('❌ MongoDB connection error:', (err as Error).message);
        process.exit(1);
    });

// Socket.IO connection handling
io.on('connection', (socket) => {
    console.log('✅ A user connected via Socket.IO:', socket.id);
    socket.on('joinRoom', (data: { roomId: string; userId: string }) => {
        socket.join(data.roomId);
        console.log(`User ${data.userId} joined room ${data.roomId}`);
        socket.to(data.roomId).emit('userJoined', { userId: data.userId, message: `${data.userId} has joined the room.` });
    });
    socket.on('sceneUpdate', (data: any) => {
        console.log('Received scene update from client:', data);
        socket.to(data.roomId).emit('sceneUpdate', data);
    });
    socket.on('disconnect', (reason: string) => {
        console.log('❌ User disconnected from Socket.IO:', socket.id, 'Reason:', reason);
    });
});

// Keep these process handlers for robust error catching
process.on('unhandledRejection', (reason: unknown, promise: Promise<any>) => {
    console.error('🔴 Unhandled Rejection at:', promise, 'reason:', reason);
    process.exit(1);
});

process.on('uncaughtException', (error: Error) => {
    console.error('🛑 Uncaught Exception:', error);
    process.exit(1);
});