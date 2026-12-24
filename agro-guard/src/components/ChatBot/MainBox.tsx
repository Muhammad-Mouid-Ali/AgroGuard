"use client";

import { useState, useEffect, useRef } from "react";

interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: string;
}

export default function MainBox() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputMessage, setInputMessage] = useState("");
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const handleSendMessage = () => {
    if (!inputMessage.trim()) return;

    const userMessage: Message = {
      id: Date.now().toString(),
      role: "user",
      content: inputMessage,
      timestamp: new Date().toISOString(),
    };

    setMessages([...messages, userMessage]);
    setInputMessage("");

    // Simulate AI response
    setTimeout(() => {
      const aiResponse: Message = {
        id: (Date.now() + 1).toString(),
        role: "assistant",
        content: "I understand your query. Let me help you with that...",
        timestamp: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, aiResponse]);
    }, 1000);
  };

  const hasMessages = messages.length > 0;

  return (
    <main 
      className="flex-1 flex flex-col bg-quaternary"
    >
      {/* Messages Area or Welcome Screen */}
      <div className={`flex-1 overflow-y-auto px-8 ${hasMessages ? 'py-20' : 'flex items-center justify-center'}`}>
        {hasMessages ? (
          <div className="max-w-4xl mx-auto space-y-6">
            {messages.map((message, index) => (
              <div
                key={message.id}
                className={`flex ${message.role === "user" ? "justify-end" : "justify-start"} opacity-0 animate-fadeIn`}
                style={{
                  animationDelay: `${index * 100}ms`,
                  animationFillMode: 'forwards'
                }}
              >
                <div
                  className={`max-w-2xl rounded-2xl px-6 py-4 ${
                    message.role === "user"
                      ? "bg-gradient-to-r from-primary to-secondary text-quaternary"
                      : "bg-white text-primary border-2 border-tertiary/30 shadow-md"
                  }`}
                >
                  <p className="leading-relaxed">{message.content}</p>
                  <p className={`text-xs mt-2 ${
                    message.role === "user" ? "text-quaternary/70" : "text-primary/50"
                  }`}>
                    {new Date(message.timestamp).toLocaleTimeString([], { 
                      hour: '2-digit', 
                      minute: '2-digit' 
                    })}
                  </p>
                </div>
              </div>
            ))}
            <div ref={messagesEndRef} />
          </div>
        ) : (
          <div className="text-center max-w-2xl mx-auto">
            <div className="w-20 h-20 bg-gradient-to-br from-tertiary to-primary rounded-full flex items-center justify-center mx-auto mb-6 shadow-lg">
              <span className="text-quaternary text-4xl">✦</span>
            </div>
            <h2 className="text-4xl font-bold text-primary mb-4">Welcome to AgroGuard AI</h2>
            <p className="text-secondary/80 text-lg mb-8">
              Your intelligent farming assistant. Ask me anything about crop diseases, soil health, pest management, or farming techniques.
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-8">
              {[
                "How do I treat tomato blight?",
                "What's the best fertilizer for wheat?",
                "Identify this pest in my crops",
                "Tips for improving soil health"
              ].map((suggestion, index) => (
                <button
                  key={index}
                  onClick={() => setInputMessage(suggestion)}
                  className="p-4 rounded-xl bg-white border-2 border-tertiary/30 text-primary text-left hover:border-tertiary hover:shadow-md transition-all opacity-0 animate-fadeIn"
                  style={{
                    animationDelay: `${index * 150}ms`,
                    animationFillMode: 'forwards'
                  }}
                >
                  <span className="text-tertiary mr-2">💡</span>
                  {suggestion}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Input Area - Centered when no messages, at bottom when has messages */}
      <div className={`bg-tertiary/30 backdrop-blur-sm border-t h-[350px] border-secondary/20 p-6 ${
        !hasMessages ? 'relative' : ''
      }`}>
        <div className="max-w-4xl mx-auto">
          <div className="flex gap-4 items-end">
            <div className="flex-1 bg-white rounded-2xl border-2 border-tertiary/30 focus-within:border-tertiary transition-colors shadow-sm">
              <textarea
                value={inputMessage}
                onChange={(e) => setInputMessage(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    handleSendMessage();
                  }
                }}
                placeholder="Type your message here..."
                rows={3}
                className="w-full px-6 py-4 bg-transparent text-primary placeholder-primary/40 resize-none focus:outline-none"
              />
            </div>
            <button
              onClick={handleSendMessage}
              disabled={!inputMessage.trim()}
              className="px-8 py-4 rounded-2xl bg-gradient-to-r from-tertiary to-primary text-quaternary font-semibold hover:shadow-lg hover:shadow-tertiary/30 hover:scale-105 transition-all disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100 flex items-center gap-2 h-fit"
            >
              <span>Send</span>
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
              </svg>
            </button>
          </div>
          <p className="text-secondary/60 text-xs mt-3 text-center">
            Press Enter to send, Shift + Enter for new line
          </p>
        </div>
      </div>

      <style jsx>{`
        @keyframes fadeIn {
          from {
            opacity: 0;
            transform: translateY(10px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
        .animate-fadeIn {
          animation: fadeIn 0.5s ease-out;
        }
      `}</style>
    </main>
  );
}