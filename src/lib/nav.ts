import type { LucideIcon } from "lucide-react";
import {
  LayoutDashboard,
  Target,
  Briefcase,
  ScanSearch,
  Building2,
  Landmark,
  Newspaper,
  ListChecks,
  Bot,
  ShieldAlert,
  Receipt,
} from "lucide-react";

export type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
  phase: 1 | 2 | 3 | 4;
};

export const NAV_ITEMS: NavItem[] = [
  { href: "/", label: "Home", icon: LayoutDashboard, phase: 1 },
  { href: "/goal", label: "Goal Dashboard", icon: Target, phase: 1 },
  { href: "/portfolio", label: "Portfolio", icon: Briefcase, phase: 1 },
  { href: "/screener", label: "Screener", icon: ScanSearch, phase: 2 },
  { href: "/research", label: "Company Research", icon: Building2, phase: 2 },
  { href: "/institutional", label: "Institutional Activity", icon: Landmark, phase: 3 },
  { href: "/news", label: "News & Sources", icon: Newspaper, phase: 2 },
  { href: "/watchlist", label: "Watchlist & Journal", icon: ListChecks, phase: 1 },
  { href: "/ai-assistant", label: "AI Research Assistant", icon: Bot, phase: 3 },
  { href: "/risk", label: "Risk & Goal Protection", icon: ShieldAlert, phase: 1 },
  { href: "/tax", label: "Tax & Currency", icon: Receipt, phase: 4 },
];
