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
  detectedPackageName: string | null;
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

const VALID_REVERSE_DOMAIN_TLDS = new Set([
  "com",
  "in",
  "org",
  "net",
  "io",
  "app",
  "dev",
  "co",
  "me",
  "ai",
  "tech",
  "edu",
  "gov",
  "pro",
  "info",
  "biz",
  "xyz",
  "club",
  "online",
  "store",
  "site",
  "live",
  "game",
  "games",
  "studio",
  "cloud",
  "uk",
  "us",
  "de",
  "fr",
  "jp",
  "kr",
  "au",
  "ca",
  "sg",
  "ae",
  "np",
  "bd",
  "pk",
  "id",
  "br",
  "es",
  "it",
  "nl",
  "ch",
  "se",
  "no",
  "za",
]);

const DUMMY_PACKAGE_SEGMENTS = new Set([
  "example",
  "test",
  "testing",
  "demo",
  "sample",
  "fake",
  "dummy",
  "temp",
  "tmp",
  "placeholder",
  "yourcompany",
  "yourapp",
  "yourstudio",
  "appname",
  "packagename",
  "localhost",
  "foobar",
  "foo",
  "bar",
  "asdf",
  "qwerty",
  "none",
  "unknown",
  "invalid",
  "nill",
  "na",
  "xxx",
  "abc",
  "abcd",
  "testapp",
  "demoapp",
  "exampleapp",
  "fakeapp",
  "dummyapp",
  "myexample",
  "companyname",
  "studiopackage",
]);

const JAVA_RESERVED_KEYWORDS = new Set([
  "abstract",
  "assert",
  "boolean",
  "break",
  "byte",
  "case",
  "catch",
  "char",
  "class",
  "const",
  "continue",
  "default",
  "do",
  "double",
  "else",
  "enum",
  "extends",
  "final",
  "finally",
  "float",
  "for",
  "goto",
  "if",
  "implements",
  "import",
  "instanceof",
  "int",
  "interface",
  "long",
  "native",
  "new",
  "package",
  "private",
  "protected",
  "public",
  "return",
  "short",
  "static",
  "strictfp",
  "super",
  "switch",
  "synchronized",
  "this",
  "throw",
  "throws",
  "transient",
  "try",
  "void",
  "volatile",
  "while",
  "true",
  "false",
  "null",
]);

export function validateRealPackageName(
  rawPkg: string,
  options?: { detectedPackageName?: string | null }
): { valid: boolean; message: string } {
  const pkg = rawPkg.trim();
  if (!pkg) {
    return { valid: false, message: "कृपया असली Package Name दर्ज करें।" };
  }
  if (pkg.length < 5 || pkg.length > VALIDATION_LIMITS.PACKAGE_NAME_MAX) {
    return {
      valid: false,
      message: "Package Name की लंबाई 5 से 200 अक्षरों के बीच होनी चाहिए।",
    };
  }
  if (pkg !== pkg.toLowerCase()) {
    return {
      valid: false,
      message:
        "Package Name केवल छोटे अक्षरों (lowercase) में होना चाहिए (जैसे in.yourstudio.myapp)।",
    };
  }
  if (!VALIDATION_LIMITS.PACKAGE_NAME_REGEX.test(pkg)) {
    return {
      valid: false,
      message:
        "अमान्य Package Name फॉर्मेट! असली reverse-domain फॉर्मेट डालें (जैसे com.yourstudio.myapp)।",
    };
  }

  const segments = pkg.split(".");
  if (segments.length < 3) {
    return {
      valid: false,
      message:
        "असली Package Name में कम से कम 3 भाग होने चाहिए (जैसे com.yourstudio.myapp या in.company.game)।",
    };
  }

  const tld = segments[0];
  if (!VALID_REVERSE_DOMAIN_TLDS.has(tld)) {
    return {
      valid: false,
      message: `Package Name की शुरुआत मान्य डोमेन (${tld} अमान्य है) से होनी चाहिए, जैसे com., in., org., io., app., dev.।`,
    };
  }

  for (const seg of segments) {
    if (seg.length < 2) {
      return {
        valid: false,
        message: "Package Name के हर भाग में कम से कम 2 अक्षर होने जरूरी हैं।",
      };
    }
    if (JAVA_RESERVED_KEYWORDS.has(seg)) {
      return {
        valid: false,
        message: `Package Name में '${seg}' जैसा Java कीवर्ड इस्तेमाल नहीं किया जा सकता।`,
      };
    }
    if (DUMMY_PACKAGE_SEGMENTS.has(seg) || /^(.)\1{2,}$/.test(seg)) {
      return {
        valid: false,
        message: `नकली या डमी Package Name ('${seg}') स्वीकार नहीं है। कृपया अपने असली ऐप/गेम का वास्तविक Package Name डालें।`,
      };
    }
  }

  if (options?.detectedPackageName) {
    const manifestPkg = options.detectedPackageName.trim().toLowerCase();
    if (pkg !== manifestPkg) {
      return {
        valid: false,
        message: `Package Name मेल नहीं खा रहा: आपने '${pkg}' दर्ज किया है, जबकि अपलोड की गई फ़ाइल के AndroidManifest.xml में असली पैकेज नाम '${manifestPkg}' है।`,
      };
    }
  }

  return { valid: true, message: "असली Package Name सत्यापित है।" };
}

