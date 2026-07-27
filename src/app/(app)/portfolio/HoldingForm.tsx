"use client";

import { useActionState } from "react";
import type { HoldingFormState } from "./actions";

type Holding = {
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
};

type Props = {
  action: (state: HoldingFormState, formData: FormData) => Promise<HoldingFormState>;
  holding?: Holding;
  onSuccess?: () => void;
  submitLabel?: string;
};

function Field({
  label,
  name,
  defaultValue,
  type = "text",
  required = true,
  step,
}: {
  label: string;
  name: string;
  defaultValue?: string | number | null;
  type?: string;
  required?: boolean;
  step?: string;
}) {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={name} className="text-xs font-medium text-text-secondary">
        {label}
      </label>
      <input
        id={name}
        name={name}
        type={type}
        step={step}
        defaultValue={defaultValue ?? ""}
        required={required}
        className="rounded-md border border-border-subtle bg-bg-inset px-2.5 py-1.5 text-sm text-text-primary outline-none focus:border-accent focus:ring-1 focus:ring-accent"
      />
    </div>
  );
}

export default function HoldingForm({ action, holding, submitLabel = "Add holding" }: Props) {
  const initialState: HoldingFormState = {};
  const [state, formAction, pending] = useActionState(action, initialState);

  return (
    <form action={formAction} className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
      <Field label="Ticker" name="ticker" defaultValue={holding?.ticker} />
      <Field label="Name" name="name" defaultValue={holding?.name} />
      <Field label="Exchange" name="exchange" defaultValue={holding?.exchange} />
      <div className="flex flex-col gap-1">
        <label htmlFor="assetType" className="text-xs font-medium text-text-secondary">
          Asset type
        </label>
        <select
          id="assetType"
          name="assetType"
          defaultValue={holding?.assetType ?? "STOCK"}
          className="rounded-md border border-border-subtle bg-bg-inset px-2.5 py-1.5 text-sm text-text-primary outline-none focus:border-accent"
        >
          <option value="STOCK">Stock</option>
          <option value="ETF">ETF</option>
        </select>
      </div>
      <Field label="Shares/units" name="quantity" type="number" step="0.000001" defaultValue={holding?.quantity} />
      <Field label="Avg purchase price" name="avgCost" type="number" step="0.0001" defaultValue={holding?.avgCost} />
      <Field label="Current price" name="currentPrice" type="number" step="0.0001" defaultValue={holding?.currentPrice} />
      <Field label="Currency (ISO)" name="currency" defaultValue={holding?.currency ?? "EUR"} />
      <Field label="Purchase date" name="purchaseDate" type="date" defaultValue={holding?.purchaseDate} />
      <Field label="Broker" name="broker" required={false} defaultValue={holding?.broker} />
      <Field label="Fees paid" name="fees" type="number" step="0.01" required={false} defaultValue={holding?.fees ?? 0} />
      <Field
        label="Target allocation %"
        name="targetAllocationPct"
        type="number"
        step="0.1"
        required={false}
        defaultValue={holding?.targetAllocationPct}
      />
      <Field label="Sector" name="sector" required={false} defaultValue={holding?.sector} />
      <Field label="Country" name="country" required={false} defaultValue={holding?.country} />
      <div className="col-span-full flex flex-col gap-1">
        <label htmlFor="thesis" className="text-xs font-medium text-text-secondary">
          Investment thesis
        </label>
        <textarea
          id="thesis"
          name="thesis"
          rows={2}
          defaultValue={holding?.thesis ?? ""}
          className="rounded-md border border-border-subtle bg-bg-inset px-2.5 py-1.5 text-sm text-text-primary outline-none focus:border-accent"
        />
      </div>
      <div className="col-span-full flex items-center gap-3">
        <button
          type="submit"
          disabled={pending}
          className="rounded-md bg-accent px-4 py-2 text-sm font-semibold text-bg-base transition-colors hover:bg-accent-hover disabled:opacity-60"
        >
          {pending ? "Saving…" : submitLabel}
        </button>
        {state.error && <span className="text-sm text-negative">{state.error}</span>}
        {state.success && <span className="text-sm text-positive">Saved.</span>}
      </div>
    </form>
  );
}
