# Contract Payments Architecture Overview
`contract.august.style`

**Last Updated**: 2026-07-21 **Version**: v8.2.0 **Status**: Pre-build, GATE-CERTIFIED — entire platform is **spec-only**; the active build guide is `assets/docs/archive/v8_2/v8_2_0_IMPLEMENT.md` (exclusively executable: the A-gate closed READY TO BUILD after 9 external rounds and the B/C/D peer certification closed all three lanes; Final Cuts done — execution can begin). Version numbering continues from the legacy freelance-payments platform (v1–v6 shipped there; v7 was a planned in-place migration, superseded; v8 is this clean rebuild).

---

## Executive Summary

  + **Purpose**: this document provides everything a new AI instance needs to understand and work on this project effectively; it also serves as comprehensive technical documentation
  + **Use**: read this first before making any changes; update it after non-trivial changes ship
  + **Right now**: nothing is built. This doc describes the agreed target architecture; the IMPLEMENT is the source of truth for build order and exact commands.

---

## How This Doc Relates to IMPLEMENT.md

`CONTRACT_PAYMENTS.md` is the **living architecture/state doc** — what *is* true about the project right now. The current `vX_Y_Z_IMPLEMENT.md` in `assets/docs/archive/vX_Y/` is the **living roadmap** — what's coming next, in detail.

  + **CONTRACT_PAYMENTS.md** holds finalized architecture, the design system, file-structure references, common pitfalls, and the strategic roadmap *summary* (milestone-level only).
  + **`vX_Y_Z_IMPLEMENT.md`** holds the active per-slice detail. As slices ship, their architectural detail migrates here.

Conflict rule (DEV_RULES § Master Documents): current IMPLEMENT wins over this doc; this doc wins over frozen past IMPLEMENTs.

**Notation**: **`[spec-only]`** prefixes planned-but-unshipped sections. Nothing has shipped yet, so that is *everything below* — the prefix is stated once here rather than repeated per-section; it will be removed section-by-section as slices ship.

---

