"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  type ReactNode,
} from "react";
import { supabase } from "@/lib/supabaseClient";
import { isAllowedEmail } from "@/lib/allowedEmail";
import { rateLimitMessage, verifyOtpErrorMessage } from "@/lib/otpErrors";
import { reconnectChatSocket, startChatSession, stopChatSocket, syncChatVisibility, suspendChatSocket } from "@/lib/socket";
import { authGeneration, beginAuthTransition, endAuthTransition, isProtectedPath, sessionJson } from "@/lib/authLifecycle";
import {clearExploreData} from '@/lib/exploreStore';
import {clearYouCache} from '@/lib/youCache';
import {clearPageCaches} from '@/lib/pageCache';
import Link from "next/link";
import { usePathname } from "next/navigation";

interface CheckEmailOutcome {
  exists: boolean;
  blocked: boolean;
  error: string | null;
}

interface AuthContextValue {
  isAuthenticated: boolean;
  loading: boolean;
  checkEmail: (email: string) => Promise<CheckEmailOutcome>;
  sendOtp: (email: string) => Promise<string | null>;
  verifyOtp: (email: string, token: string) => Promise<string | null>;
  clearOtpSession: () => Promise<void>;
  recordUnderageSignup: (
    email: string,
    dateOfBirth: string,
  ) => Promise<string | null>;
  completeSignup: (email: string, password: string, dateOfBirth: string) => Promise<string | null>;
  login: (email: string, password: string) => Promise<string | null>;
  requestPasswordReset: (email: string) => Promise<string | null>;
  completePasswordReset: (password: string) => Promise<string | null>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue>({
  isAuthenticated: false,
  loading: true,
  checkEmail: async () => ({
    exists: false,
    blocked: false,
    error: "not initialized",
  }),
  sendOtp: async () => "not initialized",
  verifyOtp: async () => "not initialized",
  clearOtpSession: async () => {},
  recordUnderageSignup: async () => "not initialized",
  completeSignup: async () => "not initialized",
  login: async () => "not initialized",
  requestPasswordReset: async () => "not initialized",
  completePasswordReset: async () => "not initialized",
  logout: async () => {},
});

async function callAuthApi<T>(
  path: string,
  body: unknown,
  supabaseToken?: string,
): Promise<{ data: T | null; error: string | null }> {
  try {
    const response = await fetch(`/api/auth/${path}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(supabaseToken ? { Authorization: `Bearer ${supabaseToken}` } : {}),
      },
      body: JSON.stringify(body),
    });
    const json = await response.json().catch(() => null);
    if (!response.ok || !json?.success) {
      return {
        data: null,
        error:
          typeof json?.error === "string"
            ? json.error
            : "Something went wrong.",
      };
    }
    return { data: json.data as T, error: null };
  } catch {
    return {
      data: null,
      error: "Could not reach the server. Check your connection and try again.",
    };
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [loading, setLoading] = useState(true);

  const [sessionError, setSessionError] = useState(false);
  const [socketError, setSocketError] = useState(false);
  useEffect(() => {
    const restore = (event: Event) => {
      if ((event as CustomEvent).detail?.generation === authGeneration()) startChatSession();
    };
    window.addEventListener("cm-account-session-restored", restore);
    syncChatVisibility();
    document.addEventListener("visibilitychange", syncChatVisibility);
    window.addEventListener("online", syncChatVisibility);
    window.addEventListener("pageshow", syncChatVisibility);
    window.addEventListener("pagehide", suspendChatSocket);
    return () => { stopChatSocket(); window.removeEventListener("cm-account-session-restored", restore); document.removeEventListener("visibilitychange", syncChatVisibility); window.removeEventListener("online", syncChatVisibility); window.removeEventListener("pageshow", syncChatVisibility); window.removeEventListener("pagehide", suspendChatSocket); };
  }, []);
  useEffect(() => {
    const unavailable = () => setSocketError(true);
    const connected = () => setSocketError(false);
    window.addEventListener("cm-socket-unavailable", unavailable);
    window.addEventListener("cm-socket-connected", connected);
    return () => { window.removeEventListener("cm-socket-unavailable", unavailable); window.removeEventListener("cm-socket-connected", connected); };
  }, []);
  const checkSession = useCallback(async () => {
    const generation = authGeneration();
    setLoading(true); setSessionError(false);
    try {
      const probe = window.location.pathname === "/login" ? "/api/auth/session?optional=1" : "/api/auth/session";
      const { response, json } = await sessionJson(probe);
      if (generation !== authGeneration()) return;
      if (response.status === 401 && json?.code === "SESSION_INVALID") { clearExploreData(); clearYouCache(); clearPageCaches(); stopChatSocket(); setIsAuthenticated(false); if (isProtectedPath(window.location.pathname)) window.dispatchEvent(new Event("cm-session-invalid")); }
      else if (response.ok && typeof json?.authenticated === "boolean") {
        if (json.authenticated) startChatSession(); else stopChatSocket();
        setIsAuthenticated(json.authenticated);
      }
      else setSessionError(true);
    } catch { if (generation === authGeneration()) setSessionError(true); }
    finally { if (generation === authGeneration()) setLoading(false); }
  }, []);
  useEffect(() => { void Promise.resolve().then(checkSession); }, [checkSession]);
  useEffect(() => {
    const invalid = () => { void (async () => { const ticket = await beginAuthTransition(); if (ticket === null) return; stopChatSocket(); clearExploreData(); setIsAuthenticated(false); setLoading(false); endAuthTransition(ticket); window.location.assign("/login"); })(); };
    window.addEventListener("cm-session-invalid", invalid);
    return () => window.removeEventListener("cm-session-invalid", invalid);
  }, []);

  const checkEmail = async (email: string): Promise<CheckEmailOutcome> => {
    if (!isAllowedEmail(email)) {
      return {
        exists: false,
        blocked: false,
        error: "Use your Christ University department email.",
      };
    }
    const { data, error } = await callAuthApi<{
      exists: boolean;
      blocked: boolean;
    }>("check-email", {
      email: email.trim(),
    });
    if (error || !data) return { exists: false, blocked: false, error };
    return { exists: data.exists, blocked: data.blocked, error: null };
  };

  const sendOtp = async (email: string): Promise<string | null> => {
    if (!isAllowedEmail(email)) return "Use your Christ University department email.";
    const { error } = await supabase.auth.signInWithOtp({
      email: email.trim(),
      options: { shouldCreateUser: true },
    });
    return error ? rateLimitMessage(error) : null;
  };

  const verifyOtp = async (
    email: string,
    token: string,
  ): Promise<string | null> => {
    const { error } = await supabase.auth.verifyOtp({
      email: email.trim(),
      token: token.trim(),
      type: "email",
    });
    return error ? verifyOtpErrorMessage(error) : null;
  };

  const clearOtpSession = async (): Promise<void> => {
    await supabase.auth.signOut();
  };

  const getSupabaseToken = async (): Promise<string | null> => {
    const { data } = await supabase.auth.getSession();
    return data.session?.access_token ?? null;
  };

  const recordUnderageSignup = async (
    email: string,
    dateOfBirth: string,
  ): Promise<string | null> => {
    const supabaseToken = await getSupabaseToken();
    if (!supabaseToken)
      return "Your verification session expired. Please start again.";
    const { error } = await callAuthApi(
      "age-block",
      { email: email.trim(), dateOfBirth },
      supabaseToken,
    );
    if (!error) supabase.auth.signOut().catch(() => {});
    return error;
  };

  const completeSignup = async (
    email: string,
    password: string,
    dateOfBirth: string,
  ): Promise<string | null> => {
    const supabaseToken = await getSupabaseToken();
    if (!supabaseToken)
      return "Your verification session expired. Please start again.";
    const ticket = await beginAuthTransition();
    if (ticket === null) return "Another session change is in progress.";
    stopChatSocket();
    const { error } = await callAuthApi(
      "signup-complete",
      { email: email.trim(), password, dateOfBirth },
      supabaseToken,
    );
    endAuthTransition(ticket); setLoading(false);
    if (error && isAuthenticated) startChatSession();
    if (!error) {
      clearExploreData();
      startChatSession(); setIsAuthenticated(true);
      supabase.auth.signOut().catch(() => {});
    }
    return error;
  };

  const login = async (
    email: string,
    password: string,
  ): Promise<string | null> => {
    const ticket = await beginAuthTransition();
    if (ticket === null) return "Another session change is in progress.";
    stopChatSocket();
    const { error } = await callAuthApi("login", {
      email: email.trim(),
      password,
    });
    endAuthTransition(ticket); setLoading(false);
    if (error && isAuthenticated) startChatSession();
    if (!error) {clearExploreData();startChatSession(); setIsAuthenticated(true);}
    return error;
  };

  const requestPasswordReset = sendOtp;

  const completePasswordReset = async (
    password: string,
  ): Promise<string | null> => {
    const supabaseToken = await getSupabaseToken();
    if (!supabaseToken)
      return "Your verification session expired. Please start again.";
    const ticket = await beginAuthTransition();
    if (ticket === null) return "Another session change is in progress.";
    stopChatSocket();
    const { error } = await callAuthApi(
      "password-reset-complete",
      { password },
      supabaseToken,
    );
    endAuthTransition(ticket); setLoading(false);
    if (error && isAuthenticated) startChatSession();
    if (!error) {
      clearExploreData();
      startChatSession(); setIsAuthenticated(true);
      await supabase.auth.signOut();
    }
    return error;
  };

  const logout = async (): Promise<void> => {
    const ticket = await beginAuthTransition();
    if (ticket === null) return;
    stopChatSocket();
    clearExploreData();
    await callAuthApi("logout", {});
    endAuthTransition(ticket); setLoading(false);
    setIsAuthenticated(false);
  };

  return (
    <AuthContext.Provider
      value={{
        isAuthenticated,
        loading,
        checkEmail,
        sendOtp,
        verifyOtp,
        clearOtpSession,
        recordUnderageSignup,
        completeSignup,
        login,
        requestPasswordReset,
        completePasswordReset,
        logout,
      }}
    >
      {sessionError && pathname !== "/contact" ? <div role="alert">Session temporarily unavailable. <button onClick={() => void checkSession()}>Retry</button> <Link href="/contact">Feedback &amp; support</Link></div> : <>{isAuthenticated && socketError && <div role="alert">Realtime connection unavailable. <button onClick={reconnectChatSocket}>Reconnect</button></div>}{children}</>}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
