"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Ban,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  FileDown,
  Image as ImageIcon,
  LogOut,
  Pencil,
  Plus,
  QrCode,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  XCircle,
} from "lucide-react";
import { siteConfig } from "@/config/site";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import type {
  AdminStats,
  CertificateRecord,
  PortalSettings,
  VerificationLogRecord,
} from "@/types/certificate";
import { BrandingSettingsPanel } from "./BrandingSettingsPanel";
import { CertificateFormModal } from "./CertificateFormModal";
import { QrCodeModal } from "./QrCodeModal";

interface AdminDashboardClientProps {
  adminEmail: string;
  initialCertificates: CertificateRecord[];
  initialStats: AdminStats;
  initialLogs: VerificationLogRecord[];
  initialSettings: PortalSettings;
}

function recalculateStats(certs: CertificateRecord[]): AdminStats {
  const today = new Date().toISOString().slice(0, 10);
  let verifiedCount = 0;
  let revokedCount = 0;
  let expiredCount = 0;
  let totalVerifications = 0;

  for (const c of certs) {
    totalVerifications += c.verification_count ?? 0;
    const isExpiredByDate =
      c.status === "verified" &&
      Boolean(c.expiry_date) &&
      (c.expiry_date as string) < today;
    if (c.status === "revoked") revokedCount += 1;
    else if (c.status === "expired" || isExpiredByDate) expiredCount += 1;
    else verifiedCount += 1;
  }

  return {
    totalCertificates: certs.length,
    verifiedCount,
    revokedCount,
    expiredCount,
    totalVerifications,
  };
}

