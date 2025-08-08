// D:\Building Materials\project\server\src\utils\pdf.ts

import path from 'path';
import { fileURLToPath } from 'url';
import PDFDocument from 'pdfkit';
import { Buffer } from 'buffer';
import fs from 'fs';

// FIX: Import ALL necessary types from custom.d.ts
import type { IOrder, IOrderItem, IShippingAddress, IUser, IProduct, IPricing } from '../types/custom.js'; 
import { Types, HydratedDocument } from 'mongoose'; 

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// --- PDF Generation Function ---
// @param order: The Mongoose order document, which should be populated for customer and product details.
// FIX: Explicitly type order as HydratedDocument<IOrder> for full type recognition
export const generateInvoicePDF = async (order: HydratedDocument<IOrder>): Promise<Buffer> => {
    const doc = new PDFDocument({ size: 'A4', margin: 50 });
    const buffers: Buffer[] = [];

    doc.on('data', buffers.push.bind(buffers));

    const logoPath = path.join(__dirname, '../../public/assets/matx-logo.png');

    if (!fs.existsSync(logoPath)) {
        console.warn(`[PDF Util] Logo not found at ${logoPath}. Skipping logo embedding in invoice.`);
    } else {
        doc.image(logoPath, 50, 45, { width: 120 });
    }

    doc
        .fontSize(20)
        .text('MatX Invoice', 200, 50, { align: 'right' })
        .moveDown();

    // customer is PopulatedDoc<IUser, Types.ObjectId>, so it can be IUser or ObjectId string
    const customer: HydratedDocument<IUser> | null = order.customer && typeof order.customer !== 'string' ? (order.customer as HydratedDocument<IUser>) : null;

    doc
        .fontSize(10)
        .text(`Invoice #: ${order.orderNumber}`, { align: 'right' }) 
        .text(`Date: ${new Date(order.createdAt).toLocaleDateString()}`, { align: 'right' })
        .moveDown()
        .text(`Billed To: ${customer?.name || 'N/A'}`)
        .text(`Email: ${customer?.email || 'N/A'}`)
        .moveDown();

    // shippingAddress is an embedded document in IOrder, so it should be directly accessible
    const shippingAddress: IShippingAddress | undefined = order.shippingAddress; 

    doc
        .fontSize(12)
        .text('Shipping Address:', 50, 160)
        .fontSize(10)
        .text(`${shippingAddress?.fullName || customer?.name || 'N/A'}`, 50, 175)
        .text(`${shippingAddress?.street || 'N/A'}`, 50, 190) 
        .text(`${shippingAddress?.addressLine2 || ''}`, 50, 205)
        .text(`${shippingAddress?.city || 'N/A'}, ${shippingAddress?.state || 'N/A'} - ${shippingAddress?.zipCode || 'N/A'}`, 50, 220) 
        .text(`${shippingAddress?.country || 'N/A'}`, 50, 235)
        .text(`Phone: ${shippingAddress?.phone || customer?.phone || 'N/A'}`, 50, 250)
        .moveDown(2);


    // Item Table Header
    let currentY = 280;
    doc
        .fontSize(12)
        .text('Item', 50, currentY)
        .text('Qty', 250, currentY)
        .text('Price', 350, currentY)
        .text('Total', 450, currentY)
        .moveTo(50, currentY + 15)
        .lineTo(550, currentY + 15)
        .stroke();

    currentY += 30;

    order.items.forEach((item: IOrderItem) => { 
        // item.product is PopulatedDoc<IProduct, Types.ObjectId>
        // It can be either the populated document or the ObjectId.
        const productData: IProduct | null = item.product && typeof item.product !== 'string' ? (item.product as IProduct) : null;

        doc
            .fontSize(10)
            .text(productData?.name || item.name || 'N/A', 50, currentY)
            .text(item.quantity.toString(), 250, currentY)
            .text(`₹${item.price.toFixed(2)}`, 350, currentY) 
            .text(`₹${(item.total).toFixed(2)}`, 450, currentY); 
        currentY += 20;
    });

    // Totals Section
    currentY += 20;
    // FIX: Add a check for order.pricing as it's an optional property
    if (!order.pricing) {
        throw new Error('Pricing details are missing from the order, cannot generate invoice.');
    }
    const orderPricing: IPricing = order.pricing; 

    doc
        .moveTo(400, currentY)
        .lineTo(550, currentY)
        .stroke()
        .fontSize(10)
        .text(`Subtotal: ₹${orderPricing.subtotal.toFixed(2)}`, 400, currentY + 10, { align: 'right' })
        .text(`Tax: ₹${orderPricing.tax.toFixed(2)}`, 400, currentY + 25, { align: 'right' })
        .text(`Shipping: ₹${orderPricing.shipping.toFixed(2) === '0.00' ? 'Free' : `₹${orderPricing.shipping.toFixed(2)}`}`, 400, currentY + 40, { align: 'right' })
        .fontSize(14)
        .text(`Grand Total: ₹${orderPricing.total.toFixed(2)}`, 400, currentY + 60, { align: 'right' }) 
        .moveDown();


    doc.end();

    return new Promise((resolve, reject) => {
        doc.on('end', () => {
            resolve(Buffer.concat(buffers));
        });
        doc.on('error', (error) => { 
            console.error("PDF generation error:", error);
            reject(error);
        });
    });
};