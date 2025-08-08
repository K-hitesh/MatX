// D:\Building Materials\project\server\seed.ts

import mongoose from 'mongoose';
import dotenv from 'dotenv';
import type {
    IProduct,
    ICategory,
    IProductImage,
    IARModel,
    IProductSpecifications,
    IProductStock,
    IProductRating,
    ISeoData,
    ProductType
} from './types/custom.js';

import Product from './models/Product.js';
import Category from './models/Category.js';

dotenv.config();

const connectDB = async () => {
    try {
        if (!process.env.MONGO_URI) {
            console.error('❌ FATAL ERROR: MONGO_URI environment variable is not defined.');
            process.exit(1);
        }
        await mongoose.connect(process.env.MONGO_URI);
        console.log('✅ MongoDB Connected');
    } catch (error: unknown) {
        console.error('❌ DB Connection Error:', (error as Error).message);
        process.exit(1);
    }
};

const seedProducts = async () => {
    try {
        await Product.deleteMany().exec();
        console.log('🗑️ Old products deleted');

        let category: ICategory | null = await Category.findOne().exec() as any;
        if (!category) {
            category = await Category.create({
                name: 'Cement',
                slug: 'cement',
                description: 'Construction-grade cement for all building needs'
            }) as any;
        }

        // FIX: Add non-null assertion operator (!) to `category._id`
        // TypeScript's control flow doesn't always guarantee `category` is non-null after the `if` block,
        // so we explicitly tell it it's safe here.
        const productsToSeed: Array<Record<string, any>> = [
            {
                name: 'UltraTech Cement Bag',
                description: 'Premium cement for durable construction projects.',
                category: category!._id, // <<< FIX IS HERE: Non-null assertion
                price: 360,
                originalPrice: 400,
                discount: 10,
                images: [
                    { url: 'https://example.com/cement-1.jpg', alt: 'UltraTech Cement Front', isPrimary: true } as any,
                    { url: 'https://example.com/cement-2.jpg', alt: 'UltraTech Cement Side' } as any
                ],
                arModel: {
                    modelUrl: 'https://example.com/ar/ultratech-model.glb',
                    textureUrl: 'https://example.com/ar/ultratech-texture.jpg',
                    scale: { x: 1, y: 1, z: 1 },
                    position: { x: 0, y: 0, z: 0 }
                } as any,
                specifications: {
                    material: 'Concrete Blend',
                    dimensions: {
                        length: 50,
                        width: 30,
                        height: 15,
                        unit: 'cm'
                    },
                    weight: {
                        value: 50,
                        unit: 'kg'
                    },
                    color: 'Gray',
                    brand: 'UltraTech',
                    warranty: '1 year'
                } as any,
                stock: {
                    quantity: 100,
                    unit: 'bag',
                    minOrderQuantity: 1
                } as any,
                rating: {
                    average: 4.5,
                    count: 124
                } as any,
                tags: ['cement', 'ultratech', 'construction'],
                isActive: true,
                isFeatured: true,
                isArEnabled: true,
                seoData: {
                    metaTitle: 'Buy UltraTech Cement Bag Online',
                    metaDescription: 'High-strength UltraTech cement available at best prices.',
                    keywords: ['cement', 'ultratech', 'construction', 'buy online']
                } as any,
                modelStatus: 'completed',
                type: 'building_material' as ProductType
            }
        ];

        await Product.insertMany(productsToSeed);
        console.log('✅ Products seeded successfully');
        process.exit(0);
    } catch (error: unknown) {
        console.error('❌ Seeding failed:', (error as Error).message);
        if (error instanceof Error && (error as any).errors) {
            console.log((error as any).errors);
        } else {
            console.log(error);
        }
        process.exit(1);
    }
};

connectDB().then(seedProducts);