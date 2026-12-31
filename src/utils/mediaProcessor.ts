import { VALIDATION_LIMITS } from "../types/store";

const SAFE_RASTER_DATA_URI_RE =
  /^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/;

export function isSafeHttpUrl(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed || /\s/.test(trimmed)) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

export function isSafeImageRef(value: string, maxLen: number): boolean {
  const trimmed = value.trim();
  if (trimmed.length < 8 || trimmed.length > maxLen) return false;
  if (SAFE_RASTER_DATA_URI_RE.test(trimmed)) return true;
  return isSafeHttpUrl(trimmed);
}

const SERVER_APK_PATH_RE =
  /^\/api\/apks\/[a-zA-Z0-9-]{8,64}\/[a-zA-Z0-9._-]{1,140}\.apk$/i;

export function isSafePublicHttpsUrl(value: string, maxLen = 1000): boolean {
  const trimmed = value.trim();
  if (trimmed.length < 12 || trimmed.length > maxLen || /\s/.test(trimmed)) {
    return false;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:") return false;
    const host = parsed.hostname.toLowerCase();
    if (
      host === "localhost" ||
      host === "127.0.0.1" ||
      host === "::1" ||
      host.startsWith("10.") ||
      host.startsWith("192.168.") ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(host)
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export function isSafeExternalApkUrl(value: string): boolean {
  return isSafePublicHttpsUrl(value, 1000);
}

export function isRealApkDownloadUrl(
  apkUrl: string | null | undefined
): boolean {
  if (!apkUrl || typeof apkUrl !== "string") return false;
  const trimmed = apkUrl.trim();
  if (!trimmed) return false;
  if (SERVER_APK_PATH_RE.test(trimmed)) return true;
  return isSafeExternalApkUrl(trimmed);
}

function readImageElement(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("इमेज फ़ाइल लोड नहीं हो सकी।"));
    };
    img.src = objectUrl;
  });
}

function validateRasterImageFile(file: File): void {
  if (!file.type.startsWith("image/") || file.type === "image/svg+xml") {
    throw new Error("केवल PNG, JPG या WebP इमेज फ़ाइल चुनें (SVG अनुमत नहीं है)।");
  }
  if (file.size > 12 * 1024 * 1024) {
    throw new Error("इमेज का आकार 12 MB से कम होना चाहिए।");
  }
}

function encodeCanvasWithinLimit(
  canvas: HTMLCanvasElement,
  maxChars: number
): string {
  const qualities = [0.86, 0.72, 0.56, 0.4];
  for (const mime of ["image/webp", "image/jpeg"] as const) {
    for (const q of qualities) {
      const dataUrl = canvas.toDataURL(mime, q);
      if (dataUrl.length <= maxChars && SAFE_RASTER_DATA_URI_RE.test(dataUrl)) {
        return dataUrl;
      }
    }
  }
  throw new Error("इमेज संपीड़न के बाद भी बहुत बड़ी है। कृपया छोटी इमेज या URL चुनें।");
}

export async function compressAppIconFile(file: File): Promise<string> {
  validateRasterImageFile(file);
  const img = await readImageElement(file);

  const targetSize = 192;
  const canvas = document.createElement("canvas");
  canvas.width = targetSize;
  canvas.height = targetSize;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas इमेज प्रोसेसिंग उपलब्ध नहीं है।");

  // Center-crop square icon cleanly
  const minSide = Math.min(img.naturalWidth || targetSize, img.naturalHeight || targetSize);
  const sx = Math.max(0, ((img.naturalWidth || minSide) - minSide) / 2);
  const sy = Math.max(0, ((img.naturalHeight || minSide) - minSide) / 2);
  ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, targetSize, targetSize);

  return encodeCanvasWithinLimit(canvas, VALIDATION_LIMITS.ICON_MAX_LENGTH - 500);
}

export async function compressScreenshotFile(file: File): Promise<string> {
  validateRasterImageFile(file);
  const img = await readImageElement(file);

  const maxDim = 720;
  const srcW = img.naturalWidth || maxDim;
  const srcH = img.naturalHeight || maxDim;
  const scale = Math.min(1, maxDim / Math.max(srcW, srcH));
  const targetW = Math.max(1, Math.round(srcW * scale));
  const targetH = Math.max(1, Math.round(srcH * scale));

  const canvas = document.createElement("canvas");
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas इमेज प्रोसेसिंग उपलब्ध नहीं है।");

  ctx.drawImage(img, 0, 0, targetW, targetH);
  return encodeCanvasWithinLimit(
    canvas,
    VALIDATION_LIMITS.SCREENSHOT_MAX_LENGTH - 2000
  );
}
