// D:\Building Materials\project\server\src\routes\returns.ts

import express from 'express';
import { Request, Response, NextFunction } from 'express';
// FIX: Removed .js from import path
import ReturnRequest from '../models/Return.js'; 
import Order from '../models/Order.js'; // Assuming your Order model import
import Product from '../models/Product.js'; // Assuming your Product model import
// Ensure these imports are correct based on your authMiddleware.ts
import { verifyToken, requireRole, customerAuthMiddleware, adminAuthMiddleware, isSellerOrAdmin } from '../middleware/authMiddleware.js'; 
import type { AuthenticatedRequest, IReturnRequest, IOrder, IProduct, IReturnItem, IReturnItemData } from '../types/custom.js'; // Added IReturnItemData
import mongoose from 'mongoose';

const router = express.Router();

// Helper to generate a unique return number (can be moved to a utility)
async function generateUniqueReturnNumber(): Promise<string> {
    const date = new Date();
    const year = date.getFullYear().toString().slice(-2);
    const month = (date.getMonth() + 1).toString().padStart(2, '0');
    const day = date.getDate().toString().padStart(2, '0');

    let isUnique = false;
    let counter = 0;
    let returnNum = '';

    while (!isUnique) {
        counter++;
        const paddedCount = (counter).toString().padStart(4, '0'); // Start from 0001
        returnNum = `RET-${year}${month}${day}-${paddedCount}`;
        const existingReturn = await ReturnRequest.findOne({ returnNumber: returnNum });
        if (!existingReturn) {
            isUnique = true;
        }
    }
    return returnNum;
}

/**
 * @route POST /api/returns/request
 * @description Customer requests a return for an order.
 * @access Private (Customer)
 */
// FIX: Type the handler function with generic Request, then cast inside
router.post('/request', verifyToken, customerAuthMiddleware, async (req: Request, res: Response, next: NextFunction) => {
    try {
        // FIX: Cast req to AuthenticatedRequest here, after middleware has run
        const authReq = req as AuthenticatedRequest; 
        const { orderId, items, notes } = authReq.body;
        const userId = authReq.user!._id; // User is guaranteed by verifyToken and customerAuthMiddleware

        if (!orderId || !items || !Array.isArray(items) || items.length === 0) {
            return res.status(400).json({ message: 'Order ID and at least one item are required for a return request.' });
        }

        // Populate order items to validate against products
        const order: IOrder | null = await Order.findById(orderId).populate('items.product').exec();

        if (!order || order.customer.toString() !== userId.toString()) {
            return res.status(404).json({ message: 'Order not found or you do not have permission to return this order.' });
        }

        // Validate items against the original order and calculate total refund amount
        let totalRefundAmount = 0;
        // FIX: Use IReturnItemData[] for the array of plain objects
        const returnItems: IReturnItemData[] = []; 

        for (const requestedItem of items) {
            const orderItem = order.items.find(
                (item: any) => item._id.toString() === requestedItem.orderItemId && item.product._id.toString() === requestedItem.productId
            );

            if (!orderItem) {
                return res.status(400).json({ message: `Item with ID ${requestedItem.orderItemId} not found in the original order or product mismatch.` });
            }
            if (requestedItem.quantity <= 0 || requestedItem.quantity > orderItem.quantity) {
                // FIX: Explicitly cast orderItem.product to IProduct to access its properties
                return res.status(400).json({ message: `Invalid quantity for item ${(orderItem.product as IProduct).name}.` });
            }

            const itemRefundAmount = requestedItem.quantity * orderItem.price;
            totalRefundAmount += itemRefundAmount;

            returnItems.push({
                // FIX: orderItem._id is now guaranteed to be ObjectId due to custom.d.ts change
                productId: orderItem.product._id,
                orderItemId: orderItem._id, // This is now mongoose.Types.ObjectId, no need for '!'
                quantity: requestedItem.quantity,
                priceAtReturn: orderItem.price,
                reason: requestedItem.reason,
                status: 'pending', // Initial status for each item
                refundAmount: itemRefundAmount,
                image: requestedItem.image, // Optional: if customer uploads images
                notes: requestedItem.notes,
            }); 
        }

        const newReturnRequest = new ReturnRequest({
            userId: userId,
            orderId: orderId,
            returnNumber: await generateUniqueReturnNumber(),
            items: returnItems, // Assign the array of plain objects
            totalRefundAmount: totalRefundAmount,
            notes: notes,
            returnRequestStatus: 'pending',
            refundStatus: 'created', // Initial refund status
        });

        // FIX: Explicitly cast the result of save() to unknown first, then to IReturnRequest
        const savedReturnRequest: IReturnRequest = await newReturnRequest.save() as unknown as IReturnRequest;

        // Optionally, update the original order status or add a note
        // Consider a more granular status like 'return_requested' if the order isn't fully returned yet
        // order.orderStatus = 'returned'; 
        // order.notes.admin = (order.notes.admin || '') + `\nReturn requested: ${savedReturnRequest.returnNumber}`;
        await order.save();


        res.status(201).json({
            message: 'Return request submitted successfully.',
            returnRequest: savedReturnRequest,
        });

    } catch (error) {
        console.error('Error submitting return request:', error);
        next(error);
    }
});

