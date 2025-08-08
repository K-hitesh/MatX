// D:\Building Materials\project\server\routes\products.ts

import express from 'express';
import type { Request, Response, NextFunction, RequestHandler } from 'express';
import mongoose, { HydratedDocument, Types, PopulatedDoc } from 'mongoose';
import dotenv from 'dotenv';
import { OpenAI } from 'openai';
import multer from 'multer';
import type { FileFilterCallback } from 'multer';
import path from 'path';
import fs from 'fs';
import csv from 'csv-parser'; // For CSV import parsing
import { createObjectCsvWriter } from 'csv-writer'; // For CSV export writing

import { fileURLToPath } from 'url';
import cloudinary from 'cloudinary';

// FIX: Corrected import, using `import type` from 'custom.d.ts'
import type {
    IProduct, IProductSpecifications, IProductStock, IARModel, ISeoData, IAiFaq,
    ICategory, IUser, UserRole, UserStatus, IRoom, AuthenticatedRequest, IProductImage,
    ProductType, IProductRating, IQnAItem, IARInteraction,
    IQA, IEventData
} from '../types/custom.js'; // Corrected path to custom.d.ts

// FIX: Import models as default imports (these are runtime values)
import Product from '../models/Product.js';
import Category from '../models/Category.js';
import User from '../models/User.js';
import QA from '../models/QA.js';
import Room from '../models/Room.js';
import Order from '../models/Order.js';

// FIX: Import middleware as named imports (these are runtime values)
import { verifyToken, isSellerOrAdmin, requireRole } from '../middleware/authMiddleware.js'; // Added requireRole as it might be used

dotenv.config();
const router = express.Router();

const OPENAI_API_KEY = process.env.OPENAI_API_KEY;
if (!OPENAI_API_KEY) {
    console.error('❌ FATAL ERROR: OPENAI_API_KEY environment variable is not defined for Products API. Please set it in your .env file.');
}
const openai = new OpenAI({ apiKey: OPENAI_API_KEY });

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const uploadsDir = path.join(__dirname, '..', '..', 'uploads');
const productImagesDir = path.join(uploadsDir, 'product_images');
const reconstructionImagesDir = path.join(uploadsDir, 'product_reconstruction_images');
const productImportExportDir = path.join(uploadsDir, 'product_import_export'); // New directory for import/export

[uploadsDir, productImagesDir, reconstructionImagesDir, productImportExportDir].forEach(dir => {
    if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
        console.log(`Created upload directory: ${dir}`);
    }
});

// Multer storage for product images and 2D images
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        if (file.fieldname === 'product_2d_images') {
            cb(null, reconstructionImagesDir);
        } else if (file.fieldname === 'images') {
            cb(null, productImagesDir);
        } else {
            cb(new Error(`Invalid fieldname for upload: ${file.fieldname}`), ''); 
        }
    }, 
    filename: (req, file, cb) => {
        cb(null, `${file.fieldname}-${Date.now()}${path.extname(file.originalname)}`);
    }
});

const upload = multer({
    storage,
    fileFilter: (req: Request, file: Express.Multer.File, cb: FileFilterCallback) => {
        if (file.mimetype.startsWith('image/')) {
            cb(null, true);
        } else {
            cb(null, false);
        }
    },
    limits: { fileSize: 10 * 1024 * 1024 }
});

// Multer storage for CSV import
const csvStorage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, productImportExportDir);
    },
    filename: (req, file, cb) => {
        cb(null, `import-${Date.now()}${path.extname(file.originalname)}`);
    }
});

const uploadCsv = multer({
    storage: csvStorage,
    fileFilter: (req, file, cb) => {
        if (file.mimetype === 'text/csv' || file.mimetype === 'application/vnd.ms-excel') {
            cb(null, true);
        } else {
            cb(new Error('Only CSV files are allowed!'));
        }
    },
    limits: { fileSize: 5 * 1024 * 1024 } // 5MB limit for CSV
});


cloudinary.v2.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
});

const simulate3DReconstruction = async (productId: string, imageUrls: string[]): Promise<string | null> => {
    console.log(`[3D Reconstruction Service] Simulating for Product ${productId} with ${imageUrls.length} images.`);
    await new Promise(resolve => setTimeout(resolve, 8000));
    if (Math.random() > 0.1) {
        const mockModelUrl = `https://your-cdn.com/generated_models/product_${productId}_${Date.now()}.glb`;
        console.log(`[3D Reconstruction Service] Simulated 3D model generated: ${mockModelUrl}`);
        return mockModelUrl;
    } else {
        console.warn(`[3D Reconstruction Service] Simulated 3D reconstruction failed for Product ${productId}.`);
        return null;
    }
};

// @route   GET /api/products/featured/list
router.get('/featured/list', async (req: Request, res: Response): Promise<any> => {
    try {
        const products: HydratedDocument<IProduct>[] = await Product.find({ isActive: true, isFeatured: true })
            .populate('category', 'name slug')
            .limit(8)
            .sort({ createdAt: -1 })
            .exec();
        return res.json(products);
    } catch (error: unknown) {
        console.error('Error fetching featured products:', error);
        if (error instanceof Error) {
            return res.status(500).json({ message: 'Server error', error: error.message });
        } else {
            return res.status(500).json({ message: 'Server error', error: 'An unknown error occurred.' });
        }
    }
});

