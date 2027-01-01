"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Printer,
  XCircle,
} from "lucide-react";
import { siteConfig } from "@/config/site";
import type { PublicCertificate } from "@/types/certificate";

interface CertificateResultCardProps {
  configured: boolean;
  demoMode?: boolean;
  found: boolean;
  certificate?: PublicCertificate;
  queriedNumber: string;
  siteBaseUrl?: string | null;
  error?: string;
}

function formatDate(dateString: string | null) {
  if (!dateString) return "—";
  const parsed = new Date(dateString);
  if (Number.isNaN(parsed.getTime())) return dateString;
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(parsed);
}

export function CertificateResultCard({
  configured,
  demoMode = false,
  found,
  certificate,
  queriedNumber,
  siteBaseUrl,
  error,
}: CertificateResultCardProps) {
  const [qrDataUrl, setQrDataUrl] = useState<string>("");
  const [copiedLink, setCopiedLink] = useState(false);

  useEffect(() => {
    if (!certificate) return;
    const origin =
      siteBaseUrl?.trim().replace(/\/+$/, "") ||
      (typeof window !== "undefined" ? window.location.origin : "");
    const verifyUrl = `${origin}/v/${encodeURIComponent(
      certificate.apostille_number
    )}`;
    QRCode.toDataURL(verifyUrl, {
      width: 220,
      margin: 1,
      color: {
        dark: "#111111",
        light: "#FFFFFF",
      },
    })
      .then((url) => setQrDataUrl(url))
      .catch(() => setQrDataUrl(""));
  }, [certificate, siteBaseUrl]);

  const handleCopyLink = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      // Clipboard blocked
    }
  };

  if (!configured && !demoMode) {
    return (
      <div className="gov-card-elevated max-w-lg mx-auto animate-fade-in overflow-hidden">
        <div className="h-1.5 bg-warning rounded-t-md" />
        <div className="p-8 text-center">
          <div className="w-14 h-14 rounded-full bg-warning/15 flex items-center justify-center mx-auto mb-4">
            <AlertTriangle className="w-7 h-7 text-warning" />
          </div>
          <h2 className="font-heading text-xl font-semibold mb-2">
            Database Setup Required
          </h2>
          <p className="text-muted-foreground text-sm leading-relaxed">
            Supabase environment variables are not configured yet. Add{" "}
            <code className="px-1.5 py-0.5 rounded bg-muted text-foreground text-xs">
              NEXT_PUBLIC_SUPABASE_URL
            </code>{" "}
            and{" "}
            <code className="px-1.5 py-0.5 rounded bg-muted text-foreground text-xs">
              NEXT_PUBLIC_SUPABASE_ANON_KEY
            </code>{" "}
            and run <code className="text-xs">supabase/schema.sql</code> to
            activate live certificate verification.
          </p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="gov-card-elevated max-w-lg mx-auto animate-fade-in overflow-hidden">
        <div className="h-1.5 bg-destructive rounded-t-md" />
        <div className="p-8 text-center">
          <div className="w-14 h-14 rounded-full bg-destructive/10 flex items-center justify-center mx-auto mb-4">
            <AlertTriangle className="w-7 h-7 text-destructive" />
          </div>
          <h2 className="font-heading text-xl font-semibold mb-2">
            Verification Error
          </h2>
          <p className="text-muted-foreground text-sm">{error}</p>
        </div>
      </div>
    );
  }

  if (!found || !certificate) {
    return (
      <div className="gov-card-elevated max-w-lg mx-auto animate-fade-in overflow-hidden">
        <div className="h-1.5 bg-destructive rounded-t-md" />
        <div className="p-8 text-center">
          <div className="w-14 h-14 rounded-full bg-destructive/10 flex items-center justify-center mx-auto mb-4">
            <AlertTriangle className="w-7 h-7 text-destructive" />
          </div>
          <h2 className="font-heading text-xl font-semibold mb-2">
            {siteConfig.notFoundTitle}
          </h2>
          <p className="text-muted-foreground text-sm leading-relaxed">
            {siteConfig.notFoundDescription}
          </p>
          {queriedNumber && (
            <p className="mt-4 text-xs font-mono text-muted-foreground">
              Searched: {queriedNumber}
            </p>
          )}
          {demoMode && (
            <p className="mt-4 text-xs text-muted-foreground bg-muted px-3 py-2 rounded">
              Demo preview mode (Supabase not connected yet). Try{" "}
              <strong className="font-mono text-foreground">
                NAR-2024-SE-00142
              </strong>{" "}
              for verified or{" "}
              <strong className="font-mono text-foreground">
                NAR-2023-SE-00091
              </strong>{" "}
              for revoked.
            </p>
          )}
        </div>
      </div>
    );
  }

  const isVerified = certificate.status === "verified";
  const isRevoked = certificate.status === "revoked";
  const topBarClass = isVerified
    ? "bg-success"
    : isRevoked
    ? "bg-destructive"
    : "bg-warning";

  const resolvedOrigin =
    siteBaseUrl?.trim().replace(/\/+$/, "") ||
    (typeof window !== "undefined" ? window.location.origin : "");

  const shareUrl = `${resolvedOrigin}/v/${encodeURIComponent(
    certificate.apostille_number
  )}`;

  return (
    <div className="max-w-lg mx-auto animate-fade-in">
      <div className="gov-card-elevated overflow-hidden">
        <div className={`h-1.5 ${topBarClass} rounded-t-md`} />

        {demoMode && (
          <div className="bg-warning/15 border-b border-warning/30 px-6 py-2 text-xs text-foreground text-center print:hidden">
            <strong>Demo Preview:</strong> Connect Supabase keys in{" "}
            <code>.env.local</code> for live database records.
          </div>
        )}

        <div className="p-6 sm:p-8">
          {/* Status Badge + Centered Heading (matching reference layout) */}
          <div className="text-center mb-7">
            <div className="mb-3">
              {isVerified && (
                <span className="gov-badge-verified text-xs! tracking-wide">
                  <CheckCircle2 className="w-4 h-4" />
                  VERIFIED
                </span>
              )}
              {isRevoked && (
                <span className="gov-badge-revoked text-xs! tracking-wide">
                  <XCircle className="w-4 h-4" />
                  REVOKED
                </span>
              )}
              {!isVerified && !isRevoked && (
                <span className="gov-badge-expired text-xs! tracking-wide">
                  <AlertTriangle className="w-4 h-4" />
                  EXPIRED
                </span>
              )}
            </div>

            <h2 className="font-heading text-xl font-semibold text-foreground">
              Apostille Certificate Details
            </h2>
          </div>

          {/* 2-Column Details Grid */}
          <dl className="grid grid-cols-2 gap-x-6 gap-y-5 text-left">
            <div>
              <dt className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground mb-0.5">
                Apostille Number
              </dt>
              <dd className="text-sm font-medium text-foreground">
                {certificate.apostille_number}
              </dd>
            </div>

            <div>
              <dt className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground mb-0.5">
                Country of Issue
              </dt>
              <dd className="text-sm font-medium text-foreground">
                {certificate.issuing_country}
              </dd>
            </div>

            <div>
              <dt className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground mb-0.5">
                Issuing Authority
              </dt>
              <dd className="text-sm font-medium text-foreground">
                {certificate.issuing_authority}
              </dd>
            </div>

            <div>
              <dt className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground mb-0.5">
                Date of Issue
              </dt>
              <dd className="text-sm font-medium text-foreground">
                {formatDate(certificate.issue_date)}
              </dd>
            </div>

            {certificate.signed_by && (
              <div>
                <dt className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground mb-0.5">
                  Signed By
                </dt>
                <dd className="text-sm font-medium text-foreground">
                  {certificate.signed_by}
                </dd>
              </div>
            )}

            {certificate.capacity && (
              <div>
                <dt className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground mb-0.5">
                  Capacity
                </dt>
                <dd className="text-sm font-medium text-foreground">
                  {certificate.capacity}
                </dd>
              </div>
            )}

            {certificate.holder_name && (
              <div>
                <dt className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground mb-0.5">
                  Issued To
                </dt>
                <dd className="text-sm font-medium text-foreground">
                  {certificate.holder_name}
                </dd>
              </div>
            )}

            {certificate.document_type && (
              <div>
                <dt className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground mb-0.5">
                  Document Type
                </dt>
                <dd className="text-sm font-medium text-foreground">
                  {certificate.document_type}
                </dd>
              </div>
            )}

            {certificate.seal_stamp && (
              <div>
                <dt className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground mb-0.5">
                  Seal / Stamp
                </dt>
                <dd className="text-sm font-medium text-foreground">
                  {certificate.seal_stamp}
                </dd>
              </div>
            )}

            {certificate.expiry_date && (
              <div>
                <dt className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground mb-0.5">
                  Valid Until
                </dt>
                <dd className="text-sm font-medium text-foreground">
                  {formatDate(certificate.expiry_date)}
                </dd>
              </div>
            )}
          </dl>

          {certificate.notes && (
            <div className="mt-5 p-3 rounded bg-muted/70 border border-border text-xs text-muted-foreground">
              {certificate.notes}
            </div>
          )}

          {/* Centered QR Code at Bottom of Card */}
          {qrDataUrl && (
            <div className="mt-7 flex justify-center">
              <div className="p-2.5 bg-white border border-border rounded shadow-xs inline-block">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={qrDataUrl}
                  alt={`QR Code for ${certificate.apostille_number}`}
                  width={120}
                  height={120}
                  className="w-30 h-30"
                />
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Subtle Utility Links Below Card */}
      <div className="mt-4 flex items-center justify-center gap-4 text-xs text-muted-foreground print:hidden">
        <button
          type="button"
          onClick={() => handleCopyLink(shareUrl)}
          className="inline-flex items-center gap-1.5 hover:text-primary transition-colors cursor-pointer"
        >
          {copiedLink ? (
            <>
              <Check className="w-3.5 h-3.5 text-success" />
              Link Copied
            </>
          ) : (
            <>
              <Copy className="w-3.5 h-3.5" />
              Copy Verification Link
            </>
          )}
        </button>
        <span>&middot;</span>
        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-1.5 hover:text-primary transition-colors cursor-pointer"
        >
          <Printer className="w-3.5 h-3.5" />
          Print
        </button>
      </div>
    </div>
  );
}
