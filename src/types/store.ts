export type UserRole = "user" | "developer" | "admin";
export type AppStatus = "pending" | "approved" | "rejected";
export type ApkScanStatus = "not_scanned" | "passed" | "warnings" | "blocked";
export type DeveloperRequestStatus = "pending" | "approved" | "rejected";
export type InternetMode = "online_required" | "offline_capable" | "both";

export type AppRoute =
  | "home"
  | "apps"
  | "categories"
  | "downloads"
  | "developer"
  | "admin"
  | "profile"
  | "auth"
  | "terms"
  | "privacy";

export const APP_CATEGORIES = [
  "Education",
  "Games",
  "AI & Technology",
  "Tools",
  "Business",
  "Productivity",
  "Social",
  "Finance",
  "Entertainment",
  "Health & Fitness",
  "Shopping",
] as const;

export const VALIDATION_LIMITS = {
  NAME_MAX: 120,
  STUDIO_NAME_MAX: 120,
  COUNTRY_MAX: 80,
  PHONE_MAX: 60,
  PASSCODE_MIN: 6,
  PASSCODE_MAX: 64,
  PURPOSE_MAX: 1000,
  PORTFOLIO_MAX: 500,
  ADMIN_NOTE_MAX: 500,
  DEVELOPER_CODE_MAX: 32,
  APP_NAME_MAX: 150,
  DESCRIPTION_MAX: 2000,
  CATEGORY_MAX: 100,
  VERSION_MAX: 30,
  PACKAGE_NAME_MAX: 200,
  PACKAGE_NAME_REGEX: /^[a-z][a-z0-9_]{1,}(\.[a-z][a-z0-9_]{1,})+$/,
  ICON_MAX_LENGTH: 40000,
  PRIVACY_URL_MAX: 500,
  TEST_PLAY_URL_MAX: 1000,
  SCREENSHOT_MAX_COUNT: 4,
  SCREENSHOT_MAX_LENGTH: 150000,
  DATA_SAFETY_NOTE_MAX: 250,
  REVIEW_COMMENT_MIN: 2,
  REVIEW_COMMENT_MAX: 500,
  WHATS_NEW_MAX: 500,
  REJECTION_REASON_MAX: 500,
  REPORT_DETAILS_MIN: 5,
  REPORT_DETAILS_MAX: 500,
  ID_MAX: 128,
  ID_REGEX: /^[a-zA-Z0-9_-]+$/,
  LANGUAGE_CODE_MAX: 24,
  MAX_APK_BYTES: 200 * 1024 * 1024,
} as const;

export const BOOTSTRAPPED_ADMIN_EMAIL = "gaurishankar20372@gmail.com";
export const BOOTSTRAPPED_ADMIN_EMAILS = [
  "gaurishankar20372@gmail.com",
  "mgappstore989@gmail.com",
] as const;

export function isBootstrappedAdminEmail(email: string): boolean {
  const normalized = email.trim().toLowerCase();
  return (BOOTSTRAPPED_ADMIN_EMAILS as readonly string[]).includes(normalized);
}

export interface User {
  uid: string;
  name: string;
  email: string;
  role: UserRole;
  developerIdCode?: string | null;
  country?: string | null;
  preferredLanguage?: string | null;
  acceptedTermsAt?: string | null;
  createdAt: string;
}

export interface DeveloperRequest {
  uid: string;
  applicantName: string;
  studioName: string;
  country: string;
  email: string;
  phoneOrContact: string;
  appPurpose: string;
  portfolioUrl: string | null;
  status: DeveloperRequestStatus;
  developerCode: string | null;
  adminNote: string | null;
  acceptedTermsAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface DeveloperRequestInput {
  applicantName: string;
  studioName: string;
  country: string;
  email: string;
  phoneOrContact: string;
  studioPasscode: string;
  appPurpose: string;
  portfolioUrl: string;
  acceptedLegal?: boolean;
}

export interface StoreApp {
  id: string;
  name: string;
  description: string;
  category: string;
  version: string;
  packageName: string;
  apkUrl: string | null;
  testPlayUrl?: string | null;
  apkFileName: string | null;
  apkSizeBytes: number | null;
  iconUrl: string | null;
  privacyPolicyUrl: string | null;
  screenshots: string[];
  internetMode?: InternetMode | null;
  sharesUserData?: boolean | null;
  dataSafetyNote?: string | null;
  rating: number;
  ratingCount?: number;
  whatsNew?: string | null;
  rejectionReason?: string | null;
  scanStatus?: ApkScanStatus | null;
  scanScore?: number | null;
  scanSummary?: string | null;
  junkFilesCount?: number | null;
  harmfulFilesCount?: number | null;
  hasValidManifest?: boolean | null;
  hasDexCode?: boolean | null;
  hasSignature?: boolean | null;
  developerId: string;
  developerName: string;
  status: AppStatus;
  downloads: number;
  createdAt: string;
  updatedAt: string;
}

export type AppReportReason =
  | "malware"
  | "broken_apk"
  | "fake_listing"
  | "inappropriate"
  | "privacy_issue";

export type AppReportStatus = "open" | "resolved" | "dismissed";

export interface AppReport {
  id: string;
  appId: string;
  appName: string;
  reporterId: string;
  reason: AppReportReason;
  details: string;
  status: AppReportStatus;
  createdAt: string;
  updatedAt: string;
}

export interface AppReview {
  id: string;
  appId: string;
  userId: string;
  userName: string;
  rating: number;
  comment: string;
  createdAt: string;
  updatedAt: string;
}

export interface DownloadRecord {
  id: string;
  userId: string;
  appId: string;
  appName: string;
  appCategory: string;
  appVersion: string;
  downloadedAt: string;
}

export interface InstalledAppRecord {
  id: string;
  userId: string;
  appId: string;
  appName: string;
  appCategory: string;
  appVersion: string;
  installedAt: string;
}

export interface AppSubmissionInput {
  name: string;
  description: string;
  category: string;
  version: string;
  packageName: string;
  iconUrl: string;
  privacyPolicyUrl: string;
  screenshots: string[];
  internetMode: InternetMode;
  sharesUserData: boolean;
  dataSafetyNote: string;
  whatsNew?: string;
  externalApkUrl?: string;
  testPlayUrl?: string;
}

export interface DeveloperDashboardData {
  developerName: string;
  totalApps: number;
  approvedApps: number;
  pendingApps: number;
  rejectedApps: number;
  apps: StoreApp[];
}

export interface StoreStats {
  totalApps: number;
  totalDownloads: number;
}

export interface AuthResult {
  success: boolean;
  user?: User;
  message?: string;
  needsGoogleOrReset?: boolean;
}