// @route   GET /api/products/ar/enabled
router.get('/ar/enabled', async (req: Request, res: Response): Promise<any> => {
    try {
        const products: HydratedDocument<IProduct>[] = await Product.find({ isActive: true, isArEnabled: true, modelStatus: 'completed' })
            .populate('category', 'name slug')
            .sort({ createdAt: -1 })
            .exec();
        return res.json(products);
    } catch (error: unknown) {
        console.error('Error fetching AR enabled products:', error);
        if (error instanceof Error) {
            return res.status(500).json({ message: 'Server error', error: error.message });
        } else {
            return res.status(500).json({ message: 'Server error', error: 'An unknown error occurred.' });
        }
    }
});

interface GetProductsQuery {
    category?: string; subcategory?: string; search?: string; minPrice?: string; maxPrice?: string;
    brand?: string; material?: string; roomType?: string; page?: string; limit?: string;
    sort?: string; order?: string; vendorId?: string;
}

// @route   GET /api/products/
router.get('/', async (req: Request<{}, {}, {}, GetProductsQuery>, res: Response): Promise<any> => {
    try {
        const {
            category, subcategory, search, minPrice, maxPrice,
            brand, material, roomType, page = '1', limit = '12',
            sort = 'createdAt', order = 'desc', vendorId
        } = req.query;

        const query: mongoose.FilterQuery<IProduct> = { isActive: true };

        if (category) {
            const categoryDoc: HydratedDocument<ICategory> | null = await Category.findOne({ slug: category }).exec();
            if (categoryDoc) query.category = categoryDoc._id;
            else {
                return res.json({ products: [], totalPages: 0, currentPage: 1, total: 0 });
            }
        }
        if (subcategory) {
            if (!mongoose.Types.ObjectId.isValid(subcategory)) {
                console.warn(`Invalid subcategory ID format provided: ${subcategory}`);
            } else {
                query.subcategory = new mongoose.Types.ObjectId(subcategory);
            }
        }
        if (search) {
            query.$text = { $search: search };
        }
        if (minPrice || maxPrice) {
            query.price = {};
            if (minPrice) (query.price as mongoose.FilterQuery<IProduct>).$gte = Number(minPrice);
            if (maxPrice) (query.price as mongoose.FilterQuery<IProduct>).$lte = Number(maxPrice);
        }
        if (brand) query['specifications.brand'] = brand;
        if (material) query['specifications.material'] = material;

        if (roomType) {
            if (mongoose.Types.ObjectId.isValid(roomType)) {
                query.roomType = new mongoose.Types.ObjectId(roomType);
            } else {
                const roomDoc: HydratedDocument<IRoom> | null = await Room.findOne({ name: roomType }).exec();
                if (roomDoc) query.roomType = roomDoc._id;
                else console.warn(`Room type not found for: ${roomType}`);
            }
        }
        if (vendorId && mongoose.Types.ObjectId.isValid(vendorId)) {
            query.vendorId = new mongoose.Types.ObjectId(vendorId);
        }

        const sortObj: mongoose.SortOrder | mongoose.SortOrder[] | { [key: string]: mongoose.SortOrder | { $meta: "textScore" } } = {};
        if (search && sort === 'relevance') {
            (sortObj as { $score: { $meta: "textScore" } }).$score = { $meta: "textScore" };
        } else {
            (sortObj as any)[sort.toString()] = order === 'desc' ? -1 : 1;
        }

        const pageNum = Number(page);
        const limitNum = Number(limit);
        const skipNum = (pageNum - 1) * limitNum;

        const products: HydratedDocument<IProduct>[] = await Product.find(query)
            .populate('category', 'name slug')
            .populate('roomType', 'name')
            .sort(sortObj)
            .limit(limitNum)
            .skip(skipNum)
            .exec();

        const total = await Product.countDocuments(query).exec();
        return res.json({ products, totalPages: Math.ceil(total / limitNum), currentPage: pageNum, total });
    } catch (error: unknown) {
        console.error('Error fetching products:', error);
        if (error instanceof Error) {
            return res.status(500).json({ message: 'Server error', error: error.message });
        } else {
            return res.status(500).json({ message: 'Server error', error: 'An unknown error occurred.' });
        }
    }
});

// @route   GET /api/products/:id
router.get('/:id', async (req: Request<{ id: string }>, res: Response) => {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) return res.status(400).json({ message: 'Invalid product ID format.' });
    try {
        const product: HydratedDocument<IProduct> | null = await Product.findById(req.params.id)
            .populate('category', 'name slug')
            .populate('roomType', 'name')
            .populate('qna')
            .exec();

        if (!product) return res.status(404).json({ message: 'Product not found.' });
        res.json(product);
    } catch (error: unknown) {
        console.error('Error fetching single product:', error);
        if (error instanceof Error) {
            res.status(500).json({ message: 'Server error', error: error.message });
        } else {
            res.status(500).json({ message: 'Server error', error: 'An unknown error occurred.' });
        }
    }
});

interface CreateProductRequestBody {
    name: string; description: string; price: string; originalPrice?: string; discount?: string;
    category: string; subcategory?: string; type: string; roomType?: string;
    arModel?: string; isArEnabled?: string; specifications?: string; stock?: string;
    tags?: string; isFeatured?: string; seoData?: string; images?: string;
}

