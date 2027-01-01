"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { Check, Copy, Download, ExternalLink, X } from "lucide-react";
import type { CertificateRecord } from "@/types/certificate";

interface QrCodeModalProps {
  certificate: CertificateRecord | null;
  siteBaseUrl?: string | null;
  onClose: () => void;
}

export function QrCodeModal({
  certificate,
  siteBaseUrl,
  onClose,
}: QrCodeModalProps) {
  const [qrDataUrl, setQrDataUrl] = useState("");
  const [copied, setCopied] = useState(false);

  const verifyPath = certificate
    ? `/v/${encodeURIComponent(certificate.apostille_number)}`
    : "";

  const resolvedOrigin =
    siteBaseUrl?.trim().replace(/\/+$/, "") ||
    (typeof window !== "undefined" ? window.location.origin : "");

  const verifyUrl = certificate ? `${resolvedOrigin}${verifyPath}` : "";

  useEffect(() => {
    if (!certificate) return;
    const origin =
      siteBaseUrl?.trim().replace(/\/+$/, "") || window.location.origin;
    const url = `${origin}/v/${encodeURIComponent(
      certificate.apostille_number
    )}`;
    QRCode.toDataURL(url, {
      width: 360,
      margin: 2,
      color: {
        dark: "#004C94",
        light: "#FFFFFF",
      },
    })
      .then(setQrDataUrl)
      .catch(() => setQrDataUrl(""));
  }, [certificate, siteBaseUrl]);

  if (!certificate) return null;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(verifyUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard permission errors
    }
  };

  const handleDownload = () => {
    if (!qrDataUrl) return;
    const link = document.createElement("a");
    link.href = qrDataUrl;
    link.download = `${certificate.apostille_number}-qr.png`;
    link.click();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="qr-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
    >
      <div className="gov-card-elevated w-full max-w-md overflow-hidden animate-fade-in">
        <div className="h-1.5 bg-primary" />
        <div className="flex items-center justify-between px-6 py-4 border-b border-border">
          <div>
            <h2
              id="qr-modal-title"
              className="font-heading text-lg font-semibold text-foreground"
            >
              Verification QR Code
            </h2>
            <p className="text-xs font-mono text-muted-foreground mt-0.5">
              {certificate.apostille_number}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 rounded text-muted-foreground hover:text-foreground hover:bg-muted transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 text-center space-y-5">
          {qrDataUrl && (
            <div className="inline-block p-3 bg-card border border-border rounded shadow-sm">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={qrDataUrl}
                alt={`QR code for ${certificate.apostille_number}`}
                width={220}
                height={220}
                className="w-55 h-55"
              />
            </div>
          )}

          <div className="text-left">
            <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1">
              Direct Verification Link
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                readOnly
                value={verifyUrl}
                className="gov-input py-2! text-xs! font-mono bg-muted!"
              />
              <button
                type="button"
                onClick={handleCopy}
                className="px-3 rounded border border-border bg-card hover:bg-muted transition-colors shrink-0 cursor-pointer"
                title="Copy Link"
              >
                {copied ? (
                  <Check className="w-4 h-4 text-success" />
                ) : (
                  <Copy className="w-4 h-4" />
                )}
              </button>
            </div>
          </div>

          <div className="flex flex-wrap gap-3 justify-center pt-2">
            <button
              type="button"
              onClick={handleDownload}
              className="gov-btn-primary text-sm! py-2! px-4!"
            >
              <Download className="w-4 h-4" />
              Download PNG
            </button>
            <a
              href={verifyPath}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded border border-border bg-card hover:bg-muted transition-colors"
            >
              <ExternalLink className="w-4 h-4" />
              Open Public Page
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
