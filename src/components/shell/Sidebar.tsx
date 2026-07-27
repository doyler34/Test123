"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { NAV_ITEMS } from "@/lib/nav";
import { LineChart } from "lucide-react";

export default function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="hidden w-60 shrink-0 flex-col border-r border-border-subtle bg-bg-surface lg:flex">
      <div className="flex h-16 items-center gap-2 border-b border-border-subtle px-5">
        <LineChart className="h-5 w-5 text-accent" />
        <span className="text-sm font-semibold tracking-tight text-text-primary">
          Research Terminal
        </span>
      </div>
      <nav className="flex-1 space-y-0.5 overflow-y-auto px-3 py-4">
        {NAV_ITEMS.map((item) => {
          const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex items-center justify-between rounded-md px-3 py-2 text-sm transition-colors ${
                active
                  ? "bg-accent-muted text-accent"
                  : "text-text-secondary hover:bg-bg-hover hover:text-text-primary"
              }`}
            >
              <span className="flex items-center gap-2.5">
                <Icon className="h-4 w-4" strokeWidth={2} />
                {item.label}
              </span>
              {item.phase > 1 && (
                <span className="rounded border border-border-default px-1.5 py-0.5 text-[10px] font-medium text-text-muted">
                  P{item.phase}
                </span>
              )}
            </Link>
          );
        })}
      </nav>
      <div className="border-t border-border-subtle px-4 py-3 text-[11px] leading-snug text-text-muted">
        Research &amp; planning tool only. Not investment advice. No guaranteed
        returns. No automated trading.
      </div>
    </aside>
  );
}
