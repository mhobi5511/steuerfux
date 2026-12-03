import { AuthForm } from "@/components/auth/auth-form";
import type { Metadata } from "next";
import { safeReturnTo } from "@/lib/navigation";

export const metadata: Metadata = { title: "Login" };

export default async function LoginPage({ searchParams }: { searchParams?: Promise<{ returnTo?: string }> }) {
  const params = await searchParams;
  return <AuthForm mode="login" returnTo={safeReturnTo(params?.returnTo)} />;
}
