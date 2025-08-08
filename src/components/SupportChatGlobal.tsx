import React from 'react';
import SupportChatModal from './SupportChatModal';
import { useSupportChat } from '../context/SupportChatContext';

const SupportChatGlobal = () => {
  const { isChatOpen, chatOrderId, closeChat } = useSupportChat();

  return (
    <>
      {chatOrderId && (
        <SupportChatModal
          orderId={chatOrderId}
          isOpen={isChatOpen}
          onClose={closeChat}
        />
      )}
    </>
  );
};

export default SupportChatGlobal;
