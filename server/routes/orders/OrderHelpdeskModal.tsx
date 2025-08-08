import React from 'react';

const OrderHelpdeskModal = ({ order, onClose }) => {
  return (
    <div className="p-4">
      <h2 className="text-lg font-semibold mb-4">Ask AI About This Order</h2>

      {/* ✅ PREVIOUS Q&A */}
      {order?.aiChats?.length > 0 && (
        <div className="bg-gray-50 p-3 rounded mb-4">
          <h4 className="font-bold text-sm mb-2">Previous Questions</h4>
          <ul className="space-y-2 text-sm max-h-40 overflow-y-auto">
            {order.aiChats.map((chat, i) => (
              <li key={i}>
                <p className="font-medium">❓ {chat.question}</p>
                <p className="text-gray-700">💬 {chat.answer}</p>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* 🔽 Your input box, submit button, and response logic goes here */}
      {/* ... */}
    </div>
  );
};

export default OrderHelpdeskModal;
