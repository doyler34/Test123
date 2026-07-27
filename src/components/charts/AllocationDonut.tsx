"use client";

import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer, Legend } from "recharts";
import { formatEUR, formatPercent } from "@/lib/format";
import type { AllocationBucket } from "@/lib/portfolioEngine";

const COLORS = [
  "#4f8ff0",
  "#2ecc71",
  "#e0a53c",
  "#a78bfa",
  "#f0554f",
  "#38bdf8",
  "#f472b6",
  "#94a3b8",
];

export function AllocationDonut({ data }: { data: AllocationBucket[] }) {
  if (data.length === 0) {
    return <p className="py-8 text-center text-sm text-text-muted">No holdings yet.</p>;
  }

  return (
    <ResponsiveContainer width="100%" height={260}>
      <PieChart>
        <Pie
          data={data}
          dataKey="valueEur"
          nameKey="key"
          innerRadius={55}
          outerRadius={95}
          paddingAngle={2}
          strokeWidth={1}
          stroke="var(--bg-surface)"
          isAnimationActive={false}
        >
          {data.map((entry, i) => (
            <Cell key={entry.key} fill={COLORS[i % COLORS.length]} />
          ))}
        </Pie>
        <Tooltip
          contentStyle={{
            background: "var(--bg-elevated)",
            border: "1px solid var(--border-default)",
            borderRadius: 8,
            fontSize: 12,
          }}
          formatter={(value, _name, entry) => [
            `${formatEUR(Number(value))} (${formatPercent((entry.payload as AllocationBucket).weightPct)})`,
            (entry.payload as AllocationBucket).key,
          ]}
        />
        <Legend
          layout="vertical"
          verticalAlign="middle"
          align="right"
          wrapperStyle={{ fontSize: 12, color: "var(--text-secondary)" }}
        />
      </PieChart>
    </ResponsiveContainer>
  );
}
