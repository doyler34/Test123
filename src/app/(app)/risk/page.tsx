import { prisma } from "@/lib/prisma";
import { requireUserId } from "@/lib/session";
import { getOrCreateRiskSettings } from "@/server/data/riskSettings";
import { getMarketDataProvider } from "@/server/providers";
import { Card, CardHeader } from "@/components/ui/Card";
import { DisclaimerBanner } from "@/components/ui/DisclaimerBanner";
import { Badge } from "@/components/ui/Badge";
import RiskSettingsForm from "./RiskSettingsForm";
import { projectFinalValueStressed, monthsBetween, type GoalInput } from "@/lib/goalEngine";
import { allocationBy, holdingValueEur, type HoldingLike, type FxRates } from "@/lib/portfolioEngine";
import { formatEUR, formatPercent, formatDate } from "@/lib/format";
import { GLOSSARY } from "@/lib/glossary";

async function getGoalInput(userId: string): Promise<{ input: GoalInput; targetDate: Date } | null> {
  const goal = await prisma.goalSettings.findUnique({ where: { userId }, include: { oneOffDeposits: true } });
  if (!goal) return null;
  return {
    targetDate: goal.targetDate,
    input: {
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
    },
  };
}

function outcomeBadge(finalValue: number, low: number, high: number) {
  if (finalValue >= high) return <Badge tone="positive">Still achievable (full range)</Badge>;
  if (finalValue >= low) return <Badge tone="warning">Still achievable (low end only)</Badge>;
  return <Badge tone="negative">Target at risk</Badge>;
}

