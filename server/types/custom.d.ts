// D:\Building Materials\project\server\types\custom.d.ts

import mongoose, { PopulatedDoc, Document, Types } from 'mongoose';
import { Request } from 'express';
import type { File as MulterFile } from 'multer';

// --- Core Enums and Type Aliases ---
export type UserRole = 'customer' | 'seller' | 'employee' | 'admin' | 'superadmin' | 'provider';
export type UserStatus = 'active' | 'pending' | 'suspended' | 'rejected';
export type ProductType = 'physical_product' | 'service' | 'digital_product' | 'building_material';
export type OrderStatus = 'pending' | 'processing' | 'shipped' | 'delivered' | 'cancelled' | 'returned';
export type PaymentStatus = 'created' | 'authorized' | 'captured' | 'failed' | 'refunded' | 'partially_refunded';
export type PaymentMethod = 'card' | 'upi' | 'netbanking' | 'wallet' | 'cod' | 'other' | 'emi' | 'paylater';
export type ARInteractionType = 'view_3d' | 'place_in_room' | 'capture_screenshot' | 'share';
export type KycDocumentStatus = 'Approved' | 'Pending' | 'Rejected';
export type KycDocumentType = 'PAN Card' | 'Aadhaar Card' | 'GSTIN Certificate' | 'Other';
export type ProductModelStatus = 'not_started' | 'pending' | 'processing' | 'completed' | 'failed';

export type DeliveryStatus = 'pending_pickup' | 'out_for_delivery' | 'attempted_delivery' | 'delivered' | 'delivery_failed' | 'returned_to_sender';
export type ReturnRequestStatus = 'pending' | 'approved' | 'rejected' | 'in_transit' | 'received' | 'refunded' | 'completed';

// NEW: Offer-related types
export type OfferType = 'percentage' | 'fixed_amount' | 'free_shipping';
export type OfferApplicableTo = 'all' | 'categories' | 'products';

// --- Authentication User Interface for JWT Payload ---
/**
 * IJwtPayload defines the structure of the data stored directly in the JWT token.
 * It's a simplified version of the user data, containing only necessary fields
 * for authentication and authorization checks.
 */
export interface IJwtPayload {
    _id: string; // Stored as string in JWT, converted from ObjectId
    id: string; // Often included for convenience, can be same as _id
    role: UserRole;
    status: UserStatus;
    name?: string;
    email?: string;
    phone?: string;
    avatar?: string;
    gstin?: string;
    companyName?: string;
    address?: { // Simplify address if only basic details are needed in JWT
        addressLine1?: string;
        addressLine2?: string;
        city?: string;
        state?: string;
        postalCode?: string;
        country?: string;
    };
    iat?: number; // Issued at (JWT standard claim)
    exp?: number; // Expiration time (JWT standard claim)
}

// --- Authenticated Request Augmentation ---
/**
 * IAuthUser defines the full Mongoose Document structure for a user,
 * including Mongoose-specific properties.
 * This interface should be used when interacting directly with User Mongoose models
 * and for the `req.user` property after a user has been authenticated and fetched from DB.
 */
export interface IAuthUser extends Document {
    _id: mongoose.Types.ObjectId; // Explicitly define _id as ObjectId
    id: string; // Virtual ID - Made required here to match IUser's update
    role: UserRole;
    status: UserStatus;
    name: string; // Assuming name is required for a user
    email: string; // Assuming email is required for a user
    phone?: string;
    password?: string; // If this interface also covers the full user model
    isActive: boolean;
    companyName?: string;
    gstin?: string;
    address?: IAddress; // Use the IAddress subdocument interface
    optInEmails: boolean;
    referralCode?: string;
    avatar?: string;
    preferences?: IPreferences;
    wishlist: mongoose.Types.DocumentArray<mongoose.Types.ObjectId>;
    cart: mongoose.Types.DocumentArray<ICartItem>;
    lastCartUpdate?: Date;
    date?: Date;
    googleId?: string;
    otp?: string;
    otpExpire?: Date;
    createdAt: Date;
    updatedAt: Date;
    abandonedCartEmailSent: boolean;
    emailVerified: boolean;
    phoneVerified: boolean;
    kycDocuments?: mongoose.Types.DocumentArray<IKycDocument>;
    __v?: number; // Mongoose adds this automatically
}

