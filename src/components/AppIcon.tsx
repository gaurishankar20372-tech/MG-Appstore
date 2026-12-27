import { useEffect, useState } from "react";
import { Smartphone } from "lucide-react";
import type { StoreApp } from "../types/store";
import { resolveAppIcon } from "../utils/appVisuals";

interface AppIconProps {
  app: Pick<StoreApp, "name" | "iconUrl" | "packageName" | "category">;
  size?: "sm" | "md" | "lg" | "xl";
}

const SIZE_CLASSES: Record<NonNullable<AppIconProps["size"]>, string> = {
  sm: "w-11 h-11 rounded-xl",
  md: "w-14 h-14 rounded-2xl",
  lg: "w-16 h-16 rounded-2xl",
  xl: "w-20 h-20 rounded-[22px]",
};

const GRADIENT_MAP: Record<string, string> = {
  Education: "from-blue-600 to-indigo-700",
  Games: "from-amber-500 to-orange-600",
  "AI & Technology": "from-emerald-500 to-teal-700",
  Tools: "from-slate-600 to-cyan-700",
  Business: "from-sky-600 to-blue-800",
  Productivity: "from-indigo-600 to-violet-700",
  Social: "from-pink-600 to-rose-700",
  Finance: "from-emerald-600 to-green-800",
  Entertainment: "from-violet-600 to-fuchsia-700",
  "Health & Fitness": "from-lime-600 to-emerald-700",
  Shopping: "from-orange-500 to-rose-600",
};

export default function AppIcon({ app, size = "md" }: AppIconProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const src = resolveAppIcon(app);
  const sizeClass = SIZE_CLASSES[size];
  const gradient = GRADIENT_MAP[app.category] || "from-blue-600 to-indigo-700";

  useEffect(() => {
    setImgFailed(false);
  }, [src]);

  if (src && !imgFailed) {
    return (
      <img
        key={src}
        src={src}
        alt={`${app.name} icon`}
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
        className={`${sizeClass} object-cover shrink-0 bg-[#172136] border border-white/10`}
      />
    );
  }

  return (
    <div
      className={`${sizeClass} bg-gradient-to-br ${gradient} text-white grid place-items-center shrink-0 border border-white/10`}
    >
      <Smartphone size={size === "xl" ? 32 : size === "lg" ? 26 : 22} />
    </div>
  );
}
