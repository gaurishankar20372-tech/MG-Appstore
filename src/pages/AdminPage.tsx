import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  BadgeCheck,
  CheckCircle,
  ChevronRight,
  Clock,
  ExternalLink,
  FileSearch,
  Flag,
  Mail,
  Package,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users,
  X,
  XCircle,
} from "lucide-react";
import AppIcon from "../components/AppIcon";
import { useAuth } from "../context/AuthContext";
import {
  approveApp,
  approveDeveloperRequest,
  deleteStoreApp,
  getAllAppReportsForAdmin,
  getAllAppsForAdmin,
  getAllDeveloperRequests,
  getAllManagedUsers,
  promoteUserToDeveloper,
  rejectApp,
  rejectDeveloperRequest,
  updateAppReportStatus,
} from "../services/firestoreService";
import {
  VALIDATION_LIMITS,
  type AppReport,
  type AppReportStatus,
  type DeveloperRequest,
  type StoreApp,
  type User,
} from "../types/store";
import { isRealApkDownloadUrl } from "../utils/mediaProcessor";

interface AdminPageProps {
  onNotify: (message: string, tone?: "success" | "error" | "info") => void;
}

function buildDeveloperApprovalMailto(
  email: string,
  name: string,
  code: string
): string {
  const subject = encodeURIComponent(
    `MG AppStore Developer ID Approved: ${code}`
  );
  const body = encodeURIComponent(
    `नमस्ते ${name},\n\nMG AppStore पर आपका Developer ID आवेदन स्वीकृत कर दिया गया है।\n\nआपकी आधिकारिक Developer ID: ${code}\nपंजीकृत ईमेल: ${email}\n\nअब आप MG AppStore पर Sign In करके 'Developer' सेक्शन से अपने Android ऐप्स और APK फाइलें सबमिट कर सकते हैं।\n\nधन्यवाद,\nMG AppStore Admin (MG Shankar Tech)`
  );
  return `mailto:${encodeURIComponent(email)}?subject=${subject}&body=${body}`;
}

