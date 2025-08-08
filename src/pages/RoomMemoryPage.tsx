import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { Link } from 'react-router-dom';
import { Trash2, Eye } from 'lucide-react';

interface RoomMemory {
  _id: string;
  screenshot: string;
  roomType: string;
  createdAt: string;
  productId: {
    _id: string;
    name: string;
    images: string[];
    price: number;
  }[];
}

const RoomMemoryPage = () => {
  const [memories, setMemories] = useState<RoomMemory[]>([]);
  const [loading, setLoading] = useState(true);
  const userId = localStorage.getItem('userId');
  const BASE = import.meta.env.VITE_API_BASE;

  const fetchMemories = async () => {
    try {
      const res = await axios.get(`${BASE}/api/room/memory/${userId}`);
      setMemories(res.data.memories || []);
    } catch (err) {
      console.error('Failed to load memories', err);
    } finally {
      setLoading(false);
    }
  };

  const deleteMemory = async (id: string) => {
    if (!confirm('Delete this session?')) return;
    try {
      await axios.delete(`${BASE}/api/room/session/${id}`);
      setMemories((prev) => prev.filter((m) => m._id !== id));
    } catch (err) {
      console.error('Failed to delete session', err);
    }
  };

  useEffect(() => {
    fetchMemories();
  }, []);

  return (
    <div className="p-6 max-w-5xl mx-auto">
      <h2 className="text-2xl font-semibold mb-4">🧠 Room Walkthrough History</h2>

      {loading ? (
        <p>Loading...</p>
      ) : memories.length === 0 ? (
        <p>No memories found.</p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {memories.map((m) => (
            <div key={m._id} className="bg-white rounded shadow p-4 relative">
              <img
                src={m.screenshot}
                alt="Screenshot"
                className="w-full h-48 object-cover rounded mb-2"
              />
              <h3 className="text-lg font-medium">🛋 {m.roomType}</h3>
              <p className="text-sm text-gray-500">Saved: {new Date(m.createdAt).toLocaleString()}</p>

              <div className="flex items-center gap-3 mt-2">
                <Link
                  to={`/room-layout/${m._id}`}
                  className="text-blue-600 flex items-center gap-1 hover:underline"
                >
                  <Eye size={16} /> View
                </Link>
                <button
                  onClick={() => deleteMemory(m._id)}
                  className="text-red-600 flex items-center gap-1 hover:underline"
                >
                  <Trash2 size={16} /> Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default RoomMemoryPage;
