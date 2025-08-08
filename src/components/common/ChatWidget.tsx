// src/components/common/ChatWidget.tsx
import React, { useState } from 'react';
import { MessageCircle, X } from 'lucide-react';

const ChatWidget: React.FC = () => {
  const [open, setOpen] = useState(false);

  return (
    <div className="fixed bottom-6 right-6 z-50">
      {open ? (
        <div className="w-80 h-96 bg-white rounded-xl shadow-lg flex flex-col overflow-hidden">
          <div className="bg-blue-600 text-white p-3 flex justify-between items-center">
            <span>Chat Support</span>
            <button onClick={() => setOpen(false)}>
              <X className="w-5 h-5" />
            </button>
          </div>
          <div className="flex-1 p-4 overflow-auto text-sm text-gray-700">
            <p>Hi! Ask us anything or say "help".</p>
            {/* Optional: Connect to OpenAI chat later */}
          </div>
          <div className="p-2 border-t">
            <input
              type="text"
              placeholder="Type your message..."
              className="w-full p-2 text-sm border rounded-lg"
            />
          </div>
        </div>
      ) : (
        <button
          onClick={() => setOpen(true)}
          className="bg-blue-600 text-white p-4 rounded-full shadow-lg hover:bg-blue-700"
        >
          <MessageCircle className="w-6 h-6" />
        </button>
      )}
    </div>
  );
};

export default ChatWidget;
