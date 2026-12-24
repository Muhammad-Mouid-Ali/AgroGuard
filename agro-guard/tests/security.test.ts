import jwt from "jsonwebtoken";
import { describe, expect, it } from "vitest";
import { POST as advice } from "@/app/api/ai/crop-disease-solutions/route";
import { POST as treatments } from "@/app/api/ai/pests-treatments/route";
import { POST as login } from "@/app/api/auth/login/route";
import { POST as signup } from "@/app/api/auth/signup/route";
import { POST as cropHealth } from "@/app/api/crop-health/route";
import { POST as audio } from "@/app/api/detect-audio/route";
import { GET as trends, POST as addTrends } from "@/app/api/pest-trends/route";
import { MAX_UPLOAD_BYTES } from "@/lib/api-guard";
import { post, withDatabase } from "./db";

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
    (await (await trends(new Request("http://test/t", { headers }))).json()).pestTotals;
  expect(await read(a)).toEqual([{ pest: "aphids", count: 3 }]);
  expect(await read(b)).toEqual([]);
});
