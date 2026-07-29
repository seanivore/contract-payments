# Contract Payments Architecture Overview
`contract.august.style`

**Last Updated**: 2026-07-28 **Version**: v8.4.1 **Status**: **Slice 0 SHIPPED** (foundation live — admin login works on `dev.contract.august.style` → `role: admin`); Slices 1–4 (product features) remain **spec-only**; **Slice 1 is in a mid-build planning round** (detailing to executable depth + the A/B/C/D gate — no Slice-1 code until it clears). The active build guide is `assets/docs/archive/v8_4/v8_4_1_IMPLEMENT.md` (+ its three lockstep addenda: design, templates, testing); the as-built record for Slice 0 is `assets/docs/archive/v8_2/v8_2_0_SLICE0_BUILD_REPORT.md` (concrete ids + all deviations from the plan). Version numbering continues from the legacy freelance-payments platform (v1–v6 shipped there; v7 was a planned in-place migration, superseded; v8 is this clean rebuild).

---

## Executive Summary

  + **Purpose**: this document provides everything a new AI instance needs to understand and work on this project effectively; it also serves as comprehensive technical documentation
  + **Use**: read this first before making any changes; update it after non-trivial changes ship
  + **Right now**: Slice 0 (foundation) is built and gate-passed — infra, auth, schema, deployment, email send+receive plumbing, Google OAuth, and the signature CDN are all live. Slices 1–4 (the product features) are still spec-only; the IMPLEMENT is the source of truth for build order and exact commands.

---

## How This Doc Relates to IMPLEMENT.md

`CONTRACT_PAYMENTS.md` is the **living architecture/state doc** — what *is* true about the project right now. The current `vX_Y_Z_IMPLEMENT.md` in `assets/docs/archive/vX_Y/` is the **living roadmap** — what's coming next, in detail.

  + **CONTRACT_PAYMENTS.md** holds finalized architecture, the design system, file-structure references, common pitfalls, and the strategic roadmap *summary* (milestone-level only).
  + **`vX_Y_Z_IMPLEMENT.md`** holds the active per-slice detail. As slices ship, their architectural detail migrates here.

Conflict rule (`~/.agents/protocol/DIRECTORY_PROTOCOL.md` § The two master documents): current IMPLEMENT wins over this doc; this doc wins over frozen past IMPLEMENTs.

**Notation**: **`[spec-only]`** prefixes planned-but-unshipped behavior. **Slice 0 has shipped** — the foundation it delivered (infra, auth, schema, deployment, email send+receive plumbing, Google OAuth mint, signature CDN) is now as-built and carries inline **✅ Slice 0 — shipped** notes in the sections below. Everything else (Slices 1–4 product behavior) stays spec-only until its slice ships.

---

