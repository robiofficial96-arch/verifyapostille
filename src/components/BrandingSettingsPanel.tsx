"use client";

import { useState, type ChangeEvent, type FormEvent } from "react";
import { Copy, PenTool, RotateCcw, Save, Trash2, Upload } from "lucide-react";
import { siteConfig } from "@/config/site";
import type { PortalSettings } from "@/types/certificate";

interface BrandingSettingsPanelProps {
  initialSettings: PortalSettings;
  onUpdated: (settings: PortalSettings) => void;
}

const ACCEPTED_MIME_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/jpg",
  "image/webp",
  "image/svg+xml",
  "image/x-icon",
]);

async function convertImageFileToPngDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Failed to read file."));
    reader.onload = () => {
      const rawDataUrl =
        typeof reader.result === "string" ? reader.result : "";
      if (!rawDataUrl) {
        reject(new Error("Empty file data."));
        return;
      }

      // If PNG or JPEG already and small, keep directly to avoid re-compression;
      // otherwise normalize SVG/WebP/large images to crisp transparent PNG via canvas
      if (
        (file.type === "image/png" || file.type === "image/jpeg") &&
        file.size <= 450 * 1024
      ) {
        resolve(rawDataUrl);
        return;
      }

      const img = new Image();
      img.onerror = () => reject(new Error("Invalid image file."));
      img.onload = () => {
        const maxWidth = 800;
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(rawDataUrl);
          return;
        }
        ctx.clearRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL("image/png"));
      };
      img.src = rawDataUrl;
    };
    reader.readAsDataURL(file);
  });
}

