import type { JwtPayload } from "@/lib/auth-jwt";
import AgroChat from "@/models/agroChat";
import PestDayStat from "@/models/pestDayStat";
import PestRecord from "@/models/pestRecord";

/** Fields for new documents, so what a guest saves is deleted together with the guest. */
export function ownedBy(user: JwtPayload) {
  return {
    userId: user.id,
    ...(user.guest && user.exp ? { expiresAt: new Date(user.exp * 1000) } : {}),
  };
}

/** Keeps a guest's data for good, once the guest has made an account. */
export async function keepGuestData(userId: string) {
  const keep = { $unset: { expiresAt: 1 } };
  await Promise.all([
    AgroChat.updateMany({ userId }, keep),
    PestDayStat.updateMany({ userId }, keep),
    PestRecord.updateMany({ userId }, keep),
  ]);
}