// Export AuthenticatedRequest - Used when `req.user` is guaranteed to be IAuthUser
export interface AuthenticatedRequest extends Request {
    user: IAuthUser; // req.user holds the full Mongoose document from the database
}

// --- Express Request Augmentation (Global Namespace) ---
declare global {
    namespace Express {
        interface Request {
            // This 'user' property on the Request object should hold the *full Mongoose Document*
            // fetched from the database, NOT the raw JWT payload.
            user?: IAuthUser;
            file?: MulterFile;
            files?: MulterFile[] | { [fieldname: string]: MulterFile[] };
        }
    }
}

// --- Core Base Interfaces (Subdocuments, auxiliary types) ---
export interface IAddress extends mongoose.Types.Subdocument {
    addressLine1: string;
    addressLine2?: string;
    city: string;
    state: string;
    postalCode: string;
    country: string;
}

export interface IKycDocument extends mongoose.Types.Subdocument {
    type: KycDocumentType;
    url: string;
    status: KycDocumentStatus;
}

export interface IPreferences extends mongoose.Types.Subdocument {
    notifications: { email: boolean; sms: boolean; push: boolean };
    currency?: string;
    language?: string;
}

export interface IRefund extends mongoose.Types.Subdocument {
    refundId: string;
    amount: number;
    status: 'processed' | 'pending' | 'failed';
    createdAt: Date;
    notes?: string;
}

export interface IQnAItem extends mongoose.Types.Subdocument {
    question: string;
    answer?: string;
    askedAt?: Date;
    approved?: boolean;
}

export interface IProductImage extends mongoose.Types.Subdocument {
    url: string;
    alt?: string;
    isPrimary?: boolean;
}

export interface IProductSpecifications extends mongoose.Types.Subdocument {
    material?: string;
    dimensions?: { length: number; width: number; height: number; unit: string; };
    weight?: { value: number; unit: string; };
    color?: string;
    brand?: string;
    warranty?: string;
}

export interface IProductStock extends mongoose.Types.Subdocument {
    quantity: number;
    unit?: string;
    minOrderQuantity?: number;
}

export interface IARModel extends mongoose.Types.Subdocument {
    modelUrl: string;
    textureUrl?: string;
    scale?: { x: number; y: number; z: number; };
    position?: { x: number; y: number; z: number; };
}

export interface ISeoData extends mongoose.Types.Subdocument {
    metaTitle?: string;
    metaDescription?: string;
    keywords?: string[];
}

export interface IAiFaq extends mongoose.Types.Subdocument {
    question: string;
    answer: string;
}

export interface IProductRating extends mongoose.Types.Subdocument {
    average: number;
    count: number;
}

export interface IParticipant extends mongoose.Types.Subdocument {
    userId: PopulatedDoc<IUser, mongoose.Types.ObjectId>;
    role: 'host' | 'guest';
    joinedAt: Date;
    leftAt?: Date;
}

export interface IEventData extends mongoose.Types.Subdocument {
    position?: number[]; // [x, y, z] for placement/movement
    rotation?: number[]; // [x, y, z] for rotation
    scale?: number;     // for scaling
    variant?: string;   // for variant changes
    hotspotName?: string; // for hotspot clicks
    measuredDistance?: number; // for measurement tool
    // Add other data points relevant to the eventType
}

export interface IARInteraction extends mongoose.Document {
    _id: mongoose.Types.ObjectId;
    userId: PopulatedDoc<IUser, mongoose.Types.ObjectId>;
    productId: PopulatedDoc<IProduct, mongoose.Types.ObjectId>;
    roomMemoryId?: PopulatedDoc<IRoomMemory, mongoose.Types.ObjectId> | null;
    eventType: 'product_placed' | 'product_moved' | 'product_rotated' | 'product_scaled' |
               'hotspot_clicked' | 'variant_changed' | 'measurement_taken' | 'screenshot_taken' |
               'collaboration_joined';
    eventData?: IEventData; // Using IEventData
    timestamp: Date;
    createdAt: Date;
    updatedAt: Date;
    __v?: number;
}


