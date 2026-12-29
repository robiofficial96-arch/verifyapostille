import { redirect } from "next/navigation";
import { AdminLoginForm } from "@/components/AdminLoginForm";
import { getAuthenticatedAdmin } from "@/lib/auth";
import { siteConfig } from "@/config/site";

export const dynamic = "force-dynamic";

export const metadata = {
  title: `Admin Login — ${siteConfig.brandName}`,
};

export default async function AdminLoginPage({
  searchParams,
}: {
  searchParams: Promise<{ redirectTo?: string }>;
}) {
  const { redirectTo } = await searchParams;
  const auth = await getAuthenticatedAdmin();

  if (auth.configured && auth.user && auth.isAdmin) {
    redirect(redirectTo && redirectTo.startsWith("/admin") ? redirectTo : "/admin");
  }

  return (
    <AdminLoginForm
      configured={auth.configured}
      redirectTo={redirectTo && redirectTo.startsWith("/admin") ? redirectTo : "/admin"}
    />
  );
}
