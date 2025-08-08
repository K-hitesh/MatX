// D:\Building Materials\project\server\src\cron\abandonedCartChecker.ts
import cron from 'node-cron';
import dotenv from 'dotenv';
import mongoose from 'mongoose'; // Only mongoose here, PopulatedDoc is from types/custom.d.ts

// FIX: Use 'import type' for type declarations from custom.d.ts
import type { IUser, ICartItem, IProduct } from 'custom.d.ts';

// Import User model (value)
import User from '../models/User.js';

import { sendGeneralEmail } from '../utils/sendGeneralEmail.js';

dotenv.config();

// Define abandonment threshold (e.g., 30 minutes)
const ABANDONMENT_THRESHOLD_MINUTES = 30;
const ABANDONMENT_THRESHOLD_MS = ABANDONMENT_THRESHOLD_MINUTES * 60 * 1000;

// Function to send abandoned cart email
const sendAbandonedCartEmail = async (user: IUser) => {
    if (!user.email || !user.cart || user.cart.length === 0) {
        console.warn(`Attempted to send abandoned cart email to user ${user._id} but email/cart is missing.`);
        return false;
    }

    // Safely access properties of item.productId which is PopulatedDoc<IProduct, ObjectId>
    // We explicitly type the item in the map callback to ensure `productId` is treated as a populated `IProduct`.
    const cartItemsHtml = user.cart.map((item) => {
        // Since we are populating 'cart.productId' in the query, it should be an IProduct document.
        // We add a runtime check just in case, and then cast for TypeScript.
        const product = item.productId as IProduct; // Trust the population here

        const productName = product?.name || item.name || 'Unknown Product'; // Prefer populated name, fallback to item.name

        return `
            <li>${productName} (x${item.quantity}) - ₹${(item.priceAtTimeOfAddition * item.quantity).toFixed(2)}</li>
        `;
    }).join('');

    const emailSubject = `Don't forget your items at MatX, ${user.name || 'valued customer'}!`;
    const emailHtml = `
        <div style="font-family: Arial, sans-serif; line-height: 1.6; color: #333;">
            <h2 style="color: #0056b3;">Hi ${user.name || 'there'},</h2>
            <p>We noticed you left some items in your cart at MatX. They're still waiting for you!</p>
            <p>Here's what you left behind:</p>
            <ul style="list-style-type: none; padding: 0;">
                ${cartItemsHtml}
            </ul>
            <p>Click the button below to complete your purchase:</p>
            <p style="text-align: center; margin-top: 20px;">
                <a href="${process.env.FRONTEND_URL}/cart" style="display: inline-block; padding: 10px 20px; background-color: #4CAF50; color: #ffffff; text-decoration: none; border-radius: 5px; font-weight: bold;">
                    Go to Your Cart
                </a>
            </p>
            <p style="margin-top: 20px;">Offers are waiting for you!</p>
            <p>Best regards,</p>
            <p>The MatX Team</p>
        </div>
    `;

    try {
        await sendGeneralEmail(user.email, emailSubject, emailHtml);
        console.log('Abandoned cart email sent successfully to:', user.email);
        return true;
    } catch (error: unknown) {
        console.error(`Failed to send abandoned cart email to ${user.email}:`, error);
        return false;
    }
};

// Scheduled task to check for abandoned carts every 15 minutes
const startAbandonedCartChecker = () => {
    cron.schedule('*/15 * * * *', async () => {
        console.log('Running abandoned cart checker cron job...');
        const now = new Date();
        const abandonmentTime = new Date(now.getTime() - ABANDONMENT_THRESHOLD_MS);

        try {
            // FIX: Use 'unknown' as intermediate cast for Mongoose document types
            const abandonedUsers: IUser[] = (await User.find({
                'cart.0': { $exists: true }, // Cart is not empty
                lastCartUpdate: { $lt: abandonmentTime },
                abandonedCartEmailSent: false,
                email: { $exists: true, $ne: null }
            })
            .populate('cart.productId') // Populate product details in cart items
            .exec()) as unknown as IUser[]; // Cast the entire result to unknown, then to IUser[]

            console.log(`Found ${abandonedUsers.length} abandoned carts to process.`);

            for (const user of abandonedUsers) {
                const emailSentSuccessfully = await sendAbandonedCartEmail(user);
                if (emailSentSuccessfully) {
                    user.abandonedCartEmailSent = true;
                    await user.save();
                }
            }
            console.log('Abandoned cart checker cron job finished.');
        } catch (error: unknown) {
            console.error('Error in abandoned cart cron job:', error);
        }
    });
    console.log('Abandoned Cart Checker cron job scheduled.');
};

export default startAbandonedCartChecker;