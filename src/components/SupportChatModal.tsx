import React, { useEffect, useState, useRef } from 'react';
import Modal from 'react-modal';
import { io, Socket } from 'socket.io-client';

interface ChatMessage {
  sender: 'user' | 'support';
  message: string;
  timestamp: string;
}

interface SupportChatModalProps {
  orderId: string;
  isOpen: boolean;
  onClose: () => void;
}

const SOCKET_SERVER_URL = 'http://localhost:5000'; // change this to your backend URL

const SupportChatModal: React.FC<SupportChatModalProps> = ({ orderId, isOpen, onClose }) => {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const socketRef = useRef<Socket | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;

    socketRef.current = io(SOCKET_SERVER_URL);

    socketRef.current.emit('joinRoom', orderId);

    socketRef.current.on('chatHistory', (history: ChatMessage[]) => {
      setMessages(history);
    });

    socketRef.current.on('receiveMessage', (msg: ChatMessage) => {
      setMessages((prev) => [...prev, msg]);
    });

    return () => {
      socketRef.current?.disconnect();
      socketRef.current = null;
      setMessages([]);
      setInput('');
    };
  }, [isOpen, orderId]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const sendMessage = () => {
    if (!input.trim() || !socketRef.current) return;

    const msg = { sender: 'user', message: input.trim(), timestamp: new Date().toISOString() };

    socketRef.current.emit('sendMessage', { orderId, sender: 'user', message: msg.message });

    setInput('');
    setMessages((prev) => [...prev, msg]);
  };

  return (
    <Modal
      isOpen={isOpen}
      onRequestClose={onClose}
      contentLabel="Customer Support Chat"
      overlayClassName="fixed inset-0 bg-black bg-opacity-50 flex justify-center items-center z-50"
      className="bg-white rounded-lg shadow-lg max-w-md w-full max-h-[80vh] flex flex-col"
      ariaHideApp={false}
    >
      <div className="flex justify-between items-center border-b px-4 py-2">
        <h2 className="text-lg font-semibold">Support Chat (Order {orderId})</h2>
        <button onClick={onClose} className="text-gray-600 hover:text-gray-900" aria-label="Close chat">
          ✕
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {messages.map((msg, idx) => (
          <div
            key={idx}
            className={`flex ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}
          >
            <div
              className={`max-w-xs px-4 py-2 rounded-lg ${
                msg.sender === 'user' ? 'bg-blue-600 text-white' : 'bg-gray-200 text-gray-900'
              }`}
            >
              <p>{msg.message}</p>
              <span className="block text-xs mt-1 text-gray-400">
                {new Date(msg.timestamp).toLocaleTimeString()}
              </span>
            </div>
          </div>
        ))}
        <div ref={messagesEndRef} />
      </div>

      <div className="border-t p-3 flex space-x-2">
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Type your message..."
          className="flex-1 border rounded px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
          onKeyDown={(e) => {
            if (e.key === 'Enter') sendMessage();
          }}
          aria-label="Chat message input"
        />
        <button
          onClick={sendMessage}
          className="bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700 transition"
          aria-label="Send message"
        >
          Send
        </button>
      </div>
    </Modal>
  );
};

export default SupportChatModal;
