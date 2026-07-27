import { Newspaper } from "lucide-react";
import { PageStub } from "@/components/PageStub";

export default function NewsPage() {
  return (
    <PageStub
      icon={Newspaper}
      title="News & Source Intelligence"
      phase={2}
      summary="Aggregates company-specific information, clearly separated by reliability tier, with unverified information and rumours explicitly labelled. Duplicate detection prevents the same event appearing repeatedly."
      planned={[
        "Sections: official filings, company announcements, earnings, analyst commentary, general financial news, market rumours.",
        "Every article shows headline, publisher, date, related company, summary, source link, and whether it's a primary or secondary source.",
        "De-duplication by normalised headline + date + company before display.",
      ]}
      dataSources={[
        "Official company IR pages and RSS feeds (primary, free).",
        "Exchange announcement feeds (Euronext, LSE, Nasdaq) — official, free.",
        "Finnhub or NewsAPI for secondary aggregation (free tier limited; paid for higher volume).",
      ]}
    />
  );
}
