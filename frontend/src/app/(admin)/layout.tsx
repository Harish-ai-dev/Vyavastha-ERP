import { Metadata } from "next";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth-config";
import { redirect } from "next/navigation";
import { Sidebar } from "@/components/Sidebar";
import { Topbar } from "@/components/Topbar";
import { TokenSync } from "@/components/TokenSync";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { ClientOverlays } from "@/components/ClientOverlays";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: 'Vyavastha ERP',
  description: 'Enterprise Resource Planning',
};

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getServerSession(authOptions);

  if (!session?.user) {
    redirect("/login");
  }

  return (
    <div className="app-layout">
      {/* Synchronously persist session token + sticky role/username for 7-day hydration */}
      {(session as any)?.access_token && (
        <TokenSync
          token={(session as any).access_token}
          username={(session as any).username || session.user?.name || undefined}
          role={(session.user as any)?.role}
          superUserId={(session as any).super_user_id}
        />
      )}
      <Sidebar />
      <div className="app-main">
        <Topbar />
        <main className="app-content">
          <ErrorBoundary>
            {children}
          </ErrorBoundary>
        </main>
      </div>
      <ErrorBoundary>
        <ClientOverlays />
      </ErrorBoundary>
    </div>
  );
}
