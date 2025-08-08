// D:\Building Materials\project\server\models\Booking.ts

import mongoose, { Document, Schema, Types, PopulatedDoc } from 'mongoose'; // Import PopulatedDoc
import { IUser, IAddress } from '../types/custom.js';
import { IService } from './Service.js'; // Import IService
import { IProvider } from './Provider.js'; // Import IProvider

// --- START INTERFACE DEFINITIONS ---

// Define interface for embedded Address
export interface IBookingAddress { // Renamed from IAddress to avoid conflict if IAddress is from User.js
    street: string;
    city: string;
    state: string;
    zipCode: string;
    country: string;
    addressLine1?: string; // Add if used in schema or code
    addressLine2?: string; // Add if used in schema or code
    postalCode?: string; // Add if used in schema or code
    coordinates?: { // Optional coordinates for GeoJSON Point
        lat?: number;
        lng?: number;
    };
}

// Define interface for Pricing subdocument
export interface IBookingPricing {
    basePrice: number;
    dynamicMultiplier: number;
    discount: number;
    totalPrice: number; // This is used in routes/bookings.ts
}

// Main Booking Document Interface
export interface IBooking extends Document {
  _id: Types.ObjectId;
  customerId: PopulatedDoc<IUser, Types.ObjectId>; // Use PopulatedDoc for customer reference
  providerId?: PopulatedDoc<IProvider, Types.ObjectId>; // Optional, use PopulatedDoc for provider reference
  serviceId: PopulatedDoc<IService, Types.ObjectId>; // Use PopulatedDoc for service reference
  scheduledDate: Date;
  scheduledTime: string;
  address: IBookingAddress; // Use the defined IBookingAddress interface
  status: 'pending' | 'accepted' | 'in-progress' | 'completed' | 'cancelled'; // Union type for enum
  pricing: IBookingPricing; // Use the defined IBookingPricing interface
  paymentMethod: 'cash' | 'card' | 'upi' | 'wallet'; // Union type for enum
  paymentStatus: 'pending' | 'paid' | 'refunded'; // Union type for enum
  notes?: string; // Optional
  rating?: number; // Optional
  review?: string; // Optional
  estimatedDuration: number;
  actualDuration?: number; // Optional
  createdAt: Date; // Added by timestamps: true
  updatedAt: Date; // Added by timestamps: true

  // For geospatial queries, if you have a separate 'location' field in schema
  location?: {
    type: 'Point';
    coordinates: [number, number]; // [longitude, latitude]
  };
}

// --- END INTERFACE DEFINITIONS ---

const bookingSchema = new mongoose.Schema<IBooking>({ // Apply IBooking interface to schema
  customerId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  providerId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Provider'
  },
  serviceId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Service',
    required: true
  },
  scheduledDate: {
    type: Date,
    required: true
  },
  scheduledTime: {
    type: String,
    required: true
  },
  address: { // Embedded subdocument
    street: {
      type: String,
      required: true
    },
    city: {
      type: String,
      required: true
    },
    state: {
      type: String,
      required: true
    },
    zipCode: {
      type: String,
      required: true
    },
    coordinates: { // GeoJSON Point for address
      type: { type: String, enum: ['Point'], default: 'Point' },
      coordinates: { type: [Number], required: true }
    }
  },
  // If you have a separate 'location' field for geospatial indexing, define it here
  location: {
    type: { type: String, enum: ['Point'], default: 'Point' },
    coordinates: { type: [Number], required: true }
  },
  status: {
    type: String,
    enum: ['pending', 'accepted', 'in-progress', 'completed', 'cancelled'],
    default: 'pending'
  },
  pricing: { // Embedded subdocument
    basePrice: {
      type: Number,
      required: true
    },
    dynamicMultiplier: {
      type: Number,
      default: 1
    },
    discount: {
      type: Number,
      default: 0
    },
    totalPrice: {
      type: Number,
      required: true
    }
  },
  paymentMethod: {
    type: String,
    enum: ['cash', 'card', 'upi', 'wallet'],
    default: 'cash'
  },
  paymentStatus: {
    type: String,
    enum: ['pending', 'paid', 'refunded'],
    default: 'pending'
  },
  notes: {
    type: String,
    default: ''
  },
  rating: {
    type: Number,
    min: 1,
    max: 5
  },
  review: {
    type: String
  },
  estimatedDuration: {
    type: Number,
    required: true
  },
  actualDuration: {
    type: Number
  }
}, {
  timestamps: true
});

// Add 2dsphere index for geospatial queries (if 'location' field is used)
bookingSchema.index({ location: '2dsphere' });


export default mongoose.model<IBooking>('Booking', bookingSchema); // Apply IBooking to the model