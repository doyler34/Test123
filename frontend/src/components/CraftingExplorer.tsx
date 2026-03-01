import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { craftingApi } from "@/api/client";
import clsx from "clsx";

const CITIES = [
  "Caerleon", "Martlock", "Fort Sterling",
  "Lymhurst", "Bridgewatch", "Thetford",
];

const TOP_ITEMS = [
  "T4_PLANKS", "T5_PLANKS", "T6_PLANKS",
  "T4_METALBAR", "T5_METALBAR", "T6_METALBAR",
  "T4_CLOTH", "T5_CLOTH",
  "T4_LEATHER", "T5_LEATHER",
];

function fmt(n: number) {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(2)}M`;
  if (n >= 1_000)     return `${(n / 1_000).toFixed(0)}k`;
  return n.toString();
}

function IngredientTree({ node, depth = 0 }: { node: any; depth?: number }) {
  if (!node) return null;
  const pad = depth * 16;
  return (
    <div style={{ paddingLeft: pad }} className="text-xs">
      <div className="flex items-center gap-2 py-0.5">
        {depth > 0 && <span className="text-gray-600">└</span>}
        <span className={clsx("font-mono", node.is_leaf ? "text-gray-400" : "text-albion-gold")}>
          {node.albion_id}
        </span>
        {node.is_leaf && node.market_price > 0 && (
          <span className="text-albion-silver">{fmt(node.market_price)}/ea</span>
        )}
        {!node.is_leaf && node.effective_cost != null && (
          <span className="text-albion-green">cost: {fmt(node.effective_cost)}</span>
        )}
        {!node.is_leaf && node.silver_cost > 0 && (
          <span className="text-gray-500">+{fmt(node.silver_cost)} fee</span>
        )}
      </div>
      {node.ingredients?.map((ing: any, i: number) => (
        <div key={i}>
          <div className="flex items-center gap-2 py-0.5" style={{ paddingLeft: pad + 16 }}>
            <span className="text-gray-600">├</span>
            <span className="font-mono text-gray-300">{ing.albion_id}</span>
            <span className="text-gray-500">×{ing.quantity}</span>
            <span className="text-albion-silver">{fmt(ing.total_cost)}</span>
            {ing.returnable && (
              <span className="text-blue-400 text-xs">[returnable]</span>
            )}
          </div>
          {ing.subtree && !ing.subtree.is_leaf && (
            <IngredientTree node={ing.subtree} depth={depth + 2} />
          )}
        </div>
      ))}
    </div>
  );
}

export default function CraftingExplorer() {
  const [selectedItem, setSelectedItem] = useState("T5_PLANKS");
  const [craftCity, setCraftCity] = useState("Martlock");

  const { data, isLoading, error } = useQuery({
    queryKey: ["craft-chain", selectedItem, craftCity],
    queryFn:  () => craftingApi.chain(selectedItem, craftCity),
    enabled: !!selectedItem,
  });

  const { data: bestData, isLoading: bestLoading } = useQuery({
    queryKey: ["craft-best"],
    queryFn:  () => craftingApi.best(10),
    refetchInterval: 300_000,
  });

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      {/* Item selector */}
      <div className="space-y-3">
        <div className="flex gap-2">
          <select
            value={selectedItem}
            onChange={e => setSelectedItem(e.target.value)}
            className="flex-1 bg-albion-dark border border-albion-border rounded px-3 py-2 text-sm focus:border-albion-accent focus:outline-none"
          >
            {TOP_ITEMS.map(id => <option key={id}>{id}</option>)}
          </select>
          <select
            value={craftCity}
            onChange={e => setCraftCity(e.target.value)}
            className="bg-albion-dark border border-albion-border rounded px-3 py-2 text-sm focus:border-albion-accent focus:outline-none"
          >
            {CITIES.map(c => <option key={c}>{c}</option>)}
          </select>
        </div>

        {isLoading && (
          <div className="animate-pulse space-y-2">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="h-6 bg-albion-border rounded" />
            ))}
          </div>
        )}

        {error && <div className="text-albion-red text-sm">{(error as Error).message}</div>}

        {data && (
          <div className="space-y-3">
            {/* City profit comparison */}
            <div>
              <div className="text-xs text-gray-400 mb-1 font-medium">CITY PROFIT RANKING</div>
              <div className="space-y-1">
                {(data.city_profits ?? []).map((cp: any) => (
                  <div key={cp.city} className="flex items-center gap-2 text-xs">
                    <span className="w-24 text-gray-300 truncate">{cp.city}</span>
                    <div className="flex-1 bg-albion-border rounded-full h-1.5">
                      <div
                        className="h-1.5 rounded-full bg-albion-green"
                        style={{ width: `${Math.min(cp.roi_pct, 100)}%` }}
                      />
                    </div>
                    <span className="font-mono text-albion-green w-14 text-right">
                      {cp.roi_pct.toFixed(1)}%
                    </span>
                    <span className="font-mono text-gray-400 w-14 text-right">
                      +{fmt(cp.profit)}
                    </span>
                  </div>
                ))}
                {data.city_profits?.length === 0 && (
                  <div className="text-gray-500 text-xs">No profitable city found — market data unavailable</div>
                )}
              </div>
            </div>

            {/* Ingredient tree */}
            <div>
              <div className="text-xs text-gray-400 mb-1 font-medium">INGREDIENT TREE @ {craftCity}</div>
              <div className="bg-albion-dark border border-albion-border rounded p-3 overflow-x-auto">
                <IngredientTree node={data.ingredient_tree} />
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Best crafting opportunities */}
      <div>
        <div className="text-xs text-gray-400 mb-2 font-medium">TOP CRAFTING OPPORTUNITIES</div>
        {bestLoading && (
          <div className="animate-pulse space-y-2">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="h-8 bg-albion-border rounded" />
            ))}
          </div>
        )}
        {bestData && (
          <div className="space-y-1">
            {(bestData.opportunities ?? []).map((opp: any, i: number) => (
              <div
                key={i}
                className={clsx(
                  "flex items-center gap-3 text-xs py-2 px-3 rounded cursor-pointer hover:bg-albion-border/50",
                  selectedItem === opp.item_id && "bg-blue-900/20 border border-blue-800/40"
                )}
                onClick={() => { setSelectedItem(opp.item_id); setCraftCity(opp.craft_city); }}
              >
                <span className="font-mono text-albion-gold w-24 truncate">{opp.item_id}</span>
                <span className="text-gray-400 w-20 truncate">{opp.craft_city}</span>
                <span className="text-albion-green font-mono w-14 text-right">+{fmt(opp.profit)}</span>
                <span className={clsx(
                  "font-mono w-14 text-right",
                  opp.roi_pct > 10 ? "text-albion-green" : opp.roi_pct > 5 ? "text-albion-yellow" : "text-gray-400"
                )}>
                  {opp.roi_pct.toFixed(1)}%
                </span>
                <span className="text-blue-400 text-xs ml-auto">
                  {(opp.return_rate * 100).toFixed(0)}% return
                </span>
              </div>
            ))}
            {bestData.opportunities?.length === 0 && (
              <div className="text-gray-500 text-xs text-center py-4">
                No profitable recipes found — market data loading
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
