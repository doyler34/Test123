import { clsx } from "clsx";
import { AlertTriangle, Info, ShieldAlert } from "lucide-react";

export function DisclaimerBanner({
  children,
  tone = "info",
}: {
  children: React.ReactNode;
  tone?: "info" | "warning" | "risk";
}) {
  const Icon = tone === "risk" ? ShieldAlert : tone === "warning" ? AlertTriangle : Info;
  return (
    <div
      className={clsx(
        "flex items-start gap-2.5 rounded-lg border p-3.5 text-sm leading-snug",
        tone === "risk" && "border-negative/30 bg-negative-muted text-negative",
        tone === "warning" && "border-warning/30 bg-warning-muted text-warning",
        tone === "info" && "border-accent/25 bg-accent-muted text-text-secondary",
      )}
    >
      <Icon className="mt-0.5 h-4 w-4 shrink-0" />
      <div>{children}</div>
    </div>
  );
}
