// src/components/SceneConfig.tsx

import React, { useEffect } from 'react';
import { useThree } from '@react-three/fiber';
import * as THREE from 'three';

const SceneConfig = () => {
    const { gl } = useThree();
    useEffect(() => {
        gl.shadowMap.enabled = true;
        gl.shadowMap.type = THREE.PCFSoftShadowMap; // Softer shadows
        gl.toneMapping = THREE.ACESFilmicToneMapping; // Cinematic tone mapping
        gl.toneMappingExposure = 1.2; // Adjust exposure
        gl.outputEncoding = THREE.sRGBEncoding; // Correct color space
    }, [gl]);
    return null;
};

export default SceneConfig;