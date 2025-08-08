/// <reference types="vite/client" />
/// <reference types="vite/client" />

// Augment the ImportMeta interface to include custom environment variables
interface ImportMetaEnv {
  readonly VITE_API_BASE: string; // Your backend API base URL
  readonly VITE_GOOGLE_CLIENT_ID: string; // Your Google OAuth Client ID
  readonly VITE_RAZORPAY_KEY_ID: string; // Your Razorpay Key ID
  // Add any other VITE_ prefixed environment variables you use in your frontend
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
