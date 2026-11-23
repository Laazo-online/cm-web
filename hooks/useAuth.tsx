"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { supabase } from "@/lib/supabaseClient";
import { isAllowedEmail } from "@/lib/allowedEmail";
import { rateLimitMessage, verifyOtpErrorMessage } from "@/lib/otpErrors";
import { getChatSocket } from "@/lib/socket";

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
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const response = await fetch("/api/auth/session");
        const json = await response
          .json()
          .catch(() => ({ authenticated: false }));
        setIsAuthenticated(Boolean(json?.authenticated));
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  useEffect(() => {
    if (loading) return;
    const socket = getChatSocket();
    if (isAuthenticated) {
      if (!socket.connected) socket.connect();
    } else if (socket.connected) {
      socket.disconnect();
    }
  }, [isAuthenticated, loading]);

  const checkEmail = async (email: string): Promise<CheckEmailOutcome> => {
    if (!isAllowedEmail(email)) {
      return {
        exists: false,
        blocked: false,
        error: "Use your University email to continue.",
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
    if (!isAllowedEmail(email)) return "Use your University email to continue.";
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
    const { error } = await callAuthApi(
      "signup-complete",
      { email: email.trim(), password, dateOfBirth },
      supabaseToken,
    );
    if (!error) {
      setIsAuthenticated(true);
      supabase.auth.signOut().catch(() => {});
    }
    return error;
  };

  const login = async (
    email: string,
    password: string,
  ): Promise<string | null> => {
    const { error } = await callAuthApi("login", {
      email: email.trim(),
      password,
    });
    if (!error) setIsAuthenticated(true);
    return error;
  };

  const requestPasswordReset = sendOtp;

  const completePasswordReset = async (
    password: string,
  ): Promise<string | null> => {
    const supabaseToken = await getSupabaseToken();
    if (!supabaseToken)
      return "Your verification session expired. Please start again.";
    const { error } = await callAuthApi(
      "password-reset-complete",
      { password },
      supabaseToken,
    );
    if (!error) {
      setIsAuthenticated(true);
      await supabase.auth.signOut();
    }
    return error;
  };

  const logout = async (): Promise<void> => {
    await callAuthApi("logout", {});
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
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
