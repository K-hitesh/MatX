// D:\Building Materials\project\server\src\middleware\authMiddleware.ts

import jwt, { JwtPayload } from 'jsonwebtoken';
import dotenv from 'dotenv';
import { Request, Response, NextFunction, RequestHandler } from 'express';
import mongoose from 'mongoose'; 

// FIX: Use 'import type' for type declarations from custom.d.ts
import type { IUser, UserRole, UserStatus, AuthenticatedRequest, IAuthUser } from '../types/custom.js'; 

// Import User model (value)
import User from '../models/User.js'; 
// NEW: Import RefreshToken model (assuming you have created this file)
import RefreshToken from '../models/RefreshToken.js'; 

dotenv.config();

const JWT_SECRET: string = process.env.JWT_SECRET as string;
const REFRESH_TOKEN_SECRET: string = process.env.REFRESH_TOKEN_SECRET as string;


if (!JWT_SECRET) {
    console.error('❌ FATAL ERROR: JWT_SECRET environment variable is not set in authMiddleware.ts!');
    process.exit(1);
}
if (!REFRESH_TOKEN_SECRET) {
    console.error('❌ FATAL ERROR: REFRESH_TOKEN_SECRET environment variable is not set in authMiddleware.ts!');
    process.exit(1);
}

// FIX: Added 'export' keyword to make IJwtPayload accessible from other modules
export interface IJwtPayload {
    _id: mongoose.Types.ObjectId;
    id: string; 
    role: UserRole;
    status: UserStatus;
    name?: string;
    email?: string;
    phone?: string;
    avatar?: string;
    gstin?: string;
    companyName?: string;
    address?: {
        addressLine1?: string;
        addressLine2?: string;
        city?: string;
        state?: string;
        postalCode?: string;
        country?: string;
    };
    iat?: number;
    exp?: number;
}


/**
 * Generates a new access token.
 * @param userPayload The simplified user data to include in the JWT.
 * @returns A signed JWT access token string.
 */
export const generateAccessToken = (userPayload: IJwtPayload): string => { 
    return jwt.sign(userPayload, JWT_SECRET, { expiresIn: '15m' }); // Access token expires in 15 minutes
};

/**
 * Generates and saves a new refresh token in the database.
 * @param userId The ID of the user.
 * @param ipAddress The IP address of the client.
 * @param userAgent The user agent string of the client.
 * @returns A signed JWT refresh token string.
 */
export const generateRefreshToken = async (userId: string, ipAddress: string, userAgent: string): Promise<string> => {
    const token = jwt.sign({ _id: userId }, REFRESH_TOKEN_SECRET, { expiresIn: '7d' }); // Refresh token expires in 7 days
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days from now

    const newRefreshToken = new RefreshToken({
        token,
        userId: new mongoose.Types.ObjectId(userId),
        expiresAt,
        ipAddress,
        userAgent,
        isValid: true,
    });
    await newRefreshToken.save();
    return token;
};


/**
 * Middleware to verify access tokens or refresh them if expired.
 * Attaches the authenticated user document to `req.user`.
 */