export default async function RiskPage() {
  const userId = await requireUserId();
  const riskSettings = await getOrCreateRiskSettings(userId);
  const goalData = await getGoalInput(userId);
  const holdings = await prisma.holding.findMany({ where: { userId } });
  const provider = getMarketDataProvider();

  const currencies = new Set(["EUR", ...holdings.map((h) => h.currency)]);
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

  const byTicker = allocationBy(holdingsLike, fx, (h) => h.ticker);
  const largestPositionWeight = byTicker[0]?.weightPct ?? 0;

  const totalValue = holdingsLike.reduce((s, h) => s + holdingValueEur(h, fx), 0);
  const foreignValue = holdingsLike
    .filter((h) => h.currency !== "EUR")
    .reduce((s, h) => s + holdingValueEur(h, fx), 0);
  const foreignWeightPct = totalValue > 0 ? (foreignValue / totalValue) * 100 : 0;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-lg font-semibold text-text-primary">Risk &amp; Goal Protection</h1>
        <p className="mt-1 text-sm text-text-muted">
          Planning tools only. Nothing here changes your holdings automatically.
        </p>
      </div>

      <DisclaimerBanner tone="warning">
        This page shows hypothetical &ldquo;what if&rdquo; scenarios and a suggested glide path. It
        never places trades or moves money. Any changes must be made by you, deliberately, in your
        own broker or bank.
      </DisclaimerBanner>

      <Card>
        <CardHeader title="Risk limits" subtitle="Your own guardrails — checked against your portfolio on the Portfolio page." />
        <RiskSettingsForm
          defaults={{
            minCashReserve: Number(riskSettings.minCashReserve),
            emergencyFund: Number(riskSettings.emergencyFund),
            maxEquityAllocationPct: Number(riskSettings.maxEquityAllocationPct),
            maxPositionSizePct: Number(riskSettings.maxPositionSizePct),
            maxSectorExposurePct: Number(riskSettings.maxSectorExposurePct),
            maxSpeculativeAllocationPct: Number(riskSettings.maxSpeculativeAllocationPct),
            riskReductionStartDate: riskSettings.riskReductionStartDate
              ? riskSettings.riskReductionStartDate.toISOString().slice(0, 10)
              : null,
          }}
        />
      </Card>

      {!goalData ? (
        <DisclaimerBanner tone="info">Set up your goal on the Goal Dashboard first to unlock stress tests.</DisclaimerBanner>
      ) : (
        <>
          <Card>
            <CardHeader
              title="Glide path (planning illustration)"
              subtitle="A gradual shift from equities toward cash as the target date nears — for your consideration, not automatic."
              action={<span className="text-xs text-text-muted" title={GLOSSARY.glidePath}>What&rsquo;s this?</span>}
            />
            {riskSettings.riskReductionStartDate ? (
              <GlideTable
                startDate={riskSettings.riskReductionStartDate}
                targetDate={goalData.targetDate}
                startEquityPct={Math.min(100, Number(riskSettings.maxEquityAllocationPct))}
              />
            ) : (
              <p className="text-sm text-text-muted">
                Set a &ldquo;risk-reduction start date&rdquo; above to see a suggested glide path.
              </p>
            )}
          </Card>

          <Card>
            <CardHeader
              title="Stress tests"
              subtitle="Each scenario applies an immediate shock (or a contribution pause) and then re-projects at your base-case return to your target date."
              action={<span className="text-xs text-text-muted" title={GLOSSARY.stressTest}>What&rsquo;s this?</span>}
            />
            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px] text-sm">
                <thead>
                  <tr className="border-b border-border-subtle text-left text-xs text-text-muted">
                    <th className="py-2 pr-3 font-medium">Scenario</th>
                    <th className="py-2 pr-3 font-medium">Projected value</th>
                    <th className="py-2 pr-3 font-medium">Outcome</th>
                  </tr>
                </thead>
                <tbody>
                  {[
                    { label: "10% market decline (today)", shock: -10, pause: 0 },
                    { label: "20% market decline (today)", shock: -20, pause: 0 },
                    { label: "35% market decline (today)", shock: -35, pause: 0 },
                    {
                      label: `Largest holding falls 50% (${byTicker[0]?.key ?? "n/a"})`,
                      shock: holdings.length ? -(largestPositionWeight * 0.5) : 0,
                      pause: 0,
                    },
                    { label: "Recession proxy (−25% equities)", shock: -25, pause: 0 },
                    { label: "EUR strengthens 10% vs. foreign holdings", shock: -(foreignWeightPct * 0.1), pause: 0 },
                    { label: "EUR weakens 10% vs. foreign holdings", shock: foreignWeightPct * 0.1, pause: 0 },
                    { label: "Contributions paused 3 months", shock: 0, pause: 3 },
                    { label: "Contributions paused 6 months", shock: 0, pause: 6 },
                  ].map((s) => {
                    const finalValue = projectFinalValueStressed(goalData.input, {
                      initialShockPct: s.shock,
                      pauseMonths: s.pause,
                    });
                    return (
                      <tr key={s.label} className="border-b border-border-subtle last:border-0">
                        <td className="py-2.5 pr-3 text-text-primary">{s.label}</td>
                        <td className="numeric py-2.5 pr-3 text-text-secondary">{formatEUR(finalValue)}</td>
                        <td className="py-2.5 pr-3">
                          {outcomeBadge(finalValue, goalData.input.targetAmountLow, goalData.input.targetAmountHigh)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            {holdings.length === 0 && (
              <p className="mt-3 text-xs text-text-muted">
                Add holdings on the Portfolio page for the &ldquo;largest holding&rdquo; and FX scenarios to reflect real
                positions.
              </p>
            )}
          </Card>
        </>
      )}
    </div>
  );
}

function GlideTable({
  startDate,
  targetDate,
  startEquityPct,
}: {
  startDate: Date;
  targetDate: Date;
  startEquityPct: number;
}) {
  const endEquityPct = 30;
  const totalMonths = Math.max(1, monthsBetween(startDate, targetDate));
  const checkpoints = 6;
  const rows = Array.from({ length: checkpoints + 1 }, (_, i) => {
    const monthOffset = Math.round((totalMonths / checkpoints) * i);
    const date = new Date(startDate);
    date.setMonth(date.getMonth() + monthOffset);
    const progress = i / checkpoints;
    const equityPct = startEquityPct - (startEquityPct - endEquityPct) * progress;
    return { date, equityPct: Math.max(endEquityPct, Math.round(equityPct)) };
  });

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[480px] text-sm">
        <thead>
          <tr className="border-b border-border-subtle text-left text-xs text-text-muted">
            <th className="py-2 pr-3 font-medium">Date</th>
            <th className="py-2 pr-3 font-medium">Suggested equity allocation</th>
            <th className="py-2 pr-3 font-medium">Suggested cash allocation</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.date.toISOString()} className="border-b border-border-subtle last:border-0">
              <td className="py-2.5 pr-3 text-text-secondary">{formatDate(r.date)}</td>
              <td className="numeric py-2.5 pr-3 text-text-primary">{formatPercent(r.equityPct)}</td>
              <td className="numeric py-2.5 pr-3 text-text-primary">{formatPercent(100 - r.equityPct)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
