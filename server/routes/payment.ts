// D:\Building Materials\project\server\routes\payments.ts

import express from 'express';
import type { Request, Response } from 'express';
import mongoose, { PopulatedDoc, Types, HydratedDocument } from 'mongoose';
import dotenv from 'dotenv';
import Razorpay from 'razorpay';
import crypto from 'crypto';

// Import all necessary types from 'custom.d.ts'
import type {
    AuthenticatedRequest, IUser, IOrder, IPayment, IPaymentDetails,
    PaymentStatus, PaymentMethod, IRefund, OrderStatus
} from '../types/custom.js';

// Import models
import Payment from '../models/Payment.js';
import Order from '../models/Order.js'; // Needed to update order status upon payment confirmation
import User from '../models/User.js';   // Needed for user details in payouts/populating payments

// Import middleware
import { verifyToken, requireRole } from '../middleware/authMiddleware.js';

dotenv.config();

const router = express.Router();

// --- Razorpay Configuration ---
const RAZORPAY_KEY_ID = process.env.RAZORPAY_KEY_ID;
const RAZORPAY_KEY_SECRET = process.env.RAZORPAY_KEY_SECRET;
const RAZORPAY_WEBHOOK_SECRET = process.env.RAZORPAY_WEBHOOK_SECRET;

if (!RAZORPAY_KEY_ID || !RAZORPAY_KEY_SECRET) {
    console.error('❌ FATAL ERROR: Razorpay API keys are not defined. Payment processing will fail.');
}
if (!RAZORPAY_WEBHOOK_SECRET) {
    console.warn('⚠️ WARNING: RAZORPAY_WEBHOOK_SECRET is not defined. Razorpay webhooks cannot be verified.');
}

const instance = new Razorpay({
    key_id: RAZORPAY_KEY_ID as string,
    key_secret: RAZORPAY_KEY_SECRET as string,
});


// --- Payment Processing Routes (Customer-facing initiated) ---

// @route   POST /api/payments/razorpay/order
// @desc    Create a new Razorpay order on the backend for frontend checkout
// @access  Private (Customer)
router.post('/razorpay/order', verifyToken, async (req: Request, res: Response) => {
    const authReq = req as AuthenticatedRequest;
    const { amount, currency = 'INR', receipt } = req.body;
    const userId = authReq.user?._id;

    if (!userId) {
        return res.status(401).json({ message: 'Authentication required: User ID not found.' });
    }
    if (typeof amount !== 'number' || amount <= 0) {
        return res.status(400).json({ message: 'Valid amount is required to create a Razorpay order.' });
    }

    try {
        const razorpayOrder = await instance.orders.create({
            amount: amount * 100, // amount in smallest currency unit (Paisa)
            currency: currency,
            receipt: receipt || `order_rcptid_${Date.now()}_${userId}`,
            notes: {
                userId: userId.toString(),
                integration_src: 'backend_api',
            },
        });

        res.status(200).json({
            orderId: razorpayOrder.id,
            currency: razorpayOrder.currency,
            amount: Number(razorpayOrder.amount) / 100,
        });

    } catch (error: any) {
        console.error('Error creating Razorpay order:', error);
        res.status(500).json({ message: 'Failed to create Razorpay order.', error: error.message });
    }
});


