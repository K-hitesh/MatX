// D:\Building Materials\project\server\controllers\paymentController.ts

import { Request, Response } from 'express';
import mongoose from 'mongoose'; // FIX: ADDED THIS LINE - Import mongoose namespace
import type { IOrder, IPayment, IUser, IShippingAddress, IOrderItem } from '../types/custom.js'; // All interfaces from custom.d.ts
import Order from '../models/Order.js'; // Import the Order Model (default export)
import { sendInvoiceEmail } from '../utils/sendInvoiceEmail.js'; // Added .js
import generateInvoicePdf from '../utils/generateInvoicePdf.js'; // Added .js

// Assuming these models are also default exports
import Payment from '../models/Payment.js';
import User from '../models/User.js';


interface ProcessOrderRequest extends Request {
    params: {
        orderId: string;
    };
}

/**
 * Processes an order and sends an invoice email.
 */
export const processOrderAndSendInvoice = async (req: ProcessOrderRequest, res: Response) => {
    try {
        const { orderId } = req.params;

        // 1. Fetch the order from the database
        // Use HydratedDocument<IOrder> for Mongoose query results to ensure full type compatibility
        const order: mongoose.HydratedDocument<IOrder> | null = await Order.findById(orderId)
            .populate('customer') // This line is crucial for accessing customer's properties
            .exec();

        // Handle case where order is not found
        if (!order) {
            return res.status(404).json({ message: 'Order not found.' });
        }

        // After .populate('customer'), order.customer will be a populated User document (or null/undefined).
        // Ensure that order.customer is indeed a populated IUser (not null/undefined before accessing properties)
        // Cast it as HydratedDocument<IUser> for full Mongoose Document methods.
        const customer: mongoose.HydratedDocument<IUser> | null = order.customer && typeof order.customer !== 'string'
            ? (order.customer as mongoose.HydratedDocument<IUser>)
            : null;

        if (!customer) {
            return res.status(500).json({ message: 'Customer information missing for this order.' });
        }

        // 2. Generate the invoice PDF
        // generateInvoicePdf (in utils) should be typed to accept IOrder or a specific InvoiceDataForPdf.
        // Assuming generateInvoicePdf can accept IOrder directly or you have an internal conversion.
        // If generateInvoicePdf expects a specific InvoiceDataForPdf, you'd construct it here.
        const pdfBuffer: Buffer = await generateInvoicePdf(order as any); // Temporarily cast to any if generateInvoicePdf doesn't directly accept IOrder, until generateInvoicePdf.ts is fixed.

        // 3. Send the invoice email with the generated PDF
        await sendInvoiceEmail(
            customer.email, // Accessing email from the populated customer (now typed as IUser)
            `Invoice for Order ${order.orderNumber}`,
            `<p>Hi ${order.shippingAddress?.fullName || customer.name || 'Customer'}, your invoice is attached.</p>`, // Using optional chaining for shippingAddress properties
            pdfBuffer,
            `invoice-${order.orderNumber}.pdf`
        );

        res.status(200).json({ message: 'Invoice sent successfully!', orderId: order._id });

    } catch (error: unknown) { // Use 'unknown' for catch block errors
        console.error('Error in processOrderAndSendInvoice:', error);
        if (error instanceof Error) {
            res.status(500).json({ message: 'Failed to process order or send invoice.', error: error.message });
        } else {
            res.status(500).json({ message: 'Failed to process order or send invoice.', error: 'An unknown server error occurred.' });
        }
    }
};

/**
 * Handles payment confirmation (e.g., from a payment gateway webhook)
 */
export const handlePaymentConfirmation = async (req: Request, res: Response) => {
    try {
        // Logic to verify payment signature, update order payment status, etc.
        // This often involves parsing webhook data.
        console.log('Payment confirmation received:', req.body);
        res.status(200).send('OK'); // Acknowledge webhook
    } catch (error: unknown) {
        console.error('Error handling payment confirmation:', error);
        if (error instanceof Error) {
            res.status(500).json({ message: 'Payment confirmation failed.', error: error.message });
        } else {
            res.status(500).json({ message: 'Payment confirmation failed.', error: 'An unknown error occurred.' });
        }
    }
};

/**
 * Initiates a refund for an order.
 */
export const initiateRefund = async (req: Request, res: Response) => {
    try {
        const { orderId, amount } = req.body; // Example: get orderId and amount to refund
        // Logic to call payment gateway API for refund
        console.log(`Initiating refund for order ${orderId} with amount ${amount}`);
        res.status(200).json({ message: 'Refund initiated successfully.' });
    } catch (error: unknown) {
        console.error('Error initiating refund:', error);
        if (error instanceof Error) {
            res.status(500).json({ message: 'Failed to initiate refund.', error: error.message });
        } else {
            res.status(500).json({ message: 'Failed to initiate refund.', error: 'An unknown error occurred.' });
        }
    }
};