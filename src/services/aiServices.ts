// src/services/aiServices.ts - FINAL COMPREHENSIVE VERSION

import { type Product, type LayoutItem, type SceneAnalysisReport } from '../pages/ARViewerPage';
import { toast } from 'react-hot-toast';
import { BufferGeometry } from 'three';

const SPEECH_SYNTHESIS_VOICE = 'Google UK English Female';

// --- AI SERVICE FUNCTIONS (Simulated) ---

/**
 * Simulates a call to a text-based AI model (e.g., Gemini) to generate a response.
 * @param prompt The text prompt for the AI.
 * @returns A simulated AI-generated text response.
 */
export async function callGeminiAPI(prompt: string): Promise<string> {
    console.log(`AI Service: Calling Gemini API with prompt: "${prompt}"`);
    await new Promise(resolve => setTimeout(500));
    
    if (prompt.includes("which curtain fits best")) {
        return "Based on the ambient light and wall colors, a light grey or off-white sheer curtain would be best to maintain a bright, airy feel while providing privacy.";
    }
    if (prompt.includes("about this product")) {
        return "This is the Damaged Helmet model. It's a high-poly, metallic asset perfect for gaming or tech-themed environments. It has great reflections and detailed textures.";
    }
    return "I'm a helpful AR assistant, how can I assist with your design today?";
}

/**
 * Simulates a call to a video/image-based AI model to classify the room type.
 * @param videoElement The HTMLVideoElement to analyze.
 * @returns A simulated room type string.
 */
let classifyRoomTypeCallCount = 0;
export async function classifyRoomType(videoElement: HTMLVideoElement): Promise<'living_room' | 'bedroom' | 'kitchen' | 'bathroom' | 'hallway' | 'office' | 'unknown'> {
    console.log("AI Service: Simulating room type classification...");
    void videoElement;

    return new Promise(resolve => {
        setTimeout(() => {
            const roomTypes = ['living_room', 'bedroom', 'kitchen', 'living_room', 'office', 'hallway', 'unknown'];
            const simulatedType = roomTypes[classifyRoomTypeCallCount % roomTypes.length];
            classifyRoomTypeCallCount++;

            console.log("Simulated room type:", simulatedType);
            resolve(simulatedType);
        }, 1000);
    });
}

/**
 * Simulates a call to an AI model to detect existing furniture in the room.
 * @param videoElement The HTMLVideoElement to analyze.
 * @returns An array of strings representing detected furniture.
 */
let detectExistingFurnitureCallCount = 0;
export async function detectExistingFurniture(videoElement: HTMLVideoElement): Promise<string[]> {
    console.log("AI Service: Simulating existing furniture detection...");
    void videoElement;

    return new Promise(resolve => {
        setTimeout(() => {
            const furnitureSets = [
                ['sofa', 'coffee table'],
                ['bed', 'nightstand'],
                ['dining table', 'chairs'],
                ['desk', 'chair'],
                ['armchair', 'bookshelf'],
                ['wardrobe'],
                []
            ];
            
            const simulatedDetected = furnitureSets[detectExistingFurnitureCallCount % furnitureSets.length];
            detectExistingFurnitureCallCount++;

            console.log("Simulated detected furniture:", simulatedDetected);
            resolve(simulatedDetected);
        }, 1500);
    });
}

/**
 * Simulates an AI-powered recommendation engine.
 * @param context The current context of the AR session (products, room type).
 * @returns A simulated array of recommended product names.
 */
export async function getAIRecommendations(context: { productsInScene: { id: string, name: string, variant: string }[], roomType: string }): Promise<string[]> {
    console.log("AI Service: Generating product recommendations based on context:", context);
    await new Promise(resolve => setTimeout(1000));
    
    if (context.roomType === 'living_room' && context.productsInScene.some(p => p.name.includes('Sofa'))) {
        return ['Floor Lamp', 'Coffee Table', 'Rug'];
    }
    if (context.roomType === 'bedroom') {
        return ['Nightstand', 'Bed Frame'];
    }
    return ['Wall Art', 'Decorative Plant', 'Table Lamp'];
}

/**
 * Simulates an advanced AI scene analysis that generates a detailed report.
 * @param sceneData A snapshot of the current AR scene.
 * @returns A simulated SceneAnalysisReport object.
 */
export async function getSceneAnalysis(sceneData: any): Promise<SceneAnalysisReport> {
    console.log("AI Service: Performing detailed scene analysis on data:", sceneData);
    await new Promise(resolve => setTimeout(2000));

    const productCount = sceneData.products.length;
    let overallScore = 60 + productCount * 5;
    overallScore = Math.min(100, overallScore);
    
    const feedback: string[] = ["Initial analysis complete."];
    const suggestions: SceneAnalysisReport['suggestions'] = {};
    const firstProductId = sceneData.products[0]?.id;
    const firstProductPos = sceneData.products[0]?.position;

    if (productCount === 1) {
        feedback.push("Your design is off to a great start! Consider adding a few more items to fill the space.");
    }
    if (productCount > 2 && firstProductPos && firstProductPos[1] > -0.4) {
        feedback.push("Products seem to be floating. Try placing them closer to the floor surface for a more realistic look.");
        suggestions.rearrangement = {
            layoutItemId: firstProductId,
            suggestedPosition: [firstProductPos[0], -0.5, firstProductPos[2]],
            reason: "The object is floating. A slight vertical adjustment will improve realism."
        };
    }

    return {
        score: {
            overall: overallScore,
            layout: Math.floor(Math.random() * 40) + 60,
            colorHarmony: Math.floor(Math.random() * 40) + 60,
            spaceUtilization: Math.floor(Math.random() * 40) + 60,
        },
        feedback: feedback,
        suggestions: suggestions
    };
}

