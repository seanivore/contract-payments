# v8.3.0 Implementation Plan — Contract-Payments Platform (clean rebuild)

**Initiative**: Build the contract-and-payments platform at `contract.august.style` from scratch in this repo: admin creates clients + contracts on-platform, structured negotiation with change tracking, e-signature, Google-Docs PDFs, Cloudflare email, flexible milestone payments via Stripe Elements-with-Checkout-Sessions, all state in Supabase. Replaces the legacy freelance-payments platform entirely (no compatibility constraints; its outstanding client 2nd payment is a deliberate live test of THIS platform at go-live).
**Round status (v8.3.0)**: **Slice 0 (Foundation) SHIPPED and gate-passed** — built from v8_2_0; as-built record in `v8_2_0_SLICE0_BUILD_REPORT.md` + the living architecture doc. This v8.3 round opens **Slice 1 (Clients & negotiation) detailing** — its functionality-design passes + the Claude Design technical packet / seam-pin are in progress (`v8_3_0_DESIGN_PASS_PAYMENTS.md`, `v8_3_0_DESIGN_PASS_NEGOTIATION.md`, `packet/`, `REVERSE_GAPS.md`). **Slice 1 is NOT yet gate-certified — do NOT build it from this doc until it clears the A/B/C/D gate.** Slice 0's detail below is retained as reference only.
**For Slice 0: ALL decisions were made — the builder LOCATED and APPLIED.** For Slice 1: decisions are being settled now via the design passes; a genuinely-new decision surfacing here is expected planning, not a bug — surface it to Sean and fold it.
**Rationale lives in `_RATIONALE.md` in this directory** (gate history, provenance) — don't read it unless genuinely stuck.
**If you find missing context**: `assets/docs/CONTRACT_PAYMENTS.md` is living — confirm with Sean and update it; don't paper over a gap here.
**Required reading first**: `assets/docs/CONTRACT_PAYMENTS.md` (living architecture) · `README.md` · `.agents/DEV_RULES.md` (method) · `assets/docs/archive/v8_0/PROJECT_UPDATE.md` (the mandate these locked decisions come from) · project memory (`v8-locked-decisions`, `v8-landmines-carryover`, `legacy-platform-pointers`).
**Stripe-guide note**: `.agents/STRIPE_CUSTOM_CHECKOUT_GUIDE.md` was updated 2026-07-20 with a **dahlia breaking-update section** (ui_mode `custom`→`elements`; init method per current docs = `initCheckoutElementsSdk({clientSecret})`, legacy rule inverted; probe decides). Read that section first; its composition rules (no `update*` over mounted elements, probe-first) remain binding.

---

## Plan of attack (suggested — the orchestrator owns the final shape)