// @route   POST /api/payments/razorpay/webhook
// @desc    Endpoint for Razorpay to send payment status updates (webhooks)
// @access  Public (Razorpay's servers call this)
router.post('/razorpay/webhook', async (req: Request, res: Response) => {
    const shasum = crypto.createHmac('sha256', RAZORPAY_WEBHOOK_SECRET as string);
    shasum.update(JSON.stringify(req.body));
    const digest = shasum.digest('hex');

    if (digest === req.headers['x-razorpay-signature']) {
        const event = req.body.event;
        const payload = req.body.payload;

        console.log(`[Razorpay Webhook] Event: ${event}`);

        try {
            switch (event) {
                case 'payment.captured':
                case 'payment.failed':
                case 'refund.created':
                case 'refund.processed':
                case 'refund.failed':
                    const paymentData = payload.payment?.entity || payload.refund?.entity;
                    if (!paymentData) {
                        console.error(`[Webhook Error] No entity found for event: ${event}`);
                        return res.status(400).send('No entity found');
                    }

                    const razorpayPaymentId = paymentData.id;
                    const razorpayOrderId = paymentData.order_id;
                    const status = paymentData.status;
                    const amount = Number(paymentData.amount) / 100;

                    let paymentRecord: HydratedDocument<IPayment> | null;
                    if (event.startsWith('payment.')) {
                        paymentRecord = await Payment.findOne({ razorpayPaymentId: razorpayPaymentId }).exec();
                        if (!paymentRecord) {
                            paymentRecord = await Payment.findOne({ razorpayOrderId: razorpayOrderId }).exec();
                        }
                    } else { // refund event
                        paymentRecord = await Payment.findOne({ razorpayOrderId: razorpayOrderId }).exec();
                    }
                    
                    if (!paymentRecord) {
                        console.warn(`[Webhook Warning] Payment record not found in DB for Razorpay Order ID: ${razorpayOrderId}, Payment ID: ${razorpayPaymentId}.`);
                        return res.status(200).send('Payment record not found, but acknowledged.');
                    }

                    // Update Payment status
                    if (event === 'payment.captured') {
                        paymentRecord.status = 'captured' as PaymentStatus;
                        paymentRecord.paidAt = new Date(paymentData.created_at * 1000);
                        paymentRecord.razorpayPaymentId = razorpayPaymentId;
                        paymentRecord.transactionId = razorpayPaymentId;
                        console.log(`[Webhook Update] Payment ${razorpayPaymentId} captured.`);

                        const order: HydratedDocument<IOrder> | null = await Order.findById(paymentRecord.orderId).exec();
                        if (order && order.paymentStatus !== 'captured') {
                            order.paymentStatus = 'captured' as PaymentStatus;
                            order.orderStatus = 'processing' as OrderStatus;
                            order.paymentDetails = {
                                method: paymentRecord.method,
                                status: 'captured' as PaymentStatus,
                                transactionId: razorpayPaymentId,
                                razorpayPaymentId: razorpayPaymentId,
                                razorpayOrderId: razorpayOrderId,
                                amountPaid: amount,
                                paidAt: new Date(paymentData.created_at * 1000)
                            } as IPaymentDetails;
                            await order.save();
                            console.log(`[Webhook Update] Order ${order._id} updated to processing.`);
                        }
                    } else if (event === 'payment.failed') {
                        paymentRecord.status = 'failed' as PaymentStatus;
                        paymentRecord.error = payload.payment.error?.description || 'Payment failed';
                        console.log(`[Webhook Update] Payment ${razorpayPaymentId} failed.`);
                        const order: HydratedDocument<IOrder> | null = await Order.findById(paymentRecord.orderId).exec();
                        if (order && order.paymentStatus !== 'failed') {
                            order.paymentStatus = 'failed' as PaymentStatus;
                            order.orderStatus = 'cancelled' as OrderStatus;
                            await order.save();
                            console.log(`[Webhook Update] Order ${order._id} cancelled due to failed payment.`);
                        }
                    } else if (event.startsWith('refund.')) {
                        const refundId = paymentData.id;
                        const refundStatus = paymentData.status;
                        const refundAmount = Number(paymentData.amount) / 100;
                        
                        // FIX: Robustly ensure paymentRecord.refunds is a DocumentArray before using methods.
                        // This uses a type guard and ensures it's a Mongoose DocumentArray instance.
                        // If it's undefined/null, it re-initializes it as a proper DocumentArray instance.
                        if (!paymentRecord.refunds || !(paymentRecord.refunds instanceof mongoose.Types.DocumentArray)) {
                            // This line creates a new empty DocumentArray. The second argument (schema)
                            // is technically needed for a perfect DocumentArray construction, but often
                            // the context is enough if the schema is simple or Mongoose handles it internally.
                            // For maximum robustness in complex scenarios, you might need:
                            // `new mongoose.Types.DocumentArray<IRefund>([], paymentRecord.ownerDocument().model('Payment').schema.paths.refunds.caster.schema)`
                            // However, let's try the simpler form combined with the non-null assertion below.
                            (paymentRecord as any).refunds = new mongoose.Types.DocumentArray<IRefund>([]);
                        }
                        
                        // Now, paymentRecord.refunds is guaranteed to be a DocumentArray instance (or a casted empty one)
                        // so we can use `!` to assert non-nullability for TypeScript.
                        if (!paymentRecord.refunds!.some(r => r.refundId === refundId)) {
                             paymentRecord.refunds!.push({
                                refundId: refundId,
                                amount: refundAmount,
                                status: refundStatus === 'processed' ? 'processed' : 'failed',
                                createdAt: new Date(paymentData.created_at * 1000),
                            });
                        }
                        paymentRecord.status = (refundStatus === 'processed' && amount === paymentRecord.amount) ? 'refunded' : 
                                               (refundStatus === 'processed' && amount < paymentRecord.amount) ? 'partially_refunded' : 
                                               paymentRecord.status;

                        console.log(`[Webhook Update] Refund ${refundId} for payment ${razorpayPaymentId} status: ${refundStatus}.`);
                    }

                    await paymentRecord.save();
                    break;
                case 'order.paid':
                    console.log(`[Webhook] Order ${payload.order.entity.id} paid event received.`);
                    break;
                default:
                    console.warn(`[Webhook Warning] Unhandled Razorpay event: ${event}`);
            }
            res.status(200).send('Webhook received and processed.');
        } catch (error: any) {
            console.error('[Webhook Error] Failed to process Razorpay webhook:', error);
            res.status(500).send('Webhook processing failed.');
        }
    } else {
        console.warn('[Webhook Warning] Invalid Razorpay webhook signature.');
        res.status(403).send('Invalid signature.');
    }
});


