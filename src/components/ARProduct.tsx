// src/components/ARProduct.tsx - FINAL CORRECTED & SYNCHRONIZED VERSION

import React, { useRef, useState, Suspense, useEffect, useCallback } from 'react';
import { useLoader, useFrame, useThree } from '@react-three/fiber';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import { motion } from 'framer-motion';
import { Info, X } from 'lucide-react';
import { toast } from 'react-hot-toast';
import { useDrag } from '@use-gesture/react';

import { Hotspot, Product } from '../pages/ARViewerPage';
import { analyticsService } from '../services/analyticsService';

interface ARProductProps {
    id: string;
    modelUrl: string;
    scale?: { x: number; y: number; z: number };
    position?: THREE.Vector3;
    rotation?: THREE.Euler;
    selectedMaterial?: string;
    selectedTextureUrl?: string;
    hotspots?: Hotspot[];
    onCollisionDetected?: (isColliding: boolean) => void;
    productRef?: React.RefObject<THREE.Group>;
    isInteractive?: boolean;
    onDragEnd?: (id: string, position: THREE.Vector3) => void;
    onSelectProduct?: (id: string) => void;
}

const ARProduct: React.FC<ARProductProps> = ({ id, modelUrl, scale, position, rotation, selectedMaterial, selectedTextureUrl, hotspots, onCollisionDetected, productRef, isInteractive, onDragEnd, onSelectProduct }) => {
    const gltf = useLoader(GLTFLoader, modelUrl);
    const localGroupRef = useRef<THREE.Group>(null);
    const { camera, gl, scene, raycaster } = useThree();
    const [activeHotspot, setActiveHotspot] = useState<Hotspot | null>(null);

    const originalMaterials = useRef(new Map());

    useEffect(() => {
        if (productRef && localGroupRef.current) {
            productRef.current = localGroupRef.current;
        }
    }, [productRef, localGroupRef]);


    useEffect(() => {
        gltf.scene.traverse((child: any) => {
            if (child.isMesh) {
                child.castShadow = true;
                child.receiveShadow = true;

                if (!originalMaterials.current.has(child.uuid)) {
                    originalMaterials.current.set(child.uuid, child.material.clone());
                }

                if (selectedTextureUrl) {
                    const textureLoader = new THREE.TextureLoader();
                    textureLoader.load(selectedTextureUrl, (texture) => {
                        const newMaterial = child.material.clone();
                        newMaterial.map = texture;
                        newMaterial.needsUpdate = true;
                        child.material = newMaterial;
                    }, undefined, (err) => {
                        console.error('Error loading texture:', err);
                        toast.error('Failed to load product texture.');
                    });
                } else if (selectedMaterial) {
                    const newMaterial = child.material.clone();
                    newMaterial.color.set(selectedMaterial);
                    newMaterial.needsUpdate = true;
                    child.material = newMaterial;
                } else {
                    if (originalMaterials.current.has(child.uuid)) {
                        child.material = originalMaterials.current.get(child.uuid);
                        child.material.needsUpdate = true;
                    }
                }
            }
        });
    }, [gltf, selectedTextureUrl, selectedMaterial]);

    const [isDragging, setIsDragging] = useState(false);
    const [dragOffset, setDragOffset] = useState(new THREE.Vector3());

    const onPointerDown = useCallback((event: any) => {
        if (!isInteractive || event.button !== 0 || !localGroupRef.current) return;

        event.stopPropagation();
        onSelectProduct?.(id);

        analyticsService.trackEvent('product_drag_start', {
            productId: id,
            productName: gltf.scene.name || 'Unknown Product', // Ensure name is available
            initial_position: localGroupRef.current.position.toArray(),
            interaction_type: 'mouse_drag'
        }); // Phase 3.5.1: Track drag start

        const intersects = raycaster.intersectObjects([localGroupRef.current], true);
        if (intersects.length > 0) {
            setIsDragging(true);
            gl.domElement.style.cursor = 'grabbing';
            const intersectPoint = intersects[0].point;
            setDragOffset(intersectPoint.sub(localGroupRef.current.position));
        }
    }, [isInteractive, gl, raycaster, onSelectProduct, id, gltf.scene.name]);

    const onPointerMove = useCallback((event: any) => {
        if (!isDragging || !localGroupRef.current) return;

        const pointer = new THREE.Vector2();
        pointer.x = (event.clientX / gl.domElement.clientWidth) * 2 - 1;
        pointer.y = -(event.clientY / gl.domElement.clientHeight) * 2 + 1;
        raycaster.setFromCamera(pointer, camera);

        const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
        const intersection = raycaster.ray.intersectPlane(plane, new THREE.Vector3());

        if (intersection) {
            const newPos = intersection.sub(dragOffset);
            localGroupRef.current.position.copy(newPos);
        }
    }, [isDragging, camera, raycaster, gl, dragOffset]);

    const onPointerUp = useCallback(() => {
        if (isDragging && localGroupRef.current && onDragEnd) {
            onDragEnd(id, localGroupRef.current.position.clone());
            toast.success("Product moved!");
            analyticsService.trackEvent('product_drag_end', {
                productId: id,
                productName: gltf.scene.name || 'Unknown Product',
                final_position: localGroupRef.current.position.toArray(),
                interaction_type: 'mouse_drag'
            }); // Phase 3.5.1: Track drag end
        }
        setIsDragging(false);
        gl.domElement.style.cursor = 'grab';
    }, [isDragging, gl, onDragEnd, id, gltf.scene.name]);

    useEffect(() => {
        if (isInteractive) {
            gl.domElement.addEventListener('pointerdown', onPointerDown);
            gl.domElement.addEventListener('pointermove', onPointerMove);
            gl.domElement.addEventListener('pointerup', onPointerUp);
            gl.domElement.addEventListener('pointerleave', onPointerUp);
            gl.domElement.style.cursor = 'grab';
        } else {
            gl.domElement.style.cursor = 'default';
        }
        return () => {
            gl.domElement.removeEventListener('pointerdown', onPointerDown);
            gl.domElement.removeEventListener('pointermove', onPointerMove);
            gl.domElement.removeEventListener('pointerup', onPointerUp);
            gl.domElement.removeEventListener('pointerleave', onPointerUp);
            gl.domElement.style.cursor = 'default';
        };
    }, [isInteractive, gl, onPointerDown, onPointerMove, onPointerUp]);


    return (
        <group
            ref={localGroupRef}
            position={position || [0, 0, 0]}
            rotation={rotation || [0, 0, 0]}
            scale={[scale?.x || 1, scale?.y || 1, scale?.z || 1]}
        >
            <primitive object={gltf.scene} />

            {hotspots && hotspots.map((hotspot, index) => (
                <Html
                    key={index}
                    position={[hotspot.position.x, hotspot.position.y, hotspot.position.z]}
                    center
                    distanceFactor={10}
                >
                    <div
                        className="w-6 h-6 bg-blue-500 rounded-full flex items-center justify-center cursor-pointer hover:bg-blue-600 transition-colors shadow-md"
                        onClick={() => {
                            setActiveHotspot(hotspot);
                            analyticsService.trackEvent('product_hotspot_clicked', {
                                productId: id,
                                productName: gltf.scene.name || 'Unknown Product',
                                hotspot_name: hotspot.name,
                                hotspot_info: hotspot.info
                            }); // Phase 3.5.1: Track hotspot click
                        }}
                    >
                        <Info size={16} color="white" />
                    </div>
                    {activeHotspot === hotspot && (
                        <motion.div
                            initial={{ opacity: 0, scale: 0.8 }}
                            animate={{ opacity: 1, scale: 1 }}
                            exit={{ opacity: 0, scale: 0.8 }}
                            className="absolute bg-white text-gray-800 p-3 rounded-lg shadow-lg -mt-10 ml-8 whitespace-nowrap"
                        >
                            <p className="font-semibold">{hotspot.name}</p>
                            <p className="text-sm">{hotspot.info}</p>
                            <button onClick={() => setActiveHotspot(null)} className="absolute top-1 right-1 text-gray-500 hover:text-gray-700">
                                <X size={16} />
                            </button>
                        </motion.div>
                    )}
                </Html>
            ))}
        </group>
    );
};

export default ARProduct;