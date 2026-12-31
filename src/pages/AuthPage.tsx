import { useState, type FormEvent } from "react";
import {
  Eye,
  EyeOff,
  KeyRound,
  LogIn,
  Mail,
  ShieldCheck,
  Store,
  User,
  UserPlus,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import type { AppRoute, User as StoreUser } from "../types/store";

interface AuthPageProps {
  onSuccess: (nextRoute: AppRoute, signedInUser: StoreUser) => void;
  onOpenLegal?: (mode: "terms" | "privacy") => void;
}

export default function AuthPage({ onSuccess, onOpenLegal }: AuthPageProps) {
  const { signInWithGoogle, continueWithEmailPassword, sendPasswordReset } =
    useAuth();

  const [authMode, setAuthMode] = useState<"login" | "signup">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [acceptedLegal, setAcceptedLegal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [needsGoogleOrReset, setNeedsGoogleOrReset] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");

  function routeAfterAuth(signedInUser: StoreUser) {
    if (signedInUser.role === "admin") onSuccess("admin", signedInUser);
    else if (signedInUser.role === "developer")
      onSuccess("developer", signedInUser);
    else onSuccess("home", signedInUser);
  }

  async function handleGoogleLogin() {
    setError("");
    setInfo("");
    setNeedsGoogleOrReset(false);
    if (!acceptedLegal) {
      setError(
        "साइन इन या लॉगिन करने से पहले कृपया MG AppStore की Terms & Conditions और Privacy Policy को स्वीकार (टिक) करें।"
      );
      return;
    }
    setSubmitting(true);
    try {
      const result = await signInWithGoogle({ acceptedLegal: true });
      if (!result.success || !result.user) {
        setError(result.message || "Google Sign-In असफल रहा।");
        return;
      }
      routeAfterAuth(result.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : "साइन इन में समस्या हुई।");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleEmailContinue(event: FormEvent) {
    event.preventDefault();
    setError("");
    setInfo("");
    setNeedsGoogleOrReset(false);
    if (!acceptedLegal) {
      setError(
        "लॉगिन या नया अकाउंट बनाने से पहले कृपया Terms & Conditions और Privacy Policy को स्वीकार (टिक) करें।"
      );
      return;
    }
    setSubmitting(true);
    try {
      const result = await continueWithEmailPassword(email, password, {
        acceptedLegal: true,
        mode: authMode,
      });
      if (!result.success || !result.user) {
        setError(result.message || "लॉगिन नहीं हो पाया।");
        setNeedsGoogleOrReset(Boolean(result.needsGoogleOrReset));
        return;
      }
      routeAfterAuth(result.user);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleResetPassword() {
    setError("");
    setInfo("");
    setResetting(true);
    try {
      const res = await sendPasswordReset(email);
      if (res.success) {
        setNeedsGoogleOrReset(false);
        setInfo(res.message);
      } else {
        setError(res.message);
      }
    } finally {
      setResetting(false);
    }
  }

  return (
    <section className="flex justify-center py-6 px-2">
      <div className="w-full max-w-md rounded-2xl bg-[#111827] border border-[#23314b] p-6 sm:p-8">
        <div className="text-center">
          <div className="w-14 h-14 mx-auto mb-4 rounded-2xl bg-gradient-to-br from-[#2563eb] to-emerald-600 text-white grid place-items-center">
            <Store size={28} />
          </div>
          <h2 className="text-2xl font-extrabold text-white">
            {authMode === "login"
              ? "Login to MG AppStore"
              : "Create MG AppStore Account"}
          </h2>
          <p className="mt-1.5 text-xs sm:text-sm text-[#94a3b8]">
            {authMode === "login"
              ? "अपने मौजूदा यूज़र, डेवलपर या एडमिन अकाउंट में लॉगिन करें।"
              : "नया यूज़र या डेवलपर अकाउंट बनाने के लिए Google या ईमेल चुनें।"}
          </p>
        </div>

        {/* Explicit Login / Create Account Switcher */}
        <div
          role="tablist"
          aria-label="Account Login or Sign Up"
          className="mt-5 grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#0a0f1c] border border-[#23314b]"
        >
          <button
            type="button"
            role="tab"
            aria-selected={authMode === "login"}
            onClick={() => {
              setAuthMode("login");
              setError("");
              setInfo("");
              setNeedsGoogleOrReset(false);
            }}
            className={`inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-lg text-xs font-bold transition-colors ${
              authMode === "login"
                ? "bg-[#2563eb] text-white"
                : "text-[#94a3b8] hover:text-white"
            }`}
          >
            <LogIn size={14} />
            Login (लॉगिन)
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={authMode === "signup"}
            onClick={() => {
              setAuthMode("signup");
              setError("");
              setInfo("");
              setNeedsGoogleOrReset(false);
            }}
            className={`inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-lg text-xs font-bold transition-colors ${
              authMode === "signup"
                ? "bg-emerald-600 text-white"
                : "text-[#94a3b8] hover:text-white"
            }`}
          >
            <UserPlus size={14} />
            Sign Up (नया अकाउंट)
          </button>
        </div>

        <label
          className={`mt-4 p-3.5 rounded-xl border flex items-start gap-3 cursor-pointer transition-colors ${
            acceptedLegal
              ? "bg-[#123d32]/40 border-emerald-500/60 text-[#d1fae5]"
              : "bg-[#0a0f1c] border-[#2d3e5e] text-[#cbd5e1] hover:border-[#3b82f6]/60"
          }`}
        >
          <input
            type="checkbox"
            checked={acceptedLegal}
            onChange={(e) => {
              setAcceptedLegal(e.target.checked);
              if (e.target.checked) setError("");
            }}
            className="mt-0.5 h-4 w-4 rounded border-[#3b82f6] bg-[#0a0f1c] text-emerald-500 focus:ring-emerald-500 shrink-0 cursor-pointer"
          />
          <span className="text-xs leading-relaxed">
            मैं MG AppStore की{" "}
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                onOpenLegal?.("terms");
              }}
              className="text-[#60a5fa] hover:underline font-semibold"
            >
              Terms &amp; Conditions
            </button>{" "}
            और{" "}
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                onOpenLegal?.("privacy");
              }}
              className="text-emerald-400 hover:underline font-semibold"
            >
              Privacy Policy &amp; Rules
            </button>{" "}
            को पढ़कर स्वीकार करता/करती हूँ। *
          </span>
        </label>

        <button
          type="button"
          onClick={() => void handleGoogleLogin()}
          disabled={submitting || !acceptedLegal}
          className="mt-4 w-full inline-flex items-center justify-center gap-2.5 px-5 py-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-bold transition-colors"
        >
          <User size={17} />
          {submitting
            ? "Please wait..."
            : authMode === "login"
              ? "Login with Google"
              : "Sign Up with Google"}
        </button>

        <div className="my-5 flex items-center gap-3 text-xs text-[#7e91b2]">
          <div className="h-px flex-1 bg-[#23314b]" />
          <span>या ईमेल व पासवर्ड से</span>
          <div className="h-px flex-1 bg-[#23314b]" />
        </div>

        {error && (
          <div className="mb-4 p-3.5 rounded-xl bg-[#421e2a] border border-[#873747] text-[#ffabb5] text-xs space-y-2.5 break-words">
            <p>{error}</p>
            <div className="flex flex-wrap items-center gap-2">
              {needsGoogleOrReset && (
                <button
                  type="button"
                  disabled={resetting}
                  onClick={() => void handleResetPassword()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#2563eb] hover:bg-[#1d4ed8] disabled:opacity-60 text-white text-[11px] font-bold"
                >
                  <KeyRound size={13} />
                  {resetting ? "Sending link..." : "पासवर्ड सेट / रीसेट लिंक भेजें"}
                </button>
              )}
              {authMode === "login" && needsGoogleOrReset && (
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode("signup");
                    setError("");
                    setNeedsGoogleOrReset(false);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold"
                >
                  <UserPlus size={13} />
                  नया अकाउंट बनाएं
                </button>
              )}
            </div>
          </div>
        )}

        {info && (
          <div className="mb-4 p-3.5 rounded-xl bg-[#123d32] border border-[#1b7654] text-[#8ef0bd] text-xs break-words">
            {info}
          </div>
        )}

        <form onSubmit={(e) => void handleEmailContinue(e)} className="space-y-3.5">
          <div>
            <label className="block text-xs font-semibold text-[#94a3b8] mb-1">
              Email / Gmail
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                setNeedsGoogleOrReset(false);
              }}
              placeholder="name@gmail.com"
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#0a0f1c] border border-[#23314b] text-sm text-white placeholder-[#7e91b2] focus:border-[#3b82f6] focus:outline-none"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-semibold text-[#94a3b8]">
                Password
              </label>
              <button
                type="button"
                disabled={resetting}
                onClick={() => void handleResetPassword()}
                className="text-[11px] text-[#60a5fa] hover:underline disabled:opacity-50"
              >
                Forgot / Set password?
              </button>
            </div>
            <div className="relative">
              <input
                type={showPassword ? "text" : "password"}
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="कम से कम 6 अक्षर"
                className="w-full pl-3.5 pr-10 py-2.5 rounded-xl bg-[#0a0f1c] border border-[#23314b] text-sm text-white placeholder-[#7e91b2] focus:border-[#3b82f6] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label="Toggle password visibility"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#7e91b2] hover:text-white"
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting || !acceptedLegal}
            className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#2563eb] hover:bg-[#1d4ed8] disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-bold transition-colors"
          >
            <Mail size={16} />
            {submitting
              ? "Verifying..."
              : authMode === "login"
                ? "Login with Email"
                : "Create Account with Email"}
          </button>
          {!acceptedLegal && (
            <p className="text-[11px] text-amber-300/90 text-center">
              लॉगिन या अकाउंट बनाने के लिए कृपया ऊपर Terms &amp; Conditions और Privacy Policy बॉक्स पर टिक करें।
            </p>
          )}
        </form>

        <div className="mt-5 pt-4 border-t border-[#23314b] text-[11px] text-[#94a3b8] flex items-center justify-center gap-2 text-center">
          <ShieldCheck size={14} className="text-emerald-400 shrink-0" />
          <span>
            {authMode === "login"
              ? "यदि आपके पास पहले से यूज़र या डेवलपर खाता है, तो ऊपर से सीधे लॉगिन करें।"
              : "नया ईमेल खाता बनाते ही कन्फर्मेशन व वेलकम ईमेल भेजा जाएगा।"}
          </span>
        </div>
      </div>
    </section>
  );
}
