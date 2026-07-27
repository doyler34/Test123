import type { MarketDataProvider } from "./types";
import { MockMarketDataProvider } from "./mockProvider";

// Registry: swap MARKET_DATA_PROVIDER in .env to point at a real vendor once
// one is implemented (see ARCHITECTURE.md §3). Server-side only — never import
// this from a Client Component, and never read provider API keys outside here.
function buildProvider(): MarketDataProvider {
  const configured = process.env.MARKET_DATA_PROVIDER ?? "mock";
  switch (configured) {
    case "mock":
    default:
      return new MockMarketDataProvider();
  }
}

let provider: MarketDataProvider | undefined;

export function getMarketDataProvider(): MarketDataProvider {
  if (!provider) provider = buildProvider();
  return provider;
}
