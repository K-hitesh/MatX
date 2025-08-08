// D:\Building Materials\project\server\routes\analyticsRoutes.ts

import express from 'express';
import type { Request, Response } from 'express';
import mongoose from 'mongoose';

// Import necessary models for aggregation (using relative paths)
import User from '../models/User.js'; 
import Product from '../models/Product.js'; 
import Order from '../models/Order.js'; 
import Payment from '../models/Payment.js'; 

// Import types from custom.d.ts (using relative path)
import type { OrderStatus, PaymentStatus, UserRole, UserStatus, IOrder, IPayment, IProduct, IUser, AnalyticsSummary, MonthlySalesData, UsersByRoleData, TopProductData } from '../types/custom.js';

// Import auth middleware (using relative path)
import { requireRole } from '../middleware/authMiddleware.js'; 

const router = express.Router();

// --- Admin-Specific Analytics Routes ---

// @route   GET /api/admin/analytics/summary
// @desc    Get a high-level summary of key platform metrics for the dashboard overview
// @access  Private (Employee or higher)
router.get('/summary', requireRole('employee'), async (req: Request, res: Response) => {
    try {
        const totalUsers = await User.countDocuments({});
        const totalProducts = await Product.countDocuments({});
        const totalOrders = await Order.countDocuments({});
        
        const pendingSellers = await User.countDocuments({ 
            $or: [{ role: 'seller' }, { role: 'provider' }], 
            status: 'pending' as UserStatus 
        });
        
        const pendingProducts = await Product.countDocuments({ isActive: false }); 

        const totalRevenueResult = await Payment.aggregate([
            { $match: { status: 'captured' as PaymentStatus } }, 
            { $group: { _id: null, total: { $sum: '$amount' } } }
        ]).exec();
        const totalRevenue = totalRevenueResult.length > 0 ? totalRevenueResult[0].total : 0;

        const summary: AnalyticsSummary = {
            totalUsers,
            totalProducts,
            totalOrders,
            pendingSellers,
            pendingProducts,
            totalRevenue 
        };

        res.status(200).json(summary);

    } catch (error: unknown) {
        console.error('Error fetching analytics summary:', error);
        if (error instanceof Error) {
            res.status(500).json({ message: 'Failed to fetch analytics summary.', error: error.message });
        } else {
            res.status(500).json({ message: 'Failed to fetch analytics summary. An unknown error occurred.' });
        }
    }
});

// @route   GET /api/admin/analytics/sales-by-month
// @desc    Get monthly sales and order counts for a given year
// @access  Private (Admin or higher)
router.get('/sales-by-month', requireRole('admin'), async (req: Request, res: Response) => {
    const year = parseInt(req.query.year as string) || new Date().getFullYear(); 

    try {
        const monthlySales = await Order.aggregate([
            {
                $match: {
                    orderStatus: { $in: ['delivered', 'shipped', 'processing'] as OrderStatus[] }, 
                    createdAt: { 
                        $gte: new Date(`${year}-01-01T00:00:00.000Z`),
                        $lte: new Date(`${year}-12-31T23:59:59.999Z`)
                    }
                }
            },
            {
                $group: {
                    _id: { month: { $month: '$createdAt' } }, 
                    totalSales: { $sum: '$totalAmount' }, 
                    totalOrders: { $sum: 1 } 
                }
            },
            {
                $project: { 
                    _id: 0, 
                    month: '$_id.month',
                    totalSales: 1,
                    totalOrders: 1
                }
            },
            { $sort: { month: 1 } } 
        ]).exec();

        const fullYearSales: MonthlySalesData[] = Array.from({ length: 12 }, (_, i) => { 
            const monthData = (monthlySales as Array<{ month: number; totalSales: number; totalOrders: number; }>)
                             .find(data => data.month === i + 1);
            return {
                month: i + 1, 
                totalSales: monthData ? monthData.totalSales : 0,
                totalOrders: monthData ? monthData.totalOrders : 0,
            };
        });

        res.status(200).json(fullYearSales);

    } catch (error: unknown) {
        console.error('Error fetching monthly sales:', error);
        if (error instanceof Error) {
            res.status(500).json({ message: 'Failed to fetch monthly sales data.', error: error.message });
        } else {
            res.status(500).json({ message: 'Failed to fetch monthly sales data. An unknown error occurred.' });
        }
    }
});

