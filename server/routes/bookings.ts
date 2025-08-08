import express, { Request, Response } from 'express';
import mongoose from 'mongoose'; // Import mongoose for ObjectId.isValid

// --- START CORRECTIONS: Add .js extensions to relative imports and import interfaces ---
import Booking, { IBooking } from '../models/Booking.js'; // Corrected: Ensure IBooking is a named export
import Provider, { IProvider } from '../models/Provider.js'; // Corrected: Ensure IProvider is a named export
import { io } from '../index.js'; // Corrected: Ensure 'io' is exported from index.js
// Assuming these are also needed for related data in Booking/Provider models' interfaces
import { IAddress, IUser } from '../types/custom.js'; 
import { IService } from '../models/Service.js'; // Corrected: Ensure IService is a named export
// --- END CORRECTIONS ---

const router = express.Router();

// Define interfaces for request bodies to provide strong typing
interface CreateBookingRequestBody {
  customerId: string; // Will be Mongoose ObjectId
  serviceId: string; // Will be Mongoose ObjectId
  bookingDate: Date; // Assuming date object or string parsable to date
  bookingTime: string; // Assuming time string like "09:00 AM"
  address: { // Assuming a detailed address structure
    addressLine1: string;
    addressLine2?: string;
    city: string;
    state: string;
    postalCode: string;
    country: string;
    coordinates: {
      lat: number;
      lng: number;
    };
  };
  pricing: {
    totalPrice: number;
  };
  notes?: string;
}

interface AcceptBookingRequestBody {
  providerId: string; // Will be Mongoose ObjectId
}

interface UpdateBookingStatusRequestBody {
  status: 'pending' | 'accepted' | 'started' | 'completed' | 'cancelled'; // Must match BookingSchema enum
}

// @route  POST /api/bookings
// @desc   Create booking
// @access Public (or add customerAuthMiddleware if applicable)
router.post('/', async (req: Request<{}, {}, CreateBookingRequestBody>, res: Response) => {
  try {
    const { customerId, serviceId, address, bookingDate, bookingTime, pricing, notes } = req.body;

    // Basic validation
    if (!customerId || !serviceId || !bookingDate || !bookingTime || !address || !address.coordinates || !pricing || pricing.totalPrice === undefined) {
      return res.status(400).json({ message: 'Missing required booking details.' });
    }
    if (!mongoose.Types.ObjectId.isValid(customerId) || !mongoose.Types.ObjectId.isValid(serviceId)) {
        return res.status(400).json({ message: 'Invalid Customer ID or Service ID format.' });
    }

    const booking = new Booking({
      customerId,
      serviceId,
      bookingDate,
      bookingTime,
      pricing,
      notes,
      address: { // Ensure this matches your IAddress structure
        addressLine1: address.addressLine1,
        addressLine2: address.addressLine2,
        city: address.city,
        state: address.state,
        postalCode: address.postalCode,
        country: address.country,
        coordinates: address.coordinates
      },
      location: { // GeoJSON Point for geospatial queries
        type: 'Point',
        coordinates: [address.coordinates.lng, address.coordinates.lat] // [longitude, latitude]
      }
    });
    await booking.save();

    // --- START CORRECTION for TS2339: Property 'execPopulate' does not exist ---
    // For Mongoose 6+, .populate() on a document instance is awaited directly.
    // It returns the populated document. No need for .execPopulate().
    const populatedBooking: IBooking = await booking.populate([
      { path: 'customerId', select: 'name email phone' },
      { path: 'serviceId', select: 'name description category' }
    ]); // Removed .execPopulate() and direct cast
    // --- END CORRECTION ---

    // Find nearby providers
    const nearbyProviders: IProvider[] = await Provider.find({
      location: {
        $near: {
          $geometry: {
            type: 'Point',
            coordinates: [address.coordinates.lng, address.coordinates.lat]
          },
          $maxDistance: 10000 // 10km radius
        }
      },
      services: new mongoose.Types.ObjectId(serviceId), // Query by ObjectId
      isAvailable: true
    }).populate('userId').exec();

    // Send notification to nearby providers
    nearbyProviders.forEach(provider => {
      io.to(`provider-${provider._id.toString()}`).emit('new-booking-notification', {
        booking: populatedBooking.toObject(),
        distance: 'nearby'
      });
    });

    res.status(201).json(populatedBooking);
  } catch (error: unknown) {
    console.error('Create booking error:', error);
    if (error instanceof Error) {
      res.status(500).json({ message: 'Server error', error: error.message });
    } else {
      res.status(500).json({ message: 'Server error', error: 'An unknown error occurred.' });
    }
  }
});

// @route  GET /api/bookings/customer/:customerId
// @desc   Get bookings by customer
// @access Public (or add customerAuthMiddleware)
router.get('/customer/:customerId', async (req: Request<{ customerId: string }>, res: Response) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.customerId)) {
        return res.status(400).json({ message: 'Invalid customer ID format.' });
    }

    const bookings: IBooking[] = await Booking.find({ customerId: req.params.customerId })
      .populate(['serviceId', 'providerId'])
      .sort({ createdAt: -1 })
      .exec();
    res.json(bookings);
  } catch (error: unknown) {
    console.error('Error fetching bookings by customer:', error);
    if (error instanceof Error) {
      res.status(500).json({ message: 'Server error', error: error.message });
    } else {
      res.status(500).json({ message: 'Server error', error: 'An unknown error occurred.' });
    }
  }
});

