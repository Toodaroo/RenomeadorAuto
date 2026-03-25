import { useState, useEffect } from "react";

type AuthState = "loading" | "authenticated" | "unauthenticated";

export function useAuth() {
  const [state, setState] = useState<AuthState>("loading");

  useEffect(() => {
    fetch("/api/auth/check", { credentials: "include" })
      .then((r) => r.json())
      .then((data: { authenticated: boolean }) => {
        setState(data.authenticated ? "authenticated" : "unauthenticated");
      })
      .catch(() => setState("unauthenticated"));
  }, []);

  const login = async (password: string): Promise<{ ok: boolean; message?: string }> => {
    try {
      const r = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ password }),
      });
      const data = (await r.json()) as { ok: boolean; message?: string };
      if (data.ok) setState("authenticated");
      return data;
    } catch {
      return { ok: false, message: "Erro de conexão com o servidor." };
    }
  };

  const logout = async () => {
    await fetch("/api/auth/logout", { method: "POST", credentials: "include" });
    setState("unauthenticated");
  };

  return { state, login, logout };
}