export default function AdminPage({ onNotify }: AdminPageProps) {
  const { user, authReady } = useAuth();
  const [allApps, setAllApps] = useState<StoreApp[]>([]);
  const [reports, setReports] = useState<AppReport[]>([]);
  const [devRequests, setDevRequests] = useState<DeveloperRequest[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [rejectCandidate, setRejectCandidate] = useState<StoreApp | null>(null);
  const [rejectAppReason, setRejectAppReason] = useState("");
  const [deleteAppCandidate, setDeleteAppCandidate] =
    useState<StoreApp | null>(null);
  const [rejectDevTarget, setRejectDevTarget] =
    useState<DeveloperRequest | null>(null);
  const [rejectDevReason, setRejectDevReason] = useState("");
  const [issuedEmailPrompt, setIssuedEmailPrompt] = useState<{
    email: string;
    name: string;
    code: string;
  } | null>(null);
  const [smtpConfigured, setSmtpConfigured] = useState<boolean | null>(null);
  const [smtpAuthError, setSmtpAuthError] = useState<string | null>(null);
  const [devBoxOpen, setDevBoxOpen] = useState(false);
  const [devFilter, setDevFilter] = useState<
    "all" | "approved" | "pending" | "rejected"
  >("all");
  const [devSearch, setDevSearch] = useState("");
  const [accessBoxOpen, setAccessBoxOpen] = useState(false);
  const [accessFilter, setAccessFilter] = useState<
    "all" | "developer" | "user" | "admin"
  >("all");
  const [accessSearch, setAccessSearch] = useState("");
  const [catalogBoxOpen, setCatalogBoxOpen] = useState(false);
  const [catalogFilter, setCatalogFilter] = useState<
    "all" | "approved" | "pending" | "rejected"
  >("all");
  const [catalogSearch, setCatalogSearch] = useState("");
  const [reportsBoxOpen, setReportsBoxOpen] = useState(false);
  const [reportsFilter, setReportsFilter] = useState<
    "all" | "open" | "resolved" | "dismissed"
  >("all");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const loadAdminData = useCallback(async () => {
    if (!authReady || !user || user.role !== "admin") {
      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");
    try {
      const [catalogApps, allReports, requests, managedUsers, healthRes] =
        await Promise.all([
          getAllAppsForAdmin(),
          getAllAppReportsForAdmin(),
          getAllDeveloperRequests(),
          getAllManagedUsers(),
          fetch("/api/health")
            .then(
              (r) =>
                r.json() as Promise<{
                  smtpConfigured?: boolean;
                  smtpAuthError?: string | null;
                }>
            )
            .catch(() => ({ smtpConfigured: false, smtpAuthError: null })),
        ]);
      setAllApps(catalogApps);
      setReports(allReports);
      setDevRequests(requests);
      setUsers(managedUsers);
      setSmtpConfigured(Boolean(healthRes?.smtpConfigured));
      setSmtpAuthError(healthRes?.smtpAuthError || null);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Admin डेटा लोड नहीं हो पाया।"
      );
    } finally {
      setLoading(false);
    }
  }, [authReady, user]);

  useEffect(() => {
    void loadAdminData();
  }, [loadAdminData]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (rejectCandidate) {
        setRejectCandidate(null);
        setRejectAppReason("");
      } else if (deleteAppCandidate) {
        setDeleteAppCandidate(null);
      } else if (rejectDevTarget) {
        setRejectDevTarget(null);
        setRejectDevReason("");
      } else if (issuedEmailPrompt) {
        setIssuedEmailPrompt(null);
      } else if (devBoxOpen) {
        setDevBoxOpen(false);
      } else if (accessBoxOpen) {
        setAccessBoxOpen(false);
      } else if (catalogBoxOpen) {
        setCatalogBoxOpen(false);
      } else if (reportsBoxOpen) {
        setReportsBoxOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    rejectCandidate,
    deleteAppCandidate,
    rejectDevTarget,
    issuedEmailPrompt,
    devBoxOpen,
    accessBoxOpen,
    catalogBoxOpen,
    reportsBoxOpen,
  ]);

  async function handleApproveApp(appId: string) {
    setProcessingId(appId);
    setMessage("");
    setError("");
    try {
      const res = await approveApp(appId);
      setMessage(res.message);
      onNotify(res.message, "success");
      await loadAdminData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "App Approve नहीं हो पाया।");
    } finally {
      setProcessingId(null);
    }
  }

  async function confirmRejectApp() {
    if (!rejectCandidate) return;
    const target = rejectCandidate;
    const reason = rejectAppReason;
    setRejectCandidate(null);
    setRejectAppReason("");
    setProcessingId(target.id);
    setMessage("");
    setError("");
    try {
      const res = await rejectApp(target.id, reason);
      setMessage(res.message);
      onNotify(res.message, "info");
      await loadAdminData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "App Reject नहीं हो पाया।");
    } finally {
      setProcessingId(null);
    }
  }

  async function confirmDeleteApp() {
    if (!deleteAppCandidate) return;
    const target = deleteAppCandidate;
    setDeleteAppCandidate(null);
    setProcessingId(target.id);
    setMessage("");
    setError("");
    try {
      const res = await deleteStoreApp(target.id);
      setMessage(res.message);
      onNotify(res.message, "info");
      await loadAdminData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "App डिलीट नहीं हो पाया।");
    } finally {
      setProcessingId(null);
    }
  }

  async function handleReportStatusChange(
    reportId: string,
    status: AppReportStatus
  ) {
    setProcessingId(reportId);
    setMessage("");
    setError("");
    try {
      const res = await updateAppReportStatus(reportId, status);
      setMessage(res.message);
      onNotify(res.message, "success");
      await loadAdminData();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "रिपोर्ट स्टेटस अपडेट नहीं हुआ।"
      );
    } finally {
      setProcessingId(null);
    }
  }

  async function handleApproveDeveloper(req: DeveloperRequest) {
    setProcessingId(req.uid);
    setMessage("");
    setError("");
    try {
      const res = await approveDeveloperRequest(req);
      setMessage(res.message);
      onNotify(res.message, "success");
      setIssuedEmailPrompt({
        email: req.email,
        name: req.applicantName,
        code: res.developerCode,
      });
      await loadAdminData();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Developer ID Approve नहीं हो पाई।"
      );
    } finally {
      setProcessingId(null);
    }
  }

  async function confirmRejectDeveloper() {
    if (!rejectDevTarget) return;
    const target = rejectDevTarget;
    const note = rejectDevReason;
    setRejectDevTarget(null);
    setRejectDevReason("");
    setProcessingId(target.uid);
    setMessage("");
    setError("");
    try {
      const res = await rejectDeveloperRequest(target, note);
      setMessage(res.message);
      onNotify(res.message, "info");
      await loadAdminData();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "आवेदन Reject नहीं हो पाया।"
      );
    } finally {
      setProcessingId(null);
    }
  }

  async function handlePromoteDeveloper(targetUserId: string) {
    setProcessingId(targetUserId);
    setMessage("");
    setError("");
    try {
      const res = await promoteUserToDeveloper(targetUserId);
      setMessage(res.message);
      onNotify(res.message, "success");
      await loadAdminData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Role अपडेट नहीं हो पाया।");
    } finally {
      setProcessingId(null);
    }
  }

  const pendingDevRequestsCount = devRequests.filter(
    (r) => r.status === "pending"
  ).length;
  const approvedDevRequestsCount = devRequests.filter(
    (r) => r.status === "approved"
  ).length;
  const rejectedDevRequestsCount = devRequests.filter(
    (r) => r.status === "rejected"
  ).length;

  const developerUsersCount = users.filter((u) => u.role === "developer").length;
  const regularUsersCount = users.filter((u) => u.role === "user").length;
  const adminUsersCount = users.filter((u) => u.role === "admin").length;

  const apps = useMemo(
    () => allApps.filter((a) => a.status === "pending"),
    [allApps]
  );
  const approvedAppsCount = useMemo(
    () => allApps.filter((a) => a.status === "approved").length,
    [allApps]
  );
  const rejectedAppsCount = useMemo(
    () => allApps.filter((a) => a.status === "rejected").length,
    [allApps]
  );

  const openReportsCount = useMemo(
    () => reports.filter((r) => r.status === "open").length,
    [reports]
  );
  const resolvedReportsCount = useMemo(
    () => reports.filter((r) => r.status === "resolved").length,
    [reports]
  );
  const dismissedReportsCount = useMemo(
    () => reports.filter((r) => r.status === "dismissed").length,
    [reports]
  );

  const filteredCatalogApps = useMemo(() => {
    const q = catalogSearch.trim().toLowerCase();
    return allApps.filter((app) => {
      if (catalogFilter !== "all" && app.status !== catalogFilter) return false;
      if (!q) return true;
      return [app.name, app.packageName, app.developerName, app.category]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q));
    });
  }, [allApps, catalogFilter, catalogSearch]);

  const filteredReports = useMemo(() => {
    return reports.filter((r) =>
      reportsFilter === "all" ? true : r.status === reportsFilter
    );
  }, [reports, reportsFilter]);

  const filteredDevRequests = useMemo(() => {
    const q = devSearch.trim().toLowerCase();
    return devRequests.filter((req) => {
      if (devFilter !== "all" && req.status !== devFilter) return false;
      if (!q) return true;
      return [
        req.applicantName,
        req.studioName,
        req.email,
        req.country,
        req.developerCode,
        req.phoneOrContact,
      ]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q));
    });
  }, [devFilter, devRequests, devSearch]);

  const filteredAccessUsers = useMemo(() => {
    const q = accessSearch.trim().toLowerCase();
    return users.filter((u) => {
      if (accessFilter !== "all" && u.role !== accessFilter) return false;
      if (!q) return true;
      return [u.name, u.role, u.developerIdCode, u.uid]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q));
    });
  }, [accessFilter, accessSearch, users]);

  return (
    <section className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-6 rounded-2xl bg-[#111827] border border-[#23314b]">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-emerald-500/15 text-emerald-400 grid place-items-center shrink-0">
            <ShieldCheck size={24} />
          </div>
          <div>
            <h2 className="text-lg font-bold text-white">Store Moderation Desk</h2>
            <p className="text-xs sm:text-sm text-[#94a3b8] mt-0.5">
              Developer ID आवेदन स्वीकृत करें, APK सुरक्षा रिपोर्ट जाँचें और ऐप्स पब्लिश करें
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void loadAdminData()}
          disabled={loading}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#172136] hover:bg-[#1e2b45] border border-[#23314b] text-xs font-semibold text-[#e2e8f0] whitespace-nowrap shrink-0"
        >
          <RefreshCw size={15} className={loading ? "animate-spin" : ""} />
          Refresh Desk
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="flex items-center gap-4 p-5 rounded-2xl bg-[#111827] border border-[#23314b]">
          <BadgeCheck size={22} className="text-[#60a5fa] shrink-0" />
          <div>
            <strong className="block text-2xl font-extrabold tabular-nums text-white">
              {pendingDevRequestsCount}
            </strong>
            <span className="text-xs text-[#94a3b8]">Pending Developer IDs</span>
          </div>
        </div>

        <div className="flex items-center gap-4 p-5 rounded-2xl bg-[#111827] border border-[#23314b]">
          <Clock size={22} className="text-amber-400 shrink-0" />
          <div>
            <strong className="block text-2xl font-extrabold tabular-nums text-white">
              {apps.length}
            </strong>
            <span className="text-xs text-[#94a3b8]">Pending App Releases</span>
          </div>
        </div>

        <div className="flex items-center gap-4 p-5 rounded-2xl bg-[#111827] border border-[#23314b]">
          <Users size={22} className="text-emerald-400 shrink-0" />
          <div>
            <strong className="block text-2xl font-extrabold tabular-nums text-white">
              {users.length}
            </strong>
            <span className="text-xs text-[#94a3b8]">Store Accounts</span>
          </div>
        </div>
      </div>

      {(message || error) && (
        <div
          className={`p-4 rounded-xl text-sm ${
            error
              ? "bg-[#421e2a] border border-[#873747] text-[#ffabb5]"
              : "bg-[#123d32] border border-[#1b7654] text-[#8ef0bd]"
          }`}
        >
          {error || message}
        </div>
      )}

      {smtpConfigured === false && (
        <div className="p-4 rounded-xl bg-amber-950/30 border border-amber-700/50 text-xs text-amber-200 flex items-start gap-2.5">
          <Mail size={16} className="text-amber-400 shrink-0 mt-0.5" />
          <span>
            स्वचालित Gmail नोटिफिकेशन भेजने के लिए वातावरण में{" "}
            <strong className="font-mono text-white">SMTP_USER</strong> और{" "}
            <strong className="font-mono text-white">SMTP_PASS</strong> (16-अक्षरों का Google App Password) जोड़ें। तब तक डेवलपर अकाउंट इन-ऐप स्वतः सक्रिय होंगे और आप नीचे दिए{" "}
            <strong className="text-white">Email ID</strong> बटन से ईमेल भेज सकते हैं।
          </span>
        </div>
      )}

      {smtpAuthError && (
        <div className="p-4 rounded-xl bg-[#421e2a]/70 border border-[#873747] text-xs text-[#ffd2d7] flex items-start gap-2.5">
          <Mail size={16} className="text-[#ff8a98] shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="font-bold text-white">{smtpAuthError}</p>
            <p>
              समाधान: अपने <strong className="text-white">MG Shankar</strong> वाले Gmail खाते में पहले{" "}
              <strong className="text-white">2-Step Verification</strong> चालू करें, फिर{" "}
              <span className="font-mono text-white">myaccount.google.com/apppasswords</span> से{" "}
              <strong className="text-white">16-अक्षरों का App Password</strong> बनाकर AI Studio Secrets के{" "}
              <strong className="font-mono text-white">SMTP_PASS</strong> में डालें (सामान्य Gmail पासवर्ड काम नहीं करता)।
            </p>
          </div>
        </div>
      )}

      {issuedEmailPrompt && (
        <div className="p-4 rounded-xl bg-[#18294a] border border-[#344b78] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-xs sm:text-sm text-[#cfe0ff]">
            <p className="font-bold text-white">
              Developer ID जारी: <span className="font-mono">{issuedEmailPrompt.code}</span>
            </p>
            <p className="mt-0.5">
              {issuedEmailPrompt.name} के खाते पर ID सक्रिय हो चुकी है। चाहें तो ईमेल से भी भेजें:
            </p>
          </div>
          <a
            href={buildDeveloperApprovalMailto(
              issuedEmailPrompt.email,
              issuedEmailPrompt.name,
              issuedEmailPrompt.code
            )}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold whitespace-nowrap shrink-0"
          >
            <Mail size={14} />
            Email Developer ID
          </a>
        </div>
      )}

      {/* 1. Compact Tappable Boxes: Developer ID Requests & Developer Access Management */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Developer ID Requests Box */}
        <button
          type="button"
          onClick={() => setDevBoxOpen(true)}
          className="group text-left p-5 rounded-2xl bg-[#111827] hover:bg-[#151e31] border border-[#23314b] hover:border-[#3b82f6]/60 transition-colors space-y-4"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-11 h-11 rounded-xl bg-[#2563eb]/15 text-[#60a5fa] grid place-items-center shrink-0">
                <BadgeCheck size={22} />
              </div>
              <div className="min-w-0">
                <h3 className="text-base font-bold text-white truncate">
                  Developer ID Requests
                </h3>
                <p className="text-xs text-[#94a3b8] mt-0.5">
                  सभी डेवलपर आवेदन एक बॉक्स में — टैप करके देखें व मैनेज करें
                </p>
              </div>
            </div>
            <ChevronRight
              size={18}
              className="text-[#7e91b2] group-hover:text-white transition-colors shrink-0 mt-1"
            />
          </div>

          <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[#1e293b] text-center tabular-nums">
            <div className="p-2 rounded-xl bg-[#0a0f1c] border border-[#23314b]">
              <strong className="block text-sm font-bold text-emerald-400">
                {approvedDevRequestsCount}
              </strong>
              <span className="text-[11px] text-[#94a3b8]">Approved</span>
            </div>
            <div className="p-2 rounded-xl bg-[#0a0f1c] border border-[#23314b]">
              <strong className="block text-sm font-bold text-amber-400">
                {pendingDevRequestsCount}
              </strong>
              <span className="text-[11px] text-[#94a3b8]">Pending</span>
            </div>
            <div className="p-2 rounded-xl bg-[#0a0f1c] border border-[#23314b]">
              <strong className="block text-sm font-bold text-rose-400">
                {rejectedDevRequestsCount}
              </strong>
              <span className="text-[11px] text-[#94a3b8]">Rejected</span>
            </div>
          </div>

          <div className="flex items-center justify-between text-xs text-[#60a5fa] font-semibold">
            <span>कुल आवेदन: {devRequests.length}</span>
            <span>बॉक्स खोलें →</span>
          </div>
        </button>

        {/* Developer Access Management Box */}
        <button
          type="button"
          onClick={() => setAccessBoxOpen(true)}
          className="group text-left p-5 rounded-2xl bg-[#111827] hover:bg-[#151e31] border border-[#23314b] hover:border-[#3b82f6]/60 transition-colors space-y-4"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-11 h-11 rounded-xl bg-emerald-500/15 text-emerald-400 grid place-items-center shrink-0">
                <Users size={22} />
              </div>
              <div className="min-w-0">
                <h3 className="text-base font-bold text-white truncate">
                  Developer Access Management
                </h3>
                <p className="text-xs text-[#94a3b8] mt-0.5">
                  सभी यूज़र और डेवलपर रोल एक बॉक्स में — टैप करके एक्सेस दें
                </p>
              </div>
            </div>
            <ChevronRight
              size={18}
              className="text-[#7e91b2] group-hover:text-white transition-colors shrink-0 mt-1"
            />
          </div>

          <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[#1e293b] text-center tabular-nums">
            <div className="p-2 rounded-xl bg-[#0a0f1c] border border-[#23314b]">
              <strong className="block text-sm font-bold text-emerald-400">
                {developerUsersCount}
              </strong>
              <span className="text-[11px] text-[#94a3b8]">Developers</span>
            </div>
            <div className="p-2 rounded-xl bg-[#0a0f1c] border border-[#23314b]">
              <strong className="block text-sm font-bold text-[#60a5fa]">
                {regularUsersCount}
              </strong>
              <span className="text-[11px] text-[#94a3b8]">Users</span>
            </div>
            <div className="p-2 rounded-xl bg-[#0a0f1c] border border-[#23314b]">
              <strong className="block text-sm font-bold text-amber-400">
                {adminUsersCount}
              </strong>
              <span className="text-[11px] text-[#94a3b8]">Admins</span>
            </div>
          </div>

          <div className="flex items-center justify-between text-xs text-emerald-400 font-semibold">
            <span>कुल अकाउंट्स: {users.length}</span>
            <span>बॉक्स खोलें →</span>
          </div>
        </button>

        {/* Store Apps Catalog Management Box (Live, Pending, Rejected) */}
        <button
          type="button"
          onClick={() => setCatalogBoxOpen(true)}
          className="group text-left p-5 rounded-2xl bg-[#111827] hover:bg-[#151e31] border border-[#23314b] hover:border-[#3b82f6]/60 transition-colors space-y-4"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-11 h-11 rounded-xl bg-violet-500/15 text-violet-400 grid place-items-center shrink-0">
                <Package size={22} />
              </div>
              <div className="min-w-0">
                <h3 className="text-base font-bold text-white truncate">
                  Store Apps Catalog
                </h3>
                <p className="text-xs text-[#94a3b8] mt-0.5">
                  लाइव, पेंडिंग व रिजेक्टेड सभी ऐप्स को Unpublish या Delete करें
                </p>
              </div>
            </div>
            <ChevronRight
              size={18}
              className="text-[#7e91b2] group-hover:text-white transition-colors shrink-0 mt-1"
            />
          </div>

          <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[#1e293b] text-center tabular-nums">
            <div className="p-2 rounded-xl bg-[#0a0f1c] border border-[#23314b]">
              <strong className="block text-sm font-bold text-emerald-400">
                {approvedAppsCount}
              </strong>
              <span className="text-[11px] text-[#94a3b8]">Live</span>
            </div>
            <div className="p-2 rounded-xl bg-[#0a0f1c] border border-[#23314b]">
              <strong className="block text-sm font-bold text-amber-400">
                {apps.length}
              </strong>
              <span className="text-[11px] text-[#94a3b8]">Pending</span>
            </div>
            <div className="p-2 rounded-xl bg-[#0a0f1c] border border-[#23314b]">
              <strong className="block text-sm font-bold text-rose-400">
                {rejectedAppsCount}
              </strong>
              <span className="text-[11px] text-[#94a3b8]">Rejected</span>
            </div>
          </div>

          <div className="flex items-center justify-between text-xs text-violet-400 font-semibold">
            <span>कुल ऐप्स: {allApps.length}</span>
            <span>कैटलॉग खोलें →</span>
          </div>
        </button>

        {/* User Safety & Policy Reports Box */}
        <button
          type="button"
          onClick={() => setReportsBoxOpen(true)}
          className="group text-left p-5 rounded-2xl bg-[#111827] hover:bg-[#151e31] border border-[#23314b] hover:border-[#3b82f6]/60 transition-colors space-y-4"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-11 h-11 rounded-xl bg-rose-500/15 text-rose-400 grid place-items-center shrink-0">
                <Flag size={22} />
              </div>
              <div className="min-w-0">
                <h3 className="text-base font-bold text-white truncate">
                  User Safety Reports
                </h3>
                <p className="text-xs text-[#94a3b8] mt-0.5">
                  यूज़र्स द्वारा दर्ज की गई ऐप शिकायतें जांचें व कार्रवाई करें
                </p>
              </div>
            </div>
            <ChevronRight
              size={18}
              className="text-[#7e91b2] group-hover:text-white transition-colors shrink-0 mt-1"
            />
          </div>

          <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[#1e293b] text-center tabular-nums">
            <div className="p-2 rounded-xl bg-[#0a0f1c] border border-[#23314b]">
              <strong className="block text-sm font-bold text-rose-400">
                {openReportsCount}
              </strong>
              <span className="text-[11px] text-[#94a3b8]">Open</span>
            </div>
            <div className="p-2 rounded-xl bg-[#0a0f1c] border border-[#23314b]">
              <strong className="block text-sm font-bold text-emerald-400">
                {resolvedReportsCount}
              </strong>
              <span className="text-[11px] text-[#94a3b8]">Resolved</span>
            </div>
            <div className="p-2 rounded-xl bg-[#0a0f1c] border border-[#23314b]">
              <strong className="block text-sm font-bold text-[#94a3b8]">
                {dismissedReportsCount}
              </strong>
              <span className="text-[11px] text-[#94a3b8]">Dismissed</span>
            </div>
          </div>

          <div className="flex items-center justify-between text-xs text-rose-400 font-semibold">
            <span>कुल रिपोर्ट्स: {reports.length}</span>
            <span>रिपोर्ट्स देखें →</span>
          </div>
        </button>
      </div>

      {/* 2. App Review Queue with Security & Junk Scan Report */}
      <div className="space-y-4">
        <h3 className="text-lg font-bold text-white">App Review Queue</h3>

        {loading ? (
          <div className="min-h-[180px] rounded-2xl bg-[#111827] border border-[#23314b] flex flex-col items-center justify-center p-8 text-[#94a3b8]">
            <RefreshCw size={26} className="animate-spin text-[#3b82f6] mb-3" />
            <p className="text-sm">Review Queue लोड हो रहा है...</p>
          </div>
        ) : apps.length === 0 ? (
          <div className="min-h-[180px] rounded-2xl bg-[#111827] border border-[#23314b] flex flex-col items-center justify-center text-center p-8">
            <CheckCircle size={36} className="text-emerald-400 mb-3" />
            <h4 className="text-base font-bold text-white">कोई Pending App नहीं है</h4>
            <p className="text-sm text-[#94a3b8] mt-1">
              सभी सबमिट किए गए ऐप्स की समीक्षा हो चुकी है।
            </p>
          </div>
        ) : (
          <div className="rounded-2xl bg-[#111827] border border-[#23314b] divide-y divide-[#1e293b] overflow-hidden">
            {apps.map((app) => (
              <article key={app.id} className="p-5 space-y-4">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="flex items-start gap-4 min-w-0 flex-1">
                    <AppIcon app={app} size="md" />
                    <div className="min-w-0 flex-1">
                      <h4 className="text-base font-bold text-white">{app.name}</h4>
                      <p className="text-sm text-[#94a3b8] mt-1">
                        {app.description}
                      </p>
                      <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-[#94a3b8]">
                        <span>{app.category}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono">v{app.version}</span>
                        <span aria-hidden="true">·</span>
                        <span>Developer: {app.developerName}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono">{app.packageName}</span>
                      </div>
                      <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px]">
                        <span className="px-2 py-0.5 rounded-md bg-[#0a0f1c] border border-[#23314b] text-[#cbd5e1]">
                          {app.internetMode === "offline_capable"
                            ? "Offline (बिना डेटा)"
                            : app.internetMode === "both"
                              ? "Online + Offline"
                              : app.internetMode === "online_required"
                                ? "Online Required (डेटा ज़रूरी)"
                                : "Connectivity Not Specified"}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-md border ${
                            app.sharesUserData === false
                              ? "bg-emerald-950/30 border-emerald-500/40 text-emerald-300"
                              : app.sharesUserData === true
                                ? "bg-amber-950/30 border-amber-500/40 text-amber-200"
                                : "bg-[#0a0f1c] border-[#23314b] text-[#94a3b8]"
                          }`}
                        >
                          {app.sharesUserData === false
                            ? "No Data Shared"
                            : app.sharesUserData === true
                              ? "Shares Data"
                              : "Data Sharing Unspecified"}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-md border font-mono ${
                            isRealApkDownloadUrl(app.apkUrl)
                              ? "bg-emerald-950/30 border-emerald-500/40 text-emerald-300"
                              : "bg-rose-950/40 border-rose-500/40 text-rose-300"
                          }`}
                        >
                          {app.apkUrl?.startsWith("/api/apks/")
                            ? "Real APK Hosted"
                            : isRealApkDownloadUrl(app.apkUrl)
                              ? "HTTPS Direct APK"
                              : "No Real APK Attached"}
                        </span>
                      </div>
                      {app.privacyPolicyUrl && (
                        <p className="mt-2">
                          <a
                            href={app.privacyPolicyUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 text-xs font-mono text-emerald-400 hover:underline break-all"
                          >
                            <ExternalLink size={12} className="shrink-0" />
                            Privacy Policy: {app.privacyPolicyUrl}
                          </a>
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5 shrink-0">
                    <button
                      type="button"
                      disabled={processingId === app.id}
                      onClick={() => void handleApproveApp(app.id)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-bold whitespace-nowrap"
                    >
                      <CheckCircle size={14} />
                      {processingId === app.id ? "..." : "Approve"}
                    </button>

                    <button
                      type="button"
                      disabled={processingId === app.id}
                      onClick={() => setRejectCandidate(app)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#a83245] hover:bg-[#c43d52] disabled:opacity-50 text-white text-xs font-bold whitespace-nowrap"
                    >
                      <XCircle size={14} />
                      Reject
                    </button>
                  </div>
                </div>

                {app.screenshots.length > 0 && (
                  <div className="flex items-center gap-2.5 overflow-x-auto pb-1">
                    {app.screenshots.map((shot, idx) => (
                      <img
                        key={`${app.id}-admin-shot-${idx}`}
                        src={shot}
                        alt={`${app.name} screenshot ${idx + 1}`}
                        referrerPolicy="no-referrer"
                        className="h-24 w-16 object-cover rounded-lg border border-[#23314b] shrink-0 bg-[#0a0f1c]"
                      />
                    ))}
                  </div>
                )}

                {/* Automated APK Security & Junk Research Summary */}
                <div className="p-3.5 rounded-xl bg-[#0a0f1c] border border-[#23314b] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    {app.scanStatus === "passed" ? (
                      <ShieldCheck size={16} className="text-emerald-400 shrink-0" />
                    ) : app.scanStatus === "warnings" ? (
                      <AlertTriangle size={16} className="text-amber-400 shrink-0" />
                    ) : app.scanStatus === "blocked" ? (
                      <ShieldAlert size={16} className="text-rose-400 shrink-0" />
                    ) : (
                      <FileSearch size={16} className="text-[#94a3b8] shrink-0" />
                    )}
                    <span className="text-[#cbd5e1] truncate">
                      {app.scanSummary ||
                        "APK स्कैन रिपोर्ट उपलब्ध नहीं (APK अपलोड होना बाकी है)।"}
                    </span>
                  </div>
                  <div className="font-mono text-[11px] text-[#94a3b8] tabular-nums shrink-0">
                    Score: {typeof app.scanScore === "number" ? `${app.scanScore}/100` : "—"} ·
                    Junk: {app.junkFilesCount ?? 0} · Harmful: {app.harmfulFilesCount ?? 0}
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>

      {/* Developer ID Requests Modal Box */}
      {devBoxOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="dev-requests-box-title"
          onClick={() => setDevBoxOpen(false)}
        >
          <div
            className="w-full max-w-4xl max-h-[88vh] flex flex-col rounded-2xl bg-[#111827] border border-[#23314b] overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-5 sm:p-6 border-b border-[#23314b] flex items-start justify-between gap-4">
              <div>
                <h3
                  id="dev-requests-box-title"
                  className="text-lg font-bold text-white flex items-center gap-2"
                >
                  <BadgeCheck size={20} className="text-[#60a5fa]" />
                  Developer ID Requests ({devRequests.length})
                </h3>
                <p className="text-xs text-[#94a3b8] mt-0.5">
                  देखें कौन सा डेवलपर Approved है, और जरूरत पड़ने पर आवेदन Approve या Reject / Revoke करें।
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDevBoxOpen(false)}
                aria-label="Close Developer ID Requests box"
                className="p-2 rounded-xl text-[#94a3b8] hover:text-white hover:bg-[#1e293b]"
              >
                <X size={20} />
              </button>
            </div>

            <div className="p-4 sm:px-6 border-b border-[#1e293b] bg-[#0d1424] space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                <div className="flex-1 flex items-center gap-2.5 px-3.5 py-2 rounded-xl bg-[#111827] border border-[#23314b] focus-within:border-[#3b82f6]">
                  <Search size={16} className="text-[#7e91b2] shrink-0" />
                  <input
                    type="search"
                    value={devSearch}
                    onChange={(e) => setDevSearch(e.target.value)}
                    placeholder="नाम, स्टूडियो, ईमेल या Developer ID खोजें..."
                    className="flex-1 min-w-0 bg-transparent text-xs sm:text-sm text-white placeholder-[#7e91b2] focus:outline-none"
                  />
                </div>

                <div className="flex items-center gap-1.5 overflow-x-auto">
                  {(
                    [
                      { id: "all", label: `All (${devRequests.length})` },
                      {
                        id: "approved",
                        label: `Approved (${approvedDevRequestsCount})`,
                      },
                      {
                        id: "pending",
                        label: `Pending (${pendingDevRequestsCount})`,
                      },
                      {
                        id: "rejected",
                        label: `Rejected (${rejectedDevRequestsCount})`,
                      },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setDevFilter(tab.id)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                        devFilter === tab.id
                          ? "bg-[#2563eb] text-white"
                          : "bg-[#111827] border border-[#23314b] text-[#94a3b8] hover:text-white"
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-[#1e293b]">
              {filteredDevRequests.length === 0 ? (
                <div className="p-8 text-center text-sm text-[#94a3b8]">
                  इस फ़िल्टर में कोई Developer ID रिक्वेस्ट नहीं मिली।
                </div>
              ) : (
                filteredDevRequests.map((req) => (
                  <article
                    key={req.uid}
                    className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 p-5"
                  >
                    <div className="space-y-1.5 min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h4 className="text-base font-bold text-white">
                          {req.applicantName}
                        </h4>
                        <span className="text-xs text-[#60a5fa]">
                          · {req.studioName}
                        </span>
                        <span
                          className={`text-[11px] font-mono font-bold uppercase ${
                            req.status === "approved"
                              ? "text-emerald-400"
                              : req.status === "rejected"
                                ? "text-rose-400"
                                : "text-amber-400"
                          }`}
                        >
                          · {req.status}
                        </span>
                      </div>

                      <p className="text-xs text-[#cbd5e1]">{req.appPurpose}</p>

                      <div className="flex flex-wrap items-center gap-2 text-xs text-[#94a3b8] font-mono">
                        <span>Country: {req.country || "—"}</span>
                        <span aria-hidden="true">·</span>
                        <span>Email: {req.email}</span>
                        <span aria-hidden="true">·</span>
                        <span>Contact: {req.phoneOrContact}</span>
                        {req.developerCode && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-emerald-400 font-bold">
                              ID: {req.developerCode}
                            </span>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                      {(req.status === "pending" || req.status === "rejected") && (
                        <button
                          type="button"
                          disabled={processingId === req.uid}
                          onClick={() => void handleApproveDeveloper(req)}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-bold whitespace-nowrap"
                        >
                          <CheckCircle size={14} />
                          {processingId === req.uid ? "..." : "Approve & Issue ID"}
                        </button>
                      )}

                      {(req.status === "pending" || req.status === "approved") && (
                        <button
                          type="button"
                          disabled={processingId === req.uid}
                          onClick={() => setRejectDevTarget(req)}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#a83245] hover:bg-[#c43d52] disabled:opacity-50 text-white text-xs font-bold whitespace-nowrap"
                        >
                          <XCircle size={14} />
                          {req.status === "approved" ? "Reject / Revoke" : "Reject"}
                        </button>
                      )}

                      {req.status === "approved" && req.developerCode && (
                        <a
                          href={buildDeveloperApprovalMailto(
                            req.email,
                            req.applicantName,
                            req.developerCode
                          )}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#172136] hover:bg-[#1e2b45] border border-[#23314b] text-xs font-semibold text-[#e2e8f0] whitespace-nowrap"
                        >
                          <Mail size={14} />
                          Email ID
                        </a>
                      )}
                    </div>
                  </article>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Developer Access Management Modal Box */}
      {accessBoxOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="access-box-title"
          onClick={() => setAccessBoxOpen(false)}
        >
          <div
            className="w-full max-w-3xl max-h-[88vh] flex flex-col rounded-2xl bg-[#111827] border border-[#23314b] overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-5 sm:p-6 border-b border-[#23314b] flex items-start justify-between gap-4">
              <div>
                <h3
                  id="access-box-title"
                  className="text-lg font-bold text-white flex items-center gap-2"
                >
                  <Users size={20} className="text-emerald-400" />
                  Developer Access Management ({users.length})
                </h3>
                <p className="text-xs text-[#94a3b8] mt-0.5">
                  सभी यूज़र्स, डेवलपर्स और एडमिन अकाउंट्स देखें व रोल मैनेज करें।
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAccessBoxOpen(false)}
                aria-label="Close Developer Access Management box"
                className="p-2 rounded-xl text-[#94a3b8] hover:text-white hover:bg-[#1e293b]"
              >
                <X size={20} />
              </button>
            </div>

            <div className="p-4 sm:px-6 border-b border-[#1e293b] bg-[#0d1424] space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                <div className="flex-1 flex items-center gap-2.5 px-3.5 py-2 rounded-xl bg-[#111827] border border-[#23314b] focus-within:border-[#3b82f6]">
                  <Search size={16} className="text-[#7e91b2] shrink-0" />
                  <input
                    type="search"
                    value={accessSearch}
                    onChange={(e) => setAccessSearch(e.target.value)}
                    placeholder="नाम, रोल या Dev ID खोजें..."
                    className="flex-1 min-w-0 bg-transparent text-xs sm:text-sm text-white placeholder-[#7e91b2] focus:outline-none"
                  />
                </div>

                <div className="flex items-center gap-1.5 overflow-x-auto">
                  {(
                    [
                      { id: "all", label: `All (${users.length})` },
                      {
                        id: "developer",
                        label: `Developers (${developerUsersCount})`,
                      },
                      { id: "user", label: `Users (${regularUsersCount})` },
                      { id: "admin", label: `Admins (${adminUsersCount})` },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setAccessFilter(tab.id)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                        accessFilter === tab.id
                          ? "bg-[#2563eb] text-white"
                          : "bg-[#111827] border border-[#23314b] text-[#94a3b8] hover:text-white"
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-[#1e293b]">
              {filteredAccessUsers.length === 0 ? (
                <p className="p-8 text-center text-sm text-[#94a3b8]">
                  कोई यूज़र रिकॉर्ड नहीं मिला।
                </p>
              ) : (
                filteredAccessUsers.map((u) => (
                  <div
                    key={u.uid}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 py-4"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-bold text-white truncate">
                          {u.name}
                        </p>
                        <span
                          className={`text-[10px] font-mono font-bold uppercase ${
                            u.role === "admin"
                              ? "text-amber-400"
                              : u.role === "developer"
                                ? "text-emerald-400"
                                : "text-[#94a3b8]"
                          }`}
                        >
                          · {u.role}
                        </span>
                      </div>
                      <p className="text-xs text-[#94a3b8] mt-0.5 font-mono">
                        {u.developerIdCode
                          ? `Dev ID: ${u.developerIdCode} · `
                          : ""}
                        ID: {u.uid.slice(0, 12)}
                      </p>
                    </div>

                    {u.role === "user" && (
                      <button
                        type="button"
                        disabled={processingId === u.uid}
                        onClick={() => void handlePromoteDeveloper(u.uid)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#2563eb] hover:bg-[#1d4ed8] disabled:opacity-50 text-white text-xs font-bold whitespace-nowrap shrink-0"
                      >
                        <UserPlus size={14} />
                        {processingId === u.uid ? "..." : "Make Developer"}
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Store Apps Catalog Modal Box */}
      {catalogBoxOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="catalog-box-title"
          onClick={() => setCatalogBoxOpen(false)}
        >
          <div
            className="w-full max-w-4xl max-h-[88vh] flex flex-col rounded-2xl bg-[#111827] border border-[#23314b] overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-5 sm:p-6 border-b border-[#23314b] flex items-start justify-between gap-4">
              <div>
                <h3
                  id="catalog-box-title"
                  className="text-lg font-bold text-white flex items-center gap-2"
                >
                  <Package size={20} className="text-violet-400" />
                  Store Apps Catalog ({allApps.length})
                </h3>
                <p className="text-xs text-[#94a3b8] mt-0.5">
                  लाइव ऐप्स को Unpublish/Reject करें, अस्वीकृत ऐप्स को पुनः Approve करें या लिस्टिंग Delete करें।
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCatalogBoxOpen(false)}
                aria-label="Close Store Apps Catalog box"
                className="p-2 rounded-xl text-[#94a3b8] hover:text-white hover:bg-[#1e293b]"
              >
                <X size={20} />
              </button>
            </div>

            <div className="p-4 sm:px-6 border-b border-[#1e293b] bg-[#0d1424] space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                <div className="flex-1 flex items-center gap-2.5 px-3.5 py-2 rounded-xl bg-[#111827] border border-[#23314b] focus-within:border-[#3b82f6]">
                  <Search size={16} className="text-[#7e91b2] shrink-0" />
                  <input
                    type="search"
                    value={catalogSearch}
                    onChange={(e) => setCatalogSearch(e.target.value)}
                    placeholder="ऐप का नाम, पैकेज या डेवलपर खोजें..."
                    className="flex-1 min-w-0 bg-transparent text-xs sm:text-sm text-white placeholder-[#7e91b2] focus:outline-none"
                  />
                </div>

                <div className="flex items-center gap-1.5 overflow-x-auto">
                  {(
                    [
                      { id: "all", label: `All (${allApps.length})` },
                      {
                        id: "approved",
                        label: `Live (${approvedAppsCount})`,
                      },
                      { id: "pending", label: `Pending (${apps.length})` },
                      {
                        id: "rejected",
                        label: `Rejected (${rejectedAppsCount})`,
                      },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setCatalogFilter(tab.id)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                        catalogFilter === tab.id
                          ? "bg-[#2563eb] text-white"
                          : "bg-[#111827] border border-[#23314b] text-[#94a3b8] hover:text-white"
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-[#1e293b]">
              {filteredCatalogApps.length === 0 ? (
                <p className="p-8 text-center text-sm text-[#94a3b8]">
                  इस फ़िल्टर में कोई ऐप नहीं मिला।
                </p>
              ) : (
                filteredCatalogApps.map((app) => (
                  <article
                    key={app.id}
                    className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 p-5"
                  >
                    <div className="flex items-start gap-3.5 min-w-0 flex-1">
                      <AppIcon app={app} size="md" />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h4 className="text-base font-bold text-white truncate">
                            {app.name}
                          </h4>
                          <span
                            className={`text-[11px] font-mono font-bold uppercase ${
                              app.status === "approved"
                                ? "text-emerald-400"
                                : app.status === "rejected"
                                  ? "text-rose-400"
                                  : "text-amber-400"
                            }`}
                          >
                            · {app.status}
                          </span>
                        </div>
                        <p className="text-xs text-[#94a3b8] mt-0.5 font-mono truncate">
                          {app.packageName} · v{app.version} · {app.developerName} ·{" "}
                          {app.downloads.toLocaleString("en-IN")} installs
                        </p>
                        {app.rejectionReason && app.status === "rejected" && (
                          <p className="mt-1 text-xs text-rose-300">
                            Reason: {app.rejectionReason}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {app.status !== "approved" && (
                        <button
                          type="button"
                          disabled={processingId === app.id}
                          onClick={() => void handleApproveApp(app.id)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-bold whitespace-nowrap"
                        >
                          <CheckCircle size={13} />
                          Approve
                        </button>
                      )}
                      {app.status !== "rejected" && (
                        <button
                          type="button"
                          disabled={processingId === app.id}
                          onClick={() => {
                            setRejectAppReason(app.rejectionReason || "");
                            setRejectCandidate(app);
                          }}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 disabled:opacity-50 text-white text-xs font-bold whitespace-nowrap"
                        >
                          <XCircle size={13} />
                          {app.status === "approved" ? "Unpublish" : "Reject"}
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={processingId === app.id}
                        onClick={() => setDeleteAppCandidate(app)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#421e2a] hover:bg-[#5c2638] border border-[#873747] disabled:opacity-50 text-[#ffabb5] text-xs font-bold whitespace-nowrap"
                      >
                        <Trash2 size={13} />
                        Delete
                      </button>
                    </div>
                  </article>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* User Safety Reports Modal Box */}
      {reportsBoxOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="reports-box-title"
          onClick={() => setReportsBoxOpen(false)}
        >
          <div
            className="w-full max-w-3xl max-h-[88vh] flex flex-col rounded-2xl bg-[#111827] border border-[#23314b] overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-5 sm:p-6 border-b border-[#23314b] flex items-start justify-between gap-4">
              <div>
                <h3
                  id="reports-box-title"
                  className="text-lg font-bold text-white flex items-center gap-2"
                >
                  <Flag size={20} className="text-rose-400" />
                  User Safety Reports ({reports.length})
                </h3>
                <p className="text-xs text-[#94a3b8] mt-0.5">
                  स्टोर यूज़र्स द्वारा रिपोर्ट किए गए ऐप्स की जाँच करें और तुरंत कार्रवाई करें।
                </p>
              </div>
              <button
                type="button"
                onClick={() => setReportsBoxOpen(false)}
                aria-label="Close Safety Reports box"
                className="p-2 rounded-xl text-[#94a3b8] hover:text-white hover:bg-[#1e293b]"
              >
                <X size={20} />
              </button>
            </div>

            <div className="p-4 sm:px-6 border-b border-[#1e293b] bg-[#0d1424] flex items-center gap-1.5 overflow-x-auto">
              {(
                [
                  { id: "all", label: `All (${reports.length})` },
                  { id: "open", label: `Open (${openReportsCount})` },
                  {
                    id: "resolved",
                    label: `Resolved (${resolvedReportsCount})`,
                  },
                  {
                    id: "dismissed",
                    label: `Dismissed (${dismissedReportsCount})`,
                  },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setReportsFilter(tab.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                    reportsFilter === tab.id
                      ? "bg-[#2563eb] text-white"
                      : "bg-[#111827] border border-[#23314b] text-[#94a3b8] hover:text-white"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-[#1e293b]">
              {filteredReports.length === 0 ? (
                <p className="p-8 text-center text-sm text-[#94a3b8]">
                  कोई सुरक्षा रिपोर्ट उपलब्ध नहीं है।
                </p>
              ) : (
                filteredReports.map((rep) => {
                  const targetApp = allApps.find((a) => a.id === rep.appId);
                  return (
                    <article key={rep.id} className="p-5 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <h4 className="text-sm font-bold text-white">
                            {rep.appName}
                          </h4>
                          <span className="px-2 py-0.5 rounded-md bg-rose-950/50 border border-rose-500/40 text-[10px] font-mono font-bold uppercase text-rose-300">
                            {rep.reason}
                          </span>
                          <span
                            className={`text-[11px] font-mono font-bold uppercase ${
                              rep.status === "open"
                                ? "text-amber-400"
                                : rep.status === "resolved"
                                  ? "text-emerald-400"
                                  : "text-[#94a3b8]"
                            }`}
                          >
                            · {rep.status}
                          </span>
                        </div>
                        <span className="text-[11px] text-[#7e91b2] font-mono">
                          {new Date(rep.createdAt).toLocaleDateString()}
                        </span>
                      </div>

                      <p className="text-xs text-[#cbd5e1] leading-relaxed">
                        {rep.details}
                      </p>

                      <div className="flex flex-wrap items-center gap-2">
                        {rep.status !== "resolved" && (
                          <button
                            type="button"
                            disabled={processingId === rep.id}
                            onClick={() =>
                              void handleReportStatusChange(rep.id, "resolved")
                            }
                            className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-bold"
                          >
                            Mark Resolved
                          </button>
                        )}
                        {rep.status !== "dismissed" && (
                          <button
                            type="button"
                            disabled={processingId === rep.id}
                            onClick={() =>
                              void handleReportStatusChange(rep.id, "dismissed")
                            }
                            className="px-3 py-1.5 rounded-xl bg-[#172136] hover:bg-[#1e2b45] border border-[#23314b] disabled:opacity-50 text-[#e2e8f0] text-xs font-semibold"
                          >
                            Dismiss
                          </button>
                        )}
                        {targetApp && targetApp.status !== "rejected" && (
                          <button
                            type="button"
                            onClick={() => {
                              setRejectAppReason(
                                `User Safety Report (${rep.reason}): ${rep.details.slice(0, 180)}`
                              );
                              setRejectCandidate(targetApp);
                            }}
                            className="px-3 py-1.5 rounded-xl bg-[#a83245] hover:bg-[#c43d52] text-white text-xs font-bold"
                          >
                            Unpublish / Reject App
                          </button>
                        )}
                      </div>
                    </article>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {rejectCandidate && (
        <div
          className="fixed inset-0 z-[60] bg-black/75 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="reject-dialog-title"
        >
          <div className="w-full max-w-md rounded-2xl bg-[#111827] border border-[#23314b] p-6 space-y-4">
            <h3 id="reject-dialog-title" className="text-lg font-bold text-white">
              {rejectCandidate.status === "approved"
                ? "ऐप Unpublish / Reject करें"
                : "ऐप Reject करने की पुष्टि करें"}
            </h3>
            <p className="text-sm text-[#cbd5e1]">
              ऐप: <strong>{rejectCandidate.name}</strong> (v
              {rejectCandidate.version})
            </p>
            <textarea
              rows={3}
              maxLength={VALIDATION_LIMITS.REJECTION_REASON_MAX}
              value={rejectAppReason}
              onChange={(e) => setRejectAppReason(e.target.value)}
              placeholder="डेवलपर के लिए कारण लिखें (उदा: Privacy Policy लिंक काम नहीं कर रहा / संदिग्ध APK)..."
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#0a0f1c] border border-[#23314b] text-sm text-white placeholder-[#7e91b2] focus:border-[#3b82f6] focus:outline-none"
            />
            <div className="flex items-center justify-end gap-3 pt-1">
              <button
                type="button"
                onClick={() => {
                  setRejectCandidate(null);
                  setRejectAppReason("");
                }}
                className="px-4 py-2 rounded-xl bg-[#172136] hover:bg-[#1e2b45] text-xs font-semibold text-[#e2e8f0]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void confirmRejectApp()}
                className="px-4 py-2 rounded-xl bg-[#a83245] hover:bg-[#c43d52] text-xs font-bold text-white"
              >
                Confirm Reject
              </button>
            </div>
          </div>
        </div>
      )}

      {deleteAppCandidate && (
        <div
          className="fixed inset-0 z-[60] bg-black/75 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="admin-delete-app-title"
        >
          <div className="w-full max-w-md rounded-2xl bg-[#111827] border border-[#23314b] p-6 space-y-4">
            <h3
              id="admin-delete-app-title"
              className="text-lg font-bold text-white"
            >
              ऐप स्थायी रूप से Delete करें?
            </h3>
            <p className="text-sm text-[#cbd5e1]">
              क्या आप वाकई <strong>{deleteAppCandidate.name}</strong> (
              {deleteAppCandidate.packageName}) को स्टोर से स्थायी रूप से हटाना चाहते हैं?
            </p>
            <div className="flex items-center justify-end gap-3 pt-1">
              <button
                type="button"
                onClick={() => setDeleteAppCandidate(null)}
                className="px-4 py-2 rounded-xl bg-[#172136] hover:bg-[#1e2b45] text-xs font-semibold text-[#e2e8f0]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void confirmDeleteApp()}
                className="px-4 py-2 rounded-xl bg-[#a83245] hover:bg-[#c43d52] text-xs font-bold text-white"
              >
                Confirm Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {rejectDevTarget && (
        <div
          className="fixed inset-0 z-[60] bg-black/75 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="reject-dev-title"
        >
          <div className="w-full max-w-md rounded-2xl bg-[#111827] border border-[#23314b] p-6 space-y-4">
            <h3 id="reject-dev-title" className="text-lg font-bold text-white">
              {rejectDevTarget.status === "approved"
                ? "डेवलपर अकाउंट Reject / Revoke करें"
                : "Developer ID आवेदन अस्वीकार करें"}
            </h3>
            <p className="text-sm text-[#cbd5e1]">
              आवेदक: <strong>{rejectDevTarget.applicantName}</strong> ({rejectDevTarget.studioName}
              {rejectDevTarget.country ? ` · ${rejectDevTarget.country}` : ""})
            </p>
            {rejectDevTarget.status === "approved" && (
              <p className="text-xs text-rose-300">
                Revoke करने पर इनकी Developer ID ({rejectDevTarget.developerCode}) तुरंत निष्क्रिय हो जाएगी और वे नए ऐप्स अपलोड नहीं कर पाएंगे।
              </p>
            )}
            <textarea
              rows={3}
              maxLength={VALIDATION_LIMITS.ADMIN_NOTE_MAX}
              value={rejectDevReason}
              onChange={(e) => setRejectDevReason(e.target.value)}
              placeholder="अस्वीकार करने का कारण लिखें (आवेदक को दिखाई देगा)..."
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#0a0f1c] border border-[#23314b] text-sm text-white placeholder-[#7e91b2] focus:border-[#3b82f6] focus:outline-none"
            />
            <div className="flex items-center justify-end gap-3 pt-1">
              <button
                type="button"
                onClick={() => {
                  setRejectDevTarget(null);
                  setRejectDevReason("");
                }}
                className="px-4 py-2 rounded-xl bg-[#172136] hover:bg-[#1e2b45] text-xs font-semibold text-[#e2e8f0]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void confirmRejectDeveloper()}
                className="px-4 py-2 rounded-xl bg-[#a83245] hover:bg-[#c43d52] text-xs font-bold text-white"
              >
                Confirm Reject
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
