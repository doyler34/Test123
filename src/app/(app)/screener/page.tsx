import { ScanSearch } from "lucide-react";
import { PageStub } from "@/components/PageStub";

export default function ScreenerPage() {
  return (
    <PageStub
      icon={ScanSearch}
      title="Long-Term Stock Screener"
      phase={2}
      summary="Filters real fundamentals — not price predictions — to surface long-term candidates, and shows a fully transparent, component-by-component quality score (no unexplained AI score)."
      planned={[
        "Filters: country, exchange, sector, industry, market cap, revenue/earnings/FCF growth, margins, ROE, ROIC, debt-to-equity, net debt, interest coverage, P/E, forward P/E, P/FCF, EV/EBITDA, dividend yield & growth, share dilution, insider & institutional ownership.",
        "Transparent quality score built from financial strength, profitability, growth consistency, valuation, capital efficiency, balance-sheet quality, competitive position, earnings quality, dilution and risk — every sub-score shows its inputs and formula.",
        "Classification into: high-quality compounder, quality at a reasonable price, dividend growth, turnaround, cyclical, high growth/high risk, speculative, financially weak.",
      ]}
      dataSources={[
        "Financial Modeling Prep or Twelve Data for fundamentals (paid tier needed for full history).",
        "SEC EDGAR XBRL facts for US-listed companies (free, official).",
        "Company IR pages for non-US names without full EDGAR coverage.",
      ]}
    />
  );
}
