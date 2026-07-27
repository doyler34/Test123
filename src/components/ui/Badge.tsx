import { clsx } from "clsx";

export function Badge({
  children,
  tone = "neutral",
  className,
}: {
  children: React.ReactNode;
  tone?: "positive" | "negative" | "neutral" | "accent" | "warning";
  className?: string;
}) {
  const toneClass = {
    positive: "border-positive/30 bg-positive-muted text-positive",
    negative: "border-negative/30 bg-negative-muted text-negative",
    neutral: "border-border-default bg-bg-inset text-text-secondary",
    accent: "border-accent/30 bg-accent-muted text-accent",
    warning: "border-warning/30 bg-warning-muted text-warning",
  }[tone];

  return (
    <span
      className={clsx(
        "inline-flex items-center rounded border px-1.5 py-0.5 text-[11px] font-medium",
        toneClass,
        className,
      )}
    >
      {children}
    </span>
  );
}
