// src/pages/SessionHistoryPage.tsx
import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { Link } from 'react-router-dom';

interface Product {
  name: string;
  price?: number;
  image?: string;
}

interface Session {
  _id: string;
  roomType: string;
  screenshot: string;
  products: Product[];
  createdAt: string;
}

const SessionHistoryPage = () => {
  const [sessions, setSessions] = useState<Session[]>([]);
  const userId = localStorage.getItem('userId');
  const BASE = import.meta.env.VITE_API_BASE || 'http://localhost:7000';

  useEffect(() => {
    if (!userId) return;
    axios.get(`${BASE}/api/rooms/session/${userId}`)
      .then(res => setSessions(res.data.sessions))
      .catch(err => console.error('Error loading sessions', err));
  }, []);

  const handleDelete = async (id: string) => {
    if (!window.confirm('Delete this walkthrough?')) return;
    try {
      await axios.delete(`${BASE}/api/rooms/session/${id}`);
      setSessions(prev => prev.filter(s => s._id !== id));
    } catch (err) {
      console.error('Delete error:', err);
    }
  };

  return (
    <div className="p-6">
      <h1 className="text-2xl font-semibold mb-4">🧠 My Room Walkthroughs</h1>

      {sessions.length === 0 ? (
        <p className="text-gray-500">No walkthroughs found.</p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {sessions.map(session => (
            <div key={session._id} className="border rounded shadow bg-white overflow-hidden">
              <img src={session.screenshot} alt="Tour" className="w-full h-48 object-cover" />
              <div className="p-4">
                <h2 className="font-bold text-lg">{session.roomType}</h2>
                <p className="text-sm text-gray-600 mb-2">
                  {new Date(session.createdAt).toLocaleString()}
                </p>
                <ul className="text-xs text-gray-700 list-disc ml-4 mb-2">
                  {session.products.map((p, i) => (
                    <li key={i}>{p.name} {p.price ? ` - ₹${p.price}` : ''}</li>
                  ))}
                </ul>
                <div className="flex justify-between text-sm mt-2">
                  <Link
                    to={`/room-layout/${session._id}`}
                    className="text-blue-600 hover:underline"
                  >
                    View Tour
                  </Link>
                  <button
                    onClick={() => handleDelete(session._id)}
                    className="text-red-600 hover:underline"
                  >
                    Delete
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default SessionHistoryPage;
