// src/components/SurfaceSnapper.tsx - FINAL CORRECTED & SYNCHRONIZED VERSION

import React, { useRef, useCallback, useEffect } from 'react';
import { useThree, useFrame } from '@react-three/fiber';
import { useGLTF, Plane } from '@react-three/drei';
import * as THREE from 'three';
import { useXR } from '@react-three/xr';
import { toast } from 'react-hot-toast';
import { speakText } from '../services/aiServices';
import { type Product } from '../pages/ARViewerPage';

interface SurfaceSnapperProps {
    onPlaceProduct: (position: THREE.Vector3, rotation: THREE.Euler, scale: number) => void;
    isWebcamActive: boolean;
    placementMode: 'free' | 'floor' | 'wall' | 'advanced-snap';
    onCollisionDetected: (isColliding: boolean) => void;
    productRef: React.RefObject<THREE.Group>;
    selectedProduct: Product | null;
    selectedProductScale: number;
    detectedRealPlanes: THREE.Plane[];
    gameModeActive: boolean;
    measurementMode: boolean;
    inWebXrSession: boolean;
    xrSessionRef: React.MutableRefObject<XRSession | null>;
}

const SurfaceSnapper: React.FC<SurfaceSnapperProps> = ({
    onPlaceProduct,
    isWebcamActive,
    placementMode,
    onCollisionDetected,
    productRef,
    selectedProduct,
    selectedProductScale,
    detectedRealPlanes,
    gameModeActive,
    measurementMode,
    inWebXrSession,
    xrSessionRef,
}) => {
    const { camera, raycaster, gl, scene } = useThree();
    const markerRef = useRef<THREE.Mesh>(null);
    const [reticleModel, setReticleModel] = useState<any>(null);
    
    const xrHitTestSourceRef = useRef<XRHitTestSource | null>(null);
    const xrReferenceSpaceRef = useRef<XRReferenceSpace | null>(null);
    const { isPresenting, xr } = useXR();

    useEffect(() => {
        const loader = new GLTFLoader();
        loader.load('https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Models/master/2.0/BoxAnimated/glTF/BoxAnimated.gltf', (gltf) => {
            setReticleModel(gltf.scene);
        });
    }, []);

    useEffect(() => {
        const setupHitTest = async () => {
            if (!isPresenting) {
                return;
            }
            try {
                const viewerSpace = await xr.session.requestReferenceSpace('viewer');
                xrHitTestSourceRef.current = await xr.session.requestHitTestSource!({ space: viewerSpace });
                xrReferenceSpaceRef.current = await xr.session.requestReferenceSpace('local-floor');
            } catch (e) {
                console.error("Failed to set up XR Hit Test Source:", e);
                toast.error("Failed to set up AR placement. Please ensure your device supports AR.");
            }
        };

        setupHitTest();

        return () => {
            if (xrHitTestSourceRef.current) {
                xrHitTestSourceRef.current.cancel();
                xrHitTestSourceRef.current = null;
            }
        };
    }, [isPresenting, xr.session]);


    useFrame((state) => {
        if (!selectedProduct || !selectedProduct.isArEnabled || !isWebcamActive || gameModeActive || measurementMode) {
            if (markerRef.current) markerRef.current.visible = false;
            return;
        }

        if (markerRef.current) markerRef.current.visible = true;

        let placementHitPoint: THREE.Vector3 | null = null;
        let placementRotation: THREE.Euler | null = null;

        if (isPresenting && xrHitTestSourceRef.current && xrReferenceSpaceRef.current) {
            const xrFrame = state.xr.getFrame();
            if (xrFrame) {
                const hitTestResults = xrFrame.getHitTestResults(xrHitTestSourceRef.current);
                if (hitTestResults.length > 0) {
                    const hit = hitTestResults[0];
                    const pose = hit.getPose(xrReferenceSpaceRef.current);
                    if (pose) {
                        placementHitPoint = new THREE.Vector3().copy(pose.transform.position as any as THREE.Vector3);
                        placementRotation = new THREE.Euler().setFromQuaternion(pose.transform.orientation as any as THREE.Quaternion);
                    }
                }
            }
        }

        if (!placementHitPoint) {
            const floorPlaneIntersection = detectedRealPlanes.find(p => Math.abs(p.normal.y - 1) < 0.1);

            if (floorPlaneIntersection) {
                const intersections = raycaster.intersectObjects(scene.children);
                const hit = intersections.find(i => (i.object as THREE.Mesh).name === 'FloorPlane');
                if (hit) {
                    placementHitPoint = hit.point.clone();
                    placementRotation = new THREE.Euler(-Math.PI / 2, 0, 0);
                } else {
                    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.5);
                    const intersection = raycaster.ray.intersectPlane(plane, new THREE.Vector3());
                    if (intersection) {
                        placementHitPoint = intersection.clone();
                        placementRotation = new THREE.Euler(-Math.PI / 2, 0, 0);
                    }
                }
            } else {
                const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.5);
                const intersection = raycaster.ray.intersectPlane(plane, new THREE.Vector3());
                if (intersection) {
                    placementHitPoint = intersection.clone();
                    placementRotation = new THREE.Euler(-Math.PI / 2, 0, 0);
                }
            }
        }

        if (markerRef.current && placementHitPoint) {
            markerRef.current.position.copy(placementHitPoint);
            markerRef.current.position.y += 0.01;

            if (placementRotation) {
                markerRef.current.rotation.copy(placementRotation);
            }

            if (placementMode === 'advanced-snap') {
                markerRef.current.position.x = Math.round(markerRef.current.position.x * 2) / 2;
                markerRef.current.position.z = Math.round(markerRef.current.position.z * 2) / 2;
                toast("Advanced Snap Active: Position adjusted to grid.", { duration: 1000 });
            } else if (placementMode === 'floor' && placementRotation) {
                 const upVector = new THREE.Vector3(0, 1, 0).applyQuaternion(markerRef.current.quaternion);
                 if (upVector.y < 0.9) {
                    toast("Floor Snap Active: Please aim at a horizontal surface.", { duration: 1000 });
                 }
            }

            let collision = false;
            if (productRef.current) {
                const bbox1 = new THREE.Box3().setFromObject(productRef.current);
                for (const item of scene.children) {
                    if (item instanceof THREE.Group && item.uuid !== productRef.current.uuid) {
                        const bbox2 = new THREE.Box3().setFromObject(item);
                        if (bbox1.intersectsBox(bbox2)) {
                            collision = true;
                            break;
                        }
                    }
                }
            }
            onCollisionDetected(collision);
        } else {
            if (markerRef.current) markerRef.current.visible = false;
            onCollisionDetected(false);
        }
    });

    const handleClickToPlace = useCallback(async (event: MouseEvent) => {
        if (!isWebcamActive || !selectedProduct || !selectedProduct.isArEnabled || gameModeActive || measurementMode) return;
        let finalPosition = new THREE.Vector3();
        let finalRotation = new THREE.Euler(0, 0, 0);
        let placed = false;

        if (isPresenting && xrHitTestSourceRef.current && xrReferenceSpaceRef.current) {
            const xrFrame = (gl.xr as any).getFrame();
            if (xrFrame) {
                const hitTestResults = xrFrame.getHitTestResults(xrHitTestSourceRef.current);
                if (hitTestResults.length > 0) {
                    const hit = hitTestResults[0];
                    const pose = hit.getPose(xrReferenceSpaceRef.current);
                    if (pose) {
                        finalPosition.copy(pose.transform.position as any as THREE.Vector3);
                        finalRotation.copy(new THREE.Euler().setFromQuaternion(pose.transform.orientation as any as THREE.Quaternion));
                        placed = true;
                    }
                }
            }
        }

        if (!placed && markerRef.current && markerRef.current.visible) {
            finalPosition.copy(markerRef.current.position);
            finalRotation.copy(markerRef.current.rotation);
            placed = true;
        }

        if (placed) {
            if (placementMode === 'advanced-snap') {
                finalPosition.x = Math.round(finalPosition.x * 2) / 2;
                finalPosition.z = Math.round(finalPosition.z * 2) / 2;
            } else if (placementMode === 'floor') {
                finalRotation.set(-Math.PI / 2, 0, 0);
            } else if (placementMode === 'wall') {
                finalRotation.set(camera.rotation.x, camera.rotation.y, camera.rotation.z);
            }

            onPlaceProduct(finalPosition, finalRotation, selectedProductScale);
            speakText(`Placed ${selectedProduct.name} onto the detected surface.`);
        } else {
            toast.error("Could not find a surface to place the product. Make sure the camera is active and pointing at a flat surface.");
            speakText("Could not find a surface to place the product. Make sure the camera is active and pointing at a flat surface.");
        }
    }, [isWebcamActive, selectedProduct, gameModeActive, measurementMode, onPlaceProduct, selectedProductScale, placementMode, isPresenting, xrHitTestSourceRef, xrReferenceSpaceRef, gl, camera]);

    useEffect(() => {
        gl.domElement.addEventListener('click', handleClickToPlace);
        return () => {
            gl.domElement.removeEventListener('click', handleClickToPlace);
        };
    }, [handleClickToPlace, gl]);

    return (
        <>
            {reticleModel && (
                <primitive
                    ref={markerRef}
                    object={reticleModel.clone()}
                    scale={0.1}
                    castShadow
                    receiveShadow
                />
            )}
        </>
    );
};

export default SurfaceSnapper;