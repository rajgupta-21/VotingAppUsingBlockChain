"use client";

import { createContext, useCallback, useEffect, useReducer } from "react";
import { api } from "@/lib/api";
import { User } from "@/types";

interface AuthState {
  user:         User | null;
  accessToken:  string | null;
  loading:      boolean;
}

type AuthAction =
  | { type: "SET_USER"; user: User; accessToken: string }
  | { type: "CLEAR" }
  | { type: "SET_LOADING"; loading: boolean };

function reducer(state: AuthState, action: AuthAction): AuthState {
  switch (action.type) {
    case "SET_USER":
      return { ...state, user: action.user, accessToken: action.accessToken, loading: false };
    case "CLEAR":
      return { user: null, accessToken: null, loading: false };
    case "SET_LOADING":
      return { ...state, loading: action.loading };
    default:
      return state;
  }
}

export interface AuthContextValue extends AuthState {
  login:    (email: string, password: string) => Promise<void>;
  register: (email: string, password: string, displayName?: string, walletAddress?: string) => Promise<void>;
  logout:   () => Promise<void>;
}

export const AuthContext = createContext<AuthContextValue | null>(null);

const TOKEN_KEY   = "votechain_access";
const REFRESH_KEY = "votechain_refresh";

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [state, dispatch] = useReducer(reducer, {
    user: null, accessToken: null, loading: true,
  });

  // Rehydrate from storage on mount
  useEffect(() => {
    const stored = localStorage.getItem(TOKEN_KEY);
    if (!stored) { dispatch({ type: "CLEAR" }); return; }

    api.get<User>("/auth/me", stored)
      .then((user) => dispatch({ type: "SET_USER", user, accessToken: stored }))
      .catch(() => {
        localStorage.removeItem(TOKEN_KEY);
        localStorage.removeItem(REFRESH_KEY);
        dispatch({ type: "CLEAR" });
      });
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const data = await api.post<{ accessToken: string; refreshToken: string; user: User }>(
      "/auth/login",
      { email, password }
    );
    localStorage.setItem(TOKEN_KEY,   data.accessToken);
    localStorage.setItem(REFRESH_KEY, data.refreshToken);
    dispatch({ type: "SET_USER", user: data.user, accessToken: data.accessToken });
  }, []);

  const register = useCallback(
    async (email: string, password: string, displayName?: string, walletAddress?: string) => {
      await api.post("/auth/register", { email, password, displayName, walletAddress });
      await login(email, password);
    },
    [login]
  );

  const logout = useCallback(async () => {
    const refreshToken = localStorage.getItem(REFRESH_KEY);
    const accessToken  = localStorage.getItem(TOKEN_KEY);
    try {
      if (refreshToken && accessToken) {
        await api.post("/auth/logout", { refreshToken }, accessToken);
      }
    } finally {
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(REFRESH_KEY);
      dispatch({ type: "CLEAR" });
    }
  }, []);

  return (
    <AuthContext.Provider value={{ ...state, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
}
