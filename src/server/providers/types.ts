// Provider-agnostic contracts for external financial data.
// Every real provider (FMP, Twelve Data, SEC EDGAR, ...) implements these
// interfaces so pages never depend on a specific vendor. See ARCHITECTURE.md §3.

export type DataProvenance = {
  source: string;
  isEstimate: boolean;
  fetchedAt: string; // ISO timestamp
};

export type Quote = DataProvenance & {
  ticker: string;
  price: number;
  currency: string;
  changePct1d: number;
  asOf: string; // ISO timestamp of the quote itself (may lag fetchedAt — data can be delayed)
};

export type BenchmarkSeriesPoint = { date: string; indexValueEur: number };

export type BenchmarkSeries = DataProvenance & {
  symbol: "SP500" | "MSCI_WORLD" | "NASDAQ100" | "STOXX600";
  name: string;
  points: BenchmarkSeriesPoint[];
};

export type FxRate = DataProvenance & {
  from: string;
  to: "EUR";
  rate: number;
};

export interface MarketDataProvider {
  readonly id: string;
  getQuotes(tickers: string[]): Promise<Quote[]>;
  getBenchmarkSeries(symbol: BenchmarkSeries["symbol"], months: number): Promise<BenchmarkSeries>;
  getFxRate(fromCurrency: string): Promise<FxRate>;
}
