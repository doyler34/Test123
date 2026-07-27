"use client";

import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from "recharts";
import { formatMonthYear } from "@/lib/format";

export type BenchmarkChartSeries = { symbol: string; name: string; points: { date: string; indexValueEur: number }[] };

const COLORS: Record<string, string> = {
  SP500: "#4f8ff0",
  MSCI_WORLD: "#2ecc71",
  NASDAQ100: "#a78bfa",
  STOXX600: "#e0a53c",
};

export function BenchmarkChart({ series }: { series: BenchmarkChartSeries[] }) {
  if (series.length === 0 || series[0].points.length === 0) return null;

  // Rebase every series to 100 at the first point so they're comparable regardless of scale.
  const data = series[0].points.map((_, i) => {
    const row: Record<string, string | number> = { label: formatMonthYear(series[0].points[i].date) };
    for (const s of series) {
      const base = s.points[0]?.indexValueEur || 1;
      row[s.symbol] = Math.round((s.points[i].indexValueEur / base) * 1000) / 10;
    }
    return row;
  });

  return (
    <ResponsiveContainer width="100%" height={300}>
      <LineChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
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
          tickFormatter={(v) => `${v}`}
          axisLine={false}
          tickLine={false}
          width={44}
        />
        <Tooltip
          contentStyle={{
            background: "var(--bg-elevated)",
            border: "1px solid var(--border-default)",
            borderRadius: 8,
            fontSize: 12,
          }}
          formatter={(value, name) => [`${value} (rebased, start=100)`, name]}
        />
        <Legend wrapperStyle={{ fontSize: 12, color: "var(--text-secondary)" }} />
        {series.map((s) => (
          <Line
            key={s.symbol}
            type="monotone"
            dataKey={s.symbol}
            name={s.name}
            stroke={COLORS[s.symbol] ?? "#4f8ff0"}
            strokeWidth={2}
            dot={false}
          />
        ))}
      </LineChart>
    </ResponsiveContainer>
  );
}
