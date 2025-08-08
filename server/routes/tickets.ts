// D:\Building Materials\project\server\src\routes\tickets.ts

import express from 'express';
import { Request, Response, NextFunction } from 'express';
import Ticket from '../models/Ticket.js'; // Assuming this path
import User from '../models/User.js'; // To populate assignedTo/userId
import { verifyToken, requireRole, customerAuthMiddleware } from '../middleware/authMiddleware.js';
import type { AuthenticatedRequest, ITicket, ITicketComment, TicketStatus, TicketPriority } from '../types/custom.js';
import mongoose from 'mongoose';

const router = express.Router();

/**
 * @route POST /api/tickets/submit
 * @description Submit a new support ticket (accessible by any authenticated user).
 * @access Private (Authenticated User)
 */
router.post('/submit', verifyToken, async (req: Request, res: Response, next: NextFunction) => {
    try {
        const authReq = req as AuthenticatedRequest;
        const { subject, message, category, priority = 'medium' } = authReq.body;
        const userId = authReq.user!._id;

        if (!subject || !message) {
            return res.status(400).json({ message: 'Subject and message are required to submit a ticket.' });
        }

        const newTicket = new Ticket({
            userId: userId,
            subject,
            message,
            category,
            priority: priority as TicketPriority,
            status: 'open', // New tickets are always 'open'
        });

        const savedTicket: ITicket = await newTicket.save() as unknown as ITicket;

        res.status(201).json({
            message: 'Ticket submitted successfully. We will get back to you shortly.',
            ticket: savedTicket,
        });

    } catch (error) {
        console.error('Error submitting ticket:', error);
        next(error);
    }
});

/**
 * @route GET /api/admin/tickets
 * @description Get all support tickets (for admin/employee panel).
 * @access Private (Employee or higher)
 * @queryParam status: filter by ticket status
 * @queryParam assignedTo: filter by assigned employee ID
 * @queryParam category: filter by category
 */
router.get('/', verifyToken, requireRole('employee'), async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { status, assignedTo, category } = req.query;
        const query: any = {};

        if (status && typeof status === 'string') {
            query.status = status;
        }
        if (assignedTo && typeof assignedTo === 'string' && mongoose.Types.ObjectId.isValid(assignedTo)) {
            query.assignedTo = assignedTo;
        }
        if (category && typeof category === 'string') {
            query.category = category;
        }

        const tickets = await Ticket.find(query)
            .populate('userId', 'name email phone') // Populate submitter info
            .populate('assignedTo', 'name email') // Populate assigned employee info
            .sort({ createdAt: -1 })
            .exec();

        res.status(200).json(tickets);
    } catch (error) {
        console.error('Error fetching tickets for admin panel:', error);
        next(error);
    }
});

/**
 * @route GET /api/admin/tickets/:id
 * @description Get a specific support ticket by ID.
 * @access Private (Employee or higher)
 */
router.get('/:id', verifyToken, requireRole('employee'), async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { id } = req.params;

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({ message: 'Invalid ticket ID format.' });
        }

        const ticket: ITicket | null = await Ticket.findById(id)
            .populate('userId', 'name email phone')
            .populate('assignedTo', 'name email')
            .populate('comments.commentedBy', 'name email') // Populate who commented
            .exec() as unknown as ITicket | null;

        if (!ticket) {
            return res.status(404).json({ message: 'Ticket not found.' });
        }

        res.status(200).json(ticket);
    } catch (error) {
        console.error('Error fetching ticket by ID:', error);
        if (error instanceof mongoose.Error.CastError) {
            return res.status(400).json({ message: 'Invalid ticket ID format.' });
        }
        next(error);
    }
});

/**
 * @route PATCH /api/admin/tickets/:id/status
 * @description Update the status of a support ticket.
 * @access Private (Employee or higher)
 */
