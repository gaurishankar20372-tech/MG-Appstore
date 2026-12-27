import { useEffect, useMemo, useState } from "react";
import { Check, Globe, Search, X } from "lucide-react";
import { useLanguage } from "../context/LanguageContext";
import { WORLD_LANGUAGES, type WorldLanguage } from "../utils/languages";

interface LanguagePickerModalProps {
  onClose: () => void;
  onSelected?: (lang: WorldLanguage) => void;
}

const POPULAR_CODES = [
  "en",
  "hi",
  "bn",
  "mr",
  "te",
  "ta",
  "gu",
  "ur",
  "es",
  "fr",
  "ar",
  "pt",
  "de",
  "ja",
  "ko",
  "zh-CN",
  "ru",
  "id",
];

export default function LanguagePickerModal({
  onClose,
  onSelected,
}: LanguagePickerModalProps) {
  const { language, selectLanguage } = useLanguage();
  const [query, setQuery] = useState("");
  const [savingCode, setSavingCode] = useState<string | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const popularLanguages = useMemo(
    () =>
      POPULAR_CODES.map((code) =>
        WORLD_LANGUAGES.find((l) => l.code === code)
      ).filter((l): l is WorldLanguage => Boolean(l)),
    []
  );

  const filteredLanguages = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return WORLD_LANGUAGES;
    return WORLD_LANGUAGES.filter(
      (lang) =>
        lang.name.toLowerCase().includes(q) ||
        lang.nativeName.toLowerCase().includes(q) ||
        lang.code.toLowerCase().includes(q) ||
        lang.region.toLowerCase().includes(q)
    );
  }, [query]);

  async function handlePick(lang: WorldLanguage) {
    setSavingCode(lang.code);
    try {
      await selectLanguage(lang.code);
      onSelected?.(lang);
      onClose();
    } finally {
      setSavingCode(null);
    }
  }

  return (
    <div
      className="fixed inset-0 z-[70] bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="world-language-picker-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[88vh] flex flex-col rounded-2xl bg-[#111827] border border-[#23314b] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-5 sm:p-6 border-b border-[#23314b] flex items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#2563eb]/15 text-[#60a5fa] grid place-items-center shrink-0">
              <Globe size={21} />
            </div>
            <div>
              <h2
                id="world-language-picker-title"
                className="text-lg font-bold text-white"
              >
                अपनी भाषा चुनें · Choose Your Language
              </h2>
              <p className="text-xs text-[#94a3b8] mt-0.5">
                दुनिया की किसी भी भाषा को चुनें — पूरा MG AppStore उसी भाषा में दिखेगा और काम करेगा।
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close language picker"
            className="p-2 rounded-xl text-[#94a3b8] hover:text-white hover:bg-[#1e293b]"
          >
            <X size={20} />
          </button>
        </div>

        <div className="p-4 sm:px-6 border-b border-[#1e293b] bg-[#0d1424] space-y-3">
          <div className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl bg-[#111827] border border-[#23314b] focus-within:border-[#3b82f6]">
            <Search size={16} className="text-[#7e91b2] shrink-0" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search any language (e.g. Hindi, English, Español, العربية, 日本語, தமிழ்)..."
              autoFocus
              className="flex-1 min-w-0 bg-transparent text-sm text-white placeholder-[#7e91b2] focus:outline-none"
            />
          </div>

          {!query.trim() && (
            <div className="space-y-1.5">
              <p className="text-[11px] font-semibold text-[#7e91b2] uppercase tracking-wider">
                Popular Languages
              </p>
              <div
                className="flex items-center gap-1.5 overflow-x-auto pb-1"
                data-no-translate="true"
              >
                {popularLanguages.map((lang) => {
                  const isActive =
                    language?.toLowerCase() === lang.code.toLowerCase();
                  return (
                    <button
                      key={`pop-${lang.code}`}
                      type="button"
                      disabled={savingCode !== null}
                      onClick={() => void handlePick(lang)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                        isActive
                          ? "bg-emerald-600 text-white"
                          : "bg-[#111827] hover:bg-[#172136] border border-[#23314b] text-[#e2e8f0]"
                      }`}
                    >
                      {lang.nativeName}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        <div
          className="flex-1 overflow-y-auto p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 gap-2.5"
          data-no-translate="true"
        >
          {filteredLanguages.length === 0 ? (
            <div className="sm:col-span-2 p-8 text-center text-sm text-[#94a3b8]">
              कोई भाषा नहीं मिली — कृपया अंग्रेज़ी या स्थानीय नाम लिखकर खोजें।
            </div>
          ) : (
            filteredLanguages.map((lang) => {
              const isSelected =
                language?.toLowerCase() === lang.code.toLowerCase();
              return (
                <button
                  key={lang.code}
                  type="button"
                  disabled={savingCode !== null}
                  onClick={() => void handlePick(lang)}
                  className={`flex items-center justify-between gap-3 p-3.5 rounded-xl border text-left transition-colors ${
                    isSelected
                      ? "bg-[#123d32]/60 border-emerald-500 text-white"
                      : "bg-[#0d1424] hover:bg-[#172136] border-[#23314b] text-[#e2e8f0]"
                  }`}
                >
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-white truncate">
                      {lang.nativeName}
                    </p>
                    <p className="text-xs text-[#94a3b8] truncate mt-0.5">
                      {lang.name} · {lang.region}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-[10px] font-mono uppercase text-[#7e91b2]">
                      {lang.code}
                    </span>
                    {isSelected && (
                      <Check size={16} className="text-emerald-400" />
                    )}
                  </div>
                </button>
              );
            })
          )}
        </div>

        <div className="px-5 py-3 border-t border-[#23314b] bg-[#0d1424] flex items-center justify-between text-xs text-[#94a3b8]">
          <span>{WORLD_LANGUAGES.length}+ World Languages Available</span>
          <button
            type="button"
            onClick={onClose}
            className="text-[#60a5fa] hover:underline font-semibold"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
