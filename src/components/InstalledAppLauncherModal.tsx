import { useEffect } from "react";
import { CheckCircle2, Trash2, X } from "lucide-react";
import { getStoreItemLabel } from "../utils/appVisuals";
import AppIcon from "./AppIcon";

export interface InstalledAppLauncherModalProps {
  appId: string;
  appName: string;
  appCategory: string;
  appVersion: string;
  iconUrl?: string | null;
  packageName?: string;
  uninstalling?: boolean;
  onClose: () => void;
  onViewDetails?: () => void;
  onOpenLibrary?: () => void;
  onUninstall?: () => void | Promise<void>;
}

export default function InstalledAppLauncherModal({
  appName,
  appCategory,
  appVersion,
  iconUrl = null,
  packageName = "",
  uninstalling = false,
  onClose,
  onViewDetails,
  onOpenLibrary,
  onUninstall,
}: InstalledAppLauncherModalProps) {
  const itemTypeEn = getStoreItemLabel(appCategory, "en");
  const itemTypeHi = getStoreItemLabel(appCategory, "hi");

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-[70] bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="installed-launcher-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl bg-[#111827] border border-emerald-500/40 p-6 space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3.5 min-w-0">
            <AppIcon
              app={{
                name: appName,
                iconUrl,
                packageName,
                category: appCategory,
              }}
              size="lg"
            />
            <div className="min-w-0">
              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-400">
                <CheckCircle2 size={12} />
                Installed · Open
              </span>
              <h4
                id="installed-launcher-title"
                className="text-lg font-bold text-white truncate mt-0.5"
              >
                {appName}
              </h4>
              <p className="text-xs text-[#94a3b8]">
                {appCategory} · {itemTypeEn} · v{appVersion}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close launcher"
            className="p-2 rounded-xl text-[#94a3b8] hover:text-white hover:bg-[#1e293b]"
          >
            <X size={18} />
          </button>
        </div>

        <div className="p-4 rounded-xl bg-[#0a0f1c] border border-[#23314b] text-xs text-[#cbd5e1] leading-relaxed space-y-1.5">
          <p className="font-semibold text-white">
            {appName} ({itemTypeHi}) खुल चुका है और आपके होम विंडो पर सक्रिय है।
          </p>
          <p className="text-[#94a3b8]">
            यदि आपने इसकी Android इंस्टॉलर फ़ाइल फ़ोन में सेव की है, तो आप इसे डिवाइस के ऐप ड्रॉअर या डाउनलोड फ़ोल्डर से भी खोल सकते हैं। जब तक आप इसे My Library या Download History से Uninstall / Delete नहीं करेंगे, यह री-इंस्टॉल के लिए लॉक रहेगा।
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2.5">
          {onViewDetails && (
            <button
              type="button"
              onClick={onViewDetails}
              className="px-3.5 py-2 rounded-xl bg-[#172136] hover:bg-[#1e2b45] border border-[#23314b] text-xs font-semibold text-[#e2e8f0]"
            >
              View Details
            </button>
          )}
          {onOpenLibrary && (
            <button
              type="button"
              onClick={onOpenLibrary}
              className="px-3.5 py-2 rounded-xl bg-[#2563eb] hover:bg-[#1d4ed8] text-xs font-bold text-white"
            >
              My Library
            </button>
          )}
          {onUninstall && (
            <button
              type="button"
              disabled={uninstalling}
              onClick={() => void onUninstall()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#a83245] hover:bg-[#c43d52] disabled:opacity-50 text-xs font-bold text-white"
            >
              <Trash2 size={13} />
              {uninstalling ? "Uninstalling..." : "Uninstall"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
