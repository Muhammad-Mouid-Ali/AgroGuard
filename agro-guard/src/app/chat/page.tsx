import type { Metadata } from "next";
import { Suspense } from "react";
import ChatApp from "@/components/chat/ChatApp";

export const metadata: Metadata = {
  title: "Ask a question",
  description: "Ask about crop pests and diseases. Answers cite the factsheets they come from.",
};

export default function ChatPage() {
  return (
    <Suspense>
      <ChatApp />
    </Suspense>
  );
}
