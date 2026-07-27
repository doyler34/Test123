import { clsx } from "clsx";
import InfoTooltip from "./InfoTooltip";

export function StatTile({
  label,
  value,
  tone = "neutral",
  hint,
  tooltip,
}: {
  label: string;
  value: string;
  tone?: "positive" | "negative" | "neutral" | "accent" | "warning";
  hint?: string;
  tooltip?: string;
}) {
  const toneClass = {
    positive: "text-positive",
    negative: "text-negative",
    neutral: "text-text-primary",
    accent: "text-accent",
    warning: "text-warning",
  }[tone];

  return (
    <div className="rounded-lg border border-border-subtle bg-bg-surface p-4">
      <div className="flex items-center gap-1 text-xs font-medium text-text-muted">
        {label}
        {tooltip && <InfoTooltip text={tooltip} />}
      </div>
      <div className={clsx("numeric mt-1.5 text-xl font-semibold", toneClass)}>{value}</div>
      {hint && <div className="mt-1 text-xs text-text-muted">{hint}</div>}
    </div>
  );
}
