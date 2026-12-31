import { useEffect, useState, type FormEvent } from "react";
import {
  CheckCircle2,
  Download,
  ExternalLink,
  Flag,
  MessageSquare,
  Play,
  Share2,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Star,
  Users,
  Wifi,
  WifiOff,
  X,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useInstalledApps } from "../context/InstalledAppsContext";
import {
  getAppReviews,
  submitAppReport,
  submitAppReview,
} from "../services/firestoreService";
import {
  VALIDATION_LIMITS,
  type AppReportReason,
  type AppReview,
  type StoreApp,
} from "../types/store";
import {
  formatBuildSize,
  formatCompactDownloads,
  getStoreItemLabel,
} from "../utils/appVisuals";
import { isRealApkDownloadUrl, isSafeHttpUrl } from "../utils/mediaProcessor";
import AppIcon from "./AppIcon";
import InstalledAppLauncherModal from "./InstalledAppLauncherModal";

interface AppDetailModalProps {
  app: StoreApp;
  similarApps: StoreApp[];
  downloadingId: string | null;
  onClose: () => void;
  onDownload: (app: StoreApp) => void;
  onSelectApp: (app: StoreApp) => void;
  onAppUpdated?: (updatedApp: StoreApp) => void;
  onNotify?: (message: string, tone?: "success" | "error" | "info") => void;
  onRequireAuth?: () => void;
  onOpenLibrary?: () => void;
}

const STAR_LABELS: Record<number, string> = {
  1: "बहुत खराब",
  2: "ठीक-ठाक",
  3: "अच्छा",
  4: "बहुत बढ़िया",
  5: "शानदार",
};

function getConnectivityDetails(mode: StoreApp["internetMode"]) {
  if (mode === "offline_capable") {
    return {
      title: "ऑफलाइन चलता है (No Data Needed)",
      subtitle: "यह ऐप बिना मोबाइल डेटा या Wi-Fi के भी काम करता है।",
      badgeClass: "text-emerald-400",
      cardClass: "bg-emerald-500/10 border-emerald-500/30",
      Icon: WifiOff,
    };
  }
  if (mode === "both") {
    return {
      title: "ऑनलाइन और ऑफलाइन दोनों (Offline + Data)",
      subtitle: "यह ऐप बिना इंटरनेट और डेटा दोनों मोड में चलता है।",
      badgeClass: "text-emerald-400",
      cardClass: "bg-emerald-500/10 border-emerald-500/30",
      Icon: Wifi,
    };
  }
  if (mode === "online_required") {
    return {
      title: "इंटरनेट / डेटा से चलेगा (Internet Required)",
      subtitle: "इस ऐप को चलाने के लिए मोबाइल डेटा या Wi-Fi ज़रूरी है।",
      badgeClass: "text-sky-400",
      cardClass: "bg-sky-500/10 border-sky-500/30",
      Icon: Wifi,
    };
  }
  return {
    title: "डेटा मोड निर्दिष्ट नहीं (May Use Internet)",
    subtitle:
      "डेवलपर ने ऑफलाइन मोड सेट नहीं किया है — ऐप को मोबाइल डेटा की ज़रूरत हो सकती है।",
    badgeClass: "text-[#cbd5e1]",
    cardClass: "bg-[#111827] border-[#23314b]",
    Icon: Wifi,
  };
}

