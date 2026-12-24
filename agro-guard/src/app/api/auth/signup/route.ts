import { connectDB } from "../../../../lib/db";
import User from "../../../../models/user";
import bcrypt from "bcrypt";


export async function POST(req: Request) {
  await connectDB();

  const { name, email, password } = await req.json();

  const exists = await User.findOne({ email });
  if (exists)
    return Response.json({ error: "Email already taken" }, { status: 400 });

  const hashed = await bcrypt.hash(password, 10);

  const user = await User.create({
    name,
    email,
    password: hashed,
  });

  return Response.json({ success: true, user });
}
