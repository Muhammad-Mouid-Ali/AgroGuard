import { redirect } from "next/navigation";

/** Legacy URL — full chat lives at `/chat`. */
export default function ChatbotRedirectPage() {
  redirect("/chat");
}
