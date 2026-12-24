import jwt from "jsonwebtoken";
import { describe, expect, it } from "vitest";
import { POST as advice } from "@/app/api/ai/crop-disease-solutions/route";
import { POST as treatments } from "@/app/api/ai/pests-treatments/route";
import { POST as guest } from "@/app/api/auth/guest/route";
import { POST as login } from "@/app/api/auth/login/route";
import { POST as signup } from "@/app/api/auth/signup/route";
import { POST as cropHealth } from "@/app/api/crop-health/route";
import { POST as audio } from "@/app/api/detect-audio/route";
import { GET as trends, POST as addTrends } from "@/app/api/pest-trends/route";
import { LIMITS, MAX_UPLOAD_BYTES } from "@/lib/api-guard";
import { connectDB } from "@/lib/db";
import RateLimit from "@/models/rateLimit";
import User from "@/models/user";
import { cookieFrom, get, post, withDatabase } from "./db";

withDatabase();

const account = { name: "Ali", email: "Ali@example.com", password: "correct horse" };
const bearer = (id: string) => ({
  Authorization: `Bearer ${jwt.sign({ id, email: "x@example.com" }, "test-secret")}`,
});

describe("accounts", () => {
  it("never returns the password hash", async () => {
    const created = await signup(post("/signup", account));
    const signedIn = await login(post("/login", account));
    for (const res of [created, signedIn]) {
      expect(res.status).toBe(200);
      const text = await res.text();
      expect(text).not.toMatch(/password|\$2[aby]\$/);
    }
  });

  it("keeps the session where scripts cannot read it", async () => {
    await signup(post("/signup", account));
    const res = await login(post("/login", account));
    expect(res.headers.get("set-cookie")).toMatch(/HttpOnly; SameSite=Lax/);
    expect(await res.json()).not.toHaveProperty("token");
  });

  it("gives the same answer for an unknown email and a wrong password", async () => {
    await signup(post("/signup", account));
    const wrong = await login(post("/login", { ...account, password: "nope nope" }));
    const unknown = await login(post("/login", { email: "no@example.com", password: "nope nope" }));
    expect([wrong.status, await wrong.text()]).toEqual([unknown.status, await unknown.text()]);
  });

  it("rejects query objects in place of text", async () => {
    const res = await login(post("/login", { email: { $ne: null }, password: "x" }));
    expect(res.status).toBe(400);
  });

  it("rejects weak passwords", async () => {
    expect((await signup(post("/signup", { ...account, password: "short" }))).status).toBe(400);
  });

  it("stops repeated login attempts", async () => {
    let last = 0;
    for (let i = 0; i < 11; i++) {
      last = (await login(post("/login", { ...account, password: "wrong one" }))).status;
    }
    expect(last).toBe(429);
  });
});

describe("guests", () => {
  const visit = async () => cookieFrom(await guest(post("/guest", {})));
  const payload = (h: { Cookie: string }) => jwt.decode(h.Cookie.split("=")[1]) as jwt.JwtPayload;

  it("get separate accounts that expire and that no password opens", async () => {
    const [a, b] = (await Promise.all([visit(), visit()])).map(payload);
    expect(a.id).not.toBe(b.id);
    expect(a.exp! - a.iat!).toBe(86_400);
    expect((await User.findById(a.id))!.expiresAt.getTime()).toBeGreaterThan(Date.now());
    expect((await login(post("/login", { email: a.email, password: "none" }))).status).toBe(401);
  });

  it("share one daily limit, which does not affect members", async () => {
    await connectDB();
    const slot = Math.floor(Date.now() / 86_400_000);
    await RateLimit.create({
      _id: `advice:guests:${slot}`,
      count: LIMITS.advice.guestsPerDay,
      expiresAt: new Date(Date.now() + 60_000),
    });
    const guestReply = await treatments(post("/t", {}, await visit()));
    const memberReply = await treatments(post("/t", {}, bearer("a".repeat(24))));
    expect([guestReply.status, memberReply.status]).toEqual([429, 400]);
  });
});

describe("routes that spend quota", () => {
  it.each([
    ["treatments", treatments],
    ["disease advice", advice],
    ["crop health", cropHealth],
    ["sound detection", audio],
  ])("%s needs a login", async (_, route) => {
    expect((await route(post("/x", {}))).status).toBe(401);
    expect((await route(post("/x", {}, { Authorization: "Bearer forged" }))).status).toBe(401);
  });

  it("rejects uploads above the limit", async () => {
    process.env.CROP_HEALTH_API_KEY = "test";
    const form = new FormData();
    form.set("file", new Blob([new Uint8Array(MAX_UPLOAD_BYTES + 1)], { type: "image/png" }));
    const res = await cropHealth(
      new Request("http://test/x", { method: "POST", body: form, headers: bearer("a".repeat(24)) })
    );
    expect(res.status).toBe(413);
  });
});

it("keeps each user's trends separate", async () => {
  const [a, b] = [bearer("a".repeat(24)), bearer("b".repeat(24))];
  await addTrends(post("/t", { deltas: { aphids: 3 } }, a));
  const read = async (headers: Record<string, string>) =>
    (await (await trends(get("/t", headers))).json()).pestTotals;
  expect(await read(a)).toEqual([{ pest: "aphids", count: 3 }]);
  expect(await read(b)).toEqual([]);
});

it("counts a find on the reader's own calendar day, within a day of UTC", async () => {
  const who = bearer("a".repeat(24));
  const day = (offset: number) => new Date(Date.now() + offset * 86_400_000).toISOString().slice(0, 10);
  await addTrends(post("/t", { today: day(1), deltas: { aphids: 1 } }, who));
  await addTrends(post("/t", { today: day(-30), deltas: { grub: 1 } }, who));
  const { dailyTotals } = await (await trends(get(`/t?today=${day(1)}`, who))).json();
  expect(dailyTotals.slice(-2)).toEqual([
    { day: day(0), total: 1 },
    { day: day(1), total: 1 },
  ]);
});
