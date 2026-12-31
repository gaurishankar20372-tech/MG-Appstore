import express, { type Request, type Response } from "express";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import nodemailer, { type Transporter } from "nodemailer";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 3000);
const MAX_APK_BYTES = 200 * 1024 * 1024; // 200 MB
const APK_STORAGE_DIR = path.resolve(
  process.env.APK_STORAGE_DIR || path.join(__dirname, "uploads", "apks")
);
fs.mkdirSync(APK_STORAGE_DIR, { recursive: true });

const ADMIN_EMAILS = new Set([
  "gaurishankar20372@gmail.com",
  "mgappstore989@gmail.com",
]);

interface FirebaseConfigFile {
  apiKey?: string;
  projectId?: string;
  firestoreDatabaseId?: string;
}

const devNotifyCooldowns = new Map<string, number>();
const welcomeNotifyCooldowns = new Map<string, number>();
const apkUploadBuckets = new Map<string, { count: number; resetAt: number }>();

function loadFirebaseConfig(): FirebaseConfigFile {
  try {
    const raw = fs.readFileSync(
      path.resolve(__dirname, "firebase-applet-config.json"),
      "utf-8"
    );
    return JSON.parse(raw) as FirebaseConfigFile;
  } catch {
    return {};
  }
}

function loadFirebaseApiKey(): string {
  return loadFirebaseConfig().apiKey || "";
}

async function isAdminAccount(
  caller: {
    email: string;
    emailVerified: boolean;
    localId: string;
  },
  idToken: string
): Promise<boolean> {
  if (!caller.emailVerified) {
    return false;
  }
  if (ADMIN_EMAILS.has(caller.email)) {
    return true;
  }
  const config = loadFirebaseConfig();
  if (!config.projectId || !config.firestoreDatabaseId) {
    return false;
  }
  try {
    const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
      config.projectId
    )}/databases/${encodeURIComponent(
      config.firestoreDatabaseId
    )}/documents/admins/${encodeURIComponent(caller.localId)}`;
    const response = await fetch(url, {
      headers: { Authorization: `Bearer ${idToken}` },
      signal: AbortSignal.timeout(8000),
    });
    return response.ok;
  } catch {
    return false;
  }
}

async function isDeveloperOrAdminAccount(
  caller: {
    email: string;
    emailVerified: boolean;
    localId: string;
    signInProvider: string;
  },
  idToken: string
): Promise<boolean> {
  if (await isAdminAccount(caller, idToken)) {
    return true;
  }
  if (!caller.emailVerified && caller.signInProvider !== "password") {
    return false;
  }
  const config = loadFirebaseConfig();
  if (!config.projectId || !config.firestoreDatabaseId) {
    return false;
  }

  try {
    const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
      config.projectId
    )}/databases/${encodeURIComponent(
      config.firestoreDatabaseId
    )}/documents/users/${encodeURIComponent(caller.localId)}`;
    const response = await fetch(url, {
      headers: { Authorization: `Bearer ${idToken}` },
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) return false;
    const data = (await response.json()) as {
      fields?: { role?: { stringValue?: string } };
    };
    const role = data.fields?.role?.stringValue || "user";
    return role === "developer" || role === "admin";
  } catch {
    return false;
  }
}

async function isAppOwnerInFirestore(
  appId: string,
  apkId: string,
  callerUid: string,
  idToken: string
): Promise<boolean> {
  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(appId)) {
    return false;
  }
  const config = loadFirebaseConfig();
  if (!config.projectId || !config.firestoreDatabaseId) {
    return false;
  }
  try {
    const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
      config.projectId
    )}/databases/${encodeURIComponent(
      config.firestoreDatabaseId
    )}/documents/apps/${encodeURIComponent(appId)}`;
    const response = await fetch(url, {
      headers: { Authorization: `Bearer ${idToken}` },
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) return false;
    const data = (await response.json()) as {
      fields?: {
        developerId?: { stringValue?: string };
        apkUrl?: { stringValue?: string };
      };
    };
    const owner = data.fields?.developerId?.stringValue || "";
    const apkUrl = data.fields?.apkUrl?.stringValue || "";
    return owner === callerUid && apkUrl.startsWith(`/api/apks/${apkId}/`);
  } catch {
    return false;
  }
}

interface VerifiedDeveloperRequestRecord {
  status: string;
  email: string;
  applicantName: string;
  studioName: string;
  country: string;
  developerCode: string;
}

async function getDeveloperRequestInFirestore(
  uid: string,
  idToken: string
): Promise<VerifiedDeveloperRequestRecord | null> {
  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(uid)) {
    return null;
  }
  const config = loadFirebaseConfig();
  if (!config.projectId || !config.firestoreDatabaseId) {
    return null;
  }
  try {
    const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
      config.projectId
    )}/databases/${encodeURIComponent(
      config.firestoreDatabaseId
    )}/documents/developer_requests/${encodeURIComponent(uid)}`;
    const response = await fetch(url, {
      headers: { Authorization: `Bearer ${idToken}` },
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) return null;
    const data = (await response.json()) as {
      fields?: {
        status?: { stringValue?: string };
        email?: { stringValue?: string };
        applicantName?: { stringValue?: string };
        studioName?: { stringValue?: string };
        country?: { stringValue?: string };
        developerCode?: { stringValue?: string };
      };
    };
    const f = data.fields;
    if (!f) return null;
    return {
      status: f.status?.stringValue || "",
      email: (f.email?.stringValue || "").trim().toLowerCase(),
      applicantName: (f.applicantName?.stringValue || "").trim(),
      studioName: (f.studioName?.stringValue || "").trim(),
      country: (f.country?.stringValue || "").trim(),
      developerCode: (f.developerCode?.stringValue || "").trim(),
    };
  } catch {
    return null;
  }
}

