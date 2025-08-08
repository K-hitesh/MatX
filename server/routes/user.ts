// D:\Building Materials\project\server\routes\user.ts

import express from 'express';
import type { Request, Response } from 'express';
import mongoose, { HydratedDocument, Types } from 'mongoose'; 
import bcrypt from 'bcryptjs'; // Required for password hashing

// FIX: Correct import paths for interfaces from custom.d.ts
// FIX: Import IJwtPayload from authMiddleware.js as it's defined there
import type { IUser, UserRole, UserStatus, AuthenticatedRequest, IAuthUser, IKycDocument } from '../types/custom.js'; 
import { requireRole, generateAccessToken, IJwtPayload } from '../middleware/authMiddleware.js'; // Import generateAccessToken and IJwtPayload

// Import User model (default export)
import User from '../models/User.js';


const router = express.Router();

// --- Helper for safe ObjectId to String comparison ---
function getUserIdString(id: mongoose.Types.ObjectId | string | IAuthUser | HydratedDocument<IUser>): string {
    if (typeof id === 'string') {
        return id;
    }
    if (id instanceof mongoose.Types.ObjectId) {
        return id.toString();
    }
    if (id && typeof id === 'object' && '_id' in id && id._id instanceof mongoose.Types.ObjectId) {
        return id._id.toString();
    }
    if (id && typeof id === 'object' && 'id' in id && typeof id.id === 'string') {
        return id.id; 
    }
    return '';
}

// --- Admin-Specific User Routes ---
// NOTE: The `verifyToken` middleware is assumed to be applied in your main `admin.ts` router
// (e.g., `app.use('/api/admin', verifyToken, adminRoutes);`).
// `requireRole` middleware is applied here for more granular role-based access control per endpoint.

// @route   POST /api/admin/users/employees
// @desc    Admin creates a new employee account
// @access  Private (Admin or Super Admin)
router.post('/employees', requireRole('admin'), async (req: Request, res: Response) => {
    const { name, email, phone, password, role } = req.body;

    // Basic validation
    if (!name || !email || !password || !phone) {
        return res.status(400).json({ message: 'Name, email, password, and phone are required for a new employee.' });
    }
    if (!['employee', 'admin', 'superadmin'].includes(role)) {
        return res.status(400).json({ message: 'Invalid role specified for employee creation. Must be employee, admin, or superadmin.' });
    }

    try {
        const existingUser = await User.findOne({ $or: [{ email }, { phone }] }).exec();
        if (existingUser) {
            return res.status(409).json({ message: 'User with this email or phone already exists.' });
        }

        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(password, salt);

        const newEmployee = new User({
            name,
            email,
            phone,
            password: hashedPassword,
            role: role as UserRole,
            status: 'active' as UserStatus,
            isActive: true,
            emailVerified: true,
            phoneVerified: true,
        });

        const savedEmployee: HydratedDocument<IUser> = await newEmployee.save();

        // FIX: Construct the payload explicitly conforming to IJwtPayload
        const employeePayload: IJwtPayload = {
            _id: savedEmployee._id,
            id: savedEmployee._id.toString(), // Mongoose virtual 'id'
            role: savedEmployee.role,
            status: savedEmployee.status,
            name: savedEmployee.name,
            email: savedEmployee.email,
            phone: savedEmployee.phone, // Include phone if it's part of IJwtPayload
            // Add other properties of IAuthUser that are in IJwtPayload if they exist on savedEmployee
        };

        // If your IJwtPayload in authMiddleware.ts also includes avatar, gstin, companyName, address etc.
        // you would need to add them to employeePayload as well.
        // For simplicity and assuming IJwtPayload is basic, I'm omitting them for now.

        // You might generate a token here, but the route's purpose is just employee creation.
        // If a token is needed to log in the new employee, use generateAccessToken(employeePayload)

        res.status(201).json({
            message: 'Employee account created successfully.',
            employee: {
                _id: savedEmployee._id,
                id: savedEmployee._id.toString(),
                name: savedEmployee.name,
                email: savedEmployee.email,
                phone: savedEmployee.phone,
                role: savedEmployee.role,
                status: savedEmployee.status,
                isActive: savedEmployee.isActive,
            }
        });

    } catch (error: any) {
        console.error('Error creating employee account:', error);
        res.status(500).json({ message: 'Failed to create employee account.', error: error.message });
    }
});


