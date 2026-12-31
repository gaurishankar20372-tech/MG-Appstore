import {
  ArrowLeft,
  CheckCircle2,
  Copy,
  Database,
  FileText,
  Globe,
  Lock,
  Mail,
  Scale,
  ShieldAlert,
  ShieldCheck,
  Trash2,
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
              <span>MG Shankar Tech · MG AppStore Privacy Policy &amp; Compliance Charter</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-extrabold text-white">
              प्राइवेसी पॉलिसी, डेटा सुरक्षा और अनुपालन नियम (Full Privacy Policy)
            </h2>
            <p className="text-xs text-[#94a3b8]">
              Effective &amp; Last Updated: December 28, 2026 · Version 2.0 · Operator: MG Shankar Tech (MG AppStore)
            </p>
          </header>

          {/* Summary Transparency Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div className="p-3.5 rounded-xl bg-[#0d1424] border border-[#23314b] space-y-1">
              <div className="flex items-center gap-1.5 font-bold text-emerald-400">
                <Database size={14} />
                <span>Strict PII Isolation</span>
              </div>
              <p className="text-[#94a3b8]">
                ईमेल और पासवर्ड हैश अलग निजी संग्रह में सुरक्षित रहते हैं; कोई डेटा बेचा नहीं जाता।
              </p>
            </div>
            <div className="p-3.5 rounded-xl bg-[#0d1424] border border-[#23314b] space-y-1">
              <div className="flex items-center gap-1.5 font-bold text-[#60a5fa]">
                <Globe size={14} />
                <span>Zero Ad Tracking</span>
              </div>
              <p className="text-[#94a3b8]">
                कोई थर्ड-पार्टी विज्ञापन नेटवर्क, क्रॉस-साइट एड कुकीज़ या गुप्त ट्रैकिंग स्क्रिप्ट नहीं।
              </p>
            </div>
            <div className="p-3.5 rounded-xl bg-[#0d1424] border border-[#23314b] space-y-1">
              <div className="flex items-center gap-1.5 font-bold text-amber-400">
                <Trash2 size={14} />
                <span>Full User Control</span>
              </div>
              <p className="text-[#94a3b8]">
                यूज़र व डेवलपर अपना डेटा, रिव्यू, हिस्ट्री और प्रकाशित ऐप/गेम स्थायी रूप से हटा सकते हैं।
              </p>
            </div>
          </div>

          <div className="space-y-6">
            <section className="space-y-2">
              <h3 className="text-base font-bold text-white">
                1. परिचय एवं दायरा (Introduction &amp; Platform Scope)
              </h3>
              <p>
                यह प्राइवेसी पॉलिसी <strong>MG Shankar Tech</strong> द्वारा संचालित{" "}
                <strong>MG AppStore</strong> वेब स्टोरफ्रंट, प्रोग्रेसिव वेब ऐप (PWA), Developer Studio, Admin Moderation Desk और सभी संबंधित सेवाओं पर लागू होती है। स्टोर का उपयोग करने, साइन इन करने, कोई Android ऐप या गेम डाउनलोड/इंस्टॉल करने, या Developer ID बनाने से पहले यूज़र व डेवलपर को इस नीति की स्पष्ट सहमति देनी होती है।
              </p>
            </section>

            <section className="space-y-2">
              <h3 className="text-base font-bold text-white">
                2. हमारे द्वारा एकत्र किया जाने वाला डेटा (Data Collection &amp; Categories)
              </h3>
              <ul className="space-y-2 list-disc pl-5">
                <li>
                  <strong>अकाउंट व प्रमाणीकरण डेटा (Authentication):</strong> Google Sign-In या Email/Password लॉगिन के माध्यम से आपका User ID (UID), डिस्प्ले नाम, देश (Country), चुनी गई भाषा (Preferred Language), भूमिका (User / Developer / Admin) और नियम-स्वीकृति टाइमस्टैम्प (<code className="text-[#93c5fd]">acceptedTermsAt</code>) सुरक्षित किया जाता है।
                </li>
                <li>
                  <strong>पृथक निजी जानकारी (Isolated PII Storage):</strong> आपका ईमेल पता और डेवलपर सुरक्षा पासकोड का{" "}
                  <code className="text-[#93c5fd]">SHA-256</code> क्रिप्टोग्राफिक हैश (बिना सादा पासवर्ड सहेजे) एक अलग निजी उप-संग्रह (<code className="text-[#93c5fd]">users/&#123;uid&#125;/private/info</code>) में रखा जाता है, जिसे केवल अकाउंट मालिक और वेरिफाइड स्टोर एडमिन ही देख सकते हैं।
                </li>
                <li>
                  <strong>डेवलपर पंजीकरण व KYC विवरण:</strong> Developer Studio आवेदन में आवेदक का नाम, स्टूडियो नाम, देश, ईमेल, संपर्क नंबर, ऐप निर्माण उद्देश्य, वैकल्पिक पोर्टफोलियो लिंक, जनरेट की गई{" "}
                  <code className="text-[#93c5fd]">MG-DEV-...</code> आईडी और मॉडरेशन टिप्पणियाँ (<code className="text-[#93c5fd]">developer_requests</code>) केवल सत्यापन, सुरक्षा अनुपालन और एडमिन समीक्षा के लिए सहेजी जाती हैं।
                </li>
                <li>
                  <strong>ऐप/गेम कैटलॉग व मीडिया मेटाडेटा:</strong> डेवलपर द्वारा सबमिट किए गए ऐप/गेम का नाम, विवरण, श्रेणी, वर्ज़न, सत्यापित पैकेज पहचानकर्ता (केवल आंतरिक सत्यापन और डुप्लिकेट-रोकथाम के लिए; सार्वजनिक विवरण कार्ड में नहीं दिखाया जाता), संपीड़ित आइकॉन (≤40 KB), अधिकतम 4 स्क्रीनशॉट (≤150 KB प्रत्येक या <code className="text-[#93c5fd]">https://</code> लिंक), रिलीज़ नोट्स, डेवलपर की{" "}
                  <code className="text-[#93c5fd]">https://</code> प्राइवेसी पॉलिसी लिंक, डाउनलोड संख्या और कुल स्टार रेटिंग डेटा।
                </li>
                <li>
                  <strong>होम विंडो, माय लाइब्रेरी व डाउनलोड हिस्ट्री:</strong> लॉग-इन यूज़र्स के इंस्टॉल किए गए ऐप्स/गेम्स (<code className="text-[#93c5fd]">users/&#123;uid&#125;/installed</code>) और डाउनलोड रिकॉर्ड (<code className="text-[#93c5fd]">downloads</code>) पूरी तरह अकाउंट-स्वामी तक सीमित रहते हैं। यह सिस्टम सुनिश्चित करता है कि एक बार इंस्टॉल किया गया ऐप/गेम आपके होम विंडो से अनइंस्टॉल किए बिना दोबारा इंस्टॉल न हो।
                </li>
                <li>
                  <strong>सार्वजनिक रेटिंग, फीडबैक एवं सुरक्षा रिपोर्ट्स:</strong> पब्लिश्ड ऐप्स/गेम्स पर दिए गए 1–5 स्टार और 2–500 अक्षरों के कमेंट्स में केवल आपका डिस्प्ले नाम, रेटिंग, कमेंट व तारीख सार्वजनिक होती है—आपका ईमेल कभी सार्वजनिक नहीं होता। यूज़र द्वारा भेजी गई सुरक्षा/नीति रिपोर्ट (<code className="text-[#93c5fd]">app_reports</code>) केवल रिपोर्टकर्ता और एडमिन को ही दिखाई देती है।
                </li>
              </ul>
            </section>

            <section className="space-y-2">
              <h3 className="text-base font-bold text-white">
                3. प्री-डाउनलोड डेटा सुरक्षा पारदर्शिता (Pre-Download Data Safety Rules)
              </h3>
              <ul className="space-y-1.5 list-disc pl-5">
                <li>
                  हर प्रकाशित ऐप/गेम के कार्ड व विवरण पेज पर इंस्टॉल से पहले स्पष्ट दिखाया जाता है कि वह{" "}
                  <strong>ऑफलाइन (बिना डेटा)</strong> चलता है, <strong>ऑनलाइन (इंटरनेट/Wi-Fi से)</strong> चलता है, या दोनों मोड सपोर्ट करता है।
                </li>
                <li>
                  डेवलपर के लिए घोषित करना अनिवार्य है कि ऐप यूज़र डेटा शेयर करता है या नहीं (<strong>No Data Shared</strong> / <strong>May Share Data</strong>), डेटा-सेफ्टी नोट और सक्रिय{" "}
                  <code className="text-[#93c5fd]">https://</code> Privacy Policy लिंक जोड़ना ज़रूरी है।
                </li>
                <li>
                  डाउनलोड से पहले कुल वास्तविक डाउनलोडर्स की संख्या और कम्युनिटी रेटिंग साफ़ प्रदर्शित की जाती है।
                </li>
              </ul>
            </section>

            <section className="space-y-2">
              <h3 className="text-base font-bold text-white">
                4. स्वचालित पैकेज सुरक्षा जाँच व बाइनरी होस्टिंग (Security Scanning &amp; Storage)
              </h3>
              <p>
                Developer Studio से अपलोड किए जाने वाले हर Android ऐप/गेम पैकेज (अधिकतम 200 MB) की स्वतः सुरक्षा जाँच की जाती है:
              </p>
              <ul className="space-y-1.5 list-disc pl-5">
                <li>
                  <code className="text-[#93c5fd]">AndroidManifest.xml</code> (वास्तविक पैकेज पहचान व इंटरनेट परमिशन सत्यापन),{" "}
                  <code className="text-[#93c5fd]">classes.dex</code> बाइटकोड, <code className="text-[#93c5fd]">resources.arsc</code>, तथा <code className="text-[#93c5fd]">META-INF</code> डिजिटल सिग्नेचर की जाँच।
                </li>
                <li>
                  पाथ-ट्रैवर्सल, 1 GB डीकम्प्रेशन (ज़िप-बॉम्ब) सुरक्षा, जंक फाइल्स (<code className="text-[#93c5fd]">.DS_Store</code>, <code className="text-[#93c5fd]">.tmp</code>, <code className="text-[#93c5fd]">.log</code>, <code className="text-[#93c5fd]">.git</code>), और अवैध या हानिकारक स्क्रिप्ट/बाइनरी (<code className="text-[#93c5fd]">.exe</code>, <code className="text-[#93c5fd]">.bat</code>, <code className="text-[#93c5fd]">.ps1</code>, संदिग्ध स्पाइवेयर/मैलवेयर पैटर्न) की सख्त स्कैनिंग।
                </li>
                <li>
                  सर्वर पर संग्रहीत पैकेज फ़ाइलों की अखंडता <code className="text-[#93c5fd]">SHA-256</code> चेकसम और ZIP हेडर सत्यापन से जाँची जाती है; बाहरी CDN लिंक केवल सुरक्षित सार्वजनिक <code className="text-[#93c5fd]">https://</code> पतों तक सीमित हैं (लोकल/प्राइवेट नेटवर्क पते ब्लॉक रहते हैं)।
                </li>
              </ul>
            </section>

            <section className="space-y-2">
              <h3 className="text-base font-bold text-white">
                5. बहु-भाषा अनुवाद, ईमेल सूचनाएँ एवं लोकल स्टोरेज (Translation, SMTP &amp; PWA)
              </h3>
              <ul className="space-y-1.5 list-disc pl-5">
                <li>
                  <strong>भाषा अनुवाद (Multi-Language Support):</strong> यदि आप डिफ़ॉल्ट भाषा के अलावा कोई अन्य भाषा चुनते हैं, तो केवल सार्वजनिक UI लेबल व विवरण टेक्स्ट का अनुवाद सर्वर प्रॉक्सी (MyMemory Translation API, रेट-लिमिटेड और कैश्ड) से किया जाता है। इनपुट बॉक्स, ईमेल, पासवर्ड, URL, पैकेज नाम और डेवलपर कोड कभी अनुवाद के लिए नहीं भेजे जाते।
                </li>
                <li>
                  <strong>ट्रांज़ैक्शनल ईमेल (SMTP TLS):</strong> नए खाते पर वेलकम ईमेल और Developer ID स्वीकृति/अस्वीकृति की आधिकारिक सूचनाएँ रेट-लिमिटेड, हेडर-सैनिटाइज़्ड सुरक्षित SMTP TLS के ज़रिए भेजी जाती हैं।
                </li>
                <li>
                  <strong>ब्राउज़र लोकल स्टोरेज व PWA:</strong> ऐप ऑफलाइन शेल (Service Worker) तथा केवल आवश्यक स्थानीय प्राथमिकताएँ (चुनी गई भाषा, अनुवाद कैश और आपके होम विंडो पर इंस्टॉल ऐप्स की सूची) सहेजने के लिए <code className="text-[#93c5fd]">localStorage</code> का उपयोग करता है। हम कोई विज्ञापन या क्रॉस-साइट ट्रैकिंग कुकी नहीं चलाते।
                </li>
              </ul>
            </section>

            <section className="space-y-2">
              <h3 className="text-base font-bold text-white">
                6. डेटा प्रतिधारण, पूर्ण विलोपन और यूज़र अधिकार (Retention &amp; Erasure Rights)
              </h3>
              <ul className="space-y-1.5 list-disc pl-5">
                <li>
                  <strong>संशोधन व विलोपन:</strong> आप किसी भी समय अपने रिव्यू अपडेट कर सकते हैं, होम विंडो या <code className="text-[#93c5fd]">My Library</code> से इंस्टॉल ऐप/गेम को अनइंस्टॉल कर सकते हैं, और डाउनलोड हिस्ट्री से रिकॉर्ड डिलीट कर सकते हैं।
                </li>
                <li>
                  <strong>प्रकाशित ऐप डिलीट करने पर पूर्ण समाप्ति:</strong> यदि कोई डेवलपर या एडमिन किसी प्रकाशित ऐप या गेम को डिलीट करता है, तो उस ऐप का पूरा विवरण, सभी यूज़र रेटिंग/समीक्षाएँ, होस्ट की गई इंस्टॉलर फ़ाइल तथा यूज़र होम विंडो/लाइब्रेरी से उसके सभी संदर्भ पूरे ऐप स्टोर से स्थायी रूप से हट जाते हैं।
                </li>
                <li>
                  <strong>खाता व डेटा हटाने का अनुरोध:</strong> भारत के डिजिटल पर्सनल डेटा प्रोटेक्शन (DPDP) सिद्धांतों और अंतरराष्ट्रीय प्राइवेसी मानकों के तहत आप नीचे दिए गए ईमेल पर अपने डेटा की प्रति, सुधार या पूर्ण खाता हटाने का अनुरोध कर सकते हैं।
                </li>
              </ul>
            </section>

            <section className="space-y-2">
              <h3 className="text-base font-bold text-white">
                7. तकनीकी सुरक्षा उपाय व आयु पात्रता (Security Controls &amp; Child Safety)
              </h3>
              <p>
                डेटाबेस में सभी संग्रह <strong>Default-Deny</strong>, सख्त स्कीमा वैलिडेशन, टोकन-आधारित API प्रमाणीकरण, HTTPS एन्क्रिप्शन और सुरक्षा हेडर (XSS/MIME-sniffing सुरक्षा) से सुरक्षित हैं। MG AppStore 13 वर्ष से अधिक आयु के उपयोगकर्ताओं (या अभिभावक की देखरेख में) के लिए है; Developer Account पंजीकरण के लिए 18+ आयु या वैध कानूनी प्रतिनिधित्व अनिवार्य है। हम बच्चों को नुकसान पहुँचाने वाले किसी भी ऐप या सामग्री को शून्य-सहनशीलता नीति के तहत तुरंत हटाते हैं।
              </p>
            </section>

            <section className="space-y-2 rounded-xl bg-[#0d1424] border border-[#23314b] p-4">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <Mail size={16} className="text-emerald-400" />
                8. शिकायत निवारण अधिकारी एवं संपर्क (Grievance Officer &amp; SLA)
              </h3>
              <p>
                प्राइवेसी, डेटा सुरक्षा, कॉपीराइट या किसी ऐप की सुरक्षा से जुड़े प्रश्न/शिकायत के लिए हमारे आधिकारिक Grievance &amp; Compliance Desk से संपर्क करें (24–48 घंटों में प्रारंभिक उत्तर और अधिकतम 15 दिनों के भीतर समाधान):
              </p>
              <p className="font-mono text-xs sm:text-sm text-emerald-400 break-all">
                mgappstore989@gmail.com · gaurishankar20372@gmail.com
              </p>
            </section>

            <section className="space-y-2 rounded-xl bg-amber-500/10 border border-amber-500/30 p-4">
              <h3 className="text-base font-bold text-amber-300 flex items-center gap-2">
                <ShieldAlert size={16} className="text-amber-400 shrink-0" />
                9. टेस्टिंग चरण सूचना एवं दायित्व अस्वीकरण (Testing Phase Notice &amp; No Liability)
              </h3>
              <p className="text-[#e2e8f0]">
                यह ऐप स्टोर (MG AppStore) अभी फिलहाल में एक <strong>टेस्टिंग ऐप स्टोर (Testing App Store)</strong> है। इसलिए यदि इसके उपयोग के दौरान कोई तकनीकी त्रुटि, डेटा/सेवा संबंधी समस्या या अनजाने में कोई गलती होती है, तो यह ऐप स्टोर (MG AppStore / MG Shankar Tech) इसकी जिम्मेदारी नहीं ले सकता।
              </p>
            </section>
          </div>
        </article>
      ) : (
        <article className="rounded-2xl bg-[#111827] border border-[#23314b] p-6 sm:p-8 space-y-6 text-sm text-[#cbd5e1] leading-relaxed">
          <header className="space-y-2 border-b border-[#1e293b] pb-5">
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#60a5fa]">
              <FileText size={16} />
              <span>MG Shankar Tech · MG AppStore Terms &amp; Developer Publishing Agreement</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-extrabold text-white">
              नियम एवं शर्तें (Comprehensive Terms &amp; Conditions)
            </h2>
            <p className="text-xs text-[#94a3b8]">
              Effective &amp; Last Updated: December 28, 2026 · Version 2.0 · Governing Law: Republic of India
            </p>
          </header>

          <div className="space-y-6">
            <section className="space-y-2">
              <h3 className="text-base font-bold text-white">
                1. शर्तों की स्वीकृति, पात्रता एवं खाता सुरक्षा (Acceptance &amp; Accounts)
              </h3>
              <p>
                MG AppStore (संचालक: <strong>MG Shankar Tech</strong>) पर साइन इन करने, स्टोर ब्राउज़ करने या Developer Account बनाने पर आप इन शर्तों और हमारी Privacy Policy से कानूनी रूप से बंधे हैं। साइन-इन और डेवलपर पंजीकरण के समय स्पष्ट चेकबॉक्स स्वीकृति अनिवार्य है (स्वीकृति समय सर्वर पर रिकॉर्ड होता है)। यूज़र को सही लॉगिन विवरण देना होगा, अपने खाते व पासवर्ड की गोपनीयता बनाए रखनी होगी और किसी भी अनधिकृत एक्सेस, ऑटोमेटेड स्क्रैपिंग, रेट-लिमिट बायपास या ईमेल दुरुपयोग से बचना होगा।
              </p>
            </section>

            <section className="space-y-2">
              <h3 className="text-base font-bold text-white">
                2. ऐप/गेम डाउनलोड, होम विंडो इंस्टॉल और लाइब्रेरी नियम
              </h3>
              <ul className="space-y-1.5 list-disc pl-5">
                <li>
                  स्टोर पर केवल सुरक्षा जाँच और Admin Moderation Desk द्वारा स्वीकृत (Approved) Android ऐप्स व गेम्स ही उपलब्ध कराए जाते हैं।
                </li>
                <li>
                  यूज़र को डाउनलोड से पहले ऐप की इंटरनेट आवश्यकता (ऑनलाइन/ऑफलाइन/दोनों), डेटा शेयरिंग स्थिति, कुल डाउनलोडर्स और डेवलपर की Privacy Policy की समीक्षा करनी चाहिए।
                </li>
                <li>
                  <strong>सिंगल-इंस्टॉल लॉक व प्रबंधन:</strong> किसी ऐप या गेम को इंस्टॉल करने पर वह आपके होम विंडो और <code className="text-[#93c5fd]">My Library</code> में पिन हो जाता है (<code className="text-[#93c5fd]">Installed</code> + <code className="text-[#93c5fd]">Open</code> विकल्प के साथ)। जब तक आप उसे <code className="text-[#93c5fd]">My Library</code> या होम विंडो से अनइंस्टॉल (Uninstall) या डाउनलोड हिस्ट्री से Delete नहीं करते, तब तक उसी ऐप की डुप्लिकेट री-इंस्टॉल ब्लॉक रहेगी।
                </li>
              </ul>
            </section>

            <section className="space-y-2">
              <h3 className="text-base font-bold text-white">
                3. कम्युनिटी रेटिंग, फीडबैक कमेंट और सुरक्षा रिपोर्ट नियम
              </h3>
              <p>
                प्रत्येक साइन-इन यूज़र किसी भी पब्लिश्ड ऐप या गेम पर वास्तविक उपयोग के आधार पर 1–5 स्टार रेटिंग और 2–500 अक्षरों का फीडबैक लिख सकता है (प्रति यूज़र एक समीक्षा, जिसे अपडेट किया जा सकता है)। स्पैम, अपशब्द, घृणास्पद भाषा, भ्रामक प्रचार या झूठी सुरक्षा रिपोर्ट (<code className="text-[#93c5fd]">Report</code>) सबमिट करने पर खाता प्रतिबंधित किया जा सकता है।
              </p>
            </section>

            <section className="space-y-2">
              <h3 className="text-base font-bold text-white">
                4. डेवलपर स्टूडियो, पैकेज सत्यापन एवं सख्त पब्लिशिंग नियम
              </h3>
              <ul className="space-y-1.5 list-disc pl-5">
                <li>
                  <strong>प्रामाणिक डेवलपर पहचान:</strong> डेवलपर को वास्तविक नाम, स्टूडियो नाम, देश, सक्रिय संपर्क विवरण और सुरक्षा पासकोड देना होगा।
                </li>
                <li>
                  <strong>असली Package Name व बिल्ड अनिवार्यता:</strong> सबमिट किए जाने वाले हर ऐप/गेम में वास्तविक रिवर्स-डोमेन लोअरकेस पैकेज नाम (जैसे <code className="text-[#93c5fd]">in.yourstudio.myapp</code>), वैध संपीड़ित आइकॉन और सक्रिय{" "}
                  <code className="text-[#93c5fd]">https://</code> Privacy Policy लिंक अनिवार्य है। नकली, डमी (<code className="text-[#93c5fd]">example</code>, <code className="text-[#93c5fd]">test</code>, <code className="text-[#93c5fd]">demo</code>), Java कीवर्ड या डुप्लिकेट पैकेज नाम और नकली बिल्ड को सिस्टम अप्रूवल से पहले ही अस्वीकार कर देगा।
                </li>
                <li>
                  <strong>सुरक्षा व सामग्री प्रतिबंध (Zero-Tolerance Ban):</strong> वायरस, ट्रोजन, रैंसमवेयर, कीलॉगर, स्पाइवेयर, क्रिप्टोमाइनर, छिपी हुई स्क्रिप्ट/बाइनरी, पाइरेटेड/कॉपीराइटेड सामग्री, अवैध जुआ, धोखाधड़ी, अश्लील या हिंसक सामग्री अपलोड करना सख्त वर्जित है।
                </li>
                <li>
                  <strong>मॉडरेशन, रिवोकेशन व पूर्ण डिलीट नियम:</strong> हर नया सबमिशन और अपडेट Admin समीक्षा (Pending) से गुज़रता है। उल्लंघन पाए जाने पर Admin ऐप को Reject/Unpublish कर सकते हैं या Developer ID (<code className="text-[#93c5fd]">MG-DEV-...</code>) रद्द (Revoke) कर सकते हैं। यदि डेवलपर स्वयं किसी प्रकाशित ऐप को डिलीट करता है, तो उस ऐप से जुड़ी हर जानकारी, समीक्षाएँ व फ़ाइल पूरे स्टोर से स्थायी रूप से हट जाएँगी।
                </li>
              </ul>
            </section>

            <section className="space-y-2">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <ShieldAlert size={16} className="text-amber-400" />
                5. बौद्धिक संपदा (IP / Copyright Takedown) और मध्यस्थ सुरक्षा (Safe Harbor)
              </h3>
              <p>
                डेवलपर यह गारंटी देता है कि सबमिट किए गए ऐप/गेम, कोड, ट्रेडमार्क, आइकॉन और स्क्रीनशॉट्स पर उसके पास पूर्ण कानूनी अधिकार या लाइसेंस हैं। MG Shankar Tech (MG AppStore) सूचना प्रौद्योगिकी अधिनियम, 2000 की धारा 79 और IT (Intermediary Guidelines and Digital Media Ethics Code) Rules, 2021 के अनुरूप एक मध्यस्थ प्लेटफॉर्म के रूप में कार्य करता है। किसी थर्ड-पार्टी ऐप की आंतरिक कार्यप्रणाली, बाहरी सर्वर या डेटा प्रोसेसिंग की कानूनी जिम्मेदारी संबंधित डेवलपर की होगी। कॉपीराइट उल्लंघन या अवैध सामग्री की शिकायत मिलने पर हम त्वरित जांच कर सामग्री हटाने की कार्रवाई करेंगे।
              </p>
            </section>

            <section className="space-y-2">
              <h3 className="text-base font-bold text-white">
                6. सेवा उपलब्धता, दायित्व सीमा एवं क्षतिपूर्ति (Disclaimer &amp; Liability)
              </h3>
              <p>
                MG AppStore स्वचालित पैकेज स्कैनिंग, सर्वर सुरक्षा जाँच और मैनुअल मॉडरेशन के उच्चतम प्रयास करता है; फिर भी सेवाएँ &ldquo;जैसा है&rdquo; (As-Is / As-Available) आधार पर प्रदान की जाती हैं। कानून द्वारा अनुमत अधिकतम सीमा तक MG Shankar Tech किसी अप्रत्यक्ष, आकस्मिक या थर्ड-पार्टी ऐप के उपयोग से हुई क्षति के लिए उत्तरदायी नहीं होगा। यदि किसी डेवलपर के ऐप से किसी तृतीय पक्ष के अधिकारों या कानून का उल्लंघन होता है, तो संबंधित डेवलपर MG Shankar Tech को सभी दावों व हानि से क्षतिपूर्ति (Indemnify) करेगा।
              </p>
            </section>

            <section className="space-y-2">
              <h3 className="text-base font-bold text-white">
                7. नीति परिवर्तन, लागू कानून एवं शिकायत संपर्क (Governing Law &amp; Grievance Desk)
              </h3>
              <p className="flex items-start gap-2">
                <CheckCircle2 size={16} className="text-emerald-400 shrink-0 mt-1" />
                <span>
                  MG Shankar Tech आवश्यकता अनुसार इन शर्तों व प्राइवेसी पॉलिसी को अपडेट कर सकता है, जिसकी अद्यतन तिथि इस पेज पर दिखाई जाएगी। ये शर्तें भारत के कानूनों द्वारा शासित हैं। किसी भी कानूनी नोटिस, कॉपीराइट शिकायत, सुरक्षा रिपोर्ट या सहायता के लिए संपर्क करें:{" "}
                  <span className="font-mono text-[#60a5fa]">
                    mgappstore989@gmail.com
                  </span>{" "}
                  /{" "}
                  <span className="font-mono text-[#60a5fa]">
                    gaurishankar20372@gmail.com
                  </span>
                </span>
              </p>
            </section>
          </div>
        </article>
      )}
    </section>
  );
}
