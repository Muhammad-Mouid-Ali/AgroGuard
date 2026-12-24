"use client";

import Header from "@/components/Header";
import Footer from "@/components/Footer";
import RequireAuth from "@/components/auth/RequireAuth";
import AgroChatApp from "@/components/Chat/AgroChatApp";

export default function ChatPage() {
  return (
    <RequireAuth>
      <Header />
      <main className="min-h-screen bg-quaternary">
        <AgroChatApp />
      </main>
      <Footer />
    </RequireAuth>
  );
}
