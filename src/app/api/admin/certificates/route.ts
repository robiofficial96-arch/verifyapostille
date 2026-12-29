import { NextResponse } from "next/server";
import { getAuthenticatedAdmin } from "@/lib/auth";
import {
  computeAdminStats,
  getAdminDbClient,
  validateCertificateInput,
} from "@/lib/admin-db";
import type { CertificateRecord } from "@/types/certificate";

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

  const db = await getAdminDbClient();
  if (!db) {
    return NextResponse.json(
      { error: "Database client unavailable." },
      { status: 500 }
    );
  }

  const [{ data: certs, error: certsErr }, { data: logs }] = await Promise.all([
    db
      .from("certificates")
      .select("*")
      .order("created_at", { ascending: false }),
    db
      .from("verification_logs")
      .select("*")
      .order("queried_at", { ascending: false })
      .limit(20),
  ]);

  if (certsErr) {
    return NextResponse.json({ error: certsErr.message }, { status: 500 });
  }

  const list = (certs ?? []) as CertificateRecord[];
  return NextResponse.json({
    certificates: list,
    stats: computeAdminStats(list),
    recentLogs: logs ?? [],
  });
}

export async function POST(request: Request) {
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

  const parsed = validateCertificateInput(body);
  if ("error" in parsed) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }

  const db = await getAdminDbClient();
  if (!db) {
    return NextResponse.json(
      { error: "Database client unavailable." },
      { status: 500 }
    );
  }

  const { data: created, error } = await db
    .from("certificates")
    .insert({
      ...parsed.data,
      created_by: auth.user.id,
    })
    .select("*")
    .single();

  if (error) {
    const isDuplicate =
      error.code === "23505" ||
      error.message.toLowerCase().includes("duplicate");
    return NextResponse.json(
      {
        error: isDuplicate
          ? `Certificate number "${parsed.data.apostille_number}" already exists.`
          : error.message,
      },
      { status: isDuplicate ? 409 : 500 }
    );
  }

  return NextResponse.json({ certificate: created }, { status: 201 });
}
