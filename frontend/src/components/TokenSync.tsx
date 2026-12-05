"use client";

import { useEffect } from "react";
import { setAuthSession } from "@/api/client";

interface TokenSyncProps {
  token: string;
  username?: string;
  role?: string;
  superUserId?: string | number;
}

export function TokenSync({ token, username, role, superUserId }: TokenSyncProps) {
  useEffect(() => {
    if (typeof window === "undefined" || !token) return;
    if (username) {
      setAuthSession(token, username, role, superUserId, 7);
    } else {
      sessionStorage.setItem("access_token", token);
      localStorage.setItem("access_token", token);
      localStorage.setItem("auth_expires_at", String(Date.now() + 7 * 24 * 60 * 60 * 1000));
    }
  }, [token, username, role, superUserId]);

  return null;
}