export interface IQA extends mongoose.Document {
    _id: mongoose.Types.ObjectId;
    userId?: PopulatedDoc<IUser, mongoose.Types.ObjectId>;
    productId: PopulatedDoc<IProduct, mongoose.Types.ObjectId>;
    question: string;
    answer?: {
        text: string;
        answeredBy: PopulatedDoc<IUser, mongoose.Types.ObjectId>;
        answeredAt: Date;
        _id?: mongoose.Types.ObjectId;
    };
    askedAt: Date;
    approved: boolean;
    isVisible?: boolean;
    createdAt: Date;
    updatedAt: Date;
    __v?: number;
}


// --- Main Model Document Interfaces (extending mongoose.Document) ---

export interface ICategory extends mongoose.Document {
    _id: mongoose.Types.ObjectId;
    name: string;
    slug: string;
    description?: string;
    imageUrl?: string;
    parentCategory?: PopulatedDoc<ICategory, mongoose.Types.ObjectId> | null;
    createdAt: Date;
    updatedAt: Date;
    __v?: number;
}

export interface IRoom extends mongoose.Document {
    _id: mongoose.Types.ObjectId;
    name: string;
    image: string;
    tags: string[];
    supportsAR: boolean;
    featuredProducts?: mongoose.Types.DocumentArray<mongoose.Types.ObjectId>;
    createdAt: Date;
    updatedAt: Date;
    categories?: mongoose.Types.DocumentArray<mongoose.Types.ObjectId>;
    modelUrl?: string;
    description?: string;
    videoUrl?: string;
    aiDetectedKeywords?: mongoose.Types.DocumentArray<string>;
    __v?: number;
}

export interface IRoomDimensions extends mongoose.Types.Subdocument {
    width: number;
    height: number;
    depth: number;
}

export interface ILayoutItem extends mongoose.Types.Subdocument {
    _id?: mongoose.Types.ObjectId;
    productId: mongoose.Types.ObjectId;
    product: PopulatedDoc<IProduct, mongoose.Types.ObjectId>;
    position: number[];
    modelUrl: string;
    scale: number;
    rotation: number;
    variantId?: string;
    x?: number;
    y?: number;
    name?: string;
    image?: string;
    price?: number;
}

export interface ILayout extends mongoose.Document {
    userId: mongoose.Types.ObjectId;
    items: mongoose.Types.DocumentArray<ILayoutItem>;
    screenshot?: string;
    createdAt: Date;
    updatedAt: Date;
    __v?: number;
    roomType: string; // Added to match schema if it's there
}


export interface IRoomMemory extends mongoose.Document {
    _id: mongoose.Types.ObjectId;
    userId: PopulatedDoc<IUser, mongoose.Types.ObjectId>;
    roomName: string;
    description?: string;
    screenshot?: string;
    layoutItems: mongoose.Types.DocumentArray<ILayoutItem>;
    roomDimensions: IRoomDimensions;
    roomType?: string;
    createdAt: Date;
    updatedAt: Date;
    productId?: PopulatedDoc<IProduct, mongoose.Types.ObjectId>; // Corrected to PopulatedDoc
    product?: PopulatedDoc<IProduct, mongoose.Types.ObjectId>;
    __v?: number;
}

export interface IRoomSession extends mongoose.Document {
    _id: mongoose.Types.ObjectId;
    user: PopulatedDoc<IUser, mongoose.Types.ObjectId>;
    room: PopulatedDoc<IRoom, mongoose.Types.ObjectId>;
    sessionData?: any;
    status: 'active' | 'completed' | 'expired';
    createdAt: Date;
    updatedAt: Date;
    __v?: number;
}

export interface IRoomShare extends mongoose.Document {
    _id: mongoose.Types.ObjectId;
    userId?: PopulatedDoc<IUser, mongoose.Types.ObjectId>;
    shareCode: string;
    roomType: string;
    screenshot: string;
    layout: mongoose.Types.DocumentArray<ILayoutItem>;
    createdAt: Date;
    updatedAt: Date;
    __v?: number;
}

export interface IRoomComment extends mongoose.Document {
    _id: mongoose.Types.ObjectId;
    roomMemoryId: PopulatedDoc<IRoomMemory, mongoose.Types.ObjectId>;
    userId: PopulatedDoc<IUser, mongoose.Types.ObjectId>;
    comment: string;
    createdAt: Date;
    updatedAt: Date;
    __v?: number;
}


