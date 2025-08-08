import React, { useState, useEffect, Suspense, useRef } from 'react';
import { useParams, Link } from 'react-router-dom';
import { Canvas, useLoader, useThree } from '@react-three/fiber';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader';
import { OrbitControls, useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import toast from 'react-hot-toast';
import { Home } from 'lucide-react';

// --- Interfaces (Copied from ARViewerPage for consistency) ---
interface ProductDetails { // Simplified Product interface for populated data
  _id: string;
  name: string;
  image?: string;
  arModel?: { modelUrl: string; scale?: { x: number; y: number; z: number }; };
  variants?: Array<{ name: string; textureUrl?: string; }>;
}

interface LayoutItem {
  productId: string;
  modelUrl: string;
  position: { x: number; y: number; z: number };
  rotation: { x: number; y: number; z: number }; // Stored as Euler angles
  scale: number;
  variantId?: string;
  product?: ProductDetails; // Populated product details
}

interface RoomMemory {
  _id: string;
  userId: string;
  roomName: string;
  screenshotUrl?: string; // URL to the saved screenshot
  layoutItems: LayoutItem[];
  createdAt: string;
  updatedAt: string;
}

interface ARProductProps {
  modelUrl: string;
  scale?: { x: number; y: number; z: number };
  position?: { x: number; y: number; z: number };
  rotation?: { x: number; y: number; z: number };
  selectedTextureUrl?: string;
}

const ARProduct: React.FC<ARProductProps> = ({ modelUrl, scale, position, rotation, selectedTextureUrl }) => {
  const gltf = useLoader(GLTFLoader, modelUrl);
  const groupRef = useRef<THREE.Group>(null);
  
  useEffect(() => {
    gltf.scene.traverse((child: any) => {
      if (child.isMesh) {
        child.castShadow = true;
        child.receiveShadow = true;
        if (selectedTextureUrl) {
          const textureLoader = new THREE.TextureLoader();
          textureLoader.load(selectedTextureUrl, (texture) => {
            child.material.map = texture;
            child.material.needsUpdate = true;
          });
        }
      }
    });
  }, [gltf, selectedTextureUrl]);

  return (
    <group
      ref={groupRef}
      position={[position?.x || 0, position?.y || 0, position?.z || 0]}
      rotation={[rotation?.x || 0, rotation?.y || 0, rotation?.z || 0]}
      scale={[scale?.x || 1, scale?.y || 1, scale?.z || 1]}
    >
      <primitive object={gltf.scene} />
    </group>
  );
};

const SceneConfig = () => {
  const { gl } = useThree();
  useEffect(() => {
    gl.shadowMap.enabled = true;
    gl.shadowMap.type = THREE.PCFSoftShadowMap;
  }, [gl]);
  return null;
};

const FloorPlane = () => {
  const meshRef = useRef<THREE.Mesh>(null);
  return (
    <mesh ref={meshRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, -1, 0]} receiveShadow>
      <planeGeometry args={[100, 100]} />
      <shadowMaterial opacity={0.5} />
    </mesh>
  );
};

const SharedRoomViewer: React.FC = () => {
  const { shareId } = useParams<{ shareId: string }>();
  const [roomMemory, setRoomMemory] = useState<RoomMemory | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const BASE_URL = import.meta.env.VITE_API_BASE;

  useEffect(() => {
    const fetchSharedRoom = async () => {
      if (!shareId) {
        setError('Share ID is missing.');
        setLoading(false);
        return;
      }

      setLoading(true);
      setError(null);
      try {
        // This endpoint does NOT require authentication
        const response = await fetch(`${BASE_URL}/api/room-memory/shared/${shareId}`);

        if (!response.ok) {
          const errorData = await response.json();
          throw new Error(errorData.message || 'Failed to fetch shared room layout.');
        }

        const data: RoomMemory = await response.json();
        setRoomMemory(data);
        toast.success(`Viewing shared room: ${data.roomName}`);
      } catch (err: any) {
        console.error('Error fetching shared room:', err);
        setError(err.message);
        toast.error(`Error loading shared room: ${err.message}`);
      } finally {
        setLoading(false);
      }
    };

    fetchSharedRoom();
  }, [shareId, BASE_URL]);

  if (loading) {
    return (
      <div className="text-center py-10">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-gray-900 mx-auto"></div>
        <p className="mt-4 text-gray-700">Loading shared room tour...</p>
      </div>
    );
  }

  if (error) {
    return <div className="text-center py-10 text-red-600">Error: {error}</div>;
  }

  if (!roomMemory) {
    return (
      <div className="text-center py-10 text-gray-500">
        Shared room layout not found or invalid link.
        <Link to="/" className="mt-4 inline-block bg-blue-600 text-white px-5 py-2 rounded-md hover:bg-blue-700 transition">
          Back to Home
        </Link>
      </div>
    );
  }

  return (
    <div className="relative w-full h-[80vh] bg-gray-100 flex flex-col items-center justify-center">
      <h1 className="text-3xl font-bold mb-4 z-10">Shared Room: {roomMemory.roomName}</h1>

      {/* Background Image/Screenshot of the room */}
      {roomMemory.screenshotUrl && (
        <img
          src={roomMemory.screenshotUrl}
          alt={`Background for ${roomMemory.roomName}`}
          className="absolute inset-0 w-full h-full object-cover"
        />
      )}
      {!roomMemory.screenshotUrl && (
        <div className="absolute inset-0 w-full h-full bg-gray-800 flex items-center justify-center text-gray-400">
          No background screenshot available.
        </div>
      )}

      {/* Three.js Canvas for 3D model overlay */}
      <div className="absolute inset-0 z-10 pointer-events-auto opacity-80">
        <Canvas camera={{ position: [0, 1, 5], fov: 50 }} shadows={true}>
          <SceneConfig />
          
          <ambientLight intensity={0.5} />
          <directionalLight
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

          <FloorPlane />
          
          <Suspense fallback={null}>
            {roomMemory.layoutItems.map((item, index) => (
              <ARProduct 
                key={item.productId + '-' + index}
                modelUrl={item.modelUrl} 
                scale={{ x: item.scale, y: item.scale, z: item.scale }}
                position={new THREE.Vector3(item.position.x, item.position.y, item.position.z)}
                rotation={new THREE.Euler(item.rotation.x, item.rotation.y, item.rotation.z)}
                selectedTextureUrl={item.product?.variants?.find(v => v.name === item.variantId)?.textureUrl}
              />
            ))}
          </Suspense>
          <OrbitControls />
        </Canvas>
      </div>

      {/* Controls and Info */}
      <div className="absolute bottom-5 left-1/2 -translate-x-1/2 p-4 bg-white rounded-lg shadow-xl z-20 space-y-4 text-center">
        <p className="text-gray-800 text-lg font-semibold">Viewing "{roomMemory.roomName}" by {roomMemory.userId.substring(0, 8)}...</p>
        <Link to="/" className="inline-block bg-blue-600 text-white px-5 py-2 rounded-md hover:bg-blue-700 transition">
          <Home size={20} className="inline-block mr-2" /> Back to Home
        </Link>
      </div>
    </div>
  );
};

export default SharedRoomViewer;