import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requireUserId } from "@/lib/session";
import { getOrCreateRiskSettings } from "@/server/data/riskSettings";
import { getMarketDataProvider } from "@/server/providers";
import { Card, CardHeader } from "@/components/ui/Card";
import { StatTile } from "@/components/ui/StatTile";
import { Badge } from "@/components/ui/Badge";
import { DisclaimerBanner } from "@/components/ui/DisclaimerBanner";
import {
  goalSummary,
  requiredMonthlyContribution,
  projectFinalValue,
  type GoalInput,
} from "@/lib/goalEngine";
import {
  allocationBy,
  holdingValueEur,
  holdingInvestedEur,
  computeRiskWarnings,
  type HoldingLike,
  type FxRates,
} from "@/lib/portfolioEngine";
import { formatEUR, formatPercent, formatDate, formatSigned } from "@/lib/format";

export default async function HomePage() {
  const userId = await requireUserId();
  const provider = getMarketDataProvider();

  const [goal, holdings, cashAccounts, riskSettings, watchlistItems] = await Promise.all([
    prisma.goalSettings.findUnique({ where: { userId }, include: { oneOffDeposits: true } }),
    prisma.holding.findMany({ where: { userId } }),
    prisma.cashAccount.findMany({ where: { userId } }),
    getOrCreateRiskSettings(userId),
    prisma.watchlistItem.findMany({ where: { watchlist: { userId } } }),
  ]);

  const currencies = new Set(["EUR", ...holdings.map((h) => h.currency), ...cashAccounts.map((c) => c.currency)]);
  const fxEntries = await Promise.all(
    Array.from(currencies).map(async (c) => [c, (await provider.getFxRate(c)).rate] as const),
  );
  const fx: FxRates = Object.fromEntries(fxEntries);

  const holdingsLike: HoldingLike[] = holdings.map((h) => ({
    id: h.id,
    ticker: h.ticker,
    name: h.name,
    assetType: h.assetType,
    quantity: Number(h.quantity),
    avgCost: Number(h.avgCost),
    currentPrice: Number(h.currentPrice),
    currency: h.currency,
    fees: Number(h.fees),
    sector: h.sector,
    country: h.country,
    thesis: h.thesis,
    targetAllocationPct: h.targetAllocationPct ? Number(h.targetAllocationPct) : null,
  }));

  const portfolioValue = holdingsLike.reduce((s, h) => s + holdingValueEur(h, fx), 0);
  const portfolioInvested = holdingsLike.reduce((s, h) => s + holdingInvestedEur(h, fx), 0);
  const portfolioReturnPct = portfolioInvested > 0 ? ((portfolioValue - portfolioInvested) / portfolioInvested) * 100 : 0;
  const totalCash = cashAccounts.reduce((s, c) => s + Number(c.balance) * (fx[c.currency] ?? 1), 0);

  const benchmark = await provider.getBenchmarkSeries("MSCI_WORLD", 12);
  const benchmarkReturnPct =
    benchmark.points.length > 1
      ? ((benchmark.points.at(-1)!.indexValueEur - benchmark.points[0].indexValueEur) / benchmark.points[0].indexValueEur) * 100
      : 0;

  const riskWarnings = computeRiskWarnings({
    holdings: holdingsLike,
    fx,
    totalCashEur: totalCash,
    minCashReserveEur: Number(riskSettings.minCashReserve),
    maxPositionSizePct: Number(riskSettings.maxPositionSizePct),
    maxSectorExposurePct: Number(riskSettings.maxSectorExposurePct),
    maxSpeculativeAllocationPct: Number(riskSettings.maxSpeculativeAllocationPct),
  });
  const hardRiskCount = riskWarnings.filter((w) => w.severity === "risk").length;
  const riskLevel = hardRiskCount > 0 ? "Elevated" : riskWarnings.length > 0 ? "Moderate" : "Low";
  const riskTone = riskLevel === "Elevated" ? "negative" : riskLevel === "Moderate" ? "warning" : "positive";

  let goalWidgets = null;
  if (goal) {
    const input: GoalInput = {
      currentSavings: Number(goal.currentSavings),
      currentPortfolioValue: Number(goal.currentPortfolioValue),
      monthlyContribution: Number(goal.monthlyContribution),
      targetAmountLow: Number(goal.targetAmountLow),
      targetAmountHigh: Number(goal.targetAmountHigh),
      targetDate: goal.targetDate,
      expectedAnnualReturnPct: Number(goal.expectedAnnualReturnPct),
      cashInterestRatePct: Number(goal.cashInterestRatePct),
      inflationAssumptionPct: Number(goal.inflationAssumptionPct),
      investmentFeesPct: Number(goal.investmentFeesPct),
      estimatedTaxPct: Number(goal.estimatedTaxPct),
      oneOffDeposits: goal.oneOffDeposits.map((d) => ({ amount: Number(d.amount), date: d.date })),
    };
    const summary = goalSummary(input);
    goalWidgets = { input, summary };
  }

  const now = new Date();
  const in60Days = new Date(now.getTime() + 60 * 86_400_000);
  const upcomingEarnings = watchlistItems
    .filter((i) => i.nextEarningsDate && i.nextEarningsDate >= now && i.nextEarningsDate <= in60Days)
    .sort((a, b) => a.nextEarningsDate!.getTime() - b.nextEarningsDate!.getTime());

  const in14Days = new Date(now.getTime() + 14 * 86_400_000);
  const dueForReview = watchlistItems
    .filter((i) => i.reviewDate && i.reviewDate <= in14Days)
    .sort((a, b) => (a.reviewDate?.getTime() ?? 0) - (b.reviewDate?.getTime() ?? 0));

  const undocumentedLargePositions = riskWarnings.filter((w) => w.id.startsWith("speculative-"));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-lg font-semibold text-text-primary">Dashboard</h1>
        <p className="mt-1 text-sm text-text-muted">Research &amp; planning summary. Not investment advice.</p>
      </div>

      {goalWidgets ? (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatTile
            label="Progress to goal"
            value={formatPercent(Math.min(999, goalWidgets.summary.progressPct))}
            tone={goalWidgets.summary.progressPct >= 100 ? "positive" : "accent"}
            hint={`${formatEUR(goalWidgets.summary.currentTotal)} of ${formatEUR(goalWidgets.summary.targetMid)}`}
          />
          <StatTile label="Current savings (cash)" value={formatEUR(goalWidgets.input.currentSavings)} />
          <StatTile label="Current portfolio value" value={formatEUR(portfolioValue || goalWidgets.input.currentPortfolioValue)} />
          <StatTile label="This month's contribution" value={formatEUR(goalWidgets.input.monthlyContribution)} />
          <StatTile
            label="Required monthly contribution"
            value={formatEUR(requiredMonthlyContribution(goalWidgets.input, goalWidgets.input.targetAmountLow))}
          />
          <StatTile
            label="Projected 36-month value"
            value={formatEUR(projectFinalValue(goalWidgets.input, goalWidgets.input.expectedAnnualReturnPct))}
            tone="accent"
          />
          <StatTile
            label="Portfolio performance"
            value={formatSigned(portfolioReturnPct, formatPercent)}
            tone={portfolioReturnPct >= 0 ? "positive" : "negative"}
          />
          <StatTile
            label="Benchmark (MSCI World, 12mo, mock)"
            value={formatSigned(benchmarkReturnPct, formatPercent)}
            tone={benchmarkReturnPct >= 0 ? "positive" : "negative"}
          />
          <StatTile label="Portfolio risk level" value={riskLevel} tone={riskTone} />
        </div>
      ) : (
        <DisclaimerBanner tone="info">
          You haven&rsquo;t set up your goal yet. <Link href="/goal" className="underline">Go to the Goal Dashboard</Link> to
          get started.
        </DisclaimerBanner>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="Upcoming earnings" subtitle="From watchlist items with a next earnings date set, next 60 days." />
          {upcomingEarnings.length === 0 ? (
            <p className="text-sm text-text-muted">Nothing scheduled — add earnings dates on the Watchlist page.</p>
          ) : (
            <ul className="space-y-2">
              {upcomingEarnings.map((i) => (
                <li key={i.id} className="flex items-center justify-between text-sm">
                  <span className="text-text-primary">{i.ticker} — {i.name}</span>
                  <span className="text-text-muted">{formatDate(i.nextEarningsDate!)}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card>
          <CardHeader title="Tasks requiring review" subtitle="Watchlist items due for review, plus undocumented large positions." />
          {dueForReview.length === 0 && undocumentedLargePositions.length === 0 ? (
            <p className="text-sm text-text-muted">Nothing needs attention right now.</p>
          ) : (
            <ul className="space-y-2 text-sm">
              {dueForReview.map((i) => (
                <li key={i.id} className="flex items-center justify-between">
                  <span className="text-text-primary">{i.ticker} — review due</span>
                  <span className="text-text-muted">{formatDate(i.reviewDate!)}</span>
                </li>
              ))}
              {undocumentedLargePositions.map((w) => (
                <li key={w.id} className="text-negative">{w.title}</li>
              ))}
            </ul>
          )}
        </Card>

        <Card>
          <CardHeader title="Latest institutional filings" subtitle="Phase 3 — SEC 13F / insider tracking not yet connected." />
          <p className="text-sm text-text-muted">
            No data yet. <Link href="/institutional" className="text-accent hover:underline">See the plan</Link>.
          </p>
        </Card>

        <Card>
          <CardHeader title="Important company developments" subtitle="Phase 2 — news aggregation not yet connected." />
          <p className="text-sm text-text-muted">
            No data yet. <Link href="/news" className="text-accent hover:underline">See the plan</Link>.
          </p>
        </Card>
      </div>

      {holdings.length > 0 && (
        <Card>
          <CardHeader title="Top holdings by weight" />
          <ul className="divide-y divide-border-subtle text-sm">
            {allocationBy(holdingsLike, fx, (h) => h.ticker)
              .slice(0, 5)
              .map((b) => (
                <li key={b.key} className="flex items-center justify-between py-2">
                  <span className="text-text-primary">{b.key}</span>
                  <span className="flex items-center gap-3">
                    <span className="numeric text-text-secondary">{formatEUR(b.valueEur)}</span>
                    <Badge tone="accent">{formatPercent(b.weightPct)}</Badge>
                  </span>
                </li>
              ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
