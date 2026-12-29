import { NextResponse } from "next/server";
import { getAuthenticatedAdmin } from "@/lib/auth";
import { getAdminDbClient, validateCertificateInput } from "@/lib/admin-db";

export async function PATCH(
  request: Request,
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
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const db = await getAdminDbClient();
  if (!db) {
    return NextResponse.json(
      { error: "Database client unavailable." },
      { status: 500 }
    );
  }

  // Allow quick status-only updates OR full edits
  const keys = Object.keys(body);
  if (keys.length === 1 && keys[0] === "status") {
    const statusRaw = String(body.status ?? "").toLowerCase();
    if (!["verified", "revoked", "expired"].includes(statusRaw)) {
      return NextResponse.json({ error: "Invalid status value." }, { status: 400 });
    }

    const { data: updated, error } = await db
      .from("certificates")
      .update({ status: statusRaw })
      .eq("id", id)
      .select("*")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ certificate: updated });
  }

  const parsed = validateCertificateInput(body);
  if ("error" in parsed) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }

  const { data: updated, error } = await db
    .from("certificates")
    .update(parsed.data)
    .eq("id", id)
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

  return NextResponse.json({ certificate: updated });
}

export async function DELETE(
  _request: Request,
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

  const { error } = await db.from("certificates").delete().eq("id", id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
