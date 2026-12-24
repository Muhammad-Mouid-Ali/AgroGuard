import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { connectDB } from "@/lib/db";
import { jsonError } from "@/lib/api-guard";
import { clientIp, withinLimit } from "@/lib/rate-limit";
import User from "@/models/user";

const WRONG = "Email or password is incorrect.";
/** Compared against when the email is unknown, so both cases take the same time. */
const DUMMY_HASH = bcrypt.hashSync("no-such-user", 10);

export async function POST(req: Request) {
  const secret = process.env.JWT_SECRET;
  if (!secret) return jsonError("Server is not configured.", 500);

  const body = await req.json().catch(() => null);
  const email = body?.email;
  const password = body?.password;
  if (typeof email !== "string" || typeof password !== "string") {
    return jsonError("Email and password are required.", 400);
  }

  await connectDB();
  const address = email.trim().toLowerCase();
  const allowed =
    (await withinLimit(`login-ip:${clientIp(req)}`, 30, 900)) &&
    (await withinLimit(`login-email:${address}`, 10, 900));
  if (!allowed) return jsonError("Too many attempts. Try again in 15 minutes.", 429);

  // Accounts made before emails were lowercased are matched as typed.
  const user = await User.findOne({ email: { $in: [address, email.trim()] } });
  const valid = await bcrypt.compare(password, user?.password ?? DUMMY_HASH);
  if (!user || !valid) return jsonError(WRONG, 401);

  const token = jwt.sign({ id: String(user._id), email: user.email }, secret, {
    expiresIn: "7d",
  });
  return Response.json({
    success: true,
    token,
    user: { id: String(user._id), name: user.name, email: user.email },
  });
}
