// src/components/ARCanvasContent.tsx - FINAL COMPREHENSIVE VERSION

import React, { Suspense, useRef } from 'react';
import { useThree, useFrame } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import { useXR } from '@react-three/xr';

// Import local 3D components
import ARProduct from './ARProduct';
import FloorPlane from './FloorPlane';
import SceneConfig from './SceneConfig';
import MeasurementTool from './MeasurementTool';
import SurfaceSnapper from './SurfaceSnapper';

// Import services
import { useRealtimePlaneDetectionHook } from '../services/mlServices';
import { type Product, type LayoutItem } from '../pages/ARViewerPage';

interface ARCanvasContentProps {
    productRef: React.RefObject<THREE.Group>;
    isInteractive: boolean;
    onDragEnd: (id: string, newPosition: THREE.Vector3, newRotation?: THREE.Euler, newScale?: number) => void;
    onSelectProduct: (id: string) => void;
    layoutProducts: LayoutItem[];
    memoryId: string | undefined;
    gameModeActive: boolean;
    measurementMode: boolean;
    onMeasurementReset: () => void;
    onMeasurementTaken: (distance: number) => void;
    placementMode: 'free' | 'floor' | 'wall' | 'advanced-snap';
    onPlaceProduct: (position: THREE.Vector3, rotation: THREE.Euler, scale: number) => void;
    selectedProduct: Product | null;
    selectedProductScale: number;
    onCollisionDetected: (isColliding: boolean) => void;
    setDetectedPlanes: React.Dispatch<React.SetStateAction<THREE.Plane[]>>;
    detectedRealPlanes: THREE.Plane[];
    selectedLayoutItemId: string | null;
    setCameraPosition: React.Dispatch<React.SetStateAction<THREE.Vector3>>;
    setCameraRotation: React.Dispatch<React.SetStateAction<THREE.Euler>>;
    activeVideoElement: HTMLVideoElement | null;
    inWebXrSession: boolean;
    xrSessionRef: React.MutableRefObject<XRSession | null>;
    onProductCompatibility: (isCompatible: boolean, message: string) => void;
}

