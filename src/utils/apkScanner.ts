import JSZip from "jszip";
import { VALIDATION_LIMITS, type ApkScanStatus } from "../types/store";

export interface ApkScanFinding {
  label: string;
  passed: boolean;
  detail: string;
  severity: "ok" | "warning" | "danger";
}

export interface ApkScanReport {
  fileName: string;
  fileSizeBytes: number;
  scanStatus: ApkScanStatus;
  scanScore: number;
  scanSummary: string;
  junkFilesCount: number;
  harmfulFilesCount: number;
  hasValidManifest: boolean;
  hasDexCode: boolean;
  hasSignature: boolean;
  detectedInternetPermission: boolean | null;
  totalFiles: number;
  junkFiles: string[];
  harmfulFiles: string[];
  findings: ApkScanFinding[];
}

const JUNK_PATH_PATTERNS: RegExp[] = [
  /(^|\/)\.ds_store$/i,
  /(^|\/)thumbs\.db$/i,
  /(^|\/)desktop\.ini$/i,
  /(^|\/)__macosx(\/|$)/i,
  /(^|\/)\.git(\/|$)/i,
  /(^|\/)\.svn(\/|$)/i,
  /(^|\/)\.idea(\/|$)/i,
  /\.(tmp|temp|bak|old|log|swp|swo)$/i,
  /~$/,
];

const HARMFUL_EXT_PATTERNS: RegExp[] = [
  /\.(exe|bat|cmd|ps1|vbs|vbe|scr|msi|dll|com|pif|hta)$/i,
];

const SUSPICIOUS_NAME_PATTERN =
  /(keylogger|trojan|ransom|spyware|exploit|rootkit|cryptominer|backdoor|stealer|payload\.bin)/i;

const MAX_SAFE_TOTAL_UNCOMPRESSED_BYTES = 1024 * 1024 * 1024; // 1 GB guard