// @route   POST /api/products/
const createProductHandler: RequestHandler = async (req: Request, res: Response) => {
    const authReq = req as AuthenticatedRequest;
    const {
        name, description, price, originalPrice, discount, category, subcategory, type, roomType,
        arModel, isArEnabled, specifications, stock, tags, isFeatured, seoData
    } = authReq.body as CreateProductRequestBody;
    const files = authReq.files;
    const userId = authReq.user?._id;

    const cleanupFiles = () => {
        if (Array.isArray(files)) {
            files.forEach(file => { try { fs.unlinkSync(file.path); } catch (e: unknown) { console.error("Error cleaning up local file:", (e as Error).message); } });
        } else if (typeof files === 'object' && files !== null) {
            Object.values(files).flat().forEach((file: Express.Multer.File) => { try { fs.unlinkSync(file.path); } catch (e: unknown) { console.error("Error cleaning up local file:", (e as Error).message); } });
        }
    };

    try {
        if (!userId) { cleanupFiles(); return res.status(401).json({ message: 'Authentication required: User ID not found.' }); }
        if (!mongoose.Types.ObjectId.isValid(userId.toString())) { cleanupFiles(); return res.status(400).json({ message: 'Invalid authenticated user ID format.' }); }
        if (!name || !description || !price || !category || !type) { cleanupFiles(); return res.status(400).json({ message: 'Missing required product fields (name, description, price, category, type).' }); }
        if (!mongoose.Types.ObjectId.isValid(category)) { cleanupFiles(); return res.status(400).json({ message: 'Invalid category ID format.' }); }
        if (subcategory && !mongoose.Types.ObjectId.isValid(subcategory)) { cleanupFiles(); return res.status(400).json({ message: 'Invalid subcategory ID format.' }); }
        if (roomType && !mongoose.Types.ObjectId.isValid(roomType)) { cleanupFiles(); return res.status(400).json({ message: 'Invalid room type ID format.' }); }

        const parsedArModel: IARModel | undefined = arModel ? JSON.parse(arModel) : undefined;
        const parsedStock: IProductStock | undefined = stock ? JSON.parse(stock) : undefined;
        const parsedSpecifications: IProductSpecifications | undefined = specifications ? JSON.parse(specifications) : undefined;
        const parsedTags: string[] = tags ? JSON.parse(tags) : [];
        const parsedSeoData: ISeoData | undefined = seoData ? JSON.parse(seoData) : undefined;

        const imageUrls: IProductImage[] = [];
        const newFilesToUpload = Array.isArray(files) ? files : (typeof files === 'object' && files !== null ? Object.values(files).flat() : []);

        for (const file of newFilesToUpload) {
            const uploadRes = await cloudinary.v2.uploader.upload(file.path, {
                folder: `buildmart/product_images/${userId.toString()}`,
                resource_type: 'image',
            });
            imageUrls.push({ url: uploadRes.secure_url, alt: file.originalname, isPrimary: false } as IProductImage);
            fs.unlinkSync(file.path);
        }
        if (authReq.body.images && typeof authReq.body.images === 'string') {
            const existingImages = JSON.parse(authReq.body.images) as IProductImage[];
            imageUrls.push(...existingImages);
        }

        const product = new Product({
            name, description,
            price: Number(price),
            originalPrice: originalPrice ? Number(originalPrice) : undefined,
            discount: discount ? Number(discount) : undefined,
            category: new mongoose.Types.ObjectId(category),
            subcategory: subcategory ? new mongoose.Types.ObjectId(subcategory) : undefined,
            type: type as ProductType,
            roomType: roomType ? new mongoose.Types.ObjectId(roomType) : undefined,
            images: imageUrls as mongoose.Types.DocumentArray<IProductImage>,
            arModel: parsedArModel,
            isArEnabled: (isArEnabled === 'true' || isArEnabled === 'on'),
            specifications: parsedSpecifications,
            stock: parsedStock,
            tags: parsedTags,
            isFeatured: (isFeatured === 'true' || isFeatured === 'on'),
            seoData: parsedSeoData,
            vendorId: userId,
            modelStatus: 'not_started',
            isActive: false,
        });

        const newProduct: HydratedDocument<IProduct> = await product.save();
        res.status(201).json(newProduct);
    } catch (error: unknown) {
        console.error('Error creating product:', error);
        cleanupFiles();

        if (error instanceof Error) {
            res.status(400).json({ message: 'Failed to create product.', error: error.message });
        } else {
            res.status(500).json({ message: 'Failed to create product.', error: 'An unknown error occurred.' });
        }
    }
};
router.post('/', verifyToken, isSellerOrAdmin, upload.array('images', 10), createProductHandler);

interface UpdateProductRequestBody {
    name?: string; description?: string; price?: string; originalPrice?: string; discount?: string;
    category?: string; subcategory?: string; type?: string; roomType?: string;
    arModel?: string; isArEnabled?: string; specifications?: string; stock?: string;
    tags?: string; isFeatured?: string; seoData?: string; images?: string;
}

