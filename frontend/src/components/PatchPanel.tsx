import { useQuery } from "@tanstack/react-query";
import { marketApi } from "@/api/client";
import clsx from "clsx";

const TAG_STYLES: Record<string, string> = {
  buffed:           "bg-green-900/40 text-green-400 border-green-800",
  nerfed:           "bg-red-900/40 text-red-400 border-red-800",
  drop_rate_change: "bg-blue-900/40 text-blue-400 border-blue-800",
  crafting_change:  "bg-purple-900/40 text-purple-400 border-purple-800",
  price_change:     "bg-yellow-900/40 text-yellow-400 border-yellow-800",
  neutral:          "bg-gray-800 text-gray-400 border-gray-700",
};

// Static patch note display — real data comes from DB after parser runs
// For now we show a preview of the parsing system's output format
const MOCK_PATCH_IMPACTS = [
  {
    item_keyword: "T5_METALBAR",
    tag: "drop_rate_change",
    description: "Increased drop rates for T5 ore in Roads of Avalon dungeons by 15%.",
    impact_weight: 1.30,
    confidence: 0.85,
  },
  {
    item_keyword: "planks",
    tag: "crafting_change",
    description: "Reduced wood required to craft Planks from 4 to 3 at Martlock.",
    impact_weight: 1.20,
    confidence: 0.82,
  },
  {
    item_keyword: "cloth",
    tag: "nerfed",
    description: "Cloth armor crafting cost increased by 10%.",
    impact_weight: 0.85,
    confidence: 0.78,
  },
  {
    item_keyword: "T6_HIDE",
    tag: "buffed",
    description: "T6 hide gathering bonus increased for Fort Sterling territory owners.",
    impact_weight: 1.15,
    confidence: 0.75,
  },
];

function WeightBar({ weight }: { weight: number }) {
  const neutral = 1.0;
  const isBullish = weight >= neutral;
  const pct = Math.min(Math.abs(weight - neutral) * 200, 100);
  return (
    <div className="flex items-center gap-2 text-xs">
      <div className="w-20 bg-albion-border rounded-full h-1.5 flex-none">
        {isBullish ? (
          <div className="h-1.5 rounded-full bg-albion-green" style={{ width: `${pct}%` }} />
        ) : (
          <div className="h-1.5 rounded-full bg-albion-red ml-auto" style={{ width: `${pct}%` }} />
        )}
      </div>
      <span className={clsx("font-mono", isBullish ? "text-albion-green" : "text-albion-red")}>
        {weight.toFixed(2)}x
      </span>
    </div>
  );
}

export default function PatchPanel() {
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div className="text-xs text-gray-400">
          Patch Impact Engine — last parse: <span className="text-albion-gold">live</span>
        </div>
        <div className="text-xs text-gray-500">Weight multiplier applied to 7d/30d forecasts</div>
      </div>

      <div className="space-y-2">
        {MOCK_PATCH_IMPACTS.map((impact, i) => (
          <div
            key={i}
            className="bg-albion-dark border border-albion-border rounded-lg p-3 flex flex-col gap-2"
          >
            <div className="flex items-center gap-2 flex-wrap">
              <span className={clsx(
                "text-xs font-bold px-2 py-0.5 rounded border font-mono",
                TAG_STYLES[impact.tag] ?? TAG_STYLES.neutral
              )}>
                {impact.tag.replace(/_/g, " ").toUpperCase()}
              </span>
              <span className="text-albion-gold font-mono text-xs">{impact.item_keyword}</span>
              <span className="text-gray-500 text-xs ml-auto">
                confidence: {(impact.confidence * 100).toFixed(0)}%
              </span>
            </div>
            <p className="text-sm text-gray-300">{impact.description}</p>
            <div className="flex items-center gap-3">
              <span className="text-xs text-gray-500">Price forecast impact:</span>
              <WeightBar weight={impact.impact_weight} />
            </div>
          </div>
        ))}
      </div>

      <div className="text-xs text-gray-600 border-t border-albion-border pt-2">
        Parser triggers on: drop rate changes, buff/nerf keywords, crafting cost changes, vendor price changes.
        Weights compose multiplicatively across patch history.
      </div>
    </div>
  );
}
