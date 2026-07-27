import { prisma } from "@/lib/prisma";
import { requireUserId } from "@/lib/session";
import { getOrCreateRiskSettings } from "@/server/data/riskSettings";
import { getMarketDataProvider } from "@/server/providers";
import {
  allocationBy,
  holdingValueEur,
  holdingInvestedEur,
  holdingUnrealisedGainLossEur,
  computeRiskWarnings,
  type HoldingLike,
  type FxRates,
} from "@/lib/portfolioEngine";
import { Card, CardHeader } from "@/components/ui/Card";
import { StatTile } from "@/components/ui/StatTile";
import { DisclaimerBanner } from "@/components/ui/DisclaimerBanner";
import { AllocationDonut } from "@/components/charts/AllocationDonut";
import { BenchmarkChart } from "@/components/charts/BenchmarkChart";
import HoldingsTable, { type HoldingRow } from "./HoldingsTable";
import HoldingForm from "./HoldingForm";
import CsvImportForm from "./CsvImportForm";
import TransactionForm from "./TransactionForm";
import CashAccountForm from "./CashAccountForm";
import { addHolding, deleteCashAccount } from "./actions";
import { formatEUR, formatPercent, formatDate, formatSigned } from "@/lib/format";
import { GLOSSARY } from "@/lib/glossary";
import { Trash2, ShieldAlert, AlertTriangle } from "lucide-react";

const BENCHMARKS: { symbol: "SP500" | "MSCI_WORLD" | "NASDAQ100" | "STOXX600" }[] = [
  { symbol: "SP500" },
  { symbol: "MSCI_WORLD" },
  { symbol: "NASDAQ100" },
  { symbol: "STOXX600" },
];

