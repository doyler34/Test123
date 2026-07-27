"use client";

import { useActionState } from "react";
import { addJournalEntry, type ActionState } from "./actions";

export default function JournalForm({ watchlistItems }: { watchlistItems: { id: string; ticker: string }[] }) {
  const [state, formAction, pending] = useActionState(addJournalEntry, {} as ActionState);

  return (
    <form action={formAction} className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
      <div className="flex flex-col gap-1">
        <label className="text-xs text-text-secondary">Ticker</label>
        <input name="ticker" required className="rounded-md border border-border-subtle bg-bg-inset px-2 py-1.5 text-sm text-text-primary outline-none focus:border-accent" />
      </div>
      <div className="flex flex-col gap-1">
        <label className="text-xs text-text-secondary">Link to watchlist item (optional)</label>
        <select name="watchlistItemId" defaultValue="" className="rounded-md border border-border-subtle bg-bg-inset px-2 py-1.5 text-sm text-text-primary outline-none focus:border-accent">
          <option value="">— none —</option>
          {watchlistItems.map((i) => (
            <option key={i.id} value={i.id}>{i.ticker}</option>
          ))}
        </select>
      </div>
      <div className="flex flex-col gap-1">
        <label className="text-xs text-text-secondary">Decision</label>
        <select name="decision" className="rounded-md border border-border-subtle bg-bg-inset px-2 py-1.5 text-sm text-text-primary outline-none focus:border-accent">
          <option value="BUY">Buy</option>
          <option value="HOLD">Hold</option>
          <option value="REDUCE">Reduce</option>
          <option value="SELL">Sell</option>
          <option value="AVOID">Avoid</option>
        </select>
      </div>
      <div className="flex flex-col gap-1">
        <label className="text-xs text-text-secondary">Date</label>
        <input name="date" type="date" required defaultValue={new Date().toISOString().slice(0, 10)} className="rounded-md border border-border-subtle bg-bg-inset px-2 py-1.5 text-sm text-text-primary outline-none focus:border-accent" />
      </div>
      <div className="col-span-full flex flex-col gap-1">
        <label className="text-xs text-text-secondary">Reasoning</label>
        <textarea name="reasoning" rows={2} required className="rounded-md border border-border-subtle bg-bg-inset px-2 py-1.5 text-sm text-text-primary outline-none focus:border-accent" />
      </div>
      <div className="col-span-full flex flex-col gap-1">
        <label className="text-xs text-text-secondary">Evidence</label>
        <textarea name="evidence" rows={2} required className="rounded-md border border-border-subtle bg-bg-inset px-2 py-1.5 text-sm text-text-primary outline-none focus:border-accent" />
      </div>
      <div className="col-span-full flex flex-col gap-1">
        <label className="text-xs text-text-secondary">Risks considered</label>
        <textarea name="risksConsidered" rows={2} required className="rounded-md border border-border-subtle bg-bg-inset px-2 py-1.5 text-sm text-text-primary outline-none focus:border-accent" />
      </div>
      <div className="col-span-full flex flex-col gap-1">
        <label className="text-xs text-text-secondary">Expected outcome</label>
        <textarea name="expectedOutcome" rows={2} required className="rounded-md border border-border-subtle bg-bg-inset px-2 py-1.5 text-sm text-text-primary outline-none focus:border-accent" />
      </div>
      <div className="col-span-full flex flex-col gap-1">
        <label className="text-xs text-text-secondary">Conditions that would prove this decision wrong</label>
        <textarea name="invalidationConditions" rows={2} required className="rounded-md border border-border-subtle bg-bg-inset px-2 py-1.5 text-sm text-text-primary outline-none focus:border-accent" />
      </div>
      <div className="col-span-full flex items-center gap-3">
        <button type="submit" disabled={pending} className="rounded-md bg-accent px-4 py-2 text-sm font-semibold text-bg-base transition-colors hover:bg-accent-hover disabled:opacity-60">
          {pending ? "Saving…" : "Add journal entry"}
        </button>
        {state.error && <span className="text-sm text-negative">{state.error}</span>}
        {state.success && <span className="text-sm text-positive">Saved.</span>}
      </div>
    </form>
  );
}