export const verifyToken: RequestHandler = async (req, res, next) => {
    console.log('Auth Middleware: verifyToken started.');

    const accessToken = req.cookies?.auth_token;
    const refreshTokenFromCookie = req.cookies?.refresh_token; 

    if (!accessToken) {
        if (!refreshTokenFromCookie) {
            console.log('Auth Middleware: No access token or refresh token found. Sending 401.');
            return res.status(401).json({ message: 'Authentication required. No token provided.' });
        }

        // --- Attempt to refresh access token using refresh token ---
        try {
            const decodedRefresh = jwt.verify(refreshTokenFromCookie, REFRESH_TOKEN_SECRET) as JwtPayload;
            const storedRefreshToken = await RefreshToken.findOne({ token: refreshTokenFromCookie, userId: decodedRefresh._id, isValid: true }).exec();

            if (!storedRefreshToken) {
                console.warn('Auth Middleware: Invalid or revoked refresh token. Potential token reuse attempt.');
                await RefreshToken.updateMany({ userId: decodedRefresh._id }, { isValid: false });
                res.clearCookie('auth_token', { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'strict' });
                res.clearCookie('refresh_token', { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'strict' });
                return res.status(403).json({ message: 'Session expired or invalid. Please re-login.' });
            }

            const userDoc: IUser | null = await User.findById(decodedRefresh._id).select('-password -otp -otpExpire').exec() as IUser | null;
            if (!userDoc || userDoc.status === 'suspended' || userDoc.status === 'rejected') {
                console.warn(`Auth Middleware: User ${decodedRefresh._id} not found or inactive during refresh. Clearing tokens.`);
                res.clearCookie('auth_token', { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'strict' });
                res.clearCookie('refresh_token', { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'strict' });
                return res.status(401).json({ message: 'User account inactive or not found. Please re-login.' });
            }

            const newAccessTokenPayload: IJwtPayload = {
                _id: userDoc._id, // Keep as ObjectId to match schema and other usage if needed
                id: userDoc.id, 
                role: userDoc.role,
                status: userDoc.status,
                name: userDoc.name,
                email: userDoc.email,
                phone: userDoc.phone,
                avatar: userDoc.avatar,
                gstin: userDoc.gstin,
                companyName: userDoc.companyName,
                address: userDoc.address ? {
                    addressLine1: userDoc.address.addressLine1,
                    addressLine2: userDoc.address.addressLine2,
                    city: userDoc.address.city,
                    state: userDoc.address.state,
                    postalCode: userDoc.address.postalCode,
                    country: userDoc.address.country,
                } : undefined,
            };
            const newAccessToken = generateAccessToken(newAccessTokenPayload);

            storedRefreshToken.isValid = false;
            await storedRefreshToken.save();
            const newRefreshToken = await generateRefreshToken(
                userDoc._id.toString(),
                req.ip || (req.headers['x-forwarded-for'] as string) || (req.socket.remoteAddress as string),
                req.headers['user-agent'] || ''
            );

            res.cookie('auth_token', newAccessToken, {
                httpOnly: true,
                secure: process.env.NODE_ENV === 'production',
                sameSite: 'strict',
                maxAge: 15 * 60 * 1000 // 15 minutes
            });
            res.cookie('refresh_token', newRefreshToken, {
                httpOnly: true,
                secure: process.env.NODE_ENV === 'production',
                sameSite: 'strict',
                maxAge: 7 * 24 * 60 * 60 * 1000 // 7 days
            });

            req.user = userDoc as IAuthUser;
            console.log(`Auth Middleware: Access token refreshed for user ${req.user!.email} (Role: ${req.user!.role}).`);
            return next();

        } catch (refreshError: any) {
            console.error('Auth Middleware: REFRESH TOKEN VERIFICATION FAILED:', refreshError.message, refreshError);
            res.clearCookie('auth_token', { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'strict' });
            res.clearCookie('refresh_token', { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'strict' });
            return res.status(403).json({ message: 'Session invalid. Please re-login.', isExpired: true });
        }
    } else { // If access token is present, verify it directly
        try {
            const decoded = jwt.verify(accessToken, JWT_SECRET) as IJwtPayload;

            const userId = decoded.id || decoded._id;
            if (!userId) {
                console.error('Auth Middleware: Decoded token missing user ID (_id or id).');
                return res.status(401).json({ message: 'Authentication failed: Invalid token payload (missing user ID).' });
            }

            const userDoc: IUser | null = await User.findById(userId).select('-password -otp -otpExpire').exec() as IUser | null;
            if (!userDoc || userDoc.status === 'suspended' || userDoc.status === 'rejected') {
                console.log(`Auth Middleware: User ${userId} not found or inactive. Clearing tokens and sending 401.`);
                res.clearCookie('auth_token', { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'strict' });
                res.clearCookie('refresh_token', { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'strict' });
                return res.status(401).json({ message: 'Authentication failed. User not found or inactive.' });
            }

            req.user = userDoc as IAuthUser; 

            console.log(`Auth Middleware: User ${(req.user as IAuthUser).id} (${(req.user as IAuthUser).role}) authenticated.`);
            return next();

        } catch (error: any) {
            console.error('Auth Middleware: ACCESS TOKEN VERIFICATION FAILED:', (error instanceof Error) ? error.message : 'An unknown error occurred.', error);
            res.clearCookie('auth_token', { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'strict' });
            
            if (error instanceof jwt.TokenExpiredError) {
                return res.status(401).json({ message: 'Access token expired. Please re-authenticate.', isExpired: true });
            } else if (error instanceof jwt.JsonWebTokenError) {
                return res.status(401).json({ message: 'Authentication failed: Invalid token.' });
            } else { 
                return res.status(500).json({ message: 'Authentication failed: An unexpected error occurred.' });
            }
        }
    }
};


const roleHierarchy: { [key in UserRole]: number } = {
    'customer': 0, 'seller': 1, 'employee': 2, 'admin': 3, 'superadmin': 4, 'provider': 1
};

/**
 * Middleware to enforce a minimum user role.
 * @param minRole The minimum role required to access the route.
 */
export const requireRole = (minRole: UserRole) => {
    return (req: Request, res: Response, next: NextFunction): void => {
        const authReq = req as AuthenticatedRequest; 

        if (!authReq.user) {
            console.log(`Auth Middleware: requireRole failed - No user attached to request.`);
            return next(new Error('Unauthorized: User not authenticated.'));
        }

        const userRoleLevel = roleHierarchy[authReq.user.role];
        const minRoleLevel = roleHierarchy[minRole];

        if (userRoleLevel >= minRoleLevel) {
            console.log(`Auth Middleware: User ${authReq.user.id} (${authReq.user.role}) has required role (${minRole}).`); 
            return next();
        } else {
            console.log(`Auth Middleware: User ${authReq.user.id} (${authReq.user.role}) access denied. Required: ${minRole}.`); 
            return next(new Error(`Access Denied: You need ${minRole} privileges to perform this action.`));
        }
    };
};

// Specific role-based middleware exports
export const customerAuthMiddleware: RequestHandler = (req, res, next) => {
    return requireRole('customer')(req, res, next); 
};

export const adminAuthMiddleware: RequestHandler = (req, res, next) => {
    return requireRole('admin')(req, res, next); 
};

export const sellerAuthMiddleware: RequestHandler = (req, res, next) => {
    return requireRole('seller')(req, res, next); 
};

export const providerAuthMiddleware: RequestHandler = (req, res, next) => {
    return requireRole('provider')(req, res, next); 
};

/**
 * Middleware to check if the user is a Seller or Admin (or Superadmin).
 */
export const isSellerOrAdmin: RequestHandler = (req, res, next) => {
    const authReq = req as AuthenticatedRequest;
    if (!authReq.user) {
        return next(new Error('User not authenticated.'));
    }
    if (authReq.user.role === 'seller' || authReq.user.role === 'admin' || authReq.user.role === 'superadmin') {
        return next();
    } else {
        return next(new Error('Access Denied: Requires Seller or Admin privileges.'));
    }
};

// Placeholder middleware (consider if this is actually needed or remove)
export const requireAuth: RequestHandler = (req, res, next) => {
    next(); 
};