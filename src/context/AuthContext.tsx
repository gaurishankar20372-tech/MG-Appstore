import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
} from "firebase/auth";
import { auth, googleProvider } from "../firebase";
import {
  ensureUserProfile,
  updateUserPreferredLanguage,
} from "../services/firestoreService";
import type { AuthResult, User } from "../types/store";

interface AuthContextValue {
  user: User | null;
  authReady: boolean;
  loading: boolean;
  isAuthenticated: boolean;
  signInWithGoogle: (options?: { acceptedLegal?: boolean }) => Promise<AuthResult>;
  continueWithEmailPassword: (
    email: string,
    password: string,
    options?: { acceptedLegal?: boolean; mode?: "login" | "signup" | "auto" }
  ) => Promise<AuthResult>;
  sendPasswordReset: (
    email: string
  ) => Promise<{ success: boolean; message: string }>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
  savePreferredLanguage: (code: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function getFirebaseErrorCode(err: unknown): string {
  return typeof err === "object" && err !== null && "code" in err
    ? String((err as { code?: unknown }).code || "")
    : "";
}

function mapFirebaseAuthError(err: unknown): string {
  const code = getFirebaseErrorCode(err);

  switch (code) {
    case "auth/operation-not-allowed":
      return "Firebase Console में Email/Password Sign-In अभी चालू नहीं है। कृपया Authentication → Sign-in method में Email/Password Enable करें।";
    case "auth/weak-password":
      return "पासवर्ड कम से कम 6 अक्षरों का होना चाहिए।";
    case "auth/invalid-email":
      return "कृपया मान्य Gmail/ईमेल पता दर्ज करें।";
    case "auth/too-many-requests":
      return "बहुत अधिक प्रयास किए गए। कृपया कुछ मिनट बाद पुनः प्रयास करें।";
    case "auth/popup-closed-by-user":
      return "Google साइन-इन विंडो बंद कर दी गई। पुनः प्रयास करें।";
    case "auth/network-request-failed":
      return "इंटरनेट या सर्वर कनेक्शन उपलब्ध नहीं है। कृपया नेटवर्क जांचकर पुनः प्रयास करें।";
    default:
      return err instanceof Error ? err.message : "Authentication में समस्या आई।";
  }
}

function deriveNameFromEmail(email: string): string {
  const local = email.split("@")[0] || "MG Store User";
  const cleaned = local.replace(/[._-]+/g, " ").trim();
  return cleaned || "MG Store User";
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [loading, setLoading] = useState(true);

  const syncProfile = useCallback(async () => {
    const current = auth.currentUser;
    if (!current) {
      setUser(null);
      return;
    }
    const profile = await ensureUserProfile(current);
    setUser(profile);
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      try {
        if (firebaseUser) {
          const profile = await ensureUserProfile(firebaseUser);
          setUser(profile);
        } else {
          setUser(null);
        }
      } catch (err) {
        console.error("Failed to sync user profile:", err);
        setUser(null);
      } finally {
        setAuthReady(true);
        setLoading(false);
      }
    });

    return unsubscribe;
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const handleOnline = () => {
      void syncProfile().catch(() => {
        // Keep current user state if reconnect sync still hits transient error
      });
    };
    window.addEventListener("online", handleOnline);
    return () => window.removeEventListener("online", handleOnline);
  }, [syncProfile]);

  const signInWithGoogle = useCallback(
    async (options?: { acceptedLegal?: boolean }): Promise<AuthResult> => {
      if (!options?.acceptedLegal) {
        return {
          success: false,
          message:
            "साइन इन करने से पहले कृपया MG AppStore की Terms & Conditions और Privacy Policy को स्वीकार करें।",
        };
      }
      try {
        const credential = await signInWithPopup(auth, googleProvider);
        const profile = await ensureUserProfile(credential.user, undefined, {
          acceptedLegal: true,
        });
        setUser(profile);
        return { success: true, user: profile };
      } catch (err) {
        return { success: false, message: mapFirebaseAuthError(err) };
      }
    },
    []
  );

