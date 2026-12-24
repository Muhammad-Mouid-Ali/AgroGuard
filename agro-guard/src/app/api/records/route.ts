import { guard, jsonError } from "@/lib/api-guard";
import { ownedBy } from "@/lib/guest-data";
import { readFields } from "@/lib/records";
import PestRecord from "@/models/pestRecord";
import { toRecord } from "./to-record";

const MAX_RECORDS = 500;

/** The user's field records, newest first. */
export async function GET(req: Request) {
  const auth = await guard(req);
  if ("response" in auth) return auth.response;
  const rows = await PestRecord.find({ userId: auth.user.id })
    .sort({ createdAt: -1 })
    .limit(MAX_RECORDS)
    .lean();
  return Response.json({ records: rows.map(toRecord) });
}

export async function POST(req: Request) {
  const auth = await guard(req);
  if ("response" in auth) return auth.response;
  const fields = readFields(await req.json().catch(() => null));
  if (!fields?.pest) return jsonError("Name the pest, and check the other fields.", 400);
  if ((await PestRecord.countDocuments({ userId: auth.user.id })) >= MAX_RECORDS) {
    return jsonError(`You can keep up to ${MAX_RECORDS} records. Delete some old ones first.`, 409);
  }
  const row = await PestRecord.create({ ...fields, ...ownedBy(auth.user) });
  return Response.json({ record: toRecord(row) }, { status: 201 });
}
