import { useQuery } from "@tanstack/react-query";
import { routesApi, marketApi } from "@/api/client";
import type { SentimentSummary } from "@/types";

// Zone danger colour scale
function dangerColor(score: number): string {
  if (score < 0.1) return "#22C55E";   // green
  if (score < 0.3) return "#EAB308";   // yellow
  if (score < 0.6) return "#F97316";   // orange
  return "#EF4444";                    // red
}

const CITY_POSITIONS: Record<string, { x: number; y: number }> = {
  "Martlock":      { x: 15,  y: 50 },
  "Fort Sterling": { x: 38,  y: 15 },
  "Bridgewatch":   { x: 72,  y: 15 },
  "Caerleon":      { x: 50,  y: 50 },
  "Thetford":      { x: 72,  y: 80 },
  "Lymhurst":      { x: 38,  y: 80 },
  "Brecilien":     { x: 85,  y: 50 },
};

export default function GankHeatmap() {
  const { data: heatmap, isLoading: hmLoading } = useQuery({
    queryKey: ["heatmap"],
    queryFn:  routesApi.heatmap,
    refetchInterval: 120_000,
  });

  const { data: sentiment, isLoading: sLoading } = useQuery({
    queryKey: ["sentiment"],
    queryFn:  marketApi.sentiment,
    refetchInterval: 300_000,
  });

  const isLoading = hmLoading || sLoading;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* SVG Royal Continent Map */}
        <div className="bg-albion-dark border border-albion-border rounded-lg p-3">
          <div className="text-xs text-gray-400 mb-2 font-medium">ROYAL CONTINENT — GANK RISK</div>
          {isLoading ? (
            <div className="h-64 flex items-center justify-center text-gray-500 text-sm animate-pulse">
              Loading map data...
            </div>
          ) : (
            <svg viewBox="0 0 100 100" className="w-full h-64 rounded">
              {/* Background */}
              <rect width="100" height="100" fill="#0F1117" rx="4" />

              {/* Route lines */}
              {[
                ["Martlock", "Fort Sterling"],
                ["Fort Sterling", "Bridgewatch"],
                ["Bridgewatch", "Thetford"],
                ["Thetford", "Lymhurst"],
                ["Lymhurst", "Martlock"],
                ["Martlock", "Caerleon"],
                ["Fort Sterling", "Caerleon"],
                ["Bridgewatch", "Caerleon"],
                ["Thetford", "Caerleon"],
                ["Lymhurst", "Caerleon"],
              ].map(([a, b]) => {
                const pa = CITY_POSITIONS[a];
                const pb = CITY_POSITIONS[b];
                if (!pa || !pb) return null;
                const isToCarl = a === "Caerleon" || b === "Caerleon";
                return (
                  <line
                    key={`${a}-${b}`}
                    x1={pa.x} y1={pa.y} x2={pb.x} y2={pb.y}
                    stroke={isToCarl ? "#EF444440" : "#2A2F45"}
                    strokeWidth={isToCarl ? 0.8 : 0.5}
                    strokeDasharray={isToCarl ? "2 1" : undefined}
                  />
                );
              })}

              {/* City nodes */}
              {Object.entries(CITY_POSITIONS).map(([city, pos]) => {
                const gankScore = (sentiment as SentimentSummary)?.zone_gank_scores?.[city] ?? 0;
                const color = dangerColor(gankScore);
                const isHome = city === "Caerleon";
                return (
                  <g key={city}>
                    {/* Glow ring for risk */}
                    {gankScore > 0.2 && (
                      <circle cx={pos.x} cy={pos.y} r={6} fill={`${color}20`} />
                    )}
                    <circle
                      cx={pos.x} cy={pos.y} r={isHome ? 3.5 : 2.5}
                      fill={color} stroke="#0F1117" strokeWidth={0.8}
                    />
                    <text
                      x={pos.x} y={pos.y + 6}
                      textAnchor="middle"
                      fontSize="3.5"
                      fill="#9CA3AF"
                    >
                      {city === "Fort Sterling" ? "F.Sterling" : city}
                    </text>
                    {gankScore > 0 && (
                      <text
                        x={pos.x} y={pos.y - 4}
                        textAnchor="middle"
                        fontSize="3"
                        fill={color}
                        fontWeight="bold"
                      >
                        {(gankScore * 100).toFixed(0)}%
                      </text>
                    )}
                  </g>
                );
              })}

              {/* Legend */}
              {[
                { label: "Low",     color: "#22C55E", x: 3, y: 95 },
                { label: "Medium",  color: "#EAB308", x: 22, y: 95 },
                { label: "High",    color: "#F97316", x: 44, y: 95 },
                { label: "Extreme", color: "#EF4444", x: 62, y: 95 },
              ].map(l => (
                <g key={l.label}>
                  <circle cx={l.x} cy={l.y - 0.5} r={1.5} fill={l.color} />
                  <text x={l.x + 3} y={l.y} fontSize="3" fill="#6B7280">{l.label}</text>
                </g>
              ))}
            </svg>
          )}
        </div>

        {/* Zone danger ranking */}
        <div className="bg-albion-dark border border-albion-border rounded-lg p-3">
          <div className="text-xs text-gray-400 mb-2 font-medium">ZONE GANK THREAT RANKING</div>
          {isLoading ? (
            <div className="space-y-2 animate-pulse">
              {Array.from({ length: 7 }).map((_, i) => (
                <div key={i} className="h-8 bg-albion-border rounded" />
              ))}
            </div>
          ) : (
            <div className="space-y-2">
              {sentiment && Object.entries((sentiment as SentimentSummary).zone_gank_scores)
                .sort((a, b) => b[1] - a[1])
                .map(([zone, score]) => (
                  <div key={zone} className="flex items-center gap-2">
                    <span className="text-sm text-gray-300 w-28 truncate">{zone}</span>
                    <div className="flex-1 bg-albion-border rounded-full h-2">
                      <div
                        className="h-2 rounded-full transition-all"
                        style={{
                          width: `${score * 100}%`,
                          background: dangerColor(score),
                        }}
                      />
                    </div>
                    <span
                      className="text-xs font-mono w-10 text-right"
                      style={{ color: dangerColor(score) }}
                    >
                      {(score * 100).toFixed(0)}%
                    </span>
                  </div>
                ))
              }
              <div className="pt-2 text-xs text-gray-500">
                Global sentiment: {
                  sentiment
                    ? <span className={(sentiment as SentimentSummary).global_sentiment >= 1 ? "text-albion-green" : "text-albion-red"}>
                        {((sentiment as SentimentSummary).global_sentiment * 100 - 100).toFixed(1)}% vs neutral
                      </span>
                    : "loading..."
                }
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Recent kills summary */}
      {heatmap && (
        <div className="text-xs text-gray-500">
          Kill data: <span className="text-albion-gold">{heatmap.total}</span> events tracked
        </div>
      )}
    </div>
  );
}
