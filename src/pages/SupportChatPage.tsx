import React, { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { SendHorizonal } from 'lucide-react';
import toast from 'react-hot-toast';

interface Message {
  sender: 'user' | 'support';
  text: string;
  timestamp: string;
}

const SupportChatPage: React.FC = () => {
  const location = useLocation();
  const orderId = new URLSearchParams(location.search).get('order') || '';

  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const BASE = import.meta.env.VITE_API_BASE || 'http://localhost:7000';
  const userId = localStorage.getItem('userId');

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const sendMessage = async () => {
    if (!input.trim() || !userId) return;
    const newMsg: Message = {
      sender: 'user',
      text: input.trim(),
      timestamp: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, newMsg]);
    setInput('');
    setLoading(true);

    try {
      const res = await fetch(`${BASE}/api/support/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId, orderId, message: input.trim() }),
      });
      const data = await res.json();
      if (data.reply) {
        const reply: Message = {
          sender: 'support',
          text: data.reply,
          timestamp: new Date().toISOString(),
        };
        setMessages((prev) => [...prev, reply]);
      }
    } catch (err) {
      toast.error('Failed to send message');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto py-10 px-4 h-[80vh] flex flex-col border rounded shadow">
      <h2 className="text-2xl font-bold mb-4">Support Chat {orderId && `(Order: ${orderId})`}</h2>

      <div className="flex-1 overflow-y-auto space-y-4 p-3 bg-gray-50 rounded">
        {messages.map((msg, idx) => (
          <div
            key={idx}
            className={`max-w-xs px-3 py-2 rounded shadow text-sm whitespace-pre-line ${
              msg.sender === 'user' ? 'bg-blue-100 self-end' : 'bg-white self-start'
            }`}
          >
            {msg.text}
          </div>
        ))}
        <div ref={messagesEndRef} />
      </div>

      <div className="mt-4 flex gap-2 items-center">
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && sendMessage()}
          placeholder="Type your message..."
          className="flex-1 p-2 border rounded"
          disabled={loading}
        />
        <button
          onClick={sendMessage}
          className="bg-blue-600 text-white p-2 rounded hover:bg-blue-700"
          disabled={loading}
        >
          <SendHorizonal size={18} />
        </button>
      </div>
    </div>
  );
};

export default SupportChatPage;
