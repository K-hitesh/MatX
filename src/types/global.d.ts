// src/types/global.d.ts

// Extend the Window interface to include the 'google' object from Google Identity Services
interface Window {
  google: {
    accounts: {
      id: {
        initialize: (config: { client_id: string; callback: (response: any) => void; }) => void;
        renderButton: (element: HTMLElement | null, options: { theme: string; size: string; text?: string; }) => void;
        prompt: () => void;
      };
    };
  };
  // Add other global properties if needed, e.g., for Razorpay
  Razorpay: any; 
  // Add a custom property for the __gsi_prompted__ flag
  __gsi_prompted__?: boolean;
  __gsi_prompted_register__?: boolean;
}
