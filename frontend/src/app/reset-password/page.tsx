import { ResetPasswordForm } from "@/features/auth/reset-password-form";
import { AuthShell } from "@/features/auth/auth-shell";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth-config";
import { redirect } from "next/navigation";

export default async function ResetPasswordPage() {
  const session = await getServerSession(authOptions);

  if (session?.user) {
    redirect("/dashboard");
  }

  return (
    <AuthShell
      formTitle="Reset Password"
      formSubtitle="Verify your identity with your enterprise recovery key to set a new password"
      maxWidth="max-w-[440px]"
    >
      <ResetPasswordForm />
    </AuthShell>
  );
}
