# Vault — Next.js

Topics, items and file attachments, stored in Supabase. Same palette and type as before; the interaction is now animated with Motion.

Built and verified against Next.js 16.2, React 19, `@supabase/ssr` 0.7, Motion 12.

---

## First, the honest bit about security

Moving to Next.js **does not hide your Supabase key.** Anything named `NEXT_PUBLIC_*` is inlined into the JavaScript bundle at build time and shipped to every browser. That's not a leak — it's required, because the browser talks to Supabase directly. It is the exact same key, equally visible, as in the static version.

What you *do* gain is real, just different from what you were expecting:

**Sessions moved into httpOnly cookies.** Before, the access token sat in `localStorage`, where any script on the page could read it. Now it's in a cookie your own JavaScript cannot touch, which closes off token theft via XSS. This is the biggest actual win.

**Access is checked before the page renders.** `proxy.js` runs on every request and redirects signed-out visitors to `/login` before a single row is fetched. Previously the whole app shipped to the browser and then decided whether to show you anything.

**Mutations are re-validated on the server.** Every write goes through a server action in `app/actions.js` that calls `getUser()` — which verifies the token with Supabase rather than trusting the cookie — and scopes the query to that user. Uploads are checked to make sure the storage path is inside your own folder.

**Row level security still does the real work.** All of the above is a second lock. If someone bypassed the app entirely and hit the Supabase API with the publishable key, RLS is what stops them, exactly as before. Keep it enabled.

The one key that must never appear in a `NEXT_PUBLIC_` variable is a **secret** or **service_role** key — it bypasses RLS completely. This project never needs one.

---

## Setup

```bash
npm install
cp .env.local.example .env.local   # then fill in your two values
npm run dev
```

Then open http://localhost:3000

Your two values come from Supabase → **Settings → API** (Project URL) and **Settings → API Keys** (Publishable key, `sb_publishable_...`; older projects show an `anon` key instead — either works).

If you haven't created the database yet, run `setup.sql` in the Supabase SQL Editor first. It creates the tables, the grants, the row level policies and the private `vault` storage bucket.

`.env.local` is already gitignored.

---

## Watch out for this one

The file is **`proxy.js`**, at the project root, exporting a function called **`proxy`**. Next.js 16 renamed `middleware.js` to this. If you rename it back, or move it into `app/` or `src/`, **Next silently ignores it** — no build error, no warning — and every page becomes reachable without signing in. If auth ever stops gating routes, check this first.

---

## Layout

```
proxy.js                  auth gate + cookie refresh, runs before every page
app/page.jsx              server component: loads your data, redirects if signed out
app/login/page.jsx        sign in / sign up
app/actions.js            all writes — each one re-checks the user server-side
lib/supabase/server.js    server client (reads httpOnly cookies)
lib/supabase/client.js    browser client (uploads only)
components/Vault.jsx      topics rail, search, composer, toasts
components/ItemCard.jsx   one item, its files, and the upload flow
setup.sql                 run this in Supabase once
```

File uploads go **straight from the browser to Supabase Storage**, so large files never pass through your Next server — that would blow past serverless request size limits. Only the small metadata row goes through a server action afterwards.

---

## The animation

- The active topic tab is a single plate that **slides between tabs** using a shared `layoutId` — the one deliberate motion moment. Everything else stays quiet.
- Items spring in with a stagger capped at 280ms, and collapse sideways on delete.
- Item counts pop when they change.
- Files slide in individually as they finish uploading, with a sweeping shimmer bar while in progress.
- A thin progress line at the top of the window tracks any in-flight server action.
- Everything is gated behind `useReducedMotion()`, so it all falls back to instant if the OS asks for reduced motion.

Motion is imported as `motion/react` — the package was renamed from `framer-motion`. If you see `framer-motion` in an older tutorial, the API is identical, only the import path differs.

---

## Deploying

**Vercel** is the least friction: import the repo, add `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` under Environment Variables, deploy.

**Netlify** and **Cloudflare Pages** both work too; add the same two variables in the dashboard.

GitHub Pages **won't** work anymore — it only serves static files, and this app needs a server for the auth gate and server actions. That's the trade you made for the cookie-based sessions.

The build fetches fonts from Google at build time (`next/font`), so the build machine needs internet. Every hosting provider's does.

---

## Still true from before

The Supabase free plan gives you 500 MB of database, 1 GB of file storage and 5 GB of downloads a month, with no time limit. Free projects pause after 7 days with no activity — data is kept, you just click Resume in the dashboard.

If sign-up seems to do nothing, check **Authentication → Sign In / Providers → Email**. With "Confirm email" on, you need to click the link before your first sign-in.
