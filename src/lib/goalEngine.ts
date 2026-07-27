// Goal projection math for the €40,000–€50,000 / 36-month savings & investing goal.
//
// Simplifying model (documented so it's never mistaken for a guarantee):
// - "Cash" (currentSavings + cash accounts) compounds monthly at cashInterestRatePct
//   and receives no further contributions — contributions are assumed to go to
//   long-term investing, matching the stated goal.
// - "Invested" (currentPortfolioValue) compounds monthly at the scenario's annual
//   return, net of investmentFeesPct and estimatedTaxPct, and receives the monthly
//   contribution plus any one-off deposits.
// - All rates are simple annualised assumptions applied uniformly across the period
//   — real markets do not return the same amount every month.

export type GoalInput = {
  currentSavings: number;
  currentPortfolioValue: number;
  monthlyContribution: number;
  targetAmountLow: number;
  targetAmountHigh: number;
  targetDate: Date;
  expectedAnnualReturnPct: number;
  cashInterestRatePct: number;
  inflationAssumptionPct: number;
  investmentFeesPct: number;
  estimatedTaxPct: number;
  oneOffDeposits: { amount: number; date: Date }[];
};

export type MonthlyPoint = {
  monthIndex: number;
  date: string; // ISO yyyy-mm
  contributions: number; // cumulative principal put in (savings + portfolio start + contributions + one-offs)
  growth: number; // cumulative estimated investment/interest growth (total - contributions)
  total: number;
};

export function monthsBetween(from: Date, to: Date): number {
  const months =
    (to.getFullYear() - from.getFullYear()) * 12 + (to.getMonth() - from.getMonth());
  return Math.max(0, months);
}

function netInvestmentAnnualRate(grossAnnualReturnPct: number, feesPct: number, taxPct: number): number {
  return grossAnnualReturnPct - feesPct - taxPct;
}

function monthlyRateFromAnnual(annualPct: number): number {
  return Math.pow(1 + annualPct / 100, 1 / 12) - 1;
}

export function projectMonthly(input: GoalInput, scenarioAnnualReturnPct: number, monthsOverride?: number): MonthlyPoint[] {
  const months = monthsOverride ?? monthsBetween(new Date(), input.targetDate);
  const cashMonthlyRate = monthlyRateFromAnnual(input.cashInterestRatePct);
  const netAnnual = netInvestmentAnnualRate(scenarioAnnualReturnPct, input.investmentFeesPct, input.estimatedTaxPct);
  const investMonthlyRate = monthlyRateFromAnnual(netAnnual);

  let cash = input.currentSavings;
  let invested = input.currentPortfolioValue;
  let contributions = input.currentSavings + input.currentPortfolioValue;

  const points: MonthlyPoint[] = [];
  const start = new Date();
  start.setDate(1);

  for (let m = 1; m <= months; m++) {
    const monthDate = new Date(start.getFullYear(), start.getMonth() + m, 1);

    // one-off deposits landing in this month go into the invested pool
    for (const dep of input.oneOffDeposits) {
      if (dep.date.getFullYear() === monthDate.getFullYear() && dep.date.getMonth() === monthDate.getMonth()) {
        invested += dep.amount;
        contributions += dep.amount;
      }
    }

    invested += input.monthlyContribution;
    contributions += input.monthlyContribution;

    cash *= 1 + cashMonthlyRate;
    invested *= 1 + investMonthlyRate;

    const total = cash + invested;
    points.push({
      monthIndex: m,
      date: monthDate.toISOString().slice(0, 7),
      contributions,
      growth: total - contributions,
      total,
    });
  }

  return points;
}

export function projectFinalValue(input: GoalInput, scenarioAnnualReturnPct: number, monthsOverride?: number): number {
  const points = projectMonthly(input, scenarioAnnualReturnPct, monthsOverride);
  return points.length ? points[points.length - 1].total : input.currentSavings + input.currentPortfolioValue;
}

