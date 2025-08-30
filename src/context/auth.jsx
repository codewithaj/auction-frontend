

// src/context/auth.jsx
import React, { createContext, useContext, useMemo, useState, useCallback, useEffect } from "react";

export const AuthContext = createContext({ token: null, setToken: () => {}, logout: () => {}, user: null });

export function useAuth() {
  return useContext(AuthContext);
}

function decodeJwt(t) {
  try {
    const p = (t || '').split('.')[1] || '';
    const b64 = p.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(p.length / 4) * 4, '=');
    return JSON.parse(atob(b64));
  } catch { return null; }
}

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => localStorage.getItem("token") || "");
  const [user, setUser] = useState(() => (token ? decodeJwt(token) : null));

  const logout = useCallback(() => {
    localStorage.removeItem("token");
    setToken("");
    setUser(null);
  }, []);

  useEffect(() => {
    if (token) {
      localStorage.setItem("token", token);
      setUser(decodeJwt(token));
    }
  }, [token]);

  const value = useMemo(() => ({ token, setToken, logout, user }), [token, logout, user]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
