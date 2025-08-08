// src/components/ProductManipulationControls.tsx

import React from 'react';
import { motion } from 'framer-motion';
import { RotateCw, RotateCcw, Plus, Minus, Trash2 } from 'lucide-react';

interface ProductManipulationControlsProps {
    selectedLayoutItemId: string | null;
    handleRotateProduct: (axis: 'x' | 'y' | 'z', direction: 1 | -1) => void;
    handleScaleProduct: (direction: 'up' | 'down') => void;
    handleDeletePlacedProduct: (id: string) => void;
    isInteractive: boolean;
}

const buttonVariants = {
    hover: { scale: 1.05, boxShadow: "0px 4px 10px rgba(0,0,0,0.2)" },
    tap: { scale: 0.95 }
};

const ProductManipulationControls: React.FC<ProductManipulationControlsProps> = ({
    selectedLayoutItemId,
    handleRotateProduct,
    handleScaleProduct,
    handleDeletePlacedProduct,
    isInteractive
}) => {
    if (!selectedLayoutItemId || selectedLayoutItemId === '') {
        return (
            <div className="space-y-2 pt-2 border-t border-gray-200">
                <h4 className="font-medium text-gray-700">No product selected for manipulation.</h4>
                <p className="text-sm text-gray-500">Place a new product or load a layout to enable controls.</p>
            </div>
        );
    }

    return (
        <div className="space-y-2 pt-2 border-t border-gray-200">
            <h4 className="font-medium text-gray-700">Manipulate Selected:</h4>
            <div className="flex gap-2">
                <motion.button
                    onClick={() => handleRotateProduct('y', -1)}
                    className="btn btn-secondary p-2"
                    variants={buttonVariants} whileHover="hover" whileTap="tap" title="Rotate Left"
                    disabled={!isInteractive}
                >
                    <RotateCcw size={18} />
                </motion.button>
                <motion.button
                    onClick={() => handleRotateProduct('y', 1)}
                    className="btn btn-secondary p-2"
                    variants={buttonVariants} whileHover="hover" whileTap="tap" title="Rotate Right"
                    disabled={!isInteractive}
                >
                    <RotateCw size={18} />
                </motion.button>
                <motion.button
                    onClick={() => handleScaleProduct('down')}
                    className="btn btn-secondary p-2"
                    variants={buttonVariants} whileHover="hover" whileTap="tap" title="Scale Down"
                    disabled={!isInteractive}
                >
                    <Minus size={18} />
                </motion.button>
                <motion.button
                    onClick={() => handleScaleProduct('up')}
                    className="btn btn-secondary p-2"
                    variants={buttonVariants} whileHover="hover" whileTap="tap" title="Scale Up"
                    disabled={!isInteractive}
                >
                    <Plus size={18} />
                </motion.button>
                <motion.button
                    onClick={() => handleDeletePlacedProduct(selectedLayoutItemId)}
                    className="btn bg-red-500 text-white p-2 hover:bg-red-600"
                    variants={buttonVariants} whileHover="hover" whileTap="tap" title="Delete Product"
                    disabled={!isInteractive}
                >
                    <Trash2 size={18} />
                </motion.button>
            </div>
        </div>
    );
};

export default ProductManipulationControls;