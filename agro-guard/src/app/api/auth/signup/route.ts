import bcrypt from "bcrypt";
import { connectDB } from "@/lib/db";
import { jsonError } from "@/lib/api-guard";
import { getUserFromRequest, sessionCookie } from "@/lib/auth-jwt";
import { keepGuestData } from "@/lib/guest-data";
import { clientIp, withinLimit } from "@/lib/rate-limit";
import User from "@/models/user";

/** Makes an account and signs in. A guest who signs up keeps their chats and records. */
export async function POST(req: Request) {
  const secret = process.env.JWT_SECRET;
  if (!secret) return jsonError("Server is not configured.", 500);

  const body = await req.json().catch(() => null);
  const { name, email, password } = body ?? {};
  if (
    typeof name !== "string" ||
    typeof email !== "string" ||
    typeof password !== "string" ||
    !name.trim()
  ) {
    return jsonError("Name, email and password are required.", 400);
  }
  const address = email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address) || address.length > 254) {
    return jsonError("Enter a valid email address.", 400);
  }
  // bcrypt ignores everything after 72 bytes.
  if (password.length < 8 || Buffer.byteLength(password) > 72) {
    return jsonError("Use a password of 8 to 72 characters.", 400);
  }

  await connectDB();
  if (!(await withinLimit(`signup-ip:${clientIp(req)}`, 10, 3600))) {
    return jsonError("Too many sign-ups. Try again later.", 429);
  }
  if (await User.exists({ email: { $in: [address, email.trim()] } })) {
    return jsonError("This email already has an account. Sign in instead.", 409);
  }

  const details = {
    name: name.trim().slice(0, 100),
    email: address,
    password: await bcrypt.hash(password, 10),
  };
  const session = getUserFromRequest(req);
  let user = session?.guest
    ? await User.findOneAndUpdate(
        { _id: session.id, role: "guest" },
        { $set: { ...details, role: "user" }, $unset: { expiresAt: 1 } },
        { returnDocument: "after" }
      )
    : null;
  if (user) await keepGuestData(String(user._id));
  else user = await User.create(details);

  return Response.json(
    { user: { name: user.name, email: user.email, guest: false } },
    { headers: { "Set-Cookie": sessionCookie(user, secret) } }
  );
}