// @route   PUT /api/products/:id
const updateProductHandler: RequestHandler = async (req: Request, res: Response) => {
    const authReq = req as AuthenticatedRequest;
    const productId = authReq.params.id;

    if (!mongoose.Types.ObjectId.isValid(productId)) {
        return res.status(400).json({ message: 'Invalid product ID format.' });
    }

    const {
        name, description, price, originalPrice, discount, category, subcategory, type, roomType,
        arModel, isArEnabled, specifications, stock, tags, isFeatured, seoData
    } = authReq.body as UpdateProductRequestBody;
    const files = authReq.files;
    const userId = authReq.user?._id;

    const cleanupFiles = () => {
        if (Array.isArray(files)) {
            files.forEach(file => { try { fs.unlinkSync(file.path); } catch (e: unknown) { console.error("Error cleaning up local file:", (e as Error).message); } });
        } else if (typeof files === 'object' && files !== null) {
            Object.values(files).flat().forEach((file: Express.Multer.File) => { try { fs.unlinkSync(file.path); } catch (e: unknown) { console.error("Error cleaning up local file:", (e as Error).message); } });
        }
    };

    try {
        if (!userId) { cleanupFiles(); return res.status(401).json({ message: 'Authentication required: User ID not found.' }); }
        if (!mongoose.Types.ObjectId.isValid(userId.toString())) { cleanupFiles(); return res.status(400).json({ message: 'Invalid authenticated user ID format.' }); }

        const product: HydratedDocument<IProduct> | null = await Product.findById(productId).exec();
        if (!product) { cleanupFiles(); return res.status(404).json({ message: 'Product not found.' }); }

        // --- Ownership Check (Seller/Admin Authorization) ---
        if (product.vendorId) {
            const productVendorIdString = (typeof product.vendorId !== 'string' && product.vendorId instanceof Types.ObjectId)
                ? product.vendorId.toString()
                : (product.vendorId && typeof product.vendorId !== 'string' && '_id' in product.vendorId && product.vendorId._id instanceof Types.ObjectId)
                    ? product.vendorId._id.toString() : '';
            const currentUserIdString = userId.toString();

            if (productVendorIdString !== currentUserIdString && authReq.user?.role !== 'admin') {
                cleanupFiles();
                return res.status(403).json({ message: 'Access Denied: You do not own this product or lack admin privileges.' });
            }
        } else if (authReq.user?.role !== 'admin') {
            cleanupFiles();
            return res.status(403).json({ message: 'Access Denied: Product vendor not linked and you lack admin privileges.' });
        }

        if (name) product.name = name;
        if (description) product.description = description;
        if (price) product.price = Number(price);
        if (originalPrice) product.originalPrice = Number(originalPrice);
        if (discount) product.discount = Number(discount);

        if (category) {
            if (!mongoose.Types.ObjectId.isValid(category)) throw new Error('Invalid category ID format.');
            product.category = new mongoose.Types.ObjectId(category);
        }
        if (subcategory) {
            if (!mongoose.Types.ObjectId.isValid(subcategory)) throw new Error('Invalid subcategory ID format.');
            product.subcategory = new mongoose.Types.ObjectId(subcategory);
        } else if (subcategory === '') {
            product.subcategory = undefined;
        }
        if (type) product.type = type as ProductType;
        if (roomType) {
            if (!mongoose.Types.ObjectId.isValid(roomType)) throw new Error('Invalid room type ID format.');
            product.roomType = new mongoose.Types.ObjectId(roomType);
        }

        if (isArEnabled !== undefined) product.isArEnabled = (isArEnabled === 'true' || isArEnabled === 'on');
        if (isFeatured !== undefined) product.isFeatured = (isFeatured === 'true' || isFeatured === 'on');
        if (tags) product.tags = JSON.parse(tags);

        if (arModel) product.arModel = JSON.parse(arModel);
        if (specifications) product.specifications = JSON.parse(specifications);
        if (stock) product.stock = JSON.parse(stock);
        if (seoData) product.seoData = JSON.parse(seoData);

        const updatedImageUrls: IProductImage[] = [];
        const newFilesToUpload = Array.isArray(files) ? files : (typeof files === 'object' && files !== null ? Object.values(files).flat() : []);

        for (const file of newFilesToUpload) {
            const uploadRes = await cloudinary.v2.uploader.upload(file.path, {
                folder: `buildmart/product_images/${userId.toString()}`,
                resource_type: 'image',
            });
            updatedImageUrls.push({ url: uploadRes.secure_url, alt: file.originalname, isPrimary: false } as IProductImage);
            fs.unlinkSync(file.path);
        }

        if (newFilesToUpload.length > 0 || (authReq.body.images && typeof authReq.body.images === 'string')) {
            if (authReq.body.images && typeof authReq.body.images === 'string') {
                const existingImages = JSON.parse(authReq.body.images) as IProductImage[];
                updatedImageUrls.push(...existingImages);
            }
            product.images = updatedImageUrls as mongoose.Types.DocumentArray<IProductImage>;
        }

        const updatedProduct: HydratedDocument<IProduct> = await product.save();
        res.status(200).json(updatedProduct);
    } catch (error: unknown) {
        console.error('Error updating product:', error);
        cleanupFiles();

        if (error instanceof Error) {
            res.status(400).json({ message: 'Failed to update product.', error: error.message });
        } else {
            res.status(500).json({ message: 'Failed to update product.', error: 'An unknown error occurred.' });
        }
    }
};
router.put('/:id', verifyToken, isSellerOrAdmin, upload.array('images', 10), updateProductHandler);

