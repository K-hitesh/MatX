import React, { createContext, useContext, useState, ReactNode } from 'react';

interface SupportChatContextType {
  openChat: (orderId: string) => void;
  closeChat: () => void;
  chatOrderId: string | null;
  isChatOpen: boolean;
}

const SupportChatContext = createContext<SupportChatContextType | undefined>(undefined);

export const SupportChatProvider = ({ children }: { children: ReactNode }) => {
  const [chatOrderId, setChatOrderId] = useState<string | null>(null);
  const [isChatOpen, setIsChatOpen] = useState(false);

  const openChat = (orderId: string) => {
    setChatOrderId(orderId);
    setIsChatOpen(true);
  };

  const closeChat = () => {
    setIsChatOpen(false);
    setChatOrderId(null);
  };

  return (
    <SupportChatContext.Provider
      value={{ openChat, closeChat, chatOrderId, isChatOpen }}
    >
      {children}
    </SupportChatContext.Provider>
  );
};

export const useSupportChat = () => {
  const context = useContext(SupportChatContext);
  if (!context) {
    throw new Error('useSupportChat must be used within SupportChatProvider');
  }
  return context;
};
