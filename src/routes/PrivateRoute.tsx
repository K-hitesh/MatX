import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

interface PrivateRouteProps {
  children: React.ReactElement;
  allowedRoles?: string[]; // Optional: ['admin'], ['customer'], etc.
}

const PrivateRoute = ({ children, allowedRoles }: PrivateRouteProps) => {
  const { user, token } = useAuth();
  const location = useLocation();

  if (!user || !token) {
    // Redirect to login with return path
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    // Logged in but wrong role
    return <Navigate to="/unauthorized" replace />;
  }

  return children;
};

export default PrivateRoute;