/**
 * @route GET /api/returns/my-returns
 * @description Get all return requests for the authenticated customer.
 * @access Private (Customer)
 */
// FIX: Type the handler function with generic Request, then cast inside
router.get('/my-returns', verifyToken, customerAuthMiddleware, async (req: Request, res: Response, next: NextFunction) => {
    try {
        // FIX: Cast req to AuthenticatedRequest here
        const authReq = req as AuthenticatedRequest; 
        const userId = authReq.user!._id;
        const returns = await ReturnRequest.find({ userId })
            .populate('orderId', 'orderNumber totalAmount') // Populate relevant order details
            .populate('items.productId', 'name images') // Populate product details for each item
            .sort({ requestDate: -1 })
            .exec();

        res.status(200).json(returns);
    } catch (error) {
        console.error('Error fetching customer returns:', error);
        next(error);
    }
});

/**
 * @route GET /api/returns/:id
 * @description Get a specific return request by ID.
 * @access Private (Customer, Admin, Seller for their orders)
 */
// FIX: Type the handler function with generic Request, then cast inside
router.get('/:id', verifyToken, async (req: Request, res: Response, next: NextFunction) => {
    try {
        // FIX: Cast req to AuthenticatedRequest here
        const authReq = req as AuthenticatedRequest; 
        const returnId = authReq.params.id;
        const userId = authReq.user!._id;
        const userRole = authReq.user!.role;

        // FIX: Explicitly cast the result of findById to unknown first, then to IReturnRequest
        const returnRequest: IReturnRequest | null = await ReturnRequest.findById(returnId)
            .populate('userId', 'name email')
            .populate('orderId', 'orderNumber customer')
            .populate('items.productId', 'name images')
            .exec() as unknown as IReturnRequest | null; // Cast here

        if (!returnRequest) {
            return res.status(404).json({ message: 'Return request not found.' });
        }

        // Authorization check
        const isOwner = returnRequest.userId._id.toString() === userId.toString();
        const isAdmin = userRole === 'admin' || userRole === 'superadmin';
        // For sellers, you might need to check if the products in the return belong to their store
        // This is a simplified check. A more robust solution might involve iterating through returnRequest.items
        // and checking each product's vendorId against the logged-in seller's ID.
        const isAuthorizedSeller = userRole === 'seller' && (await Product.exists({ _id: { $in: returnRequest.items.map(item => item.productId) }, vendorId: userId }));


        if (!isOwner && !isAdmin && !isAuthorizedSeller) {
            return res.status(403).json({ message: 'You do not have permission to view this return request.' });
        }

        res.status(200).json(returnRequest);

    } catch (error) {
        console.error('Error fetching return request by ID:', error);
        if (error instanceof mongoose.Error.CastError) {
            return res.status(400).json({ message: 'Invalid return request ID format.' });
        }
        next(error);
    }
});

/**
 * @route GET /api/returns/admin/all
 * @description Get all return requests (for admin/employee).
 * @access Private (Admin, Employee)
 */
// FIX: Type the handler function with generic Request, then cast inside
router.get('/admin/all', verifyToken, requireRole('employee'), async (req: Request, res: Response, next: NextFunction) => {
    try {
        // No need to cast req here if requireRole guarantees user and we don't use req.user directly
        const returns = await ReturnRequest.find()
            .populate('userId', 'name email')
            .populate('orderId', 'orderNumber totalAmount')
            .sort({ requestDate: -1 })
            .exec();

        res.status(200).json(returns);
    }
    catch (error) {
        console.error('Error fetching all return requests for admin:', error);
        next(error);
    }
});