// @route   DELETE /api/products/:id
router.delete('/:id', verifyToken, isSellerOrAdmin, async (req: Request, res: Response) => {
    const authReq = req as AuthenticatedRequest;
    const productId = authReq.params.id;

    if (!mongoose.Types.ObjectId.isValid(productId)) {
        return res.status(400).json({ message: 'Invalid product ID format.' });
    }
    const userId = authReq.user?._id;

    try { 
        if (!userId) { return res.status(401).json({ message: 'Authentication required: User ID not found.' }); }

        const product: HydratedDocument<IProduct> | null = await Product.findById(productId).exec();
        if (!product) { return res.status(404).json({ message: 'Product not found.' }); }

        // --- Ownership Check (Seller/Admin Authorization) ---
        if (product.vendorId) {
            const productVendorIdString = (typeof product.vendorId !== 'string' && product.vendorId instanceof Types.ObjectId)
                ? product.vendorId.toString()
                : (product.vendorId && typeof product.vendorId !== 'string' && '_id' in product.vendorId && product.vendorId._id instanceof Types.ObjectId)
                    ? product.vendorId._id.toString() : '';
            const currentUserIdString = userId.toString();

            if (productVendorIdString !== currentUserIdString && authReq.user?.role !== 'admin') {
                return res.status(403).json({ message: 'Access Denied: You do not own this product or lack admin privileges.' });
            }
        } else if (authReq.user?.role !== 'admin') {
            return res.status(403).json({ message: 'Access Denied: Product vendor not linked and you lack admin privileges.' });
        }

        await product.deleteOne();
        res.status(200).json({ message: 'Product deleted successfully.' });
    } catch (error: unknown) {
        console.error('Error deleting product:', error);
        if (error instanceof Error) {
            res.status(500).json({ message: 'Failed to delete product.', error: error.message });
        } else {
            res.status(500).json({ message: 'Failed to delete product.', error: 'An unknown error occurred.' });
        }
    }
}); // This is the closing parenthesis of the delete route handler

// @route   POST /api/products/:productId/upload-2d-for-3d
router.post(
    '/:productId/upload-2d-for-3d',
    verifyToken,
    isSellerOrAdmin,
    upload.array('product_2d_images', 10),
    async (req: Request, res: Response) => {
        const authReq = req as AuthenticatedRequest;
        const { productId } = authReq.params;
        const files = authReq.files;
        const userId = authReq.user?._id;

        const cleanupFiles = () => {
            if (Array.isArray(files)) {
                files.forEach(file => { try { fs.unlinkSync(file.path); } catch (e: unknown) { console.error("Error cleaning up local file:", (e as Error).message); } });
            } else if (typeof files === 'object' && files !== null) {
                Object.values(files).flat().forEach((file: Express.Multer.File) => { try { fs.unlinkSync(file.path); } catch (e: unknown) { console.error("Error cleaning up local file:", (e as Error).message); } });
            }
        };

        try {
            if (!userId) { cleanupFiles(); return res.status(401).json({ message: 'Authentication required: User ID not found.' }); }
            if (!mongoose.Types.ObjectId.isValid(userId.toString())) { cleanupFiles(); return res.status(400).json({ message: 'Invalid authenticated user ID format.' }); }
            if (!mongoose.Types.ObjectId.isValid(productId)) { cleanupFiles(); return res.status(400).json({ message: 'Invalid product ID format.' }); }

            const product: HydratedDocument<IProduct> | null = await Product.findById(productId).exec();
            if (!product) { cleanupFiles(); return res.status(404).json({ message: 'Product not found.' }); }

            // --- Ownership Check (Seller/Admin Authorization) ---
            if (product.vendorId) {
                const productVendorIdString = (typeof product.vendorId !== 'string' && product.vendorId instanceof Types.ObjectId)
                    ? product.vendorId.toString()
                    : (product.vendorId && typeof product.vendorId !== 'string' && '_id' in product.vendorId && product.vendorId._id instanceof Types.ObjectId)
                        ? product.vendorId._id.toString() : '';
                const currentUserIdString = userId.toString();

                if (productVendorIdString !== currentUserIdString && authReq.user?.role !== 'admin') {
                    cleanupFiles();
                    return res.status(403).json({ message: 'Access Denied: You do not own this product or lack admin privileges.' });
                }
            } else if (authReq.user?.role !== 'admin') {
                cleanupFiles();
                return res.status(403).json({ message: 'Access Denied: Product vendor not linked and you lack admin privileges.' });
            }

            const imageUrls: string[] = [];
            const filesToProcess = Array.isArray(files) ? files : (typeof files === 'object' && files !== null ? Object.values(files).flat() : []);

            if (filesToProcess.length === 0) { cleanupFiles(); return res.status(400).json({ message: 'No 2D images provided for 3D reconstruction.' }); }

            for (const file of filesToProcess) {
                const uploadRes = await cloudinary.v2.uploader.upload(file.path, {
                    folder: `buildmart/product_2d_reconstruction/${productId}`, resource_type: 'image',
                });
                imageUrls.push(uploadRes.secure_url);
                fs.unlinkSync(file.path);
            }

            product.sourceImagesFor3D = imageUrls;
            product.modelStatus = 'pending';
            if (!product.arModel) { product.arModel = { modelUrl: '' } as IARModel; } else { product.arModel.modelUrl = ''; }
            product.isArEnabled = false;
            await product.save();

            (async () => {
                try {
                    const processingProduct: HydratedDocument<IProduct> = await Product.findById(productId).exec() as HydratedDocument<IProduct>;
                    if(processingProduct) {
                        processingProduct.modelStatus = 'processing';
                        await processingProduct.save();
                        console.log(`Product ${productId}: 3D model reconstruction status set to processing.`);
                    }

                    const generatedModelUrl = await simulate3DReconstruction(productId, imageUrls);

                    const finalProduct: HydratedDocument<IProduct> = await Product.findById(productId).exec() as HydratedDocument<IProduct>;
                    if (finalProduct) {
                        if (generatedModelUrl) {
                            if (!finalProduct.arModel) finalProduct.arModel = { modelUrl: '' } as IARModel;
                            finalProduct.arModel.modelUrl = generatedModelUrl;
                            finalProduct.isArEnabled = true;
                            finalProduct.modelStatus = 'completed';
                            await finalProduct.save();
                            console.log(`Product ${productId}: 3D model reconstruction completed and saved.`);
                        } else {
                            finalProduct.modelStatus = 'failed';
                            if (!finalProduct.arModel) finalProduct.arModel = { modelUrl: '' } as IARModel;
                            finalProduct.arModel.modelUrl = '';
                            finalProduct.isArEnabled = false;
                            await finalProduct.save();
                            console.log(`Product ${productId}: 3D reconstruction failed.`);
                        }
                    }
                } catch (reconstructionError: unknown) {
                    console.error(`Error during 3D reconstruction for product ${productId} (background task):`, (reconstructionError as Error).message);
                    const failedProduct: HydratedDocument<IProduct> = await Product.findById(productId).exec() as HydratedDocument<IProduct>;
                    if(failedProduct) {
                        failedProduct.modelStatus = 'failed';
                        if (!failedProduct.arModel) failedProduct.arModel = { modelUrl: '' } as IARModel;
                        failedProduct.arModel.modelUrl = '';
                        failedProduct.isArEnabled = false;
                        await failedProduct.save();
                    }
                }
            })();

            res.status(200).json({
                message: '2D images uploaded successfully. 3D model reconstruction initiated (processing in background).',
                imageUrls,
                modelStatus: product.modelStatus,
            });

        } catch (error: unknown) {
            console.error('Error uploading 2D images for 3D reconstruction:', error);
            cleanupFiles();

            if (error instanceof Error) {
                res.status(500).json({ message: 'Failed to upload 2D images for 3D reconstruction.', error: error.message });
            } else {
                res.status(500).json({ message: 'Failed to upload 2D images for 3D reconstruction.', error: 'An unknown error occurred.' });
            }
        }
    }
);

