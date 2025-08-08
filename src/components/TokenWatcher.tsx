import { useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
// import { jwtDecode } from 'jwt-decode'; // Removed direct import as token is not directly accessible

const TokenWatcher = () => {
  const { user, logout } = useAuth(); // Rely on user object from AuthContext

  useEffect(() => {
    // If there's no user, there's no token to watch on the client-side.
    // The AuthContext's checkAuthStatus useEffect handles the primary session validation
    // by calling /api/auth/me, which checks the httpOnly cookie.
    if (!user) {
      return;
    }

    // In an httpOnly cookie setup, the frontend doesn't have direct access to the JWT.
    // Therefore, we cannot decode it on the client-side to check expiry.
    // Session validity and expiry are managed by the backend.
    // If the backend detects an expired/invalid token, the /api/auth/me call will return 401,
    // and AuthContext will handle logging out the user.

    // This component can still be used for:
    // 1. Periodically pinging a backend /refresh-token endpoint (if implemented).
    // 2. Displaying a "session expiring soon" warning (if backend provides expiry info via /me).

    // For now, we simply ensure no invalid token decoding attempts.
    // The core auth check is in AuthContext.tsx.

  }, [user, logout]); // Depend on user and logout to react to auth state changes

  return null; // This component doesn't render anything visible
};

export default TokenWatcher;
