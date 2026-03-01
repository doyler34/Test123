import { useQuery } from "@tanstack/react-query";
import { routesApi } from "@/api/client";
import { useProfileStore } from "@/stores/profileStore";
import clsx from "clsx";

const RISK_COLORS: Record<string, string> = {
  LOW:     "text-albion-green bg-green-900/30",
  MEDIUM:  "text-albion-yellow bg-yellow-900/30",
  HIGH:    "text-albion-orange bg-orange-900/30",
  EXTREME: "text-albion-red bg-red-900/30",
};

const ZONE_DOT: Record<string, string> = {
  blue:   "bg-blue-400",
  yellow: "bg-yellow-400",
  red:    "bg-red-500",
  black:  "bg-gray-900 border border-gray-500",
  roads:  "bg-purple-400",
};

function fmt(n: number) {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000)     return `${(n / 1_000).toFixed(0)}k`;
  return n.toString();
}

function pct(n: number) { return `${(n * 100).toFixed(1)}%`; }

export default function RouteTable() {
  const profile = useProfileStore((s) => s.profile);
  const capital = profile?.available_silver ?? 500_000;

  const { data, isLoading, error } = useQuery({
    queryKey: ["routes", capital],
    queryFn:  () => routesApi.opportunities({ cargo_value: capital, raw_profit: Math.round(capital * 0.1) }),
    refetchInterval: 60_000,
    enabled: !!profile,
  });

  if (isLoading) return <Skeleton />;
  if (error)     return <ErrorMsg msg={(error as Error).message} />;
  if (!data)     return null;

  return (
    <div className="overflow-x-auto">
      <div className="text-xs text-gray-500 mb-2">
        {data.count} routes • PvP filter: <span className="text-albion-gold">{data.pvp_filter}</span>
      </div>
      <table className="w-full text-sm border-collapse">
        <thead>
          <tr className="text-xs text-gray-400 border-b border-albion-border">
            {["Route", "Zone", "Risk", "Adj. Risk", "Exp. Loss", "RAP", "Score", "Mins"].map(h => (
              <th key={h} className="text-left py-2 px-3 whitespace-nowrap">{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {data.routes.map((r, i) => (
            <tr
              key={`${r.origin}-${r.dest}`}
              className={clsx(
                "border-b border-albion-border/50 hover:bg-albion-panel/50 transition",
                i === 0 && "bg-green-900/10"
              )}
            >
              <td className="py-2 px-3 font-mono whitespace-nowrap">
                <span className="text-albion-gold">{r.origin}</span>
                <span className="text-gray-500 mx-1">→</span>
                <span className="text-white">{r.dest}</span>
              </td>
              <td className="py-2 px-3">
                <span className="flex items-center gap-1">
                  <span className={clsx("w-2 h-2 rounded-full", ZONE_DOT[r.zone_type] ?? "bg-gray-500")} />
                  <span className="text-gray-300 capitalize">{r.zone_type}</span>
                </span>
              </td>
              <td className="py-2 px-3">
                <span className={clsx("text-xs font-bold px-2 py-0.5 rounded", RISK_COLORS[r.risk_label])}>
                  {r.risk_label}
                </span>
              </td>
              <td className="py-2 px-3 font-mono text-albion-orange">{pct(r.adjusted_risk)}</td>
              <td className="py-2 px-3 font-mono text-albion-red">-{fmt(r.expected_loss)}</td>
              <td className={clsx("py-2 px-3 font-mono font-bold", r.risk_adj_profit > 0 ? "text-albion-green" : "text-albion-red")}>
                {r.risk_adj_profit > 0 ? "+" : ""}{fmt(r.risk_adj_profit)}
              </td>
              <td className="py-2 px-3 font-mono text-albion-accent">
                {r.route_score.toLocaleString(undefined, { maximumFractionDigits: 0 })}
              </td>
              <td className="py-2 px-3 text-gray-400">{r.travel_mins}m</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Skeleton() {
  return (
    <div className="space-y-2 animate-pulse">
      {Array.from({ length: 6 }).map((_, i) => (
        <div key={i} className="h-9 bg-albion-border rounded" />
      ))}
    </div>
  );
}

function ErrorMsg({ msg }: { msg: string }) {
  return <div className="text-albion-red text-sm">{msg}</div>;
}
