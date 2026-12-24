import jwt from "jsonwebtoken";

export type JwtPayload = {
  id: string;
  email: string;
  /** Set for visitors who are trying the app without an account. */
  guest?: boolean;
};

/**
 * Reads Bearer JWT from a Request and returns the verified payload, or null.
 */
export function getUserFromRequest(req: Request): JwtPayload | null {
  const authHeader = req.headers.get("authorization");
  const token = authHeader?.split(" ")[1];
  if (!token || !process.env.JWT_SECRET) {
    return null;
  }
  try {
    return jwt.verify(token, process.env.JWT_SECRET, {
      algorithms: ["HS256"],
    }) as JwtPayload;
  } catch {
    return null;
  }
}
