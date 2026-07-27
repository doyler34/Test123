import { prisma } from "@/lib/prisma";
import { requireUserId } from "@/lib/session";
import { Card, CardHeader } from "@/components/ui/Card";
import { StatTile } from "@/components/ui/StatTile";
import { DisclaimerBanner } from "@/components/ui/DisclaimerBanner";
import { Badge } from "@/components/ui/Badge";
import { ProjectionChart } from "@/components/charts/ProjectionChart";
import GoalForm from "./GoalForm";
import { OneOffDeposits } from "./OneOffDeposits";
import {
  goalSummary,
  projectMonthly,
  projectFinalValue,
  scenarioReturnPct,
  RETURN_SENSITIVITY_SCENARIOS,
  type GoalInput,
  type GoalScenario,
} from "@/lib/goalEngine";
import { formatEUR, formatPercent, formatDate, formatSigned } from "@/lib/format";
import { GLOSSARY } from "@/lib/glossary";

async function getGoal(userId: string) {
  let goal = await prisma.goalSettings.findUnique({
    where: { userId },
    include: { oneOffDeposits: { orderBy: { date: "asc" } } },
  });

  if (!goal) {
    const targetDate = new Date();
    targetDate.setMonth(targetDate.getMonth() + 36);
    goal = await prisma.goalSettings.create({
      data: {
        userId,
        currentSavings: 0,
        currentPortfolioValue: 0,
        monthlyContribution: 0,
        targetAmountLow: 40000,
        targetAmountHigh: 50000,
        targetDate,
        expectedAnnualReturnPct: 6,
        cashInterestRatePct: 3,
        inflationAssumptionPct: 2,
        investmentFeesPct: 0.4,
        estimatedTaxPct: 5,
      },
      include: { oneOffDeposits: { orderBy: { date: "asc" } } },
    });
  }

  return goal;
}

const SCENARIOS: { key: GoalScenario; label: string; description: string }[] = [
  { key: "conservative", label: "Conservative", description: "Expected return − 3pp, floored at 0%." },
  { key: "base", label: "Base case", description: "Your entered expected annual return." },
  { key: "optimistic", label: "Optimistic", description: "Expected return + 3pp. Not the assumed outcome." },
];

