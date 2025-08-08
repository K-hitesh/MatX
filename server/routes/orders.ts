// D:\Building Materials\project\server\routes\orders.ts

import express from 'express';
import type { Request, Response } from 'express';
import mongoose, { PopulatedDoc, Types, HydratedDocument } from 'mongoose';
import dotenv from 'dotenv';
// If your order AI chat feature uses OpenAI in this file, re-add this import.
// import OpenAI from 'openai'; 

// Import all necessary types from 'custom.d.ts'
import type {
    AuthenticatedRequest, IUser, IProduct, IOrder, IPayment,
    OrderStatus, PaymentStatus, IShippingAddress, IRefund,
    IOrderItem, ITracking, ITrackingUpdate, IChatItem, IPricing, IPaymentDetails,
    PaymentMethod, DeliveryStatus 
} from '../types/custom.js';

// Import models
import Order from '../models/Order.js';
import Product from '../models/Product.js';
import User from '../models/User.js';
import Payment from '../models/Payment.js'; // Needed if order creation involves linking payments

// Import middleware
import { verifyToken, requireRole } from '../middleware/authMiddleware.js';

// Import Utility Functions
import { generateInvoicePDF } from '../utils/pdf.js';
import { sendInvoiceEmail } from '../utils/mailer.js';
const sendOTPSms = async (phoneNumber: string, otp: string) => {
    console.log(`[SMS Utility] Simulating sending OTP ${otp} to ${phoneNumber}`);
    // In a real application, integrate with Twilio, MessageBird, etc.
    // Example: await twilioClient.messages.create({ body: 'Your delivery OTP is: ${otp}', to: phoneNumber, from: process.env.TWILIO_PHONE_NUMBER });
    return true; // Simulate success
};

dotenv.config();

const router = express.Router();

// --- Helper function to calculate pricing breakdown based on total amount ---
interface PricingBreakdown {
    subtotal: number;
    tax: number;
    shipping: number;
    total: number;
}
const calculatePricingBreakdown = (totalAmount: number): PricingBreakdown => {
    const taxRate = 0.18;
    const freeShippingThreshold = 1000;
    const baseShippingCost = 50;

    let shippingCost = totalAmount > freeShippingThreshold ? 0 : baseShippingCost;

    const subtotalBeforeTaxAndShipping = (totalAmount - shippingCost) / (1 + taxRate);
    const calculatedTax = subtotalBeforeTaxAndShipping * taxRate;
    const calculatedSubtotal = subtotalBeforeTaxAndShipping;

    return {
        subtotal: parseFloat(calculatedSubtotal.toFixed(2)),
        tax: parseFloat(calculatedTax.toFixed(2)),
        shipping: parseFloat(shippingCost.toFixed(2)),
        total: parseFloat(totalAmount.toFixed(2))
    };
};

// --- Helper for safe ObjectId to String comparison ---
function getUserIdString(id: Types.ObjectId | string | PopulatedDoc<IUser, Types.ObjectId>): string {
    if (typeof id === 'string') {
        return id;
    }
    if (id instanceof Types.ObjectId) {
        return id.toString();
    }
    if (id && typeof id === 'object' && '_id' in id && id._id instanceof Types.ObjectId) {
        return id._id.toString();
    }
    return ''; // Fallback for unexpected types
}


// --- INVOICE RELATED HELPERS AND ROUTES ---

interface InvoiceDataForPdf {
    orderId: string;
    date: string;
    customerName: string;
    customerEmail: string;
    items: Array<{
        productName: string;
        quantity: number;
        price: number;
        total: number;
    }>;
    subtotal: number;
    tax: number;
    shipping: number;
    grandTotal: number;
    shippingAddress: {
        fullName: string;
        addressLine1: string;
        addressLine2?: string;
        city: string;
        state: string;
        postalCode: string;
        country: string;
        phone: string;
    };
}


