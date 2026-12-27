import type { User as FirebaseUser } from "firebase/auth";
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  query,
  serverTimestamp,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from "firebase/firestore";
import { auth, db } from "../firebase";
import {
  isBootstrappedAdminEmail,
  VALIDATION_LIMITS,
  type ApkScanStatus,
  type AppReport,
  type AppReportReason,
  type AppReportStatus,
  type AppReview,
  type AppStatus,
  type AppSubmissionInput,
  type DeveloperDashboardData,
  type DeveloperRequest,
  type DeveloperRequestInput,
  type DeveloperRequestStatus,
  type DownloadRecord,
  type InternetMode,
  type StoreApp,
  type User,
  type UserRole,
} from "../types/store";
import { analyzeApkFile, type ApkScanReport } from "../utils/apkScanner";
import {
  isRealApkDownloadUrl,
  isSafeExternalApkUrl,
  isSafeHttpUrl,
  isSafeImageRef,
} from "../utils/mediaProcessor";

export enum OperationType {
  CREATE = "create",
  UPDATE = "update",
  DELETE = "delete",
  LIST = "list",
  GET = "get",
  WRITE = "write",
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error("Firestore Error: ", JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export interface UploadedApkInfo {
  apkUrl: string;
  fileName: string;
  sizeBytes: number;
}

export async function uploadApkBinaryToServer(
  file: File,
  onProgress?: (percent: number) => void
): Promise<UploadedApkInfo> {
  const idToken = await auth.currentUser?.getIdToken();
  if (!idToken) {
    throw new Error("APK अपलोड करने के लिए कृपया फिर से Sign In करें।");
  }

  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/api/apks/upload", true);
    xhr.setRequestHeader("Authorization", `Bearer ${idToken}`);
    xhr.setRequestHeader("Content-Type", "application/octet-stream");
    xhr.setRequestHeader("X-Apk-Filename", encodeURIComponent(file.name));

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0) {
        const pct = Math.min(99, Math.round((event.loaded / event.total) * 100));
        onProgress?.(pct);
      }
    };

    xhr.onload = () => {
      let body: {
        success?: boolean;
        apkUrl?: string;
        fileName?: string;
        sizeBytes?: number;
        message?: string;
      } = {};
      try {
        body = JSON.parse(xhr.responseText || "{}") as typeof body;
      } catch {
        // fallback below
      }
      if (xhr.status >= 200 && xhr.status < 300 && body.success && body.apkUrl) {
        onProgress?.(100);
        resolve({
          apkUrl: body.apkUrl,
          fileName: body.fileName || file.name.slice(0, 255),
          sizeBytes: body.sizeBytes || file.size,
        });
      } else {
        reject(
          new Error(
            body.message ||
              `APK फ़ाइल सर्वर पर अपलोड नहीं हो सकी (HTTP ${xhr.status})।`
          )
        );
      }
    };

    xhr.onerror = () => {
      reject(new Error("नेटवर्क त्रुटि: APK फ़ाइल अपलोड नहीं हो सकी।"));
    };

    xhr.onabort = () => {
      reject(new Error("APK अपलोड रद्द कर दिया गया।"));
    };

    xhr.send(file);
  });
}

async function deleteUploadedApkByUrl(
  apkUrl: string | null | undefined,
  appId?: string
): Promise<void> {
  if (!apkUrl) return;
  const apkMatch = /^\/api\/apks\/([a-f0-9-]{8,64})\//i.exec(apkUrl.trim());
  if (!apkMatch?.[1]) return;
  try {
    const idToken = await auth.currentUser?.getIdToken();
    if (!idToken) return;
    const qs = appId ? `?appId=${encodeURIComponent(appId)}` : "";
    await fetch(`/api/apks/${encodeURIComponent(apkMatch[1])}${qs}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${idToken}` },
    });
  } catch {
    // Non-blocking storage cleanup
  }
}

function formatTimestamp(val: unknown): string {
  if (val instanceof Timestamp) {
    return val.toDate().toISOString();
  }
  if (typeof val === "string") {
    return val;
  }
  return new Date().toISOString();
}

function mapAppDoc(id: string, data: Record<string, unknown>): StoreApp {
  return {
    id,
    name: String(data.name || ""),
    description: String(data.description || ""),
    category: String(data.category || "Tools"),
    version: String(data.version || "1.0.0"),
    packageName: String(data.packageName || ""),
    apkUrl: typeof data.apkUrl === "string" ? data.apkUrl : null,
    apkFileName: typeof data.apkFileName === "string" ? data.apkFileName : null,
    apkSizeBytes: typeof data.apkSizeBytes === "number" ? data.apkSizeBytes : null,
    iconUrl: typeof data.iconUrl === "string" ? data.iconUrl : null,
    privacyPolicyUrl:
      typeof data.privacyPolicyUrl === "string" && isSafeHttpUrl(data.privacyPolicyUrl)
        ? data.privacyPolicyUrl
        : null,
    screenshots: Array.isArray(data.screenshots)
      ? data.screenshots
          .filter(
            (s): s is string =>
              typeof s === "string" &&
              isSafeImageRef(s, VALIDATION_LIMITS.SCREENSHOT_MAX_LENGTH)
          )
          .slice(0, VALIDATION_LIMITS.SCREENSHOT_MAX_COUNT)
      : [],
    internetMode:
      data.internetMode === "online_required" ||
      data.internetMode === "offline_capable" ||
      data.internetMode === "both"
        ? (data.internetMode as InternetMode)
        : null,
    sharesUserData:
      typeof data.sharesUserData === "boolean" ? data.sharesUserData : null,
    dataSafetyNote:
      typeof data.dataSafetyNote === "string" && data.dataSafetyNote.trim()
        ? data.dataSafetyNote.trim()
        : null,
    rating: typeof data.rating === "number" ? data.rating : 0,
    ratingCount: typeof data.ratingCount === "number" ? data.ratingCount : 0,
    whatsNew:
      typeof data.whatsNew === "string" && data.whatsNew.trim()
        ? data.whatsNew.trim()
        : null,
    rejectionReason:
      typeof data.rejectionReason === "string" && data.rejectionReason.trim()
        ? data.rejectionReason.trim()
        : null,
    scanStatus:
      typeof data.scanStatus === "string"
        ? (data.scanStatus as ApkScanStatus)
        : "not_scanned",
    scanScore: typeof data.scanScore === "number" ? data.scanScore : null,
    scanSummary: typeof data.scanSummary === "string" ? data.scanSummary : null,
    junkFilesCount:
      typeof data.junkFilesCount === "number" ? data.junkFilesCount : null,
    harmfulFilesCount:
      typeof data.harmfulFilesCount === "number" ? data.harmfulFilesCount : null,
    hasValidManifest:
      typeof data.hasValidManifest === "boolean" ? data.hasValidManifest : null,
    hasDexCode: typeof data.hasDexCode === "boolean" ? data.hasDexCode : null,
    hasSignature:
      typeof data.hasSignature === "boolean" ? data.hasSignature : null,
    developerId: String(data.developerId || ""),
    developerName: String(data.developerName || "Developer"),
    status: (data.status as AppStatus) || "pending",
    downloads: typeof data.downloads === "number" ? data.downloads : 0,
    createdAt: formatTimestamp(data.createdAt),
    updatedAt: formatTimestamp(data.updatedAt),
  };
}

