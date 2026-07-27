"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireUserId } from "@/lib/session";
import { recordAudit } from "@/lib/auditLog";
import { getOrCreateRiskSettings } from "@/server/data/riskSettings";

const schema = z.object({
  minCashReserve: z.coerce.number().min(0),
  emergencyFund: z.coerce.number().min(0),
  maxEquityAllocationPct: z.coerce.number().min(0).max(100),
  maxPositionSizePct: z.coerce.number().min(0).max(100),
  maxSectorExposurePct: z.coerce.number().min(0).max(100),
  maxSpeculativeAllocationPct: z.coerce.number().min(0).max(100),
  riskReductionStartDate: z.coerce.date().optional(),
});

export type RiskFormState = { error?: string; success?: boolean };

export async function updateRiskSettings(_prev: RiskFormState, formData: FormData): Promise<RiskFormState> {
  const userId = await requireUserId();
  await getOrCreateRiskSettings(userId);

  const parsed = schema.safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid input." };

  await prisma.riskSettings.update({ where: { userId }, data: parsed.data });
  await recordAudit({ userId, action: "RISK_SETTINGS_UPDATED" });
  revalidatePath("/risk");
  revalidatePath("/portfolio");
  return { success: true };
}
