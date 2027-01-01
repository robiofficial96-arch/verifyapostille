import { NextResponse, type NextRequest } from "next/server";
import { getAdminDbClient } from "@/lib/admin-db";
import { getAuthenticatedAdmin } from "@/lib/auth";
import { generateApostillePdfBytes } from "@/lib/pdf-generator";
import { getPortalSettings } from "@/lib/settings";
import { getBaseSiteUrl } from "@/lib/supabase/env";
import type { CertificateRecord } from "@/types/certificate";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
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

  const { id } = await context.params;
  const db = await getAdminDbClient();
  if (!db) {
    return NextResponse.json(
      { error: "Database client unavailable." },
      { status: 500 }
    );
  }

  const [{ data: certRow, error }, settings] = await Promise.all([
    db.from("certificates").select("*").eq("id", id).maybeSingle(),
    getPortalSettings(),
  ]);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  if (!certRow) {
    return NextResponse.json(
      { error: "Certificate not found." },
      { status: 404 }
    );
  }

  const certificate = certRow as CertificateRecord;
  const requestOrigin = request.nextUrl.origin;
  const qrBaseUrl =
    settings.site_base_url || getBaseSiteUrl(requestOrigin);

  const pdfBytes = await generateApostillePdfBytes(
    certificate,
    settings,
    qrBaseUrl
  );

  const safeFilename = certificate.apostille_number.replace(
    /[^A-Za-z0-9._-]/g,
    "_"
  );

  return new NextResponse(Buffer.from(pdfBytes), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="Apostille-${safeFilename}.pdf"`,
      "Cache-Control": "no-store",
    },
  });
}