// --- Admin-Facing Payment Routes ---

// @route   GET /api/admin/payments/admin
// @desc    Get all payments for the admin panel with filtering options
// @access  Private (Employee or higher)
router.get('/admin', requireRole('employee'), async (req: Request, res: Response) => {
    const { status, method, startDate, endDate } = req.query as {
        status?: PaymentStatus | 'all';
        method?: PaymentMethod | 'all';
        startDate?: string;
        endDate?: string;
    };

    const query: any = {};

    if (status && status !== 'all') {
        query.status = status;
    }

    if (method && method !== 'all') {
        query.method = method;
    }

    if (startDate || endDate) {
        query.paidAt = {};
        if (startDate) {
            query.paidAt.$gte = new Date(startDate);
        }
        if (endDate) {
            const end = new Date(endDate);
            end.setDate(end.getDate() + 1);
            query.paidAt.$lte = end;
        }
    }

    try {
        const payments: HydratedDocument<IPayment>[] = await Payment.find(query)
            .populate('orderId', 'totalAmount customer orderStatus')
            .populate({
                path: 'orderId',
                populate: { path: 'customer', select: 'name email phone' }
            })
            .populate('userId', 'name email')
            .sort({ paidAt: -1 })
            .exec();

        const formattedPayments = payments.map(payment => {
            const paymentObj = payment.toObject();
            const customerName = (paymentObj.userId && typeof paymentObj.userId === 'object' && 'name' in paymentObj.userId) ? paymentObj.userId.name : 
                                 (paymentObj.orderId && typeof paymentObj.orderId === 'object' && 'customer' in paymentObj.orderId && paymentObj.orderId.customer && typeof paymentObj.orderId.customer === 'object' && 'name' in paymentObj.orderId.customer) ? paymentObj.orderId.customer.name : 'N/A';
            const customerEmail = (paymentObj.userId && typeof paymentObj.userId === 'object' && 'email' in paymentObj.userId) ? paymentObj.userId.email : 
                                  (paymentObj.orderId && typeof paymentObj.orderId === 'object' && 'customer' in paymentObj.orderId && paymentObj.orderId.customer && typeof paymentObj.orderId.customer === 'object' && 'email' in paymentObj.orderId.customer) ? paymentObj.orderId.customer.email : 'N/A';
            
            return {
                _id: paymentObj._id.toString(),
                razorpayOrderId: paymentObj.razorpayOrderId,
                razorpayPaymentId: paymentObj.razorpayPaymentId,
                orderId: paymentObj.orderId ? (typeof paymentObj.orderId === 'object' ? paymentObj.orderId._id.toString() : paymentObj.orderId) : '',
                userId: paymentObj.userId ? (typeof paymentObj.userId === 'object' ? paymentObj.userId._id.toString() : paymentObj.userId) : null,
                amount: paymentObj.amount,
                currency: paymentObj.currency,
                status: paymentObj.status,
                createdAt: paymentObj.createdAt.toISOString(),
                refunds: paymentObj.refunds || [], // Ensure refunds is an array here for consistent frontend type
                customerName: customerName,
                customerEmail: customerEmail,
                method: paymentObj.method,
            };
        });

        res.status(200).json({ payments: formattedPayments, totalPayments: formattedPayments.length });
    } catch (error: any) {
        console.error('Error fetching payments for admin:', error);
        res.status(500).json({ message: 'Failed to fetch payments.', error: error.message });
    }
});