// @route   GET /api/orders/:id/invoice
// @desc    Download invoice as PDF
// @access  Private (Customer only, with ownership check)
const getInvoiceHandler = async (req: Request, res: Response) => {
    const authReq = req as AuthenticatedRequest;
    const orderId = authReq.params.id;
    const userId = authReq.user?._id;
    const userRole = authReq.user?.role;

    if (!mongoose.Types.ObjectId.isValid(orderId)) {
        return res.status(400).json({ message: 'Invalid order ID format.' });
    }

    try {
        if (!userId) {
            return res.status(401).json({ message: 'Authentication required: User ID not found.' });
        }

        const order: HydratedDocument<IOrder> | null = await Order.findById(orderId)
            .populate('customer', 'name email phone')
            .populate('shippingAddress')
            .populate('items.product', 'name price images')
            .exec();

        if (!order) return res.status(404).json({ message: 'Order not found.' });

        const customer = (order.customer && typeof order.customer !== 'string') ?
                               (order.customer as HydratedDocument<IUser>) : null;

        if (authReq.user && !['admin', 'superadmin', 'employee'].includes(authReq.user.role)) {
            // FIX: Add null check for customer before accessing _id
            if (!customer || getUserIdString(customer._id) !== getUserIdString(userId)) {
                return res.status(403).json({ message: 'Unauthorized: You can only download your own invoice.' });
            }
        }

        const pricing = calculatePricingBreakdown(order.pricing?.total ?? order.totalAmount);

        const customerName = customer?.name || 'Guest';
        const customerEmail = customer?.email || 'N/A';
        
        const currentShippingAddress: IShippingAddress | undefined = order.shippingAddress;

        const shippingFullName = currentShippingAddress?.fullName || customer?.name || 'N/A';
        const shippingAddressLine1 = currentShippingAddress?.addressLine1 || '';
        const shippingAddressLine2 = currentShippingAddress?.addressLine2 || '';
        const shippingCity = currentShippingAddress?.city || '';
        const shippingState = currentShippingAddress?.state || '';
        const shippingPostalCode = currentShippingAddress?.zipCode || '';
        const shippingCountry = currentShippingAddress?.country || '';
        const shippingPhoneNumber = currentShippingAddress?.phone || customer?.phone || 'N/A';


        const invoiceDataForEmailPreview: InvoiceDataForPdf = {
            orderId: order._id.toString(),
            date: order.createdAt.toDateString(),
            customerName: customerName,
            customerEmail: customerEmail,
            items: order.items.map(item => ({
                productName: (item.product && typeof item.product !== 'string' ? (item.product as IProduct).name : item.name) || 'Unknown Product', 
                quantity: item.quantity,
                price: item.price,
                total: item.total,
            })),
            subtotal: pricing.subtotal,
            tax: pricing.tax,
            shipping: pricing.shipping,
            grandTotal: pricing.total,
            shippingAddress: {
                fullName: shippingFullName,
                addressLine1: shippingAddressLine1,
                addressLine2: shippingAddressLine2,
                city: shippingCity,
                state: shippingState,
                postalCode: shippingPostalCode,
                country: shippingCountry,
                phone: shippingPhoneNumber
            }
        };

        const pdfBuffer = await generateInvoicePDF(order);

        if (customer?.email) {
            await sendInvoiceEmail(
                customer.email,
                `BuildMart Invoice - Order ${order._id}`,
                `<p>Hi ${order.shippingAddress?.fullName || customer.name || 'Customer'},<br>Your invoice is attached.</p>`, 
                pdfBuffer,
                `invoice-${order._id}.pdf`
            );
        } else {
            console.warn(`Cannot send invoice email for order ${order._id}: Customer email not found.`);
        }

        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', `attachment; filename=invoice-${order._id}.pdf`);
        res.send(pdfBuffer);

    } catch (error: unknown) {
        console.error('Error generating or sending invoice:', error);
        if (error instanceof Error) {
            res.status(500).json({ error: error.message });
        } else {
            res.status(500).json({ error: 'An unknown error occurred.' });
        }
    }
};
router.get('/:id/invoice', verifyToken, getInvoiceHandler);


// --- Order Routes (General & Customer Facing) ---

