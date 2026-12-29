"use client";

import { useState, type ChangeEvent, type FormEvent } from "react";
import { Copy, RotateCcw, Save, Upload } from "lucide-react";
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
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleFileUpload = (
    target: "header" | "footer",
    event: ChangeEvent<HTMLInputElement>
  ) => {
    setError(null);
    const file = event.target.files?.[0];
    if (!file) return;

    if (!ACCEPTED_MIME_TYPES.has(file.type)) {
      setError("Please choose a PNG, SVG, JPG, WebP, or ICO logo image.");
      return;
    }

    if (file.size > 500 * 1024) {
      setError("Logo image must be under 500 KB.");
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === "string" ? reader.result : "";
      if (!result) return;
      if (target === "header") {
        setHeaderLogoUrl(result);
      } else {
        setFooterLogoUrl(result);
      }
    };
    reader.readAsDataURL(file);
    event.target.value = "";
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
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Failed to update branding settings.");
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

          {/* Live Mini Header Preview */}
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

          {/* Live Mini Footer Preview */}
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
          {saving ? "Saving Logos..." : "Save Branding & Logos"}
        </button>
      </div>
    </form>
  );
}
