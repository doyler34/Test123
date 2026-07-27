import { Landmark } from "lucide-react";
import { PageStub } from "@/components/PageStub";

export default function InstitutionalPage() {
  return (
    <PageStub
      icon={Landmark}
      title="Institutional & Hedge-Fund Activity"
      phase={3}
      summary="Tracks publicly disclosed institutional positioning as one research input — never a 'copy hedge funds' buy signal. Every view will carry the standard 13F limitations warning: filings are delayed up to 45 days, exclude short positions, most derivatives, hedging, intraperiod trades, and don't reveal the fund's current position or full thesis."
      planned={[
        "Follow selected investors/funds; show latest disclosed portfolio, new/increased/reduced/exited positions, estimated weight, filing date, reporting period, and a source link for every entry.",
        "Insider transactions (Form 4) and significant ownership filings.",
        "A conviction indicator combining number of holders, position sizing, new-vs-repeat holdings, independent increases across funds, and insider buying/selling — with its limitations stated alongside every score.",
      ]}
      dataSources={[
        "SEC EDGAR 13F filings and Form 4 insider filings — free, official, authoritative source.",
        "WhaleWisdom or similar as an optional paid convenience layer on top of EDGAR (not a replacement for it).",
      ]}
    />
  );
}