// @route   POST /api/orders
// @desc    Create a new order
// @access  Private (Customer)
const createOrderHandler = async (req: Request, res: Response) => {
    const authReq = req as AuthenticatedRequest;
    const { items, shippingAddress, paymentMethod, notes, razorpayOrderId, currency } = authReq.body; 
    const userId = authReq.user?._id;

    try {
        if (!userId) {
            return res.status(401).json({ message: 'Authentication required: User ID not found.' });
        }
        if (!items || items.length === 0) {
            return res.status(400).json({ message: 'Order must contain items.' });
        }
        if (!shippingAddress || !shippingAddress.street || !shippingAddress.city || !shippingAddress.zipCode) {
            return res.status(400).json({ message: 'Invalid or incomplete shipping address.' });
        }

        let totalAmount = 0;
        const orderItems: IOrderItem[] = [];

        for (const item of items) {
            if (!mongoose.Types.ObjectId.isValid(item.productId)) {
                return res.status(400).json({ message: `Invalid Product ID format: ${item.productId}` });
            }
            const product: HydratedDocument<IProduct> | null = await Product.findById(item.productId).exec(); 

            if (!product || !product.isActive || !product.stock || product.stock.quantity < item.quantity) {
                return res.status(400).json({ message: `Product ${product?.name || item.productId} is unavailable or out of stock.` });
            }

            totalAmount += product.price * item.quantity;
            orderItems.push({
                product: product._id, 
                quantity: item.quantity,
                price: product.price,
                total: product.price * item.quantity,
                priceAtTimeOfAddition: product.price,
                name: product.name,
                image: product.images && product.images.length > 0 ? product.images[0].url : undefined,
            } as IOrderItem);
            product.stock.quantity -= item.quantity;
            await product.save();
        }

        const subtotal = totalAmount;
        const tax = subtotal * 0.05;
        const shipping = totalAmount > 5000 ? 0 : 100;
        const finalTotal = subtotal + tax + shipping;

        const newOrder = new Order({
            customer: new mongoose.Types.ObjectId(userId),
            items: orderItems,
            totalAmount: finalTotal,
            orderStatus: 'pending' as OrderStatus, 
            shippingAddress: shippingAddress, 
            paymentMethod: paymentMethod as PaymentMethod,
            paymentStatus: 'pending' as PaymentStatus, 
            razorpayOrderId: razorpayOrderId || undefined,
            notes: notes || '',
            pricing: { subtotal, tax, shipping, total: finalTotal, discount: 0, currency: currency || 'INR' }
        });

        const savedOrder: HydratedDocument<IOrder> = await newOrder.save();

        if ((paymentMethod as string).toLowerCase() === 'razorpay' && razorpayOrderId) {
            const payment = new Payment({
                orderId: savedOrder._id,
                userId: new mongoose.Types.ObjectId(userId),
                razorpayOrderId: razorpayOrderId,
                razorpayPaymentId: `mock_payment_${Date.now()}`,
                amount: finalTotal,
                currency: 'INR',
                status: 'captured' as PaymentStatus, 
                paidAt: new Date(),
            });
            await payment.save();

            savedOrder.paymentStatus = 'captured' as PaymentStatus; 
            savedOrder.paymentDetails = { 
                method: paymentMethod as PaymentMethod,
                status: 'captured' as PaymentStatus,
                transactionId: payment.razorpayPaymentId,
                razorpayPaymentId: payment.razorpayPaymentId,
                razorpayOrderId: payment.razorpayOrderId,
                amountPaid: finalTotal,
                paidAt: new Date()
            } as IPaymentDetails;
            await savedOrder.save();
        }

        res.status(201).json({ message: 'Order placed successfully!', order: savedOrder });

    } catch (error: unknown) {
        console.error('Error creating order:', error);
        if (error instanceof Error) {
            res.status(400).json({ message: 'Failed to create order.', error: error.message });
        } else {
            res.status(500).json({ message: 'Failed to create order.', error: 'An unknown error occurred.' });
        }
    }
};
router.post('/', verifyToken, createOrderHandler);


// @route   GET /api/orders/my
// @desc    Get all orders for the authenticated user
// @access  Private (Customer)
const getMyOrdersHandler = async (req: Request, res: Response) => {
    const authReq = req as AuthenticatedRequest;
    const userId = authReq.user?._id;

    try {
        if (!userId) {
            return res.status(401).json({ message: 'Authentication required: User ID not found.' });
        }
        const orders: HydratedDocument<IOrder>[] = await Order.find({ customer: userId })
            .populate('customer', 'name email')
            .populate('items.product', 'name price images')
            .sort({ createdAt: -1 })
            .exec();

        res.status(200).json(orders);
    } catch (error: unknown) {
        console.error('Error fetching user orders:', error);
        if (error instanceof Error) {
            res.status(500).json({ error: error.message });
        } else {
            res.status(500).json({ error: 'An unknown error occurred.' });
        }
    }
};
router.get('/my', verifyToken, getMyOrdersHandler);


