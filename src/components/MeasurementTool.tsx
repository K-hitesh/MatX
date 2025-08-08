// src/components/MeasurementTool.tsx - FINAL CORRECTED & SYNCHRONIZED VERSION

import React, { useState, useRef, useCallback, useEffect } from 'react';
import { useThree, useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import { motion } from 'framer-motion';
import { X } from 'lucide-react';
import { toast } from 'react-hot-toast';
import { speakText } from '../services/aiServices';

interface MeasurementToolProps {
    isWebcamActive: boolean;
    onReset: () => void;
    onMeasurementTaken: (distance: number) => void;
}

const MeasurementTool: React.FC<MeasurementToolProps> = ({ isWebcamActive, onReset, onMeasurementTaken }) => {
    const [measurePoints, setMeasurePoints] = useState<THREE.Vector3[]>([]);
    const [distance, setDistance] = useState<number | null>(null);
    const { camera, raycaster, gl, scene } = useThree();
    const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 1);
    const pointsRef = useRef<{ x: number; y: number; intersection: THREE.Vector3 }[]>([]);
    const lineRef = useRef<THREE.Line>(null);

    // This useFrame hook provides continuous visual feedback for the line and points
    useFrame(() => {
        if (pointsRef.current.length === 1) {
            const pointer = new THREE.Vector2();
            gl.domElement.addEventListener('mousemove', (event) => {
                pointer.x = (event.clientX / gl.domElement.clientWidth) * 2 - 1;
                pointer.y = -(event.clientY / gl.domElement.clientHeight) * 2 + 1;
            });
            raycaster.setFromCamera(pointer, camera);
    
            const intersection = raycaster.ray.intersectPlane(groundPlane, new THREE.Vector3());
            if (intersection && lineRef.current) {
                const positions = lineRef.current.geometry.attributes.position.array;
                positions[3] = intersection.x;
                positions[4] = intersection.y;
                positions[5] = intersection.z;
                lineRef.current.geometry.attributes.position.needsUpdate = true;
            }
        }
    });

    const handleMeasurementClick = useCallback((event: MouseEvent) => {
        if (!isWebcamActive) {
            toast("Activate camera or select a demo video to use the measurement tool.");
            return;
        }
    
        const pointer = new THREE.Vector2();
        pointer.x = (event.clientX / gl.domElement.clientWidth) * 2 - 1;
        pointer.y = -(event.clientY / gl.domElement.clientHeight) * 2 + 1;
        raycaster.setFromCamera(pointer, camera);
    
        const intersection = raycaster.ray.intersectPlane(groundPlane, new THREE.Vector3());
    
        if (intersection) {
            const newPoints = [...pointsRef.current, { x: event.clientX, y: event.clientY, intersection: intersection }];
            pointsRef.current = newPoints;
            setMeasurePoints(newPoints.map(p => p.intersection));
    
            if (newPoints.length === 2) {
                const dist = newPoints[0].intersection.distanceTo(newPoints[1].intersection);
                const estimatedCm = dist * 100;
                setDistance(estimatedCm);
                toast.success(`Measured: ${estimatedCm.toFixed(2)} cm`);
                onMeasurementTaken(estimatedCm);
                pointsRef.current = [];
                speakText(`Measured distance is approximately ${estimatedCm.toFixed(0)} centimeters.`);
                console.log(`ANALYTICS: Measured distance: ${estimatedCm.toFixed(2)} cm`);
            }
        } else {
            toast('Could not detect a surface for measurement.');
            speakText('Could not detect a surface for measurement.');
        }
    }, [isWebcamActive, raycaster, camera, gl, groundPlane, onMeasurementTaken]);

    const resetMeasurement = useCallback(() => {
        setMeasurePoints([]);
        setDistance(null);
        pointsRef.current = [];
        toast('Measurement tool reset.');
        onReset();
        speakText('Measurement tool reset.');
        console.log("ANALYTICS: Measurement tool reset.");
    }, [onReset]);

    useEffect(() => {
        gl.domElement.addEventListener('click', handleMeasurementClick);
        return () => {
            gl.domElement.removeEventListener('click', handleMeasurementClick);
        };
    }, [handleMeasurementClick, gl]);

    return (
        <>
            {measurePoints.map((point, index) => (
                <mesh key={index} position={point}>
                    <sphereGeometry args={[0.05]} />
                    <meshBasicMaterial color="red" />
                </mesh>
            ))}

            {measurePoints.length === 2 && lineRef.current && (
                <line ref={lineRef}>
                    <bufferGeometry>
                        <bufferAttribute
                            attach="attributes-position"
                            count={2}
                            itemSize={3}
                            array={new Float32Array([
                                measurePoints[0].x, measurePoints[0].y, measurePoints[0].z,
                                measurePoints[1].x, measurePoints[1].y, measurePoints[1].z
                            ])}
                        />
                    </bufferGeometry>
                    <lineBasicMaterial color="red" />
                </line>
            )}

            {distance !== null && (
                <Html
                    position={measurePoints.length === 2 ? new THREE.Vector3().lerpVectors(measurePoints[0], measurePoints[1], 0.5) : [0, 0, 0]}
                    center
                    distanceFactor={10}
                >
                    <motion.div
                        initial={{ opacity: 0, y: -20 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="absolute bottom-10 z-50 p-4 bg-white rounded shadow-lg text-lg font-bold flex items-center"
                    >
                        Distance: {`${distance.toFixed(2)} cm`}
                        <button onClick={resetMeasurement} className="ml-4 text-red-500"><X size={16} /></button>
                    </motion.div>
                </Html>
            )}
        </>
    );
};

export default MeasurementTool;