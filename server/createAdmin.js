// D:\Building Materials\project\server\createAdmin.js
// IMPORTANT: Run this file ONCE via `node createAdmin.js` and then delete or comment it out.

import dotenv from 'dotenv';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import User from './dist/src/models/User.js'; // Adjust path based on your compiled structure (e.g., './dist/models/User.js' if your tsconfig.json has rootDir for models)

dotenv.config({ path: './.env' }); // Ensure .env is loaded

const createAdminUser = async () => {
    const MONGO_URI = process.env.MONGO_URI;
    const ADMIN_EMAIL = 'admin@example.com'; // <--- **USE THIS EXACT EMAIL TO LOGIN**
    const ADMIN_PASSWORD = 'password123!'; // <--- **USE THIS EXACT PASSWORD TO LOGIN** (It meets validation criteria)
    const ADMIN_NAME = 'Super Admin';
    const ADMIN_ROLE = 'superadmin'; // This user will have superadmin role

    if (!MONGO_URI) {
        console.error('MONGO_URI not found in .env. Cannot connect to DB.');
        return;
    }

    try {
        await mongoose.connect(MONGO_URI);
        console.log('MongoDB connected for admin creation script.');

        let adminUser = await User.findOne({ email: ADMIN_EMAIL });

        if (adminUser) {
            console.log(`User with email ${ADMIN_EMAIL} already exists. Updating password, role, and status.`);
            // Update existing user with correct credentials and ensure active status
            adminUser.password = await bcrypt.hash(ADMIN_PASSWORD, 10); // HASH THE NEW PASSWORD
            adminUser.role = ADMIN_ROLE;
            adminUser.name = ADMIN_NAME;
            adminUser.isActive = true;
            adminUser.status = 'active';
        } else {
            console.log(`Creating new user: ${ADMIN_EMAIL}`);
            const hashedPassword = await bcrypt.hash(ADMIN_PASSWORD, 10);
            adminUser = new User({
                name: ADMIN_NAME,
                email: ADMIN_EMAIL,
                password: hashedPassword,
                role: ADMIN_ROLE,
                isActive: true,
                status: 'active',
            });
        }
        await adminUser.save();
        console.log(`User ${ADMIN_EMAIL} (${ADMIN_ROLE}) ensured/created successfully.`);
    } catch (error) {
        console.error('Error creating/updating admin user:', error);
    } finally {
        await mongoose.disconnect();
        console.log('MongoDB disconnected.');
    }
};

createAdminUser();