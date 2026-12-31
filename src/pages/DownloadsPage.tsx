import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Calendar,
  CheckCircle2,
  Download,
  History,
  Home,
  PackageOpen,
  Play,
  RefreshCw,
  Search,
  Trash2,
} from "lucide-react";
import AppIcon from "../components/AppIcon";
import InstalledAppLauncherModal from "../components/InstalledAppLauncherModal";
import { useAuth } from "../context/AuthContext";
import { useInstalledApps } from "../context/InstalledAppsContext";
import {
  deleteDownloadHistoryEntry,
  getApprovedAppById,
  getUserDownloadHistory,
} from "../services/firestoreService";
import type { DownloadRecord, StoreApp } from "../types/store";
import { getStoreItemLabel } from "../utils/appVisuals";

interface DownloadsPageProps {
  liveApps?: StoreApp[];
  storeCatalogReady?: boolean;
  onNotify: (message: string, tone?: "success" | "error" | "info") => void;
  onRefreshStore?: () => Promise<void>;
}

interface LaunchedLibraryItem {
  appId: string;
  appName: string;
  appCategory: string;
  appVersion: string;
  iconUrl?: string | null;
  packageName?: string;
}

export default function DownloadsPage({
  liveApps = [],
  storeCatalogReady = false,
  onNotify,
  onRefreshStore,
}: DownloadsPageProps) {
  const { user, authReady } = useAuth();
  const {
    installedRecords,
    isInstalled,
    installApp,
    uninstallApp,
    deleteDownloadRecord,
    refreshInstalled,
  } = useInstalledApps();

  const [downloads, setDownloads] = useState<DownloadRecord[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [uninstallingId, setUninstallingId] = useState<string | null>(null);
  const [deletingHistoryId, setDeletingHistoryId] = useState<string | null>(null);
  const [launchedItem, setLaunchedItem] =
    useState<LaunchedLibraryItem | null>(null);
  const [error, setError] = useState("");

  const loadDownloads = useCallback(async () => {
    if (!authReady || !user) {
      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");
    try {
      const [records] = await Promise.all([
        getUserDownloadHistory(user.uid),
        refreshInstalled(),
      ]);
      setDownloads(records);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Download History लोड नहीं हो सकी।"
      );
    } finally {
      setLoading(false);
    }
  }, [authReady, refreshInstalled, user]);

  useEffect(() => {
    void loadDownloads();
  }, [loadDownloads]);

  const liveAppIds = useMemo(
    () => new Set(liveApps.map((app) => app.id)),
    [liveApps]
  );

  // Automatically remove any history entries belonging to apps deleted from the App Store
  useEffect(() => {
    if (!storeCatalogReady || !user || downloads.length === 0) return;
    const orphans = downloads.filter((item) => !liveAppIds.has(item.appId));
    if (orphans.length === 0) return;

    setDownloads((prev) => prev.filter((item) => liveAppIds.has(item.appId)));
    for (const orphan of orphans) {
      void deleteDownloadHistoryEntry(orphan.id, orphan.appId, user, false).catch(
        () => undefined
      );
    }
  }, [downloads, liveAppIds, storeCatalogReady, user]);

  useEffect(() => {
    if (storeCatalogReady && launchedItem && !liveAppIds.has(launchedItem.appId)) {
      setLaunchedItem(null);
    }
  }, [launchedItem, liveAppIds, storeCatalogReady]);

  const activeInstalledRecords = useMemo(
    () =>
      storeCatalogReady
        ? installedRecords.filter((item) => liveAppIds.has(item.appId))
        : installedRecords,
    [installedRecords, liveAppIds, storeCatalogReady]
  );

  const activeDownloads = useMemo(
    () =>
      storeCatalogReady
        ? downloads.filter((item) => liveAppIds.has(item.appId))
        : downloads,
    [downloads, liveAppIds, storeCatalogReady]
  );

  const filteredInstalled = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return activeInstalledRecords;
    return activeInstalledRecords.filter(
      (item) =>
        item.appName.toLowerCase().includes(q) ||
        item.appCategory.toLowerCase().includes(q)
    );
  }, [activeInstalledRecords, search]);

  const filteredDownloads = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return activeDownloads;
    return activeDownloads.filter(
      (item) =>
        item.appName.toLowerCase().includes(q) ||
        item.appCategory.toLowerCase().includes(q)
    );
  }, [activeDownloads, search]);

  async function handleInstallFromLibrary(appId: string) {
    if (isInstalled(appId)) {
      onNotify(
        "यह ऐप/गेम पहले से इंस्टॉल है। दोबारा इंस्टॉल करने से पहले इसे Uninstall करें।",
        "info"
      );
      return;
    }

    setDownloadingId(appId);
    setError("");
    try {
      const app = await getApprovedAppById(appId);
      if (!app) {
        onNotify("यह ऐप या गेम अब स्टोर में उपलब्ध नहीं है।", "error");
        return;
      }
      const itemLabel = getStoreItemLabel(app.category, "hi");
      const res = await installApp(app);
      onNotify(
        `${app.name} ${itemLabel} सीधे आपके होम विंडो पर इंस्टॉल हो गया।`,
        "success"
      );
      if (res.recordedInHistory) {
        await onRefreshStore?.();
      }
      await loadDownloads();
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : "इंस्टॉल शुरू नहीं हो पाया।",
        "error"
      );
    } finally {
      setDownloadingId(null);
    }
  }

  async function handleUninstall(
    appId: string,
    appName: string,
    appCategory: string
  ) {
    const itemLabel = getStoreItemLabel(appCategory, "hi");
    setUninstallingId(appId);
    setError("");
    try {
      await uninstallApp(appId);
      if (launchedItem?.appId === appId) {
        setLaunchedItem(null);
      }
      onNotify(
        `${appName} ${itemLabel} अनइंस्टॉल कर दिया गया। अब आप चाहें तो इसे फिर से इंस्टॉल कर सकते हैं।`,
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
  }

  async function handleDeleteHistoryItem(item: DownloadRecord) {
    const itemLabel = getStoreItemLabel(item.appCategory, "hi");
    setDeletingHistoryId(item.id);
    setError("");
    try {
      const wasInstalled = await deleteDownloadRecord(item.id, item.appId);
      setDownloads((prev) => prev.filter((d) => d.id !== item.id));
      if (wasInstalled && launchedItem?.appId === item.appId) {
        setLaunchedItem(null);
      }
      onNotify(
        wasInstalled
          ? `${item.appName} ${itemLabel} अनइंस्टॉल कर दिया गया और डाउनलोड हिस्ट्री से डिलीट हो गया।`
          : `${item.appName} डाउनलोड हिस्ट्री से डिलीट कर दिया गया।`,
        "info"
      );
    } catch (err) {
      onNotify(
        err instanceof Error
          ? err.message
          : "डाउनलोड हिस्ट्री से डिलीट नहीं हो पाया।",
        "error"
      );
    } finally {
      setDeletingHistoryId(null);
    }
  }

  function formatDate(dateValue: string) {
    if (!dateValue) return "तारीख उपलब्ध नहीं";
    const date = new Date(dateValue);
    if (Number.isNaN(date.getTime())) return "तारीख उपलब्ध नहीं";
    return date.toLocaleString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  }

  if (loading) {
    return (
      <section className="min-h-[280px] rounded-2xl bg-[#111827] border border-[#23314b] flex flex-col items-center justify-center p-8 text-[#94a3b8]">
        <RefreshCw size={28} className="animate-spin text-[#3b82f6] mb-3" />
        <h3 className="text-base font-bold text-white">
          My Library लोड हो रही है...
        </h3>
      </section>
    );
  }

  const hasAnyRecords =
    activeInstalledRecords.length > 0 || activeDownloads.length > 0;

  return (
    <section className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-6 rounded-2xl bg-[#111827] border border-[#23314b]">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-[#172136] text-[#60a5fa] grid place-items-center shrink-0">
            <History size={22} />
          </div>
          <div>
            <h2 className="text-lg font-bold text-white">My App Library</h2>
            <p className="text-xs sm:text-sm text-[#94a3b8] mt-0.5 tabular-nums">
              {activeInstalledRecords.length.toLocaleString("en-IN")} इंस्टॉल किए गए ऐप्स/गेम्स ·{" "}
              {activeDownloads.length.toLocaleString("en-IN")} डाउनलोड रिकॉर्ड
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void loadDownloads()}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#172136] hover:bg-[#1e2b45] border border-[#23314b] text-xs font-semibold text-[#e2e8f0] whitespace-nowrap shrink-0"
        >
          <RefreshCw size={15} />
          Refresh Library
        </button>
      </div>

      {hasAnyRecords && (
        <div className="flex items-center gap-2.5 px-4 py-2.5 rounded-xl bg-[#111827] border border-[#23314b]">
          <Search size={17} className="text-[#7e91b2] shrink-0" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="अपनी लाइब्रेरी में ऐप या गेम खोजें..."
            aria-label="Filter library"
            className="flex-1 min-w-0 bg-transparent text-sm text-white placeholder-[#7e91b2] focus:outline-none"
          />
        </div>
      )}

      {error && (
        <div className="p-4 rounded-xl bg-[#421e2a] border border-[#873747] text-[#ffabb5] text-sm">
          {error}
        </div>
      )}

      {/* Currently Installed Apps & Games (Home Window Active) */}
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-base font-bold text-white inline-flex items-center gap-2">
            <Home size={16} className="text-emerald-400" />
            Installed on Home Window ({filteredInstalled.length})
          </h3>
          <span className="text-xs text-[#94a3b8]">
            री-इंस्टॉल करने से पहले यहाँ से Uninstall करें
          </span>
        </div>

        {filteredInstalled.length === 0 ? (
          <div className="rounded-2xl bg-[#111827] border border-[#23314b] p-6 text-center text-sm text-[#94a3b8]">
            {activeInstalledRecords.length === 0
              ? "अभी आपके होम विंडो पर कोई ऐप या गेम इंस्टॉल नहीं है।"
              : "इस खोज के लिए कोई इंस्टॉल ऐप या गेम नहीं मिला।"}
          </div>
        ) : (
          <div className="rounded-2xl bg-[#111827] border border-emerald-500/30 divide-y divide-[#1e293b] overflow-hidden">
            {filteredInstalled.map((item) => {
              const matchedApp = liveApps.find((a) => a.id === item.appId);
              const itemTypeEn = getStoreItemLabel(item.appCategory, "en");
              return (
                <article
                  key={`installed-${item.appId}`}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 px-5 py-4 hover:bg-[#172136]/50 transition-colors"
                >
                  <div className="flex items-center gap-4 min-w-0">
                    <AppIcon
                      app={{
                        name: item.appName,
                        iconUrl: matchedApp?.iconUrl ?? null,
                        packageName: matchedApp?.packageName ?? "",
                        category: item.appCategory,
                      }}
                      size="sm"
                    />

                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h4 className="text-sm sm:text-base font-bold text-white truncate">
                          {item.appName}
                        </h4>
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-500/30 text-[11px] font-bold text-emerald-300">
                          <CheckCircle2 size={11} />
                          Installed
                        </span>
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[#94a3b8] tabular-nums">
                        <span>{item.appCategory}</span>
                        <span aria-hidden="true">·</span>
                        <span>{itemTypeEn}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono">v{item.appVersion}</span>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1">
                          <Calendar size={12} />
                          {formatDate(item.installedAt)}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        setLaunchedItem({
                          appId: item.appId,
                          appName: item.appName,
                          appCategory: item.appCategory,
                          appVersion: item.appVersion,
                          iconUrl: matchedApp?.iconUrl ?? null,
                          packageName: matchedApp?.packageName ?? "",
                        })
                      }
                      className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-colors whitespace-nowrap"
                    >
                      <Play size={13} />
                      Open {itemTypeEn}
                    </button>
                    <button
                      type="button"
                      disabled={uninstallingId === item.appId}
                      onClick={() =>
                        void handleUninstall(
                          item.appId,
                          item.appName,
                          item.appCategory
                        )
                      }
                      className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-[#a83245] hover:bg-[#c43d52] disabled:opacity-50 text-white text-xs font-bold transition-colors whitespace-nowrap"
                    >
                      <Trash2 size={14} />
                      {uninstallingId === item.appId
                        ? "Uninstalling..."
                        : `Uninstall ${itemTypeEn}`}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      {/* Download History */}
      <div className="space-y-3">
        <h3 className="text-base font-bold text-white inline-flex items-center gap-2">
          <History size={16} className="text-[#60a5fa]" />
          Download History ({filteredDownloads.length})
        </h3>

        {filteredDownloads.length === 0 ? (
          <div className="min-h-[220px] rounded-2xl bg-[#111827] border border-[#23314b] flex flex-col items-center justify-center text-center p-8">
            <PackageOpen size={42} className="text-[#3b82f6] mb-3" />
            <h4 className="text-lg font-bold text-white mb-1">
              {activeDownloads.length === 0
                ? "अभी कोई Download रिकॉर्ड नहीं है"
                : "कोई मिलान नहीं मिला"}
            </h4>
            <p className="text-sm text-[#94a3b8]">
              {activeDownloads.length === 0
                ? "Storefront से जो ऐप्स या गेम्स आप इंस्टॉल करेंगे वे यहाँ दिखाई देंगे।"
                : "दूसरा नाम टाइप करके देखें।"}
            </p>
          </div>
        ) : (
          <div className="rounded-2xl bg-[#111827] border border-[#23314b] divide-y divide-[#1e293b] overflow-hidden">
            {filteredDownloads.map((item) => {
              const matchedApp = liveApps.find((a) => a.id === item.appId);
              const currentlyInstalled = isInstalled(item.appId);
              const itemTypeEn = getStoreItemLabel(item.appCategory, "en");
              return (
                <article
                  key={item.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 px-5 py-4 hover:bg-[#172136]/50 transition-colors"
                >
                  <div className="flex items-center gap-4 min-w-0">
                    <AppIcon
                      app={{
                        name: item.appName,
                        iconUrl: matchedApp?.iconUrl ?? null,
                        packageName: matchedApp?.packageName ?? "",
                        category: item.appCategory,
                      }}
                      size="sm"
                    />

                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h4 className="text-sm sm:text-base font-bold text-white truncate">
                          {item.appName}
                        </h4>
                        {currentlyInstalled && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-500/30 text-[11px] font-bold text-emerald-300">
                            <CheckCircle2 size={11} />
                            Installed
                          </span>
                        )}
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[#94a3b8] tabular-nums">
                        <span>{item.appCategory}</span>
                        <span aria-hidden="true">·</span>
                        <span>{itemTypeEn}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono">v{item.appVersion}</span>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1">
                          <Calendar size={12} />
                          {formatDate(item.downloadedAt)}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {currentlyInstalled ? (
                      <>
                        <span className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-emerald-950/50 border border-emerald-500/40 text-emerald-300 text-xs font-bold whitespace-nowrap">
                          <CheckCircle2 size={13} />
                          Installed
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setLaunchedItem({
                              appId: item.appId,
                              appName: item.appName,
                              appCategory: item.appCategory,
                              appVersion: item.appVersion,
                              iconUrl: matchedApp?.iconUrl ?? null,
                              packageName: matchedApp?.packageName ?? "",
                            })
                          }
                          className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-colors whitespace-nowrap"
                        >
                          <Play size={13} />
                          Open
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        disabled={downloadingId === item.appId}
                        onClick={() => void handleInstallFromLibrary(item.appId)}
                        className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-bold transition-colors whitespace-nowrap"
                      >
                        <Download size={14} />
                        {downloadingId === item.appId
                          ? "Installing..."
                          : `Install ${itemTypeEn}`}
                      </button>
                    )}

                    <button
                      type="button"
                      disabled={deletingHistoryId === item.id}
                      onClick={() => void handleDeleteHistoryItem(item)}
                      className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#421e2a] hover:bg-[#5c2638] border border-[#873747] disabled:opacity-50 text-[#ffabb5] text-xs font-bold transition-colors whitespace-nowrap"
                    >
                      <Trash2 size={13} />
                      {deletingHistoryId === item.id ? "Deleting..." : "Delete"}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      {launchedItem && (
        <InstalledAppLauncherModal
          appId={launchedItem.appId}
          appName={launchedItem.appName}
          appCategory={launchedItem.appCategory}
          appVersion={launchedItem.appVersion}
          iconUrl={launchedItem.iconUrl}
          packageName={launchedItem.packageName}
          uninstalling={uninstallingId === launchedItem.appId}
          onClose={() => setLaunchedItem(null)}
          onUninstall={() =>
            handleUninstall(
              launchedItem.appId,
              launchedItem.appName,
              launchedItem.appCategory
            )
          }
        />
      )}
    </section>
  );
}
