import { clearedCookie } from "@/lib/auth-jwt";

export function POST() {
  return Response.json({ success: true }, { headers: { "Set-Cookie": clearedCookie() } });
}
