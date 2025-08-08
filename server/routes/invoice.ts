// D:\Building Materials\project\server\routes\invoice.ts

import express, { Request, Response } from 'express';
import ejs from 'ejs';
import fs from 'fs';
import path from 'path';
import puppeteer from 'puppeteer';
import mongoose, { PopulatedDoc, HydratedDocument, Types } from 'mongoose'; // Added Types for consistency and HydratedDocument
import { Buffer } from 'buffer';

// FIX: Import IOrder, IUser, and IShippingAddress from custom.js
import { IOrder, IUser, IShippingAddress } from '../types/custom.js'; 
import Order from '../models/Order.js'; 
import { sendInvoiceEmail } from '../utils/sendInvoiceEmail.js'; 

const router = express.Router();

// Ensure invoiceDir exists, using process.cwd() for robust path resolution
const invoiceDir = path.join(process.cwd(), 'invoices');
if (!fs.existsSync(invoiceDir)) {
    fs.mkdirSync(invoiceDir);
}

// @route GET /api/invoice/:orderId/html
// @desc Get HTML Invoice
// @access Public
router.get('/:orderId/html', async (req: Request<{ orderId: string }>, res: Response) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.orderId)) {
            return res.status(400).json({ message: 'Invalid order ID format.' });
        }
        const order: HydratedDocument<IOrder> | null = await Order.findById(req.params.orderId)
            .populate('customer') 
            .populate('shippingAddress') 
            .populate('items.productId', 'name') 
            .exec(); 

        if (!order) {
            return res.status(404).json({ message: 'Order not found' });
        }

        // FIX: Use type guard for customer, and access shippingAddress directly from order
        const customer = (order.customer && typeof order.customer !== 'string') ? 
                           (order.customer as HydratedDocument<IUser>) : null;
        const shippingAddress: IShippingAddress | undefined = order.shippingAddress; 

        const html = await ejs.renderFile(
            path.join(process.cwd(), 'server', 'views', 'invoiceTemplate.ejs'), 
            { order, customer, shippingAddress } 
        );
        res.send(html);
    } catch (error: unknown) { 
        console.error('Error fetching HTML invoice:', error);
        if (error instanceof Error) {
            res.status(500).json({ message: 'Server error', error: error.message });
        } else {
            res.status(500).json({ message: 'Server error', error: 'An unknown error occurred.' });
        }
    }
});

// @route GET /api/invoice/:orderId/pdf
// @desc Get PDF Invoice
// @access Public
router.get('/:orderId/pdf', async (req: Request<{ orderId: string }>, res: Response) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.orderId)) {
            return res.status(400).json({ message: 'Invalid order ID format.' });
        }
        const order: HydratedDocument<IOrder> | null = await Order.findById(req.params.orderId)
            .populate('customer') 
            .populate('shippingAddress') 
            .populate('items.productId', 'name') 
            .exec(); 

        if (!order) {
            return res.status(404).json({ message: 'Order not found' });
        }

        // FIX: Use type guard for customer, and access shippingAddress directly from order
        const customer = (order.customer && typeof order.customer !== 'string') ? 
                           (order.customer as HydratedDocument<IUser>) : null;
        const shippingAddress: IShippingAddress | undefined = order.shippingAddress;

        const html = await ejs.renderFile(
            path.join(process.cwd(), 'server', 'views', 'invoiceTemplate.ejs'), 
            { order, customer, shippingAddress } 
        );
        const filePath = path.join(invoiceDir, `${order.orderNumber}.pdf`);

        if (fs.existsSync(filePath)) {
            return res.sendFile(filePath);
        }

        const browser = await puppeteer.launch({ headless: true }); 
        const page = await browser.newPage();
        await page.setContent(html, { waitUntil: 'networkidle0' });
        const pdfBuffer: Buffer = await page.pdf({ format: 'A4' }) as Buffer; 
        await browser.close();

        fs.writeFileSync(filePath, pdfBuffer);
        res.setHeader('Content-Type', 'application/pdf');
        res.send(pdfBuffer);
    } catch (error: unknown) { 
        console.error('Error generating PDF invoice:', error);
        if (error instanceof Error) {
            res.status(500).json({ message: 'Server error', error: error.message });
        } else {
            res.status(500).json({ message: 'Server error', error: 'An unknown error occurred.' });
        }
    }
});

// @route POST /api/invoice/:orderId/email
// @desc Send email with invoice
// @access Public (or add customerAuthMiddleware)
router.post('/:orderId/email', async (req: Request<{ orderId: string }>, res: Response) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.orderId)) {
            return res.status(400).json({ message: 'Invalid order ID format.' });
        }
        const order: HydratedDocument<IOrder> | null = await Order.findById(req.params.orderId)
            .populate('customer')
            .populate('shippingAddress') 
            .populate('items.productId', 'name') 
            .exec();

        if (!order) {
            return res.status(404).json({ message: 'Order not found' });
        }

        // FIX: Use type guard for customer to ensure it's a populated document
        const customer = (order.customer && typeof order.customer !== 'string') ? 
                           (order.customer as HydratedDocument<IUser>) : null;
        const shippingAddress: IShippingAddress | undefined = order.shippingAddress; 

        // Safely check properties after ensuring 'customer' is not null and not an ObjectId string
        if (!customer || !customer.email) {
            return res.status(400).json({ message: 'Customer email not found for this order or customer not fully populated.' });
        }
        if (!shippingAddress || !shippingAddress.name) {
            return res.status(400).json({ message: 'Shipping address name not found for this order.' });
        }

        const html = await ejs.renderFile(
            path.join(process.cwd(), 'server', 'views', 'invoiceTemplate.ejs'), 
            { order, customer, shippingAddress } 
        );

        const browser = await puppeteer.launch({ headless: true }); 
        const page = await browser.newPage();
        await page.setContent(html, { waitUntil: 'networkidle0' });
        const pdfBuffer: Buffer = await page.pdf({ format: 'A4' }) as Buffer; 
        await browser.close();

        await sendInvoiceEmail(
            customer.email, // Now safely accessed after type guard
            `Invoice for Order ${order.orderNumber}`,
            `<p>Hi ${shippingAddress.name},<br>Your invoice is attached.</p>`, // shippingAddress.name is valid
            pdfBuffer,
            `invoice-${order.orderNumber}.pdf`
        );

        res.json({ message: 'Invoice sent to email' });
    } catch (error: unknown) { 
        console.error('Error sending email with invoice:', error);
        if (error instanceof Error) {
            res.status(500).json({ message: 'Server error', error: error.message });
        } else {
            res.status(500).json({ message: 'Server error', error: 'An unknown error occurred.' });
        }
    }
});

export default router;