// @route   GET /api/admin/users
// @desc    Get all users (for admin panel)
// @access  Private (Employee or higher)
router.get('/', requireRole('employee'), async (req: Request, res: Response) => {
    try {
        const users: HydratedDocument<IUser>[] = await User.find().select('-password -otp -otpExpire').exec();
        return res.status(200).json(users);
    } catch (error: unknown) {
        console.error('Error fetching users for admin panel:', error);
        if (error instanceof Error) {
            return res.status(500).json({ message: 'Failed to fetch users.', error: error.message });
        } else {
            return res.status(500).json({ message: 'Failed to fetch users.', error: 'An unknown error occurred.' });
        }
    }
});

// @route   PATCH /api/admin/users/:id/status
// @desc    Update a user's status (e.g., approve seller, suspend user)
// @access  Private (Admin or higher)
router.patch('/:id/status', requireRole('admin'), async (req: Request, res: Response) => {
    const { id } = req.params;
    const { status } = req.body;

    const validStatuses: UserStatus[] = ['active', 'pending', 'suspended', 'rejected'];
    if (!status || !validStatuses.includes(status as UserStatus)) {
        return res.status(400).json({ message: `Invalid status provided. Must be one of: ${validStatuses.join(', ')}.` });
    }

    if (!mongoose.Types.ObjectId.isValid(id)) {
        return res.status(400).json({ message: 'Invalid user ID format.' });
    }

    try {
        const userToUpdate: HydratedDocument<IUser> | null = await User.findById(id).exec();
        if (!userToUpdate) {
            return res.status(404).json({ message: 'User not found.' });
        }

        const authReq = req as AuthenticatedRequest;

        const userIdToUpdateString = getUserIdString(userToUpdate._id);

        // --- Role-based permission checks ---
        if (authReq.user && getUserIdString(authReq.user._id) === userIdToUpdateString) {
            return res.status(403).json({ message: 'Cannot change your own account status via this panel.' });
        }
        if ((userToUpdate.role === 'admin' || userToUpdate.role === 'superadmin') && authReq.user && authReq.user.role !== 'superadmin') {
            return res.status(403).json({ message: 'Only a superadmin can modify another administrator\'s account status.' });
        }

        // --- Seller Verification Logic (Added/Modified for this feature) ---
        if ((userToUpdate.role === 'seller' || userToUpdate.role === 'provider')) {
            if (status === 'active') {
                userToUpdate.isActive = true;
            } else if (status === 'rejected' || status === 'suspended') {
                userToUpdate.isActive = false;
            }
        } else { // For other roles (e.g., customer, employee, admin)
            if (status === 'suspended' || status === 'rejected') {
                userToUpdate.isActive = false;
            } else if (status === 'active') {
                userToUpdate.isActive = true;
            }
        }

        userToUpdate.status = status as UserStatus;
        await userToUpdate.save();

        return res.status(200).json({
            message: `User ${userToUpdate.name}'s status updated to ${status}.`,
            user: {
                _id: userToUpdate._id.toString(),
                id: userToUpdate._id.toString(),
                email: userToUpdate.email,
                name: userToUpdate.name,
                role: userToUpdate.role,
                status: userToUpdate.status,
                isActive: userToUpdate.isActive
            }
        });
    } catch (error: unknown) {
        console.error('Error updating user status:', error);
        if (error instanceof Error) {
            return res.status(500).json({ message: 'Failed to update user status.', error: error.message });
        } else {
            return res.status(500).json({ message: 'Failed to update user status.', error: 'An unknown error occurred.' });
        }
    }
});

// @route   DELETE /api/admin/users/:id
// @desc    Delete a user
// @access  Private (Super Admin only)
router.delete('/:id', requireRole('superadmin'), async (req: Request, res: Response) => {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
        return res.status(400).json({ message: 'Invalid user ID format.' });
    }
    try {
        const userToDelete: HydratedDocument<IUser> | null = await User.findById(id).exec();
        if (!userToDelete) {
            return res.status(404).json({ message: 'User not found.' });
        }

        const authReq = req as AuthenticatedRequest;

        const userIdToDeleteString = getUserIdString(userToDelete._id);

        // --- Role-based permission checks ---
        if (authReq.user && getUserIdString(authReq.user._id) === userIdToDeleteString) {
            return res.status(403).json({ message: 'Superadmins cannot delete their own account via this panel.' });
        }
        if ((userToDelete.role === 'admin' || userToDelete.role === 'superadmin') && authReq.user && authReq.user.role !== 'superadmin') {
            return res.status(403).json({ message: 'Only a superadmin can delete another administrator\'s account.' });
        }

        await userToDelete.deleteOne();
        return res.status(200).json({ message: 'User deleted successfully.' });
    } catch (error: unknown) {
        console.error('Error deleting user:', error);
        if (error instanceof Error) {
            return res.status(500).json({ message: 'Failed to delete user.', error: error.message });
        } else {
            return res.status(500).json({ message: 'Failed to delete user.', error: 'An unknown error occurred.' });
        }
    }
});