function getDataSharingDetails(sharesUserData: StoreApp["sharesUserData"]) {
  if (sharesUserData === false) {
    return {
      title: "डेटा शेयर नहीं करता (No User Data Shared)",
      subtitle:
        "डेवलपर के अनुसार यह ऐप आपका निजी डेटा किसी थर्ड-पार्टी के साथ शेयर नहीं करता।",
      badgeClass: "text-emerald-400",
      cardClass: "bg-emerald-500/10 border-emerald-500/30",
      Icon: ShieldCheck,
    };
  }
  if (sharesUserData === true) {
    return {
      title: "यूज़र डेटा शेयर कर सकता है (May Share Data)",
      subtitle:
        "ऐप सेवाओं के लिए कुछ यूज़र डेटा एकत्र या शेयर किया जा सकता है। डाउनलोड से पहले Privacy Policy पढ़ें।",
      badgeClass: "text-amber-400",
      cardClass: "bg-amber-500/10 border-amber-500/30",
      Icon: ShieldAlert,
    };
  }
  return {
    title: "डेटा शेयरिंग विवरण उपलब्ध नहीं",
    subtitle:
      "डेवलपर द्वारा डेटा शेयरिंग घोषणा उपलब्ध नहीं है — कृपया नीचे Privacy Policy देखें।",
    badgeClass: "text-[#cbd5e1]",
    cardClass: "bg-[#111827] border-[#23314b]",
    Icon: Shield,
  };
}

