import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import PestModel from "@/models/PestModel";
import jwt from "jsonwebtoken";

export async function POST(req) {
  try {
    // Get token (Bearer <token>)
    const authHeader = req.headers.get("authorization");
    const token = authHeader?.split(" ")[1];

    if (!token) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      );
    }

    if (!process.env.JWT_SECRET) {
      console.error("Missing JWT_SECRET in environment variables");
      return NextResponse.json(
        { error: "Server misconfigured" },
        { status: 500 }
      );
    }

    // Verify JWT
    let user;
    try {
      user = jwt.verify(token, process.env.JWT_SECRET);
    } catch (error) {
      return NextResponse.json(
        { error: "Invalid or expired token" },
        { status: 403 }
      );
    }

    await connectDB();

    // Read body
    const body = await req.json();
    const { pest, confidence, time } = body;

    if (!pest || !confidence || !time) {
      return NextResponse.json(
        { error: "Missing required fields" },
        { status: 400 }
      );
    }

    const record = await PestModel.create({
      userId: user.id,
      pest,
      confidence,
      time,
    });

    return NextResponse.json(
      { success: true, record },
      { status: 200 }
    );

  } catch (err) {
    console.error("API Error:", err);
    return NextResponse.json(
      { error: "Server error" },
      { status: 500 }
    );
  }
}