export function requiredMonthlyContribution(input: GoalInput, targetAmount: number): number {
  const months = monthsBetween(new Date(), input.targetDate);
  if (months <= 0) return Math.max(0, targetAmount - (input.currentSavings + input.currentPortfolioValue));

  const cashMonthlyRate = monthlyRateFromAnnual(input.cashInterestRatePct);
  const netAnnual = netInvestmentAnnualRate(
    input.expectedAnnualReturnPct,
    input.investmentFeesPct,
    input.estimatedTaxPct,
  );
  const investMonthlyRate = monthlyRateFromAnnual(netAnnual);

  const cashFv = input.currentSavings * Math.pow(1 + cashMonthlyRate, months);
  const portfolioGrowthFv = input.currentPortfolioValue * Math.pow(1 + investMonthlyRate, months);

  const oneOffFv = input.oneOffDeposits.reduce((sum, dep) => {
    const remainingMonths = monthsBetween(dep.date > new Date() ? dep.date : new Date(), input.targetDate);
    return sum + dep.amount * Math.pow(1 + investMonthlyRate, remainingMonths);
  }, 0);

  const annuityFactor =
    investMonthlyRate === 0 ? months : (Math.pow(1 + investMonthlyRate, months) - 1) / investMonthlyRate;

  const shortfall = targetAmount - cashFv - portfolioGrowthFv - oneOffFv;
  if (annuityFactor <= 0) return 0;
  return Math.max(0, shortfall / annuityFactor);
}

export type GoalScenario = "conservative" | "base" | "optimistic";

export function scenarioReturnPct(input: GoalInput, scenario: GoalScenario): number {
  const spread = 3;
  if (scenario === "conservative") return Math.max(0, input.expectedAnnualReturnPct - spread);
  if (scenario === "optimistic") return input.expectedAnnualReturnPct + spread;
  return input.expectedAnnualReturnPct;
}

export const RETURN_SENSITIVITY_SCENARIOS: { key: string; label: string; annualReturnPct: number }[] = [
  { key: "negative", label: "Negative", annualReturnPct: -10 },
  { key: "zero", label: "Zero", annualReturnPct: 0 },
  { key: "moderate", label: "Moderate", annualReturnPct: 5 },
  { key: "strong", label: "Strong", annualReturnPct: 10 },
];

/// Stress-test projection: applies an immediate one-off shock to the invested
/// pool (e.g. a market decline) and/or a contribution pause, then projects
/// forward at the base-case expected return. A planning illustration only —
/// see Page 9 disclaimers.
export function projectFinalValueStressed(
  input: GoalInput,
  { initialShockPct = 0, pauseMonths = 0 }: { initialShockPct?: number; pauseMonths?: number },
): number {
  const months = monthsBetween(new Date(), input.targetDate);
  const cashMonthlyRate = monthlyRateFromAnnual(input.cashInterestRatePct);
  const netAnnual = netInvestmentAnnualRate(
    input.expectedAnnualReturnPct,
    input.investmentFeesPct,
    input.estimatedTaxPct,
  );
  const investMonthlyRate = monthlyRateFromAnnual(netAnnual);

  let cash = input.currentSavings;
  let invested = input.currentPortfolioValue * (1 + initialShockPct / 100);

  const start = new Date();
  start.setDate(1);

  for (let m = 1; m <= months; m++) {
    const monthDate = new Date(start.getFullYear(), start.getMonth() + m, 1);
    for (const dep of input.oneOffDeposits) {
      if (dep.date.getFullYear() === monthDate.getFullYear() && dep.date.getMonth() === monthDate.getMonth()) {
        invested += dep.amount;
      }
    }
    if (m > pauseMonths) invested += input.monthlyContribution;
    cash *= 1 + cashMonthlyRate;
    invested *= 1 + investMonthlyRate;
  }

  return cash + invested;
}

export function goalSummary(input: GoalInput) {
  const currentTotal = input.currentSavings + input.currentPortfolioValue;
  const targetMid = (input.targetAmountLow + input.targetAmountHigh) / 2;
  const monthsRemaining = monthsBetween(new Date(), input.targetDate);
  const progressPct = targetMid > 0 ? (currentTotal / targetMid) * 100 : 0;
  const amountRemaining = targetMid - currentTotal;

  const projectedFinalValue = projectFinalValue(input, input.expectedAnnualReturnPct);
  const totalPersonalContributions =
    currentTotal +
    input.monthlyContribution * monthsRemaining +
    input.oneOffDeposits.reduce((s, d) => s + d.amount, 0);
  const estimatedInvestmentGrowth = projectedFinalValue - totalPersonalContributions;
  const differenceVsTargetLow = projectedFinalValue - input.targetAmountLow;
  const differenceVsTargetHigh = projectedFinalValue - input.targetAmountHigh;

  return {
    currentTotal,
    targetMid,
    monthsRemaining,
    progressPct,
    amountRemaining,
    projectedFinalValue,
    totalPersonalContributions,
    estimatedInvestmentGrowth,
    differenceVsTargetLow,
    differenceVsTargetHigh,
    requiredMonthlyForLow: requiredMonthlyContribution(input, input.targetAmountLow),
    requiredMonthlyForHigh: requiredMonthlyContribution(input, input.targetAmountHigh),
  };
}
