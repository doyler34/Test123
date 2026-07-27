import { Receipt } from "lucide-react";
import { PageStub } from "@/components/PageStub";
import { DisclaimerBanner } from "@/components/ui/DisclaimerBanner";

export default function TaxPage() {
  return (
    <div className="space-y-6">
      <DisclaimerBanner tone="warning">
        Not a replacement for professional tax advice. Irish tax treatment of shares
        vs. funds/ETFs differs (CGT vs. exit tax), rates change, and your personal
        circumstances matter. Confirm with Revenue.ie or a qualified advisor before
        filing.
      </DisclaimerBanner>
      <PageStub
        icon={Receipt}
        title="Tax & Currency Tracking"
        phase={4}
        summary="Tax treatment is configurable, not hard-coded — every rate stored in the system (see TaxRule in the schema) carries an effective date and a cited source, editable from an admin settings page. Phase 1 ships the schema and this explanation; the editing UI and full transaction-level tax computation land in Phase 4."
        planned={[
          "Track purchase cost, sale proceeds, realised gains/losses, dividends, withholding tax, trading fees, currency conversion, source currency, and EUR value on the transaction date for every transaction (schema already supports this — see Transaction model).",
          "Admin settings page to add/update TaxRule records (rate, scope, effective dates, source) without a code change.",
          "Separate handling for CGT (individual shares) vs. exit tax (many pooled ETFs/funds) given Irish rules differ materially between the two.",
        ]}
        dataSources={[
          "Revenue.ie published rates and guidance (official, free) — the only acceptable source for a stored TaxRule.",
          "European Central Bank daily reference FX rates for EUR conversion (official, free).",
        ]}
      />
    </div>
  );
}
