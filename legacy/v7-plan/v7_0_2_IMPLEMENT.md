# v7.0.2 Implementation Plan — Freelance-Payments Standard-Architecture Refresh

**Initiative**: Migrate the live client-payment tool off four legacy anti-patterns (React/Vite build · git-as-database via GitHub Actions · GitHub Pages frontend · two duplicated repos) onto the current standard (vanilla HTML/CSS/JS · Supabase Postgres · Vercel dev/preview/prod env scopes · single repo). Stripe Custom Checkout and the Google-Docs PDF pipeline are preserved; only their plumbing changes. **Current topology is hybrid**: frontend on GitHub Pages, API already on Vercel (`freelance-payments-dev.vercel.app`) — v7 unifies both on Vercel.
**Revision driven by**: two in-session breadth gap-review rounds (angles A/B/C, then a focused round-2). Folds: branch-rename safety (defer to Slice 3 — load-bearing for live workflows + `track-event.js`), env sequencing + Stripe test-keys-until-Slice-4, Google token-mint host, `/api/health` reconciliation, Stripe payment-only carve-out, `.env` already-untracked, vercel.json merge, no-session auth; round-2: existing Vercel project is git-connected (don't repoint Production branch until Slice 4), `vercel env add … preview dev` CLI workaround (#16111), `.env.local` clobber + `<ORG_ID>` resolution.
**Required reading first**: `assets/docs/PAYMENTS_PLATFORM.md` (living architecture — describes the LEGACY system; gets an as-built sync after the migration) · `README.md` · `.agent/DEV_RULES.md` (method) · `.agent/STRIPE_CUSTOM_CHECKOUT_GUIDE.md` (mandatory before any Stripe work) · reference builds `everlastings-website/assets/docs/EVERLASTINGS_STORE.md` and `360-design/assets/docs/AUGUST_STYLE.md`.
**If you find missing context**: `PAYMENTS_PLATFORM.md` is living but currently describes the legacy build — confirm against the code and with Sean; don't paper over a gap here. Decisions are locked (§ Locked decisions); a *new* decision surfacing mid-build is a plan bug → stop, surface to Sean, fix the plan, continue.

---

## Locked decisions (confirmed with Sean 2026-06-28 — do not re-open)

1. **Frontend → full vanilla rewrite.** No React / Vite / TS / Tailwind / build step. pdf.js + signature canvas are vanilla-native already; Stripe Custom Checkout already uses `ui_mode:'custom'`.
2. **Data → Supabase Postgres.** Runtime job state + events + signatures in Postgres. Stripe stays the payment ledger; Google Docs stays the PDF source. Kills git-as-database (Vercel runtime FS is read-only). Daily keep-alive cron prevents free-tier pause. Provisioned via the **Supabase CLI** (not MCP).
3. **Google Drive auth → publish the OAuth app to "In production."** Zero code change; skip verification (solo-admin tool); one-time "unverified app" click-through. Removes the Testing-mode 7-day refresh-token expiry. (A keep-alive cron does NOT work — the expiry is issuance-based; a service account is blocked on consumer Google via `storageQuotaExceeded`.)
4. **PDF generation → keep Google Docs templates.** The client-grade quality differentiator; pdf-lib/HTML→PDF was tried and rejected. Settled — not an open question in any slice.

---

## Roadmap (coarse direction — NOT a build queue)

Five execution-boundary slices. Only **Slice 0** is detailed to executable depth; Slices 1–4 are direction-only and get detailed as each approaches its gate (DEV_RULES § Roadmap ≠ build queue).

- **Slice 0 — Foundation.** Add `main`/`dev` (legacy branch untouched); link the existing Vercel project + 3 env scopes; Supabase project + schema + keep-alive cron; Google OAuth → Production; env hygiene (`.env.reference`). *Additive only — legacy app on Pages/Actions keeps running unchanged; both paths coexist until Slice 3 cutover.*
- **Slice 1 — API layer port.** `api/*.js` → TS Vercel functions, consolidated under the 12-function cap via `?_action=` rewrites. `track-event` writes to Supabase (not `repository_dispatch`). Admin pipeline (`admin_push.py`) → a local CLI that writes Supabase + Stripe + generates Google-Docs PDFs.
- **Slice 2 — Vanilla frontend.** Rewrite `index.html` (login) + `job.html` (flow) + `404.html` and vanilla JS modules (gate state machine · pdf viewer · signature canvas · Stripe Custom Checkout) + vanilla CSS. Delete `src/`, Vite, Tailwind, tsconfig. (Warrants a `v7_0_x_ADDENDUM_DESIGN.md`.)
- **Slice 3 — Data migration + cutover.** Existing job JSON → Supabase rows. DNS Pages→Vercel for `payments.august.style` + `dev.payments.august.style`. **Rename `freelance-payments`→retire**, delete both workflows + `.github/scripts/`, update `track-event` (already ported in Slice 1). Retire the duplicate `freelance-payments` (prod) repo.
- **Slice 4 — Test + go-live.** Swap Stripe Production scope test→live keys; register webhook endpoints (real `STRIPE_WEBHOOK_SECRET`); full end-to-end verification on the dev preview with a test card; promote dev→main; tag `v7.x.y`.

---

## Imminent slice — Slice 0: Foundation (detailed to executable depth)

**Goal**: stand up the real infrastructure the rest of the migration builds on, changing **zero** client-facing behavior and **leaving the live legacy app (Pages + Actions + the `freelance-payments` branch) fully intact**. After Slice 0, the new env scopes, Supabase DB, and fixed Google token exist alongside the running legacy. Cutover is Slice 3.

**Pre-flight**
- Confirm you are in `freelance-payments-dev` on branch `freelance-payments`; working tree clean except this doc.
- **Confirm tooling is installed + authed**: `vercel whoami`, `supabase projects list`, `stripe --version`, `gh auth status`. Upgrade the Vercel CLI first (session note flagged 54.14.5→54.18.1).
- **Confirm current CLI syntax before provisioning** (training data drifts): Vercel via the `vercel:vercel-cli` + `vercel:env-vars` skills; Supabase via `https://supabase.com/docs/guides/local-development` + `supabase --help`. (A breadth review confirmed the commands below are current as of 2026-06; re-verify at execution.)
- **Checkpoint with Sean before each outward-facing create** (Vercel env writes on the shared project, Supabase project create, Google publish) — pre-authorized but confirmed at the moment of action. Supabase region + DB password are Sean-decisions at the checkpoint.

### Phase 0.1 — Branch model: ADD `main` + `dev` only (do NOT touch the legacy branch)
The repo's default is `freelance-payments`, which is **load-bearing for the running legacy app** — hardcoded in `admin-push.yml` (`on.push.branches`, concurrency group), `user-exit-events.yml` (checkout/pull/push refs, lines 40/73–77/106), and `api/track-event.js:110` (`repository_dispatch` `ref`). So Slice 0 **adds** the standard branches and switches only the *default*; all rename/delete of `freelance-payments` is **deferred to Slice 3** (when the workflows + `track-event` are removed/ported).
```bash
git checkout freelance-payments
git branch main                                    # main = current legacy HEAD (same commit)
git push -u origin main
git checkout -b dev && git push -u origin dev
gh repo edit seanivore/freelance-payments-dev --default-branch main
# DO NOT delete or rename freelance-payments — it still drives the live Pages deploy + event pipeline.
```
**Verification**: `git branch -a` shows `main`, `dev`, `freelance-payments` all present; the two workflows still trigger on `freelance-payments`; `dev.payments.august.style` still serves the legacy app (load it, expect 200 + correct content).
**Rollback**: `git push origin --delete main dev`; reset default via `gh repo edit`.
**Doc impact**: PAYMENTS_PLATFORM.md branching section → `main`/`dev` (legacy `freelance-payments` retires in Slice 3).

### Phase 0.2 — Vercel: link the EXISTING project + 3 env scopes
The API already runs on a Vercel project (`freelance-payments-dev.vercel.app`), **git-connected / push-triggered** (the legacy `VERCEL_DEPLOY_HOOK` was retired — confirmed in the v5 test logs). Link to it — do not create a second project. **Do NOT change its Production branch in Slice 0**: it currently auto-deploys the live API from `freelance-payments`; repointing it to `main` would auto-deploy Slice 1–3 work-in-progress straight to the live production URL (which the legacy Pages frontend calls, CORS-pinned to `dev.payments.august.style`). Leave Production = `freelance-payments`; pushing `dev` yields preview URLs for testing. The Production-branch repoint (`freelance-payments`→`main`) is a Slice 4 cutover step.
```bash
vercel login
vercel link                                        # select the EXISTING freelance-payments-dev project
vercel project inspect                              # CONFIRM deploy mechanism + Production branch FIRST
vercel env ls                                       # AUDIT what already exists before adding
# Do NOT change the Production branch here (stays = freelance-payments until Slice 4 cutover).
```
Add env vars per scope. **Source values from the local `.env` / `.env.local`** (present on disk, gitignored). Use the non-interactive form so an agent can pipe values:
```bash
printf '%s' "<value>" | vercel env add STRIPE_SECRET_KEY production
# For the PREVIEW scope, scope to the dev branch explicitly — bare `... preview` hits an open
#   CLI bug (vercel/vercel#16111, git_branch_required):
printf '%s' "<value>" | vercel env add STRIPE_SECRET_KEY preview dev
# Note: the CLI defaults Production/Preview values to Sensitive — verify by construction
#   (you seeded test), not by reading back (`env pull` returns "" for Sensitive).
# Stripe: seed TEST keys in ALL three scopes now (production | preview-dev | development).
#   Live keys are deferred to Slice 4 go-live (avoids real charges against an untested flow).
#   STRIPE_WEBHOOK_SECRET = the legacy/placeholder value until Slice 4 registers the new endpoint.
# Add now (from .env): STRIPE_SECRET_KEY, STRIPE_PUBLISHABLE_KEY, STRIPE_WEBHOOK_SECRET,
#   GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, GOOGLE_TEMPLATE_CONTRACT_ID,
#   GOOGLE_TEMPLATE_INVOICE_ID, GOOGLE_TEMPLATE_BALANCE_ID, GOOGLE_TEMP_FOLDER_ID,
#   GOOGLE_REDIRECT_URI (= the deployment's /api/google/callback — keep stable across the migration).
# Add AFTER Phase 0.3 creates the project: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY.
# GOOGLE_REFRESH_TOKEN: set ONLY in Phase 0.4 (the legacy value is the stale Testing-bound token).
vercel env pull .env.vercel.local                   # Development scope → SCRATCH file (don't clobber the populated .env.local)
```
- Intentionally **dropped** legacy keys (target architecture doesn't need them): `VITE_API_BASE_URL`, `VITE_STRIPE_PUBLISHABLE_KEY` (the vanilla frontend uses the publishable key directly — safe to expose; hardcode or inject as in Everlastings), `VERCEL_DEPLOY_HOOK`, `ANTHROPIC_API_KEY`, `OPENAI_API_KEY`.
- `SUPABASE_ANON_KEY` is **only** needed if the Slice 2 frontend reads Supabase browser-direct. The chosen model is all-reads/writes-via-`/api` (service-role server-side), so omit it unless Slice 1/2 decides otherwise.
- **Distinct value per scope** applies to the Stripe key pair (test in preview/dev, live in prod at Slice 4) and any internal secret introduced later (`openssl rand -hex 32`).
**Verification**: `vercel env ls` shows the keys across the three scopes; no live Stripe key in Production yet.
**Rollback**: `vercel env rm <NAME> <scope>`.
**Doc impact**: new Environment Variables section in PAYMENTS_PLATFORM.md (three scopes).
**⚠️ Landmine**: Development scope env vars **cannot** be marked Sensitive (Vercel rejects it); only Production/Preview. `vercel env pull` returns `""` for Sensitive-marked values — expected.

### Phase 0.3 — Supabase: project + schema + keep-alive
```bash
supabase login
supabase orgs list                                  # resolve <ORG_ID>
# Create the project (region + DB password are Sean-decisions at the checkpoint):
supabase projects create freelance-payments --org-id <ORG_ID> --region <REGION> --db-password <PW>
supabase init                                       # creates supabase/ (config.toml, migrations/)
supabase link --project-ref <REF>                   # ref from the created project
supabase migration new v7_0_1_initial_schema
# write the SQL below into the generated supabase/migrations/*_v7_0_1_initial_schema.sql
supabase db push                                    # apply to the linked remote project
git add supabase/ && git commit -m "feat(db): initial Supabase schema [v7.0.1]"
```
Schema derived from `assets/docs/uid-xxx-xxx.json`. Stripe-API config fields (`billing_scheme`, `currency`, `max_redemptions`, `duration`, `checkout_session_*`, price `count`) are **intentionally omitted** — Stripe is the ledger; the Slice 1 admin CLI carries coupon `duration`/`max_redemptions` + the checkout `return_url` template as constants.
```sql
-- jobs: admin-authored definition (immutable during the client flow)
create table jobs (
  id text primary key,                              -- 'uid-xxx-xxx'
  project text, project_scope_summary text, project_scope_full text,
  customer_name text, customer_business text, customer_title text,
  customer_email text, customer_phone text, customer_address jsonb,
  stripe_customer_id text,
  product_name text, product_description text, product_type text default 'service',
  product_unit_label text default 'Payment', product_total_payments int default 2,
  product_service_usd numeric default 0, product_discount_usd numeric default 0,
  login_name text, login_keyword text,
  stripe_product_id text,
  work_start date, work_end date, legal_jurisdiction text,
  maintenance_period_months int, maintenance_monthly_fee numeric,
  contractor_legal_name text default 'Sean August Horvath',
  stripe_price_1_id text, price1_unit_amount int, price1_nickname text, price1_pay_by text, price1_active boolean default true,
  stripe_price_2_id text, price2_unit_amount int, price2_nickname text, price2_pay_by text, price2_pay_days int, price2_late_fee int, price2_active boolean default true,
  stripe_coupon_id text, coupon_amount_off int, coupon_name text,
  created_at timestamptz default now(), updated_at timestamptz default now()
);
-- job_state: 1:1 mutable FluxGate timestamps + product active flag
create table job_state (
  job_id text primary key references jobs(id) on delete cascade,
  logged_in timestamptz, contract_signed timestamptz, invoice timestamptz,
  payment_1 timestamptz, balance timestamptz, payment_2 timestamptz,
  product_active boolean default true, updated_at timestamptz default now()
);
-- signatures: legal audit record (contractor row seeded; client row on signing)
create table signatures (
  id bigserial primary key,
  job_id text references jobs(id) on delete cascade,
  party text check (party in ('contractor','client')),
  legal_name text, signed_date timestamptz, signature_image text,
  created_at timestamptz default now()
);
-- events: append-only behavior log (replaces the Actions→git event pipeline)
create table events (
  id bigserial primary key,
  job_id text references jobs(id) on delete cascade,
  type text not null, payload jsonb default '{}'::jsonb,
  created_at timestamptz default now()
);
-- documents: generated PDF metadata (Google-Docs pipeline output)
create table documents (
  job_id text references jobs(id) on delete cascade,
  kind text check (kind in ('contract','invoice','balance')),
  doc_id text, file_id text, url text, pdf text, sha256 text,
  created_at timestamptz default now(),
  primary key (job_id, kind)
);
-- RLS posture: enable on all tables; NO anon policies. All client-facing reads/writes go
-- through /api functions using the SERVICE ROLE key (server-side, bypasses RLS). Because there
-- is no session/JWT, every MUTATING /api call must re-present the login credential (name+keyword)
-- or a minted capability token — the exact mechanism is a Slice 1 design step (the schema has no
-- job-scoped token column yet). Detailed access paths land in Slice 1.
alter table jobs enable row level security;
alter table job_state enable row level security;
alter table signatures enable row level security;
alter table events enable row level security;
alter table documents enable row level security;
```
Keep-alive cron: **merge** a `crons` key into the existing `vercel.json` (which already has load-bearing `rewrites` + CORS `headers` — do NOT replace the file). It points at `/api/health` (a trivial `select 1` endpoint built in Slice 1):
```json
"crons": [ { "path": "/api/health", "schedule": "0 9 * * *" } ]
```
A cron at a not-yet-existing path deploys fine and 404s at runtime (verified) — so it is **inert until Slice 1** builds `/api/health`. Consequence: if the Slice 0→1 gap exceeds 7 days with no other DB activity, the free-tier project pauses (manual "Restore" in the dashboard — acceptable, no production traffic yet). Slice 0's own `db push` + verification selects reset the 7-day timer at Slice 0 end. Commit the merged `vercel.json`.
**Verification**: `supabase db push` succeeds; 5 tables visible; service-role `select * from jobs limit 1` works; `vercel.json` retains its rewrites + headers and adds the cron.
**Rollback**: drop the migration / `supabase migration repair`; project deletable via CLI if abandoned.
**Doc impact**: new Data Model section in PAYMENTS_PLATFORM.md (5 tables; Stripe = ledger).

### Phase 0.4 — Google OAuth → Production (token durability)
The existing Vercel deployment already serves `/api/google/*` with a **registered redirect URI**, so mint the new token there (no redirect-URI mismatch). Manual (Sean does the console click; agent prepares exact steps):
1. Google Cloud Console → APIs & Services → OAuth consent screen → **Publishing status → "Publish app" → In production.** Do **not** start verification; accept the unverified state (a one-time "unverified app" warning at consent; the 100-user lifetime cap is irrelevant — only Sean ever authorizes Drive/Docs).
2. Re-mint the refresh token (the Testing-bound one is being discarded): hit `https://freelance-payments-dev.vercel.app/api/google/auth`, complete consent (click through the warning), copy `refresh_token` from the callback.
3. Store it: `printf '%s' "<token>" | vercel env add GOOGLE_REFRESH_TOKEN production` (+ preview/development if those exercise Drive).
**Verification**: a `validate_google_token`-style refresh succeeds; after >7 days the token still works (Production behavior).
**Note**: an unrelated Google rule auto-revokes a refresh token unused for 6 months (issuance/usage-based — a keep-alive can't help it); irrelevant for an actively-used tool, noted for completeness.
**Rollback**: none needed (publishing is reversible in console; token re-mintable).
**Doc impact**: PAYMENTS_PLATFORM.md Google note → "OAuth app in Production; refresh token non-expiring." **See memory**: `google-oauth-7day-fix`, `keep-google-docs-pdf`.

### Phase 0.5 — Env hygiene (`.env` is already clean)
`.env` is **already untracked + gitignored** (verified: `git ls-files` count 0; `.gitignore` has `.env`). So there is nothing to untrack — Phase 0.5 only adds the all-scope reference file:
```bash
printf '\n# Key reference (all scopes) — never commit\n.env.reference\n' >> .gitignore
# Create .env.reference by hand: dev/preview/prod values for every key, labeled by scope (Sean's record).
git add .gitignore && git commit -m "chore(env): gitignore .env.reference [v7.0.1]"
```
**Verification**: `git check-ignore .env.reference` prints the path; `git ls-files | grep -c '^\.env$'` → `0` (already).
**Doc impact**: none.
**Repo housekeeping (note for Slice 1)**: `.example.env` has a stale key `GOOGLE_TEMPLATE_INVOICE_BALANCE_ID` (everything else uses `GOOGLE_TEMPLATE_BALANCE_ID`) — fix it so the template stops misleading.

### Slice 0 — Subagent groupings
0.1 first (branches). 0.3 (Supabase) runs parallel to 0.2 (Vercel) **except** the two Supabase env vars, which are gated on 0.3's output. 0.4 (Google) is independent/manual. 0.5 last. Drafting the migration SQL can overlap Vercel linking. The orchestrator does NOT delegate: outward-facing creates, branch-state, commits, the Sean checkpoints.

### Slice 0 — End-to-end verification
- `git branch -a` → `main` + `dev` added, `freelance-payments` untouched; default = `main`.
- **Legacy unaffected**: `dev.payments.august.style` loads (200, correct content); both workflows still trigger on `freelance-payments`.
- `vercel env ls` → 3 scopes populated (preview scoped to `dev`); no live Stripe key in Production; Vercel Production branch unchanged (still `freelance-payments`); `vercel.json` keeps rewrites/headers + adds the cron.
- `supabase db push` clean; 5 tables; service-role `select` works.
- Google OAuth app shows "In production"; fresh refresh token in Production scope.
- `.env.reference` ignored; `.env` untracked.

---

## Later (direction only — detail arrives as each slice approaches its gate)

**Slice 1 — API layer port**
- Port `api/{create-checkout-session,session-status,webhook,track-event}.js` + `api/google/{auth,callback}.js` to TS. Consolidate to **6 functions** via `?_action=` rewrites (cap is 12 — ample headroom): `/api/checkout` (create + session-status), `/api/job` (fetch + gate-update), `/api/events` (track), `/api/google` (auth + callback — preserve the `/api/google/callback` path registered in Google Console), `/api/webhook`, `/api/health` (keep-alive `select 1`). Everlastings' `vercel.json` is the proven rewrite-map template. **`api/*.ts` must compile to CommonJS** (set `module`/`target` in tsconfig) — ES2020 crashes the deployed runtime, masked by `vercel dev`.
- `track-event` writes rows to `events` + advances `job_state` directly in Supabase (delete the `repository_dispatch` bridge + the `ref:'freelance-payments'` dispatch).
- Supabase access server-side via service-role key; **design the no-session capability mechanism** (every mutating call re-presents name+keyword or a minted per-job token — browser never holds the service key).
- **Stripe — payment-only subset** (an invoice payment, NOT physical goods): `mode:'payment'`, single line item = the invoice/balance amount, **no** `shipping_address_collection`, **no** `shipping_options`, mount Contact + Billing + Payment elements only. The guide's "always provide a $0 shipping option or `canConfirm` stays false" rule applies **only** when shipping-address collection is enabled — it does not here. Still obey the core landmines: `initCheckout({fetchClientSecret})` not `initCheckoutElementsSdk`; no `update*` over a mounted element; probe the live bundle on a real preview first.
- Admin pipeline: re-author `admin_push.py` (Stripe catalog sync + Google-Docs PDF gen + manifest) as a **local CLI** Sean runs on demand → writes `jobs`/`documents` rows + Stripe objects. No Actions, no commits.

**Slice 2 — Vanilla frontend**
- `index.html` (login: name + keyword → `/api/job`), `job.html` (the 7-gate FluxGate from `src/App.tsx`), `404.html`. Vanilla JS modules mirroring the legacy components: gate state machine · pdf viewer (pdf.js, `PdfViewer.tsx`) · signature canvas (`PenCanvas.tsx`) · Stripe Custom Checkout (`CheckoutForm.tsx`). Vanilla CSS (port the Tailwind look). Delete `src/`, `vite.config.ts`, `tsconfig*`, `tailwind.config.js`, `postcss.config.js`. Plan a `v7_0_x_ADDENDUM_DESIGN.md` (polished UI → exclusively-executable + render-tune pass).

**Slice 3 — Data migration + cutover**
- One-shot script: `assets/jobs/*.json` → `jobs`/`job_state`/`signatures`/`documents`/`events`.
- DNS: point `payments.august.style` + `dev.payments.august.style` at Vercel; remove `CNAME`/Pages.
- **Now** retire `freelance-payments`: delete `.github/workflows/{admin-push,user-exit-events}.yml` + `.github/scripts/`, delete the remote branch, archive the duplicate `freelance-payments` (prod) repo. (`track-event` was already ported off the dispatch in Slice 1.)

**Slice 4 — Test + go-live**
- Swap Production scope Stripe test→live; register webhook endpoints (`stripe listen` / dashboard) → real `STRIPE_WEBHOOK_SECRET`; end-to-end test the full client journey on the dev preview with a test card; **repoint the Vercel Production branch `freelance-payments`→`main`**; promote dev→main; tag `v7.x.y`.

---

## Landmines ledger (the "settled — do not re-raise" truths; append verified findings each round)

1. **Stripe init:** `stripe.initCheckout({ fetchClientSecret })`, NOT `initCheckoutElementsSdk` (both exist → silent wrong-API). Never `update*` over a mounted element (double-writer → `IntegrationError` → `confirm()` blocked). Probe the live bundle on a real preview URL first.
2. **Stripe payment-only:** this flow has NO physical goods — no `shipping_address_collection`, no `shipping_options`. The "$0 shipping option or `canConfirm` stuck false" rule applies ONLY when shipping collection is on. Mount Contact + Billing + Payment only.
3. **Vercel function cap:** Hobby caps at 12 functions. The port lands at **6** — ample headroom, so a dedicated `/api/health` keep-alive endpoint is fine (the "never a dedicated endpoint" rule was an Everlastings-specific cap squeeze). Still consolidate related actions via `?_action=`.
4. **Branch safety:** `freelance-payments` is load-bearing for the LIVE app — hardcoded in `admin-push.yml`, `user-exit-events.yml`, and `api/track-event.js:110`. Slice 0 only ADDS `main`/`dev` + switches the default; ALL rename/delete is deferred to Slice 3 (after the workflows + dispatch are removed/ported). Keep `.github/workflows/` present on `main` until Slice 3 (the `workflow_dispatch` resolves against the default branch). Separately, do NOT change the Vercel **Production branch** until Slice 4 — it is git-connected and auto-deploys to the live API.
5. **`.env` already clean:** it is untracked + gitignored — do NOT run `git rm --cached .env` (errors). Only `.env.reference` needs gitignoring.
6. **vercel.json is a MERGE target:** it already carries `rewrites` + CORS `headers` — add the `crons` key, never replace the file.
7. **Docs path:** `dist/` is gitignored — tracked docs (incl. this one) live under `assets/docs/`, not `dist/assets/docs/`.
8. **Google OAuth:** publish to Production, do NOT pursue verification (one-time unverified-warning click expected). The 7-day expiry is Testing-mode + issuance-based — a keep-alive cron cannot fix it; a service account is blocked on consumer Google (`storageQuotaExceeded`). Keep `GOOGLE_REDIRECT_URI`/`/api/google/callback` stable through the consolidation.
9. **Keep Google Docs for PDFs:** settled quality decision; do not propose pdf-lib/HTML→PDF in any slice.
10. **Supabase:** free-tier pauses after ~7 days inactivity (manual restore, no auto-resume) → daily keep-alive cron once `/api/health` exists. Set up via CLI, not MCP. RLS on, no anon policies, service-role server-side; no session/JWT → mutating calls must carry the login credential each time.
11. **Vercel `api/*.ts` → CommonJS** (`module`/`target` in tsconfig); ES2020 crashes the deployed runtime, masked by `vercel dev`. Test on the real preview URL.
12. **Hybrid topology today:** frontend on Pages, API already on Vercel (`freelance-payments-dev.vercel.app`), **git-connected / push-triggered** (the `VERCEL_DEPLOY_HOOK` was retired) — `vercel link` to the EXISTING project; audit its env first; do NOT change its Production branch before Slice 4 (it auto-deploys to the live API).

---

## Cross-references
- Architecture / current state / data model → `assets/docs/PAYMENTS_PLATFORM.md` (legacy now; as-built sync due post-migration).
- Stripe Custom Checkout contract → `.agent/STRIPE_CUSTOM_CHECKOUT_GUIDE.md`.
- Reference builds → `everlastings-website/assets/docs/EVERLASTINGS_STORE.md`, `360-design/assets/docs/AUGUST_STYLE.md`.
- Method / versioning / branching / gap-review → `.agent/DEV_RULES.md`.
- Decisions + diagnoses → project memory (`v7-refresh-decisions`, `google-oauth-7day-fix`, `keep-google-docs-pdf`, `git-as-database-antipattern`, `sean-prefers-reversible-fixes`).
