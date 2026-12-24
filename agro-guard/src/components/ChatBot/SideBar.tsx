"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

export default function SideBar() {
  const [isVisible, setIsVisible] = useState(false);
  const [history] = useState([
    { id: 1, title: "Crop Disease Query", date: "Oct 15", preview: "How to treat..." },
    { id: 2, title: "Soil Health Check", date: "Oct 14", preview: "My soil test results..." },
    { id: 3, title: "Pest Identification", date: "Oct 13", preview: "What are these bugs..." },
    { id: 4, title: "Crop Disease Query", date: "Oct 12", preview: "How to treat..." },
    { id: 5, title: "Pest Identification", date: "Oct 11", preview: "What are these bugs..." },
    { id: 6, title: "Crop Disease Query", date: "Oct 10", preview: "How to treat..." },
  ]);

  useEffect(() => {
    setTimeout(() => setIsVisible(true), 100);
  }, []);

  return (
    <aside className="w-80 bg-tertiary pt-[80px] h-[900px] border-r border-secondary/30 flex flex-col">
      {/* Header */}
      <div className="p-6 border-b border-secondary/30">
        <h1 className="text-2xl font-bold text-primary mb-2">Chat History</h1>
        <p className="text-secondary/80 text-sm">Your previous conversations</p>
      </div>

      {/* New Chat Button */}
      <Link 
        href="/chatbot/new"
        className="mx-6 mt-6 mb-4 px-4 py-3 rounded-xl bg-gradient-to-r from-primary to-secondary text-quaternary font-semibold text-center hover:scale-105 transition-all duration-200 shadow-lg hover:shadow-primary/20"
      >
        + Start New Chat
      </Link>

      {/* History List */}
      <div className="flex-1 overflow-y-auto px-6 mb-[90px] pb-6 scrollbar-hide">
        {history.map((chat, index) => (
          <Link 
            key={chat.id}
            href={`/chatbot/${chat.id}`}
            className={`flex items-center gap-4 p-4 rounded-xl mb-3 bg-white/10 hover:bg-white/20 border border-secondary/20 hover:border-secondary/40 transition-all duration-200 group ${
                isVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4"
            }`}
            style={{
                transitionDelay: `${index * 150}ms`,
                transitionDuration: '500ms'
            }}
          >
            <div className="w-12 h-12 bg-gradient-to-br from-secondary to-primary rounded-lg flex items-center justify-center flex-shrink-0">
              <span className="text-quaternary text-xl">💬</span>
            </div>
            <div className="flex-1 min-w-0">
              <h3 className="font-semibold text-primary truncate group-hover:text-secondary">{chat.title}</h3>
              <p className="text-secondary/70 text-sm truncate">{chat.preview}</p>
              <p className="text-secondary/50 text-xs mt-1">{chat.date}</p>
            </div>
          </Link>
        ))}
        
        {history.length === 0 && (
          <div className="text-center py-12 text-secondary/50">
            <span className="text-4xl mb-4 block">💭</span>
            <p className="text-sm">No chats yet. Start your first conversation!</p>
          </div>
        )}
      </div>
    </aside>
  );
}