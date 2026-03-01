import { useState } from "react";
import { useProfileStore } from "@/stores/profileStore";
import ProfileForm from "@/components/ProfileForm";
import RouteTable from "@/components/RouteTable";
import MarketOpportunities from "@/components/MarketOpportunities";
import GrowthChart from "@/components/GrowthChart";
import GankHeatmap from "@/components/GankHeatmap";
import PatchPanel from "@/components/PatchPanel";
import CraftingExplorer from "@/components/CraftingExplorer";
import Navbar from "@/components/Navbar";
import { useQuery } from "@tanstack/react-query";
import { marketApi } from "@/api/client";

function Section({ title, subtitle, children }: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="bg-albion-panel border border-albion-border rounded-xl p-4 space-y-3">
      <div>
        <h2 className="text-sm font-bold text-white tracking-wide">{title}</h2>
        {subtitle && <p className="text-xs text-gray-500 mt-0.5">{subtitle}</p>}
      </div>
      {children}
    </div>
  );
}

function StatCard({
  label, value, sub, color = "text-white",
}: {
  label: string; value: string; sub?: string; color?: string;
}) {
  return (
    <div className="bg-albion-dark border border-albion-border rounded-lg p-3">
      <div className="text-xs text-gray-400">{label}</div>
      <div className={`font-mono font-bold text-xl mt-0.5 ${color}`}>{value}</div>
      {sub && <div className="text-xs text-gray-500 mt-0.5">{sub}</div>}
    </div>
  );
}

function fmt(n: number) {
  if (n >= 1_000_000_000) return `${(n / 1_000_000_000).toFixed(2)}B`;
  if (n >= 1_000_000)     return `${(n / 1_000_000).toFixed(2)}M`;
  if (n >= 1_000)         return `${(n / 1_000).toFixed(0)}k`;
  return n.toString();
}

function OverviewTab() {
  const profile = useProfileStore((s) => s.profile);
  const [showEdit, setShowEdit] = useState(false);

  const { data: sentiment } = useQuery({
    queryKey: ["sentiment"],
    queryFn:  marketApi.sentiment,
    refetchInterval: 300_000,
    enabled: !!profile,
  });

  if (!profile) return null;

  const silver = profile.available_silver;
  const stage  = silver < 1_000_000 ? "Starter" : silver < 20_000_000 ? "Mid" : "Endgame";
  const nextThreshold = silver < 1_000_000 ? 1_000_000 : silver < 20_000_000 ? 20_000_000 : null;
  const nextPct = nextThreshold ? Math.min((silver / nextThreshold) * 100, 100) : 100;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <StatCard
          label="Available Silver"
          value={fmt(silver)}
          sub={`${stage} tier`}
          color={silver < 1_000_000 ? "text-blue-400" : silver < 20_000_000 ? "text-albion-gold" : "text-albion-green"}
        />
        <StatCard
          label="Gear / Mount"
          value={`T${profile.gear_tier} / T${profile.mount_tier}`}
          sub={profile.playstyle}
          color="text-albion-silver"
        />
        <StatCard
          label="Home City"
          value={profile.home_city}
          sub={profile.pvp_tolerance.replace(/_/g, " ")}
          color="text-albion-gold"
        />
        <StatCard
          label="Market Sentiment"
          value={sentiment ? `${((sentiment.global_sentiment - 1) * 100).toFixed(1)}%` : "–"}
          sub={`${sentiment?.post_count ?? 0} posts analysed`}
          color={sentiment && sentiment.global_sentiment >= 1 ? "text-albion-green" : "text-albion-red"}
        />
      </div>

      {/* Progress to next stage */}
      {nextThreshold && (
        <div className="bg-albion-dark border border-albion-border rounded-lg p-3">
          <div className="flex items-center justify-between text-xs mb-2">
            <span className="text-gray-400">Progress to next stage</span>
            <span className="font-mono text-albion-gold">{fmt(silver)} / {fmt(nextThreshold)}</span>
          </div>
          <div className="h-2 bg-albion-border rounded-full">
            <div
              className="h-2 rounded-full bg-gradient-to-r from-blue-500 to-albion-gold transition-all"
              style={{ width: `${nextPct}%` }}
            />
          </div>
          <div className="text-xs text-gray-500 mt-1">{nextPct.toFixed(1)}% to {stage === "Starter" ? "Mid-Tier" : "Endgame"}</div>
        </div>
      )}

      {/* Edit profile */}
      <div>
        <button
          onClick={() => setShowEdit(!showEdit)}
          className="text-xs text-albion-accent hover:underline"
        >
          {showEdit ? "Hide profile editor" : "Edit profile"}
        </button>
        {showEdit && (
          <div className="mt-3 bg-albion-dark border border-albion-border rounded-lg p-4">
            <ProfileForm onComplete={() => setShowEdit(false)} />
          </div>
        )}
      </div>
    </div>
  );
}

export default function Dashboard() {
  const profile   = useProfileStore((s) => s.profile);
  const [tab, setTab] = useState("overview");
  const [onboarded, setOnboarded] = useState(!!profile);

  if (!onboarded) {
    return (
      <div className="min-h-screen bg-albion-dark flex items-center justify-center p-4">
        <div className="w-full max-w-2xl bg-albion-panel border border-albion-border rounded-2xl p-8 space-y-6">
          <div>
            <h1 className="text-2xl font-bold text-white">Albion Economic Engine</h1>
            <p className="text-sm text-gray-400 mt-1">
              Quantitative market intelligence — configure your profile to start.
            </p>
          </div>
          <ProfileForm onComplete={() => setOnboarded(true)} />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-albion-dark">
      <Navbar activeTab={tab} setActiveTab={setTab} />

      <main className="max-w-7xl mx-auto px-4 py-6 space-y-4">
        {tab === "overview" && (
          <>
            <Section
              title="Profile Overview"
              subtitle="Your capital stage, city, and market conditions at a glance"
            >
              <OverviewTab />
            </Section>
            <Section
              title="Top Route Opportunities"
              subtitle="Risk-adjusted routes ranked by RouteScore = (RAP / time) × liquidity"
            >
              <RouteTable />
            </Section>
          </>
        )}

        {tab === "routes" && (
          <Section
            title="Risk-Adjusted Route Suggestions"
            subtitle="All city-to-city routes filtered by PvP tolerance, ranked by RouteScore"
          >
            <RouteTable />
          </Section>
        )}

        {tab === "market" && (
          <Section
            title="Market Opportunities"
            subtitle="Live flip + transport opportunities across all royal cities"
          >
            <MarketOpportunities />
          </Section>
        )}

        {tab === "crafting" && (
          <Section
            title="Crafting Chain Explorer"
            subtitle="Full ingredient trees, city return bonuses, net profit per recipe"
          >
            <CraftingExplorer />
          </Section>
        )}

        {tab === "heatmap" && (
          <Section
            title="Gank Heat Map"
            subtitle="Zone danger scores from Reddit sentiment + killboard activity"
          >
            <GankHeatmap />
          </Section>
        )}

        {tab === "patches" && (
          <Section
            title="Patch Impact Panel"
            subtitle="Parsed patch notes with PatchImpactWeight multipliers applied to forecasts"
          >
            <PatchPanel />
          </Section>
        )}

        {tab === "simulation" && (
          <Section
            title="Silver Growth Simulation"
            subtitle="Compound growth model: Capital_next = Capital × (1 + ROI − LossProb)"
          >
            <GrowthChart />
          </Section>
        )}
      </main>
    </div>
  );
}
