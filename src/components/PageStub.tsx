import type { LucideIcon } from "lucide-react";
import { Card } from "./ui/Card";
import { Badge } from "./ui/Badge";

export function PageStub({
  icon: Icon,
  title,
  phase,
  summary,
  planned,
  dataSources,
}: {
  icon: LucideIcon;
  title: string;
  phase: 2 | 3 | 4;
  summary: string;
  planned: string[];
  dataSources: string[];
}) {
  return (
    <div className="mx-auto flex max-w-2xl flex-col items-start gap-6 py-10">
      <div className="flex items-center gap-3">
        <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-accent-muted text-accent">
          <Icon className="h-5 w-5" />
        </div>
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-lg font-semibold text-text-primary">{title}</h1>
            <Badge tone="accent">Phase {phase}</Badge>
          </div>
          <p className="text-sm text-text-muted">Not built yet — planning shown below.</p>
        </div>
      </div>

      <p className="text-sm leading-relaxed text-text-secondary">{summary}</p>

      <Card className="w-full">
        <h2 className="mb-3 text-sm font-semibold text-text-primary">Planned functionality</h2>
        <ul className="space-y-1.5 text-sm text-text-secondary">
          {planned.map((p) => (
            <li key={p} className="flex gap-2">
              <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-text-muted" />
              {p}
            </li>
          ))}
        </ul>
      </Card>

      <Card className="w-full">
        <h2 className="mb-3 text-sm font-semibold text-text-primary">Planned data sources</h2>
        <ul className="space-y-1.5 text-sm text-text-secondary">
          {dataSources.map((d) => (
            <li key={d} className="flex gap-2">
              <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-text-muted" />
              {d}
            </li>
          ))}
        </ul>
        <p className="mt-3 text-xs text-text-muted">
          No API keys are configured for this yet — see ARCHITECTURE.md §3 &amp; §10.
        </p>
      </Card>
    </div>
  );
}
