import { useQuery } from "@tanstack/react-query";
import { marketApi } from "@/api/client";
import clsx from "clsx";

function fmt(n: number) {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(2)}M`;
  if (n >= 1_000)     return `${(n / 1_000).toFixed(0)}k`;
  return n.toString();
}

const STRATEGY_COLORS: Record<string, string> = {
  flip:      "bg-blue-800/50 text-blue-300",
  craft:     "bg-purple-800/50 text-purple-300",
  transport: "bg-orange-800/50 text-orange-300",
};

export default function MarketOpportunities() {
  const { data, isLoading, error } = useQuery({
    queryKey: ["market-opportunities"],
    queryFn:  () => marketApi.opportunities({ limit: 20, min_roi: 0.03 }),
    refetchInterval: 120_000,
  });

  if (isLoading) return <Skeleton />;
  if (error)     return <div className="text-albion-red text-sm">{(error as Error).message}</div>;
  if (!data)     return null;

  const opps = data.opportunities ?? [];

  return (
    <div className="overflow-x-auto">
      <div className="text-xs text-gray-500 mb-2">{data.count} opportunities found</div>
      {opps.length === 0 && (
        <div className="text-gray-500 text-sm py-4 text-center">
          No profitable opportunities detected. Market data loading...
        </div>
      )}
      <table className="w-full text-sm border-collapse">
        <thead>
          <tr className="text-xs text-gray-400 border-b border-albion-border">
            {["Item", "Type", "Buy City", "Sell City", "Spread", "Capital Req", "Profit", "ROI Est.", "Turnover"].map(h => (
              <th key={h} className="text-left py-2 px-3 whitespace-nowrap">{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {opps.map((o: any, i: number) => (
            <tr
              key={i}
              className="border-b border-albion-border/50 hover:bg-albion-panel/50 transition"
            >
              <td className="py-2 px-3 font-mono text-xs text-albion-gold">
                {o.albion_id ?? o.item_name ?? o.strategy}
              </td>
              <td className="py-2 px-3">
                <span className={clsx("text-xs px-2 py-0.5 rounded font-medium", STRATEGY_COLORS[o.strategy] ?? "bg-gray-800 text-gray-300")}>
                  {o.strategy}
                </span>
              </td>
              <td className="py-2 px-3 text-gray-300">{o.buy_city ?? "–"}</td>
              <td className="py-2 px-3 text-gray-300">{o.sell_city ?? "–"}</td>
              <td className="py-2 px-3 font-mono">
                <span className={o.spread_pct > 10 ? "text-albion-green" : "text-albion-yellow"}>
                  {o.spread_pct?.toFixed(1)}%
                </span>
              </td>
              <td className="py-2 px-3 font-mono text-gray-300">{fmt(o.required_capital ?? 0)}</td>
              <td className="py-2 px-3 font-mono font-bold text-albion-green">
                +{fmt(o.raw_profit ?? 0)}
              </td>
              <td className="py-2 px-3 font-mono text-albion-accent">
                {o.risk_adj_roi ? `${(o.risk_adj_roi * 100).toFixed(1)}%` : "–"}
              </td>
              <td className="py-2 px-3 text-gray-400">
                {o.turnover_hours?.toFixed(0)}h
              </td>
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
      {Array.from({ length: 8 }).map((_, i) => (
        <div key={i} className="h-9 bg-albion-border rounded" />
      ))}
    </div>
  );
}