function mapDeveloperRequestDoc(
  id: string,
  data: Record<string, unknown>
): DeveloperRequest {
  return {
    uid: String(data.uid || id),
    applicantName: String(data.applicantName || ""),
    studioName: String(data.studioName || ""),
    country: String(data.country || ""),
    email: String(data.email || ""),
    phoneOrContact: String(data.phoneOrContact || ""),
    appPurpose: String(data.appPurpose || ""),
    portfolioUrl: typeof data.portfolioUrl === "string" ? data.portfolioUrl : null,
    status: (data.status as DeveloperRequestStatus) || "pending",
    developerCode:
      typeof data.developerCode === "string" ? data.developerCode : null,
    adminNote: typeof data.adminNote === "string" ? data.adminNote : null,
    acceptedTermsAt: data.acceptedTermsAt
      ? formatTimestamp(data.acceptedTermsAt)
      : null,
    createdAt: formatTimestamp(data.createdAt),
    updatedAt: formatTimestamp(data.updatedAt),
  };
}

function mapDownloadDoc(id: string, data: Record<string, unknown>): DownloadRecord {
  return {
    id,
    userId: String(data.userId || ""),
    appId: String(data.appId || ""),
    appName: String(data.appName || "Unknown App"),
    appCategory: String(data.appCategory || "Tools"),
    appVersion: String(data.appVersion || "1.0.0"),
    downloadedAt: formatTimestamp(data.downloadedAt),
  };
}

const inFlightProfileSyncs = new Map<string, Promise<User>>();

async function dispatchWelcomeEmailNotification(name: string): Promise<void> {
  try {
    const idToken = await auth.currentUser?.getIdToken();
    if (!idToken) return;
    await fetch("/api/notify-welcome", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify({ name }),
    });
  } catch {
    // Non-blocking: welcome email failure must not block signup
  }
}

export async function ensureUserProfile(
  firebaseUser: FirebaseUser,
  overrideDisplayName?: string,
  options?: { acceptedLegal?: boolean }
): Promise<User> {
  const existingPromise = inFlightProfileSyncs.get(firebaseUser.uid);
  if (existingPromise && !options?.acceptedLegal) {
    return existingPromise;
  }

  const syncPromise = syncUserProfileInternal(
    firebaseUser,
    overrideDisplayName,
    options
  ).finally(() => {
    inFlightProfileSyncs.delete(firebaseUser.uid);
  });
  inFlightProfileSyncs.set(firebaseUser.uid, syncPromise);
  return syncPromise;
}

