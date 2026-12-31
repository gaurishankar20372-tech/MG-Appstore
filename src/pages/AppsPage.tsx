import { useCallback, useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  Download,
  PackageOpen,
  Play,
  RefreshCw,
  Search,
  Smartphone,
  Star,
} from "lucide-react";
import AppDetailModal from "../components/AppDetailModal";
import AppIcon from "../components/AppIcon";
import InstalledAppLauncherModal from "../components/InstalledAppLauncherModal";
import { useInstalledApps } from "../context/InstalledAppsContext";
import { getApprovedApps } from "../services/firestoreService";
import type { StoreApp } from "../types/store";
import {
  formatBuildSize,
  formatCompactDownloads,
  getStoreItemLabel,
} from "../utils/appVisuals";
import { isRealApkDownloadUrl } from "../utils/mediaProcessor";

interface AppsPageProps {
  initialSearch?: string;
  initialCategory?: string;
  onStatsChange?: (stats: { totalApps: number; totalDownloads: number }) => void;
  onNotify: (message: string, tone?: "success" | "error" | "info") => void;
  onRequireAuth?: () => void;
  onOpenLibrary?: () => void;
  onRefreshStore?: () => Promise<void>;
}

type SortOption = "popular" | "rating" | "newest";

export default function AppsPage({
  initialSearch = "",
  initialCategory = "",
  onStatsChange,
  onNotify,
  onRequireAuth,
  onOpenLibrary,
  onRefreshStore,
}: AppsPageProps) {
  const { isInstalled, installApp, uninstallApp } = useInstalledApps();
  const [liveApps, setLiveApps] = useState<StoreApp[]>([]);
  const [selectedCategory, setSelectedCategory] = useState(initialCategory);
  const [search, setSearch] = useState(initialSearch);
  const [sortBy, setSortBy] = useState<SortOption>("popular");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [uninstallingId, setUninstallingId] = useState<string | null>(null);
  const [activeApp, setActiveApp] = useState<StoreApp | null>(null);
  const [launchedApp, setLaunchedApp] = useState<StoreApp | null>(null);

  useEffect(() => {
    setSearch(initialSearch);
  }, [initialSearch]);

  useEffect(() => {
    setSelectedCategory(initialCategory);
  }, [initialCategory]);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const allApproved = await getApprovedApps();
      setLiveApps(allApproved);
      setActiveApp((prev) =>
        prev ? allApproved.find((a) => a.id === prev.id) || null : null
      );
      setLaunchedApp((prev) =>
        prev ? allApproved.find((a) => a.id === prev.id) || null : null
      );
      if (onStatsChange) {
        onStatsChange({
          totalApps: allApproved.length,
          totalDownloads: allApproved.reduce((sum, a) => sum + a.downloads, 0),
        });
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Apps व Games लोड नहीं हो पाए।"
      );
    } finally {
      setLoading(false);
    }
  }, [onStatsChange]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const catalogApps = liveApps;

  const categories = useMemo(() => {
    return Array.from(new Set(catalogApps.map((a) => a.category))).sort((a, b) =>
      a.localeCompare(b)
    );
  }, [catalogApps]);

  const filteredApps = useMemo(() => {
    const queryText = search.trim().toLowerCase();
    const list = catalogApps.filter((app) => {
      const categoryOk =
        !selectedCategory ||
        app.category.toLowerCase() === selectedCategory.toLowerCase();
      if (!categoryOk) return false;
      if (!queryText) return true;
      return [app.name, app.description, app.category, app.developerName]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(queryText));
    });

    return [...list].sort((a, b) => {
      if (sortBy === "popular") return b.downloads - a.downloads;
      if (sortBy === "rating") return b.rating - a.rating;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
  }, [catalogApps, search, selectedCategory, sortBy]);

  async function handleDownload(app: StoreApp) {
    const itemLabel = getStoreItemLabel(app.category, "hi");
    if (isInstalled(app.id)) {
      onNotify(
        `${app.name} पहले से इंस्टॉल है। दोबारा इंस्टॉल करने से पहले My Library से Uninstall करें।`,
        "info"
      );
      return;
    }

    if (!isRealApkDownloadUrl(app.apkUrl)) {
      onNotify(
        `इस ${itemLabel} की इंस्टॉलर फ़ाइल अभी उपलब्ध नहीं है। डेवलपर द्वारा अपलोड करने की प्रतीक्षा है।`,
        "error"
      );
      return;
    }

    setDownloadingId(app.id);
    try {
      const res = await installApp(app);
      if (res.recordedInHistory) {
        setLiveApps((prev) =>
          prev.map((item) =>
            item.id === app.id
              ? { ...item, downloads: item.downloads + 1 }
              : item
          )
        );
        if (activeApp?.id === app.id) {
          setActiveApp((prev) =>
            prev ? { ...prev, downloads: prev.downloads + 1 } : null
          );
        }
        onNotify(
          `${app.name} ${itemLabel} सीधे आपके होम विंडो पर इंस्टॉल हो गया और My Library में सेव हो गया।`,
          "success"
        );
        await onRefreshStore?.();
      } else {
        onNotify(
          `${app.name} ${itemLabel} सीधे आपके होम विंडो पर इंस्टॉल हो गया!`,
          "success"
        );
      }
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : "इंस्टॉल शुरू नहीं हो पाया।",
        "error"
      );
    } finally {
      setDownloadingId(null);
    }
  }

  if (loading) {
    return (
      <section className="min-h-[320px] rounded-2xl bg-[#111827] border border-[#23314b] flex flex-col items-center justify-center p-8 text-[#94a3b8]">
        <RefreshCw size={28} className="animate-spin text-[#3b82f6] mb-3" />
        <h3 className="text-base font-bold text-white">Storefront लोड हो रहा है...</h3>
      </section>
    );
  }

  return (
    <section className="space-y-6">
      {/* Segmented Filter & Search Toolbar */}
      <div className="space-y-4">
        <div className="flex flex-col md:flex-row items-stretch md:items-center gap-3">
          <div className="flex-1 flex items-center gap-2.5 px-4 py-2.5 rounded-xl bg-[#111827] border border-[#23314b] focus-within:border-[#3b82f6]">
            <Search size={18} className="text-[#7e91b2] shrink-0" />
            <input
              type="search"
              placeholder="ऐप या गेम का नाम या डेवलपर खोजें..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              aria-label="Filter apps and games"
              className="flex-1 min-w-0 bg-transparent text-sm text-white placeholder-[#7e91b2] focus:outline-none"
            />
          </div>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortOption)}
            aria-label="Sort apps"
            className="px-4 py-2.5 rounded-xl bg-[#111827] border border-[#23314b] text-sm text-[#edf2fb] focus:outline-none"
          >
            <option value="popular">Top Downloads</option>
            <option value="rating">Highest Rated</option>
            <option value="newest">Newest Releases</option>
          </select>

          <button
            type="button"
            onClick={() => void loadData()}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#172136] hover:bg-[#1e2b45] border border-[#23314b] text-xs font-semibold text-[#e2e8f0] transition-colors whitespace-nowrap shrink-0"
          >
            <RefreshCw size={15} />
            Refresh
          </button>
        </div>

        {/* Category Segmented Tabs */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setSelectedCategory("")}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              selectedCategory === ""
                ? "bg-[#2563eb] text-white"
                : "bg-[#111827] border border-[#23314b] text-[#94a3b8] hover:text-white"
            }`}
          >
            All Apps &amp; Games
          </button>
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                selectedCategory.toLowerCase() === cat.toLowerCase()
                  ? "bg-[#2563eb] text-white"
                  : "bg-[#111827] border border-[#23314b] text-[#94a3b8] hover:text-white"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Store Summary Line */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#94a3b8] pb-2 border-b border-[#23314b]">
        <span className="inline-flex items-center gap-2 tabular-nums">
          <Smartphone size={14} className="text-emerald-400" />
          Showing {filteredApps.length} of {catalogApps.length} Android Apps &amp; Games
        </span>
        <span className="tabular-nums">
          {formatCompactDownloads(
            catalogApps.reduce((sum, a) => sum + a.downloads, 0)
          )}{" "}
          Combined Installs
        </span>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-[#421e2a] border border-[#873747] text-[#ffabb5] text-sm flex items-center justify-between gap-4">
          <p className="break-words">{error}</p>
          <button
            type="button"
            onClick={() => void loadData()}
            className="px-3 py-1.5 rounded-lg bg-[#873747] text-white text-xs font-semibold whitespace-nowrap shrink-0"
          >
            दोबारा कोशिश करें
          </button>
        </div>
      )}

      {!error && filteredApps.length === 0 && (
        <div className="min-h-[260px] rounded-2xl bg-[#111827] border border-[#23314b] flex flex-col items-center justify-center text-center p-8">
          <PackageOpen size={42} className="text-[#3b82f6] mb-3" />
          <h3 className="text-lg font-bold text-white mb-1">
            कोई ऐप या गेम नहीं मिला
          </h3>
          <p className="text-sm text-[#94a3b8]">
            दूसरा नाम या Category चुनकर देखें।
          </p>
        </div>
      )}

      {/* App Store Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
        {filteredApps.map((app) => {
          const alreadyInstalled = isInstalled(app.id);
          const buildAvailable = isRealApkDownloadUrl(app.apkUrl);
          return (
            <article
              key={app.id}
              className="group flex flex-col justify-between p-5 rounded-2xl bg-[#111827] border border-[#23314b] hover:border-[#3b82f6]/60 hover:-translate-y-0.5 transition-all"
            >
              <div>
                <div className="flex items-start gap-4">
                  <button
                    type="button"
                    onClick={() => setActiveApp(app)}
                    className="shrink-0"
                    aria-label={`Open ${app.name}`}
                  >
                    <AppIcon app={app} size="lg" />
                  </button>

                  <div className="min-w-0 flex-1">
                    <button
                      type="button"
                      onClick={() => setActiveApp(app)}
                      className="text-left text-base font-bold text-white hover:text-[#60a5fa] transition-colors truncate block w-full"
                    >
                      {app.name}
                    </button>
                    <p className="text-xs text-[#60a5fa] mt-0.5 truncate">
                      {app.developerName} · {getStoreItemLabel(app.category, "en")}
                    </p>
                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-xs text-[#94a3b8] tabular-nums">
                      <span className="inline-flex items-center gap-1 text-[#e2e8f0]">
                        {app.rating > 0 ? app.rating.toFixed(1) : "New"}
                        <Star size={12} className="text-amber-400 fill-amber-400" />
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{app.category}</span>
                      <span aria-hidden="true">·</span>
                      <span>{formatBuildSize(app.apkSizeBytes)}</span>
                    </div>
                  </div>
                </div>

                <p className="mt-4 text-sm text-[#cbd5e1] leading-relaxed line-clamp-2">
                  {app.description}
                </p>
              </div>

              <div className="mt-5 pt-3.5 border-t border-[#1e293b] flex flex-wrap items-center justify-between gap-3">
                <div className="text-xs text-[#94a3b8] tabular-nums">
                  <span className="font-mono">v{app.version}</span>
                  <span className="mx-1.5" aria-hidden="true">
                    ·
                  </span>
                  <span>{formatCompactDownloads(app.downloads)} installs</span>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setActiveApp(app)}
                    className="px-3 py-2 rounded-xl bg-[#172136] hover:bg-[#1e2b45] text-xs font-semibold text-[#e2e8f0] transition-colors"
                  >
                    Info
                  </button>
                  {alreadyInstalled ? (
                    <>
                      <span className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-emerald-950/60 border border-emerald-500/40 text-emerald-300 text-xs font-bold whitespace-nowrap">
                        <CheckCircle2 size={13} />
                        Installed
                      </span>
                      <button
                        type="button"
                        onClick={() => setLaunchedApp(app)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-colors whitespace-nowrap"
                      >
                        <Play size={13} />
                        Open
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      disabled={downloadingId === app.id || !buildAvailable}
                      onClick={() => void handleDownload(app)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-bold transition-colors whitespace-nowrap"
                    >
                      <Download size={14} />
                      {downloadingId === app.id
                        ? "..."
                        : buildAvailable
                          ? "Install"
                          : "Unavailable"}
                    </button>
                  )}
                </div>
              </div>
            </article>
          );
        })}
      </div>

      {activeApp && (
        <AppDetailModal
          app={activeApp}
          similarApps={catalogApps.filter((a) => a.id !== activeApp.id)}
          downloadingId={downloadingId}
          onClose={() => setActiveApp(null)}
          onDownload={(app) => void handleDownload(app)}
          onSelectApp={(app) => setActiveApp(app)}
          onAppUpdated={(updatedApp) => {
            setActiveApp(updatedApp);
            setLiveApps((prev) =>
              prev.map((item) =>
                item.id === updatedApp.id ? updatedApp : item
              )
            );
            void onRefreshStore?.();
          }}
          onNotify={onNotify}
          onRequireAuth={onRequireAuth}
          onOpenLibrary={() => {
            setActiveApp(null);
            onOpenLibrary?.();
          }}
        />
      )}

      {launchedApp && (
        <InstalledAppLauncherModal
          appId={launchedApp.id}
          appName={launchedApp.name}
          appCategory={launchedApp.category}
          appVersion={launchedApp.version}
          iconUrl={launchedApp.iconUrl}
          packageName={launchedApp.packageName}
          uninstalling={uninstallingId === launchedApp.id}
          onClose={() => setLaunchedApp(null)}
          onViewDetails={() => {
            const target = launchedApp;
            setLaunchedApp(null);
            setActiveApp(target);
          }}
          onOpenLibrary={
            onOpenLibrary
              ? () => {
                  setLaunchedApp(null);
                  onOpenLibrary();
                }
              : undefined
          }
          onUninstall={async () => {
            const target = launchedApp;
            const itemLabel = getStoreItemLabel(target.category, "hi");
            setUninstallingId(target.id);
            try {
              await uninstallApp(target.id);
              setLaunchedApp(null);
              onNotify(
                `${target.name} ${itemLabel} अनइंस्टॉल कर दिया गया।`,
                "info"
              );
            } catch (err) {
              onNotify(
                err instanceof Error ? err.message : "Uninstall पूरा नहीं हो पाया।",
                "error"
              );
            } finally {
              setUninstallingId(null);
            }
          }}
        />
      )}
    </section>
  );
}