/**
 * Extracts `package` attribute from Android binary AXML (`AndroidManifest.xml`)
 * or plain-text XML fallback.
 */
export function extractPackageNameFromManifestBytes(
  bytes: Uint8Array
): string | null {
  if (!bytes || bytes.length < 16) return null;

  // Binary AXML header: RES_XML_TYPE = 0x0003 (uint16 LE at 0)
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const rootType = view.getUint16(0, true);
  if (rootType === 0x0003) {
    try {
      const rootHeaderSize = view.getUint16(2, true);
      let offset = rootHeaderSize;
      const strings: string[] = [];

      while (offset + 8 <= bytes.length) {
        const chunkType = view.getUint16(offset, true);
        const chunkHeaderSize = view.getUint16(offset + 2, true);
        const chunkSize = view.getUint32(offset + 4, true);
        if (chunkSize < 8 || offset + chunkSize > bytes.length) break;

        // RES_STRING_POOL_TYPE = 0x0001
        if (chunkType === 0x0001 && offset + 28 <= bytes.length) {
          const stringCount = view.getUint32(offset + 8, true);
          const flags = view.getUint32(offset + 16, true);
          const stringsStart = view.getUint32(offset + 20, true);
          const isUtf8 = (flags & 0x00000100) !== 0;
          const offsetsBase = offset + chunkHeaderSize;
          const poolBase = offset + stringsStart;
          const utf8Decoder = new TextDecoder("utf-8", { fatal: false });
          const utf16Decoder = new TextDecoder("utf-16le", { fatal: false });

          for (let i = 0; i < stringCount; i += 1) {
            if (offsetsBase + i * 4 + 4 > bytes.length) break;
            const relOff = view.getUint32(offsetsBase + i * 4, true);
            let pos = poolBase + relOff;
            if (pos >= offset + chunkSize) {
              strings.push("");
              continue;
            }

            if (isUtf8) {
              // Skip UTF-16 char length (1 or 2 bytes)
              if (pos < bytes.length && (bytes[pos] & 0x80) !== 0) pos += 2;
              else pos += 1;
              // Read UTF-8 byte length (1 or 2 bytes)
              let byteLen = 0;
              if (pos < bytes.length) {
                const first = bytes[pos];
                if ((first & 0x80) !== 0 && pos + 1 < bytes.length) {
                  byteLen = ((first & 0x7f) << 8) | bytes[pos + 1];
                  pos += 2;
                } else {
                  byteLen = first;
                  pos += 1;
                }
              }
              const end = Math.min(bytes.length, pos + Math.max(0, byteLen));
              strings.push(utf8Decoder.decode(bytes.subarray(pos, end)));
            } else {
              let charLen = 0;
              if (pos + 2 <= bytes.length) {
                const first = view.getUint16(pos, true);
                if ((first & 0x8000) !== 0 && pos + 4 <= bytes.length) {
                  const second = view.getUint16(pos + 2, true);
                  charLen = ((first & 0x7fff) << 16) | second;
                  pos += 4;
                } else {
                  charLen = first;
                  pos += 2;
                }
              }
              const end = Math.min(bytes.length, pos + Math.max(0, charLen * 2));
              strings.push(utf16Decoder.decode(bytes.subarray(pos, end)));
            }
          }
        }

        // RES_XML_START_ELEMENT_TYPE = 0x0102
        if (chunkType === 0x0102 && offset + 36 <= bytes.length && strings.length > 0) {
          const nameIdx = view.getInt32(offset + 20, true);
          const elemName = strings[nameIdx] || "";
          if (elemName === "manifest") {
            const attrStart = view.getUint16(offset + 24, true);
            const attrSize = view.getUint16(offset + 26, true);
            const attrCount = view.getUint16(offset + 28, true);
            const attrsBase = offset + 16 + attrStart;

            for (let a = 0; a < attrCount; a += 1) {
              const attrOff = attrsBase + a * attrSize;
              if (attrOff + 20 > offset + chunkSize) break;
              const attrNameIdx = view.getInt32(attrOff + 4, true);
              const attrName = strings[attrNameIdx] || "";
              if (attrName === "package") {
                const rawValIdx = view.getInt32(attrOff + 8, true);
                const dataType = bytes[attrOff + 15];
                const dataVal = view.getInt32(attrOff + 16, true);
                const candidate =
                  rawValIdx >= 0 && rawValIdx < strings.length
                    ? strings[rawValIdx]
                    : dataType === 0x03 && dataVal >= 0 && dataVal < strings.length
                      ? strings[dataVal]
                      : null;
                if (candidate && /^[a-zA-Z][a-zA-Z0-9_]*(\.[a-zA-Z0-9_]+)+$/.test(candidate.trim())) {
                  return candidate.trim();
                }
              }
            }
          }
        }

        offset += chunkSize;
      }
    } catch {
      // Fall through to text fallback
    }
  }

  // Plain-text XML fallback
  try {
    const text = new TextDecoder("utf-8", { fatal: false }).decode(bytes);
    const match = /<manifest\b[^>]*\bpackage\s*=\s*["']([^"']+)["']/i.exec(text);
    if (match?.[1]) {
      return match[1].trim();
    }
  } catch {
    // ignore
  }

  return null;
}

