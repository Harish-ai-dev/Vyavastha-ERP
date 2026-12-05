import { RenewForm } from "@/features/auth/renew-form";
import { AuthShell } from "@/features/auth/auth-shell";
import { getServerSession } from "next-auth";
import { Suspense } from "react";
import { authOptions } from "@/lib/auth-config";
import { redirect } from "next/navigation";

export default async function RenewLicensePage() {
  const session = await getServerSession(authOptions);

  if (session?.user) {
    redirect("/dashboard");
  }

  return (
    <AuthShell
      formTitle="Renew Enterprise License"
      formSubtitle="Verify administrator credentials and input a valid activation key"
      maxWidth="max-w-[440px]"
    >
      <Suspense fallback={<div className="text-xs text-slate-500 text-center py-6">Initializing renewal terminal…</div>}>
        <RenewForm />
      </Suspense>
    </AuthShell>
  );
}