/**
 * @route PUT /api/returns/admin/:id/status
 * @description Update the status of a return request (Admin/Employee).
 * @access Private (Admin, Employee)
 */
// FIX: Type the handler function with generic Request, then cast inside
router.put('/admin/:id/status', verifyToken, requireRole('employee'), async (req: Request, res: Response, next: NextFunction) => {
    try {
        // FIX: Cast req to AuthenticatedRequest here
        const authReq = req as AuthenticatedRequest; 
        const returnId = authReq.params.id;
        const { returnRequestStatus, refundStatus, resolutionNotes } = authReq.body;
        const processedBy = authReq.user!._id;

        // FIX: Explicitly cast the result of findById to unknown first, then to IReturnRequest
        const returnRequest: IReturnRequest | null = await ReturnRequest.findById(returnId) as unknown as IReturnRequest | null;

        if (!returnRequest) {
            return res.status(404).json({ message: 'Return request not found.' });
        }

        // Only allow status updates if the return is not already completed/refunded
        if (returnRequest.returnRequestStatus === 'completed' || returnRequest.returnRequestStatus === 'refunded') {
            return res.status(400).json({ message: 'Cannot update a completed or refunded return request.' });
        }

        if (returnRequestStatus) {
            returnRequest.returnRequestStatus = returnRequestStatus;
        }
        if (refundStatus) {
            returnRequest.refundStatus = refundStatus;
        }
        if (resolutionNotes) {
            returnRequest.resolutionNotes = resolutionNotes;
        }
        returnRequest.processedBy = processedBy;
        returnRequest.processedAt = new Date();

        const updatedReturnRequest = await returnRequest.save();

        res.status(200).json({
            message: 'Return request status updated successfully.',
            returnRequest: updatedReturnRequest,
        });

    } catch (error) {
        console.error('Error updating return request status:', error);
        if (error instanceof mongoose.Error.CastError) {
            return res.status(400).json({ message: 'Invalid return request ID format.' });
        }
        next(error);
    }
});

/**
 * @route PUT /api/returns/admin/:id/tracking
 * @description Update tracking information for a return request (Admin/Employee).
 * @access Private (Admin, Employee)
 */
// FIX: Type the handler function with generic Request, then cast inside
router.put('/admin/:id/tracking', verifyToken, requireRole('employee'), async (req: Request, res: Response, next: NextFunction) => {
    try {
        // FIX: Cast req to AuthenticatedRequest here
        const authReq = req as AuthenticatedRequest; 
        const returnId = authReq.params.id;
        const { trackingNumber, carrier, estimatedDelivery, updates } = authReq.body;

        // FIX: Explicitly cast the result of findById to unknown first, then to IReturnRequest
        const returnRequest: IReturnRequest | null = await ReturnRequest.findById(returnId) as unknown as IReturnRequest | null;

        if (!returnRequest) {
            return res.status(404).json({ message: 'Return request not found.' });
        }

        // FIX: Initialize tracking if it's undefined, then use non-null assertion
        if (!returnRequest.tracking) {
            returnRequest.tracking = { updates: [] } as any; // Initialize with basic structure
        }

        // FIX: Use non-null assertion for tracking property access
        if (trackingNumber) returnRequest.tracking!.trackingNumber = trackingNumber;
        if (carrier) returnRequest.tracking!.carrier = carrier;
        if (estimatedDelivery) returnRequest.tracking!.estimatedDelivery = estimatedDelivery;
        if (updates && Array.isArray(updates)) {
            updates.forEach(update => returnRequest.tracking!.updates.push(update)); // Non-null assertion
        }

        const updatedReturnRequest = await returnRequest.save();

        res.status(200).json({
            message: 'Return tracking updated successfully.',
            returnRequest: updatedReturnRequest,
        });

    } catch (error) {
        console.error('Error updating return tracking:', error);
        if (error instanceof mongoose.Error.CastError) {
            return res.status(400).json({ message: 'Invalid return request ID format.' });
        }
        next(error);
    }
});

export default router;