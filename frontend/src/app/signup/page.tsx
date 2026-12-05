import { IsometricAuthStage } from "@/features/auth/isometric-auth-stage";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Create Account | Vyavastha ERP",
  description: "Register your organization workspace with an enterprise activation key.",
};

export default function SignupPage() {
  return <IsometricAuthStage defaultTab="register" />;
}

