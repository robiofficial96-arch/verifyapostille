# Apostille Digital Verification Portal

Full-stack certificate & Apostille verification portal built with **Next.js (App Router)**, **Tailwind CSS**, and **Supabase** (PostgreSQL + Auth + RLS), ready for **Vercel** deployment.

## Features

- **Public Verification Portal (`/`, `/verify`, `/verify/[number]`, `/v/[number]`):**
  - Clean government-portal aesthetic (`#004C94` primary blue, `#FFCC00` gold accent, `Source Serif 4` + `Inter`).
  - Instant case-insensitive Apostille certificate verification via secure PostgreSQL RPC (`verify_certificate`).
  - Distinct states for **Verified**, **Revoked**, **Expired**, and **Certificate Not Found**.
  - Built-in local QR code generation (`qrcode`), copyable verification links, and print-friendly layout.
- **Protected Admin Portal (`/admin/login`, `/admin`):**
  - Supabase Auth login protected by Next.js `src/proxy.ts` + server-side `admin_users` whitelist & Row Level Security (RLS).
  - Create, edit, search, filter, revoke/restore, and delete certificates.
  - Customize **Header Logo**, **Footer Logo**, **Brand Name**, and **Tagline** directly from the **Header & Footer Logos** tab in `/admin` (saved in `portal_settings`).
  - Auto-generate certificate numbers, download high-res QR code PNGs, and inspect recent lookup logs.
- **Easy Rebranding:**
  - Edit `src/config/site.ts` and replace `public/crest.svg` to customize brand name, copy, footer legal text, and defaults.

---

## 1. Supabase Setup

1. Create a new project at [supabase.com](https://supabase.com).
2. Open **SQL Editor** in your Supabase Dashboard and run:
   - `supabase/schema.sql` (creates `certificates`, `admin_users`, `verification_logs`, RLS policies, and `verify_certificate` RPC).
   - *(Optional)* `supabase/seed.sql` to insert sample records including `NAR-2024-SE-00142`.
3. Create your admin user in **Authentication → Users → Add User** (email + password).
4. Grant that user admin privileges in **SQL Editor**:
   ```sql
   INSERT INTO public.admin_users (user_id, email, role)
   SELECT id, email, 'super_admin'
   FROM auth.users
   WHERE email = 'your-admin@example.com'
   ON CONFLICT (user_id) DO NOTHING;
   ```
   *(Or set `SUPABASE_SERVICE_ROLE_KEY` and `ADMIN_EMAILS=your-admin@example.com` in your `.env.local` / Vercel env vars for automatic enrollment on sign-in.)*

---

## 2. Local Development

Copy `.env.example` to `.env.local` and fill in your Supabase keys from **Project Settings → API**:

```bash
cp .env.example .env.local
npm install
npm run dev
```

Open:
- Public portal: `http://localhost:3000`
- Admin login: `http://localhost:3000/admin/login`

---

## 3. Deploy to Vercel

1. Push this directory to GitHub/GitLab/Bitbucket (or run `npx vercel`).
2. Import the repository in [Vercel](https://vercel.com/new).
3. Add the environment variables from `.env.example` in **Vercel Project → Settings → Environment Variables**:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY` *(recommended)*
   - `ADMIN_EMAILS` *(optional)*
   - `NEXT_PUBLIC_SITE_URL` *(your production URL, e.g. `https://your-site.vercel.app`)*
4. Deploy!
