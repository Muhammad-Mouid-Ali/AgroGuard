import { connectDB } from "@/lib/db";
import { getUserFromRequest } from "@/lib/auth-jwt";
import User from "@/models/user";

/** Who is signed in, or null. Never an error, because every page asks. */
export async function GET(req: Request) {
  const session = getUserFromRequest(req);
  if (!session) return Response.json({ user: null });
  await connectDB();
  const user = await User.findById(session.id).select("name email role").lean();
  return Response.json({
    user: user && { name: user.name, email: user.email, guest: user.role === "guest" },
  });
}