export function AdminDashboardClient({
  adminEmail,
  initialCertificates,
  initialStats,
  initialLogs,
  initialSettings,
}: AdminDashboardClientProps) {
  const router = useRouter();
  const [certificates, setCertificates] =
    useState<CertificateRecord[]>(initialCertificates);
  const [stats, setStats] = useState<AdminStats>(initialStats);
  const [logs, setLogs] = useState<VerificationLogRecord[]>(initialLogs);
  const [settings, setSettings] = useState<PortalSettings>(initialSettings);
  const [activeTab, setActiveTab] = useState<
    "certificates" | "logs" | "branding"
  >("certificates");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [refreshing, setRefreshing] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [editingCert, setEditingCert] = useState<CertificateRecord | null>(null);
  const [qrCert, setQrCert] = useState<CertificateRecord | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (message: string) => {
    setToast(message);
    setTimeout(() => setToast(null), 2600);
  };

  const handleSignOut = async () => {
    const supabase = createSupabaseBrowserClient();
    if (supabase) {
      await supabase.auth.signOut();
    }
    router.push("/admin/login");
    router.refresh();
  };

  const refreshData = async () => {
    setRefreshing(true);
    try {
      const res = await fetch("/api/admin/certificates");
      if (res.ok) {
        const data = await res.json();
        setCertificates(data.certificates ?? []);
        setStats(data.stats ?? recalculateStats(data.certificates ?? []));
        setLogs(data.recentLogs ?? []);
      }
    } finally {
      setRefreshing(false);
    }
  };

  const filteredCertificates = useMemo(() => {
    const q = search.trim().toLowerCase();
    return certificates.filter((cert) => {
      if (statusFilter !== "all" && cert.status !== statusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        cert.apostille_number.toLowerCase().includes(q) ||
        (cert.holder_name ?? "").toLowerCase().includes(q) ||
        (cert.document_type ?? "").toLowerCase().includes(q) ||
        cert.issuing_authority.toLowerCase().includes(q) ||
        (cert.signed_by ?? "").toLowerCase().includes(q) ||
        (cert.seal_stamp ?? "").toLowerCase().includes(q)
      );
    });
  }, [certificates, search, statusFilter]);

  const handleDownloadPdf = async (cert: CertificateRecord) => {
    try {
      const res = await fetch(`/api/admin/certificates/${cert.id}/pdf`);
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        showToast(err.error ?? "Failed to generate PDF.");
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `Apostille-${cert.apostille_number}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      showToast(`Downloaded Apostille-${cert.apostille_number}.pdf`);
    } catch {
      showToast("Error downloading PDF.");
    }
  };

  const handleSaved = (
    saved: CertificateRecord,
    isEdit: boolean,
    downloadPdf = false
  ) => {
    setCertificates((prev) => {
      const next = isEdit
        ? prev.map((c) => (c.id === saved.id ? saved : c))
        : [saved, ...prev];
      setStats(recalculateStats(next));
      return next;
    });
    showToast(
      isEdit
        ? `Updated ${saved.apostille_number}`
        : `Issued ${saved.apostille_number}`
    );
    if (downloadPdf) {
      void handleDownloadPdf(saved);
    }
  };

  const handleToggleStatus = async (cert: CertificateRecord) => {
    const nextStatus = cert.status === "verified" ? "revoked" : "verified";
    const res = await fetch(`/api/admin/certificates/${cert.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: nextStatus }),
    });
    if (res.ok) {
      const { certificate: updated } = await res.json();
      setCertificates((prev) => {
        const next = prev.map((c) => (c.id === updated.id ? updated : c));
        setStats(recalculateStats(next));
        return next;
      });
      showToast(
        `${cert.apostille_number} marked as ${nextStatus.toUpperCase()}`
      );
    }
  };

  const handleDelete = async (cert: CertificateRecord) => {
    if (
      !window.confirm(
        `Permanently delete certificate ${cert.apostille_number}?`
      )
    ) {
      return;
    }
    const res = await fetch(`/api/admin/certificates/${cert.id}`, {
      method: "DELETE",
    });
    if (res.ok) {
      setCertificates((prev) => {
        const next = prev.filter((c) => c.id !== cert.id);
        setStats(recalculateStats(next));
        return next;
      });
      showToast(`Deleted ${cert.apostille_number}`);
    }
  };

  const handleCopyNumber = async (cert: CertificateRecord) => {
    try {
      await navigator.clipboard.writeText(cert.apostille_number);
      setCopiedId(cert.id);
      setTimeout(() => setCopiedId(null), 1500);
    } catch {
      // Ignore
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-background">
      {/* Header */}
      <header className="gov-header">
        <div className="h-1 w-full bg-accent" />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={settings.header_logo_url || siteConfig.logoSrc}
              alt={siteConfig.logoAlt}
              width={32}
              height={32}
              className="w-8 h-8 object-contain"
            />
            <div>
              <span className="font-heading text-lg sm:text-xl font-semibold block leading-tight">
                {settings.brand_name || siteConfig.brandName}
              </span>
              <span className="text-xs text-primary-foreground/75">
                Admin Registry Portal
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span className="hidden md:inline-block text-xs px-2.5 py-1 rounded bg-sidebar-accent text-primary-foreground/90">
              {adminEmail}
            </span>
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-xs sm:text-sm px-3 py-2 rounded bg-sidebar-accent/70 hover:bg-sidebar-accent text-primary-foreground transition-colors"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              Public Site
            </Link>
            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex items-center gap-1.5 text-xs sm:text-sm px-3 py-2 rounded bg-accent text-accent-foreground font-semibold hover:brightness-95 transition-all cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign Out
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        {toast && (
          <div className="fixed bottom-5 right-5 z-40 px-4 py-2.5 rounded bg-primary text-primary-foreground text-sm font-medium shadow-lg animate-fade-in">
            {toast}
          </div>
        )}

        {/* Stats Row */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="gov-stat-card">
            <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Total Certificates
            </span>
            <span className="mt-2 font-heading text-3xl font-bold text-foreground">
              {stats.totalCertificates}
            </span>
          </div>
          <div className="gov-stat-card">
            <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Active Verified
            </span>
            <span className="mt-2 font-heading text-3xl font-bold text-success">
              {stats.verifiedCount}
            </span>
          </div>
          <div className="gov-stat-card">
            <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Revoked / Expired
            </span>
            <span className="mt-2 font-heading text-3xl font-bold text-destructive">
              {stats.revokedCount + stats.expiredCount}
            </span>
          </div>
          <div className="gov-stat-card">
            <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Total Lookups
            </span>
            <span className="mt-2 font-heading text-3xl font-bold text-primary">
              {stats.totalVerifications}
            </span>
          </div>
        </section>

        {/* Tabs & Actions */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveTab("certificates")}
              className={`px-4 py-2 text-sm font-medium rounded transition-colors cursor-pointer ${
                activeTab === "certificates"
                  ? "bg-primary text-primary-foreground"
                  : "bg-card border border-border text-foreground hover:bg-muted"
              }`}
            >
              Certificates ({certificates.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("logs")}
              className={`px-4 py-2 text-sm font-medium rounded transition-colors cursor-pointer ${
                activeTab === "logs"
                  ? "bg-primary text-primary-foreground"
                  : "bg-card border border-border text-foreground hover:bg-muted"
              }`}
            >
              Verification Logs ({logs.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("branding")}
              className={`inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium rounded transition-colors cursor-pointer ${
                activeTab === "branding"
                  ? "bg-primary text-primary-foreground"
                  : "bg-card border border-border text-foreground hover:bg-muted"
              }`}
            >
              <ImageIcon className="w-4 h-4" />
              Branding, Signature &amp; PDF
            </button>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={refreshData}
              disabled={refreshing}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-sm font-medium rounded border border-border bg-card hover:bg-muted transition-colors cursor-pointer"
            >
              <RefreshCw
                className={`w-4 h-4 ${refreshing ? "animate-spin" : ""}`}
              />
              Refresh
            </button>
            <button
              type="button"
              onClick={() => {
                setEditingCert(null);
                setFormOpen(true);
              }}
              className="gov-btn-primary text-sm! py-2! px-4!"
            >
              <Plus className="w-4 h-4" />
              Issue Certificate
            </button>
          </div>
        </div>

        {activeTab === "certificates" ? (
          <>
            {/* Search & Filters */}
            <div className="gov-card p-4 flex flex-col md:flex-row gap-3 md:items-center md:justify-between">
              <div className="relative flex-1 max-w-md">
                <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search by number, holder, document, or seal..."
                  className="gov-input py-2! pl-9! text-sm!"
                />
              </div>

              <div className="flex flex-wrap gap-1.5">
                {(["all", "verified", "revoked", "expired"] as const).map(
                  (st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setStatusFilter(st)}
                      className={`px-3 py-1.5 text-xs font-medium rounded capitalize transition-colors cursor-pointer ${
                        statusFilter === st
                          ? "bg-secondary text-secondary-foreground border border-primary/30"
                          : "bg-muted text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      {st}
                    </button>
                  )
                )}
              </div>
            </div>

            {/* Table */}
            <div className="gov-card overflow-hidden">
              <div className="overflow-x-auto">
                <table className="gov-table">
                  <thead>
                    <tr>
                      <th>Apostille Number</th>
                      <th>Holder &amp; Document</th>
                      <th>Authority / Country</th>
                      <th>Issue Date</th>
                      <th>Status</th>
                      <th>Lookups</th>
                      <th className="text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredCertificates.length === 0 ? (
                      <tr>
                        <td
                          colSpan={7}
                          className="text-center py-12 text-muted-foreground"
                        >
                          No matching certificates found. Click{" "}
                          <span className="font-semibold text-foreground">
                            Issue Certificate
                          </span>{" "}
                          to create one.
                        </td>
                      </tr>
                    ) : (
                      filteredCertificates.map((cert) => (
                        <tr key={cert.id}>
                          <td>
                            <div className="flex items-center gap-1.5">
                              <span className="font-mono font-semibold text-foreground">
                                {cert.apostille_number}
                              </span>
                              <button
                                type="button"
                                onClick={() => handleCopyNumber(cert)}
                                title="Copy number"
                                className="p-1 rounded text-muted-foreground hover:text-foreground hover:bg-muted cursor-pointer"
                              >
                                {copiedId === cert.id ? (
                                  <Check className="w-3.5 h-3.5 text-success" />
                                ) : (
                                  <Copy className="w-3.5 h-3.5" />
                                )}
                              </button>
                            </div>
                          </td>

                          <td>
                            <div className="font-medium text-foreground">
                              {cert.holder_name || cert.signed_by || "—"}
                            </div>
                            <div className="text-xs text-muted-foreground">
                              {cert.document_type || "Apostille Certificate"}
                            </div>
                          </td>

                          <td>
                            <div className="text-foreground">
                              {cert.issuing_authority}
                            </div>
                            <div className="text-xs text-muted-foreground">
                              {cert.issuing_country}
                            </div>
                          </td>

                          <td className="whitespace-nowrap text-muted-foreground">
                            {cert.issue_date}
                          </td>

                          <td>
                            {cert.status === "verified" && (
                              <span className="gov-badge-verified text-xs! py-0.5! px-2.5!">
                                <ShieldCheck className="w-3.5 h-3.5" />
                                Verified
                              </span>
                            )}
                            {cert.status === "revoked" && (
                              <span className="gov-badge-revoked text-xs! py-0.5! px-2.5!">
                                <XCircle className="w-3.5 h-3.5" />
                                Revoked
                              </span>
                            )}
                            {cert.status === "expired" && (
                              <span className="gov-badge-expired text-xs! py-0.5! px-2.5!">
                                <AlertTriangle className="w-3.5 h-3.5" />
                                Expired
                              </span>
                            )}
                          </td>

                          <td className="font-mono text-xs text-muted-foreground">
                            {cert.verification_count}
                          </td>

                          <td>
                            <div className="flex items-center justify-end gap-1">
                              <button
                                type="button"
                                onClick={() => handleDownloadPdf(cert)}
                                title="Download Certificate PDF"
                                className="p-2 rounded text-primary hover:bg-secondary transition-colors cursor-pointer"
                              >
                                <FileDown className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setQrCert(cert)}
                                title="QR Code & Share Link"
                                className="p-2 rounded text-primary hover:bg-secondary transition-colors cursor-pointer"
                              >
                                <QrCode className="w-4 h-4" />
                              </button>
                              <Link
                                href={`/v/${encodeURIComponent(
                                  cert.apostille_number
                                )}`}
                                target="_blank"
                                title="View Public Verification"
                                className="p-2 rounded text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                              >
                                <ExternalLink className="w-4 h-4" />
                              </Link>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingCert(cert);
                                  setFormOpen(true);
                                }}
                                title="Edit Certificate"
                                className="p-2 rounded text-muted-foreground hover:text-foreground hover:bg-muted transition-colors cursor-pointer"
                              >
                                <Pencil className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleToggleStatus(cert)}
                                title={
                                  cert.status === "verified"
                                    ? "Revoke Certificate"
                                    : "Restore as Verified"
                                }
                                className="p-2 rounded text-muted-foreground hover:text-foreground hover:bg-muted transition-colors cursor-pointer"
                              >
                                {cert.status === "verified" ? (
                                  <Ban className="w-4 h-4 text-warning" />
                                ) : (
                                  <CheckCircle2 className="w-4 h-4 text-success" />
                                )}
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDelete(cert)}
                                title="Delete Certificate"
                                className="p-2 rounded text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        ) : activeTab === "logs" ? (
          /* Recent Logs Tab */
          <div className="gov-card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="gov-table">
                <thead>
                  <tr>
                    <th>Queried Number</th>
                    <th>Result</th>
                    <th>Timestamp</th>
                  </tr>
                </thead>
                <tbody>
                  {logs.length === 0 ? (
                    <tr>
                      <td
                        colSpan={3}
                        className="text-center py-12 text-muted-foreground"
                      >
                        No public verification lookups recorded yet.
                      </td>
                    </tr>
                  ) : (
                    logs.map((log) => (
                      <tr key={log.id}>
                        <td className="font-mono font-medium">
                          {log.queried_number}
                        </td>
                        <td>
                          {log.found ? (
                            <span className="gov-badge-verified text-xs! py-0.5! px-2.5!">
                              Found
                            </span>
                          ) : (
                            <span className="gov-badge-revoked text-xs! py-0.5! px-2.5!">
                              Not Found
                            </span>
                          )}
                        </td>
                        <td className="text-xs text-muted-foreground">
                          {new Date(log.queried_at).toLocaleString()}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <BrandingSettingsPanel
            initialSettings={settings}
            onUpdated={(updated) => {
              setSettings(updated);
              showToast("Header & footer logos updated!");
              router.refresh();
            }}
          />
        )}
      </main>

      <CertificateFormModal
        open={formOpen}
        editing={editingCert}
        defaults={settings}
        onClose={() => {
          setFormOpen(false);
          setEditingCert(null);
        }}
        onSaved={handleSaved}
      />

      <QrCodeModal
        certificate={qrCert}
        siteBaseUrl={settings.site_base_url}
        onClose={() => setQrCert(null)}
      />
    </div>
  );
}