// @route   GET /api/products/similar/:categoryId
router.get('/similar/:categoryId', async (req: Request<{ categoryId: string }>, res: Response) => {
    if (!mongoose.Types.ObjectId.isValid(req.params.categoryId)) return res.status(400).json({ message: 'Invalid category ID.' });
    try {
        const products: HydratedDocument<IProduct>[] = await Product.find({ isActive: true, category: req.params.categoryId })
            .limit(8)
            .sort({ createdAt: -1 })
            .exec();
        res.json(products);
    } catch (error: unknown) {
        console.error('Error fetching similar products:', error);
        if (error instanceof Error) {
            res.status(500).json({ message: 'Server error', error: error.message });
        } else {
            res.status(500).json({ message: 'Server error', error: 'An unknown error occurred.' });
        }
    }
});

// @route   GET /api/products/recommend/:type
router.get('/recommend/:type', async (req: Request<{ type: string }>, res: Response) => {
    try {
        const type = req.params.type.toLowerCase() as ProductType;
        const recs: HydratedDocument<IProduct>[] = await Product.find({ type: { $regex: type, $options: 'i' }, isActive: true }).limit(6).sort({ price: 1 }).exec();
        res.json(recs);
    } catch (error: unknown) {
        console.error('Error fetching type-based recommendations:', error);
        if (error instanceof Error) {
            res.status(500).json({ message: 'Server error', error: error.message });
        } else {
            res.status(500).json({ message: 'Server error', error: 'An unknown error occurred.' });
        }
    }
});

interface SmartRecommendRequestBody {
    currentProductId?: string;
    roomType?: string;
    productsInScene?: Array<{ id: string }>;
}

