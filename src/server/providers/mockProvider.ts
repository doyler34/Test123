import type { BenchmarkSeries, FxRate, MarketDataProvider, Quote } from "./types";

// Deterministic pseudo-random generator so mock figures are stable across
// renders/requests within the same day, instead of jumping on every load.
function seededRandom(seed: string): () => number {
  let h = 1779033703 ^ seed.length;
  for (let i = 0; i < seed.length; i++) {
    h = Math.imul(h ^ seed.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  return function () {
    h = Math.imul(h ^ (h >>> 16), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  };
}

const daySeed = () => new Date().toISOString().slice(0, 10);

const BENCHMARK_META: Record<BenchmarkSeries["symbol"], { name: string; annualDriftPct: number }> = {
  SP500: { name: "S&P 500 (USD, EUR-converted)", annualDriftPct: 8 },
  MSCI_WORLD: { name: "MSCI World (EUR-converted)", annualDriftPct: 7 },
  NASDAQ100: { name: "Nasdaq-100 (USD, EUR-converted)", annualDriftPct: 10 },
  STOXX600: { name: "STOXX Europe 600 (EUR)", annualDriftPct: 6 },
};

const MOCK_FX: Record<string, number> = {
  USD: 0.92,
  GBP: 1.17,
  CHF: 1.04,
  JPY: 0.0061,
  EUR: 1,
};

export class MockMarketDataProvider implements MarketDataProvider {
  readonly id = "mock";

  async getQuotes(tickers: string[]): Promise<Quote[]> {
    const now = new Date().toISOString();
    return tickers.map((ticker) => {
      const rnd = seededRandom(`${ticker}:${daySeed()}`);
      const basePrice = 20 + rnd() * 480;
      const changePct1d = (rnd() - 0.5) * 4;
      return {
        ticker,
        price: Math.round(basePrice * 100) / 100,
        currency: "EUR",
        changePct1d: Math.round(changePct1d * 100) / 100,
        source: "Mock provider (illustrative, not live market data)",
        isEstimate: true,
        fetchedAt: now,
        asOf: now,
      };
    });
  }

  async getBenchmarkSeries(symbol: BenchmarkSeries["symbol"], months: number): Promise<BenchmarkSeries> {
    const meta = BENCHMARK_META[symbol];
    const rnd = seededRandom(`${symbol}:${daySeed()}`);
    const monthlyDrift = meta.annualDriftPct / 100 / 12;
    let value = 1000;
    const points = [];
    const start = new Date();
    start.setMonth(start.getMonth() - (months - 1));
    start.setDate(1);

    for (let i = 0; i < months; i++) {
      const noise = (rnd() - 0.5) * 0.05;
      value = value * (1 + monthlyDrift + noise);
      const d = new Date(start);
      d.setMonth(d.getMonth() + i);
      points.push({ date: d.toISOString().slice(0, 10), indexValueEur: Math.round(value * 100) / 100 });
    }

    return {
      symbol,
      name: meta.name,
      points,
      source: "Mock provider (illustrative trend, not a real index feed)",
      isEstimate: true,
      fetchedAt: new Date().toISOString(),
    };
  }

  async getFxRate(fromCurrency: string): Promise<FxRate> {
    const rate = MOCK_FX[fromCurrency.toUpperCase()] ?? 1;
    return {
      from: fromCurrency.toUpperCase(),
      to: "EUR",
      rate,
      source: "Mock provider (illustrative FX, replace with ECB reference rates)",
      isEstimate: true,
      fetchedAt: new Date().toISOString(),
    };
  }
}
