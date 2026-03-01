import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { simulationApi } from "@/api/client";
import { useProfileStore } from "@/stores/profileStore";
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid,
  Tooltip, ReferenceLine, ResponsiveContainer, Legend,
} from "recharts";
import toast from "react-hot-toast";
import type { SimulationResult } from "@/types";

const STAGE_COLORS: Record<string, string> = {
  starter: "#4F6EF7",
  mid:     "#EAB308",
  endgame: "#22C55E",
};

function fmt(n: number) {
  if (n >= 1_000_000_000) return `${(n / 1_000_000_000).toFixed(2)}B`;
  if (n >= 1_000_000)     return `${(n / 1_000_000).toFixed(2)}M`;
  if (n >= 1_000)         return `${(n / 1_000).toFixed(0)}k`;
  return n.toString();
}

export default function GrowthChart() {
  const profile = useProfileStore((s) => s.profile);

  const [days,    setDays]    = useState(90);
  const [roi,     setRoi]     = useState(0.05);
  const [loss,    setLoss]    = useState(0.02);
  const [flip,    setFlip]    = useState(0.4);
  const [craft,   setCraft]   = useState(0.3);
  const [result,  setResult]  = useState<SimulationResult | null>(null);

  const transport = Math.max(0, 1 - flip - craft);

  const mutation = useMutation({
    mutationFn: simulationApi.run,
    onSuccess: (data) => setResult(data),
    onError: (e: Error) => toast.error(e.message),
  });

  const run = () => {
    mutation.mutate({
      initial_capital:  profile?.available_silver ?? 500_000,
      simulation_days:  days,
      daily_roi_pct:    roi,
      loss_probability: loss,
      strategy_mix:     { flip, craft, transport },
    });
  };

  const chartData = result?.days.map(d => ({
    day:   d.day,
    capital: d.capital,
    stage: d.stage,
    cumRoi: d.cumulative_roi,
  }));

  return (
    <div className="space-y-4">
      {/* Controls */}
      <div className="grid grid-cols-2 md:grid-cols-3 gap-4 text-sm">
        <div>
          <label className="text-xs text-gray-400 block mb-1">Days: {days}</label>
          <input type="range" min={7} max={365} value={days}
            onChange={e => setDays(Number(e.target.value))}
            className="w-full accent-albion-accent" />
        </div>
        <div>
          <label className="text-xs text-gray-400 block mb-1">Daily ROI: {(roi * 100).toFixed(1)}%</label>
          <input type="range" min={1} max={20} value={roi * 100}
            onChange={e => setRoi(Number(e.target.value) / 100)}
            className="w-full accent-albion-green" />
        </div>
        <div>
          <label className="text-xs text-gray-400 block mb-1">Loss Prob: {(loss * 100).toFixed(1)}%</label>
          <input type="range" min={0} max={20} value={loss * 100}
            onChange={e => setLoss(Number(e.target.value) / 100)}
            className="w-full accent-albion-red" />
        </div>
        <div>
          <label className="text-xs text-gray-400 block mb-1">Flip: {(flip * 100).toFixed(0)}%</label>
          <input type="range" min={0} max={100} value={flip * 100}
            onChange={e => setFlip(Number(e.target.value) / 100)}
            className="w-full accent-blue-500" />
        </div>
        <div>
          <label className="text-xs text-gray-400 block mb-1">Craft: {(craft * 100).toFixed(0)}%</label>
          <input type="range" min={0} max={100} value={craft * 100}
            onChange={e => setCraft(Number(e.target.value) / 100)}
            className="w-full accent-purple-500" />
        </div>
        <div>
          <label className="text-xs text-gray-400 block mb-1">Transport: {(transport * 100).toFixed(0)}%</label>
          <div className="font-mono text-orange-400">{(transport * 100).toFixed(0)}% (auto)</div>
        </div>
      </div>

      <button
        onClick={run}
        disabled={mutation.isPending}
        className="bg-albion-accent hover:bg-blue-600 disabled:opacity-50 text-white px-6 py-2 rounded font-semibold text-sm transition"
      >
        {mutation.isPending ? "Simulating..." : "Run Simulation"}
      </button>

      {/* Chart */}
      {result && chartData && (
        <>
          {/* Summary cards */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {[
              { label: "Final Capital",     val: fmt(result.final_capital),       col: "text-albion-green" },
              { label: "Total ROI",         val: `${result.total_roi_pct.toFixed(1)}%`, col: "text-albion-gold" },
              { label: "Compound Eff.",     val: `${result.compounding_eff_pct.toFixed(1)}%`, col: "text-albion-accent" },
              { label: "Best Phase",        val: result.best_scaling_phase,        col: "text-purple-400" },
            ].map(c => (
              <div key={c.label} className="bg-albion-panel border border-albion-border rounded p-3">
                <div className="text-xs text-gray-400">{c.label}</div>
                <div className={`font-mono font-bold text-lg ${c.col}`}>{c.val}</div>
              </div>
            ))}
          </div>

          {/* Stage transitions */}
          {result.stage_transitions.length > 0 && (
            <div className="flex gap-3 flex-wrap text-xs">
              {result.stage_transitions.map((t, i) => (
                <span key={i} className="bg-albion-panel border border-albion-border px-2 py-1 rounded font-mono">
                  Day {t.day}: {t.from_stage} → <span className="text-albion-gold">{t.to_stage}</span> @ {fmt(t.capital)}
                </span>
              ))}
            </div>
          )}

          <ResponsiveContainer width="100%" height={320}>
            <AreaChart data={chartData} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="capGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%"  stopColor="#4F6EF7" stopOpacity={0.4} />
                  <stop offset="95%" stopColor="#4F6EF7" stopOpacity={0}   />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#2A2F45" />
              <XAxis dataKey="day" stroke="#6B7280" tick={{ fontSize: 11 }}
                label={{ value: "Day", position: "insideBottom", offset: -2, fill: "#6B7280", fontSize: 11 }} />
              <YAxis stroke="#6B7280" tick={{ fontSize: 11 }} tickFormatter={fmt} width={60} />
              <Tooltip
                contentStyle={{ background: "#1A1E2E", border: "1px solid #2A2F45", borderRadius: 6 }}
                formatter={(val: number, name: string) => [
                  name === "capital" ? fmt(val) : `${val.toFixed(2)}%`,
                  name === "capital" ? "Capital" : "Cumulative ROI",
                ]}
              />
              {/* Reference lines at thresholds */}
              <ReferenceLine y={1_000_000}  stroke="#4F6EF7" strokeDasharray="4 2" label={{ value: "1M", fill: "#4F6EF7", fontSize: 10 }} />
              <ReferenceLine y={20_000_000} stroke="#EAB308" strokeDasharray="4 2" label={{ value: "20M", fill: "#EAB308", fontSize: 10 }} />
              <Area
                type="monotone" dataKey="capital"
                stroke="#4F6EF7" fill="url(#capGrad)"
                strokeWidth={2} dot={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        </>
      )}

      {!result && (
        <div className="h-48 flex items-center justify-center text-gray-500 text-sm border border-dashed border-albion-border rounded">
          Configure parameters and click Run Simulation
        </div>
      )}
    </div>
  );
}