  const continueWithEmailPassword = useCallback(
    async (
      email: string,
      password: string,
      options?: { acceptedLegal?: boolean; mode?: "login" | "signup" | "auto" }
    ): Promise<AuthResult> => {
      if (!options?.acceptedLegal) {
        return {
          success: false,
          message:
            "साइन इन या अकाउंट बनाने से पहले कृपया MG AppStore की Terms & Conditions और Privacy Policy को स्वीकार करें।",
        };
      }
      const cleanEmail = email.trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
        return {
          success: false,
          message: "कृपया एक मान्य Gmail/ईमेल पता दर्ज करें।",
        };
      }
      if (password.length < 6) {
        return {
          success: false,
          message: "पासवर्ड कम से कम 6 अक्षरों का होना चाहिए।",
        };
      }

      const mode = options?.mode ?? "auto";

      try {
        const credential = await signInWithEmailAndPassword(
          auth,
          cleanEmail,
          password
        );
        const profile = await ensureUserProfile(credential.user, undefined, {
          acceptedLegal: true,
        });
        setUser(profile);
        return { success: true, user: profile };
      } catch (signInErr) {
        const code = getFirebaseErrorCode(signInErr);
        const isCredentialMiss =
          code === "auth/invalid-credential" ||
          code === "auth/user-not-found" ||
          code === "auth/wrong-password";

        if (!isCredentialMiss) {
          return { success: false, message: mapFirebaseAuthError(signInErr) };
        }

        if (mode === "login") {
          return {
            success: false,
            needsGoogleOrReset: true,
            message:
              code === "auth/user-not-found"
                ? "इस ईमेल से कोई अकाउंट नहीं मिला। नया अकाउंट बनाने के लिए 'Create Account (Sign Up)' टैब चुनें, या ऊपर 'Login with Google' से लॉगिन करें।"
                : "ईमेल या पासवर्ड गलत है (या यह Gmail Google Login से जुड़ा है)। कृपया सही पासवर्ड डालें, नया अकाउंट बनाएं, या 'Login with Google' / पासवर्ड रीसेट का उपयोग करें।",
          };
        }

        // Automatically create account if this email has never been registered before
        try {
          const created = await createUserWithEmailAndPassword(
            auth,
            cleanEmail,
            password
          );
          const derivedName = deriveNameFromEmail(cleanEmail);
          await updateProfile(created.user, { displayName: derivedName });
          void sendEmailVerification(created.user).catch(() => {});
          const profile = await ensureUserProfile(created.user, derivedName, {
            acceptedLegal: true,
          });
          setUser(profile);
          return { success: true, user: profile };
        } catch (createErr) {
          const createCode = getFirebaseErrorCode(createErr);
          if (createCode === "auth/email-already-in-use") {
            return {
              success: false,
              needsGoogleOrReset: true,
              message:
                "यह Gmail पहले से MG AppStore में Google Sign-In से जुड़ा है (या इसका पासवर्ड अलग है)। ऊपर 'Continue with Google' से सीधे 1-टैप में लॉगिन करें, या नीचे 'पासवर्ड सेट / रीसेट लिंक भेजें' दबाएं।",
            };
          }
          return { success: false, message: mapFirebaseAuthError(createErr) };
        }
      }
    },
    []
  );

  const sendPasswordReset = useCallback(async (email: string) => {
    const cleanEmail = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return {
        success: false,
        message: "कृपया पहले ऊपर एक मान्य Gmail/ईमेल पता दर्ज करें।",
      };
    }
    try {
      await sendPasswordResetEmail(auth, cleanEmail);
      return {
        success: true,
        message: `${cleanEmail} पर पासवर्ड सेट / रीसेट करने का लिंक भेज दिया गया है। ईमेल खोलकर नया पासवर्ड सेट करें, फिर यहाँ उसी पासवर्ड से लॉगिन करें।`,
      };
    } catch (err) {
      return { success: false, message: mapFirebaseAuthError(err) };
    }
  }, []);

  const logout = useCallback(async () => {
    await signOut(auth);
    setUser(null);
  }, []);

  const savePreferredLanguage = useCallback(
    async (code: string) => {
      const currentUid = auth.currentUser?.uid || user?.uid;
      setUser((prev) => (prev ? { ...prev, preferredLanguage: code } : prev));
      if (currentUid) {
        await updateUserPreferredLanguage(currentUid, code);
      }
    },
    [user?.uid]
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        authReady,
        loading,
        isAuthenticated: Boolean(user),
        signInWithGoogle,
        continueWithEmailPassword,
        sendPasswordReset,
        logout,
        refreshUser: syncProfile,
        savePreferredLanguage,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside AuthProvider");
  }
  return ctx;
}