// @route   POST /api/products/recommend/smart
router.post('/recommend/smart', async (req: Request<{}, {}, SmartRecommendRequestBody>, res: Response) => {
    const { currentProductId, roomType, productsInScene } = req.body;

    try {
        let recommendations: HydratedDocument<IProduct>[] = [];
        const seenProductIds = new Set(productsInScene?.map((p) => p.id.toString()) || []);

        if (currentProductId) {
            if (!mongoose.Types.ObjectId.isValid(currentProductId)) {
                return res.status(400).json({ message: 'Invalid current product ID format.' });
            }
            const product: HydratedDocument<IProduct> | null = await Product.findById(currentProductId).populate('category').exec();
            if (product) {
                const productCategoryName = (product.category && typeof product.category !== 'string' && 'name' in product.category) ? (product.category as ICategory).name : null;

                if (productCategoryName === 'Living Room Furniture' && product.name.includes('Sofa')) {
                    const coffeeTable: HydratedDocument<IProduct> | null = await Product.findOne({ name: 'Coffee Table (Glass)' }).exec();
                    if (coffeeTable) recommendations.push(coffeeTable);
                    const areaRug: HydratedDocument<IProduct> | null = await Product.findOne({ name: 'Large Area Rug (Geometric)' }).exec();
                    if (areaRug) recommendations.push(areaRug);
                    const floorLamp: HydratedDocument<IProduct> | null = await Product.findOne({ name: 'Minimalist Floor Lamp' }).exec();
                    if (floorLamp) recommendations.push(floorLamp);
                }
            }
        }

        if (roomType) {
            const categoryIdsForRoomType: mongoose.Types.ObjectId[] = [];
            if (roomType === 'living_room') {
                const lrCat: HydratedDocument<ICategory> | null = await Category.findOne({ name: 'Living Room Furniture' }).exec();
                if (lrCat) categoryIdsForRoomType.push(lrCat._id);
                const decorCat: HydratedDocument<ICategory> | null = await Category.findOne({ name: 'Decor' }).exec();
                if (decorCat) categoryIdsForRoomType.push(decorCat._id);
                const lightingCat: HydratedDocument<ICategory> | null = await Category.findOne({ name: 'Lighting' }).exec();
                if (lightingCat) categoryIdsForRoomType.push(lightingCat._id);
            }

            if (categoryIdsForRoomType.length > 0) {
                const productsByRoom: HydratedDocument<IProduct>[] = await Product.find({ category: { $in: categoryIdsForRoomType }, isActive: true }).exec();
                recommendations = recommendations.concat(productsByRoom);
            }
        }

        const featuredProducts: HydratedDocument<IProduct>[] = await Product.find({ isFeatured: true, isActive: true }).limit(2).exec();
        recommendations = recommendations.concat(featuredProducts);

        let uniqueRecommendations: HydratedDocument<IProduct>[] = Array.from(new Set(recommendations.filter(Boolean).map((r: HydratedDocument<IProduct>) => r._id.toString())))
            .map((_id: string) => recommendations.find((r: HydratedDocument<IProduct>) => r._id.toString() === _id))
            .filter((p): p is HydratedDocument<IProduct> => p !== undefined) as HydratedDocument<IProduct>[];

        uniqueRecommendations = uniqueRecommendations.filter((p: HydratedDocument<IProduct>) => !seenProductIds.has(p._id.toString()));

        res.status(200).json(uniqueRecommendations.slice(0, 5));
    } catch (error: unknown) {
        console.error('Error in smart recommendations:', error);
        if (error instanceof Error) {
            res.status(500).json({ message: 'Failed to get smart recommendations.', error: error.message });
        } else {
            res.status(500).json({ message: 'Failed to get smart recommendations.', error: 'An unknown error occurred.' });
        }
    }
});

// @route   GET /api/products/room-type/:room
router.get('/room-type/:room', async (req: Request<{ room: string }>, res: Response) => {
    try {
        const roomName = req.params.room;
        const products: HydratedDocument<IProduct>[] = await Product.find({ isActive: true, roomType: { $regex: new RegExp(roomName, 'i') } })
            .limit(12)
            .sort({ createdAt: -1 })
            .exec();
        res.json(products);
    } catch (error: unknown) {
        console.error('Error fetching room-based products:', error);
        if (error instanceof Error) {
            res.status(500).json({ message: 'Failed to fetch room-based products', error: error.message });
        } else {
            res.status(500).json({ message: 'Failed to fetch room-based products', error: 'An unknown error occurred.' });
        }
    }
});

// @route   POST /api/products/:productId/ask
router.post('/:id/ask', async (req: Request<{ id: string }, {}, { question: string }>, res: Response) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) { return res.status(400).json({ message: 'Invalid product ID format.' }); }
        const { question } = req.body;
        const product: HydratedDocument<IProduct> | null = await Product.findById(req.params.id).exec();
        if (!product) return res.status(404).json({ message: 'Product not found.' });

        // FIX: Ensure category is safely accessed using type guards and instanceof Types.ObjectId
        const categoryName = (product.category && typeof product.category !== 'string' && 'name' in product.category)
            ? (product.category as ICategory).name
            : (product.category instanceof Types.ObjectId)
                ? product.category.toString()
                : 'Unknown';

        const prompt = `Product Name: ${product.name}\nDescription: ${product.description}\nCategory: ${categoryName}\nTags: ${product.tags?.join(', ')}\n\nUser Question: ${question}\n\nAs a helpful assistant for MatX Building Materials, provide a concise and direct answer to the user's question, drawing only from the provided product information. If the information is not available, state that.`;

        const aiRes = await openai.chat.completions.create({
            model: 'gpt-3.5-turbo', messages: [{ role: 'user', content: prompt }], max_tokens: 150, temperature: 0.7,
        });

        const answer = aiRes.choices[0].message?.content?.trim();
        if (!answer) { return res.status(500).json({ error: 'AI could not generate an answer.' }); }

        const newQA: HydratedDocument<IQA> = await QA.create({
            productId: product._id, question: question,
            answer: { text: answer, answeredBy: new mongoose.Types.ObjectId('60c72b2f9c1b4b001c8e4a1a'), answeredAt: new Date() }, // Assuming this ID exists or is a placeholder
            askedAt: new Date(), approved: true, isVisible: true,
        });

        if (!product.qna) { product.qna = new mongoose.Types.DocumentArray([]); }
        product.qna.push(newQA._id);
        await product.save();

        res.json({ question, answer, qnaId: newQA._id });
    } catch (error: unknown) {
        console.error('Failed to get answer from OpenAI:', error);
        if (error instanceof Error) {
            res.status(500).json({ message: 'Failed to get answer', error: error.message });
        } else {
            res.status(500).json({ message: 'Failed to get answer', error: 'An unknown error occurred.' });
        }
    }
});