export default function AppDetailModal({
  app,
  similarApps,
  downloadingId,
  onClose,
  onDownload,
  onSelectApp,
  onAppUpdated,
  onNotify,
  onRequireAuth,
  onOpenLibrary,
}: AppDetailModalProps) {
  const { user } = useAuth();
  const { isInstalled, uninstallApp } = useInstalledApps();
  const [expandedShot, setExpandedShot] = useState<string | null>(null);
  const [launcherOpen, setLauncherOpen] = useState(false);
  const [uninstalling, setUninstalling] = useState(false);
  const [reviews, setReviews] = useState<AppReview[]>([]);
  const [reviewsLoading, setReviewsLoading] = useState(true);
  const [reviewsError, setReviewsError] = useState("");
  const [selectedRating, setSelectedRating] = useState(5);
  const [commentInput, setCommentInput] = useState("");
  const [submittingReview, setSubmittingReview] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] =
    useState<AppReportReason>("broken_apk");
  const [reportDetails, setReportDetails] = useState("");
  const [submittingReport, setSubmittingReport] = useState(false);

  const canDownload = isRealApkDownloadUrl(app.apkUrl);
  const alreadyInstalled = isInstalled(app.id);
  const itemLabelEn = getStoreItemLabel(app.category, "en");
  const itemLabelHi = getStoreItemLabel(app.category, "hi");
  const safePrivacyUrl =
    app.privacyPolicyUrl && isSafeHttpUrl(app.privacyPolicyUrl)
      ? app.privacyPolicyUrl
      : null;

  useEffect(() => {
    let active = true;
    setReviewsLoading(true);
    setReviewsError("");

    getAppReviews(app.id)
      .then((list) => {
        if (!active) return;
        setReviews(list);
        const own = user ? list.find((r) => r.userId === user.uid) : undefined;
        if (own) {
          setSelectedRating(own.rating);
          setCommentInput(own.comment);
        } else {
          setSelectedRating(5);
          setCommentInput("");
        }
      })
      .catch(() => {
        if (!active) return;
        setReviewsError("रिव्यू और कमेंट लोड करने में समस्या आई।");
      })
      .finally(() => {
        if (active) setReviewsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [app.id, user]);

  useEffect(() => {
    setLauncherOpen(false);
  }, [app.id]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (launcherOpen) return;
      if (expandedShot) {
        setExpandedShot(null);
      } else {
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [expandedShot, launcherOpen, onClose]);

  const ownReview = user
    ? reviews.find((r) => r.userId === user.uid) || null
    : null;
  const totalReviewCount = Math.max(app.ratingCount || 0, reviews.length);
  const computedAverage =
    reviews.length > 0
      ? Number(
          (
            reviews.reduce((sum, item) => sum + item.rating, 0) / reviews.length
          ).toFixed(1)
        )
      : app.rating;
  const displayRating =
    totalReviewCount > 0 || computedAverage > 0
      ? computedAverage.toFixed(1)
      : "New";

  const connectivity = getConnectivityDetails(app.internetMode);
  const dataSafety = getDataSharingDetails(app.sharesUserData);
  const ConnectivityIcon = connectivity.Icon;
  const DataSafetyIcon = dataSafety.Icon;

  async function handleReviewSubmit(event: FormEvent) {
    event.preventDefault();
    if (!user) {
      if (onRequireAuth) {
        onClose();
        onRequireAuth();
      }
      return;
    }

    setSubmittingReview(true);
    try {
      const res = await submitAppReview(app, user, {
        rating: selectedRating,
        comment: commentInput,
      });

      if (!res.success) {
        onNotify?.(res.message, "error");
        return;
      }

      setReviews(res.reviews);
      onAppUpdated?.({
        ...app,
        rating: res.averageRating,
        ratingCount: res.ratingCount,
      });
      onNotify?.(res.message, "success");
    } catch (err) {
      onNotify?.(
        err instanceof Error ? err.message : "रेटिंग सेव नहीं हो पाई।",
        "error"
      );
    } finally {
      setSubmittingReview(false);
    }
  }

  async function handleShareApp() {
    const shareUrl = `${window.location.origin}/?app=${encodeURIComponent(app.id)}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      onNotify?.("ऐप का डायरेक्ट लिंक कॉपी हो गया! इसे शेयर करें।", "success");
    } catch {
      onNotify?.(`Share URL: ${shareUrl}`, "info");
    }
  }

  async function handleReportSubmit(event: FormEvent) {
    event.preventDefault();
    if (!user) {
      if (onRequireAuth) {
        onClose();
        onRequireAuth();
      }
      return;
    }

    setSubmittingReport(true);
    try {
      const res = await submitAppReport(app, user, {
        reason: reportReason,
        details: reportDetails,
      });
      if (!res.success) {
        onNotify?.(res.message, "error");
        return;
      }
      setReportDetails("");
      setReportOpen(false);
      onNotify?.(res.message, "success");
    } catch (err) {
      onNotify?.(
        err instanceof Error ? err.message : "रिपोर्ट सबमिट नहीं हो सकी।",
        "error"
      );
    } finally {
      setSubmittingReport(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="store-app-detail-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl bg-[#111827] border border-[#23314b] p-6 sm:p-7 space-y-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <AppIcon app={app} size="xl" />
            <div className="min-w-0">
              <h2
                id="store-app-detail-title"
                className="text-xl sm:text-2xl font-bold text-white truncate"
              >
                {app.name}
              </h2>
              <p className="text-sm font-medium text-[#60a5fa] mt-0.5 truncate">
                {app.developerName}
              </p>
              <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-[#94a3b8]">
                <span>{app.category}</span>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 text-emerald-400">
                  <ShieldCheck size={13} />
                  Verified {itemLabelEn}
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close app details"
            className="p-2 rounded-xl text-[#94a3b8] hover:text-white hover:bg-[#1e293b] transition-colors shrink-0"
          >
            <X size={20} />
          </button>
        </div>

        {/* Top Stats Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[#23314b] rounded-xl bg-[#0d1424] border border-[#23314b] py-3.5 text-center">
          <div className="px-2 pb-2 sm:pb-0">
            <div className="inline-flex items-center justify-center gap-1 text-sm font-bold text-white tabular-nums">
              {displayRating}
              <Star size={13} className="text-amber-400 fill-amber-400" />
            </div>
            <p className="text-[11px] text-[#8fa4c7] mt-0.5 tabular-nums">
              {totalReviewCount > 0
                ? `${totalReviewCount.toLocaleString("en-IN")} Reviews`
                : "No Reviews Yet"}
            </p>
          </div>

          <div className="px-2 pb-2 sm:pb-0">
            <div className="text-sm font-bold text-white tabular-nums">
              {app.downloads.toLocaleString("en-IN")}
            </div>
            <p className="text-[11px] text-[#8fa4c7] mt-0.5">Downloaders</p>
          </div>

          <div className="px-2 pt-2 sm:pt-0">
            <div className="text-sm font-bold text-white font-mono tabular-nums">
              v{app.version}
            </div>
            <p className="text-[11px] text-[#8fa4c7] mt-0.5">Version</p>
          </div>

          <div className="px-2 pt-2 sm:pt-0">
            <div className="text-sm font-bold text-white font-mono tabular-nums">
              {formatBuildSize(app.apkSizeBytes)}
            </div>
            <p className="text-[11px] text-[#8fa4c7] mt-0.5">
              {itemLabelEn} Size
            </p>
          </div>
        </div>

        {/* Pre-Download Check: Data Mode, Data Sharing, Total Downloaders */}
        <div className="rounded-xl bg-[#0d1424] border border-[#23314b] p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs sm:text-sm font-bold text-white">
              डाउनलोड करने से पहले ज़रूरी जानकारी
            </h3>
            <span className="text-[11px] text-[#8fa4c7]">
              Pre-Download Details
            </span>
          </div>

          <div className="grid grid-cols-1 gap-2.5">
            <div
              className={`flex items-start gap-3 p-3 rounded-xl border ${connectivity.cardClass}`}
            >
              <ConnectivityIcon
                size={18}
                className={`${connectivity.badgeClass} shrink-0 mt-0.5`}
              />
              <div className="min-w-0">
                <p className={`text-xs font-bold ${connectivity.badgeClass}`}>
                  {connectivity.title}
                </p>
                <p className="text-xs text-[#cbd5e1] mt-0.5 leading-relaxed">
                  {connectivity.subtitle}
                </p>
              </div>
            </div>

            <div
              className={`flex items-start gap-3 p-3 rounded-xl border ${dataSafety.cardClass}`}
            >
              <DataSafetyIcon
                size={18}
                className={`${dataSafety.badgeClass} shrink-0 mt-0.5`}
              />
              <div className="min-w-0">
                <p className={`text-xs font-bold ${dataSafety.badgeClass}`}>
                  {dataSafety.title}
                </p>
                <p className="text-xs text-[#cbd5e1] mt-0.5 leading-relaxed">
                  {dataSafety.subtitle}
                </p>
                {app.dataSafetyNote && (
                  <p className="text-[11px] text-[#e2e8f0] mt-1.5 px-2.5 py-1.5 rounded-lg bg-[#0a0f1c]/70 border border-[#23314b]">
                    डेवलपर नोट: {app.dataSafetyNote}
                  </p>
                )}
              </div>
            </div>

            <div className="flex items-start gap-3 p-3 rounded-xl bg-[#111827] border border-[#23314b]">
              <Users size={18} className="text-[#60a5fa] shrink-0 mt-0.5" />
              <div className="min-w-0">
                <p className="text-xs font-bold text-white tabular-nums">
                  कुल डाउनलोडर्स: {app.downloads.toLocaleString("en-IN")}{" "}
                  <span className="font-normal text-[#94a3b8]">
                    ({formatCompactDownloads(app.downloads)} Downloaders)
                  </span>
                </p>
                <p className="text-xs text-[#cbd5e1] mt-0.5">
                  {app.downloads > 0
                    ? `अब तक ${app.downloads.toLocaleString("en-IN")} यूज़र्स इस ऐप को डाउनलोड कर चुके हैं।`
                    : "यह नया ऐप है — पहले डाउनलोडर बनें!"}
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-3">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            {alreadyInstalled ? (
              <div className="flex-1 flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center justify-center gap-1.5 px-4 py-3 rounded-xl bg-[#123d32]/70 border border-emerald-500/50 text-emerald-300 text-xs sm:text-sm font-bold whitespace-nowrap">
                  <CheckCircle2 size={16} />
                  Installed
                </span>
                <button
                  type="button"
                  onClick={() => setLauncherOpen(true)}
                  className="flex-1 inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-bold transition-colors whitespace-nowrap"
                >
                  <Play size={17} />
                  Open {itemLabelEn}
                </button>
              </div>
            ) : (
              <button
                type="button"
                disabled={!canDownload || downloadingId === app.id}
                onClick={() => onDownload(app)}
                className="flex-1 inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-sm font-bold transition-colors whitespace-nowrap"
              >
                <Download size={17} />
                {downloadingId === app.id
                  ? `Installing ${itemLabelEn}...`
                  : canDownload
                    ? `Install ${itemLabelEn}`
                    : "Installer Unavailable"}
              </button>
            )}

            <div className="flex items-center gap-2 shrink-0">
              {alreadyInstalled && onOpenLibrary && (
                <button
                  type="button"
                  onClick={onOpenLibrary}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-3 rounded-xl bg-[#172136] hover:bg-[#1e2b45] border border-[#2a3957] text-[#e2e8f0] text-xs font-bold transition-colors whitespace-nowrap"
                >
                  My Library (Uninstall)
                </button>
              )}

              <button
                type="button"
                onClick={() => void handleShareApp()}
                className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-4 py-3 rounded-xl bg-[#172136] hover:bg-[#1e2b45] border border-[#2a3957] text-[#e2e8f0] text-xs font-bold transition-colors whitespace-nowrap"
              >
                <Share2 size={15} className="text-[#60a5fa]" />
                Share Link
              </button>

              <button
                type="button"
                onClick={() => setReportOpen((v) => !v)}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-3 rounded-xl bg-[#172136] hover:bg-[#421e2a] border border-[#2a3957] hover:border-[#873747] text-[#cbd5e1] hover:text-[#ffabb5] text-xs font-bold transition-colors whitespace-nowrap"
              >
                <Flag size={14} />
                Report
              </button>
            </div>
          </div>

          {alreadyInstalled && (
            <p className="text-xs text-emerald-300">
              यह {itemLabelHi} आपके होम विंडो पर इंस्टॉल है। इसे दोबारा इंस्टॉल नहीं किया जा सकता—दोबारा इंस्टॉल करने के लिए पहले{" "}
              {onOpenLibrary ? (
                <button
                  type="button"
                  onClick={onOpenLibrary}
                  className="underline font-bold text-white hover:text-emerald-200"
                >
                  My Library
                </button>
              ) : (
                <strong className="font-bold text-white">My Library</strong>
              )}{" "}
              से अनइन्स्टॉल (Uninstall) करें।
            </p>
          )}

          {!alreadyInstalled && !canDownload && (
            <p className="text-xs text-amber-300">
              इस {itemLabelHi} की इंस्टॉलर फ़ाइल अभी होस्ट नहीं है — डेवलपर द्वारा नया बिल्ड अपलोड करते ही इंस्टॉल सक्रिय हो जाएगा।
            </p>
          )}

          {reportOpen && (
            <form
              onSubmit={(e) => void handleReportSubmit(e)}
              className="rounded-xl bg-[#0d1424] border border-[#873747]/70 p-4 space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-white flex items-center gap-1.5">
                  <Flag size={14} className="text-rose-400" />
                  इस {itemLabelHi} की सुरक्षा या नीति रिपोर्ट करें
                </span>
                <button
                  type="button"
                  onClick={() => setReportOpen(false)}
                  className="text-xs text-[#94a3b8] hover:text-white"
                >
                  Close
                </button>
              </div>

              <select
                value={reportReason}
                onChange={(e) =>
                  setReportReason(e.target.value as AppReportReason)
                }
                className="w-full px-3 py-2 rounded-xl bg-[#111827] border border-[#23314b] text-xs text-white focus:border-[#3b82f6] focus:outline-none"
              >
                <option value="broken_apk">
                  {itemLabelHi} डाउनलोड / इंस्टॉल नहीं हो रहा
                </option>
                <option value="malware">
                  संदिग्ध या हानिकारक {itemLabelHi} (Malware)
                </option>
                <option value="fake_listing">
                  नकली या भ्रामक जानकारी (Fake Listing)
                </option>
                <option value="privacy_issue">प्राइवेसी या डेटा सुरक्षा उल्लंघन</option>
                <option value="inappropriate">अनुचित सामग्री (Inappropriate)</option>
              </select>

              <textarea
                rows={2}
                required
                minLength={VALIDATION_LIMITS.REPORT_DETAILS_MIN}
                maxLength={VALIDATION_LIMITS.REPORT_DETAILS_MAX}
                value={reportDetails}
                onChange={(e) => setReportDetails(e.target.value)}
                placeholder="कम से कम 5 अक्षरों में समस्या बताएं..."
                className="w-full px-3.5 py-2 rounded-xl bg-[#111827] border border-[#23314b] text-xs text-white placeholder-[#7e91b2] focus:border-[#3b82f6] focus:outline-none"
              />

              <button
                type="submit"
                disabled={submittingReport}
                className="px-4 py-2 rounded-xl bg-[#a83245] hover:bg-[#c43d52] disabled:opacity-50 text-white text-xs font-bold"
              >
                {submittingReport
                  ? "Submitting..."
                  : user
                    ? "Submit Safety Report"
                    : "Sign In to Report"}
              </button>
            </form>
          )}
        </div>

        {app.whatsNew && (
          <div className="rounded-xl bg-[#0d1424] border border-[#23314b] p-4 space-y-1.5">
            <h3 className="text-xs sm:text-sm font-bold text-white flex items-center gap-1.5">
              <Sparkles size={14} className="text-[#60a5fa]" />
              What&apos;s New in v{app.version}
            </h3>
            <p className="text-xs sm:text-sm text-[#cbd5e1] whitespace-pre-line leading-relaxed">
              {app.whatsNew}
            </p>
          </div>
        )}

        {app.screenshots.length > 0 && (
          <div className="space-y-2.5">
            <h3 className="text-sm font-bold text-white">
              App Preview &amp; Features
            </h3>
            <div className="flex items-center gap-3 overflow-x-auto pb-1.5">
              {app.screenshots.map((shot, idx) => (
                <button
                  key={`${app.id}-modal-shot-${idx}`}
                  type="button"
                  onClick={() => setExpandedShot(shot)}
                  className="shrink-0 rounded-xl overflow-hidden bg-[#0d1424] border border-[#23314b] hover:border-[#3b82f6] transition-colors"
                >
                  <img
                    src={shot}
                    alt={`${app.name} feature ${idx + 1}`}
                    referrerPolicy="no-referrer"
                    className="h-44 w-28 sm:w-32 object-cover"
                  />
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="space-y-2.5">
          <h3 className="text-sm font-bold text-white">About this {itemLabelEn}</h3>
          <p className="text-sm text-[#cbd5e1] leading-relaxed">
            {app.description}
          </p>
        </div>

        <div className="rounded-xl bg-[#0d1424] border border-[#23314b] p-4 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div>
            <span className="text-[#7e91b2]">Category</span>
            <p className="mt-1 font-medium text-[#e2e8f0]">{app.category}</p>
          </div>
          <div>
            <span className="text-[#7e91b2]">{itemLabelEn} Status</span>
            <p className="mt-1 font-medium text-[#e2e8f0] flex items-center gap-1.5">
              <CheckCircle2 size={13} className="text-emerald-400 shrink-0" />
              Verified {itemLabelEn} · v{app.version}
            </p>
          </div>
          {safePrivacyUrl && (
            <div className="sm:col-span-2 pt-2 border-t border-[#1e293b]">
              <span className="text-[#7e91b2]">Privacy Policy</span>
              <p className="mt-1">
                <a
                  href={safePrivacyUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 font-mono text-emerald-400 hover:underline break-all"
                >
                  <ExternalLink size={12} className="shrink-0" />
                  {safePrivacyUrl}
                </a>
              </p>
            </div>
          )}
        </div>

        {/* Ratings, Feedback & User Comments Section */}
        <div className="pt-4 border-t border-[#23314b] space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm sm:text-base font-bold text-white flex items-center gap-2">
                <MessageSquare size={16} className="text-[#60a5fa]" />
                रेटिंग और यूज़र फीडबैक (Ratings &amp; Comments)
              </h3>
              <p className="text-xs text-[#94a3b8] mt-0.5 tabular-nums">
                औसत रेटिंग: {displayRating} ★ ·{" "}
                {totalReviewCount.toLocaleString("en-IN")} फीडबैक कमेंट्स
              </p>
            </div>
          </div>

          {user ? (
            <form
              onSubmit={(e) => void handleReviewSubmit(e)}
              className="rounded-xl bg-[#0d1424] border border-[#23314b] p-4 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-white">
                  {ownReview
                    ? "अपना फीडबैक और रेटिंग अपडेट करें"
                    : "इस ऐप को रेटिंग दें और फीडबैक लिखें"}
                </span>
                <span className="text-xs font-medium text-amber-400">
                  {selectedRating} / 5 · {STAR_LABELS[selectedRating]}
                </span>
              </div>

              <div
                className="flex items-center gap-1.5"
                role="radiogroup"
                aria-label="App Star Rating"
              >
                {[1, 2, 3, 4, 5].map((star) => {
                  const active = star <= selectedRating;
                  return (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setSelectedRating(star)}
                      aria-label={`${star} Star`}
                      className="p-1.5 rounded-lg hover:bg-[#172136] transition-colors"
                    >
                      <Star
                        size={22}
                        className={
                          active
                            ? "text-amber-400 fill-amber-400"
                            : "text-[#475569]"
                        }
                      />
                    </button>
                  );
                })}
              </div>

              <div className="space-y-1.5">
                <textarea
                  rows={3}
                  value={commentInput}
                  onChange={(e) => setCommentInput(e.target.value)}
                  maxLength={VALIDATION_LIMITS.REVIEW_COMMENT_MAX}
                  placeholder="यह ऐप कैसा लगा? अपनी राय और फीडबैक कमेंट लिखें..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#111827] border border-[#23314b] text-sm text-white placeholder-[#7e91b2] focus:outline-none focus:border-[#3b82f6]"
                  required
                />
                <div className="flex items-center justify-between text-[11px] text-[#7e91b2]">
                  <span>कम से कम 2 अक्षर लिखें</span>
                  <span className="tabular-nums">
                    {commentInput.length}/{VALIDATION_LIMITS.REVIEW_COMMENT_MAX}
                  </span>
                </div>
              </div>

              <button
                type="submit"
                disabled={submittingReview}
                className="px-4 py-2.5 rounded-xl bg-[#2563eb] hover:bg-[#1d4ed8] disabled:opacity-50 text-white text-xs sm:text-sm font-bold transition-colors"
              >
                {submittingReview
                  ? "सेव हो रहा है..."
                  : ownReview
                    ? "रेटिंग व कमेंट अपडेट करें"
                    : "रेटिंग और कमेंट पोस्ट करें"}
              </button>
            </form>
          ) : (
            <div className="rounded-xl bg-[#0d1424] border border-[#23314b] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <p className="text-xs sm:text-sm text-[#cbd5e1]">
                रेटिंग देने और अपना फीडबैक कमेंट लिखने के लिए पहले Sign In करें।
              </p>
              {onRequireAuth && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onRequireAuth();
                  }}
                  className="px-4 py-2 rounded-xl bg-[#2563eb] hover:bg-[#1d4ed8] text-white text-xs font-bold whitespace-nowrap shrink-0"
                >
                  Sign In करें
                </button>
              )}
            </div>
          )}

          {reviewsLoading ? (
            <p className="text-xs text-[#94a3b8]">कमेंट्स लोड हो रहे हैं...</p>
          ) : reviewsError ? (
            <p className="text-xs text-[#ffabb5]">{reviewsError}</p>
          ) : reviews.length === 0 ? (
            <div className="rounded-xl bg-[#0d1424] border border-[#23314b] p-4 text-center text-xs text-[#94a3b8]">
              अभी कोई कमेंट नहीं आया है — सबसे पहले अपनी रेटिंग और फीडबैक दें!
            </div>
          ) : (
            <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
              {reviews.map((review) => (
                <div
                  key={review.id}
                  className="rounded-xl bg-[#0d1424] border border-[#23314b] p-3.5 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="w-7 h-7 rounded-full bg-[#1d4ed8]/30 border border-[#3b82f6]/40 text-[#93c5fd] text-xs font-bold grid place-items-center shrink-0">
                        {review.userName.charAt(0).toUpperCase()}
                      </div>
                      <span className="text-xs font-semibold text-white truncate">
                        {review.userName}
                      </span>
                      {user?.uid === review.userId && (
                        <span className="px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-400 text-[10px] font-semibold">
                          आपका रिव्यू
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <div
                        className="flex items-center gap-0.5"
                        aria-label={`${review.rating} out of 5 stars`}
                      >
                        {[1, 2, 3, 4, 5].map((n) => (
                          <Star
                            key={n}
                            size={12}
                            className={
                              n <= review.rating
                                ? "text-amber-400 fill-amber-400"
                                : "text-[#334155]"
                            }
                          />
                        ))}
                      </div>
                      <span className="text-[11px] text-[#7e91b2] tabular-nums">
                        {new Date(review.updatedAt).toLocaleDateString("en-IN")}
                      </span>
                    </div>
                  </div>
                  <p className="text-xs sm:text-sm text-[#cbd5e1] leading-relaxed break-words">
                    {review.comment}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>

        {similarApps.length > 0 && (
          <div className="pt-4 border-t border-[#23314b] space-y-3">
            <h3 className="text-sm font-bold text-white">More on MG AppStore</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {similarApps.slice(0, 2).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectApp(item)}
                  className="flex items-center gap-3 p-3 rounded-xl bg-[#172136] hover:bg-[#1e2b45] border border-[#23314b] text-left transition-colors"
                >
                  <AppIcon app={item} size="sm" />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-white truncate">
                      {item.name}
                    </p>
                    <p className="text-xs text-[#94a3b8] truncate tabular-nums">
                      {item.category} ·{" "}
                      {item.rating > 0 ? `${item.rating.toFixed(1)} ★` : "New"} ·{" "}
                      {formatCompactDownloads(item.downloads)} installs
                    </p>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {expandedShot && (
        <div
          className="fixed inset-0 z-[60] bg-black/90 flex items-center justify-center p-4"
          onClick={(e) => {
            e.stopPropagation();
            setExpandedShot(null);
          }}
        >
          <button
            type="button"
            onClick={() => setExpandedShot(null)}
            aria-label="Close screenshot preview"
            className="absolute top-4 right-4 p-2 rounded-xl bg-white/10 text-white hover:bg-white/20"
          >
            <X size={20} />
          </button>
          <img
            src={expandedShot}
            alt="App feature preview"
            referrerPolicy="no-referrer"
            className="max-h-[85vh] max-w-full rounded-xl border border-white/15 object-contain"
          />
        </div>
      )}

      {launcherOpen && (
        <InstalledAppLauncherModal
          appId={app.id}
          appName={app.name}
          appCategory={app.category}
          appVersion={app.version}
          iconUrl={app.iconUrl}
          packageName={app.packageName}
          uninstalling={uninstalling}
          onClose={() => setLauncherOpen(false)}
          onOpenLibrary={
            onOpenLibrary
              ? () => {
                  setLauncherOpen(false);
                  onOpenLibrary();
                }
              : undefined
          }
          onUninstall={async () => {
            setUninstalling(true);
            try {
              await uninstallApp(app.id);
              setLauncherOpen(false);
              onNotify?.(
                `${app.name} ${itemLabelHi} अनइंस्टॉल कर दिया गया।`,
                "info"
              );
            } catch (err) {
              onNotify?.(
                err instanceof Error ? err.message : "Uninstall पूरा नहीं हो पाया।",
                "error"
              );
            } finally {
              setUninstalling(false);
            }
          }}
        />
      )}
    </div>
  );
}