export interface ICollaborationSession extends mongoose.Document {
    _id: mongoose.Types.ObjectId;
    name: string;
    description?: string;
    isPublic: boolean;
    status: 'active' | 'archived' | 'ended';
    productIds: (mongoose.Types.ObjectId | PopulatedDoc<IProduct, mongoose.Types.ObjectId>)[];
    roomMemoryId?: PopulatedDoc<IRoomMemory, mongoose.Types.ObjectId>;
    ownerId: PopulatedDoc<IUser, mongoose.Types.ObjectId>;
    invitationCode: string;
    participants: mongoose.Types.DocumentArray<IParticipant>;
    isActive: boolean;
    expiresAt?: Date;
    createdAt: Date;
    updatedAt: Date;
    __v?: number;
}

export interface IProduct extends mongoose.Document {
    _id: mongoose.Types.ObjectId;
    name: string;
    description?: string;
    price: number;
    originalPrice?: number;
    discount?: number;
    category: PopulatedDoc<ICategory, mongoose.Types.ObjectId>;
    subcategory?: PopulatedDoc<ICategory, mongoose.Types.ObjectId>;
    type: ProductType;
    roomType?: PopulatedDoc<IRoom, mongoose.Types.ObjectId>;
    images: mongoose.Types.DocumentArray<IProductImage>;
    arModel?: IARModel;
    isArEnabled: boolean;
    specifications?: IProductSpecifications;
    stock?: IProductStock;
    tags?: string[];
    isFeatured: boolean;
    seoData?: ISeoData;
    vendorId?: PopulatedDoc<IUser, mongoose.Types.ObjectId>;
    modelStatus: ProductModelStatus;
    isActive: boolean;
    sourceImagesFor3D?: string[];
    aiSummary?: string;
    aiFaqs?: mongoose.Types.DocumentArray<IAiFaq>;
    qna?: mongoose.Types.DocumentArray<mongoose.Types.ObjectId | PopulatedDoc<IQA, mongoose.Types.ObjectId>>;
    rating: IProductRating;
    createdAt: Date;
    updatedAt: Date;
    __v?: number;
}

export interface ICartItem extends mongoose.Types.Subdocument {
    productId: PopulatedDoc<IProduct, mongoose.Types.ObjectId>;
    quantity: number;
    priceAtTimeOfAddition: number;
    name?: string;
    image?: string;
}

// FIX: Made 'id' property required in IUser
export interface IUser extends mongoose.Document {
    _id: mongoose.Types.ObjectId;
    id: string; // Made required: This will resolve the error "Property 'id' is optional in type 'IUser' but required in type 'IAuthUser'."
    name: string;
    email: string;
    phone?: string;
    password?: string;
    role: UserRole;
    status: UserStatus;
    isActive: boolean;
    companyName?: string;
    gstin?: string;
    address?: IAddress;
    optInEmails: boolean;
    referralCode?: string;
    avatar?: string;
    preferences?: IPreferences;
    wishlist: mongoose.Types.DocumentArray<mongoose.Types.ObjectId>;
    cart: mongoose.Types.DocumentArray<ICartItem>;
    lastCartUpdate?: Date;
    date?: Date;
    googleId?: string;
    otp?: string;
    otpExpire?: Date;
    createdAt: Date;
    updatedAt: Date;
    abandonedCartEmailSent: boolean;
    emailVerified: boolean;
    phoneVerified: boolean;
    kycDocuments?: mongoose.Types.DocumentArray<IKycDocument>;
    __v?: number;
}

// --- Order-related Interfaces (Unified and adapted from models/Order.ts schema) ---
export interface IOrderItem extends mongoose.Types.Subdocument {
    // FIX: Changed _id to be required, as Mongoose subdocuments typically have them
    _id: mongoose.Types.ObjectId; 
    product: PopulatedDoc<IProduct, mongoose.Types.ObjectId>;
    name: string;
    quantity: number;
    price: number;
    total: number;
    priceAtTimeOfAddition: number;
    image?: string;
}

export interface IChatItem extends mongoose.Types.Subdocument {
    question: string;
    answer: string;
    timestamp: Date;
}

