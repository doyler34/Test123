"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireUserId } from "@/lib/session";
import { recordAudit } from "@/lib/auditLog";

const goalSchema = z.object({
  currentSavings: z.coerce.number().min(0),
  currentPortfolioValue: z.coerce.number().min(0),
  monthlyContribution: z.coerce.number().min(0),
  targetAmountLow: z.coerce.number().min(0),
  targetAmountHigh: z.coerce.number().min(0),
  targetDate: z.coerce.date(),
  expectedAnnualReturnPct: z.coerce.number().min(-50).max(50),
  cashInterestRatePct: z.coerce.number().min(0).max(20),
  inflationAssumptionPct: z.coerce.number().min(0).max(20),
  investmentFeesPct: z.coerce.number().min(0).max(10),
  estimatedTaxPct: z.coerce.number().min(0).max(60),
});

export type GoalFormState = { error?: string; success?: boolean };

export async function updateGoalSettings(_prev: GoalFormState, formData: FormData): Promise<GoalFormState> {
  const userId = await requireUserId();
  const parsed = goalSchema.safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  }
  if (parsed.data.targetAmountHigh < parsed.data.targetAmountLow) {
    return { error: "Target maximum must be greater than or equal to the target minimum." };
  }

  await prisma.goalSettings.update({
    where: { userId },
    data: parsed.data,
  });

  await recordAudit({ userId, action: "GOAL_SETTINGS_UPDATED" });
  revalidatePath("/goal");
  revalidatePath("/");
  revalidatePath("/risk");
  return { success: true };
}

const oneOffSchema = z.object({
  amount: z.coerce.number().positive(),
  date: z.coerce.date(),
  note: z.string().optional(),
});

export async function addOneOffDeposit(formData: FormData) {
  const userId = await requireUserId();
  const goal = await prisma.goalSettings.findUniqueOrThrow({ where: { userId } });
  const parsed = oneOffSchema.parse(Object.fromEntries(formData.entries()));

  await prisma.goalOneOffDeposit.create({
    data: { goalId: goal.id, amount: parsed.amount, date: parsed.date, note: parsed.note || null },
  });
  await recordAudit({ userId, action: "GOAL_ONE_OFF_DEPOSIT_ADDED", detail: { amount: parsed.amount } });
  revalidatePath("/goal");
  revalidatePath("/");
}

export async function deleteOneOffDeposit(id: string) {
  const userId = await requireUserId();
  const deposit = await prisma.goalOneOffDeposit.findUnique({ where: { id }, include: { goal: true } });
  if (!deposit || deposit.goal.userId !== userId) throw new Error("Not found");

  await prisma.goalOneOffDeposit.delete({ where: { id } });
  await recordAudit({ userId, action: "GOAL_ONE_OFF_DEPOSIT_DELETED" });
  revalidatePath("/goal");
  revalidatePath("/");
}