// @route   GET /api/products/:id/qna
router.get('/:id/qna', async (req: Request<{ id: string }>, res: Response) => {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) { return res.status(400).json({ message: 'Invalid product ID format.' }); }
    const product: HydratedDocument<IProduct> | null = await Product.findById(req.params.id).exec();
    if (!product) return res.status(404).json({ message: 'Product not found.' });

    const qnaItems: HydratedDocument<IQA>[] = await QA.find({ productId: product._id, approved: true, isVisible: true })
        .populate('userId', 'name email')
        .populate('answer.answeredBy', 'name email')
        .sort({ askedAt: -1 })
        .exec();

    res.json(qnaItems);
}
);

// @route   GET /api/products/:id/ai-summary
router.get('/:id/ai-summary', async (req: Request<{ id: string }>, res: Response) => {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) { return res.status(400).json({ message: 'Invalid product ID format.' }); }
    const product: HydratedDocument<IProduct> | null = await Product.findById(req.params.id).exec();
    if (!product) return res.status(404).json({ message: 'Product not found.' });

    if (product.aiSummary) { return res.json({ summary: product.aiSummary }); }

    try {
        const categoryName = (product.category && typeof product.category !== 'string' && 'name' in product.category)
            ? (product.category as ICategory).name
            : (product.category instanceof Types.ObjectId)
                ? product.category.toString()
                : 'Unknown';

        const prompt = `Generate a concise, 2-3 sentence marketing summary for the following building material product:\n\nProduct Name: ${product.name}\nDescription: ${product.description}\nCategory: ${categoryName}\n\nSummary:`;
        const aiRes = await openai.chat.completions.create({
            model: 'gpt-3.5-turbo', messages: [{ role: 'user', content: prompt }], max_tokens: 100, temperature: 0.5,
        });
        const summary = aiRes.choices[0].message?.content?.trim();

        if (summary) { product.aiSummary = summary; await product.save(); res.json({ summary }); }
        else { res.status(500).json({ message: 'Failed to generate AI summary.' }); }
    } catch (error: unknown) {
        console.error('Error generating AI summary:', error);
        if (error instanceof Error) {
            res.status(500).json({ message: 'Failed to generate AI summary.', error: error.message });
        } else {
            res.status(500).json({ message: 'Failed to generate AI summary.', error: 'An unknown error occurred.' });
        }
    }
});

// @route   GET /api/products/:id/ai-faqs
router.get('/:id/ai-faqs', async (req: Request<{ id: string }>, res: Response) => {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) { return res.status(400).json({ message: 'Invalid product ID format.' }); }
    const product: HydratedDocument<IProduct> | null = await Product.findById(req.params.id).exec();
    if (!product) return res.status(404).json({ message: 'Product not found.' });

    if (product.aiFaqs && product.aiFaqs.length > 0) { return res.json(product.aiFaqs); }

    try {
        const categoryName = (product.category && typeof product.category !== 'string' && 'name' in product.category)
            ? (product.category as ICategory).name
            : (product.category instanceof Types.ObjectId)
                ? product.category.toString()
                : 'Unknown';

        const prompt = `Generate 3 frequently asked questions (FAQs) and concise answers (max 2 sentences per answer) for the following product. Output in JSON format like: [{"question": "Q1", "answer": "A1"}, {"question": "Q2", "answer": "A2"}].\n\nProduct Name: ${product.name}\nDescription: ${product.description}\nCategory: ${categoryName}\n\nJSON FAQs:`;
        const aiRes = await openai.chat.completions.create({
            model: 'gpt-3.5-turbo', messages: [{ role: 'user', content: prompt }], max_tokens: 300, temperature: 0.6, response_format: { type: 'json_object' }
        });
        const faqsJsonString = aiRes.choices[0].message?.content?.trim();

        if (faqsJsonString) {
            try {
                const parsedFaqs = JSON.parse(faqsJsonString);
                const faqs: IAiFaq[] = Array.isArray(parsedFaqs) ? parsedFaqs : (parsedFaqs.faqs || []);

                if (faqs && Array.isArray(faqs) && faqs.length > 0) {
                    product.aiFaqs = faqs as mongoose.Types.DocumentArray<IAiFaq>;
                    await product.save();
                    res.json(faqs);
                }
            } catch (parseError) {
                console.error("Failed to parse AI FAQs JSON:", parseError);
            }
        }
        res.status(500).json({ message: 'Failed to generate AI FAQs or invalid format.' });
    } catch (error: unknown) {
        console.error('Error generating AI FAQs:', error);
        if (error instanceof Error) {
            res.status(500).json({ message: 'Failed to generate AI FAQs.', error: error.message });
        } else {
            res.status(500).json({ message: 'Failed to generate AI FAQs.', error: 'An unknown error occurred.' });
        }
    }
});


export default router;