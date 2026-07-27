"use client";

import { useState } from "react";
import { ChevronDown, ChevronUp, Trash2 } from "lucide-react";
import HoldingForm from "./HoldingForm";
import { updateHolding, deleteHolding } from "./actions";
import { formatMoney, formatEUR, formatPercent, formatSigned } from "@/lib/format";

export type HoldingRow = {
  id: string;
  ticker: string;
  name: string;
  exchange: string;
  assetType: string;
  quantity: number;
  avgCost: number;
  currentPrice: number;
  currency: string;
  purchaseDate: string;
  broker: string | null;
  fees: number;
  thesis: string | null;
  targetAllocationPct: number | null;
  sector: string | null;
  country: string | null;
  valueEur: number;
  investedEur: number;
  gainLossEur: number;
  weightPct: number;
};

export default function HoldingsTable({ rows }: { rows: HoldingRow[] }) {
  const [expanded, setExpanded] = useState<string | null>(null);

  if (rows.length === 0) {
    return <p className="py-8 text-center text-sm text-text-muted">No holdings yet — add one below or import a CSV.</p>;
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[760px] text-sm">
        <thead>
          <tr className="border-b border-border-subtle text-left text-xs text-text-muted">
            <th className="py-2 pr-3 font-medium">Ticker</th>
            <th className="py-2 pr-3 font-medium">Shares</th>
            <th className="py-2 pr-3 font-medium">Avg cost</th>
            <th className="py-2 pr-3 font-medium">Price</th>
            <th className="py-2 pr-3 font-medium">Value (EUR)</th>
            <th className="py-2 pr-3 font-medium">Gain/Loss</th>
            <th className="py-2 pr-3 font-medium">Weight</th>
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
                <td className="numeric py-2.5 pr-3 text-text-secondary">{r.quantity}</td>
                <td className="numeric py-2.5 pr-3 text-text-secondary">{formatMoney(r.avgCost, r.currency)}</td>
                <td className="numeric py-2.5 pr-3 text-text-secondary">{formatMoney(r.currentPrice, r.currency)}</td>
                <td className="numeric py-2.5 pr-3 font-medium text-text-primary">{formatEUR(r.valueEur)}</td>
                <td className={`numeric py-2.5 pr-3 font-medium ${r.gainLossEur >= 0 ? "text-positive" : "text-negative"}`}>
                  {formatSigned(r.gainLossEur, formatEUR)}
                </td>
                <td className="numeric py-2.5 pr-3 text-text-secondary">{formatPercent(r.weightPct)}</td>
                <td className="py-2.5 pr-1 text-right">
                  <div className="flex items-center justify-end gap-2">
                    <button
                      onClick={() => setExpanded(expanded === r.id ? null : r.id)}
                      className="text-text-muted transition-colors hover:text-accent"
                      aria-label="Edit holding"
                    >
                      {expanded === r.id ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                    </button>
                    <form action={deleteHolding.bind(null, r.id)}>
                      <button type="submit" aria-label="Delete holding" className="text-text-muted transition-colors hover:text-negative">
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </form>
                  </div>
                </td>
              </tr>
              {expanded === r.id && (
                <tr key={`${r.id}-edit`} className="border-b border-border-subtle bg-bg-inset/50">
                  <td colSpan={8} className="p-4">
                    <HoldingForm
                      action={updateHolding.bind(null, r.id)}
                      submitLabel="Save changes"
                      holding={{ ...r }}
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
