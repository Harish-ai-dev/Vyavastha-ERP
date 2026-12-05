import NextAuth, { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import { preAuthLimiter, rateLimit } from "./rate-limit";

function cleanRoleStr(raw: any): string {
  if (!raw) return "super_user";
  let s = String(raw).trim();
  if (s.includes(".")) s = s.split(".").pop() || s;
  const low = s.toLowerCase();
  if (low === "account") return "accountant";
  if (low === "administrator") return "admin";
  return low;
}

export const authOptions: NextAuthOptions = {
  session: {
    strategy: "jwt",
    maxAge: 7 * 24 * 60 * 60, // 7 days
  },
  cookies: {
    sessionToken: {
      name: process.env.NEXTAUTH_URL?.startsWith("https://") ? `__Secure-vyavastha.session-token` : `vyavastha.session-token`,
      options: {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        secure: Boolean(process.env.NEXTAUTH_URL?.startsWith("https://")),
      },
    },
  },
  pages: {
    signIn: "/login",
  },
  providers: [
    CredentialsProvider({
      name: "Credentials",
      credentials: {
        username: { label: "Username", type: "text", placeholder: "Username" },
        password: { label: "Password", type: "password" },
        token: { label: "Cached Token", type: "text" },
      },
      async authorize(credentials) {
        const backendUrl = process.env.BACKEND_URL || 'http://127.0.0.1:20203';

        // ── Path A: Invisible 7-day cache session restoration (verified server-side!) ──
        if (credentials?.token && !credentials?.password) {
          try {
            const meRes = await fetch(`${backendUrl}/api/v1/auth/me`, {
              headers: { Authorization: `Bearer ${credentials.token}` },
            });
            if (!meRes.ok) return null;
            const meData = await meRes.json();
            if (!meData?.username) return null;

            return {
              id: String(meData.id || meData.username || "1"),
              username: meData.username,
              emp_id: "EMP-001",
              full_name: meData.name || meData.username,
              role: cleanRoleStr(meData.role),
              super_user_id: meData.super_user_id || meData.id,
              setup_completed: meData.setup_required === false || meData.setup_completed === true,
              tokenVersion: 1,
              access_token: credentials.token,
            };
          } catch {
            return null;
          }
        }

        if (!credentials?.username || !credentials?.password) {
          throw new Error("Missing credentials");
        }

        // Apply pre-auth rate limit (5 attempts per username)
        const isAllowed = rateLimit(preAuthLimiter, credentials.username, 5);
        if (!isAllowed) {
          throw new Error("Too many login attempts. Please try again later.");
        }

        // Call the FastAPI backend to authenticate
        try {
          const res = await fetch(`${backendUrl}/api/v1/auth/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ 
              username: credentials.username.trim(), 
              password: credentials.password 
            }),
          });
          
          if (!res.ok) {
            const errData = await res.json().catch(() => ({}));
            let msg = "Invalid Username or Password";
            if (typeof errData?.error === "object" && errData?.error?.message) {
              msg = errData.error.message;
            } else if (typeof errData?.error === "string") {
              msg = errData.error;
            } else if (typeof errData?.detail === "string") {
              msg = errData.detail;
            }
            throw new Error(msg);
          }

          // Backend returns flat: { access_token, role, full_name, user_id, emp_id, setup_required }
          const data = await res.json();

          if (!data.access_token) {
            throw new Error("No access token received from backend");
          }

          return {
            id: String(data.user_id || credentials.username || "1"),
            username: data.username || credentials.username,
            emp_id: data.emp_id || "EMP-001",
            full_name: data.full_name || credentials.username,
            role: cleanRoleStr(data.role),
            super_user_id: data.super_user_id,
            setup_completed: data.setup_required === false,
            tokenVersion: 1,
            access_token: data.access_token,
          };
        } catch (error: any) {
          throw new Error(error.message || "Failed to authenticate with backend");
        }
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.username = (user as any).username;
        token.super_user_id = (user as any).super_user_id;
        token.emp_id = user.emp_id;
        token.role = cleanRoleStr((user as any).role);
        token.full_name = (user as any).full_name;
        token.setup_completed = Boolean((user as any).setup_completed);
        token.tokenVersion = (user as any).tokenVersion;
        token.access_token = (user as any).access_token;
      }
      return token;
    },
    async session({ session, token }) {
      if (token && token.id) {
        const normalizedRole = cleanRoleStr(token.role);
        session.user = {
          id: token.id as string,
          emp_id: token.emp_id as string,
          role: normalizedRole,
          name: (token.username as string) || (token.name as string),
        };
        (session.user as any).username = (token.username as string) || (token.name as string);
        (session as any).access_token = token.access_token as string;
        (session as any).username = (token.username as string) || (token.name as string);
        (session as any).super_user_id = token.super_user_id as number;
        (session as any).setup_completed = Boolean(token.setup_completed);
      }
      return session;
    },
  },
  secret: process.env.NEXTAUTH_SECRET,
};
