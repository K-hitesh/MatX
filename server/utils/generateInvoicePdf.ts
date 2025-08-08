// D:\Building Materials\project\server\src\utils\generateInvoicePdf.ts

import ejs from 'ejs';
import puppeteer from 'puppeteer';
import path from 'path';
import { fileURLToPath } from 'url'; // Needed for __dirname, __filename in ES Modules

// --- FIX: Corrected import paths for all interfaces from custom.d.ts ---
import type { IOrder, IOrderItem, IShippingAddress, IProduct, IUser } from '../types/custom.js'; // All interfaces from custom.d.ts
import mongoose, { HydratedDocument, Types } from 'mongoose'; // Import HydratedDocument and Types

import { Buffer } from 'buffer'; // Explicitly import Node.js Buffer
import fs from 'fs'; // Node.js File System module

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// --- PDF Generation Function ---
// @param order: The Mongoose order document, which should be populated for customer and product details.
// FIX: Type order as HydratedDocument<IOrder> for full Mongoose document properties
const generateInvoicePdf = async (order: HydratedDocument<IOrder>): Promise<Buffer> => {
    try {
        // Ensure order.customer and order.shippingAddress are populated before passing to template
        // This function is often called after order is fetched and populated in a controller.

        // Safely access populated customer and shippingAddress, casting to HydratedDocument
        const customer: HydratedDocument<IUser> | null = order.customer && typeof order.customer !== 'string'
            ? (order.customer as HydratedDocument<IUser>)
            : null;

        const shippingAddress: HydratedDocument<IShippingAddress> | null = order.shippingAddress && typeof order.shippingAddress !== 'string'
            ? (order.shippingAddress as HydratedDocument<IShippingAddress>)
            : null;

        // Path to your EJS template (assuming it's in server/views/invoiceTemplate.ejs relative to project root)
        const templatePath = path.join(__dirname, '../../views', 'invoiceTemplate.ejs');

        // Check if template exists
        if (!fs.existsSync(templatePath)) {
            throw new Error(`Invoice template not found at: ${templatePath}`);
        }

        const html = await ejs.renderFile(
            templatePath,
            {
                order: order.toObject({ virtuals: true }), // Pass a plain object with virtuals, safer for templates
                customer: customer ? customer.toObject({ virtuals: true }) : null, // Pass plain customer object
                shippingAddress: shippingAddress ? shippingAddress.toObject({ virtuals: true }) : null, // Pass plain shippingAddress object
                // Helper for item names in template:
                getItemName: (item: IOrderItem) => (item.product && typeof item.product !== 'string' ? (item.product as IProduct).name : item.name) || 'Unknown Product',
                // Helper for formatted currency/dates
                formatCurrency: (amount: number) => `₹${amount.toFixed(2)}`,
                formatDate: (date: Date) => date.toLocaleDateString('en-IN', { year: 'numeric', month: 'short', day: 'numeric' }),
                // Provide any other global helpers your template needs
            }
        );

        const browser = await puppeteer.launch({ headless: true });
        const page = await browser.newPage();
        await page.setContent(html, { waitUntil: 'networkidle0' });
        const pdfBuffer: Buffer = await page.pdf({ format: 'A4' }) as Buffer;
        await browser.close();

        return pdfBuffer;
    } catch (error: unknown) { // Standardize error variable
        console.error('Error generating invoice PDF:', error);
        if (error instanceof Error) {
            throw new Error(`Failed to generate invoice PDF: ${error.message}`);
        } else {
            throw new Error('Failed to generate invoice PDF: An unknown error occurred.');
        }
    }
};

export default generateInvoicePdf;