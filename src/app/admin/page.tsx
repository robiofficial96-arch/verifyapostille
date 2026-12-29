import Link from "next/link";
import { redirect } from "next/navigation";
import { AlertTriangle } from "lucide-react";
import { AdminDashboardClient } from "@/components/AdminDashboardClient";
import { siteConfig } from "@/config/site";
import { computeAdminStats, getAdminDbClient } from "@/lib/admin-db";
import { getAuthenticatedAdmin } from "@/lib/auth";
import { getPortalSettings } from "@/lib/settings";
import type { CertificateRecord, VerificationLogRecord } from "@/types/certificate";

export const dynamic = "force-dynamic";

export const metadata = {
  title: `Admin Registry — ${siteConfig.brandName}`,
};

export default async function AdminPage() {
  const auth = await getAuthenticatedAdmin();

  if (!auth.configured || !auth.user) {
    redirect("/admin/login");
  }

  if (!auth.isAdmin) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background px-4">
        <div className="gov-card-elevated max-w-md w-full overflow-hidden">
          <div className="h-1.5 bg-destructive" />
          <div className="p-8 text-center">
            <div className="w-14 h-14 rounded-full bg-destructive/10 flex items-center justify-center mx-auto mb-4">
              <AlertTriangle className="w-7 h-7 text-destructive" />
            </div>
            <h1 className="font-heading text-xl font-semibold mb-2">
              Admin Access Required
            </h1>
            <p className="text-sm text-muted-foreground mb-4 leading-relaxed">
              Signed in as <strong>{auth.user.email}</strong>, but this account
              is not authorized in <code>public.admin_users</code>.
            </p>
            <p className="text-xs text-muted-foreground bg-muted p-3 rounded text-left font-mono mb-6 overflow-x-auto">
              INSERT INTO public.admin_users (user_id, email, role)
              <br />
              VALUES (&apos;{auth.user.id}&apos;, &apos;{auth.user.email}
              &apos;, &apos;super_admin&apos;);
            </p>
            <Link href="/" className="gov-btn-primary text-sm! py-2! px-4!">
              Return to Public Site
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const db = await getAdminDbClient();
  const initialSettings = await getPortalSettings();
  let certificates: CertificateRecord[] = [];
  let recentLogs: VerificationLogRecord[] = [];

  if (db) {
    const [{ data: certRows }, { data: logRows }] = await Promise.all([
      db
        .from("certificates")
        .select("*")
        .order("created_at", { ascending: false }),
      db
        .from("verification_logs")
        .select("*")
        .order("queried_at", { ascending: false })
        .limit(20),
    ]);

    certificates = (certRows ?? []) as CertificateRecord[];
    recentLogs = (logRows ?? []) as VerificationLogRecord[];
  }

  return (
    <AdminDashboardClient
      adminEmail={auth.user.email ?? "Admin"}
      initialCertificates={certificates}
      initialStats={computeAdminStats(certificates)}
      initialLogs={recentLogs}
      initialSettings={initialSettings}
    />
  );
}
