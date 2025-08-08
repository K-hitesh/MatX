// src/components/common/Breadcrumb.tsx
import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Home } from 'lucide-react';

const Breadcrumb: React.FC = () => {
  const location = useLocation();
  const segments = location.pathname.split('/').filter(Boolean);

  const pathBuilder = (index: number) =>
    '/' + segments.slice(0, index + 1).join('/');

  return (
    <nav className="text-sm text-gray-600 px-4 py-2 bg-gray-50 border-b">
      <ol className="flex items-center space-x-2">
        <li>
          <Link to="/" className="flex items-center text-blue-600 hover:underline">
            <Home className="w-4 h-4 mr-1" />
            Home
          </Link>
        </li>
        {segments.map((seg, i) => (
          <li key={i} className="flex items-center">
            <span className="mx-1">/</span>
            <Link
              to={pathBuilder(i)}
              className="capitalize hover:underline text-gray-700"
            >
              {decodeURIComponent(seg.replace(/-/g, ' '))}
            </Link>
          </li>
        ))}
      </ol>
    </nav>
  );
};

export default Breadcrumb;
