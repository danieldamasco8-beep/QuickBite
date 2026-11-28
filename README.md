# QuickBite

Lightweight vanilla HTML, CSS, and ES-module JavaScript food delivery storefront with **Google-only OAuth** powered by **Supabase** and zero-framework **Netlify** deployment support.

## Project Structure

```text
quickbite/
├── index.html              # Root entry page (navbar auth, restaurant grid, modals)
├── css/
│   └── styles.css          # Coral/amber/cream design system & responsive layout
├── js/
│   ├── config.example.js   # Template for Supabase URL & publishable key
│   ├── config.js           # Client-safe Supabase URL & publishable key
│   ├── supabase.js         # Supabase JS v2 CDN client & Google OAuth helpers
│   └── script.js           # Auth state UI, search/filters, favorites & order bag
├── supabase/
│   └── schema.sql          # profiles table, first-login trigger, and strict RLS
├── netlify.toml            # Root publish config, env-to-config build step, redirects
├── .gitignore
└── README.md
```

## Features

- **Google-Only Authentication**: Uses `supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: window.location.origin } })` with persistent sessions, `onAuthStateChange`, and `signOut()`. No email/password forms.
- **Navbar Profile State**: Displays **Sign in with Google** when logged out, and swaps to the user's Google avatar, display name, and **Sign out** button when logged in.
- **Auth-Gated Actions**: Browsing, searching, and category filtering are public; opening restaurant menus, saving favorites, viewing the bag, and placing orders prompt Google sign-in if unauthenticated.
- **Automatic Profiles + Strict RLS**: First Google login automatically creates a `public.profiles` row linked to `auth.users(id)`, protected so users can only read and update their own row.

---

## Local Development

> ES modules require a local HTTP server (opening `index.html` via `file://` will block module imports).

1. Copy `js/config.example.js` to `js/config.js` (already scaffolded locally and ignored by Git) and fill in your Supabase URL and public anon key:
   ```js
   export const SUPABASE_URL = 'https://YOUR_PROJECT_REF.supabase.co';
   export const SUPABASE_ANON_KEY = 'YOUR_SUPABASE_ANON_KEY';
   ```
2. Start a local server from the project root (for example):
   - **VS Code Live Server**: Right-click `index.html` → **Open with Live Server** (e.g. `http://127.0.0.1:5500`)
   - **Node**: `npx serve .` (e.g. `http://localhost:3000`)
   - **Python**: `python -m http.server 8000` (e.g. `http://localhost:8000`)

---

## Setup & Deployment Checklist

### 1. Google Cloud Console — OAuth 2.0 Credentials

1. Open [Google Cloud Console](https://console.cloud.google.com/) and create or select a project.
2. Go to **Google Auth Platform** (or **APIs & Services → OAuth consent screen**) → configure **Branding / Audience** as **External** and add yourself as a test user (or publish when ready).
3. Go to **Clients** (or **APIs & Services → Credentials**) → **Create Credentials → OAuth client ID** → Application type: **Web application**.
4. Under **Authorized JavaScript origins**, add your local origin and (once deployed) your Netlify origin:
   - `http://localhost:3000` (or whichever local port you use, e.g. `http://127.0.0.1:5500`)
   - `https://<your-site>.netlify.app`
5. Under **Authorized redirect URIs**, add your Supabase Auth callback URL:
   - `https://<YOUR_PROJECT_REF>.supabase.co/auth/v1/callback`
6. Save and copy the **Client ID** and **Client Secret**.

### 2. Supabase — Auth Provider, Database Schema & URLs

1. In your [Supabase Dashboard](https://supabase.com/dashboard), go to **SQL Editor → New query**, paste the contents of `supabase/schema.sql`, and click **Run**.
   - This creates `public.profiles`, attaches the `on_auth_user_created` trigger on `auth.users`, and enables strict RLS policies.
2. Go to **Authentication → Providers → Google**:
   - Toggle **Enable Sign in with Google** ON.
   - Paste the **Client ID** and **Client Secret** from Google Cloud Console and click **Save**.
   - *(Optional)* Disable the **Email** provider if you want Google-only enforced at the backend too.
3. Go to **Authentication → URL Configuration**:
   - **Site URL**: set to `http://localhost:3000` while testing locally (you will update this to your Netlify URL in Step 3).
   - **Redirect URLs**: add your local origin(s) (e.g. `http://localhost:3000/**` and `http://127.0.0.1:5500/**`).
4. Go to **Project Settings → API** and copy your **Project URL** (`SUPABASE_URL`) and **anon / publishable** key (`SUPABASE_ANON_KEY`).

#### Optional: Supabase CLI Commands (Project Ref `xecarckhpevvbvhrbutx`)

If you prefer managing schema/migrations via the Supabase CLI (no global install needed with `npx`):

```bash
# 1. Initialize local Supabase CLI configuration
npx supabase init

# 2. Authenticate interactively with your Supabase account
npx supabase login

# 3. Link to your QuickBite project (prompts for your database password)
npx supabase link --project-ref xecarckhpevvbvhrbutx
```

*(Never store your database password in client code or commit it to Git.)*

### 3. Netlify — Deploy & Configure Production URLs

1. Push this repository to GitHub, GitLab, or Bitbucket (`js/config.js` contains only the public URL and client-safe publishable key protected by RLS).
2. In [Netlify](https://app.netlify.com/), click **Add new site → Import an existing project** and select your repo.
   - `netlify.toml` automatically sets `publish = "."`, writes `js/config.js` from environment variables at build time, and configures clean fallback redirects.
3. In Netlify, go to **Project configuration → Environment variables** and add:
   - `SUPABASE_URL` = your Supabase Project URL
   - `SUPABASE_ANON_KEY` = your Supabase `anon` public key
   - *Note*: Leave **Contains secret values** unchecked for `SUPABASE_ANON_KEY` — it is a public browser key secured by Supabase RLS and must be written into `js/config.js` during the build.
4. Trigger a deploy and note your live production URL (e.g. `https://<your-site>.netlify.app`).
5. **Update live URLs in Supabase & Google**:
   - In **Supabase → Authentication → URL Configuration**:
     - Update **Site URL** to `https://<your-site>.netlify.app`.
     - Add `https://<your-site>.netlify.app/**` to **Redirect URLs** (keep your `http://localhost:.../**` entry if you still develop locally).
   - In **Google Cloud Console → Credentials → your OAuth 2.0 Web Client**:
     - Ensure `https://<your-site>.netlify.app` is listed under **Authorized JavaScript origins**.
