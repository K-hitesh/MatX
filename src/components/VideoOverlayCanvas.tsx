// src/components/VideoOverlayCanvas.tsx - Production-Ready, Phase 2.2 Final

import React, { useRef, useCallback, useEffect } from 'react';
import * as THREE from 'three';
import { toast } from 'react-hot-toast';
import { getBodyPixSegmentationMask } from '../services/mlServices';

interface VideoOverlayCanvasProps {
    videoRef: React.RefObject<HTMLVideoElement>;
    selectedTextureUrl: string | undefined;
    roomType: 'bathroom' | 'living_room' | 'kitchen' | 'bedroom' | 'main_door';
    isBeforeMode: boolean;
}

const VideoOverlayCanvas: React.FC<VideoOverlayCanvasProps> = ({ videoRef, selectedTextureUrl, roomType, isBeforeMode }) => {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const animationFrameId = useRef<number | null>(null);
    const textureImage = useRef<HTMLImageElement | null>(null);
    const textureLoaded = useRef(false); // Track if texture is loaded

    // Load texture image once and manage its loaded state
    useEffect(() => {
        if (selectedTextureUrl) {
            textureLoaded.current = false; // Reset loaded state
            const img = new Image();
            img.src = selectedTextureUrl;
            img.onload = () => {
                textureImage.current = img;
                textureLoaded.current = true; // Mark as loaded
                console.log(`VideoOverlayCanvas: Texture loaded from ${selectedTextureUrl}`);
            };
            img.onerror = (err) => {
                console.error('VideoOverlayCanvas: Error loading texture:', err);
                toast.error('Failed to load product texture for overlay.');
                textureImage.current = null;
                textureLoaded.current = false;
            };
        } else {
            textureImage.current = null;
            textureLoaded.current = false;
        }
    }, [selectedTextureUrl]);


    const drawFrame = useCallback(async () => {
        const canvas = canvasRef.current;
        const video = videoRef.current;
        if (!canvas || !video || !video.videoWidth || !video.videoHeight || video.paused) {
            // If video not ready/playing, clear canvas and request next frame.
            if (canvas) {
                const ctx = canvas.getContext('2d');
                ctx?.clearRect(0, 0, canvas.width, canvas.height);
            }
            animationFrameId.current = requestAnimationFrame(drawFrame);
            return;
        }

        // Ensure canvas dimensions match video for pixel-perfect rendering
        if (canvas.width !== video.videoWidth || canvas.height !== video.videoHeight) {
            canvas.width = video.videoWidth;
            canvas.height = video.videoHeight;
        }

        const ctx = canvas.getContext('2d');
        if (!ctx) {
            console.error("VideoOverlayCanvas: Could not get 2D context.");
            animationFrameId.current = requestAnimationFrame(drawFrame);
            return;
        }

        // Draw the raw video frame first
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

        // Apply overlay only if not in "before" mode and texture is loaded
        if (!isBeforeMode && textureImage.current && textureLoaded.current) {
            const segmentation = await getBodyPixSegmentationMask(video); // Get segmentation from mlServices

            ctx.save();
            ctx.globalAlpha = 0.8; // Slightly less opaque overlay for better blending

            if (segmentation && segmentation.data) {
                // Create an offscreen canvas to draw the texture
                const textureOffscreenCanvas = document.createElement('canvas');
                textureOffscreenCanvas.width = canvas.width;
                textureOffscreenCanvas.height = canvas.height;
                const textureOffscreenCtx = textureOffscreenCanvas.getContext('2d');

                if (textureOffscreenCtx) {
                    // Draw the selected texture onto the offscreen canvas
                    textureOffscreenCtx.drawImage(textureImage.current, 0, 0, canvas.width, canvas.height);

                    // Create an ImageData for the mask derived from segmentation
                    const maskImageData = textureOffscreenCtx.createImageData(canvas.width, canvas.height);
                    const maskData = maskImageData.data;

                    // BodyPix segmentation output: 0 for background, 1 for person.
                    // We want the texture to appear where it's *background* (value 0)
                    for (let i = 0; i < segmentation.data.length; i++) {
                        const pixelAlphaIndex = i * 4 + 3; // Alpha channel

                        if (segmentation.data[i] === 0) { // If it's a background pixel
                            maskData[pixelAlphaIndex] = 255;   // Fully opaque
                        } else { // If it's a person pixel
                            maskData[pixelAlphaIndex] = 0;     // Fully transparent
                        }
                    }

                    // Apply the mask to the textureOffscreenCanvas
                    textureOffscreenCtx.globalCompositeOperation = 'destination-in'; // Keep content only where mask is opaque
                    textureOffscreenCtx.putImageData(maskImageData, 0, 0);
                    textureOffscreenCtx.globalCompositeOperation = 'source-over'; // Reset composite mode

                    ctx.drawImage(textureOffscreenCanvas, 0, 0); // Draw the masked texture onto the main canvas
                }
            } else {
                // Fallback to simple rectangle overlay if segmentation fails or isn't ready
                // This part now uses roomType for a more adaptive "painting" area
                let overlayX = 0;
                let overlayY = 0;
                let overlayWidth = canvas.width;
                let overlayHeight = canvas.height;

                // Adjust overlay area based on room type for a more realistic simulation
                if (roomType === 'living_room' || roomType === 'kitchen') {
                    overlayY = canvas.height * 0.4; // Covers lower wall/floor
                    overlayHeight = canvas.height * 0.6;
                } else if (roomType === 'bedroom' || roomType === 'bathroom') {
                    overlayX = canvas.width * 0.1;
                    overlayY = canvas.height * 0.05;
                    overlayWidth = canvas.width * 0.8;
                    overlayHeight = canvas.height * 0.8;
                } else if (roomType === 'main_door') {
                    overlayX = canvas.width * 0.3;
                    overlayY = canvas.height * 0.05;
                    overlayWidth = canvas.width * 0.4;
                    overlayHeight = canvas.height * 0.9;
                }
                ctx.drawImage(textureImage.current, overlayX, overlayY, overlayWidth, overlayHeight);
            }
            ctx.restore(); // Restore the canvas context to its state before ctx.save()
        }

        animationFrameId.current = requestAnimationFrame(drawFrame);
    }, [videoRef, isBeforeMode, selectedTextureUrl, roomType]);

    useEffect(() => {
        const video = videoRef.current;
        if (video) {
            // Ensure video plays and loops correctly
            const attemptPlay = () => {
                video.play().catch(error => {
                    console.warn("Video play failed (likely autoplay policy):", error);
                    // Inform user they might need to interact to play video
                    toast('Tap video to play, or allow autoplay in browser settings.', { duration: 5000 });
                });
            };

            // Listen for play/pause/ended events to manage the animation frame loop
            const onPlay = () => {
                if (animationFrameId.current) cancelAnimationFrame(animationFrameId.current);
                animationFrameId.current = requestAnimationFrame(drawFrame);
                console.log("VideoOverlayCanvas: Video started, animation loop initiated.");
            };
            const onPause = () => {
                if (animationFrameId.current) {
                    cancelAnimationFrame(animationFrameId.current);
                    animationFrameId.current = null;
                    console.log("VideoOverlayCanvas: Video paused, animation loop stopped.");
                }
            };
            const onEnded = () => {
                if (animationFrameId.current) {
                    cancelAnimationFrame(animationFrameId.current);
                    animationFrameId.current = null;
                }
                // Loop the video when it ends in video overlay mode
                if (!isBeforeMode && videoRef.current) {
                    videoRef.current.currentTime = 0; // Reset to start
                    attemptPlay(); // Attempt to play again
                    console.log("VideoOverlayCanvas: Video ended, re-looping.");
                }
            };

            video.addEventListener('play', onPlay);
            video.addEventListener('pause', onPause);
            video.addEventListener('ended', onEnded);

            // Attempt to play on mount/update
            attemptPlay();

            return () => {
                if (animationFrameId.current) {
                    cancelAnimationFrame(animationFrameId.current);
                }
                video.removeEventListener('play', onPlay);
                video.removeEventListener('pause', onPause);
                video.removeEventListener('ended', onEnded);
            };
        }
    }, [drawFrame, videoRef, isBeforeMode]);


    const handleCanvasClick = (event: React.MouseEvent<HTMLCanvasElement>) => {
        // This can be expanded in the future for interactive texture swapping on tap
        console.log("Video overlay canvas clicked.");
    };

    return (
        <canvas ref={canvasRef} onClick={handleCanvasClick} className="absolute inset-0 w-full h-full object-cover"></canvas>
    );
};

export default VideoOverlayCanvas;