async function syncUserProfileInternal(
  firebaseUser: FirebaseUser,
  overrideDisplayName?: string,
  options?: { acceptedLegal?: boolean }
): Promise<User> {
  const uid = firebaseUser.uid;
  const userPath = `users/${uid}`;
  const privatePath = `users/${uid}/private/info`;

  const userRef = doc(db, "users", uid);
  let snap;
  try {
    snap = await getDoc(userRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, userPath);
  }

  const email = (firebaseUser.email || "").trim().toLowerCase();
  const isBootstrappedAdmin =
    isBootstrappedAdminEmail(email) && firebaseUser.emailVerified;
  const adminBadgeCode =
    email === "mgappstore989@gmail.com" ? "MG-ADMIN-02" : "MG-ADMIN-01";

  if (!snap.exists()) {
    const displayName = (
      overrideDisplayName ||
      firebaseUser.displayName ||
      email.split("@")[0] ||
      "MG Store User"
    )
      .trim()
      .slice(0, VALIDATION_LIMITS.NAME_MAX);

    const initialRole: UserRole = isBootstrappedAdmin ? "admin" : "user";

    try {
      const batch = writeBatch(db);
      batch.set(userRef, {
        uid,
        name: displayName,
        role: initialRole,
        ...(isBootstrappedAdmin ? { developerIdCode: adminBadgeCode } : {}),
        ...(options?.acceptedLegal ? { acceptedTermsAt: serverTimestamp() } : {}),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, "users", uid, "private", "info"), {
        uid,
        email: (firebaseUser.email || "user@mgshankartech.com").slice(0, 180),
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, userPath);
    }

    // Send Welcome email on first-ever account creation (Google or Email/Password)
    void dispatchWelcomeEmailNotification(displayName);

    return {
      uid,
      name: displayName,
      email: firebaseUser.email || "",
      role: initialRole,
      developerIdCode: isBootstrappedAdmin ? adminBadgeCode : null,
      country: null,
      preferredLanguage: null,
      acceptedTermsAt: options?.acceptedLegal ? new Date().toISOString() : null,
      createdAt: new Date().toISOString(),
    };
  }

  const data = snap.data();
  let privateEmail = firebaseUser.email || "";
  try {
    const privRef = doc(db, "users", uid, "private", "info");
    const privSnap = await getDoc(privRef);
    if (privSnap.exists()) {
      const privData = privSnap.data();
      if (typeof privData.email === "string" && privData.email) {
        privateEmail = privData.email;
      }
    } else if (firebaseUser.emailVerified && firebaseUser.email) {
      const batch = writeBatch(db);
      batch.set(privRef, {
        uid,
        email: firebaseUser.email.slice(0, 180),
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
    }
  } catch (privErr) {
    handleFirestoreError(privErr, OperationType.GET, privatePath);
  }

  if (isBootstrappedAdmin && data.role !== "admin") {
    try {
      await updateDoc(userRef, {
        role: "admin",
        developerIdCode: adminBadgeCode,
        updatedAt: serverTimestamp(),
      });
    } catch {
      // Non-fatal; rules already authorize verified admin email
    }
  }

  let acceptedTermsAt = data.acceptedTermsAt
    ? formatTimestamp(data.acceptedTermsAt)
    : null;
  if (options?.acceptedLegal) {
    try {
      await updateDoc(userRef, {
        acceptedTermsAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      acceptedTermsAt = new Date().toISOString();
    } catch {
      // Non-fatal if rules/session update is skipped
    }
  }

  const role: UserRole = isBootstrappedAdmin
    ? "admin"
    : ((data.role as UserRole) || "user");

  const developerIdCode =
    typeof data.developerIdCode === "string" && data.developerIdCode
      ? data.developerIdCode
      : isBootstrappedAdmin
        ? adminBadgeCode
        : null;

  return {
    uid,
    name: String(data.name || firebaseUser.displayName || "User"),
    email: privateEmail,
    role,
    developerIdCode,
    country: typeof data.country === "string" ? data.country : null,
    preferredLanguage:
      typeof data.preferredLanguage === "string" && data.preferredLanguage.trim()
        ? data.preferredLanguage.trim()
        : null,
    acceptedTermsAt,
    createdAt: formatTimestamp(data.createdAt),
  };
}

export async function updateUserPreferredLanguage(
  userId: string,
  languageCode: string
): Promise<void> {
  const cleanCode = languageCode.trim().slice(0, VALIDATION_LIMITS.LANGUAGE_CODE_MAX);
  if (!/^[a-zA-Z]{2,3}(-[a-zA-Z0-9]{2,8})*$/.test(cleanCode)) {
    throw new Error("Invalid language code.");
  }
  const path = `users/${userId}`;
  try {
    await updateDoc(doc(db, "users", userId), {
      preferredLanguage: cleanCode,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function getApprovedApps(category = ""): Promise<StoreApp[]> {
  const path = "apps";
  try {
    const q = query(
      collection(db, path),
      where("status", "==", "approved"),
      limit(100)
    );
    const snapshot = await getDocs(q);
    let apps = snapshot.docs.map((d) => mapAppDoc(d.id, d.data()));
    if (category) {
      const target = category.toLowerCase();
      apps = apps.filter((a) => a.category.toLowerCase() === target);
    }
    return apps.sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function getApprovedAppById(appId: string): Promise<StoreApp | null> {
  const path = `apps/${appId}`;
  try {
    const snap = await getDoc(doc(db, "apps", appId));
    if (!snap.exists()) return null;
    const app = mapAppDoc(snap.id, snap.data());
    return app.status === "approved" ? app : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function triggerApkBrowserDownload(app: StoreApp): Promise<void> {
  if (!isRealApkDownloadUrl(app.apkUrl)) {
    throw new Error(
      "इस ऐप की असली .apk फ़ाइल अभी उपलब्ध नहीं है। डेवलपर से वास्तविक APK अपलोड करने का अनुरोध करें।"
    );
  }

  const apkUrl = app.apkUrl!.trim();
  if (apkUrl.startsWith("/api/apks/")) {
    const probe = await fetch(apkUrl, { method: "HEAD" });
    if (!probe.ok) {
      throw new Error(
        "यह APK पैकेज फ़ाइल अभी सर्वर पर उपलब्ध नहीं है। कृपया डेवलपर से APK पुनः अपलोड करने को कहें।"
      );
    }
  }

  const safeName =
    app.apkFileName ||
    `${app.packageName.replace(/[^a-zA-Z0-9.-]/g, "_")}-v${app.version}.apk`;

  const anchor = document.createElement("a");
  anchor.href = apkUrl;
  anchor.download = safeName;
  anchor.rel = "noopener noreferrer";
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
}

export async function recordAppDownload(
  app: StoreApp,
  user: User | null
): Promise<{ recordedInHistory: boolean }> {
  await triggerApkBrowserDownload(app);

  if (!user) {
    return { recordedInHistory: false };
  }

  const batchPath = `downloads & apps/${app.id}`;
  try {
    const batch = writeBatch(db);
    const downloadRef = doc(collection(db, "downloads"));
    batch.set(downloadRef, {
      userId: user.uid,
      appId: app.id,
      appName: app.name.slice(0, VALIDATION_LIMITS.APP_NAME_MAX),
      appCategory: app.category.slice(0, VALIDATION_LIMITS.CATEGORY_MAX),
      appVersion: app.version.slice(0, VALIDATION_LIMITS.VERSION_MAX),
      downloadedAt: serverTimestamp(),
    });
    batch.update(doc(db, "apps", app.id), {
      downloads: increment(1),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    return { recordedInHistory: true };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, batchPath);
  }
}

export async function getUserDownloadHistory(userId: string): Promise<DownloadRecord[]> {
  const path = "downloads";
  try {
    const q = query(
      collection(db, path),
      where("userId", "==", userId),
      limit(50)
    );
    const snapshot = await getDocs(q);
    return snapshot.docs
      .map((d) => mapDownloadDoc(d.id, d.data()))
      .sort(
        (a, b) =>
          new Date(b.downloadedAt).getTime() - new Date(a.downloadedAt).getTime()
      );
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function getDeveloperDashboard(
  user: User
): Promise<DeveloperDashboardData> {
  const path = "apps";
  try {
    const q =
      user.role === "admin"
        ? query(collection(db, path), limit(50))
        : query(
            collection(db, path),
            where("developerId", "==", user.uid),
            limit(50)
          );

    const snapshot = await getDocs(q);
    const apps = snapshot.docs
      .map((d) => mapAppDoc(d.id, d.data()))
      .sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );

    return {
      developerName: user.name,
      totalApps: apps.length,
      approvedApps: apps.filter((a) => a.status === "approved").length,
      pendingApps: apps.filter((a) => a.status === "pending").length,
      rejectedApps: apps.filter((a) => a.status === "rejected").length,
      apps,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function getDeveloperAppById(
  appId: string,
  user: User
): Promise<StoreApp | null> {
  const path = `apps/${appId}`;
  try {
    const snap = await getDoc(doc(db, "apps", appId));
    if (!snap.exists()) return null;
    const app = mapAppDoc(snap.id, snap.data());
    if (user.role !== "admin" && app.developerId !== user.uid) {
      return null;
    }
    return app;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function submitDeveloperApp(
  user: User,
  input: AppSubmissionInput,
  scannedApk?: { file: File; report: ApkScanReport } | null,
  onUploadProgress?: (percent: number) => void
): Promise<{ success: boolean; message: string; appId?: string }> {
  const name = input.name.trim();
  const description = input.description.trim();
  const category = input.category.trim();
  const version = input.version.trim();
  const packageName = input.packageName.trim();
  const iconUrl = input.iconUrl.trim();
  const privacyPolicyUrl = input.privacyPolicyUrl.trim();
  const externalApkUrl = (input.externalApkUrl || "").trim();
  const screenshots = (input.screenshots || [])
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, VALIDATION_LIMITS.SCREENSHOT_MAX_COUNT);
  const internetMode: InternetMode =
    input.internetMode === "offline_capable" || input.internetMode === "both"
      ? input.internetMode
      : "online_required";
  const sharesUserData = Boolean(input.sharesUserData);
  const dataSafetyNote = (input.dataSafetyNote || "")
    .trim()
    .slice(0, VALIDATION_LIMITS.DATA_SAFETY_NOTE_MAX);
  const whatsNew = (input.whatsNew || "")
    .trim()
    .slice(0, VALIDATION_LIMITS.WHATS_NEW_MAX);

  if (!name || !description || !category || !version || !packageName) {
    return { success: false, message: "कृपया ऐप की सभी जानकारी भरें।" };
  }
  if (!iconUrl || !isSafeImageRef(iconUrl, VALIDATION_LIMITS.ICON_MAX_LENGTH)) {
    return {
      success: false,
      message:
        "कृपया ऐप आइकॉन (PNG/JPG/WebP अपलोड या मान्य https:// लिंक) अवश्य जोड़ें।",
    };
  }
  if (
    !privacyPolicyUrl ||
    privacyPolicyUrl.length > VALIDATION_LIMITS.PRIVACY_URL_MAX ||
    !isSafeHttpUrl(privacyPolicyUrl)
  ) {
    return {
      success: false,
      message:
        "कृपया मान्य Privacy Policy URL दर्ज करें (https:// से शुरू होना आवश्यक है)।",
    };
  }
  if (externalApkUrl && !isSafeExternalApkUrl(externalApkUrl)) {
    return {
      success: false,
      message:
        "कृपया मान्य Direct APK Download URL दर्ज करें (केवल https:// से शुरू होने वाला सीधा लिंक स्वीकार है)।",
    };
  }
  if (!scannedApk && !externalApkUrl) {
    return {
      success: false,
      message:
        "कृपया असली .apk पैकेज फ़ाइल चुनें (या उसका Direct https:// APK लिंक जोड़ें) ताकि यूज़र्स असली ऐप डाउनलोड कर सकें।",
    };
  }
  for (const shot of screenshots) {
    if (!isSafeImageRef(shot, VALIDATION_LIMITS.SCREENSHOT_MAX_LENGTH)) {
      return {
        success: false,
        message: "एक या अधिक स्क्रीनशॉट अमान्य या आकार सीमा से बड़े हैं।",
      };
    }
  }
  if (name.length > VALIDATION_LIMITS.APP_NAME_MAX) {
    return { success: false, message: "App Name अधिकतम 150 अक्षरों का हो सकता है।" };
  }
  if (description.length > VALIDATION_LIMITS.DESCRIPTION_MAX) {
    return { success: false, message: "Description अधिकतम 2000 अक्षरों का हो सकता है।" };
  }
  if (category.length > VALIDATION_LIMITS.CATEGORY_MAX) {
    return { success: false, message: "Category अधिकतम 100 अक्षरों की हो सकती है।" };
  }
  if (version.length > VALIDATION_LIMITS.VERSION_MAX) {
    return { success: false, message: "Version अधिकतम 30 अक्षरों का हो सकता है।" };
  }
  if (
    packageName.length > VALIDATION_LIMITS.PACKAGE_NAME_MAX ||
    !VALIDATION_LIMITS.PACKAGE_NAME_REGEX.test(packageName)
  ) {
    return {
      success: false,
      message: "मान्य Package Name दर्ज करें (जैसे com.example.myapp)।",
    };
  }

  if (scannedApk && scannedApk.report.scanStatus === "blocked") {
    return {
      success: false,
      message: `सुरक्षा जाँच में APK ब्लॉक की गई: ${scannedApk.report.scanSummary}`,
    };
  }

  let finalApkUrl: string | null = null;
  let safeFileName: string | null = null;
  let apkSizeBytes: number | null = null;
  let uploadedServerApkUrl: string | null = null;

  if (externalApkUrl) {
    finalApkUrl = externalApkUrl.slice(0, 1000);
    const derivedName = externalApkUrl.split("/").pop()?.split("?")[0] || "";
    safeFileName = (
      scannedApk?.file.name ||
      (derivedName.toLowerCase().endsWith(".apk")
        ? derivedName
        : `${packageName}-v${version}.apk`)
    ).slice(0, 255);
    apkSizeBytes = scannedApk ? scannedApk.file.size : null;
  } else if (scannedApk) {
    const uploaded = await uploadApkBinaryToServer(
      scannedApk.file,
      onUploadProgress
    );
    finalApkUrl = uploaded.apkUrl;
    uploadedServerApkUrl = uploaded.apkUrl;
    safeFileName = uploaded.fileName;
    apkSizeBytes = uploaded.sizeBytes;
  }

  const path = "apps";
  try {
    const appRef = doc(collection(db, path));
    const report = scannedApk?.report;

    const batch = writeBatch(db);
    batch.set(appRef, {
      name,
      description,
      category,
      version,
      packageName,
      apkUrl: finalApkUrl,
      apkFileName: safeFileName,
      apkSizeBytes,
      iconUrl,
      privacyPolicyUrl,
      screenshots,
      internetMode,
      sharesUserData,
      dataSafetyNote: dataSafetyNote || null,
      rating: 0,
      ratingCount: 0,
      whatsNew: whatsNew || null,
      rejectionReason: null,
      scanStatus: report ? report.scanStatus : "not_scanned",
      scanScore: report ? report.scanScore : null,
      scanSummary: report ? report.scanSummary.slice(0, 500) : null,
      junkFilesCount: report ? report.junkFilesCount : null,
      harmfulFilesCount: report ? report.harmfulFilesCount : null,
      hasValidManifest: report ? report.hasValidManifest : null,
      hasDexCode: report ? report.hasDexCode : null,
      hasSignature: report ? report.hasSignature : null,
      developerId: user.uid,
      developerName: user.name.slice(0, VALIDATION_LIMITS.NAME_MAX),
      status: "pending",
      downloads: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();

    return {
      success: true,
      appId: appRef.id,
      message: report
        ? "असली APK फ़ाइल और सुरक्षा स्कैन रिपोर्ट सफलतापूर्वक सेव होकर Admin समीक्षा के लिए Submit हो गई।"
        : "आपका ऐप और Direct APK लिंक Admin समीक्षा के लिए सफलतापूर्वक Submit हो गया है।",
    };
  } catch (error) {
    if (uploadedServerApkUrl) {
      await deleteUploadedApkByUrl(uploadedServerApkUrl);
    }
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateDeveloperApp(
  app: StoreApp,
  user: User,
  input: Omit<AppSubmissionInput, "packageName">
): Promise<{ success: boolean; message: string; updatedApp?: StoreApp }> {
  if (app.developerId !== user.uid) {
    return {
      success: false,
      message: "केवल मूल डेवलपर ही अपने ऐप की जानकारी अपडेट कर सकता है।",
    };
  }

  const name = input.name.trim();
  const description = input.description.trim();
  const category = input.category.trim();
  const version = input.version.trim();
  const iconUrl = input.iconUrl.trim();
  const privacyPolicyUrl = input.privacyPolicyUrl.trim();
  const externalApkUrl = (input.externalApkUrl || "").trim();
  const screenshots = (input.screenshots || [])
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, VALIDATION_LIMITS.SCREENSHOT_MAX_COUNT);
  const internetMode: InternetMode =
    input.internetMode === "offline_capable" || input.internetMode === "both"
      ? input.internetMode
      : "online_required";
  const sharesUserData = Boolean(input.sharesUserData);
  const dataSafetyNote = (input.dataSafetyNote || "")
    .trim()
    .slice(0, VALIDATION_LIMITS.DATA_SAFETY_NOTE_MAX);
  const whatsNew = (input.whatsNew || "")
    .trim()
    .slice(0, VALIDATION_LIMITS.WHATS_NEW_MAX);

  if (!name || !description || !category || !version) {
    return { success: false, message: "कृपया ऐप का नाम, विवरण, कैटेगरी और वर्ज़न भरें।" };
  }
  if (!iconUrl || !isSafeImageRef(iconUrl, VALIDATION_LIMITS.ICON_MAX_LENGTH)) {
    return {
      success: false,
      message: "कृपया मान्य ऐप आइकॉन जोड़ें।",
    };
  }
  if (
    !privacyPolicyUrl ||
    privacyPolicyUrl.length > VALIDATION_LIMITS.PRIVACY_URL_MAX ||
    !isSafeHttpUrl(privacyPolicyUrl)
  ) {
    return {
      success: false,
      message: "कृपया मान्य Privacy Policy URL दर्ज करें (https:// से शुरू)।",
    };
  }
  if (externalApkUrl && !isSafeExternalApkUrl(externalApkUrl)) {
    return {
      success: false,
      message: "कृपया मान्य Direct HTTPS APK Download URL दर्ज करें।",
    };
  }
  for (const shot of screenshots) {
    if (!isSafeImageRef(shot, VALIDATION_LIMITS.SCREENSHOT_MAX_LENGTH)) {
      return {
        success: false,
        message: "एक या अधिक स्क्रीनशॉट अमान्य या आकार सीमा से बड़े हैं।",
      };
    }
  }
  if (name.length > VALIDATION_LIMITS.APP_NAME_MAX) {
    return { success: false, message: "App Name अधिकतम 150 अक्षरों का हो सकता है।" };
  }
  if (description.length > VALIDATION_LIMITS.DESCRIPTION_MAX) {
    return { success: false, message: "Description अधिकतम 2000 अक्षरों का हो सकता है।" };
  }
  if (category.length > VALIDATION_LIMITS.CATEGORY_MAX) {
    return { success: false, message: "Category अधिकतम 100 अक्षरों की हो सकती है।" };
  }
  if (version.length > VALIDATION_LIMITS.VERSION_MAX) {
    return { success: false, message: "Version अधिकतम 30 अक्षरों का हो सकता है।" };
  }

  const updatePayload: Record<string, unknown> = {
    name,
    description,
    category,
    version,
    iconUrl,
    privacyPolicyUrl,
    screenshots,
    internetMode,
    sharesUserData,
    dataSafetyNote: dataSafetyNote || null,
    whatsNew: whatsNew || null,
    rejectionReason: null,
    status: "pending",
    updatedAt: serverTimestamp(),
  };

  if (externalApkUrl && externalApkUrl !== (app.apkUrl || "")) {
    const derivedName = externalApkUrl.split("/").pop()?.split("?")[0] || "";
    updatePayload.apkUrl = externalApkUrl.slice(0, 1000);
    updatePayload.apkFileName = (
      derivedName.toLowerCase().endsWith(".apk")
        ? derivedName
        : `${app.packageName}-v${version}.apk`
    ).slice(0, 255);
  }

  const path = `apps/${app.id}`;
  try {
    await updateDoc(doc(db, "apps", app.id), updatePayload);
    if (
      externalApkUrl &&
      app.apkUrl &&
      app.apkUrl !== externalApkUrl &&
      app.apkUrl.startsWith("/api/apks/")
    ) {
      void deleteUploadedApkByUrl(app.apkUrl, app.id);
    }
    const updatedSnap = await getDoc(doc(db, "apps", app.id));
    return {
      success: true,
      updatedApp: updatedSnap.exists()
        ? mapAppDoc(updatedSnap.id, updatedSnap.data())
        : undefined,
      message:
        "ऐप अपडेट सफलतापूर्वक सेव हो गया और पुनः Admin समीक्षा (Pending) के लिए भेज दिया गया है।",
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteStoreApp(
  appId: string
): Promise<{ success: boolean; message: string }> {
  const path = `apps/${appId}`;
  try {
    const appRef = doc(db, "apps", appId);
    const snap = await getDoc(appRef);
    const existingApkUrl =
      snap.exists() && typeof snap.data()?.apkUrl === "string"
        ? (snap.data().apkUrl as string)
        : "";

    await deleteDoc(appRef);
    await deleteUploadedApkByUrl(existingApkUrl, appId);

    return {
      success: true,
      message: "ऐप स्टोर लिस्टिंग से स्थायी रूप से हटा दिया गया है।",
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

function mapAppReviewDoc(id: string, data: Record<string, unknown>): AppReview {
  return {
    id,
    appId: String(data.appId || ""),
    userId: String(data.userId || id),
    userName: String(data.userName || "User"),
    rating: typeof data.rating === "number" ? data.rating : 5,
    comment: String(data.comment || ""),
    createdAt: formatTimestamp(data.createdAt),
    updatedAt: formatTimestamp(data.updatedAt),
  };
}

export async function getAppReviews(appId: string): Promise<AppReview[]> {
  const path = `apps/${appId}/reviews`;
  try {
    const snap = await getDocs(query(collection(db, "apps", appId, "reviews"), limit(100)));
    return snap.docs
      .map((d) => mapAppReviewDoc(d.id, d.data()))
      .sort(
        (a, b) =>
          new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
      );
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function submitAppReview(
  app: StoreApp,
  user: User,
  input: { rating: number; comment: string }
): Promise<{
  success: boolean;
  message: string;
  reviews: AppReview[];
  averageRating: number;
  ratingCount: number;
}> {
  const cleanRating = Math.round(Number(input.rating));
  const cleanComment = input.comment.trim();
  const cleanUserName = (user.name || "Store User")
    .trim()
    .slice(0, VALIDATION_LIMITS.NAME_MAX);

  if (!Number.isInteger(cleanRating) || cleanRating < 1 || cleanRating > 5) {
    return {
      success: false,
      message: "कृपया 1 से 5 स्टार के बीच रेटिंग चुनें।",
      reviews: [],
      averageRating: app.rating,
      ratingCount: app.ratingCount || 0,
    };
  }
  if (
    cleanComment.length < VALIDATION_LIMITS.REVIEW_COMMENT_MIN ||
    cleanComment.length > VALIDATION_LIMITS.REVIEW_COMMENT_MAX
  ) {
    return {
      success: false,
      message: "कृपया कम से कम 2 से 500 अक्षरों का फीडबैक लिखें।",
      reviews: [],
      averageRating: app.rating,
      ratingCount: app.ratingCount || 0,
    };
  }

  const reviewPath = `apps/${app.id}/reviews/${user.uid}`;
  try {
    const [appSnap, existingReviewSnap, allReviewsSnap] = await Promise.all([
      getDoc(doc(db, "apps", app.id)),
      getDoc(doc(db, "apps", app.id, "reviews", user.uid)),
      getDocs(query(collection(db, "apps", app.id, "reviews"), limit(150))),
    ]);

    if (!appSnap.exists()) {
      return {
        success: false,
        message: "ऐप नहीं मिला।",
        reviews: [],
        averageRating: app.rating,
        ratingCount: app.ratingCount || 0,
      };
    }

    const existingAppData = appSnap.data();
    const existingRatingCount =
      typeof existingAppData.ratingCount === "number"
        ? existingAppData.ratingCount
        : null;
    const isEditing = existingReviewSnap.exists();
    const nextRatingCount =
      existingRatingCount === null
        ? 1
        : isEditing
          ? existingRatingCount
          : existingRatingCount + 1;

    const nowIso = new Date().toISOString();
    const otherReviews = allReviewsSnap.docs
      .filter((d) => d.id !== user.uid)
      .map((d) => mapAppReviewDoc(d.id, d.data()));

    const userReview: AppReview = {
      id: user.uid,
      appId: app.id,
      userId: user.uid,
      userName: cleanUserName,
      rating: cleanRating,
      comment: cleanComment,
      createdAt: isEditing
        ? formatTimestamp(existingReviewSnap.data().createdAt)
        : nowIso,
      updatedAt: nowIso,
    };

    const nextReviews = [userReview, ...otherReviews].sort(
      (a, b) =>
        new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
    );
    const totalStars = nextReviews.reduce((acc, r) => acc + r.rating, 0);
    const averageRating = Number((totalStars / nextReviews.length).toFixed(1));

    const batch = writeBatch(db);
    const reviewRef = doc(db, "apps", app.id, "reviews", user.uid);
    if (isEditing) {
      batch.update(reviewRef, {
        userName: cleanUserName,
        rating: cleanRating,
        comment: cleanComment,
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.set(reviewRef, {
        appId: app.id,
        userId: user.uid,
        userName: cleanUserName,
        rating: cleanRating,
        comment: cleanComment,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    batch.update(doc(db, "apps", app.id), {
      rating: averageRating,
      ratingCount: nextRatingCount,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();

    return {
      success: true,
      message: isEditing
        ? "आपकी रेटिंग और फीडबैक अपडेट हो गया।"
        : "धन्यवाद! आपकी रेटिंग और फीडबैक सेव हो गया।",
      reviews: nextReviews,
      averageRating,
      ratingCount: nextRatingCount,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, reviewPath);
  }
}

export async function uploadDeveloperApk(
  appId: string,
  file: File,
  onUploadProgress?: (percent: number) => void
): Promise<{ success: boolean; message: string; report?: ApkScanReport }> {
  const report = await analyzeApkFile(file);

  if (report.scanStatus === "blocked") {
    return {
      success: false,
      message: `APK सुरक्षा जाँच में ब्लॉक की गई: ${report.scanSummary}`,
      report,
    };
  }

  const appRef = doc(db, "apps", appId);
  let previousApkUrl: string | null = null;
  try {
    const prevSnap = await getDoc(appRef);
    if (prevSnap.exists() && typeof prevSnap.data()?.apkUrl === "string") {
      previousApkUrl = prevSnap.data().apkUrl as string;
    }
  } catch {
    // Non-fatal: continue with upload
  }

  const uploaded = await uploadApkBinaryToServer(file, onUploadProgress);

  const path = `apps/${appId}`;
  try {
    await updateDoc(appRef, {
      apkUrl: uploaded.apkUrl.slice(0, 1000),
      apkFileName: uploaded.fileName.slice(0, 255),
      apkSizeBytes: uploaded.sizeBytes,
      scanStatus: report.scanStatus,
      scanScore: report.scanScore,
      scanSummary: report.scanSummary.slice(0, 500),
      junkFilesCount: report.junkFilesCount,
      harmfulFilesCount: report.harmfulFilesCount,
      hasValidManifest: report.hasValidManifest,
      hasDexCode: report.hasDexCode,
      hasSignature: report.hasSignature,
      rejectionReason: null,
      status: "pending",
      updatedAt: serverTimestamp(),
    });

    if (previousApkUrl && previousApkUrl !== uploaded.apkUrl) {
      void deleteUploadedApkByUrl(previousApkUrl, appId);
    }

    return {
      success: true,
      report,
      message:
        report.scanStatus === "passed"
          ? `असली APK सर्वर पर अपलोड और सुरक्षा स्कैन पास (${report.scanScore}/100) हुई। Admin Review की प्रतीक्षा है।`
          : `असली APK सर्वर पर अपलोड हो गई (${report.scanSummary})। Admin Review की प्रतीक्षा है।`,
    };
  } catch (error) {
    await deleteUploadedApkByUrl(uploaded.apkUrl);
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateDeveloperExternalApkUrl(
  app: StoreApp,
  externalUrl: string
): Promise<{ success: boolean; message: string }> {
  const cleanUrl = externalUrl.trim();
  if (!isSafeExternalApkUrl(cleanUrl)) {
    return {
      success: false,
      message:
        "कृपया मान्य Direct APK Download URL दर्ज करें (https:// से शुरू होना आवश्यक है)।",
    };
  }

  const derivedName = cleanUrl.split("/").pop()?.split("?")[0] || "";
  const safeFileName = (
    app.apkFileName ||
    (derivedName.toLowerCase().endsWith(".apk")
      ? derivedName
      : `${app.packageName}-v${app.version}.apk`)
  ).slice(0, 255);

  const path = `apps/${app.id}`;
  try {
    await updateDoc(doc(db, "apps", app.id), {
      apkUrl: cleanUrl.slice(0, 1000),
      apkFileName: safeFileName,
      rejectionReason: null,
      status: "pending",
      updatedAt: serverTimestamp(),
    });
    if (app.apkUrl && app.apkUrl !== cleanUrl && app.apkUrl.startsWith("/api/apks/")) {
      void deleteUploadedApkByUrl(app.apkUrl, app.id);
    }
    return {
      success: true,
      message:
        "Direct HTTPS APK लिंक सेव हो गया है और Admin समीक्षा के लिए भेज दिया गया है।",
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function getPendingApps(): Promise<StoreApp[]> {
  const path = "apps";
  try {
    const q = query(
      collection(db, path),
      where("status", "==", "pending"),
      limit(50)
    );
    const snapshot = await getDocs(q);
    return snapshot.docs
      .map((d) => mapAppDoc(d.id, d.data()))
      .sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function getAllAppsForAdmin(): Promise<StoreApp[]> {
  const path = "apps";
  try {
    const q = query(collection(db, path), limit(100));
    const snapshot = await getDocs(q);
    return snapshot.docs
      .map((d) => mapAppDoc(d.id, d.data()))
      .sort(
        (a, b) =>
          new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
      );
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function approveApp(
  appId: string
): Promise<{ success: boolean; message: string }> {
  const path = `apps/${appId}`;
  try {
    await updateDoc(doc(db, "apps", appId), {
      status: "approved",
      rejectionReason: null,
      updatedAt: serverTimestamp(),
    });
    return { success: true, message: "App सफलतापूर्वक Approve हो गया।" };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function rejectApp(
  appId: string,
  reason = ""
): Promise<{ success: boolean; message: string }> {
  const path = `apps/${appId}`;
  const cleanReason = reason
    .trim()
    .slice(0, VALIDATION_LIMITS.REJECTION_REASON_MAX);
  try {
    await updateDoc(doc(db, "apps", appId), {
      status: "rejected",
      rejectionReason: cleanReason || null,
      updatedAt: serverTimestamp(),
    });
    return {
      success: true,
      message: cleanReason
        ? "App को अस्वीकार/Unpublish करके डेवलपर को कारण भेज दिया गया।"
        : "App Reject कर दिया गया।",
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

function mapAppReportDoc(id: string, data: Record<string, unknown>): AppReport {
  const rawReason = String(data.reason || "inappropriate");
  const validReasons: AppReportReason[] = [
    "malware",
    "broken_apk",
    "fake_listing",
    "inappropriate",
    "privacy_issue",
  ];
  const reason: AppReportReason = validReasons.includes(rawReason as AppReportReason)
    ? (rawReason as AppReportReason)
    : "inappropriate";

  const rawStatus = String(data.status || "open");
  const status: AppReportStatus =
    rawStatus === "resolved" || rawStatus === "dismissed" ? rawStatus : "open";

  return {
    id,
    appId: String(data.appId || ""),
    appName: String(data.appName || "App"),
    reporterId: String(data.reporterId || ""),
    reason,
    details: String(data.details || ""),
    status,
    createdAt: formatTimestamp(data.createdAt),
    updatedAt: formatTimestamp(data.updatedAt),
  };
}

export async function submitAppReport(
  app: StoreApp,
  user: User,
  input: { reason: AppReportReason; details: string }
): Promise<{ success: boolean; message: string }> {
  const cleanDetails = input.details.trim();
  if (
    cleanDetails.length < VALIDATION_LIMITS.REPORT_DETAILS_MIN ||
    cleanDetails.length > VALIDATION_LIMITS.REPORT_DETAILS_MAX
  ) {
    return {
      success: false,
      message: "कृपया 5 से 500 अक्षरों में समस्या का विवरण लिखें।",
    };
  }

  const path = "app_reports";
  try {
    const reportRef = doc(collection(db, path));
    const batch = writeBatch(db);
    batch.set(reportRef, {
      appId: app.id,
      appName: app.name.slice(0, VALIDATION_LIMITS.APP_NAME_MAX),
      reporterId: user.uid,
      reason: input.reason,
      details: cleanDetails.slice(0, VALIDATION_LIMITS.REPORT_DETAILS_MAX),
      status: "open",
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    return {
      success: true,
      message:
        "आपकी रिपोर्ट Admin सुरक्षा टीम को भेज दी गई है। धन्यवाद!",
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function getAllAppReportsForAdmin(): Promise<AppReport[]> {
  const path = "app_reports";
  try {
    const snapshot = await getDocs(query(collection(db, path), limit(100)));
    return snapshot.docs
      .map((d) => mapAppReportDoc(d.id, d.data()))
      .sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function updateAppReportStatus(
  reportId: string,
  status: AppReportStatus
): Promise<{ success: boolean; message: string }> {
  const path = `app_reports/${reportId}`;
  try {
    await updateDoc(doc(db, "app_reports", reportId), {
      status,
      updatedAt: serverTimestamp(),
    });
    return {
      success: true,
      message:
        status === "resolved"
          ? "रिपोर्ट Resolved के रूप में मार्क हो गई।"
          : status === "dismissed"
            ? "रिपोर्ट Dismiss कर दी गई।"
            : "रिपोर्ट पुनः Open कर दी गई।",
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function getAllManagedUsers(): Promise<User[]> {
  const path = "users";
  try {
    const q = query(collection(db, path), limit(50));
    const snapshot = await getDocs(q);
    const users: User[] = [];
    for (const d of snapshot.docs) {
      const data = d.data();
      users.push({
        uid: d.id,
        name: String(data.name || "User"),
        email: "",
        role: (data.role as UserRole) || "user",
        developerIdCode:
          typeof data.developerIdCode === "string" ? data.developerIdCode : null,
        createdAt: formatTimestamp(data.createdAt),
      });
    }
    return users;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export function generateDeveloperCode(uid: string): string {
  const prefix = uid.replace(/[^a-zA-Z0-9]/g, "").slice(0, 4).toUpperCase() || "USER";
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `MG-DEV-${prefix}-${rand}`.slice(0, VALIDATION_LIMITS.DEVELOPER_CODE_MAX);
}

export async function promoteUserToDeveloper(
  userId: string
): Promise<{ success: boolean; message: string; developerCode: string }> {
  const path = `users/${userId}`;
  const developerCode = generateDeveloperCode(userId);
  try {
    await updateDoc(doc(db, "users", userId), {
      role: "developer",
      developerIdCode: developerCode,
      updatedAt: serverTimestamp(),
    });
    return {
      success: true,
      developerCode,
      message: `User को Developer भूमिका और ID (${developerCode}) प्रदान की गई।`,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function getMyDeveloperRequest(
  uid: string
): Promise<DeveloperRequest | null> {
  const path = `developer_requests/${uid}`;
  try {
    const snap = await getDoc(doc(db, "developer_requests", uid));
    if (!snap.exists()) return null;
    return mapDeveloperRequestDoc(snap.id, snap.data());
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

async function hashStudioPasscode(uid: string, passcode: string): Promise<string> {
  const data = new TextEncoder().encode(`mg-appstore:${uid}:${passcode}`);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export async function dispatchDeveloperEmailNotification(params: {
  recipientEmail: string;
  developerName: string;
  studioName: string;
  country: string;
  developerCode: string;
  eventType: "approved" | "rejected";
}): Promise<{ sent: boolean; configured: boolean; message: string }> {
  try {
    const idToken = await auth.currentUser?.getIdToken();
    if (!idToken) {
      return {
        sent: false,
        configured: false,
        message: "Not authenticated for email dispatch.",
      };
    }

    const res = await fetch("/api/notify-developer", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify(params),
    });
    const body = (await res.json()) as {
      sent?: boolean;
      configured?: boolean;
      message?: string;
    };
    return {
      sent: Boolean(body.sent),
      configured: Boolean(body.configured),
      message: body.message || "",
    };
  } catch {
    return {
      sent: false,
      configured: false,
      message: "Email service unreachable.",
    };
  }
}

export async function submitDeveloperRequest(
  user: User,
  input: DeveloperRequestInput
): Promise<{
  success: boolean;
  message: string;
  autoApproved?: boolean;
  emailSent?: boolean;
  emailConfigured?: boolean;
  emailMessage?: string;
  developerCode?: string;
  request?: DeveloperRequest;
}> {
  const applicantName = input.applicantName.trim();
  const studioName = input.studioName.trim();
  const country = input.country.trim();
  const email = input.email.trim().toLowerCase();
  const phoneOrContact = input.phoneOrContact.trim();
  const studioPasscode = input.studioPasscode;
  const appPurpose = input.appPurpose.trim();
  const portfolioUrl = input.portfolioUrl.trim();

  if (!input.acceptedLegal) {
    return {
      success: false,
      message:
        "डेवलपर अकाउंट बनाने से पहले कृपया MG AppStore की Terms & Conditions और Privacy Policy को स्वीकार करें।",
    };
  }
  if (
    !applicantName ||
    !studioName ||
    !country ||
    !email ||
    !phoneOrContact ||
    !studioPasscode ||
    !appPurpose
  ) {
    return { success: false, message: "कृपया आवेदन फॉर्म के सभी ज़रूरी फ़ील्ड भरें।" };
  }
  if (studioName.length < 2 || studioName.length > VALIDATION_LIMITS.STUDIO_NAME_MAX) {
    return {
      success: false,
      message: "स्टूडियो/डेवलपर नाम 2 से 120 अक्षरों के बीच होना चाहिए।",
    };
  }
  if (country.length < 2 || country.length > VALIDATION_LIMITS.COUNTRY_MAX) {
    return { success: false, message: "कृपया अपने देश (Country) का सही नाम चुनें।" };
  }
  const signedInEmail = (auth.currentUser?.email || user.email || "")
    .trim()
    .toLowerCase();
  if (!auth.currentUser || !signedInEmail) {
    return {
      success: false,
      message: "कृपया पहले अपने खाते में Sign In करें।",
    };
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 180) {
    return { success: false, message: "कृपया एक मान्य Gmail/ईमेल पता दर्ज करें।" };
  }
  if (phoneOrContact.length < 6 || phoneOrContact.length > VALIDATION_LIMITS.PHONE_MAX) {
    return { success: false, message: "कृपया मान्य संपर्क नंबर (कम से कम 6 अक्षर/अंक) दर्ज करें।" };
  }
  if (
    studioPasscode.length < VALIDATION_LIMITS.PASSCODE_MIN ||
    studioPasscode.length > VALIDATION_LIMITS.PASSCODE_MAX
  ) {
    return {
      success: false,
      message: "डेवलपर सिक्योरिटी पासवर्ड कम से कम 6 अक्षरों का होना चाहिए।",
    };
  }
  if (appPurpose.length < 10 || appPurpose.length > VALIDATION_LIMITS.PURPOSE_MAX) {
    return {
      success: false,
      message: "कृपया कम से कम 10 अक्षरों में बताएं कि आप किस प्रकार के ऐप्स लॉन्च करेंगे।",
    };
  }
  if (portfolioUrl.length > VALIDATION_LIMITS.PORTFOLIO_MAX) {
    return { success: false, message: "Portfolio URL अधिकतम 500 अक्षरों का हो सकता है।" };
  }

  const path = `developer_requests/${user.uid}`;
  const reqRef = doc(db, "developer_requests", user.uid);
  try {
    const existingSnap = await getDoc(reqRef);
    const passcodeHash = await hashStudioPasscode(user.uid, studioPasscode);
    const cleanName = applicantName.slice(0, VALIDATION_LIMITS.NAME_MAX);
    const cleanStudio = studioName.slice(0, VALIDATION_LIMITS.STUDIO_NAME_MAX);
    const cleanCountry = country.slice(0, VALIDATION_LIMITS.COUNTRY_MAX);
    const cleanEmail = email.slice(0, 180);
    const cleanPhone = phoneOrContact.slice(0, VALIDATION_LIMITS.PHONE_MAX);
    const cleanPurpose = appPurpose.slice(0, VALIDATION_LIMITS.PURPOSE_MAX);
    const cleanPortfolio = portfolioUrl
      ? portfolioUrl.slice(0, VALIDATION_LIMITS.PORTFOLIO_MAX)
      : null;

    if (!existingSnap.exists()) {
      // First-time developer registration: auto-approve atomically + allow Admin rejection later
      const developerCode = generateDeveloperCode(user.uid);
      const batch = writeBatch(db);
      batch.set(reqRef, {
        uid: user.uid,
        applicantName: cleanName,
        studioName: cleanStudio,
        country: cleanCountry,
        email: cleanEmail,
        phoneOrContact: cleanPhone,
        appPurpose: cleanPurpose,
        portfolioUrl: cleanPortfolio,
        status: "approved",
        developerCode,
        adminNote: null,
        acceptedTermsAt: serverTimestamp(),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      batch.update(doc(db, "users", user.uid), {
        name: cleanName,
        role: "developer",
        developerIdCode: developerCode,
        country: cleanCountry,
        updatedAt: serverTimestamp(),
      });
      batch.update(doc(db, "users", user.uid, "private", "info"), {
        email: cleanEmail,
        studioPasscodeHash: passcodeHash,
        updatedAt: serverTimestamp(),
      });
      await batch.commit();

      const emailRes = await dispatchDeveloperEmailNotification({
        recipientEmail: cleanEmail,
        developerName: cleanName,
        studioName: cleanStudio,
        country: cleanCountry,
        developerCode,
        eventType: "approved",
      });

      const updatedSnap = await getDoc(reqRef);
      return {
        success: true,
        autoApproved: true,
        emailSent: emailRes.sent,
        emailConfigured: emailRes.configured,
        emailMessage: emailRes.message,
        developerCode,
        request: updatedSnap.exists()
          ? mapDeveloperRequestDoc(updatedSnap.id, updatedSnap.data())
          : undefined,
        message: emailRes.sent
          ? `बधाई हो! आपका डेवलपर अकाउंट बन चुका है (${developerCode}) और ${cleanEmail} पर ईमेल भेज दिया गया है।`
          : `बधाई हो! आपका डेवलपर अकाउंट बन चुका है और आपकी Developer ID (${developerCode}) सक्रिय हो गई है।`,
      };
    }

    const existingData = existingSnap.data();
    if (existingData.status === "pending") {
      return {
        success: false,
        message: "आपका पुनः आवेदन पहले से Admin समीक्षा के लिए लंबित है।",
      };
    }
    if (existingData.status === "approved") {
      return {
        success: false,
        message: "आपकी Developer ID पहले से सक्रिय है।",
      };
    }

    // Previously rejected by Admin -> resubmission goes to pending for Admin review
    const batch = writeBatch(db);
    batch.update(reqRef, {
      applicantName: cleanName,
      studioName: cleanStudio,
      country: cleanCountry,
      email: cleanEmail,
      phoneOrContact: cleanPhone,
      appPurpose: cleanPurpose,
      portfolioUrl: cleanPortfolio,
      status: "pending",
      developerCode: null,
      adminNote: null,
      acceptedTermsAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, "users", user.uid, "private", "info"), {
      email: cleanEmail,
      studioPasscodeHash: passcodeHash,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();

    const updatedSnap = await getDoc(reqRef);
    return {
      success: true,
      autoApproved: false,
      request: updatedSnap.exists()
        ? mapDeveloperRequestDoc(updatedSnap.id, updatedSnap.data())
        : undefined,
      message:
        "आपका अपडेटेड आवेदन Admin समीक्षा के लिए भेज दिया गया है।",
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function getAllDeveloperRequests(): Promise<DeveloperRequest[]> {
  const path = "developer_requests";
  try {
    const q = query(collection(db, path), limit(50));
    const snapshot = await getDocs(q);
    return snapshot.docs
      .map((d) => mapDeveloperRequestDoc(d.id, d.data()))
      .sort(
        (a, b) =>
          new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
      );
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function approveDeveloperRequest(
  req: DeveloperRequest,
  adminNote = ""
): Promise<{
  success: boolean;
  message: string;
  developerCode: string;
  emailSent: boolean;
}> {
  const developerCode = generateDeveloperCode(req.uid);
  const path = `developer_requests/${req.uid} & users/${req.uid}`;
  const cleanNote =
    adminNote.trim().slice(0, VALIDATION_LIMITS.ADMIN_NOTE_MAX) ||
    "Admin द्वारा Developer ID स्वीकृत की गई।";

  try {
    const batch = writeBatch(db);
    batch.update(doc(db, "developer_requests", req.uid), {
      status: "approved",
      developerCode,
      adminNote: cleanNote,
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, "users", req.uid), {
      role: "developer",
      developerIdCode: developerCode,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();

    const emailRes = await dispatchDeveloperEmailNotification({
      recipientEmail: req.email,
      developerName: req.applicantName,
      studioName: req.studioName,
      country: req.country,
      developerCode,
      eventType: "approved",
    });

    return {
      success: true,
      developerCode,
      emailSent: emailRes.sent,
      message: emailRes.sent
        ? `${req.applicantName} की Developer ID (${developerCode}) Approve होकर ${req.email} पर ईमेल भेज दिया गया है।`
        : `${req.applicantName} (${req.email}) की Developer ID (${developerCode}) Approve होकर सक्रिय हो गई है।`,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function rejectDeveloperRequest(
  req: DeveloperRequest,
  adminNote: string
): Promise<{ success: boolean; message: string }> {
  const path = `developer_requests/${req.uid} & users/${req.uid}`;
  const cleanNote =
    adminNote.trim().slice(0, VALIDATION_LIMITS.ADMIN_NOTE_MAX) ||
    "Admin द्वारा आपका डेवलपर खाता अस्वीकार/निलंबित किया गया है।";

  try {
    const batch = writeBatch(db);
    batch.update(doc(db, "developer_requests", req.uid), {
      status: "rejected",
      developerCode: null,
      adminNote: cleanNote,
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, "users", req.uid), {
      role: "user",
      developerIdCode: null,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();

    await dispatchDeveloperEmailNotification({
      recipientEmail: req.email,
      developerName: req.applicantName,
      studioName: req.studioName,
      country: req.country,
      developerCode: "",
      eventType: "rejected",
    });

    return {
      success: true,
      message: `${req.applicantName} का डेवलपर खाता Reject/Revoke कर दिया गया है।`,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}
