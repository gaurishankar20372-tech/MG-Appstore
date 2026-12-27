import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Calendar,
  Download,
  History,
  PackageOpen,
  RefreshCw,
  Search,
} from "lucide-react";
import AppIcon from "../components/AppIcon";
import { useAuth } from "../context/AuthContext";
import {
  getApprovedAppById,
  getUserDownloadHistory,
  recordAppDownload,
} from "../services/firestoreService";
import type { DownloadRecord, StoreApp } from "../types/store";

interface DownloadsPageProps {
  liveApps?: StoreApp[];
  onNotify: (message: string, tone?: "success" | "error" | "info") => void;
}

export default function DownloadsPage({
  liveApps = [],
  onNotify,
}: DownloadsPageProps) {
  const { user, authReady } = useAuth();
  const [downloads, setDownloads] = useState<DownloadRecord[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [error, setError] = useState("");

  const loadDownloads = useCallback(async () => {
    if (!authReady || !user) {
      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");
    try {
      const records = await getUserDownloadHistory(user.uid);
      setDownloads(records);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Download History लोड नहीं हो सकी।"
      );
    } finally {
      setLoading(false);
    }
  }, [authReady, user]);

  useEffect(() => {
    void loadDownloads();
  }, [loadDownloads]);

  const filteredDownloads = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return downloads;
    return downloads.filter(
      (item) =>
        item.appName.toLowerCase().includes(q) ||
        item.appCategory.toLowerCase().includes(q)
    );
  }, [downloads, search]);

  async function handleDownloadAgain(appId: string) {
    setDownloadingId(appId);
    setError("");
    try {
      const app = await getApprovedAppById(appId);
      if (!app) {
        onNotify("यह ऐप अब स्टोर में उपलब्ध नहीं है।", "error");
        return;
      }
      await recordAppDownload(app, user);
      onNotify(`${app.name} APK फिर से डाउनलोड शुरू हो गया।`, "success");
      await loadDownloads();
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : "Download शुरू नहीं हो पाया।",
        "error"
      );
    } finally {
      setDownloadingId(null);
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
              {downloads.length.toLocaleString("en-IN")} डाउनलोड रिकॉर्ड आपके अकाउंट से जुड़े हैं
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

      {downloads.length > 0 && (
        <div className="flex items-center gap-2.5 px-4 py-2.5 rounded-xl bg-[#111827] border border-[#23314b]">
          <Search size={17} className="text-[#7e91b2] shrink-0" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="अपनी लाइब्रेरी में ऐप खोजें..."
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

      {filteredDownloads.length === 0 ? (
        <div className="min-h-[260px] rounded-2xl bg-[#111827] border border-[#23314b] flex flex-col items-center justify-center text-center p-8">
          <PackageOpen size={42} className="text-[#3b82f6] mb-3" />
          <h3 className="text-lg font-bold text-white mb-1">
            {downloads.length === 0
              ? "अभी कोई Download नहीं है"
              : "कोई मिलान नहीं मिला"}
          </h3>
          <p className="text-sm text-[#94a3b8]">
            {downloads.length === 0
              ? "Storefront से जो ऐप्स आप डाउनलोड करेंगे वे यहाँ दिखाई देंगे।"
              : "दूसरा नाम टाइप करके देखें।"}
          </p>
        </div>
      ) : (
        <div className="rounded-2xl bg-[#111827] border border-[#23314b] divide-y divide-[#1e293b] overflow-hidden">
          {filteredDownloads.map((item) => {
            const matchedApp = liveApps.find((a) => a.id === item.appId);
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
                  <h4 className="text-sm sm:text-base font-bold text-white truncate">
                    {item.appName}
                  </h4>
                  <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[#94a3b8] tabular-nums">
                    <span>{item.appCategory}</span>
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

              <button
                type="button"
                disabled={downloadingId === item.appId}
                onClick={() => void handleDownloadAgain(item.appId)}
                className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-bold transition-colors whitespace-nowrap shrink-0"
              >
                <Download size={14} />
                {downloadingId === item.appId ? "Preparing..." : "Reinstall APK"}
              </button>
            </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