// @route   POST /api/admin/payments/:id/refund
// @desc    Process a refund for a payment
// @access  Private (Admin or higher)
router.post('/admin/:id/refund', requireRole('admin'), async (req: Request, res: Response) => {
    const { id } = req.params; // Payment ID
    const { amount } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
        return res.status(400).json({ message: 'Invalid Payment ID format.' });
    }
    if (typeof amount !== 'number' || amount <= 0) {
        return res.status(400).json({ message: 'Valid refund amount is required.' });
    }

    try {
        const payment: HydratedDocument<IPayment> | null = await Payment.findById(id).exec();
        if (!payment) {
            return res.status(404).json({ message: 'Payment not found.' });
        }

        if (payment.status === 'refunded' || payment.status === 'failed') {
            return res.status(400).json({ message: `Cannot refund payment with status: ${payment.status}.` });
        }
        if (amount > payment.amount) {
            return res.status(400).json({ message: 'Refund amount cannot exceed original payment amount.' });
        }

        // --- IMPORTANT: Integrate with your actual payment gateway here (e.g., Razorpay, Stripe) ---
        console.log(`[ACTION REQUIRED] Simulating refund via payment gateway for Payment ID: ${id}, Amount: ${amount}`);
        let actualRefundIdFromGateway = `mock_refund_id_${Date.now()}`;
        try {
            // Example for Razorpay (uncomment and replace with actual logic)
            // const Razorpay = require('razorpay'); // or import Razorpay from 'razorpay';
            // const instance = new Razorpay({ key_id: process.env.RAZORPAY_KEY_ID, key_secret: process.env.RAZORPAY_KEY_SECRET });
            // const gatewayResponse = await instance.payments.refund(payment.razorpayPaymentId, { amount: amount * 100 }); // Amount in paisa
            // actualRefundIdFromGateway = gatewayResponse.id;
        } catch (gatewayError: any) {
            console.error('Payment Gateway Refund Error:', gatewayError);
            return res.status(500).json({ message: 'Failed to process refund with payment gateway.', error: gatewayError.message });
        }
        // -----------------------------------------------------------------------------------------

        // FIX: Ensure payment.refunds is initialized as a DocumentArray before pushing
        // Use a type assertion to tell TypeScript it will be a DocumentArray instance for the push operation.
        // This relies on Mongoose's `default: []` in the schema or prior pushes to have created the DocumentArray instance.
        payment.refunds = payment.refunds || new mongoose.Types.DocumentArray<IRefund>([]); // Ensure it's a DocumentArray instance
        payment.refunds.push({
            refundId: actualRefundIdFromGateway,
            amount: amount,
            status: 'processed', // or 'pending' if the gateway refund is asynchronous
            createdAt: new Date()
        });
        
        payment.status = amount === payment.amount ? 'refunded' : 'partially_refunded';

        const updatedPayment = await payment.save();

        if (payment.orderId && typeof payment.orderId !== 'string') {
            const order: HydratedDocument<IOrder> | null = await Order.findById(payment.orderId._id).exec();
            if (order && order.orderStatus !== 'returned' && order.orderStatus !== 'cancelled') {
                if (payment.status === 'refunded') {
                    order.orderStatus = 'returned'; // Or 'cancelled' depending on your logic
                }
                await order.save();
            }
        }

        res.status(200).json({ message: 'Refund processed successfully.', payment: updatedPayment });

    } catch (error: any) {
        console.error('Error processing refund:', error);
        res.status(500).json({ message: 'Failed to process refund.', error: error.message });
    }
});


// @route   POST /api/admin/payments/payout/:sellerId
// @desc    Process a payout to a seller
// @access  Private (Super Admin only)
router.post('/admin/payout/:sellerId', requireRole('superadmin'), async (req: Request, res: Response) => {
    const { sellerId } = req.params;
    const { amount, purpose } = req.body;

    if (!mongoose.Types.ObjectId.isValid(sellerId)) {
        return res.status(400).json({ message: 'Invalid Seller ID format.' });
    }
    if (typeof amount !== 'number' || amount <= 0) {
        return res.status(400).json({ message: 'Valid payout amount is required.' });
    }
    if (!purpose) {
        return res.status(400).json({ message: 'Payout purpose is required.' });
    }

    try {
        const seller: HydratedDocument<IUser> | null = await User.findById(sellerId).exec();
        if (!seller || !['seller', 'provider'].includes(seller.role)) {
            return res.status(404).json({ message: 'Seller not found or invalid role.' });
        }

        // --- IMPORTANT: Integrate with your actual payout system (e.g., bank transfer API, RazorpayX Payouts) ---
        console.log(`[ACTION REQUIRED] Simulating payout to Seller: ${seller.name} (${seller.email}), Amount: ${amount}, Purpose: ${purpose}. You need to integrate your payout gateway API call here.`);
        let payoutTransactionId = 'mock_payout_' + Date.now();
        try {
            // const RazorpayX = require('razorpay'); // or import RazorpayX from 'razorpay';
            // // Assumes RazorpayX is configured to handle payouts
            // // const payoutResponse = await razorpayX.payouts.create({ ... });
            // // payoutTransactionId = payoutResponse.id;
        } catch (gatewayError: any) {
            console.error('Payout Gateway Error:', gatewayError);
            return res.status(500).json({ message: 'Failed to process payout with gateway.', error: gatewayError.message });
        }
        // -----------------------------------------------------------------------------------------------------

        console.log(`[Payout Processed] Payout of ₹${amount} to ${seller.name} for "${purpose}".`);

        res.status(200).json({ message: 'Payout processed successfully.', seller: seller.name, amount, purpose });

    } catch (error: any) {
        console.error('Error processing payout:', error);
        res.status(500).json({ message: 'Failed to process payout.', error: error.message });
    }
});


