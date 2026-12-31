import { useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  Briefcase,
  Clapperboard,
  Cpu,
  Dumbbell,
  Gamepad2,
  GraduationCap,
  LayoutGrid,
  MessageCircle,
  RefreshCw,
  Settings,
  ShoppingBag,
  Wallet,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { getApprovedApps } from "../services/firestoreService";
import type { StoreApp } from "../types/store";

interface CategoriesPageProps {
  liveApps?: StoreApp[];
  onSelectCategory: (category: string) => void;
}

interface CategoryItem {
  name: string;
  subtitle: string;
  icon: LucideIcon;
  accent: string;
}

const FEATURED_CATEGORIES: CategoryItem[] = [
  {
    name: "Education",
    subtitle: "नोट्स, क्विज़ और ई-लर्निंग",
    icon: GraduationCap,
    accent: "from-blue-600/25 to-indigo-700/10 text-blue-400",
  },
  {
    name: "Games",
    subtitle: "पज़ल, बोर्ड और आर्केड गेम्स",
    icon: Gamepad2,
    accent: "from-amber-500/25 to-orange-600/10 text-amber-400",
  },
  {
    name: "AI & Technology",
    subtitle: "स्मार्ट असिस्टेंट और एआई टूल्स",
    icon: Cpu,
    accent: "from-emerald-500/25 to-teal-600/10 text-emerald-400",
  },
];

const ALL_CATEGORIES: CategoryItem[] = [
  { name: "All Apps", subtitle: "सभी श्रेणियाँ", icon: LayoutGrid, accent: "" },
  { name: "Education", subtitle: "शिक्षा और पढ़ाई", icon: GraduationCap, accent: "" },
  { name: "Games", subtitle: "गेम्स और पज़ल", icon: Gamepad2, accent: "" },
  { name: "AI & Technology", subtitle: "एआई और तकनीक", icon: Cpu, accent: "" },
  { name: "Tools", subtitle: "यूटिलिटी टूल्स", icon: Settings, accent: "" },
  { name: "Business", subtitle: "व्यापार और बिलिंग", icon: Briefcase, accent: "" },
  { name: "Productivity", subtitle: "प्रोडक्टिविटी और नोट्स", icon: Zap, accent: "" },
  { name: "Social", subtitle: "कम्युनिटी और चैट", icon: MessageCircle, accent: "" },
  { name: "Finance", subtitle: "फाइनेंस और बैंकिंग", icon: Wallet, accent: "" },
  { name: "Entertainment", subtitle: "एंटरटेनमेंट और मीडिया", icon: Clapperboard, accent: "" },
  { name: "Health & Fitness", subtitle: "स्वास्थ्य और फिटनेस", icon: Dumbbell, accent: "" },
  { name: "Shopping", subtitle: "शॉपिंग और डील्स", icon: ShoppingBag, accent: "" },
];

export default function CategoriesPage({
  liveApps: parentLiveApps,
  onSelectCategory,
}: CategoriesPageProps) {
  const [fetchedApps, setFetchedApps] = useState<StoreApp[]>(
    parentLiveApps ?? []
  );
  const [loading, setLoading] = useState(!parentLiveApps);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const list = await getApprovedApps();
        if (active) setFetchedApps(list);
      } catch {
        // Fallback smoothly
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, []);

  const apps = fetchedApps.length > 0 || !parentLiveApps ? fetchedApps : parentLiveApps;

  const counts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const app of apps) {
      map[app.category] = (map[app.category] || 0) + 1;
    }
    return map;
  }, [apps]);

  const directoryCategories = useMemo(() => {
    const known = new Set(ALL_CATEGORIES.map((c) => c.name.toLowerCase()));
    const dynamic: CategoryItem[] = Object.keys(counts)
      .filter((cat) => !known.has(cat.toLowerCase()))
      .map((cat) => ({
        name: cat,
        subtitle: "Custom Category",
        icon: LayoutGrid,
        accent: "",
      }));
    return [...ALL_CATEGORIES, ...dynamic];
  }, [counts]);

  return (
    <section className="space-y-9">
      {/* Tier 1: Spotlight Collections */}
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-white">Featured Collections</h2>
            <p className="text-xs sm:text-sm text-[#94a3b8] mt-0.5">
              प्रमुख श्रेणियाँ जिनमें सबसे ज़्यादा उपयोगकर्ता सक्रिय हैं
            </p>
          </div>
          {loading && <RefreshCw size={17} className="animate-spin text-[#3b82f6]" />}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {FEATURED_CATEGORIES.map((cat) => {
            const Icon = cat.icon;
            const count = counts[cat.name] || 0;
            return (
              <button
                key={cat.name}
                type="button"
                onClick={() => onSelectCategory(cat.name)}
                className={`group p-6 rounded-2xl bg-gradient-to-br ${cat.accent} bg-[#111827] border border-[#23314b] hover:border-[#3b82f6]/60 text-left flex flex-col justify-between gap-5 transition-all`}
              >
                <div className="flex items-center justify-between">
                  <div className="w-11 h-11 rounded-xl bg-[#0d1424]/80 border border-white/10 grid place-items-center">
                    <Icon size={22} />
                  </div>
                  <ArrowRight
                    size={16}
                    className="text-[#94a3b8] group-hover:translate-x-1 transition-transform"
                  />
                </div>

                <div>
                  <h3 className="text-lg font-bold text-white">{cat.name}</h3>
                  <p className="text-xs text-[#cbd5e1] mt-1">{cat.subtitle}</p>
                  <p className="text-xs font-mono text-[#94a3b8] mt-2 tabular-nums">
                    {count} {count === 1 ? "App" : "Apps"}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Tier 2: Complete Directory */}
      <div className="space-y-4">
        <h2 className="text-lg font-bold text-white">All Store Categories</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {directoryCategories.map((cat) => {
            const Icon = cat.icon;
            const count =
              cat.name === "All Apps" ? apps.length : counts[cat.name] || 0;
            return (
              <button
                key={cat.name}
                type="button"
                onClick={() =>
                  onSelectCategory(cat.name === "All Apps" ? "" : cat.name)
                }
                className="flex items-center justify-between gap-3 p-4 rounded-xl bg-[#111827] border border-[#23314b] hover:border-[#3b82f6]/60 hover:bg-[#172136] text-left transition-colors"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-[#172136] text-[#60a5fa] grid place-items-center shrink-0">
                    <Icon size={18} />
                  </div>
                  <div className="min-w-0">
                    <span className="block text-sm font-bold text-white truncate">
                      {cat.name}
                    </span>
                    <span className="block text-xs text-[#94a3b8] truncate">
                      {cat.subtitle}
                    </span>
                  </div>
                </div>
                <span className="text-xs font-mono tabular-nums text-[#94a3b8] shrink-0">
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
