// src/components/FloorPlane.tsx - Production-Ready, Phase 2.2 Final

import React, { useRef, useEffect } from 'react';
import { useThree } from '@react-three/fiber';
import * as THREE from 'three';

interface FloorPlaneProps {
    detectedPlanes: THREE.Plane[]; // Can contain BodyPix simulated planes or real XRPlanes
    inWebXrSession: boolean; // Indicates if a WebXR session is active
}

const FloorPlane: React.FC<FloorPlaneProps> = ({ detectedPlanes, inWebXrSession }) => {
    const meshRef = useRef<THREE.Mesh>(null);

    useEffect(() => {
        if (meshRef.current) {
            let foundGroundPlane = false;

            // Prioritize WebXR detected planes if in an XR session
            if (inWebXrSession && detectedPlanes.length > 0) {
                // Find a horizontal plane that is relatively flat (ground)
                const xrGroundPlane = detectedPlanes.find(plane => Math.abs(plane.normal.y - 1) < 0.1); // Look for up-facing normal

                if (xrGroundPlane) {
                    // Position the mesh based on the real XRPlane data
                    const quaternion = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), xrGroundPlane.normal);
                    const position = new THREE.Vector3().copy(xrGroundPlane.normal).multiplyScalar(-xrGroundPlane.constant);

                    meshRef.current.position.copy(position);
                    meshRef.current.quaternion.copy(quaternion);
                    meshRef.current.visible = true;
                    foundGroundPlane = true;
                    console.log("FloorPlane: Aligned with REAL WebXR ground plane.");
                } else {
                    // If no perfect horizontal XR plane, hide or show a generic fallback for WebXR
                    // console.log("FloorPlane: No horizontal WebXR plane detected, falling back or hiding.");
                    meshRef.current.visible = false; // Hide if no real plane
                }
            }

            // Fallback to BodyPix simulated planes if not in XR or XR couldn't find a plane
            if (!foundGroundPlane) {
                const bodyPixGroundPlane = detectedPlanes.find(plane => Math.abs(plane.normal.y - 1) < 0.1); // Check for BodyPix inferred ground
                if (bodyPixGroundPlane) {
                    const quaternion = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), bodyPixGroundPlane.normal);
                    const position = new THREE.Vector3().copy(bodyPixGroundPlane.normal).multiplyScalar(-bodyPixGroundPlane.constant);

                    meshRef.current.position.copy(position);
                    meshRef.current.quaternion.copy(quaternion);
                    meshRef.current.visible = true;
                    console.log("FloorPlane: Aligned with BodyPix simulated ground plane.");
                } else {
                    // Default conceptual plane if no suitable detected plane at all
                    meshRef.current.position.set(0, -1, 0);
                    meshRef.current.rotation.set(-Math.PI / 2, 0, 0); // Equivalent to pointing down
                    meshRef.current.visible = true;
                    console.log("FloorPlane: Using default conceptual plane (no suitable detected plane).");
                }
            }
        }
    }, [detectedPlanes, inWebXrSession]); // Re-run effect when detectedPlanes or inWebXrSession changes

    return (
        <mesh ref={meshRef} receiveShadow>
            <planeGeometry args={[100, 100]} />
            <shadowMaterial opacity={0.5} />
        </mesh>
    );
};

export default FloorPlane;