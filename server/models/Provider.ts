// D:\Building Materials\project\server\models\Provider.ts

import mongoose, { Document, Schema, Types, PopulatedDoc } from 'mongoose'; // Import PopulatedDoc
import { IUser } from '../types/custom.js';
import { IService } from './Service.js'; // Import IService for services population

// --- START INTERFACE DEFINITIONS ---

// Define interface for embedded Location (GeoJSON Point)
export interface ILocation {
    type: 'Point';
    coordinates: [number, number]; // [longitude, latitude]
}

// Define interface for embedded WorkingHours
export interface IWorkingHours {
    start: string;
    end: string;
}

// Define interface for embedded Documents
export interface IProviderDocuments {
    idProof?: string;
    addressProof?: string;
    skillCertificate?: string;
}

// Define interface for embedded Earnings
export interface IProviderEarnings {
    total: number;
    thisMonth: number;
}

// Main Provider Document Interface
export interface IProvider extends Document { // --- CRITICAL FIX: Add 'export' keyword here ---
  _id: Types.ObjectId;
  userId: PopulatedDoc<IUser, Types.ObjectId>; // Use PopulatedDoc for userId reference
  services: Types.DocumentArray<PopulatedDoc<IService, Types.ObjectId>>; // Array of populated Services
  rating: number;
  totalRatings: number;
  completedJobs: number;
  isAvailable: boolean;
  location: ILocation; // Use ILocation interface
  workingHours?: IWorkingHours; // Optional, use IWorkingHours interface
  documents?: IProviderDocuments; // Optional, use IProviderDocuments interface
  isVerified: boolean;
  earnings: IProviderEarnings; // Use IProviderEarnings interface
  createdAt: Date; // Added by timestamps: true
  updatedAt: Date; // Added by timestamps: true
}

// --- END INTERFACE DEFINITIONS ---

// Define Schemas for subdocuments
const locationSchema = new mongoose.Schema<ILocation>({
    type: { type: String, enum: ['Point'], default: 'Point' },
    coordinates: { type: [Number], required: true }
}, { _id: false });

const workingHoursSchema = new mongoose.Schema<IWorkingHours>({
    start: { type: String, default: '09:00' },
    end: { type: String, default: '18:00' }
}, { _id: false });

const documentsSchema = new mongoose.Schema<IProviderDocuments>({
    idProof: { type: String },
    addressProof: { type: String },
    skillCertificate: { type: String }
}, { _id: false });

const earningsSchema = new mongoose.Schema<IProviderEarnings>({
    total: { type: Number, default: 0 },
    thisMonth: { type: Number, default: 0 }
}, { _id: false });


const providerSchema = new mongoose.Schema<IProvider>({ // Apply IProvider interface to schema
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    unique: true // Assuming userId should be unique for a provider
  },
  services: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Service'
  }],
  rating: {
    type: Number,
    default: 0,
    min: 0,
    max: 5
  },
  totalRatings: {
    type: Number,
    default: 0
  },
  completedJobs: {
    type: Number,
    default: 0
  },
  isAvailable: {
    type: Boolean,
    default: true
  },
  location: { // Embed location schema
    type: locationSchema,
    required: true // Location is required for geospatial queries
  },
  workingHours: { // Embed workingHours schema
    type: workingHoursSchema,
    default: {} // Default to empty object if not provided
  },
  documents: { // Embed documents schema
    type: documentsSchema,
    default: {} // Default to empty object if not provided
  },
  isVerified: {
    type: Boolean,
    default: false
  },
  earnings: { // Embed earnings schema
    type: earningsSchema,
    default: {} // Default to empty object if not provided
  }
}, {
  timestamps: true
});

// Create geospatial index for location-based queries
providerSchema.index({ location: '2dsphere' });

export default mongoose.model<IProvider>('Provider', providerSchema); // Apply IProvider to the model