export interface ITrackingUpdate extends mongoose.Types.Subdocument {
    status: DeliveryStatus;
    message: string;
    location?: string;
    timestamp: Date;
    deliveryProofImage?: string;
    notes?: string;
}

export interface ITracking extends mongoose.Types.Subdocument {
    trackingNumber?: string;
    carrier?: string;
    estimatedDelivery?: Date;
    updates: mongoose.Types.DocumentArray<ITrackingUpdate>;
    currentStatus?: string;
}

export interface IPricing extends mongoose.Types.Subdocument {
    subtotal: number;
    tax: number;
    shipping: number;
    discount?: number;
    total: number;
    currency?: string;
}

export interface IShippingAddress extends mongoose.Types.Subdocument {
    fullName?: string;
    name?: string;
    phone: string;
    street: string;
    city: string;
    state: string;
    zipCode: string;
    country: string;
    addressLine1?: string;
    addressLine2?: string;
}

export interface IPaymentDetails extends mongoose.Types.Subdocument {
    method: PaymentMethod;
    status: PaymentStatus;
    transactionId?: string;
    razorpayPaymentId?: string;
    razorpayOrderId?: string;
    signature?: string;
    amountPaid: number;
    paidAt: Date;
    failureReason?: string;
    rawWebhookData?: any;
}

export interface IOrder extends mongoose.Document {
    _id: mongoose.Types.ObjectId;
    orderNumber: string;
    customer: PopulatedDoc<IUser, mongoose.Types.ObjectId>;
    items: mongoose.Types.DocumentArray<IOrderItem>;
    totalAmount: number;
    orderStatus: OrderStatus;
    shippingAddress: IShippingAddress;
    paymentMethod: PaymentMethod;
    paymentStatus: PaymentStatus;
    razorpayOrderId?: string;
    notes?: {
        customer?: string;
        admin?: string;
    };
    deliveryAgent?: PopulatedDoc<IUser, mongoose.Types.ObjectId>;
    tracking?: ITracking;
    pricing?: IPricing;
    aiChats: mongoose.Types.DocumentArray<IChatItem>;
    deliveryMode?: 'standard' | 'express';
    rating?: {
        stars?: number;
        review?: string;
        reviewedAt?: Date;
    };
    createdAt: Date;
    updatedAt: Date;
    paymentDetails?: IPaymentDetails;
    packedAt?: Date;
    deliveredAt?: Date;
    __v?: number;

    // Virtuals
    formattedDate?: string;
    fullAddress?: string;
}

// Payment Model Document Interface
export interface IPayment extends mongoose.Document {
    _id: mongoose.Types.ObjectId;
    orderId: PopulatedDoc<IOrder, mongoose.Types.ObjectId>;
    userId: PopulatedDoc<IUser, mongoose.Types.ObjectId>;
    method: PaymentMethod;
    amount: number;
    currency: string;
    status: PaymentStatus;
    transactionId?: string;
    razorpayPaymentId?: string;
    razorpayOrderId?: string;
    razorpaySignature?: string;
    description?: string;
    email?: string;
    contact?: string;
    paidAt: Date;
    refunds: mongoose.Types.DocumentArray<IRefund>;
    notes?: string;
    createdAt: Date;
    updatedAt: Date;
    rawWebhookData?: any;
    error?: string;
    __v?: number;
    customerName?: string;
    customerEmail?: string;
}

// NEW: IOffer Document Interface (for Offer.js model)
export interface IOffer extends mongoose.Document {
    _id: mongoose.Types.ObjectId;
    name: string;
    code: string;
    type: OfferType;
    value: number;
    minOrderAmount: number;
    maxDiscountAmount: number;
    startDate: Date;
    endDate: Date;
    usageLimit: number;
    usedCount: number;
    isActive: boolean;
    applicableTo: OfferApplicableTo;
    applicableCategories?: PopulatedDoc<ICategory, mongoose.Types.ObjectId>[];
    applicableProducts?: PopulatedDoc<IProduct, mongoose.Types.ObjectId>[];
    createdAt: Date;
    updatedAt: Date;
    __v?: number;
}


