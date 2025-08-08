import React from 'react';
import { useSupportChat } from '../context/SupportChatContext';

const ChatButton = ({ orderId }: { orderId: string }) => {
  const { openChat } = useSupportChat();

  return (
    <button
      onClick={() => openChat(orderId)}
      className="px-3 py-1 bg-blue-600 text-white rounded hover:bg-blue-700"
    >
      Chat with Support
    </button>
  );
};

export default ChatButton;
