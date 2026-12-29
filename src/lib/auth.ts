import type { User } from "@supabase/supabase-js";
import { getAllowedAdminEmails, getSupabaseEnv } from "./supabase/env";
import {
  createSupabaseServerClient,
  createSupabaseServiceClient,
} from "./supabase/server";

export interface AuthenticatedAdminResult {
  configured: boolean;
  user: User | null;
  isAdmin: boolean;
  role: string | null;
  reason?: string;
}

export async function getAuthenticatedAdmin(): Promise<AuthenticatedAdminResult> {
  const { isConfigured } = getSupabaseEnv();
  if (!isConfigured) {
    return {
      configured: false,
      user: null,
      isAdmin: false,
      role: null,
      reason: "Supabase environment variables are not configured.",
    };
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return {
      configured: false,
      user: null,
      isAdmin: false,
      role: null,
      reason: "Unable to initialize Supabase client.",
    };
  }

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return {
      configured: true,
      user: null,
      isAdmin: false,
      role: null,
      reason: "Not authenticated.",
    };
  }

  // 1. Check public.admin_users using current user session (allowed by RLS)
  const { data: adminRecord } = await supabase
    .from("admin_users")
    .select("role")
    .eq("user_id", user.id)
    .maybeSingle();

  if (adminRecord) {
    return {
      configured: true,
      user,
      isAdmin: true,
      role: adminRecord.role,
    };
  }

  // 2. Optional bootstrap: if ADMIN_EMAILS includes this email and service role key is present,
  // auto-enroll them into public.admin_users so RLS policies also authorize them.
  const allowedEmails = getAllowedAdminEmails();
  const userEmail = user.email?.toLowerCase() ?? "";
  if (userEmail && allowedEmails.includes(userEmail)) {
    const serviceClient = createSupabaseServiceClient();
    if (serviceClient) {
      const { error: upsertError } = await serviceClient
        .from("admin_users")
        .upsert(
          {
            user_id: user.id,
            email: userEmail,
            role: "super_admin",
          },
          { onConflict: "user_id" }
        );

      if (!upsertError) {
        return {
          configured: true,
          user,
          isAdmin: true,
          role: "super_admin",
        };
      }
    }
  }

  return {
    configured: true,
    user,
    isAdmin: false,
    role: null,
    reason:
      "Your account is signed in, but is not listed in the admin_users table.",
  };
}