export interface IReview extends mongoose.Document {
    _id: mongoose.Types.ObjectId;
    product: PopulatedDoc<IProduct, mongoose.Types.ObjectId>;
    customer: PopulatedDoc<IUser, mongoose.Types.ObjectId>;
    rating: number;
    comment: string;
    image?: string;
    isApproved: boolean;
    moderatorNotes?: string;
    createdAt: Date;
    updatedAt: Date;
    __v?: number;
}

export interface IService extends mongoose.Document {
    _id: mongoose.Types.ObjectId;
    name: string;
    price: number;
    category: 'Home Repair' | 'Cleaning' | 'Appliance' | 'Beauty' | 'Wellness' | 'Pest Control';
    description: string;
    duration: number;
    image: string;
    rating: number;
    totalRatings: number;
    isActive: boolean;
    features: mongoose.Types.DocumentArray<string>;
    dynamicPricing?: IDynamicPricing;
    createdAt: Date;
    updatedAt: Date;
    __v?: number;
}

// Assuming IDynamicPricing exists somewhere, or define it here if it's a subdocument
export interface IDynamicPricing extends mongoose.Types.Subdocument {
    basePrice: number;
    // ... other dynamic pricing properties
}


export interface IProvider extends mongoose.Document {
    _id: mongoose.Types.ObjectId;
    userId: PopulatedDoc<IUser, mongoose.Types.ObjectId>;
    companyName: string;
    gstin: string;
    servicesProvided: mongoose.Types.DocumentArray<mongoose.Types.ObjectId>;
    isVerified: boolean;
    status: 'pending' | 'approved' | 'rejected';
    contactEmail: string;
    contactPhone: string;
    businessAddress: IAddress;
    createdAt: Date;
    updatedAt: Date;
    __v?: number;
}

export interface IBooking extends mongoose.Document {
    _id: mongoose.Types.ObjectId;
    userId: PopulatedDoc<IUser, mongoose.Types.ObjectId>;
    serviceId: PopulatedDoc<IService, mongoose.Types.ObjectId>;
    providerId: PopulatedDoc<IProvider, mongoose.Types.ObjectId>;
    bookingDate: Date;
    bookingTime: string;
    status: 'pending' | 'confirmed' | 'cancelled' | 'completed';
    totalPrice: number;
    paymentStatus: 'pending' | 'completed' | 'failed';
    notes?: string;
    address: IAddress;
    createdAt: Date;
    updatedAt: Date;
    __v?: number;
}

// General Settings Interface
export interface IGeneralSettings extends mongoose.Document {
    _id: mongoose.Types.ObjectId;
    siteName: string;
    contactEmail: string;
    supportPhone?: string;
    currency: string;
    defaultTaxRate: number;
    freeShippingThreshold: number;
    allowNewRegistrations: boolean;
    allowSellerRegistrations: boolean;
    maintenanceMode: boolean;
    createdAt: Date;
    updatedAt: Date;
    __v?: number;
}

// Integration Settings Interface
export interface IIntegrationSettings extends mongoose.Document {
    _id: mongoose.Types.ObjectId;
    razorpay?: {
        keyId: string;
        keySecret?: string;
        enabled: boolean;
        _id?: mongoose.Types.ObjectId;
    } & mongoose.Types.Subdocument;

    twilio?: {
        accountSid: string;
        authToken?: string;
        phoneNumber: string;
        enabled: boolean;
        _id?: mongoose.Types.ObjectId;
    } & mongoose.Types.Subdocument;

    emailService?: {
        host: string;
        port: number;
        user: string;
        pass?: string;
        senderEmail: string;
        enabled: boolean;
        provider: string;
        _id?: mongoose.Types.ObjectId;
    } & mongoose.Types.Subdocument;

    googleOAuth?: {
        clientId: string;
        clientSecret?: string;
        enabled: boolean;
        _id?: mongoose.Types.ObjectId;
    } & mongoose.Types.Subdocument;

    createdAt: Date;
    updatedAt: Date;
    __v?: number;
}

