import React from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import {
  Home,
  Calendar, // Keeping Calendar for potential future use or if 'bookings' is re-added
  User,
  LogOut,
  Bell,
  Menu,
  X,
  MapPin, // For Address Book
  KeyRound, // For Auth Settings
  Package // Re-using Package for My Orders link
} from 'lucide-react';
import { useState } from 'react';

interface CustomerLayoutProps {
  children: React.ReactNode;
}

const CustomerLayout: React.FC<CustomerLayoutProps> = ({ children }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  // Retrieve user data from localStorage
  const user = JSON.parse(localStorage.getItem('user') || '{}');
  // Placeholder for unread notification count (will be dynamic later)
  const unreadNotificationsCount = 5; // Example static count

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    navigate('/'); // Redirect to homepage or login page
  };

  // Updated navigation to align with CustomerDashboard tabs
  const navigation = [
    { name: 'Dashboard', href: '/customer/dashboard', icon: Home },
    { name: 'Profile', href: '/customer/dashboard?tab=profile', icon: User }, // Link to dashboard with tab param
    { name: 'My Orders', href: '/customer/dashboard?tab=orders', icon: Package }, // Link to dashboard with tab param
    { name: 'Address Book', href: '/customer/dashboard?tab=addresses', icon: MapPin }, // Link to dashboard with tab param
    { name: 'Auth Settings', href: '/customer/dashboard?tab=auth-settings', icon: KeyRound }, // Link to dashboard with tab param
    // Removed 'My Bookings' as it's not in the current dashboard tabs
  ];

  return (
    <div className="min-h-screen bg-gray-50 font-inter">
      {/* Header */}
      <header className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center">
              <Link to="/customer/dashboard" className="text-2xl font-bold text-blue-600">
                BuildMart {/* Updated Brand Name */}
              </Link>
            </div>

            {/* Desktop Navigation */}
            <nav className="hidden md:flex space-x-8">
              {navigation.map((item) => {
                const Icon = item.icon;
                // Determine if the link is active based on current path and query param
                const isActive = location.pathname === item.href.split('?')[0] &&
                                 (item.href.includes('?') ? location.search === `?tab=${item.href.split('=')[1]}` : true);

                return (
                  <Link
                    key={item.name}
                    to={item.href}
                    className={`flex items-center px-3 py-2 rounded-md text-sm font-medium ${
                      isActive
                        ? 'text-blue-600 bg-blue-50'
                        : 'text-gray-700 hover:text-blue-600'
                    }`}
                  >
                    <Icon className="w-4 h-4 mr-2" />
                    {item.name}
                  </Link>
                );
              })}
            </nav>

            <div className="flex items-center space-x-4">
              {/* Notification Bell with optional badge */}
              <button className="p-2 text-gray-400 hover:text-gray-600 relative">
                <Bell className="w-5 h-5" />
                {unreadNotificationsCount > 0 && (
                  <span className="absolute -top-1 -right-1 bg-red-500 text-white text-xs font-bold rounded-full h-4 w-4 flex items-center justify-center">
                    {unreadNotificationsCount}
                  </span>
                )}
              </button>

              <div className="flex items-center space-x-3">
                <div className="hidden md:block text-right">
                  <div className="text-sm font-medium text-gray-900">{user.name || 'Guest'}</div>
                  <div className="text-xs text-gray-500">{user.email || 'guest@example.com'}</div>
                </div>
                <button
                  onClick={handleLogout}
                  className="p-2 text-gray-400 hover:text-red-600"
                  title="Logout"
                >
                  <LogOut className="w-5 h-5" />
                </button>
              </div>

              {/* Mobile menu button */}
              <button
                onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
                className="md:hidden p-2 text-gray-400 hover:text-gray-600"
              >
                {isMobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              </button>
            </div>
          </div>
        </div>

        {/* Mobile Navigation */}
        {isMobileMenuOpen && (
          <div className="md:hidden border-t border-gray-200">
            <div className="px-2 pt-2 pb-3 space-y-1">
              {navigation.map((item) => {
                const Icon = item.icon;
                const isActive = location.pathname === item.href.split('?')[0] &&
                                 (item.href.includes('?') ? location.search === `?tab=${item.href.split('=')[1]}` : true);
                return (
                  <Link
                    key={item.name}
                    to={item.href}
                    className={`flex items-center px-3 py-2 rounded-md text-base font-medium ${
                      isActive
                        ? 'text-blue-600 bg-blue-50'
                        : 'text-gray-700 hover:text-blue-600'
                    }`}
                    onClick={() => setIsMobileMenuOpen(false)}
                  >
                    <Icon className="w-5 h-5 mr-3" />
                    {item.name}
                  </Link>
                );
              })}
            </div>
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {children}
      </main>
    </div>
  );
};

export default CustomerLayout;