// @route   GET /api/orders/:id (General route for a single order)
// @desc    Get single order by ID (Accessible by customer if it's their order, or admin/employee)
// @access  Protected (by middleware or checked in handler)
router.get('/:id', verifyToken, async (req: Request<{ id: string }>, res: Response) => {
    const authReq = req as AuthenticatedRequest;
    const orderId = authReq.params.id;
    const userId = authReq.user?._id;
    const userRole = authReq.user?.role;

    if (!mongoose.Types.ObjectId.isValid(orderId)) {
        return res.status(400).json({ message: 'Invalid order ID format.' });
    }

    try {
        if (!userId) {
            return res.status(401).json({ message: 'Authentication required: User ID not found.' });
        }

        const order: HydratedDocument<IOrder> | null = await Order.findById(orderId)
            .populate('customer', 'name email')
            .populate('items.product', 'name price images')
            .exec();

        if (!order) {
            return res.status(404).json({ message: 'Order not found.' });
        }

        const customer = (order.customer && typeof order.customer !== 'string') ?
                               (order.customer as HydratedDocument<IUser>) : null;

        if (authReq.user && !['admin', 'superadmin', 'employee'].includes(authReq.user.role)) {
            const customerIdString = customer ? getUserIdString(customer._id) : '';
            const currentUserIdString = getUserIdString(userId);

            if (customerIdString !== currentUserIdString && userRole !== 'admin' && userRole !== 'superadmin' && userRole !== 'employee') {
                return res.status(403).json({ message: 'Access denied: You do not have permission to view this order.' });
            }
        }

        res.status(200).json(order);
    } catch (error: unknown) {
        console.error('Error fetching single order:', error);
        if (error instanceof Error) {
            res.status(500).json({ error: error.message });
        } else {
            res.status(500).json({ error: 'An unknown error occurred.' });
        }
    }
});


// --- Admin-Specific Order Routes ---

// @route   GET /api/admin/orders/admin
// @desc    Get all orders (for admin panel)
// @access  Private (Admin/Employee)
router.get('/admin', requireRole('employee'), async (req: Request, res: Response) => {
    try {
        // Retrieve orders, optionally filtered by query parameters
        const orders: HydratedDocument<IOrder>[] = await Order.find()
            .populate('customer', 'name email') // Populate customer details
            .populate('items.product', 'name price images') // Populate product details within items
            .sort({ createdAt: -1 }) // Sort by newest first
            .exec();

        res.status(200).json({ orders, totalOrders: orders.length });
    } catch (error: unknown) {
        console.error('Error fetching all orders for admin/employee panel:', error);
        if (error instanceof Error) {
            res.status(500).json({ message: 'Failed to fetch orders.', error: error.message });
        } else {
            res.status(500).json({ message: 'Failed to fetch orders.', error: 'An unknown error occurred.' });
        }
    }
});


// @route   PATCH /api/admin/orders/:id/status
// @desc    Update order status (for admin panel)
// @access  Private (Admin only)
const updateOrderStatusAdminHandler = async (req: Request, res: Response) => {
    const authReq = req as AuthenticatedRequest;
    const { id } = authReq.params;
    const { orderStatus } = authReq.body as { orderStatus: OrderStatus };

    const validOrderStatuses: OrderStatus[] = ['pending', 'processing', 'shipped', 'delivered', 'cancelled', 'returned'];
    if (!orderStatus || !validOrderStatuses.includes(orderStatus)) {
        return res.status(400).json({ message: 'Invalid order status provided.' });
    }
    if (!mongoose.Types.ObjectId.isValid(id)) {
        return res.status(400).json({ message: 'Invalid order ID format.' });
    }

    try {
        const orderToUpdate: HydratedDocument<IOrder> | null = await Order.findById(id).exec();
        if (!orderToUpdate) {
            return res.status(404).json({ message: 'Order not found.' });
        }

        orderToUpdate.orderStatus = orderStatus;
        const updatedOrder: HydratedDocument<IOrder> = await orderToUpdate.save();

        res.status(200).json({ message: `Order ${id} status updated to ${orderStatus}.`, order: updatedOrder });
    } catch (error: unknown) {
        console.error('Error updating order status:', error);
        if (error instanceof Error) {
            res.status(500).json({ error: error.message });
        } else {
            res.status(500).json({ error: 'An unknown error occurred.' });
        }
    }
};
router.patch('/admin/:id/status', requireRole('admin'), updateOrderStatusAdminHandler);


