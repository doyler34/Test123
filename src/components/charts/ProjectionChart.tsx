"use client";

import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";
import type { MonthlyPoint } from "@/lib/goalEngine";
import { formatEUR, formatMonthYear } from "@/lib/format";

export function ProjectionChart({ points }: { points: MonthlyPoint[] }) {
  const data = points.map((p) => ({
    ...p,
    label: formatMonthYear(`${p.date}-01`),
  }));

  return (
    <ResponsiveContainer width="100%" height={320}>
      <AreaChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
        <defs>
          <linearGradient id="contribGradient" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--accent)" stopOpacity={0.55} />
            <stop offset="100%" stopColor="var(--accent)" stopOpacity={0.05} />
          </linearGradient>
          <linearGradient id="growthGradient" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--positive)" stopOpacity={0.5} />
            <stop offset="100%" stopColor="var(--positive)" stopOpacity={0.05} />
          </linearGradient>
        </defs>
        <CartesianGrid stroke="var(--border-subtle)" vertical={false} />
        <XAxis
          dataKey="label"
          tick={{ fill: "var(--text-muted)", fontSize: 11 }}
          interval={Math.max(0, Math.floor(data.length / 8))}
          axisLine={{ stroke: "var(--border-subtle)" }}
          tickLine={false}
        />
        <YAxis
          tick={{ fill: "var(--text-muted)", fontSize: 11 }}
          tickFormatter={(v) => formatEUR(v, { maximumFractionDigits: 0 })}
          axisLine={false}
          tickLine={false}
          width={70}
        />
        <Tooltip
          contentStyle={{
            background: "var(--bg-elevated)",
            border: "1px solid var(--border-default)",
            borderRadius: 8,
            fontSize: 12,
          }}
          labelStyle={{ color: "var(--text-primary)" }}
          formatter={(value, name) => [formatEUR(Number(value)), name]}
        />
        <Legend wrapperStyle={{ fontSize: 12, color: "var(--text-secondary)" }} />
        <Area
          type="monotone"
          dataKey="contributions"
          name="Personal contributions"
          stackId="1"
          stroke="var(--accent)"
          fill="url(#contribGradient)"
        />
        <Area
          type="monotone"
          dataKey="growth"
          name="Estimated investment growth"
          stackId="1"
          stroke="var(--positive)"
          fill="url(#growthGradient)"
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}
