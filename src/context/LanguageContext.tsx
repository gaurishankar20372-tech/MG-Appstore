import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useAuth } from "./AuthContext";
import {
  detectSourceLang,
  findWorldLanguage,
  type WorldLanguage,
} from "../utils/languages";

const LOCAL_LANG_KEY = "mg_appstore_lang";
const CACHE_PREFIX = "mg_appstore_tr_v1_";
const MAX_LOCAL_CACHE_ENTRIES = 600;

interface LanguageContextValue {
  language: string | null;
  languageInfo: WorldLanguage;
  translating: boolean;
  pickerOpen: boolean;
  setPickerOpen: (open: boolean) => void;
  selectLanguage: (code: string) => Promise<void>;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

function readLocalLanguage(): string | null {
  try {
    const val = localStorage.getItem(LOCAL_LANG_KEY);
    return val && val.trim() ? val.trim() : null;
  } catch {
    return null;
  }
}

function readLangCache(langCode: string): Map<string, string> {
  const map = new Map<string, string>();
  try {
    const raw = localStorage.getItem(`${CACHE_PREFIX}${langCode.toLowerCase()}`);
    if (!raw) return map;
    const parsed = JSON.parse(raw) as Record<string, string>;
    for (const [k, v] of Object.entries(parsed)) {
      if (typeof v === "string") map.set(k, v);
    }
  } catch {
    // Ignore corrupt local cache
  }
  return map;
}

function writeLangCache(langCode: string, map: Map<string, string>) {
  try {
    const entries = Array.from(map.entries()).slice(-MAX_LOCAL_CACHE_ENTRIES);
    const obj: Record<string, string> = {};
    for (const [k, v] of entries) obj[k] = v;
    localStorage.setItem(
      `${CACHE_PREFIX}${langCode.toLowerCase()}`,
      JSON.stringify(obj)
    );
  } catch {
    // Ignore storage quota errors
  }
}

function isSkippableString(trimmed: string): boolean {
  if (!trimmed || trimmed.length > 500) return true;
  // Numbers, punctuation, versions, sizes, currencies
  if (/^[\d.,:%+\-*/·★•()[\]{}|/\\]+$/.test(trimmed)) return true;
  if (/^v?\d+(\.\d+)+(\s*[a-zA-Z0-9-]*)?$/i.test(trimmed)) return true;
  if (/^\d+(\.\d+)?\s*(KB|MB|GB|TB|bytes)$/i.test(trimmed)) return true;
  // URLs, emails, package IDs, developer codes
  if (/^(https?|virtual):\/\//i.test(trimmed)) return true;
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) return true;
  if (/^MG-(DEV|ADMIN)-[A-Z0-9-]+$/i.test(trimmed)) return true;
  if (/^[a-zA-Z][a-zA-Z0-9_]*(\.[a-zA-Z0-9_]+)+$/.test(trimmed)) return true;
  // Must contain at least one letter (Latin, Devanagari, or other script)
  if (!/[a-zA-Z\u0900-\u097F]/.test(trimmed)) return true;
  return false;
}

function needsTranslationForTarget(trimmed: string, targetLang: string): boolean {
  const lower = targetLang.toLowerCase();
  if (lower === "en") {
    return /[\u0900-\u097F]/.test(trimmed);
  }
  if (lower === "hi") {
    return /[a-zA-Z]/.test(trimmed);
  }
  return true;
}

function isNodeExcluded(node: Node): boolean {
  const el =
    node.nodeType === Node.ELEMENT_NODE
      ? (node as Element)
      : node.parentElement;
  if (!el) return true;
  if (
    el.closest(
      '[data-no-translate="true"], code, pre, script, style, noscript, svg, textarea'
    )
  ) {
    return true;
  }
  // Never alter text inside <option> only if excluded? Actually <option> text is safe too!
  return false;
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const { user, savePreferredLanguage } = useAuth();
  const [language, setLanguage] = useState<string | null>(readLocalLanguage);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [translating, setTranslating] = useState(false);

  const originalTextMapRef = useRef(new WeakMap<Text, string>());
  const appliedTextMapRef = useRef(new WeakMap<Text, string>());
  const originalAttrMapRef = useRef(new WeakMap<Element, Record<string, string>>());
  const appliedAttrMapRef = useRef(new WeakMap<Element, Record<string, string>>());
  const cacheMapRef = useRef<Map<string, Map<string, string>>>(new Map());
  const pendingTextsRef = useRef<Set<string>>(new Set());
  const inFlightTextsRef = useRef<Set<string>>(new Set());
  const debounceTimerRef = useRef<number | null>(null);
  const activeBatchIdRef = useRef(0);
  const isMutatingRef = useRef(false);
  const activeLanguageRef = useRef<string | null>(language);

  useEffect(() => {
    activeLanguageRef.current = language;
  }, [language]);

  const prevUidRef = useRef<string | null>(null);

  // Sync user's saved Firestore preferredLanguage on sign-in or account switch
  useEffect(() => {
    const currentUid = user?.uid || null;
    if (currentUid && user?.preferredLanguage) {
      setLanguage(user.preferredLanguage);
      try {
        localStorage.setItem(LOCAL_LANG_KEY, user.preferredLanguage);
      } catch {
        // ignore
      }
    } else if (
      currentUid &&
      prevUidRef.current &&
      prevUidRef.current !== currentUid &&
      !user?.preferredLanguage
    ) {
      // Switched to another account that has no saved preference -> reset to default
      setLanguage(null);
      try {
        localStorage.removeItem(LOCAL_LANG_KEY);
      } catch {
        // ignore
      }
    }
    prevUidRef.current = currentUid;
  }, [user?.uid, user?.preferredLanguage]);

  const getLangCache = useCallback((langCode: string): Map<string, string> => {
    const key = langCode.toLowerCase();
    let map = cacheMapRef.current.get(key);
    if (!map) {
      map = readLangCache(key);
      cacheMapRef.current.set(key, map);
    }
    return map;
  }, []);

  const applyTranslationsNow = useCallback(
    (targetLang: string | null) => {
      if (typeof document === "undefined" || !document.body) return;

      isMutatingRef.current = true;
      const cache = targetLang ? getLangCache(targetLang) : null;
      const missing: string[] = [];

      const processTextNode = (node: Text) => {
        if (isNodeExcluded(node)) return;
        const currentVal = node.nodeValue || "";
        const prevApplied = appliedTextMapRef.current.get(node);

        if (prevApplied === undefined || currentVal !== prevApplied) {
          originalTextMapRef.current.set(node, currentVal);
        }

        const orig = originalTextMapRef.current.get(node) ?? currentVal;
        if (!targetLang || !cache) {
          if (currentVal !== orig) {
            node.nodeValue = orig;
          }
          appliedTextMapRef.current.delete(node);
          return;
        }

        const leading = orig.match(/^\s*/)?.[0] || "";
        const trailing = orig.match(/\s*$/)?.[0] || "";
        const trimmed = orig.trim();

        if (
          isSkippableString(trimmed) ||
          !needsTranslationForTarget(trimmed, targetLang)
        ) {
          if (currentVal !== orig) {
            node.nodeValue = orig;
          }
          appliedTextMapRef.current.set(node, orig);
          return;
        }

        const cached = cache.get(trimmed);
        if (cached) {
          const nextVal = `${leading}${cached}${trailing}`;
          if (currentVal !== nextVal) {
            node.nodeValue = nextVal;
          }
          appliedTextMapRef.current.set(node, nextVal);
        } else if (
          !pendingTextsRef.current.has(trimmed) &&
          !inFlightTextsRef.current.has(`${targetLang.toLowerCase()}::${trimmed}`)
        ) {
          missing.push(trimmed);
        }
      };

      const processElementAttrs = (el: Element) => {
        if (isNodeExcluded(el)) return;
        const attrsToCheck = ["placeholder", "aria-label"] as const;
        for (const attr of attrsToCheck) {
          const currentVal = el.getAttribute(attr);
          if (!currentVal) continue;

          const origMap = originalAttrMapRef.current.get(el) || {};
          const appliedMap = appliedAttrMapRef.current.get(el) || {};

          if (appliedMap[attr] === undefined || currentVal !== appliedMap[attr]) {
            origMap[attr] = currentVal;
            originalAttrMapRef.current.set(el, origMap);
          }

          const orig = origMap[attr] ?? currentVal;
          if (!targetLang || !cache) {
            if (currentVal !== orig) el.setAttribute(attr, orig);
            delete appliedMap[attr];
            appliedAttrMapRef.current.set(el, appliedMap);
            continue;
          }

          const trimmed = orig.trim();
          if (
            isSkippableString(trimmed) ||
            !needsTranslationForTarget(trimmed, targetLang)
          ) {
            appliedMap[attr] = orig;
            appliedAttrMapRef.current.set(el, appliedMap);
            continue;
          }

          const cached = cache.get(trimmed);
          if (cached) {
            if (currentVal !== cached) el.setAttribute(attr, cached);
            appliedMap[attr] = cached;
            appliedAttrMapRef.current.set(el, appliedMap);
          } else if (
            !pendingTextsRef.current.has(trimmed) &&
            !inFlightTextsRef.current.has(`${targetLang.toLowerCase()}::${trimmed}`)
          ) {
            missing.push(trimmed);
          }
        }
      };

      try {
        const walker = document.createTreeWalker(
          document.body,
          NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT
        );
        let current: Node | null = walker.currentNode;
        while (current) {
          if (current.nodeType === Node.TEXT_NODE) {
            processTextNode(current as Text);
          } else if (current.nodeType === Node.ELEMENT_NODE) {
            processElementAttrs(current as Element);
          }
          current = walker.nextNode();
        }
      } finally {
        isMutatingRef.current = false;
      }

      if (!targetLang || missing.length === 0) return;

      for (const item of missing) pendingTextsRef.current.add(item);

      if (debounceTimerRef.current) {
        window.clearTimeout(debounceTimerRef.current);
      }

      debounceTimerRef.current = window.setTimeout(async () => {
        const batchLang = activeLanguageRef.current;
        if (!batchLang) {
          pendingTextsRef.current.clear();
          return;
        }

        const queue = Array.from(pendingTextsRef.current);
        pendingTextsRef.current.clear();
        if (queue.length === 0) return;

        const langPrefix = `${batchLang.toLowerCase()}::`;
        const batchId = ++activeBatchIdRef.current;
        for (const q of queue) inFlightTextsRef.current.add(`${langPrefix}${q}`);
        setTranslating(true);

        try {
          const langCache = getLangCache(batchLang);
          for (let i = 0; i < queue.length; i += 40) {
            if (activeLanguageRef.current !== batchLang) break;
            const slice = queue.slice(i, i + 40);
            const payload = slice.map((text) => ({
              text,
              sourceLang: detectSourceLang(text),
            }));

            const response = await fetch("/api/translate", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                targetLang: batchLang,
                items: payload,
              }),
            });

            if (response.ok) {
              const data = (await response.json()) as {
                translations?: Record<string, string>;
              };
              const entries = Object.entries(data.translations || {});
              for (const [orig, tr] of entries) {
                if (typeof tr === "string" && tr.trim()) {
                  langCache.set(orig, tr.trim());
                }
              }
              writeLangCache(batchLang, langCache);
              if (activeLanguageRef.current === batchLang) {
                applyTranslationsNow(batchLang);
              }
            }
          }
        } catch {
          // Keep original text cleanly if network offline
        } finally {
          for (const q of queue) {
            inFlightTextsRef.current.delete(`${langPrefix}${q}`);
          }
          if (batchId === activeBatchIdRef.current) {
            setTranslating(false);
          }
        }
      }, 65);
    },
    [getLangCache]
  );

  // Apply language direction + trigger translation & MutationObserver
  useEffect(() => {
    const info = findWorldLanguage(language);
    if (typeof document !== "undefined") {
      document.documentElement.lang = language || "hi";
      document.documentElement.dir = language ? info.dir : "ltr";
    }

    pendingTextsRef.current.clear();
    applyTranslationsNow(language);

    if (!language || typeof document === "undefined" || !document.body) {
      return;
    }

    let rafId = 0;
    const observer = new MutationObserver(() => {
      if (isMutatingRef.current) return;
      if (rafId) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        applyTranslationsNow(activeLanguageRef.current);
      });
    });

    observer.observe(document.body, {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true,
      attributeFilter: ["placeholder", "aria-label"],
    });

    return () => {
      observer.disconnect();
      if (rafId) cancelAnimationFrame(rafId);
      if (debounceTimerRef.current) {
        window.clearTimeout(debounceTimerRef.current);
        debounceTimerRef.current = null;
      }
    };
  }, [applyTranslationsNow, language]);

  const selectLanguage = useCallback(
    async (code: string) => {
      const clean = code.trim();
      setLanguage(clean);
      try {
        localStorage.setItem(LOCAL_LANG_KEY, clean);
      } catch {
        // ignore
      }
      await savePreferredLanguage(clean);
    },
    [savePreferredLanguage]
  );

  const languageInfo = findWorldLanguage(language);

  return (
    <LanguageContext.Provider
      value={{
        language,
        languageInfo,
        translating,
        pickerOpen,
        setPickerOpen,
        selectLanguage,
      }}
    >
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error("useLanguage must be used inside LanguageProvider");
  }
  return ctx;
}