// @route   DELETE /api/admin/orders/:id
// @desc    Delete an order (Super Admin only)
// @access  Private (Super Admin)
const deleteOrderAdminHandler = async (req: Request, res: Response) => {
    const authReq = req as AuthenticatedRequest;
    const { id } = authReq.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
        return res.status(400).json({ message: 'Invalid order ID format.' });
    }

    try {
        const deletedOrder: HydratedDocument<IOrder> | null = await Order.findByIdAndDelete(id).exec();
        if (!deletedOrder) {
            return res.status(404).json({ message: 'Order not found.' });
        }
        res.status(200).json({ message: `Order ${id} deleted successfully.`, order: deletedOrder });
    } catch (error: unknown) {
        console.error('Error deleting order:', error);
        if (error instanceof Error) {
            res.status(500).json({ error: error.message });
        } else {
            res.status(500).json({ error: 'An unknown error occurred.' });
        }
    }
};
router.delete('/admin/:id', requireRole('superadmin'), deleteOrderAdminHandler);


// @route   GET /api/orders/:id/invoice-data
// @desc    Get invoice preview JSON (can be used by admin or customer)
// @access  Protected (by verifyToken, ownership check in handler)
const getInvoiceDataHandler = async (req: Request<{ id: string }>, res: Response) => {
    const authReq = req as AuthenticatedRequest;
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(400).json({ message: 'Invalid order ID format.' });
        }
        const order: HydratedDocument<IOrder> | null = await Order.findById(req.params.id)
            .populate('customer', 'name email phone')
            .populate('items.product', 'name price')
            .exec();

        if (!order) return res.status(404).json({ message: 'Order not found.' });

        const customer = (order.customer && typeof order.customer !== 'string') ?
                               (order.customer as HydratedDocument<IUser>) : null;

        if (authReq.user && !['admin', 'superadmin', 'employee'].includes(authReq.user.role)) {
            const userIdString = getUserIdString(authReq.user._id);
            if (!customer || getUserIdString(customer._id) !== userIdString) {
                return res.status(403).json({ message: 'Unauthorized: You can only view your own invoice data.' });
            }
        }

        const orderPricingTotal = order.pricing?.total ?? order.totalAmount;
        const pricing = calculatePricingBreakdown(orderPricingTotal);

        const currentCustomer = (order.customer && typeof order.customer !== 'string') ?
                                           (order.customer as HydratedDocument<IUser>) : null;
        const shippingAddress: IShippingAddress | undefined = order.shippingAddress; 

        const invoiceData: InvoiceDataForPdf = {
            orderId: order._id.toString(),
            customerName: currentCustomer?.name || 'Guest',
            customerEmail: currentCustomer?.email || 'N/A',
            date: order.createdAt.toISOString(),
            grandTotal: orderPricingTotal,
            subtotal: pricing.subtotal,
            tax: pricing.tax,
            shipping: pricing.shipping,
            items: order.items.map((item) => ({
                productName: (item.product && typeof item.product !== 'string' ? (item.product as IProduct).name : item.name) || 'Unknown Product',
                quantity: item.quantity,
                price: item.price,
                total: item.total,
            })),
            shippingAddress: {
                fullName: shippingAddress?.fullName || currentCustomer?.name || 'N/A',
                addressLine1: shippingAddress?.addressLine1 || '',
                addressLine2: shippingAddress?.addressLine2 || '',
                city: shippingAddress?.city || '',
                state: shippingAddress?.state || '',
                postalCode: shippingAddress?.zipCode || '',
                country: shippingAddress?.country || '',
                phone: shippingAddress?.phone || currentCustomer?.phone || 'N/A',
            },
        };

        res.json(invoiceData);
    } catch (error: unknown) {
        console.error('Error generating invoice data:', error);
        if (error instanceof Error) {
            res.status(500).json({ error: error.message });
        } else {
            res.status(500).json({ error: 'An unknown error occurred.' });
        }
    }
};
router.get('/:id/invoice-data', verifyToken, getInvoiceDataHandler);