1. Read this doc end-to-end once before running any command; `assets/docs/CONTRACT_PAYMENTS.md` is the architecture reference alongside it.
2. The phase spine is sequential where it matters: 0.1 (repo scaffold + first-deploy files) → 0.2 (Supabase) → 0.3 (Vercel project/env/first deploy) → 0.4 (DNS) → 0.5 (email) / 0.6 (Google OAuth) / 0.7 (R2 signature asset) → 0.8 (record consolidation + the 7-item gate). 0.5/0.6/0.7 are parallelizable AFTER 0.3–0.4, and peer agents (full agents — clean context, orchestrator model/effort) are the right tool for the parallel tracks: hand each its phase text verbatim — with the § Subagent groupings non-delegation list still in force (outward-facing creates, the Sean checkpoints, branch state, commits, and `.env.reference` contents all route through the orchestrator; peers carry their phase's research, verification, and prep).
3. **`.env.reference` is ORCHESTRATOR-OWNED.** It is the single cross-phase value record, and its strip-then-append UPSERT is a read-modify-write — two peers writing concurrently can lose lines. Route every `.env.reference` WRITE through the orchestrator — nearly every phase writes it (0.2 through 0.8), and the concurrent writers under the parallel schedule are 0.5∥0.6∥0.7, so serializing any one pair is NOT a substitute; peers may READ it freely.
4. Human (Sean) moments are BATCHED at the named checkpoints — the pre-flight browser-OAuth logins (`vercel login`/`supabase login`/`wrangler login`, batched at the start per pre-flight), Phase 0.2 (region/passwords + the sb_secret reveal), Phase 0.3 (Stripe TEST keys, same sitting; plus that phase's dashboard visit — dev-branch domain + preview protection), Phase 0.5 (Resend signup/API key + the Gmail destination-verify click), Phase 0.6 (ONE console sitting scheduled AFTER the `api/google.ts` deploy, so publish + redirect URIs + the mint consent click land in a single visit). Schedule them as batches; never scatter one-off asks.
5. Commit per file/step with descriptive messages — the git history IS the build log. Push `dev` freely; **do NOT push the app to `main`** (Slice 4 promotes it). **One sanctioned exception (done 2026-07-22, `main` commit `032a4eb`):** `main` carries a deliberate **keep-alive-only prod deploy** — `/api/health` cron + a static landing, NO app frontend — so Vercel's production-only cron keeps the free-tier DB warm during dev; `main` is force-set to `dev` at go-live.
6. Run every per-phase Verification block as you go and the 7-item gate at 0.8 as the slice exit; verify by driving the real thing (curls against the preview, `dig`, CLI reads) — never by assuming.
7. **Slice 0 is shipped; Slice 1 is the imminent slice, now in detailing.** Slice 1 opened with its functionality-design passes (`v8_3_0_DESIGN_PASS_PAYMENTS.md`, `v8_3_0_DESIGN_PASS_NEGOTIATION.md`) + the Claude Design technical packet / seam-pin (`v8_3_0_ADDENDUM_DESIGN.md` + `packet/data-flow.md` + `packet/contract-fields.catalog.md` + `packet/data.js`), with the reverse-gap channel at `REVERSE_GAPS.md`. Still ahead: the aesthetic anchor (Sean's call), the A/B/C/D gate, and the build. Slices 2–4 remain direction-only.

---

## Locked decisions (ALL are made — nothing is open; do not re-open)

1. **Vanilla HTML/CSS/JS frontend + TypeScript Vercel functions** (ESM — the old CommonJS constraint is gone from Vercel docs). No React/Vite/Tailwind/build step.
2. **Supabase Postgres** is the source of truth for all runtime state; provisioned via **Supabase CLI** (org `tbehcmaddjhffderojlj`), not MCP. Daily keep-alive cron.
3. **Supabase Auth**: admin (Sean, `app_metadata.role='admin'`) + client accounts created **in-platform** via server-side `auth.admin.createUser` (`email_confirm:true` — zero auth emails). Client onboarding = temp password shown once in admin UI + `app_metadata.must_change_password` gate + forced in-app change.
4. **Email split-stack (revised by Sean 2026-07-20)**: **Resend** REST send (free 3k/mo, 100/day, GA) + **Cloudflare Email Routing** receive on `contract.august.style`, From `sean@contract.august.style`. Cloudflare Email Sending was researched and REJECTED for now (public beta + requires Workers Paid $5/mo) — revisit at GA; sending is isolated in `api/_lib/email.ts` so the swap is one file + DNS records. (**Boundary**: `email.ts` is the transport — the single module that talks to a provider — and it imports its message bodies from `api/_lib/emails/`. Swapping providers touches `email.ts` only; the templates don't know who sends them.) Apex mail untouched — subdomain records only. (Apex `august.style` is Sean's personal mail: iCloud Custom Domain configured + inbound MX on Cloudflare Routing forwarding to his Gmail — a hybrid; the build never touches it. See Phase 0.5.)
5. **PDFs via Google Docs templates** (contract, invoice, balance): `files.copy` → `documents.batchUpdate` (replaceAllText + one `replaceImage` for the contractor signature) → `files.export` PDF → Supabase Storage. **Scope: `drive.file` ONLY** (non-sensitive — no unverified-app warning, no user cap); consequence: v8 templates are created through the app (Slice 2) since `drive.file` reaches only app-created files. OAuth app still published to Production (the 7-day Testing-mode refresh-token expiry applies regardless of scope).
6. **Stripe Elements with Checkout Sessions** (`ui_mode:'elements'`, `mode:'payment'`, payment-only — no shipping). **No per-job Products/Prices/Coupons**: one Stripe Customer per client; each payment request = a session with ad-hoc `line_items[].price_data`; DB is truth, Stripe is ledger; native receipts via `payment_intent_data.receipt_email`.
7. **Fully flexible payment schedule** per job (revised by Sean 2026-07-20 — the old "default 50/50 pair" was legacy `new_job.py` carryover, not a design choice, and is dropped). The values in play: a project **amount**, an optional **discount**, an optional **booking payment** due on signing, and **any number** of milestone payments — each with its own amount, milestone description, and date-or-manual trigger. **These are filled and edited freely in ANY order during negotiation — no forced sequence, nothing locked** — and the whole thing is validated only at finalization (signing-activation). No fixed count, no default split. Rows live in `payment_requests`, authored during negotiation (NOT seeded at job creation); Stripe only ever sees one row's amount at checkout time (ad-hoc `price_data`). The exact authoring UX and where the sum-equals-net-owed invariant is enforced are a **Slice-1 functionality-design-pass output**, not decided here.
8. **No Stripe coupons** — `jobs.discount_cents` lives in the DB, reflected on invoices/contract as Subtotal/Discount/Total; Stripe only ever receives the actual per-payment amounts. (Consistent with 7: the DB is the whole schedule/discount model; Stripe is a dumb payment ledger.)
9. **Signatures**: client types legal name + date; contractor side fully automated — the PNG at `~/Development/freelance-payments/assets/media/signature-horvath.png` (375×100, transparent) uploaded to `cdn.august.style`, placed via `replaceImage` next to the typed name.
10. **Domains**: `contract.august.style` (production) + `dev.contract.august.style` (dev-branch preview), DNS on Cloudflare (token `CLOUDFLARE_API_TOKEN` in shell), records DNS-only (gray cloud). Old `payments.august.style` + `dev.payments.august.style` records deleted in Slice 0.
11. **IDs via `mkid`** (`~/bin`, from `~/Development/scripts`): `mkid --prefix job --family pay` per job (shared stem across a job's document set), `mkid --prefix cus` per client. Never `uid`, never `--uuid7`.
12. **Vercel**: new Hobby project `contract-payments`; `dev`→preview, `main`→production; env seeded across all three scopes at setup (test Stripe keys until go-live); gitignored `.env.reference` records every secret by scope; `?_action=` rewrite consolidation; preview protection OFF during dev; no git/GitHub automations.
13. **Cancellation semantics** (Sean 2026-07-20): job cancellation is admin-only, allowed from any state EXCEPT `complete` (including after signing), and is terminal — it bulk-flips every `pending`/`requested` `payment_request` to `void` while never touching `paid` rows (ledger). A single `payment_request` can also be voided on its own (Slice 3), from `pending`/`requested` only.

---

## Roadmap (coarse direction — NOT a build queue)

Five execution-boundary slices. **Slice 0 shipped**; **Slice 1 is now the imminent slice (in detailing)**; Slices 2–4 stay direction-only until each approaches its gate.

- **Slice 0 — Foundation.** ✅ **SHIPPED (2026-07-22)** — as-built in `v8_2_0_SLICE0_BUILD_REPORT.md`. Repo scaffold (config, minimal api + login shell); Supabase project + full schema + admin user; Vercel project + domains + 3-scope env; Cloudflare DNS (+ old-platform DNS removal); email (Resend send + Cloudflare Routing receive + inbound worker); Google OAuth (drive.file, Production, fresh token); signature PNG → CDN; `.env.reference`. **Verification gate: Sean logs in as admin on `dev.contract.august.style` and `/api/auth?_action=me` returns his role.**
- **Slice 1 — Clients & negotiation.** Admin console: create client (auth user + temp password + `cus_` id), job creation (`mkid --prefix job --family pay`), negotiated-details form over `contract_fields`; change-tracking + `pending_review_by` flags; client portal fill-in view; notification emails; both-agree → `agreed`. Claude Design collab begins; `_ADDENDUM_DESIGN.md` becomes substantive.
- **Slice 2 — Finalization, PDFs & signing.** Prefab `contract_sections` (editable until `agreed`); v8 Google Docs templates **created through the app** (expanded placeholder set + dummy signature image with alt-text `contractor-signature`); generation pipeline; signing activation → invoice PDF email; client typed-signature flow; contractor `replaceImage` automation; signed PDF stored + emailed.
- **Slice 3 — Payments.** Elements checkout (probe live bundle first), `payment_requests` lifecycle (date-cron reminders + admin completion trigger), webhook (raw-body), receipts, balance invoice, paid-in-full completion.
- **Slice 4 — Go-live & retirement.** Live Stripe keys in Production scope + real webhook secret; preview protection ON; final agentic end-to-end; promote dev→main; collect the legacy client's outstanding 2nd payment as the live test; archive `freelance-payments`/`freelance-payments-dev` repos + old Vercel project.

---

## Imminent slice — Slice 1: Clients & negotiation (DETAILING — not yet gate-certified)

Slice 1 delivers the admin console + client portal for **client accounts + structured contract negotiation** (through `both agree → agreed`). Its functionality-design passes are folded (below) and the **Claude Design technical packet is CD-ready** (`packet/brief.md` is self-contained per CLAUDE_DESIGN_COLLAB v1.4.0 — CD reads only the packet). **Two tracks now run in parallel:** (a) the **CD mockup track** — CD builds the UI against the pinned seam, and the aesthetic anchor emerges from that human-direct session; (b) the **CC track** — detail this IMPLEMENT to executable depth → the A/B/C/D gate → build the backend. They sync through `packet/data-flow.md` + `REVERSE_GAPS.md` (CD's prototype surfaces reverse gaps that fold into the gate rounds). **Build the backend only after the gate clears.**

**Where the settled detail lives** (read these — this section is the summary):
- **Functionality-design passes** (the settled logic): `v8_3_0_DESIGN_PASS_PAYMENTS.md` · `v8_3_0_DESIGN_PASS_NEGOTIATION.md`.
- **Claude Design technical packet** (CD's whole world — self-contained per CLAUDE_DESIGN_COLLAB v1.4.0, CD reads ONLY the packet): `packet/brief.md` (thesis + KILL list + build list + per-surface functionality/UX with data-in/out + states) · `packet/data-flow.md` (entities/actions/envelopes) · `packet/contract-fields.catalog.md` (the 19-field catalog) · `packet/data.js` (the mock). (The addendum holds the same per-surface UX for the CC side.)
- **Reverse-gap channel**: `REVERSE_GAPS.md`.

**Settled decisions — payment-schedule authoring** (full rationale in the payments pass):
- Order-free admin authoring on `/api/jobs`: `update` (money `total_cents`/`discount_cents`), `upsert-payment`, `delete-payment`; allowed in `{draft, negotiating, agreed}`, frozen at `signing`+.
- The `sum(non-void) = total − discount` invariant is checked ONCE at Slice-2 `activate-signing` (`422 schedule_unbalanced`), never per-keystroke; a non-blocking balance meter shows during negotiation.
- `kind` pinned: `deposit` = the (≤1) booking payment, `scheduled` = every milestone; `complete` stays balance-driven (`final`/`completion` are optional invoice labels only).
- `position` is creation-order-only (append `MAX+1`, no user reorder) → the inline `unique(job_id, position)` is never transiently violated → **NO deferrable-constraint migration**.
- First-payment firing (Slice 2) prefers `kind='deposit'` over raw position; a future-dated first row waits for the cron. **Zero-net-owed is forbidden** at activation (`422 zero_net_owed`).

**Settled decisions — negotiation / change-flag flow** (full rationale in the negotiation pass):
- A field's viewer-relative state is `pending_review_by` vs the viewer: settled / needs-my-review / awaiting-their-review; a counter-edit supersedes the pending review (no rigid turn-taking).
- `update-fields` sets `updated_by=caller` + flips `pending_review_by=other` + one `field_changed` event; `mark-reviewed` clears only the caller's flags; projection (money) keys reject writes; admin-only keys reject client writes.
- **Stale-agree CLOSED**: `agreed ⟺` both parties have an `agreed` event postdating the last content change (set `{field_changed, section_added/changed/deleted, money_changed}`) AND zero live pending flags; `agree` rejects `409 must_review_first` if the caller still holds flags; the last change invalidates all prior agrees.
- **Edit-lock**: writable in `draft` (admin) + `negotiating` (both); a write at `agreed` reverts `agreed → negotiating` (the owned **ninth transition**); `signing`+ hard-rejects — so PDFs always render a write-frozen, both-assented contract.
- `open-to-client` is admin-only `draft → negotiating` + a passwordless invite; clients never see `draft` jobs. Section add/edit/delete uses the same flag/review mechanic (library content + decomposition remain Slice 2).
- **Contract-field catalog**: 19 keys in three classes — `stored` / `identity` (seeded from `clients`) / `projection` (read-only, no row seeded: money from `jobs`, `project_title`←`jobs.title`, `client_email`←`clients.email`). See the catalog file (Sean's revisions folded).

**Backend-needs folds** (from the passes' §"Backend needs surfaced" — implementation invariants for the build): a single catalog-driven write-authorization helper (used by `update-fields` + the seeder); the seeder skips `class=projection` rows; `events.type` + the content-change set live in a shared constant; `jobs.update` (money) MUST emit `money_changed` and perform the `agreed→negotiating` revert; inbound-mail association + Stripe `receipt_email` use `clients.email`, never the `client_email` contract field; `create-client` captures `business`/`title`/`phone`/`address` for seed defaults. (Freeze-time text→typed-column canonicalization of `work_*`/`legal_jurisdiction` is Slice 2.)

**Open calls for Sean** (genuinely-new decisions surfaced during detailing — confirm/adjust):
1. **Payment id minting** — ✅ **CONFIRMED (Sean, 2026-07-22)**: each `payment_requests.id` is a fresh unique `mkid --prefix pay` per row; the shared `pay_<stem>` from locked-decision-11 is vestigial for the schedule. (`REVERSE_GAPS.md` #1.)
2. **Field catalog** — ✅ **REVISED per Sean (2026-07-22)**, now 19 fields (see `packet/contract-fields.catalog.md`): merged `project_scope_summary`+`project_scope_full` → one client-readable `project_scope` with `deliverables` rendered prominently; dropped `work_end` (completion is a milestone, not a field); `project_title` → read-only projection from `jobs.title` (one title); `client_email` → read-only projection from `clients.email` (one email everywhere — login, receipts, notifications, printed on the contract); address kept structured with **address-autocomplete** recommended for the form (validates the legal address, one-input UX).

---

## Shipped — Slice 0: Foundation (reference only)

> ✅ **Slice 0 shipped and gate-passed (2026-07-22).** The executable detail below is retained for reference; the authoritative as-built record is `v8_2_0_SLICE0_BUILD_REPORT.md` + the living architecture doc `assets/docs/CONTRACT_PAYMENTS.md`. A Final-Cuts pass will trim this body when Slice 1 gates. **The imminent slice is now Slice 1 — see "Imminent slice — Slice 1" below.**

**Goal**: every external service stood up and proven end-to-end with the thinnest possible real slice (admin login on the deployed dev preview). Zero product features. All outward-facing creates are **checkpointed with Sean at the moment of action** (pre-authorized in principle here).

**Pre-flight**
- Working dir `~/Development/contract-payments`, branch `dev`, clean tree. Branches `main`+`dev` already exist and push to `github.com:seanivore/contract-payments`.
- Tooling verified present 2026-07-20: `vercel` 56.4.0 · `supabase` 2.100.0 · `stripe` 1.41.1 · `gh` 2.96.0 · `mkid` 1.1.0 · `aws` 2.34.18 · `jq` 1.7.1 · node v22 local (`package.json` engines targets Vercel's Node 24 runtime — the local `npm install` EBADENGINE warning is expected and harmless). Vercel CLI 56 has a `vercel project protection` subcommand ("show or toggle deployment protection"); the Vercel-Authentication toggle is the `--sso` flag on it (CLI `--help` labels it "SSO protection"; Vercel Authentication's API name has historically been `ssoProtection`, so this is the toggle — but confirm the dashboard reflects the change on this Hobby project, else use the dashboard). Phase 0.3's dashboard step (b) is thus CLI-able with the dashboard as fallback. **Install wrangler** (needed for Phase 0.5): `npm i -g wrangler` then `wrangler login` (a browser-OAuth human moment — Sean). Dependency pins are re-grounded to 2026-07-20 currents in Phase 0.1's pin note — re-pin at execution if months pass.
- `CLOUDFLARE_API_TOKEN` is exported from `~/.zshrc` (DNS-edit token, len-53, confirmed present 2026-07-20). **Shell-state rule (landmine 25)**: tool-call shells initialize from the user's profile, so *profile-exported* vars like this one persist into every command — but any value that is NOT profile-exported (whether *session-minted* via `export FOO=...` mid-run, OR *copied in from another repo's `.env`*) is absent from the next tool-call's shell and must be inline-sourced from `.env.reference` in the same command (the pattern Phases 0.2/0.3/0.6/0.7 and the gate use). The literal presence-guard for this token is written at first use — Phase 0.4's zone-lookup block carries `[ -n "$CLOUDFLARE_API_TOKEN" ] || { echo "CLOUDFLARE_API_TOKEN missing"; exit 1; }`. Resolve the zone id once: see Phase 0.4.
- **Browser-OAuth / login human moments** (agents can't do these — Sean, batch them at the start): `vercel login`, `supabase login` (stores its own token — NOT the `SUPABASE_ACCESS_TOKEN` env var Phase 0.2 needs; that's a separate Access-Token mint), `wrangler login`. Also note `vercel link` and most `vercel`/`supabase` interactive commands run **non-interactive by default when an agent is detected** (`vercel --help`: "--non-interactive ... default when agent detected") — so pass explicit flags (`vercel link --yes --project contract-payments`), never rely on a prompt appearing.
- **ASSERT the Supabase org is reachable BEFORE Phase 0.2** (load-bearing guard — keep it even though it now passes): `supabase orgs list` must show `tbehcmaddjhffderojlj` (org "seanivore"). As of 2026-07-20 Sean logged the CLI into the right account and it IS listed — but re-assert at execution, because it came from a dashboard notice not a CLI listing and a re-auth to the wrong account would silently break it. If the target org is not listed, **STOP** — that's a `supabase login` with the correct account (a Sean browser moment), NOT a substitution. Never create the project in whatever org happens to be available.
- **External dependencies — Slice 0 reads three files from OTHER repos on this machine, plus the shared `~/.aws` r2 profile.** They are named again in-phase, but check all four here so a missing one fails at pre-flight instead of mid-phase (all verified present 2026-07-20; values are copied into `.env.reference`, never into this doc or any committed file):

  ```bash
  test -f ~/Development/freelance-payments/.env                              # Phase 0.6: GOOGLE_CLIENT_ID + GOOGLE_CLIENT_SECRET
  test -f ~/Development/360-design/.env                                      # Phase 0.7: R2_ACCOUNT_ID + R2_BUCKET_NAME
  test -f ~/Development/freelance-payments/assets/media/signature-horvath.png # Phase 0.7: the signature asset itself
  aws configure list --profile r2 >/dev/null                                 # Phase 0.7: the ~/.aws "r2" profile (credentials only — --endpoint-url is still required per call)
  ```
  (Note the first path: the GOOGLE ids live in the LEGACY repo's `.env`. This repo's own `.env` is an unrelated API-key grab-bag and has nothing to do with the build.)
- Re-verify CLI syntax against current docs at execution time (they drift; the § Execution-time verifies list carries the open probes; the 2026-07-20 sources live in `_RATIONALE.md`).

### Phase 0.1 — Repo scaffold (config + minimal api + login shell)

Create these files exactly. Commit per file with descriptive messages.

**`package.json`**
```json
{
  "name": "contract-payments",
  "private": true,
  "type": "module",
  "engines": { "node": "24.x" },
  "dependencies": {
    "@supabase/supabase-js": "^2",
    "googleapis": "^173",
    "stripe": "^22"
  },
  "devDependencies": {
    "typescript": "^5",
    "@types/node": "^24"
  }
}
```
Run `npm install` (creates `package-lock.json` — commit it).

Pin notes (checked against the registry 2026-07-20): `@supabase/supabase-js` 2.110.7, `stripe` 22.3.2 and `googleapis` 173.0.0 are current. **`typescript: "^5"` is a DELIBERATE hold** — 7.x (the native port) is current but brand new, and nothing here needs it: the toolchain only type-checks nine files and Vercel compiles with its own esbuild regardless. Revisit when 7.x has run in the wild a while. `@types/node: "^24"` deliberately tracks the Node 24 *runtime*, not the newest types package.

**`tsconfig.json`** (Vercel compiles `api/*.ts` zero-config; this governs editor + type-checks — path mappings/project references unsupported by Vercel)
```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ESNext",
    "moduleResolution": "bundler",
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "types": ["node"]
  },
  "include": ["api/**/*.ts"]
}
```

**`vercel.json`** (a STARTING rewrite map — covers every path Slice 0 visits plus the Slice 1–3 shapes detailed so far: `reset-client-password` rides its explicit Slice-1 instruction; the REST of the enumerated actions gain their pretty-path entries as their slices detail — the enumeration in CP § API Surface is the action inventory, this map is deliberately behind it; inert entries for not-yet-existing functions are fine; crons point at the BARE function path — cron-through-rewrite is undocumented)
```json
{
  "cleanUrls": true,
  "trailingSlash": false,
  "rewrites": [
    { "source": "/api/auth/me", "destination": "/api/auth?_action=me" },
    { "source": "/api/auth/create-client", "destination": "/api/auth?_action=create-client" },
    { "source": "/api/auth/change-password", "destination": "/api/auth?_action=change-password" },
    { "source": "/api/auth/reset-client-password", "destination": "/api/auth?_action=reset-client-password" },
    { "source": "/api/jobs/:id/fields", "destination": "/api/jobs?id=:id&_action=update-fields" },
    { "source": "/api/jobs/:id/agree", "destination": "/api/jobs?id=:id&_action=agree" },
    { "source": "/api/checkout/session", "destination": "/api/checkout?_action=create-session" },
    { "source": "/api/checkout/status", "destination": "/api/checkout?_action=session-status" },
    { "source": "/api/google/auth", "destination": "/api/google?_action=auth" },
    { "source": "/api/google/callback", "destination": "/api/google?_action=callback" }
  ],
  "crons": [
    { "path": "/api/health", "schedule": "0 9 * * *" }
  ]
}
```
(A starting map, grown as Slices 1–3 detail; Slice 0 exercises `/api/auth/me`, `/api/health`, and both `/api/google/*` paths — the OAuth callback rewrite is load-bearing for Phase 0.6's token mint. Hobby cron floor is once/day; `/api/health` multiplexes keepalive now and, in Slice 3, payment firing (fires due `date`-trigger rows → `requested`) + reminders, gated per-job by `CRON_SECRET`.)

**`.gitignore`** — append (the existing file already carries `.env`, `node_modules/`, and blanket media ignores `*.png`/`*.jpg`/etc. — leave those; media ships via cdn.august.style, never the repo):
```
.vercel
.env.reference*
.env*.local
```

**`.vercelignore`** — the frontend has no build step, so Vercel serves the repo root as the static root; without this, the entire planning corpus (this IMPLEMENT, `CONTRACT_PAYMENTS.md`, `.agents/**`) is publicly fetchable on the protection-OFF preview (Phase 0.3 disables Vercel Auth for agents). No secret *values* leak (they're never committed), but it inverts the private-repo posture for free. Ship it in 0.1:
```
assets/docs
.agents
.claude
.cursor
.vscode
supabase
README.md
.example.env
```
(Phase 0.3 verification adds: `curl -so /dev/null -w '%{http_code}' "$PREVIEW_URL/assets/docs/CONTRACT_PAYMENTS.md"` → expect 404, where `$PREVIEW_URL` is the Vercel preview URL captured in Phase 0.3.)

**`.example.env`** — replace the empty file with the full key inventory (names only, grouped by service): `SUPABASE_URL`, `SUPABASE_SECRET_KEY`, `SUPABASE_PUBLISHABLE_KEY`, `STRIPE_SECRET_KEY`, `STRIPE_PUBLISHABLE_KEY`, `STRIPE_WEBHOOK_SECRET`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REFRESH_TOKEN`, `GOOGLE_REDIRECT_URI`, `GOOGLE_TEMPLATE_CONTRACT_ID`, `GOOGLE_TEMPLATE_INVOICE_ID`, `GOOGLE_TEMPLATE_BALANCE_ID`, `GOOGLE_APP_FOLDER_ID`, `RESEND_API_KEY`, `EMAIL_FROM`, `EMAIL_INBOUND_SECRET`, `CRON_SECRET`, `SIGNATURE_IMAGE_URL`.

**`api/_lib/supa.ts`** (shared server client + JWT gate; `_`-prefixed api files are excluded from the function count)
```ts
import { createClient } from '@supabase/supabase-js';

export function serviceClient() {
  return createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, {
    auth: { autoRefreshToken: false, persistSession: false }
  });
}

// Verifies the caller's Supabase JWT; returns { userId, role, mustChangePassword } or null.
export async function requireUser(req: { headers: Record<string, string | string[] | undefined> }) {
  const h = req.headers['authorization'];
  const token = (Array.isArray(h) ? h[0] : h)?.replace(/^Bearer\s+/i, '');
  if (!token) return null;
  const { data, error } = await serviceClient().auth.getClaims(token);
  if (error || !data) return null;
  const claims: any = data.claims;
  return {
    userId: claims.sub as string,
    role: (claims.app_metadata?.role ?? 'client') as 'admin' | 'client',
    mustChangePassword: claims.app_metadata?.must_change_password === true
  };
}
```

**`api/auth.ts`** (Slice 0: `_action=me` only; create-client/change-password bodies land in Slice 1. Imports are extensionless — matches `moduleResolution:"bundler"`; Vercel's esbuild resolves them)
```ts
import { requireUser } from './_lib/supa';

export default async function handler(req: any, res: any) {
  const action = (req.query._action as string) ?? 'me';
  if (action === 'me') {
    const user = await requireUser(req);
    if (!user) return res.status(401).json({ error: 'unauthorized' });
    return res.status(200).json(user);
  }
  return res.status(400).json({ error: `unknown action: ${action}` });
}
```

**`api/health.ts`** (keep-alive: a REAL DB query — resets Supabase's 7-day pause timer; Vercel sends `Authorization: Bearer $CRON_SECRET` automatically for cron invocations)
```ts
import { serviceClient } from './_lib/supa';

export default async function handler(req: any, res: any) {
  const auth = req.headers['authorization'];
  if (!process.env.CRON_SECRET || auth !== `Bearer ${process.env.CRON_SECRET}`) {
    return res.status(401).json({ ok: false });
  }
  const { error } = await serviceClient().from('events').select('id').limit(1);
  // Slice 3 adds here (same daily invocation): fire due date-trigger payment_requests → requested, + reminder dispatch.
  return res.status(error ? 500 : 200).json({ ok: !error, error: error?.message });
}
```

**Frontend shell** — functional-minimal for the Slice 0 gate; the real design system lands in Slices 1–2 via the design addendum. Two things make this worth writing out rather than improvising: the **failed-sign-in branch** (a shell that fails silently on a wrong password wastes the gate visit) and the **`:root` token block**, which is where the addendum's "design tokens as CSS custom properties from day one" mandate actually lands — Slice 1's design system replaces these *values* through the same block instead of ripping out ad-hoc CSS.

Both Supabase values are hardcoded (the publishable key is the browser's key — safe to expose; Everlastings pattern). Neither exists until Phase 0.2 mints them, so 0.1 commits TWO sentinels and 0.2's checklist ends with the patch-back commit.

**`index.html`**
```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Contract Payments</title>
  <link rel="stylesheet" href="/assets/css/main.css">
</head>
<body>
  <main class="shell">
    <h1 class="shell__title">Contract Payments</h1>

    <form id="login-form" class="card">
      <label class="field"><span>Email</span>
        <input id="login-email" type="email" required autocomplete="username">
      </label>
      <label class="field"><span>Password</span>
        <input id="login-password" type="password" required autocomplete="current-password">
      </label>
      <button id="login-submit" type="submit">Sign in</button>
    </form>

    <!-- Forced password change: Slice 1 wires the server side; the Slice 0 admin has no flag. -->
    <form id="change-form" class="card" hidden>
      <p class="note">Choose a new password to continue.</p>
      <label class="field"><span>New password</span>
        <input id="change-password" type="password" required minlength="12" autocomplete="new-password">
      </label>
      <button type="submit">Save password</button>
    </form>

    <!-- THE SLICE 0 GATE: this block rendering with role: admin is what must happen. -->
    <section id="session" class="card" hidden>
      <p>Signed in as <strong id="session-email"></strong></p>
      <p>role: <strong id="session-role"></strong></p>
      <button id="signout" type="button">Sign out</button>
    </section>

    <p id="error" class="error" role="alert" hidden></p>
  </main>
  <script type="module" src="/assets/js/auth.js"></script>
</body>
</html>
```

**`assets/js/auth.js`**
```js
import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';

// Patched with real values at the end of Phase 0.2 (they don't exist until the project is created).
const SUPABASE_URL = 'PLACEHOLDER_SUPABASE_URL';
const SUPABASE_PUBLISHABLE_KEY = 'PLACEHOLDER_SUPABASE_PUBLISHABLE_KEY';

const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);
const $ = (id) => document.getElementById(id);

function showError(message) { $('error').textContent = message; $('error').hidden = false; }
function clearError() { $('error').textContent = ''; $('error').hidden = true; }
function view(name) {
  $('login-form').hidden = name !== 'login';
  $('change-form').hidden = name !== 'change';
  $('session').hidden = name !== 'session';
}

// Renders /api/auth/me — this render IS the Slice 0 verification gate.
async function loadSession() {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) return view('login');

  let me;
  try {
    const r = await fetch('/api/auth/me', {
      headers: { Authorization: `Bearer ${session.access_token}` }
    });
    if (!r.ok) throw new Error(`/api/auth/me returned ${r.status}`);
    me = await r.json();
  } catch (err) {
    // Signed in with Supabase but the function/rewrite/env is broken — say so, don't show a blank page.
    showError(`Signed in, but the API did not confirm the session: ${err.message}`);
    return view('login');
  }

  if (me.mustChangePassword) return view('change');
  $('session-email').textContent = session.user.email;
  $('session-role').textContent = me.role;
  clearError();
  view('session');
}

$('login-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  clearError();
  $('login-submit').disabled = true;
  try {
    const { error } = await supabase.auth.signInWithPassword({
      email: $('login-email').value.trim(),
      password: $('login-password').value
    });
    // FAILED SIGN-IN — wrong password, unknown user, rate limit: all arrive here as `error`.
    if (error) return showError(error.message);
    $('login-password').value = '';
    await loadSession();
  } catch (err) {
    showError(`Could not reach the auth service: ${err.message}`);   // network / CDN failure
  } finally {
    $('login-submit').disabled = false;
  }
});

$('change-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  clearError();
  const { error } = await supabase.auth.updateUser({ password: $('change-password').value });
  if (error) return showError(error.message);
  // Slice 1 adds the server-side flag clear via /api/auth/change-password.
  await loadSession();
});

$('signout').addEventListener('click', async () => {
  await supabase.auth.signOut();
  view('login');
});

loadSession();
```

**`assets/css/main.css`**
```css
/* Design tokens — the only place raw values live (design addendum, mandate 2).
   Slice 1's system replaces these VALUES through this same block; nothing below
   hardcodes a color or a spacing step, so none of this gets thrown away. */
:root {
  --color-bg: #faf9f7;
  --color-surface: #ffffff;
  --color-ink: #1a1a18;
  --color-ink-muted: #6b6a66;
  --color-line: #e3e0da;
  --color-accent: #2f5d50;
  --color-error: #9b2c2c;

  --font-sans: ui-sans-serif, system-ui, -apple-system, "Helvetica Neue", sans-serif;
  --text-sm: 0.875rem;
  --text-base: 1rem;
  --text-lg: 1.5rem;

  --space-1: 0.5rem;
  --space-2: 1rem;
  --space-3: 1.5rem;
  --space-4: 2.5rem;

  --radius: 6px;
  --border: 1px solid var(--color-line);

  --leading: 1.5;
  --measure: 26rem;
  --weight-semibold: 600;
  --opacity-disabled: 0.6;
}

*, *::before, *::after { box-sizing: border-box; }
/* !important is load-bearing: .card{display:grid} below is same-specificity and later,
   and would otherwise un-hide a [hidden] card. */
[hidden] { display: none !important; }

body {
  margin: 0;
  background: var(--color-bg);
  color: var(--color-ink);
  font: var(--text-base)/var(--leading) var(--font-sans);
}

.shell { max-width: var(--measure); margin: 0 auto; padding: var(--space-4) var(--space-2); display: grid; gap: var(--space-3); }
.shell__title { margin: 0; font-size: var(--text-lg); font-weight: var(--weight-semibold); }

.card {
  background: var(--color-surface);
  border: var(--border);
  border-radius: var(--radius);
  padding: var(--space-3);
  display: grid;
  gap: var(--space-2);
}
.card p { margin: 0; }

.field { display: grid; gap: var(--space-1); font-size: var(--text-sm); }
.field input {
  font: inherit;
  padding: var(--space-1);
  border: var(--border);
  border-radius: var(--radius);
  background: var(--color-bg);
  color: inherit;
}

button {
  font: inherit;
  padding: var(--space-1) var(--space-2);
  border: none;
  border-radius: var(--radius);
  background: var(--color-accent);
  color: var(--color-surface);
  cursor: pointer;
}
button[disabled] { opacity: var(--opacity-disabled); cursor: progress; }

.note { font-size: var(--text-sm); color: var(--color-ink-muted); }
.error { margin: 0; font-size: var(--text-sm); color: var(--color-error); }
```

**Verification**: `npx tsc --noEmit` clean; both sentinels present in `auth.js` and NO real Supabase values committed; `git status` shows only intended files; all committed + pushed to `dev`. (Sign-in behavior itself can't be exercised until 0.2 patches the sentinels and 0.3 deploys — it's gate items 1–2.)
**Rollback**: git revert; nothing external touched yet.

### Phase 0.2 — Supabase: project + schema + auth config + admin user

**Checkpoint with Sean first — ONE visit covers all five human items this phase needs** (they surface at different points below; batch them so Sean isn't pulled back three times): (1) **region** (record as `SUPABASE_REGION` — a region SLUG like `us-east-1`, per `supabase projects create --help`, NOT a friendly name, or `projects create` fails) + (2) **DB password** for `projects create`; (3) **`ADMIN_PASS`** for the admin-user step; (4) the one-time **Dashboard → Project Settings → API Keys secret-key reveal** (the CLI redacts `sb_secret_`); (5) minting a **Dashboard → Account → Access Tokens** PAT for `SUPABASE_ACCESS_TOKEN` (the auth-config PATCH — `supabase login` does NOT set this env var). Passwords/tokens go straight into `.env.reference`, never committed. Also confirm the org assertion from Pre-flight passed. **Record-then-source ordering (landmine 25)**: write each value into `.env.reference` as a plain `KEY=value` line the moment it exists (`SUPABASE_REGION`, `SUPABASE_DB_PASS`, `ADMIN_PASS`, `SUPABASE_ACCESS_TOKEN`; `SUPABASE_PUBLISHABLE_KEY`/`SUPABASE_SECRET_KEY` join at the API-keys reveal; **`SUPABASE_REF`/`SUPABASE_URL` are machine-captured — the ref from `create`, the URL derived from it below — not hand-entered**) — every consumer command below re-sources inline in the SAME command line, because a session `export` does not survive across an agent's separate tool-calls (`.env.reference` starts here in 0.2; Phase 0.8 finalizes it, it doesn't create it). **Correcting a value: EDIT its existing line in place — never append a second line, which `grep -m1` first-match would then shadow forever (a wrong `SUPABASE_URL` would mask its own fix); Phase 0.8's finalize is the dedup backstop.** (These four 0.2 values are the FIRST lines the file gets and are hand-entered once — write them with a `cat >> .env.reference <<'EOF' … EOF` heredoc for the batch, or a `printf 'KEY=%s\n' 'value' >> .env.reference` line each; the file is created fresh here, so no upsert/strip is needed on this first-time write; but a later correction OR a from-the-top re-run of 0.2 must NOT reuse the heredoc (a second bare `>>` append would shadow the first under `grep -m1` first-match) — instead edit each key in place with the strip-then-append UPSERT one-liner used at every machine-append site (`{ grep -v '^KEY=' .env.reference 2>/dev/null || true; printf 'KEY=%s\n' 'value'; } > .env.reference.tmp && mv .env.reference.tmp .env.reference`), so landmine-25c's bare-`>>` trap never bites these four. The machine-appended writes in 0.3–0.7 are self-healing per landmine 25c.)

```bash
# $REGION + $DB_PASS re-sourced inline per command (landmine 25) — recorded as SUPABASE_REGION / SUPABASE_DB_PASS at the checkpoint.
# CAPTURE THE PROJECT REF the moment `create` returns — it's a cross-tool-call value like every other (landmine 25): record
# SUPABASE_REF into .env.reference (UPSERT) and DERIVE SUPABASE_URL from it (canonical https://<ref>.supabase.co, per the
# api-keys note below), so neither is ever a bare <REF> placeholder or a hand-entered value that could drift. `--output-format
# json` emits an object carrying `.id` (and `.ref`, identical) — verified on supabase CLI 2.100.0; re-confirm at execution
# (`supabase projects create --help`) as the flag surface shifts across versions. FLOOR: create's stdout is piped to jq so the
# ref is NOT shown on failure — recover it via `supabase projects list --output-format json | jq` (match by project name),
# hand-record SUPABASE_REF=, then re-run from `supabase init` — never leave <REF> bare, it reads as auto-sourced when it isn't:
REGION=$(grep -m1 '^SUPABASE_REGION=' .env.reference | cut -d= -f2-); DB_PASS=$(grep -m1 '^SUPABASE_DB_PASS=' .env.reference | cut -d= -f2-); REF=$(supabase projects create contract-payments --org-id tbehcmaddjhffderojlj --region "$REGION" --db-password "$DB_PASS" --output-format json | jq -r '.id'); [ -n "$REF" ] && [ "$REF" != null ] || { echo "project create returned no ref — recover it via 'supabase projects list --output-format json | jq' (match by project name), hand-record SUPABASE_REF= into .env.reference, then re-run from 'supabase init'"; exit 1; }; \
{ grep -vE '^(SUPABASE_REF|SUPABASE_URL)=' .env.reference 2>/dev/null || true; printf 'SUPABASE_REF=%s\nSUPABASE_URL=https://%s.supabase.co\n' "$REF" "$REF"; } > .env.reference.tmp && mv .env.reference.tmp .env.reference   # ONE chained command (landmine 25a): capture -> guard -> record, so $REF survives to the record (the ZONE/ACCOUNT blocks chain identically); an un-chained record would run in a fresh tool-call shell with $REF empty -> a blank SUPABASE_REF + malformed SUPABASE_URL
supabase init                                   # creates supabase/config.toml + migrations/
DB_PASS=$(grep -m1 '^SUPABASE_DB_PASS=' .env.reference | cut -d= -f2-); REF=$(grep -m1 '^SUPABASE_REF=' .env.reference | cut -d= -f2-); supabase link --project-ref "$REF" -p "$DB_PASS" # REF re-sourced from .env.reference (captured from create above); after link it ALSO lives as project_id in supabase/config.toml (informational only — the auth PATCH and rollback below re-source from .env.reference like every other consumer)
supabase migration new v8_initial_schema     # then write the schema SQL below into the generated file
supabase migration new v8_storage_bucket      # SECOND migration — write ONLY the storage.buckets insert here
                                              #   (kept separate so a rejected bucket insert doesn't roll back the schema)
DB_PASS=$(grep -m1 '^SUPABASE_DB_PASS=' .env.reference | cut -d= -f2-); supabase db push --linked -p "$DB_PASS"
                                              #   -p carried explicitly: whether `link -p` stores the password durably for a later
                                              #   non-interactive push is needs-verification, and an agent-detected run never sees a prompt (landmine 22)
git add supabase/ && git commit -m "feat(db): v8 initial schema — 9 tables, RLS locked [v8.0]"
```

**Keys** — re-source the ref inline, reveal, and **write both keys into `.env.reference`** (every other credential site writes its value; these two are consumed by `grep -m1` before this phase ends — the secret by the admin-user `createUser`, the publishable by the signup probe — so a narrated-only "value goes into `.env.reference`" would leave the next `grep -m1` empty):
```bash
# PUBLISHABLE key — printed to stdout by api-keys; capture -> guard -> UPSERT in ONE chained command
# (landmine 25a). `--output-format json` field shape on `projects api-keys` is NEEDS-VERIFICATION (it emits
# `.id` on `projects create`; re-confirm the jq path at execution via `supabase projects api-keys --help`).
# FLOOR: on empty capture the guard hard-exits with the recovery command — read the sb_publishable_ value
# from the plain table form and hand-record it (never leave SUPABASE_PUBLISHABLE_KEY unwritten). `| head -n1`
# keeps the capture single-line even if a project ever carried BOTH a legacy `anon` and a new `publishable`
# key — a fresh sb_-only project (landmine 12) matches exactly one row, so it's belt-and-suspenders:
REF=$(grep -m1 '^SUPABASE_REF=' .env.reference | cut -d= -f2-); \
PUB=$(supabase projects api-keys --project-ref "$REF" --output-format json | jq -r '.[] | select(.name=="anon" or .name=="publishable") | .api_key' | head -n1); \
[ -n "$PUB" ] && [ "$PUB" != null ] || { echo "publishable key not captured — run 'supabase projects api-keys --project-ref \"$REF\"' (table form), read the sb_publishable_ value, hand-record SUPABASE_PUBLISHABLE_KEY= into .env.reference"; exit 1; }; \
{ grep -v '^SUPABASE_PUBLISHABLE_KEY=' .env.reference 2>/dev/null || true; printf 'SUPABASE_PUBLISHABLE_KEY=%s\n' "$PUB"; } > .env.reference.tmp && mv .env.reference.tmp .env.reference
```
The `api-keys` call returns `sb_publishable_…` but **REDACTS `sb_secret_…`** (CLI issue #4775, new-key projects have no legacy fallback) → **one-time Dashboard reveal** (Project Settings → API Keys) — Sean or agent-with-browser. Record the revealed secret with the same UPSERT (paste it in place of the `THE_SECRET` sentinel — the doc's hand-substitution convention, like `THE_TARGET`, so a placeholder audit reads it as a template, not a live placeholder):
```bash
{ grep -v '^SUPABASE_SECRET_KEY=' .env.reference 2>/dev/null || true; printf 'SUPABASE_SECRET_KEY=%s\n' 'THE_SECRET'; } > .env.reference.tmp && mv .env.reference.tmp .env.reference
```
Both are source-re-derivable (re-running `api-keys` / the reveal returns the same key), so UPSERT is the right form (landmine 25c). `SUPABASE_SECRET_KEY` also seeds to Vercel env in Phase 0.3; `SUPABASE_PUBLISHABLE_KEY` deliberately does NOT (no function reads it, the no-build-step frontend can't read Vercel env — it lives in `.env.reference` as the probe + `auth.js` patch source only, per Phase 0.3's note). The project URL (`https://$REF.supabase.co`) is already derived and recorded as `SUPABASE_URL` from the captured ref above — no separate hand-entry.

**Auth config** (hosted project — Management API, not config.toml): disable public signups. `$SUPABASE_ACCESS_TOKEN` is a **personal access token** (Dashboard → Account → Access Tokens — `supabase login` stores its own token in CLI config, NOT in this env var; mint one, record it in `.env.reference`, source inline):
```bash
REF=$(grep -m1 '^SUPABASE_REF=' .env.reference | cut -d= -f2-); \
SUPABASE_ACCESS_TOKEN=$(grep -m1 '^SUPABASE_ACCESS_TOKEN=' .env.reference | cut -d= -f2-); \
curl -X PATCH "https://api.supabase.com/v1/projects/$REF/config/auth" \
  -H "Authorization: Bearer $SUPABASE_ACCESS_TOKEN" -H "Content-Type: application/json" \
  -d '{"disable_signup": true}'
```
(Field name `disable_signup` CONFIRMED present as a boolean in the Management API OpenAPI spec — api.supabase.com/api/v1-json, verified 2026-07-21; the behavioral probe below stays mandatory regardless, per landmine 21.)

**Then prove it took — behaviorally, not by the 200.** A wrong or renamed field name is accepted-and-ignored (the OpenAPI confirmation above notwithstanding — specs drift): the PATCH returns success, public signup stays OPEN, and nothing downstream ever notices. That is the whole RLS-is-locked assumption gone, silently. Attempt a real signup against the publishable key and confirm it is rejected:
```bash
# Both vars re-sourced inline (landmine 25) — an empty $SUPABASE_URL turns this load-bearing probe
# into a curl connection error that has nothing to do with signups:
SUPABASE_URL=$(grep -m1 '^SUPABASE_URL=' .env.reference | cut -d= -f2-); \
SUPABASE_PUBLISHABLE_KEY=$(grep -m1 '^SUPABASE_PUBLISHABLE_KEY=' .env.reference | cut -d= -f2-); \
curl -s -X POST "$SUPABASE_URL/auth/v1/signup" \
  -H "apikey: $SUPABASE_PUBLISHABLE_KEY" -H "Content-Type: application/json" \
  -d '{"email":"signup-probe@august.style","password":"probe-not-a-real-account-0000"}'
# EXPECT an error mentioning signups being disabled. If it instead returns a user object,
# the field name was wrong: delete the account immediately
# (`auth.admin.deleteUser(<id>)` with the secret key), fix the field name, re-PATCH, re-probe.
```

**Signing keys**: confirm the project uses **asymmetric JWT signing keys** (new 2026 projects should default to ES256 — Dashboard → Auth → Signing Keys). If it's legacy HS256, this is NOT a blocker: `getClaims()` still works, it just falls back to a server round-trip instead of verifying locally, so the gate gets slower rather than broken. Migrate per docs when convenient.

**The migration SQL** (write verbatim into `supabase/migrations/*_v8_initial_schema.sql`):
```sql
-- clients: profile; auth link. Admin is an auth user with app_metadata.role='admin', not a row here.
create table clients (
  id text primary key,                       -- cus_<stem> from mkid
  auth_user_id uuid unique references auth.users(id) on delete restrict,
  name text not null, business text, title text,
  email text not null unique,                -- unique: Slice 1 associates inbound mail by from-addr
  phone text, address jsonb,
  stripe_customer_id text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
-- jobs: one engagement; status is the single state machine (replaces legacy FluxGate timestamps)
create table jobs (
  id text primary key,                       -- job_<stem> from mkid (family stem shared with pay_)
  client_id text not null references clients(id) on delete restrict,
  title text not null,
  status text not null default 'draft'
    check (status in ('draft','negotiating','agreed','signing','signed','active','complete','cancelled')),
  -- Money is negotiated, not known at creation: total defaults 0 and is set/updated during
  -- negotiation (possibly more than once), in ANY order relative to the discount (Sean: values are
  -- filled freely, nothing locked until finalization). So discount<=total is NOT a continuous CHECK
  -- (that would force total-before-discount) — it's validated at signing-activation, where the
  -- schedule-sum invariant (sum(positive rows) = total - discount) already makes discount>total
  -- unsatisfiable and catches it. Net owed = total_cents - discount_cents.
  total_cents int not null default 0 check (total_cents >= 0),      -- GROSS contract value (pre-discount)
  discount_cents int not null default 0 check (discount_cents >= 0),

  work_start date, work_end date, legal_jurisdiction text,
  contractor_legal_name text not null default 'Sean August Horvath',
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
-- contract_fields: one row per {{placeholder}} value; the negotiation surface
create table contract_fields (
  job_id text not null references jobs(id) on delete cascade,
  field_key text not null,
  value text,
  updated_by text check (updated_by in ('admin','client')),
  pending_review_by text check (pending_review_by in ('admin','client')),
  updated_at timestamptz not null default now(),
  primary key (job_id, field_key)
);
-- contract_sections: contract body, seeded from a prefab library but fully CRUD by EITHER party
-- during negotiation (add / edit / delete — so a marketing contract can drop the web-design
-- boilerplate and add its own). Same review-flag mechanic as contract_fields: an edit flags the
-- other party. Rows are position-ordered; `position` is deliberately NOT unique (unlike
-- payment_requests, where position is load-bearing for first-payment firing) — section order is
-- presentational and UX-managed, and a unique constraint would make reorder swaps painful; the
-- Slice-2 design pass may tighten it. A delete is a real row delete (negotiation history lives
-- in events). Exact placeholder decomposition + the add/delete UX are a Slice-2 design-pass output.
create table contract_sections (
  job_id text not null references jobs(id) on delete cascade,
  section_key text not null,
  position int not null,
  title text not null,
  body text not null,                        -- contains {{placeholders}}
  is_edited boolean not null default false,
  updated_by text check (updated_by in ('admin','client')),
  pending_review_by text check (pending_review_by in ('admin','client')),
  updated_at timestamptz not null default now(),
  primary key (job_id, section_key)
);
-- signatures: legal record; contractor row automated, client row from typed name+date.
-- Audit columns (ip/user_agent, populated at sign time in Slice 2) + document_id FK added
-- via ALTER after documents exists (creation order) — the exact contract PDF signed, sha256 in documents.
create table signatures (
  id bigserial primary key,
  job_id text not null references jobs(id) on delete cascade,
  party text not null check (party in ('contractor','client')),
  legal_name text not null, signed_date timestamptz not null,
  signature_image_url text,
  ip text, user_agent text,
  created_at timestamptz not null default now(),
  unique (job_id, party)
);
-- payment_requests: the flexible payment schedule; balance is ALWAYS computed, never stored.
-- Model (Sean 2026-07-20): a project amount, an optional discount, an optional booking payment
-- (kind='deposit', due on signing), and any number of milestone payments each carrying its own
-- `milestone` description + trigger. Filled/edited in ANY order during negotiation (no forced
-- sequence); no fixed count, no default split. Stripe never sees the schedule — only a single
-- row's amount at checkout time, as ad-hoc price_data. Rows are NOT seeded at job creation;
-- they're authored during Slice 1's negotiation flow and must exist (summing to net owed) before
-- signing is activated. Authoring UX + enforcement point = Slice-1 design-pass output.
-- `position` HERE is load-bearing (first-by-position fires the booking/first payment at signing), so
-- unlike contract_sections it carries `unique(job_id, position)` below. Consequence for the Slice-1
-- editor: IF it lets the admin reorder milestone rows, a naive two-step position swap transiently
-- violates that unique constraint — do it as a deferred-constraint or temp-offset swap; if positions
-- are creation-order-only (never user-reordered), no special handling is needed. The two options do NOT
-- cost the same: this INLINE `unique(...)` is NOT DEFERRABLE by default, so the deferred-constraint path
-- first needs a constraint-recreating migration (drop + re-add ... deferrable initially immediate), while
-- temp-offset costs nothing — the design pass should price both. Which one is a Slice-1 design-pass
-- input (the same pass that owns the authoring UX).
create table payment_requests (
  id text primary key,                       -- pay_<stem> (same stem as its job)
  job_id text not null references jobs(id) on delete cascade,
  position int not null,
  amount_cents int not null check (amount_cents > 0),
  kind text not null check (kind in ('deposit','scheduled','completion','final')),
  milestone text,                            -- what this payment is FOR (e.g. "on first draft delivery"); shown on invoices
  trigger_type text not null check (trigger_type in ('date','manual')),
  due_date date,
  status text not null default 'pending'
    check (status in ('pending','requested','paid','void')),
  stripe_checkout_session_id text, stripe_payment_intent_id text, receipt_url text,
  requested_at timestamptz, paid_at timestamptz, last_reminded_at timestamptz,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique (job_id, position)
);
-- documents: generated-PDF metadata; files live in the private Storage bucket
create table documents (
  id bigserial primary key,
  job_id text not null references jobs(id) on delete cascade,
  payment_request_id text references payment_requests(id) on delete set null,
  kind text not null check (kind in ('contract','signed_contract','invoice','balance')),
  gdoc_file_id text, storage_path text not null, sha256 text not null,
  created_at timestamptz not null default now()
);
alter table signatures add column document_id bigint references documents(id) on delete set null;
-- events: append-only activity log (field-change history, agreements, payments, sends)
create table events (
  id bigserial primary key,
  job_id text references jobs(id) on delete cascade,
  actor text check (actor in ('admin','client','system')),
  type text not null, payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
-- email_log: every send + receive
create table email_log (
  id bigserial primary key,
  job_id text references jobs(id) on delete set null,
  client_id text references clients(id) on delete set null,
  direction text not null check (direction in ('in','out')),
  from_addr text not null, to_addr text not null, subject text,
  template_key text, message_id text, status text,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
-- RLS: enabled everywhere, NO policies — all access via /api with the secret key after JWT verification.
-- NOTE (needs-verification): the storage.buckets insert below may be rejected on newer projects
-- (storage schema owned by supabase_storage_admin). If `db push` refuses it, remove it from the
-- migration and create the bucket once via Dashboard → Storage (private, name "documents").
alter table clients enable row level security;
alter table jobs enable row level security;
alter table contract_fields enable row level security;
alter table contract_sections enable row level security;
alter table signatures enable row level security;
alter table payment_requests enable row level security;
alter table documents enable row level security;
alter table events enable row level security;
alter table email_log enable row level security;
-- updated_at maintenance: moddatetime trigger per table that carries the column
-- (extension ships with Supabase; supabase.com/docs/guides/database/postgres/triggers)
create extension if not exists moddatetime schema extensions;
create trigger set_updated_at before update on clients
  for each row execute procedure extensions.moddatetime(updated_at);
create trigger set_updated_at before update on jobs
  for each row execute procedure extensions.moddatetime(updated_at);
create trigger set_updated_at before update on contract_fields
  for each row execute procedure extensions.moddatetime(updated_at);
create trigger set_updated_at before update on contract_sections
  for each row execute procedure extensions.moddatetime(updated_at);
create trigger set_updated_at before update on payment_requests
  for each row execute procedure extensions.moddatetime(updated_at);
```

**Storage bucket** — put this in a SEPARATE second migration (`supabase migration new v8_storage_bucket`), NOT appended to the schema migration above: `db push` applies each migration file transactionally, so if the insert is rejected (see landmine 19 — newer projects may guard `storage.buckets`), a standalone file fails alone instead of rolling back all nine tables and forcing a re-push.
```sql
-- Storage bucket for generated PDFs (private; served via short-lived signed URLs from /api)
insert into storage.buckets (id, name, public) values ('documents', 'documents', false);
```

**Admin user** (server-side, one-time — env sourced inline from `.env.reference` in the same command, landmine 25):
```bash
SUPABASE_URL=$(grep -m1 '^SUPABASE_URL=' .env.reference | cut -d= -f2-) \
SUPABASE_SECRET_KEY=$(grep -m1 '^SUPABASE_SECRET_KEY=' .env.reference | cut -d= -f2-) \
ADMIN_PASS=$(grep -m1 '^ADMIN_PASS=' .env.reference | cut -d= -f2-) \
node --input-type=module -e "
import { createClient } from '@supabase/supabase-js';
const s = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SECRET_KEY, { auth: { autoRefreshToken: false, persistSession: false } });
const { data, error } = await s.auth.admin.createUser({
  email: 'sean@august.style', password: process.env.ADMIN_PASS,
  email_confirm: true, app_metadata: { role: 'admin' }
});
console.log(error ?? data.user.id);
"
```
(`ADMIN_PASS` = Sean's choice at the checkpoint; recorded in `.env.reference` under "accounts".)

**Patch-back** — replace `auth.js`'s two `PLACEHOLDER_` sentinels with the real values (both now in `.env.reference` from the Keys block). `sed -i ''` is the **BSD/macOS** form (this machine — zsh on darwin; the empty `''` = no backup file); the `|` delimiter is used because `SUPABASE_URL` contains `/`. Re-source both inline (landmine 25); an agent may equivalently use its editor's exact-string replace:
```bash
SUPABASE_URL=$(grep -m1 '^SUPABASE_URL=' .env.reference | cut -d= -f2-); \
SUPABASE_PUBLISHABLE_KEY=$(grep -m1 '^SUPABASE_PUBLISHABLE_KEY=' .env.reference | cut -d= -f2-); \
[ -n "$SUPABASE_URL" ] && [ -n "$SUPABASE_PUBLISHABLE_KEY" ] || { echo "a value is empty — the Keys block did not record it; fix that before patching"; exit 1; }; \
sed -i '' -e "s|PLACEHOLDER_SUPABASE_URL|$SUPABASE_URL|" -e "s|PLACEHOLDER_SUPABASE_PUBLISHABLE_KEY|$SUPABASE_PUBLISHABLE_KEY|" assets/js/auth.js; \
grep -q 'PLACEHOLDER_' assets/js/auth.js && { echo "a PLACEHOLDER_ sentinel still present — sed did not match, do NOT commit"; exit 1; } || true
git add assets/js/auth.js && git commit -m "chore(0.2): patch auth.js Supabase sentinels with real values [v8.0]"
```

**Verification**: `supabase db push` clean; 9 tables + the `documents` bucket visible; a service-key REST `select` on `events` returns `[]`; `auth.admin.createUser` returned a user id; **the signup probe above was REJECTED** (no stray probe account left behind); signing keys show ES256 (or HS256 — accepted, NOT a blocker per the signing-keys note above / landmine 12; note which for the record); **patch-back done** — `assets/js/auth.js`'s `PLACEHOLDER_SUPABASE_URL` AND `PLACEHOLDER_SUPABASE_PUBLISHABLE_KEY` sentinels replaced with the real values, committed.
**Rollback**: `REF=$(grep -m1 '^SUPABASE_REF=' .env.reference | cut -d= -f2-); [ -n "$REF" ] || { echo "SUPABASE_REF missing from .env.reference"; exit 1; }; supabase projects delete "$REF"` (project is empty; fully reversible at this stage; the delete is destructive, so this one re-source keeps a non-empty guard).
**Doc impact**: none (CONTRACT_PAYMENTS.md already describes this data model).

### Phase 0.3 — Vercel: project + env + domains + first deploy

**Checkpoint with Sean** before project create + env writes — and in the SAME sitting, retrieve the **Stripe TEST keys**: Stripe Dashboard → Developers → API keys, test mode → copy the test secret + publishable → `.env.reference` (`STRIPE_SECRET_KEY`/`STRIPE_PUBLISHABLE_KEY`, seeded in all three scopes per locked decision 12). It is **defer-safe within Slice 0** — nothing in Slice 0 reads Stripe env — but pin it to this checkpoint so an agent doesn't pull Sean back mid-seed; it must exist before Slice 1's first Stripe-Customer create.

Write the Stripe keys + the two fixed email/webhook constants into `.env.reference` **now** — all four are re-sourced by the Vercel seed below, so a narrated-only copy would pipe EMPTY values into every scope (latent: no Slice-0 consumer, but Slice 1's first Stripe-Customer create / Slice 3 checkout fail on an empty key). UPSERT each (paste the two Stripe TEST keys in place of their `THE_*` sentinels; the other two are literals):
```bash
{ grep -v '^STRIPE_SECRET_KEY=' .env.reference 2>/dev/null || true; printf 'STRIPE_SECRET_KEY=%s\n' 'THE_STRIPE_TEST_SECRET'; } > .env.reference.tmp && mv .env.reference.tmp .env.reference
{ grep -v '^STRIPE_PUBLISHABLE_KEY=' .env.reference 2>/dev/null || true; printf 'STRIPE_PUBLISHABLE_KEY=%s\n' 'THE_STRIPE_TEST_PUBLISHABLE'; } > .env.reference.tmp && mv .env.reference.tmp .env.reference
{ grep -v '^STRIPE_WEBHOOK_SECRET=' .env.reference 2>/dev/null || true; printf 'STRIPE_WEBHOOK_SECRET=%s\n' 'pending-slice-3'; } > .env.reference.tmp && mv .env.reference.tmp .env.reference
{ grep -v '^EMAIL_FROM=' .env.reference 2>/dev/null || true; printf 'EMAIL_FROM=%s\n' 'sean@contract.august.style'; } > .env.reference.tmp && mv .env.reference.tmp .env.reference
# TEST-key prefix guard (locked decision 12: only TEST keys anywhere before go-live) — a live-mode
# mis-click would otherwise seed sk_live_/pk_live_ into all three Vercel scopes silently; it also
# catches an unsubstituted THE_STRIPE_TEST_* sentinel before it ships:
SK=$(grep -m1 '^STRIPE_SECRET_KEY=' .env.reference | cut -d= -f2-); PK=$(grep -m1 '^STRIPE_PUBLISHABLE_KEY=' .env.reference | cut -d= -f2-); \
case "$SK" in sk_test_*) ;; *) echo "STRIPE_SECRET_KEY is not an sk_test_ key — re-copy from Stripe test mode (locked decision 12)"; exit 1;; esac; \
case "$PK" in pk_test_*) ;; *) echo "STRIPE_PUBLISHABLE_KEY is not a pk_test_ key — re-copy from Stripe test mode (locked decision 12)"; exit 1;; esac
```
(`STRIPE_PUBLISHABLE_KEY` is recorded here regardless of whether it also needs Vercel seeding — Slice 3's `checkout.js` hardcodes both publishable keys by hostname, so whether the Vercel env copy is ever read is a separate Slice-3 question; the `.env.reference` record is correct either way.)

```bash
vercel login                                     # if needed (HUMAN browser moment)
vercel link --yes --project contract-payments    # CREATE new project (scope: seanivore), connect to this git repo
                                                 #   explicit flags — agent-detected runs are non-interactive (landmine 22); bare `link` would stall
vercel git connect git@github.com:seanivore/contract-payments.git   # if link didn't attach git
# Production branch: main (Vercel default = repo default; GitHub HEAD verified = main. Confirm anyway;
#   if wrong, fix at Dashboard → Settings → Git → Production Branch):
vercel project inspect contract-payments
```

Env seeding — all three scopes, from `.env.reference` values as they're minted through Slice 0. **Env-lifecycle rule (load-bearing): Vercel env values are read at DEPLOY time — a value added after a deploy is invisible until the next one.** Seeding therefore runs in two waves: everything already known lands NOW (before the first deploy) — including `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI` (from the legacy `.env` / fixed strings, needed by the deployed `/api/google` in Phase 0.6); later-minted values (`GOOGLE_REFRESH_TOKEN` 0.6, `RESEND_API_KEY` 0.5, `SIGNATURE_IMAGE_URL` 0.7) are added as they arrive, and **Slice 0 ends with one final redeploy** (`git commit --allow-empty -m "chore: redeploy for final env" && git push`) so the gate runs against a deployment holding the complete env. **`preview` needs the explicit `dev` branch arg (CLI bug #16111 — still open)**. Prod/preview adds default to Sensitive (fine — `.env.reference` is the durable record; add `--no-sensitive` only if a value must be pull-able later). Write the three scope-adds out explicitly — **do NOT use an unquoted-`$scope` loop: the "preview dev" element must split into two args, which bash does and zsh (this machine's shell) does not**. **Re-running this batch after a partial failure** (e.g. `development` drops on a flaky connection after `production`/`preview` took): every already-seeded scope errors LOUDLY on re-add — `vercel env add` won't overwrite non-interactively — which is the expected failure mode, not a bug; `vercel env rm <KEY> <scope> --yes` then re-add the one that failed, or skip the scopes that already succeeded (the `.env.reference` writes are already re-run-safe per landmine 25, so only the `env add` side needs this convention):
```bash
# FIRST mint the two generated secrets ONCE and append them to .env.reference IN THE SAME COMMAND
# — do NOT inline `openssl rand -hex 32` per scope (that mints a DIFFERENT secret in each of the
# 3 scopes; the gate's `curl -H "Bearer $CRON_SECRET"` would then match none of them), and do NOT
# hold them in a session `export` (landmine 25 — it's gone by the next tool-call, and the seeds
# below would pipe an EMPTY value into all 3 scopes: silently-inert CRON_SECRET, landmine 8,
# surfacing later as the gate's misleading 401). MINT-ONCE — reuse if already present: a re-run must NOT
# regenerate these. The strip-then-append UPSERT (used at the source-re-derivable sites 0.3-0.7) is WRONG for a
# random mint: a re-mint yields a DIFFERENT secret, and the earlier value is already seeded to the Vercel scopes
# below — `vercel env add` won't overwrite a scope non-interactively (an already-seeded scope errors LOUDLY on
# re-add; rm-then-add or skip), so a fresh mint would drift .env.reference away from the seeded scopes and the
# gate's Bearer would 401 against the wrong value (landmine 8). The `grep -q` guard makes the `>>` re-run-safe
# (conditional append — no duplicate can occur), and reuse-if-present is the idempotent form for a random value:
grep -q '^CRON_SECRET=' .env.reference 2>/dev/null || printf 'CRON_SECRET=%s\nEMAIL_INBOUND_SECRET=%s\n' "$(openssl rand -hex 32)" "$(openssl rand -hex 32)" >> .env.reference
# ALSO copy the two Google OAuth ids from the legacy repo's .env into .env.reference ONCE — they are the
# first non-profile-exported, non-minted values consumed below AND by Phase 0.6's token mints; mirror
# Phase 0.7's R2 copy line. Without this, the grep-source returns EMPTY → an `invalid_client` OAuth mint
# (landmine 25). GOOGLE_REDIRECT_URI is NOT copied here — it's two fixed literals handled per-scope below.
# UPSERT-copy (landmine 25c): strip any prior GOOGLE lines, then re-copy — a re-run REPLACES, never duplicates:
{ grep -vE '^GOOGLE_(CLIENT_ID|CLIENT_SECRET)=' .env.reference 2>/dev/null || true; grep -E '^GOOGLE_(CLIENT_ID|CLIENT_SECRET)=' ~/Development/freelance-payments/.env; } > .env.reference.tmp && mv .env.reference.tmp .env.reference
# EXISTENCE guard: the copy must land EXACTLY 2 keys — a drifted source key name is a silent no-op that
# leaves an empty $GOOGLE_CLIENT_ID for Phase 0.6's mint (the invalid_client class, arriving through a new door):
[ "$(grep -cE '^GOOGLE_(CLIENT_ID|CLIENT_SECRET)=' .env.reference)" -eq 2 ] || { echo "GOOGLE copy incomplete — check source .env key names"; exit 1; }
# GUARD: the copy is verbatim, so a QUOTED source line (GOOGLE_CLIENT_SECRET="…") would make every
# downstream `cut -d= -f2-` yield a quote-wrapped credential → invalid_client (landmine 25's own class,
# arriving through its plumbing). Verified unquoted on this machine 2026-07-21; this assert catches a
# future re-quoted source — fail loud rather than ship a bad cred:
if grep -qE '^GOOGLE_(CLIENT_ID|CLIENT_SECRET)="' .env.reference; then echo "quoted GOOGLE value copied — normalize before continuing"; exit 1; fi
# ...then EVERY single-value-all-scopes seed below re-sources inline from .env.reference in its own command line.

# CANONICAL three-line pattern — grep-source from .env.reference, THEN pipe. Every SINGLE-VALUE-ALL-SCOPES
# value below follows it (GOOGLE_REDIRECT_URI is the one exception — per-scope, handled explicitly at the end):
# each is already recorded in .env.reference by seed time, so NONE is pasted as a bare literal (landmine 25),
# and each line is self-contained so it survives being run as its own tool-call. The "preview dev" two-arg
# split is load-bearing (bug #16111) — keep the three scopes explicit, never an unquoted-$scope loop:
SUPABASE_URL=$(grep -m1 '^SUPABASE_URL=' .env.reference | cut -d= -f2-); printf '%s' "$SUPABASE_URL" | vercel env add SUPABASE_URL production
SUPABASE_URL=$(grep -m1 '^SUPABASE_URL=' .env.reference | cut -d= -f2-); printf '%s' "$SUPABASE_URL" | vercel env add SUPABASE_URL preview dev
SUPABASE_URL=$(grep -m1 '^SUPABASE_URL=' .env.reference | cut -d= -f2-); printf '%s' "$SUPABASE_URL" | vercel env add SUPABASE_URL development
# The generated secrets follow the exact same grep-source-then-pipe form:
CRON_SECRET=$(grep -m1 '^CRON_SECRET=' .env.reference | cut -d= -f2-); printf '%s' "$CRON_SECRET" | vercel env add CRON_SECRET production
CRON_SECRET=$(grep -m1 '^CRON_SECRET=' .env.reference | cut -d= -f2-); printf '%s' "$CRON_SECRET" | vercel env add CRON_SECRET preview dev
CRON_SECRET=$(grep -m1 '^CRON_SECRET=' .env.reference | cut -d= -f2-); printf '%s' "$CRON_SECRET" | vercel env add CRON_SECRET development
# CRON_SECRET's three scopes are spelled out (NOT left to "same pattern" below) — landmine 8: an empty
# CRON_SECRET in the PREVIEW scope is silently inert, and Phase 0.3's own /api/health verification tests
# the PREVIEW deployment, so an under-applied "same pattern" would 401 the gate for the wrong reason.
# Same three-line pattern for: SUPABASE_SECRET_KEY
#   (NOT SUPABASE_PUBLISHABLE_KEY — deliberately not seeded: no function reads it, and the
#   no-build-step frontend can never read Vercel env — the browser key is sentinel-patched into
#   auth.js in 0.2, and Slice 3's checkout.js hardcodes its keys by hostname. It lives in
#   .env.reference (probe + patch source) and .example.env (inventory) only.),
#   EMAIL_INBOUND_SECRET (with the inline re-source prefix shown above),
#   GOOGLE_CLIENT_ID + GOOGLE_CLIENT_SECRET (already copied into .env.reference by the grep line above,
#   from ~/Development/freelance-payments/.env — NOT this repo's .env, an unrelated key grab-bag).
#   Then the EXCEPTION — GOOGLE_REDIRECT_URI is NOT grep-once-pipe-thrice and is the ONE value exempt from
#   the "shown grep-sourced write" rule: it's per-scope, two fixed literals seeded as EXPLICIT literal adds
#   (below), NOT re-sourced from .env.reference — so it needs no capture/UPSERT. Record both in the
#   scope-grouped .env.reference (Phase 0.8) for durability, then seed the DEV URI to `preview dev` +
#   `development` and the PROD URI to `production` as explicit literal adds (Phase 0.6 step 1 lists both
#   URIs). Already recorded at this phase's checkpoint above (written to .env.reference before
#   `vercel link` — seed with this batch, no second seeding pass needed):
#   EMAIL_FROM (sean@contract.august.style),
#   STRIPE_SECRET_KEY + STRIPE_PUBLISHABLE_KEY (TEST keys in ALL scopes, from the Stripe Dashboard →
#   Developers → API keys, test mode — same account as legacy; live keys are a Slice 4 step),
#   STRIPE_WEBHOOK_SECRET (placeholder "pending-slice-3" — Slice 3 registers the TEST-mode endpoint on
#   dev.contract and replaces it in preview/development; Slice 4 registers the LIVE endpoint for production).
#   Plus later, as minted (these genuinely don't exist yet at this checkpoint):
#   SIGNATURE_IMAGE_URL (from Phase 0.7), RESEND_API_KEY (from Phase 0.5),
#   GOOGLE_REFRESH_TOKEN + GOOGLE_APP_FOLDER_ID (both from Phase 0.6).
```

Domains (DNS records land in Phase 0.4 using the values these commands output):
```bash
vercel domains add contract.august.style contract-payments
vercel domains add dev.contract.august.style contract-payments
vercel domains inspect contract.august.style                  # read the per-project CNAME target here
# (needs-verification: whether inspect or verify prints the target on the current CLI —
#  fallback is the dashboard Domains page, which always shows it)
# REQUIRED record step (not optional): Phase 0.4's CNAME-add re-sources VERCEL_CNAME_TARGET and hard-exits
# if it's missing. Read the per-project target from the inspect output above (or the dashboard Domains page),
# then run this with the real value substituted for THE_TARGET (only dev.contract. consumes the
# target — contract. is the landmine-26 A record and needs none):
#   { grep -v '^VERCEL_CNAME_TARGET=' .env.reference 2>/dev/null || true; printf 'VERCEL_CNAME_TARGET=%s\n' 'THE_TARGET'; } > .env.reference.tmp && mv .env.reference.tmp .env.reference
```
**Dashboard steps (do together in one dashboard visit):** (a) assign `dev.contract.august.style` → Preview environment, Git branch `dev` (Settings → Domains → Edit — dashboard-only); (b) Deployment Protection → Vercel Authentication → **Disabled** (agents must reach the preview; note this makes the dev URL publicly reachable — accepted during development, re-enabled in Slice 4). For (b), try `vercel project protection` first (new in CLI 56 — needs-verification whether it toggles Vercel Authentication; dashboard is the fallback).

First deploy: `git push origin dev` → Vercel builds the **preview** deployment. **What `$PREVIEW_URL` is: the Vercel dev-branch preview alias — NOT `dev.contract.august.style`, whose Cloudflare CNAME is a LATER Phase 0.4 job (0.4 runs after 0.3, per Subagent groupings) so it does not resolve at this smoke test.** Deployment Protection was disabled in the dashboard step above, so it's publicly reachable. Use the **git-branch alias** `https://contract-payments-git-dev-<scope>.vercel.app` (`<scope>` = the account slug from `vercel whoami`, `seanivore` on this machine) — the documented, STABLE handle that always tracks the latest READY `dev` deployment (it survives Slice 0's final redeploy, and there is no per-deployment hash to re-capture; note **`vercel ls` prints only immutable hash URLs, NOT this alias** — confirmed 2026-07-21 — so do NOT grep-scrape `vercel ls` for it). **confirm once at execution — belt-and-suspenders, the alias FORM is machine-confirmed (2026-07-21)**: a sibling account alias matches `<project>-git-<branch>-<scope>` exactly and a 55-char sibling is untruncated, so the 35-char constructed alias is truncation-safe. Read it via `vercel inspect <any dev-deploy URL from `vercel ls`> --format json | jq -r '.aliases[]'` (**the JSON key is `aliases` — PLURAL — on CLI 56.4.0; `.alias` returns null, a wrong-reason empty**) or the dashboard → Domains (the floor: read it there, hand-record `PREVIEW_URL=`):
```bash
SCOPE=$(vercel whoami 2>/dev/null); [ -n "$SCOPE" ] || { echo "vercel whoami failed — not logged in?"; exit 1; }; \
PREVIEW_URL="https://contract-payments-git-dev-$SCOPE.vercel.app"; \
{ grep -v '^PREVIEW_URL=' .env.reference 2>/dev/null || true; printf 'PREVIEW_URL=%s\n' "$PREVIEW_URL"; } > .env.reference.tmp && mv .env.reference.tmp .env.reference
```
**Wait for the `dev` deploy to reach READY before the curls** — right after `git push` it is still Building and the alias serves a build page (a wrong-reason curl failure, non-empty so the guard above can't catch it): confirm `vercel ls contract-payments` shows the `dev` deployment **Ready** (or block on `vercel inspect "$PREVIEW_URL" --wait` if that flag is present on the installed CLI) first.
**Verification** (each curl re-sources `PREVIEW_URL` inline): the preview URL serves `index.html`; `PREVIEW_URL=$(grep -m1 '^PREVIEW_URL=' .env.reference | cut -d= -f2-); curl -s "$PREVIEW_URL/api/auth/me"` → `401 {"error":"unauthorized"}` (proves function + rewrite — with no Bearer header this path returns before it reads any Supabase env, so it does NOT prove env); `CRON_SECRET=$(grep -m1 '^CRON_SECRET=' .env.reference | cut -d= -f2-); PREVIEW_URL=$(grep -m1 '^PREVIEW_URL=' .env.reference | cut -d= -f2-); curl -s -H "Authorization: Bearer $CRON_SECRET" "$PREVIEW_URL/api/health"` → `{"ok":true}` (THIS proves env + DB reachability; also resets the Supabase pause timer — **re-source BOTH `$CRON_SECRET` and `$PREVIEW_URL` from `.env.reference` in the SAME command line; shell vars set earlier in Phase 0.3 do NOT survive to here across separate agent tool-calls, and an empty Bearer returns a misleading 401 that looks like broken env when it isn't**); `PREVIEW_URL=$(grep -m1 '^PREVIEW_URL=' .env.reference | cut -d= -f2-); curl -so /dev/null -w '%{http_code}' "$PREVIEW_URL/assets/docs/CONTRACT_PAYMENTS.md"` → `404` (proves `.vercelignore` is keeping the planning corpus off the public preview).
**Rollback**: `vercel project rm contract-payments` (nothing public references it yet); `vercel env rm <NAME> <scope>` per var.
**⚠️ Landmines**: crons fire on production only — the daily keep-alive is inert until the first `main` promotion, so during dev the manual/CI `curl` above (or any real usage) must happen at least weekly or the free-tier DB pauses (manual Dashboard restore — annoying, not destructive).

### Phase 0.4 — Cloudflare DNS: add contract.*, remove old payments.*

**`contract.august.style` is an A RECORD (`76.76.21.21`), not a CNAME** — Email Routing must install MX + SPF TXT at that same hostname, a CNAME shares its label with no other record type (RFC 1034; free-plan Cloudflare flattens at the apex only), and A + MX coexist cleanly by spec. **Zone precedent**: `for-jesse.august.style` and `townsend.august.style` both already carry Vercel-recommended `A 76.76.21.21` on this exact zone — Vercel's own dashboard assigns subdomain A records on this account. `dev.contract.august.style` carries no email and stays a CNAME to the per-project target. If `vercel domains verify` rejects the anchor IP, read the dashboard's recommended record for THIS project and use that value. This is landmine 26.

Token is exported as `CLOUDFLARE_API_TOKEN`. Resolve the zone, add the website records (**`contract.` = A per the rule above; `dev.contract.` = CNAME; both DNS-only / not proxied** — Vercel's documented recommendation), delete the two legacy records:
```bash
[ -n "$CLOUDFLARE_API_TOKEN" ] || { echo "CLOUDFLARE_API_TOKEN missing"; exit 1; }   # first token use — fail fast (landmine 25)
# ONE command, lookup → guard → record → consume: a fenced block is NOT an atomicity boundary (landmine 25),
# so an unchained lookup/record/loop lets a per-line run write an EMPTY CLOUDFLARE_ZONE_ID that grep -m1
# then returns forever. jq -r on an empty result yields the literal "null" — guard for both before recording.
# contract. = A (landmine 26: Email Routing's MX must coexist at this name; 76.76.21.21 = Vercel's anchor
# IP with zone precedent for-jesse/townsend — if `vercel domains verify` rejects it, use the dashboard's
# recommended record for THIS project). dev.contract. = CNAME to the per-project target:
ZONE=$(curl -s -H "Authorization: Bearer $CLOUDFLARE_API_TOKEN" \
  "https://api.cloudflare.com/client/v4/zones?name=august.style" | jq -r '.result[0].id'); \
[ -n "$ZONE" ] && [ "$ZONE" != null ] || { echo "zone lookup failed — not recording"; exit 1; }; \
{ grep -v '^CLOUDFLARE_ZONE_ID=' .env.reference 2>/dev/null || true; printf 'CLOUDFLARE_ZONE_ID=%s\n' "$ZONE"; } > .env.reference.tmp && mv .env.reference.tmp .env.reference; \
TARGET=$(grep -m1 '^VERCEL_CNAME_TARGET=' .env.reference | cut -d= -f2-); \
[ -n "$TARGET" ] && [ "$TARGET" != 'THE_TARGET' ] || { echo "VERCEL_CNAME_TARGET missing or not substituted (still the THE_TARGET sentinel) — set the real value in Phase 0.3 first"; exit 1; }; \
curl -s -X POST -H "Authorization: Bearer $CLOUDFLARE_API_TOKEN" -H "Content-Type: application/json" \
  "https://api.cloudflare.com/client/v4/zones/$ZONE/dns_records" \
  -d "{\"type\":\"A\",\"name\":\"contract.august.style\",\"content\":\"76.76.21.21\",\"proxied\":false,\"ttl\":1}"; \
curl -s -X POST -H "Authorization: Bearer $CLOUDFLARE_API_TOKEN" -H "Content-Type: application/json" \
  "https://api.cloudflare.com/client/v4/zones/$ZONE/dns_records" \
  -d "{\"type\":\"CNAME\",\"name\":\"dev.contract.august.style\",\"content\":\"$TARGET\",\"proxied\":false,\"ttl\":1}"
# CNAME target ($TARGET) = the per-project value recorded as VERCEL_CNAME_TARGET in Phase 0.3
# (from `vercel domains inspect` / dashboard — NOT cname.vercel-dns.com; landmine 10). The A record
# needs no $TARGET (the guard above still runs first — dev.contract consumes it in the same block).
# Delete legacy records (list first, confirm names, then delete by id — the confirm step means the
# deletes run in a LATER tool-call, so $ZONE is re-sourced inline, landmine 25):
ZONE=$(grep -m1 '^CLOUDFLARE_ZONE_ID=' .env.reference | cut -d= -f2-); \
curl -s -H "Authorization: Bearer $CLOUDFLARE_API_TOKEN" \
  "https://api.cloudflare.com/client/v4/zones/$ZONE/dns_records?name=payments.august.style" | jq '.result[] | {id,type,name,content}'
ZONE=$(grep -m1 '^CLOUDFLARE_ZONE_ID=' .env.reference | cut -d= -f2-); \
curl -s -H "Authorization: Bearer $CLOUDFLARE_API_TOKEN" \
  "https://api.cloudflare.com/client/v4/zones/$ZONE/dns_records?name=dev.payments.august.style" | jq '.result[] | {id,type,name,content}'
# then per id (same inline ZONE prefix):
#   ZONE=$(grep -m1 '^CLOUDFLARE_ZONE_ID=' .env.reference | cut -d= -f2-); curl -s -X DELETE \
#     -H "Authorization: Bearer $CLOUDFLARE_API_TOKEN" "https://api.cloudflare.com/client/v4/zones/$ZONE/dns_records/<id>"
```
**Verification**: `vercel domains verify` passes for both (subcommand present on CLI 56; dashboard Domains page is the fallback check); `https://dev.contract.august.style` serves the dev preview; `dig payments.august.style` returns no records (NXDOMAIN or empty NOERROR — don't hard-assert the rcode).
**Rollback**: DNS records are recreatable (old values preserved in the delete-step `jq` output — paste into the commit message for the record; the new records recreate per landmine 26 — `contract.*` as the **A** record `76.76.21.21`, `dev.contract.*` as the CNAME from `VERCEL_CNAME_TARGET` — with `CLOUDFLARE_ZONE_ID` from `.env.reference`; never recreate `contract.` as a CNAME).

### Phase 0.5 — Email: Resend send + Cloudflare Routing receive on the subdomain

**Checkpoint with Sean**: Resend account signup/login + API-key mint are his moments (plus the two flagged human clicks below). No paid plan anywhere in this phase — Resend free tier (3k/mo, 100/day) and Cloudflare Routing (free) cover the platform's volume. (This phase's receive records — MX + SPF at `contract.august.style` — coexist with that name's **A record**, landmine 26.)

**SEND — Resend** (GA, proven in Everlastings; current docs at resend.com/docs — re-verify payload shape at execution):
1. Resend dashboard → create/login account → **Domains → Add domain**: `contract.august.style`. Resend returns the DNS records to add — typically an **MX** row (Amazon SES feedback, priority 10) + an **SPF TXT** + **DKIM** (TXT or CNAME) rows + an optional **DMARC TXT** (exact set varies by region/account — re-verify at execution).
2. Add each returned record via the Cloudflare API — **DNS-only**, same auth/endpoint as Phase 0.4, but the record set is variable AND mixed-type (an **MX** row for SES feedback + **SPF TXT** + **DKIM** TXT/CNAME rows + optional **DMARC TXT**) and dashboard-sourced, so this is a **hand-substitution template** (like the Phase 0.4 `THE_TARGET` sentinel) — run the form that matches each row's type, once per row Resend shows:
```bash
# For EACH row Resend's dashboard shows (COUNT them — the set is mixed-type), substitute the ALL-CAPS
# sentinels and run the form matching the row's TYPE. ZONE re-sourced inline in each (landmine 25 — a
# later tool-call than Phase 0.4):
# — TXT / CNAME rows (SPF, DKIM, DMARC): proxied:false, no priority —
ZONE=$(grep -m1 '^CLOUDFLARE_ZONE_ID=' .env.reference | cut -d= -f2-); \
curl -s -X POST -H "Authorization: Bearer $CLOUDFLARE_API_TOKEN" -H "Content-Type: application/json" \
  "https://api.cloudflare.com/client/v4/zones/$ZONE/dns_records" \
  -d "{\"type\":\"THE_TYPE\",\"name\":\"THE_NAME\",\"content\":\"THE_CONTENT\",\"proxied\":false,\"ttl\":1}"
# — MX row (Cloudflare REQUIRES `priority` for MX — omit it and the POST is rejected; Resend's is priority 10; no proxied) —
ZONE=$(grep -m1 '^CLOUDFLARE_ZONE_ID=' .env.reference | cut -d= -f2-); \
curl -s -X POST -H "Authorization: Bearer $CLOUDFLARE_API_TOKEN" -H "Content-Type: application/json" \
  "https://api.cloudflare.com/client/v4/zones/$ZONE/dns_records" \
  -d "{\"type\":\"MX\",\"name\":\"THE_NAME\",\"content\":\"THE_CONTENT\",\"priority\":THE_PRIORITY,\"ttl\":1}"
```
**COUNT-CHECK before step 3**: records you added == rows Resend showed (across ALL types — a missing MX or a short DKIM set is the easy slip). Any missing row silently leaves Resend **Pending** — and that surfaces only at the gate's SPF/DKIM check (gate item 4), after a propagation delay, not here. Then the Resend dashboard shows the domain **Verified**.
3. Mint the API key (Resend dashboard) → record it (UPSERT — paste the minted key in place of `THE_KEY`), then it's added to Vercel env in Phase 0.3's list; step 4's test send re-sources it from `.env.reference`:
```bash
{ grep -v '^RESEND_API_KEY=' .env.reference 2>/dev/null || true; printf 'RESEND_API_KEY=%s\n' 'THE_KEY'; } > .env.reference.tmp && mv .env.reference.tmp .env.reference
```
4. Test send (the `api/_lib/email.ts` path uses this exact call):
```bash
# Key was minted in the dashboard (step 3) and recorded in .env.reference — re-source inline (landmine 25):
RESEND_API_KEY=$(grep -m1 '^RESEND_API_KEY=' .env.reference | cut -d= -f2-); \
curl -s -X POST "https://api.resend.com/emails" \
  -H "Authorization: Bearer $RESEND_API_KEY" -H "Content-Type: application/json" \
  -d '{"from":"Sean August Horvath <sean@contract.august.style>","to":["sean@august.style"],"subject":"contract-payments Slice 0 send test","text":"It works."}'
```
(Attachments: `attachments:[{filename, content:<base64>}]` — verify Resend's current size cap at execution; keep invoice PDFs modest and fall back to a signed Storage link for anything large.)

**RECEIVE — Cloudflare Email Routing** (free):

> **⚠️ APEX STARTING CONDITION (2026-07-20, Sean-confirmed):** the apex `august.style` is Sean's existing PERSONAL mail — a hybrid setup: iCloud Custom Domain is configured (the `apple-domain=…` TXT is its verification record) AND inbound MX is **Cloudflare Email Routing** (`route1/2/3.mx.cloudflare.net`, SPF `include:_spf.mx.cloudflare.net`) which Sean edited to forward to his personal Gmail (a `google-site-verification` TXT is also present). **The build NEVER touches the apex** — the platform uses the `contract` subdomain only ("we're not using the apex anyway"). Operational upshot: Routing is already enabled zone-wide, so `wrangler email routing enable` is a **no-op** (no apex-clobbering prompt to decline); the ONLY new work is adding the `contract` subdomain + its forwarding rule; and `sean@august.style` is **very likely already a verified destination** (the apex forwards there today) — check the destination list before waiting on any verification click. The guard is a `dig MX/TXT` before/after asserting the apex is byte-identical (protects the iCloud + Cloudflare + google TXTs alike), not a decline-the-prompt.

```bash
npm i -g wrangler && wrangler login
# Belt-and-suspenders apex check (it should NOT change — enable is a no-op here):
dig +short MX august.style; dig +short TXT august.style        # capture BEFORE
wrangler email routing dns get august.style   # shows exactly which records CF wants before installing anything
wrangler email routing enable august.style    # no-op if already enabled (it is); dashboard is the fallback
dig +short MX august.style; dig +short TXT august.style        # re-run AFTER — assert byte-identical to before
# Add subdomain to routing: Dashboard → Email Service → Email Routing → Settings → Subdomains →
#   add "contract" (confirmed dashboard-only — no API/CLI surface for the subdomain add; ~30s manual).
# Resolve the account id (reuses the Phase 0.4 zone lookup), guard, record, then LIST destinations —
# ONE command (a fenced block is NOT an atomicity boundary; an empty $ACCOUNT poisons .env.reference,
# landmine 25; jq -r on an empty result yields "null", so guard both). Destination is LIKELY ALREADY
# VERIFIED (apex mail forwards to Gmail today):
ACCOUNT=$(curl -s -H "Authorization: Bearer $CLOUDFLARE_API_TOKEN" \
  "https://api.cloudflare.com/client/v4/zones?name=august.style" | jq -r '.result[0].account.id'); \
[ -n "$ACCOUNT" ] && [ "$ACCOUNT" != null ] || { echo "account lookup failed — not recording"; exit 1; }; \
{ grep -v '^CLOUDFLARE_ACCOUNT_ID=' .env.reference 2>/dev/null || true; printf 'CLOUDFLARE_ACCOUNT_ID=%s\n' "$ACCOUNT"; } > .env.reference.tmp && mv .env.reference.tmp .env.reference; \
curl -s -H "Authorization: Bearer $CLOUDFLARE_API_TOKEN" \
  "https://api.cloudflare.com/client/v4/accounts/$ACCOUNT/email/routing/addresses" | jq '.result[] | {email,verified}'
# Only if sean@august.style is absent, add it (→ HUMAN: Sean clicks the Gmail verification email).
#   This add runs AFTER inspecting the list — a later tool-call — so $ACCOUNT is re-sourced inline.
#   NOTE: the shell token is DNS-scoped — the add endpoint needs Email Routing edit permission and may
#   403; if so, do it in the dashboard (~30s). `wrangler email routing addresses create` is an
#   OAuth-based alternative that sidesteps the token-scope 403.
ACCOUNT=$(grep -m1 '^CLOUDFLARE_ACCOUNT_ID=' .env.reference | cut -d= -f2-); \
curl -s -X POST -H "Authorization: Bearer $CLOUDFLARE_API_TOKEN" -H "Content-Type: application/json" \
  "https://api.cloudflare.com/client/v4/accounts/$ACCOUNT/email/routing/addresses" \
  -d '{"email":"sean@august.style"}'
# Slice 0 routing rule: PLAIN FORWARD — sean@contract.august.style → sean@august.style.
#   Email Routing rules are ZONE-scoped; $CLOUDFLARE_ZONE_ID re-sourced inline (landmine 25). The
#   matchers/actions body shape was verified against the Email Routing Rules API 2026-07-21 — re-verify at execution:
ZONE=$(grep -m1 '^CLOUDFLARE_ZONE_ID=' .env.reference | cut -d= -f2-); \
curl -s -X POST -H "Authorization: Bearer $CLOUDFLARE_API_TOKEN" -H "Content-Type: application/json" \
  "https://api.cloudflare.com/client/v4/zones/$ZONE/email/routing/rules" \
  -d '{"name":"slice0 plain forward","enabled":true,"matchers":[{"type":"literal","field":"to","value":"sean@contract.august.style"}],"actions":[{"type":"forward","value":["sean@august.style"]}]}'
#   NOTE (same caveat as the destination-add above): the shell token is DNS-scoped — the rules endpoint
#   needs Email Routing edit and may 403; if so, add the rule in the dashboard (Email Routing → Routing
#   rules, ~30s) or via `wrangler email routing rule` (OAuth-based, sidesteps the token scope).
# The Email Worker REPLACES this rule in SLICE 1 (when /api/email exists to POST to).
```
**Coexistence note**: Routing's inbound MX/SPF records and Resend's outbound SPF/DKIM live side-by-side on the `contract` subdomain — if both want an SPF TXT at the same name, MERGE the includes into one record (one SPF TXT per name; flatten `include:` mechanisms), never two SPF records.

**Inbound worker — SLICE 1 deliverable, specified here for continuity** (`email-worker/` in this repo; deployed via `wrangler deploy`, secrets via `wrangler secret put EMAIL_INBOUND_SECRET` + a `vars` entry for `INBOUND_TARGET`; NOT a Vercel function): on mail to `sean@contract.august.style` → parse with `postal-mime` → `fetch` POST `${INBOUND_TARGET}/api/email?_action=inbound` (`INBOUND_TARGET=https://dev.contract.august.style` through Slices 1–3 — the production domain serves NOTHING until Slice 4's first main promotion; flipped at go-live) with header `x-inbound-secret` → `message.forward("sean@august.style")` (always forward, even if the POST fails — mail must never be lost). In Slice 1 the worker REPLACES Slice 0's plain forwarding rule. Slice 0 verifies forwarding only.
**Verification**: Resend test send arrives in Gmail (check spam + headers: SPF/DKIM pass; From shows `sean@contract.august.style`); reply to it → arrives in Gmail via Routing's forward; Resend dashboard shows domain Verified; apex `sean@august.style` mail still flows (send yourself one).
**Rollback**: delete the Resend domain + revoke the API key; remove the routing rule + subdomain records. Nothing paid to unwind.

### Phase 0.6 — Google OAuth: drive.file scope + Production + fresh token

Reuses the existing Google Cloud project/OAuth client (ids in `~/Development/freelance-payments/.env` — the legacy repo's env, NOT this repo's `.env` — copied into `.env.reference` by Phase 0.3's GOOGLE upsert-copy line, then re-sourced inline in the mint blocks below).

1. **Console (Sean, one visit — agent preps exact clicks):** APIs & Services → OAuth consent screen: **Publishing status → "In production"** (kills the Testing 7-day refresh-token expiry; with only `drive.file` — non-sensitive — there's no warning screen and no user cap, so no verification pressure ever). Credentials → the OAuth client → **add BOTH redirect URIs**: `https://dev.contract.august.style/api/google/callback` (the Slice 0 mint host — the production domain serves NOTHING until `main` is first promoted in Slice 4) and `https://contract.august.style/api/google/callback` (for re-mints after go-live). `GOOGLE_REDIRECT_URI` env var: dev URI in preview/development scopes, production URI in production scope.
2. **Ordering (env-lifecycle rule from Phase 0.3): the `GOOGLE_CLIENT_ID/SECRET/REDIRECT_URI` env adds were seeded in 0.3 BEFORE the first deploy; if any are missing, add them NOW, then commit `api/google.ts` and push — that one deploy ships code + env together, and only then can the mint URL work.** Create **`api/google.ts`** exactly (plain fetch, no googleapis dep needed for the mint):
```ts
export default async function handler(req: any, res: any) {
  const action = (req.query._action as string) ?? '';
  const clientId = process.env.GOOGLE_CLIENT_ID!;
  const redirectUri = process.env.GOOGLE_REDIRECT_URI!;
  if (action === 'auth') {
    const url = 'https://accounts.google.com/o/oauth2/v2/auth'
      + '?client_id=' + encodeURIComponent(clientId)
      + '&redirect_uri=' + encodeURIComponent(redirectUri)
      + '&response_type=code'
      + '&scope=' + encodeURIComponent('https://www.googleapis.com/auth/drive.file')
      + '&access_type=offline&prompt=consent';
    return res.redirect(302, url);
  }
  if (action === 'callback') {
    const code = req.query.code as string | undefined;
    if (!code) return res.status(400).json({ error: 'missing code' });
    const r = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code, client_id: clientId, client_secret: process.env.GOOGLE_CLIENT_SECRET!,
        redirect_uri: redirectUri, grant_type: 'authorization_code'
      })
    });
    const tok: any = await r.json();
    if (!r.ok) return res.status(502).json({ error: tok.error ?? 'token exchange failed' });
    return res.status(200).setHeader('Content-Type', 'text/plain')
      .send('refresh_token: ' + (tok.refresh_token ?? 'MISSING — re-run /api/google/auth (prompt=consent forces re-issue)'));
  }
  return res.status(400).json({ error: `unknown action: ${action}` });
}
```
**Mint-window note**: the callback prints a credential on the unauthenticated preview — run the mint immediately after the deploy, copy the token, don't share the URL; Slice 1 adds the admin-JWT gate to both actions (until then the path is never linked in UI, and a leaked refresh token is revocable at myaccount.google.com/permissions + re-mintable here).
3. Mint: visit `https://dev.contract.august.style/api/google/auth` (the dev-branch domain — live from Phase 0.3/0.4; matches the registered dev redirect), consent, copy the refresh token the callback prints → record it (UPSERT — paste in place of `THE_TOKEN`), then `vercel env add GOOGLE_REFRESH_TOKEN` (all 3 scopes). Step 4's folder-create block re-sources it from `.env.reference`:
```bash
{ grep -v '^GOOGLE_REFRESH_TOKEN=' .env.reference 2>/dev/null || true; printf 'GOOGLE_REFRESH_TOKEN=%s\n' 'THE_TOKEN'; } > .env.reference.tmp && mv .env.reference.tmp .env.reference
```
4. `GOOGLE_APP_FOLDER_ID`: create the app's working folder via the API (drive.file = app-created files only; the folder, templates, and temp copies must ALL be app-created — templates are a Slice 2 task). Exchange the refresh token for an access token first (this same call is Verification item 1):
```bash
# All four steps (three creds + the folder-create consumer) run as ONE command — a fenced block is NOT
# an atomicity boundary (landmine 25): a per-line run would mint $ACCESS from empty creds → invalid_client.
# NONE is profile-exported (GOOGLE_REFRESH_TOKEN minted at step 3; GOOGLE_CLIENT_ID/SECRET copied from the
# legacy .env in Phase 0.3) — re-source inline, chained exactly like the Verification re-mint below:
GOOGLE_REFRESH_TOKEN=$(grep -m1 '^GOOGLE_REFRESH_TOKEN=' .env.reference | cut -d= -f2-); \
GOOGLE_CLIENT_ID=$(grep -m1 '^GOOGLE_CLIENT_ID=' .env.reference | cut -d= -f2-); \
GOOGLE_CLIENT_SECRET=$(grep -m1 '^GOOGLE_CLIENT_SECRET=' .env.reference | cut -d= -f2-); \
ACCESS=$(curl -s -X POST "https://oauth2.googleapis.com/token" \
  -d "grant_type=refresh_token&refresh_token=$GOOGLE_REFRESH_TOKEN&client_id=$GOOGLE_CLIENT_ID&client_secret=$GOOGLE_CLIENT_SECRET" | jq -r '.access_token'); \
FOLDER_ID=$(curl -s -X POST -H "Authorization: Bearer $ACCESS" -H "Content-Type: application/json" \
  "https://www.googleapis.com/drive/v3/files" \
  -d '{"name":"contract-payments","mimeType":"application/vnd.google-apps.folder"}' | jq -r '.id'); \
[ -n "$FOLDER_ID" ] && [ "$FOLDER_ID" != null ] || { echo "folder create failed — not recording"; exit 1; }; \
{ grep -v '^GOOGLE_APP_FOLDER_ID=' .env.reference 2>/dev/null || true; printf 'GOOGLE_APP_FOLDER_ID=%s\n' "$FOLDER_ID"; } > .env.reference.tmp && mv .env.reference.tmp .env.reference
# GOOGLE_APP_FOLDER_ID is now recorded in .env.reference (guarded + upsert, same as the 0.4/0.5 records).
# Still add it to the three vercel env scopes (Phase 0.3's later-minted list; covered by the final redeploy).
```
**Verification**: a refresh→access-token exchange succeeds (the `ACCESS=` call above); `files.list` shows the folder; consent screen shows "In production".
```bash
# $ACCESS from the folder-create block is a different tool-call by now — re-mint it inline (landmine 25;
# access tokens are short-lived anyway, so re-minting is the correct move, not just the safe one). The
# three credentials it re-mints FROM live in .env.reference, not the shell — re-source them inline too:
GOOGLE_REFRESH_TOKEN=$(grep -m1 '^GOOGLE_REFRESH_TOKEN=' .env.reference | cut -d= -f2-); \
GOOGLE_CLIENT_ID=$(grep -m1 '^GOOGLE_CLIENT_ID=' .env.reference | cut -d= -f2-); \
GOOGLE_CLIENT_SECRET=$(grep -m1 '^GOOGLE_CLIENT_SECRET=' .env.reference | cut -d= -f2-); \
ACCESS=$(curl -s -X POST "https://oauth2.googleapis.com/token" \
  -d "grant_type=refresh_token&refresh_token=$GOOGLE_REFRESH_TOKEN&client_id=$GOOGLE_CLIENT_ID&client_secret=$GOOGLE_CLIENT_SECRET" | jq -r '.access_token'); \
curl -s -H "Authorization: Bearer $ACCESS" \
  "https://www.googleapis.com/drive/v3/files?q=mimeType='application/vnd.google-apps.folder'&fields=files(id,name)"
# expect the "contract-payments" folder with the id captured as GOOGLE_APP_FOLDER_ID
```
**Rollback**: none needed (publishing reversible; token re-mintable; folder deletable).
**⚠️ Landmine**: legacy template env vars (`GOOGLE_TEMPLATE_*`) stay EMPTY until Slice 2 creates the new app-owned templates — the old template docs are unreachable under `drive.file` and their content gets manually re-created (Sean copy-pastes into app-created docs, adds the `contractor-signature` dummy image; exact procedure detailed when Slice 2 is planned).

### Phase 0.7 — Signature asset → CDN

Source: `~/Development/freelance-payments/assets/media/signature-horvath.png` (375×100, transparent, 15KB — verified). Upload per `.agents/CDN_GUIDE.md` (images route through the upload API, which converts to `.webp` — but Google Docs `replaceImage` needs **PNG/JPEG/GIF**, webp is NOT in the documented allowed list) → **upload as raw PNG via the `aws` CLI R2 path instead** (the video route works for any file):
```bash
# R2_ACCOUNT_ID + R2_BUCKET_NAME live in ~/Development/360-design/.env (the CDN's owning repo; keys
#   verified present 2026-07-20). FIRST copy both into .env.reference (one-time), THEN re-source inline —
#   neither is profile-exported, so a fresh tool-call shell sees them empty (landmine 25). The ~/.aws
#   "r2" profile holds credentials only — the endpoint-url is REQUIRED or the command targets real AWS S3.
# UPSERT-copy (landmine 25c): strip any prior R2 lines, then re-copy — a re-run REPLACES, never duplicates:
{ grep -vE '^R2_(ACCOUNT_ID|BUCKET_NAME)=' .env.reference 2>/dev/null || true; grep -E '^R2_(ACCOUNT_ID|BUCKET_NAME)=' ~/Development/360-design/.env; } > .env.reference.tmp && mv .env.reference.tmp .env.reference
# EXISTENCE guard: the copy must land EXACTLY 2 keys — a drifted source key name is a silent no-op that
# leaves an empty $R2_BUCKET_NAME for the aws s3 cp below:
[ "$(grep -cE '^R2_(ACCOUNT_ID|BUCKET_NAME)=' .env.reference)" -eq 2 ] || { echo "R2 copy incomplete — check source .env key names"; exit 1; }
# GUARD (landmine 25, same class as the GOOGLE copy): a QUOTED source line would make `cut -d= -f2-`
# yield a quote-wrapped value → `s3://"bucket"/…`. Verified unquoted 2026-07-21; assert to catch a re-quote:
if grep -qE '^R2_(ACCOUNT_ID|BUCKET_NAME)="' .env.reference; then echo "quoted R2 value copied — normalize first"; exit 1; fi
# Re-source + upload as ONE command — a fenced block is NOT an atomicity boundary (landmine 25): a per-line
# run would `aws s3 cp` with an empty bucket/endpoint. (The copy + guard above touch the persistent file, not
# shell vars, so they are tool-call-safe on their own; only this grep→cp pair shares ephemeral shell state.)
R2_ACCOUNT_ID=$(grep -m1 '^R2_ACCOUNT_ID=' .env.reference | cut -d= -f2-); \
R2_BUCKET_NAME=$(grep -m1 '^R2_BUCKET_NAME=' .env.reference | cut -d= -f2-); \
aws s3 cp ~/Development/freelance-payments/assets/media/signature-horvath.png \
  "s3://$R2_BUCKET_NAME/media/signature-horvath.png" --profile r2 --content-type image/png \
  --endpoint-url "https://$R2_ACCOUNT_ID.r2.cloudflarestorage.com"
curl -A "Mozilla/5.0" -sI https://cdn.august.style/media/signature-horvath.png   # expect 200 image/png
```
`SIGNATURE_IMAGE_URL` is a fixed constant — record it (UPSERT) + add to Vercel env (Phase 0.3 list). (Plain-curl 403 is expected per CDN_GUIDE — spoof a browser UA to verify.)
```bash
{ grep -v '^SIGNATURE_IMAGE_URL=' .env.reference 2>/dev/null || true; printf 'SIGNATURE_IMAGE_URL=%s\n' 'https://cdn.august.style/media/signature-horvath.png'; } > .env.reference.tmp && mv .env.reference.tmp .env.reference
```
**Verification**: a browser-UA `curl -sI` returns `200 image/png` — but that proves *serving*, NOT that Google's Docs image fetcher (neither a browser nor plain curl) passes. `.agents/CDN_GUIDE.md` documents only "Cloudflare blocks plain curl" and never states the rule's SCOPE, so read that block-rule scope at execution (the agent has the repo): if it filters non-browser UAs generally, carve the CDN exception now or plan a fallback host (the R2 public/dev URL, or a Supabase public bucket) — definitive proof lands at Slice 2's first `replaceImage`.
**Rollback** (re-source inline — this is a later tool-call, landmine 25): `R2_ACCOUNT_ID=$(grep -m1 '^R2_ACCOUNT_ID=' .env.reference | cut -d= -f2-); R2_BUCKET_NAME=$(grep -m1 '^R2_BUCKET_NAME=' .env.reference | cut -d= -f2-); aws s3 rm "s3://$R2_BUCKET_NAME/media/signature-horvath.png" --profile r2 --endpoint-url "https://$R2_ACCOUNT_ID.r2.cloudflarestorage.com"`.

### Phase 0.8 — `.env.reference`

Finalize by hand (gitignored — Phase 0.1) — the file **exists since Phase 0.2**, and the machine-captured lines from 0.2–0.7 (the Phase 0.2 `SUPABASE_REF` + its derived `SUPABASE_URL`; `CLOUDFLARE_ZONE_ID`, `CLOUDFLARE_ACCOUNT_ID`, `VERCEL_CNAME_TARGET`, the `PREVIEW_URL` captured in 0.3, `R2_ACCOUNT_ID`, `R2_BUCKET_NAME`, the minted `CRON_SECRET`/`EMAIL_INBOUND_SECRET`, the copied `GOOGLE_CLIENT_ID`/`GOOGLE_CLIENT_SECRET`, the created `GOOGLE_APP_FOLDER_ID`) are already in it: organize + fill the human-entered values, **do NOT recreate it** (a from-scratch rewrite would drop or reorder those machine lines — and under `grep -m1` first-match, order matters). Contents: every key from `.example.env`, with actual values, **grouped by Vercel scope** (production / preview-dev / development), plus an `accounts` section (Supabase DB password, admin login, Google client, Cloudflare account id + token names) and a `where-minted` note per key. This is the durable record that survives Vercel's Sensitive-value lockout.
**Verification**: `git check-ignore .env.reference` prints the path; every `.example.env` key present.

### Slice 0 — Subagent groupings

0.1 (scaffold) first — everything else deploys it. Then 0.2 (Supabase) ∥ 0.5-prep (wrangler install; the Resend account/API key await Sean's checkpoint) ∥ 0.6-prep (console steps doc for Sean). 0.3 (Vercel) after 0.2 (needs Supabase keys). 0.4 (DNS) after 0.3 (needs CNAME targets). 0.5 + 0.6 after 0.4 (need the live domain). **Phase 0.7's UPLOAD is independent of `contract.*`/`dev.contract.*` DNS** — the signature goes to the already-live `cdn.august.style` (360-design's zone), so the R2 `cp` + CDN verify can run as early as alongside 0.2 / 0.5-prep / 0.6-prep; only its `SIGNATURE_IMAGE_URL` Vercel env-add waits on 0.3. 0.8 continuously, finalized last, followed by the **final env-activating redeploy** (Phase 0.3's env-lifecycle rule) before the gate. The orchestrator does NOT delegate: outward-facing creates, the Sean checkpoints, branch state, commits, `.env.reference` contents.

### Slice 0 — End-to-end verification (the gate)

1. `https://dev.contract.august.style` loads the login page over HTTPS.
2. Sean signs in with the admin account → page shows `role: admin` (i.e. `/api/auth/me` verified the JWT via `getClaims`). Also try a deliberately WRONG password once: the page must render an error message, not fail silently — and confirm no `PLACEHOLDER_` string survives in the served `auth.js`.
3. `CRON_SECRET=$(grep -m1 '^CRON_SECRET=' .env.reference | cut -d= -f2-); curl -H "Authorization: Bearer $CRON_SECRET" https://dev.contract.august.style/api/health` → `{"ok":true}` (re-source from `.env.reference` — the shell var from Phase 0.3 won't have survived to the gate).
4. Test email delivered from `sean@contract.august.style` with headers showing SPF + DKIM pass and the Resend dashboard showing the domain Verified; a reply forwarded back to Gmail; apex mail unaffected.
5. Google refresh-token exchange succeeds; app folder exists; consent screen "In production".
6. `https://cdn.august.style/media/signature-horvath.png` serves (browser UA).
7. Old `payments.*` DNS gone; `.env.reference` complete; all commits pushed to `dev`; nothing on `main`.

---

## Later (direction only — detail arrives as each slice approaches its gate)

> **⬆ SUPERSEDED — see "Imminent slice — Slice 1" above.** The functionality-design passes settled this slice; the direction text below is retained for context until the Final-Cuts pass trims it.

**Slice 1 — Clients & negotiation.** `/api/auth` create-client (admin-gated: `mkid --prefix cus`, `auth.admin.createUser` w/ temp password + `app_metadata:{role:'client',must_change_password:true}`, `clients` row, Stripe Customer create, temp password **server-minted and returned once in the create/reset response**, displayed ONCE — **credential delivery is deliberately out-of-band**: Sean passes login+temp password to the client himself; platform emails never carry passwords) + change-password (clears the flag via `admin.updateUserById` — then the client MUST `supabase.auth.refreshSession()` before re-checking, because `must_change_password` lives in the JWT's `app_metadata`: a server-side clear is invisible to the browser's cached token, so without the refresh the change-password view loops forever — **and the flag has a SERVER-side gate**: while `must_change_password` is true, every JWT-gated action except `auth me`/`change-password` returns 403 (`requireUser` already returns the flag; one conditional — without it the forced change is browser-only theater)) + **reset-client-password** (admin-gated: new temp password shown once, re-sets `must_change_password` — the recovery path in a zero-auth-email design; add `/api/auth/reset-client-password` to the rewrite map — the Phase 0.1 starting map now carries the inert entry) + **list-clients / get-client** (admin reads: the dashboard client list, the create-job picker, and the reset affordance all read client rows and no other action serves them — a just-created zero-job client must appear; envelopes at the Slice-1 seam-pin). **Tenant-scoping invariant (every client-role action, server-side)**: resolve the JWT's `auth_user_id → clients.id` and scope EVERY read/write to that client's rows (shared `api/_lib` helper, e.g. `requireJobAccess`) — role checks alone are NOT isolation in the RLS-locked/no-policies design; and `checkout create-session` additionally requires the `pr` row to belong to the caller AND be in a payable status (a stale payment link after a void/cancel is the live path to this). **Payment-schedule authoring lives HERE** (its exact UX + validation timing are a Slice-1 functionality-design-pass output — see below; this is direction, not final logic): NO rows are seeded at job creation. During negotiation the admin fills in — **in whatever order, editable until finalization** — the project **amount**, any **discount**, and the schedule: an optional **booking payment** (due on signing) plus **any number** of milestone payments, each with an amount, a **milestone description** (`payment_requests.milestone`, e.g. "on first-draft delivery"), and a date-or-manual trigger. The amount, discount, and schedule are independent editable values, not a forced sequence; the schedule may be empty while the total is still being negotiated. **Owning actions on `/api/jobs` (their existence is contract; shapes + UX are the pass's output): `update`** (job money — `total_cents`/`discount_cents`) **+ `upsert-payment` / `delete-payment`** (schedule rows — the booking payment and every milestone row). The invariant `sum(non-void payment_requests.amount_cents) = total_cents − discount_cents` is enforced **at signing-activation** (the first consumer — the invoice needs it), NOT on every keystroke during negotiation. `jobs.total_cents` is the single source of truth for money; the contract-field money placeholders render FROM it (read-only projections — a client never counter-edits the number in a field where it could drift from Stripe). (The `payment_requests.kind` enum — `deposit`/`scheduled`/`completion`/`final` — is Slice-0 vocabulary; how the flexible milestone rows map onto it, likely all `scheduled`, is for the Slice-1 design pass to pin, or to simplify the enum. And discount>total is caught at signing-activation by the schedule-sum invariant, so the DB carries no continuous discount≤total CHECK — the values stay independently editable in any order.) Status transitions owned here: job creation → `draft` (**admin-only — the client sees nothing until the explicit "open to client" action**); "open to client" → `negotiating`, which **emails the client a link to log in and fill in / review the details** (PROJECT_UPDATE flow step 5 — the nudge that starts the back-and-forth; no password in it, credential delivery stays out-of-band) — the action is **`open-to-client`** on `/api/jobs` (in CP's enumeration + send inventory; its home affordance is named in the addendum, placed by the design pass). **Cancellation also lives here** (locked decision 13): admin-only, allowed from any state except `complete` — including after signing, because clients do walk away mid-project — and it is terminal (the action: **`cancel`** on `/api/jobs`). Cancelling a job flips every `pending`/`requested` payment_request to `void` in the same transaction; `paid` rows are NEVER touched (they are the ledger record of money that actually moved), so a cancelled job can still show a real payment history. **Cancellation sends NO automated email — deliberate**: the admin communicates a cancellation out-of-band (same philosophy as credential delivery); the Slice-1 pass may revisit. `/api/jobs` create (`mkid --prefix job --family pay` — one stem per job) + field CRUD: every `update-fields` write sets `updated_by` + flips `pending_review_by` to the other party + appends an `events` row with old/new (**read side owned too: `jobs get` embeds the job's recent `events` rows** so the review UX can show what changed — envelope at the Slice-1 seam-pin); `mark-reviewed` clears flags; `agree` records per-party agree events → both present + zero pending = `status agreed` → email to admin. (**Stale-agree gap — a Slice-1 design-pass input; do NOT build the literal "both-present + zero-pending" rule as-is**: an agree can predate a *later* change by the other party — A agrees, B edits, A `mark-reviewed`s without re-agreeing, B agrees → `agreed` with A never assenting to B's change. The pass decides agree-invalidation: agrees must postdate the last change, or any change voids prior agrees. **The same pass also owns the edit-lock boundary**: which statuses accept field/section writes SERVER-side — an edit arriving at `agreed`/`signing` either rejects (lock) or reverts `agreed → negotiating` as an owned ninth transition (unstated today, decided there); the activate-signing PDFs must generate against a write-frozen contract either way.) **Section editing works the same way and is full CRUD by EITHER party**: admin or client can edit, ADD, or DELETE `contract_sections` at any time; each change flags the other party (`contract_sections.pending_review_by`) and emails them, and the platform routes them to the flagged changes to review — Google-Docs-suggestion style, no rigid turn-taking. (**DELETE is the exception to the row-flag**: a hard-deleted row has no `pending_review_by` left to set, so a deletion's review path rides its `events` row + the notification email — named input to the Slice-2 design pass, which may choose a soft-delete column instead; that would be a deliberate schema change, not an accident.) Prefab sections are a starting library, not a fixed set (so a marketing engagement can gut the web-design boilerplate and add its own). **Either party updating "whenever" also applies to fields** — no enforced back-and-forth ordering; the review flags + emails are the whole coordination mechanism. **The precise section/placeholder decomposition and the add/delete/review UX are a Slice-2 functionality-design-pass output** — do not invent them ahead of that pass. **The contract-field CATALOG lives here**: a shared module (`api/_lib/contract-fields.ts`, mirrored to the frontend) defining every field_key with label/type/required/order — job creation seeds `contract_fields` rows from it, the negotiation form renders from it, and Slice 2's template placeholder set is DRAWN FROM it (never invented separately). **The catalog is authored BEFORE the CD handoff — it is part of the contract seam** (the `data.js` mock needs concrete `field_key`s; from the docs alone they'd be inventions). `/api/email` inbound handler (verify `x-inbound-secret`, log, associate to client by from-addr; unmatched senders log with `client_id null`). **Deliberate scope**: inbound is log-and-forward only — negotiation itself happens IN-PLATFORM (the change-flag system); email is notification + record, not a product actor. Admin console + client portal pages over the same polished component set (design addendum becomes substantive; Claude Design collab per `.agents/_DESIGN/CLAUDE_DESIGN_COLLAB.md`). Notification sends via `api/_lib/email.ts` (Resend REST; base64 attachments — verify Resend's current size cap; large PDFs go as signed Storage links instead).

**Slice 2 — Finalization, PDFs & signing.** Prefab `contract_sections` are seeded from the library at JOB CREATION (a Slice-1 action) so they're editable through negotiation; the library CONTENT (section text + placeholder set, evolved from the legacy contract template, superseding `admin_push.py`'s maps — legacy list in project memory) is defined here in Slice 2. (Exact seed-timing-vs-first-edit is a Slice-1/2 design-pass detail.) **The library's data home is a code module** — `api/_lib/contract-sections-library.ts`, mirroring the field-catalog pattern (versioned in-repo, authored by Sean/agent, seeds job creation); whether Slice 2 ALSO wants an admin authoring screen over it is a Slice-2 design-pass input (the addendum's "prefab-library authoring surface" resolves to whichever the pass picks). **v8 templates = TWO docs, contract + invoice** (Sean's call 2026-07-22 — `balance` retired; it was a two-payment-era workaround, and with N milestones every collection is just an invoice). Created THROUGH the app (drive.file). **✅ DONE 2026-07-22 (early prep):** the two blank docs exist in `GOOGLE_APP_FOLDER_ID` and their ids are recorded + seeded to all three Vercel scopes (`GOOGLE_TEMPLATE_CONTRACT_ID` / `GOOGLE_TEMPLATE_INVOICE_ID`). **Revised sequencing (Sean, 2026-07-22) — markdown first, Docs last:** the template content is authored **in markdown in-repo** (`v8_3_0_TEMPLATE_SPEC.md` §4 carries all 21 section bodies) so it is a *reviewable artifact* — text living only inside a Google Doc can never be gap-reviewed against the database. It is **reviewed at Slice 2's gate** (not in isolation), then **inserted into the Docs programmatically via `batchUpdate`** so placeholder spelling is exact (a hand-typed `{{client_adress_city}}` renders as literal text in a signed contract), and **Sean's job is the visual design only** — not transcription. That spec carries the orchestrator-authored **placeholder + section spec**: every `{{placeholder}}` name for both templates (derived from the DB model, so the multi-payment structure is handled), plus the prefab contract sections and their naming (seeded from the legacy contract; legacy token map at `admin_push.py`). **Structural rule — `replaceAllText` CANNOT loop**: the **invoice is per-payment-request** (one invoice per collection → fixed placeholders: that payment's amount / milestone / due date + totals + running balance — this is why `balance` is unnecessary), and the **contract renders the entire schedule as ONE app-generated block** (`{{payment_schedule}}`, formatted by the app before the replace). The designed section UI (Slice 1–2) simply supplies the TEXT that fills the contract's section placeholders. Generation: `files.copy` → one `batchUpdate` (all `replaceAllText` + `replaceImage` — objectId read from the COPY via `documents.get?fields=inlineObjects`, matched by alt text, `imageReplaceMethod:'CENTER_CROP'`, uri=`SIGNATURE_IMAGE_URL`) → `files.export` PDF (10MB cap) → Storage upload → `documents` row → temp doc deleted. Signing: `activate-signing` (status→`signing`, invoice PDF emailed w/ attachment); client review + typed-name signature (`signatures` row — populate the audit columns: `ip`/`user_agent` from the request, `document_id` = the contract-PDF `documents` row the client reviewed); contractor row auto-seeded; signed-contract PDF regenerated with both signatures → stored + emailed → **status `signed` (on signed-PDF generation); `active` arrives when the first payment lands (Slice 3)**. **The signed transition also fires the first payment**: whichever `payment_request` is first by `position` — the booking payment (`kind='deposit'`) if the admin authored one, otherwise the first milestone payment — flips to `requested` (those two rules can diverge if a deposit is authored at a non-first `position`; the Slice-1 design pass resolves this on purpose — either the authoring UX pins the booking payment to position 1, or the fire-query prefers `kind='deposit'` over raw position; and a second question for the same pass — if that first-by-position row is `trigger_type='date'` with a future `due_date`, does the signing transition fire it EARLY, superseding the date, or leave it for the cron? a named input, not decided here) and the payment email goes out, linking to the checkout page at `/pay?pr=<payment_request_id>` (page itself is a Slice 3 deliverable — the email template + link shape are fixed here so Slice 3 builds to them). If the schedule has no immediately-due payment (all date-triggered later), signing completes with nothing requested yet — the cron picks them up. Helpers ported from `admin_push.py`: `format_currency`, `format_date`, payment-due math (per-request now, not per-price).

**Slice 3 — Payments.** **Probe the live Stripe bundle on the deployed preview FIRST** (which init fn exists — `initCheckoutElementsSdk` per current docs; whether legacy 500-causing params behave under `customer`+elements). `/api/checkout` create-session: `ui_mode:'elements'`, `mode:'payment'`, `customer`, `line_items[0].price_data:{currency:'usd', unit_amount, product_data:{name:'Contracted work — <job.title> — Payment <n> of <N>'}}`, `payment_intent_data.receipt_email`, `metadata:{job_id, payment_request_id}`, `return_url=…?session_id={CHECKOUT_SESSION_ID}` (no `success_url` — disallowed with elements); session-status: retrieve w/ `expand:['payment_intent.latest_charge']` → validate metadata → mark paid + store `receipt_url`. `/api/webhook`: raw body → `constructEvent`; `checkout.session.completed` + `async_payment_succeeded/failed`; idempotent fulfillment (webhook AND return page both call the same guarded mark-paid). Frontend: stripe-js ≥8, `initCheckoutElementsSdk({clientSecret})`, Payment Element mount, zero `update*` over mounted elements; the checkout page lives at `/pay?pr=<payment_request_id>` (the link every payment email carries; **whether that link requires an active client session — post-login redirect back to `/pay` — or is reachable via the `pr` capability on an expired session is a Slice-3 design-pass input**: the client HAS an account, so session-required is the default lean); **the page's display data (amount, remaining balance, discount line) rides `create-session`'s RESPONSE alongside the client_secret** (no separate read action; exact shape at Slice-3 detailing); **publishable-key selection is a hostname switch** — the static `checkout.js` hardcodes BOTH publishable keys (test + live; safe to expose) and picks by `location.hostname` (`contract.august.style` → live, anything else → test), so the no-build-step frontend survives Slice 4's key split without an extra `/api/config` function. **Webhook registration happens IN THIS SLICE, test mode — BY CLI, not a dashboard hunt**: at detailing, write the exact `stripe webhook_endpoints create --url https://dev.contract.august.style/api/webhook --enabled-events …` invocation (verify the current flag syntax against live Stripe docs first) so the builder can run it with zero decisions — **exclusively executable, because a half-specified "go to the dashboard" step is exactly where agents stall or push the task back**. The create response carries the signing secret, which replaces the `"pending-slice-3"` placeholder in preview/development scopes (+ redeploy). **Write the LIVE-mode equivalent at the same time** (Slice 4 registers `https://contract.august.style/api/webhook` → production scope) so BOTH webhook secrets are settled by CLI, together, once — so webhook-vs-return-page fulfillment is exercised end-to-end long before go-live. Firing + reminders: the daily `/api/health` cron does TWO things — it **fires** newly-due `date`-trigger rows (`pending → requested` + payment email; this is the flip CP's lifecycle attributes to the cron) AND **reminds** on already-`requested` unpaid rows, **deduped via `payment_requests.last_reminded_at`** (both cadences decided at Slice 3 detailing — never daily-spam). **Manual-trigger milestone rows** (`trigger_type='manual'`, e.g. "on first-draft delivery") have their own admin-gated **`request-payment`** action on `/api/jobs` (`pending → requested` + payment email; zero function-count impact, an action on the existing `jobs` file, and the natural home for the paired-adjustment-on-single-void rule below). A **date-triggered FINAL payment carries the same balance-PDF invoice as `mark-complete`** (paid-in-full-after-this view either way); `mark-complete` **never writes `status='complete'` itself** — it fires the completion payment request(s) + balance-invoice email; only the final `paid` transition sets `complete` (one owner per transition). Consider renaming the endpoint `request-completion` at Slice 3 detailing so the name can't mislead a builder into double-owning the transition. First `paid` payment flips job `signed → active`; final one → `complete`. **Voiding a single payment request (the action: `void-payment` on `/api/jobs`, Slice-3-detailed)** is admin-only, from `pending`/`requested` only (never `paid` — a paid row is ledger, refunds are a Stripe-side conversation), for a milestone renegotiated away. Because the sum-invariant is enforced at signing-activation (not continuously), a post-signing void must be paired with a matching adjustment (drop the total, or move the amount onto another row) so signing-time balance is preserved; whole-job cancellation bulk-voids and is exempt from the invariant (a cancelled schedule is frozen ledger, not a live schedule). (Whole-job cancellation is the Slice 1 action.) **Void/cancel also EXPIRE open sessions**: a Checkout Session already minted for a row that then voids stays payable up to 24h (landmine 2) — so `void-payment` and `cancel` call `checkout.sessions.expire` on any open session ref, and the guarded mark-paid defines its completed-but-void branch (log + surface for the refund conversation — never a silent `paid`). **All-paid-wins ordering, stated now**: if the final `paid` is also the first (a one-row schedule — the go-live migration job's exact shape) `complete` wins directly over `active`; and a zero-net-owed schedule (100% discount) has NO `paid` event to ever reach `complete` — a named Slice-1 pass input (forbid zero-net-owed at signing-activation, or give `complete` a second owner for the zero-row case). stripe-node v22 / API `2026-06-24.dahlia`.

**Slice 4 — Go-live & retirement.** Live Stripe keys → Production scope; register the LIVE-mode webhook endpoint (`https://contract.august.style/api/webhook`) → its signing secret into `STRIPE_WEBHOOK_SECRET` production scope (test-mode endpoint/secret from Slice 3 initially stay serving preview/development — unless Slice-4 detailing picks endpoint-disable as the payments-OFF mechanism below); **preview protection STAYS OFF** (Sean's standing call — low-risk for a private tool; revisit only when the project is fully complete, NOT at go-live); **post-go-live rule: the dev preview is payments-OFF against the shared production DB** — a test-mode payment there would mark REAL `payment_requests` rows paid (regression runs that need checkout use a scratch job, or the test-mode webhook endpoint is disabled at promotion — Slice-4 detailing picks the mechanism); full agentic end-to-end on preview w/ test card; promote dev→main (first production deploy activates the cron); tag; migrate the legacy outstanding client (new client account + job + single `payment_requests` row for the balance) and collect it as the live proof (**whether that job runs the full sign-through-platform flow — the truest live test — or the admin sets its status directly is a Slice-4 detailing input**); archive both legacy repos + old Vercel project; CONTRACT_PAYMENTS.md as-built sync by a fresh agent.

---

## Landmines ledger (settled truths — validate against reality, not training data; every entry is battle-verified — do not re-raise)

1. **Stripe renamed the product** (2026-03-25.dahlia): `ui_mode:'custom'`→`'elements'` (old value FAILS); client init per current docs = `initCheckoutElementsSdk({clientSecret})` — the legacy "use initCheckout" rule is inverted for stripe-js ≥8. `.agents/STRIPE_CUSTOM_CHECKOUT_GUIDE.md` now carries the dahlia breaking-update section (updated 2026-07-20); still binding: never `update*` over mounted elements; `applyPromotionCode` not `applyDiscount`; probe the live bundle on a real preview before building.
2. Stripe current: stripe-node **v22** pins `2026-06-24.dahlia`; stripe-js **≥8** required. `line_items[].price_data` IS supported with elements (docs' own example). `success_url`/`custom_fields`/`custom_text`/`after_expiration` disallowed with elements; `return_url` must embed `{CHECKOUT_SESSION_ID}`; expiry 30min–24h (24h = default).
3. Legacy 500s on `customer_creation`/`billing_address_collection`/`phone_number_collection` are NOT explained by current docs (all shown supported with elements) — old-beta artifact, most likely. Re-probe empirically in Slice 3 before relying on any of them.
4. Receipts: `payment_intent_data.receipt_email` forces the receipt **in live mode only**; test mode generally doesn't send. `receipt_url` from `expand:['payment_intent.latest_charge']`, links expire in 30 days (store, but don't treat as permanent).
5. Webhook signature verification needs the RAW body (Vercel body parsing must not touch it); fulfill idempotently — webhook and return-page both fire, possibly concurrently.
6. Vercel Hobby: 12-function cap current; `_`-prefixed FILES in `api/` are documented-excluded (underscore DIRECTORIES community-confirmed — keep shared code in `api/_lib/`, verify the count on first deploy). We land at 9 files.
7. Vercel `api/*.ts`: ESM is fine now (docs' primary pattern; Node 24 default) — the legacy "must be CommonJS" rule is dead. Don't `require()` ESM deps.
8. Vercel crons: production-only (dev-phase keep-alive needs manual/CI pings ≥ weekly); Hobby min interval = daily; `CRON_SECRET` auto-sent as `Authorization: Bearer`; empty/unset CRON_SECRET in a scope = silently inert (bit Everlastings). Cron-through-rewrite is UNDOCUMENTED → cron `path` targets the bare function path.
9. `vercel env add NAME preview` (bare) still fails (bug #16111 open) → always `preview dev`. Prod/preview adds default **Sensitive** (dashboard + `env pull` can't show them — `.env.reference` is the record; `--no-sensitive` only when pull-ability matters).
10. Vercel domain CNAME target is **per-project** now (e.g. `xxxx.vercel-dns-017.com`) — read it from `vercel domains inspect <domain>` (dashboard Domains page as fallback — it always shows it), never hardcode `cname.vercel-dns.com`. Branch-domain assignment is **dashboard-only**; the preview-protection (Vercel Authentication) toggle IS CLI-able — `vercel project protection ... --sso` (the `--sso` flag maps to Vercel Authentication; verified via `--help`); dashboard stays the fallback. Cloudflare records for Vercel: **DNS-only (gray cloud)**.
11. Vercel 4.5MB request/response body cap → PDFs to clients go via Supabase Storage **signed URLs**, never streamed through functions; email attachments stay modest (base64 +33%; verify Resend's current message cap; Google export cap is 10MB — check size before attaching, fall back to a signed link).
12. Supabase: new projects get ONLY `sb_publishable_`/`sb_secret_` keys; CLI `projects api-keys` REDACTS the secret (issue #4775) → one-time Dashboard reveal. Free tier pauses after ~7 idle days; real DB queries reset it. `admin.createUser({email_confirm:true})` sends no email; no native must-change-password — enforce via `app_metadata` flag + API gate (never `user_metadata`: user-editable). JWT verify via `getClaims()` + asymmetric ES256 (confirm new project default). HS256 is NOT a blocker: `getClaims()` still works, falling back to a server round-trip instead of local verification (slower gate, not broken) — migrate when convenient. `disable_signup` is the confirmed-correct Management-API field name (still probe behaviorally per #21).
13. Email is a SPLIT STACK (Sean's 2026-07-20 revision — do not re-raise all-Cloudflare): **Resend sends** (free 3k/mo / 100/day, GA; domain verified via SPF/DKIM records on the subdomain; payload `{from,to[],subject,text|html}` + `attachments:[{filename,content:<base64>}]`, cap **40MB post-base64** so the Google 10MB export is the binding constraint), **Cloudflare Email Routing receives** (free + GA on subdomains since Oct 2023). Cloudflare Email Sending was researched and rejected for now (public beta + Workers Paid $5/mo); the swap path is `api/_lib/email.ts` (transport; imports templates from `api/_lib/emails/`) + DNS records if/when it GAs. One SPF TXT per name — merge Resend's + Routing's includes if they collide. **The apex `august.style` is Sean's personal mail — a HYBRID** (iCloud Custom Domain configured, per the `apple-domain` TXT, but inbound MX on Cloudflare Routing — `route1/2/3.mx.cloudflare.net` — forwarding to his Gmail; a `google-site-verification` TXT also present). The BUILD never touches the apex (contract subdomain only), so `wrangler email routing enable` is a no-op with no apex-clobbering prompt, the guard is a `dig MX/TXT` before/after asserting byte-identical, and `sean@august.style` is likely already a verified Routing destination. Adding the `contract` subdomain to Routing is dashboard-only. One human step: Gmail destination-verify click (only if not already verified). Deliverability from a brand-new subdomain is unproven — keep volume low, watch spam placement.
14. Google `replaceAllText` is text-only — the signature goes in via a pre-placed dummy image (alt text `contractor-signature`) + `replaceImage` (`CENTER_CROP`; dummy's dimensions control final render). Read the objectId from the COPY (`documents.get?fields=inlineObjects`, match by alt text) — don't trust template objectId survival across `files.copy` (undocumented). Image URI must be publicly fetchable, ≤2kB long; PNG/JPEG/GIF only (NOT webp — so the signature bypasses the CDN's auto-webp image route and uploads as raw PNG via the R2 `aws` path).
15. Google `drive.file` scope = non-sensitive (no unverified warning, no 100-user cap) but reaches ONLY app-created files: the working folder, all three v8 templates, and every temp copy must be created through the app. Legacy templates are unreachable — content is re-created manually into app-created docs (Slice 2). Publishing to Production is STILL required (7-day Testing token expiry is scope-independent). Tokens unused 6 months auto-revoke.
16. **The production domain serves NOTHING until Slice 4's first `main` promotion.** Every dev-phase URL — the Google OAuth redirect, the inbound-worker `INBOUND_TARGET`, the test-mode webhook endpoint, every verification `curl` — targets `dev.contract.august.style`. Pointing any of them at `contract.august.style` before go-live gets a 404 from a domain with no deployment behind it.
17. `mkid` (from `~/Development/scripts`, DEV_RULES v4.5.0), never `uid`; `--family` shares one stem per job's document set; never `--uuid7` (leaks sequence). IDs must be non-sequential — that's their whole purpose.
18. Token hygiene: the shell's `CLOUDFLARE_API_TOKEN` is the DNS token and **never ships to Vercel** — it's used only for local provisioning (DNS records, routing addresses). The only email credential in Vercel env is `RESEND_API_KEY`. **No credential VALUES appear in any committed file** — `.env.reference` (gitignored) is the durable record; this doc and every other committed doc name paths and key names only.
19. The `insert into storage.buckets` at the end of the Phase 0.2 migration is **needs-verification**: newer projects may reject it (the storage schema is owned by `supabase_storage_admin`). If `db push` refuses, drop that line from the migration and create the bucket once via Dashboard → Storage (private, named `documents`) — documented fallback, not a plan gap.
20. Old platform: nothing needs preserving; break any surviving symlinks/dead files freely. `new_job.py` is reference-reading only (pricing math), never imported. Legacy-migration and compatibility concerns are settled — don't re-raise them.
21. A Supabase Management API config PATCH with an **unrecognized field name is accepted-and-ignored** — 200 back, setting unchanged. So `disable_signup` is verified BEHAVIORALLY in Phase 0.2 (attempt a signup, expect rejection), never by the HTTP status. Apply the same rule to any security-relevant config write whose field name is flagged needs-verification: prove it took by observing the behavior it was supposed to change.
22. **Interactive CLIs run NON-interactive by default when an agent is detected** (`vercel --help`: "--non-interactive ... default when agent detected"; same for `supabase`). A prompt an agent is "supposed to answer" never appears — pass explicit flags (`vercel link --yes --project contract-payments`). `vercel login` / `supabase login` / `wrangler login` are browser-OAuth **human** moments — Sean, batch them at the start.
23. **The target Supabase org (`tbehcmaddjhffderojlj`) came from a dashboard notice, not a CLI listing** — and the CLI account on this machine may see a DIFFERENT org. ASSERT `supabase orgs list` shows it BEFORE `projects create`; if absent, STOP and `supabase login` with the right account. Never substitute whatever org is available — that buries the project in the wrong organization.
24. **No build step → Vercel serves the repo root as the static root.** Without `.vercelignore`, the whole planning corpus (IMPLEMENT, CONTRACT_PAYMENTS, `.agents/**`) is publicly fetchable on the protection-OFF dev preview. Ship `.vercelignore` in Phase 0.1; no secret VALUES leak (never committed) but it silently inverts the private-repo posture.
25. **Agent tool-calls do NOT share session shell state.** Each tool-call's shell initializes from the user's profile — so *profile-exported* vars (`CLOUDFLARE_API_TOKEN`, from `~/.zshrc`) persist, but **any value that is NOT profile-exported** — whether *session-minted* (`export FOO=…` mid-run) OR *copied in from another repo's `.env`* (`GOOGLE_CLIENT_ID`/`GOOGLE_CLIENT_SECRET` from the legacy repo; `R2_ACCOUNT_ID`/`R2_BUCKET_NAME` from 360-design) — is absent from the next tool-call's shell, so the downstream command runs with an empty var producing a WRONG-REASON failure (empty Bearer → misleading 401; empty `$SUPABASE_URL` → curl connection error on the load-bearing signup probe; **a bare `<ANGLE_BRACKET>` placeholder is the same trap wearing a "paste it here" costume** — not exclusively-executable; every LIVE-command placeholder is captured-and-re-sourced like any other cross-tool-call value — incl. the Phase 0.2 `SUPABASE_REF` (from `create --output-format json`, in ONE chained command per corollary (a) below) and the Phase 0.3 `PREVIEW_URL` (the git-branch alias, `vercel whoami`-scoped); the `<…>` tokens that remain are all illustrative — id/rollback/CLI-usage templates such as `<stem>`/`<id>`/`<NAME>`/`<scope>`/`<KEY>`/`<domain>`, literal HTML in the login-page block, and Slice 1–4 direction prose such as `<n>`/`<N>`/`<payment_request_id>` — not this trap). Rule: any such value is recorded into `.env.reference` the moment it exists (or copied there once from its source `.env`), and every consumer re-sources it **inline in the same command** (`FOO=$(grep -m1 '^FOO=' .env.reference | cut -d= -f2-); …`). The Phase 0.2 command set, the Phase 0.3 env seed + verification curl, Phase 0.4/0.5's zone/account/routing curls, **Phase 0.6's OAuth token mints, Phase 0.7's R2 upload/rollback**, and gate step 3 are all written this way — keep the discipline for anything new. **Three corollaries:** (a) a fenced block is NOT an atomicity boundary — chain a lookup→record→consume sequence into ONE command (`; \`), because a per-line run consumes an empty var and, worse, an unguarded `printf '…=%s\n' "$X" >> .env.reference` with an empty `$X` poisons the file; (b) guard every value-bearing append non-empty before it writes (`[ -n "$X" ] && [ "$X" != null ]` — `jq -r` on an empty result yields the literal `null`); (c) because re-sources read first-match (`grep -m1`), every value-bearing write to `.env.reference` is re-run-safe — in one of TWO forms by value type. A value **re-derivable from a source** (a lookup, or a copy from another `.env`) uses the strip-then-append UPSERT — `{ grep -v '^KEY=' .env.reference 2>/dev/null || true; printf 'KEY=%s\n' "$X"; } > .env.reference.tmp && mv .env.reference.tmp .env.reference` — so a re-run REPLACES the key's line (the re-derived value is identical). A **randomly-minted** value (`CRON_SECRET`/`EMAIL_INBOUND_SECRET`) uses MINT-ONCE — `grep -q '^KEY=' .env.reference || printf … >>` — so a re-run REUSES the already-recorded value instead of generating a new one that would drift from the Vercel scopes it was already seeded to (a re-minted secret → the gate's Bearer 401s against the wrong value, landmine 8). Either way a re-run leaves exactly ONE line per key that first-match reads unambiguously (a bare UNCONDITIONAL `>>` — not guarded by a strip or a `grep -q … ||` — is the trap; the upsert `.tmp` is gitignored via `.env.reference*`). Phase 0.3–0.7's value-bearing writes — the minted secrets (mint-once), the GOOGLE/R2 copies, `VERCEL_CNAME_TARGET`, `CLOUDFLARE_ZONE_ID`/`CLOUDFLARE_ACCOUNT_ID`, `GOOGLE_APP_FOLDER_ID` (upsert) — each use the form that fits, and the credential blocks are chained this way.
26. A CNAME shares its label with NO other record type (RFC 1034), and free-plan Cloudflare flattens CNAMEs at the apex only — so `contract.august.style` (which must also carry Email Routing's MX + SPF TXT) is an **A record** (`76.76.21.21`, Vercel's anchor IP; zone precedent: `for-jesse.` and `townsend.august.style` both carry Vercel-recommended A 76.76.21.21 on this zone; Sean's call 2026-07-21) while `dev.contract.` stays a CNAME to the per-project target (no email at that label). Never "normalize" the A back to a CNAME; if `vercel domains verify` rejects the anchor IP, use the dashboard's recommended record for THIS project.

---

## Execution-time verifies (consolidated open probes — each is also flagged at its point of use)

- Platform claims in this guide were verified against live docs 2026-07-20/21. Re-verify CLI syntax and API/payload shapes against current docs at execution if months pass (the source citations live in `_RATIONALE.md`), and re-pin the Phase 0.1 dependency versions the same way.
- **Stripe (Slice 3, on the live preview)**: whether stripe-js 8 also exposes `initCheckout`/`fetchClientSecret` as aliases; the behavior of `customer_creation`/`billing_address_collection`/`phone_number_collection` under elements+customer (landmine 3).
- **Resend (Phase 0.5)**: current API payload/attachment shape + size cap (resend.com/docs — not yet live-verified).
- **Cloudflare (Phase 0.5)**: the Email Routing Rules `matchers`/`actions` body shape (verified 2026-07-21 — re-verify at execution; a DNS-scoped-token 403 falls back to the dashboard or `wrangler`); whether any API/CLI surface exists for adding a subdomain to Email Routing (dashboard-only as written, ~30s).
- **Supabase (Phase 0.2)**: new-project signing-key default (ES256?); the `projects api-keys --output-format json` field shape (re-confirm the jq path via `--help`); whether `link -p` stores the DB password durably for a later non-interactive push (the guide carries `-p` explicitly either way); whether newer projects reject the `storage.buckets` insert (landmine 19 — dashboard fallback).
- **Vercel (Phase 0.3)**: whether `vercel project protection --sso` actually toggles Vercel Authentication on this Hobby project (dashboard fallback); whether `domains inspect` or `verify` prints the per-project CNAME target on the current CLI (the dashboard Domains page always shows it); confirm the constructed git-branch alias once at execution before the smoke curls.
- **CDN (Phase 0.7)**: the scope of cdn.august.style's plain-curl block vs Google's Docs image fetcher — read `.agents/CDN_GUIDE.md`'s block rule at execution; definitive proof lands at Slice 2's first `replaceImage`.

---

## Cross-references

- Architecture / data model / API surface → `assets/docs/CONTRACT_PAYMENTS.md` (living).
- Design → `v8_2_0_ADDENDUM_DESIGN.md` (direction-level; grows in Slice 1–2) · `.agents/_DESIGN/*`.
- Method / versioning / branching → `.agents/DEV_RULES.md` (v4.8.0).
- Gate history, stripped provenance, research citations → `_RATIONALE.md` (this directory); the review records themselves are terminal in `archive/v8_0/` + `archive/v8_1/`.
- Legacy reference material → project memory `legacy-platform-pointers` (schema, placeholder maps, pricing math, Stripe wiring).
- Decisions + landmines → project memory `v8-locked-decisions`, `v8-landmines-carryover`.