router.patch('/:id/status', verifyToken, requireRole('employee'), async (req: Request, res: Response, next: NextFunction) => {
    try {
        const authReq = req as AuthenticatedRequest;
        const { id } = req.params;
        const { status } = authReq.body;
        const processedBy = authReq.user!._id;

        const validStatuses: TicketStatus[] = ['open', 'in_progress', 'resolved', 'closed', 'reopened'];
        if (!status || !validStatuses.includes(status as TicketStatus)) {
            return res.status(400).json({ message: `Invalid status provided. Must be one of: ${validStatuses.join(', ')}.` });
        }

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({ message: 'Invalid ticket ID format.' });
        }

        const ticket: ITicket | null = await Ticket.findById(id) as unknown as ITicket | null;

        if (!ticket) {
            return res.status(404).json({ message: 'Ticket not found.' });
        }

        ticket.status = status as TicketStatus;
        if (status === 'resolved') {
            ticket.resolvedAt = new Date();
        } else if (status === 'closed') {
            ticket.closedAt = new Date();
        } else if (status === 'reopened') {
            ticket.resolvedAt = undefined; // Clear resolved/closed date if reopened
            ticket.closedAt = undefined;
        }

        const updatedTicket = await ticket.save();

        res.status(200).json({
            message: `Ticket ${ticket.ticketNumber} status updated to ${status}.`,
            ticket: updatedTicket,
        });

    } catch (error) {
        console.error('Error updating ticket status:', error);
        next(error);
    }
});

/**
 * @route PATCH /api/admin/tickets/:id/assign
 * @description Assign a ticket to an employee.
 * @access Private (Admin or higher)
 */
router.patch('/:id/assign', verifyToken, requireRole('admin'), async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { id } = req.params;
        const { assignedTo } = req.body; // Expecting assignedTo to be a user ID

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({ message: 'Invalid ticket ID format.' });
        }
        if (assignedTo && !mongoose.Types.ObjectId.isValid(assignedTo)) {
            return res.status(400).json({ message: 'Invalid assignedTo user ID format.' });
        }

        const ticket: ITicket | null = await Ticket.findById(id) as unknown as ITicket | null;

        if (!ticket) {
            return res.status(404).json({ message: 'Ticket not found.' });
        }

        // Verify if assignedTo user is an employee or admin
        if (assignedTo) {
            const assignee = await User.findById(assignedTo).select('role').exec();
            if (!assignee || (assignee.role !== 'employee' && assignee.role !== 'admin' && assignee.role !== 'superadmin')) {
                return res.status(400).json({ message: 'Assigned user must be an employee or administrator.' });
            }
        }

        ticket.assignedTo = assignedTo || undefined; // Allow unassigning by passing null/empty string
        await ticket.save();

        res.status(200).json({
            message: assignedTo ? `Ticket ${ticket.ticketNumber} assigned.` : `Ticket ${ticket.ticketNumber} unassigned.`,
            ticket: ticket,
        });

    } catch (error) {
        console.error('Error assigning ticket:', error);
        next(error);
    }
});

/**
 * @route POST /api/admin/tickets/:id/comment
 * @description Add a comment/internal note to a ticket.
 * @access Private (Employee or higher)
 */
router.post('/:id/comment', verifyToken, requireRole('employee'), async (req: Request, res: Response, next: NextFunction) => {
    try {
        const authReq = req as AuthenticatedRequest;
        const { id } = req.params;
        const { comment } = authReq.body;
        const commentedBy = authReq.user!._id;

        if (!comment) {
            return res.status(400).json({ message: 'Comment text is required.' });
        }

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({ message: 'Invalid ticket ID format.' });
        }

        const ticket: ITicket | null = await Ticket.findById(id) as unknown as ITicket | null;

        if (!ticket) {
            return res.status(404).json({ message: 'Ticket not found.' });
        }

        const newComment: ITicketComment = {
            comment,
            commentedBy,
            commentedAt: new Date(),
        } as ITicketComment; // Cast to ITicketComment

        ticket.comments.push(newComment);
        await ticket.save();

        res.status(201).json({
            message: 'Comment added successfully.',
            ticket: ticket,
        });

    } catch (error) {
        console.error('Error adding comment to ticket:', error);
        next(error);
    }
});

export default router;