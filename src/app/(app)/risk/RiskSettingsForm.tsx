"use client";

import { useActionState } from "react";
import { updateRiskSettings, type RiskFormState } from "./actions";

type Defaults = {
  minCashReserve: number;
  emergencyFund: number;
  maxEquityAllocationPct: number;
  maxPositionSizePct: number;
  maxSectorExposurePct: number;
  maxSpeculativeAllocationPct: number;
  riskReductionStartDate: string | null;
};

export default function RiskSettingsForm({ defaults }: { defaults: Defaults }) {
  const [state, formAction, pending] = useActionState(updateRiskSettings, {} as RiskFormState);

  return (
    <form action={formAction} className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
      {[
        ["Minimum cash reserve (EUR)", "minCashReserve", defaults.minCashReserve],
        ["Emergency fund (EUR)", "emergencyFund", defaults.emergencyFund],
        ["Max equity allocation (%)", "maxEquityAllocationPct", defaults.maxEquityAllocationPct],
        ["Max position size (%)", "maxPositionSizePct", defaults.maxPositionSizePct],
        ["Max sector exposure (%)", "maxSectorExposurePct", defaults.maxSectorExposurePct],
        ["Max speculative allocation (%)", "maxSpeculativeAllocationPct", defaults.maxSpeculativeAllocationPct],
      ].map(([label, name, value]) => (
        <div key={name as string} className="flex flex-col gap-1">
          <label className="text-xs font-medium text-text-secondary" htmlFor={name as string}>
            {label}
          </label>
          <input
            id={name as string}
            name={name as string}
            type="number"
            step="0.01"
            defaultValue={value as number}
            required
            className="rounded-md border border-border-subtle bg-bg-inset px-2.5 py-1.5 text-sm text-text-primary outline-none focus:border-accent"
          />
        </div>
      ))}
      <div className="flex flex-col gap-1">
        <label className="text-xs font-medium text-text-secondary" htmlFor="riskReductionStartDate">
          Risk-reduction start date
        </label>
        <input
          id="riskReductionStartDate"
          name="riskReductionStartDate"
          type="date"
          defaultValue={defaults.riskReductionStartDate ?? ""}
          className="rounded-md border border-border-subtle bg-bg-inset px-2.5 py-1.5 text-sm text-text-primary outline-none focus:border-accent"
        />
      </div>
      <div className="flex items-end">
        <button
          type="submit"
          disabled={pending}
          className="w-full rounded-md bg-accent px-4 py-2 text-sm font-semibold text-bg-base transition-colors hover:bg-accent-hover disabled:opacity-60"
        >
          {pending ? "Saving…" : "Save limits"}
        </button>
      </div>
      {state.error && <p className="col-span-full text-sm text-negative">{state.error}</p>}
      {state.success && <p className="col-span-full text-sm text-positive">Saved.</p>}
    </form>
  );
}
