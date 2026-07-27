import { prisma } from "@/lib/prisma";
import { requireUserId } from "@/lib/session";
import { Card, CardHeader } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { DisclaimerBanner } from "@/components/ui/DisclaimerBanner";
import NewWatchlistForm from "./NewWatchlistForm";
import WatchlistItemsTable from "./WatchlistItemsTable";
import WatchlistItemForm from "./WatchlistItemForm";
import JournalForm from "./JournalForm";
import { addWatchlistItem, deleteWatchlist } from "./actions";
import { formatDate } from "@/lib/format";
import { Trash2 } from "lucide-react";

const DECISION_TONE: Record<string, "positive" | "negative" | "neutral" | "warning"> = {
  BUY: "positive",
  HOLD: "neutral",
  REDUCE: "warning",
  SELL: "negative",
  AVOID: "negative",
};

export default async function WatchlistPage() {
  const userId = await requireUserId();

  const [watchlists, journalEntries] = await Promise.all([
    prisma.watchlist.findMany({
      where: { userId },
      include: { items: { orderBy: { createdAt: "desc" } } },
      orderBy: { createdAt: "asc" },
    }),
    prisma.journalEntry.findMany({ where: { userId }, orderBy: { date: "desc" }, take: 30 }),
  ]);

  const allItems = watchlists.flatMap((w) => w.items.map((i) => ({ id: i.id, ticker: i.ticker })));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-lg font-semibold text-text-primary">Watchlist &amp; Research Journal</h1>
        <p className="mt-1 text-sm text-text-muted">Track candidates before you buy, and log every decision with its reasoning.</p>
      </div>

      <DisclaimerBanner tone="info">
        A stock can&rsquo;t be marked &ldquo;Strong&rdquo; conviction without a real thesis and a real
        risk section written out — this is enforced on save, not just a suggestion.
      </DisclaimerBanner>

      <Card>
        <CardHeader title="Watchlists" subtitle="Create as many as you like (e.g. by theme or conviction)." />
        <NewWatchlistForm />
      </Card>

      {watchlists.map((wl) => (
        <Card key={wl.id}>
          <CardHeader
            title={wl.name}
            subtitle={`${wl.items.length} compan${wl.items.length === 1 ? "y" : "ies"}`}
            action={
              <form action={deleteWatchlist.bind(null, wl.id)}>
                <button type="submit" aria-label="Delete watchlist" className="text-text-muted hover:text-negative">
                  <Trash2 className="h-4 w-4" />
                </button>
              </form>
            }
          />
          <WatchlistItemsTable
            watchlistId={wl.id}
            rows={wl.items.map((i) => ({
              id: i.id,
              ticker: i.ticker,
              name: i.name,
              reason: i.reason,
              buyRangeLow: i.buyRangeLow ? Number(i.buyRangeLow) : null,
              buyRangeHigh: i.buyRangeHigh ? Number(i.buyRangeHigh) : null,
              currentValuationNote: i.currentValuationNote,
              mainRisks: i.mainRisks,
              expectedHoldingPeriod: i.expectedHoldingPeriod,
              researchStatus: i.researchStatus,
              convictionLevel: i.convictionLevel,
              nextEarningsDate: i.nextEarningsDate ? i.nextEarningsDate.toISOString().slice(0, 10) : null,
              reviewDate: i.reviewDate ? i.reviewDate.toISOString().slice(0, 10) : null,
            }))}
          />
          <div className="mt-4 border-t border-border-subtle pt-4">
            <h3 className="mb-3 text-xs font-medium text-text-muted">Add company to this watchlist</h3>
            <WatchlistItemForm watchlistId={wl.id} action={addWatchlistItem} />
          </div>
        </Card>
      ))}

      <Card>
        <CardHeader title="Investment journal" subtitle="Every decision, with reasoning, evidence, risks and what would prove it wrong." />
        <JournalForm watchlistItems={allItems} />

        {journalEntries.length > 0 && (
          <ul className="mt-6 space-y-3 border-t border-border-subtle pt-4">
            {journalEntries.map((e) => (
              <li key={e.id} className="rounded-md border border-border-subtle p-3">
                <div className="mb-1.5 flex items-center gap-2">
                  <span className="text-sm font-semibold text-text-primary">{e.ticker}</span>
                  <Badge tone={DECISION_TONE[e.decision]}>{e.decision}</Badge>
                  <span className="text-xs text-text-muted">{formatDate(e.date)}</span>
                </div>
                <dl className="grid grid-cols-1 gap-2 text-xs sm:grid-cols-2">
                  <div>
                    <dt className="text-text-muted">Reasoning</dt>
                    <dd className="text-text-secondary">{e.reasoning}</dd>
                  </div>
                  <div>
                    <dt className="text-text-muted">Evidence</dt>
                    <dd className="text-text-secondary">{e.evidence}</dd>
                  </div>
                  <div>
                    <dt className="text-text-muted">Risks considered</dt>
                    <dd className="text-text-secondary">{e.risksConsidered}</dd>
                  </div>
                  <div>
                    <dt className="text-text-muted">Expected outcome</dt>
                    <dd className="text-text-secondary">{e.expectedOutcome}</dd>
                  </div>
                  <div className="sm:col-span-2">
                    <dt className="text-text-muted">Would prove this wrong if…</dt>
                    <dd className="text-text-secondary">{e.invalidationConditions}</dd>
                  </div>
                </dl>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
