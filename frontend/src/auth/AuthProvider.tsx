import {
  applyActionCode,
  browserLocalPersistence,
  browserSessionPersistence,
  confirmPasswordReset,
  createUserWithEmailAndPassword,
  deleteUser,
  EmailAuthProvider,
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  reauthenticateWithCredential,
  reauthenticateWithPopup,
  sendEmailVerification,
  sendPasswordResetEmail,
  setPersistence,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updatePassword,
  verifyPasswordResetCode,
  type Auth,
  type User,
} from "firebase/auth";
import { useQueryClient } from "@tanstack/react-query";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { setTokenProvider, DemoModeError } from "@/api/client";
import { userApi } from "@/api/endpoints";
import { env } from "@/config/env";
import { firebaseApp } from "@/config/firebase";
import i18n from "@/i18n";

export type AuthStatus = "loading" | "signedIn" | "signedOut";

/** Firebase error codes the forms show next to a field; anything else surfaces as a toast. */
export type FieldAuthError =
  | "auth/wrong-password"
  | "auth/invalid-credential"
  | "auth/user-not-found"
  | "auth/email-already-in-use"
  | "auth/invalid-email"
  | "auth/too-many-requests";

const FIELD_ERRORS: FieldAuthError[] = [
  "auth/wrong-password",
  "auth/invalid-credential",
  "auth/user-not-found",
  "auth/email-already-in-use",
  "auth/invalid-email",
  "auth/too-many-requests",
];

const codeOf = (e: unknown) => (typeof e === "object" && e && "code" in e ? String((e as { code: unknown }).code) : "");
const asFieldError = (e: unknown): FieldAuthError => {
  const code = codeOf(e);
  if ((FIELD_ERRORS as string[]).includes(code)) return code as FieldAuthError;
  throw e;
};

interface AuthValue {
  status: AuthStatus;
  user: User | null;
  email: string;
  provider: string | null;
  emailVerified: boolean;
  login: (email: string, password: string, remember: boolean) => Promise<FieldAuthError | null>;
  register: (email: string, password: string) => Promise<FieldAuthError | null>;
  loginWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
  resetPassword: (email: string) => Promise<FieldAuthError | null>;
  verifyResetCode: (code: string) => Promise<boolean>;
  confirmReset: (code: string, password: string) => Promise<void>;
  applyVerificationCode: (code: string) => Promise<boolean>;
  changePassword: (oldPassword: string, newPassword: string) => Promise<FieldAuthError | null>;
  deleteAccount: (password?: string) => Promise<FieldAuthError | null>;
  sendVerificationEmail: () => Promise<void>;
  reloadUser: () => Promise<boolean>;
}

const AuthContext = createContext<AuthValue | null>(null);

function demoValue(): AuthValue {
  const fail = () => Promise.reject(new DemoModeError());
  return {
    status: "signedIn",
    user: null,
    email: "demo@fintrack.app",
    provider: "password",
    emailVerified: true,
    login: fail,
    register: fail,
    loginWithGoogle: fail,
    logout: fail,
    resetPassword: fail,
    verifyResetCode: fail,
    confirmReset: fail,
    applyVerificationCode: fail,
    changePassword: fail,
    deleteAccount: fail,
    sendVerificationEmail: fail,
    reloadUser: () => Promise.resolve(true),
  };
}

function FirebaseAuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const auth: Auth = useMemo(() => getAuth(firebaseApp!), []);
  const [user, setUser] = useState<User | null>(null);
  const [status, setStatus] = useState<AuthStatus>("loading");
  const [version, setVersion] = useState(0);

  useEffect(() => {
    auth.languageCode = i18n.language;
    const onLang = (lng: string) => (auth.languageCode = lng);
    i18n.on("languageChanged", onLang);
    setTokenProvider(async () => (auth.currentUser ? auth.currentUser.getIdToken() : null));
    const unsubscribe = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setStatus(u ? "signedIn" : "signedOut");
      if (!u) queryClient.clear();
    });
    return () => {
      unsubscribe();
      i18n.off("languageChanged", onLang);
    };
  }, [auth, queryClient]);

  const login = useCallback(
    async (email: string, password: string, remember: boolean) => {
      try {
        queryClient.clear();
        await setPersistence(auth, remember ? browserLocalPersistence : browserSessionPersistence);
        await signInWithEmailAndPassword(auth, email, password);
        return null;
      } catch (e) {
        return asFieldError(e);
      }
    },
    [auth, queryClient],
  );

  const value = useMemo<AuthValue>(
    () => ({
      status,
      user,
      email: user?.email ?? "",
      provider: user?.providerData[0]?.providerId ?? null,
      emailVerified: !!user?.emailVerified,
      login,
      register: async (email, password) => {
        try {
          await setPersistence(auth, browserLocalPersistence);
          await createUserWithEmailAndPassword(auth, email, password);
          return null;
        } catch (e) {
          return asFieldError(e);
        }
      },
      loginWithGoogle: async () => {
        try {
          queryClient.clear();
          await signInWithPopup(auth, new GoogleAuthProvider());
        } catch (e) {
          if (["auth/popup-closed-by-user", "auth/cancelled-popup-request"].includes(codeOf(e))) return;
          throw e;
        }
      },
      logout: async () => {
        await signOut(auth);
        queryClient.clear();
      },
      resetPassword: async (email) => {
        try {
          await sendPasswordResetEmail(auth, email);
          return null;
        } catch (e) {
          return asFieldError(e);
        }
      },
      verifyResetCode: async (code) => {
        try {
          await verifyPasswordResetCode(auth, code);
          return true;
        } catch {
          return false;
        }
      },
      confirmReset: (code, password) => confirmPasswordReset(auth, code, password),
      applyVerificationCode: async (code) => {
        try {
          await applyActionCode(auth, code);
          await auth.currentUser?.reload();
          // The cached ID token still says email_verified=false; the API needs a fresh one.
          await auth.currentUser?.getIdToken(true);
          setVersion((v) => v + 1);
          return true;
        } catch (e) {
          if (["auth/invalid-action-code", "auth/expired-action-code"].includes(codeOf(e))) return false;
          throw e;
        }
      },
      changePassword: async (oldPassword, newPassword) => {
        if (!auth.currentUser?.email) return "auth/user-not-found";
        try {
          await reauthenticateWithCredential(auth.currentUser, EmailAuthProvider.credential(auth.currentUser.email, oldPassword));
          await updatePassword(auth.currentUser, newPassword);
          return null;
        } catch (e) {
          return asFieldError(e);
        }
      },
      deleteAccount: async (password) => {
        const current = auth.currentUser;
        if (!current) return "auth/user-not-found";
        try {
          if (current.providerData[0]?.providerId === "google.com") await reauthenticateWithPopup(current, new GoogleAuthProvider());
          else await reauthenticateWithCredential(current, EmailAuthProvider.credential(current.email ?? "", password ?? ""));
          await userApi.delete();
          await deleteUser(current);
          queryClient.clear();
          return null;
        } catch (e) {
          return asFieldError(e);
        }
      },
      sendVerificationEmail: async () => {
        if (!auth.currentUser) return;
        await sendEmailVerification(auth.currentUser);
        await userApi.setMailVerificationSent();
      },
      reloadUser: async () => {
        await auth.currentUser?.reload();
        await auth.currentUser?.getIdToken(true);
        setVersion((v) => v + 1);
        return !!auth.currentUser?.emailVerified;
      },
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [auth, login, queryClient, status, user, version],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

const DEMO_AUTH = env.demo ? demoValue() : null;

export function AuthProvider({ children }: { children: ReactNode }) {
  if (DEMO_AUTH) return <AuthContext.Provider value={DEMO_AUTH}>{children}</AuthContext.Provider>;
  return <FirebaseAuthProvider>{children}</FirebaseAuthProvider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