// @route   GET /api/admin/analytics/users-by-role
// @desc    Get user count by role
// @access  Private (Admin or higher)
router.get('/users-by-role', requireRole('admin'), async (req: Request, res: Response) => {
    try {
        const usersByRole: UsersByRoleData[] = await User.aggregate([ 
            { $group: { _id: '$role', count: { $sum: 1 } } }, 
            { $sort: { _id: 1 } } 
        ]).exec();

        res.status(200).json(usersByRole);

    } catch (error: unknown) {
        console.error('Error fetching users by role:', error);
        if (error instanceof Error) {
            res.status(500).json({ message: 'Failed to fetch users by role data.', error: error.message });
        } else {
            res.status(500).json({ message: 'Failed to fetch users by role data. An unknown error occurred.' });
        }
    }
});

// @route   GET /api/admin/analytics/top-products
// @desc    Get top 5 selling products by quantity or revenue
// @access  Private (Admin or higher)
router.get('/top-products', requireRole('admin'), async (req: Request, res: Response) => {
    try {
        const topProducts: TopProductData[] = await Order.aggregate([ 
            { $match: { orderStatus: { $in: ['delivered', 'shipped'] as OrderStatus[] } } }, 
            { $unwind: '$items' }, 
            {
                $group: {
                    _id: '$items.product', 
                    totalSold: { $sum: '$items.quantity' }, 
                    totalRevenue: { $sum: { $multiply: ['$items.quantity', '$items.priceAtTimeOfAddition'] } } 
                }
            },
            { $sort: { totalSold: -1 } }, 
            { $limit: 5 }, 
            { 
                $lookup: {
                    from: 'products', 
                    localField: '_id', 
                    foreignField: '_id', 
                    as: 'productInfo' 
                }
            },
            { $unwind: '$productInfo' }, 
            { 
                $project: {
                    _id: 0, 
                    productId: '$_id', 
                    name: '$productInfo.name',
                    image: { $arrayElemAt: ['$productInfo.images.url', 0] }, 
                    totalSold: 1, 
                    totalRevenue: 1 
                }
            }
        ]).exec();

        res.status(200).json(topProducts);

    } catch (error: unknown) {
        console.error('Error fetching top products:', error);
        if (error instanceof Error) {
            res.status(500).json({ message: 'Failed to fetch top products data.', error: error.message });
        } else {
            res.status(500).json({ message: 'Failed to fetch top products data. An unknown error occurred.' });
        }
    }
});

// @route   GET /api/admin/analytics/hourly-activity
// @desc    Get hourly user activity/orders for the last 24 hours (conceptual)
// @access  Private (Admin or higher)
router.get('/hourly-activity', requireRole('admin'), async (req: Request, res: Response) => {
    const last24HoursActivity = Array.from({ length: 24 }, (_, i) => {
        const hour = (new Date().getHours() + i + 1) % 24; 
        return {
            hour: hour,
            newUsers: Math.floor(Math.random() * 10), 
            newOrders: Math.floor(Math.random() * 5) 
        };
    });
    res.status(200).json(last24HoursActivity);
});

// @route   GET /api/admin/analytics/audit-logs
// @desc    Get recent admin audit logs (conceptual or from a dedicated model)
// @access  Private (Super Admin only)
router.get('/audit-logs', requireRole('superadmin'), async (req: Request, res: Response) => {
    const mockAuditLogs = [
        { id: 'log1', user: 'admin@example.com', action: 'Approved Product: XYZ', timestamp: new Date(Date.now() - 3600000).toISOString() },
        { id: 'log2', user: 'superadmin@example.com', action: 'Changed User Role: Jane Doe to Admin', timestamp: new Date(Date.now() - 7200000).toISOString() }
    ];
    res.status(200).json(mockAuditLogs);
});

export default router;