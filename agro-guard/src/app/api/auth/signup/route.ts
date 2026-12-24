import bcrypt from "bcrypt";
import { connectDB } from "@/lib/db";
import { jsonError } from "@/lib/api-guard";
import { clientIp, withinLimit } from "@/lib/rate-limit";
import User from "@/models/user";

export async function POST(req: Request) {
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
    return jsonError("Email already taken", 400);
  }

  const user = await User.create({
    name: name.trim().slice(0, 100),
    email: address,
    password: await bcrypt.hash(password, 10),
  });
  return Response.json({
    success: true,
    user: { id: String(user._id), name: user.name, email: user.email },
  });
}
