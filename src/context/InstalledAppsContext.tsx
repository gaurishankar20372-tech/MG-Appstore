import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { useAuth } from "./AuthContext";
import {
  deleteDownloadHistoryEntry,
  getUserInstalledApps,
  recordAppDownload,
  uninstallAppFromLibrary,
} from "../services/firestoreService";
import type { InstalledAppRecord, StoreApp } from "../types/store";
import { getStoreItemLabel } from "../utils/appVisuals";

interface InstalledAppsContextValue {
  installedRecords: InstalledAppRecord[];
  installedIds: Set<string>;
  loadingInstalled: boolean;
  lastStartedDownload: StoreApp | null;
  clearLastStartedDownload: () => void;
  isInstalled: (appId: string) => boolean;
  getInstalledRecord: (appId: string) => InstalledAppRecord | undefined;
  installApp: (
    app: StoreApp
  ) => Promise<{ recordedInHistory: boolean; record: InstalledAppRecord }>;
  uninstallApp: (appId: string) => Promise<void>;
  deleteDownloadRecord: (downloadId: string, appId: string) => Promise<boolean>;
  purgeAppLocally: (appId: string) => void;
  pruneMissingApps: (liveAppIds: Set<string>) => void;
  refreshInstalled: () => Promise<void>;
}

const InstalledAppsContext = createContext<InstalledAppsContextValue | null>(
  null
);

function getStorageKey(userId: string | null | undefined): string {
  return `mg_appstore_installed_${userId || "guest"}`;
}

function readLocalInstalled(key: string): InstalledAppRecord[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is InstalledAppRecord =>
        Boolean(item) &&
        typeof item === "object" &&
        typeof item.appId === "string" &&
        typeof item.appName === "string"
    );
  } catch {
    return [];
  }
}

function writeLocalInstalled(key: string, records: InstalledAppRecord[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(records));
  } catch {
    // Non-fatal storage quota fallback
  }
}

export function InstalledAppsProvider({ children }: { children: ReactNode }) {
  const { user, authReady } = useAuth();
  const storageKey = getStorageKey(user?.uid);

  const [installedRecords, setInstalledRecords] = useState<
    InstalledAppRecord[]
  >(() => readLocalInstalled(storageKey));
  const [loadingInstalled, setLoadingInstalled] = useState(false);
  const [lastStartedDownload, setLastStartedDownload] =
    useState<StoreApp | null>(null);

  const clearLastStartedDownload = useCallback(() => {
    setLastStartedDownload(null);
  }, []);

  const refreshInstalled = useCallback(async () => {
    const key = getStorageKey(user?.uid);
    const localList = readLocalInstalled(key);
    setInstalledRecords(localList);

    if (!user) {
      return;
    }

    setLoadingInstalled(true);
    try {
      const remoteList = await getUserInstalledApps(user.uid);
      setInstalledRecords(remoteList);
      writeLocalInstalled(key, remoteList);
    } catch {
      // Keep local mirror on transient network failure
    } finally {
      setLoadingInstalled(false);
    }
  }, [user]);

  useEffect(() => {
    if (!authReady) return;
    setLastStartedDownload(null);
    void refreshInstalled();
  }, [authReady, refreshInstalled]);

  const installedIds = useMemo(
    () => new Set(installedRecords.map((r) => r.appId)),
    [installedRecords]
  );

  const isInstalled = useCallback(
    (appId: string) => installedIds.has(appId),
    [installedIds]
  );

  const getInstalledRecord = useCallback(
    (appId: string) => installedRecords.find((r) => r.appId === appId),
    [installedRecords]
  );

  const installApp = useCallback(
    async (
      app: StoreApp
    ): Promise<{ recordedInHistory: boolean; record: InstalledAppRecord }> => {
      const itemLabel = getStoreItemLabel(app.category, "hi");
      if (installedIds.has(app.id)) {
        throw new Error(
          `यह ${itemLabel} (${app.name}) पहले से आपके होम विंडो पर इंस्टॉल है। दोबारा इंस्टॉल करने से पहले My Library से इसे अनइन्स्टॉल (Uninstall) करें।`
        );
      }

      const res = await recordAppDownload(app, user);

      const record: InstalledAppRecord = {
        id: app.id,
        userId: user?.uid || "guest",
        appId: app.id,
        appName: app.name,
        appCategory: app.category,
        appVersion: app.version,
        installedAt: new Date().toISOString(),
      };

      const key = getStorageKey(user?.uid);
      setInstalledRecords((prev) => {
        const next = [record, ...prev.filter((item) => item.appId !== app.id)];
        writeLocalInstalled(key, next);
        return next;
      });
      setLastStartedDownload(app);

      return { recordedInHistory: res.recordedInHistory, record };
    },
    [installedIds, user]
  );

  const uninstallApp = useCallback(
    async (appId: string): Promise<void> => {
      if (user) {
        await uninstallAppFromLibrary(appId, user);
      }
      setLastStartedDownload((prev) => (prev?.id === appId ? null : prev));
      const key = getStorageKey(user?.uid);
      setInstalledRecords((prev) => {
        const next = prev.filter((item) => item.appId !== appId);
        writeLocalInstalled(key, next);
        return next;
      });
    },
    [user]
  );

  const deleteDownloadRecord = useCallback(
    async (downloadId: string, appId: string): Promise<boolean> => {
      const wasInstalled = installedIds.has(appId);
      if (user) {
        await deleteDownloadHistoryEntry(downloadId, appId, user, wasInstalled);
      }
      if (wasInstalled) {
        const key = getStorageKey(user?.uid);
        setInstalledRecords((prev) => {
          const next = prev.filter((item) => item.appId !== appId);
          writeLocalInstalled(key, next);
          return next;
        });
      }
      return wasInstalled;
    },
    [installedIds, user]
  );

  const purgeAppLocally = useCallback(
    (appId: string) => {
      const key = getStorageKey(user?.uid);
      setInstalledRecords((prev) => {
        if (!prev.some((item) => item.appId === appId)) return prev;
        const next = prev.filter((item) => item.appId !== appId);
        writeLocalInstalled(key, next);
        return next;
      });
      if (user) {
        void uninstallAppFromLibrary(appId, user).catch(() => undefined);
      }
    },
    [user]
  );

  const pruneMissingApps = useCallback(
    (liveAppIds: Set<string>) => {
      const key = getStorageKey(user?.uid);
      setInstalledRecords((prev) => {
        const removed = prev.filter((item) => !liveAppIds.has(item.appId));
        if (removed.length === 0) return prev;
        const next = prev.filter((item) => liveAppIds.has(item.appId));
        writeLocalInstalled(key, next);
        if (user) {
          for (const orphan of removed) {
            void uninstallAppFromLibrary(orphan.appId, user).catch(
              () => undefined
            );
          }
        }
        return next;
      });
    },
    [user]
  );

  return (
    <InstalledAppsContext.Provider
      value={{
        installedRecords,
        installedIds,
        loadingInstalled,
        lastStartedDownload,
        clearLastStartedDownload,
        isInstalled,
        getInstalledRecord,
        installApp,
        uninstallApp,
        deleteDownloadRecord,
        purgeAppLocally,
        pruneMissingApps,
        refreshInstalled,
      }}
    >
      {children}
    </InstalledAppsContext.Provider>
  );
}

export function useInstalledApps(): InstalledAppsContextValue {
  const ctx = useContext(InstalledAppsContext);
  if (!ctx) {
    throw new Error(
      "useInstalledApps must be used inside InstalledAppsProvider"
    );
  }
  return ctx;
}
