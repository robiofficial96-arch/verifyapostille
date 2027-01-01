-- =============================================================================
-- Apostille Verification Portal — Supabase Database Schema
-- Run this script in your Supabase Project -> SQL Editor.
-- =============================================================================

-- Enable pgcrypto if not already active (usually enabled by default in Supabase)
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Certificates Table
CREATE TABLE IF NOT EXISTS public.certificates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  apostille_number TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL DEFAULT 'verified'
    CHECK (status IN ('verified', 'revoked', 'expired')),
  document_type TEXT,
  holder_name TEXT,
  issuing_country TEXT NOT NULL DEFAULT 'Sweden',
  issuing_authority TEXT NOT NULL,
  issued_at TEXT,
  signed_by TEXT,
  capacity TEXT,
  seal_stamp TEXT,
  notary_id TEXT,
  issue_date DATE NOT NULL,
  expiry_date DATE,
  notes TEXT,
  verification_count INTEGER NOT NULL DEFAULT 0,
  last_verified_at TIMESTAMPTZ,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Case-insensitive unique lookup index
CREATE UNIQUE INDEX IF NOT EXISTS idx_certificates_number_upper
  ON public.certificates (upper(trim(apostille_number)));

CREATE INDEX IF NOT EXISTS idx_certificates_status
  ON public.certificates (status);

CREATE INDEX IF NOT EXISTS idx_certificates_created_at
  ON public.certificates (created_at DESC);