const ARCanvasContent: React.FC<ARCanvasContentProps> = ({
    productRef,
    isInteractive,
    onDragEnd,
    onSelectProduct,
    layoutProducts,
    memoryId,
    gameModeActive,
    measurementMode,
    onMeasurementReset,
    onMeasurementTaken,
    placementMode,
    onPlaceProduct,
    selectedProduct,
    selectedProductScale,
    onCollisionDetected,
    setDetectedPlanes,
    detectedRealPlanes,
    selectedLayoutItemId,
    setCameraPosition,
    setCameraRotation,
    activeVideoElement,
    inWebXrSession,
    xrSessionRef,
    onProductCompatibility
}) => {
    const { gl, camera, scene } = useThree();
    const xrHitTestSourceRef = useRef<XRHitTestSource | null>(null);
    const xrReferenceSpaceRef = useRef<XRReferenceSpace | null>(null);
    const directionalLightRef = useRef<THREE.DirectionalLight>(null);
    const ambientLightRef = useRef<THREE.AmbientLight>(null);
    const { isPresenting, xr } = useXR();

    // Use WebXR if session is active, otherwise fallback to BodyPix simulation
    useRealtimePlaneDetectionHook(inWebXrSession ? null : activeVideoElement, setDetectedPlanes);

    React.useEffect(() => {
        const setupXr = async () => {
            if (!inWebXrSession || !xrSessionRef.current) {
                if (xrHitTestSourceRef.current) {
                    xrHitTestSourceRef.current.cancel();
                    xrHitTestSourceRef.current = null;
                }
                gl.xr.setSession(null);
                return;
            }
            try {
                const viewerSpace = await xrSessionRef.current.requestReferenceSpace('viewer');
                xrHitTestSourceRef.current = await xrSessionRef.current.requestHitTestSource!({ space: viewerSpace });
                xrReferenceSpaceRef.current = await xrSessionRef.current.requestReferenceSpace('local-floor');
                gl.xr.setSession(xrSessionRef.current);
            } catch (e) {
                console.error("ARCanvasContent: Failed to set up WebXR for hit testing/planes:", e);
                xrHitTestSourceRef.current = null;
                xrReferenceSpaceRef.current = null;
                gl.xr.setSession(null);
            }
        };
        setupXr();
        return () => {
            if (xrHitTestSourceRef.current) {
                xrHitTestSourceRef.current.cancel();
                xrHitTestSourceRef.current = null;
            }
        };
    }, [inWebXrSession, xrSessionRef, gl]);

    useFrame((state) => {
        setCameraPosition(camera.position);
        setCameraRotation(camera.rotation);

        if (isPresenting && xrReferenceSpaceRef.current) {
            const xrFrame = state.xr.getFrame();
            if (!xrFrame) return;

            const viewerPose = xrFrame.getViewerPose(xrReferenceSpaceRef.current);
            if (viewerPose) {
                camera.position.copy(viewerPose.transform.position as any as THREE.Vector3);
                camera.quaternion.copy(viewerPose.transform.orientation as any as THREE.Quaternion);
                camera.updateMatrixWorld();
            }

            if (xrFrame.lightEstimate && directionalLightRef.current && ambientLightRef.current) {
                const lightEstimate = xrFrame.lightEstimate;
                const lightDirection = lightEstimate.primaryLightDirection;
                const lightIntensity = lightEstimate.primaryLightIntensity;
                const sh = lightEstimate.sphericalHarmonics;

                if (directionalLightRef.current) {
                    directionalLightRef.current.position.copy(lightDirection as any as THREE.Vector3).multiplyScalar(-1);
                    directionalLightRef.current.intensity = lightIntensity * 2;
                }
                
                if (ambientLightRef.current) {
                    const ambientColor = new THREE.Color(
                        Math.max(0, sh.coefficients[0].x),
                        Math.max(0, sh.coefficients[0].y),
                        Math.max(0, sh.coefficients[0].z)
                    ).multiplyScalar(0.5);

                    ambientLightRef.current.color.copy(ambientColor);
                    ambientLightRef.current.intensity = 0.5;
                }
            } else if (directionalLightRef.current && ambientLightRef.current) {
                directionalLightRef.current.position.set(5, 10, 5);
                directionalLightRef.current.intensity = 1;
                ambientLightRef.current.color.set(0xffffff);
                ambientLightRef.current.intensity = 0.5;
            }

            const detectedXrPlanes: THREE.Plane[] = [];
            if (xrFrame.detectedPlanes) {
                xrFrame.detectedPlanes.forEach((xrPlane: XRPlane) => {
                    const planePose = xrFrame.getPose(xrPlane.planeSpace, xrReferenceSpaceRef.current!);
                    if (planePose) {
                        const planeNormal = new THREE.Vector3(0, 1, 0).applyQuaternion(planePose.transform.orientation as any as THREE.Quaternion);
                        const planeConstant = -planePose.transform.position.dot(planeNormal);
                        detectedXrPlanes.push(new THREE.Plane(planeNormal, planeConstant));
                    }
                });
            }
            setDetectedPlanes(detectedXrPlanes.length > 0 ? detectedXrPlanes : []);
        } else {
            if (directionalLightRef.current && ambientLightRef.current) {
                directionalLightRef.current.position.set(5, 10, 5);
                directionalLightRef.current.intensity = 1;
                ambientLightRef.current.color.set(0xffffff);
                ambientLightRef.current.intensity = 0.5;
            }
        }
    });

    return (
        <>
            <SceneConfig />

            <ambientLight ref={ambientLightRef} intensity={0.5} color={0xffffff} />
            <directionalLight
                ref={directionalLightRef}
                position={[5, 10, 5]}
                intensity={1}
                castShadow
                shadow-mapSize-width={2048}
                shadow-mapSize-height={2048}
                shadow-camera-near={0.5}
                shadow-camera-far={50}
            />
            <spotLight position={[10, 10, 10]} angle={0.15} penumbra={1} intensity={1} castShadow />
            <pointLight position={[-10, -10, -10]} intensity={0.5} />

            <FloorPlane detectedPlanes={detectedRealPlanes} inWebXrSession={inWebXrSession} />

            <Suspense fallback={null}>
                {layoutProducts.map((item) => (
                    <ARProduct
                        key={item.id}
                        id={item.id}
                        modelUrl={item.modelUrl}
                        scale={{ x: item.scale, y: item.scale, z: item.scale }}
                        position={new THREE.Vector3(item.position[0], item.position[1], item.position[2])}
                        rotation={new THREE.Euler(item.rotation[0], item.rotation[1], item.rotation[2])}
                        selectedTextureUrl={item.product?.variants?.find(v => v.name === item.variantId)?.textureUrl}
                        selectedMaterial={item.product?.variants?.find(v => v.name === item.variantId)?.color}
                        hotspots={item.product?.hotspots}
                        onCollisionDetected={onCollisionDetected}
                        productRef={selectedProduct && selectedProduct.isArEnabled && item.id === selectedLayoutItemId ? productRef : undefined}
                        isInteractive={isInteractive}
                        onDragEnd={onDragEnd}
                        onSelectProduct={onSelectProduct}
                    />
                ))}
            </Suspense>

            {measurementMode ? (
                <MeasurementTool
                    isWebcamActive={!!activeVideoElement}
                    onReset={onMeasurementReset}
                    onMeasurementTaken={onMeasurementTaken}
                />
            ) : (
                !memoryId && selectedProduct && selectedProduct.isArEnabled && !gameModeActive && (
                    <SurfaceSnapper
                        onPlaceProduct={onPlaceProduct}
                        isWebcamActive={!!activeVideoElement}
                        placementMode={placementMode}
                        onCollisionDetected={onCollisionDetected}
                        productRef={productRef}
                        selectedProduct={selectedProduct}
                        selectedProductScale={typeof selectedProductScale === 'number' ? selectedProductScale : 0.5}
                        detectedRealPlanes={detectedRealPlanes}
                        gameModeActive={gameModeActive}
                        measurementMode={measurementMode}
                        inWebXrSession={inWebXrSession}
                        xrSessionRef={xrSessionRef}
                        onProductCompatibility={onProductCompatibility}
                    />
                )
            )}

            {!isPresenting && <OrbitControls />}
        </>
    );
};

export default ARCanvasContent;