import jwt from "jsonwebtoken";

export type JwtPayload = {
  id: string;
  email: string;
  /** Set for visitors who are trying the app without an account. */
  guest?: boolean;
  /** Seconds since 1970. Set by the library. */
  exp?: number;
};

const COOKIE = "agroguard_session";
const DAY = 86_400;
export const GUEST_DAYS = 1;
const MEMBER_DAYS = 7;

/** Reads the signed-in user from the session cookie, or from a Bearer token. */
export function getUserFromRequest(req: Request): JwtPayload | null {
  const token = readCookie(req) ?? req.headers.get("authorization")?.split(" ")[1];
  if (!token || !process.env.JWT_SECRET) return null;
  try {
    return jwt.verify(token, process.env.JWT_SECRET, { algorithms: ["HS256"] }) as JwtPayload;
  } catch {
    return null;
  }
}

function readCookie(req: Request): string | undefined {
  return req.headers
    .get("cookie")
    ?.split(";")
    .map((c) => c.trim())
    .find((c) => c.startsWith(`${COOKIE}=`))
    ?.slice(COOKIE.length + 1);
}

/**
 * A Set-Cookie header that signs the user in. Scripts cannot read the cookie, and other
 * sites cannot send it along with a POST.
 */
export function sessionCookie(
  user: { _id: unknown; email: string },
  secret: string,
  guest = false
): string {
  const maxAge = (guest ? GUEST_DAYS : MEMBER_DAYS) * DAY;
  const payload = { id: String(user._id), email: user.email, ...(guest ? { guest: true } : {}) };
  return cookie(jwt.sign(payload, secret, { expiresIn: maxAge }), maxAge);
}

export const clearedCookie = () => cookie("", 0);

function cookie(value: string, maxAge: number): string {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `${COOKIE}=${value}; Path=/; Max-Age=${maxAge}; HttpOnly; SameSite=Lax${secure}`;
}
