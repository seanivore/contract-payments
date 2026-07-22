# Slice 0 — Build Report / As-Built (v8.2.0)

**Status:** ✅ **COMPLETE** — built 2026-07-22 from `v8_2_0_IMPLEMENT.md`. All 7 gate items pass (admin signs in on `dev.contract.august.style` → `role: admin`). All work on `dev`; `main` untouched.

**Purpose of this file:** the authoritative as-built record for a fresh agent to line-by-line update `assets/docs/CONTRACT_PAYMENTS.md` (living architecture) and `README.md`. Where this report and the IMPLEMENT disagree, **this report + the code win** (the IMPLEMENT was the plan; several assumptions proved wrong at execution — see Deviations). Secret VALUES live only in gitignored `.env.reference`; this file carries non-secret ids/names only.

---

## 1. What Slice 0 delivered (as-built)

- **Repo scaffold** (0.1): `package.json`(+lock), `tsconfig.json`, `vercel.json`, `.gitignore`(appended), `.example.env`, `.vercelignore`, `api/_lib/supa.ts`, `api/auth.ts`, `api/health.ts`, `api/google.ts`, `index.html`, `assets/js/auth.js`, `assets/css/main.css`, `supabase/config.toml` + 2 migrations. 4 API function files counted (`_lib` excluded), well under the 12 cap.
- **Supabase** (0.2): project **`contract-payments`**, ref **`pmjynysgocwzeebojoja`**, region **us-east-1**, org `tbehcmaddjhffderojlj`. URL `https://pmjynysgocwzeebojoja.supabase.co`. 9 tables + `documents` storage bucket (private) pushed. Public signups **disabled** (behaviorally verified). Admin user **`sean@august.style`** (id `471eff31-5fd7-4021-a3cd-fce8ba951b18`, `app_metadata.role=admin`, email_confirm, no auth email). **Signing key = ES256** (asymmetric, local JWT verify).
- **Vercel** (0.3): project **`contract-payments`** (id `prj_eqxbywmOPrx6b6iEsZDsVQbXy6tS`), GitHub-connected, **production branch = `main`**, Node 24. Env seeded across **all 3 scopes in one pass**. **Deployment Protection (SSO) OFF** for dev.
- **DNS / domains** (0.4): `contract.august.style` **A 76.76.21.21** (production), `dev.contract.august.style` **A 76.76.21.21** (preview, git branch `dev`). Both DNS-only. Old `payments.august.style` + `dev.payments.august.style` (CNAME→seanivore.github.io) **deleted**.
- **Email** (0.5): **Resend sends, Cloudflare Email Routing receives** — both on the `contract` subdomain. Resend domain `contract.august.style` **Verified**; test send delivered + reply/receive confirmed. Forward: `sean@contract.august.style → sean@august.style`.
- **Google OAuth** (0.6): **NEW Google Cloud project** (see Deviation #2). `drive.file` scope only, published to Production, fresh refresh token, app Drive folder **`11x3U0NSgSZZcanVpL3qmP--RGP_FQB9K`** ("contract-payments").
- **Signature → CDN** (0.7): `signature-horvath.png` (375×100 PNG) live at `https://cdn.august.style/media/signature-horvath.png` (R2 bucket `portfolio`, raw PNG).

Latest `dev` deploy at report time: `241d056`. `main` HEAD: `a55a814` (unchanged).

---

## 2. DEVIATIONS from the IMPLEMENT — the doc-sync must reflect these

**#1 — Vercel runs `api/*.ts` as Node ESM, NOT esbuild-bundled → relative imports need `.js` extensions.**
The IMPLEMENT's Phase 0.1 note ("imports are extensionless — Vercel's esbuild resolves them") is **WRONG**. Functions 500'd with `ERR_MODULE_NOT_FOUND` until `import { requireUser } from './_lib/supa.js'` (explicit `.js`). **Every future `api/**` relative import needs the `.js` extension.** (Add to landmines; fixed in commit `15f9720`.)

**#2 — NEW Google Cloud project created; legacy OAuth app NOT reused (overrides locked decision 5's reuse premise).**
The legacy app (project "contract-invoice", client `880111924408`) carried **40+ scopes** (14 non-sensitive + 32 sensitive + restricted Drive/Gmail) — a shared kitchen-sink app; publishing it demanded Google verification, and stripping scopes would break Sean's other tooling. **Sean created a fresh project** "**Contract and Payments Platform**" (project id **`contract-august-style`**, number **`377700331523`**) with a new **Web-application OAuth client**, **`drive.file` scope ONLY**, **External**, **Published to Production** (no verification; this is what kills the 7-day Testing-mode refresh-token expiry — the legacy platform's #1 pain). New `GOOGLE_CLIENT_ID` (`377700331523-…`) + secret replaced the legacy ids in `.env.reference` (all scopes) + Vercel. Redirect URIs registered: `https://dev.contract.august.style/api/google/callback` + `https://contract.august.style/api/google/callback`. Homepage/privacy/terms set to `contract.august.style` paths; authorized domain `august.style`. Google Drive API + Google Docs API enabled on the new project.

**#3 — Env-key rule changed (overrides locked decision 12) → now DEV_RULES v4.9.0.**
Set **all scopes at once, each correct from the start: PRODUCTION = live Stripe keys, PREVIEW + DEVELOPMENT = test keys.** NOT "test everywhere until go-live then swap." Prod scope is dormant until `main` is promoted (Slice 4), so live keys sit correct until then; Slice 4 keeps only the live-webhook-secret step. Also formalized: **`.env.reference` is a durable RECORD, not a machine grep-source** (read once in one script if needed; never architect per-command inline-greps around it).

**#4 — Email architecture: Resend send + Cloudflare receive; Cloudflare Email-Routing subdomain set up 100% via API.**
Sean explored Resend-for-both (send+receive) and rejected it: Resend inbound is webhook-only (no native Gmail forward); Cloudflare forwards to Gmail free/native; inbound email is peripheral (structured negotiation happens in-platform, Gmail is the human-correspondence inbox). **The IMPLEMENT's "add subdomain is dashboard-only" is WRONG** — receiving was set up entirely via API: create the routing rule via `POST /zones/{zone}/email/routing/rules` + DNS-add `route1/2/3.mx.cloudflare.net` MX (apex priorities 76/88/5). Needs token perms **Zone·Email Routing Rules** + **Account·Email Routing Addresses**. (CLI-win; DEV_RULES-worthy per Sean.)

**#5 — Inbox is `sean@august.style`** (the IMPLEMENT assumed `sean@august.style`; Sean 32-replaced across docs). The Slice-1 inbound worker forwards here.

**#6 — `dev.contract.august.style` is an A record (76.76.21.21), not a CNAME.** Vercel now recommends the A anchor IP for the dev subdomain too (its recommendations were swapped from the doc). `contract.august.style` A is unchanged (landmine 26, required for MX coexistence). Zone precedent confirmed (for-jesse/townsend on A 76.76.21.21).

**#7 — Supabase key/CLI realities.** New project carries BOTH legacy JWT keys (`anon`/`service_role`) AND new `sb_publishable_`/`sb_secret_` keys (the new ones have `name:"default"`). **Using the `sb_` keys.** The CLI **redacts `sb_secret_`** → the real secret came from the dashboard reveal (Sean supplied it directly). `disable_signup` done via Management API PATCH (needs a personal access token / `SUPABASE_ACCESS_TOKEN`). CLI drift: `supabase link` uses `--password` (not `-p`); two `migration new` in the same second collided → files written manually with distinct versions.

**#8 — Deployment Protection (SSO) toggled OFF via CLI** — `vercel project protection disable contract-payments --sso` works on CLI 56 (previously believed dashboard-only).

**#9 — Repo-root `.env` breaks the Supabase CLI's dotenv parser** (a malformed line `X-SUBSCRIPTION-TOKEN=`, hyphens invalid in env names — an unrelated grab-bag file). Worked around by temporarily moving `.env` to scratchpad during each Supabase CLI call (never edited). Sean may rename/comment that line at leisure.

---

## 3. Concrete as-built facts (for the architecture doc)

- **Supabase:** ref `pmjynysgocwzeebojoja` · us-east-1 · ES256 signing · 9 tables + `documents` bucket · signups disabled · admin `sean@august.style`.
- **Vercel:** project `prj_eqxbywmOPrx6b6iEsZDsVQbXy6tS` · prod branch `main` · dev→preview / main→production · SSO off · env: prod=live/preview+dev=test Stripe, rest scope-uniform.
- **Google:** project `contract-august-style` (#377700331523) · new OAuth client (Web app) · `drive.file` only · Published to Production · Drive+Docs APIs on · app folder `11x3U0NSgSZZcanVpL3qmP--RGP_FQB9K`.
- **Cloudflare (zone august.style):** DNS — `contract` A 76.76.21.21, `dev.contract` A 76.76.21.21, `send.contract` MX(feedback-smtp,10)+SPF, `resend._domainkey.contract` DKIM, `contract` MX route1/2/3.mx.cloudflare.net (receive), `_dmarc.contract` DMARC p=none. Email Routing rule `sean@contract.august.style → sean@august.style`.
- **Resend:** domain `contract.august.style` Verified · From `sean@contract.august.style` · tracking OFF, subaddressing OFF.
- **CDN:** `https://cdn.august.style/media/signature-horvath.png` (R2 bucket `portfolio`).
- **API surface built:** `api/auth.ts` (`_action=me` only), `api/health.ts` (CRON_SECRET-gated keepalive), `api/google.ts` (OAuth mint auth/callback, ungated in Slice 0), `api/_lib/supa.ts` (service client + `requireUser` getClaims gate).

---

## 4. Gate results (all green)

1 HTTPS 200 · 2 login→role:admin + wrong-pw errors + 0 `PLACEHOLDER_` served · 3 health+Bearer→`{ok:true}` · 4 email send+receive · 5 Google token exchange + folder + In-Production · 6 signature CDN 200 image/png · 7 `payments.*` DNS gone + `.env.reference` complete + `main` clean.

---

## 5. Doc-sync checklist (for the fresh agent — CONTRACT_PAYMENTS.md + README.md)

**In `assets/docs/CONTRACT_PAYMENTS.md`:**
- Remove `[spec-only]` from anything Slice 0 shipped (infra, auth, schema, deployment, email).
- **Email Architecture** section: confirm Resend-send/Cloudflare-receive; add that the receive side is API-provisioned (rule + MX), inbox `sean@august.style`, subaddressing/tracking off.
- **Document Pipeline / OAuth**: replace any legacy-app reuse language with the **new project `contract-august-style` (#377700331523), `drive.file`-only, Published to Production, app folder id** (Deviation #2). Note `GOOGLE_TEMPLATE_*` still empty (Slice 2) — and flag Sean's open question on whether the doc set stays contract/invoice/balance (decide when templates are built).
- **Deployment** section: prod branch `main`, SSO off in dev (on at Slice 4), both domains as **A** records, env rule = prod-live/preview+dev-test set once (DEV_RULES v4.9.0).
- **Data Model / API Surface**: 9 tables live as specced; API files built = auth/health/google/_lib only (rest are Slice 1+). Note the `.js`-extension ESM requirement for `api/**` imports (Deviation #1).
- **Common Pitfalls / Landmines**: add Deviations #1, #4, #6, #7, #8, #9.

**In `README.md`:** reflect the deployed dev URL, the "signed-in as admin" milestone reached, the stack as-built (Supabase/Vercel/Google/Resend+Cloudflare/Stripe-test), and the branch flow. (Read it first — it's currently pre-build.)

---

## 6. Deferred to later slices (do NOT treat as missing)
- `GOOGLE_TEMPLATE_*` ids — Slice 2 (templates created through the app; drive.file can't reach legacy ones).
- Cloudflare Email **Worker** (`/api/email` inbound POST) — Slice 1 (Cloudflare currently plain-forwards to Gmail; the log-to-platform worker is Slice 1).
- `STRIPE_WEBHOOK_SECRET` — test-mode Slice 3, live-mode Slice 4.
- Stripe **live** keys already seeded to the production scope (dormant until `main` promotion, Slice 4).
- Full product features (clients, negotiation, signing, payments) — Slices 1–3.
