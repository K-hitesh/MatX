// src/components/RoomFilterBar.tsx
import React from 'react';
import { Link, useLocation } from 'react-router-dom';

const rooms = [
  { name: 'Living Room', icon: '🛋️' },
  { name: 'Kitchen', icon: '🍽️' },
  { name: 'Bedroom', icon: '🛏️' },
  { name: 'Hall', icon: '🏠' },
  { name: 'Balcony', icon: '🌿' }
];

const RoomFilterBar = ({
  selectedRoom,
  onSelectRoom
}: {
  selectedRoom: string;
  onSelectRoom: (room: string) => void;
}) => {
  const location = useLocation();

  return (
    <div className="w-full flex flex-wrap gap-3 items-center justify-center p-4 bg-white dark:bg-gray-900 shadow-sm border-b">
      {rooms.map((room) => {
        const isSelected = selectedRoom === room.name;
        const toDetail = `/room/${room.name}`;

        return (
          <div key={room.name} className="flex items-center gap-1">
            <button
              onClick={() => onSelectRoom(room.name)}
              className={`flex items-center gap-2 px-4 py-2 rounded-full text-sm font-medium border transition
                ${isSelected
                  ? 'bg-blue-600 text-white border-blue-600 shadow-md'
                  : 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-white border-gray-300 hover:border-blue-500'}`}
            >
              {room.icon} {room.name}
            </button>
            <Link
              to={toDetail}
              className="text-xs text-blue-500 hover:underline mt-1"
            >
              View
            </Link>
          </div>
        );
      })}
    </div>
  );
};

export default RoomFilterBar;
