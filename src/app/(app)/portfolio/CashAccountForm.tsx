"use client";

import { useActionState } from "react";
import { addCashAccount, type CashFormState } from "./actions";

const initialState: CashFormState = {};

export default function CashAccountForm() {
  const [state, formAction, pending] = useActionState(addCashAccount, initialState);

  return (
    <form action={formAction} className="flex flex-wrap items-end gap-2.5">
      <div className="flex flex-col gap-1">
        <label className="text-xs text-text-secondary" htmlFor="name">Account name</label>
        <input id="name" name="name" required className="w-40 rounded-md border border-border-subtle bg-bg-inset px-2 py-1.5 text-sm text-text-primary outline-none focus:border-accent" />
      </div>
      <div className="flex flex-col gap-1">
        <label className="text-xs text-text-secondary" htmlFor="balance">Balance</label>
        <input id="balance" name="balance" type="number" step="0.01" required className="w-28 rounded-md border border-border-subtle bg-bg-inset px-2 py-1.5 text-sm text-text-primary outline-none focus:border-accent" />
      </div>
      <div className="flex flex-col gap-1">
        <label className="text-xs text-text-secondary" htmlFor="currency">Currency</label>
        <input id="currency" name="currency" defaultValue="EUR" required className="w-20 rounded-md border border-border-subtle bg-bg-inset px-2 py-1.5 text-sm text-text-primary outline-none focus:border-accent" />
      </div>
      <div className="flex flex-col gap-1">
        <label className="text-xs text-text-secondary" htmlFor="interestRatePct">Interest %/yr</label>
        <input id="interestRatePct" name="interestRatePct" type="number" step="0.01" className="w-24 rounded-md border border-border-subtle bg-bg-inset px-2 py-1.5 text-sm text-text-primary outline-none focus:border-accent" />
      </div>
      <label className="flex items-center gap-1.5 pb-1.5 text-xs text-text-secondary">
        <input type="checkbox" name="isEmergencyFund" className="rounded border-border-default" />
        Emergency fund
      </label>
      <button
        type="submit"
        disabled={pending}
        className="rounded-md border border-border-default px-3 py-1.5 text-sm text-text-secondary transition-colors hover:border-accent hover:text-accent disabled:opacity-60"
      >
        {pending ? "Saving…" : "Add cash account"}
      </button>
      {state.error && <p className="w-full text-sm text-negative">{state.error}</p>}
    </form>
  );
}
