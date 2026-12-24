import mongoose from "mongoose";
import { guard, jsonError } from "@/lib/api-guard";
import { readFields } from "@/lib/records";
import PestRecord from "@/models/pestRecord";
import { toRecord } from "../to-record";

type RouteCtx = { params: Promise<{ id: string }> };

export async function PATCH(req: Request, ctx: RouteCtx) {
  const auth = await guard(req);
  if ("response" in auth) return auth.response;
  const { id } = await ctx.params;
  if (!mongoose.isValidObjectId(id)) return jsonError("Not found", 404);
  const fields = readFields(await req.json().catch(() => null));
  if (!fields || !Object.keys(fields).length) return jsonError("Invalid fields", 400);
  const row = await PestRecord.findOneAndUpdate(
    { _id: id, userId: auth.user.id },
    { $set: fields },
    { returnDocument: "after" }
  );
  return row ? Response.json({ record: toRecord(row) }) : jsonError("Not found", 404);
}

export async function DELETE(req: Request, ctx: RouteCtx) {
  const auth = await guard(req);
  if ("response" in auth) return auth.response;
  const { id } = await ctx.params;
  if (!mongoose.isValidObjectId(id)) return jsonError("Not found", 404);
  const { deletedCount } = await PestRecord.deleteOne({ _id: id, userId: auth.user.id });
  return deletedCount ? Response.json({ success: true }) : jsonError("Not found", 404);
}