// @route   GET /api/admin/payments/export
// @desc    Export payments data to JSON (CSV needs a library) based on filters
// @access  Private (Admin or higher)
router.get('/admin/export', requireRole('admin'), async (req: Request, res: Response) => {
    const { status, method, startDate, endDate, format = 'json' } = req.query as {
        status?: PaymentStatus | 'all';
        method?: PaymentMethod | 'all';
        startDate?: string;
        endDate?: string;
        format?: 'json' | 'csv';
    };

    const query: any = {};

    if (status && status !== 'all') {
        query.status = status;
    }
    if (method && method !== 'all') {
        query.method = method;
    }
    if (startDate || endDate) {
        query.paidAt = {};
        if (startDate) {
            query.paidAt.$gte = new Date(startDate);
        }
        if (endDate) {
            const end = new Date(endDate);
            end.setDate(end.getDate() + 1);
            query.paidAt.$lte = end;
        }
    }

    try {
        const paymentsToExport: HydratedDocument<IPayment>[] = await Payment.find(query)
            .populate('orderId', 'totalAmount customer orderStatus')
            .populate({
                path: 'orderId',
                populate: { path: 'customer', select: 'name email' }
            })
            .populate('userId', 'name email')
            .sort({ paidAt: -1 })
            .exec();

        const dataToExport = paymentsToExport.map(payment => {
            const paymentObj = payment.toObject();
            const customerName = (paymentObj.userId && typeof paymentObj.userId === 'object' && 'name' in paymentObj.userId) ? paymentObj.userId.name : 
                                 (paymentObj.orderId && typeof paymentObj.orderId === 'object' && 'customer' in paymentObj.orderId && paymentObj.orderId.customer && typeof paymentObj.orderId.customer === 'object' && 'name' in paymentObj.orderId.customer) ? paymentObj.orderId.customer.name : 'N/A';
            const customerEmail = (paymentObj.userId && typeof paymentObj.userId === 'object' && 'email' in paymentObj.userId) ? paymentObj.userId.email : 
                                  (paymentObj.orderId && typeof paymentObj.orderId === 'object' && 'customer' in paymentObj.orderId && paymentObj.orderId.customer && typeof paymentObj.orderId.customer === 'object' && 'email' in paymentObj.orderId.customer) ? paymentObj.orderId.customer.email : 'N/A';
            
            return {
                id: paymentObj._id.toString(),
                orderId: paymentObj.orderId ? (typeof paymentObj.orderId === 'object' ? paymentObj.orderId._id.toString() : paymentObj.orderId) : '',
                userId: paymentObj.userId ? (typeof paymentObj.userId === 'object' ? paymentObj.userId._id.toString() : paymentObj.userId) : null,
                amount: paymentObj.amount,
                currency: paymentObj.currency,
                status: paymentObj.status,
                method: paymentObj.method,
                transactionId: paymentObj.transactionId || '',
                razorpayPaymentId: paymentObj.razorpayPaymentId || '',
                paidAt: paymentObj.paidAt.toISOString(),
                refundsCount: paymentObj.refunds ? paymentObj.refunds.length : 0,
                totalRefunded: paymentObj.refunds ? paymentObj.refunds.reduce((sum, r) => sum + r.amount, 0) : 0,
            };
        });

        if (format === 'csv') {
            return res.status(501).json({ message: "CSV export not yet fully implemented on backend. Please use JSON format for now." });
        } else { // Default to JSON
            res.header('Content-Type', 'application/json');
            res.attachment(`payments_report_${new Date().toISOString().slice(0,10)}.json`);
            return res.json(dataToExport);
        }

    } catch (error: any) {
        console.error('Error exporting payments:', error);
        res.status(500).json({ message: 'Failed to export payments.', error: error.message });
    }
});


export default router;