import React, { createContext, useCallback, useContext, useState } from "react";
import { api, ApiError } from "../api/client";
import type { Role } from "../types";

/**
 * Security note: the JWT is kept ONLY in this React state variable (`token`).
 * It is never written to localStorage, sessionStorage, or a cookie, so it
 * cannot be read by a malicious script via storage APIs and disappears on
 * page refresh/tab close — the assignment's "store JWT in memory" requirement.
 * The trade-off is that a hard refresh logs the user out; that's the
 * intended, safer default for this exercise.
 */
interface AuthState {
  token: string | null;
  role: Role | null;
  email: string | null;
}

interface AuthContextValue extends AuthState {
  login: (email: string, password: string) => Promise<void>;
  logout: () => void;
  loading: boolean;
  error: string | null;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AuthState>({ token: null, role: null, email: null });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const login = useCallback(async (email: string, password: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.login(email, password);
      setState({ token: res.access_token, role: res.role, email: res.email });
    } catch (e) {
      const message = e instanceof ApiError ? e.message : "Login failed";
      setError(message);
      throw e;
    } finally {
      setLoading(false);
    }
  }, []);

  const logout = useCallback(() => {
    setState({ token: null, role: null, email: null });
  }, []);

  return (
    <AuthContext.Provider value={{ ...state, login, logout, loading, error }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
