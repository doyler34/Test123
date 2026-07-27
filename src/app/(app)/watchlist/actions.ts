"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireUserId } from "@/lib/session";
import { recordAudit } from "@/lib/auditLog";

export type ActionState = { error?: string; success?: boolean };

export async function createWatchlist(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const userId = await requireUserId();
  const name = String(formData.get("name") ?? "").trim();
  if (!name) return { error: "Name is required." };

  await prisma.watchlist.create({ data: { userId, name } });
  await recordAudit({ userId, action: "WATCHLIST_CREATED", detail: { name } });
  revalidatePath("/watchlist");
  return { success: true };
}

export async function deleteWatchlist(id: string) {
  const userId = await requireUserId();
  const existing = await prisma.watchlist.findUnique({ where: { id } });
  if (!existing || existing.userId !== userId) throw new Error("Not found");
  await prisma.watchlist.delete({ where: { id } });
  await recordAudit({ userId, action: "WATCHLIST_DELETED" });
  revalidatePath("/watchlist");
}

const MIN_STRONG_LEN = 30;

const itemSchema = z
  .object({
    watchlistId: z.string().min(1),
    ticker: z.string().trim().min(1).max(20).transform((s) => s.toUpperCase()),
    name: z.string().trim().min(1).max(200),
    reason: z.string().trim().min(1).max(4000),
    buyRangeLow: z.coerce.number().optional(),
    buyRangeHigh: z.coerce.number().optional(),
    currentValuationNote: z.string().trim().max(2000).optional().or(z.literal("")),
    mainRisks: z.string().trim().min(1).max(4000),
    expectedHoldingPeriod: z.string().trim().max(100).optional().or(z.literal("")),
    researchStatus: z.enum(["NOT_STARTED", "IN_PROGRESS", "READY"]).default("NOT_STARTED"),
    convictionLevel: z.enum(["LOW", "MEDIUM", "HIGH", "STRONG"]).default("LOW"),
    nextEarningsDate: z.coerce.date().optional(),
    reviewDate: z.coerce.date().optional(),
  })
  .refine(
    (data) =>
      data.convictionLevel !== "STRONG" ||
      (data.reason.length >= MIN_STRONG_LEN && data.mainRisks.length >= MIN_STRONG_LEN),
    {
      message: `"Strong" conviction requires a written thesis (reason) and risk section of at least ${MIN_STRONG_LEN} characters each.`,
      path: ["convictionLevel"],
    },
  );

export async function addWatchlistItem(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const userId = await requireUserId();
  const parsed = itemSchema.safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid input." };

  const watchlist = await prisma.watchlist.findUnique({ where: { id: parsed.data.watchlistId } });
  if (!watchlist || watchlist.userId !== userId) return { error: "Watchlist not found." };

  const { watchlistId, ...rest } = parsed.data;
  await prisma.watchlistItem.create({
    data: {
      watchlistId,
      ...rest,
      currentValuationNote: rest.currentValuationNote || null,
      expectedHoldingPeriod: rest.expectedHoldingPeriod || null,
    },
  });
  await recordAudit({ userId, action: "WATCHLIST_ITEM_ADDED", detail: { ticker: rest.ticker } });
  revalidatePath("/watchlist");
  return { success: true };
}

export async function updateWatchlistItem(id: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  const userId = await requireUserId();
  const existing = await prisma.watchlistItem.findUnique({ where: { id }, include: { watchlist: true } });
  if (!existing || existing.watchlist.userId !== userId) return { error: "Not found." };

  const parsed = itemSchema.safeParse({ ...Object.fromEntries(formData.entries()), watchlistId: existing.watchlistId });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid input." };

  const { ticker, name, reason, buyRangeLow, buyRangeHigh, mainRisks, researchStatus, convictionLevel, nextEarningsDate, reviewDate } =
    parsed.data;
  await prisma.watchlistItem.update({
    where: { id },
    data: {
      ticker,
      name,
      reason,
      buyRangeLow,
      buyRangeHigh,
      mainRisks,
      researchStatus,
      convictionLevel,
      nextEarningsDate,
      reviewDate,
      currentValuationNote: parsed.data.currentValuationNote || null,
      expectedHoldingPeriod: parsed.data.expectedHoldingPeriod || null,
    },
  });
  await recordAudit({ userId, action: "WATCHLIST_ITEM_UPDATED", detail: { ticker } });
  revalidatePath("/watchlist");
  return { success: true };
}

export async function deleteWatchlistItem(id: string) {
  const userId = await requireUserId();
  const existing = await prisma.watchlistItem.findUnique({ where: { id }, include: { watchlist: true } });
  if (!existing || existing.watchlist.userId !== userId) throw new Error("Not found");
  await prisma.watchlistItem.delete({ where: { id } });
  await recordAudit({ userId, action: "WATCHLIST_ITEM_DELETED" });
  revalidatePath("/watchlist");
}

const journalSchema = z.object({
  ticker: z.string().trim().min(1).max(20).transform((s) => s.toUpperCase()),
  watchlistItemId: z.string().optional().or(z.literal("")),
  decision: z.enum(["BUY", "HOLD", "REDUCE", "SELL", "AVOID"]),
  date: z.coerce.date(),
  reasoning: z.string().trim().min(1).max(4000),
  evidence: z.string().trim().min(1).max(4000),
  risksConsidered: z.string().trim().min(1).max(4000),
  expectedOutcome: z.string().trim().min(1).max(4000),
  invalidationConditions: z.string().trim().min(1).max(4000),
});

export async function addJournalEntry(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const userId = await requireUserId();
  const parsed = journalSchema.safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid input." };

  const { watchlistItemId, ...rest } = parsed.data;
  await prisma.journalEntry.create({
    data: { userId, watchlistItemId: watchlistItemId || null, ...rest },
  });
  await recordAudit({ userId, action: "JOURNAL_ENTRY_ADDED", detail: { ticker: rest.ticker, decision: rest.decision } });
  revalidatePath("/watchlist");
  return { success: true };
}
