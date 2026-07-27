"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { NAV_ITEMS } from "@/lib/nav";
import { Menu, X } from "lucide-react";

const PRIMARY_HREFS = ["/", "/goal", "/portfolio", "/watchlist"];

export default function MobileNav() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  const primary = NAV_ITEMS.filter((i) => PRIMARY_HREFS.includes(i.href));
  const rest = NAV_ITEMS.filter((i) => !PRIMARY_HREFS.includes(i.href));

  return (
    <>
      {open && (
        <div className="fixed inset-0 z-40 flex flex-col justify-end lg:hidden">
          <button
            aria-label="Close menu"
            className="absolute inset-0 bg-black/60"
            onClick={() => setOpen(false)}
          />
          <div className="relative z-50 max-h-[70vh] overflow-y-auto rounded-t-xl border-t border-border-subtle bg-bg-surface p-4 pb-8">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-sm font-semibold text-text-primary">More pages</span>
              <button onClick={() => setOpen(false)} aria-label="Close">
                <X className="h-5 w-5 text-text-muted" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {rest.map((item) => {
                const Icon = item.icon;
                const active = pathname.startsWith(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setOpen(false)}
                    className={`flex items-center gap-2 rounded-md border px-3 py-2.5 text-sm ${
                      active
                        ? "border-accent/40 bg-accent-muted text-accent"
                        : "border-border-subtle text-text-secondary"
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    {item.label}
                  </Link>
                );
              })}
            </div>
          </div>
        </div>
      )}

      <nav className="fixed inset-x-0 bottom-0 z-30 flex h-16 items-stretch border-t border-border-subtle bg-bg-surface lg:hidden">
        {primary.map((item) => {
          const Icon = item.icon;
          const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex flex-1 flex-col items-center justify-center gap-0.5 text-[11px] ${
                active ? "text-accent" : "text-text-muted"
              }`}
            >
              <Icon className="h-5 w-5" />
              {item.label.split(" ")[0]}
            </Link>
          );
        })}
        <button
          onClick={() => setOpen(true)}
          className="flex flex-1 flex-col items-center justify-center gap-0.5 text-[11px] text-text-muted"
        >
          <Menu className="h-5 w-5" />
          More
        </button>
      </nav>
    </>
  );
}
