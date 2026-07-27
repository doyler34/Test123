import { Building2 } from "lucide-react";
import { PageStub } from "@/components/PageStub";

export default function ResearchPage() {
  return (
    <PageStub
      icon={Building2}
      title="Company Research"
      phase={2}
      summary="A detailed page per company: business model, 5-10 years of financial history, valuation history, and structured bull/bear analysis. Every material claim in the AI-generated summary will cite its source — no invented figures, estimates, or quotes."
      planned={[
        "Overview, business model, products/services, geographic exposure, revenue segments.",
        "5-10yr history: revenue, gross/operating/net income, EPS, FCF, cash, debt, share count, margins, ROIC, dividends, valuation multiples.",
        "Charts: revenue/earnings/FCF growth, margin trends, debt, share dilution, valuation history, price vs. earnings/FCF.",
        "Bull case, bear case, key risks, catalysts, moat, management quality, capital allocation, valuation, and what would invalidate the thesis — each with citations.",
      ]}
      dataSources={[
        "SEC EDGAR (10-K/10-Q/8-K, XBRL financial facts) for US-listed companies — official, free.",
        "Company investor-relations pages and annual reports for all companies, especially non-US.",
        "Financial Modeling Prep for pre-aggregated multi-year statements (paid tier).",
      ]}
    />
  );
}
