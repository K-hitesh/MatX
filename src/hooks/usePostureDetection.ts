// src/hooks/usePostureDetection.ts
import { useEffect, useRef, useState } from 'react';
import * as poseDetection from '@tensorflow-models/pose-detection';
import '@tensorflow/tfjs-backend-webgl';

export default function usePostureDetection(videoRef: React.RefObject<HTMLVideoElement>) {
  const [posture, setPosture] = useState<'Standing' | 'Sitting' | null>(null);
  const detectorRef = useRef<poseDetection.PoseDetector | null>(null);

  useEffect(() => {
    const loadDetector = async () => {
      await poseDetection.createDetector(poseDetection.SupportedModels.MoveNet, {
        modelType: 'Lightning',
      }).then(detector => (detectorRef.current = detector));
    };

    const detectPosture = async () => {
      if (!videoRef.current || !detectorRef.current) return;

      const poses = await detectorRef.current.estimatePoses(videoRef.current);
      if (poses.length === 0) return;

      const keypoints = poses[0].keypoints;

      const headY = keypoints.find(k => k.name === 'nose')?.y ?? 0;
      const shoulderY = Math.max(
        keypoints.find(k => k.name === 'left_shoulder')?.y ?? 0,
        keypoints.find(k => k.name === 'right_shoulder')?.y ?? 0
      );

      if (headY && shoulderY) {
        const delta = shoulderY - headY;
        const newPosture = delta > 80 ? 'Standing' : 'Sitting';
        setPosture(newPosture);
      }
    };

    loadDetector();

    const interval = setInterval(() => detectPosture(), 1000);
    return () => clearInterval(interval);
  }, [videoRef]);

  return posture;
}
// src/hooks/usePostureDetection.ts
import { useEffect, useRef, useState } from 'react';
import * as poseDetection from '@tensorflow-models/pose-detection';
import '@tensorflow/tfjs-backend-webgl';

export default function usePostureDetection(videoRef: React.RefObject<HTMLVideoElement>) {
  const [posture, setPosture] = useState<'Standing' | 'Sitting' | null>(null);
  const detectorRef = useRef<poseDetection.PoseDetector | null>(null);

  useEffect(() => {
    const loadDetector = async () => {
      await poseDetection.createDetector(poseDetection.SupportedModels.MoveNet, {
        modelType: 'Lightning',
      }).then(detector => (detectorRef.current = detector));
    };

    const detectPosture = async () => {
      if (!videoRef.current || !detectorRef.current) return;

      const poses = await detectorRef.current.estimatePoses(videoRef.current);
      if (poses.length === 0) return;

      const keypoints = poses[0].keypoints;

      const headY = keypoints.find(k => k.name === 'nose')?.y ?? 0;
      const shoulderY = Math.max(
        keypoints.find(k => k.name === 'left_shoulder')?.y ?? 0,
        keypoints.find(k => k.name === 'right_shoulder')?.y ?? 0
      );

      if (headY && shoulderY) {
        const delta = shoulderY - headY;
        const newPosture = delta > 80 ? 'Standing' : 'Sitting';
        setPosture(newPosture);
      }
    };

    loadDetector();

    const interval = setInterval(() => detectPosture(), 1000);
    return () => clearInterval(interval);
  }, [videoRef]);

  return posture;
}
