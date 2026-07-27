"use client";

import { useActionState } from "react";
import { addTransaction, type TransactionFormState } from "./actions";

const initialState: TransactionFormState = {};

export default function TransactionForm() {
  const [state, formAction, pending] = useActionState(addTransaction, initialState);

  return (
    <form action={formAction} className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-7">
      <div className="flex flex-col gap-1">
        <label className="text-xs text-text-secondary" htmlFor="type">Type</label>
        <select
          id="type"
          name="type"
          className="rounded-md border border-border-subtle bg-bg-inset px-2 py-1.5 text-sm text-text-primary outline-none focus:border-accent"
        >
          <option value="BUY">Buy</option>
          <option value="SELL">Sell</option>
          <option value="DIVIDEND">Dividend</option>
          <option value="FEE">Fee</option>
        </select>
      </div>
      <div className="flex flex-col gap-1">
        <label className="text-xs text-text-secondary" htmlFor="ticker">Ticker</label>
        <input id="ticker" name="ticker" required className="rounded-md border border-border-subtle bg-bg-inset px-2 py-1.5 text-sm text-text-primary outline-none focus:border-accent" />
      </div>
      <div className="flex flex-col gap-1">
        <label className="text-xs text-text-secondary" htmlFor="quantity">Qty</label>
        <input id="quantity" name="quantity" type="number" step="0.000001" className="rounded-md border border-border-subtle bg-bg-inset px-2 py-1.5 text-sm text-text-primary outline-none focus:border-accent" />
      </div>
      <div className="flex flex-col gap-1">
        <label className="text-xs text-text-secondary" htmlFor="pricePerShare">Price/share</label>
        <input id="pricePerShare" name="pricePerShare" type="number" step="0.0001" className="rounded-md border border-border-subtle bg-bg-inset px-2 py-1.5 text-sm text-text-primary outline-none focus:border-accent" />
      </div>
      <div className="flex flex-col gap-1">
        <label className="text-xs text-text-secondary" htmlFor="amount">Total amount</label>
        <input id="amount" name="amount" type="number" step="0.01" required className="rounded-md border border-border-subtle bg-bg-inset px-2 py-1.5 text-sm text-text-primary outline-none focus:border-accent" />
      </div>
      <div className="flex flex-col gap-1">
        <label className="text-xs text-text-secondary" htmlFor="currency">Currency</label>
        <input id="currency" name="currency" defaultValue="EUR" required className="rounded-md border border-border-subtle bg-bg-inset px-2 py-1.5 text-sm text-text-primary outline-none focus:border-accent" />
      </div>
      <div className="flex flex-col gap-1">
        <label className="text-xs text-text-secondary" htmlFor="date">Date</label>
        <input id="date" name="date" type="date" required className="rounded-md border border-border-subtle bg-bg-inset px-2 py-1.5 text-sm text-text-primary outline-none focus:border-accent" />
      </div>
      <div className="flex flex-col gap-1">
        <label className="text-xs text-text-secondary" htmlFor="fees">Fees</label>
        <input id="fees" name="fees" type="number" step="0.01" defaultValue={0} className="rounded-md border border-border-subtle bg-bg-inset px-2 py-1.5 text-sm text-text-primary outline-none focus:border-accent" />
      </div>
      <div className="flex flex-col gap-1">
        <label className="text-xs text-text-secondary" htmlFor="withholdingTax">Withholding tax</label>
        <input id="withholdingTax" name="withholdingTax" type="number" step="0.01" defaultValue={0} className="rounded-md border border-border-subtle bg-bg-inset px-2 py-1.5 text-sm text-text-primary outline-none focus:border-accent" />
      </div>
      <div className="col-span-2 flex flex-col gap-1 sm:col-span-3">
        <label className="text-xs text-text-secondary" htmlFor="note">Note</label>
        <input id="note" name="note" className="rounded-md border border-border-subtle bg-bg-inset px-2 py-1.5 text-sm text-text-primary outline-none focus:border-accent" />
      </div>
      <div className="flex items-end">
        <button
          type="submit"
          disabled={pending}
          className="w-full rounded-md border border-border-default px-3 py-1.5 text-sm text-text-secondary transition-colors hover:border-accent hover:text-accent disabled:opacity-60"
        >
          {pending ? "Saving…" : "Log transaction"}
        </button>
      </div>
      {state.error && <p className="col-span-full text-sm text-negative">{state.error}</p>}
    </form>
  );
}
