import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { CartProvider } from './context/CartContext';
import { AuthProvider } from './context/AuthContext'; // import AuthProvider if you have one
import { BrowserRouter } from 'react-router-dom';
// Import the SupportChatProvider
import { SupportChatProvider } from './context/SupportChatContext'; // Assuming this path

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {/* Wrap your entire application, including all context providers, with BrowserRouter */}
    <BrowserRouter>
      {/* Add the SupportChatProvider here, wrapping the components that need its context */}
      <AuthProvider>
        <CartProvider>
          <SupportChatProvider> {/* New: Wrap App with SupportChatProvider */}
            <App />
          </SupportChatProvider>
        </CartProvider>
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>
);