## Table of Contents

  1. [Project Overview](#project-overview)
  2. [Strategic Roadmap](#strategic-roadmap)
  3. [Architecture Explained](#architecture-explained)
  4. [Data Model](#data-model)
  5. [API Surface](#api-surface)
  6. [Document Pipeline](#document-pipeline)
  7. [Email Architecture](#email-architecture)
  8. [File Structure & Key Files](#file-structure--key-files)
  9. [Design System & Styling](#design-system--styling)
  10. [Common Pitfalls & Important Notes](#common-pitfalls--important-notes)
  11. [Deployment](#deployment)
  12. [Quick Reference](#quick-reference)

---

## Architecture Overview

```
┌──────────────────────────────────────────────────────────────────┐
│                 VANILLA FRONTEND (no build step)                 │
│   Admin console + Client portal — HTML/CSS/JS, shared polish     │
│   supabase-js (CDN) for auth only · stripe.js for checkout       │
└──────────────────────────────────────────────────────────────────┘
                          ↕  fetch + Supabase JWT
┌──────────────────────────────────────────────────────────────────┐
│        TYPESCRIPT VERCEL FUNCTIONS (api/, ESM, Node 24)          │
│   ?_action= consolidated · verifies JWT + role per request       │
│   auth · jobs · sign · documents · checkout · webhook · email    │
│   health (cron) · google (oauth)   — shared code in api/_lib/    │
└──────────────────────────────────────────────────────────────────┘
        ↕ service key          ↕                     ↕
┌──────────────────┐  ┌──────────────────┐  ┌──────────────────────┐
│  SUPABASE        │  │  STRIPE          │  │  GOOGLE DOCS/DRIVE   │
│  Postgres (RLS   │  │  Elements w/     │  │  Template copy →     │
│  locked, no anon)│  │  ad-hoc price_   │  │  replace placeholders│
│  Auth (admin +   │  │  data per pay-   │  │  → export PDF        │
│  client users)   │  │  ment request;   │  │  (contract, invoice, │
│  Storage (PDFs)  │  │  payment ledger  │  │  balance)            │
└──────────────────┘  └──────────────────┘  └──────────────────────┘
                          ↕
┌──────────────────────────────────────────────────────────────────┐
│   CLOUDFLARE — DNS for august.style · Email Routing receive on   │
│   contract.august.style   ·   RESEND — transactional send        │
└──────────────────────────────────────────────────────────────────┘
```

---

## Project Overview

### What This Is

* **A self-hosted contract-and-payments platform where the admin creates clients, negotiates contract details with them, gets contracts e-signed, and collects flexible milestone payments through Stripe.**

  + Admin console: create client (login auto-provisioned), author/edit contract details, activate signing, request payments, mark complete
  + Client portal: log in, fill in missing details, review flagged changes, sign, pay
  + The database is the source of truth; Stripe is the payment ledger; Google Docs is the document renderer; Resend sends the mail and Cloudflare receives it

### The Core Innovation

* **Contract negotiation as structured data, not document ping-pong**

  + Every contract detail is a keyed field; a change by **either party, at any time** (no enforced turn-taking), flags it for the other's review and emails them — Google-Docs-suggestion style; "final" = zero pending flags + both parties' explicit agreement
  + Contract **sections** are full CRUD by either party — seeded from a prefab library but freely edited, added, or deleted, so the same system produces a valid robust contract for a web-design job and can be reshaped wholesale for, say, a marketing engagement
  + Payments are a **fully flexible schedule** built in the DB — a project amount, an optional discount, an optional booking payment, and any number of milestone payments each with its own description and trigger, all filled in and edited freely (no forced order) until finalization — never a rigid pre-built Stripe catalog. Stripe only ever sees one payment's amount at checkout time.

### Message & Purpose

* **Problem**: freelance contracting scatter — contracts in one tool, signatures in another, invoices in a third, payments in a fourth, and a legacy platform that fought its own architecture (React builds, git-as-database, per-job Stripe catalogs)
* **Solution**: one polished self-owned platform on boring, documented services

---

## Strategic Roadmap

Milestone-level orientation only. Detail lives in `assets/docs/archive/v8_2/v8_2_0_IMPLEMENT.md` (highest-numbered = active).

### Milestones

| Version  | Theme                                       | Ship to  | Status    |
| -------- | ------------------------------------------- | -------- | --------- |
| **v8.0** | Slice 0 — Foundation (infra, auth, schema)  | Internal | Planning  |
| **v8.x** | Slices 1–3 — negotiation, signing, payments | Internal | Direction |
| **v8.x** | Slice 4 — go-live + legacy retirement       | Public   | Direction |

### Roadmap rules of thumb

- **The IMPLEMENT is the build queue** — this section names milestones; details live there.
- **Don't read this section during execution** — the gate-cleared IMPLEMENT is the source of truth for what to build *now*.

---

## Architecture Explained

### Key Architectural Decisions (locked 2026-07-20 — see project memory `v8-locked-decisions`)

  1. **Vanilla frontend + TS functions** — no framework/build step; the legacy React build made every iterative design change a debugging session. TS stays server-side where it pays for itself.
  2. **Supabase as source of truth** — Postgres for all runtime state (kills git-as-database), Auth for both roles, Storage for generated PDFs. RLS enabled with no anon policies; every read/write goes through `/api` with the secret key after JWT verification.
  3. **Stripe holds almost nothing** — one Customer per client; each payment request becomes a Checkout Session with ad-hoc `line_items[].price_data`. No per-job Products/Prices/Coupons to lifecycle-manage. Discounts are job data printed on invoices, not Stripe objects.
  4. **Google Docs stays the PDF renderer** — the client-grade quality differentiator; HTML→PDF was tried and rejected. OAuth app published to Production (kills the 7-day Testing-mode token expiry).
  5. **Split-stack email** — Resend sends (free tier, GA), Cloudflare Email Routing receives, both on `contract.august.style`. Cloudflare Email Sending was evaluated and deferred (public beta + Workers Paid $5/mo); sending is isolated in `api/_lib/email.ts` so the swap is one file + DNS records if it GAs.
  6. **Status enum over timestamp-gates** — the legacy FluxGate derived routing from six timestamps; v8 uses an explicit `jobs.status` state machine plus an append-only `events` log.

### How It Actually Works — the contract lifecycle

All eight `jobs.status` values, with the exact action that causes each transition:

```
admin creates client → creates job (status draft)
  ── draft is ADMIN-ONLY: the client sees nothing until the next step
  → admin's explicit "open to client" action (status negotiating)
    → both parties edit contract_fields (a change flips pending_review_by to the other party)
  → both agree + zero pending flags (status agreed)
  → admin activates signing (status signing)
    → invoice PDF generated + emailed → client reviews + types signature
    → contractor PNG signature auto-placed → signed PDF stored + emailed (status signed)
    → the signed transition fires the first payment request (the optional booking payment if one was authored, else the first milestone) (edge case pending Slice-1 design pass — see IMPLEMENT)
  → the FIRST payment lands (status active)
    → remaining payment_requests fire (date cron or admin trigger) → email w/ invoice PDF
    → client logs in → Stripe checkout (Elements) → webhook + session-status confirm
    → receipt · balance recomputed
  → the FINAL payment lands (status complete)

cancelled — admin-only, from any state except complete (including after signing), terminal.
  Outstanding payment_requests go void; paid rows are never touched (they are the ledger).
```

---

## Data Model

Nine tables (exact SQL in the IMPLEMENT's Slice 0 migration). IDs from `mkid` families — one stem per job across its document set (`job_…`, `pay_…`); clients get `cus_…`. Non-sequential by design (never `--uuid7`).

- **clients** — profile + `auth_user_id` link (admin is an auth user with `app_metadata.role='admin'`, not a row here)
- **jobs** — title, client, status enum (`draft → negotiating → agreed → signing → signed → active → complete | cancelled`), totals/discount in cents (total = gross and is **negotiated, not fixed at creation** — it may be set and changed more than once; net owed = total − discount; discount ≤ total is validated at signing-activation via the schedule-sum invariant, **not a continuous DB CHECK** — the values stay independently editable in any order during negotiation), work dates, jurisdiction (`stripe_customer_id` lives on **clients**). `total_cents` is the single source of truth for money; contract-field money placeholders are read-only projections of it.
- **contract_fields** — `(job_id, field_key)` = one {{placeholder}} value; `updated_by`, `pending_review_by` review flag; change history lands in `events`
- **contract_sections** — contract body sections (contain placeholders), position-ordered, **full CRUD by either party** during negotiation with the same `pending_review_by` review flag as fields; seeded from a prefab library, not a fixed set
- **signatures** — party (contractor|client), legal name, date, signature image ref (contractor row automated)
- **payment_requests** — `pay_…` id, amount, kind (deposit|scheduled|completion|final), **`milestone` description**, trigger (date|manual), status (pending|requested|paid|void), Stripe session/intent refs, receipt URL. Authored during negotiation, **not** seeded at job creation.
- **documents** — kind (contract|signed_contract|invoice|balance), Google Doc file id, Storage path, sha256
- **events** — append-only job activity log (jsonb payload)
- **email_log** — every send/receive: direction, addresses, template key, message id, status

Balance owed is **always computed** from payment_requests, never stored.

---

## API Surface

Nine function files under the Vercel Hobby 12-cap; pretty REST paths rewrite to `?_action=` (Everlastings pattern); shared code in `api/_lib/` (not endpoints).

- `auth` — me · create-client (admin) · change-password · reset-client-password (admin) · list-clients / get-client (admin — the dashboard client list, create-job picker, and reset affordance all read client rows; a just-created zero-job client must appear)
- `jobs` — create · get (embeds the job's recent `events` rows — the change-history read side; envelope at the Slice-1 seam-pin) · list · open-to-client (admin: `draft → negotiating` + the invitation email) · update (admin: job money — `total_cents`/`discount_cents`) · upsert-payment / delete-payment (admin: schedule-row CRUD — booking payment + milestones; shapes/UX = Slice-1 design pass, the actions' existence is contract) · update-fields · mark-reviewed · update-section (+ add/delete-section — full section CRUD, enumerated as Slice 1–2 details it) · agree · activate-signing · cancel (admin: any state except `complete`, terminal, bulk-voids per the lifecycle) · request-payment (admin: fires a pending **manual**-trigger `payment_request` → `requested` + payment email) · void-payment (admin, Slice-3-detailed: single-row void, `pending`/`requested` only, paired-adjustment rule) · mark-complete (fires the completion payment request + balance invoice; does NOT itself set `status='complete'` — only the final `paid` transition does; a possible rename to `request-completion` is an open Slice-3 question, see IMPLEMENT)
- `sign` — sign (client submits typed name + date → writes the `signatures` row, auto-seeds the contractor row, regenerates the signed-contract PDF, emails it) · status (the exact split between `sign` and a standalone `status` action — and what `status` reports — is a Slice-2 detail, pinned when Slice 2 is detailed)
- `documents` — generate (machine-internal orchestration step — called inside the activate-signing / sign / mark-complete flows; exposed as an action only for admin regeneration/recovery, no routine surface) · get (returns a short-lived signed Storage URL — PDFs are never streamed through functions; 4.5MB body cap)
- `checkout` — create-session (returns the session client_secret + the pay page's display payload — amount, remaining balance, discount line; exact shape at Slice-3 detailing) · session-status
- `webhook` — Stripe (standalone: raw-body signature verification)
- `email` — inbound (POSTed by the Cloudflare Email Worker); outbound sending is `api/_lib/email.ts`, not an endpoint
- `health` — cron-multiplexed: keepalive (daily DB read — free-tier pause prevention) · payment firing (due `date`-trigger rows → `requested`) + reminders; `CRON_SECRET`-gated
- `google` — OAuth mint/callback for the Docs refresh token

Every request except webhook/inbound-email/cron carries a Supabase JWT; functions verify it and check role before touching the DB with the secret key. **Tenant-scoping invariant**: every client-role action additionally resolves the JWT's `auth_user_id → clients.id` and scopes all reads/writes to that client's rows (shared `api/_lib` helper) — role checks alone are NOT isolation in the RLS-locked/no-policies design; `checkout create-session` additionally requires the payment_request to belong to the caller AND be in a payable status. (Exception during **Slice 0 only**: `/api/google`'s auth/callback run UNGATED for the one-time OAuth mint; Slice 1 adds the admin-JWT gate — see the IMPLEMENT's Phase 0.6 mint-window note.)

---

## Document Pipeline

Three Google Docs templates (contract, invoice, balance — evolved from the legacy `kon/inv/bal` set, placeholder list expanded for the negotiable-fields model). **Scope is `drive.file` (non-sensitive), which reaches only app-created files** — so the v8 templates are re-created THROUGH the app in Slice 2 (the legacy template docs are unreachable); the `GOOGLE_TEMPLATE_*` env vars stay empty until then. Flow per document: copy template → `documents.batchUpdate` replaceAllText over `{{placeholders}}` → contractor signature PNG placed programmatically (mechanism verified in the IMPLEMENT) → `files.export` PDF → Supabase Storage → `documents` row (sha256) → emailed as attachment where the flow calls for it. Legacy placeholder maps live in `~/Development/freelance-payments-dev/.github/scripts/orchestration/admin_push.py` (see project memory `legacy-platform-pointers`).

---

## Email Architecture

- **Identity**: `sean@contract.august.style` — subdomain MX/SPF/DKIM records are independent of the apex (`sean@august.style`, itself on Cloudflare Email Routing → Gmail, is untouched).
- **Send**: Resend REST from `api/_lib/email.ts` (domain verified via SPF/DKIM records on the subdomain); PDFs attached from Storage; every send logged to `email_log`.
- **Receive**: Email Routing → Email Worker → POST `/api/email?_action=inbound` (shared-secret header) + forward to Gmail.
- **Sends in the flow**: open-to-client invitation (the `open-to-client` action — a link to log in and fill in/review; no password, credential delivery is out-of-band), change-review notifications, contract-final notice (to admin), signing activation w/ invoice PDF, signed-contract PDF, payment request (fired on signing, by the cron's `date`-trigger fire, or the admin `request-payment` action), payment reminders (cron), completion payment request w/ balance PDF. (Cancellation deliberately sends nothing — admin communicates out-of-band.)

---

## File Structure & Key Files

```text
~/Development/contract-payments/
├── index.html / admin + portal pages   # Vanilla frontend (final layout decided in Slice 1–2 design work)
├── assets/
│   ├── css/  js/                       # Hand-written styles + modules (state machine, pdf viewer, checkout)
│   └── docs/
│       ├── CONTRACT_PAYMENTS.md        # This doc (living architecture)
│       └── archive/v8_0/ + v8_1/       # v8 planning: IMPLEMENT, addenda, review prompts, gap reviews
├── api/                                # TS Vercel functions (9 files) + _lib/ shared code
├── supabase/                           # CLI config + migrations/
├── vercel.json                         # Rewrites (?_action=), crons
├── .env.reference                      # Gitignored — every secret, labeled by scope (the durable record)
└── .agents/                            # Fleet-synced protocols (DEV_RULES, Stripe guide, design docs)
```

File-level detail arrives as slices ship; the IMPLEMENT carries the exact-per-file plan.

---

## Design System & Styling

To be established in Slice 1–2 via the Claude Design collaboration (`.agents/_DESIGN/CLAUDE_DESIGN_COLLAB.md`) and captured in `v8_x_ADDENDUM_DESIGN.md`. Standing mandate: **admin console and client portal share the same polish** — the admin experience is not a second-class internal tool. Aesthetic bar per `.agents/_DESIGN/INTERACTIVE_DESIGN_LANGUAGE.md`.

---

## Common Pitfalls & Important Notes

The full ledger lives in the IMPLEMENT (landmines section) and project memory (`v8-landmines-carryover`). Headlines:

  + **Stripe (Elements with Checkout Sessions — renamed from `ui_mode:'custom'` in 2026-03-25.dahlia)**: `ui_mode:'elements'`; client init per current docs is `initCheckoutElementsSdk({clientSecret})` (stripe-js ≥8 — the legacy "use initCheckout" rule is inverted; `.agents/STRIPE_CUSTOM_CHECKOUT_GUIDE.md` carries the dahlia update section as of 2026-07-20); zero `update*` calls over mounted elements; probe the live bundle on a real preview first. Legacy 500s on `customer_creation`/`billing_address_collection`/`phone_number_collection` are unexplained by current docs — re-probe before relying on them.
  + **Vercel**: `api/*.ts` in ESM is current practice (the old must-be-CommonJS rule is dead); Node 24 default. Crons run production-only; an empty `CRON_SECRET` makes gated jobs silently inert.
  + **Supabase**: free tier pauses after ~7 idle days — the daily keepalive does a real DB read. CLI, not MCP.
  + **Google OAuth**: app published to Production, unverified (solo-admin tool); tokens also auto-revoke if unused 6 months.
  + **Verification happens on the deployed dev preview**, never `vercel dev`/localhost.

### Things That Look Like Bugs But Aren't

  1. Old `payments.august.style` DNS/platform removed — deliberate retirement; the legacy client's outstanding 2nd payment is intentionally collected through THIS platform as its live test.
  2. No Stripe Products/Prices exist for jobs — deliberate; ad-hoc `price_data` per payment request is the design.

---

## Deployment

  + **Platform**: Vercel — git-connected; `dev` branch → preview, `main` → production. No build step.
  + **Custom domains**: `contract.august.style` (production) + dev preview subdomain; DNS on Cloudflare, edited via CLI.
  + **Env**: three scopes seeded via `vercel env add` (test Stripe keys until go-live); `.env.reference` is the durable local record of every key by scope.
  + **Preview protection**: OFF during development (agents must reach endpoints); ON before go-live.
  + **Branch flow**: DEV_RULES § Git Branching — push `dev` freely; `main` only with explicit sign-off.

---

## Quick Reference

### Environment Variables (abridged by design — the IMPLEMENT's `.example.env` inventory is the complete list; exact values/scopes in `.env.reference`)

| Variable                                                    | Purpose                           |
| ----------------------------------------------------------- | --------------------------------- |
| `SUPABASE_URL` / `SUPABASE_SECRET_KEY`                      | DB + Auth admin (server-only)     |
| `SUPABASE_PUBLISHABLE_KEY`                                  | Frontend auth — local record only |
| `STRIPE_SECRET_KEY` / `_PUBLISHABLE_KEY` / `_WEBHOOK_SECRET`| Payments                          |
| `GOOGLE_CLIENT_ID` / `_CLIENT_SECRET` / `_REFRESH_TOKEN`    | Docs pipeline                     |
| `GOOGLE_TEMPLATE_*` (3) / `GOOGLE_APP_FOLDER_ID`            | Templates                         |
| `RESEND_API_KEY`                                            | Transactional send auth           |
| `EMAIL_INBOUND_SECRET`                                      | Email Worker → /api shared secret |
| `CRON_SECRET`                                               | Vercel cron auth                  |

### Key Principles — **REMEMBER THIS**

  1. **No code before the gap-review gate clears** — the IMPLEMENT is gate-certified first (DEV_RULES).
  2. **DB is truth; Stripe is ledger; Docs is renderer; Cloudflare is mail** — don't let state leak into the wrong system.
  3. **Everything through /api** — the frontend never holds a privileged key or writes the DB directly.

---

## Related Documentation

- **Active build guide**: `assets/docs/archive/v8_2/v8_2_0_IMPLEMENT.md`
- **Method**: `.agents/DEV_RULES.md` · **Stripe contract**: `.agents/STRIPE_CUSTOM_CHECKOUT_GUIDE.md` · **Design**: `.agents/_DESIGN/`
- **Legacy reference**: `~/Development/freelance-payments-dev` (schema, placeholder maps, wiring — see project memory `legacy-platform-pointers`)

---
*Living doc — update after every non-trivial ship; the IMPLEMENT wins conflicts while a build is in flight.*
