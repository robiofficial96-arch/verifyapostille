import { NextResponse } from "next/server";
import { siteConfig } from "@/config/site";
import { getAdminDbClient } from "@/lib/admin-db";
import { getAuthenticatedAdmin } from "@/lib/auth";
import { getPortalSettings, validateLogoSource } from "@/lib/settings";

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
      },
      { onConflict: "id" }
    )
    .select("id, brand_name, tagline, header_logo_url, footer_logo_url, updated_at")
    .single();

  if (error) {
    return NextResponse.json(
      {
        error:
          error.message.includes("portal_settings")
            ? "portal_settings table not found. Please run the latest supabase/schema.sql in Supabase SQL Editor."
            : error.message,
      },
      { status: 500 }
    );
  }

  return NextResponse.json({
    settings: {
      id: updated.id,
      brand_name: updated.brand_name || siteConfig.brandName,
      tagline: updated.tagline || siteConfig.tagline,
      header_logo_url: updated.header_logo_url || siteConfig.logoSrc,
      footer_logo_url: updated.footer_logo_url || siteConfig.logoSrc,
      updated_at: updated.updated_at,
    },
  });
}
