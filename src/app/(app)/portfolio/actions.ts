"use server";

import { z } from "zod";
import Papa from "papaparse";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireUserId } from "@/lib/session";
import { recordAudit } from "@/lib/auditLog";

const holdingSchema = z.object({
  ticker: z.string().trim().min(1).max(20).transform((s) => s.toUpperCase()),
  name: z.string().trim().min(1).max(200),
  exchange: z.string().trim().min(1).max(50),
  assetType: z.enum(["STOCK", "ETF"]).default("STOCK"),
  quantity: z.coerce.number().positive(),
  avgCost: z.coerce.number().min(0),
  currentPrice: z.coerce.number().min(0),
  currency: z.string().trim().min(3).max(3).transform((s) => s.toUpperCase()),
  purchaseDate: z.coerce.date(),
  broker: z.string().trim().max(100).optional().or(z.literal("")),
  fees: z.coerce.number().min(0).default(0),
  thesis: z.string().trim().max(4000).optional().or(z.literal("")),
  targetAllocationPct: z.coerce.number().min(0).max(100).optional(),
  sector: z.string().trim().max(100).optional().or(z.literal("")),
  country: z.string().trim().max(100).optional().or(z.literal("")),
});

export type HoldingFormState = { error?: string; success?: boolean };

function toHoldingData(raw: Record<string, unknown>) {
  const parsed = holdingSchema.parse(raw);
  return {
    ...parsed,
    broker: parsed.broker || null,
    thesis: parsed.thesis || null,
    sector: parsed.sector || null,
    country: parsed.country || null,
    targetAllocationPct: parsed.targetAllocationPct ?? null,
  };
}

export async function addHolding(_prev: HoldingFormState, formData: FormData): Promise<HoldingFormState> {
  const userId = await requireUserId();
  try {
    const data = toHoldingData(Object.fromEntries(formData.entries()));
    await prisma.holding.create({ data: { ...data, userId } });
    await recordAudit({ userId, action: "HOLDING_ADDED", detail: { ticker: data.ticker } });
  } catch (err) {
    return { error: err instanceof z.ZodError ? err.issues[0]?.message : "Could not save holding." };
  }
  revalidatePath("/portfolio");
  revalidatePath("/");
  return { success: true };
}

export async function updateHolding(id: string, _prev: HoldingFormState, formData: FormData): Promise<HoldingFormState> {
  const userId = await requireUserId();
  const existing = await prisma.holding.findUnique({ where: { id } });
  if (!existing || existing.userId !== userId) return { error: "Holding not found." };

  try {
    const data = toHoldingData(Object.fromEntries(formData.entries()));
    await prisma.holding.update({ where: { id }, data });
    await recordAudit({ userId, action: "HOLDING_UPDATED", detail: { ticker: data.ticker } });
  } catch (err) {
    return { error: err instanceof z.ZodError ? err.issues[0]?.message : "Could not update holding." };
  }
  revalidatePath("/portfolio");
  revalidatePath("/");
  return { success: true };
}

export async function deleteHolding(id: string) {
  const userId = await requireUserId();
  const existing = await prisma.holding.findUnique({ where: { id } });
  if (!existing || existing.userId !== userId) throw new Error("Not found");

  await prisma.holding.delete({ where: { id } });
  await recordAudit({ userId, action: "HOLDING_DELETED", detail: { ticker: existing.ticker } });
  revalidatePath("/portfolio");
  revalidatePath("/");
}

export type CsvImportState = { error?: string; success?: boolean; imported?: number; skipped?: { row: number; reason: string }[] };

