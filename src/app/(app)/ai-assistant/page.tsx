import { Bot } from "lucide-react";
import { PageStub } from "@/components/PageStub";

export default function AiAssistantPage() {
  return (
    <PageStub
      icon={Bot}
      title="AI Research Assistant"
      phase={3}
      summary="An assistant over your own dashboard data — filings, portfolio, watchlist, journal. It will never guarantee returns, claim to know future prices, invent sources or quotes, hide uncertainty, or tell you to buy just because a fund owns something. Every response will show sources, data date, confidence level, limitations, bull case, bear case, and open questions."
      planned={[
        "Summarise filings, compare companies, explain ratios, flag period-over-period changes, analyse concentration, and generate further-research questions.",
        "Detect contradictions between management statements and reported financials.",
        "‘Challenge My Thesis’ mode that deliberately searches for reasons an idea may be wrong.",
      ]}
      dataSources={[
        "Reads only from data already ingested into this dashboard (Pages 2-6) plus your own journal/watchlist entries — it will not browse the open web unsupervised.",
        "Requires an LLM API (e.g. Claude via the Anthropic API) wired up server-side once Phase 3 begins.",
      ]}
    />
  );
}
