import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Webcam from 'react-webcam';
import { motion } from 'framer-motion';
import { BrainCircuit, ArrowLeft, CheckCircle } from 'lucide-react';

const surfaceOptions = [
  { type: 'floor', label: '🪵 Floor', suggestions: ['Tiles', 'Rugs', 'Vinyl', 'Flooring Kits'] },
  { type: 'wall', label: '🖼️ Wall', suggestions: ['Paints', 'Photo Frames', 'Wall Panels', 'Wall Lights'] },
  { type: 'ceiling', label: '🏠 Ceiling', suggestions: ['Lights', 'Panels', 'Fans', 'Ceiling Paint'] },
  { type: 'window', label: '🪟 Window', suggestions: ['Curtains', 'Blinds', 'Grills', 'Tint Films'] },
  { type: 'door', label: '🚪 Door', suggestions: ['Smart Locks', 'Door Frames', 'Door Mats'] },
];

const rooms = ['Living Room', 'Bedroom', 'Kitchen', 'Bathroom', 'Dining Room', 'Balcony', 'Study Room'];

const ARContextSuggestor = () => {
  const [selectedSurface, setSelectedSurface] = useState('');
  const [selectedRoom, setSelectedRoom] = useState('Living Room');
  const navigate = useNavigate();

  const handleSurfaceClick = (type: string) => {
    setSelectedSurface(type);
  };

  const suggestions = surfaceOptions.find((s) => s.type === selectedSurface)?.suggestions || [];

  return (
    <div className="min-h-screen bg-white">
      <div className="max-w-5xl mx-auto px-4 py-10">
        <div className="mb-6">
          <button onClick={() => navigate(-1)} className="flex items-center text-blue-600 text-sm">
            <ArrowLeft className="mr-1 h-4 w-4" /> Back
          </button>
        </div>

        <motion.h1
          className="text-3xl font-bold text-gray-900 flex items-center mb-4"
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
        >
          <BrainCircuit className="w-6 h-6 text-purple-600 mr-2" /> Smart Surface Suggestion
        </motion.h1>

        <p className="text-gray-600 mb-4">
          Use your camera to point at a surface, choose where you're looking, and we'll suggest smart product types.
        </p>

        <div className="mb-6">
          <label className="block text-sm font-semibold text-gray-700 mb-2">Current Room</label>
          <select
            value={selectedRoom}
            onChange={(e) => setSelectedRoom(e.target.value)}
            className="w-full border rounded p-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            {rooms.map((room) => (
              <option key={room}>{room}</option>
            ))}
          </select>
        </div>

        <div className="flex justify-center mb-6">
          <Webcam
            audio={false}
            screenshotFormat="image/jpeg"
            className="rounded-lg border shadow w-full max-w-md"
          />
        </div>

        <h2 className="text-xl font-semibold mb-4">Where are you pointing?</h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-4 mb-8">
          {surfaceOptions.map((s) => (
            <button
              key={s.type}
              onClick={() => handleSurfaceClick(s.type)}
              className={`border rounded p-4 text-center hover:bg-blue-50 transition font-semibold ${
                selectedSurface === s.type ? 'border-blue-500 text-blue-700 bg-blue-100' : ''
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>

        {selectedSurface && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-gray-50 p-6 rounded-xl shadow"
          >
            <h3 className="text-lg font-bold text-gray-800 mb-3">Suggested Products for {selectedRoom} - {selectedSurface}</h3>
            <ul className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
              {suggestions.map((item, index) => (
                <li
                  key={index}
                  className="flex items-center gap-2 text-sm text-gray-700 bg-white border rounded-lg p-3 shadow hover:bg-gray-100"
                >
                  <CheckCircle className="text-green-500 w-4 h-4" /> {item}
                </li>
              ))}
            </ul>
          </motion.div>
        )}
      </div>
    </div>
  );
};

export default ARContextSuggestor;
