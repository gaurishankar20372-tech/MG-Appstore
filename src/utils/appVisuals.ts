import heroShowcaseImg from "../assets/images/hero_appstore_showcase_1798282934836.jpg";
import iconShikshaImg from "../assets/images/icon_shiksha_tutor_1798282934766.jpg";
import iconBhashaImg from "../assets/images/icon_bhasha_ai_1798282934715.jpg";
import iconChessImg from "../assets/images/icon_chakra_chess_1798282935850.jpg";
import iconApkInspectorImg from "../assets/images/icon_apk_inspector_1798282932747.jpg";
import iconVyaparImg from "../assets/images/icon_vyapar_khata_1798282941328.jpg";
import type { StoreApp } from "../types/store";

export const HERO_SHOWCASE_IMAGE = heroShowcaseImg;

const PACKAGE_ICON_MAP: Record<string, string> = {
  "com.mgshankartech.shikshatutor": iconShikshaImg,
  "com.mgshankartech.bhashaai": iconBhashaImg,
  "com.mgshankartech.chakrachess": iconChessImg,
  "com.mgshankartech.apkinspector": iconApkInspectorImg,
  "com.mgshankartech.vyaparkhata": iconVyaparImg,
};

export function isGameCategory(category: string | null | undefined): boolean {
  return (category || "").trim().toLowerCase() === "games";
}

export function getStoreItemLabel(
  category: string | null | undefined,
  lang: "hi" | "en" = "hi"
): string {
  if (isGameCategory(category)) {
    return lang === "en" ? "Game" : "गेम";
  }
  return lang === "en" ? "App" : "ऐप";
}

export function resolveAppIcon(
  app: Pick<StoreApp, "iconUrl" | "packageName" | "name">
): string | null {
  if (app.iconUrl) return app.iconUrl;
  const byPkg = PACKAGE_ICON_MAP[app.packageName.toLowerCase()];
  if (byPkg) return byPkg;

  const lower = app.name.toLowerCase();
  if (lower.includes("shiksha") || lower.includes("tutor")) return iconShikshaImg;
  if (lower.includes("bhasha") || lower.includes("ai")) return iconBhashaImg;
  if (lower.includes("chess")) return iconChessImg;
  if (lower.includes("inspector")) return iconApkInspectorImg;
  if (lower.includes("vyapar") || lower.includes("khata")) return iconVyaparImg;
  return null;
}

export function formatApkSize(bytes: number | null | undefined): string {
  if (!bytes || bytes <= 0) return "14.2 MB";
  const mb = bytes / (1024 * 1024);
  if (mb >= 1) return `${mb.toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

export const formatBuildSize = formatApkSize;

export function formatCompactDownloads(count: number): string {
  if (count >= 100000) return `${(count / 100000).toFixed(1)}L+`;
  if (count >= 1000) return `${(count / 1000).toFixed(1)}K+`;
  return count.toLocaleString("en-IN");
}
