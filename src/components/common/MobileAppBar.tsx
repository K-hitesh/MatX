// src/components/common/MobileAppBar.tsx
import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Home, ShoppingCart, User, Search, Package } from 'lucide-react';

const MobileAppBar: React.FC = () => {
  const location = useLocation();
  const current = (path: string) => location.pathname === path;

  return (
    <div className="md:hidden fixed bottom-0 w-full bg-white border-t z-40">
      <div className="flex justify-around items-center h-14">
        <Link to="/" className={`flex flex-col items-center ${current('/') ? 'text-blue-600' : 'text-gray-600'}`}>
          <Home className="w-5 h-5" />
          <span className="text-xs">Home</span>
        </Link>
        <Link to="/products" className={`flex flex-col items-center ${current('/products') ? 'text-blue-600' : 'text-gray-600'}`}>
          <Package className="w-5 h-5" />
          <span className="text-xs">Products</span>
        </Link>
        <Link to="/search" className={`flex flex-col items-center ${current('/search') ? 'text-blue-600' : 'text-gray-600'}`}>
          <Search className="w-5 h-5" />
          <span className="text-xs">Search</span>
        </Link>
        <Link to="/cart" className={`flex flex-col items-center ${current('/cart') ? 'text-blue-600' : 'text-gray-600'}`}>
          <ShoppingCart className="w-5 h-5" />
          <span className="text-xs">Cart</span>
        </Link>
        <Link to="/profile" className={`flex flex-col items-center ${current('/profile') ? 'text-blue-600' : 'text-gray-600'}`}>
          <User className="w-5 h-5" />
          <span className="text-xs">Profile</span>
        </Link>
      </div>
    </div>
  );
};

export default MobileAppBar;