export function BrandingSettingsPanel({
  initialSettings,
  onUpdated,
}: BrandingSettingsPanelProps) {
  const [brandName, setBrandName] = useState(initialSettings.brand_name);
  const [tagline, setTagline] = useState(initialSettings.tagline);
  const [headerLogoUrl, setHeaderLogoUrl] = useState(
    initialSettings.header_logo_url ?? siteConfig.logoSrc
  );
  const [footerLogoUrl, setFooterLogoUrl] = useState(
    initialSettings.footer_logo_url ?? siteConfig.logoSrc
  );

  // Signature & PDF Defaults
  const [signatureUrl, setSignatureUrl] = useState(
    initialSettings.signature_image_url ?? ""
  );
  const [siteBaseUrl, setSiteBaseUrl] = useState(
    initialSettings.site_base_url ?? ""
  );
  const [defaultCountry, setDefaultCountry] = useState(
    initialSettings.default_country ?? siteConfig.defaultCountry
  );
  const [defaultPlace, setDefaultPlace] = useState(
    initialSettings.default_place ?? ""
  );
  const [defaultAuthority, setDefaultAuthority] = useState(
    initialSettings.default_authority ?? siteConfig.defaultAuthority
  );
  const [defaultSignedBy, setDefaultSignedBy] = useState(
    initialSettings.default_signed_by ?? ""
  );
  const [defaultCapacity, setDefaultCapacity] = useState(
    initialSettings.default_capacity ?? "Notary Public"
  );
  const [defaultSealStamp, setDefaultSealStamp] = useState(
    initialSettings.default_seal_stamp ?? ""
  );
  const [defaultNotaryId, setDefaultNotaryId] = useState(
    initialSettings.default_notary_id ?? ""
  );

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleFileUpload = async (
    target: "header" | "footer" | "signature",
    event: ChangeEvent<HTMLInputElement>
  ) => {
    setError(null);
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    if (!ACCEPTED_MIME_TYPES.has(file.type)) {
      setError("Please choose a PNG, SVG, JPG, WebP, or ICO image.");
      return;
    }

    if (file.size > 1024 * 1024) {
      setError("Image file must be under 1 MB.");
      return;
    }

    try {
      const normalizedDataUrl =
        target === "signature"
          ? await convertImageFileToPngDataUrl(file)
          : await new Promise<string>((resolve, reject) => {
              const r = new FileReader();
              r.onerror = () => reject(new Error("Read error"));
              r.onload = () =>
                resolve(typeof r.result === "string" ? r.result : "");
              r.readAsDataURL(file);
            });

      if (!normalizedDataUrl) return;
      if (normalizedDataUrl.length > 750_000) {
        setError("Processed image exceeds 500 KB limit. Use a smaller image.");
        return;
      }

      if (target === "header") setHeaderLogoUrl(normalizedDataUrl);
      else if (target === "footer") setFooterLogoUrl(normalizedDataUrl);
      else setSignatureUrl(normalizedDataUrl);
    } catch {
      setError("Unable to process selected image.");
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);

    try {
      const res = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          brand_name: brandName.trim(),
          tagline: tagline.trim(),
          header_logo_url: headerLogoUrl.trim() || null,
          footer_logo_url: footerLogoUrl.trim() || null,
          signature_image_url: signatureUrl.trim() || null,
          site_base_url: siteBaseUrl.trim() || null,
          default_country: defaultCountry.trim(),
          default_place: defaultPlace.trim() || null,
          default_authority: defaultAuthority.trim(),
          default_signed_by: defaultSignedBy.trim() || null,
          default_capacity: defaultCapacity.trim() || null,
          default_seal_stamp: defaultSealStamp.trim() || null,
          default_notary_id: defaultNotaryId.trim() || null,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Failed to update settings.");
        setSaving(false);
        return;
      }

      onUpdated(data.settings as PortalSettings);
      setSaving(false);
    } catch {
      setError("Network error while saving settings.");
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {error && (
        <div
          role="alert"
          className="p-3.5 rounded bg-destructive/10 border border-destructive/30 text-sm text-destructive"
        >
          {error}
        </div>
      )}

      {/* Signature Image & PDF Defaults Card */}
      <div className="gov-card p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-border pb-4">
          <div>
            <h3 className="font-heading text-lg font-semibold text-foreground flex items-center gap-2">
              <PenTool className="w-4 h-4 text-primary" />
              PDF Signature &amp; Certificate Defaults
            </h3>
            <p className="text-xs text-muted-foreground mt-0.5">
              Upload your signature once here—it stays saved permanently for
              all generated certificate PDFs, and these defaults auto-fill when
              issuing new certificates.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
          {/* Signature Upload Box */}
          <div className="space-y-3">
            <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Saved Signature Image (Box 10 &amp; Page 2)
            </label>

            <div className="h-28 rounded border border-dashed border-border bg-white flex items-center justify-center p-3 overflow-hidden">
              {signatureUrl ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={signatureUrl}
                  alt="Saved Signature Preview"
                  className="max-h-22 max-w-full object-contain"
                />
              ) : (
                <span className="text-xs text-muted-foreground text-center">
                  No signature uploaded yet
                </span>
              )}
            </div>

            <div className="flex flex-wrap gap-2">
              <label className="inline-flex items-center gap-2 px-3 py-1.5 text-xs font-medium rounded border border-border bg-secondary text-secondary-foreground hover:bg-secondary/80 transition-colors cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                Upload Signature
                <input
                  type="file"
                  accept=".png,.svg,.jpg,.jpeg,.webp"
                  onChange={(e) => handleFileUpload("signature", e)}
                  className="sr-only"
                />
              </label>

              {signatureUrl && (
                <button
                  type="button"
                  onClick={() => setSignatureUrl("")}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded border border-border text-destructive hover:bg-destructive/10 transition-colors cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Remove
                </button>
              )}
            </div>
            <p className="text-[11px] text-muted-foreground">
              Tip: A transparent PNG signature looks cleanest on the PDF.
            </p>
          </div>

          {/* Default Certificate Fields */}
          <div className="lg:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1">
                QR Code Domain URL (Optional)
              </label>
              <input
                type="url"
                value={siteBaseUrl}
                onChange={(e) => setSiteBaseUrl(e.target.value)}
                placeholder="https://verifyapostille.vercel.app (defaults to current domain)"
                className="gov-input py-2! text-sm!"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1">
                Default Country (1. Country)
              </label>
              <input
                type="text"
                value={defaultCountry}
                onChange={(e) => setDefaultCountry(e.target.value)}
                placeholder="Sweden"
                className="gov-input py-2! text-sm!"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1">
                Default Place / City (5. at)
              </label>
              <input
                type="text"
                value={defaultPlace}
                onChange={(e) => setDefaultPlace(e.target.value)}
                placeholder="e.g. Stockholm"
                className="gov-input py-2! text-sm!"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1">
                Default Signed By (2. &amp; Page 2)
              </label>
              <input
                type="text"
                value={defaultSignedBy}
                onChange={(e) => setDefaultSignedBy(e.target.value)}
                placeholder="Official / Signatory Name"
                className="gov-input py-2! text-sm!"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1">
                Default Capacity (3. acting as)
              </label>
              <input
                type="text"
                value={defaultCapacity}
                onChange={(e) => setDefaultCapacity(e.target.value)}
                placeholder="Notary Public"
                className="gov-input py-2! text-sm!"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1">
                Default Issuing Authority (7. by)
              </label>
              <input
                type="text"
                value={defaultAuthority}
                onChange={(e) => setDefaultAuthority(e.target.value)}
                placeholder="Authorized Officer / Notary"
                className="gov-input py-2! text-sm!"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1">
                Default Seal / Stamp (4. &amp; 9.)
              </label>
              <input
                type="text"
                value={defaultSealStamp}
                onChange={(e) => setDefaultSealStamp(e.target.value)}
                placeholder="Official Seal / Stamp text"
                className="gov-input py-2! text-sm!"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1">
                Default Official / Notary ID (Page 2 text, optional)
              </label>
              <input
                type="text"
                value={defaultNotaryId}
                onChange={(e) => setDefaultNotaryId(e.target.value)}
                placeholder="Optional ID number shown on Page 2 certification"
                className="gov-input py-2! text-sm!"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Brand Text */}
      <div className="gov-card p-6 space-y-4">
        <div>
          <h3 className="font-heading text-lg font-semibold text-foreground">
            Portal Brand Details
          </h3>
          <p className="text-xs text-muted-foreground mt-0.5">
            Displayed alongside the header and footer logos across the public
            portal.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5">
              Brand / Portal Name
            </label>
            <input
              type="text"
              value={brandName}
              onChange={(e) => setBrandName(e.target.value)}
              placeholder={siteConfig.brandName}
              className="gov-input py-2!"
              required
            />
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5">
              Footer Tagline
            </label>
            <input
              type="text"
              value={tagline}
              onChange={(e) => setTagline(e.target.value)}
              placeholder={siteConfig.tagline}
              className="gov-input py-2!"
              required
            />
          </div>
        </div>
      </div>

      {/* Header & Footer Logos */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Header Logo Card */}
        <div className="gov-card p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="font-heading text-lg font-semibold text-foreground">
                Header Logo
              </h3>
              <p className="text-xs text-muted-foreground mt-0.5">
                Shown in the top blue navigation bar (recommended 64×64 PNG or
                SVG).
              </p>
            </div>
            <button
              type="button"
              onClick={() => setHeaderLogoUrl(siteConfig.logoSrc)}
              className="inline-flex items-center gap-1.5 text-xs px-2.5 py-1.5 rounded border border-border hover:bg-muted transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Default
            </button>
          </div>

          <div className="rounded overflow-hidden border border-border">
            <div className="h-1 bg-accent" />
            <div className="bg-primary text-primary-foreground px-4 h-16 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={headerLogoUrl || siteConfig.logoSrc}
                  alt="Header Logo Preview"
                  width={32}
                  height={32}
                  className="w-8 h-8 object-contain"
                />
                <span className="font-heading text-base font-semibold">
                  {brandName || siteConfig.brandName}
                </span>
              </div>
              <span className="text-xs px-2.5 py-1 rounded bg-sidebar-accent">
                Preview
              </span>
            </div>
          </div>

          <div className="space-y-3">
            <label className="inline-flex items-center gap-2 px-3.5 py-2 text-sm font-medium rounded border border-border bg-secondary text-secondary-foreground hover:bg-secondary/80 transition-colors cursor-pointer">
              <Upload className="w-4 h-4" />
              Upload Header Logo
              <input
                type="file"
                accept=".png,.svg,.jpg,.jpeg,.webp,.ico"
                onChange={(e) => handleFileUpload("header", e)}
                className="sr-only"
              />
            </label>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1">
                Or Logo Image URL
              </label>
              <input
                type="text"
                value={
                  headerLogoUrl.startsWith("data:") ? "" : headerLogoUrl
                }
                onChange={(e) => setHeaderLogoUrl(e.target.value)}
                placeholder={
                  headerLogoUrl.startsWith("data:")
                    ? "Uploaded image stored (paste URL to replace)"
                    : "https://example.com/logo.png or /crest.svg"
                }
                className="gov-input py-2! text-sm!"
              />
            </div>
          </div>
        </div>

        {/* Footer Logo Card */}
        <div className="gov-card p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="font-heading text-lg font-semibold text-foreground">
                Footer Logo
              </h3>
              <p className="text-xs text-muted-foreground mt-0.5">
                Shown in the bottom white footer section across all public
                pages.
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setFooterLogoUrl(headerLogoUrl)}
                className="inline-flex items-center gap-1.5 text-xs px-2.5 py-1.5 rounded border border-border hover:bg-muted transition-colors cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
                Same as Header
              </button>
              <button
                type="button"
                onClick={() => setFooterLogoUrl(siteConfig.logoSrc)}
                className="inline-flex items-center gap-1.5 text-xs px-2.5 py-1.5 rounded border border-border hover:bg-muted transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Default
              </button>
            </div>
          </div>

          <div className="rounded overflow-hidden border border-border bg-card p-4">
            <div className="flex items-center gap-2 mb-1.5">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={footerLogoUrl || siteConfig.logoSrc}
                alt="Footer Logo Preview"
                width={26}
                height={26}
                className="w-6.5 h-6.5 object-contain"
              />
              <span className="font-heading text-sm font-semibold text-foreground">
                {brandName || siteConfig.brandName}
              </span>
            </div>
            <p className="text-xs text-muted-foreground line-clamp-2">
              {tagline || siteConfig.tagline}
            </p>
          </div>

          <div className="space-y-3">
            <label className="inline-flex items-center gap-2 px-3.5 py-2 text-sm font-medium rounded border border-border bg-secondary text-secondary-foreground hover:bg-secondary/80 transition-colors cursor-pointer">
              <Upload className="w-4 h-4" />
              Upload Footer Logo
              <input
                type="file"
                accept=".png,.svg,.jpg,.jpeg,.webp,.ico"
                onChange={(e) => handleFileUpload("footer", e)}
                className="sr-only"
              />
            </label>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1">
                Or Logo Image URL
              </label>
              <input
                type="text"
                value={
                  footerLogoUrl.startsWith("data:") ? "" : footerLogoUrl
                }
                onChange={(e) => setFooterLogoUrl(e.target.value)}
                placeholder={
                  footerLogoUrl.startsWith("data:")
                    ? "Uploaded image stored (paste URL to replace)"
                    : "https://example.com/footer-logo.png or /crest.svg"
                }
                className="gov-input py-2! text-sm!"
              />
            </div>
          </div>
        </div>
      </div>

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={saving}
          className="gov-btn-primary text-sm! py-2.5! px-6!"
        >
          <Save className="w-4 h-4" />
          {saving ? "Saving Settings..." : "Save Branding & Signature Settings"}
        </button>
      </div>
    </form>
  );
}
