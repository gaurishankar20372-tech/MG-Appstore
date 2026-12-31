import { useCallback, useEffect, useState } from "react";
import {
  Code2,
  Download,
  FileText,
  Globe,
  Grid3X3,
  Home,
  Layers,
  Menu,
  Scale,
  ShieldCheck,
  Store,
  User,
  X,
} from "lucide-react";
import AppDetailModal from "./components/AppDetailModal";
import LanguagePickerModal from "./components/LanguagePickerModal";
import OfflineBanner from "./components/OfflineBanner";
import PWAInstallButton from "./components/PWAInstallButton";
import { useAuth } from "./context/AuthContext";
import { useInstalledApps } from "./context/InstalledAppsContext";
import { useLanguage } from "./context/LanguageContext";
import { testConnection } from "./firebase";
import {
  getApprovedAppById,
  getApprovedApps,
  getSafeApkDownloadFilename,
} from "./services/firestoreService";
import type { AppRoute, StoreApp, StoreStats } from "./types/store";
import { getStoreItemLabel } from "./utils/appVisuals";
import { isRealApkDownloadUrl } from "./utils/mediaProcessor";
import HomePage from "./pages/HomePage";
import AppsPage from "./pages/AppsPage";
import CategoriesPage from "./pages/CategoriesPage";
import DownloadsPage from "./pages/DownloadsPage";
import DeveloperPage from "./pages/DeveloperPage";
import AdminPage from "./pages/AdminPage";
import ProfilePage from "./pages/ProfilePage";
import AuthPage from "./pages/AuthPage";
import LegalPage from "./pages/LegalPage";

interface ToastState {
  message: string;
  tone: "success" | "error" | "info";
}

const PAGE_TITLES: Record<AppRoute, { title: string; subtitle: string }> = {
  home: {
    title: "Discover Android Apps",
    subtitle: "MG Shankar Tech · Curated Storefront",
  },
  apps: {
    title: "Apps & Games",
    subtitle: "Browse, filter, and install verified Apps & Games",
  },
  categories: {
    title: "Store Categories",
    subtitle: "Explore every category across MG AppStore",
  },
  downloads: {
    title: "My App Library",
    subtitle: "Your installed Apps & Games, download history & uninstall controls",
  },
  developer: {
    title: "Developer Studio",
    subtitle: "Apply for a Developer ID, scan builds for safety, and publish Apps & Games",
  },
  admin: {
    title: "Moderation Desk",
    subtitle: "Review app submissions and manage developer access",
  },
  profile: {
    title: "Account Profile",
    subtitle: "Manage your MG AppStore identity and session",
  },
  auth: {
    title: "Login / Create Account",
    subtitle: "Login with Google or Email, or create a new MG AppStore account",
  },
  terms: {
    title: "Terms & Conditions",
    subtitle: "MG AppStore · Store Usage & Developer Publishing Terms",
  },
  privacy: {
    title: "Privacy Policy & Rules",
    subtitle: "MG AppStore · Data Safety, App & Game Security & Privacy Rules",
  },
};