// New Route: @route   GET /api/admin/orders/packing-list
// @desc    Get orders ready for packing (status: 'processing')
// @access  Private (Employee or higher)
router.get('/admin/packing-list', requireRole('employee'), async (req: Request, res: Response) => {
    try {
        const orders: HydratedDocument<IOrder>[] = await Order.find({ orderStatus: 'processing' })
            .populate('customer', 'name email phone')
            .populate('items.product', 'name price images')
            .sort({ createdAt: 1 })
            .exec();

        res.status(200).json(orders);
    } catch (error: unknown) {
        console.error('Error fetching orders for packing list:', error);
        if (error instanceof Error) {
            res.status(500).json({ message: 'Failed to fetch packing list.', error: error.message });
        } else {
            res.status(500).json({ message: 'Failed to fetch packing list.', error: 'An unknown error occurred.' });
        }
    }
});

// New Route: @route   PATCH /api/admin/orders/:id/mark-packed
// @desc    Mark an order as packed (status: 'shipped')
// @access  Private (Employee or higher)
router.patch('/admin/:id/mark-packed', requireRole('employee'), async (req: Request, res: Response) => {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
        return res.status(400).json({ message: 'Invalid order ID format.' });
    }

    try {
        const orderToUpdate: HydratedDocument<IOrder> | null = await Order.findById(id).exec();

        if (!orderToUpdate) {
            return res.status(404).json({ message: 'Order not found.' });
        }

        if (orderToUpdate.orderStatus !== 'processing') {
            return res.status(400).json({ message: `Order status is '${orderToUpdate.orderStatus}', cannot mark as packed. Must be 'processing'.` });
        }

        orderToUpdate.orderStatus = 'shipped';
        orderToUpdate.packedAt = new Date();
        const updatedOrder: HydratedDocument<IOrder> = await orderToUpdate.save();

        res.status(200).json({ message: `Order ${id} marked as packed (status: shipped).`, order: updatedOrder });
    } catch (error: unknown) {
        console.error('Error marking order as packed:', error);
        if (error instanceof Error) {
            res.status(500).json({ error: error.message });
        } else {
            res.status(500).json({ error: 'An unknown error occurred.' });
        }
    }
});

// New Route: @route   PATCH /api/admin/orders/:id/auto-assign-delivery-agent
// @desc    Automatically assign a delivery agent to an order
// @access  Private (Admin only)
router.patch('/admin/:id/auto-assign-delivery-agent', requireRole('admin'), async (req: Request, res: Response) => {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
        return res.status(400).json({ message: 'Invalid order ID format.' });
    }

    try {
        const orderToUpdate: HydratedDocument<IOrder> | null = await Order.findById(id).exec();

        if (!orderToUpdate) {
            return res.status(404).json({ message: 'Order not found.' });
        }

        if (orderToUpdate.orderStatus !== 'shipped' && orderToUpdate.orderStatus !== 'processing') {
            return res.status(400).json({ message: `Order status is '${orderToUpdate.orderStatus}', cannot assign delivery agent. Must be 'shipped' or 'processing'.` });
        }

        const availableAgent: HydratedDocument<IUser> | null = await User.findOne({
            role: 'employee',
            status: 'active'
        }).exec();

        if (!availableAgent) {
            return res.status(404).json({ message: 'No available delivery agents found.' });
        }

        orderToUpdate.deliveryAgent = availableAgent._id;

        if (orderToUpdate.orderStatus === 'processing') {
            orderToUpdate.orderStatus = 'shipped';
        }
        
        const updatedOrder: HydratedDocument<IOrder> = await orderToUpdate.save();

        res.status(200).json({
            message: `Order ${id} automatically assigned to delivery agent ${availableAgent.name || availableAgent.email}.`,
            order: updatedOrder
        });

    } catch (error: unknown) {
        console.error('Error auto-assigning delivery agent:', error);
        if (error instanceof Error) {
            res.status(500).json({ error: error.message });
        } else {
            res.status(500).json({ error: 'An unknown error occurred.' });
        }
    }
});

