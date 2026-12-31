import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
  ArrowRight,
  CheckCircle2,
  Download,
  Home,
  Layers,
  Play,
  Search,
  ShieldCheck,
  Sparkles,
  Star,
  Trash2,
} from "lucide-react";
import AppDetailModal from "../components/AppDetailModal";
import AppIcon from "../components/AppIcon";
import InstalledAppLauncherModal from "../components/InstalledAppLauncherModal";
import { useInstalledApps } from "../context/InstalledAppsContext";
import type {
  AppRoute,
  InstalledAppRecord,
  StoreApp,
  StoreStats,
} from "../types/store";
import {
  HERO_SHOWCASE_IMAGE,
  formatBuildSize,
  formatCompactDownloads,
  getStoreItemLabel,
} from "../utils/appVisuals";
import { isRealApkDownloadUrl } from "../utils/mediaProcessor";

interface HomePageProps {
  liveApps: StoreApp[];
  storeCatalogReady?: boolean;
  stats: StoreStats;
  onNavigate: (
    route: AppRoute,
    options?: { category?: string; search?: string }
  ) => void;
  onNotify: (message: string, tone?: "success" | "error" | "info") => void;
  onRefreshStore: () => Promise<void>;
}

const QUICK_CATEGORIES = [
  { name: "Education", hindi: "शिक्षा और नोट्स" },
  { name: "Games", hindi: "मनोरंजन और गेम्स" },
  { name: "AI & Technology", hindi: "स्मार्ट एआई टूल्स" },
  { name: "Tools", hindi: "यूटिलिटी और डेवलपर" },
  { name: "Business", hindi: "व्यापार और बिलिंग" },
];

interface LaunchedAppTarget {
  appId: string;
  appName: string;
  appCategory: string;
  appVersion: string;
  iconUrl?: string | null;
  packageName?: string;
}

