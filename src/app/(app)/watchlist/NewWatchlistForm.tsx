"use client";

import { useActionState } from "react";
import { createWatchlist, type ActionState } from "./actions";

export default function NewWatchlistForm() {
  const [state, formAction, pending] = useActionState(createWatchlist, {} as ActionState);

  return (
    <form action={formAction} className="flex items-end gap-2.5">
      <div className="flex flex-col gap-1">
        <label className="text-xs text-text-secondary" htmlFor="wl-name">New watchlist name</label>
        <input
          id="wl-name"
          name="name"
          required
          placeholder="e.g. Compounders"
          className="w-56 rounded-md border border-border-subtle bg-bg-inset px-2.5 py-1.5 text-sm text-text-primary outline-none focus:border-accent"
        />
      </div>
      <button
        type="submit"
        disabled={pending}
        className="rounded-md border border-border-default px-3 py-1.5 text-sm text-text-secondary transition-colors hover:border-accent hover:text-accent disabled:opacity-60"
      >
        {pending ? "Creating…" : "Create watchlist"}
      </button>
      {state.error && <span className="text-sm text-negative">{state.error}</span>}
    </form>
  );
}