export async function importHoldingsCsv(_prev: CsvImportState, formData: FormData): Promise<CsvImportState> {
  const userId = await requireUserId();
  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) {
    return { error: "Choose a CSV file first." };
  }

  const text = await file.text();
  const parsed = Papa.parse<Record<string, string>>(text, { header: true, skipEmptyLines: true });

  const toCreate: Awaited<ReturnType<typeof toHoldingData>>[] = [];
  const skipped: { row: number; reason: string }[] = [];

  parsed.data.forEach((row, idx) => {
    try {
      toCreate.push(toHoldingData(row));
    } catch (err) {
      skipped.push({
        row: idx + 2, // +1 for header, +1 for 1-indexing
        reason: err instanceof z.ZodError ? err.issues[0]?.message ?? "Invalid row" : "Invalid row",
      });
    }
  });

  if (toCreate.length > 0) {
    await prisma.holding.createMany({ data: toCreate.map((d) => ({ ...d, userId })) });
    await recordAudit({ userId, action: "HOLDINGS_CSV_IMPORTED", detail: { count: toCreate.length } });
  }

  revalidatePath("/portfolio");
  revalidatePath("/");
  return { success: true, imported: toCreate.length, skipped: skipped.length ? skipped : undefined };
}

const transactionSchema = z.object({
  type: z.enum(["BUY", "SELL", "DIVIDEND", "FEE"]),
  ticker: z.string().trim().min(1).max(20).transform((s) => s.toUpperCase()),
  quantity: z.coerce.number().optional(),
  pricePerShare: z.coerce.number().optional(),
  amount: z.coerce.number(),
  currency: z.string().trim().min(3).max(3).transform((s) => s.toUpperCase()),
  fees: z.coerce.number().min(0).default(0),
  withholdingTax: z.coerce.number().min(0).default(0),
  date: z.coerce.date(),
  note: z.string().trim().max(500).optional().or(z.literal("")),
});

export type TransactionFormState = { error?: string; success?: boolean };

export async function addTransaction(_prev: TransactionFormState, formData: FormData): Promise<TransactionFormState> {
  const userId = await requireUserId();
  try {
    const parsed = transactionSchema.parse(Object.fromEntries(formData.entries()));
    const holding = await prisma.holding.findFirst({ where: { userId, ticker: parsed.ticker } });
    await prisma.transaction.create({
      data: {
        userId,
        holdingId: holding?.id,
        type: parsed.type,
        ticker: parsed.ticker,
        quantity: parsed.quantity,
        pricePerShare: parsed.pricePerShare,
        amount: parsed.amount,
        currency: parsed.currency,
        fees: parsed.fees,
        withholdingTax: parsed.withholdingTax,
        date: parsed.date,
        note: parsed.note || null,
      },
    });
    await recordAudit({ userId, action: "TRANSACTION_ADDED", detail: { ticker: parsed.ticker, type: parsed.type } });
  } catch (err) {
    return { error: err instanceof z.ZodError ? err.issues[0]?.message : "Could not save transaction." };
  }
  revalidatePath("/portfolio");
  return { success: true };
}

const cashSchema = z.object({
  name: z.string().trim().min(1).max(100),
  balance: z.coerce.number().min(0),
  currency: z.string().trim().min(3).max(3).transform((s) => s.toUpperCase()),
  interestRatePct: z.coerce.number().min(0).max(20).optional(),
  isEmergencyFund: z.coerce.boolean().optional(),
});

export type CashFormState = { error?: string; success?: boolean };

export async function addCashAccount(_prev: CashFormState, formData: FormData): Promise<CashFormState> {
  const userId = await requireUserId();
  try {
    const parsed = cashSchema.parse({
      ...Object.fromEntries(formData.entries()),
      isEmergencyFund: formData.get("isEmergencyFund") === "on",
    });
    await prisma.cashAccount.create({ data: { ...parsed, userId } });
    await recordAudit({ userId, action: "CASH_ACCOUNT_ADDED" });
  } catch (err) {
    return { error: err instanceof z.ZodError ? err.issues[0]?.message : "Could not save cash account." };
  }
  revalidatePath("/portfolio");
  revalidatePath("/");
  return { success: true };
}

export async function deleteCashAccount(id: string) {
  const userId = await requireUserId();
  const existing = await prisma.cashAccount.findUnique({ where: { id } });
  if (!existing || existing.userId !== userId) throw new Error("Not found");
  await prisma.cashAccount.delete({ where: { id } });
  revalidatePath("/portfolio");
  revalidatePath("/");
}
