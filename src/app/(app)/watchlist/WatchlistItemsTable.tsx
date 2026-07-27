"use client";

import { useState } from "react";
import { ChevronDown, ChevronUp, Trash2 } from "lucide-react";
import WatchlistItemForm from "./WatchlistItemForm";
import { updateWatchlistItem, deleteWatchlistItem } from "./actions";
import { Badge } from "@/components/ui/Badge";
import { formatEUR, formatDate } from "@/lib/format";

export type ItemRow = {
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

const CONVICTION_TONE: Record<string, "neutral" | "accent" | "positive" | "warning"> = {
  LOW: "neutral",
  MEDIUM: "accent",
  HIGH: "accent",
  STRONG: "positive",
};

export default function WatchlistItemsTable({ watchlistId, rows }: { watchlistId: string; rows: ItemRow[] }) {
  const [expanded, setExpanded] = useState<string | null>(null);

  if (rows.length === 0) return <p className="py-4 text-sm text-text-muted">No companies on this watchlist yet.</p>;

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[700px] text-sm">
        <thead>
          <tr className="border-b border-border-subtle text-left text-xs text-text-muted">
            <th className="py-2 pr-3 font-medium">Company</th>
            <th className="py-2 pr-3 font-medium">Buy range</th>
            <th className="py-2 pr-3 font-medium">Status</th>
            <th className="py-2 pr-3 font-medium">Conviction</th>
            <th className="py-2 pr-3 font-medium">Next earnings</th>
            <th className="py-2 pr-3 font-medium">Review date</th>
            <th className="py-2 pr-3 font-medium" />
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <>
              <tr key={r.id} className="border-b border-border-subtle last:border-0">
                <td className="py-2.5 pr-3">
                  <div className="font-medium text-text-primary">{r.ticker}</div>
                  <div className="text-xs text-text-muted">{r.name}</div>
                </td>
                <td className="numeric py-2.5 pr-3 text-text-secondary">
                  {r.buyRangeLow && r.buyRangeHigh ? `${formatEUR(r.buyRangeLow)} – ${formatEUR(r.buyRangeHigh)}` : "—"}
                </td>
                <td className="py-2.5 pr-3">
                  <Badge tone="neutral">{r.researchStatus.replace("_", " ")}</Badge>
                </td>
                <td className="py-2.5 pr-3">
                  <Badge tone={CONVICTION_TONE[r.convictionLevel]}>{r.convictionLevel}</Badge>
                </td>
                <td className="py-2.5 pr-3 text-text-secondary">{r.nextEarningsDate ? formatDate(r.nextEarningsDate) : "—"}</td>
                <td className="py-2.5 pr-3 text-text-secondary">{r.reviewDate ? formatDate(r.reviewDate) : "—"}</td>
                <td className="py-2.5 pr-1 text-right">
                  <div className="flex items-center justify-end gap-2">
                    <button onClick={() => setExpanded(expanded === r.id ? null : r.id)} className="text-text-muted hover:text-accent" aria-label="Edit">
                      {expanded === r.id ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                    </button>
                    <form action={deleteWatchlistItem.bind(null, r.id)}>
                      <button type="submit" aria-label="Delete" className="text-text-muted hover:text-negative">
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </form>
                  </div>
                </td>
              </tr>
              {expanded === r.id && (
                <tr key={`${r.id}-edit`} className="border-b border-border-subtle bg-bg-inset/50">
                  <td colSpan={7} className="p-4">
                    <WatchlistItemForm
                      watchlistId={watchlistId}
                      action={updateWatchlistItem.bind(null, r.id)}
                      item={r}
                      submitLabel="Save changes"
                    />
                  </td>
                </tr>
              )}
            </>
          ))}
        </tbody>
      </table>
    </div>
  );
}
