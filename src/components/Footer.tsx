// src/components/Footer.tsx
import React from 'react';
import { Link } from 'react-router-dom';
import { Facebook, Instagram, Twitter, Youtube } from 'lucide-react';

const Footer = () => {
  return (
    <footer className="bg-gray-900 text-gray-300 py-10 mt-20">
      <div className="container mx-auto px-4 grid grid-cols-1 md:grid-cols-4 gap-8">
        {/* Logo and Description */}
        <div>
          <h2 className="text-white text-2xl font-bold mb-3">BuildMart</h2>
          <p className="text-sm">Your trusted partner for premium building materials with cutting-edge AR technology.</p>
          <div className="flex space-x-4 mt-4">
            <a href="#" aria-label="Facebook"><Facebook size={18} /></a>
            <a href="#" aria-label="Instagram"><Instagram size={18} /></a>
            <a href="#" aria-label="Twitter"><Twitter size={18} /></a>
            <a href="#" aria-label="YouTube"><Youtube size={18} /></a>
          </div>
        </div>

        {/* Quick Links */}
        <div>
          <h3 className="text-white font-semibold mb-3">Quick Links</h3>
          <ul className="space-y-2 text-sm">
            <li><Link to="/products" className="hover:text-white">All Products</Link></li>
            <li><Link to="/offers" className="hover:text-white">Special Offers</Link></li>
            <li><Link to="/ar-products" className="hover:text-white">AR Products</Link></li>
            <li><Link to="/bulk-orders" className="hover:text-white">Bulk Orders</Link></li>
          </ul>
        </div>

        {/* Categories */}
        <div>
          <h3 className="text-white font-semibold mb-3">Categories</h3>
          <ul className="space-y-2 text-sm">
            <li><Link to="/category/cement" className="hover:text-white">Cement & Concrete</Link></li>
            <li><Link to="/category/steel" className="hover:text-white">Steel & Metal</Link></li>
            <li><Link to="/category/tiles" className="hover:text-white">Tiles & Flooring</Link></li>
            <li><Link to="/category/paints" className="hover:text-white">Paints & Finishes</Link></li>
          </ul>
        </div>

        {/* Contact Info */}
        <div>
          <h3 className="text-white font-semibold mb-3">Contact Us</h3>
          <p className="text-sm">📞 +91 7386249004</p>
          <p className="text-sm">✉️ matx1109@gmail.com</p>
          <p className="text-sm">📍 India</p>
        </div>
      </div>

      <div className="border-t border-gray-700 mt-10 pt-6 text-center text-sm">
        <p className="mb-2">© 2024 BuildMart. All rights reserved.</p>
        <div className="flex justify-center space-x-4">
          <Link to="/privacy-policy" className="hover:text-white">Privacy Policy</Link>
          <Link to="/terms-of-service" className="hover:text-white">Terms of Service</Link>
          <Link to="/support" className="hover:text-white">Support</Link>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
