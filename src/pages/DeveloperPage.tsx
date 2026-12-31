import {
  useCallback,
  useEffect,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";
import {
  AlertTriangle,
  ArrowLeft,
  BadgeCheck,
  CheckCircle,
  Clock,
  Code2,
  Copy,
  Edit3,
  ExternalLink,
  Eye,
  FileSearch,
  ImagePlus,
  Link2,
  LogIn,
  Mail,
  Package,
  Play,
  Plus,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Star,
  Trash2,
  Upload,
  Wifi,
  WifiOff,
  X,
} from "lucide-react";
import AppIcon from "../components/AppIcon";
import { useAuth } from "../context/AuthContext";
import { useInstalledApps } from "../context/InstalledAppsContext";
import {
  deleteStoreApp,
  getDeveloperAppById,
  getDeveloperDashboard,
  getMyDeveloperRequest,
  submitDeveloperApp,
  submitDeveloperRequest,
  updateDeveloperApp,
  updateDeveloperExternalApkUrl,
  uploadDeveloperApk,
} from "../services/firestoreService";
import {
  APP_CATEGORIES,
  VALIDATION_LIMITS,
  type DeveloperDashboardData,
  type DeveloperRequest,
  type InternetMode,
  type StoreApp,
} from "../types/store";
import {
  analyzeApkFile,
  validateRealPackageName,
  type ApkScanReport,
} from "../utils/apkScanner";
import {
  formatBuildSize,
  formatCompactDownloads,
  getStoreItemLabel,
} from "../utils/appVisuals";
import {
  compressAppIconFile,
  compressScreenshotFile,
  isRealApkDownloadUrl,
  isSafeHttpUrl,
  isSafeImageRef,
  isSafePublicHttpsUrl,
} from "../utils/mediaProcessor";

interface DeveloperPageProps {
  onNotify: (message: string, tone?: "success" | "error" | "info") => void;
  onOpenLegal?: (mode: "terms" | "privacy") => void;
  onRefreshStore?: () => Promise<void>;
  onSwitchAccount?: () => void;
}

export default function DeveloperPage({
  onNotify,
  onOpenLegal,
  onRefreshStore,
  onSwitchAccount,
}: DeveloperPageProps) {
  const { user, authReady, refreshUser } = useAuth();
  const { purgeAppLocally } = useInstalledApps();
  const [dashboard, setDashboard] = useState<DeveloperDashboardData | null>(null);
  const [devRequest, setDevRequest] = useState<DeveloperRequest | null>(null);
  const [selectedApp, setSelectedApp] = useState<StoreApp | null>(null);
  const [loadingDetails, setLoadingDetails] = useState(false);

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [submittingRequest, setSubmittingRequest] = useState(false);
  const [uploadingId, setUploadingId] = useState<string | null>(null);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [externalUrlDraft, setExternalUrlDraft] = useState("");
  const [savingExternalUrl, setSavingExternalUrl] = useState(false);
  const [scanningApk, setScanningApk] = useState(false);
  const [stagedApk, setStagedApk] = useState<{
    file: File;
    report: ApkScanReport;
  } | null>(null);
  const [lastScanReport, setLastScanReport] = useState<ApkScanReport | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const [reqForm, setReqForm] = useState({
    applicantName: user?.name || "",
    studioName: "",
    country: user?.country || "India",
    email: user?.email || "",
    phoneOrContact: "",
    studioPasscode: "",
    portfolioUrl: "",
    appPurpose: "",
  });
  const [acceptedDeveloperLegal, setAcceptedDeveloperLegal] = useState(false);

  const [form, setForm] = useState({
    name: "",
    description: "",
    category: "Tools",
    version: "1.0.0",
    packageName: "",
    iconUrl: "",
    privacyPolicyUrl: "",
    screenshots: [] as string[],
    internetMode: "online_required" as InternetMode,
    sharesUserData: false,
    dataSafetyNote: "",
    whatsNew: "",
    externalApkUrl: "",
    testPlayUrl: "",
  });
  const [processingMedia, setProcessingMedia] = useState(false);
  const [screenshotUrlInput, setScreenshotUrlInput] = useState("");

  const [editMode, setEditMode] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);
  const [editScreenshotUrlInput, setEditScreenshotUrlInput] = useState("");
  const [editForm, setEditForm] = useState({
    name: "",
    description: "",
    category: "Tools",
    version: "1.0.0",
    iconUrl: "",
    privacyPolicyUrl: "",
    screenshots: [] as string[],
    internetMode: "online_required" as InternetMode,
    sharesUserData: false,
    dataSafetyNote: "",
    whatsNew: "",
    externalApkUrl: "",
    testPlayUrl: "",
  });
  const [deleteTargetApp, setDeleteTargetApp] = useState<StoreApp | null>(null);
  const [deletingApp, setDeletingApp] = useState(false);

  const isStudioMember = user?.role === "developer" || user?.role === "admin";
  const formItemLabelHi = getStoreItemLabel(form.category, "hi");
  const formItemLabelEn = getStoreItemLabel(form.category, "en");
  const livePackageCheck = form.packageName.trim()
    ? validateRealPackageName(form.packageName, {
        detectedPackageName: stagedApk?.report.detectedPackageName,
      })
    : null;

  const signedInEmail = (user?.email || "").trim().toLowerCase();
  const enteredDevEmail = reqForm.email.trim().toLowerCase();
  const isDifferentDevEmail = Boolean(
    enteredDevEmail && enteredDevEmail !== signedInEmail
  );
  const isValidEnteredEmail =
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(enteredDevEmail) &&
    enteredDevEmail.length <= 180;

  const loadWorkspace = useCallback(async () => {
    if (!authReady || !user) {
      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");
    try {
      if (user.role === "developer" || user.role === "admin") {
        const data = await getDeveloperDashboard(user);
        setDashboard(data);
      } else {
        const req = await getMyDeveloperRequest(user.uid);
        setDevRequest(req);
        if (req && req.status === "rejected") {
          setReqForm({
            applicantName: req.applicantName,
            studioName: req.studioName,
            country: req.country || "India",
            email: req.email || user.email || "",
            phoneOrContact: req.phoneOrContact,
            studioPasscode: "",
            portfolioUrl: req.portfolioUrl || "",
            appPurpose: req.appPurpose,
          });
        } else {
          setReqForm((prev) => ({
            ...prev,
            applicantName: prev.applicantName || user.name,
            country: prev.country || user.country || "India",
            email: prev.email || user.email || "",
          }));
        }
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Developer Workspace लोड नहीं हुआ।"
      );
    } finally {
      setLoading(false);
    }
  }, [authReady, user]);

  useEffect(() => {
    setSelectedApp(null);
    setEditMode(false);
    setDeleteTargetApp(null);
    setAcceptedDeveloperLegal(false);
    setMessage("");
    setError("");
    setReqForm({
      applicantName: user?.name || "",
      studioName: "",
      country: user?.country || "India",
      email: user?.email || "",
      phoneOrContact: "",
      studioPasscode: "",
      portfolioUrl: "",
      appPurpose: "",
    });
  }, [user?.uid]);

  useEffect(() => {
    void loadWorkspace();
  }, [loadWorkspace]);

  async function handleCopyDeveloperId(code: string) {
    try {
      await navigator.clipboard.writeText(code);
      onNotify(`Developer ID (${code}) कॉपी हो गई।`, "success");
    } catch {
      onNotify(`आपकी Developer ID: ${code}`, "info");
    }
  }

  async function handleDeveloperApplication(event: FormEvent) {
    event.preventDefault();
    if (!user) return;
    setMessage("");
    setError("");

    if (!acceptedDeveloperLegal) {
      setError(
        "डेवलपर अकाउंट बनाने से पहले कृपया MG AppStore की Terms & Conditions और Privacy Policy को स्वीकार (टिक) करें।"
      );
      return;
    }

    setSubmittingRequest(true);
    try {
      const res = await submitDeveloperRequest(user, {
        ...reqForm,
        email: enteredDevEmail || signedInEmail,
        acceptedLegal: true,
      });
      if (!res.success) {
        setError(res.message);
        return;
      }
      setReqForm((prev) => ({ ...prev, studioPasscode: "" }));
      if (res.request) setDevRequest(res.request);

      const finalMsg =
        res.autoApproved && !res.emailSent
          ? `${res.message} (${res.emailMessage || "नोट: स्वचालित Gmail ईमेल के लिए Admin को सर्वर में SMTP_USER/SMTP_PASS सेट करना होगा।"})`
          : res.message;

      setMessage(finalMsg);
      onNotify(res.message, "success");

      if (res.autoApproved) {
        await refreshUser();
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "आवेदन सबमिट नहीं हो पाया।"
      );
    } finally {
      setSubmittingRequest(false);
    }
  }

  async function handleStageApkForSubmission(
    event: ChangeEvent<HTMLInputElement>
  ) {
    const file = event.target.files?.[0];
    if (!file) return;
    setScanningApk(true);
    setError("");
    setMessage("");
    const enteredPkgBeforeAutoFill = form.packageName.trim();
    try {
      const report = await analyzeApkFile(file);
      setStagedApk({ file, report });
      setForm((p) => {
        const nextInternetMode =
          report.detectedInternetPermission === true
            ? "online_required"
            : report.detectedInternetPermission === false
              ? "offline_capable"
              : p.internetMode;
        const autoFilledPkg =
          !p.packageName.trim() && report.detectedPackageName
            ? report.detectedPackageName.toLowerCase()
            : p.packageName;
        return {
          ...p,
          internetMode: nextInternetMode,
          packageName: autoFilledPkg,
        };
      });

      if (report.scanStatus === "blocked") {
        setError(report.scanSummary);
        onNotify(
          `सुरक्षा जाँच में संदिग्ध/हानिकारक फाइलें मिलीं — ${formItemLabelHi} पैकेज ब्लॉक किया गया।`,
          "error"
        );
      } else if (!report.hasValidManifest || !report.hasDexCode) {
        const msg =
          "यह असली Android ऐप या गेम बिल्ड नहीं है — मान्य AndroidManifest.xml और compiled कोड ज़रूरी है।";
        setError(msg);
        onNotify(msg, "error");
      } else if (
        enteredPkgBeforeAutoFill &&
        report.detectedPackageName &&
        enteredPkgBeforeAutoFill.toLowerCase() !==
          report.detectedPackageName.trim().toLowerCase()
      ) {
        const mismatchMsg = `Package Name मेल नहीं खा रहा: आपने '${enteredPkgBeforeAutoFill}' डाला है, जबकि अपलोड फ़ाइल का असली Package Name '${report.detectedPackageName.trim().toLowerCase()}' है।`;
        setError(mismatchMsg);
        onNotify(mismatchMsg, "error");
      } else if (report.scanStatus === "warnings") {
        onNotify(
          `${formItemLabelHi} सुरक्षा स्कैन में कुछ चेतावनियाँ मिली हैं — कृपया रिपोर्ट देखें।`,
          "info"
        );
      } else {
        onNotify(
          `${formItemLabelHi} सुरक्षा जाँच सफल (${report.scanScore}/100)।`,
          "success"
        );
      }
    } finally {
      setScanningApk(false);
      event.target.value = "";
    }
  }

  async function openAppDetails(appId: string) {
    if (!user) return;
    setLoadingDetails(true);
    setEditMode(false);
    setError("");
    try {
      const details = await getDeveloperAppById(appId, user);
      if (!details) {
        setError("ऐप की जानकारी उपलब्ध नहीं है।");
        return;
      }
      setSelectedApp(details);
      setExternalUrlDraft(
        details.apkUrl && details.apkUrl.startsWith("https://")
          ? details.apkUrl
          : ""
      );
      setEditForm({
        name: details.name,
        description: details.description,
        category: details.category,
        version: details.version,
        iconUrl: details.iconUrl || "",
        privacyPolicyUrl: details.privacyPolicyUrl || "",
        screenshots: details.screenshots || [],
        internetMode: details.internetMode || "online_required",
        sharesUserData: Boolean(details.sharesUserData),
        dataSafetyNote: details.dataSafetyNote || "",
        whatsNew: details.whatsNew || "",
        externalApkUrl:
          details.apkUrl && details.apkUrl.startsWith("https://")
            ? details.apkUrl
            : "",
        testPlayUrl: details.testPlayUrl || "",
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "जानकारी लोड नहीं हुई।");
    } finally {
      setLoadingDetails(false);
    }
  }

  async function handleIconUpload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setProcessingMedia(true);
    setError("");
    try {
      const encoded = await compressAppIconFile(file);
      setForm((p) => ({ ...p, iconUrl: encoded }));
      onNotify("ऐप आइकॉन सफलतापूर्वक सेट हो गया।", "success");
    } catch (err) {
      setError(err instanceof Error ? err.message : "आइकॉन प्रोसेस नहीं हो पाया।");
    } finally {
      setProcessingMedia(false);
      event.target.value = "";
    }
  }

  async function handleScreenshotsUpload(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files || []);
    if (files.length === 0) return;

    const remaining = VALIDATION_LIMITS.SCREENSHOT_MAX_COUNT - form.screenshots.length;
    if (remaining <= 0) {
      setError(`आप अधिकतम ${VALIDATION_LIMITS.SCREENSHOT_MAX_COUNT} स्क्रीनशॉट जोड़ सकते हैं।`);
      event.target.value = "";
      return;
    }

    setProcessingMedia(true);
    setError("");
    try {
      const nextShots: string[] = [];
      for (const file of files.slice(0, remaining)) {
        const encoded = await compressScreenshotFile(file);
        nextShots.push(encoded);
      }
      setForm((p) => ({
        ...p,
        screenshots: [...p.screenshots, ...nextShots].slice(
          0,
          VALIDATION_LIMITS.SCREENSHOT_MAX_COUNT
        ),
      }));
      onNotify(`${nextShots.length} फीचर स्क्रीनशॉट जोड़े गए।`, "success");
    } catch (err) {
      setError(err instanceof Error ? err.message : "स्क्रीनशॉट अपलोड नहीं हो पाए।");
    } finally {
      setProcessingMedia(false);
      event.target.value = "";
    }
  }

  function handleAddScreenshotUrl() {
    const url = screenshotUrlInput.trim();
    if (!url) return;
    if (form.screenshots.length >= VALIDATION_LIMITS.SCREENSHOT_MAX_COUNT) {
      setError(`अधिकतम ${VALIDATION_LIMITS.SCREENSHOT_MAX_COUNT} स्क्रीनशॉट ही जोड़े जा सकते हैं।`);
      return;
    }
    if (!isSafeHttpUrl(url) || !isSafeImageRef(url, VALIDATION_LIMITS.SCREENSHOT_MAX_LENGTH)) {
      setError("कृपया स्क्रीनशॉट के लिए मान्य https:// इमेज लिंक डालें।");
      return;
    }
    setError("");
    setForm((p) => ({ ...p, screenshots: [...p.screenshots, url] }));
    setScreenshotUrlInput("");
  }

  function handleRemoveScreenshot(index: number) {
    setForm((p) => ({
      ...p,
      screenshots: p.screenshots.filter((_, idx) => idx !== index),
    }));
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!user) return;

    if (!form.iconUrl.trim()) {
      setError(`कृपया अपने ${formItemLabelHi} का आइकॉन अपलोड करें या उसका इमेज लिंक जोड़ें।`);
      return;
    }

    const pkgValidation = validateRealPackageName(form.packageName, {
      detectedPackageName: stagedApk?.report.detectedPackageName,
    });
    if (!pkgValidation.valid) {
      setError(pkgValidation.message);
      onNotify(pkgValidation.message, "error");
      return;
    }

    if (!isSafeHttpUrl(form.privacyPolicyUrl)) {
      setError("कृपया मान्य Privacy Policy लिंक (https:// से शुरू) दर्ज करें।");
      return;
    }
    if (
      form.testPlayUrl.trim() &&
      !isSafePublicHttpsUrl(
        form.testPlayUrl,
        VALIDATION_LIMITS.TEST_PLAY_URL_MAX
      )
    ) {
      setError(
        "कृपया Admin Play / Test Link के लिए मान्य सार्वजनिक https:// लिंक दर्ज करें।"
      );
      return;
    }
    if (stagedApk && stagedApk.report.scanStatus === "blocked") {
      setError(
        `इस ${formItemLabelHi} पैकेज में हानिकारक/संदिग्ध फाइलें मिली हैं। कृपया साफ बिल्ड चुनें।`
      );
      return;
    }
    if (
      stagedApk &&
      (!stagedApk.report.hasValidManifest || !stagedApk.report.hasDexCode)
    ) {
      setError(
        `अमान्य ${formItemLabelHi} पैकेज: केवल असली Android बिल्ड ही अप्रूवल के लिए सबमिट किया जा सकता है।`
      );
      return;
    }

    setMessage("");
    setError("");
    setSubmitting(true);
    setUploadProgress(stagedApk && !form.externalApkUrl.trim() ? 0 : null);

    try {
      const res = await submitDeveloperApp(
        user,
        form,
        stagedApk,
        (pct) => setUploadProgress(pct)
      );
      if (!res.success) {
        setError(res.message);
        return;
      }

      setMessage(res.message);
      onNotify(res.message, "success");
      setForm({
        name: "",
        description: "",
        category: "Tools",
        version: "1.0.0",
        packageName: "",
        iconUrl: "",
        privacyPolicyUrl: "",
        screenshots: [],
        internetMode: "online_required",
        sharesUserData: false,
        dataSafetyNote: "",
        whatsNew: "",
        externalApkUrl: "",
        testPlayUrl: "",
      });
      setScreenshotUrlInput("");
      setStagedApk(null);
      await Promise.all([loadWorkspace(), onRefreshStore?.()]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "ऐप Submit नहीं हो पाया।");
    } finally {
      setSubmitting(false);
      setUploadProgress(null);
    }
  }

  async function handleEditIconUpload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setProcessingMedia(true);
    setError("");
    try {
      const encoded = await compressAppIconFile(file);
      setEditForm((p) => ({ ...p, iconUrl: encoded }));
      onNotify("नया ऐप आइकॉन सेट हो गया।", "success");
    } catch (err) {
      setError(err instanceof Error ? err.message : "आइकॉन प्रोसेस नहीं हो पाया।");
    } finally {
      setProcessingMedia(false);
      event.target.value = "";
    }
  }

  async function handleEditScreenshotsUpload(
    event: ChangeEvent<HTMLInputElement>
  ) {
    const files = Array.from(event.target.files || []);
    if (files.length === 0) return;

    const remaining =
      VALIDATION_LIMITS.SCREENSHOT_MAX_COUNT - editForm.screenshots.length;
    if (remaining <= 0) {
      setError(
        `आप अधिकतम ${VALIDATION_LIMITS.SCREENSHOT_MAX_COUNT} स्क्रीनशॉट जोड़ सकते हैं।`
      );
      event.target.value = "";
      return;
    }

    setProcessingMedia(true);
    setError("");
    try {
      const nextShots: string[] = [];
      for (const file of files.slice(0, remaining)) {
        const encoded = await compressScreenshotFile(file);
        nextShots.push(encoded);
      }
      setEditForm((p) => ({
        ...p,
        screenshots: [...p.screenshots, ...nextShots].slice(
          0,
          VALIDATION_LIMITS.SCREENSHOT_MAX_COUNT
        ),
      }));
    } catch (err) {
      setError(err instanceof Error ? err.message : "स्क्रीनशॉट अपलोड नहीं हो पाए।");
    } finally {
      setProcessingMedia(false);
      event.target.value = "";
    }
  }

  function handleAddEditScreenshotUrl() {
    const url = editScreenshotUrlInput.trim();
    if (!url) return;
    if (editForm.screenshots.length >= VALIDATION_LIMITS.SCREENSHOT_MAX_COUNT) {
      setError(
        `अधिकतम ${VALIDATION_LIMITS.SCREENSHOT_MAX_COUNT} स्क्रीनशॉट ही जोड़े जा सकते हैं।`
      );
      return;
    }
    if (
      !isSafeHttpUrl(url) ||
      !isSafeImageRef(url, VALIDATION_LIMITS.SCREENSHOT_MAX_LENGTH)
    ) {
      setError("कृपया स्क्रीनशॉट के लिए मान्य https:// इमेज लिंक डालें।");
      return;
    }
    setError("");
    setEditForm((p) => ({ ...p, screenshots: [...p.screenshots, url] }));
    setEditScreenshotUrlInput("");
  }

  async function handleSaveAppEdit(event: FormEvent) {
    event.preventDefault();
    if (!selectedApp || !user) return;
    setSavingEdit(true);
    setError("");
    setMessage("");
    try {
      const res = await updateDeveloperApp(selectedApp, user, editForm);
      if (!res.success) {
        setError(res.message);
        onNotify(res.message, "error");
        return;
      }
      setMessage(res.message);
      onNotify(res.message, "success");
      setEditMode(false);
      if (res.updatedApp) {
        setSelectedApp(res.updatedApp);
      }
      await Promise.all([loadWorkspace(), onRefreshStore?.()]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "ऐप अपडेट नहीं हो सका।");
    } finally {
      setSavingEdit(false);
    }
  }

  async function confirmDeleteApp() {
    if (!deleteTargetApp) return;
    const target = deleteTargetApp;
    setDeletingApp(true);
    setError("");
    setMessage("");
    try {
      const res = await deleteStoreApp(target.id);
      purgeAppLocally(target.id);
      setDeleteTargetApp(null);
      setSelectedApp(null);
      setEditMode(false);
      setMessage(res.message);
      onNotify(res.message, "info");
      await Promise.all([loadWorkspace(), onRefreshStore?.()]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "ऐप हटाया नहीं जा सका।");
    } finally {
      setDeletingApp(false);
    }
  }

  async function handleApkUpload(appId: string, event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;

    setUploadingId(appId);
    setUploadProgress(0);
    setMessage("");
    setError("");

    try {
      const res = await uploadDeveloperApk(appId, file, (pct) =>
        setUploadProgress(pct)
      );
      if (res.report) {
        setLastScanReport(res.report);
      }
      if (!res.success) {
        setError(res.message);
        onNotify(res.message, "error");
        return;
      }
      setMessage(res.message);
      onNotify(res.message, "success");
      await Promise.all([loadWorkspace(), onRefreshStore?.()]);
      if (selectedApp?.id === appId && user) {
        const refreshed = await getDeveloperAppById(appId, user);
        setSelectedApp(refreshed);
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "इंस्टॉलर पैकेज अपलोड नहीं हो पाया।"
      );
    } finally {
      setUploadingId(null);
      setUploadProgress(null);
      event.target.value = "";
    }
  }

  async function handleSaveExternalApkUrl(event: FormEvent) {
    event.preventDefault();
    if (!selectedApp || !user) return;
    setSavingExternalUrl(true);
    setError("");
    setMessage("");
    try {
      const res = await updateDeveloperExternalApkUrl(
        selectedApp,
        externalUrlDraft
      );
      if (!res.success) {
        setError(res.message);
        onNotify(res.message, "error");
        return;
      }
      setMessage(res.message);
      onNotify(res.message, "success");
      await Promise.all([loadWorkspace(), onRefreshStore?.()]);
      const refreshed = await getDeveloperAppById(selectedApp.id, user);
      setSelectedApp(refreshed);
    } catch (err) {
      setError(err instanceof Error ? err.message : "पैकेज लिंक सेव नहीं हुआ।");
    } finally {
      setSavingExternalUrl(false);
    }
  }

  if (loading) {
    return (
      <section className="min-h-[280px] rounded-2xl bg-[#111827] border border-[#23314b] flex flex-col items-center justify-center p-8 text-[#94a3b8]">
        <RefreshCw size={28} className="animate-spin text-[#3b82f6] mb-3" />
        <h3 className="text-base font-bold text-white">
          Developer Portal लोड हो रहा है...
        </h3>
      </section>
    );
  }

  if (!user) {
    return (
      <section className="max-w-2xl rounded-2xl bg-[#111827] border border-[#23314b] p-8 text-center space-y-4">
        <div className="w-12 h-12 mx-auto rounded-xl bg-[#2563eb]/15 text-[#60a5fa] grid place-items-center">
          <LogIn size={24} />
        </div>
        <h2 className="text-xl font-bold text-white">Developer Account Login</h2>
        <p className="text-sm text-[#94a3b8]">
          Developer Studio खोलने, नया डेवलपर अकाउंट बनाने या अपने पुराने Developer ID खाते में प्रवेश करने के लिए लॉगिन करें।
        </p>
        {onSwitchAccount && (
          <button
            type="button"
            onClick={() => onSwitchAccount()}
            className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#2563eb] hover:bg-[#1d4ed8] text-white text-sm font-bold transition-colors"
          >
            <LogIn size={16} />
            Login / Sign In
          </button>
        )}
      </section>
    );
  }

  // Regular signed-in user: Developer ID Request & Status Flow
  if (!isStudioMember && user) {
    return (
      <section className="max-w-3xl space-y-6">
        <div className="p-6 rounded-2xl bg-[#111827] border border-[#23314b] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-xl bg-[#2563eb]/15 text-[#60a5fa] grid place-items-center shrink-0">
              <Code2 size={24} />
            </div>
            <div>
              <h2 className="text-lg font-bold text-white">
                MG AppStore Developer Registration
              </h2>
              <p className="text-xs sm:text-sm text-[#94a3b8] mt-1">
                स्टोर पर अपने Android ऐप्स लॉन्च करने के लिए यह फॉर्म भरें। सबमिट करते ही आपका डेवलपर अकाउंट स्वतः अप्रूव होकर Developer ID जारी हो जाएगी और Gmail पर सूचना भेजी जाएगी (Admin के पास अकाउंट की समीक्षा व Reject करने का नियंत्रण रहेगा)।
              </p>
            </div>
          </div>

          {onSwitchAccount && (
            <button
              type="button"
              onClick={() => onSwitchAccount()}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#172136] hover:bg-[#1e2b45] border border-[#23314b] text-xs font-bold text-[#60a5fa] whitespace-nowrap shrink-0"
            >
              <LogIn size={14} />
              Login Another Account
            </button>
          )}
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

        {devRequest?.status === "approved" && (
          <div className="p-6 rounded-2xl bg-[#123d32]/40 border border-[#1b7654] space-y-4">
            <div className="flex items-center gap-3 text-emerald-400">
              <BadgeCheck size={24} />
              <h3 className="text-lg font-bold text-white">
                आपकी Developer ID स्वीकृत हो चुकी है!
              </h3>
            </div>
            <p className="text-sm text-[#cbd5e1]">
              आपका आधिकारिक Developer ID कोड आपके ईमेल (<strong>{devRequest.email}</strong>) पर सक्रिय कर दिया गया है:
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <span className="px-4 py-2 rounded-xl bg-[#0a0f1c] border border-emerald-500/40 font-mono text-base font-bold text-emerald-300">
                {devRequest.developerCode}
              </span>
              <button
                type="button"
                onClick={() => void refreshUser()}
                className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-colors"
              >
                Activate Developer Studio
              </button>
            </div>
          </div>
        )}

        {devRequest?.status === "pending" && (
          <div className="p-6 rounded-2xl bg-[#111827] border border-[#23314b] space-y-5">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3">
                <Clock size={22} className="text-amber-400 shrink-0" />
                <div>
                  <h3 className="text-base font-bold text-white">
                    आवेदन Admin समीक्षा के अधीन है
                  </h3>
                  <p className="text-xs text-[#94a3b8] mt-0.5">
                    Approve होते ही आपकी आधिकारिक Developer ID इसी खाते व ईमेल पर जारी कर दी जाएगी।
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  void refreshUser();
                  void loadWorkspace();
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#172136] hover:bg-[#1e2b45] border border-[#23314b] text-xs font-semibold text-[#e2e8f0] shrink-0"
              >
                <RefreshCw size={14} />
                Check Status
              </button>
            </div>

            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-[#1e293b] text-sm">
              <div>
                <dt className="text-xs text-[#7e91b2]">Applicant Name</dt>
                <dd className="mt-1 font-medium text-white">
                  {devRequest.applicantName}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[#7e91b2]">Studio / Brand Name</dt>
                <dd className="mt-1 font-medium text-white">
                  {devRequest.studioName}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[#7e91b2]">Registered Email</dt>
                <dd className="mt-1 font-mono text-xs text-[#60a5fa]">
                  {devRequest.email}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[#7e91b2]">Country</dt>
                <dd className="mt-1 font-medium text-white">
                  {devRequest.country || "—"}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[#7e91b2]">Contact</dt>
                <dd className="mt-1 font-medium text-white">
                  {devRequest.phoneOrContact}
                </dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-xs text-[#7e91b2]">App Launch Plan</dt>
                <dd className="mt-1 text-[#cbd5e1]">{devRequest.appPurpose}</dd>
              </div>
            </dl>
          </div>
        )}

        {(!devRequest || devRequest.status === "rejected") && (
          <form
            onSubmit={(e) => void handleDeveloperApplication(e)}
            className="p-6 sm:p-7 rounded-2xl bg-[#111827] border border-[#23314b] space-y-4"
          >
            {devRequest?.status === "rejected" && (
              <div className="p-4 rounded-xl bg-[#421e2a] border border-[#873747] text-xs text-[#ffabb5] space-y-1">
                <p className="font-bold">पिछला आवेदन अस्वीकृत हुआ था:</p>
                <p>{devRequest.adminNote || "कृपया सही जानकारी के साथ पुनः आवेदन करें।"}</p>
              </div>
            )}

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-[#94a3b8] pb-2 border-b border-[#1e293b]">
              <div className="flex items-center gap-2">
                <Mail size={14} className="text-emerald-400 shrink-0" />
                <span>
                  साइन-इन खाता:{" "}
                  <strong className="text-white font-mono">{user.email}</strong>
                </span>
              </div>
              <span className="text-[11px] text-[#7e91b2]">
                आप इसी Gmail या अपनी किसी दूसरी Gmail से भी डेवलपर अकाउंट बना सकते हैं
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#94a3b8] mb-1.5">
                  आपका पूरा नाम *
                </label>
                <input
                  type="text"
                  required
                  maxLength={VALIDATION_LIMITS.NAME_MAX}
                  value={reqForm.applicantName}
                  onChange={(e) =>
                    setReqForm((p) => ({ ...p, applicantName: e.target.value }))
                  }
                  placeholder="जैसे: राहुल शर्मा"
                  className="w-full px-4 py-3 rounded-xl bg-[#0a0f1c] border border-[#23314b] text-sm text-white placeholder-[#7e91b2] focus:border-[#3b82f6] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#94a3b8] mb-1.5">
                  स्टूडियो / डेवलपर ब्रांड नाम *
                </label>
                <input
                  type="text"
                  required
                  maxLength={VALIDATION_LIMITS.STUDIO_NAME_MAX}
                  value={reqForm.studioName}
                  onChange={(e) =>
                    setReqForm((p) => ({ ...p, studioName: e.target.value }))
                  }
                  placeholder="जैसे: Sharma Mobile Labs"
                  className="w-full px-4 py-3 rounded-xl bg-[#0a0f1c] border border-[#23314b] text-sm text-white placeholder-[#7e91b2] focus:border-[#3b82f6] focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#94a3b8] mb-1.5">
                  देश का नाम (Country) *
                </label>
                <input
                  type="text"
                  required
                  list="mg-country-options"
                  maxLength={VALIDATION_LIMITS.COUNTRY_MAX}
                  value={reqForm.country}
                  onChange={(e) =>
                    setReqForm((p) => ({ ...p, country: e.target.value }))
                  }
                  placeholder="जैसे: India"
                  className="w-full px-4 py-3 rounded-xl bg-[#0a0f1c] border border-[#23314b] text-sm text-white placeholder-[#7e91b2] focus:border-[#3b82f6] focus:outline-none"
                />
                <datalist id="mg-country-options">
                  <option value="India" />
                  <option value="United States" />
                  <option value="United Kingdom" />
                  <option value="United Arab Emirates" />
                  <option value="Canada" />
                  <option value="Australia" />
                  <option value="Singapore" />
                  <option value="Germany" />
                  <option value="Nepal" />
                  <option value="Bangladesh" />
                </datalist>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#94a3b8] mb-1.5">
                  संपर्क नंबर / WhatsApp *
                </label>
                <input
                  type="text"
                  required
                  maxLength={VALIDATION_LIMITS.PHONE_MAX}
                  value={reqForm.phoneOrContact}
                  onChange={(e) =>
                    setReqForm((p) => ({ ...p, phoneOrContact: e.target.value }))
                  }
                  placeholder="+91 98XXXXXXXX"
                  className="w-full px-4 py-3 rounded-xl bg-[#0a0f1c] border border-[#23314b] text-sm text-white placeholder-[#7e91b2] focus:border-[#3b82f6] focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="flex items-center justify-between gap-2 text-xs font-semibold text-[#94a3b8] mb-1.5">
                  <span>डेवलपर Gmail / ईमेल *</span>
                  {isValidEnteredEmail && (
                    <span className="text-[11px] font-mono text-emerald-400 inline-flex items-center gap-1">
                      <CheckCircle size={12} />
                      {isDifferentDevEmail ? "Custom Gmail" : "Signed-in Gmail"}
                    </span>
                  )}
                </label>

                <div className="flex gap-2">
                  <input
                    type="email"
                    required
                    maxLength={180}
                    value={reqForm.email}
                    onChange={(e) =>
                      setReqForm((p) => ({ ...p, email: e.target.value }))
                    }
                    placeholder="example@gmail.com"
                    className={`w-full px-4 py-3 rounded-xl bg-[#0a0f1c] border text-sm font-mono text-white placeholder-[#7e91b2] focus:outline-none ${
                      isValidEnteredEmail
                        ? "border-emerald-500/40 focus:border-emerald-400"
                        : "border-[#23314b] focus:border-[#3b82f6]"
                    }`}
                  />
                  {isDifferentDevEmail && signedInEmail && (
                    <button
                      type="button"
                      onClick={() =>
                        setReqForm((p) => ({ ...p, email: user.email }))
                      }
                      className="px-3 py-2 rounded-xl bg-[#172136] hover:bg-[#1e2b45] border border-[#23314b] text-[11px] font-semibold text-[#cbd5e1] shrink-0"
                    >
                      Use Signed-in
                    </button>
                  )}
                </div>

                <p className="mt-1.5 text-[11px] text-[#7e91b2]">
                  डेवलपर अकाउंट बनते ही कन्फर्मेशन ईमेल सीधे इसी Gmail पते पर भेजा जाएगा।
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#94a3b8] mb-1.5">
                  डेवलपर सिक्योरिटी पासवर्ड *
                </label>
                <input
                  type="password"
                  required
                  minLength={VALIDATION_LIMITS.PASSCODE_MIN}
                  maxLength={VALIDATION_LIMITS.PASSCODE_MAX}
                  autoComplete="new-password"
                  value={reqForm.studioPasscode}
                  onChange={(e) =>
                    setReqForm((p) => ({ ...p, studioPasscode: e.target.value }))
                  }
                  placeholder="कम से कम 6 अक्षर"
                  className="w-full px-4 py-3 rounded-xl bg-[#0a0f1c] border border-[#23314b] text-sm text-white placeholder-[#7e91b2] focus:border-[#3b82f6] focus:outline-none"
                />
                <p className="mt-1 text-[11px] text-amber-300/90">
                  केवल MG AppStore डेवलपर सुरक्षा के लिए नया पासवर्ड बनाएं (अपना असली Gmail पासवर्ड न डालें)। यह SHA-256 एन्क्रिप्शन से सुरक्षित रहता है।
                </p>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#94a3b8] mb-1.5">
                Website / GitHub Portfolio (वैकल्पिक)
              </label>
              <input
                type="url"
                maxLength={VALIDATION_LIMITS.PORTFOLIO_MAX}
                value={reqForm.portfolioUrl}
                onChange={(e) =>
                  setReqForm((p) => ({ ...p, portfolioUrl: e.target.value }))
                }
                placeholder="https://github.com/username"
                className="w-full px-4 py-3 rounded-xl bg-[#0a0f1c] border border-[#23314b] text-sm text-white placeholder-[#7e91b2] focus:border-[#3b82f6] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#94a3b8] mb-1.5">
                आप किस प्रकार के ऐप्स लॉन्च करना चाहते हैं? (कम से कम 10 अक्षर) *
              </label>
              <textarea
                rows={3}
                required
                minLength={10}
                maxLength={VALIDATION_LIMITS.PURPOSE_MAX}
                value={reqForm.appPurpose}
                onChange={(e) =>
                  setReqForm((p) => ({ ...p, appPurpose: e.target.value }))
                }
                placeholder="अपने Android ऐप्स, उनके उपयोग और सुरक्षा मानकों के बारे में संक्षेप में लिखें..."
                className="w-full px-4 py-3 rounded-xl bg-[#0a0f1c] border border-[#23314b] text-sm text-white placeholder-[#7e91b2] focus:border-[#3b82f6] focus:outline-none"
              />
            </div>

            <label
              className={`p-3.5 rounded-xl border flex items-start gap-3 cursor-pointer transition-colors ${
                acceptedDeveloperLegal
                  ? "bg-[#123d32]/40 border-emerald-500/60 text-[#d1fae5]"
                  : "bg-[#0a0f1c] border-[#2d3e5e] text-[#cbd5e1] hover:border-[#3b82f6]/60"
              }`}
            >
              <input
                type="checkbox"
                checked={acceptedDeveloperLegal}
                onChange={(e) => {
                  setAcceptedDeveloperLegal(e.target.checked);
                  if (e.target.checked) setError("");
                }}
                className="mt-0.5 h-4 w-4 rounded border-[#3b82f6] bg-[#0a0f1c] text-emerald-500 focus:ring-emerald-500 shrink-0 cursor-pointer"
              />
              <span className="text-xs leading-relaxed">
                मैं MG AppStore की{" "}
                <button
                  type="button"
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    onOpenLegal?.("terms");
                  }}
                  className="text-[#60a5fa] hover:underline font-semibold"
                >
                  Terms &amp; Conditions
                </button>{" "}
                और{" "}
                <button
                  type="button"
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    onOpenLegal?.("privacy");
                  }}
                  className="text-emerald-400 hover:underline font-semibold"
                >
                  Privacy Policy &amp; Rules
                </button>{" "}
                को स्वीकार करता/करती हूँ और पुष्टि करता हूँ कि मेरे द्वारा अपलोड किए जाने वाले सभी ऐप और गेम पैकेज सुरक्षित होंगे और उनमें कोई वायरस, जंक फाइल या हानिकारक स्क्रिप्ट नहीं होगी। *
              </span>
            </label>

            <button
              type="submit"
              disabled={submittingRequest || !acceptedDeveloperLegal}
              className="px-6 py-3 rounded-xl bg-[#2563eb] hover:bg-[#1d4ed8] disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-bold transition-colors"
            >
              {submittingRequest
                ? "Activating Developer Account..."
                : devRequest?.status === "rejected"
                  ? "Resubmit Developer Application"
                  : "Create & Activate Developer Account"}
            </button>
          </form>
        )}
      </section>
    );
  }

  if (selectedApp || loadingDetails) {
    return (
      <section className="max-w-2xl space-y-6">
        <button
          type="button"
          onClick={() => setSelectedApp(null)}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#172136] hover:bg-[#1e2b45] border border-[#23314b] text-xs font-semibold text-[#e2e8f0]"
        >
          <ArrowLeft size={15} />
          Back to Developer Studio
        </button>

        {loadingDetails ? (
          <div className="p-8 rounded-2xl bg-[#111827] border border-[#23314b] flex items-center gap-3 text-sm text-[#94a3b8]">
            <RefreshCw size={18} className="animate-spin text-[#3b82f6]" />
            <span>App Details लोड हो रहे हैं...</span>
          </div>
        ) : (
          selectedApp && (
            <div className="rounded-2xl bg-[#111827] border border-[#23314b] p-6 sm:p-8 space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-4 min-w-0">
                  <AppIcon app={selectedApp} size="lg" />
                  <div className="min-w-0">
                    <h3 className="text-2xl font-bold text-white truncate">
                      {selectedApp.name}
                    </h3>
                    <p className="text-xs text-[#94a3b8] mt-1">
                      {selectedApp.category} · v{selectedApp.version} · Status:{" "}
                      <span
                        className={`uppercase font-bold ${
                          selectedApp.status === "approved"
                            ? "text-emerald-400"
                            : selectedApp.status === "rejected"
                              ? "text-rose-400"
                              : "text-amber-400"
                        }`}
                      >
                        {selectedApp.status}
                      </span>
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {selectedApp.developerId === user?.uid && (
                    <button
                      type="button"
                      onClick={() => setEditMode((v) => !v)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#2563eb] hover:bg-[#1d4ed8] text-white text-xs font-bold whitespace-nowrap"
                    >
                      <Edit3 size={14} />
                      {editMode ? "Close Editor" : "Edit App / Release Update"}
                    </button>
                  )}
                  {(selectedApp.developerId === user?.uid ||
                    user?.role === "admin") && (
                    <button
                      type="button"
                      onClick={() => setDeleteTargetApp(selectedApp)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#421e2a] hover:bg-[#5c2638] border border-[#873747] text-[#ffabb5] text-xs font-bold whitespace-nowrap"
                    >
                      <Trash2 size={14} />
                      Delete App
                    </button>
                  )}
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

              {selectedApp.status === "rejected" && (
                <div className="p-4 rounded-xl bg-[#421e2a]/70 border border-[#873747] text-xs text-[#ffd2d7] space-y-1">
                  <p className="font-bold text-white flex items-center gap-1.5">
                    <ShieldAlert size={15} className="text-rose-400" />
                    Admin द्वारा ऐप अस्वीकार (Rejected) किया गया:
                  </p>
                  <p>
                    {selectedApp.rejectionReason ||
                      "कृपया ऊपर 'Edit App / Release Update' पर टैप करके आवश्यक सुधार करें और पुनः सबमिट करें।"}
                  </p>
                </div>
              )}

              {editMode ? (
                <form
                  onSubmit={(e) => void handleSaveAppEdit(e)}
                  className="p-5 rounded-xl bg-[#0a0f1c] border border-[#23314b] space-y-4"
                >
                  <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#1e293b]">
                    <h4 className="text-sm font-bold text-white flex items-center gap-2">
                      <Sparkles size={15} className="text-[#60a5fa]" />
                      Edit App Details &amp; Release New Version
                    </h4>
                    <span className="text-[11px] text-amber-300">
                      सेव करने पर ऐप पुनः Admin Review में जाएगा
                    </span>
                  </div>

                  <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                    <AppIcon
                      app={{
                        name: editForm.name || selectedApp.name,
                        iconUrl: editForm.iconUrl || null,
                        packageName: selectedApp.packageName,
                        category: editForm.category,
                      }}
                      size="md"
                    />
                    <div className="flex-1 flex flex-wrap items-center gap-2">
                      <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#172136] hover:bg-[#1e2b45] border border-[#2a3957] text-xs font-semibold text-white cursor-pointer">
                        <Upload size={13} />
                        Change Icon
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp"
                          hidden
                          disabled={processingMedia}
                          onChange={(e) => void handleEditIconUpload(e)}
                        />
                      </label>
                      <input
                        type="url"
                        maxLength={1000}
                        value={
                          editForm.iconUrl.startsWith("data:")
                            ? ""
                            : editForm.iconUrl
                        }
                        onChange={(e) =>
                          setEditForm((p) => ({ ...p, iconUrl: e.target.value }))
                        }
                        placeholder="या https:// आइकॉन URL बदलें"
                        className="flex-1 min-w-[180px] px-3 py-2 rounded-xl bg-[#111827] border border-[#23314b] text-xs text-white placeholder-[#7e91b2] focus:border-[#3b82f6] focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <input
                      type="text"
                      required
                      maxLength={VALIDATION_LIMITS.APP_NAME_MAX}
                      value={editForm.name}
                      onChange={(e) =>
                        setEditForm((p) => ({ ...p, name: e.target.value }))
                      }
                      placeholder="App Name *"
                      className="px-3.5 py-2.5 rounded-xl bg-[#111827] border border-[#23314b] text-sm text-white focus:border-[#3b82f6] focus:outline-none"
                    />
                    <input
                      type="text"
                      required
                      list="mg-app-categories"
                      maxLength={VALIDATION_LIMITS.CATEGORY_MAX}
                      value={editForm.category}
                      onChange={(e) =>
                        setEditForm((p) => ({ ...p, category: e.target.value }))
                      }
                      placeholder="Category *"
                      className="px-3.5 py-2.5 rounded-xl bg-[#111827] border border-[#23314b] text-sm text-white focus:border-[#3b82f6] focus:outline-none"
                    />
                    <input
                      type="text"
                      required
                      maxLength={VALIDATION_LIMITS.VERSION_MAX}
                      value={editForm.version}
                      onChange={(e) =>
                        setEditForm((p) => ({ ...p, version: e.target.value }))
                      }
                      placeholder="Version (e.g. 1.1.0) *"
                      className="px-3.5 py-2.5 rounded-xl bg-[#111827] border border-[#23314b] text-sm font-mono text-white focus:border-[#3b82f6] focus:outline-none"
                    />
                  </div>

                  <textarea
                    rows={3}
                    required
                    maxLength={VALIDATION_LIMITS.DESCRIPTION_MAX}
                    value={editForm.description}
                    onChange={(e) =>
                      setEditForm((p) => ({ ...p, description: e.target.value }))
                    }
                    placeholder="App Description *"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#111827] border border-[#23314b] text-sm text-white focus:border-[#3b82f6] focus:outline-none"
                  />

                  <textarea
                    rows={2}
                    maxLength={VALIDATION_LIMITS.WHATS_NEW_MAX}
                    value={editForm.whatsNew}
                    onChange={(e) =>
                      setEditForm((p) => ({ ...p, whatsNew: e.target.value }))
                    }
                    placeholder="What's New / इस नए वर्ज़न में क्या नया है? (वैकल्पिक)"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#111827] border border-[#23314b] text-sm text-white placeholder-[#7e91b2] focus:border-[#3b82f6] focus:outline-none"
                  />

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input
                      type="url"
                      required
                      maxLength={VALIDATION_LIMITS.PRIVACY_URL_MAX}
                      value={editForm.privacyPolicyUrl}
                      onChange={(e) =>
                        setEditForm((p) => ({
                          ...p,
                          privacyPolicyUrl: e.target.value,
                        }))
                      }
                      placeholder="Privacy Policy URL (https://...) *"
                      className="px-3.5 py-2.5 rounded-xl bg-[#111827] border border-[#23314b] text-xs font-mono text-white focus:border-[#3b82f6] focus:outline-none"
                    />
                    <input
                      type="url"
                      maxLength={1000}
                      value={editForm.externalApkUrl}
                      onChange={(e) =>
                        setEditForm((p) => ({
                          ...p,
                          externalApkUrl: e.target.value,
                        }))
                      }
                      placeholder="Optional Direct HTTPS Package URL"
                      className="px-3.5 py-2.5 rounded-xl bg-[#111827] border border-[#23314b] text-xs font-mono text-white focus:border-[#3b82f6] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-[#94a3b8] mb-1">
                      Admin Test / Playable Link (वैकल्पिक — https:// डेमो या टेस्ट लिंक ताकि Admin खेलकर/चलाकर जांच सकें)
                    </label>
                    <input
                      type="url"
                      maxLength={VALIDATION_LIMITS.TEST_PLAY_URL_MAX}
                      value={editForm.testPlayUrl}
                      onChange={(e) =>
                        setEditForm((p) => ({
                          ...p,
                          testPlayUrl: e.target.value,
                        }))
                      }
                      placeholder="https://yourgame-demo.web.app या live test URL (वैकल्पिक)"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#111827] border border-[#23314b] text-xs font-mono text-white placeholder-[#7e91b2] focus:border-[#3b82f6] focus:outline-none"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {(
                      [
                        { value: "online_required", label: "Online Required" },
                        { value: "offline_capable", label: "Offline Capable" },
                        { value: "both", label: "Online + Offline" },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() =>
                          setEditForm((p) => ({ ...p, internetMode: opt.value }))
                        }
                        className={`px-3 py-2 rounded-xl border text-xs font-bold ${
                          editForm.internetMode === opt.value
                            ? "bg-[#172542] border-[#3b82f6] text-white"
                            : "bg-[#111827] border-[#23314b] text-[#94a3b8]"
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>

                  <div className="flex flex-col sm:flex-row gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setEditForm((p) => ({ ...p, sharesUserData: false }))
                      }
                      className={`flex-1 px-3 py-2 rounded-xl border text-xs font-bold ${
                        !editForm.sharesUserData
                          ? "bg-[#123d32]/60 border-emerald-500 text-white"
                          : "bg-[#111827] border-[#23314b] text-[#94a3b8]"
                      }`}
                    >
                      No Data Shared
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setEditForm((p) => ({ ...p, sharesUserData: true }))
                      }
                      className={`flex-1 px-3 py-2 rounded-xl border text-xs font-bold ${
                        editForm.sharesUserData
                          ? "bg-amber-950/50 border-amber-500 text-white"
                          : "bg-[#111827] border-[#23314b] text-[#94a3b8]"
                      }`}
                    >
                      Shares User Data
                    </button>
                  </div>

                  <input
                    type="text"
                    maxLength={VALIDATION_LIMITS.DATA_SAFETY_NOTE_MAX}
                    value={editForm.dataSafetyNote}
                    onChange={(e) =>
                      setEditForm((p) => ({
                        ...p,
                        dataSafetyNote: e.target.value,
                      }))
                    }
                    placeholder="Data Safety Note (वैकल्पिक)"
                    className="w-full px-3.5 py-2 rounded-xl bg-[#111827] border border-[#23314b] text-xs text-white focus:border-[#3b82f6] focus:outline-none"
                  />

                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[#cbd5e1]">
                        Screenshots ({editForm.screenshots.length}/4)
                      </span>
                      <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#172136] hover:bg-[#1e2b45] border border-[#2a3957] text-xs font-semibold text-white cursor-pointer">
                        <Upload size={13} />
                        Add Screenshots
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp"
                          multiple
                          hidden
                          disabled={
                            processingMedia ||
                            editForm.screenshots.length >=
                              VALIDATION_LIMITS.SCREENSHOT_MAX_COUNT
                          }
                          onChange={(e) => void handleEditScreenshotsUpload(e)}
                        />
                      </label>
                    </div>
                    {editForm.screenshots.length <
                      VALIDATION_LIMITS.SCREENSHOT_MAX_COUNT && (
                      <div className="flex items-center gap-2">
                        <input
                          type="url"
                          value={editScreenshotUrlInput}
                          onChange={(e) =>
                            setEditScreenshotUrlInput(e.target.value)
                          }
                          placeholder="https:// screenshot URL जोड़ें..."
                          className="flex-1 min-w-0 px-3 py-1.5 rounded-xl bg-[#111827] border border-[#23314b] text-xs text-white focus:border-[#3b82f6] focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={handleAddEditScreenshotUrl}
                          className="px-3 py-1.5 rounded-xl bg-[#172136] border border-[#23314b] text-xs font-semibold text-white"
                        >
                          Add
                        </button>
                      </div>
                    )}
                    {editForm.screenshots.length > 0 && (
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        {editForm.screenshots.map((shot, idx) => (
                          <div
                            key={`edit-shot-${idx}`}
                            className="relative rounded-xl overflow-hidden border border-[#23314b]"
                          >
                            <img
                              src={shot}
                              alt={`Screenshot ${idx + 1}`}
                              className="w-full h-20 object-cover"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                setEditForm((p) => ({
                                  ...p,
                                  screenshots: p.screenshots.filter(
                                    (_, i) => i !== idx
                                  ),
                                }))
                              }
                              className="absolute top-1 right-1 p-1 rounded-lg bg-black/75 text-white hover:bg-rose-600"
                            >
                              <X size={11} />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center justify-end gap-2.5 pt-2">
                    <button
                      type="button"
                      onClick={() => setEditMode(false)}
                      className="px-4 py-2 rounded-xl bg-[#172136] text-xs font-semibold text-[#e2e8f0]"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={savingEdit || processingMedia}
                      className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-bold"
                    >
                      {savingEdit
                        ? "Saving & Resubmitting..."
                        : "Save Changes & Resubmit"}
                    </button>
                  </div>
                </form>
              ) : null}

              <dl className="space-y-4 text-sm border-t border-[#23314b] pt-5">
                <div>
                  <dt className="text-xs font-semibold text-[#60a5fa]">Description</dt>
                  <dd className="mt-1 text-[#cbd5e1] leading-relaxed">
                    {selectedApp.description}
                  </dd>
                </div>

                {selectedApp.whatsNew && (
                  <div>
                    <dt className="text-xs font-semibold text-[#60a5fa]">
                      What&apos;s New (v{selectedApp.version})
                    </dt>
                    <dd className="mt-1 text-[#cbd5e1] whitespace-pre-line leading-relaxed">
                      {selectedApp.whatsNew}
                    </dd>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <dt className="text-xs font-semibold text-[#60a5fa]">Package Name</dt>
                    <dd className="mt-1 font-mono text-xs text-white break-all">
                      {selectedApp.packageName}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs font-semibold text-[#60a5fa]">Total Downloads</dt>
                    <dd className="mt-1 font-mono tabular-nums text-white">
                      {selectedApp.downloads.toLocaleString("en-IN")}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs font-semibold text-[#60a5fa]">
                      Attached {getStoreItemLabel(selectedApp.category, "en")} Build
                    </dt>
                    <dd className="mt-1 font-mono text-xs text-white truncate">
                      {selectedApp.apkFileName || "Not uploaded yet"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs font-semibold text-[#60a5fa]">
                      {getStoreItemLabel(selectedApp.category, "en")} Size
                    </dt>
                    <dd className="mt-1 font-mono tabular-nums text-xs text-white">
                      {selectedApp.apkSizeBytes
                        ? formatBuildSize(selectedApp.apkSizeBytes)
                        : "—"}
                    </dd>
                  </div>
                  {selectedApp.privacyPolicyUrl && (
                    <div className="sm:col-span-2">
                      <dt className="text-xs font-semibold text-[#60a5fa]">Privacy Policy</dt>
                      <dd className="mt-1">
                        <a
                          href={selectedApp.privacyPolicyUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 text-xs font-mono text-emerald-400 hover:underline break-all"
                        >
                          <ExternalLink size={12} className="shrink-0" />
                          {selectedApp.privacyPolicyUrl}
                        </a>
                      </dd>
                    </div>
                  )}
                  {selectedApp.testPlayUrl && (
                    <div className="sm:col-span-2">
                      <dt className="text-xs font-semibold text-[#60a5fa]">
                        Admin Test / Play Link
                      </dt>
                      <dd className="mt-1">
                        <a
                          href={selectedApp.testPlayUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 text-xs font-mono text-amber-300 hover:underline break-all"
                        >
                          <Play size={12} className="shrink-0" />
                          {selectedApp.testPlayUrl}
                        </a>
                      </dd>
                    </div>
                  )}
                </div>

                {selectedApp.screenshots.length > 0 && (
                  <div>
                    <dt className="text-xs font-semibold text-[#60a5fa] mb-2">
                      Feature Screenshots ({selectedApp.screenshots.length})
                    </dt>
                    <dd className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                      {selectedApp.screenshots.map((shot, idx) => (
                        <img
                          key={`${selectedApp.id}-shot-${idx}`}
                          src={shot}
                          alt={`${selectedApp.name} screenshot ${idx + 1}`}
                          referrerPolicy="no-referrer"
                          className="w-full h-28 object-cover rounded-xl bg-[#0a0f1c] border border-[#23314b]"
                        />
                      ))}
                    </dd>
                  </div>
                )}
              </dl>

              {/* Persisted Security & Junk Scan Report */}
              <div className="p-4 rounded-xl bg-[#0a0f1c] border border-[#23314b] space-y-2.5">
                <div className="flex items-center justify-between gap-3">
                  <span className="inline-flex items-center gap-2 text-xs font-bold text-white">
                    <FileSearch size={15} className="text-[#60a5fa]" />
                    {getStoreItemLabel(selectedApp.category, "en")} Security &amp; Junk Analysis
                  </span>
                  <span
                    className={`text-xs font-mono font-bold uppercase ${
                      selectedApp.scanStatus === "passed"
                        ? "text-emerald-400"
                        : selectedApp.scanStatus === "warnings"
                          ? "text-amber-400"
                          : selectedApp.scanStatus === "blocked"
                            ? "text-rose-400"
                            : "text-[#94a3b8]"
                    }`}
                  >
                    {selectedApp.scanStatus || "not_scanned"}
                    {typeof selectedApp.scanScore === "number"
                      ? ` · ${selectedApp.scanScore}/100`
                      : ""}
                  </span>
                </div>
                <p className="text-xs text-[#cbd5e1]">
                  {selectedApp.scanSummary ||
                    `${getStoreItemLabel(selectedApp.category, "hi")} पैकेज अपलोड करने पर स्वतः जंक और हानिकारक फाइल की जाँच होगी।`}
                </p>
                {typeof selectedApp.junkFilesCount === "number" && (
                  <p className="text-[11px] text-[#94a3b8] font-mono tabular-nums">
                    Junk Files: {selectedApp.junkFilesCount} · Harmful Files:{" "}
                    {selectedApp.harmfulFilesCount ?? 0} · Manifest:{" "}
                    {selectedApp.hasValidManifest ? "OK" : "Missing"} · DEX:{" "}
                    {selectedApp.hasDexCode ? "OK" : "Missing"} · Signature:{" "}
                    {selectedApp.hasSignature ? "OK" : "Missing"}
                  </p>
                )}
              </div>

              {!isRealApkDownloadUrl(selectedApp.apkUrl) && (
                <div className="p-4 rounded-xl bg-amber-950/40 border border-amber-600/50 text-xs text-amber-200 flex items-start gap-2.5">
                  <AlertTriangle size={16} className="text-amber-400 shrink-0 mt-0.5" />
                  <span>
                    इस {getStoreItemLabel(selectedApp.category, "hi")} के लिए अभी असली इंस्टॉल करने योग्य बिल्ड फ़ाइल सर्वर पर मौजूद नहीं है। नीचे से असली Android फ़ाइल अपलोड करें या उसका Direct <strong>https://</strong> डाउनलोड लिंक जोड़ें।
                  </span>
                </div>
              )}

              <div className="pt-2 space-y-4">
                <div className="flex flex-wrap items-center gap-3">
                  <label className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#2563eb] hover:bg-[#1d4ed8] text-white text-xs font-bold cursor-pointer transition-colors">
                    <Upload size={15} />
                    {uploadingId === selectedApp.id
                      ? `Uploading Build (${uploadProgress ?? 0}%)...`
                      : `Scan & Upload ${getStoreItemLabel(selectedApp.category, "en")} Build`}
                    <input
                      type="file"
                      accept=".apk,application/vnd.android.package-archive"
                      hidden
                      disabled={uploadingId === selectedApp.id}
                      onChange={(e) => void handleApkUpload(selectedApp.id, e)}
                    />
                  </label>
                  {isRealApkDownloadUrl(selectedApp.apkUrl) && (
                    <span className="inline-flex items-center gap-1.5 text-xs text-emerald-400 font-semibold">
                      <CheckCircle size={14} />
                      Real {getStoreItemLabel(selectedApp.category, "en")} Install Ready
                    </span>
                  )}
                </div>

                {uploadingId === selectedApp.id && uploadProgress !== null && (
                  <div className="space-y-1">
                    <div className="h-2 rounded-full bg-[#0a0f1c] overflow-hidden border border-[#23314b]">
                      <div
                        className="h-full bg-emerald-500 transition-all duration-150"
                        style={{ width: `${uploadProgress}%` }}
                      />
                    </div>
                    <p className="text-[11px] text-[#94a3b8] tabular-nums">
                      {getStoreItemLabel(selectedApp.category, "hi")} बिल्ड सर्वर पर अपलोड हो रहा है: {uploadProgress}%
                    </p>
                  </div>
                )}

                <form
                  onSubmit={(e) => void handleSaveExternalApkUrl(e)}
                  className="p-3.5 rounded-xl bg-[#0a0f1c] border border-[#23314b] space-y-2.5"
                >
                  <label className="block text-xs font-semibold text-[#cbd5e1]">
                    या Direct HTTPS Package Download URL जोड़ें (GitHub Releases / Cloud CDN):
                  </label>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="url"
                      maxLength={1000}
                      value={externalUrlDraft}
                      onChange={(e) => setExternalUrlDraft(e.target.value)}
                      placeholder="https://github.com/yourstudio/app/releases/latest/download/release-build"
                      className="flex-1 min-w-0 px-3.5 py-2 rounded-xl bg-[#111827] border border-[#23314b] text-xs font-mono text-white placeholder-[#7e91b2] focus:border-[#3b82f6] focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={savingExternalUrl}
                      className="px-4 py-2 rounded-xl bg-[#172136] hover:bg-[#1e2b45] border border-[#2a3957] text-xs font-bold text-white whitespace-nowrap shrink-0 disabled:opacity-50"
                    >
                      {savingExternalUrl ? "Saving..." : "Save HTTPS Package URL"}
                    </button>
                  </div>
                </form>
              </div>

              {deleteTargetApp && (
                <div
                  className="fixed inset-0 z-[60] bg-black/75 flex items-center justify-center p-4"
                  role="dialog"
                  aria-modal="true"
                  aria-labelledby="dev-delete-app-title"
                >
                  <div className="w-full max-w-md rounded-2xl bg-[#111827] border border-[#23314b] p-6 space-y-4">
                    <h3
                      id="dev-delete-app-title"
                      className="text-lg font-bold text-white"
                    >
                      ऐप स्थायी रूप से हटाएं?
                    </h3>
                    <p className="text-sm text-[#cbd5e1]">
                      क्या आप वाकई <strong>{deleteTargetApp.name}</strong> (v
                      {deleteTargetApp.version}) को MG AppStore से हटाना चाहते हैं?
                      यह क्रिया पूर्ववत नहीं की जा सकती।
                    </p>
                    <div className="flex items-center justify-end gap-3 pt-1">
                      <button
                        type="button"
                        disabled={deletingApp}
                        onClick={() => setDeleteTargetApp(null)}
                        className="px-4 py-2 rounded-xl bg-[#172136] hover:bg-[#1e2b45] text-xs font-semibold text-[#e2e8f0]"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        disabled={deletingApp}
                        onClick={() => void confirmDeleteApp()}
                        className="px-4 py-2 rounded-xl bg-[#a83245] hover:bg-[#c43d52] disabled:opacity-50 text-xs font-bold text-white"
                      >
                        {deletingApp ? "Deleting..." : "Confirm Delete"}
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )
        )}
      </section>
    );
  }

  const apps = dashboard?.apps || [];
  const totalDownloads = apps.reduce((sum, a) => sum + a.downloads, 0);
  const devCode =
    user?.developerIdCode ||
    (user?.role === "admin" ? "MG-ADMIN-01" : "VERIFIED");

  return (
    <section className="space-y-8">
      {/* Official Developer ID Credential Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 rounded-2xl bg-[#111827] border border-[#23314b]">
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="w-11 h-11 rounded-xl bg-emerald-500/15 text-emerald-400 grid place-items-center shrink-0">
            <BadgeCheck size={22} />
          </div>
          <div className="min-w-0">
            <p className="text-xs text-[#94a3b8]">
              Active Developer Credential ·{" "}
              <span className="font-mono text-[#cbd5e1]">{user?.email}</span>
              {user?.country ? ` · ${user.country}` : ""}
            </p>
            <p className="text-base font-bold text-white font-mono mt-0.5 truncate">
              {devCode}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void handleCopyDeveloperId(devCode)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#172136] hover:bg-[#1e2b45] border border-[#23314b] text-xs font-semibold text-[#e2e8f0] whitespace-nowrap shrink-0"
        >
          <Copy size={14} />
          Copy Developer ID
        </button>
      </div>

      {/* Studio KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 rounded-2xl bg-[#111827] border border-[#23314b] flex items-center gap-4">
          <Package size={22} className="text-[#60a5fa] shrink-0" />
          <div>
            <strong className="block text-2xl font-extrabold tabular-nums text-white">
              {dashboard?.totalApps ?? 0}
            </strong>
            <span className="text-xs text-[#94a3b8]">Total Releases</span>
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-[#111827] border border-[#23314b] flex items-center gap-4">
          <CheckCircle size={22} className="text-emerald-400 shrink-0" />
          <div>
            <strong className="block text-2xl font-extrabold tabular-nums text-white">
              {dashboard?.approvedApps ?? 0}
            </strong>
            <span className="text-xs text-[#94a3b8]">Live on Store</span>
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-[#111827] border border-[#23314b] flex items-center gap-4">
          <Clock size={22} className="text-amber-400 shrink-0" />
          <div>
            <strong className="block text-2xl font-extrabold tabular-nums text-white">
              {dashboard?.pendingApps ?? 0}
            </strong>
            <span className="text-xs text-[#94a3b8]">Pending Review</span>
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-[#111827] border border-[#23314b] flex items-center gap-4">
          <Code2 size={22} className="text-violet-400 shrink-0" />
          <div>
            <strong className="block text-2xl font-extrabold tabular-nums text-white">
              {formatCompactDownloads(totalDownloads)}
            </strong>
            <span className="text-xs text-[#94a3b8]">Total Installs</span>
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

      {lastScanReport && (
        <ScanReportPanel
          report={lastScanReport}
          onClose={() => setLastScanReport(null)}
        />
      )}

      {/* Split Workspace: Submission Form + Live Store Listing Preview */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 p-6 rounded-2xl bg-[#111827] border border-[#23314b]">
          <h3 className="inline-flex items-center gap-2 text-lg font-bold text-white mb-5">
            <Plus size={19} className="text-[#60a5fa]" />
            Publish New Android App
          </h3>

          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
            {/* Required App Icon */}
            <div className="p-4 rounded-xl bg-[#0a0f1c] border border-[#23314b] space-y-3">
              <div className="flex items-center justify-between gap-3">
                <span className="text-xs font-bold text-white inline-flex items-center gap-1.5">
                  <ImagePlus size={14} className="text-[#60a5fa]" />
                  App Icon (अनिवार्य) *
                </span>
                {form.iconUrl && (
                  <button
                    type="button"
                    onClick={() => setForm((p) => ({ ...p, iconUrl: "" }))}
                    className="text-[11px] text-rose-400 hover:text-rose-300"
                  >
                    Clear Icon
                  </button>
                )}
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center gap-3.5">
                <AppIcon
                  app={{
                    name: form.name || "App",
                    iconUrl: form.iconUrl || null,
                    packageName: form.packageName || "",
                    category: form.category || "Tools",
                  }}
                  size="lg"
                />
                <div className="flex-1 space-y-2 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#172136] hover:bg-[#1e2b45] border border-[#2a3957] text-xs font-semibold text-white cursor-pointer whitespace-nowrap">
                      <Upload size={14} />
                      {processingMedia ? "Processing..." : "Upload App Icon"}
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        hidden
                        disabled={processingMedia}
                        onChange={(e) => void handleIconUpload(e)}
                      />
                    </label>
                    <span className="text-[11px] text-[#7e91b2]">
                      PNG / JPG / WebP (Auto 192×192)
                    </span>
                  </div>

                  <input
                    type="url"
                    maxLength={1000}
                    value={form.iconUrl.startsWith("data:") ? "" : form.iconUrl}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, iconUrl: e.target.value }))
                    }
                    placeholder="या https://... आइकॉन इमेज लिंक डालें"
                    className="w-full px-3.5 py-2 rounded-xl bg-[#111827] border border-[#23314b] text-xs text-white placeholder-[#7e91b2] focus:border-[#3b82f6] focus:outline-none"
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <input
                name="name"
                placeholder="App Name *"
                maxLength={VALIDATION_LIMITS.APP_NAME_MAX}
                value={form.name}
                onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                required
                className="w-full px-4 py-3 rounded-xl bg-[#0a0f1c] border border-[#23314b] text-sm text-white placeholder-[#7e91b2] focus:border-[#3b82f6] focus:outline-none"
              />

              <input
                name="category"
                list="mg-app-categories"
                placeholder="Category (e.g. Education, Tools) *"
                maxLength={VALIDATION_LIMITS.CATEGORY_MAX}
                value={form.category}
                onChange={(e) =>
                  setForm((p) => ({ ...p, category: e.target.value }))
                }
                required
                className="w-full px-4 py-3 rounded-xl bg-[#0a0f1c] border border-[#23314b] text-sm text-white placeholder-[#7e91b2] focus:border-[#3b82f6] focus:outline-none"
              />
            </div>

            <datalist id="mg-app-categories">
              {APP_CATEGORIES.map((cat) => (
                <option key={cat} value={cat} />
              ))}
            </datalist>

            <textarea
              name="description"
              placeholder="App Description *"
              maxLength={VALIDATION_LIMITS.DESCRIPTION_MAX}
              rows={3}
              value={form.description}
              onChange={(e) =>
                setForm((p) => ({ ...p, description: e.target.value }))
              }
              required
              className="w-full px-4 py-3 rounded-xl bg-[#0a0f1c] border border-[#23314b] text-sm text-white placeholder-[#7e91b2] focus:border-[#3b82f6] focus:outline-none"
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-start">
              <input
                name="version"
                placeholder="Version (e.g. 1.0.0) *"
                maxLength={VALIDATION_LIMITS.VERSION_MAX}
                value={form.version}
                onChange={(e) =>
                  setForm((p) => ({ ...p, version: e.target.value }))
                }
                required
                className="w-full px-4 py-3 rounded-xl bg-[#0a0f1c] border border-[#23314b] text-sm text-white placeholder-[#7e91b2] focus:border-[#3b82f6] focus:outline-none"
              />

              <div className="space-y-1.5">
                <input
                  name="packageName"
                  placeholder="Real Package Name (in.yourstudio.myapp) *"
                  maxLength={VALIDATION_LIMITS.PACKAGE_NAME_MAX}
                  value={form.packageName}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      packageName: e.target.value.toLowerCase().trim(),
                    }))
                  }
                  required
                  className={`w-full px-4 py-3 rounded-xl bg-[#0a0f1c] border text-sm font-mono text-white placeholder-[#7e91b2] focus:outline-none ${
                    livePackageCheck
                      ? livePackageCheck.valid
                        ? "border-emerald-500/60 focus:border-emerald-400"
                        : "border-rose-500/70 focus:border-rose-400"
                      : "border-[#23314b] focus:border-[#3b82f6]"
                  }`}
                />
                {livePackageCheck ? (
                  <p
                    className={`text-[11px] leading-snug ${
                      livePackageCheck.valid ? "text-emerald-400" : "text-rose-400"
                    }`}
                  >
                    {livePackageCheck.message}
                  </p>
                ) : (
                  <p className="text-[11px] text-[#7e91b2]">
                    नकली/टेस्ट पैकेज नाम स्वीकार नहीं होगा; पब्लिश से पहले सिस्टम इसकी जांच करेगा।
                  </p>
                )}
              </div>
            </div>

            <textarea
              name="whatsNew"
              rows={2}
              maxLength={VALIDATION_LIMITS.WHATS_NEW_MAX}
              value={form.whatsNew}
              onChange={(e) =>
                setForm((p) => ({ ...p, whatsNew: e.target.value }))
              }
              placeholder="What's New / रिलीज़ नोट्स (वैकल्पिक — पहले रिलीज़ या अपडेट की खास बातें)"
              className="w-full px-4 py-3 rounded-xl bg-[#0a0f1c] border border-[#23314b] text-sm text-white placeholder-[#7e91b2] focus:border-[#3b82f6] focus:outline-none"
            />

            {/* Required Privacy Policy Link */}
            <div>
              <label className="flex items-center gap-1.5 text-xs font-semibold text-[#94a3b8] mb-1.5">
                <Link2 size={13} className="text-emerald-400" />
                Privacy Policy Link (अनिवार्य) *
              </label>
              <input
                type="url"
                name="privacyPolicyUrl"
                required
                maxLength={VALIDATION_LIMITS.PRIVACY_URL_MAX}
                value={form.privacyPolicyUrl}
                onChange={(e) =>
                  setForm((p) => ({ ...p, privacyPolicyUrl: e.target.value }))
                }
                placeholder="https://yourwebsite.com/privacy-policy"
                className="w-full px-4 py-3 rounded-xl bg-[#0a0f1c] border border-[#23314b] text-sm font-mono text-white placeholder-[#7e91b2] focus:border-[#3b82f6] focus:outline-none"
              />
            </div>

            {/* Pre-Download Connectivity & Data Sharing Safety Declarations */}
            <div className="p-4 rounded-xl bg-[#0a0f1c] border border-[#23314b] space-y-4">
              <div>
                <p className="text-xs font-bold text-white flex items-center gap-1.5">
                  <Wifi size={14} className="text-[#60a5fa]" />
                  यह {formItemLabelHi} कैसे चलता है? (Pre-Download जानकारी) *
                </p>
                <p className="text-[11px] text-[#94a3b8] mt-0.5">
                  अगर {formItemLabelHi} ऑफलाइन बना है तो &quot;ऑफलाइन&quot; और ऑनलाइन बना है तो &quot;ऑनलाइन&quot; बताएं (पैकेज स्कैन से भी यह स्वतः पहचाना जाता है) — यूज़र को इंस्टॉल से पहले यही जानकारी दिखेगी।
                </p>
                <div className="mt-2.5 grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {[
                    {
                      value: "online_required" as const,
                      label: "इंटरनेट / डेटा से चलेगा",
                      sub: "Online Only",
                    },
                    {
                      value: "offline_capable" as const,
                      label: "बिना डेटा चलेगा",
                      sub: "Offline",
                    },
                    {
                      value: "both" as const,
                      label: "ऑनलाइन व ऑफलाइन दोनों",
                      sub: "Hybrid",
                    },
                  ].map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() =>
                        setForm((p) => ({ ...p, internetMode: opt.value }))
                      }
                      className={`p-2.5 rounded-xl border text-left transition-colors ${
                        form.internetMode === opt.value
                          ? "bg-[#172542] border-[#3b82f6] text-white"
                          : "bg-[#111827] border-[#23314b] text-[#94a3b8] hover:text-white"
                      }`}
                    >
                      <span className="block text-xs font-bold">{opt.label}</span>
                      <span className="block text-[10px] font-mono opacity-80 mt-0.5">
                        {opt.sub}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="pt-3 border-t border-[#1e293b]">
                <p className="text-xs font-bold text-white flex items-center gap-1.5">
                  <ShieldCheck size={14} className="text-emerald-400" />
                  क्या यह ऐप यूज़र का डेटा शेयर करता है? *
                </p>
                <div className="mt-2.5 grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setForm((p) => ({ ...p, sharesUserData: false }))}
                    className={`p-2.5 rounded-xl border text-left transition-colors ${
                      !form.sharesUserData
                        ? "bg-[#123d32]/60 border-emerald-500 text-white"
                        : "bg-[#111827] border-[#23314b] text-[#94a3b8] hover:text-white"
                    }`}
                  >
                    <span className="block text-xs font-bold">
                      नहीं — कोई डेटा शेयर नहीं करता
                    </span>
                    <span className="block text-[10px] text-emerald-300/90 mt-0.5">
                      No third-party data sharing
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setForm((p) => ({ ...p, sharesUserData: true }))}
                    className={`p-2.5 rounded-xl border text-left transition-colors ${
                      form.sharesUserData
                        ? "bg-amber-950/50 border-amber-500 text-white"
                        : "bg-[#111827] border-[#23314b] text-[#94a3b8] hover:text-white"
                    }`}
                  >
                    <span className="block text-xs font-bold">
                      हाँ — डेटा शेयर / उपयोग करता है
                    </span>
                    <span className="block text-[10px] text-amber-300/90 mt-0.5">
                      Shares/syncs app data
                    </span>
                  </button>
                </div>

                <input
                  type="text"
                  maxLength={VALIDATION_LIMITS.DATA_SAFETY_NOTE_MAX}
                  value={form.dataSafetyNote}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, dataSafetyNote: e.target.value }))
                  }
                  placeholder="डेटा सुरक्षा नोट (वैकल्पिक, जैसे: केवल ऐप लॉगिन के लिए डेटा उपयोग होता है)"
                  className="mt-2.5 w-full px-3.5 py-2 rounded-xl bg-[#111827] border border-[#23314b] text-xs text-white placeholder-[#7e91b2] focus:border-[#3b82f6] focus:outline-none"
                />
              </div>
            </div>

            {/* Optional Feature Screenshots (up to 4) */}
            <div className="p-4 rounded-xl bg-[#0a0f1c] border border-[#23314b] space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-bold text-white inline-flex items-center gap-1.5">
                    <ImagePlus size={14} className="text-violet-400" />
                    Feature Screenshots (वैकल्पिक · अधिकतम 4)
                  </p>
                  <p className="text-[11px] text-[#94a3b8] mt-0.5">
                    यूज़र्स को अपने ऐप के फीचर्स दिखाने के लिए स्क्रीनशॉट जोड़ें
                  </p>
                </div>

                <label
                  className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs font-semibold whitespace-nowrap shrink-0 ${
                    form.screenshots.length >= VALIDATION_LIMITS.SCREENSHOT_MAX_COUNT
                      ? "bg-[#111827] border-[#23314b] text-[#7e91b2] cursor-not-allowed"
                      : "bg-[#172136] hover:bg-[#1e2b45] border-[#2a3957] text-white cursor-pointer"
                  }`}
                >
                  <Upload size={14} />
                  Add Screenshots ({form.screenshots.length}/4)
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    multiple
                    hidden
                    disabled={
                      processingMedia ||
                      form.screenshots.length >= VALIDATION_LIMITS.SCREENSHOT_MAX_COUNT
                    }
                    onChange={(e) => void handleScreenshotsUpload(e)}
                  />
                </label>
              </div>

              {form.screenshots.length < VALIDATION_LIMITS.SCREENSHOT_MAX_COUNT && (
                <div className="flex items-center gap-2">
                  <input
                    type="url"
                    value={screenshotUrlInput}
                    onChange={(e) => setScreenshotUrlInput(e.target.value)}
                    placeholder="या स्क्रीनशॉट इमेज का https:// लिंक जोड़ें..."
                    className="flex-1 min-w-0 px-3.5 py-2 rounded-xl bg-[#111827] border border-[#23314b] text-xs text-white placeholder-[#7e91b2] focus:border-[#3b82f6] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleAddScreenshotUrl}
                    className="px-3.5 py-2 rounded-xl bg-[#172136] hover:bg-[#1e2b45] border border-[#23314b] text-xs font-semibold text-white whitespace-nowrap shrink-0"
                  >
                    Add URL
                  </button>
                </div>
              )}

              {form.screenshots.length > 0 && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-1">
                  {form.screenshots.map((shot, idx) => (
                    <div
                      key={`draft-shot-${idx}`}
                      className="relative group rounded-xl overflow-hidden bg-[#111827] border border-[#23314b]"
                    >
                      <img
                        src={shot}
                        alt={`Feature screenshot ${idx + 1}`}
                        referrerPolicy="no-referrer"
                        className="w-full h-24 object-cover"
                      />
                      <button
                        type="button"
                        onClick={() => handleRemoveScreenshot(idx)}
                        aria-label={`Remove screenshot ${idx + 1}`}
                        className="absolute top-1.5 right-1.5 p-1 rounded-lg bg-black/75 text-white hover:bg-rose-600 transition-colors"
                      >
                        <X size={12} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Integrated App/Game Security & Real Build Hosting */}
            <div className="p-4 rounded-xl bg-[#0a0f1c] border border-[#23314b] space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-bold text-white inline-flex items-center gap-1.5">
                    <FileSearch size={14} className="text-emerald-400" />
                    Real {formItemLabelEn} Package &amp; Security Scanner *
                  </p>
                  <p className="text-[11px] text-[#94a3b8] mt-0.5">
                    असली Android {formItemLabelHi} पैकेज फ़ाइल चुनें (सुरक्षा स्कैन + सर्वर होस्टिंग) या नीचे Direct `https://` लिंक जोड़ें
                  </p>
                </div>

                <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#172136] hover:bg-[#1e2b45] border border-[#2a3957] text-xs font-semibold text-white cursor-pointer whitespace-nowrap shrink-0">
                  <Upload size={14} />
                  {scanningApk
                    ? "Scanning..."
                    : stagedApk
                      ? `Change ${formItemLabelEn}`
                      : `Select & Scan ${formItemLabelEn}`}
                  <input
                    type="file"
                    accept=".apk,application/vnd.android.package-archive"
                    hidden
                    disabled={scanningApk}
                    onChange={(e) => void handleStageApkForSubmission(e)}
                  />
                </label>
              </div>

              {stagedApk && <ScanReportPanel report={stagedApk.report} compact />}

              <div className="pt-2 border-t border-[#1e293b] space-y-1.5">
                <label className="block text-[11px] font-semibold text-[#94a3b8]">
                  या Permanent Direct {formItemLabelEn} Download URL (वैकल्पिक — GitHub Releases / Cloud CDN):
                </label>
                <input
                  type="url"
                  maxLength={1000}
                  value={form.externalApkUrl}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, externalApkUrl: e.target.value }))
                  }
                  placeholder="https://github.com/yourstudio/myapp/releases/latest/download/release-build"
                  className="w-full px-3.5 py-2 rounded-xl bg-[#111827] border border-[#23314b] text-xs font-mono text-white placeholder-[#7e91b2] focus:border-[#3b82f6] focus:outline-none"
                />
                <p className="text-[11px] text-[#7e91b2]">
                  {form.externalApkUrl.trim()
                    ? `सबमिट करने पर यूज़र सीधे आपके इस https:// लिंक से ${formItemLabelHi} इंस्टॉल करेंगे।`
                    : `लिंक खाली छोड़ने पर आपकी चुनी हुई ${formItemLabelHi} बिल्ड फ़ाइल सीधे MG AppStore सर्वर पर होस्ट होगी।`}
                </p>
              </div>

              <div className="pt-2 border-t border-[#1e293b] space-y-1.5">
                <label className="flex items-center gap-1.5 text-[11px] font-semibold text-[#cbd5e1]">
                  <Play size={12} className="text-amber-400 shrink-0" />
                  Admin Play / Test Link (वैकल्पिक — Web Demo / Test Build https:// URL):
                </label>
                <input
                  type="url"
                  maxLength={VALIDATION_LIMITS.TEST_PLAY_URL_MAX}
                  value={form.testPlayUrl}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, testPlayUrl: e.target.value }))
                  }
                  placeholder="https://yourgame-demo.web.app या live test link (वैकल्पिक)"
                  className="w-full px-3.5 py-2 rounded-xl bg-[#111827] border border-[#23314b] text-xs font-mono text-white placeholder-[#7e91b2] focus:border-[#3b82f6] focus:outline-none"
                />
                <p className="text-[11px] text-[#7e91b2]">
                  यदि आप यह लिंक देते हैं तो Admin समीक्षा के समय इसे सीधे खेलकर/चलाकर जांच सकेंगे (इसके बिना भी Admin को आपकी अपलोड बिल्ड टेस्ट करने का लिंक मिलेगा)।
                </p>
              </div>

              {submitting && uploadProgress !== null && (
                <div className="space-y-1 pt-1">
                  <div className="h-2 rounded-full bg-[#111827] overflow-hidden border border-[#23314b]">
                    <div
                      className="h-full bg-emerald-500 transition-all duration-150"
                      style={{ width: `${uploadProgress}%` }}
                    />
                  </div>
                  <p className="text-[11px] text-emerald-300 tabular-nums">
                    असली {formItemLabelHi} पैकेज अपलोड हो रहा है: {uploadProgress}%
                  </p>
                </div>
              )}
            </div>

            <button
              type="submit"
              disabled={
                submitting ||
                scanningApk ||
                processingMedia ||
                stagedApk?.report.scanStatus === "blocked" ||
                (stagedApk !== null &&
                  (!stagedApk.report.hasValidManifest ||
                    !stagedApk.report.hasDexCode)) ||
                (!stagedApk && !form.externalApkUrl.trim())
              }
              className="px-6 py-3 rounded-xl bg-[#2563eb] hover:bg-[#1d4ed8] disabled:opacity-50 text-white text-sm font-bold transition-colors"
            >
              {submitting
                ? uploadProgress !== null
                  ? `Uploading ${formItemLabelEn} (${uploadProgress}%)...`
                  : "Submitting..."
                : `Submit ${formItemLabelEn} for Review`}
            </button>
          </form>
        </div>

        {/* Live Storefront Listing Preview */}
        <div className="lg:col-span-5 p-6 rounded-2xl bg-[#111827] border border-[#23314b] space-y-4">
          <div className="flex items-center justify-between text-xs text-[#94a3b8]">
            <span className="font-semibold text-[#60a5fa]">Storefront Preview</span>
            <span>Live Card Layout</span>
          </div>

          <div className="p-5 rounded-2xl bg-[#0a0f1c] border border-[#23314b] space-y-4">
            <div className="flex items-start gap-3.5">
              <AppIcon
                app={{
                  name: form.name || "Your App",
                  iconUrl: form.iconUrl || null,
                  packageName: form.packageName || "",
                  category: form.category || "Tools",
                }}
                size="lg"
              />
              <div className="min-w-0 flex-1">
                <h4 className="text-base font-bold text-white truncate">
                  {form.name.trim() || "App Name"}
                </h4>
                <p className="text-xs text-[#60a5fa] truncate">
                  {dashboard?.developerName || "Developer"}
                </p>
                <div className="mt-1 flex items-center gap-1.5 text-xs text-[#94a3b8] tabular-nums">
                  <span className="inline-flex items-center gap-1 text-[#e2e8f0]">
                    4.5
                    <Star size={11} className="text-amber-400 fill-amber-400" />
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{form.category.trim() || "Tools"}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono">v{form.version.trim() || "1.0.0"}</span>
                </div>
              </div>
            </div>

            <p className="text-sm text-[#cbd5e1] line-clamp-2">
              {form.description.trim() ||
                "यहाँ आपके ऐप का संक्षिप्त विवरण स्टोरफ्रंट कार्ड पर दिखाई देगा।"}
            </p>

            {form.screenshots.length > 0 && (
              <div className="flex items-center gap-2 overflow-x-auto pb-1">
                {form.screenshots.map((shot, idx) => (
                  <img
                    key={`preview-shot-${idx}`}
                    src={shot}
                    alt={`Preview screenshot ${idx + 1}`}
                    referrerPolicy="no-referrer"
                    className="h-24 w-16 object-cover rounded-lg border border-[#23314b] shrink-0"
                  />
                ))}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2 text-[11px]">
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#111827] border border-[#23314b] text-[#cbd5e1]">
                {form.internetMode === "offline_capable" ? (
                  <>
                    <WifiOff size={12} className="text-emerald-400" />
                    बिना डेटा (Offline)
                  </>
                ) : form.internetMode === "both" ? (
                  <>
                    <Wifi size={12} className="text-[#60a5fa]" />
                    ऑनलाइन व ऑफलाइन दोनों
                  </>
                ) : (
                  <>
                    <Wifi size={12} className="text-amber-400" />
                    डेटा / इंटरनेट ज़रूरी
                  </>
                )}
              </span>

              <span
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border ${
                  form.sharesUserData
                    ? "bg-amber-950/30 border-amber-500/40 text-amber-200"
                    : "bg-emerald-950/30 border-emerald-500/40 text-emerald-300"
                }`}
              >
                <ShieldCheck size={12} />
                {form.sharesUserData
                  ? "डेटा शेयर करता है"
                  : "कोई डेटा शेयर नहीं"}
              </span>
            </div>

            {form.privacyPolicyUrl.trim() && (
              <p className="text-[11px] font-mono text-emerald-400 truncate">
                Privacy Policy: {form.privacyPolicyUrl.trim()}
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Published & Pending Releases */}
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-4">
          <h3 className="text-lg font-bold text-white">Your Releases</h3>
          <button
            type="button"
            onClick={() => void loadWorkspace()}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#172136] hover:bg-[#1e2b45] border border-[#23314b] text-xs font-semibold text-[#e2e8f0]"
          >
            <RefreshCw size={15} />
            Refresh
          </button>
        </div>

        {apps.length === 0 ? (
          <div className="min-h-[200px] rounded-2xl bg-[#111827] border border-[#23314b] flex flex-col items-center justify-center text-center p-8">
            <Smartphone size={38} className="text-[#3b82f6] mb-3" />
            <h4 className="text-base font-bold text-white">अभी कोई ऐप नहीं है</h4>
            <p className="text-sm text-[#94a3b8] mt-1">
              अपना पहला ऐप Submit करके शुरुआत करें।
            </p>
          </div>
        ) : (
          <div className="rounded-2xl bg-[#111827] border border-[#23314b] divide-y divide-[#1e293b] overflow-hidden">
            {apps.map((app) => (
              <article
                key={app.id}
                className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-5"
              >
                <div className="flex items-start gap-4 min-w-0 flex-1">
                  <AppIcon app={app} size="md" />
                  <div className="min-w-0 flex-1">
                    <h4 className="text-base font-bold text-white truncate">
                      {app.name}
                    </h4>
                    <p className="text-sm text-[#94a3b8] mt-0.5 line-clamp-1">
                      {app.description}
                    </p>
                    <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-[#94a3b8] tabular-nums">
                      <span>{app.category}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono">v{app.version}</span>
                      <span aria-hidden="true">·</span>
                      <span>{app.downloads.toLocaleString("en-IN")} installs</span>
                      <span aria-hidden="true">·</span>
                      <span
                        className={`font-bold uppercase ${
                          app.status === "approved"
                            ? "text-emerald-400"
                            : app.status === "rejected"
                              ? "text-rose-400"
                              : "text-amber-400"
                        }`}
                      >
                        {app.status}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span
                        className={`font-mono ${
                          app.scanStatus === "passed"
                            ? "text-emerald-400"
                            : app.scanStatus === "warnings"
                              ? "text-amber-400"
                              : app.scanStatus === "blocked"
                                ? "text-rose-400"
                                : "text-[#7e91b2]"
                        }`}
                      >
                        Scan: {app.scanStatus || "not_scanned"}
                        {typeof app.scanScore === "number"
                          ? ` (${app.scanScore}/100)`
                          : ""}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span
                        className={`font-mono ${
                          isRealApkDownloadUrl(app.apkUrl)
                            ? "text-emerald-400"
                            : "text-amber-400"
                        }`}
                      >
                        {isRealApkDownloadUrl(app.apkUrl)
                          ? "Real Build Hosted"
                          : "Build Upload Needed"}
                      </span>
                    </div>
                    {app.status === "rejected" && app.rejectionReason && (
                      <p className="mt-1.5 text-xs text-rose-300 line-clamp-1">
                        Admin Note: {app.rejectionReason}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => void openAppDetails(app.id)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#172136] hover:bg-[#1e2b45] border border-[#23314b] text-xs font-semibold text-[#e2e8f0] whitespace-nowrap"
                  >
                    <Eye size={14} />
                    Inspect
                  </button>

                  <label className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#2563eb] hover:bg-[#1d4ed8] text-white text-xs font-bold cursor-pointer whitespace-nowrap">
                    <Upload size={14} />
                    {uploadingId === app.id
                      ? `Uploading (${uploadProgress ?? 0}%)`
                      : `Scan & Upload ${getStoreItemLabel(app.category, "en")}`}
                    <input
                      type="file"
                      accept=".apk,application/vnd.android.package-archive"
                      hidden
                      disabled={uploadingId === app.id}
                      onChange={(e) => void handleApkUpload(app.id, e)}
                    />
                  </label>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

function ScanReportPanel({
  report,
  compact = false,
  onClose,
}: {
  report: ApkScanReport;
  compact?: boolean;
  onClose?: () => void;
}) {
  const toneBorder =
    report.scanStatus === "blocked"
      ? "bg-[#421e2a]/60 border-[#873747]"
      : report.scanStatus === "warnings"
        ? "bg-amber-950/30 border-amber-700/50"
        : "bg-[#123d32]/40 border-[#1b7654]";

  return (
    <div className={`p-4 rounded-xl border ${toneBorder} space-y-3`}>
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          {report.scanStatus === "blocked" ? (
            <ShieldAlert size={18} className="text-rose-400 shrink-0" />
          ) : report.scanStatus === "warnings" ? (
            <AlertTriangle size={18} className="text-amber-400 shrink-0" />
          ) : (
            <ShieldCheck size={18} className="text-emerald-400 shrink-0" />
          )}
          <div className="min-w-0">
            <p className="text-xs font-bold text-white truncate">
              {report.fileName} · Score:{" "}
              <span className="font-mono tabular-nums">{report.scanScore}/100</span>
            </p>
            <p className="text-xs text-[#cbd5e1] mt-0.5">{report.scanSummary}</p>
          </div>
        </div>

        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="text-xs text-[#94a3b8] hover:text-white shrink-0"
          >
            Hide
          </button>
        )}
      </div>

      {!compact && (
        <ul className="space-y-1.5 pt-2 border-t border-white/10 text-xs">
          {report.findings.map((f) => (
            <li key={f.label} className="flex items-start gap-2 text-[#cbd5e1]">
              <span
                className={`font-mono font-bold shrink-0 ${
                  f.severity === "ok"
                    ? "text-emerald-400"
                    : f.severity === "warning"
                      ? "text-amber-400"
                      : "text-rose-400"
                }`}
              >
                {f.passed ? "[PASS]" : f.severity === "warning" ? "[WARN]" : "[FAIL]"}
              </span>
              <span>
                <strong className="text-white">{f.label}:</strong> {f.detail}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