/**
 * Simulates an AI-powered layout optimization.
 * @param currentLayout A list of the current products in the scene.
 * @returns A promise resolving to a new, optimized layout.
 */
export async function getAIOptimizedLayout(currentLayout: any[]): Promise<any[]> {
    console.log("AI Service: Optimizing layout with AI...");
    await new Promise(resolve => setTimeout(2500));

    const optimizedLayout = currentLayout.map((item, index) => {
        const spacing = 0.8;
        return {
            ...item,
            position: [-(currentLayout.length - 1) * spacing / 2 + index * spacing, -0.5, item.position[2]],
            rotation: [0, 0, 0],
        };
    });

    console.log("Simulated AI Optimized Layout:", optimizedLayout);
    return optimizedLayout;
}

/**
 * Simulates an AI-powered fit suggestion based on a measured distance.
 * @param measuredDistanceInCm The distance measured by the user in centimeters.
 * @param productDimensions An object containing the product's dimensions.
 * @returns A promise resolving to a message with a fit suggestion.
 */
export async function getAIFitSuggestion(measuredDistanceInCm: number, productDimensions: { width: number, height: number, depth: number }): Promise<{ message: string, isFit: boolean, suggestedScale?: number }> {
    console.log("AI Service: Generating fit suggestion...");
    await new Promise(resolve => setTimeout(1500));

    const productWidth = productDimensions.width;
    const difference = Math.abs(measuredDistanceInCm - productWidth);

    if (difference < 10) {
        const suggestedScale = (measuredDistanceInCm / productWidth) * (productDimensions.width / 100);
        return { message: `This product is a perfect fit for the measured space! Only ${difference.toFixed(1)} cm difference.`, isFit: true, suggestedScale };
    } else if (measuredDistanceInCm > productWidth) {
        return { message: `This product will fit, with ${difference.toFixed(1)} cm of extra space. We recommend a smaller size or complementary item.`, isFit: true };
    } else {
        return { message: `This product is too large for the measured space by ${difference.toFixed(1)} cm. We recommend a smaller size.`, isFit: false };
    }
}


/**
 * Simulates a speech recognition service.
 * @param onResult Callback function for a recognized command.
 * @param onError Callback function for errors.
 */
let recognition: SpeechRecognition | null = null;
let isRecognizing = false;

export function startSpeechRecognition(onResult: (command: string) => void, onError: (error: any) => void): void {
    if (!('SpeechRecognition' in window || 'webkitSpeechRecognition' in window)) {
        toast.error("Speech recognition not supported in your browser.");
        onError(new Error("Speech recognition not supported."));
        return;
    }

    if (isRecognizing) {
        console.log("Speech recognition already active.");
        return;
    }

    const SpeechRecognition = window.SpeechRecognition || (window as any).webkitSpeechRecognition;
    recognition = new SpeechRecognition();
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.lang = 'en-US';

    recognition.onstart = () => {
        isRecognizing = true;
        console.log("Speech recognition started...");
        toast.loading("Listening for your command...", { id: 'speech-rec' });
    };

    recognition.onresult = (event) => {
        const command = event.results[0][0].transcript;
        console.log("Speech recognized:", command);
        toast.dismiss('speech-rec');
        onResult(command);
        isRecognizing = false;
    };

    recognition.onerror = (event) => {
        console.error("Speech recognition error:", event.error);
        toast.dismiss('speech-rec');
        toast.error(`Speech recognition error: ${event.error}.`);
        onError(event.error);
        isRecognizing = false;
    };

    recognition.onend = () => {
        console.log("Speech recognition ended.");
        if (toast.getVisibleToasts().some(t => t.id === 'speech-rec')) {
            toast.dismiss('speech-rec');
        }
        isRecognizing = false;
    };

    recognition.start();
}

export function stopSpeechRecognition() {
    if (recognition && isRecognizing) {
        recognition.stop();
        isRecognizing = false;
        console.log("Speech recognition stopped.");
        toast.dismiss('speech-rec');
    }
}

export function speakText(text: string, onEndCallback?: () => void) {
    console.log(`Speech Service: Speaking text: "${text}"`);
    if ('speechSynthesis' in window) {
        const synthesis = window.speechSynthesis;
        const utterance = new SpeechSynthesisUtterance(text);
        const voices = synthesis.getVoices();
        const selectedVoice = voices.find(voice => voice.name === SPEECH_SYNTHESIS_VOICE);
        if (selectedVoice) {
            utterance.voice = selectedVoice;
        } else {
            console.warn(`Voice "${SPEECH_SYNTHESIS_VOICE}" not found, using default.`);
        }
        utterance.onend = () => {
            console.log("Speech Service: Speech ended.");
            onEndCallback?.();
        };
        utterance.onerror = (event) => {
            console.error("Speech Service: Speech synthesis error:", event.error);
            onEndCallback?.();
        };
        synthesis.speak(utterance);
    } else {
        console.warn('Speech synthesis not supported in this browser.');
        onEndCallback?.();
    }
}