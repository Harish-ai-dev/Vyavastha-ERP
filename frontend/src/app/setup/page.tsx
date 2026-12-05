import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth-config";
import OnboardingSetupClient from "./OnboardingSetupClient";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Organization Setup — Vyavastha ERP",
  description: "Mandatory statutory organization configuration and statutory number series setup.",
};

export default async function SetupPage() {
  const session = await getServerSession(authOptions);
  const cookieStore = await cookies();

  const token =
    (session as any)?.access_token ||
    cookieStore.get("access_token")?.value ||
    null;

  if (!token) {
    redirect("/login");
  }

  // Fast check: NextAuth session or matching user's sticky setup cookie
  const sessionUser = (
    (session as any)?.username ||
    session?.user?.name ||
    cookieStore.get("auth_username")?.value ||
    ""
  )
    .trim()
    .toLowerCase();

  const setupOk = cookieStore.get("nomo_setup_ok")?.value === "1";
  const setupUser = (cookieStore.get("nomo_setup_user")?.value || "").trim().toLowerCase();

  if (
    Boolean((session as any)?.setup_completed) ||
    (setupOk && (!setupUser || !sessionUser || setupUser === sessionUser))
  ) {
    redirect("/dashboard");
  }

  // Authoritative server-side check so a completed tenant NEVER sees /setup again even after clearing cookies
  try {
    const backendUrl = process.env.BACKEND_URL || "http://127.0.0.1:20203";
    const res = await fetch(`${backendUrl}/api/v1/me`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
      signal: AbortSignal.timeout?.(3000) ?? undefined,
    });
    if (res.status === 401) {
      redirect("/login");
    }
    if (res.ok) {
      const me = await res.json().catch(() => null);
      if (me && me.setup_required === false) {
        redirect("/dashboard");
      }
    }
  } catch (err: any) {
    // Next.js redirect() throws NEXT_REDIRECT — rethrow it cleanly
    if (err?.digest?.startsWith?.("NEXT_REDIRECT")) {
      throw err;
    }
  }

  return <OnboardingSetupClient />;
}