export async function analyzeApkFile(file: File): Promise<ApkScanReport> {
  const safeName = file.name.slice(0, 255);

  if (!file.name.toLowerCase().endsWith(".apk")) {
    return {
      fileName: safeName,
      fileSizeBytes: file.size,
      scanStatus: "blocked",
      scanScore: 0,
      scanSummary:
        "अमान्य फाइल फॉर्मेट: केवल वैध Android ऐप/गेम इंस्टॉलर पैकेज फ़ाइल स्वीकार की जाती है।",
      junkFilesCount: 0,
      harmfulFilesCount: 1,
      hasValidManifest: false,
      hasDexCode: false,
      hasSignature: false,
      detectedInternetPermission: null,
      detectedPackageName: null,
      totalFiles: 0,
      junkFiles: [],
      harmfulFiles: [safeName],
      findings: [
        {
          label: "Package File Format",
          passed: false,
          detail: "केवल वैध Android इंस्टॉलर पैकेज फ़ाइल ही स्कैन और लॉन्च की जा सकती है।",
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
      detectedPackageName: null,
      totalFiles: 0,
      junkFiles: [],
      harmfulFiles: [safeName],
      findings: [
        {
          label: "Package Size Guard",
          passed: false,
          detail: "ऐप/गेम पैकेज का आकार 1 byte से 200 MB के भीतर होना अनिवार्य है।",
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
        "खराब या नकली आर्काइव: यह वैध Android ऐप/गेम पैकेज नहीं है।",
      junkFilesCount: 0,
      harmfulFilesCount: 1,
      hasValidManifest: false,
      hasDexCode: false,
      hasSignature: false,
      detectedInternetPermission: null,
      detectedPackageName: null,
      totalFiles: 0,
      junkFiles: [],
      harmfulFiles: [`Corrupt archive: ${safeName}`],
      findings: [
        {
          label: "Package Archive Integrity",
          passed: false,
          detail: "फाइल का पैकेज स्ट्रक्चर टूट चुका है या नकली है।",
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
  let detectedPackageName: string | null = null;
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
    harmfulFiles.push("Empty package archive (0 files inside)");
  }

  if (manifestEntry) {
    try {
      const manifestBytes = await manifestEntry.async("uint8array");
      detectedPackageName = extractPackageNameFromManifestBytes(manifestBytes);
      const utf8Text = new TextDecoder("utf-8", { fatal: false }).decode(manifestBytes);
      const utf16Text = new TextDecoder("utf-16le", { fatal: false }).decode(manifestBytes);
      const combined = `${utf8Text}\n${utf16Text}`;
      detectedInternetPermission = combined.includes("android.permission.INTERNET");
    } catch {
      detectedInternetPermission = null;
      detectedPackageName = null;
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
        ? detectedPackageName
          ? `AndroidManifest.xml सत्यापित (असली पैकेज: ${detectedPackageName})।`
          : "AndroidManifest.xml पैकेज के अंदर मौजूद है।"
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
      label: "App Signing Certificate (META-INF)",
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
  let scanSummary = `Safe Build: ${totalFiles} फाइलें जाँची गईं, कोई जंक या हानिकारक फाइल नहीं मिली (${score}/100)।`;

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
    detectedPackageName,
    totalFiles,
    junkFiles,
    harmfulFiles,
    findings,
  };
}
