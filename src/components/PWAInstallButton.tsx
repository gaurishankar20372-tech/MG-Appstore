import { useEffect, useState } from "react";
import { Share, Smartphone, X } from "lucide-react";
import { usePWAInstall } from "../hooks/usePWAInstall";

interface PWAInstallButtonProps {
  variant?: "header" | "menu";
  onInstalled?: () => void;
}

export default function PWAInstallButton({
  variant = "header",
  onInstalled,
}: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  useEffect(() => {
    if (!showIOSGuide) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setShowIOSGuide(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [showIOSGuide]);

  if (isInstalled) {
    return null;
  }

  async function handleInstallClick() {
    const accepted = await install();
    if (accepted) {
      onInstalled?.();
    }
  }

  if (isInstallable) {
    if (variant === "menu") {
      return (
        <button
          type="button"
          onClick={() => void handleInstallClick()}
          className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold text-emerald-300 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 transition-colors"
        >
          <Smartphone size={18} className="text-emerald-400 shrink-0" />
          Install MG AppStore App
        </button>
      );
    }

    return (
      <button
        type="button"
        onClick={() => void handleInstallClick()}
        aria-label="Install MG AppStore App"
        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/40 text-emerald-300 text-xs font-bold transition-colors whitespace-nowrap shrink-0"
      >
        <Smartphone size={15} className="shrink-0" />
        <span className="hidden sm:inline">Install App</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className={
            variant === "menu"
              ? "w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold text-emerald-300 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 transition-colors"
              : "inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#172136] hover:bg-[#1e2b45] border border-[#2a3957] text-[#e2e8f0] text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
          }
        >
          <Smartphone size={15} className="text-emerald-400 shrink-0" />
          <span>{variant === "menu" ? "Install MG AppStore App" : "Install App"}</span>
        </button>

        {showIOSGuide && (
          <div
            className="fixed inset-0 z-[70] bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="ios-pwa-title"
            onClick={() => setShowIOSGuide(false)}
          >
            <div
              className="w-full max-w-sm rounded-2xl bg-[#111827] border border-[#23314b] p-6 space-y-4"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between gap-3">
                <h3 id="ios-pwa-title" className="text-base font-bold text-white">
                  iPhone / iPad पर इंस्टॉल करें
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="Close install guide"
                  className="p-1.5 rounded-lg text-[#94a3b8] hover:text-white hover:bg-[#1e293b]"
                >
                  <X size={18} />
                </button>
              </div>
              <ol className="space-y-2 text-xs sm:text-sm text-[#cbd5e1] list-decimal list-inside">
                <li>
                  Safari में नीचे दिए{" "}
                  <strong className="inline-flex items-center gap-1 text-white">
                    Share <Share size={13} />
                  </strong>{" "}
                  बटन पर टैप करें।
                </li>
                <li>
                  नीचे स्क्रॉल करके{" "}
                  <strong className="text-white">Add to Home Screen</strong> चुनें।
                </li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="w-full py-2.5 rounded-xl bg-[#2563eb] hover:bg-[#1d4ed8] text-white text-xs font-bold"
              >
                समझ गया
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}
