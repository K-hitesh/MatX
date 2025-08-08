// D:\Building Materials\project\server\src\routes\auth.ts

import express, { Request, Response, NextFunction, Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt, { JwtPayload } from 'jsonwebtoken';
import dotenv from 'dotenv';
import mongoose, { HydratedDocument } from 'mongoose';

// --- SUPER EARLY DEBUG LOG ---
console.log('[BACKEND DEBUG] auth.ts file is being loaded.');

// --- FIX: Import ALL type declarations from custom.d.ts ---
import type { AuthenticatedRequest, IUser, UserRole, UserStatus, IAuthUser, IJwtPayload } from '../types/custom.js'; // Added IJwtPayload

// Import User model (runtime import)
import User from '../models/User.js';

// Import functions from middleware.
import { generateAccessToken, generateRefreshToken, verifyToken } from '../middleware/authMiddleware.js'; 

// Import Utility functions
// FIX: Correctly importing sendOTP from the sendOTP.ts file you provided.
import sendOTP from '../utils/sendOTP.js'; // Assuming the path is D:\Building Materials\project\server\src\utils\sendOTP.js


dotenv.config();

const router: Router = express.Router();

const JWT_SECRET: string = process.env.JWT_SECRET as string;
const JWT_REFRESH_SECRET: string = process.env.REFRESH_TOKEN_SECRET as string;
const NODE_ENV: string = process.env.NODE_ENV || 'development';
const OTP_SECRET: string = process.env.OTP_SECRET as string;

// CRITICAL CHECK: Ensure all required secrets are set
if (!JWT_SECRET || !JWT_REFRESH_SECRET || !OTP_SECRET) {
    console.error('❌ FATAL ERROR: One or more JWT/OTP secrets are not set in auth.ts!');
    if (!JWT_SECRET) console.error('   - JWT_SECRET is missing.');
    if (!JWT_REFRESH_SECRET) console.error('   - REFRESH_TOKEN_SECRET is missing.');
    if (!OTP_SECRET) console.error('   - OTP_SECRET is missing.');
    process.exit(1);
}


// @route   POST /api/auth/register
router.post('/register', async (req: Request, res: Response) => {
    const { name, email, phone, password, role = 'customer' } = req.body;

    if (!name || !email || !password || !phone) {
        return res.status(400).json({ message: 'Please enter all required fields.' });
    }

    if (!['customer', 'seller', 'provider'].includes(role as UserRole)) {
        return res.status(400).json({ message: 'Invalid role specified.' });
    }

    try {
        let user: HydratedDocument<IUser> | null = await User.findOne({ email }).exec();
        if (user) {
            return res.status(400).json({ message: 'User with this email already exists.' });
        }

        user = await User.findOne({ phone }).exec();
        if (user) {
            return res.status(400).json({ message: 'User with this phone number already exists.' });
        }

        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(password, salt);

        const newUser: HydratedDocument<IUser> = new User({
            name,
            email,
            phone,
            password: hashedPassword,
            role,
            status: (role === 'seller' || role === 'provider') ? 'pending' : 'active',
            isActive: (role === 'seller' || role === 'provider') ? false : true,
            optInEmails: true,
            emailVerified: false,
            phoneVerified: false,
            abandonedCartEmailSent: false,
        });

        const savedUser: HydratedDocument<IUser> = await newUser.save();

        // FIX: Ensure _id is converted to string for IJwtPayload
        const accessToken = generateAccessToken({ 
            _id: savedUser._id.toString(), // Convert ObjectId to string
            id: savedUser.id,              // Use the virtual 'id' property
            role: savedUser.role,
            email: savedUser.email || '', 
            name: savedUser.name,
            status: savedUser.status,
        });

        const refreshToken = await generateRefreshToken(savedUser._id.toString(), req.ip || '', req.headers['user-agent'] || ''); 

        res.cookie('auth_token', accessToken, {
            httpOnly: true,
            secure: NODE_ENV === 'production',
            sameSite: 'strict',
            maxAge: 15 * 60 * 1000 // 15 minutes
        });
        res.cookie('refresh_token', refreshToken, {
            httpOnly: true,
            secure: NODE_ENV === 'production',
            sameSite: 'strict',
            maxAge: 7 * 24 * 60 * 60 * 1000 // 7 days
        });

        res.status(201).json({
            message: 'User registered successfully. Welcome!',
            user: {
                _id: savedUser._id.toString(),
                id: savedUser.id, // Use the virtual 'id' property
                name: savedUser.name,
                email: savedUser.email,
                role: savedUser.role,
                status: savedUser.status,
                phone: savedUser.phone
            }
        });

    } catch (error: unknown) {
        console.error('Error during user registration:', error);
        if (error instanceof Error) {
            res.status(500).json({ message: 'Server error during registration.', error: error.message });
        } else {
            res.status(500).json({ message: 'Server error during registration.', error: 'An unknown error occurred.' });
        }
    }
});

// @route   POST /api/auth/login
router.post('/login', async (req: Request, res: Response) => {
    console.log('[BACKEND DEBUG] Entering /api/auth/login route handler.');

    const { emailOrPhone, password } = req.body;

    console.log(`[BACKEND DEBUG] Login attempt for: ${emailOrPhone}`);
    // IMPORTANT: Do not log plain text passwords in production!
    // console.log(`[BACKEND DEBUG] Password received (plain text): ${password}`); 

    if (!emailOrPhone || !password) {
        console.log('[BACKEND DEBUG] Missing email/phone or password.');
        return res.status(400).json({ message: 'Please enter email/phone and password.' });
    }

    try {
        let user: HydratedDocument<IUser> | null;
        if (emailOrPhone.includes('@')) {
            user = await User.findOne({ email: emailOrPhone }).select('+password').exec();
            console.log(`[BACKEND DEBUG] Searching by email: ${emailOrPhone}`);
        } else {
            user = await User.findOne({ phone: emailOrPhone }).select('+password').exec();
            console.log(`[BACKEND DEBUG] Searching by phone: ${emailOrPhone}`);
        }

        if (!user) {
            console.log(`[BACKEND DEBUG] User not found for: ${emailOrPhone}`);
            return res.status(400).json({ message: 'Invalid credentials.' });
        }
        console.log(`[BACKEND DEBUG] User found: ${user.email || user.phone}, Role: ${user.role}, Status: ${user.status}, isActive: ${user.isActive}`);

        console.log(`[BACKEND DEBUG] Stored hashed password (first 10 chars): ${user.password?.substring(0, 10)}...`);
        const isMatch = await bcrypt.compare(password, user.password || '');
        console.log(`[BACKEND DEBUG] Password comparison result (isMatch): ${isMatch}`);

        if (!isMatch) {
            console.log(`[BACKEND DEBUG] Password mismatch for user: ${emailOrPhone}`);
            return res.status(400).json({ message: 'Invalid credentials.' });
        }

        if (user.status === 'pending') {
            console.log(`[BACKEND DEBUG] Login blocked: User ${user.email} status is pending.`);
            return res.status(403).json({ message: 'Account pending approval. Please wait for an administrator to review your registration.' });
        }
        if (user.status === 'suspended') {
            console.log(`[BACKEND DEBUG] Login blocked: User ${user.email} status is suspended.`);
            return res.status(403).json({ message: 'Account is suspended. Please contact support.' });
        }
        if (user.status === 'rejected') {
            console.log(`[BACKEND DEBUG] Login blocked: User ${user.email} status is rejected.`);
            return res.status(403).json({ message: 'Account registration was rejected. Please contact support.' });
        }
        if (!user.isActive) {
            console.log(`[BACKEND DEBUG] Login blocked: User ${user.email} is inactive.`);
            return res.status(403).json({ message: 'Account is inactive. Please contact support.' });
        }

        // FIX: Ensure _id is converted to string for IJwtPayload
        const accessToken = generateAccessToken({ 
            _id: user._id.toString(), // Convert ObjectId to string
            id: user.id,              // Use the virtual 'id' property
            role: user.role,
            email: user.email || '',
            name: user.name,
            status: user.status,
        });

        const refreshToken = await generateRefreshToken(user._id.toString(), req.ip || '', req.headers['user-agent'] || ''); 

        res.cookie('auth_token', accessToken, {
            httpOnly: true,
            secure: NODE_ENV === 'production',
            sameSite: 'strict',
            maxAge: 15 * 60 * 1000 // 15 minutes for access token
        });
        res.cookie('refresh_token', refreshToken, {
            httpOnly: true,
            secure: NODE_ENV === 'production',
            sameSite: 'strict',
            maxAge: 7 * 24 * 60 * 60 * 1000 // 7 days for refresh token
        });

        console.log(`[BACKEND DEBUG] Login successful for user: ${emailOrPhone}`);
        res.status(200).json({
            message: 'Logged in successfully!',
            user: {
                _id: user._id.toString(),
                id: user.id, // Use the virtual 'id' property
                name: user.name,
                email: user.email,
                role: user.role,
                status: user.status,
                avatar: user.avatar || '',
                phone: user.phone || ''
            }
        });

    } catch (error: unknown) {
        console.error('Error during user login:', error);
        if (error instanceof Error) {
            res.status(500).json({ message: 'Server error during login.', error: error.message });
        } else {
            res.status(500).json({ message: 'Server error during login.', error: 'An unknown error occurred.' });
        }
    }
});


// @route   POST /api/auth/refresh-token
router.post('/refresh-token', async (req: Request, res: Response) => {
    const refreshToken = req.cookies?.refresh_token;

    if (!refreshToken) {
        return res.status(401).json({ message: 'Access denied: No refresh token provided.' });
    }

    try {
        const decoded = jwt.verify(refreshToken, JWT_REFRESH_SECRET);
        const decodedPayload = typeof decoded === 'string' ? JSON.parse(decoded) : decoded as JwtPayload;

        const userId = decodedPayload._id || decodedPayload.id; // Use _id from decoded payload

        if (!userId) {
            throw new Error('Invalid refresh token payload.');
        }

        const user: HydratedDocument<IUser> | null = await User.findById(userId).exec();
        if (!user) {
            return res.status(401).json({ message: 'Invalid refresh token: User not found.' });
        }

        // Generate new access token
        // FIX: Ensure _id is converted to string for IJwtPayload
        const newAccessToken = generateAccessToken({ 
            _id: user._id.toString(), // Convert ObjectId to string
            id: user.id,              // Use the virtual 'id' property
            role: user.role,
            email: user.email || '',
            name: user.name,
            status: user.status,
        });


        res.cookie('auth_token', newAccessToken, {
            httpOnly: true,
            secure: NODE_ENV === 'production',
            sameSite: 'strict',
            maxAge: 15 * 60 * 1000 // 15 minutes
        });

        res.status(200).json({ message: 'Access token refreshed successfully.' });

    } catch (error: unknown) {
        console.error('Error refreshing token:', error);
        if (error instanceof jwt.TokenExpiredError) {
            res.status(401).json({ message: 'Refresh token expired. Please log in again.' });
        } else if (error instanceof jwt.JsonWebTokenError) {
            res.status(401).json({ message: 'Invalid refresh token.' });
        } else if (error instanceof Error) {
            res.status(500).json({ message: 'Server error refreshing token.', error: error.message });
        } else {
            res.status(500).json({ message: 'Server error refreshing token.', error: 'An unknown error occurred.' });
        }
    }
});


// @route   POST /api/auth/logout
router.post('/logout', (req: Request, res: Response) => {
    res.clearCookie('auth_token', { httpOnly: true, secure: NODE_ENV === 'production', sameSite: 'strict' });
    res.clearCookie('refresh_token', { httpOnly: true, secure: NODE_ENV === 'production', sameSite: 'strict' });
    res.status(200).json({ message: 'Logged out successfully.' });
});


// @route   GET /api/auth/check-status
router.get('/check-status', verifyToken, (req: Request, res: Response, next: NextFunction) => {
    const authReq = req as AuthenticatedRequest;
    if (authReq.user) {
        return res.status(200).json({
            isAuthenticated: true,
            user: {
                _id: authReq.user._id.toString(),
                id: authReq.user.id,
                email: authReq.user.email,
                role: authReq.user.role,
                status: authReq.user.status,
                name: authReq.user.name,
                avatar: authReq.user.avatar
            }
        });
    } else {
        return res.status(401).json({ isAuthenticated: false, message: 'Not authenticated.' });
    }
});


// @route   POST /api/auth/send-otp
router.post('/send-otp', async (req: Request, res: Response) => {
    const { email, phone, purpose } = req.body;

    if (!email && !phone) {
        return res.status(400).json({ message: 'Please provide an email or phone number.' });
    }
    if (!purpose || !['reset_password', 'verify_phone', 'verify_email'].includes(purpose)) {
        return res.status(400).json({ message: 'Invalid or missing OTP purpose.' });
    }

    try {
        let user: HydratedDocument<IUser> | null = null;
        if (email) {
            user = await User.findOne({ email }).exec();
        } else if (phone) {
            user = await User.findOne({ phone }).exec();
        }

        if (!user) {
            return res.status(404).json({ message: 'User not found.' });
        }

        const otp = Math.floor(100000 + Math.random() * 900000).toString();
        const otpExpire = Date.now() + 10 * 60 * 1000;

        user.otp = otp;
        user.otpExpire = new Date(otpExpire); // Store as Date object
        await user.save();

        console.log(`OTP for ${purpose}: ${otp} sent to ${email || phone}`);
        // FIX: Using sendOTP from sendOTP.js (the file you provided)
        if (email) {
            await sendOTP(email, otp); // sendOTP takes email and OTP string
        } else if (phone) {
            // Placeholder for SMS sending. You need to implement this.
            // await sendOTPSms(phone, otp); 
            console.log(`SMS OTP functionality for ${phone} needs implementation.`);
        }

        res.status(200).json({ message: `OTP sent to ${email ? 'email' : 'phone number'}.` });

    } catch (error: unknown) {
        console.error('Error sending OTP:', error);
        if (error instanceof Error) {
            res.status(500).json({ message: 'Failed to send OTP.', error: error.message });
        } else {
            res.status(500).json({ message: 'Failed to send OTP.', error: 'An unknown error occurred.' });
        }
    }
});

// @route   POST /api/auth/verify-otp
router.post('/verify-otp', async (req: Request, res: Response) => {
    const { email, phone, otp, purpose } = req.body;

    if (!email && !phone) {
        return res.status(400).json({ message: 'Please provide an email or phone number.' });
    }
    if (!otp || !purpose || !['reset_password', 'verify_phone', 'verify_email'].includes(purpose)) {
        return res.status(400).json({ message: 'Invalid or missing OTP or purpose.' });
    }

    try {
        let user: HydratedDocument<IUser> | null = null;
        if (email) {
            user = await User.findOne({ email }).exec();
        } else if (phone) {
            user = await User.findOne({ phone }).exec();
        }

        if (!user) {
            return res.status(404).json({ message: 'User not found.' });
        }

        const isOtpExpired = user.otpExpire && user.otpExpire instanceof Date && Date.now() > user.otpExpire.getTime();

        if (user.otp !== otp || !user.otpExpire || isOtpExpired) {
            return res.status(400).json({ message: 'Invalid or expired OTP.' });
        }

        user.otp = undefined;
        user.otpExpire = undefined;

        if (purpose === 'verify_phone') {
            user.phoneVerified = true;
        } else if (purpose === 'verify_email') {
            user.emailVerified = true;
        }
        await user.save();

        res.status(200).json({ message: 'OTP verified successfully.' });

    } catch (error: unknown) {
        console.error('Error verifying OTP:', error);
        if (error instanceof Error) {
            res.status(500).json({ message: 'Failed to verify OTP.', error: error.message });
        } else {
            res.status(500).json({ message: 'Failed to verify OTP.', error: 'An unknown error occurred.' });
        }
    }
});


// @route   POST /api/auth/reset-password
router.post('/reset-password', async (req: Request, res: Response) => {
    const { email, phone, newPassword } = req.body;

    if (!email && !phone) {
        return res.status(400).json({ message: 'Please provide an email or phone number.' });
    }
    if (!newPassword) {
        return res.status(400).json({ message: 'Please provide a new password.' });
    }

    try {
        let user: HydratedDocument<IUser> | null = null;
        if (email) {
            user = await User.findOne({ email }).exec();
        } else if (phone) {
            user = await User.findOne({ phone }).exec();
        }

        if (!user) {
            return res.status(404).json({ message: 'User not found.' });
        }

        if (user.otp || user.otpExpire) {
            return res.status(400).json({ message: 'OTP not verified or still active. Please verify OTP first.' });
        }

        const salt = await bcrypt.genSalt(10);
        user.password = await bcrypt.hash(newPassword, salt);
        await user.save();

        res.status(200).json({ message: 'Password reset successfully.' });

    } catch (error: unknown) {
        console.error('Error resetting password:', error);
        if (error instanceof Error) {
            res.status(500).json({ message: 'Failed to reset password.', error: error.message });
        } else {
            res.status(500).json({ message: 'Failed to reset password.', error: 'An unknown error occurred.' });
        }
    }
});


export default router;