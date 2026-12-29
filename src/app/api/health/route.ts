import { NextResponse } from "next/server";
import { getSupabaseEnv } from "@/lib/supabase/env";

export async function GET() {
  const { isConfigured, hasServiceRole } = getSupabaseEnv();
  return NextResponse.json({
    ok: true,
    supabaseConfigured: isConfigured,
    hasServiceRole,
    timestamp: new Date().toISOString(),
  });
}
