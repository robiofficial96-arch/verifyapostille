import { createClient } from "@supabase/supabase-js";
import { siteConfig } from "@/config/site";
import { getSupabaseEnv } from "@/lib/supabase/env";
import type { PortalSettings } from "@/types/certificate";

export const DEFAULT_PORTAL_SETTINGS: PortalSettings = {
  id: "default",
  brand_name: siteConfig.brandName,
  tagline: siteConfig.tagline,
  header_logo_url: siteConfig.logoSrc,
  footer_logo_url: siteConfig.logoSrc,
  signature_image_url: null,
  site_base_url: null,
  default_country: siteConfig.defaultCountry,
  default_place: null,
  default_authority: siteConfig.defaultAuthority,
  default_signed_by: null,
  default_capacity: "Notary Public",
  default_seal_stamp: null,
  default_notary_id: null,
};

export function validateLogoSource(raw: unknown): {
  value: string | null;
  error?: string;
} {
  if (raw === null || raw === undefined) {
    return { value: null };
  }

  const trimmed = String(raw).trim();
  if (!trimmed) {
    return { value: null };
  }

  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) {
    return { value: trimmed };
  }

  if (/^https?:\/\/.+/i.test(trimmed)) {
    return { value: trimmed };
  }

  if (
    /^data:image\/(png|jpeg|jpg|webp|svg\+xml|x-icon);base64,[A-Za-z0-9+/=]+$/i.test(
      trimmed
    )
  ) {
    if (trimmed.length > 750_000) {
      return {
        value: null,
        error:
          "Uploaded image is too large. Please use an image under 500 KB.",
      };
    }
    return { value: trimmed };
  }

  return {
    value: null,
    error:
      "Invalid image format. Upload an image (PNG, SVG, JPG, WebP) or enter a valid URL starting with https:// or /.",
  };
}

export function validateSiteBaseUrl(raw: unknown): {
  value: string | null;
  error?: string;
} {
  if (raw === null || raw === undefined) {
    return { value: null };
  }
  const trimmed = String(raw).trim().replace(/\/+$/, "");
  if (!trimmed) {
    return { value: null };
  }
  if (!/^https?:\/\/[^/\s]+/i.test(trimmed)) {
    return {
      value: null,
      error: "QR Base URL must start with https:// or http:// (e.g. https://verifyapostille.vercel.app).",
    };
  }
  return { value: trimmed };
}

function mapSettingsRow(data: Record<string, unknown>): PortalSettings {
  const str = (key: string) => {
    const val = data[key];
    return typeof val === "string" && val.trim() ? val.trim() : null;
  };

  return {
    id: str("id") ?? "default",
    brand_name: str("brand_name") ?? siteConfig.brandName,
    tagline: str("tagline") ?? siteConfig.tagline,
    header_logo_url: str("header_logo_url") ?? siteConfig.logoSrc,
    footer_logo_url: str("footer_logo_url") ?? siteConfig.logoSrc,
    signature_image_url: str("signature_image_url"),
    site_base_url: str("site_base_url"),
    default_country: str("default_country") ?? siteConfig.defaultCountry,
    default_place: str("default_place"),
    default_authority: str("default_authority") ?? siteConfig.defaultAuthority,
    default_signed_by: str("default_signed_by"),
    default_capacity: str("default_capacity") ?? "Notary Public",
    default_seal_stamp: str("default_seal_stamp"),
    default_notary_id: str("default_notary_id"),
    updated_at: str("updated_at") ?? undefined,
  };
}

export { mapSettingsRow };

export async function getPortalSettings(): Promise<PortalSettings> {
  const { url, anonKey, isConfigured } = getSupabaseEnv();
  if (!isConfigured) {
    return DEFAULT_PORTAL_SETTINGS;
  }

  try {
    const publicClient = createClient(url, anonKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    });

    const { data, error } = await publicClient
      .from("portal_settings")
      .select("*")
      .eq("id", "default")
      .maybeSingle();

    if (error || !data) {
      return DEFAULT_PORTAL_SETTINGS;
    }

    return mapSettingsRow(data as Record<string, unknown>);
  } catch {
    return DEFAULT_PORTAL_SETTINGS;
  }
}