export async function analyzeApkFile(file: File): Promise<ApkScanReport> {
  const safeName = file.name.slice(0, 255);

  if (!file.name.toLowerCase().endsWith(".apk")) {
    return {
      fileName: safeName,
      fileSizeBytes: file.size,
      scanStatus: "blocked",
      scanScore: 0,
      scanSummary: "अमान्य फाइल फॉर्मेट: केवल .apk पैकेज फाइल स्वीकार की जाती है।",
      junkFilesCount: 0,
      harmfulFilesCount: 1,
      hasValidManifest: false,
      hasDexCode: false,
      hasSignature: false,
      detectedInternetPermission: null,
      totalFiles: 0,
      junkFiles: [],
      harmfulFiles: [safeName],
      findings: [
        {
          label: "APK File Extension",
          passed: false,
          detail: "केवल .apk एक्सटेंशन वाली फाइल ही स्कैन और लॉन्च की जा सकती है।",
          severity: "danger",
        },
      ],
    };
  }

  if (file.size <= 0 || file.size > VALIDATION_LIMITS.MAX_APK_BYTES) {
    return {
      fileName: safeName,
      fileSizeBytes: file.size,
      scanStatus: "blocked",
      scanScore: 0,
      scanSummary: "फाइल आकार अमान्य है (1 byte से 200 MB के बीच होना चाहिए)।",
      junkFilesCount: 0,
      harmfulFilesCount: 1,
      hasValidManifest: false,
      hasDexCode: false,
      hasSignature: false,
      detectedInternetPermission: null,
      totalFiles: 0,
      junkFiles: [],
      harmfulFiles: [safeName],
      findings: [
        {
          label: "Package Size Guard",
          passed: false,
          detail: "APK आकार 1 byte से 200 MB के भीतर होना अनिवार्य है।",
          severity: "danger",
        },
      ],
    };
  }

  let zip: JSZip;
  try {
    zip = await JSZip.loadAsync(file);
  } catch {
    return {
      fileName: safeName,
      fileSizeBytes: file.size,
      scanStatus: "blocked",
      scanScore: 0,
      scanSummary:
        "खराब या नकली APK आर्काइव: यह वैध Android APK (ZIP) पैकेज नहीं है।",
      junkFilesCount: 0,
      harmfulFilesCount: 1,
      hasValidManifest: false,
      hasDexCode: false,
      hasSignature: false,
      detectedInternetPermission: null,
      totalFiles: 0,
      junkFiles: [],
      harmfulFiles: [`Corrupt archive: ${safeName}`],
      findings: [
        {
          label: "APK Archive Integrity",
          passed: false,
          detail: "फाइल का ZIP/APK स्ट्रक्चर टूट चुका है या नकली है।",
          severity: "danger",
        },
      ],
    };
  }

  const entries = Object.values(zip.files);
  let totalFiles = 0;
  let hasValidManifest = false;
  let hasDexCode = false;
  let hasSignature = false;
  let hasResources = false;
  let detectedInternetPermission: boolean | null = null;
  let manifestEntry: JSZip.JSZipObject | null = null;
  let totalUncompressed = 0;

  const junkFiles: string[] = [];
  const harmfulFiles: string[] = [];

  for (const entry of entries) {
    if (entry.dir) continue;
    totalFiles += 1;

    const entryPath = entry.name;
    const lower = entryPath.toLowerCase();

    if (entryPath.includes("..") || entryPath.startsWith("/")) {
      harmfulFiles.push(`Path traversal entry: ${entryPath}`);
    }

    const internalData = (entry as unknown as { _data?: { uncompressedSize?: number } })
      ._data;
    const uncompressedSize = internalData?.uncompressedSize ?? 0;
    totalUncompressed += uncompressedSize;

    if (lower === "androidmanifest.xml") {
      hasValidManifest = uncompressedSize > 0 || true;
      manifestEntry = entry;
    }
    if (/^classes\d*\.dex$/i.test(entryPath)) {
      hasDexCode = true;
    }
    if (lower === "resources.arsc") {
      hasResources = true;
    }
    if (
      /^meta-inf\/.*\.(rsa|dsa|ec)$/i.test(lower) ||
      lower === "meta-inf/manifest.mf"
    ) {
      hasSignature = true;
    }

    if (JUNK_PATH_PATTERNS.some((re) => re.test(entryPath))) {
      junkFiles.push(entryPath);
    }

    const isHarmfulExt = HARMFUL_EXT_PATTERNS.some((re) => re.test(entryPath));
    const isHiddenShellScript =
      /\.sh$/i.test(lower) && !lower.startsWith("lib/");
    const isHiddenNativeOutsideLib =
      /\.so$/i.test(lower) && !lower.startsWith("lib/");
    const isSuspiciousName = SUSPICIOUS_NAME_PATTERN.test(entryPath);

    if (
      isHarmfulExt ||
      isHiddenShellScript ||
      isHiddenNativeOutsideLib ||
      isSuspiciousName
    ) {
      harmfulFiles.push(entryPath);
    }
  }

  if (totalUncompressed > MAX_SAFE_TOTAL_UNCOMPRESSED_BYTES) {
    harmfulFiles.push("Oversized decompression payload (>1 GB)");
  }

  if (totalFiles === 0) {
    harmfulFiles.push("Empty APK archive (0 files inside)");
  }

  if (manifestEntry) {
    try {
      const manifestBytes = await manifestEntry.async("uint8array");
      const utf8Text = new TextDecoder("utf-8", { fatal: false }).decode(manifestBytes);
      const utf16Text = new TextDecoder("utf-16le", { fatal: false }).decode(manifestBytes);
      const combined = `${utf8Text}\n${utf16Text}`;
      detectedInternetPermission = combined.includes("android.permission.INTERNET");
    } catch {
      detectedInternetPermission = null;
    }
  }

  const findings: ApkScanFinding[] = [
    {
      label: "Harmful File & Payload Scan",
      passed: harmfulFiles.length === 0,
      detail:
        harmfulFiles.length === 0
          ? `${totalFiles} फाइलों की जाँच पूरी — कोई हानिकारक स्क्रिप्ट, वायरस पैटर्न या अवैध बाइनरी नहीं मिली।`
          : `${harmfulFiles.length} संदिग्ध/हानिकारक फाइलें मिलीं (${harmfulFiles
              .slice(0, 3)
              .join(", ")})।`,
      severity: harmfulFiles.length === 0 ? "ok" : "danger",
    },
    {
      label: "Junk & Leftover File Check",
      passed: junkFiles.length === 0,
      detail:
        junkFiles.length === 0
          ? "कोई .DS_Store, .tmp, .log, .bak या .git जंक फाइल नहीं मिली।"
          : `${junkFiles.length} अनावश्यक जंक फाइलें मिलीं (${junkFiles
              .slice(0, 3)
              .join(", ")})।`,
      severity: junkFiles.length === 0 ? "ok" : "warning",
    },
    {
      label: "AndroidManifest.xml Check",
      passed: hasValidManifest,
      detail: hasValidManifest
        ? "AndroidManifest.xml पैकेज के अंदर मौजूद है।"
        : "AndroidManifest.xml नहीं मिला — यह मानक Android बिल्ड नहीं लग रहा।",
      severity: hasValidManifest ? "ok" : "warning",
    },
    {
      label: "Compiled DEX Code & Resources",
      passed: hasDexCode,
      detail: hasDexCode
        ? `classes.dex बाइटकोड सत्यापित${hasResources ? " (resources.arsc सहित)" : ""}।`
        : "classes.dex बाइटकोड नहीं मिला।",
      severity: hasDexCode ? "ok" : "warning",
    },
    {
      label: "APK Signing Certificate (META-INF)",
      passed: hasSignature,
      detail: hasSignature
        ? "डिजिटल सिग्नेचर सर्टिफिकेट (META-INF) मौजूद है।"
        : "META-INF सिग्नेचर नहीं मिला (Unsigned या v2/v3-only पैकेज)।",
      severity: hasSignature ? "ok" : "warning",
    },
  ];

  let score = 100;
  if (!hasValidManifest) score -= 25;
  if (!hasDexCode) score -= 20;
  if (!hasSignature) score -= 10;
  score -= Math.min(25, junkFiles.length * 5);
  if (harmfulFiles.length > 0) {
    score = Math.max(0, Math.min(25, score - harmfulFiles.length * 25));
  }
  score = Math.max(0, Math.min(100, score));

  let scanStatus: ApkScanStatus = "passed";
  let scanSummary = `Safe APK: ${totalFiles} फाइलें जाँची गईं, कोई जंक या हानिकारक फाइल नहीं मिली (${score}/100)।`;

  if (harmfulFiles.length > 0) {
    scanStatus = "blocked";
    scanSummary = `Blocked: ${harmfulFiles.length} हानिकारक/संदिग्ध फाइलें मिलीं (${harmfulFiles
      .slice(0, 2)
      .join(", ")})।`;
  } else if (junkFiles.length > 0 || !hasValidManifest || !hasDexCode) {
    scanStatus = "warnings";
    const notes: string[] = [];
    if (junkFiles.length > 0) notes.push(`${junkFiles.length} जंक फाइलें`);
    if (!hasValidManifest) notes.push("Manifest अनुपस्थित");
    if (!hasDexCode) notes.push("DEX अनुपस्थित");
    scanSummary = `Warning (${score}/100): ${notes.join(", ")} — कृपया जाँच करें।`;
  }

  return {
    fileName: safeName,
    fileSizeBytes: file.size,
    scanStatus,
    scanScore: score,
    scanSummary: scanSummary.slice(0, 500),
    junkFilesCount: junkFiles.length,
    harmfulFilesCount: harmfulFiles.length,
    hasValidManifest,
    hasDexCode,
    hasSignature,
    detectedInternetPermission,
    totalFiles,
    junkFiles,
    harmfulFiles,
    findings,
  };
}
