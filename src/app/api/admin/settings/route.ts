import { NextResponse } from "next/server";
import { siteConfig } from "@/config/site";
import { getAdminDbClient } from "@/lib/admin-db";
import { getAuthenticatedAdmin } from "@/lib/auth";
import {
  getPortalSettings,
  mapSettingsRow,
  validateLogoSource,
  validateSiteBaseUrl,
} from "@/lib/settings";

export async function GET() {
  const auth = await getAuthenticatedAdmin();
  if (!auth.configured) {
    return NextResponse.json(
      { error: "Supabase environment variables are not configured." },
      { status: 503 }
    );
  }
  if (!auth.user || !auth.isAdmin) {
    return NextResponse.json(
      { error: auth.reason ?? "Unauthorized." },
      { status: auth.user ? 403 : 401 }
    );
  }

  const settings = await getPortalSettings();
  return NextResponse.json({ settings });
}

export async function PATCH(request: Request) {
  const auth = await getAuthenticatedAdmin();
  if (!auth.configured) {
    return NextResponse.json(
      { error: "Supabase environment variables are not configured." },
      { status: 503 }
    );
  }
  if (!auth.user || !auth.isAdmin) {
    return NextResponse.json(
      { error: auth.reason ?? "Unauthorized." },
      { status: auth.user ? 403 : 401 }
    );
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const brand_name =
    String(body.brand_name ?? "").trim() || siteConfig.brandName;
  const tagline = String(body.tagline ?? "").trim() || siteConfig.tagline;

  const headerLogo = validateLogoSource(body.header_logo_url);
  if (headerLogo.error) {
    return NextResponse.json({ error: headerLogo.error }, { status: 400 });
  }

  const footerLogo = validateLogoSource(body.footer_logo_url);
  if (footerLogo.error) {
    return NextResponse.json({ error: footerLogo.error }, { status: 400 });
  }

  const signatureImg = validateLogoSource(body.signature_image_url);
  if (signatureImg.error) {
    return NextResponse.json({ error: signatureImg.error }, { status: 400 });
  }

  const siteBaseUrl = validateSiteBaseUrl(body.site_base_url);
  if (siteBaseUrl.error) {
    return NextResponse.json({ error: siteBaseUrl.error }, { status: 400 });
  }

  const cleanStr = (val: unknown) => {
    const s = typeof val === "string" ? val.trim() : "";
    return s.length > 0 ? s : null;
  };

  const db = await getAdminDbClient();
  if (!db) {
    return NextResponse.json(
      { error: "Database client unavailable." },
      { status: 500 }
    );
  }

  const { data: updated, error } = await db
    .from("portal_settings")
    .upsert(
      {
        id: "default",
        brand_name,
        tagline,
        header_logo_url: headerLogo.value,
        footer_logo_url: footerLogo.value,
        signature_image_url: signatureImg.value,
        site_base_url: siteBaseUrl.value,
        default_country:
          cleanStr(body.default_country) ?? siteConfig.defaultCountry,
        default_place: cleanStr(body.default_place),
        default_authority:
          cleanStr(body.default_authority) ?? siteConfig.defaultAuthority,
        default_signed_by: cleanStr(body.default_signed_by),
        default_capacity: cleanStr(body.default_capacity),
        default_seal_stamp: cleanStr(body.default_seal_stamp),
        default_notary_id: cleanStr(body.default_notary_id),
      },
      { onConflict: "id" }
    )
    .select("*")
    .single();

  if (error) {
    return NextResponse.json(
      {
        error: error.message.includes("portal_settings")
          ? "portal_settings table needs updating. Please run the latest supabase/schema.sql in Supabase SQL Editor."
          : error.message,
      },
      { status: 500 }
    );
  }

  return NextResponse.json({
    settings: mapSettingsRow(updated as Record<string, unknown>),
  });
}
