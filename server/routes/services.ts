import express, { Request, Response, NextFunction, RequestHandler } from 'express'; // Import RequestHandler
import mongoose from 'mongoose'; // Import mongoose for ObjectId.isValid
// --- START CORRECTION for TS2835: Add .js extension and import IService ---
import Service, { IService } from '../models/Service.js'; // Added .js, import IService
// --- CRITICAL FIX: Import AuthenticatedRequest (if needed for authenticated routes) ---
// import { AuthenticatedRequest } from '../types/custom-express.d.js'; // Uncomment if you add auth middleware to these routes
// --- END CORRECTION ---

const router = express.Router();

// Define interface for Get All Services query parameters
interface GetAllServicesQuery {
    category?: string; // Should be a string matching the enum, not ObjectId
    search?: string;
}

// Define interface for Create/Update Service request body
interface ServiceRequestBody {
    name: string;
    description?: string;
    price: number;
    category: 'Home Repair' | 'Cleaning' | 'Appliance' | 'Beauty' | 'Wellness' | 'Pest Control'; // FIX: Category is string enum
    isActive?: boolean;
    // Add other fields relevant to your Service model
}

// @route GET /api/services
// @desc Get all services
// @access Public (or add authentication middleware)
router.get('/', async (req: Request<{}, {}, {}, GetAllServicesQuery>, res: Response) => {
    try {
        const { category, search } = req.query;
        const query: mongoose.FilterQuery<IService> = { isActive: true };

        if (category) {
            // FIX: Category is a string enum, not an ObjectId reference
            query.category = category; // Assign directly as string
        }

        if (search) {
            query.$or = [
                { name: { $regex: search, $options: 'i' } },
                { description: { $regex: search, $options: 'i' } }
            ];
        }

        const services: IService[] = await Service.find(query).sort({ createdAt: -1 }).exec();
        res.json(services);
    } catch (error: unknown) {
        console.error('Error fetching all services:', error);
        if (error instanceof Error) {
            res.status(500).json({ message: 'Server error', error: error.message });
        } else {
            res.status(500).json({ message: 'Server error', error: 'An unknown error occurred.' });
        }
    }
});

// @route GET /api/services/:id
// @desc Get service by ID
// @access Public
router.get('/:id', async (req: Request<{ id: string }>, res: Response) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(400).json({ message: 'Invalid Service ID format.' });
        }
        const service: IService | null = await Service.findById(req.params.id).exec();
        if (!service) {
            return res.status(404).json({ message: 'Service not found' });
        }
        res.json(service);
    } catch (error: unknown) {
        console.error('Error fetching service by ID:', error);
        if (error instanceof Error) {
            res.status(500).json({ message: 'Server error', error: error.message });
        } else {
            res.status(500).json({ message: 'Server error', error: 'An unknown error occurred.' });
        }
    }
});

// @route POST /api/services
// @desc Create service (admin only)
// @access Private (assuming adminAuthMiddleware is applied upstream)
router.post('/', async (req: Request<{}, {}, ServiceRequestBody>, res: Response) => {
    try {
        const { name, description, price, category, isActive } = req.body;
        if (!name || !price || !category) {
            return res.status(400).json({ message: 'Name, price, and category are required.' });
        }
        // FIX: No need to check ObjectId.isValid for category as it's a string enum
        // Also, validate if category is one of the allowed enum values
        const validCategories: ServiceRequestBody['category'][] = ['Home Repair', 'Cleaning', 'Appliance', 'Beauty', 'Wellness', 'Pest Control'];
        if (!validCategories.includes(category)) {
            return res.status(400).json({ message: `Invalid category provided. Must be one of: ${validCategories.join(', ')}.` });
        }

        const service = new Service({
            name,
            description,
            price,
            category: category, // FIX: Assign directly as string
            isActive: isActive ?? true
        });
        const savedService: IService = await service.save();
        res.status(201).json(savedService);
    } catch (error: unknown) {
        console.error('Error creating service:', error);
        if (error instanceof Error) {
            res.status(500).json({ message: 'Server error', error: error.message });
        } else {
            res.status(500).json({ message: 'Server error', error: 'An unknown error occurred.' });
        }
    }
});

// @route PUT /api/services/:id
// @desc Update service (admin only)
// @access Private (assuming adminAuthMiddleware is applied upstream)
router.put('/:id', async (req: Request<{ id: string }, {}, ServiceRequestBody>, res: Response) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(400).json({ message: 'Invalid Service ID format.' });
        }
        const { name, description, price, category, isActive } = req.body;

        const updateFields: Partial<IService> = {};
        if (name) updateFields.name = name;
        if (description) updateFields.description = description;
        if (price !== undefined) updateFields.price = price;
        if (category) {
            // FIX: No need to check ObjectId.isValid for category as it's a string enum
            const validCategories: ServiceRequestBody['category'][] = ['Home Repair', 'Cleaning', 'Appliance', 'Beauty', 'Wellness', 'Pest Control'];
            if (!validCategories.includes(category)) {
                return res.status(400).json({ message: `Invalid category provided. Must be one of: ${validCategories.join(', ')}.` });
            }
            updateFields.category = category; // FIX: Assign directly as string
        }
        if (isActive !== undefined) updateFields.isActive = isActive;


        const service: IService | null = await Service.findByIdAndUpdate(
            req.params.id,
            updateFields,
            { new: true, runValidators: true }
        ).exec();

        if (!service) {
            return res.status(404).json({ message: 'Service not found' });
        }
        res.json(service);
    } catch (error: unknown) {
        console.error('Error updating service:', error);
        if (error instanceof Error) {
            res.status(500).json({ message: 'Server error', error: error.message });
        } else {
            res.status(500).json({ message: 'Server error', error: 'An unknown error occurred.' });
        }
    }
});

// @route DELETE /api/services/:id
// @desc Delete service (admin only)
// @access Private (assuming adminAuthMiddleware is applied upstream)
router.delete('/:id', async (req: Request<{ id: string }>, res: Response) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(400).json({ message: 'Invalid Service ID format.' });
        }
        const service: IService | null = await Service.findByIdAndDelete(req.params.id).exec();
        if (!service) {
            return res.status(404).json({ message: 'Service not found' });
        }
        res.json({ message: 'Service deleted successfully' });
    } catch (error: unknown) {
        console.error('Error deleting service:', error);
        if (error instanceof Error) {
            res.status(500).json({ message: 'Server error', error: error.message });
        } else {
            res.status(500).json({ message: 'Server error', error: 'An unknown error occurred.' });
        }
    }
});

export default router;