export default function HomePage({
  liveApps,
  storeCatalogReady = false,
  stats,
  onNavigate,
  onNotify,
  onRefreshStore,
}: HomePageProps) {
  const { installedRecords, isInstalled, installApp, uninstallApp } =
    useInstalledApps();
  const [searchInput, setSearchInput] = useState("");
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [uninstallingId, setUninstallingId] = useState<string | null>(null);
  const [selectedApp, setSelectedApp] = useState<StoreApp | null>(null);
  const [launchedApp, setLaunchedApp] = useState<LaunchedAppTarget | null>(null);

  const displayApps = liveApps;
  useEffect(() => {
    if (!storeCatalogReady) return;
    if (selectedApp) {
      const updated = displayApps.find((a) => a.id === selectedApp.id) || null;
      if (!updated) {
        setSelectedApp(null);
      } else if (updated !== selectedApp) {
        setSelectedApp(updated);
      }
    }
    if (launchedApp && !displayApps.some((a) => a.id === launchedApp.appId)) {
      setLaunchedApp(null);
    }
  }, [displayApps, launchedApp, selectedApp, storeCatalogReady]);

  const visibleInstalledRecords = useMemo(() => {
    if (!storeCatalogReady) return installedRecords;
    const liveIds = new Set(displayApps.map((a) => a.id));
    return installedRecords.filter((rec) => liveIds.has(rec.appId));
  }, [displayApps, installedRecords, storeCatalogReady]);

  const topCharts = useMemo(
    () =>
      [...displayApps]
        .sort((a, b) => b.downloads - a.downloads)
        .slice(0, 6),
    [displayApps]
  );

  const heroSpotlight = topCharts[0] || null;
  const editorsPick = displayApps[1] || displayApps[0] || null;

  function handleSearchSubmit(event: FormEvent) {
    event.preventDefault();
    onNavigate("apps", { search: searchInput, category: "" });
  }

  async function handleInstall(app: StoreApp) {
    const itemLabel = getStoreItemLabel(app.category, "hi");
    if (isInstalled(app.id)) {
      onNotify(
        `${app.name} पहले से आपके होम विंडो पर इंस्टॉल है। दोबारा इंस्टॉल करने के लिए पहले My Library से Uninstall करें।`,
        "info"
      );
      return;
    }
    if (!isRealApkDownloadUrl(app.apkUrl)) {
      onNotify(
        `इस ${itemLabel} की इंस्टॉलर फ़ाइल अभी उपलब्ध नहीं है। डेवलपर से पुनः अपलोड करने की प्रतीक्षा है।`,
        "error"
      );
      return;
    }
    setDownloadingId(app.id);
    try {
      const res = await installApp(app);
      if (res.recordedInHistory) {
        setSelectedApp((prev) =>
          prev?.id === app.id ? { ...prev, downloads: prev.downloads + 1 } : prev
        );
        onNotify(
          `${app.name} ${itemLabel} सीधे आपके होम विंडो पर इंस्टॉल हो गया और My Library में सेव हो गया।`,
          "success"
        );
        await onRefreshStore();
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

  async function handleUninstallById(
    appId: string,
    appName: string,
    appCategory: string
  ) {
    const itemLabel = getStoreItemLabel(appCategory, "hi");
    setUninstallingId(appId);
    try {
      await uninstallApp(appId);
      if (launchedApp?.appId === appId) {
        setLaunchedApp(null);
      }
      onNotify(
        `${appName} ${itemLabel} होम विंडो से अनइंस्टॉल कर दिया गया। अब आप इसे ज़रूरत पड़ने पर दोबारा इंस्टॉल कर सकते हैं।`,
        "info"
      );
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : "Uninstall पूरा नहीं हो सका।",
        "error"
      );
    } finally {
      setUninstallingId(null);
    }
  }

  function openLauncherFromStoreApp(app: StoreApp) {
    setLaunchedApp({
      appId: app.id,
      appName: app.name,
      appCategory: app.category,
      appVersion: app.version,
      iconUrl: app.iconUrl,
      packageName: app.packageName,
    });
  }

  function openLauncherFromRecord(
    rec: InstalledAppRecord,
    matched: StoreApp | undefined
  ) {
    setLaunchedApp({
      appId: rec.appId,
      appName: rec.appName,
      appCategory: rec.appCategory,
      appVersion: rec.appVersion,
      iconUrl: matched?.iconUrl ?? null,
      packageName: matched?.packageName ?? "",
    });
  }

  const launchedLiveApp = launchedApp
    ? displayApps.find((a) => a.id === launchedApp.appId) || null
    : null;

  return (
    <div className="space-y-10">
      {/* 1. Storefront Search & Discovery Bar */}
      <form
        onSubmit={handleSearchSubmit}
        className="flex items-center gap-3 px-4 py-2 rounded-2xl bg-[#111827] border border-[#23314b] focus-within:border-[#3b82f6] transition-colors"
      >
        <Search size={19} className="text-[#7e91b2] shrink-0" />
        <input
          type="search"
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
          placeholder="ऐप्स, गेम्स या डेवलपर खोजें..."
          aria-label="Search apps and games"
          className="flex-1 min-w-0 py-2 bg-transparent text-sm text-white placeholder-[#7e91b2] focus:outline-none"
        />
        <button
          type="submit"
          className="px-4 py-2 rounded-xl bg-[#2563eb] hover:bg-[#1d4ed8] text-white text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0"
        >
          Search
        </button>
      </form>

      {/* 1.5 Installed on Your Home Window Launcher */}
      {visibleInstalledRecords.length > 0 && (
        <section className="rounded-2xl bg-[#111827] border border-emerald-500/30 p-5 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-500/15 text-emerald-400 grid place-items-center shrink-0">
                <Home size={20} />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-base sm:text-lg font-bold text-white">
                    आपका होम विंडो · Your Home Window
                  </h3>
                  <span className="px-2 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-500/30 text-[11px] font-bold text-emerald-300 tabular-nums">
                    {visibleInstalledRecords.length} Installed
                  </span>
                </div>
                <p className="text-xs text-[#94a3b8] mt-0.5">
                  यहाँ इंस्टॉल किए गए ऐप्स और गेम्स सीधे पिन होते हैं — इन्हें यहाँ से खोलें या My Library से अनइंस्टॉल करें
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onNavigate("downloads")}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#172136] hover:bg-[#1e2b45] border border-[#23314b] text-xs font-semibold text-[#cbd5e1] whitespace-nowrap shrink-0"
            >
              Manage in My Library
              <ArrowRight size={14} />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
            {visibleInstalledRecords.map((rec) => {
              const matched = displayApps.find((a) => a.id === rec.appId);
              const itemTypeEn = getStoreItemLabel(rec.appCategory, "en");
              return (
                <div
                  key={rec.appId}
                  className="p-3.5 rounded-xl bg-[#0a0f1c] border border-[#23314b] hover:border-emerald-500/40 transition-colors flex flex-col justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <button
                      type="button"
                      onClick={() =>
                        matched
                          ? setSelectedApp(matched)
                          : openLauncherFromRecord(rec, matched)
                      }
                      className="shrink-0"
                      aria-label={`Inspect ${rec.appName}`}
                    >
                      <AppIcon
                        app={{
                          name: rec.appName,
                          iconUrl: matched?.iconUrl ?? null,
                          packageName: matched?.packageName ?? "",
                          category: rec.appCategory,
                        }}
                        size="md"
                      />
                    </button>
                    <div className="min-w-0 flex-1">
                      <h4 className="text-sm font-bold text-white truncate">
                        {rec.appName}
                      </h4>
                      <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-[#94a3b8]">
                        <span className="text-emerald-400 font-semibold inline-flex items-center gap-1">
                          <CheckCircle2 size={11} />
                          Installed
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{itemTypeEn}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono">v{rec.appVersion}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 pt-2 border-t border-[#1e293b]">
                    <button
                      type="button"
                      onClick={() => openLauncherFromRecord(rec, matched)}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-colors"
                    >
                      <Play size={12} />
                      Open {itemTypeEn}
                    </button>
                    <button
                      type="button"
                      disabled={uninstallingId === rec.appId}
                      onClick={() =>
                        void handleUninstallById(
                          rec.appId,
                          rec.appName,
                          rec.appCategory
                        )
                      }
                      aria-label={`Uninstall ${rec.appName}`}
                      title="Uninstall"
                      className="inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#421e2a] hover:bg-[#5c2638] border border-[#873747] disabled:opacity-50 text-[#ffabb5] text-xs font-semibold transition-colors shrink-0"
                    >
                      <Trash2 size={12} />
                      {uninstallingId === rec.appId ? "..." : "Uninstall"}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* 2. Hero Editorial Banner (16:9 Split Showcase) */}
      <section className="grid grid-cols-1 lg:grid-cols-12 rounded-2xl overflow-hidden bg-[#111827] border border-[#23314b] items-stretch">
        <div className="lg:col-span-7 p-7 sm:p-10 flex flex-col justify-between gap-6">
          <div>
            <p className="text-xs font-semibold tracking-wider text-emerald-400 mb-3">
              MG Shankar Tech · Verified Android Store
            </p>
            <h2 className="text-3xl sm:text-4xl font-extrabold leading-tight text-white [text-wrap:balance]">
              आपकी पसंद के Android ऐप्स और गेम्स,
              <br />
              तेज़ और सुरक्षित इंस्टॉल।
            </h2>
            <p className="mt-3 text-sm sm:text-base text-[#cbd5e1] leading-relaxed max-w-xl">
              भारत के डेवलपर्स द्वारा निर्मित शिक्षा, गेम्स, एआई और बिजनेस ऐप्स एक ही भरोसेमंद प्लेटफॉर्म पर खोजें।
            </p>
          </div>

          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onNavigate("apps", { category: "", search: "" })}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-bold transition-colors whitespace-nowrap shrink-0"
              >
                Browse Store
                <ArrowRight size={16} />
              </button>

              {heroSpotlight && (
                <button
                  type="button"
                  onClick={() => setSelectedApp(heroSpotlight)}
                  className="inline-flex items-center gap-2 px-4 py-3 rounded-xl bg-[#172136] hover:bg-[#1e2b45] border border-[#2a3957] text-[#e2e8f0] text-sm font-semibold transition-colors whitespace-nowrap shrink-0"
                >
                  Spotlight: {heroSpotlight.name}
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-4 text-xs text-[#94a3b8] tabular-nums">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck size={14} className="text-emerald-400" />
                Verified Apps &amp; Games
              </span>
              <span aria-hidden="true">·</span>
              <span>{stats.totalApps.toLocaleString("en-IN")} Live Apps</span>
              <span aria-hidden="true">·</span>
              <span>
                {formatCompactDownloads(stats.totalDownloads)} Total Installs
              </span>
            </div>
          </div>
        </div>

        <div className="lg:col-span-5 relative min-h-[220px] lg:min-h-full bg-[#0a0f1c]">
          <img
            src={HERO_SHOWCASE_IMAGE}
            alt="MG AppStore Android showcase"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t lg:bg-gradient-to-r from-[#111827] via-[#111827]/25 to-transparent" />
        </div>
      </section>

      {/* 3. Top Charts Ranked List */}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h3 className="text-xl font-bold text-white">Top Charts · शीर्ष ऐप्स व गेम्स</h3>
            <p className="text-xs sm:text-sm text-[#94a3b8] mt-0.5">
              सबसे अधिक डाउनलोड और रेटिंग वाले लोकप्रिय ऐप्स व गेम्स
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate("apps", { category: "", search: "" })}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#60a5fa] hover:underline whitespace-nowrap shrink-0"
          >
            See all
            <ArrowRight size={14} />
          </button>
        </div>

        {topCharts.length === 0 ? (
          <div className="min-h-[210px] rounded-2xl bg-[#111827] border border-[#23314b] flex flex-col items-center justify-center text-center p-8 gap-3">
            <ShieldCheck size={36} className="text-emerald-400" />
            <div>
              <h4 className="text-base font-bold text-white">
                अभी कोई ऐप या गेम प्रकाशित नहीं है
              </h4>
              <p className="text-sm text-[#94a3b8] mt-1 max-w-md">
                डेवलपर स्टूडियो से सबमिट और एडमिन द्वारा Approve किए गए असली Android ऐप्स व गेम्स यहाँ दिखाई देंगे।
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate("developer")}
              className="mt-1 px-4 py-2 rounded-xl bg-[#2563eb] hover:bg-[#1d4ed8] text-white text-xs font-bold transition-colors"
            >
              Open Developer Studio
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
            {topCharts.map((app, index) => {
              const alreadyInstalled = isInstalled(app.id);
              const buildAvailable = isRealApkDownloadUrl(app.apkUrl);
              return (
                <div
                  key={app.id}
                  className="flex items-center gap-3.5 p-3.5 rounded-2xl bg-[#111827] border border-[#23314b] hover:border-[#3b82f6]/60 transition-colors"
                >
                  <span className="w-6 text-center text-sm font-bold text-[#7e91b2] font-mono tabular-nums shrink-0">
                    {index + 1}
                  </span>

                  <button
                    type="button"
                    onClick={() => setSelectedApp(app)}
                    className="shrink-0"
                    aria-label={`Inspect ${app.name}`}
                  >
                    <AppIcon app={app} size="md" />
                  </button>

                  <div className="min-w-0 flex-1">
                    <button
                      type="button"
                      onClick={() => setSelectedApp(app)}
                      className="block text-left text-sm font-bold text-white hover:text-[#60a5fa] truncate w-full transition-colors"
                    >
                      {app.name}
                    </button>
                    <p className="text-xs text-[#94a3b8] truncate mt-0.5">
                      {app.category} · {getStoreItemLabel(app.category, "en")}
                    </p>
                    <div className="mt-1 flex items-center gap-1.5 text-[11px] text-[#cbd5e1] tabular-nums">
                      <span className="inline-flex items-center gap-0.5">
                        {app.rating > 0 ? app.rating.toFixed(1) : "New"}
                        <Star size={11} className="text-amber-400 fill-amber-400" />
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{formatCompactDownloads(app.downloads)} installs</span>
                      <span aria-hidden="true">·</span>
                      <span>{formatBuildSize(app.apkSizeBytes)}</span>
                    </div>
                  </div>

                  {alreadyInstalled ? (
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl bg-emerald-950/50 border border-emerald-500/40 text-emerald-300 text-[11px] font-bold whitespace-nowrap">
                        <CheckCircle2 size={12} />
                        Installed
                      </span>
                      <button
                        type="button"
                        onClick={() => openLauncherFromStoreApp(app)}
                        className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-colors whitespace-nowrap"
                      >
                        <Play size={12} />
                        Open
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={downloadingId === app.id || !buildAvailable}
                      onClick={() => void handleInstall(app)}
                      className="px-3.5 py-2 rounded-xl bg-[#172136] hover:bg-emerald-600 disabled:opacity-50 border border-[#2a3957] hover:border-emerald-500 text-emerald-400 hover:text-white text-xs font-bold transition-colors whitespace-nowrap shrink-0"
                    >
                      {downloadingId === app.id
                        ? "..."
                        : buildAvailable
                          ? "Install"
                          : "Unavailable"}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* 4. Editor's Pick Spotlight & Quick Category Rail */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {editorsPick && (
          <div className="lg:col-span-5 rounded-2xl bg-[#111827] border border-[#23314b] p-6 flex flex-col justify-between gap-5">
            <div className="space-y-4">
              <div className="flex items-center gap-2 text-xs font-semibold text-amber-400">
                <Sparkles size={15} />
                <span>Editor&apos;s Pick</span>
              </div>

              <div className="flex items-center gap-4">
                <AppIcon app={editorsPick} size="lg" />
                <div className="min-w-0">
                  <h4 className="text-lg font-bold text-white truncate">
                    {editorsPick.name}
                  </h4>
                  <p className="text-xs text-[#94a3b8] mt-0.5">
                    {editorsPick.developerName} · {editorsPick.category} ·{" "}
                    {getStoreItemLabel(editorsPick.category, "en")}
                  </p>
                </div>
              </div>

              <p className="text-sm text-[#cbd5e1] leading-relaxed">
                {editorsPick.description}
              </p>
            </div>

            <div className="pt-4 border-t border-[#23314b] flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs text-[#94a3b8] tabular-nums">
                {formatCompactDownloads(editorsPick.downloads)} installs · v{editorsPick.version}
              </span>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedApp(editorsPick)}
                  className="px-3.5 py-2 rounded-xl bg-[#172136] hover:bg-[#1e2b45] text-xs font-semibold text-[#e2e8f0]"
                >
                  Details
                </button>
                {isInstalled(editorsPick.id) ? (
                  <>
                    <span className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-emerald-950/60 border border-emerald-500/40 text-emerald-300 text-xs font-bold">
                      <CheckCircle2 size={14} />
                      Installed
                    </span>
                    <button
                      type="button"
                      onClick={() => openLauncherFromStoreApp(editorsPick)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-colors"
                    >
                      <Play size={13} />
                      Open
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    disabled={
                      downloadingId === editorsPick.id ||
                      !isRealApkDownloadUrl(editorsPick.apkUrl)
                    }
                    onClick={() => void handleInstall(editorsPick)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-bold"
                  >
                    <Download size={14} />
                    {downloadingId === editorsPick.id
                      ? "..."
                      : isRealApkDownloadUrl(editorsPick.apkUrl)
                        ? "Install"
                        : "Unavailable"}
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        <div
          className={`${
            editorsPick ? "lg:col-span-7" : "lg:col-span-12"
          } rounded-2xl bg-[#111827] border border-[#23314b] p-6 flex flex-col justify-between gap-4`}
        >
          <div className="flex items-center justify-between gap-4">
            <div>
              <h3 className="text-lg font-bold text-white">Browse by Category</h3>
              <p className="text-xs text-[#94a3b8] mt-0.5">
                अपनी जरूरत के हिसाब से सही कैटेगरी चुनें
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate("categories")}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#60a5fa] hover:underline whitespace-nowrap shrink-0"
            >
              All 11 Categories
              <ArrowRight size={14} />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {QUICK_CATEGORIES.map((cat) => (
              <button
                key={cat.name}
                type="button"
                onClick={() => onNavigate("apps", { category: cat.name, search: "" })}
                className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-[#172136] hover:bg-[#1e2b45] border border-[#23314b] hover:border-[#3b82f6]/50 text-left transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-lg bg-[#2563eb]/15 text-[#60a5fa] grid place-items-center shrink-0">
                    <Layers size={17} />
                  </div>
                  <div className="min-w-0">
                    <span className="block text-sm font-semibold text-white truncate">
                      {cat.name}
                    </span>
                    <span className="block text-[11px] text-[#94a3b8] truncate">
                      {cat.hindi}
                    </span>
                  </div>
                </div>
                <ArrowRight size={15} className="text-[#7e91b2] shrink-0" />
              </button>
            ))}
          </div>
        </div>
      </section>

      {selectedApp && (
        <AppDetailModal
          app={selectedApp}
          similarApps={displayApps.filter((a) => a.id !== selectedApp.id)}
          downloadingId={downloadingId}
          onClose={() => setSelectedApp(null)}
          onDownload={(app) => void handleInstall(app)}
          onSelectApp={(app) => setSelectedApp(app)}
          onAppUpdated={(updatedApp) => {
            setSelectedApp(updatedApp);
            void onRefreshStore();
          }}
          onNotify={onNotify}
          onRequireAuth={() => onNavigate("auth")}
          onOpenLibrary={() => {
            setSelectedApp(null);
            onNavigate("downloads");
          }}
        />
      )}

      {/* Home Window App/Game Launcher Modal */}
      {launchedApp && (
        <InstalledAppLauncherModal
          appId={launchedApp.appId}
          appName={launchedApp.appName}
          appCategory={launchedApp.appCategory}
          appVersion={launchedApp.appVersion}
          iconUrl={launchedLiveApp?.iconUrl ?? launchedApp.iconUrl ?? null}
          packageName={
            launchedLiveApp?.packageName ?? launchedApp.packageName ?? ""
          }
          uninstalling={uninstallingId === launchedApp.appId}
          onClose={() => setLaunchedApp(null)}
          onViewDetails={
            launchedLiveApp
              ? () => {
                  const target = launchedLiveApp;
                  setLaunchedApp(null);
                  setSelectedApp(target);
                }
              : undefined
          }
          onOpenLibrary={() => {
            setLaunchedApp(null);
            onNavigate("downloads");
          }}
          onUninstall={() =>
            handleUninstallById(
              launchedApp.appId,
              launchedApp.appName,
              launchedApp.appCategory
            )
          }
        />
      )}
    </div>
  );
}