// @route  GET /api/bookings/provider/:providerId
// @desc   Get bookings by provider
// @access Public (or add providerAuthMiddleware)
router.get('/provider/:providerId', async (req: Request<{ providerId: string }>, res: Response) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.providerId)) {
        return res.status(400).json({ message: 'Invalid provider ID format.' });
    }

    const bookings: IBooking[] = await Booking.find({ providerId: req.params.providerId })
      .populate(['customerId', 'serviceId'])
      .sort({ createdAt: -1 })
      .exec();
    res.json(bookings);
  } catch (error: unknown) {
    console.error('Error fetching bookings by provider:', error);
    if (error instanceof Error) {
      res.status(500).json({ message: 'Server error', error: error.message });
    } else {
      res.status(500).json({ message: 'Server error', error: 'An unknown error occurred.' });
    }
  }
});

// @route  PUT /api/bookings/:id/accept
// @desc   Accept booking (provider)
// @access Public (or add providerAuthMiddleware)
router.put('/:id/accept', async (req: Request<{ id: string }, {}, AcceptBookingRequestBody>, res: Response) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
        return res.status(400).json({ message: 'Invalid booking ID format.' });
    }

    const { providerId } = req.body;
    if (!providerId || !mongoose.Types.ObjectId.isValid(providerId)) {
        return res.status(400).json({ message: 'Valid provider ID is required to accept booking.' });
    }

    const booking: IBooking | null = await Booking.findByIdAndUpdate(
      req.params.id,
      {
        providerId,
        status: 'accepted'
      },
      { new: true }
    ).populate(['customerId', 'serviceId', 'providerId']).exec();

    if (!booking) {
      return res.status(404).json({ message: 'Booking not found' });
    }

    io.emit('booking-accepted', booking.toObject());

    res.json(booking);
  } catch (error: unknown) {
    console.error('Error accepting booking:', error);
    if (error instanceof Error) {
      res.status(500).json({ message: 'Server error', error: error.message });
    } else {
      res.status(500).json({ message: 'Server error', error: 'An unknown error occurred.' });
    }
  }
});

// @route  PUT /api/bookings/:id/status
// @desc   Update booking status
// @access Public (or add appropriate middleware)
router.put('/:id/status', async (req: Request<{ id: string }, {}, UpdateBookingStatusRequestBody>, res: Response) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
        return res.status(400).json({ message: 'Invalid booking ID format.' });
    }

    const { status } = req.body;
    const validStatuses: UpdateBookingStatusRequestBody['status'][] = ['pending', 'accepted', 'started', 'completed', 'cancelled'];
    if (!status || !validStatuses.includes(status)) {
        return res.status(400).json({ message: `Invalid status provided. Must be one of: ${validStatuses.join(', ')}.` });
    }


    const booking: IBooking | null = await Booking.findByIdAndUpdate(
      req.params.id,
      { status },
      { new: true }
    ).populate(['customerId', 'serviceId', 'providerId']).exec();

    if (!booking) {
      return res.status(404).json({ message: 'Booking not found' });
    }

    // Update provider stats if completed
    if (status === 'completed') {
      if (booking.providerId && booking.pricing) { // Ensure providerId and pricing are present
        // Ensure providerId is a populated document or cast it
        const providerId = typeof booking.providerId === 'string' ? new mongoose.Types.ObjectId(booking.providerId) : booking.providerId;
        await Provider.findByIdAndUpdate(providerId, {
          $inc: {
            completedJobs: 1,
            'earnings.total': booking.pricing.totalPrice,
            'earnings.thisMonth': booking.pricing.totalPrice
          }
        }).exec();
      } else {
        console.warn(`Booking ${booking._id} completed, but providerId or pricing info is missing. Cannot update provider stats.`);
      }
    }

    res.json(booking);
  } catch (error: unknown) {
    console.error('Error updating booking status:', error);
    if (error instanceof Error) {
      res.status(500).json({ message: 'Server error', error: error.message });
    } else {
      res.status(500).json({ message: 'Server error', error: 'An unknown error occurred.' });
    }
  }
});

// @route  GET /api/bookings (Admin) - NOTE: This conflicts with the first GET /
// @desc   Get all bookings (admin)
// @access Private (Admin only - typically via adminAuthMiddleware)
router.get('/admin-all', async (req: Request, res: Response) => {
  try {
    const bookings: IBooking[] = await Booking.find()
      .populate(['customerId', 'serviceId', 'providerId'])
      .sort({ createdAt: -1 })
      .exec();
    res.json(bookings);
  } catch (error: unknown) {
    console.error('Error fetching all bookings (admin):', error);
    if (error instanceof Error) {
      res.status(500).json({ message: 'Server error', error: error.message });
    } else {
      res.status(500).json({ message: 'Server error', error: 'An unknown error occurred.' });
    }
  }
});

export default router;