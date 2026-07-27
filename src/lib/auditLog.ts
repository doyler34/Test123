import { prisma } from "@/lib/prisma";
import type { Prisma } from "@prisma/client";

export async function recordAudit(entry: {
  userId?: string;
  action: string;
  detail?: Record<string, unknown>;
  ip?: string;
}) {
  try {
    await prisma.auditLog.create({
      data: {
        userId: entry.userId,
        action: entry.action,
        detail: entry.detail as Prisma.InputJsonValue | undefined,
        ip: entry.ip,
      },
    });
  } catch (err) {
    // Auditing must never break the primary action it's observing.
    console.error("audit log write failed", err);
  }
}
