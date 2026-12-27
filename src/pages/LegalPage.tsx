import {
  ArrowLeft,
  CheckCircle2,
  Copy,
  FileText,
  Lock,
  Scale,
  ShieldCheck,
} from "lucide-react";
import type { AppRoute } from "../types/store";

interface LegalPageProps {
  mode: "terms" | "privacy";
  onNavigate: (route: AppRoute) => void;
  onNotify: (message: string, tone?: "success" | "error" | "info") => void;
  onBack?: () => void;
  backLabel?: string;
}

export default function LegalPage({
  mode,
  onNavigate,
  onNotify,
  onBack,
  backLabel,
}: LegalPageProps) {
  const isPrivacy = mode === "privacy";
  const shareUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/#${mode}`
      : `/#${mode}`;

  async function handleCopyLegalLink() {
    try {
      await navigator.clipboard.writeText(shareUrl);
      onNotify(
        isPrivacy
          ? "Privacy Policy लिंक कॉपी हो गया।"
          : "Terms & Conditions लिंक कॉपी हो गया।",
        "success"
      );
    } catch {
      onNotify(`लिंक: ${shareUrl}`, "info");
    }
  }

  return (
    <section className="max-w-4xl space-y-6">
      {/* Top Switcher & Shareable Legal Link Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl bg-[#111827] border border-[#23314b]">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => (onBack ? onBack() : onNavigate("home"))}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#172136] hover:bg-[#1e2b45] border border-[#23314b] text-xs font-semibold text-[#e2e8f0]"
          >
            <ArrowLeft size={14} />
            {backLabel || "Store Home"}
          </button>

          <button
            type="button"
            onClick={() => onNavigate("privacy")}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-colors ${
              isPrivacy
                ? "bg-emerald-600 text-white"
                : "bg-[#0a0f1c] border border-[#23314b] text-[#94a3b8] hover:text-white"
            }`}
          >
            <Lock size={14} />
            Privacy Policy &amp; Rules
          </button>

          <button
            type="button"
            onClick={() => onNavigate("terms")}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-colors ${
              !isPrivacy
                ? "bg-[#2563eb] text-white"
                : "bg-[#0a0f1c] border border-[#23314b] text-[#94a3b8] hover:text-white"
            }`}
          >
            <Scale size={14} />
            Terms &amp; Conditions
          </button>
        </div>

        <button
          type="button"
          onClick={() => void handleCopyLegalLink()}
          className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#172136] hover:bg-[#1e2b45] border border-[#23314b] text-xs font-semibold text-[#60a5fa] whitespace-nowrap shrink-0"
        >
          <Copy size={14} />
          Copy Legal Link
        </button>
      </div>

      {/* Shareable URL Info */}
      <div className="px-4 py-3 rounded-xl bg-[#0d1424] border border-[#23314b] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
        <span className="text-[#94a3b8]">
          Official MG AppStore {isPrivacy ? "Privacy Policy" : "Terms"} Link:
        </span>
        <span className="font-mono text-emerald-400 break-all">{shareUrl}</span>
      </div>

      {isPrivacy ? (
        <article className="rounded-2xl bg-[#111827] border border-[#23314b] p-6 sm:p-8 space-y-6 text-sm text-[#cbd5e1] leading-relaxed">
          <header className="space-y-2 border-b border-[#1e293b] pb-5">
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-emerald-400">
              <ShieldCheck size={16} />
              <span>MG AppStore · Privacy Policy &amp; Data Safety Rules</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-extrabold text-white">
              प्राइवेसी पॉलिसी और सुरक्षा नियम (Privacy Policy &amp; Rules)
            </h2>
            <p className="text-xs text-[#94a3b8]">
              Last Updated: December 27, 2026 · Operator: MG Shankar Tech (MG AppStore)
            </p>
          </header>

          <div className="space-y-5">
            <section className="space-y-2">
              <h3 className="text-base font-bold text-white">
                1. अकाउंट और लॉगिन डेटा (Authentication &amp; PII Isolation)
              </h3>
              <p>
                MG AppStore पर यूज़र <strong>Google Sign-In</strong> या{" "}
                <strong>Email और Password</strong> के माध्यम से साइन इन करते हैं।
                आपका ईमेल और डेवलपर सिक्योरिटी पासवर्ड (SHA-256 हैश) अलग सुरक्षित
                प्राइवेट कलेक्शन (<code className="text-[#93c5fd]">users/&#123;uid&#125;/private/info</code>)
                में रखा जाता है, जिसे केवल अकाउंट मालिक और वेरिफाइड एडमिन ही देख सकते हैं।
              </p>
            </section>

            <section className="space-y-2">
              <h3 className="text-base font-bold text-white">
                2. प्री-डाउनलोड डेटा सुरक्षा नियम (Pre-Download Transparency Rules)
              </h3>
              <ul className="space-y-1.5 list-disc pl-5">
                <li>
                  हर प्रकाशित ऐप के पेज पर डाउनलोड से पहले साफ़ दिखना अनिवार्य है कि ऐप{" "}
                  <strong>ऑफलाइन (बिना डेटा)</strong> चलेगा, <strong>ऑनलाइन (डेटा से)</strong> चलेगा, या दोनों मोड सपोर्ट करता है।
                </li>
                <li>
                  डेवलपर को स्पष्ट घोषित करना होता है कि ऐप यूज़र का निजी डेटा शेयर करता है या नहीं (<strong>No Data Shared</strong> / <strong>Shares Data</strong>), और साथ में एक मान्य{" "}
                  <code className="text-[#93c5fd]">https://</code> Privacy Policy लिंक जोड़ना ज़रूरी है।
                </li>
                <li>
                  ऐप डाउनलोड करने से पहले यूज़र को कुल डाउनलोडर्स की वास्तविक संख्या दिखाई जाती है।
                </li>
              </ul>
            </section>

            <section className="space-y-2">
              <h3 className="text-base font-bold text-white">
                3. डेवलपर आवेदन और ईमेल नोटिफिकेशन
              </h3>
              <p>
                Developer ID आवेदन में लिया गया नाम, स्टूडियो नाम, देश, ईमेल, संपर्क नंबर और ऐप विवरण केवल डेवलपर वेरिफिकेशन और एडमिन समीक्षा के लिए सुरक्षित रहता है। अकाउंट अप्रूवल, अस्वीकृति या स्वागत ईमेल केवल आधिकारिक स्टोर नोटिफिकेशन सेवा के ज़रिए भेजे जाते हैं।
              </p>
            </section>

            <section className="space-y-2">
              <h3 className="text-base font-bold text-white">
                4. डाउनलोड हिस्ट्री, रेटिंग और फीडबैक कमेंट्स
              </h3>
              <p>
                आपकी डाउनलोड हिस्ट्री (<code className="text-[#93c5fd]">My Library</code>) निजी होती है। जब आप किसी प्रकाशित ऐप पर 1–5 स्टार रेटिंग और 2–500 अक्षरों का फीडबैक कमेंट देते हैं, तो केवल आपका पब्लिक नाम, रेटिंग, कमेंट और समय सभी स्टोर यूज़र्स को दिखाई देता है—आपका ईमेल या प्राइवेट डेटा कभी सार्वजनिक नहीं होता।
              </p>
            </section>

            <section className="space-y-2">
              <h3 className="text-base font-bold text-white">
                5. APK सुरक्षा स्कैन और प्रतिबंधित फाइल नियम
              </h3>
              <p>
                स्टोर पर अपलोड की जाने वाली हर <code className="text-[#93c5fd]">.apk</code> फाइल की{" "}
                <code className="text-[#93c5fd]">AndroidManifest.xml</code>,{" "}
                <code className="text-[#93c5fd]">classes.dex</code>, डिजिटल सिग्नेचर, जंक फाइल्स और हानिकारक स्क्रिप्ट/स्पाइवेयर पैटर्न की जाँच की जाती है। संदिग्ध या ब्लॉक की गई APK को स्टोर पर सबमिट नहीं किया जा सकता।
              </p>
            </section>

            <section className="space-y-2">
              <h3 className="text-base font-bold text-white">
                6. डेटा सुरक्षा और संपर्क
              </h3>
              <p>
                डेटाबेस में सभी रिकॉर्ड सख्त सर्वर-साइड सुरक्षा नियमों (Default-Deny, Owner-Scoped Access, Verified Admin Control) से सुरक्षित हैं। किसी भी प्राइवेसी प्रश्न या डेटा हटाने के अनुरोध के लिए संपर्क करें:{" "}
                <span className="font-mono text-emerald-400">
                  mgappstore989@gmail.com
                </span>{" "}
                /{" "}
                <span className="font-mono text-emerald-400">
                  gaurishankar20372@gmail.com
                </span>
              </p>
            </section>
          </div>
        </article>
      ) : (
        <article className="rounded-2xl bg-[#111827] border border-[#23314b] p-6 sm:p-8 space-y-6 text-sm text-[#cbd5e1] leading-relaxed">
          <header className="space-y-2 border-b border-[#1e293b] pb-5">
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#60a5fa]">
              <FileText size={16} />
              <span>MG AppStore · Terms &amp; Conditions</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-extrabold text-white">
              नियम एवं शर्तें (Terms &amp; Conditions)
            </h2>
            <p className="text-xs text-[#94a3b8]">
              Last Updated: December 27, 2026 · Operator: MG Shankar Tech (MG AppStore)
            </p>
          </header>

          <div className="space-y-5">
            <section className="space-y-2">
              <h3 className="text-base font-bold text-white">
                1. शर्तों की स्वीकृति और यूज़र अकाउंट
              </h3>
              <p>
                MG AppStore का उपयोग करके आप इन नियमों और प्राइवेसी पॉलिसी से सहमत होते हैं। यूज़र को सही लॉगिन जानकारी का उपयोग करना होगा और अपने पासवर्ड व खाते की सुरक्षा स्वयं बनाए रखनी होगी।
              </p>
            </section>

            <section className="space-y-2">
              <h3 className="text-base font-bold text-white">
                2. ऐप डाउनलोड और उपयोग की शर्तें
              </h3>
              <p>
                MG AppStore पर केवल एडमिन द्वारा जाँच और अप्रूव किए गए Android ऐप्स ही पब्लिश किए जाते हैं। डाउनलोड करने से पहले यूज़र को ऐप की ऑनलाइन/ऑफलाइन आवश्यकता, डेटा शेयरिंग स्थिति, डाउनलोडर्स की संख्या और संबंधित डेवलपर की Privacy Policy की जाँच करनी चाहिए।
              </p>
            </section>

            <section className="space-y-2">
              <h3 className="text-base font-bold text-white">
                3. रेटिंग और फीडबैक कमेंट नियम
              </h3>
              <p>
                हर लॉग-इन यूज़र किसी भी पब्लिश्ड ऐप पर 1 से 5 स्टार रेटिंग और वास्तविक अनुभव पर आधारित फीडबैक कमेंट दे सकता है (प्रति यूज़र 1 रिव्यू, जिसे बाद में अपडेट किया जा सकता है)। स्पैम, अपशब्द या भ्रामक कमेंट की अनुमति नहीं है।
              </p>
            </section>

            <section className="space-y-2">
              <h3 className="text-base font-bold text-white">
                4. डेवलपर स्टूडियो और पब्लिशिंग नियम
              </h3>
              <ul className="space-y-1.5 list-disc pl-5">
                <li>
                  डेवलपर को सही स्टूडियो विवरण, वैध ऐप आइकॉन, मान्य पैकेज नाम (जैसे{" "}
                  <code className="text-[#93c5fd]">com.studio.app</code>) और सक्रिय{" "}
                  <code className="text-[#93c5fd]">https://</code> Privacy Policy लिंक देना अनिवार्य है।
                </li>
                <li>
                  वायरस, ट्रोजन, स्पाइवेयर, जंक फाइल या अवैध स्क्रिप्ट वाली APK अपलोड करना सख्त वर्जित है।
                </li>
                <li>
                  हर नया ऐप या अपडेट पब्लिश होने से पहले एडमिन मॉडरेशन डेस्क की स्वीकृति (Approval) के अधीन रहता है। नियम उल्लंघन पर एडमिन किसी भी ऐप को Reject या डेवलपर ID को Revoke कर सकते हैं।
                </li>
              </ul>
            </section>

            <section className="space-y-2">
              <h3 className="text-base font-bold text-white">
                5. जिम्मेदारी और सहायता संपर्क
              </h3>
              <p className="flex items-start gap-2">
                <CheckCircle2 size={16} className="text-emerald-400 shrink-0 mt-1" />
                <span>
                  MG AppStore स्वचालित APK सुरक्षा जाँच और मैनुअल मॉडरेशन करता है, परंतु किसी थर्ड-पार्टी ऐप की सामग्री और उसकी बाहरी सेवाओं की जिम्मेदारी संबंधित डेवलपर की होगी। सहायता या शिकायत के लिए{" "}
                  <span className="font-mono text-[#60a5fa]">
                    mgappstore989@gmail.com
                  </span>{" "}
                  पर संपर्क करें।
                </span>
              </p>
            </section>
          </div>
        </article>
      )}
    </section>
  );
}
