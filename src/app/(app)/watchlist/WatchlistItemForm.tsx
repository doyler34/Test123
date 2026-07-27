"use client";

import { useActionState } from "react";
import type { ActionState } from "./actions";

type Item = {
  id: string;
  ticker: string;
  name: string;
  reason: string;
  buyRangeLow: number | null;
  buyRangeHigh: number | null;
  currentValuationNote: string | null;
  mainRisks: string;
  expectedHoldingPeriod: string | null;
  researchStatus: string;
  convictionLevel: string;
  nextEarningsDate: string | null;
  reviewDate: string | null;
};

export default function WatchlistItemForm({
  watchlistId,
  action,
  item,
  submitLabel = "Add to watchlist",
}: {
  watchlistId: string;
  action: (state: ActionState, formData: FormData) => Promise<ActionState>;
  item?: Item;
  submitLabel?: string;
}) {
  const [state, formAction, pending] = useActionState(action, {} as ActionState);

  return (
    <form action={formAction} className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4">
      <input type="hidden" name="watchlistId" value={watchlistId} />
      <div className="flex flex-col gap-1">
        <label className="text-xs text-text-secondary">Ticker</label>
        <input name="ticker" defaultValue={item?.ticker} required className="rounded-md border border-border-subtle bg-bg-inset px-2 py-1.5 text-sm text-text-primary outline-none focus:border-accent" />
      </div>
      <div className="flex flex-col gap-1">
        <label className="text-xs text-text-secondary">Name</label>
        <input name="name" defaultValue={item?.name} required className="rounded-md border border-border-subtle bg-bg-inset px-2 py-1.5 text-sm text-text-primary outline-none focus:border-accent" />
      </div>
      <div className="flex flex-col gap-1">
        <label className="text-xs text-text-secondary">Buy range low</label>
        <input name="buyRangeLow" type="number" step="0.01" defaultValue={item?.buyRangeLow ?? ""} className="rounded-md border border-border-subtle bg-bg-inset px-2 py-1.5 text-sm text-text-primary outline-none focus:border-accent" />
      </div>
      <div className="flex flex-col gap-1">
        <label className="text-xs text-text-secondary">Buy range high</label>
        <input name="buyRangeHigh" type="number" step="0.01" defaultValue={item?.buyRangeHigh ?? ""} className="rounded-md border border-border-subtle bg-bg-inset px-2 py-1.5 text-sm text-text-primary outline-none focus:border-accent" />
      </div>
      <div className="flex flex-col gap-1">
        <label className="text-xs text-text-secondary">Research status</label>
        <select name="researchStatus" defaultValue={item?.researchStatus ?? "NOT_STARTED"} className="rounded-md border border-border-subtle bg-bg-inset px-2 py-1.5 text-sm text-text-primary outline-none focus:border-accent">
          <option value="NOT_STARTED">Not started</option>
          <option value="IN_PROGRESS">In progress</option>
          <option value="READY">Ready</option>
        </select>
      </div>
      <div className="flex flex-col gap-1">
        <label className="text-xs text-text-secondary">Conviction</label>
        <select name="convictionLevel" defaultValue={item?.convictionLevel ?? "LOW"} className="rounded-md border border-border-subtle bg-bg-inset px-2 py-1.5 text-sm text-text-primary outline-none focus:border-accent">
          <option value="LOW">Low</option>
          <option value="MEDIUM">Medium</option>
          <option value="HIGH">High</option>
          <option value="STRONG">Strong</option>
        </select>
      </div>
      <div className="flex flex-col gap-1">
        <label className="text-xs text-text-secondary">Expected holding period</label>
        <input name="expectedHoldingPeriod" defaultValue={item?.expectedHoldingPeriod ?? ""} placeholder="e.g. 5+ years" className="rounded-md border border-border-subtle bg-bg-inset px-2 py-1.5 text-sm text-text-primary outline-none focus:border-accent" />
      </div>
      <div className="flex flex-col gap-1">
        <label className="text-xs text-text-secondary">Next earnings date</label>
        <input name="nextEarningsDate" type="date" defaultValue={item?.nextEarningsDate ?? ""} className="rounded-md border border-border-subtle bg-bg-inset px-2 py-1.5 text-sm text-text-primary outline-none focus:border-accent" />
      </div>
      <div className="flex flex-col gap-1">
        <label className="text-xs text-text-secondary">Review date</label>
        <input name="reviewDate" type="date" defaultValue={item?.reviewDate ?? ""} className="rounded-md border border-border-subtle bg-bg-inset px-2 py-1.5 text-sm text-text-primary outline-none focus:border-accent" />
      </div>
      <div className="col-span-full flex flex-col gap-1">
        <label className="text-xs text-text-secondary">Current valuation note</label>
        <input name="currentValuationNote" defaultValue={item?.currentValuationNote ?? ""} className="rounded-md border border-border-subtle bg-bg-inset px-2 py-1.5 text-sm text-text-primary outline-none focus:border-accent" />
      </div>
      <div className="col-span-full flex flex-col gap-1">
        <label className="text-xs text-text-secondary">Reason for watching (thesis)</label>
        <textarea name="reason" rows={2} defaultValue={item?.reason} required className="rounded-md border border-border-subtle bg-bg-inset px-2 py-1.5 text-sm text-text-primary outline-none focus:border-accent" />
      </div>
      <div className="col-span-full flex flex-col gap-1">
        <label className="text-xs text-text-secondary">Main risks</label>
        <textarea name="mainRisks" rows={2} defaultValue={item?.mainRisks} required className="rounded-md border border-border-subtle bg-bg-inset px-2 py-1.5 text-sm text-text-primary outline-none focus:border-accent" />
      </div>
      <div className="col-span-full flex items-center gap-3">
        <button type="submit" disabled={pending} className="rounded-md bg-accent px-4 py-2 text-sm font-semibold text-bg-base transition-colors hover:bg-accent-hover disabled:opacity-60">
          {pending ? "Saving…" : submitLabel}
        </button>
        {state.error && <span className="text-sm text-negative">{state.error}</span>}
        {state.success && <span className="text-sm text-positive">Saved.</span>}
      </div>
      <p className="col-span-full text-xs text-text-muted">
        &ldquo;Strong&rdquo; conviction requires at least ~30 characters in both the reason and main
        risks fields — a stock can&rsquo;t be marked a strong opportunity without a written thesis and
        risk section.
      </p>
    </form>
  );
}
