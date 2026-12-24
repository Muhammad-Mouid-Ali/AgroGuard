import { randomUUID } from "node:crypto";
import { connectDB } from "@/lib/db";
import { jsonError } from "@/lib/api-guard";
import { GUEST_DAYS, sessionCookie } from "@/lib/auth-jwt";
import { clientIp, withinLimit } from "@/lib/rate-limit";
import User from "@/models/user";

/** Opens a separate, temporary account, so visitors can try the app without signing up. */
export async function POST(req: Request) {
  const secret = process.env.JWT_SECRET;
  if (!secret) return jsonError("Server is not configured.", 500);

  await connectDB();
  if (!(await withinLimit(`guest-ip:${clientIp(req)}`, 10, 3600))) {
    return jsonError("Too many guest visits. Try again later.", 429);
  }
  const user = await User.create({
    name: "Guest",
    email: `${randomUUID()}@guest.invalid`,
    // Not a bcrypt hash, so no password can ever sign in to this account.
    password: "none",
    role: "guest",
    expiresAt: new Date(Date.now() + GUEST_DAYS * 86_400_000),
  });
  return Response.json(
    { user: { name: user.name, email: user.email, guest: true } },
    { headers: { "Set-Cookie": sessionCookie(user, secret, true) } }
  );
}
