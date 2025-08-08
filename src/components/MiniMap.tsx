// src/components/MiniMap.tsx - Production-Ready, Phase 2.2 Final

import React, { useRef, useEffect } from 'react';
import * as THREE from 'three';

import { LayoutItem } from '../pages/ARViewerPage';

interface MiniMapProps {
    layoutProducts: LayoutItem[];
    cameraPosition: THREE.Vector3;
    cameraRotation: THREE.Euler;
    roomSize: { width: number; depth: number };
}

const MiniMap: React.FC<MiniMapProps> = ({ layoutProducts, cameraPosition, cameraRotation, roomSize }) => {
    const canvasRef = useRef<HTMLCanvasElement>(null);

    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas) {
            console.warn("MiniMap: Canvas element not found.");
            return;
        }

        const ctx = canvas.getContext('2d');
        if (!ctx) {
            console.error("MiniMap: Could not get 2D rendering context.");
            return;
        }

        // Clear canvas for fresh redraw
        ctx.clearRect(0, 0, canvas.width, canvas.height);

        // --- Configuration for mapping 3D space to 2D canvas ---
        const padding = 20; // Padding from canvas edges
        const effectiveWidth = canvas.width - 2 * padding;
        const effectiveHeight = canvas.height - 2 * padding;

        // Calculate scaling factors to fit room into canvas
        // We want to map 3D X to canvas X, and 3D Z to canvas Y (since map is top-down view)
        const scaleX = effectiveWidth / roomSize.width;
        const scaleZ = effectiveHeight / roomSize.depth; // Using Z for depth, mapping to Y on canvas

        // --- Draw Room Boundaries ---
        ctx.strokeStyle = 'rgba(0, 0, 0, 0.5)';
        ctx.lineWidth = 2;
        // Adjust rectangle position based on padding
        ctx.strokeRect(padding, padding, effectiveWidth, effectiveHeight);


        // --- Draw Placed Products ---
        layoutProducts.forEach(item => {
            // Convert 3D position (X, Z) to 2D map position (mapX, mapY)
            // 3D origin (0,0,0) maps to center of the room.
            // Map: X-axis runs left-right, Y-axis runs up-down.
            // 3D: X-axis runs left-right, Z-axis runs in-out (depth).
            // So, mapX = (item.position[0] + roomSize.width / 2) * scaleX + padding
            //     mapY = (item.position[2] + roomSize.depth / 2) * scaleZ + padding
            const mapX = (item.position[0] + roomSize.width / 2) * scaleX + padding;
            const mapY = (item.position[2] + roomSize.depth / 2) * scaleZ + padding;

            ctx.fillStyle = 'rgba(74, 144, 226, 0.7)'; // Blue for products
            ctx.beginPath();
            ctx.arc(mapX, mapY, 5, 0, Math.PI * 2); // Small circle for product
            ctx.fill();
            ctx.strokeStyle = 'rgba(0, 0, 0, 0.8)';
            ctx.stroke();

            // Optional: Draw product name (ensure it's readable)
            ctx.fillStyle = 'black';
            ctx.font = '8px Arial';
            ctx.fillText(item.product?.name || 'Item', mapX + 7, mapY + 3);
        });

        // --- Draw Camera (User) Position and Orientation ---
        // Convert 3D camera position (X, Z) to 2D map position
        const camMapX = (cameraPosition.x + roomSize.width / 2) * scaleX + padding;
        const camMapY = (cameraPosition.z + roomSize.depth / 2) * scaleZ + padding;

        ctx.fillStyle = 'red';
        ctx.beginPath();
        ctx.arc(camMapX, camMapY, 7, 0, Math.PI * 2); // Larger red circle for camera
        ctx.fill();

        // Draw camera direction (a triangle or arrow)
        ctx.save();
        ctx.translate(camMapX, camMapY);
        // Rotate by camera's Y-rotation. In 3D, camera.rotation.y is yaw.
        // On a 2D top-down map, positive Y rotation means turning right (clockwise from top).
        // Our map's Y-axis is effectively -Z in 3D.
        // If 3D camera looks down -Z (forward), map arrow should point "up".
        // In Three.js, Math.atan2(camera.matrix.elements[8], camera.matrix.elements[10]) gives orientation in XZ plane.
        // For simplicity, we use cameraRotation.y (yaw)
        ctx.rotate(cameraRotation.y); // Positive Y rotation in Three.js is CCW around Y-axis.
                                     // On a top-down map, often positive rotation is CW.
                                     // Adjust sign if direction feels inverted.
        ctx.beginPath();
        ctx.moveTo(0, -10); // Tip of the arrow (pointing "up" on map, which is -Z in 3D relative to camera)
        ctx.lineTo(-5, 5);
        ctx.lineTo(5, 5);
        ctx.closePath();
        ctx.fillStyle = 'red';
        ctx.fill();
        ctx.restore();

    }, [layoutProducts, cameraPosition, cameraRotation, roomSize]); // Redraw when these props change

    return (
        <div className="bg-white p-2 rounded-lg shadow-lg">
            <h4 className="font-semibold text-gray-700 mb-2">Room Mini-Map</h4>
            <canvas ref={canvasRef} width={200} height={200} className="border border-gray-300"></canvas>
        </div>
    );
};

export default MiniMap;