-- 2. Admin Whitelist Table
CREATE TABLE IF NOT EXISTS public.admin_users (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL UNIQUE,
  role TEXT NOT NULL DEFAULT 'admin' CHECK (role IN ('admin', 'super_admin')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 3. Verification Audit Logs Table
CREATE TABLE IF NOT EXISTS public.verification_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  certificate_id UUID REFERENCES public.certificates(id) ON DELETE SET NULL,
  queried_number TEXT NOT NULL,
  found BOOLEAN NOT NULL DEFAULT false,
  queried_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_verification_logs_queried_at
  ON public.verification_logs (queried_at DESC);

-- 4. Updated-at Trigger
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_certificates_updated_at ON public.certificates;
CREATE TRIGGER trg_certificates_updated_at
  BEFORE UPDATE ON public.certificates
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- 5. Admin Helper Function (SECURITY DEFINER avoids recursive RLS reads)
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.admin_users
    WHERE user_id = auth.uid()
  );
$$;

-- 6. Row Level Security (RLS)
ALTER TABLE public.certificates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.verification_logs ENABLE ROW LEVEL SECURITY;

-- Certificates: Only admins can directly read/write rows (public lookups go through RPC below)
DROP POLICY IF EXISTS "Admins can view all certificates" ON public.certificates;
CREATE POLICY "Admins can view all certificates"
  ON public.certificates FOR SELECT
  TO authenticated
  USING (public.is_admin());

DROP POLICY IF EXISTS "Admins can insert certificates" ON public.certificates;
CREATE POLICY "Admins can insert certificates"
  ON public.certificates FOR INSERT
  TO authenticated
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admins can update certificates" ON public.certificates;
CREATE POLICY "Admins can update certificates"
  ON public.certificates FOR UPDATE
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admins can delete certificates" ON public.certificates;
CREATE POLICY "Admins can delete certificates"
  ON public.certificates FOR DELETE
  TO authenticated
  USING (public.is_admin());

-- Admin users: Users can check their own admin membership
DROP POLICY IF EXISTS "Users can check own admin record" ON public.admin_users;
CREATE POLICY "Users can check own admin record"
  ON public.admin_users FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

-- Verification logs: Only admins can view logs
DROP POLICY IF EXISTS "Admins can view verification logs" ON public.verification_logs;
CREATE POLICY "Admins can view verification logs"
  ON public.verification_logs FOR SELECT
  TO authenticated
  USING (public.is_admin());

-- 7. Portal Branding Settings Table (Header & Footer Logos, Signature & PDF Defaults)
CREATE TABLE IF NOT EXISTS public.portal_settings (
  id TEXT PRIMARY KEY DEFAULT 'default',
  brand_name TEXT NOT NULL DEFAULT 'Verify Apostille',
  tagline TEXT NOT NULL DEFAULT 'Official digital verification of Apostille certificates.',
  header_logo_url TEXT,
  footer_logo_url TEXT,
  signature_image_url TEXT,
  site_base_url TEXT,
  default_country TEXT DEFAULT 'Sweden',
  default_place TEXT,
  default_authority TEXT DEFAULT 'Notarius Publicus',
  default_signed_by TEXT,
  default_capacity TEXT DEFAULT 'Notary Public',
  default_seal_stamp TEXT,
  default_notary_id TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS trg_portal_settings_updated_at ON public.portal_settings;
CREATE TRIGGER trg_portal_settings_updated_at
  BEFORE UPDATE ON public.portal_settings
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.portal_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public can read portal settings" ON public.portal_settings;
CREATE POLICY "Public can read portal settings"
  ON public.portal_settings FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "Admins can insert portal settings" ON public.portal_settings;
CREATE POLICY "Admins can insert portal settings"
  ON public.portal_settings FOR INSERT
  TO authenticated
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admins can update portal settings" ON public.portal_settings;
CREATE POLICY "Admins can update portal settings"
  ON public.portal_settings FOR UPDATE
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

INSERT INTO public.portal_settings (id, brand_name, tagline)
VALUES (
  'default',
  'Verify Apostille',
  'Official digital verification of Apostille certificates.'
)
ON CONFLICT (id) DO NOTHING;

-- 8. Public Verification RPC (safe exact-match lookup without exposing table listing)
CREATE OR REPLACE FUNCTION public.verify_certificate(p_number TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_clean TEXT := upper(trim(coalesce(p_number, '')));
  v_cert public.certificates%ROWTYPE;
  v_effective_status TEXT;
BEGIN
  IF v_clean = '' THEN
    RETURN jsonb_build_object('found', false);
  END IF;

  SELECT *
  INTO v_cert
  FROM public.certificates
  WHERE upper(trim(apostille_number)) = v_clean
  LIMIT 1;

  IF NOT FOUND THEN
    INSERT INTO public.verification_logs (certificate_id, queried_number, found)
    VALUES (NULL, v_clean, false);

    RETURN jsonb_build_object('found', false);
  END IF;

  -- Increment lookup count & record timestamp
  UPDATE public.certificates
  SET verification_count = verification_count + 1,
      last_verified_at = now()
  WHERE id = v_cert.id;

  INSERT INTO public.verification_logs (certificate_id, queried_number, found)
  VALUES (v_cert.id, v_cert.apostille_number, true);

  v_effective_status := v_cert.status;
  IF v_cert.status = 'verified' AND v_cert.expiry_date IS NOT NULL AND v_cert.expiry_date < CURRENT_DATE THEN
    v_effective_status := 'expired';
  END IF;

  RETURN jsonb_build_object(
    'found', true,
    'certificate', jsonb_build_object(
      'id', v_cert.id,
      'apostille_number', v_cert.apostille_number,
      'status', v_effective_status,
      'document_type', v_cert.document_type,
      'holder_name', v_cert.holder_name,
      'issuing_country', v_cert.issuing_country,
      'issuing_authority', v_cert.issuing_authority,
      'signed_by', v_cert.signed_by,
      'capacity', v_cert.capacity,
      'seal_stamp', v_cert.seal_stamp,
      'issue_date', v_cert.issue_date,
      'expiry_date', v_cert.expiry_date,
      'notes', v_cert.notes,
      'verification_count', v_cert.verification_count + 1,
      'last_verified_at', now()
    )
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.verify_certificate(TEXT) TO anon, authenticated;

-- =============================================================================
-- AFTER CREATING YOUR FIRST ADMIN USER IN SUPABASE AUTHENTICATION -> USERS:
-- Run this SQL (replacing the email with your admin email):
--
-- INSERT INTO public.admin_users (user_id, email, role)
-- SELECT id, email, 'super_admin'
-- FROM auth.users
-- WHERE email = 'admin@example.com'
-- ON CONFLICT (user_id) DO NOTHING;
-- =============================================================================