## Table of Contents

  1. [Project Overview](#project-overview)
  2. [Strategic Roadmap](#strategic-roadmap)
  3. [Architecture Explained](#architecture-explained)
  4. [Functionality & Experience Specification](#functionality--experience-specification)
  5. [Data Model](#data-model)
  6. [API Surface](#api-surface)
  7. [Document Pipeline](#document-pipeline)
  8. [Email Architecture](#email-architecture)
  9. [File Structure & Key Files](#file-structure--key-files)
  10. [Design System & Styling](#design-system--styling)
  11. [Common Pitfalls & Important Notes](#common-pitfalls--important-notes)
  12. [Deployment](#deployment)
  13. [Quick Reference](#quick-reference)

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
│  client users)   │  │  ment request;   │  │  (contract + invoice │
│  Storage (PDFs)  │  │  payment ledger  │  │  — balance retired)  │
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

  + Every contract detail is a keyed field (a 28-field catalog: client identity, project facts, money projections, and negotiable **terms** — net-payment days, late fee, revision rates, exclusivity, notice, adjustment window — seeded with the legacy contract's values as starter defaults); a change by **either party, at any time** (no enforced turn-taking), flags it for the other's review — Google-Docs-suggestion style. Each flagged change is answered **per-change**: **approve** (accept it), **edit** (counter-propose — reasoning required), or **reject** (restore the prior text/value and flag it back — reasoning required); "final" = zero pending flags + both parties' explicit agreement
  + Contract **sections** are a **2-tier tree** — sections with subsections, stored as rows carrying per-row review flags at both tiers — with full CRUD by either party: seeded from a prefab library mirroring the proven legacy contract, then freely edited, inserted between rows, deleted (a parent takes its subsections), or drag-reordered; clause numbering (1. / 1.1) is computed live from the tree, never typed, and structure changes are contract changes that flag the other party. So the same system produces a valid robust contract for a web-design job and can be reshaped wholesale for, say, a marketing engagement
  + Two doors to the variables: a **values modal** presents every negotiable number up front (admin adjusts presets at job creation; the client sees it on first open), and the sections view has the same values editable inline as bound chips — two views over ONE write path, so they can never disagree
  + Agreement is the **done-making-edits** state: each party declares "I'm done making edits"; the other party's later edits build a directed review list, and after clearing it the surface re-confirms ("Are you still done making edits?"); both done + zero pending flags = agreed
  + Payments are a **fully flexible schedule** built in the DB — a project amount, an optional discount, an optional booking payment, and any number of milestone payments each with its own description and trigger, all filled in and edited freely (no forced order) until finalization — never a rigid pre-built Stripe catalog. Stripe only ever sees one payment's amount at checkout time.

### Message & Purpose

* **Problem**: freelance contracting scatter — contracts in one tool, signatures in another, invoices in a third, payments in a fourth, and a legacy platform that fought its own architecture (React builds, git-as-database, per-job Stripe catalogs)
* **Solution**: one polished self-owned platform on boring, documented services

---

## Strategic Roadmap

Milestone-level orientation only. Detail lives in `assets/docs/archive/v8_4/v8_4_1_IMPLEMENT.md` (highest-numbered = active).

### Milestones

| Version  | Theme                                       | Ship to  | Status    |
| -------- | ------------------------------------------- | -------- | --------- |
| **v8.0** | Slice 0 — Foundation (infra, auth, schema)  | Internal | ✅ SHIPPED (2026-07-22) |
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

The eight `jobs.status` values and the NINE transitions between them (the ninth is the revert), each with the exact action that causes it:

```
admin creates client → creates job (status draft)
  ── draft is ADMIN-ONLY: the client sees nothing until the next step
  → admin's explicit "open to client" action (status negotiating)
    → both parties edit contract_fields/sections/money (a change flips pending_review_by to the
      other party); each flagged change is answered per-change — approve, counter-edit, or REJECT
      (restore + flag back) — with reasoning REQUIRED on edit and reject
  → both agree + zero pending flags + both agrees postdate the last content change (status agreed)
    ── "agree" = "I'm done making edits"; after clearing a review list a previously-done party
       re-confirms ("Are you still done making edits?")
  ── the NINTH transition: ANY content write while agreed (field, section, money, OR schedule
     rows — payment edits included) REVERTS the job to negotiating — both parties must re-agree;
     a signed contract always reflects joint assent
  → admin activates signing (status signing — writes hard-reject from here on)
    → client reviews the contract (contractor signature block still blank) + types their signature
      (status STAYS signing — the admin is emailed to verify; the client may re-sign until approved)
    → admin verifies the signature + date, then approve-signature (contractor signs LAST — Sean's
      call, 2026-07-24/28): the contractor PNG + signed date apply — that moment IS the effective
      date — signed PDF stored → emailed to the client TOGETHER WITH the first invoice +
      first payment request, one email (status signed)
    → first-fire ordering is SETTLED: the optional booking payment (kind='deposit') fires first if
      one was authored, else the first milestone by position — order by (kind='deposit') DESC, position ASC
  → the FIRST payment lands (status active)
    → remaining payment_requests fire (date cron or admin trigger) → email w/ invoice PDF
    → client logs in → Stripe checkout (Elements) → webhook + session-status confirm
    → receipt · balance recomputed
  → the FINAL payment lands (status complete)

cancelled — admin-only, from any state except complete (including after signing), terminal.
  Outstanding payment_requests go void; paid rows are never touched (they are the ledger).
```

---

## Functionality & Experience Specification

**This section is the canonical repository of described behaviour** — how each surface works AND how it feels, in Sean's own words where he has written them. `GOALS.md` keeps the distilled *why*; this keeps the *how it behaves*. Every distillation downstream (a build guide, a CD packet, a design handoff) **harvests from this section and never thins it**. No surface is ever called "unscoped" or "data-free" until this section has been searched for prose about it.

### Negotiation parity — ALL VARIABLES ARE UP FOR NEGOTIATION (Sean, 2026-07-29)

**"All variables are up for negotiation" is the rule's canonical name** — Sean's own standing phrase, said repeatedly and unchanged since the model was first described. Any narrowing of it in a downstream document is drift, not a decision.

> "There ain't nothing in a contract that isn't negotiable. They could change the cost and then add some other stipulation that makes sense for their cost change. The point is that when I see the notification and I can look at the diff of the change and approve or reject, always with commentary if rejected or changed. We should probably enforce commentary to be included for any changes. Anything in the negotiation phase is up for being changed by either party and it doesn't stop until both say 'APPROVED' and stop making changes."

**The loop, in his words** (2026-07-29, on being shown that the guide had narrowed this to admin-only money):

> "A APPROVE. but then they make changes, I see them and accept. then approve again. they make changes again, i reject and add feedback. — if they need to email at that point then they email NBD"

Read that as the whole state machine: **approve → the other party changes → review and accept → approve again → they change again → reject with feedback → …** and it simply repeats until neither party changes anything after their last approval. There is no round limit, no escalation path, and no special case at the end — the agree predicate already encodes exactly this (both approvals postdate the last content change, zero live flags).

**Scope boundary, settled by the same sentence: the platform hosts CHANGES, VERDICTS and REASONING — not discussion.** "If they need to email at that point then they email, NBD." There is no comment thread, no reply-to-a-reason, no in-app messaging, and none should be designed. Reasoning is a note attached to a change or a rejection, and when a human conversation is needed the humans use email — which the inbound-mail architecture already captures against the job. **Do not read the absence of a discussion surface as a gap; it is a decision.**

> "We talk on phone, I say no, they go on site and hit APPROVE, boom done." *(Sean, 2026-07-29)*

**Therefore APPROVE IS A BARE CLICK — it must never require commentary.** The resolution of a disagreement routinely happens entirely off-platform, and the *only* thing that comes back is one party accepting what is already on screen. Requiring a note there would force someone to type "as discussed" to record an agreement they already reached, which is friction charged for nothing. The commentary rule attaches to **changes and rejections only** — the two acts that create work for the other party. Approving creates none. This is the single most important asymmetry in the review UI: **reject and change open a required field; approve does not.**

This is a **settlement, not a new feature** — the lifecycle diagram above has said "both parties edit contract_fields/sections/**money**" since the model was locked. It resolves a live contradiction: the Slice-1 build guide's §1.3 had money and the payment schedule as admin-only writes with no per-change review, which is now superseded.

> "That is exactly why we made every section editable — every word, every variable in every section." *(Sean, 2026-07-29)*

**This is the design's through-line, and it explains a choice that otherwise looks like over-engineering.** The 24-row prefab section library is a **starting point, never a template with fixed language**: every section body is free text either party may rewrite word by word, and every `{{variable}}` inside those bodies is a contract field either party may change. That is the whole reason the library is stored as editable rows rather than rendered from a locked document — a contract you can only accept or decline is not a negotiation, and the phone call in the paragraph above has to be reflectable on the site afterwards, in the actual words.

Two consequences a builder must not "simplify" away: **no section is protected**, including the ones that read like boilerplate (governing law, entire agreement) — Sean's phrase is *every* section; and **no contract field is admin-only by default** — the catalog's `edit` column is a real per-field decision, not a convenience, and any key marked `admin-only` needs a stated reason that survives this rule.

What the parity rule means, surface by surface:

- **Every negotiable thing behaves the same way.** Contract fields, contract sections, the money block (total, discount) and the payment schedule (milestones, amounts, dates) are ONE class: either party may change any of them during `negotiating`, each change flags the other party for review, and each flagged change is answered per-change — approve, counter-edit, or reject.
- **A change can be a package.** A client may lower the cost *and* add a stipulation that justifies it. The reviewer sees them together in the notification, as a diff, and answers them together. The design must not force the two halves through separate review lanes.
- **The reviewer sees a diff, not a fact.** "What changed, from what, to what, and why" is the unit of review — for money exactly as for a clause.
- **Commentary rides every change, not just counter-edits and rejects.** *(Working assumption, cheap to flip: it applies from `negotiating` onward, not in `draft`. A `draft` job has no counterparty — nobody would ever read a reason written there — and seeded values are not changes at all. Flagged for Sean's confirm but not blocking; if he wants it in `draft` too, it is one predicate.)*
- **It ends only by mutual exhaustion.** Agreement is "both parties said APPROVED and neither has changed anything since" — which is exactly the existing agree predicate (both agrees postdate the last content change, zero live flags). The ninth transition is the same rule seen from the other side.

### The Profile surface — both roles, one shape (Sean, 2026-07-29)

> "It seems like both the client and admin should have a 'Profile' of sorts. Not a ton of information to display but there can be basic options and show progress and what is next for payments etc. That solves it for admin/me and for the yet to be mentioned client gap."

One surface, rendered for whoever is looking. Not an admin dashboard and a separate client home — the same shape, filled from the viewer's own scope.

- **Light by intent.** "Not a ton of information to display." It is not a reporting screen; it answers *where do I stand* and *what happens next*.
- **It carries account ownership.** Email of record, password, profile details, EIN — the self-service surface the setup flow already produces (design pass v8.4.2 N9), and later the passkey offer. Profile and Account are the same place.
- **It carries progress.** For the admin: every job across every client, with whose turn it is. For the client: their own jobs, same signals. This is what closes the cross-client-view question — the answer is not "an admin list," it is "a Profile that shows you your work."
- **It carries what's next for payments.** Upcoming payment requests, what has been paid, what is due and when — for both roles, from their own side of the same schedule.

---

## Data Model

**✅ Slice 0 — shipped.** All nine tables are live in Supabase (project ref `pmjynysgocwzeebojoja`, us-east-1, ES256 signing; migrations in `supabase/migrations/`), alongside a private `documents` Storage bucket; RLS is on with no anon policies. The table set below shipped as specced. IDs are minted per row — `job_…` and `cus_…` stems are independent (a client owns many jobs), and each `payment_requests.id` is a **fresh unique `pay_…`** (the shared job-stem "family" is vestigial — Sean-confirmed 2026-07-22). Non-sequential by design (never `--uuid7`).

- **clients** — profile + `auth_user_id` link (admin is an auth user with `app_metadata.role='admin'`, not a row here)
- **jobs** — title, client, status enum (`draft → negotiating → agreed → signing → signed → active → complete | cancelled`), totals/discount in cents (total = gross and is **negotiated, not fixed at creation** — it may be set and changed more than once; net owed = total − discount; discount ≤ total is validated at signing-activation via the schedule-sum invariant, **not a continuous DB CHECK** — the values stay independently editable in any order during negotiation), work dates, jurisdiction (`stripe_customer_id` lives on **clients**). `total_cents` is the single source of truth for money; contract-field money placeholders are read-only projections of it.
- **contract_fields** — `(job_id, field_key)` = one {{placeholder}} value; `updated_by`, `pending_review_by` review flag; change history lands in `events`
- **contract_sections** — contract body sections (contain placeholders), a **2-tier tree** (`parent_key` — sections → subsections; clause numbers computed from the tree, never stored), position-ordered within each tier, **full CRUD by either party** during negotiation with the same `pending_review_by` review flag as fields on every row at both tiers; seeded from a prefab library, not a fixed set
- **signatures** — party (contractor|client), legal name, date, signature image ref (contractor row automated)
- **payment_requests** — `pay_…` id, amount, kind (deposit|scheduled|completion|final), **`milestone` description**, trigger (date|manual), status (pending|requested|paid|void), Stripe session/intent refs, receipt URL. Authored during negotiation, **not** seeded at job creation.
- **documents** — kind (contract|signed_contract|invoice · `balance` **retired but left in the enum** — with N milestones every collection is just an invoice), Google Doc file id, Storage path, sha256
- **events** — append-only job activity log (jsonb payload)
- **email_log** — every send/receive: direction, addresses, template key, message id, status

Balance owed is **always computed** from payment_requests, never stored.

---

## API Surface

Nine function files under the Vercel Hobby 12-cap; pretty REST paths rewrite to `?_action=` (Everlastings pattern); shared code in `api/_lib/` (not endpoints).

**✅ Slice 0 — shipped:** three of the nine files exist so far — `auth` (`?_action=me` only), `google` (`auth`/`callback`), and `health` (cron) — plus `api/_lib/supa.ts`. The other six files and the remaining `auth` actions land in Slices 1–3. `vercel.json` already carries the **full** 10-route rewrite table ahead of the built handlers, so an unbuilt action resolves to its handler and returns a 400 until its code ships. **ESM note (as-built):** Vercel runs `api/**` as Node ESM (not esbuild-bundled), so every relative import MUST carry an explicit `.js` extension (e.g. `import { requireUser } from './_lib/supa.js'`) — extensionless imports 500 with `ERR_MODULE_NOT_FOUND`.

- `auth` — me · create-client (admin) · change-password · reset-client-password (admin) · list-clients / get-client (admin — the dashboard client list, create-job picker, and reset affordance all read client rows; a just-created zero-job client must appear)
- `jobs` — create · get (embeds the job's recent `events` rows — the change-history read side; envelope at the Slice-1 seam-pin) · list · open-to-client (admin: `draft → negotiating` + the invitation email) · update (admin: job money — `total_cents`/`discount_cents`) · upsert-payment / delete-payment (admin: schedule-row CRUD — booking payment + milestones; shapes/UX = Slice-1 design pass, the actions' existence is contract) · update-fields · review-change (per-change **approve | reject** — replaces the earlier `mark-reviewed`; reasoning required on reject, and on counter-edits made through update-fields/update-section) · update-section (+ add/delete-section — full 2-tier section CRUD with intent-based placement (`parent_key`/`after_key`, server-assigned positions), enumerated as Slice 1–2 details it) · agree · activate-signing · cancel (admin: any state except `complete`, terminal, bulk-voids per the lifecycle) · request-payment (admin: fires a pending **manual**-trigger `payment_request` → `requested` + payment email) · void-payment (admin, Slice-3-detailed: single-row void, `pending`/`requested` only, paired-adjustment rule) · mark-complete (fires the completion payment request + balance invoice; does NOT itself set `status='complete'` — only the final `paid` transition does; a possible rename to `request-completion` is an open Slice-3 question, see IMPLEMENT)
- `sign` — sign (client submits typed name + date → writes the `signatures` row, auto-seeds the contractor row, regenerates the signed-contract PDF, emails it) · status (the exact split between `sign` and a standalone `status` action — and what `status` reports — is a Slice-2 detail, pinned when Slice 2 is detailed)
- `documents` — generate (machine-internal orchestration step — called inside the activate-signing / sign / mark-complete flows; exposed as an action only for admin regeneration/recovery, no routine surface) · get (returns a short-lived signed Storage URL — PDFs are never streamed through functions; 4.5MB body cap)
- `checkout` — create-session (returns the session client_secret + the pay page's display payload — amount, remaining balance, discount line; exact shape at Slice-3 detailing) · session-status
- `webhook` — Stripe (standalone: raw-body signature verification)
- `email` — inbound (POSTed by the Cloudflare Email Worker); outbound sending is `api/_lib/email.ts`, not an endpoint
- `health` — cron-multiplexed: keepalive (daily DB read — free-tier pause prevention) · payment firing (due `date`-trigger rows → `requested`) + reminders; `CRON_SECRET`-gated
- `google` — OAuth mint/callback for the Docs refresh token

Every request except webhook/inbound-email/cron carries a Supabase JWT; functions verify it and check role before touching the DB with the secret key. **Tenant-scoping invariant**: every client-role action additionally resolves the JWT's `auth_user_id → clients.id` and scopes all reads/writes to that client's rows (shared `api/_lib` helper) — role checks alone are NOT isolation in the RLS-locked/no-policies design; `checkout create-session` additionally requires the payment_request to belong to the caller AND be in a payable status. (Exception: `/api/google`'s auth/callback are browser navigations that cannot carry a JWT, so Slice 1 makes the mint window SELF-CLOSING instead of JWT-gated — both actions refuse `410 mint_window_closed` while `GOOGLE_REFRESH_TOKEN` is set in the serving scope, and re-minting is an operator act (remove the env var, redeploy, re-run `/api/google?_action=auth`), which keeps the E8 recovery path live.)

---

## Document Pipeline

**TWO Google Docs templates — contract + invoice** (Sean's call, 2026-07-22). The legacy `kon/inv/bal` set carried a separate *balance* doc purely as a workaround: the old two-payment structure couldn't mint a second invoice for the final payment. With the flexible N-milestone schedule, **every collection is just an invoice**, so `balance` is retired (the `documents.kind` enum keeps the value, unused). **Structural rule — `replaceAllText` cannot loop:** the **invoice is per-payment-request** (one invoice per collection → fixed placeholders: that payment's amount / milestone / due date, plus totals and running balance), and the **contract BODY is composed programmatically** ([spec-only, 2026-07-28] the template keeps a designed frame + one `{{contract_body}}` anchor; the app builds the numbered body from the live section tree — real heading styles, payment schedule emitted inside it — since only `replaceAllText` is loop-bound, not TS composition; the invoice keeps its `{{payment_schedule}}` token). Placeholder list expanded for the negotiable-fields model. **Scope is `drive.file` (non-sensitive), which reaches only app-created files** — so the v8 templates were re-created THROUGH the app (the legacy template docs are unreachable). **✅ Done (2026-07-22):** both blank docs exist in the app folder, ids recorded in `.env.reference` and seeded to all three Vercel scopes (creating them re-proved the OAuth pipeline end-to-end). **✅ Slice 0 — shipped (OAuth):** the pipeline runs on a NEW dedicated Google Cloud project `contract-august-style` (#377700331523) — a fresh Web-application OAuth client, `drive.file` scope ONLY, **Published to Production** (what kills the legacy platform's 7-day Testing-mode token expiry), refresh token minted, and the app's Drive folder created (`GOOGLE_APP_FOLDER_ID` = `11x3U0NSgSZZcanVpL3qmP--RGP_FQB9K`). The legacy 40+-scope "contract-invoice" app was deliberately NOT reused. **Resolved (Sean, 2026-07-22):** the doc set is **contract + invoice** — see above. The blank docs are already created (2026-07-22 — Sean designs them in parallel), and the **placeholder + section spec** exists (every `{{placeholder}}` name for both templates + the prefab contract sections, seeded from the legacy contract — the template spec in `assets/docs/archive/v8_3/`). Flow per document: copy template → `documents.batchUpdate` replaceAllText over `{{placeholders}}` → contractor signature PNG placed programmatically (mechanism verified in the IMPLEMENT) → `files.export` PDF → Supabase Storage → `documents` row (sha256) → emailed as attachment where the flow calls for it. Legacy placeholder maps live in `~/Development/freelance-payments-dev/.github/scripts/orchestration/admin_push.py` (see project memory `legacy-platform-pointers`).

---

## Email Architecture

- **Identity**: `sean@contract.august.style` — subdomain MX/SPF/DKIM records are independent of the apex (`sean@august.style`, itself on Cloudflare Email Routing → Gmail, is untouched).
- **Send**: **✅ Slice 0 — shipped:** the Resend domain `contract.august.style` is **Verified** (SPF + DKIM on the subdomain); From `sean@contract.august.style`; a test send + reply was confirmed end-to-end. In the product flows (Slice 1+), `api/_lib/email.ts` attaches PDFs from Storage and logs every send to `email_log`. **Standing rule (Sean, 2026-07-24): every outbound platform email BCCs `sean@august.style`** — the admin's always-on copy of all platform mail, applied in the transport, never per-template. The contractor contact printed on contracts/invoices is `sean@contract.august.style` (the sending address, so a reply just works).
- **Receive**: **✅ Slice 0 — shipped:** Cloudflare Email Routing on the `contract` subdomain plain-forwards `sean@contract.august.style → sean@august.style`. The entire receive side was provisioned **100% via API** — routing rule + `route1/2/3.mx.cloudflare.net` MX, no dashboard step (the "add-subdomain is dashboard-only" claim is wrong). Subaddressing and open/click tracking are OFF. The inbound **Worker** (POST `/api/email?_action=inbound`, shared-secret header, log-to-platform) is added in **Slice 1**; today it just forwards to Gmail.
- **Sends in the flow**: open-to-client invitation (the `open-to-client` action — a link to log in and fill in/review; no password, credential delivery is out-of-band), change-review notifications (one digest per editing session, covering content edits, approvals, and done-declarations — never per-edit, nothing on a no-action session), the agreement-complete pair on the flip to `agreed` (contract-agreed to the admin + agreement-complete to the client, both digest stamps advanced in the same handler), signing activation w/ invoice PDF, client-signed notice (to admin — verify + approve the signature), signed-contract PDF, payment request (fired on signing, by the cron's `date`-trigger fire, or the admin `request-payment` action), payment reminders (cron), completion payment request w/ balance PDF. (Cancellation deliberately sends nothing — admin communicates out-of-band.)

---

## File Structure & Key Files

```text
~/Development/contract-payments/
├── index.html / admin + portal pages   # Vanilla frontend (final layout decided in Slice 1–2 design work)
├── assets/
│   ├── css/  js/                       # Hand-written styles + modules (state machine, pdf viewer, checkout)
│   └── docs/
│       ├── CONTRACT_PAYMENTS.md        # This doc (living architecture)
│       └── archive/v8_0..v8_3/         # v8 planning: IMPLEMENT, addenda, reviews; v8_2 holds the Slice 0 build report; v8_3 is the active round (+ the CD packet)
├── api/                                # TS Vercel functions (9 planned; 4 built in Slice 0: auth, google, health, _lib/supa)
├── supabase/                           # CLI config + migrations/
├── vercel.json                         # Rewrites (?_action=), crons
├── .env.reference                      # Gitignored — every secret, labeled by scope (the durable record)
└── .agents/AGENTS.md                   # One-line redirect to ~/.agents/ (the one global protocol copy)
```

File-level detail arrives as slices ship; the IMPLEMENT carries the exact-per-file plan.

---

## Design System & Styling

To be established in Slice 1–2 via the Claude Design collaboration (`~/.agents/design/CLAUDE_DESIGN_COLLAB.md`) and captured in `v8_x_ADDENDUM_DESIGN.md`. Standing mandate: **admin console and client portal share the same polish** — the admin experience is not a second-class internal tool. Aesthetic bar per `.agents/_DESIGN/INTERACTIVE_DESIGN_LANGUAGE.md`.

---

## Common Pitfalls & Important Notes

The full ledger lives in the IMPLEMENT (landmines section) and project memory (`v8-landmines-carryover`). Headlines:

  + **Stripe (Elements with Checkout Sessions — renamed from `ui_mode:'custom'` in 2026-03-25.dahlia)**: `ui_mode:'elements'`; client init per current docs is `initCheckoutElementsSdk({clientSecret})` (stripe-js ≥8 — the legacy "use initCheckout" rule is inverted; `.agents/STRIPE_CUSTOM_CHECKOUT_GUIDE.md` carries the dahlia update section as of 2026-07-20); zero `update*` calls over mounted elements; probe the live bundle on a real preview first. Legacy 500s on `customer_creation`/`billing_address_collection`/`phone_number_collection` are unexplained by current docs — re-probe before relying on them.
  + **Vercel**: `api/*.ts` in ESM is current practice (the old must-be-CommonJS rule is dead); Node 24 default. **Relative `api/**` imports MUST carry an explicit `.js` extension** (Vercel runs them as Node ESM, not bundled) — extensionless imports 500 with `ERR_MODULE_NOT_FOUND`. Crons run production-only; an empty `CRON_SECRET` makes gated jobs silently inert. Deployment Protection (SSO) toggles from the CLI — `vercel project protection disable <project> --sso` — not just the dashboard.
  + **Supabase**: free tier pauses after ~7 idle days — the daily keepalive does a real DB read. CLI, not MCP. New projects carry both legacy JWT keys AND modern `sb_publishable_`/`sb_secret_` keys — we use the `sb_` pair; the CLI **redacts** `sb_secret_` (reveal it once from the dashboard). `supabase link` takes `--password` (not `-p`); two `migration new` calls in the same second collide (write the files with distinct versions); `disable_signup` is a Management API PATCH (needs a personal access token).
  + **Google OAuth**: app published to Production, unverified (solo-admin tool); tokens also auto-revoke if unused 6 months. Runs on its OWN dedicated project (`contract-august-style`, #377700331523), `drive.file`-only — NOT the legacy 40+-scope app.
  + **Email/DNS (as-built)**: Cloudflare Email Routing on a subdomain is fully **API-provisionable** (routing rule + `route1/2/3.mx.cloudflare.net` MX). Both `contract.august.style` and `dev.contract.august.style` are **A records** (`76.76.21.21`), not CNAMEs — Vercel now recommends the A anchor IP for the dev subdomain too; `contract`'s A is required so its receive MX can coexist.
  + **Repo-root `.env` breaks the Supabase CLI's dotenv parser** (a malformed `X-SUBSCRIPTION-TOKEN=` line — hyphens are invalid in env names, an unrelated grab-bag file); move it aside during Supabase CLI calls (never edit it).
  + **Verification happens on the deployed dev preview**, never `vercel dev`/localhost.

### Things That Look Like Bugs But Aren't

  1. Old `payments.august.style` DNS/platform removed — deliberate retirement; the legacy client's outstanding 2nd payment is intentionally collected through THIS platform as its live test.
  2. No Stripe Products/Prices exist for jobs — deliberate; ad-hoc `price_data` per payment request is the design.

---

## Deployment

  + **Platform**: Vercel — git-connected (project `prj_eqxbywmOPrx6b6iEsZDsVQbXy6tS`); `dev` branch → preview, `main` → production. No build step.
  + **Custom domains**: `contract.august.style` (production) + `dev.contract.august.style` (preview, git branch `dev`) — **both are Cloudflare A records to `76.76.21.21`** (DNS-only / gray-cloud), edited via CLI. Old `payments.*` records deleted.
  + **Env**: all three scopes seeded once via `vercel env add`, each correct from the start — **production = live Stripe keys, preview + development = test keys** (`~/.agents/protocol/GIT_AND_DEPLOY.md` § Environment keys; not "test everywhere then swap"). The prod scope stays dormant until `main` is promoted at Slice 4. `.env.reference` is the durable local record of every key by scope (a RECORD, not a machine grep-source).
  + **Preview protection**: Deployment Protection (SSO) is **OFF and stays off** — Sean's standing call (low risk for a private pre-launch tool; agents must reach endpoints). **Not** re-enabled at Slice-4 go-live; revisit only once the project is fully complete (testing done, everything migrated over). Toggled via `vercel project protection disable|enable --sso`.
  + **Branch flow**: `~/.agents/protocol/GIT_AND_DEPLOY.md` § The branches — push `dev` freely; `main` only with explicit sign-off.
  + **DB keep-alive (as-built 2026-07-22)**: `main` carries a deliberate **cron-only production deploy** — `/api/health` + a static "launching soon" landing only, no app frontend (`.vercelignore`'d) — because Vercel fires crons **only on production**. Its daily cron (`0 9 * * *`) keeps the shared Supabase free-tier DB warm through the dev build; `contract.august.style` serves the landing meanwhile. The full app promotes to `main` at Slice-4 go-live (`main` is force-set to `dev` then). This is the one sanctioned exception to keeping `main` dark — a no-webapp prod deploy isn't a premature launch.

---

## Quick Reference

### Environment Variables (abridged by design — the IMPLEMENT's `.example.env` inventory is the complete list; exact values/scopes in `.env.reference`)

| Variable                                                    | Purpose                           |
| ----------------------------------------------------------- | --------------------------------- |
| `SUPABASE_URL` / `SUPABASE_SECRET_KEY`                      | DB + Auth admin (server-only)     |
| `SUPABASE_PUBLISHABLE_KEY`                                  | Frontend auth — local record only |
| `STRIPE_SECRET_KEY` / `_PUBLISHABLE_KEY` / `_WEBHOOK_SECRET`| Payments (prod=live, preview+dev=test) |
| `GOOGLE_CLIENT_ID` / `_CLIENT_SECRET` / `_REFRESH_TOKEN`    | Docs pipeline                     |
| `GOOGLE_TEMPLATE_*` (2: contract, invoice) / `GOOGLE_APP_FOLDER_ID` | Templates                 |
| `RESEND_API_KEY`                                            | Transactional send auth           |
| `EMAIL_INBOUND_SECRET`                                      | Email Worker → /api shared secret |
| `CRON_SECRET`                                               | Vercel cron auth                  |

### Key Principles — **REMEMBER THIS**

  1. **No code before the gap-review gate clears** — the IMPLEMENT is gate-certified first (`~/.agents/protocol/GAP_REVIEW.md`).
  2. **DB is truth; Stripe is ledger; Docs is renderer; Cloudflare is mail** — don't let state leak into the wrong system.
  3. **Everything through /api** — the frontend never holds a privileged key or writes the DB directly.

---

## Related Documentation

- **Active build guide**: `assets/docs/archive/v8_4/v8_4_1_IMPLEMENT.md` (+ lockstep addenda `v8_4_1_ADDENDUM_DESIGN.md` / `_TEMPLATES.md` / `_TESTING.md`; the CD packet at `archive/v8_4/packet/`)
- **Goals / review yardstick**: `assets/docs/GOALS.md`
- **Round record (sealed)**: `assets/docs/archive/v8_3/` — see its README before quoting anything from it
- **Method**: `~/.agents/AGENTS.md` (+ `protocol/GAP_REVIEW.md`, `protocol/DIRECTORY_PROTOCOL.md`, `protocol/GIT_AND_DEPLOY.md`) · **Stripe contract**: `~/.agents/references/STRIPE_CHECKOUT.md` · **Design**: `~/.agents/design/`
- **Legacy reference**: `~/Development/freelance-payments-dev` (schema, placeholder maps, wiring — see project memory `legacy-platform-pointers`)

---
*Living doc — update after every non-trivial ship; the IMPLEMENT wins conflicts while a build is in flight.*