// NEW ROUTE: @route   POST /api/admin/orders/:id/send-delivery-otp
// @desc    Generates and sends a delivery OTP to the customer for an order
// @access  Private (Employee or higher)
router.post('/admin/:id/send-delivery-otp', requireRole('employee'), async (req: Request, res: Response) => {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
        return res.status(400).json({ message: 'Invalid order ID format.' });
    }

    try {
        const order: HydratedDocument<IOrder> | null = await Order.findById(id).populate('customer').exec();

        if (!order) {
            return res.status(404).json({ message: 'Order not found.' });
        }

        const customer = order.customer as HydratedDocument<IUser>;

        if (!customer || !customer.phone) {
            return res.status(400).json({ message: 'Customer phone number not available for OTP delivery.' });
        }

        const otp = Math.floor(100000 + Math.random() * 900000).toString();
        const otpExpire = new Date(Date.now() + 5 * 60 * 1000);

        customer.otp = otp;
        customer.otpExpire = otpExpire;
        await customer.save();

        const smsSent = await sendOTPSms(customer.phone, otp);

        if (smsSent) {
            res.status(200).json({ message: `Delivery OTP sent to customer's phone ending in ${customer.phone.slice(-4)}.` });
        } else {
            res.status(500).json({ message: 'Failed to send OTP via SMS.' });
        }

    } catch (error: unknown) {
        console.error('Error sending delivery OTP:', error);
        if (error instanceof Error) {
            res.status(500).json({ error: error.message });
        } else {
            res.status(500).json({ error: 'An unknown error occurred.' });
        }
    }
});

// NEW ROUTE: @route   POST /api/admin/orders/:id/verify-delivery-otp
// @desc    Verifies the delivery OTP and marks order as delivered
// @access  Private (Employee or higher)
router.post('/admin/:id/verify-delivery-otp', requireRole('employee'), async (req: Request, res: Response) => {
    const { id } = req.params;
    const { otp } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
        return res.status(400).json({ message: 'Invalid order ID format.' });
    }
    if (!otp) {
        return res.status(400).json({ message: 'OTP is required for verification.' });
    }

    try {
        const order: HydratedDocument<IOrder> | null = await Order.findById(id).populate('customer').exec();

        if (!order) {
            return res.status(404).json({ message: 'Order not found.' });
        }

        const customer = order.customer as HydratedDocument<IUser>;

        if (!customer || !customer.otp || !customer.otpExpire) {
            return res.status(400).json({ message: 'No OTP found for this customer or it has expired.' });
        }

        if (customer.otp !== otp) {
            return res.status(400).json({ message: 'Invalid OTP.' });
        }

        if (customer.otpExpire.getTime() < Date.now()) {
            customer.otp = undefined;
            customer.otpExpire = undefined;
            await customer.save();
            return res.status(400).json({ message: 'OTP expired.' });
        }

        order.orderStatus = 'delivered';
        order.deliveredAt = new Date();

        if (!order.tracking) {
            order.tracking = { updates: new mongoose.Types.DocumentArray([]) } as ITracking;
        } else if (!order.tracking.updates) {
            order.tracking.updates = new mongoose.Types.DocumentArray([]);
        }

        order.tracking.updates.push({
            status: 'delivered',
            message: 'Order successfully delivered and verified by OTP.',
            timestamp: new Date(),
            notes: `Verified by OTP: ${otp}`
        } as ITrackingUpdate);
        
        order.tracking.currentStatus = 'delivered';

        customer.otp = undefined;
        customer.otpExpire = undefined;

        await Promise.all([order.save(), customer.save()]);

        res.status(200).json({ message: `Order ${id} successfully delivered and verified.` });

    } catch (error: unknown) {
        console.error('Error verifying delivery OTP:', error);
        if (error instanceof Error) {
            res.status(500).json({ error: error.message });
        } else {
            res.status(500).json({ error: 'An unknown error occurred.' });
        }
    }
});