export default async function GoalPage() {
  const userId = await requireUserId();
  const goal = await getGoal(userId);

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
  const monthlyPoints = projectMonthly(input, input.expectedAnnualReturnPct);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-lg font-semibold text-text-primary">Financial Goal Dashboard</h1>
        <p className="mt-1 text-sm text-text-muted">
          Tracking progress toward {formatEUR(input.targetAmountLow)}–{formatEUR(input.targetAmountHigh)} by{" "}
          {formatDate(input.targetDate)}.
        </p>
      </div>

      <DisclaimerBanner tone="risk">
        <strong>Three years is a short horizon for equity investing.</strong> Markets can and do
        fall over 3-year periods — the &ldquo;negative&rdquo; and &ldquo;zero&rdquo; return scenarios
        below are realistic possibilities, not edge cases. Your portfolio could be worth less than
        you put in when the target date arrives. Nothing on this page is a guarantee, prediction, or
        advice.
      </DisclaimerBanner>

      <Card>
        <CardHeader title="Goal inputs" subtitle="Update your assumptions — everything below recalculates." />
        <GoalForm
          defaults={{
            currentSavings: input.currentSavings,
            currentPortfolioValue: input.currentPortfolioValue,
            monthlyContribution: input.monthlyContribution,
            targetAmountLow: input.targetAmountLow,
            targetAmountHigh: input.targetAmountHigh,
            targetDate: goal.targetDate.toISOString().slice(0, 10),
            expectedAnnualReturnPct: input.expectedAnnualReturnPct,
            cashInterestRatePct: input.cashInterestRatePct,
            inflationAssumptionPct: input.inflationAssumptionPct,
            investmentFeesPct: input.investmentFeesPct,
            estimatedTaxPct: input.estimatedTaxPct,
          }}
        />
      </Card>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile
          label="Progress"
          value={formatPercent(Math.min(999, summary.progressPct))}
          tone={summary.progressPct >= 100 ? "positive" : "accent"}
          hint={`${formatEUR(summary.currentTotal)} of ${formatEUR(summary.targetMid)} midpoint target`}
        />
        <StatTile
          label="Amount remaining"
          value={formatEUR(Math.max(0, summary.amountRemaining))}
          hint="Against the midpoint target"
        />
        <StatTile label="Months remaining" value={String(summary.monthsRemaining)} hint={formatDate(input.targetDate)} />
        <StatTile
          label="Required monthly contribution"
          value={formatEUR(summary.requiredMonthlyForLow)}
          tooltip={GLOSSARY.requiredMonthlyContribution}
          hint={`${formatEUR(summary.requiredMonthlyForHigh)} to reach the €${(input.targetAmountHigh / 1000).toFixed(0)}k target`}
        />
        <StatTile
          label="Projected final value (base case)"
          value={formatEUR(summary.projectedFinalValue)}
          tone={summary.projectedFinalValue >= summary.targetMid ? "positive" : "negative"}
          tooltip={GLOSSARY.projectedFinalValue}
        />
        <StatTile label="Total personal contributions" value={formatEUR(summary.totalPersonalContributions)} />
        <StatTile
          label="Estimated investment growth"
          value={formatEUR(summary.estimatedInvestmentGrowth)}
          tone={summary.estimatedInvestmentGrowth >= 0 ? "positive" : "negative"}
        />
        <StatTile
          label="vs. target"
          value={formatSigned(summary.differenceVsTargetLow, formatEUR)}
          tone={summary.differenceVsTargetLow >= 0 ? "positive" : "negative"}
          hint={`${formatSigned(summary.differenceVsTargetHigh, formatEUR)} vs. €${(input.targetAmountHigh / 1000).toFixed(0)}k target`}
        />
      </div>

      <Card>
        <CardHeader
          title="Three projection scenarios"
          subtitle="Illustrative only. The optimistic case is not assumed to happen."
        />
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {SCENARIOS.map((s) => {
            const returnPct = scenarioReturnPct(input, s.key);
            const finalValue = projectFinalValue(input, returnPct);
            return (
              <div key={s.key} className="rounded-lg border border-border-subtle bg-bg-inset p-4">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-text-primary">{s.label}</span>
                  <Badge tone={s.key === "optimistic" ? "warning" : "neutral"}>{formatPercent(returnPct)}/yr</Badge>
                </div>
                <div className="numeric mt-2 text-xl font-semibold text-text-primary">{formatEUR(finalValue)}</div>
                <p className="mt-1 text-xs text-text-muted">{s.description}</p>
              </div>
            );
          })}
        </div>
      </Card>

      <Card>
        <CardHeader
          title="Projected portfolio value by month"
          subtitle="Base case — personal contributions vs. estimated investment growth."
        />
        {monthlyPoints.length > 0 ? (
          <ProjectionChart points={monthlyPoints} />
        ) : (
          <p className="text-sm text-text-muted">Target date is in the past or this month — no projection to show.</p>
        )}
      </Card>

      <Card>
        <CardHeader
          title="If returns are…"
          subtitle="A second view of the same projection under different flat annual return assumptions, applied for the full remaining period."
        />
        <div className="overflow-x-auto">
          <table className="w-full min-w-[480px] text-sm">
            <thead>
              <tr className="border-b border-border-subtle text-left text-xs text-text-muted">
                <th className="py-2 font-medium">Scenario</th>
                <th className="py-2 font-medium">Assumed return</th>
                <th className="py-2 font-medium">Projected value</th>
                <th className="py-2 font-medium">vs. €{(input.targetAmountLow / 1000).toFixed(0)}k target</th>
              </tr>
            </thead>
            <tbody>
              {RETURN_SENSITIVITY_SCENARIOS.map((s) => {
                const fv = projectFinalValue(input, s.annualReturnPct);
                const diff = fv - input.targetAmountLow;
                return (
                  <tr key={s.key} className="border-b border-border-subtle last:border-0">
                    <td className="py-2.5 text-text-primary">{s.label}</td>
                    <td className="numeric py-2.5 text-text-secondary">{formatPercent(s.annualReturnPct)}/yr</td>
                    <td className="numeric py-2.5 font-medium text-text-primary">{formatEUR(fv)}</td>
                    <td className={`numeric py-2.5 font-medium ${diff >= 0 ? "text-positive" : "text-negative"}`}>
                      {formatSigned(diff, formatEUR)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>

      <Card>
        <CardHeader title="One-off deposits" subtitle="Lump sums (bonus, gift, etc.) added on top of monthly contributions." />
        <OneOffDeposits
          deposits={goal.oneOffDeposits.map((d) => ({ id: d.id, amount: Number(d.amount), date: d.date, note: d.note }))}
        />
      </Card>
    </div>
  );
}