export default async function PortfolioPage() {
  const userId = await requireUserId();
  const provider = getMarketDataProvider();

  const [holdings, cashAccounts, transactions, riskSettings] = await Promise.all([
    prisma.holding.findMany({ where: { userId }, orderBy: { purchaseDate: "desc" } }),
    prisma.cashAccount.findMany({ where: { userId }, orderBy: { createdAt: "asc" } }),
    prisma.transaction.findMany({ where: { userId }, orderBy: { date: "desc" }, take: 50 }),
    getOrCreateRiskSettings(userId),
  ]);

  const currencies = new Set<string>(["EUR"]);
  holdings.forEach((h) => currencies.add(h.currency));
  cashAccounts.forEach((c) => currencies.add(c.currency));
  transactions.forEach((t) => currencies.add(t.currency));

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

  const totalValue = holdingsLike.reduce((s, h) => s + holdingValueEur(h, fx), 0);
  const totalInvested = holdingsLike.reduce((s, h) => s + holdingInvestedEur(h, fx), 0);
  const unrealisedGL = totalValue - totalInvested;
  const totalCash = cashAccounts.reduce((s, c) => s + Number(c.balance) * (fx[c.currency] ?? 1), 0);

  let realisedGL = 0;
  let dividendIncome = 0;
  for (const t of transactions) {
    const rate = fx[t.currency] ?? 1;
    if (t.type === "SELL") {
      const holding = holdings.find((h) => h.ticker === t.ticker);
      const costBasis = holding ? Number(t.quantity ?? 0) * Number(holding.avgCost) * rate : 0;
      realisedGL += Number(t.amount) * rate - Number(t.fees) * rate - costBasis;
    } else if (t.type === "DIVIDEND") {
      dividendIncome += (Number(t.amount) - Number(t.withholdingTax)) * rate;
    }
  }

  const totalReturnEur = unrealisedGL + realisedGL + dividendIncome;
  const totalReturnPct = totalInvested > 0 ? (totalReturnEur / totalInvested) * 100 : 0;

  const now = new Date();
  const weightedDays = holdingsLike.reduce((s, h) => {
    const holding = holdings.find((x) => x.id === h.id)!;
    const days = Math.max(1, (now.getTime() - holding.purchaseDate.getTime()) / 86_400_000);
    return s + holdingInvestedEur(h, fx) * days;
  }, 0);
  const avgHoldingDays = totalInvested > 0 ? weightedDays / totalInvested : 0;
  const growthFactor = 1 + totalReturnPct / 100;
  const annualisedReturnPct =
    avgHoldingDays > 0 && growthFactor > 0 ? (Math.pow(growthFactor, 365 / avgHoldingDays) - 1) * 100 : totalReturnPct;

  const holdingRows: HoldingRow[] = holdings.map((h, i) => {
    const hl = holdingsLike[i];
    const value = holdingValueEur(hl, fx);
    return {
      id: h.id,
      ticker: h.ticker,
      name: h.name,
      exchange: h.exchange,
      assetType: h.assetType,
      quantity: Number(h.quantity),
      avgCost: Number(h.avgCost),
      currentPrice: Number(h.currentPrice),
      currency: h.currency,
      purchaseDate: h.purchaseDate.toISOString().slice(0, 10),
      broker: h.broker,
      fees: Number(h.fees),
      thesis: h.thesis,
      targetAllocationPct: h.targetAllocationPct ? Number(h.targetAllocationPct) : null,
      sector: h.sector,
      country: h.country,
      valueEur: value,
      investedEur: holdingInvestedEur(hl, fx),
      gainLossEur: holdingUnrealisedGainLossEur(hl, fx),
      weightPct: totalValue > 0 ? (value / totalValue) * 100 : 0,
    };
  });

  const byCompany = allocationBy(holdingsLike, fx, (h) => h.ticker);
  const bySector = allocationBy(holdingsLike, fx, (h) => h.sector ?? "Unclassified");
  const byCountry = allocationBy(holdingsLike, fx, (h) => h.country ?? "Unclassified");
  const byCurrency = allocationBy(holdingsLike, fx, (h) => h.currency);
  const byAssetType = allocationBy(holdingsLike, fx, (h) => h.assetType);

  const benchmarkSeries = await Promise.all(
    BENCHMARKS.map((b) => provider.getBenchmarkSeries(b.symbol, 24)),
  );

  const riskWarnings = computeRiskWarnings({
    holdings: holdingsLike,
    fx,
    totalCashEur: totalCash,
    minCashReserveEur: Number(riskSettings.minCashReserve),
    maxPositionSizePct: Number(riskSettings.maxPositionSizePct),
    maxSectorExposurePct: Number(riskSettings.maxSectorExposurePct),
    maxSpeculativeAllocationPct: Number(riskSettings.maxSpeculativeAllocationPct),
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-lg font-semibold text-text-primary">Portfolio Tracker</h1>
        <p className="mt-1 text-sm text-text-muted">
          Prices are mock data (Phase 1) — update &ldquo;Current price&rdquo; manually until a real
          provider is connected.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile label="Current portfolio value" value={formatEUR(totalValue)} />
        <StatTile label="Total invested" value={formatEUR(totalInvested)} />
        <StatTile
          label="Unrealised gain/loss"
          value={formatSigned(unrealisedGL, formatEUR)}
          tone={unrealisedGL >= 0 ? "positive" : "negative"}
          tooltip={GLOSSARY.unrealisedGainLoss}
        />
        <StatTile
          label="Realised gain/loss"
          value={formatSigned(realisedGL, formatEUR)}
          tone={realisedGL >= 0 ? "positive" : "negative"}
          tooltip={GLOSSARY.realisedGainLoss}
        />
        <StatTile label="Dividend income" value={formatEUR(dividendIncome)} tone="positive" />
        <StatTile
          label="Total return"
          value={`${formatSigned(totalReturnEur, formatEUR)} (${formatPercent(totalReturnPct)})`}
          tone={totalReturnEur >= 0 ? "positive" : "negative"}
          tooltip={GLOSSARY.totalReturn}
        />
        <StatTile
          label="Annualised return"
          value={formatPercent(annualisedReturnPct)}
          tone={annualisedReturnPct >= 0 ? "positive" : "negative"}
          tooltip={`${GLOSSARY.annualisedReturn} Simplified estimate using invested-weighted average holding period, not a true XIRR.`}
        />
        <StatTile label="Cash balance" value={formatEUR(totalCash)} />
      </div>

      <Card>
        <CardHeader
          title="Holdings"
          subtitle={`${holdingRows.length} position(s) · values converted to EUR using mock FX rates`}
        />
        <HoldingsTable rows={holdingRows} />
      </Card>

      <Card>
        <CardHeader title="Add a holding" />
        <HoldingForm action={addHolding} />
      </Card>

      <Card>
        <CardHeader title="Import holdings from CSV" subtitle="Columns must match the template header." />
        <CsvImportForm />
      </Card>

      <Card>
        <CardHeader title="Cash accounts" subtitle="Counted toward your goal and the cash-reserve risk check." />
        <ul className="mb-4 divide-y divide-border-subtle">
          {cashAccounts.map((c) => (
            <li key={c.id} className="flex items-center justify-between py-2 text-sm">
              <div>
                <span className="font-medium text-text-primary">{c.name}</span>
                {c.isEmergencyFund && <span className="ml-2 text-xs text-accent">Emergency fund</span>}
                <div className="text-xs text-text-muted">
                  {formatEUR(Number(c.balance) * (fx[c.currency] ?? 1))} · {c.currency}
                  {c.interestRatePct ? ` · ${formatPercent(Number(c.interestRatePct))}/yr` : ""}
                </div>
              </div>
              <form action={deleteCashAccount.bind(null, c.id)}>
                <button type="submit" aria-label="Delete cash account" className="text-text-muted hover:text-negative">
                  <Trash2 className="h-4 w-4" />
                </button>
              </form>
            </li>
          ))}
        </ul>
        <CashAccountForm />
      </Card>

      <Card>
        <CardHeader title="Transactions" subtitle="Log buys, sells, dividends and fees to drive realised P&L and tax records." />
        <TransactionForm />
        {transactions.length > 0 && (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[560px] text-sm">
              <thead>
                <tr className="border-b border-border-subtle text-left text-xs text-text-muted">
                  <th className="py-2 pr-3 font-medium">Date</th>
                  <th className="py-2 pr-3 font-medium">Type</th>
                  <th className="py-2 pr-3 font-medium">Ticker</th>
                  <th className="py-2 pr-3 font-medium">Amount</th>
                  <th className="py-2 pr-3 font-medium">Note</th>
                </tr>
              </thead>
              <tbody>
                {transactions.slice(0, 10).map((t) => (
                  <tr key={t.id} className="border-b border-border-subtle last:border-0">
                    <td className="py-2 pr-3 text-text-secondary">{formatDate(t.date)}</td>
                    <td className="py-2 pr-3 text-text-secondary">{t.type}</td>
                    <td className="py-2 pr-3 text-text-primary">{t.ticker}</td>
                    <td className="numeric py-2 pr-3 text-text-secondary">{formatEUR(Number(t.amount) * (fx[t.currency] ?? 1))}</td>
                    <td className="py-2 pr-3 text-text-muted">{t.note}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Card>
        <CardHeader title="Allocation" subtitle="By value, converted to EUR." />
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div>
            <h3 className="mb-2 text-xs font-medium text-text-muted">By company</h3>
            <AllocationDonut data={byCompany} />
          </div>
          <div>
            <h3 className="mb-2 text-xs font-medium text-text-muted">By sector</h3>
            <AllocationDonut data={bySector} />
          </div>
          <div>
            <h3 className="mb-2 text-xs font-medium text-text-muted">By country</h3>
            <AllocationDonut data={byCountry} />
          </div>
          <div>
            <h3 className="mb-2 text-xs font-medium text-text-muted">By currency</h3>
            <AllocationDonut data={byCurrency} />
          </div>
          <div>
            <h3 className="mb-2 text-xs font-medium text-text-muted">By asset type</h3>
            <AllocationDonut data={byAssetType} />
          </div>
        </div>
      </Card>

      <Card>
        <CardHeader
          title="Benchmark comparison"
          subtitle="Illustrative index trends (mock data), rebased to 100. Portfolio history tracking over time arrives in Phase 2."
        />
        <BenchmarkChart series={benchmarkSeries.map((s) => ({ symbol: s.symbol, name: s.name, points: s.points }))} />
      </Card>

      <Card>
        <CardHeader title="Portfolio risk warnings" subtitle="Rule-based checks against your configured risk limits (Page 9)." />
        {riskWarnings.length === 0 ? (
          <DisclaimerBanner tone="info">No risk-limit breaches detected against your current settings.</DisclaimerBanner>
        ) : (
          <div className="space-y-2">
            {riskWarnings.map((w) => (
              <div
                key={w.id}
                className={`flex items-start gap-2.5 rounded-md border p-3 text-sm ${
                  w.severity === "risk" ? "border-negative/30 bg-negative-muted" : "border-warning/30 bg-warning-muted"
                }`}
              >
                {w.severity === "risk" ? (
                  <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-negative" />
                ) : (
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warning" />
                )}
                <div>
                  <p className={`font-medium ${w.severity === "risk" ? "text-negative" : "text-warning"}`}>{w.title}</p>
                  <p className="mt-0.5 text-text-secondary">{w.detail}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
