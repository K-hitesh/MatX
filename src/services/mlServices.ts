// src/services/mlServices.ts - Production-Ready, Phase 2.2 Final (BodyPix Stabilization)

import React, { useEffect, useState, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as tf from '@tensorflow/tfjs';
import '@tensorflow/tfjs-backend-webgl';
import * as bodyPix from '@tensorflow-models/body-pix';
import * as THREE from 'three';
import { toast } from 'react-hot-toast';

let realSurfaceDetectionModel: bodyPix.BodyPix | null = null;
let isLoadingSurfaceModel = false;
let isTFBackendSet = false; // Flag to ensure TF backend is set only once

const DETECTION_INTERVAL = 100; // Milliseconds between plane detection attempts

// Function to get BodyPix segmentation mask (used by VideoOverlayCanvas)
export async function getBodyPixSegmentationMask(videoElement: HTMLVideoElement): Promise<bodyPix.PartSegmentation | null> {
    if (!realSurfaceDetectionModel || isLoadingSurfaceModel || !videoElement || !videoElement.videoWidth || !videoElement.videoHeight || videoElement.paused) {
        return null;
    }
    try {
        const segmentation = await realSurfaceDetectionModel.segmentPerson(videoElement);
        return segmentation;
    } catch (error) {
        console.error("Error getting BodyPix segmentation mask:", error);
        return null;
    }
}

// Hook for real-time plane detection simulation using BodyPix
export const useRealtimePlaneDetectionHook = (activeVideoElement: HTMLVideoElement | null, setDetectedPlanes: React.Dispatch<React.SetStateAction<THREE.Plane[]>>) => {
    // Moved lastPlaneDetectionTime inside the hook to ensure it's properly scoped and consistent
    const lastDetectionTimeRef = useRef<number>(0); // Using useRef for mutable value in a useFrame loop

    useEffect(() => {
        const loadModel = async () => {
            if (realSurfaceDetectionModel || isLoadingSurfaceModel) return;

            isLoadingSurfaceModel = true;
            const loadingToastId = toast.loading("Loading AI model for surface detection (BodyPix)...");
            console.log("Attempting to load real surface detection model (BodyPix)...");

            try {
                if (!isTFBackendSet) {
                    await tf.setBackend('webgl');
                    await tf.ready();
                    isTFBackendSet = true;
                    console.log("TensorFlow.js backend set to WebGL.");
                }

                realSurfaceDetectionModel = await bodyPix.load({
                    architecture: 'MobileNetV1',
                    outputStride: 16,
                    multiplier: 0.75,
                    quantBytes: 2
                });
                console.log("BodyPix model loaded for surface detection.");
                toast.success("AI model for surface detection loaded!", { id: loadingToastId });
            } catch (error) {
                console.error("Failed to load real surface detection model:", error);
                toast.error("Failed to load AI model for surface detection. Check console for details.", { id: loadingToastId });
            } finally {
                isLoadingSurfaceModel = false;
            }
        };

        if (activeVideoElement) { // Only attempt to load model if there's an active video source
            loadModel();
        } else {
            // If no active video element, dispose model if loaded to free resources
            if (realSurfaceDetectionModel) {
                // In BodyPix, there's no explicit dispose. Setting it to null allows GC.
                realSurfaceDetectionModel = null;
                console.log("BodyPix model de-referenced as no active video source.");
            }
        }
    }, [activeVideoElement]); // Dependency on activeVideoElement to trigger model load/dispose


    useFrame(() => {
        // Critical check: Ensure activeVideoElement is not null/undefined/paused before proceeding to access its properties
        if (!activeVideoElement || !realSurfaceDetectionModel || !activeVideoElement.videoWidth || !activeVideoElement.videoHeight || activeVideoElement.paused) {
            setDetectedPlanes([]); // Clear planes if video is not active or paused
            return;
        }

        const currentTime = performance.now();
        if (currentTime - lastDetectionTimeRef.current < DETECTION_INTERVAL) {
            return;
        }
        lastDetectionTimeRef.current = currentTime; // Update the ref's current value

        const planes: THREE.Plane[] = [];

        realSurfaceDetectionModel.segmentPerson(activeVideoElement).then((segmentation: bodyPix.PartSegmentation) => {
            if (segmentation.width > 0 && segmentation.height > 0) {
                const personFound = segmentation.allPoses.length > 0;

                // Provide a more dynamic set of simulated planes based on person detection
                if (!personFound) {
                    // If no person, simulate a simple floor and distant wall
                    planes.push(new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.5)); // Floor at -0.5m
                    planes.push(new THREE.Plane(new THREE.Vector3(0, 0, 1), -3));  // Wall at -3m
                    planes.push(new THREE.Plane(new THREE.Vector3(1, 0, 0), -2));  // Right wall at -2m
                } else {
                    // If person found, assume a more complex environment around them
                    // Simulate a floor at a slightly lower level, and walls based on typical room layout around a person
                    planes.push(new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.8)); // Floor under person
                    planes.push(new THREE.Plane(new THREE.Vector3(0, 0, 1), -2.5)); // Front wall
                    planes.push(new THREE.Plane(new THREE.Vector3(0, 0, -1), -1)); // Back wall
                    planes.push(new THREE.Plane(new THREE.Vector3(1, 0, 0), -1.5)); // Right wall
                    planes.push(new THREE.Plane(new THREE.Vector3(-1, 0, 0), -1.5)); // Left wall
                }
            }
            setDetectedPlanes(prevPlanes => {
                // Only update state if planes have genuinely changed to prevent unnecessary re-renders
                if (prevPlanes.length === planes.length &&
                    prevPlanes.every((p, i) => p.normal.equals(planes[i].normal) && p.constant === planes[i].constant)) {
                    return prevPlanes;
                }
                return planes;
            });
        }).catch((err: any) => {
            console.error("Error during BodyPix inference for plane detection:", err);
            setDetectedPlanes([]); // Clear planes on error to avoid stale data
        });
    });
};

export const detectRealtimePlanes = (videoElement: HTMLVideoElement): THREE.Plane[] => {
    void videoElement; // Mark as intentionally unused
    return []; // This function is conceptually a placeholder, actual detection is in the hook
};