// NEW ROUTE: @route   PATCH /api/admin/orders/:id/mark-delivery-attempt
// @desc    Marks a delivery attempt (failed or re-attempt) and adds a tracking update
// @access  Private (Employee or higher)
router.patch('/admin/:id/mark-delivery-attempt', requireRole('employee'), async (req: Request, res: Response) => {
    const { id } = req.params;
    const { status, message, location, notes, deliveryProofImage } = req.body as {
        status: DeliveryStatus;
        message: string;
        location?: string;
        notes?: string;
        deliveryProofImage?: string;
    };

    if (!mongoose.Types.ObjectId.isValid(id)) {
        return res.status(400).json({ message: 'Invalid order ID format.' });
    }
    if (!status || !message) {
        return res.status(400).json({ message: 'Status and message are required for a delivery attempt update.' });
    }

    const validAttemptStatuses: DeliveryStatus[] = ['attempted_delivery', 'delivery_failed', 'returned_to_sender'];
    if (!validAttemptStatuses.includes(status)) {
        return res.status(400).json({ message: `Invalid status for delivery attempt. Must be one of: ${validAttemptStatuses.join(', ')}.` });
    }

    try {
        const orderToUpdate: HydratedDocument<IOrder> | null = await Order.findById(id).exec();

        if (!orderToUpdate) {
            return res.status(404).json({ message: 'Order not found.' });
        }

        if (!orderToUpdate.tracking) {
            orderToUpdate.tracking = { updates: new mongoose.Types.DocumentArray([]) } as ITracking;
        } else if (!orderToUpdate.tracking.updates) {
            orderToUpdate.tracking.updates = new mongoose.Types.DocumentArray([]);
        }

        orderToUpdate.tracking.updates.push({
            status: status,
            message: message,
            location: location,
            timestamp: new Date(),
            deliveryProofImage: deliveryProofImage,
            notes: notes
        } as ITrackingUpdate);

        if (status === 'delivery_failed' || status === 'returned_to_sender') {
            orderToUpdate.orderStatus = 'returned'; // Or a more specific status if you have it
        } else if (status === 'attempted_delivery') {
            // Keep current order status (e.g., 'shipped' or 'out_for_delivery')
            // or set to a specific 'delivery_attempted' if you add that to OrderStatus
        }
        
        orderToUpdate.tracking.currentStatus = status;

        const updatedOrder: HydratedDocument<IOrder> = await orderToUpdate.save();

        res.status(200).json({
            message: `Delivery attempt for order ${id} marked as ${status}.`,
            order: updatedOrder
        });

    } catch (error: unknown) {
        console.error('Error marking delivery attempt:', error);
        if (error instanceof Error) {
            res.status(500).json({ error: error.message });
        } else {
            res.status(500).json({ error: 'An unknown error occurred.' });
        }
    }
});

// NEW ROUTE: @route   GET /api/admin/orders/delivery-agent-history/:agentId
// @desc    Get all orders assigned to a specific delivery agent
// @access  Private (Admin or Super Admin)
router.get('/admin/delivery-agent-history/:agentId', requireRole('admin'), async (req: Request, res: Response) => {
    const { agentId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(agentId)) {
        return res.status(400).json({ message: 'Invalid agent ID format.' });
    }

    try {
        const agentExists: HydratedDocument<IUser> | null = await User.findById(agentId).exec();
        if (!agentExists || !['employee', 'admin', 'superadmin'].includes(agentExists.role)) { // Assuming delivery agents are employees or higher
            return res.status(404).json({ message: 'Delivery agent not found or invalid role.' });
        }

        const agentOrders: HydratedDocument<IOrder>[] = await Order.find({ deliveryAgent: agentId })
            .populate('customer', 'name email phone')
            .populate('items.product', 'name price images')
            .sort({ createdAt: -1 }) // Newest orders first
            .exec();

        res.status(200).json({
            agent: {
                _id: agentExists._id,
                name: agentExists.name,
                email: agentExists.email,
                phone: agentExists.phone,
                role: agentExists.role
            },
            orders: agentOrders
        });

    } catch (error: unknown) {
        console.error('Error fetching delivery agent history:', error);
        if (error instanceof Error) {
            res.status(500).json({ error: error.message });
        } else {
            res.status(500).json({ error: 'An unknown error occurred.' });
        }
    }
});

export default router;