// @route   PATCH /api/admin/users/:id/role
// @desc    Assign a user's role
// @access  Private (Super Admin only)
router.patch('/:id/role', requireRole('superadmin'), async (req: Request, res: Response) => {
    const { id } = req.params;
    const { role } = req.body;

    const validRoles: UserRole[] = ['customer', 'seller', 'employee', 'admin', 'superadmin', 'provider'];
    if (!role || !validRoles.includes(role as UserRole)) {
        return res.status(400).json({ message: 'Invalid role provided.' });
    }
    if (!mongoose.Types.ObjectId.isValid(id)) {
        return res.status(400).json({ message: 'Invalid user ID format.' });
    }

    try {
        const userToUpdate: HydratedDocument<IUser> | null = await User.findById(id).exec();
        if (!userToUpdate) {
            return res.status(404).json({ message: 'User not found.' });
        }

        const authReq = req as AuthenticatedRequest;

        const userIdToUpdateString = getUserIdString(userToUpdate._id);

        // Prevent a superadmin from changing their own role to something lower via this panel.
        if (authReq.user && getUserIdString(authReq.user._id) === userIdToUpdateString && role !== authReq.user.role) {
            return res.status(403).json({ message: 'Superadmins cannot change their own role via this panel.' });
        }
        // Prevent non-superadmins from changing superadmin roles.
        if (userToUpdate.role === 'superadmin' && authReq.user && authReq.user.role !== 'superadmin') {
            return res.status(403).json({ message: 'Only a superadmin can change another superadmin\'s role.' });
        }

        userToUpdate.role = role as UserRole;
        await userToUpdate.save();

        return res.status(200).json({ message: `User ${userToUpdate.name}'s role updated to ${role}.`, user: userToUpdate });
    } catch (error: unknown) {
        console.error('Error updating user role:', error);
        if (error instanceof Error) {
            return res.status(500).json({ message: 'Failed to update user role.', error: error.message });
        } else {
            return res.status(500).json({ message: 'Failed to update user role.', error: 'An unknown error occurred.' });
        }
    }
});

// @route   GET /api/admin/users/:id/kyc
// @desc    View KYC documents for a user
// @access  Private (Admin or higher)
router.get('/:id/kyc', requireRole('admin'), async (req: Request, res: Response) => {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
        return res.status(400).json({ message: 'Invalid user ID format.' });
    }
    try {
        const userDoc: HydratedDocument<IUser> | null = await User.findById(id)
            .select('name email role gstin companyName kycDocuments')
            .exec();

        if (!userDoc) {
            return res.status(404).json({ message: 'User not found.' });
        }

        return res.status(200).json({
            message: `KYC documents for ${userDoc.name || userDoc.email}`,
            userId: userDoc._id,
            email: userDoc.email,
            role: userDoc.role,
            gstin: userDoc.gstin || 'N/A',
            companyName: userDoc.companyName || 'N/A',
            kycDocuments: userDoc.kycDocuments || [],
            // Mock data cast to IKycDocument for consistency
            // Note: In a real app, you'd fetch real KYC data. This is just for frontend display.
            mockKyc: [
                { type: 'PAN Card', url: 'https://placehold.co/150x100?text=PAN', status: 'Approved' } as IKycDocument,
                { type: 'Aadhaar Card', url: 'https://placehold.co/150x100?text=Aadhaar', status: 'Pending' } as IKycDocument
            ]
        });
    } catch (error: unknown) {
        console.error('Error fetching KYC documents:', error);
        if (error instanceof Error) {
            return res.status(500).json({ message: 'Failed to fetch KYC documents.', error: error.message });
        } else {
            return res.status(500).json({ message: 'Failed to fetch KYC documents.', error: 'An unknown error occurred.' });
        }
    }
});

export default router;