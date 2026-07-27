// Portfolio valuation, allocation and risk-warning calculations.
// All monetary rollups are converted to EUR using FX rates from the configured
// market-data provider (mock in Phase 1) so multi-currency portfolios can be
// compared on one basis. Individual holdings keep their native currency and price.

export type HoldingLike = {
  id: string;
  ticker: string;
  name: string;
  assetType: string;
  quantity: number;
  avgCost: number;
  currentPrice: number;
  currency: string;
  fees: number;
  sector: string | null;
  country: string | null;
  thesis: string | null;
  targetAllocationPct: number | null;
};

export type FxRates = Record<string, number>; // currency -> EUR rate

export function holdingValueEur(h: HoldingLike, fx: FxRates): number {
  const rate = fx[h.currency.toUpperCase()] ?? 1;
  return h.quantity * h.currentPrice * rate;
}

export function holdingInvestedEur(h: HoldingLike, fx: FxRates): number {
  const rate = fx[h.currency.toUpperCase()] ?? 1;
  return h.quantity * h.avgCost * rate + h.fees * rate;
}

export function holdingUnrealisedGainLossEur(h: HoldingLike, fx: FxRates): number {
  return holdingValueEur(h, fx) - holdingInvestedEur(h, fx);
}

export type AllocationBucket = { key: string; valueEur: number; weightPct: number };

export function allocationBy(
  holdings: HoldingLike[],
  fx: FxRates,
  keyFn: (h: HoldingLike) => string,
): AllocationBucket[] {
  const totals = new Map<string, number>();
  let grandTotal = 0;
  for (const h of holdings) {
    const v = holdingValueEur(h, fx);
    grandTotal += v;
    const key = keyFn(h) || "Unclassified";
    totals.set(key, (totals.get(key) ?? 0) + v);
  }
  return Array.from(totals.entries())
    .map(([key, valueEur]) => ({ key, valueEur, weightPct: grandTotal > 0 ? (valueEur / grandTotal) * 100 : 0 }))
    .sort((a, b) => b.valueEur - a.valueEur);
}

export type RiskWarning = {
  id: string;
  severity: "warning" | "risk";
  title: string;
  detail: string;
};

export function computeRiskWarnings(params: {
  holdings: HoldingLike[];
  fx: FxRates;
  totalCashEur: number;
  minCashReserveEur: number;
  maxPositionSizePct: number;
  maxSectorExposurePct: number;
  maxSpeculativeAllocationPct: number;
}): RiskWarning[] {
  const { holdings, fx, totalCashEur, minCashReserveEur, maxPositionSizePct, maxSectorExposurePct } = params;
  const warnings: RiskWarning[] = [];

  const totalValue = holdings.reduce((s, h) => s + holdingValueEur(h, fx), 0);
  if (totalValue === 0) return warnings;

  const byTicker = allocationBy(holdings, fx, (h) => h.ticker);
  for (const b of byTicker) {
    if (b.weightPct > maxPositionSizePct) {
      warnings.push({
        id: `concentration-${b.key}`,
        severity: "risk",
        title: `Concentration risk: ${b.key}`,
        detail: `${b.key} is ${b.weightPct.toFixed(1)}% of your portfolio, above your ${maxPositionSizePct}% max position size. A shock to this single holding would hit your whole portfolio disproportionately.`,
      });
    }
  }

  const bySector = allocationBy(holdings, fx, (h) => h.sector ?? "Unclassified");
  for (const b of bySector) {
    if (b.key !== "Unclassified" && b.weightPct > maxSectorExposurePct) {
      warnings.push({
        id: `sector-${b.key}`,
        severity: "warning",
        title: `Sector exposure: ${b.key}`,
        detail: `${b.key} accounts for ${b.weightPct.toFixed(1)}% of your portfolio, above your ${maxSectorExposurePct}% max sector exposure.`,
      });
    }
  }

  const byCountry = allocationBy(holdings, fx, (h) => h.country ?? "Unclassified");
  for (const b of byCountry) {
    if (b.key !== "Unclassified" && b.key !== "Global" && b.weightPct > 60) {
      warnings.push({
        id: `country-${b.key}`,
        severity: "warning",
        title: `Country concentration: ${b.key}`,
        detail: `${b.weightPct.toFixed(1)}% of your portfolio is exposed to ${b.key}. Consider whether this matches your intended diversification.`,
      });
    }
  }

  const stockWeight = allocationBy(holdings, fx, (h) => h.assetType).find((b) => b.key === "STOCK")?.weightPct ?? 0;
  if (stockWeight > 70) {
    warnings.push({
      id: "volatility-proxy",
      severity: "warning",
      title: "Elevated volatility proxy",
      detail: `${stockWeight.toFixed(1)}% of your portfolio is in individual stocks rather than diversified funds. This doesn't measure historical volatility directly (that needs price history, added in Phase 2) but a stock-heavy mix typically swings more than a diversified one — relevant given your 3-year horizon.`,
    });
  }

  const sectorStockWeights = new Map<string, number>();
  for (const h of holdings) {
    if (h.assetType !== "STOCK") continue;
    const key = h.sector ?? "Unclassified";
    sectorStockWeights.set(key, (sectorStockWeights.get(key) ?? 0) + holdingValueEur(h, fx));
  }
  for (const [sector, value] of sectorStockWeights) {
    const weight = (value / totalValue) * 100;
    const count = holdings.filter((h) => h.assetType === "STOCK" && (h.sector ?? "Unclassified") === sector).length;
    if (sector !== "Unclassified" && count >= 2 && weight > 25) {
      warnings.push({
        id: `correlation-${sector}`,
        severity: "warning",
        title: `Possible correlated holdings: ${sector}`,
        detail: `You hold ${count} individual stocks in ${sector} (${weight.toFixed(1)}% of your portfolio). Same-sector stocks often move together, so this may diversify less than it appears.`,
      });
    }
  }

  for (const h of holdings) {
    const weight = (holdingValueEur(h, fx) / totalValue) * 100;
    if (h.assetType === "STOCK" && weight > 10 && !h.thesis) {
      warnings.push({
        id: `speculative-${h.ticker}`,
        severity: "risk",
        title: `Large position without a documented thesis: ${h.ticker}`,
        detail: `${h.ticker} is ${weight.toFixed(1)}% of your portfolio but has no written investment thesis recorded. Large undocumented positions are a common source of emotional decision-making.`,
      });
    }
  }

  if (totalCashEur < minCashReserveEur) {
    warnings.push({
      id: "insufficient-cash",
      severity: "risk",
      title: "Cash reserve below your minimum",
      detail: `You hold ${totalCashEur.toFixed(0)} EUR in cash against a configured minimum reserve of ${minCashReserveEur.toFixed(0)} EUR. With only a 3-year horizon, an inadequate cash buffer increases the risk of having to sell investments at a bad time.`,
    });
  }

  return warnings;
}
