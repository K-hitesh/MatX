// src/pages/RoomDetailPage.tsx
import React, { useEffect, useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ChevronLeft, Filter } from 'lucide-react';
import RoomViewer from '../components/RoomViewer';

interface Product {
  _id: string;
  name: string;
  price: number;
  image?: string;
  type: string;
}

interface Room {
  _id: string;
  name: string;
  description?: string;
  image?: string;
  video?: string;
  videoEmbed?: string;
  productTypes: string[];
  isAR?: boolean;
  arModel?: {
    modelUrl: string;
    scale?: { x: number; y: number; z: number };
    position?: { x: number; y: number; z: number };
  };
}

const RoomDetailPage = () => {
  const { roomName } = useParams<{ roomName: string }>();
  const navigate = useNavigate();
  const [room, setRoom] = useState<Room | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [filteredProducts, setFilteredProducts] = useState<Product[]>([]);
  const [recommendations, setRecommendations] = useState<Product[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage] = useState(6);
  const [loading, setLoading] = useState(true);
  const [arOnly, setArOnly] = useState(false);

  const BASE = import.meta.env.VITE_API_BASE;

  useEffect(() => {
    const fetchRoomAndProducts = async () => {
      try {
        const roomRes = await fetch(`${BASE}/api/rooms/by-name/${roomName}`);
        const roomData = await roomRes.json();
        setRoom(roomData);

        const prodRes = await fetch(`${BASE}/api/rooms/${roomData._id}/products`);
        const prodData = await prodRes.json();
        setProducts(prodData);
        setFilteredProducts(prodData);

        if (roomData.productTypes.length > 0) {
          const recRes = await fetch(`${BASE}/api/products/recommend/${roomData.productTypes[0]}`);
          const recData = await recRes.json();
          setRecommendations(recData);
        }
      } catch (error) {
        console.error('Failed to fetch room or products', error);
      } finally {
        setLoading(false);
      }
    };
    fetchRoomAndProducts();
  }, [roomName]);

  const handleFilter = () => {
    const sorted = [...filteredProducts].sort((a, b) => a.price - b.price);
    setFilteredProducts(sorted);
  };

  const handleSearch = (e: React.ChangeEvent<HTMLInputElement>) => {
    const term = e.target.value.toLowerCase();
    setSearchTerm(term);
    const results = products.filter(p =>
      p.name.toLowerCase().includes(term) || p.type.toLowerCase().includes(term)
    );
    setFilteredProducts(results);
    setCurrentPage(1);
  };

  const filtered = filteredProducts.filter(p => !arOnly || p.type.toLowerCase().includes('ar'));

  const indexOfLastItem = currentPage * itemsPerPage;
  const indexOfFirstItem = indexOfLastItem - itemsPerPage;
  const currentItems = filtered.slice(indexOfFirstItem, indexOfLastItem);
  const totalPages = Math.ceil(filtered.length / itemsPerPage);

  if (loading) return <div className="p-6 text-center">Loading...</div>;
  if (!room) return <div className="p-6 text-center text-red-500">Room not found</div>;

  return (
    <div className="max-w-6xl mx-auto px-4 py-10">
      <div className="mb-4 flex items-center justify-between flex-wrap gap-2">
        <button
          onClick={() => navigate(`/products?roomType=${room.name}`)}
          className="text-sm text-blue-600 hover:underline flex items-center"
        >
          <ChevronLeft className="w-4 h-4 mr-1" /> Back to Products
        </button>

        <Link to="/room-detect" className="text-sm text-blue-600 hover:underline">
          Room AI Detector
        </Link>
      </div>

      <div className="flex justify-between items-center mb-4 flex-wrap gap-3">
        <h1 className="text-4xl font-bold">{room.name}</h1>
        <div className="flex flex-col md:flex-row gap-2 items-start md:items-center">
          <input
            type="text"
            value={searchTerm}
            onChange={handleSearch}
            placeholder="Search product..."
            className="px-3 py-1 rounded border border-gray-300 text-sm"
          />
          <button
            onClick={handleFilter}
            className="flex items-center gap-1 text-sm bg-gray-200 hover:bg-gray-300 text-gray-800 px-3 py-1 rounded"
          >
            <Filter className="w-4 h-4" /> Sort by Price
          </button>
          <label className="flex items-center gap-2 text-sm ml-1">
            <input
              type="checkbox"
              checked={arOnly}
              onChange={() => setArOnly(!arOnly)}
              className="form-checkbox accent-blue-600"
            />
            AR Only
          </label>
        </div>
      </div>

      {room.videoEmbed ? (
        <div
          className="w-full aspect-video rounded-xl overflow-hidden mb-6"
          dangerouslySetInnerHTML={{ __html: room.videoEmbed }}
        />
      ) : room.video ? (
        <video src={room.video} controls className="w-full rounded-xl mb-6 max-h-[400px] object-cover" />
      ) : (
        <img
          src={room.image || '/images/rooms/default-room.jpg'}
          alt={room.name}
          className="w-full h-64 object-cover rounded-xl mb-6"
        />
      )}

      <p className="mb-8 text-gray-700">{room.description}</p>

      {room.isAR && (
        <div className="mt-10">
          <h2 className="text-2xl font-semibold mb-4">Try the Room in AR</h2>
          <RoomViewer roomId={room._id} products={filtered} />
        </div>
      )}

      <h2 className="text-2xl font-semibold mb-4">Available Products</h2>
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6">
        {currentItems.map((product, i) => (
          <motion.div
            key={product._id}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, delay: i * 0.1 }}
            className="border rounded-xl shadow hover:shadow-lg p-4 flex flex-col bg-white"
          >
            <img
              src={product.image || '/images/products/default-product.jpg'}
              alt={product.name}
              className="h-40 object-contain mb-3 rounded"
            />
            <h3 className="text-lg font-medium">{product.name}</h3>
            <p className="text-indigo-600 font-bold">₹{product.price}</p>
            <div className="mt-auto grid grid-cols-2 gap-2">
              <Link
                to={`/products/${product._id}`}
                className="bg-gray-100 hover:bg-gray-200 text-center py-2 rounded text-sm"
              >
                Details
              </Link>
              <Link
                to={`/ar-viewer/${product._id}?roomId=${room._id}`}
                onClick={() => {
                  fetch(`${BASE}/api/analytics/ar-click`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                      productId: product._id,
                      roomId: room._id,
                      timestamp: new Date().toISOString(),
                      userId: localStorage.getItem('userId') || 'guest',
                    }),
                  });
                }}
                className="bg-indigo-600 text-white py-2 rounded text-center hover:bg-indigo-700 text-sm"
              >
                See in AR
              </Link>
            </div>
          </motion.div>
        ))}
      </div>

      <div className="mt-8 flex justify-center items-center space-x-2">
        {Array.from({ length: totalPages }, (_, i) => (
          <button
            key={i + 1}
            onClick={() => setCurrentPage(i + 1)}
            className={`px-3 py-1 rounded ${
              currentPage === i + 1
                ? 'bg-indigo-600 text-white'
                : 'bg-gray-200 hover:bg-gray-300'
            }`}
          >
            {i + 1}
          </button>
        ))}
      </div>

      {recommendations.length > 0 && (
        <div className="mt-16">
          <h2 className="text-2xl font-semibold mb-4">Recommended for You</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6">
            {recommendations.map((rec, i) => (
              <motion.div
                key={rec._id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, delay: i * 0.1 }}
                className="border rounded-xl shadow hover:shadow-lg p-4 bg-white flex flex-col"
              >
                <img
                  src={rec.image || '/images/products/default-product.jpg'}
                  alt={rec.name}
                  className="h-40 object-contain mb-3 rounded"
                />
                <h3 className="text-lg font-medium">{rec.name}</h3>
                <p className="text-indigo-600 font-bold">₹{rec.price}</p>
                <Link
                  to={`/products/${rec._id}`}
                  className="mt-2 bg-indigo-50 text-indigo-600 hover:bg-indigo-100 text-sm py-1 px-3 rounded text-center"
                >
                  View Product
                </Link>
              </motion.div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default RoomDetailPage;
