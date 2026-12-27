import {
  Code2,
  Download,
  Globe,
  LogOut,
  ShieldCheck,
  User as UserIcon,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import type { AppRoute } from "../types/store";

interface ProfilePageProps {
  onNavigate: (route: AppRoute) => void;
  onLogout: () => Promise<void>;
}

const ROLE_LABELS: Record<string, string> = {
  admin: "Store Administrator",
  developer: "Verified App Developer",
  user: "Store Member",
};

export default function ProfilePage({ onNavigate, onLogout }: ProfilePageProps) {
  const { user } = useAuth();
  const { language, languageInfo, setPickerOpen } = useLanguage();

  if (!user) return null;

  return (
    <section className="max-w-2xl space-y-6">
      <div className="rounded-2xl bg-[#111827] border border-[#23314b] p-6 sm:p-8">
        <div className="flex items-center gap-4 pb-6 border-b border-[#23314b]">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-[#2563eb] to-emerald-600 text-white grid place-items-center shrink-0">
            <UserIcon size={26} />
          </div>
          <div className="min-w-0">
            <h2 className="text-xl font-bold text-white truncate">{user.name}</h2>
            <p className="text-xs text-[#94a3b8] mt-1">
              {ROLE_LABELS[user.role] || user.role}
            </p>
          </div>
        </div>

        <dl className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-5 text-sm">
          <div>
            <dt className="text-xs text-[#7e91b2]">Display Name</dt>
            <dd className="mt-1 font-medium text-white">{user.name}</dd>
          </div>

          <div>
            <dt className="text-xs text-[#7e91b2]">Email Address</dt>
            <dd className="mt-1 font-medium text-white break-all">
              {user.email || "Email not available"}
            </dd>
          </div>

          <div>
            <dt className="text-xs text-[#7e91b2]">Store Role</dt>
            <dd className="mt-1 font-mono text-xs text-emerald-400 uppercase">
              {user.role}
            </dd>
          </div>

          <div>
            <dt className="text-xs text-[#7e91b2]">Developer ID</dt>
            <dd className="mt-1 font-mono text-xs text-white">
              {user.developerIdCode || "Not issued yet"}
            </dd>
          </div>

          <div>
            <dt className="text-xs text-[#7e91b2]">Country</dt>
            <dd className="mt-1 font-medium text-white">
              {user.country || "Not specified"}
            </dd>
          </div>

          <div>
            <dt className="text-xs text-[#7e91b2]">App Language</dt>
            <dd className="mt-1 flex items-center gap-2">
              <span className="font-medium text-white" data-no-translate="true">
                {language
                  ? `${languageInfo.nativeName} (${languageInfo.name})`
                  : "Default (हिन्दी / English)"}
              </span>
              <button
                type="button"
                onClick={() => setPickerOpen(true)}
                className="text-xs font-semibold text-[#60a5fa] hover:underline"
              >
                Change
              </button>
            </dd>
          </div>

          <div className="sm:col-span-2">
            <dt className="text-xs text-[#7e91b2]">Account ID</dt>
            <dd className="mt-1 font-mono text-xs text-[#94a3b8] break-all">
              {user.uid}
            </dd>
          </div>
        </dl>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => setPickerOpen(true)}
          className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#2563eb] hover:bg-[#1d4ed8] text-white text-sm font-bold transition-colors"
        >
          <Globe size={16} />
          Choose Any World Language
        </button>

        <button
          type="button"
          onClick={() => onNavigate("downloads")}
          className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-bold transition-colors"
        >
          <Download size={16} />
          My App Library
        </button>

        <button
          type="button"
          onClick={() => onNavigate("developer")}
          className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#172136] hover:bg-[#1e2b45] border border-[#23314b] text-[#e2e8f0] text-sm font-bold transition-colors"
        >
          <Code2 size={16} />
          {user.role === "user" ? "Get Developer ID" : "Developer Studio"}
        </button>

        {user.role === "admin" && (
          <button
            type="button"
            onClick={() => onNavigate("admin")}
            className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#172136] hover:bg-[#1e2b45] border border-[#23314b] text-[#e2e8f0] text-sm font-bold transition-colors"
          >
            <ShieldCheck size={16} />
            Moderation Desk
          </button>
        )}

        <button
          type="button"
          onClick={() => void onLogout()}
          className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#421e2a] hover:bg-[#572636] border border-[#873747] text-[#ffabb5] text-sm font-bold transition-colors"
        >
          <LogOut size={16} />
          Sign Out
        </button>
      </div>
    </section>
  );
}
