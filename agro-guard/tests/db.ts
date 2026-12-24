import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server-core";
import { afterAll, afterEach, beforeAll } from "vitest";

/** Starts a throwaway MongoDB. Set MONGOMS_SYSTEM_BINARY to use an installed mongod. */
export function withDatabase() {
  let server: MongoMemoryServer;
  beforeAll(async () => {
    server = await MongoMemoryServer.create();
    process.env.MONGODB_URI = server.getUri();
    process.env.JWT_SECRET = "test-secret";
  });
  afterEach(async () => {
    await mongoose.connection.db?.dropDatabase();
  });
  afterAll(async () => {
    await mongoose.disconnect();
    await server.stop();
  });
}

export function post(url: string, body: unknown, headers: Record<string, string> = {}) {
  return new Request(`http://test${url}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(body),
  });
}

export const get = (url: string, headers: Record<string, string> = {}) =>
  new Request(`http://test${url}`, { headers });

/** The session a response opened, as request headers. */
export const cookieFrom = (res: Response) => ({
  Cookie: res.headers.get("set-cookie")!.split(";")[0],
});