// IFeedback as a separate document/model
export interface IFeedback extends mongoose.Document {
    _id: mongoose.Types.ObjectId;
    userId?: PopulatedDoc<IUser, mongoose.Types.ObjectId>;
    name?: string;
    email?: string;
    type: 'general_inquiry' | 'bug_report' | 'feature_request' | 'product_review' | 'other';
    subject?: string;
    message: string;
    productId?: PopulatedDoc<IProduct, mongoose.Types.ObjectId>;
    rating?: number;
    isPublic: boolean;
    status: 'new' | 'in_review' | 'resolved' | 'archived';
    moderatorNotes?: string;
    createdAt: Date;
    updatedAt: Date;
    __v?: number;
}

// Analytics Interfaces
export interface AnalyticsSummary {
    totalUsers: number;
    totalProducts: number;
    totalOrders: number;
    pendingSellers: number;
    pendingProducts: number;
    totalRevenue: number;
}

export interface MonthlySalesData {
    month: number;
    totalSales: number;
    totalOrders: number;
}

export interface UsersByRoleData {
    _id: string; // Role name (e.g., 'customer', 'admin')
    count: number;
}

export interface TopProductData {
    productId: string;
    name: string;
    image: string; // URL of product image
    totalSold: number;
    totalRevenue: number;
}

// NEW: Return related interfaces
/**
 * IReturnItemData represents the plain JavaScript object structure
 * that can be used to create a new return item or pass data for it.
 * It does NOT extend mongoose.Types.Subdocument.
 */
export interface IReturnItemData {
    productId: mongoose.Types.ObjectId;
    orderItemId: mongoose.Types.ObjectId; // Reference to the specific item in the original order
    quantity: number;
    priceAtReturn: number;
    reason: string;
    status: 'pending' | 'approved' | 'rejected' | 'received' | 'refunded';
    refundAmount?: number;
    image?: string; // Image of the returned item condition
    notes?: string; // Internal notes
}

/**
 * IReturnItem represents the Mongoose Subdocument structure for a return item.
 * It extends mongoose.Types.Subdocument and will have Mongoose-specific properties.
 */
export interface IReturnItem extends mongoose.Types.Subdocument, IReturnItemData {
    _id: mongoose.Types.ObjectId; // _id is always present on a saved subdocument
}


export interface IReturnRequest extends mongoose.Document {
    _id: mongoose.Types.ObjectId;
    userId: PopulatedDoc<IUser, mongoose.Types.ObjectId>;
    orderId: PopulatedDoc<IOrder, mongoose.Types.ObjectId>;
    returnNumber: string;
    items: mongoose.Types.DocumentArray<IReturnItem>;
    requestDate: Date;
    returnRequestStatus: ReturnRequestStatus; // Overall status of the return request
    refundStatus: PaymentStatus; // Status of the refund process
    totalRefundAmount: number;
    pickupAddress?: IAddress; // Address for pickup if different from shipping
    tracking?: ITracking; // Tracking details for return shipment
    notes?: string; // Customer notes for the return
    resolutionNotes?: string; // Admin/seller notes on resolution
    processedBy?: PopulatedDoc<IUser, mongoose.Types.ObjectId>; // Admin/employee who processed it
    processedAt?: Date;
    createdAt: Date;
    updatedAt: Date;
    __v?: number;
}

// NEW: Ticket related interfaces
export type TicketStatus = 'open' | 'in_progress' | 'resolved' | 'closed' | 'reopened';
export type TicketPriority = 'low' | 'medium' | 'high' | 'urgent';

export interface ITicketComment extends mongoose.Types.Subdocument {
    comment: string;
    commentedBy: PopulatedDoc<IUser, mongoose.Types.ObjectId>;
    commentedAt: Date;
}

export interface ITicket extends mongoose.Document {
    _id: mongoose.Types.ObjectId;
    ticketNumber: string;
    userId: PopulatedDoc<IUser, mongoose.Types.ObjectId>; // User who submitted the ticket
    subject: string;
    message: string;
    status: TicketStatus;
    priority: TicketPriority;
    category?: string; // e.g., 'Order Issue', 'Product Inquiry', 'Technical Support', 'Billing'
    assignedTo?: PopulatedDoc<IUser, mongoose.Types.ObjectId>; // Employee/Admin assigned to the ticket
    comments: mongoose.Types.DocumentArray<ITicketComment>; // Array of internal comments/updates
    resolvedAt?: Date;
    closedAt?: Date;
    createdAt: Date;
    updatedAt: Date;
    __v?: number;
}