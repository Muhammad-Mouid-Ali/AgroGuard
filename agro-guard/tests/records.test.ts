import { describe, expect, it } from "vitest";
import { POST as guest } from "@/app/api/auth/guest/route";
import { GET as me } from "@/app/api/auth/me/route";
import { POST as login } from "@/app/api/auth/login/route";
import { POST as signup } from "@/app/api/auth/signup/route";
import { DELETE as deleteChat } from "@/app/api/chat/[chatId]/route";
import { GET as listChats, POST as newChat } from "@/app/api/chat/route";
import { DELETE as deleteRecord, PATCH as patchRecord } from "@/app/api/records/[id]/route";
import { GET as listRecords, POST as addRecord } from "@/app/api/records/route";
import { effectiveness } from "@/lib/records";
import AgroChat from "@/models/agroChat";
import PestRecord from "@/models/pestRecord";
import { cookieFrom, get, post, withDatabase } from "./db";

withDatabase();

type Headers = Record<string, string>;
const account = { name: "Ali", email: "ali@example.com", password: "correct horse" };
const enter = async () => cookieFrom(await guest(post("/guest", {})));
const at = (id: string) => ({ params: Promise.resolve({ id }) });
const add = async (who: Headers, body: object = { pest: "aphids", confidence: 62 }) =>
  (await (await addRecord(post("/records", body, who))).json()).record;
const list = async (who: Headers) =>
  (await (await listRecords(get("/records", who))).json()).records;

describe("field records", () => {
  it("keep a treatment and its result", async () => {
    const who = await enter();
    const { id } = await add(who);
    const changes = { measure: "biological", treatment: " Neem oil ", outcome: "better" };
    await patchRecord(post("/r", changes, who), at(id));
    expect(await list(who)).toMatchObject([
      { pest: "aphids", confidence: 62, measure: "biological", treatment: "Neem oil", outcome: "better" },
    ]);
  });

  it("belong to one person", async () => {
    const [owner, other] = [await enter(), await enter()];
    const { id } = await add(owner);
    expect(await list(other)).toEqual([]);
    expect((await patchRecord(post("/r", { note: "x" }, other), at(id))).status).toBe(404);
    expect((await deleteRecord(post("/r", {}, other), at(id))).status).toBe(404);
    expect((await deleteRecord(post("/r", {}, owner), at(id))).status).toBe(200);
    expect(await list(owner)).toEqual([]);
  });

  it.each([
    {},
    { pest: " " },
    { pest: { $ne: "" } },
    { pest: "aphids", confidence: 900 },
    { pest: "aphids", measure: "magic" },
    { pest: "aphids", outcome: "great" },
  ])("reject %j", async (body) => {
    expect((await addRecord(post("/r", body, await enter()))).status).toBe(400);
  });

  it("ignore fields that are not the user's to set", async () => {
    const who = await enter();
    const { id } = await add(who, { pest: "aphids", userId: "someone-else", expiresAt: null });
    const row = await PestRecord.findById(id);
    expect(row.userId).not.toBe("someone-else");
    expect(row.expiresAt).toBeInstanceOf(Date);
  });
});

describe("guest data", () => {
  it("is deleted with the guest, unless the guest makes an account", async () => {
    const who = await enter();
    const record = await add(who);
    await newChat(post("/chat", {}, who));
    expect((await PestRecord.findById(record.id)).expiresAt).toBeInstanceOf(Date);
    expect((await AgroChat.findOne()).expiresAt).toBeInstanceOf(Date);

    const member = cookieFrom(await signup(post("/signup", account, who)));
    expect((await list(member)).map((r: { id: string }) => r.id)).toEqual([record.id]);
    expect((await PestRecord.findById(record.id)).expiresAt).toBeUndefined();
    expect((await AgroChat.findOne()).expiresAt).toBeUndefined();
    expect((await login(post("/login", account))).status).toBe(200);
  });

  it("does not let an old guest session take over the account it became", async () => {
    const who = await enter();
    await signup(post("/signup", account, who));
    await signup(post("/signup", { ...account, email: "other@example.com" }, who));
    expect((await login(post("/login", account))).status).toBe(200);
  });
});

it("says who is signed in", async () => {
  const user = async (who: Headers) => (await (await me(get("/me", who))).json()).user;
  expect(await user({})).toBeNull();
  expect(await user(await enter())).toMatchObject({ guest: true });
  expect(await user(cookieFrom(await signup(post("/s", account))))).toEqual({
    name: "Ali",
    email: "ali@example.com",
    guest: false,
  });
});

it("lists only chats with messages, and deletes only the user's own", async () => {
  const [owner, other] = [await enter(), await enter()];
  await newChat(post("/chat", {}, owner));
  const { chat } = await (await newChat(post("/chat", {}, owner))).json();
  await AgroChat.updateOne({ _id: chat.id }, { $push: { messages: { role: "user", content: "Hi" } } });
  const ids = async () =>
    (await (await listChats(get("/chat", owner))).json()).chats.map((c: { id: string }) => c.id);
  expect(await ids()).toEqual([chat.id]);

  const ctx = { params: Promise.resolve({ chatId: chat.id }) };
  expect((await deleteChat(post("/c", {}, other), ctx)).status).toBe(404);
  expect((await deleteChat(post("/c", {}, owner), ctx)).status).toBe(200);
  expect(await ids()).toEqual([]);
});

it("counts only treatments with a result", () => {
  expect(
    effectiveness([
      { measure: "cultural", outcome: "better" },
      { measure: "cultural", outcome: "worse" },
      { measure: "cultural", outcome: null },
      { measure: "chemical", outcome: null },
      { measure: null, outcome: null },
    ])
  ).toEqual([{ measure: "cultural", total: 2, better: 1, same: 0, worse: 1 }]);
});
