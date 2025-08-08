import React, { createContext, useState, useEffect, useContext, useCallback, ReactNode } from 'react';
import axios from 'axios';
// No longer need jwtDecode for the main auth token as it's httpOnly
// import { jwtDecode } from 'jwt-decode';
import toast from 'react-hot-toast';

interface User {
  _id: string;
  name: string;
  email: string;
  role: string;
  avatar?: string;
  address?: { city: string }; // Added for social proof
  // Add other user properties that your backend sends in the /check-status response
  id: string; // Ensure 'id' is present if your backend sends it
  status: string; // Ensure 'status' is present
  phone?: string; // Ensure 'phone' is present
}

interface AuthContextType {
  user: User | null;
  // token: string | null; // Removed, as it's httpOnly and not accessible here
  login: (user: User) => void; // Simplified: no token passed to frontend login
  logout: () => void;
  loadingAuth: boolean;
  checkAuthStatus: () => Promise<void>; // Added to manually trigger auth check
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const BASE_URL = import.meta.env.VITE_API_BASE || 'http://localhost:7000';

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  // No longer store token in state or localStorage as it's httpOnly
  // const [token, setToken] = useState(localStorage.getItem('token'));
  const [loadingAuth, setLoadingAuth] = useState(true);

  // --- IMPORTANT: Ensure Axios sends cookies globally ---
  // This is crucial for httpOnly cookies that your backend sets.
  useEffect(() => {
    axios.defaults.withCredentials = true;
    console.log('AuthContext: axios.defaults.withCredentials set to true.');
  }, []);

  // Function to check authentication status with the backend
  const checkAuthStatus = useCallback(async () => {
    setLoadingAuth(true);
    console.log('AuthContext: checkAuthStatus initiated.');
    try {
      // Call the backend endpoint that verifies the HTTP-only cookie
      // No need to send Authorization header, as the cookie is sent automatically with withCredentials: true
      const response = await axios.get(`${BASE_URL}/api/auth/check-status`);

      if (response.status === 200 && response.data.isAuthenticated && response.data.user) {
        // Backend confirmed authenticated, set user data
        setUser(response.data.user);
        console.log('AuthContext: Backend check-status successful. User set:', response.data.user.email);
      } else {
        // Backend returned not authenticated, or no user data
        setUser(null);
        console.warn("AuthContext: Backend check-status returned not authenticated or no user data.");
      }
    } catch (error) {
      console.error("AuthContext: Auth check failed during /api/auth/check-status:", error);
      // If the backend returns 401/403 (e.g., cookie expired), clear user
      if (axios.isAxiosError(error) && (error.response?.status === 401 || error.response?.status === 403)) {
        toast.error("Your session has expired. Please log in again.");
      } else {
        toast.error("Failed to verify session. Please try again.");
      }
      setUser(null);
    } finally {
      setLoadingAuth(false);
      console.log('AuthContext: setLoadingAuth(false) after checkAuthStatus.');
    }
  }, [BASE_URL]); // Depend on BASE_URL if it can change

  // Initial authentication check on mount
  useEffect(() => {
    checkAuthStatus(); // Call the auth status check
  }, [checkAuthStatus]); // Re-run if checkAuthStatus callback changes (though it's memoized)

  // Simplified login: just sets the user and then triggers a re-check
  // The token is handled by the backend setting the httpOnly cookie
  const login = useCallback((loggedInUser: User) => {
    setUser(loggedInUser);
    console.log('AuthContext: User state updated after successful login.');
    // No need to set token here, as it's httpOnly
    // Optionally, you might want to immediately call checkAuthStatus here
    // to ensure the UI reflects the latest state from the cookie.
    // However, the redirect to dashboard usually happens right after login,
    // and the PrivateRoute will then trigger its own check.
  }, []);

  const logout = useCallback(async () => {
    try {
      // Call backend logout endpoint to clear httpOnly cookie
      await axios.post(`${BASE_URL}/api/auth/logout`, {}, { withCredentials: true });
      console.log('AuthContext: Backend logout endpoint called to clear cookie.');

      setUser(null);
      // setToken(null); // No longer needed
      toast.success("Logged out successfully!");
      console.log('AuthContext: Frontend logout complete.');
    } catch (error) {
      console.error("AuthContext: Logout failed:", error);
      toast.error("Logout failed. Please try again.");
    }
  }, [BASE_URL]);

  const contextValue = React.useMemo(() => ({
    user,
    // token, // Removed from context value
    login,
    logout,
    loadingAuth,
    checkAuthStatus,
  }), [user, login, logout, loadingAuth, checkAuthStatus]);

  return (
    <AuthContext.Provider value={contextValue}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