function getInitialRouteFromLocation(): AppRoute {
  if (typeof window === "undefined") return "home";
  const hash = window.location.hash.replace(/^#/, "").toLowerCase();
  if (hash === "terms") return "terms";
  if (hash === "privacy") return "privacy";
  return "home";
}

export default function App() {
  const { user, authReady, isAuthenticated, loading, logout, refreshUser } =
    useAuth();
  const {
    isInstalled,
    installApp,
    pruneMissingApps,
    refreshInstalled,
    lastStartedDownload,
    clearLastStartedDownload,
  } = useInstalledApps();
  const { language, languageInfo, pickerOpen, setPickerOpen } = useLanguage();

  const [activePage, setActivePage] = useState<AppRoute>(
    getInitialRouteFromLocation
  );
  const [legalReturnRoute, setLegalReturnRoute] = useState<AppRoute | null>(
    null
  );
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [appsSearch, setAppsSearch] = useState("");
  const [appsCategory, setAppsCategory] = useState("");
  const [liveApps, setLiveApps] = useState<StoreApp[]>([]);
  const [storeCatalogReady, setStoreCatalogReady] = useState(false);
  const [stats, setStats] = useState<StoreStats>({
    totalApps: 0,
    totalDownloads: 0,
  });
  const [toast, setToast] = useState<ToastState | null>(null);
  const [deepLinkedApp, setDeepLinkedApp] = useState<StoreApp | null>(null);
  const [deepLinkDownloadingId, setDeepLinkDownloadingId] = useState<
    string | null
  >(null);
  const [initialReviewAppId, setInitialReviewAppId] = useState<string | null>(
    () => {
      if (typeof window === "undefined") return null;
      const reviewId = (
        new URLSearchParams(window.location.search).get("review") || ""
      ).trim();
      return /^[a-zA-Z0-9_-]{1,128}$/.test(reviewId) ? reviewId : null;
    }
  );

  const notify = useCallback(
    (message: string, tone: "success" | "error" | "info" = "info") => {
      setToast({ message, tone });
    },
    []
  );

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 4500);
    return () => clearTimeout(timer);
  }, [toast]);

  const refreshStore = useCallback(async () => {
    try {
      const list = await getApprovedApps();
      setLiveApps(list);
      setStats({
        totalApps: list.length,
        totalDownloads: list.reduce((sum, a) => sum + a.downloads, 0),
      });
      if (list.length < 250) {
        setStoreCatalogReady(true);
        pruneMissingApps(new Set(list.map((a) => a.id)));
      }
    } catch {
      // Storefront handles showcase fallback cleanly
    }
  }, [pruneMissingApps]);

  useEffect(() => {
    void refreshStore();
  }, [refreshStore]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const handleOnline = () => {
      void testConnection();
      void refreshStore();
      void refreshUser().catch(() => undefined);
      void refreshInstalled();
    };
    window.addEventListener("online", handleOnline);
    return () => window.removeEventListener("online", handleOnline);
  }, [refreshInstalled, refreshStore, refreshUser]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const appId = (params.get("app") || "").trim();
    if (!appId || !/^[a-zA-Z0-9_-]{1,128}$/.test(appId)) return;

    let active = true;
    getApprovedAppById(appId)
      .then((found) => {
        if (!active) return;
        if (found) {
          setDeepLinkedApp(found);
        } else {
          notify("शेयर किया गया ऐप उपलब्ध नहीं है या पब्लिश नहीं हुआ है।", "info");
          params.delete("app");
          const qs = params.toString();
          window.history.replaceState(
            null,
            "",
            window.location.pathname + (qs ? `?${qs}` : "") + window.location.hash
          );
        }
      })
      .catch(() => {
        // ignore invalid deep-link lookup failures
      });

    return () => {
      active = false;
    };
  }, [notify]);

  useEffect(() => {
    if (!authReady || !initialReviewAppId) return;
    if (user?.role === "admin") {
      setActivePage("admin");
      if (typeof window !== "undefined") {
        const params = new URLSearchParams(window.location.search);
        if (params.has("review")) {
          params.delete("review");
          const qs = params.toString();
          window.history.replaceState(
            null,
            "",
            window.location.pathname + (qs ? `?${qs}` : "") + window.location.hash
          );
        }
      }
      return;
    }

    if (!user) {
      setActivePage("auth");
      notify(
        "Admin चेक लिंक खोलने के लिए कृपया अपने Admin खाते से Sign In करें।",
        "info"
      );
      return;
    }

    setInitialReviewAppId(null);
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      if (params.has("review")) {
        params.delete("review");
        const qs = params.toString();
        window.history.replaceState(
          null,
          "",
          window.location.pathname + (qs ? `?${qs}` : "") + window.location.hash
        );
      }
    }
    notify("यह चेक लिंक केवल Store Admin के लिए उपलब्ध है।", "error");
  }, [authReady, initialReviewAppId, notify, user]);

  useEffect(() => {
    if (!lastStartedDownload) return;
    const timer = setTimeout(() => clearLastStartedDownload(), 20000);
    return () => clearTimeout(timer);
  }, [clearLastStartedDownload, lastStartedDownload]);

  const closeDeepLinkedApp = useCallback(() => {
    setDeepLinkedApp(null);
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      if (params.has("app")) {
        params.delete("app");
        const qs = params.toString();
        window.history.replaceState(
          null,
          "",
          window.location.pathname + (qs ? `?${qs}` : "") + window.location.hash
        );
      }
    }
  }, []);

  useEffect(() => {
    if (!storeCatalogReady || !deepLinkedApp) return;
    const updated = liveApps.find((a) => a.id === deepLinkedApp.id);
    if (!updated) {
      closeDeepLinkedApp();
    } else if (updated !== deepLinkedApp) {
      setDeepLinkedApp(updated);
    }
  }, [closeDeepLinkedApp, deepLinkedApp, liveApps, storeCatalogReady]);

  async function handleDeepLinkDownload(app: StoreApp) {
    const itemLabel = getStoreItemLabel(app.category, "hi");
    if (isInstalled(app.id)) {
      notify(
        `${app.name} पहले से इंस्टॉल है। दोबारा इंस्टॉल करने से पहले My Library से Uninstall करें।`,
        "info"
      );
      return;
    }
    setDeepLinkDownloadingId(app.id);
    try {
      const res = await installApp(app);
      notify(
        res.recordedInHistory
          ? `${app.name} ${itemLabel} सीधे आपके होम विंडो पर इंस्टॉल हो गया और My Library में सेव हो गया।`
          : `${app.name} ${itemLabel} सीधे आपके होम विंडो पर इंस्टॉल हो गया!`,
        "success"
      );
      if (res.recordedInHistory) {
        setDeepLinkedApp((prev) =>
          prev && prev.id === app.id
            ? { ...prev, downloads: prev.downloads + 1 }
            : prev
        );
        await refreshStore();
      }
    } catch (err) {
      notify(
        err instanceof Error ? err.message : "इंस्टॉल शुरू नहीं हो पाया।",
        "error"
      );
    } finally {
      setDeepLinkDownloadingId(null);
    }
  }

  useEffect(() => {
    const syncFromHash = () => {
      const hash = window.location.hash.replace(/^#/, "").toLowerCase();
      if (hash === "terms" || hash === "privacy") {
        setActivePage(hash);
      }
    };
    window.addEventListener("hashchange", syncFromHash);
    return () => window.removeEventListener("hashchange", syncFromHash);
  }, []);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mobileMenuOpen]);

  const navigate = useCallback(
    (
      page: AppRoute,
      options?: { category?: string; search?: string }
    ) => {
      if (options?.search !== undefined) {
        setAppsSearch(options.search);
      }
      if (options?.category !== undefined) {
        setAppsCategory(options.category);
      }

      const protectedPages: AppRoute[] = [
        "downloads",
        "developer",
        "admin",
        "profile",
      ];

      if (protectedPages.includes(page) && !isAuthenticated) {
        setActivePage("auth");
        notify("इस सेक्शन को देखने के लिए पहले Sign In करें।", "info");
        setMobileMenuOpen(false);
        return;
      }

      if (page === "admin" && user?.role !== "admin") {
        notify("यह पेज केवल Admin के लिए है।", "error");
        setMobileMenuOpen(false);
        return;
      }

      if (typeof window !== "undefined") {
        if (page === "terms" || page === "privacy") {
          window.history.replaceState(null, "", `#${page}`);
        } else if (window.location.hash) {
          window.history.replaceState(null, "", window.location.pathname + window.location.search);
        }
      }

      if (page !== "terms" && page !== "privacy") {
        setLegalReturnRoute(null);
      }
      setActivePage(page);
      setMobileMenuOpen(false);
    },
    [isAuthenticated, notify, user?.role]
  );

  const openLegalFromRoute = useCallback(
    (mode: "terms" | "privacy", returnTo: AppRoute) => {
      setLegalReturnRoute(returnTo);
      if (typeof window !== "undefined") {
        window.history.replaceState(null, "", `#${mode}`);
      }
      setActivePage(mode);
      setMobileMenuOpen(false);
    },
    []
  );

  async function handleLogout() {
    await logout();
    setActivePage("home");
    notify("आप सफलतापूर्वक लॉगआउट हो गए हैं।", "info");
  }

  const desktopNavLinks: { id: AppRoute; label: string }[] = [
    { id: "home", label: "Store" },
    { id: "apps", label: "Apps" },
    { id: "categories", label: "Categories" },
    { id: "downloads", label: "Library" },
    { id: "developer", label: "Developer" },
    ...(user?.role === "admin"
      ? [{ id: "admin" as AppRoute, label: "Admin" }]
      : []),
  ];

  const mobileBottomNav = [
    { id: "home" as AppRoute, label: "Store", icon: Home },
    { id: "apps" as AppRoute, label: "Apps", icon: Grid3X3 },
    { id: "categories" as AppRoute, label: "Categories", icon: Layers },
    { id: "downloads" as AppRoute, label: "Library", icon: Download },
  ];

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0a0f1c] flex flex-col items-center justify-center text-center p-6">
        <Store size={38} className="text-emerald-400 mb-4" />
        <h3 className="text-lg font-bold text-white">MG AppStore लोड हो रहा है...</h3>
      </div>
    );
  }

  const currentHeading = PAGE_TITLES[activePage] || PAGE_TITLES.home;

  return (
    <div className="min-h-screen bg-[#0a0f1c] text-[#edf2fb] flex flex-col pb-16 lg:pb-0">
      {/* 3-Zone App Store Top Bar */}
      <header className="h-[68px] px-4 sm:px-8 flex items-center justify-between gap-8 bg-[#0f1628]/95 backdrop-blur-md border-b border-[#1e293b] sticky top-0 z-30">
        {/* Zone 1: Brand Wordmark */}
        <button
          type="button"
          onClick={() => navigate("home")}
          className="flex items-center gap-2.5 text-left whitespace-nowrap shrink-0"
        >
          <div className="w-9 h-9 rounded-xl grid place-items-center bg-gradient-to-br from-[#2563eb] to-emerald-500 text-white shrink-0">
            <Store size={19} />
          </div>
          <span className="font-display text-lg font-extrabold tracking-tight text-white">
            MG AppStore
          </span>
        </button>

        {/* Zone 2: Clean Single-Line Nav Links */}
        <nav
          aria-label="Primary Store Navigation"
          className="hidden lg:flex items-center gap-7 text-sm font-medium"
        >
          {desktopNavLinks.map((item) => {
            const isActive = activePage === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigate(item.id)}
                className={`relative py-2 transition-colors whitespace-nowrap shrink-0 ${
                  isActive
                    ? "text-white font-semibold"
                    : "text-[#94a3b8] hover:text-white"
                }`}
              >
                {item.label}
                {isActive && (
                  <span className="absolute left-0 right-0 -bottom-[1px] h-0.5 bg-emerald-400 rounded-full" />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Primary Action, Install App & Language Switcher */}
        <div className="flex items-center gap-2 shrink-0">
          <PWAInstallButton
            variant="header"
            onInstalled={() =>
              notify("MG AppStore ऐप सफलतापूर्वक इंस्टॉल हो गया!", "success")
            }
          />

          <button
            type="button"
            onClick={() => setPickerOpen(true)}
            title="Change Store Language"
            aria-label="Choose app language"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#172136] hover:bg-[#1e2b45] border border-[#2a3957] text-xs font-semibold text-[#e2e8f0] transition-colors whitespace-nowrap shrink-0"
          >
            <Globe size={15} className="text-[#60a5fa] shrink-0" />
            <span className="uppercase" data-no-translate="true">
              {language ? languageInfo.code : "Lang"}
            </span>
          </button>

          {isAuthenticated ? (
            <button
              type="button"
              onClick={() => navigate("profile")}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#172136] hover:bg-[#1e2b45] border border-[#2a3957] text-white text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 max-w-[160px]"
            >
              <User size={15} className="text-emerald-400 shrink-0" />
              <span className="truncate">{user?.name || "Profile"}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => navigate("auth")}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#2563eb] hover:bg-[#1d4ed8] text-white text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0"
            >
              <User size={15} />
              Login / Sign In
            </button>
          )}

          <button
            type="button"
            className="p-2 rounded-xl text-[#94a3b8] hover:text-white hover:bg-[#172136] transition-colors"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label="Open store & legal menu"
          >
            {mobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </header>

      {/* Top-Right Three-Line Menu Drawer (Navigation + Official Legal Links) */}
      {mobileMenuOpen && (
        <>
          <div
            className="fixed inset-0 z-20 bg-black/30"
            aria-hidden="true"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="fixed inset-x-0 lg:left-auto lg:right-8 lg:w-80 top-[68px] z-30 bg-[#111827] border-b lg:border-x border-[#23314b] lg:rounded-b-2xl p-4 space-y-1.5 shadow-2xl">
          <button
            type="button"
            onClick={() => navigate("developer")}
            className="lg:hidden w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium text-[#e2e8f0] hover:bg-[#172136]"
          >
            <Code2 size={18} className="text-[#60a5fa]" />
            Developer Studio
          </button>
          {user?.role === "admin" && (
            <button
              type="button"
              onClick={() => navigate("admin")}
              className="lg:hidden w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium text-[#e2e8f0] hover:bg-[#172136]"
            >
              <ShieldCheck size={18} className="text-emerald-400" />
              Moderation Desk
            </button>
          )}
          <button
            type="button"
            onClick={() => navigate("profile")}
            className="lg:hidden w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium text-[#e2e8f0] hover:bg-[#172136]"
          >
            <User size={18} className="text-[#94a3b8]" />
            {isAuthenticated ? "My Profile" : "Login / Sign In"}
          </button>

          <div className="lg:hidden my-2 border-t border-[#1e293b]" />

          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false);
              setPickerOpen(true);
            }}
            className="w-full flex items-center justify-between gap-3 px-4 py-3 rounded-xl text-sm font-medium text-[#e2e8f0] hover:bg-[#172136]"
          >
            <span className="inline-flex items-center gap-3">
              <Globe size={18} className="text-[#60a5fa] shrink-0" />
              Language / भाषा चुनें
            </span>
            <span
              className="text-xs font-mono text-emerald-400"
              data-no-translate="true"
            >
              {language ? languageInfo.nativeName : "Default"}
            </span>
          </button>
          <div className="my-1.5 border-t border-[#1e293b]" />

          <PWAInstallButton
            variant="menu"
            onInstalled={() => {
              setMobileMenuOpen(false);
              notify("MG AppStore ऐप सफलतापूर्वक इंस्टॉल हो गया!", "success");
            }}
          />

          <p className="px-4 pt-1 pb-1 text-[11px] font-semibold tracking-wider text-[#7e91b2] uppercase">
            Legal &amp; Policies
          </p>

          <a
            href="#terms"
            onClick={(e) => {
              e.preventDefault();
              navigate("terms");
            }}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-colors ${
              activePage === "terms"
                ? "bg-[#172542] text-white"
                : "text-[#e2e8f0] hover:bg-[#172136]"
            }`}
          >
            <Scale size={18} className="text-[#60a5fa] shrink-0" />
            Terms &amp; Conditions
          </a>

          <a
            href="#privacy"
            onClick={(e) => {
              e.preventDefault();
              navigate("privacy");
            }}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-colors ${
              activePage === "privacy"
                ? "bg-[#123d32]/60 text-white"
                : "text-[#e2e8f0] hover:bg-[#172136]"
            }`}
          >
            <FileText size={18} className="text-emerald-400 shrink-0" />
            Privacy Policy &amp; Rules
          </a>
          </div>
        </>
      )}

      {/* Main Storefront Viewport */}
      <main className="flex-1 w-full max-w-[1320px] mx-auto px-4 sm:px-8 py-7 sm:py-9 flex flex-col">
        {toast && (
          <div
            role="status"
            className={`mb-6 px-4 py-3 rounded-xl border text-sm flex items-center justify-between gap-4 ${
              toast.tone === "error"
                ? "bg-[#421e2a] border-[#873747] text-[#ffabb5]"
                : toast.tone === "success"
                  ? "bg-[#123d32] border-[#1b7654] text-[#8ef0bd]"
                  : "bg-[#18294a] border-[#344b78] text-[#cfe0ff]"
            }`}
          >
            <span>{toast.message}</span>
            <button
              type="button"
              onClick={() => setToast(null)}
              aria-label="Dismiss notification"
              className="p-1 rounded-md hover:bg-white/10"
            >
              <X size={15} />
            </button>
          </div>
        )}

        {lastStartedDownload &&
          isRealApkDownloadUrl(lastStartedDownload.apkUrl) && (
            <div
              role="region"
              aria-label="Direct Mobile Download"
              className="mb-6 px-4 py-3 rounded-xl bg-[#123d32]/85 border border-emerald-500/50 text-xs sm:text-sm text-[#d1fae5] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <Download size={17} className="text-emerald-400 shrink-0" />
                <span className="truncate">
                  <strong className="text-white">
                    {lastStartedDownload.name}
                  </strong>{" "}
                  सीधे आपके मोबाइल में डाउनलोड हो रहा है। यदि डाउनलोड अपने आप न दिखे, तो यहाँ टैप करें:
                </span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <a
                  href={lastStartedDownload.apkUrl!.trim()}
                  download={getSafeApkDownloadFilename(lastStartedDownload)}
                  target={
                    lastStartedDownload.apkUrl!.trim().startsWith("/api/apks/")
                      ? undefined
                      : "_blank"
                  }
                  rel={
                    lastStartedDownload.apkUrl!.trim().startsWith("/api/apks/")
                      ? undefined
                      : "noopener noreferrer"
                  }
                  onClick={() => clearLastStartedDownload()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold whitespace-nowrap"
                >
                  <Download size={13} />
                  Download to Phone
                </a>
                <button
                  type="button"
                  onClick={() => clearLastStartedDownload()}
                  aria-label="Close download bar"
                  className="p-1.5 rounded-lg hover:bg-white/10 text-[#a7f3d0]"
                >
                  <X size={15} />
                </button>
              </div>
            </div>
          )}

        <div className="mb-7 flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
              {currentHeading.title}
            </h1>
            <p className="text-xs sm:text-sm text-[#94a3b8] mt-1">
              {currentHeading.subtitle}
            </p>
          </div>
        </div>

        <div className="flex-1">
          {activePage === "home" && (
            <HomePage
              liveApps={liveApps}
              storeCatalogReady={storeCatalogReady}
              stats={stats}
              onNavigate={navigate}
              onNotify={notify}
              onRefreshStore={refreshStore}
            />
          )}

          {activePage === "apps" && (
            <AppsPage
              initialSearch={appsSearch}
              initialCategory={appsCategory}
              onStatsChange={setStats}
              onNotify={notify}
              onRequireAuth={() => navigate("auth")}
              onOpenLibrary={() => navigate("downloads")}
              onRefreshStore={refreshStore}
            />
          )}

          {activePage === "categories" && (
            <CategoriesPage
              liveApps={liveApps}
              onSelectCategory={(cat) =>
                navigate("apps", { category: cat, search: "" })
              }
            />
          )}

          {activePage === "downloads" && (
            <DownloadsPage
              liveApps={liveApps}
              storeCatalogReady={storeCatalogReady}
              onNotify={notify}
              onRefreshStore={refreshStore}
            />
          )}

          {activePage === "developer" && (
            <DeveloperPage
              onNotify={notify}
              onOpenLegal={(mode) => openLegalFromRoute(mode, "developer")}
              onRefreshStore={refreshStore}
              onSwitchAccount={() => {
                void (async () => {
                  if (isAuthenticated) {
                    await logout();
                  }
                  setActivePage("auth");
                })();
              }}
            />
          )}

          {activePage === "admin" && (
            <AdminPage
              initialReviewAppId={initialReviewAppId}
              onClearInitialReviewApp={() => setInitialReviewAppId(null)}
              onNotify={notify}
              onRefreshStore={refreshStore}
            />
          )}

          {activePage === "profile" && (
            <ProfilePage onNavigate={navigate} onLogout={handleLogout} />
          )}

          {activePage === "auth" && (
            <AuthPage
              onOpenLegal={(mode) => openLegalFromRoute(mode, "auth")}
              onSuccess={(next, signedInUser) => {
                setLegalReturnRoute(null);
                if (typeof window !== "undefined" && window.location.hash) {
                  window.history.replaceState(
                    null,
                    "",
                    window.location.pathname + window.location.search
                  );
                }
                setActivePage(next);
                if (!signedInUser.preferredLanguage) {
                  setPickerOpen(true);
                }
              }}
            />
          )}

          {activePage === "terms" && (
            <LegalPage
              mode="terms"
              onNavigate={navigate}
              onNotify={notify}
              onBack={
                legalReturnRoute
                  ? () => {
                      const dest = legalReturnRoute;
                      setLegalReturnRoute(null);
                      if (typeof window !== "undefined" && window.location.hash) {
                        window.history.replaceState(
                          null,
                          "",
                          window.location.pathname + window.location.search
                        );
                      }
                      setActivePage(dest);
                    }
                  : undefined
              }
              backLabel={
                legalReturnRoute === "auth"
                  ? "Back to Sign In"
                  : legalReturnRoute === "developer"
                    ? "Back to Developer Signup"
                    : undefined
              }
            />
          )}

          {activePage === "privacy" && (
            <LegalPage
              mode="privacy"
              onNavigate={navigate}
              onNotify={notify}
              onBack={
                legalReturnRoute
                  ? () => {
                      const dest = legalReturnRoute;
                      setLegalReturnRoute(null);
                      if (typeof window !== "undefined" && window.location.hash) {
                        window.history.replaceState(
                          null,
                          "",
                          window.location.pathname + window.location.search
                        );
                      }
                      setActivePage(dest);
                    }
                  : undefined
              }
              backLabel={
                legalReturnRoute === "auth"
                  ? "Back to Sign In"
                  : legalReturnRoute === "developer"
                    ? "Back to Developer Signup"
                    : undefined
              }
            />
          )}
        </div>

        <footer className="mt-14 pt-6 border-t border-[#1e293b] flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#7e91b2]">
          <p>© 2026 MG AppStore · MG Shankar Tech</p>
          <div className="flex flex-wrap items-center justify-center gap-4">
            <button
              type="button"
              onClick={() => navigate("apps", { category: "", search: "" })}
              className="hover:text-white transition-colors"
            >
              All Apps
            </button>
            <button
              type="button"
              onClick={() => navigate("developer")}
              className="hover:text-white transition-colors"
            >
              Developer Studio
            </button>
            <a
              href="#terms"
              onClick={(e) => {
                e.preventDefault();
                navigate("terms");
              }}
              className="hover:text-white transition-colors"
            >
              Terms &amp; Conditions
            </a>
            <a
              href="#privacy"
              onClick={(e) => {
                e.preventDefault();
                navigate("privacy");
              }}
              className="hover:text-white transition-colors"
            >
              Privacy Policy
            </a>
          </div>
        </footer>
      </main>

      {/* Mobile App Store Bottom Bar (<= 15% viewport height) */}
      <nav
        aria-label="Mobile Store Navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 h-16 bg-[#0f1628]/95 backdrop-blur-md border-t border-[#1e293b] grid grid-cols-4"
      >
        {mobileBottomNav.map((item) => {
          const Icon = item.icon;
          const isActive = activePage === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => navigate(item.id)}
              className={`flex flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors ${
                isActive ? "text-emerald-400" : "text-[#94a3b8]"
              }`}
            >
              <Icon size={18} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>
      {deepLinkedApp && (
        <AppDetailModal
          app={deepLinkedApp}
          similarApps={liveApps.filter((a) => a.id !== deepLinkedApp.id)}
          downloadingId={deepLinkDownloadingId}
          onClose={closeDeepLinkedApp}
          onDownload={(target) => void handleDeepLinkDownload(target)}
          onSelectApp={(next) => {
            setDeepLinkedApp(next);
            if (typeof window !== "undefined") {
              const params = new URLSearchParams(window.location.search);
              params.set("app", next.id);
              window.history.replaceState(
                null,
                "",
                `${window.location.pathname}?${params.toString()}${window.location.hash}`
              );
            }
          }}
          onAppUpdated={(updated) => {
            setDeepLinkedApp(updated);
            void refreshStore();
          }}
          onNotify={notify}
          onRequireAuth={() => {
            closeDeepLinkedApp();
            navigate("auth");
          }}
          onOpenLibrary={() => {
            closeDeepLinkedApp();
            navigate("downloads");
          }}
        />
      )}

      {pickerOpen && (
        <LanguagePickerModal
          onClose={() => setPickerOpen(false)}
          onSelected={(lang) =>
            notify(
              `App language set to ${lang.nativeName} (${lang.name}).`,
              "success"
            )
          }
        />
      )}

      <OfflineBanner />
    </div>
  );
}
