"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertTriangle, Lock } from "lucide-react";
import { siteConfig } from "@/config/site";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

interface AdminLoginFormProps {
  configured: boolean;
  redirectTo?: string;
}

export function AdminLoginForm({
  configured,
  redirectTo = "/admin",
}: AdminLoginFormProps) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    const supabase = createSupabaseBrowserClient();
    if (!supabase) {
      setError("Supabase environment variables are not configured yet.");
      return;
    }

    setLoading(true);
    const { error: signInError } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });

    if (signInError) {
      setError(signInError.message);
      setLoading(false);
      return;
    }

    router.push(redirectTo);
    router.refresh();
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-background px-4 py-12">
      <div className="gov-card-elevated w-full max-w-sm overflow-hidden animate-fade-in">
        <div className="h-1.5 bg-primary rounded-t-md" />
        <div className="p-8">
          <div className="w-14 h-14 rounded-full bg-secondary flex items-center justify-center mx-auto mb-4">
            <Lock className="w-6 h-6 text-secondary-foreground" />
          </div>

          <h1 className="font-heading text-xl font-semibold text-center text-foreground mb-1">
            Admin Login
          </h1>
          <p className="text-sm text-muted-foreground text-center mb-6">
            {siteConfig.registrySubtitle}
          </p>

          {!configured && (
            <div className="mb-5 p-3 rounded bg-warning/15 border border-warning/40 text-xs text-foreground flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-warning shrink-0 mt-0.5" />
              <span>
                Configure{" "}
                <code>NEXT_PUBLIC_SUPABASE_URL</code> and{" "}
                <code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code> first to enable login.
              </span>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="mb-4 p-3 rounded bg-destructive/10 border border-destructive/30 text-xs text-destructive"
            >
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Email address"
                aria-label="Email address"
                className="gov-input"
                autoComplete="email"
                required
                disabled={!configured || loading}
              />
            </div>

            <div>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Password"
                aria-label="Password"
                className="gov-input"
                autoComplete="current-password"
                required
                disabled={!configured || loading}
              />
            </div>

            <button
              type="submit"
              disabled={!configured || loading}
              className="gov-btn-primary w-full"
            >
              {loading ? "Signing In..." : "Sign In"}
            </button>
          </form>
        </div>
      </div>

      <Link
        href="/"
        className="mt-6 text-xs text-muted-foreground hover:text-primary transition-colors"
      >
        &larr; Back to {siteConfig.brandName}
      </Link>
    </div>
  );
}
