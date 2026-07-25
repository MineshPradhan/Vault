<div align="center">

# Vault

**A private, self-hosted place to file your documents — organised by topic, searchable, and reachable from any device you sign in from.**

[![Next.js](https://img.shields.io/badge/Next.js-16.2-000000?logo=next.js&logoColor=white)](https://nextjs.org)
[![React](https://img.shields.io/badge/React-19-087EA4?logo=react&logoColor=white)](https://react.dev)
[![Supabase](https://img.shields.io/badge/Supabase-Postgres%20%2B%20Storage-3FCF8E?logo=supabase&logoColor=white)](https://supabase.com)
[![Motion](https://img.shields.io/badge/Motion-12-FFE500)](https://motion.dev)
[![Runs on](https://img.shields.io/badge/hosting-free%20tier-2f3fe0)](#running-costs)

</div>

<!-- Drop a screenshot at docs/screenshot.png and it will appear here -->
<!-- ![Vault](docs/screenshot.png) -->

---

## What it is

Most note apps make you choose between storing text and storing files. Vault does both: a **topic** groups **items**, and any item can carry **files of any type** — PDFs, images, spreadsheets, archives. Everything lives in your own Supabase project, which you own outright and can export or delete whenever you like.

It's a single-user tool by design. There's no sharing, no team features, and no analytics. Sign in on your laptop and your phone and you're looking at the same vault.

## Features

**Organising**
- Topics as first-class containers, with rename and delete
- Items carry a title, an optional note, and any number of attachments
- Items can sit outside every topic — they show as *Unfiled* rather than forcing a category
- Instant search across titles, notes, and attached filenames

**Files**
- Any file type, stored in a private bucket
- Uploads go **browser → Supabase directly**, never through the app server, so file size isn't capped by serverless request limits
- Downloads use signed links that expire after 120 seconds
- Deleting an item or topic cleans up the stored objects too, not just the database rows

**Everywhere**
- One layout that reflows from a 380px phone to a wide desktop
- Sessions persist and refresh silently, so signing in is a once-per-device thing
- Add it to your phone's home screen and it behaves like an app

## Security model

Four independent layers. Any one of them failing still leaves your data closed.

| Layer | Where | What it stops |
|---|---|---|
| Route gate | `proxy.js` | Signed-out visitors never reach a page that loads data |
| Session storage | httpOnly cookies | Page scripts can't read your access token, so XSS can't steal it |
| Server-side ownership | `app/actions.js` | Every write calls `getUser()` — which verifies with Supabase rather than trusting the cookie — then scopes the query to that user |
| Row level security | Postgres | Even a direct hit on the Supabase API with the public key returns nothing that isn't yours |

Uploads get a fifth check: the storage path is rejected unless it sits inside the caller's own `{user_id}/` folder.

> [!NOTE]
> **The publishable key is public, and that's fine.** `NEXT_PUBLIC_SUPABASE_ANON_KEY` is inlined into the browser bundle by design — the browser talks to Supabase directly, so it has to be. Supabase [documents it as safe to expose](https://supabase.com/docs/guides/database/secure-data). Row level security is what protects the data, which is why `setup.sql` enables it on every table.
>
> The key that must **never** be public is a `sb_secret_` or `service_role` key. It bypasses RLS entirely. This project never needs one.

## How it works

```mermaid
sequenceDiagram
    participant B as Browser
    participant P as proxy.js
    participant RSC as Server Component
    participant SB as Supabase

    B->>P: GET /
    P->>SB: getUser() — verify token, refresh cookies
    alt no session
        P-->>B: 307 → /login
    else signed in
        P->>RSC: continue
        RSC->>SB: fetch topics, items, files (RLS applied)
        RSC-->>B: rendered HTML + data
    end

    Note over B,SB: Uploading a file
    B->>SB: PUT bytes straight to Storage
    B->>RSC: server action registerFile()
    RSC->>SB: INSERT row after checking the path is yours
```

Reads happen in a server component, so the first paint already has your data — no loading spinner, no client-side fetch waterfall. Writes go through server actions, which revalidate the page and stream the new state back down.

### Project structure

```
proxy.js                  auth gate + cookie refresh, before every request
setup.sql                 tables, grants, RLS policies, storage bucket

app/
├── page.jsx              server component — loads your data
├── actions.js            all writes; each re-checks the user
├── globals.css           design tokens and every component style
├── layout.jsx            typography
└── login/
    ├── page.jsx
    └── actions.js        sign in / sign up

components/
├── Vault.jsx             topic rail, search, composer, toasts
├── ItemCard.jsx          one item, its files, the upload flow
└── AuthForm.jsx

lib/
├── format.js             shared helpers — deliberately not in a component
└── supabase/
    ├── server.js         reads httpOnly cookies
    └── client.js         browser client, uploads only
```

## Design notes

The interface borrows from a **card catalogue**: topics are index tabs down the left edge, and the active tab merges into the panel beside it with no border between them, the way a real folder tab does.

| Role | Value | |
|---|---|---|
| Ink | `#14161c` | Near-black with a blue cast |
| Paper | `#e9ecf2` | Cool grey, not the usual warm cream |
| Accent | `#2f3fe0` | Ultramarine, used sparingly |
| Rule | `#d0d6e2` | Hairlines and dividers |
| Danger | `#bf2740` | Destructive actions only |

Three typefaces, each with one job: **Space Grotesk** for headings, **IBM Plex Sans** for reading, **IBM Plex Mono** for anything countable — file sizes, dates, item counts. The mono is what gives records their catalogue feel. Behind everything sits a faint ledger ruling at 3.5% opacity.

Animation is deliberately concentrated in one place. The active tab is a **single plate that slides between tabs** via a shared `layoutId` — one memorable moment rather than movement everywhere. Around it: items spring in with a stagger capped at 280ms, collapse sideways when deleted, counts pop when they change, and a thin line at the top of the window tracks any in-flight write.

Two rules the animation follows:

- Everything is gated behind `useReducedMotion()`, so the OS setting genuinely turns it off.
- **No critical content depends on JavaScript to become visible.** The sign-in card animates in with a CSS keyframe, not Motion. If the bundle ever fails to load you get a working form and a console error, not a blank page.

## Quick start

You'll need **Node 20.9+** and a free Supabase account.

**1. Create the database**

Make a new project at [supabase.com](https://supabase.com), open the **SQL Editor**, paste in all of `setup.sql`, and run it. That creates the tables, the grants, the row level policies, and the private `vault` storage bucket.

**2. Turn off email confirmation** *(optional, but skips a step)*

**Authentication → Sign In / Providers → Email →** switch off **Confirm email**.

**3. Wire up the app**

```bash
npm install
cp .env.local.example .env.local
```

Fill in `.env.local` with two values from your Supabase dashboard:

| Variable | Where to find it |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Settings → API → Project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Settings → API Keys → Publishable key (`sb_publishable_…`) |

Older projects show an `anon` key instead of a publishable one. Either works.

**4. Run it**

```bash
npm run dev
```

Open <http://localhost:3000>, click **Create one**, and you're in.

## Deploying

**Vercel** is the shortest path: import the repo, add the same two environment variables, deploy. **Netlify** and **Cloudflare Pages** both work the same way.

GitHub Pages **will not** work — it serves static files only, and this app needs a server for the route gate and the server actions.

The build fetches fonts from Google via `next/font`, so the build machine needs internet. Every host has it.

## Things that will bite you

**`proxy.js` must keep its name and stay at the project root.** Next.js 16 renamed `middleware.js` to `proxy.js` and the exported function from `middleware` to `proxy`. A file with the old name is *silently ignored* — no build error, no warning — and every page becomes reachable without signing in. If auth ever stops gating routes, check this first.

**Secure cookies are dropped over plain HTTP.** If you're testing from another device on `http://192.168.x.x:3000`, a cookie marked `Secure` never gets stored, which loops you back to the login screen with no error. `lib/supabase/server.js` disables the flag outside production for exactly this reason; production over HTTPS still gets it.

**Keep shared helpers out of component files.** `lib/format.js` exists because `Vault.jsx` and `ItemCard.jsx` once imported from each other. That cycle broke the client bundle and left every animated element stuck at `opacity: 0` — a fully rendered page you couldn't see.

**Restart the dev server after editing `.env.local`.** `NEXT_PUBLIC_*` variables are baked in at build time.

## Running costs

Zero, on Supabase's free plan, with no time limit and no card required.

| | Free plan |
|---|---|
| Database | 500 MB |
| File storage | 1 GB |
| Downloads | 5 GB / month |
| Accounts | 50,000 |

One caveat worth knowing: **free projects pause after 7 days without a request.** Your data is kept — you click Resume in the dashboard to wake it. Opening the app once a week avoids it entirely.

## License

MIT. Do what you like with it.
