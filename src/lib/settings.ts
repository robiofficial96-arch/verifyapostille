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

  // Allow local public paths like /crest.svg
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) {
    return { value: trimmed };
  }

  // Allow safe HTTPS / HTTP URLs
  if (/^https?:\/\/.+/i.test(trimmed)) {
    return { value: trimmed };
  }

  // Allow uploaded image data URLs (PNG, JPEG, WebP, SVG, ICO) up to ~750KB encoded
  if (
    /^data:image\/(png|jpeg|jpg|webp|svg\+xml|x-icon);base64,[A-Za-z0-9+/=]+$/i.test(
      trimmed
    )
  ) {
    if (trimmed.length > 750_000) {
      return {
        value: null,
        error: "Uploaded logo image is too large. Please use an image under 500 KB.",
      };
    }
    return { value: trimmed };
  }

  return {
    value: null,
    error:
      "Invalid logo format. Upload an image (PNG, SVG, JPG, WebP) or enter a valid URL starting with https:// or /.",
  };
}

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
      .select("id, brand_name, tagline, header_logo_url, footer_logo_url, updated_at")
      .eq("id", "default")
      .maybeSingle();

    if (error || !data) {
      return DEFAULT_PORTAL_SETTINGS;
    }

    return {
      id: data.id ?? "default",
      brand_name: data.brand_name?.trim() || siteConfig.brandName,
      tagline: data.tagline?.trim() || siteConfig.tagline,
      header_logo_url: data.header_logo_url?.trim() || siteConfig.logoSrc,
      footer_logo_url: data.footer_logo_url?.trim() || siteConfig.logoSrc,
      updated_at: data.updated_at,
    };
  } catch {
    return DEFAULT_PORTAL_SETTINGS;
  }
}
