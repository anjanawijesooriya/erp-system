import Link from "next/link";
import { AuthShell } from "@/components/auth-shell";
import { LoginForm } from "./login-form";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ callbackUrl?: string; shop?: string }>;
}) {
  const { callbackUrl, shop } = await searchParams;

  return (
    <AuthShell
      title="Welcome back"
      subtitle="Sign in to your shop's workspace."
      footer={
        <>
          New shop?{" "}
          <Link href="/signup" className="font-medium text-brand-700 hover:text-brand-800">
            Create your account
          </Link>
        </>
      }
    >
      <LoginForm callbackUrl={callbackUrl ?? "/dashboard"} defaultShopSlug={shop} />
    </AuthShell>
  );
}