function sanitizeApkFileName(rawHeader: unknown): string | null {
  let decoded = String(rawHeader ?? "").trim();
  try {
    decoded = decodeURIComponent(decoded);
  } catch {
    // keep raw if malformed percent-encoding
  }
  const base = path.basename(decoded).trim();
  if (!base.toLowerCase().endsWith(".apk")) {
    return null;
  }
  const cleaned = base
    .replace(/[^a-zA-Z0-9._-]+/g, "_")
    .replace(/^[._-]+/, "")
    .slice(0, 120);
  const stem = cleaned.replace(/\.apk$/i, "").replace(/[._-]+$/, "") || "app";
  const finalName = `${stem}.apk`;
  return /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,120}\.apk$/.test(finalName)
    ? finalName
    : "app-release.apk";
}



function stripHeaderChars(value: unknown, maxLen: number): string {
  return String(value ?? "")
    .replace(/[\r\n]+/g, " ")
    .trim()
    .slice(0, maxLen);
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function isValidEmailFormat(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 180;
}

let lastSmtpError: { authError: boolean; message: string } | null = null;

function createSmtpTransporter(): {
  transporter: Transporter;
  smtpUser: string;
  smtpFrom: string;
} | null {
  const smtpUser = (process.env.SMTP_USER || "").trim();
  const rawPass = (process.env.SMTP_PASS || "").trim();
  const smtpPass = /^[a-z]{4}(?:[\s-]+[a-z]{4}){3}$/i.test(rawPass)
    ? rawPass.replace(/[\s-]+/g, "")
    : rawPass;

  if (!smtpUser || !smtpPass) return null;

  const smtpHost = (process.env.SMTP_HOST || "smtp.gmail.com").trim();
  const smtpPort = Number(process.env.SMTP_PORT || 465);
  const smtpFrom = (
    process.env.SMTP_FROM || `"MG Shankar AppStore" <${smtpUser}>`
  ).trim();

  const transporter = nodemailer.createTransport({
    host: smtpHost,
    port: smtpPort,
    secure: smtpPort === 465,
    auth: {
      user: smtpUser,
      pass: smtpPass,
    },
  });

  return { transporter, smtpUser, smtpFrom };
}

function isSmtpAuthError(error: unknown): boolean {
  if (typeof error !== "object" || error === null) return false;
  const errObj = error as {
    code?: unknown;
    responseCode?: unknown;
    message?: unknown;
    response?: unknown;
  };
  const code = String(errObj.code || "");
  const responseCode = Number(errObj.responseCode || 0);
  const text = `${String(errObj.message || "")} ${String(errObj.response || "")}`;
  return (
    code === "EAUTH" ||
    responseCode === 535 ||
    /535[- ]5\.7\.8|Username and Password not accepted|Invalid login/i.test(text)
  );
}

function extractSmtpErrorMessage(error: unknown, fallback: string): string {
  return isSmtpAuthError(error)
    ? "Gmail ने लॉगिन अस्वीकार किया (535-5.7.8): Google खाते का सामान्य पासवर्ड काम नहीं करता — कृपया AI Studio Secrets में SMTP_PASS की जगह 16-अक्षरों का Google App Password डालें।"
    : fallback;
}

async function verifyFirebaseIdToken(
  idToken: string
): Promise<{
  email: string;
  emailVerified: boolean;
  localId: string;
  signInProvider: string;
} | null> {
  const apiKey = loadFirebaseApiKey();
  if (!apiKey || !idToken) return null;

  const response = await fetch(
    `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(
      apiKey
    )}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ idToken }),
      signal: AbortSignal.timeout(8000),
    }
  );

  if (!response.ok) return null;
  const data = (await response.json()) as {
    users?: Array<{
      localId?: string;
      email?: string;
      emailVerified?: boolean;
      providerUserInfo?: Array<{ providerId?: string }>;
    }>;
  };
  const account = data.users?.[0];
  if (!account?.email || !account?.localId) return null;
  const providers = account.providerUserInfo?.map((p) => p.providerId || "") || [];
  const signInProvider = providers.includes("google.com")
    ? "google.com"
    : providers[0] || "password";
  return {
    localId: account.localId,
    email: account.email.trim().toLowerCase(),
    emailVerified: Boolean(account.emailVerified),
    signInProvider,
  };
}

const translationCache = new Map<string, string>();
const translateIpBuckets = new Map<string, { count: number; resetAt: number }>();

function cacheTranslation(cacheKey: string, translated: string) {
  if (translationCache.size >= 15_000) {
    const oldest = translationCache.keys().next().value;
    if (oldest) translationCache.delete(oldest);
  }
  translationCache.set(cacheKey, translated);
}

async function fetchMyMemoryTranslation(
  text: string,
  sourceLang: string,
  targetLang: string
): Promise<string | null> {
  const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(
    text
  )}&langpair=${encodeURIComponent(`${sourceLang}|${targetLang}`)}&de=${encodeURIComponent(
    "mgappstore989@gmail.com"
  )}`;
  const response = await fetch(url, { signal: AbortSignal.timeout(8000) });
  if (!response.ok) return null;
  const data = (await response.json()) as {
    responseStatus?: number;
    responseData?: { translatedText?: string };
  };
  if (data.responseStatus !== 200) return null;
  const translated = data.responseData?.translatedText;
  return typeof translated === "string" && translated.trim() ? translated : null;
}

async function startServer() {
  const app = express();
  app.disable("x-powered-by");
  app.set("trust proxy", 1);
  app.use((_req: Request, res: Response, next) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
    res.setHeader(
      "Permissions-Policy",
      "camera=(), microphone=(), geolocation=()"
    );
    res.setHeader("X-DNS-Prefetch-Control", "off");
    next();
  });
  app.use(express.json({ limit: "48kb" }));

  app.get("/api/health", (_req: Request, res: Response) => {
    const configured = Boolean(process.env.SMTP_USER && process.env.SMTP_PASS);
    res.json({
      ok: true,
      smtpConfigured: configured,
      smtpAuthError: lastSmtpError?.authError ? lastSmtpError.message : null,
    });
  });

  app.post("/api/notify-welcome", async (req: Request, res: Response) => {
    try {
      const authHeader = req.headers.authorization || "";
      const token = authHeader.startsWith("Bearer ")
        ? authHeader.slice(7).trim()
        : "";
      const caller = await verifyFirebaseIdToken(token);
      if (!caller) {
        res.status(401).json({ sent: false, message: "Authentication required." });
        return;
      }

      const now = Date.now();
      const lastWelcome = welcomeNotifyCooldowns.get(caller.localId) || 0;
      if (now - lastWelcome < 60_000) {
        res.json({
          sent: false,
          configured: Boolean(process.env.SMTP_USER && process.env.SMTP_PASS),
          message: "Welcome notification recently processed.",
        });
        return;
      }
      if (welcomeNotifyCooldowns.size > 500) {
        for (const [k, t] of welcomeNotifyCooldowns.entries()) {
          if (now - t > 120_000) welcomeNotifyCooldowns.delete(k);
        }
      }
      welcomeNotifyCooldowns.set(caller.localId, now);

      const mail = createSmtpTransporter();
      if (!mail) {
        res.json({
          sent: false,
          configured: false,
          message: "SMTP configured नहीं है।",
        });
        return;
      }

      const userName = stripHeaderChars(req.body?.name, 120) || "User";
      const safeName = escapeHtml(userName);
      const safeEmail = escapeHtml(caller.email);

      await mail.transporter.sendMail({
        from: mail.smtpFrom,
        replyTo: mail.smtpUser,
        to: caller.email,
        subject: "MG AppStore में आपका स्वागत है! आपका अकाउंट बन चुका है",
        text: `नमस्ते ${userName},\n\nMG AppStore (MG Shankar Tech) में आपका हार्दिक स्वागत है! आपका साइन-अप सफलतापूर्वक पूरा हो चुका है।\n\nपंजीकृत ईमेल: ${caller.email}\nअकाउंट भूमिका: Store Member (User)\n\nअब आप MG AppStore से कोई भी Android ऐप डाउनलोड कर सकते हैं, और चाहें तो Developer सेक्शन में जाकर अपना डेवलपर अकाउंट भी बना सकते हैं।\n\nधन्यवाद,\nMG AppStore · MG Shankar Tech`,
        html: `<div style="font-family:sans-serif;padding:20px;color:#0f172a;max-width:560px">
          <h2 style="color:#059669;margin-bottom:8px">MG AppStore में आपका स्वागत है!</h2>
          <p>नमस्ते <strong>${safeName}</strong>,</p>
          <p>आपका <strong>MG AppStore</strong> अकाउंट सफलतापूर्वक साइन-अप हो चुका है।</p>
          <div style="background:#f1f5f9;padding:14px;border-radius:10px;margin:16px 0">
            <p style="margin:4px 0"><strong>Email:</strong> ${safeEmail}</p>
            <p style="margin:4px 0"><strong>Status:</strong> Active Store Member</p>
          </div>
          <p>अब आप स्टोर के सभी Android ऐप्स डाउनलोड कर सकते हैं—और यदि आप अपने खुद के ऐप्स लॉन्च करना चाहें, तो Developer Studio में जाकर तुरंत अपना डेवलपर अकाउंट बना सकते हैं।</p>
          <p style="margin-top:16px;color:#475569;font-size:13px">धन्यवाद,<br/>MG Shankar · MG AppStore</p>
        </div>`,
      });

      lastSmtpError = null;
      res.json({
        sent: true,
        configured: true,
        message: `${caller.email} पर वेलकम ईमेल भेजा गया।`,
      });
    } catch (error) {
      const authError = isSmtpAuthError(error);
      const userMessage = extractSmtpErrorMessage(
        error,
        "वेलकम ईमेल भेजने में समस्या आई।"
      );
      if (authError) {
        lastSmtpError = { authError: true, message: userMessage };
      }
      console.warn(
        "[SMTP] Welcome email skipped:",
        error instanceof Error ? error.message : String(error)
      );
      res.json({
        sent: false,
        configured: true,
        authError,
        message: userMessage,
      });
    }
  });

  app.post("/api/notify-developer", async (req: Request, res: Response) => {
    try {
      const authHeader = req.headers.authorization || "";
      const token = authHeader.startsWith("Bearer ")
        ? authHeader.slice(7).trim()
        : "";
      const caller = await verifyFirebaseIdToken(token);
      if (!caller) {
        res.status(401).json({
          sent: false,
          configured: false,
          message: "Authentication required.",
        });
        return;
      }

      let recipientEmail = stripHeaderChars(
        req.body?.recipientEmail,
        180
      ).toLowerCase();
      let developerName = stripHeaderChars(req.body?.developerName, 120);
      let studioName = stripHeaderChars(req.body?.studioName, 120);
      let country = stripHeaderChars(req.body?.country, 80);
      let developerCode = stripHeaderChars(req.body?.developerCode, 32);
      const eventType =
        req.body?.eventType === "rejected" ? "rejected" : "approved";

      const isVerifiedAdmin = await isAdminAccount(caller, token);

      if (eventType === "rejected" && !isVerifiedAdmin) {
        res.status(403).json({
          sent: false,
          configured: false,
          message: "Admin permission required for rejection notice.",
        });
        return;
      }

      if (!isVerifiedAdmin) {
        const verifiedReq = await getDeveloperRequestInFirestore(
          caller.localId,
          token
        );
        if (!verifiedReq || verifiedReq.status !== "approved") {
          res.status(403).json({
            sent: false,
            configured: false,
            message: "Verified approved developer account required.",
          });
          return;
        }

        // Never trust arbitrary email targets from non-admin clients (prevents SMTP open-relay abuse)
        recipientEmail = stripHeaderChars(
          verifiedReq.email || caller.email,
          180
        ).toLowerCase();
        developerName = stripHeaderChars(
          verifiedReq.applicantName || developerName,
          120
        );
        studioName = stripHeaderChars(
          verifiedReq.studioName || developerName,
          120
        );
        country = stripHeaderChars(verifiedReq.country || country, 80);
        developerCode = stripHeaderChars(
          verifiedReq.developerCode || developerCode,
          32
        );

        const now = Date.now();
        const lastSent = devNotifyCooldowns.get(caller.localId) || 0;
        if (now - lastSent < 10_000) {
          res.json({
            sent: false,
            configured: true,
            message: "Developer ID सक्रिय है।",
          });
          return;
        }
        if (devNotifyCooldowns.size > 500) {
          for (const [k, t] of devNotifyCooldowns.entries()) {
            if (now - t > 60_000) devNotifyCooldowns.delete(k);
          }
        }
        devNotifyCooldowns.set(caller.localId, now);
      }

      if (
        !recipientEmail ||
        !isValidEmailFormat(recipientEmail) ||
        !developerName
      ) {
        res.status(400).json({
          sent: false,
          configured: false,
          message: "Invalid recipient email or developer name.",
        });
        return;
      }

      const mail = createSmtpTransporter();
      if (!mail) {
        res.json({
          sent: false,
          configured: false,
          message:
            "Gmail SMTP configured नहीं है; इन-ऐप Developer ID सक्रिय हो चुकी है।",
        });
        return;
      }

      const safeName = escapeHtml(developerName);
      const safeStudio = escapeHtml(studioName || developerName);
      const safeCountry = escapeHtml(country || "India");
      const safeCode = escapeHtml(developerCode || "MG-DEV");

      const subject =
        eventType === "rejected"
          ? "MG AppStore: आपके डेवलपर खाते की समीक्षा अपडेट"
          : `MG AppStore: आपका डेवलपर अकाउंट बन चुका है (${developerCode})`;

      const text =
        eventType === "rejected"
          ? `नमस्ते ${developerName},\n\nMG AppStore Admin द्वारा आपके डेवलपर खाते को अभी अस्वीकार/रोक दिया गया है। अधिक जानकारी के लिए ऐप के Developer सेक्शन में लॉग इन करें।\n\nMG AppStore (MG Shankar Tech)`
          : `नमस्ते ${developerName},\n\nबधाई हो! आपका MG AppStore डेवलपर अकाउंट बन चुका है और स्वतः स्वीकृत हो गया है।\n\nDeveloper ID: ${developerCode}\nStudio: ${studioName}\nCountry: ${country}\nEmail: ${recipientEmail}\n\nअब आप MG AppStore के Developer Studio में जाकर अपने Android ऐप्स और गेम्स अपलोड कर सकते हैं।\n\nधन्यवाद,\nMG AppStore · MG Shankar Tech`;

      const html =
        eventType === "rejected"
          ? `<div style="font-family:sans-serif;padding:20px;color:#0f172a"><h2>MG AppStore Developer Update</h2><p>नमस्ते <strong>${safeName}</strong>,</p><p>MG AppStore Admin द्वारा आपके डेवलपर खाते को अभी अस्वीकार किया गया है। अधिक जानकारी के लिए MG AppStore में Sign In करें।</p></div>`
          : `<div style="font-family:sans-serif;padding:20px;color:#0f172a;max-width:560px">
              <h2 style="color:#059669;margin-bottom:8px">MG AppStore: आपका डेवलपर अकाउंट बन चुका है!</h2>
              <p>नमस्ते <strong>${safeName}</strong>,</p>
              <p>बधाई हो! MG AppStore पर आपका डेवलपर रजिस्ट्रेशन सफल और स्वीकृत हो गया है।</p>
              <div style="background:#f1f5f9;padding:14px;border-radius:10px;margin:16px 0">
                <p style="margin:4px 0"><strong>Developer ID:</strong> <code>${safeCode}</code></p>
                <p style="margin:4px 0"><strong>Studio Name:</strong> ${safeStudio}</p>
                <p style="margin:4px 0"><strong>Country:</strong> ${safeCountry}</p>
              </div>
              <p>अब आप Developer Studio से अपने Android ऐप्स की सुरक्षा स्कैनिंग करके स्टोर पर लॉन्च कर सकते हैं।</p>
            </div>`;

      await mail.transporter.sendMail({
        from: mail.smtpFrom,
        replyTo: mail.smtpUser,
        to: recipientEmail,
        subject,
        text,
        html,
      });

      lastSmtpError = null;
      res.json({
        sent: true,
        configured: true,
        message: `${recipientEmail} पर Gmail संदेश भेज दिया गया है।`,
      });
    } catch (error) {
      const authError = isSmtpAuthError(error);
      const userMessage = extractSmtpErrorMessage(
        error,
        "ईमेल भेजने में समस्या आई, लेकिन आपका Developer Account सक्रिय है।"
      );
      if (authError) {
        lastSmtpError = { authError: true, message: userMessage };
      }
      console.warn(
        "[SMTP] Developer notification skipped:",
        error instanceof Error ? error.message : String(error)
      );
      res.json({
        sent: false,
        configured: true,
        authError,
        message: userMessage,
      });
    }
  });

  app.post("/api/translate", async (req: Request, res: Response) => {
    try {
      const clientIp = req.ip || "unknown";
      const now = Date.now();
      const bucket = translateIpBuckets.get(clientIp);
      if (!bucket || now > bucket.resetAt) {
        translateIpBuckets.set(clientIp, { count: 1, resetAt: now + 60_000 });
      } else {
        bucket.count += 1;
        if (bucket.count > 120) {
          res.status(429).json({ translations: {} });
          return;
        }
      }
      if (translateIpBuckets.size > 1000) {
        for (const [k, b] of translateIpBuckets.entries()) {
          if (now > b.resetAt) translateIpBuckets.delete(k);
        }
      }

      const rawTarget = String(req.body?.targetLang || "").trim();
      if (!/^[a-zA-Z]{2,3}(-[a-zA-Z0-9]{2,8})*$/.test(rawTarget)) {
        res.status(400).json({ error: "Invalid target language code." });
        return;
      }

      const rawItems = Array.isArray(req.body?.items) ? req.body.items : [];
      const items = rawItems
        .slice(0, 40)
        .map((item: unknown) => {
          const obj = item as { text?: unknown; sourceLang?: unknown };
          const text = typeof obj?.text === "string" ? obj.text.slice(0, 500) : "";
          const sourceLang = obj?.sourceLang === "hi" ? "hi" : "en";
          return { text, sourceLang };
        })
        .filter((item: { text: string; sourceLang: "hi" | "en" }) => item.text.trim().length > 0);

      const translations: Record<string, string> = {};
      const uncachedBySource: Record<"hi" | "en", string[]> = { hi: [], en: [] };

      for (const item of items) {
        const cacheKey = `${item.sourceLang}|${rawTarget.toLowerCase()}::${item.text}`;
        const cached = translationCache.get(cacheKey);
        if (cached) {
          translations[item.text] = cached;
        } else if (!uncachedBySource[item.sourceLang].includes(item.text)) {
          uncachedBySource[item.sourceLang].push(item.text);
        }
      }

      for (const sourceLang of ["hi", "en"] as const) {
        const pending = uncachedBySource[sourceLang];
        if (pending.length === 0) continue;

        if (rawTarget.toLowerCase() === sourceLang) {
          for (const text of pending) {
            translations[text] = text;
          }
          continue;
        }

        const singleLine = pending.filter((t) => !t.includes("\n"));
        const multiLine = pending.filter((t) => t.includes("\n"));

        // Pack single-line strings in batches of up to 380 encoded chars
        const chunks: string[][] = [];
        let currentChunk: string[] = [];
        let currentLen = 0;

        for (const text of singleLine) {
          const approxLen = encodeURIComponent(text).length + 3;
          if (currentChunk.length > 0 && currentLen + approxLen > 380) {
            chunks.push(currentChunk);
            currentChunk = [text];
            currentLen = approxLen;
          } else {
            currentChunk.push(text);
            currentLen += approxLen;
          }
        }
        if (currentChunk.length > 0) chunks.push(currentChunk);

        const fallbackIndividual: string[] = [...multiLine];

        for (const chunk of chunks) {
          if (chunk.length === 1) {
            fallbackIndividual.push(chunk[0]);
            continue;
          }
          const combined = chunk.join("\n");
          const result = await fetchMyMemoryTranslation(
            combined,
            sourceLang,
            rawTarget
          );
          if (result) {
            const parts = result.split(/\r?\n/);
            if (parts.length === chunk.length) {
              chunk.forEach((orig, idx) => {
                const tr = parts[idx].trim() || orig;
                translations[orig] = tr;
                cacheTranslation(
                  `${sourceLang}|${rawTarget.toLowerCase()}::${orig}`,
                  tr
                );
              });
              continue;
            }
          }
          fallbackIndividual.push(...chunk);
        }

        // Translate any remaining individual strings with capped concurrency
        for (let i = 0; i < fallbackIndividual.length; i += 4) {
          const slice = fallbackIndividual.slice(i, i + 4);
          await Promise.all(
            slice.map(async (orig) => {
              const tr = await fetchMyMemoryTranslation(
                orig,
                sourceLang,
                rawTarget
              );
              const finalText = tr || orig;
              translations[orig] = finalText;
              if (tr) {
                cacheTranslation(
                  `${sourceLang}|${rawTarget.toLowerCase()}::${orig}`,
                  finalText
                );
              }
            })
          );
        }
      }

      res.json({ translations });
    } catch (error) {
      console.warn(
        "[Translate] Batch skipped:",
        error instanceof Error ? error.message : String(error)
      );
      res.json({ translations: {} });
    }
  });

  app.post("/api/apks/upload", async (req: Request, res: Response) => {
    let tempPath: string | null = null;
    try {
      const authHeader = req.headers.authorization || "";
      const token = authHeader.startsWith("Bearer ")
        ? authHeader.slice(7).trim()
        : "";
      const caller = await verifyFirebaseIdToken(token);
      if (!caller) {
        res.status(401).json({
          success: false,
          message: "ऐप/गेम पैकेज अपलोड करने के लिए Sign In आवश्यक है।",
        });
        return;
      }

      const authorized = await isDeveloperOrAdminAccount(caller, token);
      if (!authorized) {
        res.status(403).json({
          success: false,
          message:
            "केवल सक्रिय Developer या Admin अकाउंट ही असली ऐप/गेम पैकेज फ़ाइल अपलोड कर सकते हैं।",
        });
        return;
      }

      const now = Date.now();
      const bucket = apkUploadBuckets.get(caller.localId);
      if (!bucket || now > bucket.resetAt) {
        apkUploadBuckets.set(caller.localId, {
          count: 1,
          resetAt: now + 15 * 60_000,
        });
      } else {
        bucket.count += 1;
        if (bucket.count > 15) {
          res.status(429).json({
            success: false,
            message: "बहुत अधिक पैकेज अपलोड प्रयास। कृपया थोड़ी देर बाद प्रयास करें।",
          });
          return;
        }
      }
      if (apkUploadBuckets.size > 500) {
        for (const [k, b] of apkUploadBuckets.entries()) {
          if (now > b.resetAt) apkUploadBuckets.delete(k);
        }
      }

      const safeFileName = sanitizeApkFileName(req.headers["x-apk-filename"]);
      if (!safeFileName) {
        res.status(400).json({
          success: false,
          message: "केवल वैध Android ऐप/गेम इंस्टॉलर पैकेज फ़ाइल ही अपलोड की जा सकती है।",
        });
        return;
      }

      const declaredLength = Number(req.headers["content-length"] || 0);
      if (declaredLength > MAX_APK_BYTES) {
        res.status(413).json({
          success: false,
          message: "पैकेज फ़ाइल का आकार अधिकतम 200 MB से अधिक नहीं हो सकता।",
        });
        return;
      }

      const apkId = crypto.randomUUID();
      const resolvedTemp = path.resolve(APK_STORAGE_DIR, `.tmp-${apkId}.apk`);
      const resolvedFinal = path.resolve(APK_STORAGE_DIR, `${apkId}.apk`);
      const resolvedMeta = path.resolve(APK_STORAGE_DIR, `${apkId}.meta.json`);
      if (
        !resolvedTemp.startsWith(APK_STORAGE_DIR + path.sep) ||
        !resolvedFinal.startsWith(APK_STORAGE_DIR + path.sep) ||
        !resolvedMeta.startsWith(APK_STORAGE_DIR + path.sep)
      ) {
        res.status(400).json({ success: false, message: "Invalid storage path." });
        return;
      }
      tempPath = resolvedTemp;

      const writeStream = fs.createWriteStream(resolvedTemp, { flags: "wx" });
      const hash = crypto.createHash("sha256");
      const headerProbe: number[] = [];
      let totalBytes = 0;
      let aborted = false;

      const cleanupTemp = () => {
        if (tempPath) {
          const target = tempPath;
          tempPath = null;
          fs.unlink(target, () => undefined);
        }
      };

      const failUpload = (statusCode: number, message: string) => {
        if (aborted) return;
        aborted = true;
        req.pause();
        writeStream.destroy();
        cleanupTemp();
        if (!res.headersSent) {
          res.status(statusCode).json({ success: false, message });
        }
      };

      req.on("aborted", () => {
        if (!aborted) {
          aborted = true;
          writeStream.destroy();
          cleanupTemp();
        }
      });

      req.on("error", () => {
        failUpload(400, "पैकेज अपलोड स्ट्रीम बाधित हो गई।");
      });

      writeStream.on("error", () => {
        failUpload(500, "सर्वर पर ऐप/गेम पैकेज फ़ाइल सेव करने में समस्या आई।");
      });

      req.on("data", (chunk: Buffer) => {
        if (aborted) return;
        totalBytes += chunk.length;
        if (totalBytes > MAX_APK_BYTES) {
          failUpload(
            413,
            "पैकेज फ़ाइल का आकार अधिकतम 200 MB सीमा से अधिक है।"
          );
          return;
        }

        if (headerProbe.length < 4) {
          for (let i = 0; i < chunk.length && headerProbe.length < 4; i += 1) {
            headerProbe.push(chunk[i]);
          }
          if (headerProbe.length === 4) {
            const isZipMagic =
              headerProbe[0] === 0x50 &&
              headerProbe[1] === 0x4b &&
              headerProbe[2] === 0x03 &&
              headerProbe[3] === 0x04;
            if (!isZipMagic) {
              failUpload(
                400,
                "अमान्य पैकेज फ़ाइल: यह वैध Android ऐप/गेम बिल्ड नहीं है।"
              );
              return;
            }
          }
        }

        hash.update(chunk);
        if (!writeStream.write(chunk)) {
          req.pause();
          writeStream.once("drain", () => {
            if (!aborted) req.resume();
          });
        }
      });

      req.on("end", () => {
        if (aborted) return;
        if (totalBytes < 64 || headerProbe.length < 4) {
          failUpload(400, "अमान्य या खाली ऐप/गेम पैकेज फ़ाइल अपलोड की गई।");
          return;
        }
        writeStream.end(() => {
          if (aborted) return;
          fs.rename(resolvedTemp, resolvedFinal, (renameErr) => {
            if (renameErr) {
              failUpload(500, "ऐप/गेम पैकेज को अंतिम रूप देने में समस्या आई।");
              return;
            }
            tempPath = null;
            const metaPayload = JSON.stringify({
              ownerUid: caller.localId,
              fileName: safeFileName,
              createdAt: new Date().toISOString(),
            });
            fs.writeFile(resolvedMeta, metaPayload, "utf-8", (metaErr) => {
              if (metaErr) {
                fs.unlink(resolvedFinal, () => undefined);
                if (!res.headersSent) {
                  res.status(500).json({
                    success: false,
                    message: "पैकेज मेटाडेटा सेव करने में समस्या आई।",
                  });
                }
                return;
              }
              res.status(201).json({
                success: true,
                apkId,
                apkUrl: `/api/apks/${apkId}/${safeFileName}`,
                fileName: safeFileName,
                sizeBytes: totalBytes,
                sha256: hash.digest("hex"),
              });
            });
          });
        });
      });
    } catch (error) {
      if (tempPath) {
        fs.unlink(tempPath, () => undefined);
      }
      if (!res.headersSent) {
        res.status(500).json({
          success: false,
          message:
            error instanceof Error
              ? error.message
              : "पैकेज अपलोड करने में सर्वर त्रुटि हुई।",
        });
      }
    }
  });

  const handleApkServe = async (req: Request, res: Response) => {
    try {
      const apkId = String(req.params.apkId || "").trim();
      const rawFileName = String(req.params.fileName || "app.apk").trim();

      if (!/^[a-f0-9-]{8,64}$/i.test(apkId)) {
        res.status(400).json({ error: "Invalid package identifier." });
        return;
      }

      const safeFileName = sanitizeApkFileName(rawFileName);
      if (!safeFileName) {
        res.status(400).json({ error: "Invalid package file name." });
        return;
      }

      const filePath = path.resolve(APK_STORAGE_DIR, `${apkId}.apk`);
      if (!filePath.startsWith(APK_STORAGE_DIR + path.sep)) {
        res.status(400).json({ error: "Invalid storage path." });
        return;
      }

      let stat: fs.Stats;
      try {
        stat = await fs.promises.stat(filePath);
      } catch {
        res.status(404).json({
          error:
            "यह ऐप/गेम पैकेज फ़ाइल अभी सर्वर पर उपलब्ध नहीं है। डेवलपर को पुनः अपलोड करने की आवश्यकता हो सकती है।",
        });
        return;
      }

      if (!stat.isFile() || stat.size <= 0) {
        res.status(404).json({ error: "Package binary unavailable." });
        return;
      }

      res.setHeader("Content-Type", "application/vnd.android.package-archive");
      res.setHeader(
        "Content-Disposition",
        `attachment; filename="${safeFileName}"`
      );
      res.setHeader("X-Content-Type-Options", "nosniff");
      res.setHeader("Accept-Ranges", "bytes");
      res.setHeader("Cache-Control", "public, max-age=86400");

      if (req.method === "HEAD") {
        res.setHeader("Content-Length", String(stat.size));
        res.status(200).end();
        return;
      }

      const rangeHeader = req.headers.range;
      if (typeof rangeHeader === "string" && rangeHeader.startsWith("bytes=")) {
        const match = /^bytes=(\d*)-(\d*)$/.exec(rangeHeader.trim());
        if (!match) {
          res.setHeader("Content-Range", `bytes */${stat.size}`);
          res.status(416).end();
          return;
        }
        const start = match[1] ? Number.parseInt(match[1], 10) : 0;
        const end = match[2] ? Number.parseInt(match[2], 10) : stat.size - 1;
        if (
          Number.isNaN(start) ||
          Number.isNaN(end) ||
          start < 0 ||
          end >= stat.size ||
          start > end
        ) {
          res.setHeader("Content-Range", `bytes */${stat.size}`);
          res.status(416).end();
          return;
        }
        const chunkSize = end - start + 1;
        res.status(206);
        res.setHeader("Content-Range", `bytes ${start}-${end}/${stat.size}`);
        res.setHeader("Content-Length", String(chunkSize));
        const rangeStream = fs.createReadStream(filePath, { start, end });
        rangeStream.on("error", () => {
          if (!res.headersSent) {
            res.status(500).json({ error: "Failed to stream package file." });
          } else {
            res.end();
          }
        });
        res.on("close", () => {
          if (!rangeStream.destroyed) rangeStream.destroy();
        });
        rangeStream.pipe(res);
        return;
      }

      res.setHeader("Content-Length", String(stat.size));
      const fullStream = fs.createReadStream(filePath);
      fullStream.on("error", () => {
        if (!res.headersSent) {
          res.status(500).json({ error: "Failed to stream package file." });
        } else {
          res.end();
        }
      });
      res.on("close", () => {
        if (!fullStream.destroyed) fullStream.destroy();
      });
      fullStream.pipe(res);
    } catch {
      if (!res.headersSent) {
        res.status(500).json({ error: "Failed to stream package file." });
      }
    }
  };

  app.head("/api/apks/:apkId/:fileName", (req, res) => {
    void handleApkServe(req, res);
  });
  app.get("/api/apks/:apkId/:fileName", (req, res) => {
    void handleApkServe(req, res);
  });

  app.delete("/api/apks/:apkId", async (req: Request, res: Response) => {
    try {
      const authHeader = req.headers.authorization || "";
      const token = authHeader.startsWith("Bearer ")
        ? authHeader.slice(7).trim()
        : "";
      const caller = await verifyFirebaseIdToken(token);
      if (!caller) {
        res.status(401).json({ success: false, message: "Authentication required." });
        return;
      }

      const authorized = await isDeveloperOrAdminAccount(caller, token);
      if (!authorized) {
        res.status(403).json({ success: false, message: "Developer or Admin role required." });
        return;
      }

      const apkId = String(req.params.apkId || "").trim();
      if (!/^[a-f0-9-]{8,64}$/i.test(apkId)) {
        res.status(400).json({ success: false, message: "Invalid package identifier." });
        return;
      }

      const filePath = path.resolve(APK_STORAGE_DIR, `${apkId}.apk`);
      const metaPath = path.resolve(APK_STORAGE_DIR, `${apkId}.meta.json`);
      if (
        !filePath.startsWith(APK_STORAGE_DIR + path.sep) ||
        !metaPath.startsWith(APK_STORAGE_DIR + path.sep)
      ) {
        res.status(400).json({ success: false, message: "Invalid storage path." });
        return;
      }

      const callerIsAdmin = await isAdminAccount(caller, token);
      if (!callerIsAdmin) {
        let allowedOwner = false;
        try {
          const metaRaw = await fs.promises.readFile(metaPath, "utf-8");
          const meta = JSON.parse(metaRaw) as { ownerUid?: unknown };
          allowedOwner = meta.ownerUid === caller.localId;
        } catch {
          const appId =
            typeof req.query.appId === "string" ? req.query.appId.trim() : "";
          if (appId) {
            allowedOwner = await isAppOwnerInFirestore(
              appId,
              apkId,
              caller.localId,
              token
            );
          }
        }

        if (!allowedOwner) {
          res.status(403).json({
            success: false,
            message: "आप केवल अपनी ही अपलोड की गई पैकेज फ़ाइल हटा सकते हैं।",
          });
          return;
        }
      }

      await Promise.all([
        fs.promises.unlink(filePath).catch((err: NodeJS.ErrnoException) => {
          if (err.code !== "ENOENT") throw err;
        }),
        fs.promises.unlink(metaPath).catch((err: NodeJS.ErrnoException) => {
          if (err.code !== "ENOENT") throw err;
        }),
      ]);
      res.json({ success: true });
    } catch {
      res.status(500).json({ success: false, message: "Failed to remove package binary." });
    }
  });

  app.use("/api", (_req: Request, res: Response) => {
    res.status(404).json({ error: "API route not found." });
  });

  if (process.env.NODE_ENV !== "production") {
    app.get("/@vite/client", (_req: Request, res: Response) => {
      res.setHeader("Content-Type", "application/javascript; charset=utf-8");
      res.setHeader("Cache-Control", "no-store");
      res.send(`
const sheetsMap = new Map();
if (typeof document !== "undefined") {
  document.querySelectorAll("style[data-vite-dev-id]").forEach((el) => {
    const id = el.getAttribute("data-vite-dev-id");
    if (id) sheetsMap.set(id, el);
  });
}
const cspNonce =
  typeof document !== "undefined"
    ? document.querySelector("meta[property=csp-nonce]")?.getAttribute("content") ||
      document.querySelector("meta[property=csp-nonce]")?.nonce
    : undefined;
let lastInsertedStyle;

export function updateStyle(id, content) {
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement("style");
    style.setAttribute("type", "text/css");
    style.setAttribute("data-vite-dev-id", id);
    style.textContent = content;
    if (cspNonce) style.setAttribute("nonce", cspNonce);
    if (!lastInsertedStyle) {
      document.head.appendChild(style);
      setTimeout(() => {
        lastInsertedStyle = undefined;
      }, 0);
    } else {
      lastInsertedStyle.insertAdjacentElement("afterend", style);
    }
    lastInsertedStyle = style;
  } else {
    style.textContent = content;
  }
  sheetsMap.set(id, style);
}

export function removeStyle(id) {
  const style = sheetsMap.get(id);
  if (style && style.parentNode) {
    style.parentNode.removeChild(style);
  }
  sheetsMap.delete(id);
}

export function injectQuery(url, queryToInject) {
  if (!url || (url[0] !== "." && url[0] !== "/")) return url;
  const pathname = url.replace(/[?#].*$/, "");
  const { search, hash } = new URL(url, "http://vite.dev");
  return \`\${pathname}?\${queryToInject}\${search ? "&" + search.slice(1) : ""}\${hash || ""}\`;
}

export function createHotContext() {
  return {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    decline() {},
    invalidate() {},
    on() {},
    off() {},
    send() {},
  };
}

export class ErrorOverlay extends (typeof HTMLElement !== "undefined" ? HTMLElement : class {}) {}
`);
    });
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, "dist");
    app.use(
      express.static(distDir, {
        setHeaders: (res, servedPath) => {
          if (servedPath.endsWith("sw.js") || servedPath.endsWith("registerSW.js")) {
            res.setHeader("Cache-Control", "no-cache");
          } else if (servedPath.endsWith(".webmanifest")) {
            res.setHeader("Content-Type", "application/manifest+json");
            res.setHeader("Cache-Control", "no-cache");
          }
        },
      })
    );
    app.use((_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`MG AppStore server listening on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
