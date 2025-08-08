// src/components/HotspotDisplay.tsx

import React, { useState } from 'react';
import { Html } from '@react-three/drei';
import { motion } from 'framer-motion';
import { Info, X } from 'lucide-react';

import { Hotspot } from '../pages/ARViewerPage';

interface HotspotDisplayProps {
    hotspots: Hotspot[];
    productId: string;
    onHotspotClick?: (productId: string, hotspotName: string) => void;
}

const HotspotDisplay: React.FC<HotspotDisplayProps> = ({ hotspots, productId, onHotspotClick }) => {
    const [activeHotspot, setActiveHotspot] = useState<Hotspot | null>(null);

    return (
        <>
            {hotspots.map((hotspot, index) => (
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
                            onHotspotClick?.(productId, hotspot.name);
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
        </>
    );
};

export default HotspotDisplay;