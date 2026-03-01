import { useProfileStore } from "@/stores/profileStore";
import clsx from "clsx";

const STAGE_LABEL: Record<string, string> = {
  starter:  "Starter",
  mid:      "Mid-Tier",
  endgame:  "Endgame",
};

function getStage(silver: number): string {
  if (silver < 1_000_000) return "starter";
  if (silver < 20_000_000) return "mid";
  return "endgame";
}

function fmt(n: number) {
  if (n >= 1_000_000_000) return `${(n / 1_000_000_000).toFixed(1)}B`;
  if (n >= 1_000_000)     return `${(n / 1_000_000).toFixed(2)}M`;
  if (n >= 1_000)         return `${(n / 1_000).toFixed(0)}k`;
  return n.toString();
}

const STAGE_COLORS = {
  starter:  "text-blue-400",
  mid:      "text-albion-gold",
  endgame:  "text-albion-green",
};

interface NavbarProps {
  activeTab: string;
  setActiveTab: (t: string) => void;
}

const TABS = [
  { id: "overview",    label: "Overview"    },
  { id: "routes",      label: "Routes"      },
  { id: "market",      label: "Market"      },
  { id: "crafting",    label: "Crafting"    },
  { id: "heatmap",     label: "Gank Map"    },
  { id: "patches",     label: "Patches"     },
  { id: "simulation",  label: "Growth Sim"  },
];

export default function Navbar({ activeTab, setActiveTab }: NavbarProps) {
  const profile = useProfileStore((s) => s.profile);
  const stage   = profile ? getStage(profile.available_silver) : null;

  return (
    <nav className="bg-albion-panel border-b border-albion-border sticky top-0 z-50">
      <div className="max-w-7xl mx-auto px-4">
        <div className="flex items-center justify-between h-14">
          {/* Logo */}
          <div className="flex items-center gap-3">
            <div className="w-6 h-6 bg-albion-gold rounded" />
            <span className="font-bold text-sm text-white hidden sm:block">
              Albion Economic Engine
            </span>
          </div>

          {/* Tabs */}
          <div className="flex gap-0.5 overflow-x-auto">
            {TABS.map(tab => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={clsx(
                  "px-3 py-1.5 text-xs font-medium rounded transition whitespace-nowrap",
                  activeTab === tab.id
                    ? "bg-albion-accent text-white"
                    : "text-gray-400 hover:text-white hover:bg-albion-border"
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Profile badge */}
          {profile && stage && (
            <div className="hidden md:flex items-center gap-2 text-xs">
              <span className={clsx("font-bold", STAGE_COLORS[stage as keyof typeof STAGE_COLORS])}>
                {STAGE_LABEL[stage]}
              </span>
              <span className="text-albion-silver font-mono">{fmt(profile.available_silver)}</span>
              <span className="text-gray-500">|</span>
              <span className="text-gray-400">{profile.home_city}</span>
              <span className="bg-albion-border px-1.5 py-0.5 rounded text-gray-300">
                T{profile.gear_tier} / T{profile.mount_tier}
              </span>
            </div>
          )}
        </div>
      </div>
    </nav>
  );
}
