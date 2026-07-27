import { addOneOffDeposit, deleteOneOffDeposit } from "./actions";
import { formatEUR, formatDate } from "@/lib/format";
import { Trash2 } from "lucide-react";

type Deposit = { id: string; amount: number; date: Date; note: string | null };

export function OneOffDeposits({ deposits }: { deposits: Deposit[] }) {
  return (
    <div className="space-y-3">
      {deposits.length > 0 ? (
        <ul className="divide-y divide-border-subtle">
          {deposits.map((d) => (
            <li key={d.id} className="flex items-center justify-between py-2 text-sm">
              <div>
                <span className="numeric font-medium text-text-primary">{formatEUR(d.amount)}</span>
                <span className="ml-2 text-text-muted">{formatDate(d.date)}</span>
                {d.note && <span className="ml-2 text-text-muted">— {d.note}</span>}
              </div>
              <form action={deleteOneOffDeposit.bind(null, d.id)}>
                <button
                  type="submit"
                  aria-label="Delete deposit"
                  className="text-text-muted transition-colors hover:text-negative"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </form>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-text-muted">No one-off deposits added yet.</p>
      )}

      <form action={addOneOffDeposit} className="flex flex-wrap items-end gap-2 border-t border-border-subtle pt-3">
        <div className="flex flex-col gap-1">
          <label className="text-xs text-text-secondary" htmlFor="amount">
            Amount (EUR)
          </label>
          <input
            id="amount"
            name="amount"
            type="number"
            step="0.01"
            min="0"
            required
            className="w-32 rounded-md border border-border-subtle bg-bg-inset px-2.5 py-1.5 text-sm text-text-primary outline-none focus:border-accent"
          />
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-xs text-text-secondary" htmlFor="date">
            Date
          </label>
          <input
            id="date"
            name="date"
            type="date"
            required
            className="rounded-md border border-border-subtle bg-bg-inset px-2.5 py-1.5 text-sm text-text-primary outline-none focus:border-accent"
          />
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-xs text-text-secondary" htmlFor="note">
            Note (optional)
          </label>
          <input
            id="note"
            name="note"
            type="text"
            placeholder="e.g. bonus"
            className="rounded-md border border-border-subtle bg-bg-inset px-2.5 py-1.5 text-sm text-text-primary outline-none focus:border-accent"
          />
        </div>
        <button
          type="submit"
          className="rounded-md border border-border-default px-3 py-1.5 text-sm text-text-secondary transition-colors hover:border-accent hover:text-accent"
        >
          Add deposit
        </button>
      </form>
    </div>
  );
}
