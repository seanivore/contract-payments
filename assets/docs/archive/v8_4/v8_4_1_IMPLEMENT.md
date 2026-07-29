# v8.4.1 Implementation Plan — Contract-Payments Platform (clean rebuild)

**Initiative**: Build the contract-and-payments platform at `contract.august.style` from scratch in this repo: admin creates clients + contracts on-platform, structured negotiation with change tracking, e-signature, Google-Docs PDFs, Cloudflare email, flexible milestone payments via Stripe Elements-with-Checkout-Sessions, all state in Supabase. Replaces the legacy freelance-payments platform entirely (no compatibility constraints; its outstanding client 2nd payment is a deliberate live test of THIS platform at go-live).
**Round status (v8.4.1)**: pre-gate. Slice 0 shipped and gate-passed 2026-07-22. Slice 1 is detailed to executable depth; the self-review and the first breadth round have run, and their findings are FOLDED (v8.4.1: the identifier-resolution sweep — §2g validation, `mintSectionKey`, the end-session stub, the self-closing google.ts, the supabase-client extraction — plus the notification-layer design pass and the correctness fixes it rode in with). The breadth passes have NOT yet re-run against this fold, and the A/B/C/D gate has NOT run. **Do not build Slice 1 until every angle returns READY TO BUILD.** No code lands in `api/**` or the frontend this round.
**The detailing spine is § Slice 1 — the detailed phases (1.0–1.6) below.** The "Imminent slice" summary above them is orientation; the superseded direction-blob that used to live under § Later has been CUT (its load-bearing invariants live in the phases). When detail here conflicts with an older doc, THIS doc wins (`~/.agents/protocol/DIRECTORY_PROTOCOL.md § The two master documents`).
**Rationale/provenance**: past gate history lives in `../v8_2/_RATIONALE.md`; this set's own `_RATIONALE.md` is created ONLY at the post-gate condense (the Final Cuts) — it does not exist yet, by design.
**If you find missing context**: `assets/docs/CONTRACT_PAYMENTS.md` is living — confirm with Sean and update it; don't paper over a gap here.
**Required reading first**: `assets/docs/CONTRACT_PAYMENTS.md` (living architecture) · `assets/docs/GOALS.md` (what this is for) · `README.md` · `~/.agents/AGENTS.md` + `~/.agents/protocol/GAP_REVIEW.md` (method) · `~/.agents/design/CLAUDE_DESIGN_COLLAB.md` (v1.4.0) · project memory (`v8-locked-decisions`, `v8-landmines-carryover`, `legacy-platform-pointers`, `v8-build-progress`).
**Stripe-guide note**: `~/.agents/references/STRIPE_CHECKOUT.md` carries the **dahlia breaking-update section** (ui_mode `custom`→`elements`; init = `initCheckoutElementsSdk({clientSecret})`; probe decides). Read that section before any Stripe work; its composition rules (no `update*` over mounted elements, probe-first) remain binding.

---

## GOALS — the project's judgment frame (read before deciding anything)

Every decision in this build — including whether a question even needs to go to Sean — is weighed against these first. A decision that is reversible and consistent with the goals gets MADE and flagged, not surfaced; only genuine forks, irreversibles, and taste calls interrupt the human (`~/.agents/AGENTS.md`; Sean's directive 2026-07-24).

1. **One polished, self-owned platform** replacing the contract/signature/invoice/payment scatter — boring, documented services underneath; no framework churn; nothing that fights its own architecture.
2. **Negotiation as structured data, not document ping-pong.** Either party edits, the other reviews; the change history is legible; "final" means both parties assented to the exact current state. A signed contract NEVER renders anything the parties didn't jointly assent to.
3. **The client experience sells the freelancer.** Clients are non-technical business owners; every touch — invite email, portal, contract PDF, checkout — must feel professional, effortless, and trustworthy. Nothing that smells like an internal tool leaks to a client.
4. **The admin experience is first-class**, not a bolted-on panel — Sean runs his business through this console every day, and the platform itself is a public showcase piece (portfolio-grade quality is a goal, not a nice-to-have).
5. **Correctness where money and law meet.** The DB is the single source of truth; Stripe is a ledger; placeholders byte-match the data model (a typo'd placeholder renders as literal text in a signed legal PDF); paid rows are never mutated.
6. **Everything negotiable is a starter default, never hardcoded policy** (Sean, 2026-07-24) — terms, rates, windows, and schedules are data with legacy-contract starter values, changeable per contract without touching code.
7. **Solo-operator economics**: free tiers, quota caps, and structural cost ceilings (e.g. the Places field-mask + quota cap) — never a surprise bill.

---

## SETUP — human-hands items, ONE home (`~/.agents/AGENTS.md § VI`: burned down during planning; EMPTY before execution opens)

**Slice-1 gate — nothing outstanding.** One line only, and it is the gate itself rather than a prerequisite:
- **Gate kick-offs** — Sean starts each formal round (angle A externally in claude.ai with no repo; B/C/D as peer agents from a MAX-effort session). Bites when `v8_4_1_REVIEW_PROMPTS.md` lands.

**Done (no action):**
- ✅ **Google Places (New) API key** — minted and hardened 2026-07-28: website-restricted to `contract.august.style/*` + `dev.contract.august.style/*`, API-restricted to Places API (New) + Maps JavaScript API only, quota-capped at 100/day and 30/min, recorded in `.env.reference`, seeded to all three Vercel scopes. Phase 1.5 wires it.
- ✅ **CD track** — the technical packet is final and in Sean's hands; handover timing is his and blocks nothing. The aesthetic anchor comes from his own CD session and travels alongside the packet. CD's discoveries return through `REVERSE_GAPS.md`.
- ✅ **Section-body stored form — CLOSED (Sean 2026-07-28)**: the markdown-subset text column STANDS — document structure lives in ROWS (the 2-tier `parent_key` tree), so bodies stay short formatted-prose-with-protected-tokens strings.
- ✅ **Contract-terms answers (Sean, 2026-07-24)** — starter defaults = the legacy contract's values verbatim, all negotiable per contract (7-day net · $150 late fee · $435/day + $88/hr-under-3h revisions; the legacy `KON-`/`INV-` numbering was since re-pinned to `CONTRACT-<stem>` / `INVOICE-<stem>-<n>`, E6 2026-07-28); `work_end` = a milestone next to a paypoint (the Term clause points at the schedule's final milestone); **contractor signs LAST** (review copy carries a blank contractor block; the signed PDF emails together with the first invoice + first payment request); contractor email on documents = `sean@contract.august.style`; **every outbound platform email BCCs `sean@august.style`** (standing transport rule); notification fan-out = **one digest email per editing session** (exit or inactivity → auto-logout + send).
- ✅ Legacy contract + invoice supplied (`../resources/OLD_BUILD_TEMPLATES/` — PDFs are the structural + textual ground truth; the contract text is the proven starting point, not to be rewritten).
- ✅ Blank Google Docs created; ids recorded + seeded to all three Vercel scopes (2026-07-22).
- ✅ DB keep-alive live (cron-only `main` prod deploy, `032a4eb`).
- ✅ SSO/preview protection — staying OFF (Sean's standing call; revisit only when the project is fully complete).

**Later slices — parked here so they live in ONE home, none of them a Slice-1 gate blocker:**
- **Slice 2 · Google Docs template design (Sean, in the Docs UI).** Four steps, kept here so no human task hides in a phase: (a) page setup — typography, margins, header/footer — and style the three **named paragraph styles** `HEADING_1`, `HEADING_2`, `NORMAL_TEXT`, because the builder applies them by `namedStyleType`; (b) insert the **dummy signature image** in the contractor signature slot at print size (source PNG 375×100, transparent) and set its alt-text Description to exactly `contractor-signature`, lowercase, no trailing space — it must be a real inline image and the only object with that alt text, because the Slice-2 `replaceImage` call matches on it; (c) visual QA against a preview render of a sample job; (d) while styling, never move or split a `{{token}}` — keep each on one line, paste as plain text, and leave the templates alone after sign-off, since every generation is a `files.copy` of these exact documents.
- **Slice 3 · Stripe webhook endpoints** (test AND live, by CLI, together) — the exact invocations are written into Slice-3 detail; running them is the human sitting.

---

## Plan of attack (suggested — the orchestrator owns the final shape)

1. **Before any code: the gate.** `v8_4_1_REVIEW_PROMPTS.md` carries the per-angle blocks; the A/B/C/D gate runs against this set (A external and repo-less; B/C/D as peer agents under the five guardrails; angle-by-angle close, delta re-scopes) → Final Cuts → `KICKOFF_PROMPT.md`. The gate is never the first reviewer — the orchestrator's own self-read plus the breadth passes come first (`~/.agents/protocol/GAP_REVIEW.md`).
2. **The two tracks run in parallel and neither waits**: CD builds against the pinned seam (`packet/`), the aesthetic anchor emerges from Sean's CD session, and CD's discoveries flow back through `REVERSE_GAPS.md` into gate folds. The CC track never blocks on the anchor or on CD output; only Phase 1.5 (integration lap) is gated on CD's return.
3. **`.env.reference` is the durable key RECORD and is never written to by a run** — it is scope-prefixed (`DEV_` / `PREVIEW_` / `PROD_` on Vercel scope values, bare on everything else) so no name repeats and an exact-match lookup can never return the wrong scope's value; nothing is ever deleted from it. **Slice-1 verification reads the `PREVIEW_` scope**, because the dev preview is served from Vercel's PREVIEW scope and these commands hit the database and Stripe directly to assert what that deployment did — they must hold the values it holds. `DEV_` is Vercel's DEVELOPMENT scope, which belongs to `vercel dev` / localhost and is never used here. Every value a RUN captures and re-reads lives in `.gate-scratch` at the repo root instead (gitignored by the existing `.gate-scratch*` rule); cleanup deletes that file. Landmine 25's chained capture→guard→record discipline applies to every command below, because agent tool-calls do not share shell state.
4. Human (Sean) moments are BATCHED and live in § SETUP — never scattered through phases (`~/.agents/AGENTS.md § VI`).
5. Commit per file/step with descriptive messages — the git history IS the build log. Push `dev` freely; never `main` (the keep-alive deploy at `032a4eb` is the one standing sanctioned exception; `main` is force-set to `dev` at Slice-4 go-live).
6. At execution (post-gate, a FRESH orchestrator): run every per-phase Verification and the Slice-1 exit gate in `v8_4_1_ADDENDUM_TESTING.md`; verify by driving the real thing (curls against the preview, CLI reads) — never by assuming.
7. Slices 2–4 stay direction-only (§ Later) until each approaches its own gate.

---

## Locked decisions (ALL are made — nothing is open; do not re-open)

1. **Vanilla HTML/CSS/JS frontend + TypeScript Vercel functions** (ESM — the old CommonJS constraint is gone from Vercel docs). No React/Vite/Tailwind/build step.
2. **Supabase Postgres** is the source of truth for all runtime state; provisioned via **Supabase CLI** (org `tbehcmaddjhffderojlj`), not MCP. Daily keep-alive cron.
3. **Supabase Auth**: admin (Sean, `app_metadata.role='admin'`) + client accounts created **in-platform** via server-side `auth.admin.createUser` (`email_confirm:true` — no Supabase-platform mailer is ever enabled and no Supabase email template is ever configured; every auth-flow message ships through our own Resend transport, so the standing BCC and the `email_log` row apply to all of them). **Client onboarding = a SETUP LINK, never a credential** (design pass v8.4.2): the GoTrue user is created with a discarded random password nobody ever sees; `create-client` mints an application-owned **setup token — 12 days, stored hashed, single-use** — mails the setup URL and also returns it once so the admin can paste it into an existing thread; redemption asks for the client's **last name** as a light second factor (5 attempts, then the token burns), then exchanges the token for a **seconds-lived `magiclink`** via `auth.admin.generateLink`. Supabase's GLOBAL email-OTP expiry setting is never raised. At setup the client chooses their **email of record**, sets a password, and completes their profile including **EIN**. **Self-service password reset ships** (7-day application-owned token, same pattern, no knowledge check, enumeration-silent). The first-login gate is `app_metadata.setup_required` (RENAMED from `must_change_password`) → `403 setup_required` on every JWT-gated action except `me` / `complete-setup`. Passkeys are a post-login enhancement only and ship in Slice 4 (RP ID pinned to `contract.august.style` before any enrollment).
4. **Email split-stack (revised by Sean 2026-07-20)**: **Resend** REST send (free 3k/mo, 100/day, GA) + **Cloudflare Email Routing** receive on `contract.august.style`, From `sean@contract.august.style`. Cloudflare Email Sending was researched and REJECTED for now (public beta + requires Workers Paid $5/mo) — revisit at GA; sending is isolated in `api/_lib/email.ts` so the swap is one file + DNS records. (**Boundary**: `email.ts` is the transport — the single module that talks to a provider — and it imports its message bodies from `api/_lib/emails/`. Swapping providers touches `email.ts` only; the templates don't know who sends them.) **Standing transport rule (Sean 2026-07-24): every outbound send BCCs `sean@august.style`** — applied in `email.ts`, never per-template. Apex mail untouched — subdomain records only (apex `august.style` is Sean's personal hybrid iCloud + Cloudflare-Routing mail; the build never touches it).
5. **PDFs via Google Docs templates** — **TWO docs: contract + invoice** (Sean 2026-07-22; `balance` RETIRED — a two-payment-era workaround; with N milestones every collection is just an invoice; `documents.kind` keeps the enum value, unused): `files.copy` → `documents.batchUpdate` (replaceAllText + one `replaceImage` for the contractor signature) → `files.export` PDF → Supabase Storage. **Scope: `drive.file` ONLY** (non-sensitive); the v8 template docs were created through the app (✅ done 2026-07-22, ids seeded). OAuth runs on the dedicated `contract-august-style` project (#377700331523), published to Production (kills the 7-day Testing-mode token expiry).
6. **Stripe Elements with Checkout Sessions** (`ui_mode:'elements'`, `mode:'payment'`, payment-only — no shipping). **No per-job Products/Prices/Coupons**: one Stripe Customer per client, created at the **`agree` flip** via an idempotent `ensureStripeCustomer` — never at client creation (design pass v8.4.2), with a backstop call at Slice-3 checkout-session creation; a null `clients.stripe_customer_id` before agreement is NORMAL, not a half-created row; each payment request = a session with ad-hoc `line_items[].price_data`; DB is truth, Stripe is ledger; native receipts via `payment_intent_data.receipt_email`.
7. **Fully flexible payment schedule** per job (revised by Sean 2026-07-20). The values in play: a project **amount**, an optional **discount**, an optional **booking payment** due on signing, and **any number** of milestone payments — each with its own amount, milestone description, and date-or-manual trigger. **Filled and edited freely in ANY order during negotiation** — validated only at signing-activation. Rows live in `payment_requests`, authored during negotiation (NOT seeded at job creation); Stripe only ever sees one row's amount at checkout time. The authoring logic is SETTLED (the payments design pass — see § Slice 1).
8. **No Stripe coupons** — `jobs.discount_cents` lives in the DB, reflected on invoices/contract as Subtotal/Discount/Total; Stripe only ever receives the actual per-payment amounts.
9. **Signatures**: client types legal name + date; contractor side fully automated — the PNG at `https://cdn.august.style/media/signature-horvath.png` placed via `replaceImage` next to the typed name. **Contractor signs LAST** (Sean 2026-07-24): the client's review copy renders a blank contractor signature block; the contractor signature lands only on the final signed PDF, which emails together with the first invoice + first payment request.
10. **Domains**: `contract.august.style` (production) + `dev.contract.august.style` (dev-branch preview), DNS on Cloudflare (token `CLOUDFLARE_API_TOKEN` in shell), records DNS-only (gray cloud). Old `payments.august.style` records deleted (done, Slice 0).
11. **IDs**: non-sequential, Crockford-base32, never `uid`, never `--uuid7`. **`mkid` is a PLANNING-TIME CLI only** — runtime ids (`cus_` in create-client, `job_` in jobs-create, `pay_` in upsert-payment) are minted server-side by `api/_lib/ids.ts`, the TS port of the same algorithm (specced in Phase 1.0 — a serverless function cannot shell out to a laptop script). ⚠️ **AMENDED (Sean CONFIRMED 2026-07-22)**: each `payment_requests.id` is a **fresh unique `pay_` per row** — the shared `--family` stem is vestigial (the many-milestones model would collide on the PK); `job_` and `cus_` stems are independent (a client owns many jobs).
12. **Vercel**: Hobby project `contract-payments`; `dev`→preview, `main`→production; env seeded across all three scopes at setup, **each scope correct from the start — production = live Stripe keys, preview+development = test keys** (`~/.agents/protocol/GIT_AND_DEPLOY.md § Environment keys`); gitignored `.env.reference` records every secret under a scope-prefixed, never-repeating name (a RECORD, not a machine grep-source); `?_action=` rewrite consolidation; preview protection OFF (standing); no git/GitHub automations.
13. **Cancellation semantics** (Sean 2026-07-20): job cancellation is admin-only, allowed from any state EXCEPT `complete` (including after signing), and is terminal — it bulk-flips every `pending`/`requested` `payment_request` to `void` while never touching `paid` rows (ledger). A single `payment_request` can also be voided on its own (Slice 3), from `pending`/`requested` only. Cancellation sends NO automated email (out-of-band, deliberate).

### Decision-tag key

Short tags appear beside some decisions below as provenance — who settled it and when. **Nothing depends on resolving them**: the decision itself is always stated in full at the point of use, and the documents that originally held these cards are sealed in `../v8_3/`. The key exists so a reader never has to wonder whether a tag hides a constraint they were not given.

**`E<n>` — Sean's decision cards, answered 2026-07-28.** E1 schedule edits are content changes and revert `agreed` like any other · E3 the payment-schedule line format, confirmed · E5 the free-adjustment window starts at **30 days** · E6 the static frame approved, dropping the "or kon" nickname, with document numbers becoming `CONTRACT-<stem>` / `INVOICE-<stem>-<n>` · E7 keep the deliverables cross-reference sentence · E8 keep the single `/api/google/callback` rewrite through the rewrite retirement · E9 digests are beacon-driven through dev, and at go-live the sweep rides the EXISTING daily keep-alive cron — no new infrastructure, no `main` push during dev, and the no-changes-means-no-email invariant is load-bearing UX.

**`D-<n>` — design-pass decisions, same date.** D-1 `422 invalid_parent` · D-2 `422 reasoning_required` · D-3 `409 no_rejectable_change` · D-4 `revision_window_hours` joins the terms set · D-5 a reject restores from the OLDEST event of the pending run, not the newest edit's prior value · D-6 no in-band signature rejection in the minimal Slice-2 cut — the client re-signs after out-of-band contact · D-7 `mark-reviewed` retires in favour of `review-change` with two verbs · D-8 the values modal opens for a client on first view, triggered by "this viewer has authored zero events on this job", and stays re-openable.

**`NV-<n>`** are needs-verify probes, listed with their live checkpoints in § Execution-time verifies. The templates addendum carries its own `Templates NV` series and its own `P`/`U` pin tags, each explained where it appears.

---

## Roadmap (coarse direction — NOT a build queue)

Five execution-boundary slices. **Slice 0 shipped**; **Slice 1 is the imminent slice, detailed to executable depth below**; Slices 2–4 stay direction-only until each approaches its gate.

- **Slice 0 — Foundation.** ✅ **SHIPPED (2026-07-22)** — see § Foundation below.
- **Slice 1 — Clients & negotiation.** Admin console + client portal: create client (auth user + `cus_` id + a mailed 12-day setup link; the Stripe Customer is created at the `agree` flip), job creation (server-minted `job_` id, catalog-seeded fields + library-seeded sections), the field/section negotiation form with change-flags, the payment-schedule editor, notification emails (session-digest fan-out), both-agree → `agreed`; the CD integration lap when CD's `out/` returns.
- **Slice 2 — Finalization, PDFs & signing.** The builder pipeline (TS-composed body into the `{{contract_body}}` anchor + the designed frame); signing activation → client typed-signature flow → **admin signature verification → `approve-signature`** (contractor `replaceImage` automation, signs last) → signed PDF + first invoice + first payment request in one email.
- **Slice 3 — Payments.** Elements checkout (probe live bundle first), `payment_requests` lifecycle (date-cron firing + reminders + admin triggers), webhook (raw-body), receipts, completion.
- **Slice 4 — Go-live & retirement.** Live Stripe keys in Production scope + live webhook secret; **preview protection STAYS OFF** (Sean's standing call — revisit only when the project is fully complete); final agentic end-to-end; promote dev→main; collect the legacy client's outstanding 2nd payment as the live test; archive the legacy repos + old Vercel project.

---

## Imminent slice — Slice 1: Clients & negotiation (detailed to executable depth; not yet gate-certified)

Slice 1 delivers the admin console + client portal for **client accounts + structured contract negotiation** (through `both agree → agreed`). The **Claude Design technical packet is CD-ready** (`packet/brief.md` is self-contained per CLAUDE_DESIGN_COLLAB v1.4.0 — CD reads ONLY the five packet files). **Two tracks run in parallel:** (a) the **CD mockup track** — the aesthetic anchor emerges from Sean's own CD session (component-sheet flagship), then CD builds surfaces against the pinned seam; (b) the **CC track** — the phases below, the gate, then a fresh orchestrator builds. They sync through `packet/data-flow.md` + `REVERSE_GAPS.md`. **The CC track never waits on the anchor or CD output** (only Phase 1.5 is gated on CD's return). **Build the backend only after the gate clears.**

**Where the settled logic lives — HERE.** Everything a builder or reviewer needs is written out in this guide, in `packet/`, and in the three lockstep addenda (`v8_4_1_ADDENDUM_TEMPLATES.md` · `_TESTING.md` · `_DESIGN.md`) — the set that travels together through the gate. Nothing below defers to a document outside that set:
- `packet/` — `brief.md` (CD's whole world) · `data-flow.md` (the seam: every envelope, line-for-line) · `contract-fields.catalog.md` (the 28-field catalog, Sean-revised + the 2026-07-28 terms extension) · `data.js` (the mock) · `CHANGES.md` (the CD-facing version log).
- *rationale only, not required reading:* the terminal functionality-design records in `../v8_3/` (the payments pass, the two negotiation passes) and this round's `v8_4_1_DESIGN_PASS_NOTIFICATIONS.md` (the notification layer as one mechanism — its every decision is folded below) carry the reasoning behind the settled decisions restated here. They are provenance; this guide is the executable spine.
- `REVERSE_GAPS.md` — the CD↔CC channel; its four seeded entries are reflected in the phases below (#1 per-row `pay_` ids: folded; #2 section soft-delete: deferred to Slice 2; #3 create-client full profile capture: folded, `update-client` deferred; #4 markdown subset + Docs translation: **CLOSED** — the markdown-subset column stands, structure lives in the `parent_key` rows, the Slice-2 builder composes the body in TS).

**Settled decisions — payment-schedule authoring:**
- Order-free admin authoring on `/api/jobs`: `update` (money `total_cents`/`discount_cents`), `upsert-payment`, `delete-payment`; allowed in `{draft, negotiating, agreed}`, frozen at `signing`+.
- The `sum(non-void) = total − discount` invariant is checked ONCE at Slice-2 `activate-signing` (`422 schedule_unbalanced`), never per-keystroke; a non-blocking balance meter shows during negotiation.
- `kind` pinned: `deposit` = the (≤1) booking payment (forced `trigger_type='manual'`, `due_date=null`), `scheduled` = every milestone; `final`/`completion` are optional invoice labels only.
- `position` is creation-order-only (server-assigned append `MAX+1`, never client-supplied, no user reorder) → the inline `unique(job_id, position)` is never transiently violated → NO deferrable-constraint migration.
- First-payment firing (Slice 2 consumes it): order by `(kind='deposit') DESC, position ASC`; a future-dated first row waits for the cron. **Zero-net-owed is forbidden** at activation (`422 zero_net_owed`).

**Settled decisions — negotiation / change-flag flow:**
- A field's viewer-relative state is `pending_review_by` vs the viewer: settled / needs-my-review / awaiting-their-review; a counter-edit supersedes the pending review (no rigid turn-taking).
- `update-fields` sets `updated_by=caller` + flips `pending_review_by=other` + one `field_changed` event per field; **`review-change` (replaces `mark-reviewed` on the wire)** carries two verbs: `approve` (byte-identical to the old mark-reviewed: clears only the caller's flags, silent skips) and `reject` (NEW — restores the pre-change state from the pending event run, flags the row back to its author). **Reasoning is REQUIRED on counter-edits and rejects** (`422 reasoning_required`; stored in the event payload, never a column). Projection keys reject writes (`400`); admin-only keys reject client writes (`403`).
- **Nested sections**: `contract_sections` is a 2-tier tree stored as ROWS — `parent_key` null = a top-level section, else the parent's key; sibling order `(position, section_key)` within a tier; numbering (`1.` / `1.1`) is COMPUTED from the tree, never stored. Per-row review flags apply at BOTH tiers. Requests carry INTENT (`parent_key` / `after_key`), never raw positions; the server places and silently re-spaces a full tier (re-spacing is order-preserving → NOT a content change). Parent deletes cascade to children in one `section_deleted` event. Sub-points are in-body list lines rendered `(i)/(ii)` — never rows.
- **"Done making edits"**: the wire action stays `agree`; the SURFACE language is "I'm done making edits" / "You're done — waiting on <other party>" / "Both parties are done — ready to finalize". The directed review list (approve / edit / reject per change) is a view over `pending_review_by` + the events feed; the "Are you still done making edits?" re-confirm is a re-`agree` driven by the `jobs.get` `agreement` block.
- **Two-door variable editing (a UI composition, ZERO new write paths)**: a values MODAL presents every negotiable number up front (admin: a job-creation wizard step, re-openable; client: on first contract open — the pinned trigger is the heuristic "the viewer has authored zero events on this job", chosen over a server-side seen-flag column; always re-openable, a harmless re-show) and the sections view carries every `{{field}}` as an inline value chip — BOTH doors submit through the normal `update-fields` / payment actions (confirm = a diff → one batch of CHANGED entries; zero changes = zero requests), so flags/events/reasoning/digest fire with no special-casing. The brief's Surface 3/5/6/7 treatments carry it.
- **Stale-agree CLOSED**: `agreed ⟺` both parties have an `agreed` event postdating the last content change (the content-change set — ONE definition in `events.ts`: `{field_changed, section_added, section_changed, section_deleted, money_changed, payment_upserted, payment_deleted, field_rejected, section_rejected}`, incl. E1's schedule events) AND zero live pending flags; `agree` rejects `409 must_review_first` if the caller still holds flags.
- **Edit-lock**: writable in `draft` (admin) + `negotiating` (both); a write at `agreed` reverts `agreed → negotiating` (the owned **ninth transition** — both parties re-agree; **schedule-row writes now revert too, E1**); `signing`+ hard-rejects — so PDFs always render a write-frozen, both-assented contract.
- `open-to-client` is admin-only `draft → negotiating` + the invite email (a **plain login-page link** — no token, no magic link; credentials travel out-of-band); clients never see `draft` jobs. Section add/edit/delete uses the same flag/review mechanic.
- **Contract-field catalog**: **29 keys** (19 original + the 9 terms rows, orders 230–310 + `client_ein` at order 105, design pass v8.4.2) in three classes — `stored` / `identity` (seeded from `clients`) / `projection` (read-only, no row seeded: money from `jobs`, `project_title`←`jobs.title`, `client_email`←`clients.email`). Terms rows carry a `default` column and seed WITH their starter value; the catalog gains the `number` field type. `packet/contract-fields.catalog.md` is authoritative. Seed = **24 rows** (29 minus the 5 projections).
- **Notification fan-out (Sean 2026-07-24; design pass v8.4.1): one digest email per editing session** — a party's editing session closes on explicit exit OR the inactivity auto-logout; at close, the other party receives ONE email covering the session's **digest-worthy actions**: the nine content-change types PLUS review approvals (`field_reviewed`/`section_reviewed`) and the done-declaration (`agreed`) — a pure-approval session digests; a pure-reading session never does (E9 restated: no digest-worthy ACTION → NO email). The completing `agree` flip is transactional and emails BOTH parties immediately — `contract_agreed` (admin, the finalize to-do) + `contract_agreed_client` (client, the agreement-complete confirmation) — and stamps both `*_last_notified_at` columns in the same handler (the flip IS the notification of everything up to it). Digest rendering is human by construction: catalog labels, section titles from the event payloads, `formatCents` money, the reopened-contract notice — never a raw key, id, or cent count. The serverless mechanism is specced in Phase 1.4.
- **Client onboarding & account self-service (design pass v8.4.2): one mechanism, both humans.** `create-client` mails a 12-day hashed single-use **setup link** (no credential exists anywhere); redemption asks for the client's last name (5 attempts then burn) and exchanges the token for a seconds-lived `magiclink`; the client then chooses their **email of record**, a password, and their profile incl. **EIN** in one submit, which clears the `setup_required` gate. **Self-service password reset ships** (7-day token, enumeration-silent, 15-minute re-issue throttle, client rows only). The **8/12-day cadence** rides the existing daily `/api/health` cron and triggers on `setup_completed_at IS NULL` — never on email opens. A **Resend `email.bounced` webhook** (`api/webhook.ts`, svix-verified, svix-id idempotent) flags a wrong address to the admin immediately. The console's onboarding state is COMPUTED (`onboarding_state` · `email_delivery` · `last_sign_in_at`). **NO new event types** — onboarding's home is columns on `clients` plus `email_log`.

**Backend-needs folds** (standing implementation invariants): a single catalog-driven write-authorization helper (used by `update-fields` + the seeder); the seeder skips `class=projection` rows; `events.type` + the content-change set live in a shared constant; `jobs.update` (money) MUST emit `money_changed` and perform the revert; inbound-mail association + Stripe `receipt_email` use `clients.email`, never the `client_email` contract field; `create-client` captures `business`/`title`/`phone`/`address`/`ein` as STARTING values for seed defaults, and the client's own `complete-setup` submit is what makes them authoritative (design pass v8.4.2); profile changes never back-propagate into an existing job's identity snapshots — a live contract's identity is corrected through `update-fields`, with the flag/review mechanic. (Freeze-time text→typed-column canonicalization of `work_start`/`legal_jurisdiction` is Slice 2 — `work_end` no longer exists as a field; the orphan `jobs.work_end` column is left unwritten, Sean's option (a).)

**The terms-variable layer (Sean 2026-07-24; executed maximalist 2026-07-28)**: contract terms are **negotiable starter defaults, never fixed policy text**. The extraction pass over `../resources/OLD_BUILD_TEMPLATES/contract.pdf` ran under the maximalist lens and landed 9 terms fields (orders 230–310 — net-payment days `7`, late fee `15000`, revision day/hourly rates `43500`/`8800`, hours threshold `3`, exclusivity months `3`, termination notice days `7`, adjustment window days `30` [E5], revision window hours `24` [D-4]), all legacy-verbatim starters, all either-party-editable. What was deliberately LEFT as prose rather than promoted to a field: computed formulas, durations anchored to an event rather than a fixed count, and platform facts that are not negotiable. Anchor-date accommodation (`jobs.handoff_at`, T9) stays routed to the Slice-2 migration.

### Slice 1 — PINNED SKELETON (the shared shapes every phase builds against; pinned before the fan-out)

**File inventory (the Slice-1 delta; Vercel function count after Slice 1: 6 of 12 — `auth`, `jobs`, `email`, `health`, `google`, `webhook`):**
- `api/jobs.ts` — NEW; **14 actions**: `get` · `list` · `create` · `open-to-client` · `update` · `upsert-payment` · `delete-payment` · `update-fields` · `review-change` · `agree` · `add-section` · `update-section` · `delete-section` · `cancel`. (`review-change` replaces the earlier `mark-reviewed` on the wire; `list` is the client-portal jobs index.)
- `api/email.ts` — NEW; 1 action: `inbound` (machine-called; `x-inbound-secret` header).
- `api/auth.ts` — EXTENDED; **12 actions**: `me` (shipped; now also embeds the caller's `clients` row for client-role callers) · `create-client` · `list-clients` · `get-client` · `resend-setup-link` · `send-password-reset` (RENAMED from `reset-client-password`) · `redeem-setup` (unauthenticated) · `complete-setup` (JWT, setup-gate-EXEMPT) · `update-account` (JWT, gated, either role — REPLACES `change-password`) · `request-password-reset` (unauthenticated) · `redeem-password-reset` (unauthenticated) · `end-session` (the session-close beacon — ratified home, Phase 1.4.e).
- `api/google.ts` — EXTENDED (Phase 1.4.g); the mint window becomes SELF-CLOSING — both actions refuse `410 mint_window_closed` while `GOOGLE_REFRESH_TOKEN` is set (browser navigations cannot carry a Bearer header, so a JWT gate is structurally impossible; this closes Slice 0's sanctioned mint-window exception without breaking the E8 re-mint path).
- `api/_lib/` — `supa.ts` EXTENDED (`requireAdmin`, `requireClient`, `requireJobAccess`; the `setup_required` 403 gate) · NEW: `ids.ts`, `contract-fields.ts`, `contract-sections-library.ts`, `events.ts`, `money.ts`, `email.ts` (transport), `auth-tokens.ts` (setup/reset token mint · sha256 hash · CAS-burn · surname normalisation · the TTL constants — shared by `auth.ts` + `onboarding.ts`), `digest.ts` (the session-digest sweep — shared by `auth.ts` + `health.ts`), `onboarding.ts` (the 8/12-day setup cadence sweep — called by `health.ts`), `emails/` (`invite`, `change-review`, `contract-agreed`, `contract-agreed-client`, `client-setup`, `client-setup-reminder`, `setup-complete`, `password-reset`, `client-setup-alert`).
- `api/health.ts` — REWRITTEN (keep-alive + the idle-gated digest sweep + the onboarding cadence sweep, Phase 1.4.e).
- `api/webhook.ts` — NEW (Phase 1.4.h); 1 action: `resend` (the Resend `email.bounced` webhook — machine-called, svix-signature-gated). **Authored with Vercel's Web-standard `fetch` export**, not the `(req, res)` convention, because signature verification needs a byte-exact raw body and the only documented Node-helper opt-out (`NODEJS_HELPERS=0`) is project-wide. Slice 3 adds its `stripe` action to this same file for the same reason — so its registration URL is `…/api/webhook?_action=stripe`, not the bare path § Later currently records.
- `scripts/gen-sections-library.mjs` — NEW (the section-library generator; emits `parent_key` per row; `contract-sections-library.ts` is its GENERATED artifact, never hand-typed).
- Frontend integration modules (PORTABLE, CC-authored at Phase 1.5): `assets/js/api-client.js` (the ONE fetch path) · `assets/js/address-autocomplete.js` (Places wiring) · `assets/js/session.js` (inactivity auto-logout + the `end-session` beacon). `assets/js/supabase-client.js` (NEW — the shared browser client, creation + export only; §1.4.f) and the `assets/js/auth.js` edits (the `?_action=me` pretty-path fix + the import rewire onto supabase-client.js) ride the `vercel.json` commit (Phase 1.4.f) — api-client.js and session.js import `{ supabase }` from supabase-client.js, NEVER from auth.js (whose top-level listeners make it shell-only). The onboarding pages `setup.html` and `reset.html` (Surface 9) are CD deliverables ported at Phase 1.5; `api-client.js` gains a token-free `callPublic(file, action, body)` for the three unauthenticated actions (§1.5.2).
- `cloudflare/email-worker.js` — NEW (deployed via `wrangler`, NOT a Vercel function; replaces Slice-0's plain-forward rule).
- `vercel.json` — REWRITTEN (decision below). `supabase/migrations/` — ONE additive Slice-1 migration (SQL functions for the transaction story + the session-digest tracking columns + the onboarding/auth-token columns; **table shape changes are exactly fourteen additive nullable columns** — `jobs.admin_last_notified_at`, `jobs.client_last_notified_at`, `contract_sections.parent_key` with its two constraints, **ten on `clients`** (`ein`, `setup_token_hash`, `setup_token_expires_at`, `setup_attempts`, `setup_reminder_sent_at`, `setup_expiry_notified_at`, `setup_completed_at`, `reset_token_hash`, `reset_token_expires_at`, `email_bounce_at`) and **one on `email_log`** (`svix_id`) — plus **three partial unique indexes** on the two token hashes and `svix_id`).
- Slice-2 forward pin: `api/sign` (a Slice-2 file) gains **`approve-signature`** — the admin signature-verification step; named now so the owner table's row 6 has its owner on record.

**Rewrite-map decision (closes gap 1.2) [decided, reversible]:** the pretty-path REST rewrites are **RETIRED**. The pinned seam (`packet/data-flow.md`) and CD's brief both call `POST /api/<file>?_action=<name>` directly — the Slice-0 starting map's pretty paths (`/api/jobs/:id/fields` etc., only 2 of 14 jobs actions covered) are a contradictory second addressing scheme nothing uses. After Slice 1 `vercel.json` carries the cron block and exactly ONE sanctioned rewrite — `/api/google/callback` → `/api/google?_action=callback` (E8, Sean 2026-07-28: the registered OAuth redirect URIs keep working, zero-risk, one line) — and no other API rewrites (the `/pay` page is a static file path, not a rewrite; Slice 3 revisits only if a real need appears — reversible). **Doc impact, owned by Phase 1.4's commit:** `CONTRACT_PAYMENTS.md` line 194 still reads "pretty REST paths rewrite to `?_action=`" and line 196 still describes `vercel.json` as carrying "the **full** 10-route rewrite table" — both are as-built statements about the Slice-0 file and become wrong the moment Phase 1.4's `vercel.json` lands, so they are corrected in that same commit.

**Canonical error envelope + table (the UI binds these literal strings — peers must NOT invent codes; a new need lands HERE first).** Every error response is `{ error: "<code>", ...detail }`:
- **401 `unauthorized`** — missing/invalid JWT on any gated action; wrong/missing `x-inbound-secret` (email inbound); wrong `CRON_SECRET` (health).
- **403 `admin_only`** — client calls an admin action · **403 `setup_required`** — `app_metadata.setup_required` true on anything except `me`/`complete-setup` (RENAMED from `password_change_required`, design pass v8.4.2 — the claim, the `AuthedUser` field and the code all moved together because the gate now means "setup incomplete", not "password must change") · **403 `forbidden_field`** — client writes an admin-only key (detail: `{field_key}`) · **403 `identity_check_failed`** — wrong surname at `redeem-setup` (detail: `{attempts_remaining}`; at 0 the token is burned and every later attempt is `410 auth_link_invalid`).
- **400 `projection_field`** — anyone writes a projection key (detail: `{field_key}`) · **400 `invalid_input`** — malformed/missing required params (detail: `{message}`).
- **404 `not_found`** — nonexistent row, OTHER-TENANT row, or a client touching a `draft` job. **Tenant misses are 404, never 403 — existence-hiding is the rule** (a 403 would confirm the row exists).
- **409 `must_be_draft`** (open-to-client on non-draft) · **409 `must_review_first`** (agree while holding flags; detail: `{pending:{fields,sections}}`) · **409 `row_not_pending`** (edit/delete a non-`pending` payment row) · **409 `duplicate_deposit`** (second `kind='deposit'` row) · **409 `not_cancellable`** (cancel on `complete`) · **409 `email_in_use`** (create-client duplicate email — GoTrue duplicate OR a pre-existing `clients` row) · **409 `no_rejectable_change`** (`review-change` reject on a row not flagged for the caller / no pending change run; detail: `{kind, key}` — reject fails LOUD, unlike approve's silent skip) · **409 `setup_already_completed`** (`resend-setup-link` on a client whose `setup_completed_at` is set — after setup the client owns the address, so an admin-minted entry link must fail loud rather than re-key a live account).
- **422 `reasoning_required`** — counter-edit or reject without a non-empty `reasoning` (detail: `{kind, key}` / `{field_key}`) · **422 `invalid_parent`** — nonexistent parent, depth-2 violation, self-parent, or demoting a parent that has children (detail: `{section_key?, parent_key}`).
- **422 token-preservation set** (SLICE 1, authored: `REQUIRED_TOKENS`/`validateSectionBody` are DERIVED exports of the generated library module (§1.0.8) and `ALLOWED_BODY_TOKENS` of the catalog module (§1.0.3) — each derived in its own source module; both section writers enforce them before any write (§1.2.7); the negatives are §A step 8i): `token_syntax` (detail `{message}`) · `unknown_token` (detail `{tokens:[…]}`) · `required_token_missing` (detail `{section_key, missing:[…]}`).
- **422** (Slice-2 activation set, named now so Slice 1 doesn't collide): `schedule_unbalanced` · `zero_net_owed` · `date_row_missing_due_date` · `required_fields_missing`.
- **423 `edit_locked`** — any content/section/money write at `signing`+. The pinned rule is **423 for every edit-lock rejection**, fields and money alike; `packet/data-flow.md` reads 423-uniform and agrees.
- **410 `mint_window_closed`** — `/api/google` (`auth` OR `callback`) while `GOOGLE_REFRESH_TOKEN` is already set in the serving scope (the self-closing mint window, §1.4.g; detail `{message}` — operator-facing, never UI-bound) · **410 `auth_link_invalid`** — a setup/reset token that matches no row, was already redeemed, or was superseded by a re-issue · **410 `auth_link_expired`** — a token found but past its `*_expires_at`. **ONE pair for BOTH flows**: the redeeming page knows which flow it is and supplies the copy, so the code does not carry it. Producers: `redeem-setup`, `redeem-password-reset`.
- **500 `internal`** — `{ error: "internal" }`, NO detail (never leak a DB/upstream message to a client). The table's ONLY 5xx row; every per-handler top-level catch serializes exactly this.
- **Table notes (pinned):** re-cancel of an already-`cancelled` job is an **idempotent success**, never an error — no code exists for it by design (Phase 1.3's `cancel` + its verify assert exactly that). `agree` outside `{negotiating, agreed}` maps to **`423 edit_locked` at `signing`+** (the job is write-frozen) and **`400 invalid_input` at `draft`** (Phase 1.2 §1.2.6 implements exactly this). **`request-password-reset` NEVER errors on a miss** — it returns `200 {ok:true}` for a matching address, a non-matching address, a throttled re-request, and a failed send alike (the account-enumeration posture, design pass v8.4.2 N8). **`409 email_in_use` is REUSED** by `complete-setup` and `update-account` when the chosen address belongs to another client — no new code.

**Status-transition owner table (8 states, 9 transitions — ONE owner each; nothing else ever writes `jobs.status`):**

| # | transition | sole owner |
|---|---|---|
| 1 | (mint) → `draft` | `jobs create` |
| 2 | `draft` → `negotiating` | `open-to-client` |
| 3 | `negotiating` → `agreed` | `agree` (both parties' agrees postdate the last content change + zero pending flags) |
| 4 | `agreed` → `negotiating` | ANY content write — `update-fields`, section add/update/delete, `review-change` reject, `update` (money), `upsert-payment`/`delete-payment` (E1) — the revert |
| 5 | `agreed` → `signing` | `activate-signing` (Slice 2) |
| 6 | `signing` → `signed` | `approve-signature` (Slice 2 — the admin verification step applies the contractor signature, runs the signed render, and flips) |
| 7 | `signed` → `active` | first `paid` (Slice 3 guarded mark-paid) |
| 8 | `active` → `complete` | final `paid` (Slice 3; all-paid-wins: a one-row schedule goes `signed` → `complete` direct) |
| 9 | any-except-`complete` → `cancelled` | `cancel` |

**Transaction story (closes gap 1.3) [decide-and-flag, ratified 2026-07-28]:** single-system compound writes go through **Postgres functions called via RPC** — atomic by construction, SIX in the one Slice-1 migration: `create_job_with_seed` (job row + 23 catalog field seeds + 24 section seeds + `job_created` event), `update_fields_tx` (N field rows + N events + the revert in one unit), `section_write_tx` (section add/update/delete: intent-param placement, tier re-space, cascade delete, depth guard, event + revert), `review_reject_tx` (the reject: restore-from-run + flag flip + event + revert), `update_money_tx` (money write + `money_changed` + revert — the money write lives in the RPC rather than a hand-rolled row-update, for consistency with this very principle), `cancel_job_tx` (bulk-void + event + status). The cross-system **`create-client` cannot be a transaction** (Supabase Auth → `clients` row → Stripe): its ORDER is pinned as auth-user → clients-row → Stripe-customer, with **full compensation on failure** (a step-2 failure deletes the auth user; a step-3 failure deletes the clients row AND the auth user) so the unique email is never orphan-locked and a retry is always clean; the exact code + the residual-orphan probe are Phase 1.1's spec.

**Session-digest mechanism (gap 1.5 policy is settled; the AUTHORED mechanism is Phase 1.4.e — this paragraph mirrors it):** change-review notifications send ONCE per editing session per party per job. Session close = explicit exit (the `end-session` beacon on `/api/auth`) OR frontend inactivity timeout (auto-logout + the same beacon); the daily cron sweep is the belt-and-braces for sessions that died beaconless, idle-gated so it never mid-session-fires. Tracking = `jobs.admin_last_notified_at` / `jobs.client_last_notified_at` (this migration); the sweep stamps to the newest COVERED event, send-then-stamp (at-least-once). **The digest covers the closer's digest-worthy ACTIONS** — `DIGEST_EVENTS` in `events.ts` (the nine content changes + `field_reviewed` + `section_reviewed` + `agreed`, with `status_changed` query-only for the reopened notice) — so a pure-approval session digests and the done-declaration reaches the other party; sweep/beacon scope is `status IN ('negotiating','agreed')` (draft = the invite's job; signing+ frozen; cancelled = decision 13's silence; complete inert; agreed no-ops because the flip stamps both columns). **E9 pins (Sean 2026-07-28; v8.4.1 restatement flagged):** the **no-digest-worthy-action → NO-email invariant is load-bearing UX** — a party who did nothing generates NO digest, and there is never a daily email for its own sake; during dev the mechanism is **beacon-only** (Vercel crons are production-only and prod is the frozen keep-alive deploy) with the sweep endpoint **directly testable** by driving `/api/health` by hand against the preview; at go-live the sweep **rides the EXISTING daily keep-alive cron** — no new infra, no `main` touch during dev.

**Client-onboarding mechanism (design pass v8.4.2 — this paragraph mirrors Phase 1.1 + §1.4.h):** onboarding is a **setup LINK**, never a credential. `create-client` creates the GoTrue user with a **discarded random password** (32 CSPRNG bytes, never revealed/stored/logged), mints a **12-day application-owned setup token** stored as a `sha256` hex digest in `clients.setup_token_hash`, mails `client_setup` through our own transport, and returns the URL ONCE. Redemption (`redeem-setup`, unauthenticated) verifies the hash, checks the **surname** (5 attempts then burn + an admin alert), **CAS-burns the token BEFORE calling `generateLink`** (single-use must be unbreakable; a `generateLink` failure after a burn has a one-click recovery, a double-redemption does not), and returns the seconds-lived `action_link` (+ its `hashed_token` for the non-browser exchange). `complete-setup` (setup-gate-EXEMPT) takes email-of-record + password + profile + `ein` in ONE idempotent submit and clears `app_metadata.setup_required`. **Self-service reset** rides the identical pattern at 7 days, unauthenticated, enumeration-silent, throttled 15 minutes off `reset_token_expires_at − TTL`, client rows only (the admin recovers via the Supabase dashboard he owns). The **8/12-day cadence** lives in `onboarding.ts`, rides the EXISTING daily `/api/health` cron, triggers on `setup_completed_at IS NULL` — **never on email opens, which fail in both directions** — and never doubles a send (per-step stamp columns; re-issue NULLs them; completion removes the row from the query). A **Resend `email.bounced` webhook** (`api/webhook.ts`, manual svix HMAC, `svix_id` unique-index idempotency) stamps `clients.email_bounce_at` and lights the console immediately. **No new event types** — onboarding state is columns on `clients`, and onboarding communication is `email_log`.

**Helper contracts (semantic pins — full TS signatures + file contents are each phase's spec):** `requireAdmin` = `requireUser` + role gate; `requireClient` = `requireUser` + `auth_user_id → clients` resolution + the `setup_required` gate; `mintAuthToken()` / `hashAuthToken(t)` / `normaliseSurname(s)` / `surnameMatches(name, submitted)` in `auth-tokens.ts` (ONE definition, imported by `auth.ts` + `onboarding.ts`); `ensureStripeCustomer(supa, client)` in `api/jobs.ts` (idempotent, CAS write-back, never fails the flip); `requireJobAccess(job_id)` = admin-any / client-own-non-draft with 404 existence-hiding; `mintId(prefix)` = Crockford alphabet `0123456789abcdefghjkmnpqrstvwxyz`, body length 14, CSPRNG, `<prefix>_<body>`, unique-violation retry (bounded); `CONTENT_CHANGE` + `appendEvent` + `lastContentChangeAt` in `events.ts` (ONE definition, imported everywhere); catalog write-auth in `contract-fields.ts` used by BOTH `update-fields` and the seeder; `sendEmail` in `email.ts` always BCCs `sean@august.style` and logs `email_log`.

## Slice 1 — the detailed phases (the executable spine)

> Each phase stands at Slice-0 density: exact file contents, exact commands with landmine-25 discipline, per-phase Verification, rollback notes — all built against the skeleton above. Ground truth for every phase, in this order: **this document** (the canonical error table, the 9-transition owner table, the transaction story, the helper contracts) · `packet/data-flow.md` line-for-line (the seam CD builds against) · `packet/contract-fields.catalog.md` (the 29 keys) · `supabase/migrations/20260722061452_v8_initial_schema.sql` (columns are truth) · the shipped `api/_lib/supa.ts` / `api/auth.ts` / `vercel.json`.

### Phase 1.0 — `api/_lib` foundation (shared helpers; COMPLETE file contents)

Everything Slices 1–3 lean on lives in this phase: the auth/tenancy gates, runtime id minting, the 29-field catalog (19 + the 9 terms rows + `client_ein`), the event vocabulary, the two computed money blocks, the Resend transport, the auth-token helpers, the nine Slice-1 email templates, and the 24-row nested-section prefab library. Every file below is written out COMPLETE — the builder creates each file with exactly these contents (no paraphrase, no "similar to"), commits per file, and runs § 1.0.10 Verification before moving to Phase 1.1.

**Boundary — what this phase does NOT touch:** `vercel.json` (Phase 1.4 owns the rewrite), the Slice-1 migration (the SQL transaction functions land with their owner phases: `create_job_with_seed`/`update_fields_tx` in 1.2, `cancel_job_tx` in 1.3, session-digest columns in 1.4), `api/auth.ts` (Phase 1.1), `api/jobs.ts` (1.2/1.3), `api/email.ts` + the worker (1.4), `api/google.ts`'s self-closing mint window (Phase 1.4.g — no `requireAdmin` involved: browser navigations cannot carry a Bearer header). Nothing in this phase writes `jobs.status` — the transition owner table stays intact by construction (these modules are gates, pure functions, and a transport).

**Standing rules every file below obeys:**
- **ESM truth (landmine 7 / Slice-0 Deviation #1):** every relative `api/**` import carries an explicit `.js` extension. The as-built `tsconfig.json` (`moduleResolution: "bundler"`) resolves `./x.js` to `./x.ts` — proven by the shipped `api/auth.ts`; no tsconfig change is needed or made.
- **Error codes ONLY from the canonical table** (§ Slice 1 skeleton). Gate helpers return `GateFail` results that handlers serialize verbatim as `{ error: "<code>", ...detail }`. Infrastructure failures (a DB read erroring) THROW — the per-handler top-level catch owns the 5xx envelope, serializing the table's `500 internal` (`{ error: "internal" }`, no detail).
- **Money is integer cents** everywhere; no floats, no rounding.
- **Zero new npm dependencies.** `fetch` is global on Node 24 (Vercel runtime) and Node ≥18 locally; ids use `node:crypto`. `package.json`/`package-lock.json` are untouched this phase.
- **No credential ever appears in an email** — enforced at the type level (no template accepts a password-shaped parameter) and re-checked by a Verification grep.
- Landmine 25: every Verification command in this phase is self-contained — none consumes or writes a cross-tool-call value, none reads `.env.reference`, and no live command carries a bare `<ANGLE_BRACKET>` placeholder.

**Files this phase creates/extends (all under `api/_lib/` except the generator + one ignore line):**

| file | status | commit message |
|---|---|---|
| `api/_lib/supa.ts` | EXTENDED (full replacement below) | `feat(slice1): supa.ts gates — requireAdmin/requireClient/requireJobAccess, canonical GateFail, 404 existence-hiding [phase 1.0]` |
| `api/_lib/ids.ts` | NEW | `feat(slice1): ids.ts — runtime mkid port (Crockford 32, 14-char body, CSPRNG) + mintSectionKey (custom_ + 8) + bounded pk-collision retry [phase 1.0]` |
| `api/_lib/contract-fields.ts` | NEW | `feat(slice1): contract-fields.ts — the 28-field catalog (incl. 9 terms rows w/ defaults), writeAuth, projection-skipping seedRows, §2g ALLOWED_BODY_TOKENS [phase 1.0]` |
| `api/_lib/events.ts` | NEW | `feat(slice1): events.ts — event vocabulary, CONTENT_CHANGE set, appendEvent, lastContentChangeAt [phase 1.0]` |
| `api/_lib/money.ts` | NEW | `feat(slice1): money.ts — computeMoney + computeScheduleSummary, exact data-flow shapes [phase 1.0]` |
| `api/_lib/email.ts` | NEW | `feat(slice1): email.ts — Resend REST transport, standing BCC, email_log on every send [phase 1.0]` |
| `api/_lib/emails/invite.ts` | NEW | `feat(slice1): invite email template — plain login link, credential-free by construction [phase 1.0]` |
| `api/_lib/emails/change-review.ts` | NEW | `feat(slice1): change-review digest template — variable-length session change list [phase 1.0]` |
| `api/_lib/emails/contract-agreed.ts` | NEW | `feat(slice1): contract-agreed template — both-parties-agreed notice to admin [phase 1.0]` |
| `api/_lib/emails/contract-agreed-client.ts` | NEW | `feat(slice1): contract-agreed-client template — agreement-complete confirmation to the client [phase 1.0]` |
| `api/_lib/auth-tokens.ts` | NEW | `feat(slice1): auth-tokens.ts — setup/reset token mint + sha256 hash + surname matching + TTL constants [phase 1.0]` |
| `api/_lib/emails/client-setup.ts` | NEW | `feat(slice1): client-setup template — the 12-day setup link, credential-free by construction [phase 1.0]` |
| `api/_lib/emails/client-setup-reminder.ts` | NEW | `feat(slice1): client-setup-reminder template — the day-8 firmer re-send [phase 1.0]` |
| `api/_lib/emails/setup-complete.ts` | NEW | `feat(slice1): setup-complete template — the welcome + address-of-record proof [phase 1.0]` |
| `api/_lib/emails/password-reset.ts` | NEW | `feat(slice1): password-reset template — the 7-day self-service reset link [phase 1.0]` |
| `api/_lib/emails/client-setup-alert.ts` | NEW | `feat(slice1): client-setup-alert template — admin notice: expired / bounced / identity-check burned [phase 1.0]` |
| `scripts/gen-sections-library.mjs` | NEW | `feat(slice1): section-library generator — §4 addendum → TS module, byte-identical, --check mode, §2g REQUIRED_TOKENS + validateSectionBody [phase 1.0]` |
| `api/_lib/contract-sections-library.ts` | NEW (**GENERATED — never hand-typed**) | `feat(slice1): contract-sections-library.ts — GENERATED from ADDENDUM_TEMPLATES §4 (24 entries, 2-tier parent_key tree) + §2g REQUIRED_TOKENS/validateSectionBody [phase 1.0]` |
| `.vercelignore` | one line appended (`scripts`) | `chore(slice1): keep scripts/ off the public static root (landmine 24) [phase 1.0]` |

`_`-prefixed files/dirs in `api/` are excluded from the Vercel function count (landmine 6) — this phase adds **zero** function files; the count stays at 4 (`auth`, `health`, `google`, + `_lib` excluded) until Phase 1.2 adds `jobs`.

---

#### 1.0.1 `api/_lib/supa.ts` — EXTENDED (full replacement contents)

The shipped Slice-0 base (`serviceClient` + `requireUser`) is preserved byte-compatible (same signatures, same behavior — `api/auth.ts` `me` and `api/health.ts` keep working untouched). Additions: the seam's shared literal types, `requireAdmin`, `requireClient`, `requireJobAccess`, and the `GateFail` result shape.

Design points the code encodes (each traces to the skeleton / passes):
- **`setup_required` gate**: while the JWT claim `app_metadata.setup_required` is true, every gated action 403s `setup_required`. The two exemptions are structural, not flag-checked here: `me` and `complete-setup` compose the shipped `requireUser` directly (Phase 1.1 — `complete-setup` is the action that CLEARS the gate, so it cannot be behind it, and `me` is the shell's identity read). The gate reads the **claim** — after `complete-setup` the client must `refreshSession()` (seam rule, `data-flow.md`), so a stale token keeps 403ing by design. `requireAdmin` enforces the same gate uniformly (admin accounts never carry the claim in practice; enforcing it keeps the rule literal). **RENAMED from `must_change_password` by design pass v8.4.2** — the gate now means "this account's setup is not complete," and redefining the old name in place would leave a builder implementing a password-change screen for a client who has never had a password. The rename is safe because the claim has ZERO production data behind it: Slice 0 shipped only the READ, `create-client` is unbuilt, and an absent claim fails the `=== true` test.
- **Client identity = the `clients` row, not the role claim.** `requireClient` resolves `auth_user_id → clients`; a valid JWT with no `clients` row returns **401 `unauthorized`** (not a valid client identity — this also covers an admin calling a client-only action without inventing a new code).
- **`requireJobAccess` existence-hiding**: for a client caller, nonexistent row, OTHER-TENANT row, and `draft` job all collapse into the **same 404 `not_found`** — a 403 would confirm the row exists. Admin gets any job; a plain miss is 404.
- **Seam-shaped job reads**: `JOB_COLUMNS` selects exactly the columns `jobs.get` serializes — **`work_end` is deliberately absent** (the orphan column stays unwritten and never crosses the seam; `data-flow.md`'s `job` object has no `work_end` key). Handlers can embed the returned row directly without a strip step.
- Helpers never write any table; unexpected DB errors throw (handler catch owns 5xx).

```ts
import { createClient } from '@supabase/supabase-js';

// ————————————————————————————————————————————————————————————————————————————
// Slice-0 base (serviceClient + requireUser) unchanged below; Slice-1 adds the
// gate helpers + shared seam types. Error codes come ONLY from the canonical
// table in the IMPLEMENT's Slice-1 skeleton. Handlers serialize a GateFail as:
//   res.status(g.status).json({ error: g.error, ...(g.detail ?? {}) })
// Unexpected infrastructure failures THROW — the handler's top-level catch owns
// the 5xx envelope. Nothing in this module writes jobs.status (owner table).
// ————————————————————————————————————————————————————————————————————————————

export type Req = { headers: Record<string, string | string[] | undefined> };

export type Role = 'admin' | 'client';
export type JobStatus =
  | 'draft' | 'negotiating' | 'agreed' | 'signing'
  | 'signed' | 'active' | 'complete' | 'cancelled';

export interface AuthedUser {
  userId: string;
  role: Role;
  setupRequired: boolean;
}

export interface ClientRow {
  id: string;                       // cus_…
  auth_user_id: string;
  name: string;
  business: string | null;
  title: string | null;
  email: string;                    // THE client email — login, notifications, inbound-mail
                                    // association, Stripe receipt; the contract prints it via
                                    // the client_email PROJECTION (never a contract_fields row).
  phone: string | null;
  address: {
    line1?: string; city?: string; state?: string;
    postal_code?: string; country?: string;
  } | null;
  stripe_customer_id: string | null;
  ein: string | null;
  setup_token_hash: string | null;
  setup_token_expires_at: string | null;
  setup_attempts: number | null;
  setup_reminder_sent_at: string | null;
  setup_expiry_notified_at: string | null;
  setup_completed_at: string | null;
  reset_token_hash: string | null;
  reset_token_expires_at: string | null;
  email_bounce_at: string | null;
  created_at: string;
  updated_at: string;
}

// Seam-shaped job row: EXACTLY the columns jobs.get serializes (data-flow.md).
// jobs.work_end is deliberately excluded — the orphan column stays unwritten
// (Sean's option (a)) and never crosses the seam.
export interface JobRow {
  id: string;                       // job_…
  client_id: string;                // cus_…
  title: string;
  status: JobStatus;
  total_cents: number;
  discount_cents: number;
  work_start: string | null;
  legal_jurisdiction: string | null;
  contractor_legal_name: string;
  created_at: string;
  updated_at: string;
}
export const JOB_COLUMNS =
  'id, client_id, title, status, total_cents, discount_cents, ' +
  'work_start, legal_jurisdiction, contractor_legal_name, created_at, updated_at';

export interface GateFail {
  ok: false;
  status: 400 | 401 | 403 | 404;
  error: 'unauthorized' | 'admin_only' | 'setup_required'
       | 'not_found' | 'invalid_input';
  detail?: Record<string, unknown>;
}
function fail(
  status: GateFail['status'],
  error: GateFail['error'],
  detail?: Record<string, unknown>
): GateFail {
  return detail ? { ok: false, status, error, detail } : { ok: false, status, error };
}

export function serviceClient() {
  return createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, {
    auth: { autoRefreshToken: false, persistSession: false }
  });
}

// Verifies the caller's Supabase JWT; returns { userId, role, setupRequired } or null.
export async function requireUser(req: Req): Promise<AuthedUser | null> {
  const h = req.headers['authorization'];
  const token = (Array.isArray(h) ? h[0] : h)?.replace(/^Bearer\s+/i, '');
  if (!token) return null;
  const { data, error } = await serviceClient().auth.getClaims(token);
  if (error || !data) return null;
  const claims: any = data.claims;
  return {
    userId: claims.sub as string,
    role: (claims.app_metadata?.role ?? 'client') as Role,
    setupRequired: claims.app_metadata?.setup_required === true
  };
}

// admin gate = requireUser + the blanket setup_required PRE-GATE + role.
// ORDERING IS PINNED (see Phase 1.1's gate-ordering pin): the flag check
// fires BEFORE the role check — a flagged client calling an admin action gets
// 403 setup_required, not admin_only (the more actionable signal; the
// canonical table's "anything except me/complete-setup" read literally). Only
// me/complete-setup are exempt, and neither routes through here.
export type AdminGate = { ok: true; user: AuthedUser } | GateFail;
export async function requireAdmin(req: Req): Promise<AdminGate> {
  const user = await requireUser(req);
  if (!user) return fail(401, 'unauthorized');
  if (user.setupRequired) return fail(403, 'setup_required');
  if (user.role !== 'admin') return fail(403, 'admin_only');
  return { ok: true, user };
}

async function clientRowFor(userId: string): Promise<ClientRow | null> {
  const { data, error } = await serviceClient()
    .from('clients').select('*').eq('auth_user_id', userId).maybeSingle();
  if (error) throw new Error(`clients lookup failed: ${error.message}`);
  return (data as ClientRow) ?? null;
}

// client gate = requireUser + auth_user_id → clients resolution + the
// setup_required 403, always enforced (the flag-exempt actions —
// me/complete-setup — compose requireUser directly and never come here;
// complete-setup is the action that CLEARS the gate, so it cannot sit behind
// it). Slice-1 caller: jobs.ts `list`'s client branch (§1.2.3b).
// A valid JWT with no clients row is NOT a client identity → 401 (this also
// covers an admin calling a client-only action, without inventing a new code).
export type ClientGate = { ok: true; user: AuthedUser; client: ClientRow } | GateFail;
export async function requireClient(req: Req): Promise<ClientGate> {
  const user = await requireUser(req);
  if (!user) return fail(401, 'unauthorized');
  if (user.setupRequired) return fail(403, 'setup_required');
  const client = await clientRowFor(user.userId);
  if (!client) return fail(401, 'unauthorized');
  return { ok: true, user, client };
}

// job access: admin = any job; client = own job AND status != 'draft'.
// EXISTENCE-HIDING (canonical rule): nonexistent, other-tenant, and draft-to-a-
// client all return the SAME 404 not_found — a 403 would confirm the row exists.
export type JobAccess =
  | { ok: true; job: JobRow; viewer: { role: Role; client_id: string | null }; user: AuthedUser }
  | GateFail;
export async function requireJobAccess(req: Req, job_id: unknown): Promise<JobAccess> {
  if (typeof job_id !== 'string' || job_id.length === 0) {
    return fail(400, 'invalid_input', { message: 'job_id required' });
  }
  const user = await requireUser(req);
  if (!user) return fail(401, 'unauthorized');
  if (user.setupRequired) return fail(403, 'setup_required');

  const { data, error } = await serviceClient()
    .from('jobs').select(JOB_COLUMNS).eq('id', job_id).maybeSingle();
  if (error) throw new Error(`jobs lookup failed: ${error.message}`);
  const job = (data as unknown as JobRow) ?? null;

  if (user.role === 'admin') {
    if (!job) return fail(404, 'not_found');
    return { ok: true, job, viewer: { role: 'admin', client_id: null }, user };
  }

  const client = await clientRowFor(user.userId);
  if (!client) return fail(401, 'unauthorized');
  if (!job || job.client_id !== client.id || job.status === 'draft') {
    return fail(404, 'not_found');
  }
  return { ok: true, job, viewer: { role: 'client', client_id: client.id }, user };
}
```

---

#### 1.0.2 `api/_lib/ids.ts` — NEW (the mkid TS port + bounded retry)

`mkid` is a planning-time CLI on Sean's machine (landmine 17); this module is the runtime port. Pinned algorithm (skeleton helper contract): Crockford-style lowercase alphabet `0123456789abcdefghjkmnpqrstvwxyz` (32 chars — no `i l o u`), body length 14, CSPRNG via `node:crypto`, format `<prefix>_<body>`, prefixes `cus | job | pay`. The module also owns **`mintSectionKey()`** — `custom_` + an 8-char body from the same alphabet/CSPRNG (§1.2.7's key-format pin lives with the alphabet so they can never drift). The mod-32 map is **unbiased by construction** — 32 divides 256, so `byte % 32` is uniform; no rejection sampling needed. Id space = 32^14 ≈ 1.2 × 10^21 — a PK collision is cosmically unlikely, so the retry helper exists as a correctness backstop, not an expected path.

Collision retry is **caller-side and bounded** (each insert path owns its loop — Phase 1.1's `create-client`, §1.2.7's `add-section`, §1.3's `upsert-payment` — because each also owns its compensation and 4xx mapping); the shared piece is the **`isPkCollision` predicate**: true only for a Postgres `23505` whose constraint is the `_pkey` / the `(id)` key. Any other `23505` — e.g. `clients_email_key` on a duplicate client email — must never be retried, because a fresh id can never fix it and the caller owns its 4xx mapping (Phase 1.1's `create-client` maps duplicate email to the canonical `409 email_in_use`). (A generic `insertWithMintedId` wrapper was deliberately NOT kept: hiding the loop would also hide the compensation step create-client must run between exhaustion and its 500.)

```ts
import { randomBytes } from 'node:crypto';

// Runtime port of the mkid CLI (locked decision 11 / landmine 17): a Vercel
// function cannot shell out to a laptop script. Same alphabet, same shape.
export const ID_ALPHABET = '0123456789abcdefghjkmnpqrstvwxyz'; // Crockford-style, 32 chars, no i/l/o/u
export const ID_BODY_LENGTH = 14;
export type IdPrefix = 'cus' | 'job' | 'pay';

// 32 divides 256, so byte % 32 is exactly uniform — no modulo bias, no rejection loop.
export function mintId(prefix: IdPrefix): string {
  const bytes = randomBytes(ID_BODY_LENGTH);
  let body = '';
  for (let i = 0; i < ID_BODY_LENGTH; i++) body += ID_ALPHABET[bytes[i] % 32];
  return `${prefix}_${body}`;
}

// Party-added contract sections get their key from HERE, not from mintId: the
// IdPrefix union is cus/job/pay with a fixed 14-char body, and section keys are
// per-job (the (job_id, section_key) PK) — 8 chars of the same alphabet is ample
// (32^8 ≈ 1.1 × 10^12) and keeps DOM/data attributes and event payloads readable.
// §1.2.7 owns the format decision; the 'custom_' prefix is disjoint from every
// library key by construction, so a party-added key can never shadow a library
// section. Collision handling is the caller's bounded 23505 re-mint (§1.2.7).
export const SECTION_KEY_BODY_LENGTH = 8;
export function mintSectionKey(): string {
  const bytes = randomBytes(SECTION_KEY_BODY_LENGTH);
  let body = '';
  for (let i = 0; i < SECTION_KEY_BODY_LENGTH; i++) body += ID_ALPHABET[bytes[i] % 32];
  return `custom_${body}`;
}

export interface PgError {
  code?: string;
  message?: string;
  details?: string;
  hint?: string;
}

// True only for a unique violation on the PRIMARY KEY (the minted id) — the
// caller-side retry loops (create-client, add-section, upsert-payment) gate on
// this so a clients_email_key-class 23505 is never retried.
// PostgREST passes the Postgres error through: code '23505', message
// `duplicate key value violates unique constraint "<table>_pkey"`,
// details `Key (id)=(…) already exists.` — [needs-verify: confirm the exact
// passthrough text on the first live insert test; the code check alone is the
// hard gate, the text check narrows it to the PK].
export function isPkCollision(error: PgError | null | undefined): boolean {
  if (!error || error.code !== '23505') return false;
  const text = `${error.message ?? ''} ${error.details ?? ''}`;
  return text.includes('_pkey') || text.includes('(id)');
}
```

---

#### 1.0.3 `api/_lib/contract-fields.ts` — NEW (the 29-entry catalog + writeAuth + seedRows)

Mirrors `packet/contract-fields.catalog.md` EXACTLY — same order values, same `field_key`s, same label/type/class/edit/req columns (**29 entries** = the original 19 + the 9 terms rows at orders 230–310 + `client_ein` at order 105 (design pass v8.4.2); still 5 projections: `client_email`, `project_title`, `subtotal`, `discount`, `total_due`). This module is the **single write-authorization authority**: `update-fields` (Phase 1.2) authorizes every key through `writeAuth`, and the job-creation seeder builds its rows through `seedRows` — both read the same array, so the guard and the seeder cannot drift.

- `writeAuth(field_key, role)` maps straight onto the canonical table: unknown key → `400 invalid_input` (detail `{message}`), any projection key from anyone → `400 projection_field` (detail `{field_key}`), an admin-only key from a client → `403 forbidden_field` (detail `{field_key}`).
- **Type validation note:** the catalog gains the `number` type. `number`-typed values are decimal strings (`"7"`, `"30"`); `money`-typed terms values are integer-cent strings (`"15000"`). Phase 1.2's `update-fields` validates the value shape alongside `writeAuth` (a non-numeric string on a number/money key → `400 invalid_input`); rendering (`format_count_legal` legal spell-outs, currency) is Slice-2 territory.
- `seedRows(job_id, client)` returns plain row objects for the `contract_fields` insert (Phase 1.2 passes them into the `create_job_with_seed` RPC as jsonb): one row per **stored + identity** entry (**24 rows**), identity values snapshotted from the `clients` row (`client_address_postal` ← `address.postal_code`), stored entries seeded `value: entry.default ?? null` — **the 9 terms rows seed WITH their legacy-verbatim starters** (GOALS #6: negotiable starter defaults, never hardcoded policy) — and **NO row for any projection entry** (the seeder-skips-projections invariant). `updated_by`/`pending_review_by` are omitted → NULL (a freshly-seeded field is settled for both parties).
- `contractor_legal_name` is identity-class but seeds from the JOB, not the client. **ONE home:** the seeder emits its row with `value: null` and `create_job_with_seed` fills it from the just-inserted job row's `contractor_legal_name` INSIDE the transaction (§1.2.0) — the schema default is the single source; no TS constant duplicates it.

```ts
import type { ClientRow } from './supa.js';

// ————————————————————————————————————————————————————————————————————————————
// The 29-field contract catalog — MIRRORS packet/contract-fields.catalog.md
// EXACTLY (order / field_key / label / type / class / edit / req / default).
// That file is authoritative; any change lands THERE first, then here, then the
// frontend mirror. Slice-2 template placeholders are {{field_key}} drawn from
// this list. class: 'stored' = a normal contract_fields row · 'identity' = a
// row SEEDED from the clients row at job creation (per-job legal snapshot) ·
// 'projection' = read-only, NO row seeded — rendered from jobs/clients at read.
// req = required to reach signing — validated at Slice-2 activate-signing ONLY.
// default = the seed starter (terms rows only — legacy contract values
// VERBATIM; 'number' defaults are decimal strings, 'money' defaults
// are integer-cent strings). GOALS #6: starters, never hardcoded policy.
// client_ein (order 105, identity, optional) is the counterparty's tax id: the
// reusable value lives on clients.ein (the client sets it at setup) and the
// per-job row is the legal snapshot, like every other identity attribute.
// {{client_ein}} therefore becomes a legal body token for free (ALLOWED_BODY_TOKENS
// is derived from this array); no library body uses it, so REQUIRED_TOKENS is
// unaffected and the generator is untouched. Whether the Slice-2 contract FRAME
// prints it is a Slice-2 template decision, not a Slice-1 one.
// ————————————————————————————————————————————————————————————————————————————

export type FieldClass = 'stored' | 'identity' | 'projection';
export type FieldEdit = 'either-party' | 'admin-only' | 'read-only';
export type FieldType = 'text' | 'email' | 'tel' | 'textarea' | 'date' | 'money' | 'number';

export interface CatalogEntry {
  order: number;
  field_key: string;
  label: string;
  type: FieldType;
  class: FieldClass;
  edit: FieldEdit;
  req: boolean;
  default?: string;   // seed starter — present on the 9 terms rows only
}

export const CONTRACT_FIELD_CATALOG: readonly CatalogEntry[] = [
  { order: 10,  field_key: 'client_name',            label: 'Client full / legal name',                type: 'text',     class: 'identity',   edit: 'either-party', req: true  },
  { order: 20,  field_key: 'client_business',        label: 'Client business name',                    type: 'text',     class: 'identity',   edit: 'either-party', req: false },
  { order: 30,  field_key: 'client_title',           label: 'Client title / role',                     type: 'text',     class: 'identity',   edit: 'either-party', req: false },
  { order: 40,  field_key: 'client_email',           label: 'Client email (as printed on contract)',   type: 'email',    class: 'projection', edit: 'read-only',    req: true  },
  { order: 50,  field_key: 'client_phone',           label: 'Client phone',                            type: 'tel',      class: 'identity',   edit: 'either-party', req: false },
  { order: 60,  field_key: 'client_address_line1',   label: 'Street address',                          type: 'text',     class: 'identity',   edit: 'either-party', req: false },
  { order: 70,  field_key: 'client_address_city',    label: 'City',                                    type: 'text',     class: 'identity',   edit: 'either-party', req: false },
  { order: 80,  field_key: 'client_address_state',   label: 'State / region',                          type: 'text',     class: 'identity',   edit: 'either-party', req: false },
  { order: 90,  field_key: 'client_address_postal',  label: 'Postal code',                             type: 'text',     class: 'identity',   edit: 'either-party', req: false },
  { order: 100, field_key: 'client_address_country', label: 'Country',                                 type: 'text',     class: 'identity',   edit: 'either-party', req: false },
  { order: 105, field_key: 'client_ein',             label: 'Client EIN / tax id',                     type: 'text',     class: 'identity',   edit: 'either-party', req: false },
  { order: 110, field_key: 'contractor_legal_name',  label: 'Contractor legal name',                   type: 'text',     class: 'identity',   edit: 'admin-only',   req: true  },
  { order: 120, field_key: 'project_title',          label: 'Project name',                            type: 'text',     class: 'projection', edit: 'read-only',    req: true  },
  { order: 130, field_key: 'project_scope',          label: 'Scope of work (client-readable)',         type: 'textarea', class: 'stored',     edit: 'either-party', req: true  },
  { order: 140, field_key: 'deliverables',           label: 'Deliverables',                            type: 'textarea', class: 'stored',     edit: 'either-party', req: true  },
  { order: 160, field_key: 'work_start',             label: 'Work start date',                         type: 'date',     class: 'stored',     edit: 'either-party', req: true  },
  { order: 180, field_key: 'legal_jurisdiction',     label: 'Governing-law jurisdiction',              type: 'text',     class: 'stored',     edit: 'either-party', req: true  },
  { order: 200, field_key: 'subtotal',               label: 'Subtotal (gross)',                        type: 'money',    class: 'projection', edit: 'read-only',    req: false },
  { order: 210, field_key: 'discount',               label: 'Discount',                                type: 'money',    class: 'projection', edit: 'read-only',    req: false },
  { order: 220, field_key: 'total_due',              label: 'Total due (net owed)',                    type: 'money',    class: 'projection', edit: 'read-only',    req: false },
  // ——— The terms group (legacy contract values verbatim as starters) ———
  { order: 230, field_key: 'net_payment_days',         label: 'Net payment window (days)',             type: 'number',   class: 'stored',     edit: 'either-party', req: true, default: '7'     },
  { order: 240, field_key: 'late_fee',                 label: 'Late fee, per repeat window',           type: 'money',    class: 'stored',     edit: 'either-party', req: true, default: '15000' },
  { order: 250, field_key: 'revision_day_rate',        label: 'Revision day rate',                     type: 'money',    class: 'stored',     edit: 'either-party', req: true, default: '43500' },
  { order: 260, field_key: 'revision_hourly_rate',     label: 'Revision hourly rate',                  type: 'money',    class: 'stored',     edit: 'either-party', req: true, default: '8800'  },
  { order: 270, field_key: 'revision_hours_threshold', label: 'Hourly-rate threshold (hours)',         type: 'number',   class: 'stored',     edit: 'either-party', req: true, default: '3'     },
  { order: 280, field_key: 'exclusivity_months',       label: 'Exclusivity period (months)', type: 'number', class: 'stored',     edit: 'either-party', req: true, default: '3'     },
  { order: 290, field_key: 'termination_notice_days',  label: 'Termination notice (days)',             type: 'number',   class: 'stored',     edit: 'either-party', req: true, default: '7'     },
  { order: 300, field_key: 'adjustment_window_days',   label: 'Free-adjustment window (days)',         type: 'number',   class: 'stored',     edit: 'either-party', req: true, default: '30'    },  // E5: Sean 2026-07-28, no legacy source
  { order: 310, field_key: 'revision_window_hours',    label: 'Revision session window (hours)',       type: 'number',   class: 'stored',     edit: 'either-party', req: true, default: '24'    }   // D-4: maximalist reversal of the old exclusion
];

const BY_KEY: ReadonlyMap<string, CatalogEntry> =
  new Map(CONTRACT_FIELD_CATALOG.map((e) => [e.field_key, e]));

export function catalogEntry(field_key: string): CatalogEntry | undefined {
  return BY_KEY.get(field_key);
}

// Catalog display order for envelope sorting (jobs.get serves fields catalog-ordered).
export function catalogOrder(field_key: string): number {
  return BY_KEY.get(field_key)?.order ?? Number.POSITIVE_INFINITY;
}

// The single catalog-driven write-authorization helper — used by
// update-fields for EVERY key it writes. Maps
// straight onto the canonical error table; handlers serialize verbatim.
export type WriteAuth =
  | { ok: true; entry: CatalogEntry }
  | { ok: false; status: 400; error: 'invalid_input';    detail: { message: string } }
  | { ok: false; status: 400; error: 'projection_field'; detail: { field_key: string } }
  | { ok: false; status: 403; error: 'forbidden_field';  detail: { field_key: string } };

export function writeAuth(field_key: string, role: 'admin' | 'client'): WriteAuth {
  const entry = BY_KEY.get(field_key);
  if (!entry) {
    return { ok: false, status: 400, error: 'invalid_input',
             detail: { message: `unknown field_key: ${field_key}` } };
  }
  // Projection keys are not contract_fields rows at all — NOBODY writes them
  // here (money changes ride jobs?_action=update; title/email are job/client-level).
  if (entry.class === 'projection') {
    return { ok: false, status: 400, error: 'projection_field', detail: { field_key } };
  }
  if (entry.edit === 'admin-only' && role !== 'admin') {
    return { ok: false, status: 403, error: 'forbidden_field', detail: { field_key } };
  }
  return { ok: true, entry };
}

export interface ContractFieldSeedRow {
  job_id: string;
  field_key: string;
  value: string | null;
}

type ClientSeedSource = Pick<ClientRow, 'name' | 'business' | 'title' | 'phone' | 'address' | 'ein'>;

// Job-creation seeder (consumed by Phase 1.2's create_job_with_seed RPC as a
// jsonb array): one row per stored + identity entry — 24 rows (14 identity/
// stored originals + contractor_legal_name + 9 terms); identity values
// snapshotted from the clients row (the per-job legal snapshot); stored entries
// seed entry.default ?? null — the terms rows seed WITH their legacy starters
// (GOALS #6); PROJECTION ENTRIES GET NO ROW (the load-bearing skip).
// contractor_legal_name seeds null HERE — create_job_with_seed fills it from
// the inserted job row's schema default inside the transaction (ONE home for
// that default — the SQL schema).
// updated_by / pending_review_by are omitted → NULL: freshly seeded = settled.
export function seedRows(job_id: string, client: ClientSeedSource): ContractFieldSeedRow[] {
  const address = client.address ?? {};
  const identity: Record<string, string | null> = {
    client_name:            client.name ?? null,
    client_business:        client.business ?? null,
    client_title:           client.title ?? null,
    client_phone:           client.phone ?? null,
    client_address_line1:   address.line1 ?? null,
    client_address_city:    address.city ?? null,
    client_address_state:   address.state ?? null,
    client_address_postal:  address.postal_code ?? null,
    client_address_country: address.country ?? null,
    client_ein:             client.ein ?? null,
    contractor_legal_name:  null            // filled in-tx from the job row (A7)
  };
  return CONTRACT_FIELD_CATALOG
    .filter((e) => e.class !== 'projection')
    .map((e) => ({
      job_id,
      field_key: e.field_key,
      value: e.class === 'identity' ? (identity[e.field_key] ?? null) : (e.default ?? null)
    }));
}

// §2g.2 — the complete allowed body-token vocabulary: the catalog field_key set,
// DERIVED from the catalog above (same module, so it cannot drift and needs no
// cross-module runtime import — the generated section library must stay
// import-free to remain loadable under node --experimental-strip-types, which
// never remaps a './x.js' specifier onto an on-disk x.ts). Never a
// generated-block or document-meta token (contract_body, payment_schedule,
// signature/date tokens are simply not field_keys). Callers pass this to the
// library's validateSectionBody (§1.0.8).
export const ALLOWED_BODY_TOKENS: ReadonlySet<string> =
  new Set(CONTRACT_FIELD_CATALOG.map((e) => e.field_key));
```

---

#### 1.0.4 `api/_lib/events.ts` — NEW (vocabulary, CONTENT_CHANGE, appendEvent, lastContentChangeAt)

The ONE definition of the event-type vocabulary and the content-change set — producers and the agreement predicate import it; nothing redefines these strings anywhere else. `lastContentChangeAt` is the agree predicate's read: the newest content-change event's `created_at`, or `null` when none exist (the caller — Phase 1.2's `agree` — treats `null` as the job's creation time).

The vocabulary is **15 types**: it includes **`section_reviewed`** (review-change approve on a section must emit its own event type; emitting `field_reviewed` for a section would corrupt the feed) plus the two reject types **`field_rejected`**/**`section_rejected`**. `packet/data-flow.md`'s vocabulary line carries all fifteen. Review (approve) events are NOT in the content-change set; the two reject events ARE (they change the contract text back).

```ts
import type { SupabaseClient } from '@supabase/supabase-js';

// ————————————————————————————————————————————————————————————————————————————
// THE single definition of the events vocabulary + the content-change set.
// Producers (jobs/auth handlers, the SQL tx functions' TS callers) and
// consumers (the agree predicate, the change feed, the session digest) import
// from HERE — never restate the strings.
// events.type has no DB enum by design; this const IS the enforcement.
// Canonical payload shapes:
//   field_changed     { field_key, old_value, new_value, pending_review_by, reasoning? }
//   field_reviewed    { field_key, reviewed_change_by, value }
//   field_rejected    { field_key, rejected_value, restored_value, reasoning, rejected_change_by }
//   section_added     { section_key, parent_key, title, position }
//   section_changed   { section_key, title, old_title?, new_title?, old_body?, new_body?,
//                       old_position?, new_position?, old_parent_key?, new_parent_key?, reasoning? }
//                     (title = the row's post-write title, ALWAYS present — digests render it)
//   section_deleted   { section_key, parent_key, title, position, body_snapshot,
//                       children: [ { section_key, position, title, body } ] }   // [] for childless
//   section_reviewed  { section_key, reviewed_change_by, title }
//   section_rejected  { section_key, title, reasoning, rejected_change_by,
//                       restored: {title, body, position, parent_key} | null,
//                       deleted: boolean, body_snapshot?, children? }
//   money_changed     { old: {total_cents, discount_cents}, new: {total_cents, discount_cents} }
//   payment_upserted / payment_deleted   { …before/after row snapshot… }
//   agreed            {}
//   opened_to_client  {}
//   job_created       { client_id, title }
//   status_changed    { from, to }
// ————————————————————————————————————————————————————————————————————————————

export const EVENT_TYPES = [
  'job_created',
  'opened_to_client',
  'field_changed',
  'field_reviewed',
  'field_rejected',     // the reject response (a content change)
  'section_added',
  'section_changed',
  'section_deleted',
  'section_reviewed',   // approve on a section — its own type, never field_reviewed
  'section_rejected',   // the reject response (a content change)
  'money_changed',
  'payment_upserted',
  'payment_deleted',
  'agreed',
  'status_changed'
] as const;
export type EventType = (typeof EVENT_TYPES)[number];

export type EventActor = 'admin' | 'client' | 'system';

// The content-change set: events that count as a substantive change of the
// contract. LOAD-BEARING for the agree predicate (an agree must postdate the
// newest of these), for the agreed → negotiating revert, AND for the session
// digest (it queries `in CONTENT_CHANGE`). THE definition, nine members:
// payment_upserted/payment_deleted are in per E1 (the schedule prints in the
// signed contract — a re-split after both are done must revert agreement);
// field_rejected/section_rejected are in because a reject changes the contract
// text BACK. Reviews (approve)/agrees/status changes are NOT content changes.
export const CONTENT_CHANGE = [
  'field_changed',
  'section_added',
  'section_changed',
  'section_deleted',
  'money_changed',
  'payment_upserted',
  'payment_deleted',
  'field_rejected',
  'section_rejected'
] as const satisfies readonly EventType[];
export const CONTENT_CHANGE_SET: ReadonlySet<string> = new Set(CONTENT_CHANGE);

// The digest-worthy set (design pass v8.4.1): everything a party can DO in a
// negotiation session that the other party must hear about — the nine content
// changes, review approvals, and the done-declaration — plus status_changed,
// which is QUERY-ONLY (rendered solely as the agreed→negotiating "reopened"
// notice, never a row of its own, never sufficient to trigger a send).
// Reading is never digest-worthy. E9, restated as law: no digest-worthy
// ACTION by the closing party → NO email. THE definition, 13 members;
// the digest sweep queries exactly this.
export const DIGEST_EVENTS = [
  ...CONTENT_CHANGE,
  'field_reviewed',
  'section_reviewed',
  'agreed',
  'status_changed'
] as const satisfies readonly EventType[];

export interface EventRow {
  id: number;
  job_id: string;
  actor: EventActor;
  type: EventType;
  payload: Record<string, unknown>;
  created_at: string;
}

// Append one event; returns the inserted row (handlers embed it in responses —
// update-fields/review-change echo their events per the seam envelopes).
// NOTE: the compound writes (create/update-fields/sections/reject/money/cancel)
// append their events INSIDE their SQL transaction functions; this helper is for
// the single-write actions (open-to-client, agree, upsert/delete-payment,
// review-change approve, …).
export async function appendEvent(
  db: SupabaseClient,
  e: { job_id: string; actor: EventActor; type: EventType; payload?: Record<string, unknown> }
): Promise<EventRow> {
  const { data, error } = await db
    .from('events')
    .insert({ job_id: e.job_id, actor: e.actor, type: e.type, payload: e.payload ?? {} })
    .select()
    .single();
  if (error) throw new Error(`events insert failed: ${error.message}`);
  return data as EventRow;
}

// The agree predicate's read: created_at of the NEWEST content-change event for
// this job, or null when none exist (caller treats null as the job's creation
// time). Secondary order on id makes same-timestamp
// events (rows written in one transaction share created_at) deterministic.
export async function lastContentChangeAt(
  db: SupabaseClient,
  job_id: string
): Promise<string | null> {
  const { data, error } = await db
    .from('events')
    .select('created_at')
    .eq('job_id', job_id)
    .in('type', [...CONTENT_CHANGE])
    .order('created_at', { ascending: false })
    .order('id', { ascending: false })
    .limit(1);
  if (error) throw new Error(`lastContentChangeAt read failed: ${error.message}`);
  return data && data.length > 0 ? (data[0] as { created_at: string }).created_at : null;
}
```

---

#### 1.0.5 `api/_lib/money.ts` — NEW (the two computed blocks, exact seam shapes)

Pure functions, no I/O. The object literals are written in the seam's key order so a `JSON.stringify` of the result matches `data-flow.md` line-for-line (the Verification exploits this). Derivations: `net_owed = total − discount`; `scheduled = Σ amount_cents where status != 'void'`; `delta = scheduled − net_owed`; `balanced = (delta == 0 && net_owed > 0)`; `paid_cents`/`void_cents` = status-filtered sums; `row_count` = non-void rows. `money.total_due_cents == schedule_summary.net_owed_cents` — same value, two surfaces, both computed here from the same inputs so they cannot disagree.

```ts
// ————————————————————————————————————————————————————————————————————————————
// The two computed money blocks (data-flow.md § Computed, never stored).
// Money is integer cents everywhere (locked). Pure functions — no I/O.
// Key order in the returned literals matches the seam EXACTLY (data-flow.md);
// keep it — responses serialize line-for-line against the packet.
// ————————————————————————————————————————————————————————————————————————————

export interface MoneyBlock {
  subtotal_cents: number;
  discount_cents: number;
  total_due_cents: number;
}

export interface ScheduleSummary {
  total_cents: number;
  discount_cents: number;
  net_owed_cents: number;
  scheduled_cents: number;
  delta_cents: number;
  balanced: boolean;
  paid_cents: number;
  void_cents: number;
  row_count: number;
}

export type PaymentStatus = 'pending' | 'requested' | 'paid' | 'void';
export interface PaymentAmounts {
  amount_cents: number;
  status: PaymentStatus;
}

// money: { subtotal_cents, discount_cents, total_due_cents } — the contract
// form's read-only money projections bind here (never contract_fields rows).
export function computeMoney(job: { total_cents: number; discount_cents: number }): MoneyBlock {
  return {
    subtotal_cents: job.total_cents,
    discount_cents: job.discount_cents,
    total_due_cents: job.total_cents - job.discount_cents
  };
}

// schedule_summary — the payment editor's balance meter. Derivations:
// scheduled = Σ non-void; delta = scheduled − net;
// balanced = delta === 0 AND net_owed > 0; row_count = non-void rows.
export function computeScheduleSummary(
  job: { total_cents: number; discount_cents: number },
  payments: readonly PaymentAmounts[]
): ScheduleSummary {
  const net_owed_cents = job.total_cents - job.discount_cents;
  let scheduled_cents = 0;
  let paid_cents = 0;
  let void_cents = 0;
  let row_count = 0;
  for (const p of payments) {
    if (p.status === 'void') { void_cents += p.amount_cents; continue; }
    scheduled_cents += p.amount_cents;
    row_count += 1;
    if (p.status === 'paid') paid_cents += p.amount_cents;
  }
  const delta_cents = scheduled_cents - net_owed_cents;
  return {
    total_cents: job.total_cents,
    discount_cents: job.discount_cents,
    net_owed_cents,
    scheduled_cents,
    delta_cents,
    balanced: delta_cents === 0 && net_owed_cents > 0,
    paid_cents,
    void_cents,
    row_count
  };
}

// The ONE money formatter (design pass v8.4.1): '$X,XXX.XX' — ASCII '$', comma
// thousands, always two decimals; byte-matches the legacy admin_push.py
// f"${dollars:,.2f}" port (verified 2026-07-24). Slice 1 renders digest emails
// with it; Slice 2's document generator imports THIS function as its
// format_currency — one home, so an email and a signed PDF can never disagree
// on a money string.
export function formatCents(cents: number): string {
  const sign = cents < 0 ? '-' : '';
  const abs = Math.abs(Math.trunc(cents));
  const dollars = Math.floor(abs / 100).toLocaleString('en-US');
  return `${sign}$${dollars}.${String(abs % 100).padStart(2, '0')}`;
}
```

---

#### 1.0.6 `api/_lib/email.ts` — NEW (the Resend transport)

The single module that talks to an email provider (locked decision 4 — swapping providers touches THIS file only; templates don't know who sends them). Behavior pinned here:

- **Payload verified against live Resend docs 2026-07-24** (resend.com/docs/api-reference/emails/send-email): `POST https://api.resend.com/emails`, `Authorization: Bearer <RESEND_API_KEY>`; body fields `from` (string, `Name <email>` allowed), `to` (string | string[], ≤50), `bcc` (string | string[]), `subject`, `html`, `text`, `attachments: [{ filename, content, content_type? }]` with `content` as a base64 string; **40MB cap per email after base64** (so Google's 10MB export cap stays the binding constraint, landmine 11/13); success returns `{ "id": "…" }`. This closes the IMPLEMENT's "Resend payload" execution-time verify.
- **From = `EMAIL_FROM`** (env, seeded Slice 0 — `sean@contract.august.style`), used verbatim in the payload and recorded verbatim as `email_log.from_addr`.
- **Every send BCCs `sean@august.style`** — the standing transport rule (Sean 2026-07-24), applied HERE, never per-template. **One exception: when the To address IS the standing BCC** (admin-facing sends — `contract_agreed`, admin digests), **the duplicate BCC is suppressed** — Sean gets the message once, as the recipient.
- **`ADMIN_NOTIFY_EMAIL = 'sean@august.style'` lives HERE** — the To for every admin-facing notification; Phases 1.2 (`contract_agreed`) and 1.4 (admin digests) import it. Never the contract subdomain: a subdomain To would self-loop through our own inbound Email Worker.
- **Every send writes `email_log`** — success or failure: `direction:'out'`, `from_addr`, `to_addr`, `subject`, `template_key`, `message_id` (null on failure), `status` (`sent`/`error`), failure detail in `payload`. A failed **log write** never masks the send result (logged to console, send result still returned).
- `sendEmail` **never throws**: an email failure must not 500 an action that already committed its DB writes (e.g. `open-to-client` has flipped status before the invite sends). Handlers surface the returned `message_id` (null on failure) in their seam envelopes.
- `requestBaseUrl(req)` — the link-base helper for invite/digest emails: `https://` + the request's `x-forwarded-host` (fallback `host`). On the dev preview this yields `https://dev.contract.august.style` (landmine 16 — no dev-phase email may point at production) and at go-live it yields production with zero code change. No `APP_BASE_URL` env var exists; this derivation is the decide-and-flag resolution (see Decisions surfaced). [needs-verify: Vercel populating `x-forwarded-host` with the requested alias domain — confirm on the first deployed send.]

```ts
import { serviceClient } from './supa.js';
import type { Req } from './supa.js';

// ————————————————————————————————————————————————————————————————————————————
// THE email transport (locked decision 4): the ONE module that talks to a
// provider. Message bodies come from api/_lib/emails/*; swapping providers
// (e.g. Cloudflare Email Sending at GA) rewrites this file + DNS only.
// Resend REST shape verified against live docs 2026-07-24
// (resend.com/docs/api-reference/emails/send-email):
//   POST https://api.resend.com/emails · Authorization: Bearer RESEND_API_KEY
//   { from, to[], bcc[], subject, html, text, attachments?[{filename, content(base64), content_type?}] }
//   → 200 { id } · attachment cap 40MB post-base64 (Google's 10MB export is the
//   binding constraint — landmine 11/13).
// STANDING RULE (Sean 2026-07-24): every outbound send BCCs sean@august.style —
// applied HERE, never per-template. NO credential ever rides an email.
// Every send (success OR failure) writes email_log. sendEmail never throws —
// an email failure must not 500 an action whose DB writes already committed.
// ————————————————————————————————————————————————————————————————————————————

const RESEND_ENDPOINT = 'https://api.resend.com/emails';
export const STANDING_BCC = 'sean@august.style';

// Admin-facing sends (contract_agreed, admin digests) go To this address —
// sean@august.style directly, NEVER sean@contract.august.style (a subdomain To
// would self-loop through our own inbound Email Worker). This const lives HERE;
// Phases 1.2/1.4 import it. When To == STANDING_BCC the duplicate BCC is
// suppressed in sendEmail below.
export const ADMIN_NOTIFY_EMAIL = 'sean@august.style';

// Slice-1 keys (nine — design pass v8.4.2 added the five auth-flow kinds);
// later slices extend this union (payment_request, receipt, …).
export type TemplateKey =
  | 'invite' | 'change_review' | 'contract_agreed' | 'contract_agreed_client'
  | 'client_setup' | 'client_setup_reminder' | 'setup_complete'
  | 'password_reset' | 'client_setup_alert';

export interface EmailAttachment {
  filename: string;
  content: string;        // base64
  content_type?: string;
}

export interface SendArgs {
  to: string;
  subject: string;
  html: string;
  text: string;
  template_key: TemplateKey;
  job_id?: string | null;      // for email_log association
  client_id?: string | null;   // for email_log association
  attachments?: EmailAttachment[];
}

export interface SendResult {
  sent: boolean;
  message_id: string | null;
  error?: string;
}

export async function sendEmail(args: SendArgs): Promise<SendResult> {
  const from = process.env.EMAIL_FROM;
  const apiKey = process.env.RESEND_API_KEY;

  let message_id: string | null = null;
  let status: 'sent' | 'error' = 'sent';
  let errText: string | undefined;

  if (!from || !apiKey) {
    status = 'error';
    errText = 'EMAIL_FROM or RESEND_API_KEY missing from environment';
  } else {
    try {
      const r = await fetch(RESEND_ENDPOINT, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          from,
          to: [args.to],
          // Standing BCC — suppressed when To IS the BCC address (A8: no duplicate).
          ...(args.to === STANDING_BCC ? {} : { bcc: [STANDING_BCC] }),
          subject: args.subject,
          html: args.html,
          text: args.text,
          ...(args.attachments?.length ? { attachments: args.attachments } : {})
        })
      });
      if (r.ok) {
        const body = (await r.json()) as { id?: string };
        message_id = body.id ?? null;
      } else {
        status = 'error';
        errText = `resend ${r.status}: ${(await r.text()).slice(0, 500)}`;
      }
    } catch (e) {
      status = 'error';
      errText = e instanceof Error ? e.message : String(e);
    }
  }

  // email_log — every send, success or failure. A failed LOG write must not
  // mask the send result: log to console and return the result regardless.
  const { error: logError } = await serviceClient().from('email_log').insert({
    job_id: args.job_id ?? null,
    client_id: args.client_id ?? null,
    direction: 'out',
    from_addr: from ?? '',
    to_addr: args.to,
    subject: args.subject,
    template_key: args.template_key,
    message_id,
    status,
    payload: errText ? { error: errText } : {}
  });
  if (logError) console.error(`email_log insert failed: ${logError.message}`);

  return { sent: status === 'sent', message_id, ...(errText ? { error: errText } : {}) };
}

// Link base for emails (invite login link, digest portal link): the deployment
// the request arrived on — https://dev.contract.august.style on preview
// (landmine 16), production at go-live, zero code change. Vercel forwards the
// requested alias host in x-forwarded-host [needs-verify at first deployed
// send]; `host` is the fallback; the production literal is the last resort.
export function requestBaseUrl(req: Req): string {
  const h = req.headers['x-forwarded-host'] ?? req.headers['host'];
  const host = Array.isArray(h) ? h[0] : h;
  return `https://${host ?? 'contract.august.style'}`;
}
```

---

#### 1.0.7 `api/_lib/emails/` — the nine Slice-1 template modules (full contents)

Shared characteristics (each module is self-contained by design — the pinned file inventory names exactly nine modules, and a template must survive a transport swap untouched):

- Each exports one pure builder returning `{ subject, html, text }`. The transport (`email.ts`) sends whatever it's given; templates never import the transport.
- **No template accepts a password-shaped parameter** — the credential-free rule is enforced by the type signatures (and the Verification grep). Under design pass v8.4.2 the rule is trivially satisfied: **no credential exists anywhere in the system**, so there is nothing to leak. The only templates that may contain the WORD "password" are `password-reset.ts` ("Reset your password", "choose a new password") and `setup-complete.ts` ("the password you just chose") — both describe an act the recipient performs, never a value; §1.0.10's grep allowlist names those exact phrases.
- Every interpolated value is HTML-escaped (`esc()`), so a client name like `<script>` renders inert. Text fallbacks are complete, not stubs.
- Layout: table-based, 600px max, inline styles only (email clients ignore stylesheets). The palette mirrors the Slice-0 `:root` token VALUES in `assets/css/main.css` (`#faf9f7` bg · `#1a1a18` ink · `#6b6a66` muted · `#e3e0da` line · `#2f5d50` accent) — when CD's tokens land through that block, the email constants get the same values in the Phase 1.5 integration lap (flagged there, not silently divergent).
- File names are hyphenated (`change-review.ts`); `template_key` values are underscored (`change_review`) to stay legal in the seam's JSON — the mapping is one-to-one and stated in each module header.

**`api/_lib/emails/invite.ts`** — sent by `open-to-client` (Phase 1.2) to `clients.email`. **Two states, one template (design pass v8.4.2 N10):** when the client has completed setup it is a plain link to the login page; when `setup_completed_at IS NULL` the caller has minted a fresh setup token and passes `setup_url`, so the button becomes "Set up your account and review the contract" — because a client who has not set up CANNOT sign in (the account's password is the discarded random secret), and an invite pointing at the login page would be a dead end. No token, no credential either way (locked decision 3).

```ts
// ————————————————————————————————————————————————————————————————————————————
// invite (template_key 'invite') — sent by jobs?_action=open-to-client to
// clients.email. TWO STATES, ONE TEMPLATE (design pass v8.4.2 N10): a plain
// login-page link once setup is complete; a SETUP link while it is not (an
// un-set-up client cannot sign in, so a login link would be a dead end).
// No token, no magic link, NO credential either way (locked decision 3).
// ————————————————————————————————————————————————————————————————————————————

export interface InviteParams {
  client_name: string;
  job_title: string;
  login_url: string;            // `${requestBaseUrl(req)}/` — the login page
  setup_url: string | null;     // non-null ⟺ setup_completed_at IS NULL (N10)
}

const FONT = "ui-sans-serif, system-ui, -apple-system, 'Helvetica Neue', sans-serif";
const P = `margin:0 0 16px;font-family:${FONT};font-size:16px;line-height:1.5;color:#1a1a18;`;
const P_MUTED = `margin:0 0 12px;font-family:${FONT};font-size:13px;line-height:1.5;color:#6b6a66;`;

function esc(v: string): string {
  return v
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function button(href: string, label: string): string {
  return `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:24px 0;"><tr>
  <td style="border-radius:6px;background:#2f5d50;">
    <a href="${esc(href)}" style="display:inline-block;padding:12px 24px;font-family:${FONT};font-size:16px;font-weight:600;color:#ffffff;text-decoration:none;border-radius:6px;">${esc(label)}</a>
  </td></tr></table>`;
}

function shell(title: string, preheader: string, bodyHtml: string): string {
  return `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(title)}</title></head>
<body style="margin:0;padding:0;background:#faf9f7;">
  <div style="display:none;max-height:0;overflow:hidden;mso-hide:all;">${esc(preheader)}</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#faf9f7;">
    <tr><td align="center" style="padding:32px 16px;">
      <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:600px;max-width:100%;">
        <tr><td style="font-family:${FONT};font-size:12px;letter-spacing:0.08em;color:#6b6a66;padding:0 8px 12px;">SEAN AUGUST HORVATH &middot; CONTRACT &amp; PAYMENTS</td></tr>
        <tr><td style="background:#ffffff;border:1px solid #e3e0da;border-radius:6px;padding:32px;">
${bodyHtml}
        </td></tr>
        <tr><td style="font-family:${FONT};font-size:12px;line-height:1.5;color:#6b6a66;padding:16px 8px 0;">Sent by Sean August Horvath &middot; sean@contract.august.style<br>Questions? Just reply to this email.</td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

export function inviteEmail(p: InviteParams): { subject: string; html: string; text: string } {
  const subject = `Your contract is ready to review — ${p.job_title}`;
  // N10: setup_url non-null ⟺ the client has NOT completed setup, so the link
  // must open setup (an un-set-up account cannot sign in — its password is the
  // discarded random secret). Neither state carries a credential.
  const href = p.setup_url ?? p.login_url;
  const label = p.setup_url ? 'Set up your account and review the contract' : 'Review the contract';
  const signInHtml = p.setup_url
    ? `This link both sets up your account and opens the contract &mdash; we&#39;ll ask for your last name to confirm it&#39;s you.`
    : `Sign in with this email address using the password you chose when you set up your account.`;
  const signInText = p.setup_url
    ? `This link both sets up your account and opens the contract — we'll ask for your last name to confirm it's you.`
    : `Sign in with this email address using the password you chose when you set up your account.`;
  const html = shell(subject, 'Read every term, suggest changes, and agree — all in one place.', `
<h1 style="margin:0 0 16px;font-family:${FONT};font-size:22px;line-height:1.3;color:#1a1a18;">Your contract is ready to review</h1>
<p style="${P}">Hi ${esc(p.client_name)},</p>
<p style="${P}">The contract for <strong>${esc(p.job_title)}</strong> is ready for your review. Everything happens in one place: read each term, suggest changes where something doesn&#39;t fit, and agree when it reads right.</p>
${button(href, label)}
<p style="${P_MUTED}">${signInHtml} For your security, no password is ever included in email.</p>
<p style="${P_MUTED}">If the button doesn&#39;t work, copy this link: <a href="${esc(href)}" style="color:#2f5d50;">${esc(href)}</a></p>`);
  const text = `Hi ${p.client_name},

The contract for "${p.job_title}" is ready for your review. Read each term, suggest changes where something doesn't fit, and agree when it reads right — all in one place.

${label}: ${href}

${signInText} For your security, no password is ever included in email.

— Sean August Horvath · sean@contract.august.style`;
  return { subject, html, text };
}
```

**`api/_lib/emails/change-review.ts`** — the session DIGEST (Sean 2026-07-24: ONE email per editing session, never per-edit; rendering per design pass v8.4.1). Phase 1.4's digest mechanism COMPOSES the rows (coalescing, labels, the approvals roll-up, the done/reopened verdicts — `digest.ts` owns all of it); this module renders whatever it is handed and owns the subject + the per-audience copy: the subject table (done/changes/approvals variants), the reopened notice, and the audience-specific done line. Every change renders WITH its author's `reasoning` line when present — the digest email is the out-of-app face of the directed review list. No raw identifier ever reaches it: the composer hands it catalog labels, payload titles, and `formatCents` money only.

```ts
// ————————————————————————————————————————————————————————————————————————————
// change-review (template_key 'change_review') — the SESSION DIGEST (Sean
// 2026-07-24: one email per editing session per party, never per-edit;
// design pass v8.4.1). Phase 1.4's digest.ts composes the rows — coalesced
// content changes, the single approvals roll-up, the done/reopened verdicts —
// and this module renders them: subject variants, the reopened notice, the
// audience-specific done line. Variable-length by design (1 row or 40).
// ————————————————————————————————————————————————————————————————————————————

export interface DigestChange {
  label: string;       // e.g. 'Late fee, per repeat window' · 'Section "Revisions" edited'
  detail?: string;     // optional one-liner, e.g. '$150.00 → $200.00'
  reasoning?: string;  // the author's reasoning (counter-edits/rejects carry it);
                       // rendered verbatim-escaped as its own line under the change
}

export interface ChangeReviewParams {
  audience: 'admin' | 'client';   // who this digest is FOR — the done line's copy differs
  recipient_name: string;         // who receives the digest
  counterparty_name: string;      // who made the edits (the session closer)
  job_title: string;
  portal_url: string;             // the app root — no deep link is promised anywhere below
  changes: DigestChange[];        // review-demanding rows, already coalesced (composer's job)
  approvals: { label: string; detail?: string } | null;  // the ONE approvals roll-up row
  done: boolean;                  // the closer's done-declaration still stands
  reopened: boolean;              // this session reverted an agreed contract
}

const FONT = "ui-sans-serif, system-ui, -apple-system, 'Helvetica Neue', sans-serif";
const P = `margin:0 0 16px;font-family:${FONT};font-size:16px;line-height:1.5;color:#1a1a18;`;
const P_MUTED = `margin:0 0 12px;font-family:${FONT};font-size:13px;line-height:1.5;color:#6b6a66;`;

function esc(v: string): string {
  return v
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function button(href: string, label: string): string {
  return `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:24px 0;"><tr>
  <td style="border-radius:6px;background:#2f5d50;">
    <a href="${esc(href)}" style="display:inline-block;padding:12px 24px;font-family:${FONT};font-size:16px;font-weight:600;color:#ffffff;text-decoration:none;border-radius:6px;">${esc(label)}</a>
  </td></tr></table>`;
}

function shell(title: string, preheader: string, bodyHtml: string): string {
  return `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(title)}</title></head>
<body style="margin:0;padding:0;background:#faf9f7;">
  <div style="display:none;max-height:0;overflow:hidden;mso-hide:all;">${esc(preheader)}</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#faf9f7;">
    <tr><td align="center" style="padding:32px 16px;">
      <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:600px;max-width:100%;">
        <tr><td style="font-family:${FONT};font-size:12px;letter-spacing:0.08em;color:#6b6a66;padding:0 8px 12px;">SEAN AUGUST HORVATH &middot; CONTRACT &amp; PAYMENTS</td></tr>
        <tr><td style="background:#ffffff;border:1px solid #e3e0da;border-radius:6px;padding:32px;">
${bodyHtml}
        </td></tr>
        <tr><td style="font-family:${FONT};font-size:12px;line-height:1.5;color:#6b6a66;padding:16px 8px 0;">Sent by Sean August Horvath &middot; sean@contract.august.style<br>Questions? Just reply to this email.</td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

// The distinguished notice box (the done line + the reopened notice render through it).
function noteBox(html: string): string {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 16px;"><tr>
  <td style="border-left:3px solid #2f5d50;background:#f3f6f5;padding:12px 16px;font-family:${FONT};font-size:15px;line-height:1.5;color:#1a1a18;">${html}</td></tr></table>`;
}

export function changeReviewEmail(p: ChangeReviewParams): { subject: string; html: string; text: string } {
  const n = p.changes.length;
  const noun = n === 1 ? 'change' : 'changes';
  // The subject table (design pass §N9): the count is review-demanding rows only —
  // approvals never count toward it (they demand nothing of the recipient).
  const subject =
    p.done && n > 0 ? `${p.counterparty_name} is done — ${n} ${noun} to review — ${p.job_title}`
    : p.done        ? `${p.counterparty_name} is done making edits — ${p.job_title}`
    : n > 0         ? `${n} ${noun} to review — ${p.job_title}`
    :                 `${p.counterparty_name} approved your changes — ${p.job_title}`;
  const buttonLabel = n > 0 ? `Review the ${noun}` : 'Open the contract';

  const rowHtml = (c: DigestChange) => `<tr>
  <td style="padding:10px 0;border-top:1px solid #e3e0da;font-family:${FONT};font-size:15px;line-height:1.5;color:#1a1a18;">${esc(c.label)}${
    c.detail ? `<br><span style="font-size:13px;color:#6b6a66;">${esc(c.detail)}</span>` : ''
  }${
    c.reasoning ? `<br><span style="font-size:13px;color:#6b6a66;font-style:italic;">&ldquo;${esc(c.reasoning)}&rdquo;</span>` : ''
  }</td></tr>`;
  const rows = [
    ...(p.approvals ? [{ label: p.approvals.label, detail: p.approvals.detail } as DigestChange] : []),
    ...p.changes
  ].map(rowHtml).join('');

  const intro = n > 0
    ? `${esc(p.counterparty_name)} made ${n} ${noun} to <strong>${esc(p.job_title)}</strong>:`
    : `${esc(p.counterparty_name)} reviewed your proposed changes to <strong>${esc(p.job_title)}</strong>:`;
  const reopenedHtml = p.reopened
    ? noteBox(`This contract had been marked done by both of you &mdash; the changes below reopen it, so you&#39;ll each confirm you&#39;re done again once everything is settled.`)
    : '';
  const doneHtml = !p.done ? '' : p.audience === 'admin'
    ? noteBox(`<strong>${esc(p.counterparty_name)} is done making edits.</strong> Once you&#39;re done too, the contract is ready to finalize.`)
    : noteBox(`<strong>${esc(p.counterparty_name)} is done making edits.</strong> Review the changes, and when everything reads right, press &ldquo;I&#39;m done making edits&rdquo; &mdash; that&#39;s what makes the contract final for both of you.`);
  const explainerHtml = n > 0
    ? `<p style="${P_MUTED}">For each change you can approve it, edit it further (with a short note on why), or reject it to restore the previous wording. The contract is only final once you&#39;re both done making edits on the same version.</p>`
    : '';

  const html = shell(subject, `${p.counterparty_name} has updates on ${p.job_title} — review when you're ready.`, `
<h1 style="margin:0 0 16px;font-family:${FONT};font-size:22px;line-height:1.3;color:#1a1a18;">Updates on your contract</h1>
<p style="${P}">Hi ${esc(p.recipient_name)},</p>
<p style="${P}">${intro}</p>
${reopenedHtml}
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 16px;">${rows}</table>
${doneHtml}
${button(p.portal_url, buttonLabel)}
${explainerHtml}`);

  const textRows = [
    ...(p.approvals ? [`- ${p.approvals.label}${p.approvals.detail ? ` (${p.approvals.detail})` : ''}`] : []),
    ...p.changes.map((c) => `- ${c.label}${c.detail ? ` (${c.detail})` : ''}${c.reasoning ? `\n  "${c.reasoning}"` : ''}`)
  ].join('\n');
  const introText = n > 0
    ? `${p.counterparty_name} made ${n} ${noun} to "${p.job_title}":`
    : `${p.counterparty_name} reviewed your proposed changes to "${p.job_title}":`;
  const reopenedText = p.reopened
    ? `\nThis contract had been marked done by both of you — the changes below reopen it, so you'll each confirm you're done again once everything is settled.\n`
    : '';
  const doneText = !p.done ? '' : p.audience === 'admin'
    ? `\n${p.counterparty_name} is done making edits. Once you're done too, the contract is ready to finalize.\n`
    : `\n${p.counterparty_name} is done making edits. Review the changes, and when everything reads right, press "I'm done making edits" — that's what makes the contract final for both of you.\n`;
  const explainerText = n > 0
    ? `\nFor each change you can approve it, edit it further (with a short note on why), or reject it to restore the previous wording. The contract is only final once you're both done making edits on the same version.\n`
    : '';
  const text = `Hi ${p.recipient_name},

${introText}
${reopenedText}
${textRows}
${doneText}
${buttonLabel}: ${p.portal_url}
${explainerText}
— Sean August Horvath · sean@contract.august.style`;
  return { subject, html, text };
}
```

**`api/_lib/emails/contract-agreed.ts`** — sent on the flip to `agreed` (Phase 1.2's `agree`), TO the admin (seam: `template_key:"contract_agreed"`). The recipient address is the caller's parameter (see Decisions surfaced — pin the admin notification address once, in Phase 1.2).

```ts
// ————————————————————————————————————————————————————————————————————————————
// contract-agreed (template_key 'contract_agreed') — sent when agree completes
// the flip to status 'agreed' (both parties assented to the exact current
// state). Recipient = the admin (address pinned by the caller, Phase 1.2).
// ————————————————————————————————————————————————————————————————————————————

export interface ContractAgreedParams {
  job_title: string;
  client_name: string;
  job_url: string;   // deep link to the job in the admin console
}

const FONT = "ui-sans-serif, system-ui, -apple-system, 'Helvetica Neue', sans-serif";
const P = `margin:0 0 16px;font-family:${FONT};font-size:16px;line-height:1.5;color:#1a1a18;`;
const P_MUTED = `margin:0 0 12px;font-family:${FONT};font-size:13px;line-height:1.5;color:#6b6a66;`;

function esc(v: string): string {
  return v
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function button(href: string, label: string): string {
  return `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:24px 0;"><tr>
  <td style="border-radius:6px;background:#2f5d50;">
    <a href="${esc(href)}" style="display:inline-block;padding:12px 24px;font-family:${FONT};font-size:16px;font-weight:600;color:#ffffff;text-decoration:none;border-radius:6px;">${esc(label)}</a>
  </td></tr></table>`;
}

function shell(title: string, preheader: string, bodyHtml: string): string {
  return `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(title)}</title></head>
<body style="margin:0;padding:0;background:#faf9f7;">
  <div style="display:none;max-height:0;overflow:hidden;mso-hide:all;">${esc(preheader)}</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#faf9f7;">
    <tr><td align="center" style="padding:32px 16px;">
      <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:600px;max-width:100%;">
        <tr><td style="font-family:${FONT};font-size:12px;letter-spacing:0.08em;color:#6b6a66;padding:0 8px 12px;">SEAN AUGUST HORVATH &middot; CONTRACT &amp; PAYMENTS</td></tr>
        <tr><td style="background:#ffffff;border:1px solid #e3e0da;border-radius:6px;padding:32px;">
${bodyHtml}
        </td></tr>
        <tr><td style="font-family:${FONT};font-size:12px;line-height:1.5;color:#6b6a66;padding:16px 8px 0;">Sent by the Contract &amp; Payments platform &middot; sean@contract.august.style</td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

export function contractAgreedEmail(p: ContractAgreedParams): { subject: string; html: string; text: string } {
  const subject = `Contract agreed — ${p.job_title}`;
  const html = shell(subject, `Both parties have agreed — ready for signing activation.`, `
<h1 style="margin:0 0 16px;font-family:${FONT};font-size:22px;line-height:1.3;color:#1a1a18;">Contract agreed</h1>
<p style="${P}">You and ${esc(p.client_name)} have both agreed to the current version of <strong>${esc(p.job_title)}</strong>.</p>
<p style="${P}">Next step: review the final state and activate signing from the job page. Any further edit before activation reopens negotiation for both parties.</p>
${button(p.job_url, 'Open the job')}
<p style="${P_MUTED}">This notice was triggered by the second party&#39;s agreement; the exact timing lives in the job&#39;s event log.</p>`);
  const text = `You and ${p.client_name} have both agreed to the current version of "${p.job_title}".

Next step: review the final state and activate signing from the job page. Any further edit before activation reopens negotiation for both parties.

Open the job: ${p.job_url}

— Contract & Payments platform · sean@contract.august.style`;
  return { subject, html, text };
}
```

**`api/_lib/emails/contract-agreed-client.ts`** — sent on the flip to `agreed` (Phase 1.2's `agree`), TO the client (`template_key: "contract_agreed_client"`) — the agreement-complete confirmation: the terms are settled, nothing is needed from them, the signature copy arrives by email (that IS the Slice-2 flow; no real client exists before go-live, so the promise is safe from day one). Fires on EVERY flip, whichever party completed it (design pass N3).

```ts
// ————————————————————————————————————————————————————————————————————————————
// contract-agreed-client (template_key 'contract_agreed_client') — sent to the
// CLIENT when agree completes the flip to 'agreed' (design pass v8.4.1 N3):
// the milestone confirmation. Its admin sibling is contract-agreed.ts; the pair
// sends together on every flip, and the flip stamps both digest columns.
// ————————————————————————————————————————————————————————————————————————————

export interface ContractAgreedClientParams {
  client_name: string;
  job_title: string;
  contractor_name: string;   // jobs.contractor_legal_name
  portal_url: string;        // the app root
}

const FONT = "ui-sans-serif, system-ui, -apple-system, 'Helvetica Neue', sans-serif";
const P = `margin:0 0 16px;font-family:${FONT};font-size:16px;line-height:1.5;color:#1a1a18;`;
const P_MUTED = `margin:0 0 12px;font-family:${FONT};font-size:13px;line-height:1.5;color:#6b6a66;`;

function esc(v: string): string {
  return v
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function button(href: string, label: string): string {
  return `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:24px 0;"><tr>
  <td style="border-radius:6px;background:#2f5d50;">
    <a href="${esc(href)}" style="display:inline-block;padding:12px 24px;font-family:${FONT};font-size:16px;font-weight:600;color:#ffffff;text-decoration:none;border-radius:6px;">${esc(label)}</a>
  </td></tr></table>`;
}

function shell(title: string, preheader: string, bodyHtml: string): string {
  return `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(title)}</title></head>
<body style="margin:0;padding:0;background:#faf9f7;">
  <div style="display:none;max-height:0;overflow:hidden;mso-hide:all;">${esc(preheader)}</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#faf9f7;">
    <tr><td align="center" style="padding:32px 16px;">
      <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:600px;max-width:100%;">
        <tr><td style="font-family:${FONT};font-size:12px;letter-spacing:0.08em;color:#6b6a66;padding:0 8px 12px;">SEAN AUGUST HORVATH &middot; CONTRACT &amp; PAYMENTS</td></tr>
        <tr><td style="background:#ffffff;border:1px solid #e3e0da;border-radius:6px;padding:32px;">
${bodyHtml}
        </td></tr>
        <tr><td style="font-family:${FONT};font-size:12px;line-height:1.5;color:#6b6a66;padding:16px 8px 0;">Sent by Sean August Horvath &middot; sean@contract.august.style<br>Questions? Just reply to this email.</td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

export function contractAgreedClientEmail(p: ContractAgreedClientParams): { subject: string; html: string; text: string } {
  const subject = `Agreement complete — ${p.job_title}`;
  const html = shell(subject, `You're both done making edits — the contract's terms are settled.`, `
<h1 style="margin:0 0 16px;font-family:${FONT};font-size:22px;line-height:1.3;color:#1a1a18;">Agreement complete</h1>
<p style="${P}">Hi ${esc(p.client_name)},</p>
<p style="${P}">You and ${esc(p.contractor_name)} have both finished making edits to <strong>${esc(p.job_title)}</strong> &mdash; the contract&#39;s terms are now settled, exactly as you last reviewed them.</p>
<p style="${P}">Nothing is needed from you right now. ${esc(p.contractor_name)} will prepare the final document for signature, and you&#39;ll receive an email when it&#39;s ready to sign.</p>
${button(p.portal_url, 'View the agreed contract')}
<p style="${P_MUTED}">If anything changes before signing, both of you will be notified by email and asked to confirm the contract again.</p>`);
  const text = `Hi ${p.client_name},

You and ${p.contractor_name} have both finished making edits to "${p.job_title}" — the contract's terms are now settled, exactly as you last reviewed them.

Nothing is needed from you right now. ${p.contractor_name} will prepare the final document for signature, and you'll receive an email when it's ready to sign.

View the agreed contract: ${p.portal_url}

If anything changes before signing, both of you will be notified by email and asked to confirm the contract again.

— Sean August Horvath · sean@contract.august.style`;
  return { subject, html, text };
}
```

**`api/_lib/emails/client-setup.ts`** — sent by `create-client` (Phase 1.1) to the address the admin typed, and re-sent verbatim by `reissue-setup`. Carries the 12-day setup URL. **TERMINOLOGY PIN: it is "your setup link" — never a passkey, never a code, never a password** (WebAuthn passkeys are the separate Slice-4 post-login enrollment, and no credential exists in this system at all).

```ts
// ————————————————————————————————————————————————————————————————————————————
// client-setup (template_key 'client_setup') — the 12-day setup link, sent by
// auth?_action=create-client and re-sent by reissue-setup (design pass v8.4.2
// N1/N16). NO credential: the link is a one-time application-owned token and
// the account has no password until the client chooses one. The surname
// challenge at redemption is stated here so it is never a surprise.
// ————————————————————————————————————————————————————————————————————————————

export interface ClientSetupParams {
  client_name: string;
  contractor_name: string;     // jobs are not in scope yet; the platform's voice
  setup_url: string;
  expires_human: string;       // '%B %d, %Y' — the composer formats; this renders
}

const FONT = "ui-sans-serif, system-ui, -apple-system, 'Helvetica Neue', sans-serif";
const P = `margin:0 0 16px;font-family:${FONT};font-size:16px;line-height:1.5;color:#1a1a18;`;
const P_MUTED = `margin:0 0 12px;font-family:${FONT};font-size:13px;line-height:1.5;color:#6b6a66;`;

function esc(v: string): string {
  return v
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function button(href: string, label: string): string {
  return `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:24px 0;"><tr>
  <td style="border-radius:6px;background:#2f5d50;">
    <a href="${esc(href)}" style="display:inline-block;padding:12px 24px;font-family:${FONT};font-size:16px;font-weight:600;color:#ffffff;text-decoration:none;border-radius:6px;">${esc(label)}</a>
  </td></tr></table>`;
}

function shell(title: string, preheader: string, bodyHtml: string): string {
  return `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(title)}</title></head>
<body style="margin:0;padding:0;background:#faf9f7;">
  <div style="display:none;max-height:0;overflow:hidden;mso-hide:all;">${esc(preheader)}</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#faf9f7;">
    <tr><td align="center" style="padding:32px 16px;">
      <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:600px;max-width:100%;">
        <tr><td style="font-family:${FONT};font-size:12px;letter-spacing:0.08em;color:#6b6a66;padding:0 8px 12px;">SEAN AUGUST HORVATH &middot; CONTRACT &amp; PAYMENTS</td></tr>
        <tr><td style="background:#ffffff;border:1px solid #e3e0da;border-radius:6px;padding:32px;">
${bodyHtml}
        </td></tr>
        <tr><td style="font-family:${FONT};font-size:12px;line-height:1.5;color:#6b6a66;padding:16px 8px 0;">Sent by Sean August Horvath &middot; sean@contract.august.style<br>Questions? Just reply to this email.</td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

export function clientSetupEmail(p: ClientSetupParams): { subject: string; html: string; text: string } {
  const subject = `Set up your account — ${p.contractor_name}`;
  const html = shell(subject, 'One link, one step — then your contract lives in one place.', `
<h1 style="margin:0 0 16px;font-family:${FONT};font-size:22px;line-height:1.3;color:#1a1a18;">Set up your account</h1>
<p style="${P}">Hi ${esc(p.client_name)},</p>
<p style="${P}">${esc(p.contractor_name)} is setting up your contract, and this link opens your account. You&#39;ll choose the email address you want everything sent to and pick a password &mdash; it takes about a minute.</p>
${button(p.setup_url, 'Set up your account')}
<p style="${P_MUTED}">We&#39;ll ask for your last name when you open it, just so we know it&#39;s you. This link works until <strong>${esc(p.expires_human)}</strong>.</p>
<p style="${P_MUTED}">If the button doesn&#39;t work, copy this link: <a href="${esc(p.setup_url)}" style="color:#2f5d50;">${esc(p.setup_url)}</a></p>`);
  const text = `Hi ${p.client_name},

${p.contractor_name} is setting up your contract, and this link opens your account. You'll choose the email address you want everything sent to and pick a password — it takes about a minute.

Set up your account: ${p.setup_url}

We'll ask for your last name when you open it, just so we know it's you. This link works until ${p.expires_human}.

— Sean August Horvath · sean@contract.august.style`;
  return { subject, html, text };
}
```

**`api/_lib/emails/client-setup-reminder.ts`** — the day-8 re-send, fired by the cadence sweep (`onboarding.ts`, §1.4.e) when `setup_completed_at IS NULL`. **It never claims to know whether the first email was opened** — opens fail in both directions (Apple MPP fabricates them, image-blocking suppresses them), so the copy is deadline-forward, not behaviour-forward.

```ts
// ————————————————————————————————————————————————————————————————————————————
// client-setup-reminder (template_key 'client_setup_reminder') — the day-8
// firmer re-send (design pass v8.4.2 N11). Triggered by a fact we own
// (setup_completed_at IS NULL), NEVER by an open signal. Same token, same URL:
// the reminder does not re-mint, so the original link stays valid.
// ————————————————————————————————————————————————————————————————————————————

export interface ClientSetupReminderParams {
  client_name: string;
  contractor_name: string;
  setup_url: string;
  expires_human: string;
}

const FONT = "ui-sans-serif, system-ui, -apple-system, 'Helvetica Neue', sans-serif";
const P = `margin:0 0 16px;font-family:${FONT};font-size:16px;line-height:1.5;color:#1a1a18;`;
const P_MUTED = `margin:0 0 12px;font-family:${FONT};font-size:13px;line-height:1.5;color:#6b6a66;`;

function esc(v: string): string {
  return v
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function button(href: string, label: string): string {
  return `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:24px 0;"><tr>
  <td style="border-radius:6px;background:#2f5d50;">
    <a href="${esc(href)}" style="display:inline-block;padding:12px 24px;font-family:${FONT};font-size:16px;font-weight:600;color:#ffffff;text-decoration:none;border-radius:6px;">${esc(label)}</a>
  </td></tr></table>`;
}

function shell(title: string, preheader: string, bodyHtml: string): string {
  return `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(title)}</title></head>
<body style="margin:0;padding:0;background:#faf9f7;">
  <div style="display:none;max-height:0;overflow:hidden;mso-hide:all;">${esc(preheader)}</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#faf9f7;">
    <tr><td align="center" style="padding:32px 16px;">
      <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:600px;max-width:100%;">
        <tr><td style="font-family:${FONT};font-size:12px;letter-spacing:0.08em;color:#6b6a66;padding:0 8px 12px;">SEAN AUGUST HORVATH &middot; CONTRACT &amp; PAYMENTS</td></tr>
        <tr><td style="background:#ffffff;border:1px solid #e3e0da;border-radius:6px;padding:32px;">
${bodyHtml}
        </td></tr>
        <tr><td style="font-family:${FONT};font-size:12px;line-height:1.5;color:#6b6a66;padding:16px 8px 0;">Sent by Sean August Horvath &middot; sean@contract.august.style<br>Questions? Just reply to this email.</td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

export function clientSetupReminderEmail(p: ClientSetupReminderParams): { subject: string; html: string; text: string } {
  const subject = `Your setup link closes ${p.expires_human}`;
  const html = shell(subject, 'One small step is holding up your contract.', `
<h1 style="margin:0 0 16px;font-family:${FONT};font-size:22px;line-height:1.3;color:#1a1a18;">One step left</h1>
<p style="${P}">Hi ${esc(p.client_name)},</p>
<p style="${P}">Your contract with ${esc(p.contractor_name)} is waiting on one small step &mdash; setting up your account. It takes about a minute.</p>
${button(p.setup_url, 'Set up your account')}
<p style="${P_MUTED}">This link closes on <strong>${esc(p.expires_human)}</strong>. If it does, just reply to this email and we&#39;ll send a fresh one.</p>
<p style="${P_MUTED}">If the button doesn&#39;t work, copy this link: <a href="${esc(p.setup_url)}" style="color:#2f5d50;">${esc(p.setup_url)}</a></p>`);
  const text = `Hi ${p.client_name},

Your contract with ${p.contractor_name} is waiting on one small step — setting up your account. It takes about a minute.

Set up your account: ${p.setup_url}

This link closes on ${p.expires_human}. If it does, just reply to this email and we'll send a fresh one.

— Sean August Horvath · sean@contract.august.style`;
  return { subject, html, text };
}
```

**`api/_lib/emails/setup-complete.ts`** — sent by `complete-setup` (Phase 1.1) to the **newly chosen** email of record. It is both the welcome and the **proof that the chosen address receives mail**: a permanent bounce on this send fires the admin alert (§1.4.h), which is the only way to learn that a client typed their own address wrong.

```ts
// ————————————————————————————————————————————————————————————————————————————
// setup-complete (template_key 'setup_complete') — sent by complete-setup to
// the client's chosen email of record (design pass v8.4.2 N5/N16). Doubles as
// the deliverability proof for that address: a hard bounce here is what tells
// the admin the client mistyped their own email. email_changed makes the new
// address explicit rather than leaving the client to notice.
// ————————————————————————————————————————————————————————————————————————————

export interface SetupCompleteParams {
  client_name: string;
  contractor_name: string;
  email_of_record: string;
  email_changed: boolean;      // true ⟹ state the change explicitly
  portal_url: string;
}

const FONT = "ui-sans-serif, system-ui, -apple-system, 'Helvetica Neue', sans-serif";
const P = `margin:0 0 16px;font-family:${FONT};font-size:16px;line-height:1.5;color:#1a1a18;`;
const P_MUTED = `margin:0 0 12px;font-family:${FONT};font-size:13px;line-height:1.5;color:#6b6a66;`;

function esc(v: string): string {
  return v
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function button(href: string, label: string): string {
  return `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:24px 0;"><tr>
  <td style="border-radius:6px;background:#2f5d50;">
    <a href="${esc(href)}" style="display:inline-block;padding:12px 24px;font-family:${FONT};font-size:16px;font-weight:600;color:#ffffff;text-decoration:none;border-radius:6px;">${esc(label)}</a>
  </td></tr></table>`;
}

function shell(title: string, preheader: string, bodyHtml: string): string {
  return `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(title)}</title></head>
<body style="margin:0;padding:0;background:#faf9f7;">
  <div style="display:none;max-height:0;overflow:hidden;mso-hide:all;">${esc(preheader)}</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#faf9f7;">
    <tr><td align="center" style="padding:32px 16px;">
      <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:600px;max-width:100%;">
        <tr><td style="font-family:${FONT};font-size:12px;letter-spacing:0.08em;color:#6b6a66;padding:0 8px 12px;">SEAN AUGUST HORVATH &middot; CONTRACT &amp; PAYMENTS</td></tr>
        <tr><td style="background:#ffffff;border:1px solid #e3e0da;border-radius:6px;padding:32px;">
${bodyHtml}
        </td></tr>
        <tr><td style="font-family:${FONT};font-size:12px;line-height:1.5;color:#6b6a66;padding:16px 8px 0;">Sent by Sean August Horvath &middot; sean@contract.august.style<br>Questions? Just reply to this email.</td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

export function setupCompleteEmail(p: SetupCompleteParams): { subject: string; html: string; text: string } {
  const subject = 'Your account is ready';
  const changedHtml = p.email_changed
    ? `<p style="${P}">You changed where your mail goes: from now on everything arrives at <strong>${esc(p.email_of_record)}</strong>, and that is also the address you sign in with.</p>`
    : `<p style="${P}">Everything about your contracts, invoices and payments comes to <strong>${esc(p.email_of_record)}</strong>, and that is also the address you sign in with.</p>`;
  const changedText = p.email_changed
    ? `You changed where your mail goes: from now on everything arrives at ${p.email_of_record}, and that is also the address you sign in with.`
    : `Everything about your contracts, invoices and payments comes to ${p.email_of_record}, and that is also the address you sign in with.`;
  const html = shell(subject, `You're set up — here's where everything will arrive.`, `
<h1 style="margin:0 0 16px;font-family:${FONT};font-size:22px;line-height:1.3;color:#1a1a18;">Your account is ready</h1>
<p style="${P}">Hi ${esc(p.client_name)},</p>
<p style="${P}">You&#39;re all set. Your contract with ${esc(p.contractor_name)} is waiting for you.</p>
${changedHtml}
${button(p.portal_url, 'Open your contracts')}
<p style="${P_MUTED}">Sign in with that address and the password you just chose. If you ever forget it, use the &ldquo;Forgot password&rdquo; link on the sign-in page.</p>`);
  const text = `Hi ${p.client_name},

You're all set. Your contract with ${p.contractor_name} is waiting for you.

${changedText}

Open your contracts: ${p.portal_url}

Sign in with that address and the password you just chose. If you ever forget it, use the "Forgot password" link on the sign-in page.

— Sean August Horvath · sean@contract.august.style`;
  return { subject, html, text };
}
```

**`api/_lib/emails/password-reset.ts`** — sent by `request-password-reset` (Phase 1.1) to a client's email of record, carrying the 7-day reset URL. The endpoint is **enumeration-silent** — it returns the same envelope whether or not the address matches a client — so this template is simply never built when there is no match.

```ts
// ————————————————————————————————————————————————————————————————————————————
// password-reset (template_key 'password_reset') — the 7-day self-service
// reset link (design pass v8.4.2 N8/N16). The lifetime rides OUR token, not
// Supabase's global email-OTP expiry, which is capped at 24h and shared by
// every link type. Three lines and one button — nothing to decide.
// ————————————————————————————————————————————————————————————————————————————

export interface PasswordResetParams {
  client_name: string;
  reset_url: string;
  expires_human: string;
}

const FONT = "ui-sans-serif, system-ui, -apple-system, 'Helvetica Neue', sans-serif";
const P = `margin:0 0 16px;font-family:${FONT};font-size:16px;line-height:1.5;color:#1a1a18;`;
const P_MUTED = `margin:0 0 12px;font-family:${FONT};font-size:13px;line-height:1.5;color:#6b6a66;`;

function esc(v: string): string {
  return v
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function button(href: string, label: string): string {
  return `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:24px 0;"><tr>
  <td style="border-radius:6px;background:#2f5d50;">
    <a href="${esc(href)}" style="display:inline-block;padding:12px 24px;font-family:${FONT};font-size:16px;font-weight:600;color:#ffffff;text-decoration:none;border-radius:6px;">${esc(label)}</a>
  </td></tr></table>`;
}

function shell(title: string, preheader: string, bodyHtml: string): string {
  return `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(title)}</title></head>
<body style="margin:0;padding:0;background:#faf9f7;">
  <div style="display:none;max-height:0;overflow:hidden;mso-hide:all;">${esc(preheader)}</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#faf9f7;">
    <tr><td align="center" style="padding:32px 16px;">
      <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:600px;max-width:100%;">
        <tr><td style="font-family:${FONT};font-size:12px;letter-spacing:0.08em;color:#6b6a66;padding:0 8px 12px;">SEAN AUGUST HORVATH &middot; CONTRACT &amp; PAYMENTS</td></tr>
        <tr><td style="background:#ffffff;border:1px solid #e3e0da;border-radius:6px;padding:32px;">
${bodyHtml}
        </td></tr>
        <tr><td style="font-family:${FONT};font-size:12px;line-height:1.5;color:#6b6a66;padding:16px 8px 0;">Sent by Sean August Horvath &middot; sean@contract.august.style<br>Questions? Just reply to this email.</td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

export function passwordResetEmail(p: PasswordResetParams): { subject: string; html: string; text: string } {
  const subject = 'Reset your password';
  const html = shell(subject, 'Choose a new password for your account.', `
<h1 style="margin:0 0 16px;font-family:${FONT};font-size:22px;line-height:1.3;color:#1a1a18;">Reset your password</h1>
<p style="${P}">Hi ${esc(p.client_name)},</p>
<p style="${P}">Use this link to choose a new password. It works until <strong>${esc(p.expires_human)}</strong>.</p>
${button(p.reset_url, 'Choose a new password')}
<p style="${P_MUTED}">If you didn&#39;t ask for this, you can ignore this email &mdash; nothing has changed.</p>
<p style="${P_MUTED}">If the button doesn&#39;t work, copy this link: <a href="${esc(p.reset_url)}" style="color:#2f5d50;">${esc(p.reset_url)}</a></p>`);
  const text = `Hi ${p.client_name},

Use this link to choose a new password. It works until ${p.expires_human}.

Choose a new password: ${p.reset_url}

If you didn't ask for this, you can ignore this email — nothing has changed.

— Sean August Horvath · sean@contract.august.style`;
  return { subject, html, text };
}
```

**`api/_lib/emails/client-setup-alert.ts`** — the only **admin-facing** template in the set. Three reasons, one module; `To` is `ADMIN_NOTIFY_EMAIL` and the transport suppresses the duplicate standing BCC. Every reason is recoverable by one click in the console, and the copy says so — an alert that does not name its remedy is just noise.

```ts
// ————————————————————————————————————————————————————————————————————————————
// client-setup-alert (template_key 'client_setup_alert') — ADMIN-facing
// onboarding exception notice (design pass v8.4.2 N12/N13/N16). Three reasons:
//   expired               — the 12-day setup token lapsed (cadence sweep)
//   bounced               — Resend reported a permanent failure (§1.4.h webhook)
//   identity_check_burned — five failed surname attempts burned the token
// To == ADMIN_NOTIFY_EMAIL; the transport suppresses the duplicate BCC.
// ————————————————————————————————————————————————————————————————————————————

export type SetupAlertReason = 'expired' | 'bounced' | 'identity_check_burned';

export interface ClientSetupAlertParams {
  reason: SetupAlertReason;
  client_name: string;
  client_email: string;
  detail: string | null;       // the bounce reason, or null
  console_url: string;         // the app root
}

const FONT = "ui-sans-serif, system-ui, -apple-system, 'Helvetica Neue', sans-serif";
const P = `margin:0 0 16px;font-family:${FONT};font-size:16px;line-height:1.5;color:#1a1a18;`;
const P_MUTED = `margin:0 0 12px;font-family:${FONT};font-size:13px;line-height:1.5;color:#6b6a66;`;

function esc(v: string): string {
  return v
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function button(href: string, label: string): string {
  return `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:24px 0;"><tr>
  <td style="border-radius:6px;background:#2f5d50;">
    <a href="${esc(href)}" style="display:inline-block;padding:12px 24px;font-family:${FONT};font-size:16px;font-weight:600;color:#ffffff;text-decoration:none;border-radius:6px;">${esc(label)}</a>
  </td></tr></table>`;
}

function shell(title: string, preheader: string, bodyHtml: string): string {
  return `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(title)}</title></head>
<body style="margin:0;padding:0;background:#faf9f7;">
  <div style="display:none;max-height:0;overflow:hidden;mso-hide:all;">${esc(preheader)}</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#faf9f7;">
    <tr><td align="center" style="padding:32px 16px;">
      <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:600px;max-width:100%;">
        <tr><td style="font-family:${FONT};font-size:12px;letter-spacing:0.08em;color:#6b6a66;padding:0 8px 12px;">SEAN AUGUST HORVATH &middot; CONTRACT &amp; PAYMENTS</td></tr>
        <tr><td style="background:#ffffff;border:1px solid #e3e0da;border-radius:6px;padding:32px;">
${bodyHtml}
        </td></tr>
        <tr><td style="font-family:${FONT};font-size:12px;line-height:1.5;color:#6b6a66;padding:16px 8px 0;">Sent by Sean August Horvath &middot; sean@contract.august.style<br>Questions? Just reply to this email.</td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

export function clientSetupAlertEmail(p: ClientSetupAlertParams): { subject: string; html: string; text: string } {
  const detailLine = p.detail ? ` (${p.detail})` : '';
  let subject: string;
  let heading: string;
  let bodyHtml: string;
  let bodyText: string;
  switch (p.reason) {
    case 'expired':
      subject = `${p.client_name} never finished setting up`;
      heading = 'Setup link expired';
      bodyHtml = `<p style="${P}">The setup link for <strong>${esc(p.client_name)}</strong> (${esc(p.client_email)}) expired before it was used. Re-issuing is one click &mdash; it sends a fresh 12-day link to the same address, or to a corrected one.</p>`;
      bodyText = `The setup link for ${p.client_name} (${p.client_email}) expired before it was used. Re-issuing is one click — it sends a fresh 12-day link to the same address, or to a corrected one.`;
      break;
    case 'bounced':
      subject = `Delivery failed for ${p.client_name}`;
      heading = 'Delivery failed';
      bodyHtml = `<p style="${P}">Mail to <strong>${esc(p.client_email)}</strong> for ${esc(p.client_name)} could not be delivered${esc(detailLine)}. The address is probably wrong &mdash; correct it and re-issue the setup link.</p>`;
      bodyText = `Mail to ${p.client_email} for ${p.client_name} could not be delivered${detailLine}. The address is probably wrong — correct it and re-issue the setup link.`;
      break;
    case 'identity_check_burned':
      subject = `Setup link closed for ${p.client_name}`;
      heading = 'Setup link closed';
      bodyHtml = `<p style="${P}">Someone failed the last-name check five times on <strong>${esc(p.client_name)}</strong>&#39;s setup link, so the link is now closed. If that was them, re-issue and the new link works immediately.</p>`;
      bodyText = `Someone failed the last-name check five times on ${p.client_name}'s setup link, so the link is now closed. If that was them, re-issue and the new link works immediately.`;
      break;
  }
  const html = shell(subject, `${p.client_name} — onboarding needs a look.`, `
<h1 style="margin:0 0 16px;font-family:${FONT};font-size:22px;line-height:1.3;color:#1a1a18;">${esc(heading)}</h1>
${bodyHtml}
${button(p.console_url, 'Open the client')}
<p style="${P_MUTED}">Client: ${esc(p.client_name)} &middot; ${esc(p.client_email)}</p>`);
  const text = `${heading}

${bodyText}

Open the client: ${p.console_url}

Client: ${p.client_name} · ${p.client_email}

— contract.august.style`;
  return { subject, html, text };
}
```

---

#### 1.0.8 `api/_lib/contract-sections-library.ts` — GENERATED from ADDENDUM_TEMPLATES §4 (never hand-typed)

**The no-drift rule (mechanical, both directions):** the **24 section rows** (the legacy tree — 3 parent rows carrying the article headings + the 21 original keys, with the `scope`/`ownership` preamble splits) live in ONE authoritative place — `assets/docs/archive/v8_4/v8_4_1_ADDENDUM_TEMPLATES.md` §4 (the gate-reviewable artifact). The TS module is a **generated artifact**: the builder runs `scripts/gen-sections-library.mjs`, which parses §4's entry headers (`**<n> · \`<key>\` — "<title>" — top-level, position <pos>**` for top-level rows; `**<n> · \`<key>\` — "<title>" — under \`<parent_key>\`, position <pos>**` for subsections — §4's as-folded header format) and their ```` ```text ```` fences, asserts the structure (exactly 24 entries, sequential ordinals, unique keys, strictly ascending positions WITHIN each tier, every `parent_key` naming a top-level entry — the depth-2 self-check — and bodies free of backtick/`${`/backslash so a template literal is byte-identical), and emits the module deterministically — **`parent_key` emitted per row**. **Nobody ever retypes a body** — a hand-typed `{{client_adress_city}}`-class drift is structurally impossible. Verification runs the same script with `--check`, which regenerates in-memory and byte-diffs against the committed file (drift → exit 1). If §4 ever changes, the flow is: edit §4 → re-run the generator → commit both together.

**Extraction rule (byte-exact):** each entry's `body` = the exact interior of its §4 ```` ```text ```` fence — LF line endings, everything between the line after the opening fence and the line before the closing fence, **no trailing newline**. An EMPTY body is legal for parent rows only (`general` is heading-only by design; the generator enforces "empty ⇒ parent row"). Titles/keys/positions come from the entry header line (which matches the §2a table). The seeder writes `body` verbatim into `contract_sections.body`; a never-edited job renders exactly §4's words (addendum §4 preamble). The stored form is SETTLED: a markdown-subset text column — structure lives in the `parent_key` rows; bodies are seeded byte-identical.

**`scripts/gen-sections-library.mjs`** (plain `.mjs` — runs on any Node ≥18, no TS loader needed; committed to the repo; `scripts` is appended to `.vercelignore` so it never reaches the public static root, landmine 24):

````js
#!/usr/bin/env node
// scripts/gen-sections-library.mjs
// Generates api/_lib/contract-sections-library.ts from the authoritative
// section library in assets/docs/archive/v8_4/v8_4_1_ADDENDUM_TEMPLATES.md §4.
// The TS module is a GENERATED ARTIFACT — never hand-edit it; edit §4, re-run.
//   node scripts/gen-sections-library.mjs           → (re)write the TS module
//   node scripts/gen-sections-library.mjs --check   → regenerate in-memory and
//     byte-diff against the committed module; exit 1 on drift.
// Extraction rule: body = the exact interior of the entry's ```text fence —
// LF endings, no trailing newline. Run from the repo root.
import { readFileSync, writeFileSync } from 'node:fs';

const DOC = 'assets/docs/archive/v8_4/v8_4_1_ADDENDUM_TEMPLATES.md';
const OUT = 'api/_lib/contract-sections-library.ts';

const md = readFileSync(DOC, 'utf8');
const start = md.indexOf('\n## 4.');
const end = md.indexOf('\n## 5.');
if (start === -1 || end === -1 || end <= start) {
  console.error(`FAIL: §4 boundaries (## 4. … ## 5.) not found in ${DOC}`);
  process.exit(1);
}
const s4 = md.slice(start, end);

// Header forms: top-level rows read `— top-level, position <n>`;
// subsections read `— under \`<parent_key>\`, position <n>` (the 24-row tree).
const entryRe = /^\*\*(\d+) · `([a-z_]+)` — "(.+?)" — (?:top-level|under `([a-z_]+)`), position (\d+)\*\*/gm;
const entries = [];
let m;
while ((m = entryRe.exec(s4)) !== null) {
  const [, ordinal, key, title, parent, position] = m;  // parent captures before position in the as-folded header form
  const fenceOpen = s4.indexOf('```text\n', m.index);
  if (fenceOpen === -1) {
    // plain concatenation — a template literal could not contain the ``` sequence
    console.error('FAIL: no ```text fence after entry ' + ordinal + ' (' + key + ')');
    process.exit(1);
  }
  const bodyStart = fenceOpen + '```text\n'.length;
  // An EMPTY fence (```text immediately followed by ```) is legal and real: entry 19
  // `general` is a heading-only parent with no body. For it, bodyStart already sits ON
  // the closing fence, so a plain indexOf('\n```') skips past it and matches the NEXT
  // entry's opening fence — swallowing the closing fence, the prose, and the next
  // header into the body, which then trips the backtick guard and stops the build.
  const fenceClose = s4.startsWith('```', bodyStart) ? bodyStart - 1 : s4.indexOf('\n```', bodyStart);
  if (fenceClose === -1) {
    console.error(`FAIL: unclosed fence for ${key}`);
    process.exit(1);
  }
  const body = s4.slice(bodyStart, fenceClose); // exact interior, LF endings, no trailing newline
  for (const [bad, name] of [['`', 'backtick'], ['${', 'dollar-brace'], ['\\', 'backslash']]) {
    if (body.includes(bad)) {
      console.error(`FAIL: ${key} body contains a ${name} — a template literal would not be byte-identical; resolve in §4 or extend this emitter deliberately`);
      process.exit(1);
    }
  }
  entries.push({ ordinal: Number(ordinal), section_key: key, parent_key: parent ?? null,
                 position: Number(position), title, body });
}

// Structural assertions — fail loudly rather than emit a wrong library.
if (entries.length !== 24) {
  console.error(`FAIL: expected 24 entries, found ${entries.length}`);
  process.exit(1);
}
entries.forEach((e, i) => {
  if (e.ordinal !== i + 1) { console.error(`FAIL: ordinal gap at ${e.section_key}`); process.exit(1); }
});
if (new Set(entries.map((e) => e.section_key)).size !== 24) {
  console.error('FAIL: duplicate section_key');
  process.exit(1);
}
const byKey = new Map(entries.map((e) => [e.section_key, e]));
const parentKeys = new Set(entries.map((e) => e.parent_key).filter(Boolean));
for (const e of entries) {
  // Depth-2 self-check: a parent_key must name a TOP-LEVEL entry.
  if (e.parent_key) {
    const p = byKey.get(e.parent_key);
    if (!p) { console.error(`FAIL: ${e.section_key} names unknown parent ${e.parent_key}`); process.exit(1); }
    if (p.parent_key !== null) { console.error(`FAIL: depth-2 violation — ${e.section_key}'s parent ${e.parent_key} is itself a subsection`); process.exit(1); }
  }
  // Empty bodies are legal ONLY for heading-only parent rows (`general`).
  if (e.body.length === 0 && !parentKeys.has(e.section_key)) {
    console.error(`FAIL: empty body for non-parent ${e.section_key}`);
    process.exit(1);
  }
}
// Positions are strictly ascending WITHIN each tier (sibling scope = parent_key).
const tiers = new Map();
for (const e of entries) {
  const t = tiers.get(e.parent_key ?? '') ?? [];
  t.push(e); tiers.set(e.parent_key ?? '', t);
}
for (const [tier, rows] of tiers) {
  for (let i = 1; i < rows.length; i++) {
    if (rows[i].position <= rows[i - 1].position) {
      console.error(`FAIL: positions not strictly ascending in tier '${tier || 'top'}'`);
      process.exit(1);
    }
  }
}

const ts = `// GENERATED FILE — do not hand-edit.
// Source of truth: ${DOC} §4 (the prefab contract-section library).
// Regenerate: node scripts/gen-sections-library.mjs
// Verify:     node scripts/gen-sections-library.mjs --check
// Each body is byte-identical to its §4 fenced block (LF endings, no trailing newline).
// DELIBERATELY import-free: node --experimental-strip-types (the §1.0.10 verify path)
// does not remap a runtime './x.js' specifier onto an on-disk x.ts, so this module
// must stay self-contained to be importable there. The allowed-token vocabulary
// therefore lives with its own source (ALLOWED_BODY_TOKENS in contract-fields.ts)
// and is PASSED to validateSectionBody by the caller.

export interface SectionLibraryEntry {
  section_key: string;
  parent_key: string | null;   // null = top-level; else the parent's section_key (2-tier tree)
  position: number;            // sibling order WITHIN the tier (position, section_key)
  title: string;
  body: string;
}

export const SECTION_LIBRARY: readonly SectionLibraryEntry[] = [
${entries.map((e) => `  {
    section_key: ${JSON.stringify(e.section_key)},
    parent_key: ${JSON.stringify(e.parent_key)},
    position: ${e.position},
    title: ${JSON.stringify(e.title)},
    body: \`${e.body}\`
  }`).join(',\n')}
];

// Job-creation seeds: one contract_sections row per library entry (Phase 1.2's
// create_job_with_seed RPC consumes this as a jsonb array). updated_by /
// pending_review_by are omitted → NULL — a freshly-seeded section is settled
// for both parties. Party-ADDED sections never come from here.
export function seedSectionRows(job_id: string) {
  return SECTION_LIBRARY.map((s) => ({
    job_id,
    section_key: s.section_key,
    parent_key: s.parent_key,
    position: s.position,
    title: s.title,
    body: s.body,
    is_edited: false
  }));
}

// ————————————————————————————————————————————————————————————————————————————
// §2g token preservation (v8_4_1_ADDENDUM_TEMPLATES.md §2g). REQUIRED_TOKENS is
// DERIVED at module load from the body constants themselves — never a
// hand-maintained twin list, so it cannot drift from the text. (Its sibling
// ALLOWED_BODY_TOKENS is derived the same way in ITS source module,
// contract-fields.ts — see the header note on why not here.) validateSectionBody
// is the single server-side authority behind the canonical 422 token codes;
// BOTH section writers (§1.2.7) call it before any write.
// ————————————————————————————————————————————————————————————————————————————

// Required per-section token sets — regexed from the body constants themselves
// (§2g.1). Parents' and general's empty bodies contribute empty sets.
export const REQUIRED_TOKENS: Readonly<Record<string, readonly string[]>> =
  Object.fromEntries(SECTION_LIBRARY.map((s) => [
    s.section_key,
    [...new Set([...s.body.matchAll(/\\{\\{([a-z0-9_]+)\\}\\}/g)].map((m) => m[1]))]
  ]));

export type BodyTokenCheck =
  | { ok: true }
  | { ok: false; error: 'token_syntax'; detail: { message: string } }
  | { ok: false; error: 'unknown_token'; detail: { tokens: string[] } }
  | { ok: false; error: 'required_token_missing'; detail: { section_key: string; missing: string[] } };

// §2g.3 (a) syntax · (b) known tokens · (c) required set. section_key null =
// a party-added (non-library) row: (a)+(b) only, no required set (§2g.4).
// 'allowed' = the caller-supplied token vocabulary — ALLOWED_BODY_TOKENS from
// contract-fields.ts (§2g.2; a parameter, not an import — see the header note).
// Pure function, no I/O — the same check the seeder/verification assert against
// the library's own bodies. A formatting marker splitting a token fails (a),
// because * breaks ^[a-z0-9_]+$ (the §6.10 subset rule).
export function validateSectionBody(section_key: string | null, body: string, allowed: ReadonlySet<string>): BodyTokenCheck {
  const found: string[] = [];
  let i = 0;
  for (;;) {
    const open = body.indexOf('{{', i);
    const stray = body.indexOf('}}', i);
    if (open === -1) {
      if (stray !== -1) return { ok: false, error: 'token_syntax',
        detail: { message: 'unmatched }} at offset ' + stray } };
      break;
    }
    if (stray !== -1 && stray < open) return { ok: false, error: 'token_syntax',
      detail: { message: 'unmatched }} at offset ' + stray } };
    const close = body.indexOf('}}', open + 2);
    const nextOpen = body.indexOf('{{', open + 2);
    if (close === -1 || (nextOpen !== -1 && nextOpen < close)) {
      return { ok: false, error: 'token_syntax',
        detail: { message: 'unclosed {{ at offset ' + open } };
    }
    const token = body.slice(open + 2, close);
    if (!/^[a-z0-9_]+$/.test(token)) {
      return { ok: false, error: 'token_syntax',
        detail: { message: 'malformed token {{' + token + '}} at offset ' + open } };
    }
    found.push(token);
    i = close + 2;
  }
  const unknown = [...new Set(found.filter((t) => !allowed.has(t)))];
  if (unknown.length > 0) return { ok: false, error: 'unknown_token', detail: { tokens: unknown } };
  const required = section_key ? (REQUIRED_TOKENS[section_key] ?? []) : [];
  const missing = required.filter((t) => !found.includes(t));
  if (missing.length > 0) return { ok: false, error: 'required_token_missing',
    detail: { section_key: section_key as string, missing } };
  return { ok: true };
}
`;

if (process.argv.includes('--check')) {
  const existing = readFileSync(OUT, 'utf8');
  if (existing === ts) {
    console.log(`OK: ${OUT} matches §4 byte-for-byte (24 entries).`);
  } else {
    console.error(`DRIFT: ${OUT} does not match a fresh generation from §4. Re-run without --check and inspect the git diff.`);
    process.exit(1);
  }
} else {
  writeFileSync(OUT, ts);
  console.log(`wrote ${OUT} (${entries.length} entries)`);
}
````

**What the generated module looks like** — its fixed frame is the emitter's template above (header comment, `SectionLibraryEntry`, `SECTION_LIBRARY`, `seedSectionRows`); here are three entries exactly as the generator emits them — a parent row, its first child (showing the `scope` split: the article-1 preamble moved UP to the parent), and a `general` subsection — (the other 21 follow identically; the builder gets them by RUNNING the generator, never by retyping):

```ts
  {
    section_key: "services_compensation",
    parent_key: null,
    position: 10,
    title: "Services and Compensation",
    body: `The Company retained the Freelancer. This Agreement ascribes the Freelancer's orchestration of services that produce the Company's digital product (the "DELIVERABLES").`
  },
```

```ts
  {
    section_key: "scope",
    parent_key: "services_compensation",
    position: 10,
    title: "Scope of Work",
    body: `The agreed scope of work is:

{{project_scope}}`
  },
```

```ts
  {
    section_key: "governing_law",
    parent_key: "general",
    position: 20,
    title: "Governing Law and Dispute Resolution",
    body: `The Company and the Freelancer understand that the laws of {{legal_jurisdiction}} govern the rights and obligations of the Freelancer and the Company under this Agreement without regard to conflict of law provisions of the state.`
  },
```

**`.vercelignore`** — append one line (keeps the generator off the public static root; the doc corpus it reads is already ignored via `assets/docs`):

```
scripts
```

Build order for this sub-part: write the generator → append the `.vercelignore` line → run `node scripts/gen-sections-library.mjs` (writes the TS module) → run `node scripts/gen-sections-library.mjs --check` (must print OK) → commit generator, ignore line, and generated module (three commits per the table above).

---

#### 1.0.9 `api/_lib/auth-tokens.ts` — NEW (the application-owned setup/reset token layer)

The setup link and the password-reset link are **application-owned** tokens, so their lifetimes are ours to choose and Supabase's GLOBAL email-OTP expiry setting is never raised (research memo §2b/2c: that one setting governs magic links, recovery, signup confirmation and email change ALIKE, so buying a 12-day setup link there would put 12-day RESET links in inboxes). Redemption exchanges our token for a seconds-lived platform magic link. Shared by `api/auth.ts` (issue + redeem) and `api/_lib/onboarding.ts` (the cadence).

```ts
import { randomBytes, createHash } from 'node:crypto';

// ————————————————————————————————————————————————————————————————————————————
// THE auth-token layer (design pass v8.4.2): the setup link and the password-reset
// link are APPLICATION-OWNED tokens, so their lifetimes are ours to choose and
// Supabase's GLOBAL email-OTP expiry setting is never raised (research memo §2b/2c:
// that setting governs magic links, recovery, signup confirmation and email change
// ALIKE, so buying a 12-day setup link there would put 12-day RESET links in
// inboxes). Redemption exchanges our token for a seconds-lived platform magiclink.
// Shared by api/auth.ts (issue + redeem) and api/_lib/onboarding.ts (the cadence).
// NO credential is ever minted here — a token is not a password and is never
// called one; WebAuthn passkeys are the separate Slice-4 enrollment.
// ————————————————————————————————————————————————————————————————————————————

export const SETUP_TOKEN_TTL_DAYS = 12;              // Sean's call: real people answer mail in days
export const RESET_TOKEN_TTL_DAYS = 7;
export const SETUP_REMINDER_BEFORE_EXPIRY_DAYS = 4;  // ⇒ day 8 at a 12-day TTL, and stable if the TTL moves
export const SETUP_SURNAME_MAX_ATTEMPTS = 5;
export const RESET_REISSUE_THROTTLE_MINUTES = 15;

// 32 CSPRNG bytes, base64url — 43 URL-safe chars, 256 bits. Never stored raw.
export function mintAuthToken(): string {
  return randomBytes(32).toString('base64url');
}

// sha256 hex — DELIBERATELY a fast deterministic hash, not bcrypt/argon: the token
// is 256 bits of CSPRNG (no dictionary to attack) and redemption must LOOK THE ROW
// UP BY HASH, which a salted adaptive hash cannot do without scanning every client.
export function hashAuthToken(token: string): string {
  return createHash('sha256').update(token, 'utf8').digest('hex');
}

export function tokenExpiry(days: number): string {
  return new Date(Date.now() + days * 86_400_000).toISOString();
}

// The discarded password create-client gives the GoTrue user: 32 CSPRNG bytes,
// returned to NOBODY, stored NOWHERE, logged NEVER. It exists so the account is
// password-protected by an unguessable secret until the client chooses their own,
// and so the self-service reset path works from the first second (recovery does
// not care what the current password is). Chosen over a password-less GoTrue user
// deliberately: it removes an unverified platform behaviour from the critical path.
export function mintUnusablePassword(): string {
  return randomBytes(32).toString('base64url');
}

// Surname normalisation: NFKD, combining marks stripped, lowercased, everything
// outside [a-z0-9 ] removed, whitespace collapsed. Deliberately generous — the
// TOKEN is the secret; the surname is a light second factor (research memo §5).
// The combining range is written ESCAPED (\u0300-\u036f) on purpose: the literal
// form is two invisible characters that do not survive copy/paste reliably.
// §1.0.10 step 4d is the tripwire — normaliseSurname('José Núñez') === 'jose nunez'.
export function normaliseSurname(v: string): string {
  return v.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/[^a-z0-9 ]+/g, ' ').trim().replace(/\s+/g, ' ');
}

// Accepts: the last token of the name · a token-boundary suffix of the whole name ·
// the whole name. Rejects a forename alone, which is the discrimination that matters.
export function surnameMatches(fullName: string, submitted: string): boolean {
  const name = normaliseSurname(fullName ?? '');
  const sub = normaliseSurname(submitted ?? '');
  if (!name || !sub) return false;
  if (sub === name) return true;
  const parts = name.split(' ');
  if (sub === parts[parts.length - 1]) return true;
  return name.endsWith(' ' + sub);
}
```

**Verified by running it** (2026-07-29, Node v22.21.0, `--experimental-strip-types`): `mintAuthToken()` returns 43 URL-safe chars with zero collisions across 500 mints; `hashAuthToken` is 64-hex and deterministic; `normaliseSurname('José Núñez') === 'jose nunez'`; all seven accept-cases and all three reject-cases in §1.0.10 step 4d behave as specified. The escaped `\u0300-\u036f` form is used above deliberately — the design pass wrote the range as two literal invisible characters, which is correct but not copy-safe.

---

#### 1.0.10 Verification (run all; every command is self-contained — landmine-25 clean: no `.env.reference` reads/writes, no cross-tool-call values, no bare placeholders)

All commands run from the repo root (`~/Development/contract-payments`), branch `dev`.

**1 — Section library: generated, byte-identical, structurally sound.**
```bash
node scripts/gen-sections-library.mjs --check
```
Expect exactly: `OK: api/_lib/contract-sections-library.ts matches §4 byte-for-byte (24 entries).` A DRIFT failure means the module was hand-edited or §4 moved — regenerate and diff; never hand-patch the module.

**2 — Typecheck, whole `api/**` tree.** No build step exists (landmine 24 — Vercel compiles functions itself); `typescript ^5` + `@types/node ^24` are already devDependencies and `tsconfig.json` includes `api/**/*.ts`, so the check is:
```bash
npx tsc --noEmit
```
Expect: no output, exit 0. This covers `supa.ts`/`email.ts`/`events.ts` (which import `@supabase/supabase-js` and each other) — the modules the runtime spot-checks below deliberately skip.

**3 — ESM extension guard** (landmine 7 / Deviation #1 — an extensionless relative import 500s at runtime but typechecks fine, so grep for it):
```bash
BAD=$(grep -rn "from '\.\{1,2\}/" api --include='*.ts' | grep -v "\.js'" || true); [ -z "$BAD" ] && echo "OK: all relative api imports carry .js" || { echo "FAIL — extensionless relative import:"; echo "$BAD"; }
```

**4 — Behavioral spot-checks of the pure modules** via Node's type-stripping loader. [needs-verify: the local Node is v22 (Slice-0 preflight); `--experimental-strip-types` needs ≥22.6 — check `node -v` first. If the flag is unavailable, SKIP these four (steps 1–3 carry the load-bearing guarantees; the id/money/token logic is then proven at Phase 1.6's curl gate instead) — do not install a TS runner for this.]

```bash
node --experimental-strip-types --input-type=module -e "
const { mintId, mintSectionKey, ID_ALPHABET, isPkCollision } = await import('./api/_lib/ids.ts');
if (ID_ALPHABET !== '0123456789abcdefghjkmnpqrstvwxyz' || ID_ALPHABET.length !== 32) { console.error('alphabet drift'); process.exit(1); }
const seen = new Set();
for (let i = 0; i < 1000; i++) {
  const id = mintId('pay');
  if (!/^pay_[0123456789abcdefghjkmnpqrstvwxyz]{14}\$/.test(id)) { console.error('bad id: ' + id); process.exit(1); }
  seen.add(id);
}
if (seen.size !== 1000) { console.error('collision across 1000 mints — CSPRNG wiring broken'); process.exit(1); }
if (isPkCollision({ code: '23505', message: 'duplicate key value violates unique constraint \"jobs_pkey\"' }) !== true) process.exit(1);
if (isPkCollision({ code: '23505', message: 'duplicate key value violates unique constraint \"clients_email_key\"', details: 'Key (email)=(x) already exists.' }) !== false) process.exit(1);
const sk = mintSectionKey();
if (!/^custom_[0123456789abcdefghjkmnpqrstvwxyz]{8}\$/.test(sk)) { console.error('bad section key: ' + sk); process.exit(1); }
console.log('ids OK');
"
```

```bash
node --experimental-strip-types --input-type=module -e "
const { computeMoney, computeScheduleSummary, formatCents } = await import('./api/_lib/money.ts');
const job = { total_cents: 500000, discount_cents: 50000 };
if (JSON.stringify(computeMoney(job)) !== JSON.stringify({ subtotal_cents: 500000, discount_cents: 50000, total_due_cents: 450000 })) { console.error('money block mismatch'); process.exit(1); }
const s = computeScheduleSummary(job, [ { amount_cents: 200000, status: 'pending' }, { amount_cents: 250000, status: 'pending' } ]);
const expect = { total_cents: 500000, discount_cents: 50000, net_owed_cents: 450000, scheduled_cents: 450000, delta_cents: 0, balanced: true, paid_cents: 0, void_cents: 0, row_count: 2 };
if (JSON.stringify(s) !== JSON.stringify(expect)) { console.error('schedule_summary mismatch: ' + JSON.stringify(s)); process.exit(1); }
const z = computeScheduleSummary({ total_cents: 100, discount_cents: 100 }, []);
if (z.balanced !== false) { console.error('zero-net-owed must never read balanced'); process.exit(1); }
if (formatCents(450000) !== '\$4,500.00' || formatCents(88) !== '\$0.88' || formatCents(15000) !== '\$150.00') { console.error('formatCents drift'); process.exit(1); }
console.log('money OK — key order and values match the data-flow.md example');
"
```
The `JSON.stringify` equality checks VALUES **and key order** — the serialized shapes must match `packet/data-flow.md` line-for-line.

```bash
node --experimental-strip-types --input-type=module -e "
const { CONTRACT_FIELD_CATALOG, writeAuth, seedRows, ALLOWED_BODY_TOKENS } = await import('./api/_lib/contract-fields.ts');
const { EVENT_TYPES, CONTENT_CHANGE, DIGEST_EVENTS } = await import('./api/_lib/events.ts');
const { SECTION_LIBRARY, seedSectionRows, REQUIRED_TOKENS, validateSectionBody } = await import('./api/_lib/contract-sections-library.ts');
if (CONTRACT_FIELD_CATALOG.length !== 29) { console.error('catalog != 29'); process.exit(1); }
const proj = CONTRACT_FIELD_CATALOG.filter((e) => e.class === 'projection').map((e) => e.field_key);
if (JSON.stringify(proj) !== JSON.stringify(['client_email', 'project_title', 'subtotal', 'discount', 'total_due'])) { console.error('projection set drift: ' + proj); process.exit(1); }
const rows = seedRows('job_test', { name: 'Dana Reyes', business: 'Reyes Studio', title: 'Owner', phone: '+1 555 0100', ein: '12-3456789', address: { line1: '12 Main St', city: 'Austin', state: 'TX', postal_code: '78701', country: 'US' } });
if (rows.length !== 24) { console.error('seed rows != 24'); process.exit(1); }
if (rows.some((r) => proj.includes(r.field_key))) { console.error('a projection key got seeded'); process.exit(1); }
if (rows.find((r) => r.field_key === 'client_address_postal').value !== '78701') { console.error('postal_code mapping broken'); process.exit(1); }
if (rows.find((r) => r.field_key === 'client_ein').value !== '12-3456789') { console.error('client_ein seed broken'); process.exit(1); }
if (!ALLOWED_BODY_TOKENS.has('client_ein')) { console.error('§2g: client_ein must be an allowed body token'); process.exit(1); }
if (rows.find((r) => r.field_key === 'contractor_legal_name').value !== null) { console.error('contractor must seed null — the RPC fills it from the job row (A7)'); process.exit(1); }
if (rows.find((r) => r.field_key === 'net_payment_days').value !== '7') { console.error('terms default seed broken'); process.exit(1); }
if (rows.find((r) => r.field_key === 'adjustment_window_days').value !== '30') { console.error('E5 starter (30) broken'); process.exit(1); }
const w1 = writeAuth('contractor_legal_name', 'client'); if (w1.ok || w1.error !== 'forbidden_field' || w1.status !== 403) process.exit(1);
const w2 = writeAuth('subtotal', 'admin');               if (w2.ok || w2.error !== 'projection_field' || w2.status !== 400) process.exit(1);
const w3 = writeAuth('no_such_key', 'admin');            if (w3.ok || w3.error !== 'invalid_input') process.exit(1);
const w4 = writeAuth('client_name', 'client');           if (!w4.ok) process.exit(1);
const w5 = writeAuth('late_fee', 'client');              if (!w5.ok) process.exit(1);   // terms are either-party
if (EVENT_TYPES.length !== 15 || CONTENT_CHANGE.length !== 9 || DIGEST_EVENTS.length !== 13) { console.error('event vocabulary drift'); process.exit(1); }
if (SECTION_LIBRARY.length !== 24 || seedSectionRows('job_test').length !== 24) { console.error('library != 24'); process.exit(1); }
if (SECTION_LIBRARY[0].section_key !== 'services_compensation' || SECTION_LIBRARY[23].section_key !== 'entire_agreement') { console.error('library order drift'); process.exit(1); }
if (SECTION_LIBRARY.filter((s) => s.parent_key === null).length !== 9) { console.error('top tier != 9 articles'); process.exit(1); }
if (SECTION_LIBRARY.find((s) => s.section_key === 'scope').parent_key !== 'services_compensation') { console.error('scope parent drift'); process.exit(1); }
for (const s of SECTION_LIBRARY) {
  const r = validateSectionBody(s.section_key, s.body, ALLOWED_BODY_TOKENS);
  if (!r.ok) { console.error('§2g: library body fails its own check: ' + s.section_key + ' → ' + r.error); process.exit(1); }
}
if (!ALLOWED_BODY_TOKENS.has('project_scope') || ALLOWED_BODY_TOKENS.has('contract_body') || ALLOWED_BODY_TOKENS.has('payment_schedule')) { console.error('§2g: ALLOWED_BODY_TOKENS drift'); process.exit(1); }
if (JSON.stringify(REQUIRED_TOKENS['scope']) !== JSON.stringify(['project_scope'])) { console.error('§2g: REQUIRED_TOKENS drift on scope'); process.exit(1); }
if ((REQUIRED_TOKENS['general'] ?? ['x']).length !== 0) { console.error('§2g: empty parent must contribute an empty required set'); process.exit(1); }
console.log('catalog + events + library OK');
"
```

```bash
node --experimental-strip-types --input-type=module -e "
const { mintAuthToken, hashAuthToken, surnameMatches, SETUP_TOKEN_TTL_DAYS, RESET_TOKEN_TTL_DAYS, SETUP_SURNAME_MAX_ATTEMPTS } = await import('./api/_lib/auth-tokens.ts');
if (SETUP_TOKEN_TTL_DAYS !== 12 || RESET_TOKEN_TTL_DAYS !== 7 || SETUP_SURNAME_MAX_ATTEMPTS !== 5) { console.error('TTL/attempt constants drift'); process.exit(1); }
const seen = new Set();
for (let i = 0; i < 500; i++) { const t = mintAuthToken(); if (t.length < 40) { console.error('token too short'); process.exit(1); } seen.add(t); }
if (seen.size !== 500) { console.error('token collision — CSPRNG wiring broken'); process.exit(1); }
const t = mintAuthToken();
if (!/^[0-9a-f]{64}\$/.test(hashAuthToken(t))) { console.error('hash is not sha256 hex'); process.exit(1); }
if (hashAuthToken(t) !== hashAuthToken(t)) { console.error('hash is not deterministic — lookup by hash would break'); process.exit(1); }
for (const [name, sub] of [['Dana Reyes','Reyes'],['Dana Reyes','reyes'],['Dana Reyes Jr.','Reyes Jr'],['Dana Reyes','Dana Reyes'],['Cher','Cher'],['Ana van der Berg','van der Berg'],['José Núñez','nunez']])
  if (!surnameMatches(name, sub)) { console.error('surname false negative: ' + name + ' / ' + sub); process.exit(1); }
for (const [name, sub] of [['Dana Reyes','Dana'],['Dana Reyes','Smith'],['Dana Reyes','']])
  if (surnameMatches(name, sub)) { console.error('surname false positive: ' + name + ' / ' + sub); process.exit(1); }
console.log('auth-tokens OK');
"
```

**5 — Credential-free templates** (the standing NEVER-a-credential rule, checked mechanically). Under design pass v8.4.2 the rule is trivially satisfied — **no credential exists anywhere in the system** — so the first grep is the hard gate and the second is a copy review. Comment lines are excluded from the review grep: they explain the credential-free design and legitimately say the word.
```bash
grep -rn -i 'temp_password\|password:' api/_lib/emails/ && echo 'FAIL: a template touches a password value' || echo 'OK: no password-shaped parameter in any template'
grep -rn -i 'password' api/_lib/emails/ | grep -vE '^[^:]+:[0-9]+:[[:space:]]*//' \
  | grep -vi 'no password is ever included\|Reset your password\|choose a new password\|the password you just chose\|the password you chose when you set up\|pick a password\|Forgot password' \
  && echo 'REVIEW the lines above' || echo 'OK: only the sanctioned act-describing copy mentions passwords'
```

(The v8.4.2 allowlist replaces v8.4.1's `provided to you directly`, which described a credential that no longer exists.)

**6 — Function count unchanged** (landmine 6 — `_lib` is excluded; this phase must add zero function files):
```bash
ls api/*.ts   # expect exactly: api/auth.ts api/google.ts api/health.ts
```

**7 — Commits.** `git log --oneline dev` shows the 19 per-file commits from the table; `git status` clean; push `dev`.

---

#### 1.0.11 Rollback

Pure git: `git revert` the phase's commits (or reset the range on `dev` before pushing). `api/_lib/supa.ts` returns to the shipped Slice-0 version — `api/auth.ts` (`me`), `api/health.ts`, and `api/google.ts` only use `serviceClient`/`requireUser`, whose signatures are unchanged, so the shipped endpoints cannot break in either direction. Every other file is NEW with **zero callers** until Phases 1.1+ import them (nothing in the deployed app resolves them), so a rollback is invisible at runtime. No external system was touched: no DB writes occurred (the Verification never inserts), no email was sent (`sendEmail` has no caller yet), no env var / Vercel scope / DNS change happened, `vercel.json` and the migrations are untouched.

---

#### Pins settled at this phase's tail (each already in force above; restated here so a reader of the phase alone sees them)

1. **`500 internal` is in the canonical table** — `{ error: "internal" }`, no detail, the table's only 5xx row; every per-handler catch serializes it.
2. **`section_reviewed`, `field_rejected`, and `section_rejected` are in `packet/data-flow.md`'s event vocabulary.** `EVENT_TYPES` carries 15 types; the packet and this module agree.
3. **Email link base URL** — no `APP_BASE_URL` env exists; pinned as `requestBaseUrl(req)` off `x-forwarded-host` (reversible, landmine-16-correct on preview, zero new env). **Documented fallback** if the `x-forwarded-host` needs-verify below fails on the first deployed send: add an `APP_BASE_URL` env var (one row in `.example.env`, one `vercel env add … preview dev production`, one `.env.reference` line per scope) and read it in `requestBaseUrl` ahead of the header. That fallback is the contingency, not an open choice.
4. **Admin-facing sends go To `ADMIN_NOTIFY_EMAIL = 'sean@august.style'`**, a const in THIS phase's `email.ts`; when To == the standing BCC the duplicate BCC is suppressed (stated in §1.0.6; Phases 1.2/1.4 import the const).
5. **There is no TS `CONTRACTOR_LEGAL_NAME_DEFAULT` constant** — `create_job_with_seed` fills the `contractor_legal_name` seed from the just-inserted job row inside the transaction (§1.2.0); the SQL schema default is the single home.
6. **`change_review` is THE pinned template-key string** — used identically by this phase's `TemplateKey` union, Phase 1.4's digest + `email_log` queries, the packet, and the gate curls.

#### Needs-verify (Phase 1.0 items — each also marked at its point of use)

- **CLOSED — Resend payload/attachments/bcc/response**: verified against live docs 2026-07-24 (`resend.com/docs/api-reference/emails/send-email`); shapes are as coded in § 1.0.6.
- **`x-forwarded-host` carries the requested alias domain on Vercel** (`requestBaseUrl`) — confirm on the first deployed send (Phase 1.2's `open-to-client` smoke test: the invite link must read `https://dev.contract.august.style/`).
- **PostgREST unique-violation passthrough text** (`isPkCollision`'s `_pkey`/`(id)` narrowing; the `code: '23505'` check is the hard gate) — confirm on Phase 1.1's first live insert test, and separately for `.rpc()` calls (Phase 1.2's `create_job_with_seed`) since RPC errors ride a different PostgREST path.
- **`node --experimental-strip-types` availability** on the local Node v22 (≥22.6 required) for Verification step 4 — if absent, steps 1–3 stand alone and the behavioral checks defer to Phase 1.6's curl gate.
---

### Phase 1.1 — `api/auth.ts` (client accounts, onboarding & account self-service)

Extends the shipped `api/auth.ts` (`me` only) to the full Slice-1 surface — **twelve actions**: `me` · `create-client` · `list-clients` · `get-client` · `resend-setup-link` · `send-password-reset` · `redeem-setup` · `complete-setup` · `update-account` · `request-password-reset` · `redeem-password-reset` · `end-session`. The seam is `packet/data-flow.md` § "Client accounts — `/api/auth`" — every envelope below matches it line-for-line. Depends on Phase 1.0 having landed (`ids.ts`'s `mintId`/`isPkCollision`; `auth-tokens.ts`'s mint/hash/surname helpers and TTL constants; `email.ts`'s `sendEmail` + `requestBaseUrl` and the five auth-flow templates; `supa.ts`'s renamed `setup_required` gate). No new env in this phase.

**Two structural changes from v8.4.1, both from design pass v8.4.2 — read them before the code:**

- **Stripe is GONE from this file.** No `import Stripe`, no `stripeClient()` lazy singleton, no `customers.create`, no `STRIPE_SECRET_KEY` read, and — the consequence that matters — **no step-3 compensation branch**. The one Customer per client is created at the `agree` flip by `ensureStripeCustomer` (§1.2.6, N15). `clients.stripe_customer_id` comes back `null` from `create-client` and that is **normal**, not a half-created row.
- **This phase now SENDS email** (it did not before). Four of the five auth-flow templates are emitted here — `client_setup`, `setup_complete`, `password_reset`, `client_setup_alert`; the fifth (`client_setup_reminder`) belongs to the cadence sweep (§1.4.e). Every send goes through `api/_lib/email.ts`, so the standing BCC to `ADMIN_NOTIFY_EMAIL`, the `email_log` row, and `sendEmail`-never-throws all apply unchanged. **No Supabase-platform mailer is ever enabled** — `auth.admin.generateLink()` *generates and does not send*, which is the whole reason the zero-platform-mailer posture survives an auth-flow build.

**Phase 1.0 seam consumption:** `mintId(prefix): string` — synchronous, `<prefix>_<14-char Crockford body>`. `mintAuthToken()` / `hashAuthToken(t)` / `mintUnusablePassword()` / `normaliseSurname(s)` / `surnameMatches(name, submitted)` / `tokenExpiry(days)` and the constants `SETUP_TOKEN_TTL_DAYS` (12) · `RESET_TOKEN_TTL_DAYS` (7) · `SETUP_SURNAME_MAX_ATTEMPTS` (5) · `RESET_REISSUE_THROTTLE_MINUTES` (15) come from `auth-tokens.ts` (§1.0.9) — **this file never re-derives a TTL or a hash**. The admin-only actions gate through Phase 1.0's authored `requireAdmin(req)` (result-object form: `{ ok: true, user } | GateFail` — the handler serializes a `GateFail` verbatim), which runs the PINNED ordering `401 unauthorized` → `403 setup_required` (blanket pre-gate) → `403 admin_only`.

**The token layer is NOT re-specified here.** `api/_lib/auth-tokens.ts` (§1.0.9) owns the mint, the hash, the TTLs and the surname matcher, and the migration (§1.2.0) owns the columns and the two partial unique indexes. What this phase owns is the *use*: when a token is issued, when it is burned, and what each failure returns.

**The `create-client` compensation order — now TWO steps (the pinned skeleton's transaction story).** The cross-system sequence is Supabase Auth → Postgres, and it cannot be a transaction, so its order and failure paths are pinned: **step 1** `auth.admin.createUser` with `mintUnusablePassword()` → **step 2** the `clients` row insert, **carrying the setup-token hash and its expiry in the SAME insert**, so a created client always has a live token and a `clients` row can never exist without one. A step-2 failure deletes the auth user, so the unique email (GoTrue *and* `clients.email`) is never orphan-locked and a retry is always clean. **There is no step 3**: Stripe moved to the `agree` flip (N15), which deletes the plan's most complex failure path — no cross-system compensation, no Stripe residue class, no lost-response orphan. The row-before-user rule still governs any future compensation that deletes both: `clients.auth_user_id references auth.users(id) on delete restrict`, so deleting the auth user while its row exists is refused by the FK.

**The `setup_required` gate ordering (pinned here, applies to every gated function):** the claim check is a blanket pre-gate that runs BEFORE the role gate — a gated client calling anything except `me`/`complete-setup` gets `403 setup_required` even on admin-only actions (it is the more actionable signal — the UI routes to the setup screen). The **three unauthenticated actions** (`redeem-setup`, `request-password-reset`, `redeem-password-reset`) are dispatched *before* any gate and never reach one; they are the only unauthenticated writes in the system and each is scoped to the minimum a token or an email can reach. Phase 1.2's `jobs.ts` keeps the same ordering.

**`api/auth.ts` — the complete new file content** (replaces the shipped 11-line file; the `me` behavior is preserved, including its GET reachability — the Slice-0 shell fetches it as GET):

```ts
import {
  requireUser, requireAdmin, serviceClient,
  type AuthedUser, type ClientRow
} from './_lib/supa.js';
import { mintId, isPkCollision } from './_lib/ids.js';
import {
  mintAuthToken, hashAuthToken, mintUnusablePassword, surnameMatches, tokenExpiry,
  SETUP_TOKEN_TTL_DAYS, RESET_TOKEN_TTL_DAYS, SETUP_SURNAME_MAX_ATTEMPTS,
  RESET_REISSUE_THROTTLE_MINUTES
} from './_lib/auth-tokens.js';
import { sendEmail, requestBaseUrl, ADMIN_NOTIFY_EMAIL } from './_lib/email.js';
import { clientSetupEmail } from './_lib/emails/client-setup.js';
import { setupCompleteEmail } from './_lib/emails/setup-complete.js';
import { passwordResetEmail } from './_lib/emails/password-reset.js';
import { clientSetupAlertEmail, type SetupAlertReason } from './_lib/emails/client-setup-alert.js';
// Phase 1.4 adds: import { runDigestSweep } from './_lib/digest.js';   (the end-session beacon, §1.4.e)

// ---------- shared helpers ----------

// Canonical error envelope: { error: "<code>", ...detail } — codes ONLY from the skeleton's table.
// 500 'internal' is PROVISIONAL (surfaced for the canonical table): server/upstream failure, never UI-bound.
function fail(res: any, status: number, code: string, extra: Record<string, unknown> = {}) {
  return res.status(status).json({ error: code, ...extra });
}

// Trimmed non-empty string or null (all optional profile inputs normalize through this).
function str(v: unknown): string | null {
  return typeof v === 'string' && v.trim() !== '' ? v.trim() : null;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD_LEN = 12;          // matches the shipped Slice-0 form minlength — ONE number, both ends
const ADDRESS_KEYS = ['line1', 'city', 'state', 'postal_code', 'country'] as const;

// The columns the console and the setup screen read. Explicit pick-list, never select *
// passthrough — the same opt-in discipline JOB_KEYS follows, so a future admin-internal
// column cannot leak by being added to the table.
const CLIENT_KEYS = [
  'id', 'name', 'business', 'title', 'email', 'phone', 'address', 'ein',
  'stripe_customer_id', 'created_at', 'updated_at'
] as const;

function pickClient(row: any): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const k of CLIENT_KEYS) out[k] = row?.[k] ?? null;
  return out;
}

// Strict address parse: a typo'd key ('postcode') must not silently vanish — the
// identity seed (§1.2) reads these. Returns a GateFail-shaped message on any miss.
function parseAddress(v: unknown): { ok: true; address: Record<string, string | null> | null } | { ok: false; message: string } {
  if (v == null) return { ok: true, address: null };
  if (typeof v !== 'object' || Array.isArray(v)) return { ok: false, message: 'address must be an object' };
  const a = v as Record<string, unknown>;
  for (const k of Object.keys(a)) {
    if (!(ADDRESS_KEYS as readonly string[]).includes(k)) return { ok: false, message: `unknown address key: ${k}` };
  }
  const address: Record<string, string | null> = {};
  for (const k of ADDRESS_KEYS) address[k] = str(a[k]);
  return { ok: true, address };
}

// ONBOARDING STATE IS COMPUTED, NEVER STORED (N14) — the same discipline the viewer-relative
// field state and the agreement block already follow. Evaluated top-down; the first match wins.
// email_delivery is kept SEPARATE on purpose: onboarding progress and deliverability are
// different questions, and one enum carrying both would make a completed-then-bounced client
// look fine.
type OnboardingState = 'completed' | 'expired' | 'reminded' | 'invited' | 'not_started';
function onboardingStateOf(c: any, now = Date.now()): OnboardingState {
  if (c.setup_completed_at) return 'completed';
  if (c.setup_token_expires_at && Date.parse(c.setup_token_expires_at) <= now) return 'expired';
  if (c.setup_reminder_sent_at) return 'reminded';
  if (c.setup_token_hash) return 'invited';
  return 'not_started';
}
function emailDeliveryOf(c: any): 'ok' | 'bounced' {
  return c.email_bounce_at ? 'bounced' : 'ok';
}

// The setup/reset URLs. requestBaseUrl keeps preview and production correct with zero
// code change (landmine 16). The token rides ?t= and the page strips it on first paint.
function setupUrl(req: any, token: string): string { return `${requestBaseUrl(req)}/setup?t=${token}`; }
function resetUrl(req: any, token: string): string { return `${requestBaseUrl(req)}/reset?t=${token}`; }

// '%B %d, %Y' in UTC — the templates render whatever they are handed; the formatting lives here.
function expiresHuman(iso: string): string {
  return new Date(iso).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
}

// Admin-facing onboarding exception notice. Fire-and-forget by construction: sendEmail
// never throws, and no caller's outcome depends on it.
async function alertAdmin(reason: SetupAlertReason, client: any, detail: string | null, req: any) {
  const t = clientSetupAlertEmail({
    reason, client_name: client.name, client_email: client.email,
    detail, console_url: `${requestBaseUrl(req)}/`
  });
  await sendEmail({
    to: ADMIN_NOTIFY_EMAIL, subject: t.subject, html: t.html, text: t.text,
    template_key: 'client_setup_alert', client_id: client.id
  });
}

// Mints a setup token, writes hash+expiry, NULLS BOTH CADENCE STAMPS and re-arms the
// attempt counter. One home for "issue a setup token", used by create-client,
// resend-setup-link and open-to-client's N10 branch. Clearing the stamps is
// load-bearing: a fresh cadence must never inherit a spent stamp (N11 guarantee 2).
async function issueSetupToken(supa: any, clientId: string): Promise<{ token: string; expires_at: string } | null> {
  const token = mintAuthToken();
  const expires_at = tokenExpiry(SETUP_TOKEN_TTL_DAYS);
  const { error } = await supa.from('clients').update({
    setup_token_hash: hashAuthToken(token),
    setup_token_expires_at: expires_at,
    setup_attempts: SETUP_SURNAME_MAX_ATTEMPTS,
    setup_reminder_sent_at: null,
    setup_expiry_notified_at: null
  }).eq('id', clientId);
  return error ? null : { token, expires_at };
}

// Issue + send a password-reset link. Shared by the self-service path (unauthenticated,
// enumeration-silent) and the admin path (send-password-reset). Returns the expiry so the
// admin path can report it; the self-service path discards it.
async function issueAndSendReset(supa: any, req: any, client: any): Promise<{ expires_at: string; message_id: string | null } | null> {
  const token = mintAuthToken();
  const expires_at = tokenExpiry(RESET_TOKEN_TTL_DAYS);
  const { error } = await supa.from('clients').update({
    reset_token_hash: hashAuthToken(token), reset_token_expires_at: expires_at
  }).eq('id', client.id);
  if (error) return null;
  const t = passwordResetEmail({
    client_name: client.name, reset_url: resetUrl(req, token), expires_human: expiresHuman(expires_at)
  });
  const sent = await sendEmail({
    to: client.email, subject: t.subject, html: t.html, text: t.text,
    template_key: 'password_reset', client_id: client.id
  });
  return { expires_at, message_id: sent.message_id };
}

// ---------- handler ----------

export default async function handler(req: any, res: any) {
  const action = (req.query._action as string) ?? 'me';

  // ---- UNAUTHENTICATED (the only three in the system; dispatched before any gate) ----
  if (action === 'redeem-setup' || action === 'request-password-reset' || action === 'redeem-password-reset') {
    if (req.method !== 'POST') return fail(res, 400, 'invalid_input', { message: 'POST required' });
    if (action === 'redeem-setup') return actionRedeemSetup(req, res);
    if (action === 'request-password-reset') return actionRequestPasswordReset(req, res);
    return actionRedeemPasswordReset(req, res);
  }

  if (action === 'me') {
    const user = await requireUser(req);           // setup-gate EXEMPT (canonical table)
    if (!user) return fail(res, 401, 'unauthorized');
    return actionMe(req, res, user);               // GET-reachable; Slice-0 keys preserved
  }

  if (action === 'complete-setup') {
    // setup-gate EXEMPT: this is the action that CLEARS the gate, so it cannot sit behind it.
    const user = await requireUser(req);
    if (!user) return fail(res, 401, 'unauthorized');
    if (req.method !== 'POST') return fail(res, 400, 'invalid_input', { message: 'POST required' });
    return actionCompleteSetup(req, res, user);
  }

  if (action === 'update-account') {
    // GATED (not exempt — an un-set-up account uses complete-setup), either role.
    const user = await requireUser(req);
    if (!user) return fail(res, 401, 'unauthorized');
    if (user.setupRequired) return fail(res, 403, 'setup_required');
    if (req.method !== 'POST') return fail(res, 400, 'invalid_input', { message: 'POST required' });
    return actionUpdateAccount(req, res, user);
  }

  if (action === 'end-session') {
    // ---- Phase 1.4.e REPLACES this stub IN PLACE with `return endSession(req, res);`
    // (the session-close beacon; either role — requireUser + the setup gate inline).
    // Same reserved-branch pattern as jobs.ts's money half (§1.2.2): the dispatch
    // slot exists from day one, answers a canonical 400 until its owner phase lands,
    // and tsc stays green between the phases.
    return fail(res, 400, 'invalid_input', { message: 'action not yet implemented: end-session' });
  }

  // Everything below is admin-only. Phase 1.0's requireAdmin runs the PINNED
  // gate ordering: 401 unauthorized → 403 setup_required (blanket pre-gate) → 403 admin_only.
  const gate = await requireAdmin(req);
  if (!gate.ok) return fail(res, gate.status, gate.error, gate.detail ?? {});
  if (req.method !== 'POST') return fail(res, 400, 'invalid_input', { message: 'POST required' });

  if (action === 'create-client') return actionCreateClient(req, res);
  if (action === 'list-clients') return actionListClients(req, res);
  if (action === 'get-client') return actionGetClient(req, res);
  if (action === 'resend-setup-link') return actionResendSetupLink(req, res);
  if (action === 'send-password-reset') return actionSendPasswordReset(req, res);

  return fail(res, 400, 'invalid_input', { message: `unknown action: ${action}` });
}

// ---------- me (any authenticated caller) ----------
// Slice-0 keys preserved exactly (`userId`, `role`, and the renamed `setupRequired`) so the
// shipped shell keeps working. ADDITIVE for client-role callers: a `client` block carrying the
// CLIENT_KEYS pick-list plus the computed onboarding view — the setup and account screens' own
// profile read, obtained without a new endpoint. An admin caller has no clients row; the key
// is simply absent, which is the honest shape (null would imply a row that failed to load).
async function actionMe(_req: any, res: any, user: AuthedUser) {
  if (user.role !== 'client') return res.status(200).json(user);
  const { data: row, error } = await serviceClient()
    .from('clients').select('*').eq('auth_user_id', user.userId).maybeSingle();
  if (error) return fail(res, 500, 'internal', { message: error.message });
  if (!row) return res.status(200).json(user);   // client claim with no row: 401 is requireClient's job, not me's
  return res.status(200).json({
    ...user,
    client: {
      ...pickClient(row),
      onboarding_state: onboardingStateOf(row),
      email_delivery: emailDeliveryOf(row),
      setup_expires_at: row.setup_token_expires_at ?? null
    }
  });
}

// ---------- create-client (admin) ----------
// Pinned order: auth-user -> clients-row (carrying the setup token). A step-2 failure deletes
// the auth user, so the unique email is never orphan-locked and a retry is always clean.
// NO STRIPE (N15) — stripe_customer_id comes back null and that is the normal state until the
// agree flip. DB is truth; Stripe is a ledger that does not exist yet for this client.
async function actionCreateClient(req: any, res: any) {
  const b = (req.body ?? {}) as Record<string, unknown>;

  // Validation — 400 invalid_input on every miss, before anything external is touched.
  const name = str(b.name);
  if (!name) return fail(res, 400, 'invalid_input', { message: 'name is required' });
  const email = str(b.email)?.toLowerCase() ?? null;   // lowercased once here; inbound-mail matching (1.4) matches lowercased
  if (!email || !EMAIL_RE.test(email)) {
    return fail(res, 400, 'invalid_input', { message: 'a valid email is required' });
  }
  const business = str(b.business);
  const title = str(b.title);
  const phone = str(b.phone);
  const ein = str(b.ein);              // accepted because the admin may already know it; the client owns the final value
  const addr = parseAddress(b.address);
  if (!addr.ok) return fail(res, 400, 'invalid_input', { message: addr.message });

  const supa = serviceClient();

  // STEP 1 — auth user. The password is 32 CSPRNG bytes that NOBODY ever sees: never returned,
  // never stored, never logged. The account is protected by an unguessable secret until the
  // client chooses their own at setup, and signInWithPassword is structurally impossible before
  // then. email_confirm:true keeps the Supabase mailer out of the loop entirely.
  const { data: authData, error: authErr } = await supa.auth.admin.createUser({
    email,
    password: mintUnusablePassword(),
    email_confirm: true,
    app_metadata: { role: 'client', setup_required: true }
  });
  if (authErr || !authData?.user) {
    // NEEDS-VERIFY: GoTrue duplicate-email signal — current error code is 'email_exists' (message match
    // is the fallback). Probed live in Verification V9c.
    const dup = (authErr as any)?.code === 'email_exists' || /already (been )?registered/i.test(authErr?.message ?? '');
    if (dup) return fail(res, 409, 'email_in_use');   // canonical — the UI's field-level signal
    return fail(res, 500, 'internal', { message: `auth user create failed: ${authErr?.message ?? 'no user returned'}` });
  }
  const authUserId = authData.user.id;

  // STEP 2 — clients row, WITH the setup token in the same insert. A clients row can never
  // exist without a live token, so "created but unreachable" is not a representable state.
  const token = mintAuthToken();
  const expires_at = tokenExpiry(SETUP_TOKEN_TTL_DAYS);
  let row: any = null;
  let insErr: any = null;
  for (let attempt = 0; attempt < 3; attempt++) {
    const id = mintId('cus');
    ({ data: row, error: insErr } = await supa
      .from('clients')
      .insert({
        id, auth_user_id: authUserId, name, email, business, title, phone, ein, address: addr.address,
        setup_token_hash: hashAuthToken(token),
        setup_token_expires_at: expires_at,
        setup_attempts: SETUP_SURNAME_MAX_ATTEMPTS
      })
      .select()
      .single());
    if (!insErr) break;
    if (isPkCollision(insErr)) continue;  // id collision -> re-mint (ids.ts's shared predicate)
    break; // any other error (incl. the email unique) — no retry
  }
  if (insErr || !row) {
    // COMPENSATION (step-2 failure): delete the auth user so the email is free for a clean retry.
    const { error: compErr } = await supa.auth.admin.deleteUser(authUserId);
    if (compErr) {
      return fail(res, 500, 'internal', {
        message: `clients insert failed AND auth-user compensation failed — run the residual-orphan probe: ${insErr?.message} / ${compErr.message}`
      });
    }
    if (insErr?.code === '23505') {
      // clients_email_key: a clients row already owns this email. Same canonical signal as the
      // GoTrue duplicate. (clients_setup_token_hash_key cannot collide here — 256 bits, fresh mint.)
      return fail(res, 409, 'email_in_use');
    }
    return fail(res, 500, 'internal', { message: `clients insert failed (auth user cleaned up, retry is safe): ${insErr?.message}` });
  }

  // SEND — a failure here does NOT fail the action: the admin still holds the URL, and email_log
  // has recorded the failure. The link is the deliverable; the email is one way to deliver it.
  const url = setupUrl(req, token);
  const t = clientSetupEmail({
    client_name: name, contractor_name: 'Sean August Horvath',
    setup_url: url, expires_human: expiresHuman(expires_at)
  });
  const sent = await sendEmail({
    to: email, subject: t.subject, html: t.html, text: t.text,
    template_key: 'client_setup', client_id: row.id
  });

  // The URL is revealed exactly ONCE — we store only its hash, so it cannot be shown again.
  // Re-issuing is one click (resend-setup-link) and replaces this link.
  return res.status(200).json({
    client: pickClient(row),
    setup: {
      url,
      expires_at,
      email: { to: email, template_key: 'client_setup', message_id: sent.message_id }
    }
  });
}

// ---------- redeem-setup (UNAUTHENTICATED) ----------
// The four failure modes are distinct on purpose — "expired" and "invalid" carry different
// remedies in the copy, and conflating them would make the client ask Sean for the wrong thing.
// ORDER IS LOAD-BEARING: the CAS-burn happens BEFORE generateLink. A generateLink failure after
// a successful burn strands the client in a state whose recovery already exists (one-click
// re-issue, or self-service reset); a double-redemption is a security hole with no recovery.
async function actionRedeemSetup(req: any, res: any) {
  const b = (req.body ?? {}) as Record<string, unknown>;
  const token = str(b.token);
  const surname = str(b.surname);
  if (!token || !surname) return fail(res, 400, 'invalid_input', { message: 'token and surname are required' });

  const supa = serviceClient();
  const hash = hashAuthToken(token);
  const { data: client, error } = await supa
    .from('clients').select('*').eq('setup_token_hash', hash).maybeSingle();
  if (error) return fail(res, 500, 'internal', { message: error.message });
  // No row = never existed, already redeemed, or superseded by a re-issue. One code for all
  // three: the client's remedy is identical and distinguishing them would leak token state.
  if (!client) return fail(res, 410, 'auth_link_invalid');

  if (client.setup_token_expires_at && Date.parse(client.setup_token_expires_at) <= Date.now()) {
    // The token is NOT nulled at expiry (N11) — it stays as a tombstone precisely so this
    // branch can give the better copy. Expiry is computed in exactly one place: right here.
    return fail(res, 410, 'auth_link_expired');
  }

  if (!surnameMatches(client.name ?? '', surname)) {
    const remaining = Math.max(0, (client.setup_attempts ?? SETUP_SURNAME_MAX_ATTEMPTS) - 1);
    if (remaining === 0) {
      await supa.from('clients')
        .update({ setup_token_hash: null, setup_attempts: null })
        .eq('id', client.id).eq('setup_token_hash', hash);
      await alertAdmin('identity_check_burned', client, null, req);
      return fail(res, 403, 'identity_check_failed', { attempts_remaining: 0 });
    }
    await supa.from('clients').update({ setup_attempts: remaining }).eq('id', client.id);
    // Never name the expected value, never hint at its length or shape.
    return fail(res, 403, 'identity_check_failed', { attempts_remaining: remaining });
  }

  // CAS-BURN. A concurrent second redemption loses the compare-and-swap and gets zero rows,
  // which reads as 410 auth_link_invalid — single-use enforced by the database, not by a
  // read-then-write the two requests could interleave through.
  const { data: burned, error: burnErr } = await supa
    .from('clients')
    .update({ setup_token_hash: null, setup_attempts: null })
    .eq('id', client.id).eq('setup_token_hash', hash)
    .select('id');
  if (burnErr) return fail(res, 500, 'internal', { message: burnErr.message });
  if (!burned || burned.length === 0) return fail(res, 410, 'auth_link_invalid');

  // generateLink GENERATES AND DOES NOT SEND (research memo §2a) — which is why an auth-link
  // flow can exist with no Supabase-platform mailer enabled. The link it returns lives seconds,
  // inside this one request/redirect, so Supabase's GLOBAL email-OTP expiry is irrelevant to it.
  const { data: link, error: linkErr } = await supa.auth.admin.generateLink({
    type: 'magiclink', email: client.email
  });
  if (linkErr || !link?.properties?.action_link) {
    return fail(res, 500, 'internal', { message: `generateLink failed after burn — re-issue the setup link: ${linkErr?.message ?? 'no action_link'}` });
  }
  // token_hash is the explicitly NON-BROWSER exchange: the browser navigates action_link, while a
  // server-side or curl caller POSTs { type:'magiclink', token_hash } to /auth/v1/verify for a JSON
  // token pair. That second path is what makes the curl gate scriptable.
  return res.status(200).json({
    action_link: link.properties.action_link,
    token_hash: link.properties.hashed_token
  });
}

// ---------- complete-setup (JWT, setup-gate EXEMPT) ----------
// ONE clients UPDATE, then ONE GoTrue update, then the send. The DB write goes first because it
// is the one we can compensate by re-running; a GoTrue failure after it leaves a client whose row
// says "done" but whose claim still gates — recoverable by re-submitting, which is why the action
// is idempotent by construction (every write is a full overwrite of known values).
async function actionCompleteSetup(req: any, res: any, user: AuthedUser) {
  const b = (req.body ?? {}) as Record<string, unknown>;
  const supa = serviceClient();

  const { data: client, error: cErr } = await supa
    .from('clients').select('*').eq('auth_user_id', user.userId).maybeSingle();
  if (cErr) return fail(res, 500, 'internal', { message: cErr.message });
  if (!client) return fail(res, 401, 'unauthorized');       // a JWT with no clients row is not a client identity
  if (client.setup_completed_at) return fail(res, 409, 'setup_already_completed');

  // Validate EVERYTHING before anything external moves (§2.4: "nothing external moves before
  // the last check passes"). complete-setup REQUIRES the full set — it must produce a complete
  // account; update-account is the partial-update sibling (N9).
  const email = str(b.email)?.toLowerCase() ?? null;
  if (!email || !EMAIL_RE.test(email)) return fail(res, 400, 'invalid_input', { message: 'a valid email is required' });
  const password = typeof b.new_password === 'string' ? b.new_password : '';
  if (password.length < MIN_PASSWORD_LEN) {
    return fail(res, 400, 'invalid_input', { message: `new_password must be at least ${MIN_PASSWORD_LEN} characters` });
  }
  const name = str(b.name);
  if (!name) return fail(res, 400, 'invalid_input', { message: 'name is required' });
  const addr = parseAddress(b.address);
  if (!addr.ok) return fail(res, 400, 'invalid_input', { message: addr.message });
  const emailChanged = email !== client.email;

  // The email uniqueness pre-check. The clients unique index is the real authority (below);
  // this exists so the common case answers 409 without a failed GoTrue write to unwind.
  if (emailChanged) {
    const { data: taken } = await supa.from('clients').select('id').eq('email', email).neq('id', client.id).maybeSingle();
    if (taken) return fail(res, 409, 'email_in_use');
  }

  const { data: updated, error: uErr } = await supa.from('clients').update({
    email, name,
    business: str(b.business), title: str(b.title), phone: str(b.phone), ein: str(b.ein),
    address: addr.address,
    setup_completed_at: new Date().toISOString(),
    setup_token_hash: null,
    setup_attempts: null
  }).eq('id', client.id).select().single();
  if (uErr || !updated) {
    if ((uErr as any)?.code === '23505') return fail(res, 409, 'email_in_use');
    return fail(res, 500, 'internal', { message: `clients update failed: ${uErr?.message}` });
  }

  // role is RESTATED so the write is correct whether GoTrue merges or replaces app_metadata
  // (needs-verify: current GoTrue merges; restating makes it moot — and never demotes anyone).
  const { error: gErr } = await supa.auth.admin.updateUserById(user.userId, {
    ...(emailChanged ? { email, email_confirm: true } : {}),
    password,
    app_metadata: { role: 'client', setup_required: false }
  });
  if (gErr) {
    const status = (gErr as any)?.status;
    return typeof status === 'number' && status < 500
      ? fail(res, 400, 'invalid_input', { message: gErr.message })   // e.g. GoTrue password-policy rejection
      : fail(res, 500, 'internal', { message: gErr.message });
  }

  // This send is ALSO the deliverability proof for the chosen address: a permanent bounce on it
  // fires the admin alert (§1.4.h), which is the only way to learn the client mistyped their own.
  const t = setupCompleteEmail({
    client_name: updated.name, contractor_name: 'Sean August Horvath',
    email_of_record: email, email_changed: emailChanged, portal_url: `${requestBaseUrl(req)}/`
  });
  await sendEmail({
    to: email, subject: t.subject, html: t.html, text: t.text,
    template_key: 'setup_complete', client_id: updated.id
  });

  // The client MUST then call supabase.auth.refreshSession() — the gate lives in the JWT claims,
  // and the current access token keeps the OLD claims until a refresh (the same seam rule the
  // retired change-password path carried, for the same reason).
  return res.status(200).json({ ok: true, setup_required: false, client: pickClient(updated) });
}

// ---------- update-account (JWT, gated, either role) ----------
// Replaces change-password (N9). Partial updates: at least one key. An ADMIN caller has no
// clients row, so profile keys have nowhere to land and are rejected 400 — his login email stays
// a dashboard concern. Ownership that expires at the end of the first session is not ownership.
async function actionUpdateAccount(req: any, res: any, user: AuthedUser) {
  const b = (req.body ?? {}) as Record<string, unknown>;
  const supa = serviceClient();
  const PROFILE_KEYS = ['email', 'name', 'business', 'title', 'phone', 'address', 'ein'] as const;
  const givenProfile = PROFILE_KEYS.filter((k) => b[k] !== undefined);
  const password = typeof b.new_password === 'string' ? b.new_password : null;
  if (givenProfile.length === 0 && password == null) {
    return fail(res, 400, 'invalid_input', { message: 'at least one of new_password or a profile field is required' });
  }
  if (password != null && password.length < MIN_PASSWORD_LEN) {
    return fail(res, 400, 'invalid_input', { message: `new_password must be at least ${MIN_PASSWORD_LEN} characters` });
  }

  if (user.role !== 'client') {
    if (givenProfile.length > 0) {
      return fail(res, 400, 'invalid_input', { message: 'admin accounts have no client profile; only new_password is accepted' });
    }
    const { error } = await supa.auth.admin.updateUserById(user.userId, {
      password: password!, app_metadata: { role: user.role, setup_required: false }
    });
    if (error) {
      const status = (error as any)?.status;
      return typeof status === 'number' && status < 500
        ? fail(res, 400, 'invalid_input', { message: error.message })
        : fail(res, 500, 'internal', { message: error.message });
    }
    return res.status(200).json({ ok: true });
  }

  const { data: client, error: cErr } = await supa
    .from('clients').select('*').eq('auth_user_id', user.userId).maybeSingle();
  if (cErr) return fail(res, 500, 'internal', { message: cErr.message });
  if (!client) return fail(res, 401, 'unauthorized');

  const patch: Record<string, unknown> = {};
  let email: string | null = null;
  if (b.email !== undefined) {
    email = str(b.email)?.toLowerCase() ?? null;
    if (!email || !EMAIL_RE.test(email)) return fail(res, 400, 'invalid_input', { message: 'a valid email is required' });
    if (email !== client.email) {
      const { data: taken } = await supa.from('clients').select('id').eq('email', email).neq('id', client.id).maybeSingle();
      if (taken) return fail(res, 409, 'email_in_use');
      patch.email = email;
    }
  }
  if (b.name !== undefined) {
    const n = str(b.name);
    if (!n) return fail(res, 400, 'invalid_input', { message: 'name cannot be empty' });
    patch.name = n;
  }
  for (const k of ['business', 'title', 'phone', 'ein'] as const) if (b[k] !== undefined) patch[k] = str(b[k]);
  if (b.address !== undefined) {
    const addr = parseAddress(b.address);
    if (!addr.ok) return fail(res, 400, 'invalid_input', { message: addr.message });
    patch.address = addr.address;
  }

  let row: any = client;
  if (Object.keys(patch).length > 0) {
    const { data: updated, error: uErr } = await supa.from('clients').update(patch).eq('id', client.id).select().single();
    if (uErr || !updated) {
      if ((uErr as any)?.code === '23505') return fail(res, 409, 'email_in_use');
      return fail(res, 500, 'internal', { message: `clients update failed: ${uErr?.message}` });
    }
    row = updated;
  }

  // Same email-change ordering complete-setup runs — ONE shared rule, stated once: the clients
  // row moves first, then the GoTrue identity follows it.
  if (patch.email != null || password != null) {
    const { error: gErr } = await supa.auth.admin.updateUserById(user.userId, {
      ...(patch.email != null ? { email: patch.email as string, email_confirm: true } : {}),
      ...(password != null ? { password } : {}),
      app_metadata: { role: 'client', setup_required: false }
    });
    if (gErr) {
      const status = (gErr as any)?.status;
      return typeof status === 'number' && status < 500
        ? fail(res, 400, 'invalid_input', { message: gErr.message })
        : fail(res, 500, 'internal', { message: gErr.message });
    }
  }
  return res.status(200).json({ ok: true, client: pickClient(row) });
}

// ---------- request-password-reset (UNAUTHENTICATED) ----------
// ALWAYS 200 { ok: true } — matching address, non-matching address, throttled re-request, and a
// failed send alike. There is no 404 and no timing branch worth the name. (The deliberate
// asymmetry with create-client's 409 email_in_use is fine: that action is admin-gated, so
// enumeration through it is moot.) CLIENT ROWS ONLY — the admin has no clients row, so this path
// cannot touch his account at all; his recovery is the Supabase dashboard he owns.
async function actionRequestPasswordReset(req: any, res: any) {
  const b = (req.body ?? {}) as Record<string, unknown>;
  const email = str(b.email)?.toLowerCase() ?? null;
  const ok = { ok: true };
  if (!email || !EMAIL_RE.test(email)) return res.status(200).json(ok);

  const supa = serviceClient();
  const { data: client } = await supa.from('clients').select('*').eq('email', email).maybeSingle();
  if (!client) return res.status(200).json(ok);

  // THROTTLE WITH ZERO EXTRA STATE. "Issued at" is derived exactly, never stored:
  // reset_token_expires_at − RESET_TOKEN_TTL_DAYS. Bounds a mailbomb against a known client to
  // four messages an hour, which protects Resend's free ceiling (goal 7).
  if (client.reset_token_hash && client.reset_token_expires_at) {
    const issuedAt = Date.parse(client.reset_token_expires_at) - RESET_TOKEN_TTL_DAYS * 86_400_000;
    if (Date.now() - issuedAt < RESET_REISSUE_THROTTLE_MINUTES * 60_000) return res.status(200).json(ok);
  }
  await issueAndSendReset(supa, req, client);   // a failure is silent by design — same envelope either way
  return res.status(200).json(ok);
}

// ---------- redeem-password-reset (UNAUTHENTICATED) ----------
// ORDER IS LOAD-BEARING and differs from redeem-setup's for a stated reason: the password write
// precedes generateLink, so a link minted AFTER any session revocation the admin API may perform
// survives it, and the client lands signed in rather than being sent back to type the password
// they just chose. A client who abandoned setup and came here lands signed in with the setup gate
// still armed and goes straight to the setup screen — the designed recovery for that state.
async function actionRedeemPasswordReset(req: any, res: any) {
  const b = (req.body ?? {}) as Record<string, unknown>;
  const token = str(b.token);
  const password = typeof b.new_password === 'string' ? b.new_password : '';
  if (!token) return fail(res, 400, 'invalid_input', { message: 'token is required' });
  if (password.length < MIN_PASSWORD_LEN) {
    return fail(res, 400, 'invalid_input', { message: `new_password must be at least ${MIN_PASSWORD_LEN} characters` });
  }

  const supa = serviceClient();
  const hash = hashAuthToken(token);
  const { data: client, error } = await supa
    .from('clients').select('*').eq('reset_token_hash', hash).maybeSingle();
  if (error) return fail(res, 500, 'internal', { message: error.message });
  if (!client) return fail(res, 410, 'auth_link_invalid');
  if (client.reset_token_expires_at && Date.parse(client.reset_token_expires_at) <= Date.now()) {
    return fail(res, 410, 'auth_link_expired');
  }

  const { data: burned, error: burnErr } = await supa
    .from('clients')
    .update({ reset_token_hash: null, reset_token_expires_at: null })
    .eq('id', client.id).eq('reset_token_hash', hash)
    .select('id');
  if (burnErr) return fail(res, 500, 'internal', { message: burnErr.message });
  if (!burned || burned.length === 0) return fail(res, 410, 'auth_link_invalid');

  const { error: gErr } = await supa.auth.admin.updateUserById(client.auth_user_id, {
    password,
    app_metadata: { role: 'client', setup_required: client.setup_completed_at ? false : true }
  });
  if (gErr) {
    const status = (gErr as any)?.status;
    return typeof status === 'number' && status < 500
      ? fail(res, 400, 'invalid_input', { message: gErr.message })
      : fail(res, 500, 'internal', { message: gErr.message });
  }

  const { data: link, error: linkErr } = await supa.auth.admin.generateLink({
    type: 'magiclink', email: client.email
  });
  if (linkErr || !link?.properties?.action_link) {
    // The password IS changed at this point — say so, because "try again" would be wrong advice.
    return fail(res, 500, 'internal', { message: `password updated but generateLink failed — sign in with the new password: ${linkErr?.message ?? 'no action_link'}` });
  }
  return res.status(200).json({
    action_link: link.properties.action_link,
    token_hash: link.properties.hashed_token,
    setup_required: !client.setup_completed_at
  });
}

// ---------- resend-setup-link (admin) ----------
// LEGAL ONLY WHILE setup_completed_at IS NULL. After setup the client owns the address, and an
// admin action that could re-key a live account by handing out a fresh entry link is precisely
// the thing not to build. `email` present ALSO corrects clients.email AND the GoTrue identity —
// the wrong-address fix, admin-side, which is the whole reason the mistyped email stopped being
// an unrecoverable defect class. `send:false` mints and reveals without sending, for the admin
// who would rather paste the link into his own thread.
async function actionResendSetupLink(req: any, res: any) {
  const b = (req.body ?? {}) as Record<string, unknown>;
  const clientId = str(b.client_id);
  if (!clientId) return fail(res, 400, 'invalid_input', { message: 'client_id is required' });
  const doSend = b.send === undefined ? true : b.send === true;

  const supa = serviceClient();
  const { data: client, error } = await supa.from('clients').select('*').eq('id', clientId).maybeSingle();
  if (error) return fail(res, 500, 'internal', { message: error.message });
  if (!client) return fail(res, 404, 'not_found');
  if (client.setup_completed_at) return fail(res, 409, 'setup_already_completed');

  let email = client.email;
  if (b.email !== undefined) {
    const next = str(b.email)?.toLowerCase() ?? null;
    if (!next || !EMAIL_RE.test(next)) return fail(res, 400, 'invalid_input', { message: 'a valid email is required' });
    if (next !== client.email) {
      const { data: taken } = await supa.from('clients').select('id').eq('email', next).neq('id', client.id).maybeSingle();
      if (taken) return fail(res, 409, 'email_in_use');
      const { error: uErr } = await supa.from('clients').update({ email: next, email_bounce_at: null }).eq('id', client.id);
      if (uErr) {
        if ((uErr as any)?.code === '23505') return fail(res, 409, 'email_in_use');
        return fail(res, 500, 'internal', { message: uErr.message });
      }
      const { error: gErr } = await supa.auth.admin.updateUserById(client.auth_user_id, { email: next, email_confirm: true });
      if (gErr) return fail(res, 500, 'internal', { message: `clients.email moved but the GoTrue identity did not — identity drift, see the residual-orphan probe: ${gErr.message}` });
      email = next;
    }
  }

  const issued = await issueSetupToken(supa, client.id);
  if (!issued) return fail(res, 500, 'internal', { message: 'setup token issue failed' });

  let message_id: string | null = null;
  if (doSend) {
    const t = clientSetupEmail({
      client_name: client.name, contractor_name: 'Sean August Horvath',
      setup_url: setupUrl(req, issued.token), expires_human: expiresHuman(issued.expires_at)
    });
    const sent = await sendEmail({
      to: email, subject: t.subject, html: t.html, text: t.text,
      template_key: 'client_setup', client_id: client.id
    });
    message_id = sent.message_id;
  }
  return res.status(200).json({
    setup: {
      url: setupUrl(req, issued.token),
      expires_at: issued.expires_at,
      email: doSend ? { to: email, template_key: 'client_setup', message_id } : null
    }
  });
}

// ---------- send-password-reset (admin) ----------
// RENAMED from reset-client-password: the action no longer resets a password, so keeping the old
// name would ship a name that lies about what the endpoint does. It sends the SAME password_reset
// link the self-service path sends, to the address of record, and CANNOT retarget an address.
// It exists because "my client can't find the email" is a real operator moment.
async function actionSendPasswordReset(req: any, res: any) {
  const b = (req.body ?? {}) as Record<string, unknown>;
  const clientId = str(b.client_id);
  if (!clientId) return fail(res, 400, 'invalid_input', { message: 'client_id is required' });
  const supa = serviceClient();
  const { data: client, error } = await supa.from('clients').select('*').eq('id', clientId).maybeSingle();
  if (error) return fail(res, 500, 'internal', { message: error.message });
  if (!client) return fail(res, 404, 'not_found');
  const issued = await issueAndSendReset(supa, req, client);
  if (!issued) return fail(res, 500, 'internal', { message: 'reset token issue failed' });
  return res.status(200).json({ ok: true, expires_at: issued.expires_at, email: { to: client.email, template_key: 'password_reset', message_id: issued.message_id } });
}

// ---------- list-clients (admin) ----------
// Envelope (seam): { clients: [ { id, name, business, email, job_count, onboarding_state,
//   email_delivery, setup_expires_at, last_sign_in_at, created_at } ] }.
// job_count via the PostgREST embedded count — one query, no N+1. NEEDS-VERIFY (shape, not
// availability): `jobs(count)` returns jobs:[{count:n}]; the `?? 0` coalesce makes the just-created
// zero-job client correct even if an empty embed ever returns [].
// The ONE extra listUsers call per dashboard load is accepted at solo-operator scale and stated
// rather than hidden: last_sign_in_at answers "has this person ever signed in?", and a client who
// completed setup and never returned is a different problem from one who never set up.
async function actionListClients(_req: any, res: any) {
  const supa = serviceClient();
  const { data, error } = await supa
    .from('clients')
    .select('id, name, business, email, created_at, setup_completed_at, setup_token_hash, setup_token_expires_at, setup_reminder_sent_at, email_bounce_at, auth_user_id, jobs(count)')
    .order('created_at', { ascending: false });
  if (error) return fail(res, 500, 'internal', { message: error.message });

  const signInById = new Map<string, string | null>();
  const { data: users, error: uErr } = await supa.auth.admin.listUsers({ page: 1, perPage: 1000 });
  if (uErr) return fail(res, 500, 'internal', { message: uErr.message });
  for (const u of users?.users ?? []) signInById.set(u.id, (u as any).last_sign_in_at ?? null);

  const clients = (data ?? []).map((r: any) => ({
    id: r.id,
    name: r.name,
    business: r.business,
    email: r.email,
    job_count: r.jobs?.[0]?.count ?? 0,
    onboarding_state: onboardingStateOf(r),
    email_delivery: emailDeliveryOf(r),
    setup_expires_at: r.setup_token_expires_at ?? null,
    last_sign_in_at: signInById.get(r.auth_user_id) ?? null,
    created_at: r.created_at
  }));
  return res.status(200).json({ clients });
}

// ---------- get-client (admin) ----------
// Envelope (seam): { client: {…CLIENT_KEYS…}, onboarding: {…}, jobs: [ … ] }.
// The bounce REASON needs no column of its own: it is read from the newest bounced email_log row,
// which §1.4.h already writes.
async function actionGetClient(req: any, res: any) {
  const b = (req.body ?? {}) as Record<string, unknown>;
  const clientId = str(b.client_id);
  if (!clientId) return fail(res, 400, 'invalid_input', { message: 'client_id is required' });
  const supa = serviceClient();
  const { data: client, error } = await supa.from('clients').select('*').eq('id', clientId).maybeSingle();
  if (error) return fail(res, 500, 'internal', { message: error.message });
  if (!client) return fail(res, 404, 'not_found');

  const { data: jobs, error: jErr } = await supa
    .from('jobs')
    .select('id, title, status, total_cents, updated_at')
    .eq('client_id', clientId)
    .order('updated_at', { ascending: false });
  if (jErr) return fail(res, 500, 'internal', { message: jErr.message });

  let last_sign_in_at: string | null = null;
  if (client.auth_user_id) {
    const { data: u } = await supa.auth.admin.getUserById(client.auth_user_id);
    last_sign_in_at = (u?.user as any)?.last_sign_in_at ?? null;
  }

  let bounce: { at: string; reason: string | null } | null = null;
  if (client.email_bounce_at) {
    const { data: row } = await supa
      .from('email_log')
      .select('created_at, payload')
      .eq('client_id', clientId).eq('status', 'bounced')
      .order('created_at', { ascending: false }).limit(1).maybeSingle();
    bounce = { at: client.email_bounce_at, reason: (row?.payload as any)?.data?.reason ?? null };
  }

  return res.status(200).json({
    client: pickClient(client),
    onboarding: {
      state: onboardingStateOf(client),
      email_delivery: emailDeliveryOf(client),
      setup_expires_at: client.setup_token_expires_at ?? null,
      setup_reminder_sent_at: client.setup_reminder_sent_at ?? null,
      setup_expiry_notified_at: client.setup_expiry_notified_at ?? null,
      setup_completed_at: client.setup_completed_at ?? null,
      last_sign_in_at,
      bounce
    },
    jobs: jobs ?? []
  });
}
```

Commit: `git add api/auth.ts && git commit -m "feat(auth): client accounts, onboarding & account self-service — 12 actions, setup-link redemption, self-service reset, computed console states [Slice 1 / Phase 1.1]"` — then push `dev` (the preview deploy is what Verification drives).

**Role/gate table (per action; codes ONLY from the canonical table):**

| action | method | gate | canonical errors it can return |
|---|---|---|---|
| `me` | GET or POST | `requireUser`; EXEMPT from the setup gate | `401` · `500 internal` |
| `create-client` | POST | `requireAdmin` (setup pre-gate → role gate) | `401` · `403` both · `400 invalid_input` · `409 email_in_use` · `500 internal` |
| `list-clients` | POST | `requireAdmin` (setup pre-gate → role gate) | `401` · `403` both · `500 internal` |
| `get-client` | POST | `requireAdmin` (setup pre-gate → role gate) | `401` · `403` both · `400` · `404 not_found` · `500 internal` |
| `resend-setup-link` | POST | `requireAdmin` (setup pre-gate → role gate) | `401` · `403` both · `400` · `404 not_found` · `409 email_in_use` · `409 setup_already_completed` · `500 internal` |
| `send-password-reset` | POST | `requireAdmin` (setup pre-gate → role gate) | `401` · `403` both · `400` · `404 not_found` · `500 internal` |
| `redeem-setup` | POST | **none (unauthenticated — one of the ONLY three such actions in the system)** | `400 invalid_input` · `403 identity_check_failed` · `410 auth_link_invalid` · `410 auth_link_expired` · `500 internal` |
| `complete-setup` | POST | `requireUser`; EXEMPT from the setup gate (it is what CLEARS it) | `401` · `400 invalid_input` · `409 email_in_use` · `409 setup_already_completed` · `500 internal` |
| `update-account` | POST | `requireUser` + the setup gate, either role | `401` · `403 setup_required` · `400 invalid_input` · `409 email_in_use` · `500 internal` |
| `request-password-reset` | POST | **none (unauthenticated)** | **`200` always** — no error is reachable by design |
| `redeem-password-reset` | POST | **none (unauthenticated)** | `400 invalid_input` · `410 auth_link_invalid` · `410 auth_link_expired` · `500 internal` |
| `end-session` | POST | `requireUser` + the setup gate, either role (Phase 1.4.e replaces the 1.1 stub; until then the action returns 400 `invalid_input`) | `401` · `403 setup_required` · `500 internal` |

("`403` both" = `setup_required` first, then `admin_only` — the pinned ordering above. Tenant existence-hiding is not in play here: every client-data read is admin-gated, so `404 not_found` on an unknown `client_id` is plain, not a tenant mask. The three unauthenticated actions never reach a gate, which is why `401` is absent from their rows.)

**Verification** (curl-driven against the deployed preview — `https://dev.contract.august.style`, landmine 16; run from the repo root; every command is self-contained with inline re-sourcing + non-empty guards per landmine 25 — the admin JWT is deliberately RE-MINTED inside each command rather than recorded, because it expires; cross-step values that must survive tool-calls are UPSERTed as `SLICE1_TEST_*` lines in **`.gate-scratch`**, which the run's own rollback deletes. **Key sourcing:** `.env.reference` names every Vercel scope value with a `DEV_` / `PREVIEW_` / `PROD_` prefix, so an exact-match lookup can never return the wrong scope — Slice-1 work runs against the deployed dev preview, which Vercel serves from the PREVIEW scope, so it reads the `PREVIEW_` rows throughout — never `DEV_`, which is Vercel's DEVELOPMENT scope for `vercel dev`/localhost and is never exercised here; names that are NOT scope values (`SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_DB_PASS`, `ADMIN_*`, `CLOUDFLARE_*`, `GOOGLE_PLACES_API_KEY`) stay bare.)

**The scratch keys this phase owns:** `SLICE1_TEST_CLIENT_ID` · `SLICE1_TEST_CLIENT_EMAIL` · `SLICE1_TEST_SETUP_TOKEN` · `SLICE1_TEST_CLIENT_PW`. (`SLICE1_TEST_TEMP_PW` and `SLICE1_TEST_STRIPE_CUS` are RETIRED — no temp password exists and no Stripe customer is created here.)

**V1 — the deploy probe.** Re-runnable; the OLD deploy answers `400 unknown action`, the new one answers `401` (list-clients exists but the call is tokenless). Re-run until 401 (preview deploys land in ~1min):
```bash
curl -s -X POST 'https://dev.contract.august.style/api/auth?_action=list-clients' -w '\nHTTP:%{http_code}\n'
# EXPECT: {"error":"unauthorized"} HTTP:401   (a 400 body naming "unknown action" = old deploy still serving; re-run)
```

**V2 — create-client, full profile → capture the setup token.** One chained command (landmine 25a): mint the admin JWT → create → guard → UPSERT the test values. **The `t=` query param IS the token** — this is the only moment it is ever visible:
```bash
SUPABASE_URL=$(grep -m1 '^PREVIEW_SUPABASE_URL=' .env.reference | cut -d= -f2-); \
PUB=$(grep -m1 '^SUPABASE_PUBLISHABLE_KEY=' .env.reference | cut -d= -f2-); \
ADMIN_EMAIL=$(grep -m1 '^ADMIN_EMAIL=' .env.reference | cut -d= -f2-); \
ADMIN_PASS=$(grep -m1 '^ADMIN_PASS=' .env.reference | cut -d= -f2-); \
[ -n "$SUPABASE_URL" ] && [ -n "$PUB" ] && [ -n "$ADMIN_EMAIL" ] && [ -n "$ADMIN_PASS" ] || { echo "missing base values in .env.reference"; exit 1; }; \
JWT=$(curl -s -X POST "$SUPABASE_URL/auth/v1/token?grant_type=password" -H "apikey: $PUB" -H "Content-Type: application/json" \
  -d "$(jq -n --arg e "$ADMIN_EMAIL" --arg p "$ADMIN_PASS" '{email:$e,password:$p}')" | jq -r '.access_token'); \
[ -n "$JWT" ] && [ "$JWT" != null ] || { echo "admin password-grant failed"; exit 1; }; \
TEST_EMAIL="slice1-probe+$(date +%s)@august.style"; \
RESP=$(curl -s -X POST 'https://dev.contract.august.style/api/auth?_action=create-client' \
  -H "Authorization: Bearer $JWT" -H "Content-Type: application/json" \
  -d "{\"name\":\"Probe Client\",\"email\":\"$TEST_EMAIL\",\"business\":\"Probe Co\",\"title\":\"Owner\",\"phone\":\"+1 555 0100\",\"ein\":\"12-3456789\",\"address\":{\"line1\":\"12 Main St\",\"city\":\"Austin\",\"state\":\"TX\",\"postal_code\":\"78701\",\"country\":\"US\"}}"); \
CID=$(echo "$RESP" | jq -r '.client.id'); \
STOK=$(echo "$RESP" | jq -r '.setup.url' | sed -n 's/.*[?&]t=\([^&]*\).*/\1/p'); \
{ [ -n "$CID" ] && [ "$CID" != null ] && [ -n "$STOK" ]; } || { echo "create-client failed: $RESP"; exit 1; }; \
{ grep -vE '^(SLICE1_TEST_CLIENT_ID|SLICE1_TEST_CLIENT_EMAIL|SLICE1_TEST_SETUP_TOKEN)=' .gate-scratch 2>/dev/null || true; \
  printf 'SLICE1_TEST_CLIENT_ID=%s\nSLICE1_TEST_CLIENT_EMAIL=%s\nSLICE1_TEST_SETUP_TOKEN=%s\n' "$CID" "$TEST_EMAIL" "$STOK"; \
} > .gate-scratch.tmp && mv .gate-scratch.tmp .gate-scratch; \
echo "$RESP" | jq '{id: .client.id, ein: .client.ein, stripe: .client.stripe_customer_id, expires: .setup.expires_at, mail: .setup.email.message_id, token_len: (.setup.url | capture("t=(?<t>[^&]*)").t | length)}'
# EXPECT: id "cus_" + 14 Crockford chars; ein "12-3456789"; stripe NULL (N15 — normal, NOT a
#   half-created row); expires ~12 days out; mail a Resend id; token_len 43.
# EXPECT the response contains NO temp_password and NO must_change_password key at all.
```

**V3 — redeem-setup NEGATIVES, in order** (bad token · wrong surname with the countdown · the fifth attempt burning the token · the burned token). This is the security core of the phase, so it is probed before the happy path:
```bash
STOK=$(grep -m1 '^SLICE1_TEST_SETUP_TOKEN=' .gate-scratch 2>/dev/null | cut -d= -f2-); \
[ -n "$STOK" ] || { echo "SLICE1_TEST_SETUP_TOKEN missing — V2 did not record"; exit 1; }; \
A='https://dev.contract.august.style/api/auth?_action=redeem-setup'; \
curl -s -X POST "$A" -H 'Content-Type: application/json' -d '{"token":"not-a-real-token","surname":"Client"}' -w ' HTTP:%{http_code}\n'; \
curl -s -X POST "$A" -H 'Content-Type: application/json' -d "{\"token\":\"$STOK\"}" -w ' HTTP:%{http_code}\n'; \
for i in 1 2 3 4 5; do \
  curl -s -X POST "$A" -H 'Content-Type: application/json' -d "{\"token\":\"$STOK\",\"surname\":\"Wrong\"}" -w " HTTP:%{http_code}  (attempt $i)\n"; \
done; \
curl -s -X POST "$A" -H 'Content-Type: application/json' -d "{\"token\":\"$STOK\",\"surname\":\"Client\"}" -w ' HTTP:%{http_code}\n'
# EXPECT 1: {"error":"auth_link_invalid"} HTTP:410            (a hash that matches no row)
# EXPECT 2: {"error":"invalid_input",...} HTTP:400            (surname missing)
# EXPECT the five: attempts_remaining 4,3,2,1,0 — all HTTP:403 identity_check_failed.
#   The FIFTH burns the token AND mails client_setup_alert (reason identity_check_burned) to
#   ADMIN_NOTIFY_EMAIL — confirm that message at the one inbox-proof sitting.
# EXPECT last: {"error":"auth_link_invalid"} HTTP:410         (burned; the correct surname is now moot)
# The token is now DEAD by design — V4 re-issues before the happy path.
```

**V4 — re-issue, then the redeem happy path → a real client session.** `resend-setup-link` mints a fresh token; the surname exchange returns `action_link` + `token_hash`; the **`token_hash` is the scriptable exchange** (`POST $SUPABASE_URL/auth/v1/verify`) that a curl gate can use where a browser would navigate `action_link`:
```bash
SUPABASE_URL=$(grep -m1 '^PREVIEW_SUPABASE_URL=' .env.reference | cut -d= -f2-); \
PUB=$(grep -m1 '^SUPABASE_PUBLISHABLE_KEY=' .env.reference | cut -d= -f2-); \
ADMIN_EMAIL=$(grep -m1 '^ADMIN_EMAIL=' .env.reference | cut -d= -f2-); \
ADMIN_PASS=$(grep -m1 '^ADMIN_PASS=' .env.reference | cut -d= -f2-); \
CID=$(grep -m1 '^SLICE1_TEST_CLIENT_ID=' .gate-scratch 2>/dev/null | cut -d= -f2-); \
[ -n "$SUPABASE_URL" ] && [ -n "$PUB" ] && [ -n "$ADMIN_EMAIL" ] && [ -n "$ADMIN_PASS" ] && [ -n "$CID" ] || { echo "missing values"; exit 1; }; \
JWT=$(curl -s -X POST "$SUPABASE_URL/auth/v1/token?grant_type=password" -H "apikey: $PUB" -H "Content-Type: application/json" \
  -d "$(jq -n --arg e "$ADMIN_EMAIL" --arg p "$ADMIN_PASS" '{email:$e,password:$p}')" | jq -r '.access_token'); \
[ -n "$JWT" ] && [ "$JWT" != null ] || { echo "admin password-grant failed"; exit 1; }; \
STOK=$(curl -s -X POST 'https://dev.contract.august.style/api/auth?_action=resend-setup-link' \
  -H "Authorization: Bearer $JWT" -H 'Content-Type: application/json' -d "{\"client_id\":\"$CID\"}" \
  | jq -r '.setup.url' | sed -n 's/.*[?&]t=\([^&]*\).*/\1/p'); \
[ -n "$STOK" ] || { echo "resend-setup-link failed"; exit 1; }; \
{ grep -v '^SLICE1_TEST_SETUP_TOKEN=' .gate-scratch 2>/dev/null || true; printf 'SLICE1_TEST_SETUP_TOKEN=%s\n' "$STOK"; } > .gate-scratch.tmp && mv .gate-scratch.tmp .gate-scratch; \
RED=$(curl -s -X POST 'https://dev.contract.august.style/api/auth?_action=redeem-setup' \
  -H 'Content-Type: application/json' -d "{\"token\":\"$STOK\",\"surname\":\"Client\"}"); \
TH=$(echo "$RED" | jq -r '.token_hash'); \
[ -n "$TH" ] && [ "$TH" != null ] || { echo "redeem-setup failed: $RED"; exit 1; }; \
CJWT=$(curl -s -X POST "$SUPABASE_URL/auth/v1/verify" -H "apikey: $PUB" -H 'Content-Type: application/json' \
  -d "$(jq -n --arg t "$TH" '{type:"magiclink",token_hash:$t}')" | jq -r '.access_token'); \
[ -n "$CJWT" ] && [ "$CJWT" != null ] || { echo "token_hash exchange failed"; exit 1; }; \
echo "$RED" | jq '{has_action_link: (.action_link != null), has_token_hash: (.token_hash != null)}'; \
curl -s 'https://dev.contract.august.style/api/auth?_action=me' -H "Authorization: Bearer $CJWT" | jq '{role, setupRequired, ein: .client.ein, state: .client.onboarding_state}'
# EXPECT: both link fields present.
# EXPECT: {"role":"client","setupRequired":true,"ein":"12-3456789","state":"invited"}
#   — a live client session obtained WITHOUT any password ever existing. That is the design.
```

**V5 — the gate walk: armed → cleared.** Prove the blanket 403 fires before the role gate, prove `complete-setup` clears it, prove the chosen password signs in and the ROLE gate is what answers afterwards:
```bash
SUPABASE_URL=$(grep -m1 '^PREVIEW_SUPABASE_URL=' .env.reference | cut -d= -f2-); \
PUB=$(grep -m1 '^SUPABASE_PUBLISHABLE_KEY=' .env.reference | cut -d= -f2-); \
STOK=$(grep -m1 '^SLICE1_TEST_SETUP_TOKEN=' .gate-scratch 2>/dev/null | cut -d= -f2-); \
TEST_EMAIL=$(grep -m1 '^SLICE1_TEST_CLIENT_EMAIL=' .gate-scratch 2>/dev/null | cut -d= -f2-); \
[ -n "$SUPABASE_URL" ] && [ -n "$PUB" ] && [ -n "$STOK" ] && [ -n "$TEST_EMAIL" ] || { echo "missing values"; exit 1; }; \
TH=$(curl -s -X POST 'https://dev.contract.august.style/api/auth?_action=redeem-setup' -H 'Content-Type: application/json' \
  -d "{\"token\":\"$STOK\",\"surname\":\"Client\"}" | jq -r '.token_hash'); \
[ -n "$TH" ] && [ "$TH" != null ] || { echo "redeem failed (token already burned by V4? re-run V4)"; exit 1; }; \
CJWT=$(curl -s -X POST "$SUPABASE_URL/auth/v1/verify" -H "apikey: $PUB" -H 'Content-Type: application/json' \
  -d "$(jq -n --arg t "$TH" '{type:"magiclink",token_hash:$t}')" | jq -r '.access_token'); \
curl -s -X POST 'https://dev.contract.august.style/api/auth?_action=list-clients' -H "Authorization: Bearer $CJWT" -w ' HTTP:%{http_code}\n'; \
NEW_PW="probe-$(openssl rand -hex 8)-Aa"; \
curl -s -X POST 'https://dev.contract.august.style/api/auth?_action=complete-setup' -H "Authorization: Bearer $CJWT" \
  -H 'Content-Type: application/json' \
  -d "$(jq -n --arg e "$TEST_EMAIL" --arg p "$NEW_PW" '{email:$e,new_password:$p,name:"Probe Client",business:"Probe Co",title:"Owner",phone:"+1 555 0100",ein:"98-7654321"}')" \
  -w ' HTTP:%{http_code}\n' | head -c 400; echo; \
{ grep -v '^SLICE1_TEST_CLIENT_PW=' .gate-scratch 2>/dev/null || true; printf 'SLICE1_TEST_CLIENT_PW=%s\n' "$NEW_PW"; } > .gate-scratch.tmp && mv .gate-scratch.tmp .gate-scratch; \
CJWT2=$(curl -s -X POST "$SUPABASE_URL/auth/v1/token?grant_type=password" -H "apikey: $PUB" -H 'Content-Type: application/json' \
  -d "$(jq -n --arg e "$TEST_EMAIL" --arg p "$NEW_PW" '{email:$e,password:$p}')" | jq -r '.access_token'); \
[ -n "$CJWT2" ] && [ "$CJWT2" != null ] || { echo "sign-in with the CHOSEN password failed"; exit 1; }; \
curl -s 'https://dev.contract.august.style/api/auth?_action=me' -H "Authorization: Bearer $CJWT2" | jq '{role, setupRequired, ein: .client.ein, state: .client.onboarding_state}'; \
curl -s -X POST 'https://dev.contract.august.style/api/auth?_action=list-clients' -H "Authorization: Bearer $CJWT2" -w ' HTTP:%{http_code}\n'
# EXPECT 1: {"error":"setup_required"} HTTP:403   (the blanket gate fires BEFORE the role gate)
# EXPECT 2: {"ok":true,"setup_required":false,"client":{…}} HTTP:200
# EXPECT 3: {"role":"client","setupRequired":false,"ein":"98-7654321","state":"completed"}
#   — the CLIENT's ein overwrote the admin's starting value, and role SURVIVED the app_metadata
#   write (if role came back null/admin the merge assumption broke: STOP).
# EXPECT 4: {"error":"admin_only"} HTTP:403       (gate cleared -> the ROLE gate now answers)
# ALSO: a second complete-setup with the same JWT -> {"error":"setup_already_completed"} HTTP:409.
```

**V6 — `update-account`: the client owns the account after setup too.** Password change, then an email-of-record change, then the `409 email_in_use` collision against a second client:
```bash
SUPABASE_URL=$(grep -m1 '^PREVIEW_SUPABASE_URL=' .env.reference | cut -d= -f2-); \
PUB=$(grep -m1 '^SUPABASE_PUBLISHABLE_KEY=' .env.reference | cut -d= -f2-); \
ADMIN_EMAIL=$(grep -m1 '^ADMIN_EMAIL=' .env.reference | cut -d= -f2-); \
ADMIN_PASS=$(grep -m1 '^ADMIN_PASS=' .env.reference | cut -d= -f2-); \
TEST_EMAIL=$(grep -m1 '^SLICE1_TEST_CLIENT_EMAIL=' .gate-scratch 2>/dev/null | cut -d= -f2-); \
CPW=$(grep -m1 '^SLICE1_TEST_CLIENT_PW=' .gate-scratch 2>/dev/null | cut -d= -f2-); \
[ -n "$SUPABASE_URL" ] && [ -n "$PUB" ] && [ -n "$TEST_EMAIL" ] && [ -n "$CPW" ] || { echo "missing values"; exit 1; }; \
CJWT=$(curl -s -X POST "$SUPABASE_URL/auth/v1/token?grant_type=password" -H "apikey: $PUB" -H 'Content-Type: application/json' \
  -d "$(jq -n --arg e "$TEST_EMAIL" --arg p "$CPW" '{email:$e,password:$p}')" | jq -r '.access_token'); \
[ -n "$CJWT" ] && [ "$CJWT" != null ] || { echo "client sign-in failed"; exit 1; }; \
PW2="probe2-$(openssl rand -hex 8)-Aa"; \
curl -s -X POST 'https://dev.contract.august.style/api/auth?_action=update-account' -H "Authorization: Bearer $CJWT" \
  -H 'Content-Type: application/json' -d "$(jq -n --arg p "$PW2" '{new_password:$p}')" -w ' HTTP:%{http_code}\n' | head -c 200; echo; \
NEW_EMAIL="slice1-moved+$(date +%s)@august.style"; \
curl -s -X POST 'https://dev.contract.august.style/api/auth?_action=update-account' -H "Authorization: Bearer $CJWT" \
  -H 'Content-Type: application/json' -d "$(jq -n --arg e "$NEW_EMAIL" '{email:$e}')" -w ' HTTP:%{http_code}\n' | head -c 200; echo; \
CJWT3=$(curl -s -X POST "$SUPABASE_URL/auth/v1/token?grant_type=password" -H "apikey: $PUB" -H 'Content-Type: application/json' \
  -d "$(jq -n --arg e "$NEW_EMAIL" --arg p "$PW2" '{email:$e,password:$p}')" | jq -r '.access_token'); \
[ -n "$CJWT3" ] && [ "$CJWT3" != null ] || { echo "sign-in at the NEW address failed — the GoTrue identity did not follow clients.email"; exit 1; }; \
{ grep -vE '^(SLICE1_TEST_CLIENT_EMAIL|SLICE1_TEST_CLIENT_PW)=' .gate-scratch 2>/dev/null || true; \
  printf 'SLICE1_TEST_CLIENT_EMAIL=%s\nSLICE1_TEST_CLIENT_PW=%s\n' "$NEW_EMAIL" "$PW2"; } > .gate-scratch.tmp && mv .gate-scratch.tmp .gate-scratch; \
JWT=$(curl -s -X POST "$SUPABASE_URL/auth/v1/token?grant_type=password" -H "apikey: $PUB" -H 'Content-Type: application/json' \
  -d "$(jq -n --arg e "$ADMIN_EMAIL" --arg p "$ADMIN_PASS" '{email:$e,password:$p}')" | jq -r '.access_token'); \
OTHER="slice1-other+$(date +%s)@august.style"; \
curl -s -X POST 'https://dev.contract.august.style/api/auth?_action=create-client' -H "Authorization: Bearer $JWT" \
  -H 'Content-Type: application/json' -d "{\"name\":\"Other Client\",\"email\":\"$OTHER\"}" | jq -r '.client.id' > /dev/null; \
curl -s -X POST 'https://dev.contract.august.style/api/auth?_action=update-account' -H "Authorization: Bearer $CJWT3" \
  -H 'Content-Type: application/json' -d "$(jq -n --arg e "$OTHER" '{email:$e}')" -w ' HTTP:%{http_code}\n'
# EXPECT 1: {"ok":true} HTTP:200                       (password changed)
# EXPECT 2: {"ok":true,"client":{…}} HTTP:200          (email of record moved)
# EXPECT 3: sign-in at the NEW address succeeds        (GoTrue identity followed the clients row)
# EXPECT 4: {"error":"email_in_use"} HTTP:409          (collision against the second client)
# ALSO: the ADMIN calling update-account with a profile key -> 400 invalid_input (he has no clients row).
```

**V7 — the reset round trip, including the enumeration posture and the throttle:**
```bash
SUPABASE_URL=$(grep -m1 '^PREVIEW_SUPABASE_URL=' .env.reference | cut -d= -f2-); \
SECRET=$(grep -m1 '^PREVIEW_SUPABASE_SECRET_KEY=' .env.reference | cut -d= -f2-); \
PUB=$(grep -m1 '^SUPABASE_PUBLISHABLE_KEY=' .env.reference | cut -d= -f2-); \
TEST_EMAIL=$(grep -m1 '^SLICE1_TEST_CLIENT_EMAIL=' .gate-scratch 2>/dev/null | cut -d= -f2-); \
CID=$(grep -m1 '^SLICE1_TEST_CLIENT_ID=' .gate-scratch 2>/dev/null | cut -d= -f2-); \
[ -n "$SUPABASE_URL" ] && [ -n "$SECRET" ] && [ -n "$PUB" ] && [ -n "$TEST_EMAIL" ] && [ -n "$CID" ] || { echo "missing values"; exit 1; }; \
R='https://dev.contract.august.style/api/auth?_action=request-password-reset'; \
curl -s -X POST "$R" -H 'Content-Type: application/json' -d '{"email":"nobody-here-at-all@august.style"}' -w ' HTTP:%{http_code}\n'; \
curl -s -X POST "$R" -H 'Content-Type: application/json' -d "$(jq -n --arg e "$TEST_EMAIL" '{email:$e}')" -w ' HTTP:%{http_code}\n'; \
curl -s -X POST "$R" -H 'Content-Type: application/json' -d "$(jq -n --arg e "$TEST_EMAIL" '{email:$e}')" -w ' HTTP:%{http_code}\n'; \
curl -s "$SUPABASE_URL/rest/v1/email_log?client_id=eq.$CID&template_key=eq.password_reset&select=id" \
  -H "apikey: $SECRET" -H "Authorization: Bearer $SECRET" | jq 'length'
# EXPECT all three: {"ok":true} HTTP:200 — identical for a bogus address, a real one, and the
#   throttled re-request. That IS the enumeration posture; there is nothing to compare.
# EXPECT the count: exactly 1 — the second request inside 15 minutes SENT NOTHING.
#   (A count of 2 means the throttle's derived issued-at is wrong: it is
#    reset_token_expires_at − RESET_TOKEN_TTL_DAYS, never a stored column.)
# Then redeem with the token from that email (or re-issue admin-side via send-password-reset and
# read .gate-scratch): redeem-password-reset -> 200 with action_link + token_hash; exchange the
# token_hash at /auth/v1/verify -> a live session WITHOUT re-typing the new password.
```

**V8 — the console read (N14's computed states).** `list-clients` must move `invited → completed` and carry a non-null `last_sign_in_at` after V4/V5:
```bash
SUPABASE_URL=$(grep -m1 '^PREVIEW_SUPABASE_URL=' .env.reference | cut -d= -f2-); \
PUB=$(grep -m1 '^SUPABASE_PUBLISHABLE_KEY=' .env.reference | cut -d= -f2-); \
ADMIN_EMAIL=$(grep -m1 '^ADMIN_EMAIL=' .env.reference | cut -d= -f2-); \
ADMIN_PASS=$(grep -m1 '^ADMIN_PASS=' .env.reference | cut -d= -f2-); \
CID=$(grep -m1 '^SLICE1_TEST_CLIENT_ID=' .gate-scratch 2>/dev/null | cut -d= -f2-); \
[ -n "$SUPABASE_URL" ] && [ -n "$PUB" ] && [ -n "$ADMIN_EMAIL" ] && [ -n "$ADMIN_PASS" ] && [ -n "$CID" ] || { echo "missing values"; exit 1; }; \
JWT=$(curl -s -X POST "$SUPABASE_URL/auth/v1/token?grant_type=password" -H "apikey: $PUB" -H 'Content-Type: application/json' \
  -d "$(jq -n --arg e "$ADMIN_EMAIL" --arg p "$ADMIN_PASS" '{email:$e,password:$p}')" | jq -r '.access_token'); \
curl -s -X POST 'https://dev.contract.august.style/api/auth?_action=list-clients' -H "Authorization: Bearer $JWT" \
  | jq --arg cid "$CID" '.clients[] | select(.id == $cid) | {onboarding_state, email_delivery, job_count, signed_in: (.last_sign_in_at != null)}'; \
curl -s -X POST 'https://dev.contract.august.style/api/auth?_action=get-client' -H "Authorization: Bearer $JWT" \
  -H 'Content-Type: application/json' -d "{\"client_id\":\"$CID\"}" \
  | jq '{city: .client.address.city, ein: .client.ein, stripe_null: (.client.stripe_customer_id == null), onboarding, jobs}'; \
curl -s -X POST 'https://dev.contract.august.style/api/auth?_action=resend-setup-link' -H "Authorization: Bearer $JWT" \
  -H 'Content-Type: application/json' -d "{\"client_id\":\"$CID\"}" -w ' HTTP:%{http_code}\n'
# EXPECT 1: {"onboarding_state":"completed","email_delivery":"ok","job_count":0,"signed_in":true}
# EXPECT 2: city Austin; the CLIENT's ein; stripe_null TRUE (still normal — nothing has agreed yet);
#   the onboarding block with setup_completed_at set and bounce null.
# EXPECT 3: {"error":"setup_already_completed"} HTTP:409 — the post-setup boundary holds. An admin
#   MUST NOT be able to re-key a live account by handing out a fresh entry link.
```

**V9 — remaining negatives and the residual-orphan probe.**

(a) 401s and the unknown action:
```bash
curl -s -X POST 'https://dev.contract.august.style/api/auth?_action=create-client' -w ' HTTP:%{http_code}\n'; \
curl -s -X POST 'https://dev.contract.august.style/api/auth?_action=create-client' -H 'Authorization: Bearer not-a-jwt' -w ' HTTP:%{http_code}\n'
# EXPECT both: {"error":"unauthorized"} HTTP:401
```

(b) unknown action + (c) the duplicate-email live probe (this is what verifies the GoTrue signal named in needs-verify):
```bash
SUPABASE_URL=$(grep -m1 '^PREVIEW_SUPABASE_URL=' .env.reference | cut -d= -f2-); \
PUB=$(grep -m1 '^SUPABASE_PUBLISHABLE_KEY=' .env.reference | cut -d= -f2-); \
ADMIN_EMAIL=$(grep -m1 '^ADMIN_EMAIL=' .env.reference | cut -d= -f2-); \
ADMIN_PASS=$(grep -m1 '^ADMIN_PASS=' .env.reference | cut -d= -f2-); \
TEST_EMAIL=$(grep -m1 '^SLICE1_TEST_CLIENT_EMAIL=' .gate-scratch 2>/dev/null | cut -d= -f2-); \
[ -n "$SUPABASE_URL" ] && [ -n "$PUB" ] && [ -n "$ADMIN_EMAIL" ] && [ -n "$ADMIN_PASS" ] && [ -n "$TEST_EMAIL" ] || { echo "missing values"; exit 1; }; \
JWT=$(curl -s -X POST "$SUPABASE_URL/auth/v1/token?grant_type=password" -H "apikey: $PUB" -H 'Content-Type: application/json' \
  -d "$(jq -n --arg e "$ADMIN_EMAIL" --arg p "$ADMIN_PASS" '{email:$e,password:$p}')" | jq -r '.access_token'); \
curl -s -X POST 'https://dev.contract.august.style/api/auth?_action=create-client' -H "Authorization: Bearer $JWT" \
  -H 'Content-Type: application/json' -d "{\"name\":\"Dup Probe\",\"email\":\"$TEST_EMAIL\"}" -w ' HTTP:%{http_code}\n'; \
curl -s -X POST 'https://dev.contract.august.style/api/auth?_action=no-such-action' -H "Authorization: Bearer $JWT" -w ' HTTP:%{http_code}\n'
# EXPECT 1: {"error":"email_in_use"} HTTP:409 — LIVE-verifies the GoTrue duplicate detection.
#   If it comes back 500 internal, the match missed: read the message, widen it, redeploy.
#   Assert afterward that NO second auth user / clients row exists for the email (V8 re-runs identically).
# EXPECT 2: {"error":"invalid_input","message":"unknown action: no-such-action"} HTTP:400
```

(d) the residual-orphan probe — **the "HALF-CREATED clients row (no Stripe ledger entry)" class is DELETED** (under N15 a null `stripe_customer_id` before agreement is the normal state, so that check would now flag every pre-agreement client). Two classes stand and one is NEW — **identity drift**, the one residue the email-change compensation cannot fully prevent:
```bash
SUPABASE_URL=$(grep -m1 '^PREVIEW_SUPABASE_URL=' .env.reference | cut -d= -f2-); \
SECRET=$(grep -m1 '^PREVIEW_SUPABASE_SECRET_KEY=' .env.reference | cut -d= -f2-); \
SK=$(grep -m1 '^PREVIEW_STRIPE_SECRET_KEY=' .env.reference | cut -d= -f2-); \
[ -n "$SUPABASE_URL" ] && [ -n "$SECRET" ] && [ -n "$SK" ] || { echo "missing values"; exit 1; }; \
DB_SCIDS=$(curl -s "$SUPABASE_URL/rest/v1/clients?select=stripe_customer_id" -H "apikey: $SECRET" -H "Authorization: Bearer $SECRET" | jq -r '.[].stripe_customer_id // empty'); \
for C in $(curl -s 'https://api.stripe.com/v1/customers?limit=100' -u "$SK:" | jq -r '.data[].id'); do \
  echo "$DB_SCIDS" | grep -qx "$C" || echo "ORPHAN Stripe customer (no clients row points at it): $C"; done; \
SUPABASE_URL="$SUPABASE_URL" SUPABASE_SECRET_KEY="$SECRET" node --input-type=module -e "
import { createClient } from '@supabase/supabase-js';
const s = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SECRET_KEY, { auth: { autoRefreshToken: false, persistSession: false } });
const { data, error } = await s.auth.admin.listUsers({ page: 1, perPage: 1000 });
if (error) { console.error(error.message); process.exit(1); }
const { data: rows } = await s.from('clients').select('id, auth_user_id, email');
const byUser = new Map((rows ?? []).map(r => [r.auth_user_id, r]));
for (const u of data.users) {
  if (u.app_metadata?.role === 'client' && !byUser.has(u.id)) console.log('ORPHAN auth user (client role, no clients row):', u.id, u.email);
  const row = byUser.get(u.id);
  if (row && (row.email ?? '').toLowerCase() !== (u.email ?? '').toLowerCase())
    console.log('IDENTITY DRIFT (auth.users.email != clients.email):', row.id, row.email, '!=', u.email);
}
console.log('auth-side sweep done');
"; \
echo "probe done — silence above the sweep line = clean"
# EXPECT: no ORPHAN / IDENTITY DRIFT lines. Each list caps at 100 Stripe customers / 1000 auth users —
# orders of magnitude beyond this platform's real book; add paging only if that stops being true.
# Disposal: Stripe -> `curl -X DELETE .../v1/customers/<id>` with the same guarded $SK; auth user ->
# the deleteUser one-liner in Rollback; identity drift -> re-run the email change through
# update-account (client) or resend-setup-link (admin, pre-setup), which write BOTH sides.
```

**Rollback / test-client removal** (also the per-run cleanup the testing addendum's hygiene rule requires). Order is LAW backwards: `clients` row → auth user (row before user — the `on delete restrict` FK refuses the reverse), then delete `.gate-scratch`. **No Stripe step is needed for a Phase-1.1 test client** — nothing agreed, so no Customer was ever created; if a later phase's run agreed a job, delete the Stripe customer first. Prerequisite: the client must own no jobs (`jobs.client_id` is also `on delete restrict`):
```bash
SUPABASE_URL=$(grep -m1 '^PREVIEW_SUPABASE_URL=' .env.reference | cut -d= -f2-); \
SECRET=$(grep -m1 '^PREVIEW_SUPABASE_SECRET_KEY=' .env.reference | cut -d= -f2-); \
SK=$(grep -m1 '^PREVIEW_STRIPE_SECRET_KEY=' .env.reference | cut -d= -f2-); \
CID=$(grep -m1 '^SLICE1_TEST_CLIENT_ID=' .gate-scratch 2>/dev/null | cut -d= -f2-); \
[ -n "$SUPABASE_URL" ] && [ -n "$SECRET" ] && [ -n "$CID" ] || { echo "missing values"; exit 1; }; \
ROW=$(curl -s "$SUPABASE_URL/rest/v1/clients?id=eq.$CID&select=auth_user_id,stripe_customer_id" -H "apikey: $SECRET" -H "Authorization: Bearer $SECRET" | jq -r '.[0]'); \
[ -n "$ROW" ] && [ "$ROW" != null ] || { echo "no clients row for $CID — already removed? finish with the scrub step"; exit 1; }; \
UID=$(echo "$ROW" | jq -r '.auth_user_id'); SCID=$(echo "$ROW" | jq -r '.stripe_customer_id'); \
if [ -n "$SCID" ] && [ "$SCID" != null ] && [ -n "$SK" ]; then curl -s -X DELETE "https://api.stripe.com/v1/customers/$SCID" -u "$SK:" | jq '{id, deleted}'; fi; \
curl -s -X DELETE "$SUPABASE_URL/rest/v1/clients?id=eq.$CID" -H "apikey: $SECRET" -H "Authorization: Bearer $SECRET" -H "Prefer: return=representation" | jq 'length'; \
if [ -n "$UID" ] && [ "$UID" != null ]; then \
  SUPABASE_URL="$SUPABASE_URL" SUPABASE_SECRET_KEY="$SECRET" UID="$UID" node --input-type=module -e "
import { createClient } from '@supabase/supabase-js';
const s = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SECRET_KEY, { auth: { autoRefreshToken: false, persistSession: false } });
const { error } = await s.auth.admin.deleteUser(process.env.UID);
console.log(error ? 'deleteUser FAILED: ' + error.message : 'auth user deleted');
"; fi; \
rm -f .gate-scratch .gate-scratch.tmp; \
echo "test client removed + .gate-scratch deleted"
# EXPECT: 1 (one row deleted) · "auth user deleted". Re-run V9d after — it must come back clean.
# V6 creates a SECOND client (the email_in_use collision partner); remove it the same way.
# Code rollback is `git revert` of the Phase-1.1 commit (nothing external persists once the test
# clients are removed).
```

**Doc impact**: no longer "none structural". This phase now drives three changes elsewhere, all landed in the same fold: **the Slice-1 migration gains ten `clients` columns, `email_log.svix_id` and three partial unique indexes** (§1.2.0); **`CONTRACT_PAYMENTS.md`'s API surface and Key Architectural Decisions both change** (the twelve actions, the setup-link mechanism, the Stripe timing); and **`assets/js/auth.js` + `index.html` carry shipped-code edits** (§1.4.f — the claim rename and the retired change-password view).

**Pins settled at this phase's tail (all in force above; nothing here is an open choice):**
1. **`500 internal` is in the canonical table** — `{ error: "internal" }`; the compensation-path messages ride the server log, never a UI binding.
2. **Duplicate email → `409 email_in_use`** at every producer: GoTrue duplicate, the `clients` unique index, `complete-setup`'s pre-check, `update-account`'s pre-check, and `resend-setup-link`'s address correction. One code, five producers, one UI treatment.
3. **The gate-ordering pin is ENCODED in Phase 1.0's `requireAdmin`** — `setup_required` fires before `admin_only` inside the helper, so every consumer inherits it by construction.
4. **The three unauthenticated actions are the complete set** and each is scoped to what a token or an email can reach: `redeem-setup` and `redeem-password-reset` require a 256-bit token; `request-password-reset` writes exactly two columns on a `clients` row it matched by email, and returns the same envelope regardless. **No unauthenticated action can touch the admin account** — he has no `clients` row.
5. **The CAS-burn ordering differs between the two redeem actions ON PURPOSE**, and the reason is stated at each: `redeem-setup` burns BEFORE `generateLink` (a double-redemption has no recovery; a post-burn failure does); `redeem-password-reset` writes the password BEFORE `generateLink` (so the link survives any session revocation the write performs).
6. **Server-side min password length = 12**, matching the shipped Slice-0 form `minlength="12"` — it lives in `MIN_PASSWORD_LEN` and that HTML attribute, which is what makes it cheap to move.
7. **Email normalized to lowercase at every entry point** (`create-client`, `complete-setup`, `update-account`, `resend-setup-link`, `request-password-reset`); Phase 1.4's inbound match is case-insensitive by construction.
8. **`contractor_name` in the auth-flow templates is the platform's voice, not a job field.** Jobs are not in scope at onboarding, so the literal `'Sean August Horvath'` is correct here and is the SAME string `jobs.contractor_legal_name` defaults to in the schema — one value, two homes, both stated.
9. **No temp password exists anywhere in the system.** `mintUnusablePassword()` is the only password `create-client` writes, and it is never returned, stored, or logged.

**Needs-verify (flag-don't-assert; each has a live checkpoint):**
- `jobs(count)` embedded-count response shape (`jobs: [{count: n}]`, including the zero-row case) — the `?? 0` coalesce makes the code correct under either shape; V8 asserts the zero-job case live.
- GoTrue duplicate-email error signal (`code === 'email_exists'` with message-regex fallback) — live-probed at V9c; widen the match there if it 500s.
- `updateUserById` app_metadata merge-vs-replace — made moot by restating `role` in every write; V5 asserts role survival after the gate clears.
- **`generateLink({type:'magiclink'})`'s response shape** — `data.properties.action_link` and `data.properties.hashed_token`. V4 asserts both are non-null and exchanges the hash at `/auth/v1/verify`; if the exchange fails, the browser-navigates-`action_link` path is the fallback and the curl gate uses a password sign-in instead.
- **Whether `auth.admin.updateUserById` with a `password` revokes existing refresh tokens.** The design does not depend on either answer — `redeem-password-reset` mints its link AFTER the write for exactly this reason — but V7's tail observes it, and the browser lap (testing addendum §C) records it.
- **`last_sign_in_at` presence on `listUsers`/`getUserById`** — V8 asserts non-null after a real sign-in; if the field is absent on the list endpoint, `get-client`'s per-user read is the fallback and the roster column degrades to "unknown" rather than lying.
- Postgres default constraint names (`clients_pkey` / `clients_email_key`) drive the 23505 branch split — confirm against the first live 23505 message seen.
- **Stripe is NOT verified in this phase** because this phase makes no Stripe call. The Stripe surface notes moved with the code to §1.2.6 (`agree` / `ensureStripeCustomer`).

---

### Phase 1.2 — `api/jobs.ts`, negotiation half (+ the Slice-1 migration)

**Owns**: the ONE additive Slice-1 migration (the transaction-story SQL functions + the two session-digest tracking columns + the `contract_sections.parent_key` column delta), and the negotiation half of `api/jobs.ts`: `get` · `list` · `create` · `open-to-client` · `update-fields` · `review-change` · `agree` · `add-section` · `update-section` · `delete-section`. **Does NOT own**: the money half (`update` · `upsert-payment` · `delete-payment` · `cancel`) — Phase 1.3 authors those into the SAME file (the file layout below reserves their branches); `cancel`'s and `update`'s DB semantics ARE owned here (Phase 1.3 calls this migration's `cancel_job_tx` / `update_money_tx` — return shapes pinned in §1.2.0). All Phase 1.0 helpers are IMPORTED, never re-specced — §1.2.1 carries the exact signatures this phase compiles against, reconciled to Phase 1.0's authored files.

**Ground truth for every shape here**: the PINNED SKELETON above (canonical error table, 9-transition owner table, transaction story, helper contracts) · `packet/data-flow.md` (envelopes, line-for-line) · `packet/contract-fields.catalog.md` (29 keys) · `v8_4_1_ADDENDUM_TEMPLATES.md` §2a/§4 (the 24-row library tree) · `supabase/migrations/20260722061452_v8_initial_schema.sql` (columns are truth). Every negotiation rule this phase implements is stated in full here or in the skeleton; *rationale only* for the reasoning behind them: the terminal negotiation design records in `../v8_3/`.

**Two behavioral pins stated up front (both bind the whole phase):**
- **No per-change emails.** `update-fields`, `review-change` (both verbs), and all three section actions send NO email — change-review notification is the SESSION DIGEST (Sean 2026-07-24; mechanism is Phase 1.4's spec, riding the two `jobs.*_last_notified_at` columns this migration adds). The only sends in this phase: `open-to-client` → `invite`, and `agree`'s completing flip → the transactional PAIR `contract_agreed` (To the admin) + `contract_agreed_client` (To the client) — on every flip, whichever party completed it — after which the same handler stamps BOTH `jobs.*_last_notified_at` columns (the flip is the notification of everything up to it; no post-flip digest re-narrates pre-flip history). `packet/data-flow.md` carries the digest wording and agrees.
- **The client's `jobs.get` envelope is IDENTICAL to the admin's except `viewer.role`.** Pinned deliberately (closes the gap review's "client-role response filtering" ambiguity): every field in the envelope is either the client's own data (the `client` block, identity fields), jointly-negotiated content (fields/sections/events), or contract-visible money/schedule — and the catalog makes `contractor_legal_name` admin-only to EDIT, visible to both (it prints on the contract the client signs; hiding it would be absurd). No credential, no other tenant's data, and no admin-internal value exists in the envelope, so there is nothing to strip. The isolation boundary is JOB-level (404 existence-hiding via `requireJobAccess`), not field-level. Slice-1 exit-gate §B binds to this pin ("the ENVELOPE is the boundary"). If a future column is admin-internal, it must be excluded from the `JOB_KEYS`/`PAYMENT_SELECT` pick-lists below — the envelope is an explicit pick-list, never `select *` passthrough, precisely so additions stay opt-in.

---

#### 1.2.0 The Slice-1 migration — `v8_slice1_negotiation_tx`

One additive migration: table-shape changes are exactly fourteen additive nullable columns — two on `jobs` (digest tracking), `contract_sections.parent_key` with its two constraints, **ten on `clients`** and **one on `email_log`** (the onboarding/auth-token delta, design pass v8.4.2), plus **three partial unique indexes** — and SIX Postgres functions called via `serviceClient().rpc(...)` (supabase-js v2): `create_job_with_seed` · `update_fields_tx` · `section_write_tx` · `review_reject_tx` · `update_money_tx` · `cancel_job_tx`. Generate the file with the repo's own convention (the CLI stamps the UTC timestamp prefix):

```bash
supabase migration new v8_slice1_negotiation_tx
# creates supabase/migrations/<UTCts>_v8_slice1_negotiation_tx.sql — write the SQL below into it VERBATIM
```

**Why the seed payloads are ARGUMENTS (the TS/SQL split, justified):** `create_job_with_seed` takes the field seeds and section seeds as `jsonb` parameters instead of embedding the catalog/library in SQL. The catalog (`api/_lib/contract-fields.ts`) is ALSO the write-auth authority and the frontend's render list, and the section library (`api/_lib/contract-sections-library.ts`) is the gate-reviewable contract text — each must have exactly ONE home (the skeleton's shared-constant rule). A SQL-side copy would be a second home that drifts silently, and every catalog change would need a migration. The trade — the function trusts its caller's payload — is closed two ways: (1) EXECUTE is revoked from `public`/`anon`/`authenticated` below, so the only caller is our own service-role TS, which builds the seeds from the authoritative modules; (2) the RLS-locked-no-policies posture means even an anon RPC attempt has no write path. The split is kept.

**Why `section_write_tx`, `review_reject_tx`, and `update_money_tx` are RPCs too.** The skeleton's transaction story pins the principle "single-system compound writes go through Postgres functions called via RPC — atomic by construction"; section add/update/delete are that class (row op(s) + event + possible ninth-transition revert — and with placement/re-space/cascade, up to N+2 writes). The same principle brings **`review_reject_tx`** (the reject: in-tx event-run read + restore write + flag flip + event + possible revert = 3–4 writes) and **`update_money_tx`** (money = jobs-row write + event + possible revert = 3 writes; consistency beats cleverness, and the migration already exists — Phase 1.3's money action calls it instead of a hand-rolled row-update).

**Custom SQLSTATEs (the RPC→HTTP error seam):** each function re-checks its guards INSIDE the transaction (the TS pre-checks are fast-path only — the in-function check under `for update` row lock is authoritative, closing the read-then-write race) and raises with a custom 5-char SQLSTATE that TS maps to the canonical table: `P0423` → 423 `edit_locked` · `P0404` → 404 `not_found` · `P0409` → 409 `not_cancellable` · `P0422` → 422 `invalid_parent` · `P422R` → 422 `reasoning_required` (the in-tx race-closer; the TS pre-check supplies the friendly detail) · `P409R` → 409 `no_rejectable_change`. supabase-js surfaces each as `error.code`. ⚠️ needs-verify at execution: one live probe that PostgREST passes a custom `errcode` through as the error's `code` (step 0 of Verification does exactly this).

**The migration SQL (write verbatim into the generated file):**

```sql
-- Slice 1: transaction story (PINNED SKELETON) + session-digest tracking columns
-- + the nested-sections column delta + the client onboarding/auth-token columns
-- and email_log.svix_id (design pass v8.4.2).
-- Functions are called ONLY via service-role RPC (execute revoked from public/anon/authenticated
-- below). Each re-checks its status guard under a jobs-row lock: the raise's custom SQLSTATE is
-- the RPC->HTTP seam (P0423 -> 423 edit_locked, P0404 -> 404 not_found, P0409 -> 409
-- not_cancellable, P0422 -> 422 invalid_parent, P422R -> 422 reasoning_required,
-- P409R -> 409 no_rejectable_change).

-- Session-digest tracking (Phase 1.4's mechanism reads/writes these; NULL = never notified).
-- Deliberately NOT in the jobs.get envelope (JOB_KEYS pick-list excludes them).
alter table jobs add column admin_last_notified_at timestamptz;
alter table jobs add column client_last_notified_at timestamptz;

-- Client onboarding & account self-service (design pass v8.4.2). All additive and
-- nullable. The two token pairs are APPLICATION-OWNED (research memo §2c): their
-- lifetimes are ours, so Supabase's GLOBAL email-OTP expiry setting stays at a
-- secure default and is never raised. Hashes are sha256 hex — a FAST deterministic
-- hash on purpose: the token is 256 bits of CSPRNG (no dictionary to attack) and
-- redemption must look the row up BY HASH, which a salted adaptive hash cannot do.
-- ONE live token per kind per client by design (re-issue overwrites), which is why
-- these are columns rather than a table: a token table would model a one-to-many
-- that cannot occur and would put the console's state read behind a join.
alter table clients add column ein text;                          -- catalog client_ein's reusable home
alter table clients add column setup_token_hash text;             -- sha256 hex; null = no live setup token
alter table clients add column setup_token_expires_at timestamptz;-- 12 days; the ONE expiry authority
alter table clients add column setup_attempts smallint;           -- surname burn-down; 5 then the token dies
alter table clients add column setup_reminder_sent_at timestamptz;-- day-8 no-double-send stamp
alter table clients add column setup_expiry_notified_at timestamptz; -- day-12 admin-notice stamp
alter table clients add column setup_completed_at timestamptz;    -- THE cadence trigger (null = not done)
alter table clients add column reset_token_hash text;             -- sha256 hex; null = no live reset token
alter table clients add column reset_token_expires_at timestamptz;-- 7 days; issued_at is DERIVED (= this − TTL)
alter table clients add column email_bounce_at timestamptz;       -- last permanent bounce; detail lives in email_log

-- Partial unique indexes: the redemption lookup's index AND the structural
-- guarantee that a token maps to at most one client.
create unique index clients_setup_token_hash_key on clients (setup_token_hash)
  where setup_token_hash is not null;
create unique index clients_reset_token_hash_key on clients (reset_token_hash)
  where reset_token_hash is not null;

-- Webhook idempotency, enforced by the DATABASE rather than a check-then-act:
-- svix redelivery is normal, not exceptional, and an idempotency key no constraint
-- enforces is a race wearing a guarantee's clothes. The handler INSERTs and treats
-- a 23505 here as "already processed" (§1.4.h).
alter table email_log add column svix_id text;
create unique index email_log_svix_id_key on email_log (svix_id) where svix_id is not null;

-- Nested sections: the contract is a 2-tier tree stored as rows.
-- parent_key NULL = top-level section (an "article"); else = the parent's section_key.
-- Composite FK keeps references inside the job (tenant-safe by construction) and rejects
-- dangling parents at the DB. NO on-delete-cascade — DELIBERATE: deletion must snapshot
-- children into the section_deleted event; a DB cascade would delete them silently past the
-- event writer. The plain FK makes an un-snapshotted parent delete FAIL (fail-loud);
-- section_write_tx deletes children explicitly first. Depth-2 (a CHECK cannot subquery) is
-- enforced inside section_write_tx (P0422); the generator's self-check asserts the library
-- obeys it. [NV-3, needs-verify at the V0 push: composite self-referential FK
-- (job_id, parent_key) -> (job_id, section_key) on a table whose PK is (job_id, section_key)
-- accepted as written + plays well with the tx's delete-children-then-parent order.]
alter table contract_sections add column parent_key text;
alter table contract_sections
  add constraint contract_sections_parent_fk
  foreign key (job_id, parent_key) references contract_sections (job_id, section_key);
alter table contract_sections
  add constraint contract_sections_no_self_parent
  check (parent_key is distinct from section_key);

-- ---------------------------------------------------------------------------
-- create_job_with_seed: job row + catalog field seeds + 24 library section seeds
-- + job_created event, atomic. Seeds arrive as jsonb so the catalog/library keep
-- their single TS home (see the migration preamble for the justification).
-- p_fields:   [{ "field_key": text, "value": text|null }]        (23 rows: stored + identity;
--              terms rows arrive WITH their starter defaults)
-- p_sections: [{ "section_key": text, "parent_key": text|null, "position": int,
--                "title": text, "body": text }]                  (24 rows — the 2-tier tree;
--              parents ordered before children in the library array, so the composite FK
--              is satisfied row-by-row)
-- contractor_legal_name: seeded null by TS and FILLED HERE from the inserted job row
-- (the schema default is the ONE home; no TS constant).
-- Returns: the inserted jobs row as jsonb (caller strips to the envelope pick-list).
-- A pk collision on p_job_id raises 23505 -> the caller re-mints and retries (bounded).
-- ---------------------------------------------------------------------------
create or replace function public.create_job_with_seed(
  p_job_id text, p_client_id text, p_title text, p_fields jsonb, p_sections jsonb
) returns jsonb
language plpgsql
set search_path = public
as $$
declare
  v_job jobs%rowtype;
begin
  insert into jobs (id, client_id, title)
    values (p_job_id, p_client_id, p_title)
    returning * into v_job;                -- status defaults 'draft'; contractor_legal_name defaults per schema
  insert into contract_fields (job_id, field_key, value)
    select p_job_id, f->>'field_key',
           case when f->>'field_key' = 'contractor_legal_name'
                then v_job.contractor_legal_name          -- A7: one home — the job row's schema default
                else f->>'value' end
    from jsonb_array_elements(p_fields) f;
  insert into contract_sections (job_id, section_key, parent_key, position, title, body)
    select p_job_id, s->>'section_key', s->>'parent_key', (s->>'position')::int,
           s->>'title', s->>'body'
    from jsonb_array_elements(p_sections) s;   -- is_edited defaults false; both flags null (seed = settled)
  insert into events (job_id, actor, type, payload)
    values (p_job_id, 'admin', 'job_created',
            jsonb_build_object('client_id', p_client_id, 'title', p_title));
  return to_jsonb(v_job);
end $$;

-- ---------------------------------------------------------------------------
-- update_fields_tx: N field rows + N field_changed events + the agreed->negotiating
-- revert (ninth transition) in ONE unit. Caller pre-validates every key against the
-- catalog (role/class) — this function guards status + job existence + the
-- REASONING rule: an entry whose target row is flagged FOR the actor (a counter-edit)
-- MUST carry non-empty reasoning; violation raises P422R -> 422 reasoning_required
-- (the TS pre-check supplies the friendly {field_key} detail; this in-tx check under
-- the row lock is the authoritative race-closer). Reasoning lands in the event
-- payload — negotiation history, never a column.
-- p_fields: [{ "field_key": text, "value": text|null, "reasoning": text? }]
--           (non-empty; caller rejects dupes)
-- Returns jsonb: { status, fields: [envelope rows], events: [envelope rows] }
--   (the revert's status_changed event is appended but NOT in events[] — the seam's
--    update-fields response carries field_changed rows only; the revert shows via status).
-- ---------------------------------------------------------------------------
create or replace function public.update_fields_tx(
  p_job_id text, p_actor text, p_fields jsonb
) returns jsonb
language plpgsql
set search_path = public
as $$
declare
  v_status text; v_new_status text;
  v_other text := case p_actor when 'admin' then 'client' else 'admin' end;
  v_item jsonb; v_old contract_fields%rowtype; v_reasoning text;
  v_row contract_fields%rowtype; v_ev events%rowtype;
  v_fields jsonb := '[]'::jsonb; v_events jsonb := '[]'::jsonb;
begin
  if p_actor not in ('admin','client') then
    raise exception 'update_fields_tx: bad actor %', p_actor;
  end if;
  if p_fields is null or jsonb_typeof(p_fields) <> 'array' or jsonb_array_length(p_fields) = 0 then
    raise exception 'update_fields_tx: p_fields must be a non-empty array';
  end if;
  select status into v_status from jobs where id = p_job_id for update;
  if not found then
    raise exception 'update_fields_tx: job % not found', p_job_id using errcode = 'P0404';
  end if;
  if v_status not in ('draft','negotiating','agreed') then
    raise exception 'update_fields_tx: edit-locked (status %)', v_status using errcode = 'P0423';
  end if;

  for v_item in select * from jsonb_array_elements(p_fields) loop
    select * into v_old
      from contract_fields where job_id = p_job_id and field_key = v_item->>'field_key';
    v_reasoning := nullif(trim(coalesce(v_item->>'reasoning', '')), '');
    -- Reasoning rule: counter-edit (row flagged for the actor) REQUIRES reasoning.
    if found and v_old.pending_review_by = p_actor and v_reasoning is null then
      raise exception 'update_fields_tx: reasoning required for counter-edit on %',
        v_item->>'field_key' using errcode = 'P422R';
    end if;
    insert into contract_fields (job_id, field_key, value, updated_by, pending_review_by)
      values (p_job_id, v_item->>'field_key', v_item->>'value', p_actor, v_other)
      on conflict (job_id, field_key) do update
        set value = excluded.value, updated_by = excluded.updated_by,
            pending_review_by = excluded.pending_review_by
      returning * into v_row;              -- upsert: seeded rows exist, but a catalog key added
                                           -- after this job was created still lands (belt-and-braces)
    insert into events (job_id, actor, type, payload)
      values (p_job_id, p_actor, 'field_changed',
              jsonb_build_object('field_key', v_row.field_key, 'old_value', v_old.value,
                                 'new_value', v_row.value, 'pending_review_by', v_other)
              || case when v_reasoning is null then '{}'::jsonb
                      else jsonb_build_object('reasoning', v_reasoning) end)
      returning * into v_ev;
    v_fields := v_fields || jsonb_build_object(
      'field_key', v_row.field_key, 'value', v_row.value, 'updated_by', v_row.updated_by,
      'pending_review_by', v_row.pending_review_by, 'updated_at', v_row.updated_at);
    v_events := v_events || jsonb_build_object(
      'id', v_ev.id, 'actor', v_ev.actor, 'type', v_ev.type,
      'payload', v_ev.payload, 'created_at', v_ev.created_at);
  end loop;

  v_new_status := v_status;
  if v_status = 'agreed' then              -- the owned NINTH transition: agreed -> negotiating
    update jobs set status = 'negotiating' where id = p_job_id;
    insert into events (job_id, actor, type, payload)
      values (p_job_id, p_actor, 'status_changed',
              jsonb_build_object('from', 'agreed', 'to', 'negotiating'));
    v_new_status := 'negotiating';
  end if;
  return jsonb_build_object('status', v_new_status, 'fields', v_fields, 'events', v_events);
end $$;

-- ---------------------------------------------------------------------------
-- section_place: INTERNAL placement helper (called ONLY from section_write_tx,
-- under its jobs-row lock — never via RPC directly). Resolves the request's
-- INTENT (parent tier + after_key) into an integer position within the tier.
-- May RE-SPACE the whole tier (10, 20, 30… in current order) when the target
-- gap is exhausted — re-spacing is ORDER-PRESERVING, therefore NOT a content
-- change: no events, no flag flips, no is_edited, no revert (only the integer
-- encodings changed, not the document).
-- p_has_after distinguishes after_key NULL (= FIRST among siblings) from
-- ABSENT (= append at end of the tier). p_exclude_key = the moving row on a
-- reposition (excluded from sibling math + re-space). An unknown p_after_key
-- raises P0404 (the anchor row must exist in the target tier).
-- ---------------------------------------------------------------------------
create or replace function public.section_place(
  p_job_id text, p_parent text, p_has_after boolean, p_after_key text, p_exclude_key text
) returns int
language plpgsql
set search_path = public
as $$
declare
  v_prev int; v_next int;
begin
  for attempt in 1..2 loop
    if not p_has_after then
      select coalesce(max(position), 0) into v_prev          -- append at end
        from contract_sections
        where job_id = p_job_id and parent_key is not distinct from p_parent
          and section_key is distinct from p_exclude_key;
      v_next := v_prev + 20;
    elsif p_after_key is null then
      v_prev := 0;                                           -- first among siblings
      select position into v_next
        from contract_sections
        where job_id = p_job_id and parent_key is not distinct from p_parent
          and section_key is distinct from p_exclude_key
        order by position, section_key limit 1;
      if v_next is null then v_next := v_prev + 20; end if;
    else
      select position into v_prev                            -- after a named sibling
        from contract_sections
        where job_id = p_job_id and parent_key is not distinct from p_parent
          and section_key = p_after_key;
      if v_prev is null then
        raise exception 'section_place: after_key % not in tier', p_after_key
          using errcode = 'P0404';
      end if;
      select position into v_next
        from contract_sections
        where job_id = p_job_id and parent_key is not distinct from p_parent
          and section_key is distinct from p_exclude_key
          and (position, section_key) > (v_prev, p_after_key)
        order by position, section_key limit 1;
      if v_next is null then v_next := v_prev + 20; end if;
    end if;
    if v_next - v_prev >= 2 then
      return (v_prev + v_next) / 2;                          -- int division = floor
    end if;
    -- Gap exhausted -> re-space the tier in current order, then re-derive (attempt 2
    -- always succeeds: post-re-space gaps are 10).
    with ordered as (
      select section_key, row_number() over (order by position, section_key) as rn
        from contract_sections
        where job_id = p_job_id and parent_key is not distinct from p_parent
          and section_key is distinct from p_exclude_key)
    update contract_sections c set position = o.rn * 10
      from ordered o
      where c.job_id = p_job_id and c.section_key = o.section_key;
  end loop;
  raise exception 'section_place: placement failed after re-space (bug)';
end $$;

-- ---------------------------------------------------------------------------
-- section_write_tx: the section add/update/delete mechanic in one unit
-- (intent placement + row op(s) + event + the ninth-transition revert).
-- Rules it enforces:
--   · requests carry INTENT (parent_key / after_key) — raw position is RETIRED;
--   · depth-2 + reparent legality guarded in-tx (P0422 -> 422 invalid_parent):
--     parent must exist in-job with parent_key IS NULL; a subsection may be
--     PROMOTED to top level; a CHILDLESS top-level row may be DEMOTED under a
--     parent; a top-level row WITH children cannot be demoted;
--   · a counter-edit (row flagged for the actor) REQUIRES reasoning (P422R;
--     reasoning lands in the event payload, never a column);
--   · a parent DELETE cascades to its children EXPLICITLY (children first —
--     the plain FK forbids the reverse), ONE section_deleted event carrying
--     the children snapshots (one content change, one digest line).
-- p_op: 'add' | 'update' | 'delete'.
-- p_payload for add:    { section_key, title, body, parent_key?, after_key? }
--                       (key minted by caller; parent_key absent/null = top level;
--                        after_key null = FIRST sibling, ABSENT = append at end;
--                        23505 on (job_id, section_key) bubbles up -> caller re-mints)
-- p_payload for update: { section_key, title?, body?, parent_key?, after_key?, reasoning? }
--                       (>=1 of title/body/parent_key/after_key present;
--                        parent_key present = reparent; after_key present = reposition)
-- p_payload for delete: { section_key }
-- Returns jsonb: { status, changed, events: [0..1 rows],
--                  section: {envelope row incl. parent_key} }             (add/update)
--                { status, changed, events, deleted_section_key,
--                  deleted_child_keys }                                    (delete)
-- A no-change 'update' (nothing textual changed AND no effective move) writes
-- NOTHING — no flag flip, no event, no revert; changed=false.
-- ---------------------------------------------------------------------------
create or replace function public.section_write_tx(
  p_job_id text, p_actor text, p_op text, p_payload jsonb
) returns jsonb
language plpgsql
set search_path = public
as $$
declare
  v_status text; v_new_status text;
  v_other text := case p_actor when 'admin' then 'client' else 'admin' end;
  v_old contract_sections%rowtype; v_row contract_sections%rowtype; v_ev events%rowtype;
  v_parentrow contract_sections%rowtype;
  v_diff jsonb := '{}'::jsonb; v_changed boolean := false;
  v_events jsonb := '[]'::jsonb;
  v_reasoning text; v_parent text; v_target_parent text;
  v_has_after boolean; v_pos int;
  v_children jsonb; v_child_keys jsonb;
begin
  if p_actor not in ('admin','client') then
    raise exception 'section_write_tx: bad actor %', p_actor;
  end if;
  select status into v_status from jobs where id = p_job_id for update;
  if not found then
    raise exception 'section_write_tx: job % not found', p_job_id using errcode = 'P0404';
  end if;
  if v_status not in ('draft','negotiating','agreed') then
    raise exception 'section_write_tx: edit-locked (status %)', v_status using errcode = 'P0423';
  end if;
  v_new_status := v_status;

  if p_op = 'add' then
    v_parent := p_payload->>'parent_key';                -- absent/null = top level
    if v_parent is not null then
      select * into v_parentrow from contract_sections
        where job_id = p_job_id and section_key = v_parent;
      if not found or v_parentrow.parent_key is not null then
        raise exception 'section_write_tx: invalid parent %', v_parent using errcode = 'P0422';
      end if;
    end if;
    v_has_after := p_payload ? 'after_key';
    v_pos := section_place(p_job_id, v_parent, v_has_after, p_payload->>'after_key', null);
    insert into contract_sections
        (job_id, section_key, parent_key, position, title, body, is_edited, updated_by, pending_review_by)
      values (p_job_id, p_payload->>'section_key', v_parent, v_pos,
              p_payload->>'title', p_payload->>'body', true, p_actor, v_other)
      returning * into v_row;
    insert into events (job_id, actor, type, payload)
      values (p_job_id, p_actor, 'section_added',
              jsonb_build_object('section_key', v_row.section_key, 'parent_key', v_row.parent_key,
                                 'title', v_row.title, 'position', v_row.position))
      returning * into v_ev;
    v_changed := true;

  elsif p_op = 'update' then
    select * into v_old from contract_sections
      where job_id = p_job_id and section_key = p_payload->>'section_key' for update;
    if not found then
      raise exception 'section_write_tx: section not found' using errcode = 'P0404';
    end if;
    -- Reasoning rule (the in-tx race-closer; TS pre-check gives the friendly detail).
    v_reasoning := nullif(trim(coalesce(p_payload->>'reasoning', '')), '');
    if v_old.pending_review_by = p_actor and v_reasoning is null then
      raise exception 'section_write_tx: reasoning required (counter-edit on %)',
        v_old.section_key using errcode = 'P422R';
    end if;
    if p_payload ? 'title' and p_payload->>'title' is distinct from v_old.title then
      v_diff := v_diff || jsonb_build_object('old_title', v_old.title,
                                             'new_title', p_payload->>'title');
      v_changed := true;
    end if;
    if p_payload ? 'body' and p_payload->>'body' is distinct from v_old.body then
      v_diff := v_diff || jsonb_build_object('old_body', v_old.body,
                                             'new_body', p_payload->>'body');
      v_changed := true;
    end if;
    -- Reparent legality: promote sub->top OK; demote childless top under a
    -- top-level parent OK; demote a parent WITH children -> P0422.
    v_target_parent := v_old.parent_key;
    if p_payload ? 'parent_key' and p_payload->>'parent_key' is distinct from v_old.parent_key then
      v_target_parent := p_payload->>'parent_key';
      if v_target_parent is not null then
        if exists (select 1 from contract_sections
                   where job_id = p_job_id and parent_key = v_old.section_key) then
          raise exception 'section_write_tx: % has children — cannot demote',
            v_old.section_key using errcode = 'P0422';
        end if;
        select * into v_parentrow from contract_sections
          where job_id = p_job_id and section_key = v_target_parent;
        if not found or v_parentrow.parent_key is not null
           or v_parentrow.section_key = v_old.section_key then
          raise exception 'section_write_tx: invalid parent %', v_target_parent
            using errcode = 'P0422';
        end if;
      end if;
    end if;
    -- Placement: any move intent (after_key present, or an actual reparent) re-places the
    -- row in the TARGET tier; no intent keeps the current position untouched.
    if (p_payload ? 'after_key') or v_target_parent is distinct from v_old.parent_key then
      v_has_after := p_payload ? 'after_key';
      v_pos := section_place(p_job_id, v_target_parent, v_has_after,
                             p_payload->>'after_key', v_old.section_key);
    else
      v_pos := v_old.position;
    end if;
    if v_target_parent is distinct from v_old.parent_key then
      v_diff := v_diff || jsonb_build_object('old_parent_key', v_old.parent_key,
                                             'new_parent_key', v_target_parent);
      v_changed := true;
    end if;
    if v_pos is distinct from v_old.position then
      v_diff := v_diff || jsonb_build_object('old_position', v_old.position,
                                             'new_position', v_pos);
      v_changed := true;                    -- a REAL reorder IS a content change (the pin);
    end if;                                 -- the silent re-space never reaches this branch
    if not v_changed then
      return jsonb_build_object('status', v_status, 'changed', false, 'events', '[]'::jsonb,
        'section', jsonb_build_object('section_key', v_old.section_key,
          'parent_key', v_old.parent_key, 'position', v_old.position,
          'title', v_old.title, 'body', v_old.body, 'is_edited', v_old.is_edited,
          'updated_by', v_old.updated_by, 'pending_review_by', v_old.pending_review_by,
          'updated_at', v_old.updated_at));
    end if;
    update contract_sections set
        title      = case when p_payload ? 'title' then p_payload->>'title' else title end,
        body       = case when p_payload ? 'body'  then p_payload->>'body'  else body  end,
        parent_key = v_target_parent,
        position   = v_pos,
        is_edited = true, updated_by = p_actor, pending_review_by = v_other
      where job_id = p_job_id and section_key = v_old.section_key
      returning * into v_row;
    insert into events (job_id, actor, type, payload)
      values (p_job_id, p_actor, 'section_changed',
              jsonb_build_object('section_key', v_row.section_key, 'title', v_row.title) || v_diff
              || case when v_reasoning is null then '{}'::jsonb
                      else jsonb_build_object('reasoning', v_reasoning) end)
      returning * into v_ev;

  elsif p_op = 'delete' then
    select * into v_old from contract_sections
      where job_id = p_job_id and section_key = p_payload->>'section_key' for update;
    if not found then
      raise exception 'section_write_tx: section not found' using errcode = 'P0404';
    end if;
    -- Snapshot children, then delete children FIRST (the plain FK forbids the reverse),
    -- then the parent. ONE section_deleted event carries the whole cascade.
    select coalesce(jsonb_agg(jsonb_build_object('section_key', c.section_key,
                                                 'position', c.position, 'title', c.title,
                                                 'body', c.body)
                              order by c.position, c.section_key), '[]'::jsonb),
           coalesce(jsonb_agg(to_jsonb(c.section_key) order by c.position, c.section_key),
                    '[]'::jsonb)
      into v_children, v_child_keys
      from contract_sections c
      where c.job_id = p_job_id and c.parent_key = v_old.section_key;
    delete from contract_sections where job_id = p_job_id and parent_key = v_old.section_key;
    delete from contract_sections where job_id = p_job_id and section_key = v_old.section_key;
    v_row := v_old;
    insert into events (job_id, actor, type, payload)   -- snapshot: reviewable + re-addable
      values (p_job_id, p_actor, 'section_deleted',
              jsonb_build_object('section_key', v_old.section_key, 'parent_key', v_old.parent_key,
                                 'title', v_old.title, 'position', v_old.position,
                                 'body_snapshot', v_old.body, 'children', v_children))
      returning * into v_ev;
    v_changed := true;                                  -- delete carries NO pending flag (the
                                                        -- no-flag exception); review rides the event
  else
    raise exception 'section_write_tx: bad op %', p_op;
  end if;

  if v_changed and v_status = 'agreed' then             -- the ninth transition, section-owned leg
    update jobs set status = 'negotiating' where id = p_job_id;
    insert into events (job_id, actor, type, payload)
      values (p_job_id, p_actor, 'status_changed',
              jsonb_build_object('from', 'agreed', 'to', 'negotiating'));
    v_new_status := 'negotiating';
  end if;

  v_events := v_events || jsonb_build_object('id', v_ev.id, 'actor', v_ev.actor,
    'type', v_ev.type, 'payload', v_ev.payload, 'created_at', v_ev.created_at);
  if p_op = 'delete' then
    return jsonb_build_object('status', v_new_status, 'changed', true, 'events', v_events,
                              'deleted_section_key', v_row.section_key,
                              'deleted_child_keys', v_child_keys);
  end if;
  return jsonb_build_object('status', v_new_status, 'changed', true, 'events', v_events,
    'section', jsonb_build_object('section_key', v_row.section_key,
      'parent_key', v_row.parent_key, 'position', v_row.position,
      'title', v_row.title, 'body', v_row.body, 'is_edited', v_row.is_edited,
      'updated_by', v_row.updated_by, 'pending_review_by', v_row.pending_review_by,
      'updated_at', v_row.updated_at));
end $$;

-- ---------------------------------------------------------------------------
-- cancel_job_tx: bulk-void pending/requested + status write + ONE status_changed
-- event, atomic. Phase 1.3's `cancel` action CALLS this (requireAdmin -> rpc ->
-- envelope { ok, job_id, status: "cancelled" }; NO email — locked decision 13).
-- Event semantics (the status_changed-vs-terminal decision): cancellation appends
-- exactly ONE event — status_changed { from, to: 'cancelled', voided_payment_ids }.
-- No per-row payment events and no new event type: the vocabulary is closed, the
-- terminal record IS the ninth-owner-table transition, and the additive
-- voided_payment_ids key makes the frozen ledger legible from the event alone.
-- paid rows are NEVER touched. Idempotent: cancel on cancelled returns success
-- with voided_payment_ids [] and appends nothing.
-- Returns jsonb: { job_id, status: 'cancelled', prior_status, voided_payment_ids }.
-- ---------------------------------------------------------------------------
create or replace function public.cancel_job_tx(p_job_id text)
returns jsonb
language plpgsql
set search_path = public
as $$
declare
  v_status text;
  v_voided text[];
begin
  select status into v_status from jobs where id = p_job_id for update;
  if not found then
    raise exception 'cancel_job_tx: job % not found', p_job_id using errcode = 'P0404';
  end if;
  if v_status = 'complete' then
    raise exception 'cancel_job_tx: job % is complete', p_job_id using errcode = 'P0409';
  end if;
  if v_status = 'cancelled' then
    return jsonb_build_object('job_id', p_job_id, 'status', 'cancelled',
                              'prior_status', 'cancelled', 'voided_payment_ids', '[]'::jsonb);
  end if;
  with u as (
    update payment_requests set status = 'void'
      where job_id = p_job_id and status in ('pending','requested')
      returning id)
  select coalesce(array_agg(id), '{}') into v_voided from u;
  update jobs set status = 'cancelled' where id = p_job_id;
  insert into events (job_id, actor, type, payload)
    values (p_job_id, 'admin', 'status_changed',
            jsonb_build_object('from', v_status, 'to', 'cancelled',
                               'voided_payment_ids', to_jsonb(v_voided)));
  return jsonb_build_object('job_id', p_job_id, 'status', 'cancelled',
                            'prior_status', v_status, 'voided_payment_ids', to_jsonb(v_voided));
end $$;

-- ---------------------------------------------------------------------------
-- review_reject_tx: the REJECT — "I refuse this change; put it back."
-- ONE target per call (reasoning is per-change). Restores the row to its state
-- before the author's pending run of consecutive content events — restore point
-- = the OLDEST event of the run (the last state the rejecter had stood on;
-- newest-only would silently keep intermediate edits the rejecter never
-- accepted), where the run NEVER crosses the last review boundary (the newest
-- *_reviewed/*_rejected event on the key — an approved change is settled
-- history, not part of any pending run) — flags the row BACK to the author, appends field_rejected /
-- section_rejected (CONTENT changes: they change the contract text back), and
-- performs the ninth-transition revert at 'agreed'. A section run bottoming at
-- section_added -> the reject DELETES the row (restoring "it didn't exist"),
-- snapshotting it (and any children, cascade-style) in the event; no flag
-- survives (no row) — the event + digest + agree-invalidation carry the review.
-- Guards: job P0404 · writable window else P0423 (a reject IS a content write:
-- signing+ rejects it; at agreed it applies and reverts) · target row must
-- exist with pending_review_by = p_actor else P409R (reject fails LOUD, unlike
-- approve's silent skip) · reasoning required non-empty else P422R.
-- p_kind: 'field' | 'section'. p_key: the field_key / section_key.
-- Returns jsonb: { status, target: {kind, key}, restored: {row}|null,
--                  deleted_section_key?, events: [1 row] }
-- [NV-5, needs-verify at execution: one live probe that this in-tx event-run
-- read (payload->>'…_key' filtered, order by id desc) matches the TS-side
-- ordering assumptions — id-ordered, same-transaction visibility.]
-- ---------------------------------------------------------------------------
create or replace function public.review_reject_tx(
  p_job_id text, p_actor text, p_kind text, p_key text, p_reasoning text
) returns jsonb
language plpgsql
set search_path = public
as $$
declare
  v_status text; v_new_status text;
  v_reasoning text := nullif(trim(coalesce(p_reasoning, '')), '');
  v_field contract_fields%rowtype; v_section contract_sections%rowtype;
  v_ev events%rowtype; v_e events%rowtype; v_run_oldest events%rowtype;
  v_floor bigint;
  v_author text; v_rejected_value text;
  v_restored jsonb := null; v_deleted_key text := null;
  v_children jsonb; v_events jsonb := '[]'::jsonb;
begin
  if p_actor not in ('admin','client') then
    raise exception 'review_reject_tx: bad actor %', p_actor;
  end if;
  if p_kind not in ('field','section') then
    raise exception 'review_reject_tx: bad kind %', p_kind;
  end if;
  if v_reasoning is null then
    raise exception 'review_reject_tx: reasoning required' using errcode = 'P422R';
  end if;
  select status into v_status from jobs where id = p_job_id for update;
  if not found then
    raise exception 'review_reject_tx: job % not found', p_job_id using errcode = 'P0404';
  end if;
  if v_status not in ('draft','negotiating','agreed') then
    raise exception 'review_reject_tx: edit-locked (status %)', v_status using errcode = 'P0423';
  end if;
  v_new_status := v_status;

  if p_kind = 'field' then
    select * into v_field from contract_fields
      where job_id = p_job_id and field_key = p_key for update;
    if not found or v_field.pending_review_by is distinct from p_actor then
      raise exception 'review_reject_tx: no rejectable change on %', p_key
        using errcode = 'P409R';
    end if;
    v_author := v_field.updated_by;
    v_rejected_value := v_field.value;
    -- The pending run: newest-first CONSECUTIVE field_changed events on this key
    -- authored by the other party. Bounded TWO ways: the loop stops at the first
    -- non-author event, AND the walk never crosses the last review boundary
    -- (v_floor = the newest field_reviewed/field_rejected on this key) — an
    -- approved change is settled history, and a reject after approve→edit→reject
    -- must restore only the post-approval run, never the approved value's
    -- predecessor (D-5's own rationale; §A step 10b-4 proves it).
    select coalesce(max(id), 0) into v_floor from events
      where job_id = p_job_id and type in ('field_reviewed', 'field_rejected')
        and payload->>'field_key' = p_key;
    for v_e in
      select * from events
        where job_id = p_job_id and type = 'field_changed'
          and payload->>'field_key' = p_key
          and id > v_floor
        order by id desc
    loop
      exit when v_e.actor is distinct from v_author;
      v_run_oldest := v_e;
    end loop;
    if v_run_oldest is null then
      raise exception 'review_reject_tx: no pending change run on %', p_key
        using errcode = 'P409R';
    end if;
    update contract_fields
      set value = v_run_oldest.payload->>'old_value',
          updated_by = p_actor, pending_review_by = v_author
      where job_id = p_job_id and field_key = p_key
      returning * into v_field;
    insert into events (job_id, actor, type, payload)
      values (p_job_id, p_actor, 'field_rejected',
              jsonb_build_object('field_key', p_key, 'rejected_value', v_rejected_value,
                                 'restored_value', v_field.value, 'reasoning', v_reasoning,
                                 'rejected_change_by', v_author))
      returning * into v_ev;
    v_restored := jsonb_build_object('field_key', v_field.field_key, 'value', v_field.value,
      'updated_by', v_field.updated_by, 'pending_review_by', v_field.pending_review_by,
      'updated_at', v_field.updated_at);

  else  -- section
    select * into v_section from contract_sections
      where job_id = p_job_id and section_key = p_key for update;
    if not found or v_section.pending_review_by is distinct from p_actor then
      raise exception 'review_reject_tx: no rejectable change on %', p_key
        using errcode = 'P409R';
    end if;
    v_author := v_section.updated_by;
    -- The pending run: section_changed events, possibly bottoming at section_added.
    -- Same double bound as the field branch: actor change AND the last review
    -- boundary (v_floor = the newest section_reviewed/section_rejected on this key).
    select coalesce(max(id), 0) into v_floor from events
      where job_id = p_job_id and type in ('section_reviewed', 'section_rejected')
        and payload->>'section_key' = p_key;
    for v_e in
      select * from events
        where job_id = p_job_id and type in ('section_changed','section_added')
          and payload->>'section_key' = p_key
          and id > v_floor
        order by id desc
    loop
      exit when v_e.actor is distinct from v_author;
      v_run_oldest := v_e;
      exit when v_e.type = 'section_added';           -- the run bottoms here
    end loop;
    if v_run_oldest is null then
      raise exception 'review_reject_tx: no pending change run on %', p_key
        using errcode = 'P409R';
    end if;
    if v_run_oldest.type = 'section_added' then
      -- Rejecting an ADDED section: delete the row (cascade-style, children first —
      -- same posture as delete; children snapshots ride the event).
      select coalesce(jsonb_agg(jsonb_build_object('section_key', c.section_key,
                                                   'position', c.position, 'title', c.title,
                                                   'body', c.body)
                                order by c.position, c.section_key), '[]'::jsonb)
        into v_children
        from contract_sections c
        where c.job_id = p_job_id and c.parent_key = p_key;
      delete from contract_sections where job_id = p_job_id and parent_key = p_key;
      delete from contract_sections where job_id = p_job_id and section_key = p_key;
      v_deleted_key := p_key;
      insert into events (job_id, actor, type, payload)
        values (p_job_id, p_actor, 'section_rejected',
                jsonb_build_object('section_key', p_key, 'title', v_section.title,
                                   'reasoning', v_reasoning,
                                   'rejected_change_by', v_author, 'restored', null,
                                   'deleted', true, 'body_snapshot', v_section.body,
                                   'children', v_children))
        returning * into v_ev;
    else
      -- Restore the run's original title/body/position/parent_key from the OLDEST
      -- event's old_* diff keys (an absent key = that attribute never changed in the run).
      update contract_sections set
          title      = coalesce(v_run_oldest.payload->>'old_title', title),
          body       = coalesce(v_run_oldest.payload->>'old_body', body),
          position   = coalesce((v_run_oldest.payload->>'old_position')::int, position),
          parent_key = case when v_run_oldest.payload ? 'old_parent_key'
                            then v_run_oldest.payload->>'old_parent_key' else parent_key end,
          is_edited = true, updated_by = p_actor, pending_review_by = v_author
        where job_id = p_job_id and section_key = p_key
        returning * into v_section;
      insert into events (job_id, actor, type, payload)
        values (p_job_id, p_actor, 'section_rejected',
                jsonb_build_object('section_key', p_key, 'title', v_section.title,
                                   'reasoning', v_reasoning,
                                   'rejected_change_by', v_author,
                                   'restored', jsonb_build_object('title', v_section.title,
                                     'body', v_section.body, 'position', v_section.position,
                                     'parent_key', v_section.parent_key),
                                   'deleted', false))
        returning * into v_ev;
      v_restored := jsonb_build_object('section_key', v_section.section_key,
        'parent_key', v_section.parent_key, 'position', v_section.position,
        'title', v_section.title, 'body', v_section.body, 'is_edited', v_section.is_edited,
        'updated_by', v_section.updated_by, 'pending_review_by', v_section.pending_review_by,
        'updated_at', v_section.updated_at);
    end if;
  end if;

  if v_status = 'agreed' then                 -- a reject IS a content change: ninth transition
    update jobs set status = 'negotiating' where id = p_job_id;
    insert into events (job_id, actor, type, payload)
      values (p_job_id, p_actor, 'status_changed',
              jsonb_build_object('from', 'agreed', 'to', 'negotiating'));
    v_new_status := 'negotiating';
  end if;

  v_events := v_events || jsonb_build_object('id', v_ev.id, 'actor', v_ev.actor,
    'type', v_ev.type, 'payload', v_ev.payload, 'created_at', v_ev.created_at);
  return jsonb_build_object('status', v_new_status,
           'target', jsonb_build_object('kind', p_kind, 'key', p_key),
           'restored', v_restored, 'events', v_events)
         || case when v_deleted_key is null then '{}'::jsonb
                 else jsonb_build_object('deleted_section_key', v_deleted_key) end;
end $$;

-- ---------------------------------------------------------------------------
-- update_money_tx: the money write (jobs.total_cents / discount_cents) + ONE
-- money_changed event + the ninth-transition revert, atomic (money is a
-- compound write like its siblings; Phase 1.3's `update` action CALLS this,
-- never a hand-rolled row-update). NULL param = keep that
-- value. Input validation (integers >= 0, at least one present) is the TS
-- caller's job; this function guards job existence + status. A same-values
-- save writes NOTHING — no event, no revert (no phantom re-agree); changed=false.
-- Revert event treatment IDENTICAL to update_fields_tx / section_write_tx:
-- the content event + a separate status_changed { from, to }.
-- Returns jsonb: { status, changed, job: {full jobs row}, events: [0..1 rows] }
-- ---------------------------------------------------------------------------
create or replace function public.update_money_tx(
  p_job_id text, p_actor text, p_total_cents bigint, p_discount_cents bigint
) returns jsonb
language plpgsql
set search_path = public
as $$
declare
  v_job jobs%rowtype; v_ev events%rowtype;
  v_old_total bigint; v_old_discount bigint;
  v_new_total bigint; v_new_discount bigint;
  v_new_status text; v_events jsonb := '[]'::jsonb;
begin
  if p_actor not in ('admin','client') then
    raise exception 'update_money_tx: bad actor %', p_actor;
  end if;
  select * into v_job from jobs where id = p_job_id for update;
  if not found then
    raise exception 'update_money_tx: job % not found', p_job_id using errcode = 'P0404';
  end if;
  if v_job.status not in ('draft','negotiating','agreed') then
    raise exception 'update_money_tx: edit-locked (status %)', v_job.status using errcode = 'P0423';
  end if;
  v_old_total := v_job.total_cents; v_old_discount := v_job.discount_cents;
  v_new_total := coalesce(p_total_cents, v_old_total);
  v_new_discount := coalesce(p_discount_cents, v_old_discount);
  if v_new_total = v_old_total and v_new_discount = v_old_discount then
    return jsonb_build_object('status', v_job.status, 'changed', false,
                              'job', to_jsonb(v_job), 'events', '[]'::jsonb);
  end if;
  v_new_status := v_job.status;
  update jobs set total_cents = v_new_total, discount_cents = v_new_discount
    where id = p_job_id returning * into v_job;
  insert into events (job_id, actor, type, payload)
    values (p_job_id, p_actor, 'money_changed',
            jsonb_build_object(
              'old', jsonb_build_object('total_cents', v_old_total, 'discount_cents', v_old_discount),
              'new', jsonb_build_object('total_cents', v_new_total, 'discount_cents', v_new_discount)))
    returning * into v_ev;
  if v_new_status = 'agreed' then             -- the ninth transition, money-owned leg (A5-identical)
    update jobs set status = 'negotiating' where id = p_job_id returning * into v_job;
    insert into events (job_id, actor, type, payload)
      values (p_job_id, p_actor, 'status_changed',
              jsonb_build_object('from', 'agreed', 'to', 'negotiating'));
    v_new_status := 'negotiating';
  end if;
  v_events := v_events || jsonb_build_object('id', v_ev.id, 'actor', v_ev.actor,
    'type', v_ev.type, 'payload', v_ev.payload, 'created_at', v_ev.created_at);
  return jsonb_build_object('status', v_new_status, 'changed', true,
                            'job', to_jsonb(v_job), 'events', v_events);
end $$;

-- ---------------------------------------------------------------------------
-- Lockdown: Postgres grants EXECUTE to PUBLIC on new functions by default, and
-- PostgREST exposes them at /rest/v1/rpc/<name> — so an anon-key caller could
-- otherwise ATTEMPT them (the attempt would still die on RLS: invoker rights +
-- zero policies = no write path; this revoke removes even the attempt surface
-- and keeps the security advisor clean). service_role keeps execute.
-- ---------------------------------------------------------------------------
revoke execute on function public.create_job_with_seed(text, text, text, jsonb, jsonb)
  from public, anon, authenticated;
revoke execute on function public.update_fields_tx(text, text, jsonb)
  from public, anon, authenticated;
revoke execute on function public.section_place(text, text, boolean, text, text)
  from public, anon, authenticated;
revoke execute on function public.section_write_tx(text, text, text, jsonb)
  from public, anon, authenticated;
revoke execute on function public.review_reject_tx(text, text, text, text, text)
  from public, anon, authenticated;
revoke execute on function public.update_money_tx(text, text, bigint, bigint)
  from public, anon, authenticated;
revoke execute on function public.cancel_job_tx(text)
  from public, anon, authenticated;
grant execute on function public.create_job_with_seed(text, text, text, jsonb, jsonb) to service_role;
grant execute on function public.update_fields_tx(text, text, jsonb) to service_role;
grant execute on function public.section_place(text, text, boolean, text, text) to service_role;
grant execute on function public.section_write_tx(text, text, text, jsonb) to service_role;
grant execute on function public.review_reject_tx(text, text, text, text, text) to service_role;
grant execute on function public.update_money_tx(text, text, bigint, bigint) to service_role;
grant execute on function public.cancel_job_tx(text) to service_role;
```

**Push (landmine-25 discipline — the password re-sources inline; nothing depends on session state):**

```bash
DB_PASS=$(grep -m1 '^SUPABASE_DB_PASS=' .env.reference | cut -d= -f2-); \
[ -n "$DB_PASS" ] || { echo ".env.reference is missing SUPABASE_DB_PASS — restore it before pushing"; exit 1; }; \
supabase db push --linked -p "$DB_PASS"
supabase migration list --linked   # EXPECT: the v8_slice1_negotiation_tx row present on BOTH local and remote
git add supabase/migrations/ && git commit -m "feat(db): Slice-1 tx functions (create_job_with_seed, update_fields_tx, section_write_tx+section_place, review_reject_tx, update_money_tx, cancel_job_tx) + jobs digest columns + contract_sections.parent_key tree + clients onboarding/auth-token columns + email_log.svix_id + 3 partial unique indexes [v8.4.2]"
```

**Rollback SQL** (applies as a NEW migration — never edit an applied one; `supabase migration new v8_slice1_negotiation_tx_rollback`, paste, push):

```sql
drop function if exists public.create_job_with_seed(text, text, text, jsonb, jsonb);
drop function if exists public.update_fields_tx(text, text, jsonb);
drop function if exists public.section_write_tx(text, text, text, jsonb);
drop function if exists public.section_place(text, text, boolean, text, text);
drop function if exists public.review_reject_tx(text, text, text, text, text);
drop function if exists public.update_money_tx(text, text, bigint, bigint);
drop function if exists public.cancel_job_tx(text);
alter table jobs drop column if exists admin_last_notified_at;
alter table jobs drop column if exists client_last_notified_at;
alter table contract_sections drop constraint if exists contract_sections_parent_fk;
alter table contract_sections drop constraint if exists contract_sections_no_self_parent;
alter table contract_sections drop column if exists parent_key;
drop index if exists clients_setup_token_hash_key;
drop index if exists clients_reset_token_hash_key;
drop index if exists email_log_svix_id_key;
alter table email_log drop column if exists svix_id;
alter table clients drop column if exists ein;
alter table clients drop column if exists setup_token_hash;
alter table clients drop column if exists setup_token_expires_at;
alter table clients drop column if exists setup_attempts;
alter table clients drop column if exists setup_reminder_sent_at;
alter table clients drop column if exists setup_expiry_notified_at;
alter table clients drop column if exists setup_completed_at;
alter table clients drop column if exists reset_token_hash;
alter table clients drop column if exists reset_token_expires_at;
alter table clients drop column if exists email_bounce_at;
```

**Notes on deliberate SQL choices** (so a reviewer doesn't re-litigate): `for update` on the jobs row serializes every compound write + `cancel` against each other (two concurrent content writes, or a write racing `cancel`, queue instead of interleaving). `moddatetime` fires on the `on conflict do update` path (it is an UPDATE) — ⚠️ needs-verify with one live row at execution. All events inside one function share the transaction's `now()` — fine for `lastContentChangeAt` (a max). `search_path = public` is set on every function (advisor hygiene). The `events` insert never sets `created_at` (default `now()`).

---

#### 1.2.1 Import contracts (Phase 1.0's AUTHORED signatures)

`api/jobs.ts` imports and never re-implements. These ARE Phase 1.0's authored exports. All relative imports carry `.js` (ESM landmine 7).

```ts
// api/_lib/supa.ts (shipped base + Phase 1.0 extensions)
serviceClient(): SupabaseClient
requireAdmin(req): Promise<{ ok: true; user: AuthedUser } | GateFail>
  // GateFail = { ok: false; status; error; detail? } — handlers serialize verbatim:
  //   res.status(g.status).json({ error: g.error, ...(g.detail ?? {}) })
  // Internal ordering (the pin): 401 unauthorized → 403 setup_required
  // (blanket pre-gate) → 403 admin_only — every consumer inherits it by construction.
requireJobAccess(req, job_id): Promise<
  | { ok: true; job: JobRow; viewer: { role: 'admin' | 'client'; client_id: string | null };
      user: AuthedUser }
  | GateFail>
  // admin any / client own non-draft; 404 existence-hiding; runs the flag gate for all callers.

// api/_lib/ids.ts
mintId(prefix: 'cus' | 'job' | 'pay'): string          // <prefix>_<14-char Crockford body>, CSPRNG
mintSectionKey(): string                               // 'custom_' + 8-char Crockford body, CSPRNG
                                                       // (ADDITION to the ids.ts contract — see §1.2.7)

// api/_lib/contract-fields.ts (the 28-key catalog module)
writeAuth(field_key, role): { ok: true; entry: CatalogEntry }
  | { ok: false; status: 400 | 403; error: 'invalid_input' | 'projection_field' | 'forbidden_field';
      detail: object }                                 // serialize the fail object verbatim
seedRows(job_id, client): { job_id; field_key; value: string | null }[]
  // exactly the 23 non-projection rows: identity (address jsonb decomposed onto the five
  // address keys) + stored (value = entry.default ?? null — the 9 terms rows carry their
  // legacy starters) + contractor_legal_name (null — create_job_with_seed fills it in-tx
  // from the job row). Projection keys get NO row — the skip is INSIDE this builder.
catalogOrder(field_key): number                        // the catalog `order` (unknown key -> Infinity)
// Value-shape validation for number/money-typed keys rides update-fields (§1.2.6) beside
// writeAuth: 'number' = decimal string, 'money' = integer-cent string; else 400 invalid_input.

// api/_lib/events.ts
CONTENT_CHANGE / CONTENT_CHANGE_SET   // the NINE-member set — ONE definition
appendEvent(db, { job_id, actor, type, payload? }): Promise<EventRow>   // db handle FIRST
lastContentChangeAt(db, job_id): Promise<string | null>
  // newest content-change created_at, or NULL when none — the CALLER falls back to the
  // job's created_at (the agree predicate's LC; §1.2.6 does exactly this)

// api/_lib/money.ts (the exact data-flow.md shapes)
computeMoney(job): { subtotal_cents: number; discount_cents: number; total_due_cents: number }
computeScheduleSummary(job, payments): { total_cents; discount_cents; net_owed_cents;
  scheduled_cents; delta_cents; balanced; paid_cents; void_cents; row_count }

// api/_lib/email.ts (transport; standing BCC + email_log live inside — callers never re-implement)
sendEmail({ to, subject, html, text, template_key, job_id?, client_id?, attachments? }):
  Promise<{ sent: boolean; message_id: string | null; error?: string }>
  // NEVER throws; the CALLER composes subject/html/text via the emails/* builders
  // (templates are pure builders; the transport sends whatever it's given)
ADMIN_NOTIFY_EMAIL: string        // 'sean@august.style' — the admin-facing To;
                                  // the duplicate BCC is suppressed transport-side on it
requestBaseUrl(req): string       // link base for invite/digest deep links (x-forwarded-host)

// api/_lib/emails/* (pure builders — each returns { subject, html, text })
inviteEmail({ client_name, job_title, login_url })
contractAgreedEmail({ job_title, client_name, job_url })
changeReviewEmail({ recipient_name, counterparty_name, job_title, portal_url,
                    changes: [{ label, detail?, reasoning? }] })

// api/_lib/contract-sections-library.ts
SECTION_LIBRARY: ReadonlyArray<{ section_key; parent_key: string | null; position; title; body }>
  // the 24 entries of v8_4_1_ADDENDUM_TEMPLATES.md §2a (tree/positions) + §4 (bodies),
  // verbatim; parents precede children (the composite FK is satisfied row-by-row at seed)
  // (jobs.ts imports only seedSectionRows + validateSectionBody — the array itself has
  // no negotiation-half consumer)
validateSectionBody(section_key: string | null, body: string, allowed: ReadonlySet<string>): BodyTokenCheck
  // §2g (v8_4_1_ADDENDUM_TEMPLATES.md): (a) token syntax, (b) known tokens vs the
  // caller-passed 'allowed' set — ALWAYS contract-fields.ts's ALLOWED_BODY_TOKENS
  // (a parameter, not an import: the generated module stays import-free so the
  // §1.0.10 node verify can load it), (c) the library row's REQUIRED_TOKENS set
  // (skipped when section_key is null — a party-added row). Returns { ok: true } or
  // { ok: false, error: 'token_syntax'|'unknown_token'|'required_token_missing', detail }.
  // Both §1.2.7 section writers call it BEFORE any write; its three 422s are canonical.
```

`evaluateAgreed` is NOT an import — it lives in `api/jobs.ts` itself (§1.2.6) and is deliberately EXPOSED read-side as the computed `agreement` block in `jobs.get` (§1.2.3): the same code answers both "may this agree flip?" and "should the surface show the still-done re-confirm?".

#### 1.2.2 `api/jobs.ts` — file layout + complete negotiation-half contents

ONE file, 14 actions, shared prelude. The four money-half branches are reserved stubs Phase 1.3 fills IN PLACE (same prelude, same error mapping — 1.3 adds no second dispatcher). The read is `GET /api/jobs?_action=get&job_id=<id>`; every other action — including `list` — is `POST /api/jobs?_action=<name>` with a JSON body (the seam's addressing; the rewrite map is retired per the skeleton — nothing here touches `vercel.json`).

```ts
// api/jobs.ts — Slice 1: jobs + negotiation. 14 actions.
// Phase 1.2 authors: get, list, create, open-to-client, update-fields, review-change, agree,
//   add-section, update-section, delete-section.
// Phase 1.3 authors IN THIS FILE: update, upsert-payment, delete-payment, cancel
//   (update = rpc('update_money_tx'); cancel = requireAdmin -> rpc('cancel_job_tx')
//    -> { ok, job_id, status:'cancelled' }; no email).
import Stripe from 'stripe';
import { serviceClient, requireClient, requireAdmin, requireJobAccess } from './_lib/supa.js';
import { mintId, mintSectionKey } from './_lib/ids.js';
import {
  mintAuthToken, hashAuthToken, tokenExpiry,
  SETUP_TOKEN_TTL_DAYS, SETUP_SURNAME_MAX_ATTEMPTS
} from './_lib/auth-tokens.js';
import { writeAuth, seedRows, catalogOrder, ALLOWED_BODY_TOKENS } from './_lib/contract-fields.js';
import { appendEvent, lastContentChangeAt } from './_lib/events.js';
import { computeMoney, computeScheduleSummary } from './_lib/money.js';
import { sendEmail, ADMIN_NOTIFY_EMAIL, requestBaseUrl } from './_lib/email.js';
import { inviteEmail } from './_lib/emails/invite.js';
import { contractAgreedEmail } from './_lib/emails/contract-agreed.js';
import { contractAgreedClientEmail } from './_lib/emails/contract-agreed-client.js';
import { seedSectionRows, validateSectionBody } from './_lib/contract-sections-library.js';

// Lazy Stripe client — MOVED here from api/auth.ts with the Customer creation itself (design
// pass v8.4.2 N15). Env read at call time, not import time, mirroring serviceClient(). No
// apiVersion passed — stripe-node v22 pins 2026-06-24.dahlia itself (landmine 2). The pinned
// Slice-1 `_lib` inventory has no stripe.ts; Slice 3 (checkout/webhook) hoists it then.
let _stripe: Stripe | null = null;
function stripeClient(): Stripe {
  if (!_stripe) _stripe = new Stripe(process.env.STRIPE_SECRET_KEY!);
  return _stripe;
}

// Stripe Customer creation — MOVED here from create-client (design pass v8.4.2 N15).
// Idempotent by two mechanisms: the early return, and an idempotency key scoped to
// the STABLE client id, so two concurrent flips on two jobs of the same client
// receive the SAME customer and the CAS loser strands nothing. A 409
// idempotency_error (possible if the client edited their profile between attempts)
// resolves by re-reading the row the winner wrote.
// NEVER fails the flip: the flip is a bilateral change to a legal instrument and
// the DB is truth while Stripe is a ledger (GOALS #5). A failure logs, leaves the
// column null, and the Slice-3 checkout backstop — where money actually moves — is
// the blocking call. The console surfaces a null id on the client detail.
async function ensureStripeCustomer(sb: any, client: any): Promise<string | null> {
  if (client.stripe_customer_id) return client.stripe_customer_id;
  try {
    const addr = client.address
      ? Object.fromEntries(Object.entries(client.address).filter(([, v]) => v != null))
      : null;
    const customer = await stripeClient().customers.create(
      {
        email: client.email, name: client.name,
        ...(client.phone ? { phone: client.phone } : {}),
        ...(addr && Object.keys(addr).length ? { address: addr as Record<string, string> } : {}),
        metadata: { client_id: client.id }
      },
      { idempotencyKey: `ensure-stripe-customer:${client.id}` }
    );
    const { data } = await sb.from('clients').update({ stripe_customer_id: customer.id })
      .eq('id', client.id).is('stripe_customer_id', null)     // CAS: never overwrite a live id
      .select('stripe_customer_id').maybeSingle();
    if (data?.stripe_customer_id) return data.stripe_customer_id;
    const { data: fresh } = await sb.from('clients')
      .select('stripe_customer_id').eq('id', client.id).single();
    return fresh?.stripe_customer_id ?? customer.id;          // a concurrent flip won; same customer
  } catch (e) {
    console.error('ensureStripeCustomer failed (non-blocking; Slice-3 checkout retries)', client.id, e);
    return null;
  }
}

// The ENVELOPE pick-lists. Deliberate exclusions: jobs.work_end (orphan column, Sean option (a) —
// never written, never served) and the two *_last_notified_at digest columns (Phase 1.4 internals).
// The envelope is identical for both roles except viewer.role — see the phase pin
// (list is the ONE role-shaped exception: the admin's rows carry client_id — §1.2.3b).
const JOB_KEYS = ['id', 'client_id', 'title', 'status', 'total_cents', 'discount_cents',
  'work_start', 'legal_jurisdiction', 'contractor_legal_name', 'created_at', 'updated_at'];
const CLIENT_KEYS = ['id', 'name', 'business', 'title', 'email', 'phone', 'address'];
const PAYMENT_SELECT = 'id, job_id, position, amount_cents, kind, milestone, trigger_type, ' +
  'due_date, status, stripe_checkout_session_id, stripe_payment_intent_id, receipt_url, ' +
  'requested_at, paid_at, last_reminded_at, created_at, updated_at';
const FIELD_SELECT = 'field_key, value, updated_by, pending_review_by, updated_at';
const SECTION_SELECT = 'section_key, parent_key, position, title, body, is_edited, updated_by, ' +
  'pending_review_by, updated_at';
const EVENT_SELECT = 'id, actor, type, payload, created_at';

const WRITABLE = new Set(['draft', 'negotiating', 'agreed']);   // the edit-lock boundary (423 outside)
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;   // shared: update-fields' date gate (1.2) + the payment
                                         // due_date gate (1.3 — same file, no re-declaration)

function pick(row: any, keys: string[]) {
  const out: any = {};
  for (const k of keys) out[k] = row?.[k] === undefined ? null : row[k];
  return out;
}
function bad(res: any, message: string) {
  return res.status(400).json({ error: 'invalid_input', message });
}
// supabase-js returns { data, error } — this throws a tagged error the outer catch maps.
function throwIfError(error: any): void {
  if (error) { const e: any = new Error(error.message ?? 'db error'); e.code = error.code; throw e; }
}
// The RPC->HTTP seam: custom SQLSTATEs raised inside the migration's functions.
// (P422R carries no structured detail — the TS pre-checks return the friendly
// {kind,key}/{field_key} 422 first; the in-tx raise is the race-closer.)
function mapDbError(e: any): { status: number; body: any } | null {
  if (e?.code === 'P0423') return { status: 423, body: { error: 'edit_locked' } };
  if (e?.code === 'P0404') return { status: 404, body: { error: 'not_found' } };
  if (e?.code === 'P0409') return { status: 409, body: { error: 'not_cancellable' } };
  if (e?.code === 'P0422') return { status: 422, body: { error: 'invalid_parent' } };
  if (e?.code === 'P422R') return { status: 422, body: { error: 'reasoning_required' } };
  if (e?.code === 'P409R') return { status: 409, body: { error: 'no_rejectable_change' } };
  return null;
}

export default async function handler(req: any, res: any) {
  const action = (req.query._action as string) ?? '';
  try {
    if (action === 'get') {
      if (req.method !== 'GET') return bad(res, 'get is a GET request');
      return await get(req, res);
    }
    if (req.method !== 'POST') return bad(res, 'actions are POST requests');
    switch (action) {
      case 'list':            return await list(req, res);
      case 'create':          return await create(req, res);
      case 'open-to-client':  return await openToClient(req, res);
      case 'update-fields':   return await updateFields(req, res);
      case 'review-change':   return await reviewChange(req, res);
      case 'agree':           return await agree(req, res);
      case 'add-section':     return await addSection(req, res);
      case 'update-section':  return await updateSection(req, res);
      case 'delete-section':  return await deleteSection(req, res);
      // ---- Phase 1.3 authors these four branches (money half) in this file ----
      case 'update':
      case 'upsert-payment':
      case 'delete-payment':
      case 'cancel':
        return bad(res, `action not yet implemented: ${action}`); // REPLACED by Phase 1.3
      default:
        return bad(res, `unknown action: ${action}`);
    }
  } catch (e: any) {
    const mapped = mapDbError(e);
    if (mapped) return res.status(mapped.status).json(mapped.body);
    console.error('jobs handler error', action, e);
    return res.status(500).json({ error: 'internal' });   // the canonical table's ONE 5xx row
  }
}
```

#### 1.2.3 `get` — the whole envelope, one call

`GET /api/jobs?_action=get&job_id=<id>`. Admin any job; client own non-`draft` (404 existence-hiding — `requireJobAccess` owns both). The envelope matches `packet/data-flow.md`'s example key-for-key: `job` (pick-list WITHOUT `work_end`), `client`, computed `money`, `contract_fields` (catalog order), `contract_sections` (rows now carry `parent_key`; served `(position asc, section_key asc)` — the PINNED tie-break; sibling order is tier-scoped, and the surface groups by `parent_key` to render the tree/computed numbering), `payments` (`(kind='deposit') DESC, position ASC` — display order == fire order; the deposit test is a TS sort because PostgREST can't order by an expression), `schedule_summary`, `events` (newest-first, cap 50, `id DESC` tie-break), **`agreement`** (a computed projection like `money`, never stored: `{ last_content_change_at, admin_agreed_at, client_agreed_at, agreed }` — drives the done-making-edits / "are you still done?" surface states without scraping the capped events feed), `viewer`.

```ts
async function get(req: any, res: any) {
  const jobId = (req.query.job_id as string) ?? '';
  if (!jobId) return bad(res, 'job_id required');
  const access = await requireJobAccess(req, jobId);
  if (!access.ok) return res.status(access.status).json({ error: access.error, ...(access.detail ?? {}) });
  const sb = serviceClient();
  const job = access.job;                      // full row; pick() strips to the envelope below
  const [clientQ, fieldsQ, sectionsQ, paymentsQ, eventsQ, agreement] = await Promise.all([
    sb.from('clients').select(CLIENT_KEYS.join(', ')).eq('id', job.client_id).single(),
    sb.from('contract_fields').select(FIELD_SELECT).eq('job_id', jobId),
    sb.from('contract_sections').select(SECTION_SELECT).eq('job_id', jobId)
      .order('position', { ascending: true }).order('section_key', { ascending: true }),
    sb.from('payment_requests').select(PAYMENT_SELECT).eq('job_id', jobId)
      .order('position', { ascending: true }),
    sb.from('events').select(EVENT_SELECT).eq('job_id', jobId)
      .order('created_at', { ascending: false }).order('id', { ascending: false }).limit(50),
    evaluateAgreed(jobId, job.created_at)      // §1.2.6 — the same code that gates agree
  ]);
  for (const q of [clientQ, fieldsQ, sectionsQ, paymentsQ, eventsQ]) throwIfError(q.error);
  const fields = (fieldsQ.data ?? [])
    .sort((a: any, b: any) => catalogOrder(a.field_key) - catalogOrder(b.field_key));
  const payments = (paymentsQ.data ?? []).sort((a: any, b: any) =>
    Number(b.kind === 'deposit') - Number(a.kind === 'deposit') || a.position - b.position);
  return res.status(200).json({
    job: pick(job, JOB_KEYS),
    client: pick(clientQ.data, CLIENT_KEYS),
    money: computeMoney(job),
    contract_fields: fields,
    contract_sections: sectionsQ.data ?? [],
    payments,
    schedule_summary: computeScheduleSummary(job, payments),
    events: eventsQ.data ?? [],
    agreement: {                               // computed, never stored
      last_content_change_at: agreement.last_content_change_at,
      admin_agreed_at: agreement.admin_agreed_at,
      client_agreed_at: agreement.client_agreed_at,
      agreed: agreement.agreed
    },
    viewer: { role: access.viewer.role }       // the ONLY per-role difference in the envelope
  });
}
```

Gate/error table — `get`:

| condition | response |
|---|---|
| no/invalid JWT | 401 `unauthorized` |
| client with `setup_required` | 403 `setup_required` |
| missing `job_id` | 400 `invalid_input` |
| nonexistent job · other-tenant job · client on `draft` | 404 `not_found` (existence-hiding) |
| ok | 200, the envelope above |

#### 1.2.3b `list` — the jobs index (the client portal's home surface needs a way to list its own jobs)

`POST /api/jobs?_action=list`, either party, req `{}` (an empty JSON body; no params — the JWT is the scope). **PINNED envelope:** `{ jobs: [ { id, title, status, total_cents, updated_at } ] }`, newest-updated first.

- **Client**: OWN jobs only, **non-`draft` only** — tenant-scoped through the same `auth_user_id → clients` resolution the gates use (`requireClient` semantics); `draft` jobs simply don't appear (the list-shaped face of existence-hiding — no 404 games on an index).
- **Admin**: ALL jobs. **The one role-shaped envelope difference in Slice 1 (stated explicitly):** the admin's rows EACH carry an additive **`client_id`** key (the console's list needs the owner; a client's own rows would only repeat their own id, so the key is omitted on the client shape). Everything else is byte-identical.
- No money/schedule/fields in the envelope — the index is a navigation surface; `get` is one click away and stays the single full read.

```ts
// list — the jobs index (C1). Client: own non-draft; admin: all + client_id per row.
async function list(req: any, res: any) {
  const gate = await requireAdmin(req);
  if (gate.ok) {
    const q = await serviceClient().from('jobs')
      .select('id, client_id, title, status, total_cents, updated_at')
      .order('updated_at', { ascending: false });
    throwIfError(q.error);
    return res.status(200).json({ jobs: q.data ?? [] });   // admin shape: + client_id
  }
  if (gate.error === 'admin_only') {
    // A client caller: requireClient owns the resolution (a valid JWT with no clients
    // row is 401; its flag gate re-fires harmlessly — requireAdmin already passed it).
    const cg = await requireClient(req);
    if (!cg.ok) return res.status(cg.status).json({ error: cg.error, ...(cg.detail ?? {}) });
    const q = await serviceClient().from('jobs')
      .select('id, title, status, total_cents, updated_at')
      .eq('client_id', cg.client.id).neq('status', 'draft')
      .order('updated_at', { ascending: false });
    throwIfError(q.error);
    return res.status(200).json({ jobs: q.data ?? [] });   // client shape: own, non-draft
  }
  return res.status(gate.status).json({ error: gate.error, ...(gate.detail ?? {}) });
}
// (adds `requireClient` to the supa.js import line — the ONE Slice-1 caller of that gate)
```

Gate/error table — `list`:

| condition | response |
|---|---|
| no/invalid JWT · valid JWT with no `clients` row (client path) | 401 `unauthorized` |
| `setup_required` (either role) | 403 `setup_required` |
| ok (admin) | 200 `{ jobs: [ { id, client_id, title, status, total_cents, updated_at } ] }` |
| ok (client) | 200 `{ jobs: [ { id, title, status, total_cents, updated_at } ] }` — own, non-`draft` |

Surface bind: **the client portal's home/jobs surface (Surface 7) binds here** — `packet/data-flow.md` carries this envelope and the brief's Surface-7 binds to it. Verification (landmine-25 style — one chained command; run after V1's actors exist; asserts BOTH role shapes + draft invisibility):

```bash
AJWT=$(grep -m1 '^TEST_AJWT=' .gate-scratch 2>/dev/null | cut -d= -f2-); \
CJWT=$(grep -m1 '^TEST_CJWT=' .gate-scratch 2>/dev/null | cut -d= -f2-); \
JOB=$(grep -m1 '^TEST_JOB=' .gate-scratch 2>/dev/null | cut -d= -f2-); \
[ -n "$AJWT" ] && [ -n "$CJWT" ] && [ -n "$JOB" ] || { echo "missing TEST_* values — run V1/V2 first"; exit 1; }; \
echo "— admin list (EXPECT the probe job present WITH client_id):"; \
curl -s -X POST "https://dev.contract.august.style/api/jobs?_action=list" \
  -H "Authorization: Bearer $AJWT" -H "Content-Type: application/json" -d '{}' \
  | jq --arg j "$JOB" '.jobs[] | select(.id == $j) | {id, has_client_id: (has("client_id"))}'; \
echo "— client list while the job is DRAFT (EXPECT []; draft never appears):"; \
curl -s -X POST "https://dev.contract.august.style/api/jobs?_action=list" \
  -H "Authorization: Bearer $CJWT" -H "Content-Type: application/json" -d '{}' \
  | jq --arg j "$JOB" '[.jobs[] | select(.id == $j)]'; \
echo "— tokenless (EXPECT 401):"; \
curl -s -o /dev/null -w '%{http_code}\n' -X POST \
  "https://dev.contract.august.style/api/jobs?_action=list" -H "Content-Type: application/json" -d '{}'
# EXPECT: {"id":"job_…","has_client_id":true} · [] · 401. Re-run the client list AFTER V3's
# open-to-client: the job appears, WITHOUT a client_id key (the role-shaped difference).
```

#### 1.2.4 `create` — mint + atomic seed

`POST /api/jobs?_action=create`, admin-only. Req `{ client_id, title }` → `{ job: {…, status:"draft"} }`. Seeds: the 23 catalog rows (identity FROM the clients row; terms WITH their legacy starters; `contractor_legal_name` filled in-tx from the job row, A7; **NO projection rows**) + all 24 library sections (the tree, `parent_key` per row) + the `job_created` event — one RPC, atomic. A `job_` PK collision (astronomically rare at 32^14) re-mints and retries, bounded.

```ts
async function create(req: any, res: any) {
  const gate = await requireAdmin(req);
  if (!gate.ok) return res.status(gate.status).json({ error: gate.error, ...(gate.detail ?? {}) });
  const { client_id, title } = req.body ?? {};
  if (typeof client_id !== 'string' || !client_id || typeof title !== 'string' || !title.trim())
    return bad(res, 'client_id and a non-empty title are required');
  const sb = serviceClient();
  const clientQ = await sb.from('clients').select('*').eq('id', client_id).single();
  if (clientQ.error || !clientQ.data) return res.status(404).json({ error: 'not_found' });
  let jobRow: any = null;
  for (let attempt = 0; attempt < 3; attempt++) {
    const jobId = mintId('job');
    const { data, error } = await sb.rpc('create_job_with_seed', {
      p_job_id: jobId, p_client_id: client_id, p_title: title.trim(),
      p_fields: seedRows(jobId, clientQ.data),     // 23 rows; projection skip + terms starters inside
      p_sections: seedSectionRows(jobId)           // 24 rows, library-verbatim tree (parents first)
    });
    if (!error) { jobRow = data; break; }
    if (error.code === '23505' && attempt < 2) continue;     // pk collision: re-mint
    throwIfError(error);
  }
  return res.status(200).json({ job: pick(jobRow, JOB_KEYS) });
}
```

Gate/error table — `create`:

| condition | response |
|---|---|
| no/invalid JWT | 401 `unauthorized` |
| client-role caller | 403 `admin_only` |
| missing/empty `client_id`/`title` | 400 `invalid_input` |
| `client_id` matches no client | 404 `not_found` |
| ok | 200 `{ job }` — status `draft` (transition 1, sole owner) |

#### 1.2.5 `open-to-client` — the guarded transition + invite

`POST /api/jobs?_action=open-to-client`, admin-only. Transition 2 (`draft → negotiating`, sole owner). The guard is a SINGLE conditional UPDATE (`… where id and status='draft'`) — atomic guard-plus-write, no read-then-write race, no RPC needed. Then two events, then the invite send via `sendEmail` — the invite body is a **plain link to the login page** when the client has completed setup, and carries a **freshly-minted setup link** when `setup_completed_at IS NULL` (design pass v8.4.2 N10: a client who has not set up cannot sign in — the account's password is the discarded random secret — so a login-page link would be a dead end at the exact moment we are asking them to act; minting here also NULLs the two cadence stamps, because a job invitation is a fresh ask and the reminder clock should restart, and the newly-issued link invalidating an older unused one is the standing single-live-token rule doing its job). NO credential either way (locked decision 3). A transport failure does NOT roll the transition back: the response then carries `email.message_id: null` and `email_log` records the failure. **Recovery is out-of-band, and that is the settled Slice-1 posture — there is deliberately no `resend-invite` action** (the invite body is a plain login-page link with no token and no credential, so the admin simply hands the client that URL; see this phase's tail pin 2).

```ts
async function openToClient(req: any, res: any) {
  const gate = await requireAdmin(req);
  if (!gate.ok) return res.status(gate.status).json({ error: gate.error, ...(gate.detail ?? {}) });
  const { job_id } = req.body ?? {};
  if (typeof job_id !== 'string' || !job_id) return bad(res, 'job_id required');
  const sb = serviceClient();
  const jobQ = await sb.from('jobs').select('id, status, client_id, title').eq('id', job_id).single();
  if (jobQ.error || !jobQ.data) return res.status(404).json({ error: 'not_found' });
  const flip = await sb.from('jobs')
    // client_last_notified_at is stamped in the SAME write as the flip: every
    // pre-invite draft edit (the values-modal wizard writes update-fields while
    // the job is still draft) is covered BY the invite. Without this the client's
    // first digest replays edits to a contract they had not been shown yet.
    .update({ status: 'negotiating', client_last_notified_at: new Date().toISOString() })
    .eq('id', job_id).eq('status', 'draft').select('id');    // atomic guard+write
  throwIfError(flip.error);
  if (!flip.data?.length) return res.status(409).json({ error: 'must_be_draft' });
  await appendEvent(sb, { job_id, actor: 'admin', type: 'opened_to_client', payload: {} });
  await appendEvent(sb, { job_id, actor: 'admin', type: 'status_changed',
    payload: { from: 'draft', to: 'negotiating' } });
  const clientQ = await sb.from('clients').select('id, email, name, setup_completed_at')
    .eq('id', jobQ.data.client_id).single();
  throwIfError(clientQ.error);
  // N10: an un-set-up client CANNOT sign in, so the invite must carry a setup link or it is a
  // dead end. Minting here also NULLs both cadence stamps — a job invitation is a fresh ask, so
  // the reminder clock restarts, and the new link superseding an old unused one is the standing
  // single-live-token rule, not a side effect to apologise for.
  let setup_url: string | null = null;
  if (!clientQ.data.setup_completed_at) {
    const token = mintAuthToken();
    const { error: tErr } = await sb.from('clients').update({
      setup_token_hash: hashAuthToken(token),
      setup_token_expires_at: tokenExpiry(SETUP_TOKEN_TTL_DAYS),
      setup_attempts: SETUP_SURNAME_MAX_ATTEMPTS,
      setup_reminder_sent_at: null,
      setup_expiry_notified_at: null
    }).eq('id', clientQ.data.id);
    throwIfError(tErr);
    setup_url = `${requestBaseUrl(req)}/setup?t=${token}`;
  }
  // The caller composes the message (A4 — templates are pure builders; the transport sends).
  const msg = inviteEmail({ client_name: clientQ.data.name, job_title: jobQ.data.title,
    login_url: `${requestBaseUrl(req)}/`, setup_url });
  const send = await sendEmail({ to: clientQ.data.email, subject: msg.subject,
    html: msg.html, text: msg.text, template_key: 'invite',
    job_id, client_id: clientQ.data.id });
  return res.status(200).json({ ok: true, job_id, status: 'negotiating',
    email: { to: clientQ.data.email, template_key: 'invite', message_id: send.message_id },
    setup_issued: setup_url !== null });
}
```

Partial-failure posture (why this one is NOT an RPC): the flip is a single atomic statement; the two events are advisory (`opened_to_client`/`status_changed` are NOT in the content-change set — nothing load-bearing reads them); a crash between flip and events leaves a correct job state with a thinner history, and the send is last so an email can never fire for a flip that didn't happen.

Gate/error table — `open-to-client`:

| condition | response |
|---|---|
| no/invalid JWT | 401 `unauthorized` |
| client-role caller | 403 `admin_only` |
| missing `job_id` | 400 `invalid_input` |
| job not found | 404 `not_found` |
| status ≠ `draft` (incl. replay) | 409 `must_be_draft` |
| ok | 200 `{ ok, job_id, status:"negotiating", email:{ to, template_key:"invite", message_id }, setup_issued }` |

#### 1.2.6 `update-fields` · `review-change` · `agree`

**Surface-language pin (for CD — the wire vocabulary does NOT rename):** the party-facing affordance for `agree` is **"I'm done making edits"**; `agreed:false, awaiting:"other_party"` renders as "You're done — waiting on <other party>"; status `agreed` renders as "Both parties are done — ready to finalize". The directed review list (approve / edit / reject per change) is a VIEW over `pending_review_by` + the events feed — no new endpoint; the `agreement` block (§1.2.3) drives the "Are you still done making edits?" re-confirm — shown when the viewer holds zero flags AND has a prior `agreed` event that is stale; default-YES; confirming just calls `agree`.

**`update-fields`** — `POST /api/jobs?_action=update-fields`, either party. Req `{ job_id, fields:[{ field_key, value, reasoning? }] }`. The batch is ATOMIC in both directions: validation is all-or-nothing BEFORE the RPC (one bad entry rejects the whole request, nothing written — the checks: status gate, tenant gate via `requireJobAccess`, field-class gate via the catalog, value-shape gate for `number`/`money` types, and the REASONING gate), and the writes+events+revert land in one transaction (`update_fields_tx`). **Reasoning rule:** `reasoning` is REQUIRED per entry when that entry is a COUNTER-EDIT — the target row's `pending_review_by` = caller at write time; a fresh edit of a settled row needs none. Missing-when-required → `422 reasoning_required` `{field_key}`, whole batch rejected (the TS pre-check reads the flags for the friendly detail; the tx re-checks under lock, `P422R`). Validation of reasoning: non-empty after trim, ≤ 2000 chars, plain text (stored verbatim in the event payload; surfaces escape on render). Old values are read INSIDE the transaction (no read-then-write race on `old_value`). Duplicate `field_key` entries in one batch are rejected (400). **This action sends NO email** — notification is the session digest (Phase 1.4's mechanism); the code contains no send and must never grow one.

```ts
const REASONING_MAX = 2000;   // shared validation bound
function cleanReasoning(v: unknown): string | null | 'bad' {
  if (v === undefined || v === null) return null;
  if (typeof v !== 'string' || v.trim() === '' || v.length > REASONING_MAX) return 'bad';
  return v.trim();
}

async function updateFields(req: any, res: any) {
  const { job_id, fields } = req.body ?? {};
  if (typeof job_id !== 'string' || !job_id || !Array.isArray(fields) || fields.length === 0)
    return bad(res, 'job_id and a non-empty fields array are required');
  const access = await requireJobAccess(req, job_id);
  if (!access.ok) return res.status(access.status).json({ error: access.error, ...(access.detail ?? {}) });
  if (!WRITABLE.has(access.job.status))                 // fast path; the RPC re-checks under lock
    return res.status(423).json({ error: 'edit_locked' });
  const seen = new Set<string>();
  for (const f of fields) {                             // whole-batch validation, nothing written yet
    if (!f || typeof f.field_key !== 'string' || !f.field_key
        || !('value' in f) || (f.value !== null && typeof f.value !== 'string'))
      return bad(res, 'each fields entry needs field_key (string) and value (string|null)');
    if (seen.has(f.field_key)) return bad(res, `duplicate field_key in batch: ${f.field_key}`);
    seen.add(f.field_key);
    const auth = writeAuth(f.field_key, access.viewer.role);
    if (!auth.ok) return res.status(auth.status).json({ error: auth.error, ...auth.detail });
    // Value-shape gate: 'number' = decimal string; 'money' = integer-cent string;
    // 'date' = a real YYYY-MM-DD (work_start feeds Slice 2's text→date parse at
    // activate-signing — an unparseable value stored now is a signing-time failure).
    if (f.value !== null && auth.entry.type === 'number' && !/^\d+(\.\d+)?$/.test(f.value))
      return bad(res, `${f.field_key} must be a decimal number string`);
    if (f.value !== null && auth.entry.type === 'money' && !/^\d+$/.test(f.value))
      return bad(res, `${f.field_key} must be an integer-cents string`);
    if (f.value !== null && auth.entry.type === 'date'
        && (!DATE_RE.test(f.value) || Number.isNaN(Date.parse(f.value))))
      return bad(res, `${f.field_key} must be a real date in YYYY-MM-DD form`);
    if (cleanReasoning(f.reasoning) === 'bad')
      return bad(res, `reasoning must be a non-empty string of at most ${REASONING_MAX} chars`);
  }
  // Reasoning pre-check (friendly detail; the tx's P422R is the authoritative race-closer):
  const flagsQ = await serviceClient().from('contract_fields')
    .select('field_key, pending_review_by').eq('job_id', job_id)
    .in('field_key', [...seen]);
  throwIfError(flagsQ.error);
  for (const row of flagsQ.data ?? []) {
    const entry = fields.find((f: any) => f.field_key === row.field_key);
    if (row.pending_review_by === access.viewer.role && cleanReasoning(entry.reasoning) === null)
      return res.status(422).json({ error: 'reasoning_required', field_key: row.field_key });
  }
  const { data, error } = await serviceClient().rpc('update_fields_tx', {
    p_job_id: job_id, p_actor: access.viewer.role,
    p_fields: fields.map((f: any) => ({ field_key: f.field_key, value: f.value,
      ...(cleanReasoning(f.reasoning) ? { reasoning: cleanReasoning(f.reasoning) } : {}) }))
  });
  throwIfError(error);
  // NO email here — change-review notification is the SESSION DIGEST (Phase 1.4).
  return res.status(200).json({ ok: true, job_id, status: data.status,
    fields: data.fields, events: data.events });
}
```

Gate/error table — `update-fields`:

| condition | response |
|---|---|
| no/invalid JWT | 401 `unauthorized` |
| client with `setup_required` | 403 `setup_required` |
| nonexistent/other-tenant job · client on `draft` | 404 `not_found` |
| malformed body · empty/duplicate/unknown keys · bad value shape · malformed reasoning | 400 `invalid_input` |
| projection key (`client_email`, `project_title`, `subtotal`, `discount`, `total_due`) | 400 `projection_field` `{field_key}` |
| admin-only key (`contractor_legal_name`) from client | 403 `forbidden_field` `{field_key}` |
| counter-edit entry without reasoning | 422 `reasoning_required` `{field_key}` (whole batch rejected) |
| status `signing`+ (pre-check or in-tx) | 423 `edit_locked` |
| ok at `draft`/`negotiating` | 200, `status` unchanged |
| ok at `agreed` | 200, `status:"negotiating"` (the ninth transition, in-tx) |

**`review-change`** — `POST /api/jobs?_action=review-change`, either party — **replaces `mark-reviewed` on the wire** (one review action, two verbs; the old name survives only in historical records).

**Verb `approve`** — semantics BYTE-IDENTICAL to the retired mark-reviewed: req `{ job_id, verb:"approve", fields:[field_key], sections:[section_key] }` (either list may be empty; both empty = a valid no-op). Clears `pending_review_by` ONLY where it equals the caller — enforced atomically per row by the conditional UPDATE (`.eq('pending_review_by', role)`), so other-party flags, already-clear rows, and unknown keys are all silently skipped, never errors. One `field_reviewed`/`section_reviewed` event per row ACTUALLY cleared; the response's `reviewed` lists are the actually-cleared keys (not the requested ones — the UI needs truth, not an echo). **No status gate**: clearing a flag pointed at you is harmless at any status the caller can access, and it is NOT a content change. Not a transaction: each clear+event pair is sequential and idempotent (a re-run skips already-cleared rows), so a midway failure leaves a benign, re-runnable state.

**Verb `reject`** — the NEW first-class response: "I refuse this change; put it back." Req `{ job_id, verb:"reject", target:{ kind:"field"|"section", key }, reasoning }` — exactly ONE target per call (reasoning is per-change; batch rejects with one shared reasoning would be incoherent); reasoning REQUIRED (`422 reasoning_required`). The whole semantic lives in `review_reject_tx` (§1.2.0): restore from the OLDEST event of the author's pending run (the last state the rejecter stood on), flag the row BACK to the author, `field_rejected`/`section_rejected` event (CONTENT changes — see `events.ts`), ninth-transition revert at `agreed`; a run bottoming at `section_added` DELETES the row (a rejected added-section is removed, snapshotted in the event). Guard: the target must exist with `pending_review_by` = caller, else `409 no_rejectable_change` — unlike approve's silent skip, a reject that cannot apply must not pretend it did. A reject IS a content write: `signing`+ rejects it `423`; at `agreed` it applies and reverts (status shows it). **The loop is legal**: the author may approve the rejection, counter-edit (reasoning required), or reject the rejection (reasoning required) — that is negotiation, and the stale-agree predicate keeps it honest.

```ts
async function reviewChange(req: any, res: any) {
  const { job_id, verb } = req.body ?? {};
  if (typeof job_id !== 'string' || !job_id) return bad(res, 'job_id required');
  if (verb !== 'approve' && verb !== 'reject') return bad(res, "verb must be 'approve' or 'reject'");
  const access = await requireJobAccess(req, job_id);
  if (!access.ok) return res.status(access.status).json({ error: access.error, ...(access.detail ?? {}) });
  const role = access.viewer.role;
  const sb = serviceClient();

  if (verb === 'approve') {
    const fields = req.body?.fields ?? [];
    const sections = req.body?.sections ?? [];
    if (!Array.isArray(fields) || !Array.isArray(sections)
        || ![...fields, ...sections].every((k: any) => typeof k === 'string' && k))
      return bad(res, 'fields[] and/or sections[] of string keys required');
    const clearedFields: string[] = []; const clearedSections: string[] = [];
    const events: any[] = [];
    for (const key of fields) {
      const upd = await sb.from('contract_fields').update({ pending_review_by: null })
        .eq('job_id', job_id).eq('field_key', key).eq('pending_review_by', role)
        .select('field_key, value, updated_by');
      throwIfError(upd.error);
      if (!upd.data?.length) continue;                     // not flagged for caller: silent skip
      const row = upd.data[0];
      events.push(await appendEvent(sb, { job_id, actor: role, type: 'field_reviewed',
        payload: { field_key: key, reviewed_change_by: row.updated_by, value: row.value } }));
      clearedFields.push(key);
    }
    for (const key of sections) {
      const upd = await sb.from('contract_sections').update({ pending_review_by: null })
        .eq('job_id', job_id).eq('section_key', key).eq('pending_review_by', role)
        .select('section_key, title, updated_by');
      throwIfError(upd.error);
      if (!upd.data?.length) continue;
      const row = upd.data[0];
      events.push(await appendEvent(sb, { job_id, actor: role, type: 'section_reviewed',
        payload: { section_key: key, reviewed_change_by: row.updated_by, title: row.title } }));
      clearedSections.push(key);
    }
    return res.status(200).json({ ok: true, job_id,
      reviewed: { fields: clearedFields, sections: clearedSections }, events });
  }

  // verb === 'reject' — one target, reasoning required; the tx owns the semantics.
  const target = req.body?.target;
  if (!target || (target.kind !== 'field' && target.kind !== 'section')
      || typeof target.key !== 'string' || !target.key)
    return bad(res, "target { kind: 'field'|'section', key } required");
  const reasoning = cleanReasoning(req.body?.reasoning);
  if (reasoning === 'bad' || reasoning === null)
    return res.status(422).json({ error: 'reasoning_required',
      kind: target.kind, key: target.key });
  const { data, error } = await sb.rpc('review_reject_tx', {
    p_job_id: job_id, p_actor: role, p_kind: target.kind,
    p_key: target.key, p_reasoning: reasoning
  });
  throwIfError(error);   // P409R → 409 no_rejectable_change · P0423 → 423 · P0404 → 404 (mapDbError)
  return res.status(200).json({ ok: true, job_id, status: data.status,
    target: data.target, restored: data.restored,
    ...(data.deleted_section_key ? { deleted_section_key: data.deleted_section_key } : {}),
    events: data.events });
}
```

(Known wrinkle, accepted: the approve flag-clear UPDATE bumps the row's `updated_at` via `moddatetime` even though the value didn't change — the events feed carries the true change history, and nothing binds "value last changed" to `updated_at`.)

Gate/error table — `review-change`:

| condition | response |
|---|---|
| no/invalid JWT | 401 `unauthorized` |
| client with `setup_required` | 403 `setup_required` |
| nonexistent/other-tenant job · client on `draft` | 404 `not_found` |
| malformed body (bad verb, bad target, bad lists) | 400 `invalid_input` |
| approve | ALWAYS 200 (skips are silent by design; `reviewed` lists may be empty) |
| reject without/with malformed reasoning | 422 `reasoning_required` `{kind, key}` |
| reject on a row not flagged for the caller / no pending run | 409 `no_rejectable_change` (in-tx `P409R`) |
| reject at `signing`+ | 423 `edit_locked` (a reject IS a content write) |
| reject ok at `agreed` | 200 with `status:"negotiating"` (the revert) |
| reject ok | 200 `{ ok, job_id, status, target, restored \| null, deleted_section_key?, events }` |

**`agree`** — `POST /api/jobs?_action=agree`, either party. Req `{ job_id }`. The settled predicate, exactly: **`agreed` ⟺ both parties' latest `agreed` events postdate `LC` (the last content change: `max(created_at)` over this job's events with `type ∈ CONTENT_CHANGE`, falling back to the job's `created_at`) AND zero live pending flags across BOTH tables.** The caller-held-flags 409 comes first (you cannot assent to a state you have not reviewed). `agree` is the SOLE owner of transition 3; the flip is a conditional-UPDATE CAS plus a **post-flip stale re-check** — the one race the CAS alone cannot close is a content write landing between predicate evaluation and the flip (at 2-party scale it is a real "A agrees while B edits" interleaving, and an undeserved `agreed` would flow into Slice-2 `activate-signing`, i.e. a signed contract nobody assented to). The re-check re-runs the predicate after winning the CAS and reverts if it no longer holds. Idempotent: `agree` on an already-`agreed` job is a success no-op.

```ts
// The predicate, recomputed from events on every call (deliberately uncached).
// Timestamp comparison is Date.parse (numeric): string compare would break on precision
// differences, and a same-millisecond tie fails CLOSED (not-yet-agreed -> re-agree), the safe side.
// ALSO the source of jobs.get's `agreement` block — the same code answers
// "may this agree flip?" and "should the surface show the still-done re-confirm?".
async function evaluateAgreed(jobId: string, jobCreatedAt: string): Promise<{
  agreed: boolean; agreed_at: string | null;
  admin_agreed_at: string | null; client_agreed_at: string | null;
  last_content_change_at: string;
}> {
  const sb = serviceClient();
  const [lcRaw, agreesQ, pendF, pendS] = await Promise.all([
    lastContentChangeAt(sb, jobId),          // Phase 1.0's authored signature: db first,
                                             // null when no content change yet
    sb.from('events').select('actor, created_at').eq('job_id', jobId).eq('type', 'agreed')
      .order('created_at', { ascending: false }).order('id', { ascending: false }),
    sb.from('contract_fields').select('field_key', { count: 'exact', head: true })
      .eq('job_id', jobId).not('pending_review_by', 'is', null),
    sb.from('contract_sections').select('section_key', { count: 'exact', head: true })
      .eq('job_id', jobId).not('pending_review_by', 'is', null)
  ]);
  throwIfError(agreesQ.error); throwIfError(pendF.error); throwIfError(pendS.error);
  const lc = lcRaw ?? jobCreatedAt;          // null fallback = the job's creation time
  const latest: any = { admin: null, client: null };
  for (const ev of agreesQ.data ?? []) if (!latest[ev.actor]) latest[ev.actor] = ev.created_at;
  const lcMs = Date.parse(lc);
  const pending = (pendF.count ?? 0) + (pendS.count ?? 0);
  const agreed = !!latest.admin && !!latest.client
    && Date.parse(latest.admin) > lcMs && Date.parse(latest.client) > lcMs && pending === 0;
  const agreed_at = agreed
    ? (Date.parse(latest.admin) > Date.parse(latest.client) ? latest.admin : latest.client)
    : null;                                  // the completing (later) assent's timestamp
  return { agreed, agreed_at, admin_agreed_at: latest.admin, client_agreed_at: latest.client,
           last_content_change_at: lc };
}

async function agree(req: any, res: any) {
  const { job_id } = req.body ?? {};
  if (typeof job_id !== 'string' || !job_id) return bad(res, 'job_id required');
  const access = await requireJobAccess(req, job_id);
  if (!access.ok) return res.status(access.status).json({ error: access.error, ...(access.detail ?? {}) });
  const job = access.job;
  const role = access.viewer.role;
  if (job.status === 'agreed') {                          // idempotent success no-op
    const v = await evaluateAgreed(job_id, job.created_at);
    return res.status(200).json({ ok: true, job_id, status: 'agreed', agreed: true,
      agreed_at: v.agreed_at });
  }
  if (job.status !== 'negotiating') {
    // PINNED (the canonical-table note): agree at signing+ = the job is
    // write-frozen -> 423 edit_locked; agree at draft = a malformed ask -> 400.
    if (job.status === 'draft')
      return bad(res, 'agree requires status negotiating or agreed (job is draft)');
    return res.status(423).json({ error: 'edit_locked' });
  }
  const sb = serviceClient();
  const [pf, ps] = await Promise.all([                    // caller-held flags -> 409, names them
    sb.from('contract_fields').select('field_key')
      .eq('job_id', job_id).eq('pending_review_by', role),
    sb.from('contract_sections').select('section_key')
      .eq('job_id', job_id).eq('pending_review_by', role)
  ]);
  throwIfError(pf.error); throwIfError(ps.error);
  if ((pf.data?.length ?? 0) > 0 || (ps.data?.length ?? 0) > 0)
    return res.status(409).json({ ok: false, error: 'must_review_first',
      pending: { fields: (pf.data ?? []).map((r: any) => r.field_key),
                 sections: (ps.data ?? []).map((r: any) => r.section_key) } });
  await appendEvent(sb, { job_id, actor: role, type: 'agreed', payload: {} });  // per-party assent
  const verdict = await evaluateAgreed(job_id, job.created_at);
  if (!verdict.agreed)
    return res.status(200).json({ ok: true, job_id, status: 'negotiating',
      agreed: false, awaiting: 'other_party' });
  const flip = await sb.from('jobs').update({ status: 'agreed' })
    .eq('id', job_id).eq('status', 'negotiating').select('id');   // CAS: transition 3, sole owner
  throwIfError(flip.error);
  if (!flip.data?.length) {                               // lost the CAS: report current truth
    const now = await sb.from('jobs').select('status, created_at').eq('id', job_id).single();
    throwIfError(now.error);
    if (now.data.status === 'agreed') {
      const v = await evaluateAgreed(job_id, job.created_at);
      return res.status(200).json({ ok: true, job_id, status: 'agreed', agreed: true,
        agreed_at: v.agreed_at });
    }
    return res.status(200).json({ ok: true, job_id, status: now.data.status,
      agreed: false, awaiting: 'other_party' });
  }
  // Post-flip stale re-check: a content write can land between evaluation and the CAS
  // (update_fields_tx / section_write_tx write at 'negotiating' without touching status).
  // If the predicate no longer holds, revert — an undeserved 'agreed' must never survive
  // (activate-signing requires it; GOALS #5). Fails closed.
  const recheck = await evaluateAgreed(job_id, job.created_at);
  if (!recheck.agreed) {
    await sb.from('jobs').update({ status: 'negotiating' })
      .eq('id', job_id).eq('status', 'agreed');
    await appendEvent(sb, { job_id, actor: 'system', type: 'status_changed',
      payload: { from: 'agreed', to: 'negotiating', reason: 'stale_agree_guard' } });
    return res.status(200).json({ ok: true, job_id, status: 'negotiating',
      agreed: false, awaiting: 'other_party' });
  }
  await appendEvent(sb, { job_id, actor: role, type: 'status_changed',
    payload: { from: 'negotiating', to: 'agreed' } });
  // Surface copy: "Both parties are done making edits — ready to finalize."
  // Design pass v8.4.1 (N3): the flip is transactional news to BOTH parties,
  // whichever of them completed it — the admin gets contract_agreed (the
  // finalize to-do; also correct when he is the completer: the email is the
  // durable record of the activate-signing obligation), the client gets
  // contract_agreed_client (the agreement-complete confirmation). Both links
  // are the app root (deep links are a later enhancement; no copy promises one).
  const clientQ = await sb.from('clients').select('*').eq('id', job.client_id).single();
  throwIfError(clientQ.error);
  // THE Stripe moment (design pass v8.4.2 N15). Runs AFTER the post-flip stale re-check —
  // so no ledger entry is ever created for a flip that gets reverted — and BEFORE the two
  // sends. Non-blocking by construction: a failure leaves stripe_customer_id null and the
  // Slice-3 checkout backstop repairs it, because that is where money actually moves.
  await ensureStripeCustomer(sb, clientQ.data);
  const adminMsg = contractAgreedEmail({ job_title: job.title, client_name: clientQ.data.name,
    job_url: `${requestBaseUrl(req)}/` });
  await sendEmail({ to: ADMIN_NOTIFY_EMAIL, subject: adminMsg.subject, html: adminMsg.html,
    text: adminMsg.text, template_key: 'contract_agreed', job_id, client_id: job.client_id });
  const clientMsg = contractAgreedClientEmail({ client_name: clientQ.data.name,
    job_title: job.title, contractor_name: job.contractor_legal_name,
    portal_url: `${requestBaseUrl(req)}/` });
  await sendEmail({ to: clientQ.data.email, subject: clientMsg.subject, html: clientMsg.html,
    text: clientMsg.text, template_key: 'contract_agreed_client', job_id, client_id: job.client_id });
  // Both parties just assented to the exact current state, so the flip IS the
  // notification of everything before it: advance BOTH digest stamps (same
  // stamp-with-the-transition posture as open-to-client; same accepted email-
  // failure posture — email_log carries a failed send, the stamp advances).
  const flipStamp = new Date().toISOString();
  await sb.from('jobs')
    .update({ admin_last_notified_at: flipStamp, client_last_notified_at: flipStamp })
    .eq('id', job_id);
  return res.status(200).json({ ok: true, job_id, status: 'agreed', agreed: true,
    agreed_at: verdict.agreed_at });
}
```

Gate/error table — `agree`:

| condition | response |
|---|---|
| no/invalid JWT | 401 `unauthorized` |
| client with `setup_required` | 403 `setup_required` |
| nonexistent/other-tenant job · client on `draft` | 404 `not_found` |
| status = `draft` | 400 `invalid_input` (a malformed ask) |
| status `signing`+ | 423 `edit_locked` (the job is write-frozen) |
| caller holds any pending flag | 409 `must_review_first` `{ pending: { fields, sections } }` |
| assent recorded, other party outstanding/stale | 200 `{ ok, status:"negotiating", agreed:false, awaiting:"other_party" }` |
| completing assent | 200 `{ ok, status:"agreed", agreed:true, agreed_at }` + `ensureStripeCustomer` (non-blocking) + the `contract_agreed` (admin) / `contract_agreed_client` (client) pair + both digest stamps advanced |
| already `agreed` (replay) | 200 idempotent success (no new event, no email) |

#### 1.2.7 `add-section` · `update-section` · `delete-section` — the mechanic + GAP 1.4 CLOSED

**Key-minting (closes gap 1.4 — deferred past its slice, now pinned):**
- **Format**: party-added sections get `section_key = 'custom_' + <8-char Crockford body>` (alphabet `0123456789abcdefghjkmnpqrstvwxyz`, CSPRNG — the mintId algorithm at body length 8), minted server-side by `mintSectionKey()` in `api/_lib/ids.ts` (an ADDITION to the Phase-1.0 ids contract; same module so the alphabet/CSPRNG live once). 8 chars because the key is scoped per-job by the `(job_id, section_key)` PK (a job holds tens of sections, not millions — 32⁸ ≈ 1.1 × 10¹² is ample) and short keys keep DOM/data attributes and event payloads readable. The `custom_` prefix is disjoint from all 24 library keys BY CONSTRUCTION (no library key starts with `custom_`), so a party-added key can never shadow a library section. (The old library-slot/appendix distinction is gone — the Slice-2 builder walks the live tree and prints party-added sections IN PLACE; the prefix remains useful provenance.)
- **Uniqueness**: enforced by the PK; a collision surfaces as SQLSTATE `23505` from `section_write_tx`'s insert, and the action re-mints + retries (bounded, 3 attempts total) — same pattern as `create`'s job-id mint.
- **Placement is INTENT, never raw positions (supersedes the old optional `position` param, RETIRED from the wire):** `add-section` carries `parent_key?` (absent/null = top level) and `after_key?` (`null` = FIRST among siblings; ABSENT = append at end of the tier); `update-section` carries `parent_key?` (present = reparent) and `after_key?` (present = reposition). Rationale: "click-between-to-insert" and drag-drop both know their NEIGHBORS, not integer encodings; server-side placement (`section_place`, §1.2.0 — midpoint or an order-preserving tier re-space that is deliberately NOT a content change) removes every client-side gap-math race. Positions are never shown to users — numbering (`1.` / `1.1`) is computed from the tree at render. **Tie-break PINNED**: sibling order = `(position asc, section_key asc)` within a tier, so collisions (the schema allows them) stay deterministic.
- **Starting `title`/`body`**: BOTH come from the caller — `title` required non-empty; `body` required, a string, empty `''` allowed (a party may open a clause and negotiate its text through subsequent edits; nothing downstream requires non-empty bodies in Slice 1, and the fresh section is born flagged for the other party anyway). There is no server-side template body — the library is the only prefab source, and party-added sections are freehand by design.

**Mechanic (all three)**: either party; three-check write auth (status gate `draft`-admin/`negotiating`-both/`agreed`-both-with-revert, `signing`+ → 423; tenant gate; no field-class gate — sections have no classes). `add`/`update` set `is_edited := true`, `updated_by := caller`, `pending_review_by := other` (counter-edit supersedes a pending review exactly as fields — and a counter-edit REQUIRES `reasoning`: `422 reasoning_required`, enforced in-tx `P422R`). **Reparent legality**: a subsection may be PROMOTED to top level; a CHILDLESS top-level section may be DEMOTED under a parent; a top-level section WITH children cannot be demoted (depth-2) → `422 invalid_parent`. **`delete` is the no-flag exception AND cascades**: a parent delete takes its children in the same transaction — an orphaned subsection under a deleted article is structurally meaningless, and silently promoting children would rewrite the contract's structure unasked (a party who wants to keep a child moves it out first, then deletes); the whole cascade is ONE `section_deleted` event (with `body_snapshot` + `children` snapshots — reviewable + re-addable) and ONE agree-invalidation; children's pending flags vanish with their rows. All three run through `section_write_tx` (atomic: placement + row op(s) + event + revert). A no-change `update` writes nothing and flips nothing (the phantom-change guard in the SQL). **Real reorders/reparents COUNT as content changes** (the standing pin — numbering renders from the tree, so order IS the document); the `section_changed` payload carries additive `old_position`/`new_position` and `old_parent_key`/`new_parent_key`; the silent re-space alone never emits anything. **No emails** (session digest — the phase pin).

```ts
async function addSection(req: any, res: any) {
  const { job_id, title, body, parent_key } = req.body ?? {};
  if (typeof job_id !== 'string' || !job_id) return bad(res, 'job_id required');
  if (typeof title !== 'string' || !title.trim()) return bad(res, 'non-empty title required');
  if (typeof body !== 'string') return bad(res, 'body (string, may be empty) required');
  if (parent_key !== undefined && parent_key !== null && typeof parent_key !== 'string')
    return bad(res, 'parent_key must be a string or null when given');
  const hasAfter = 'after_key' in (req.body ?? {});
  const after_key = req.body?.after_key;
  if (hasAfter && after_key !== null && typeof after_key !== 'string')
    return bad(res, 'after_key must be a string or null when given');
  const access = await requireJobAccess(req, job_id);
  if (!access.ok) return res.status(access.status).json({ error: access.error, ...(access.detail ?? {}) });
  if (!WRITABLE.has(access.job.status)) return res.status(423).json({ error: 'edit_locked' });
  // §2g: party-added body — syntax + known-token checks only (no required set for a custom_ key).
  const tok = validateSectionBody(null, body, ALLOWED_BODY_TOKENS);
  if (!tok.ok) return res.status(422).json({ error: tok.error, ...tok.detail });
  const sb = serviceClient();
  let out: any = null;
  for (let attempt = 0; attempt < 3; attempt++) {
    const key = mintSectionKey();                  // custom_<8-char Crockford body>
    const payload: any = { section_key: key, title: title.trim(), body,
      parent_key: parent_key ?? null };
    if (hasAfter) payload.after_key = after_key;   // presence vs absence is meaningful (§1.2.0)
    const { data, error } = await sb.rpc('section_write_tx', {
      p_job_id: job_id, p_actor: access.viewer.role, p_op: 'add', p_payload: payload
    });
    if (!error) { out = data; break; }
    if (error.code === '23505' && attempt < 2) continue;   // key collision: re-mint
    throwIfError(error);                           // P0422 → 422 invalid_parent upstream
  }
  // NO email — session digest (Phase 1.4).
  return res.status(200).json({ ok: true, job_id, status: out.status,
    section: out.section, events: out.events });
}

async function updateSection(req: any, res: any) {
  const b = req.body ?? {};
  const { job_id, section_key, title, body } = b;
  if (typeof job_id !== 'string' || !job_id || typeof section_key !== 'string' || !section_key)
    return bad(res, 'job_id and section_key required');
  if (title === undefined && body === undefined && !('parent_key' in b) && !('after_key' in b))
    return bad(res, 'at least one of title, body, parent_key, after_key required');
  if (title !== undefined && (typeof title !== 'string' || !title.trim()))
    return bad(res, 'title must be a non-empty string when given');
  if (body !== undefined && typeof body !== 'string')
    return bad(res, 'body must be a string when given');
  if ('parent_key' in b && b.parent_key !== null && typeof b.parent_key !== 'string')
    return bad(res, 'parent_key must be a string or null when given');
  if ('after_key' in b && b.after_key !== null && typeof b.after_key !== 'string')
    return bad(res, 'after_key must be a string or null when given');
  const reasoning = cleanReasoning(b.reasoning);
  if (reasoning === 'bad')
    return bad(res, `reasoning must be a non-empty string of at most ${REASONING_MAX} chars`);
  const access = await requireJobAccess(req, job_id);
  if (!access.ok) return res.status(access.status).json({ error: access.error, ...(access.detail ?? {}) });
  if (!WRITABLE.has(access.job.status)) return res.status(423).json({ error: 'edit_locked' });
  // §2g token preservation: (a) syntax, (b) known tokens, (c) the library row's required
  // set — a body that silently drops {{project_scope}} must never reach a signed PDF.
  if (body !== undefined) {
    const tok = validateSectionBody(section_key, body, ALLOWED_BODY_TOKENS);
    if (!tok.ok) return res.status(422).json({ error: tok.error, ...tok.detail });
  }
  // Reasoning pre-check (friendly detail; the tx's P422R closes the race):
  const rowQ = await serviceClient().from('contract_sections')
    .select('pending_review_by').eq('job_id', job_id).eq('section_key', section_key).maybeSingle();
  throwIfError(rowQ.error);
  if (rowQ.data?.pending_review_by === access.viewer.role && reasoning === null)
    return res.status(422).json({ error: 'reasoning_required', kind: 'section', key: section_key });
  const payload: any = { section_key };
  if (title !== undefined) payload.title = title.trim();
  if (body !== undefined) payload.body = body;
  if ('parent_key' in b) payload.parent_key = b.parent_key;
  if ('after_key' in b) payload.after_key = b.after_key;
  if (reasoning) payload.reasoning = reasoning;
  const { data, error } = await serviceClient().rpc('section_write_tx', {
    p_job_id: job_id, p_actor: access.viewer.role, p_op: 'update', p_payload: payload });
  throwIfError(error);   // P0404 → 404 · P0422 → 422 invalid_parent · P422R → 422 (mapDbError)
  // NO email — session digest (Phase 1.4).
  return res.status(200).json({ ok: true, job_id, status: data.status,
    section: data.section, events: data.events }); // no-op change: events [], section unchanged
}

async function deleteSection(req: any, res: any) {
  const { job_id, section_key } = req.body ?? {};
  if (typeof job_id !== 'string' || !job_id || typeof section_key !== 'string' || !section_key)
    return bad(res, 'job_id and section_key required');
  const access = await requireJobAccess(req, job_id);
  if (!access.ok) return res.status(access.status).json({ error: access.error, ...(access.detail ?? {}) });
  if (!WRITABLE.has(access.job.status)) return res.status(423).json({ error: 'edit_locked' });
  const { data, error } = await serviceClient().rpc('section_write_tx', {
    p_job_id: job_id, p_actor: access.viewer.role, p_op: 'delete', p_payload: { section_key } });
  throwIfError(error);
  // NO email — session digest (Phase 1.4). Delete carries NO pending flag (the exception);
  // section_deleted is a content change, so it still invalidates prior agrees. A parent
  // delete cascades — the response names the children it took.
  return res.status(200).json({ ok: true, job_id, status: data.status,
    deleted_section_key: data.deleted_section_key,
    deleted_child_keys: data.deleted_child_keys, events: data.events });
}
```

Gate/error table — all three section actions:

| condition | response |
|---|---|
| no/invalid JWT | 401 `unauthorized` |
| client with `setup_required` | 403 `setup_required` |
| nonexistent/other-tenant job · client on `draft` | 404 `not_found` |
| `section_key` matches no row (update/delete) · unknown `after_key` anchor | 404 `not_found` (in-tx `P0404`) |
| malformed body (per the validations above) | 400 `invalid_input` |
| nonexistent parent · depth-2 violation · self-parent · demoting a parent with children | 422 `invalid_parent` (in-tx `P0422`) |
| counter-edit (`update-section` on a row flagged for the caller) without reasoning | 422 `reasoning_required` `{kind, key}` |
| §2g body-token violation (`add-section`/`update-section`): malformed token · unknown token · a library row's required token dropped | 422 `token_syntax` `{message}` · `unknown_token` `{tokens}` · `required_token_missing` `{section_key, missing}` — nothing written |
| status `signing`+ | 423 `edit_locked` |
| ok at `agreed` | 200 with `status:"negotiating"` (the revert; delete included) |
| ok otherwise | 200, the envelopes above — the same shapes `packet/data-flow.md` carries |

#### 1.2.8 What this phase deliberately does NOT do

- **No `vercel.json` change** — the rewrite map is retired (skeleton decision); Phase 1.4 owns the file's final shape (cron block + the one E8 callback rewrite).
- **No money writes, no `payment_requests` writes** — Phase 1.3, whose `update` (money) calls THIS migration's `update_money_tx` (its revert event treatment is identical to the sibling functions) and whose `cancel` calls `cancel_job_tx` (§1.2.0).
- **No digest sends, no `*_last_notified_at` reads/writes** — Phase 1.4's mechanism; this phase only provides the columns and guarantees content events carry everything a digest needs (actor + type + payload + created_at).
- **Section-body stored form is SETTLED**: a markdown-subset text column — structure lives in the `parent_key` rows. **Token-preservation validation IS in this phase** (syntax + known-token + required-set, per `v8_4_1_ADDENDUM_TEMPLATES.md` §2g): `validateSectionBody` rides the generated library module (§1.0.8) and both section writers call it before any write (§1.2.7); its three `422` codes are canonical-table rows with live producers, and §A step 8i carries the negatives.

#### 1.2.9 Verification (run after Phases 1.0/1.1 are deployed to the dev preview + the migration is pushed; every step one chained command per landmine 25 — inline re-sourcing, no cross-tool-call state; all URLs = `dev.contract.august.style`, landmine 16)

**V0 — migration + lockdown proof.** Push per §1.2.0, then prove the functions exist AND anon cannot execute them (the revoke), AND the custom-SQLSTATE seam works:

```bash
SUPABASE_URL=$(grep -m1 '^PREVIEW_SUPABASE_URL=' .env.reference | cut -d= -f2-); \
PUB=$(grep -m1 '^SUPABASE_PUBLISHABLE_KEY=' .env.reference | cut -d= -f2-); \
SEC=$(grep -m1 '^PREVIEW_SUPABASE_SECRET_KEY=' .env.reference | cut -d= -f2-); \
echo "— anon probe (EXPECT permission denied / 42501; a P0404 here means the revoke FAILED):"; \
curl -s -X POST "$SUPABASE_URL/rest/v1/rpc/cancel_job_tx" -H "apikey: $PUB" \
  -H "Authorization: Bearer $PUB" -H "Content-Type: application/json" \
  -d '{"p_job_id":"job_probe_nonexistent"}'; echo; \
echo "— service probe (EXPECT code P0404 — proves execute for service_role AND the SQLSTATE seam):"; \
curl -s -X POST "$SUPABASE_URL/rest/v1/rpc/cancel_job_tx" -H "apikey: $SEC" \
  -H "Authorization: Bearer $SEC" -H "Content-Type: application/json" \
  -d '{"p_job_id":"job_probe_nonexistent"}'
```

**V1 — JWT captures.** Admin sign-in (password grant), recorded as `TEST_AJWT` (UPSERT — re-derivable). ⚠️ If `.env.reference` lacks `ADMIN_EMAIL`, hand-record it once (the Slice-0 admin user's sign-in email) before running:

```bash
SUPABASE_URL=$(grep -m1 '^PREVIEW_SUPABASE_URL=' .env.reference | cut -d= -f2-); \
PUB=$(grep -m1 '^SUPABASE_PUBLISHABLE_KEY=' .env.reference | cut -d= -f2-); \
ADMIN_EMAIL=$(grep -m1 '^ADMIN_EMAIL=' .env.reference | cut -d= -f2-); \
ADMIN_PASS=$(grep -m1 '^ADMIN_PASS=' .env.reference | cut -d= -f2-); \
[ -n "$ADMIN_EMAIL" ] || { echo "record ADMIN_EMAIL= in .env.reference first"; exit 1; }; \
AJWT=$(curl -s -X POST "$SUPABASE_URL/auth/v1/token?grant_type=password" -H "apikey: $PUB" \
  -H "Content-Type: application/json" \
  -d "{\"email\":\"$ADMIN_EMAIL\",\"password\":\"$ADMIN_PASS\"}" | jq -r '.access_token'); \
[ -n "$AJWT" ] && [ "$AJWT" != null ] || { echo "admin sign-in failed"; exit 1; }; \
{ grep -v '^TEST_AJWT=' .gate-scratch 2>/dev/null || true; printf 'TEST_AJWT=%s\n' "$AJWT"; } \
  > .gate-scratch.tmp && mv .gate-scratch.tmp .gate-scratch
```

Disposable client actors (test hygiene: minted fresh per run via Phase 1.1's `create-client`; ids recorded for cleanup). Client A, then the SAME pattern with `TEST_CUSB_*` names for hostile Client B:

```bash
AJWT=$(grep -m1 '^TEST_AJWT=' .gate-scratch 2>/dev/null | cut -d= -f2-); \
RUN=$(date +%s); \
R=$(curl -s -X POST "https://dev.contract.august.style/api/auth?_action=create-client" \
  -H "Authorization: Bearer $AJWT" -H "Content-Type: application/json" \
  -d "{\"name\":\"Probe A\",\"email\":\"probe-a-$RUN@august.style\",\"business\":\"Probe A LLC\",\"title\":\"Owner\",\"phone\":\"+1 555 0100\",\"address\":{\"line1\":\"12 Main St\",\"city\":\"Austin\",\"state\":\"TX\",\"postal_code\":\"78701\",\"country\":\"US\"}}"); \
CUS=$(echo "$R" | jq -r '.client.id'); \
STOK=$(echo "$R" | jq -r '.setup.url' | sed -n 's/.*[?&]t=\([^&]*\).*/\1/p'); \
[ -n "$CUS" ] && [ "$CUS" != null ] && [ -n "$STOK" ] || { echo "create-client failed: $R"; exit 1; }; \
{ grep -vE '^(TEST_CUS|TEST_CLIENT_EMAIL)=' .gate-scratch 2>/dev/null || true; \
  printf 'TEST_CUS=%s\nTEST_CLIENT_EMAIL=%s\n' "$CUS" "probe-a-$RUN@august.style"; } \
  > .gate-scratch.tmp && mv .gate-scratch.tmp .gate-scratch; \
SUPABASE_URL=$(grep -m1 '^PREVIEW_SUPABASE_URL=' .env.reference | cut -d= -f2-); \
PUB=$(grep -m1 '^SUPABASE_PUBLISHABLE_KEY=' .env.reference | cut -d= -f2-); \
TH=$(curl -s -X POST "https://dev.contract.august.style/api/auth?_action=redeem-setup" \
  -H "Content-Type: application/json" \
  -d "{\"token\":\"$STOK\",\"surname\":\"A\"}" | jq -r '.token_hash'); \
[ -n "$TH" ] && [ "$TH" != null ] || { echo "redeem-setup failed for client A"; exit 1; }; \
TJWT=$(curl -s -X POST "$SUPABASE_URL/auth/v1/verify" -H "apikey: $PUB" \
  -H "Content-Type: application/json" \
  -d "$(jq -n --arg t "$TH" '{type:"magiclink",token_hash:$t}')" | jq -r '.access_token'); \
[ -n "$TJWT" ] && [ "$TJWT" != null ] || { echo "token_hash exchange failed for client A"; exit 1; }; \
NP="probe-pass-$RUN-Aa1"; \
curl -s -X POST "https://dev.contract.august.style/api/auth?_action=complete-setup" \
  -H "Authorization: Bearer $TJWT" -H "Content-Type: application/json" \
  -d "{\"email\":\"probe-a-$RUN@august.style\",\"new_password\":\"$NP\",\"name\":\"Probe A\",\"business\":\"Probe A LLC\",\"title\":\"Owner\",\"phone\":\"+1 555 0100\"}" >/dev/null; \
CJWT=$(curl -s -X POST "$SUPABASE_URL/auth/v1/token?grant_type=password" -H "apikey: $PUB" \
  -H "Content-Type: application/json" \
  -d "{\"email\":\"probe-a-$RUN@august.style\",\"password\":\"$NP\"}" | jq -r '.access_token'); \
[ -n "$CJWT" ] && [ "$CJWT" != null ] || { echo "client A sign-in failed"; exit 1; }; \
{ grep -v '^TEST_CJWT=' .gate-scratch 2>/dev/null || true; printf 'TEST_CJWT=%s\n' "$CJWT"; } \
  > .gate-scratch.tmp && mv .gate-scratch.tmp .gate-scratch
```

**V2 — create + seed proof.** Create; assert exactly 23 field rows (NO projection keys; terms starters present; contractor filled in-tx), 24 sections (9 top-tier), `job_created` event, status `draft`:

```bash
AJWT=$(grep -m1 '^TEST_AJWT=' .gate-scratch 2>/dev/null | cut -d= -f2-); \
CUS=$(grep -m1 '^TEST_CUS=' .gate-scratch 2>/dev/null | cut -d= -f2-); \
JOB=$(curl -s -X POST "https://dev.contract.august.style/api/jobs?_action=create" \
  -H "Authorization: Bearer $AJWT" -H "Content-Type: application/json" \
  -d "{\"client_id\":\"$CUS\",\"title\":\"Probe build\"}" | jq -r '.job.id'); \
[ -n "$JOB" ] && [ "$JOB" != null ] || { echo "create failed"; exit 1; }; \
{ grep -v '^TEST_JOB=' .gate-scratch 2>/dev/null || true; printf 'TEST_JOB=%s\n' "$JOB"; } \
  > .gate-scratch.tmp && mv .gate-scratch.tmp .gate-scratch; \
curl -s "https://dev.contract.august.style/api/jobs?_action=get&job_id=$JOB" \
  -H "Authorization: Bearer $AJWT" | jq '{status: .job.status,
    fields: (.contract_fields | length),
    projection_leak: [.contract_fields[].field_key] |
      map(select(. == "client_email" or . == "project_title" or . == "subtotal"
                 or . == "discount" or . == "total_due")),
    sections: (.contract_sections | length),
    first_event: .events[-1].type, work_end_absent: (.job | has("work_end") | not)}'
# EXPECT: status "draft" · fields 23 (incl. the 9 terms rows WITH starter values — spot-check:
#         jq '.contract_fields[] | select(.field_key=="adjustment_window_days") | .value' == "30",
#         and contractor_legal_name == "Sean August Horvath" — the in-tx fill) ·
#         projection_leak [] · sections 24 (spot-check: jq '[.contract_sections[]
#         | select(.parent_key == null)] | length' == 9 — the top tier) ·
#         first_event "job_created" · work_end_absent true
```

**V3 — draft invisibility + open-to-client + replay 409.**

```bash
CJWT=$(grep -m1 '^TEST_CJWT=' .gate-scratch 2>/dev/null | cut -d= -f2-); \
JOB=$(grep -m1 '^TEST_JOB=' .gate-scratch 2>/dev/null | cut -d= -f2-); \
curl -s -o /dev/null -w "client-on-draft: %{http_code}\n" \
  "https://dev.contract.august.style/api/jobs?_action=get&job_id=$JOB" \
  -H "Authorization: Bearer $CJWT"                             # EXPECT 404 (existence-hiding)
AJWT=$(grep -m1 '^TEST_AJWT=' .gate-scratch 2>/dev/null | cut -d= -f2-); \
JOB=$(grep -m1 '^TEST_JOB=' .gate-scratch 2>/dev/null | cut -d= -f2-); \
curl -s -X POST "https://dev.contract.august.style/api/jobs?_action=open-to-client" \
  -H "Authorization: Bearer $AJWT" -H "Content-Type: application/json" \
  -d "{\"job_id\":\"$JOB\"}" | jq '{status, message_id: .email.message_id}'; \
curl -s -X POST "https://dev.contract.august.style/api/jobs?_action=open-to-client" \
  -H "Authorization: Bearer $AJWT" -H "Content-Type: application/json" \
  -d "{\"job_id\":\"$JOB\"}" | jq .
# EXPECT: first call status "negotiating" + non-null message_id (invite in inbox: plain login
#         link, NO credential); replay {"error":"must_be_draft"} (HTTP 409)
```

**V4 — the field dance (flags · 403/400 · counter-edit · review skip-vs-clear).**

```bash
CJWT=$(grep -m1 '^TEST_CJWT=' .gate-scratch 2>/dev/null | cut -d= -f2-); \
JOB=$(grep -m1 '^TEST_JOB=' .gate-scratch 2>/dev/null | cut -d= -f2-); \
echo "— client edits (EXPECT pending_review_by admin):"; \
curl -s -X POST "https://dev.contract.august.style/api/jobs?_action=update-fields" \
  -H "Authorization: Bearer $CJWT" -H "Content-Type: application/json" \
  -d "{\"job_id\":\"$JOB\",\"fields\":[{\"field_key\":\"client_business\",\"value\":\"Probe A Studio\"}]}" \
  | jq '{status, flag: .fields[0].pending_review_by, ev: .events[0].type}'; \
echo "— admin-only key from client (EXPECT 403 forbidden_field):"; \
curl -s -X POST "https://dev.contract.august.style/api/jobs?_action=update-fields" \
  -H "Authorization: Bearer $CJWT" -H "Content-Type: application/json" \
  -d "{\"job_id\":\"$JOB\",\"fields\":[{\"field_key\":\"contractor_legal_name\",\"value\":\"X\"}]}" | jq .; \
echo "— projection key (EXPECT 400 projection_field):"; \
curl -s -X POST "https://dev.contract.august.style/api/jobs?_action=update-fields" \
  -H "Authorization: Bearer $CJWT" -H "Content-Type: application/json" \
  -d "{\"job_id\":\"$JOB\",\"fields\":[{\"field_key\":\"client_email\",\"value\":\"x@y.z\"}]}" | jq .
AJWT=$(grep -m1 '^TEST_AJWT=' .gate-scratch 2>/dev/null | cut -d= -f2-); \
JOB=$(grep -m1 '^TEST_JOB=' .gate-scratch 2>/dev/null | cut -d= -f2-); \
echo "— admin REJECT without reasoning (EXPECT 422 reasoning_required):"; \
curl -s -X POST "https://dev.contract.august.style/api/jobs?_action=review-change" \
  -H "Authorization: Bearer $AJWT" -H "Content-Type: application/json" \
  -d "{\"job_id\":\"$JOB\",\"verb\":\"reject\",\"target\":{\"kind\":\"field\",\"key\":\"client_business\"}}" \
  -w '\nHTTP:%{http_code}\n'; \
echo "— admin approves BOTH keys (verb approve — the old mark-reviewed semantics); only the flagged one clears — then counter-edits:"; \
curl -s -X POST "https://dev.contract.august.style/api/jobs?_action=review-change" \
  -H "Authorization: Bearer $AJWT" -H "Content-Type: application/json" \
  -d "{\"job_id\":\"$JOB\",\"verb\":\"approve\",\"fields\":[\"client_business\",\"client_name\"]}" \
  | jq '{cleared: .reviewed.fields}'; \
curl -s -X POST "https://dev.contract.august.style/api/jobs?_action=update-fields" \
  -H "Authorization: Bearer $AJWT" -H "Content-Type: application/json" \
  -d "{\"job_id\":\"$JOB\",\"fields\":[{\"field_key\":\"client_business\",\"value\":\"Probe A Studio LLC\"}]}" \
  | jq '{flag_now_client: .fields[0].pending_review_by}'
# EXPECT: the reject probe 422 {"error":"reasoning_required",...} (nothing restored — reasoning
#         is REQUIRED); cleared ["client_business"] ONLY (client_name was never flagged ->
#         silently skipped); the follow-up edit flips the flag to "client" (pending_review_by
#         "client" — a fresh edit of a just-settled row, so NO reasoning needed)
```

**V4b — the REJECT restore (probes reasoning_required-in-batch + the restore + the flag-back).** Client counter-edits WITH reasoning (the row is flagged for them after V4), then admin REJECTS with reasoning; assert the value restored to the pre-run state and the flag points back at the client:

```bash
CJWT=$(grep -m1 '^TEST_CJWT=' .gate-scratch 2>/dev/null | cut -d= -f2-); \
AJWT=$(grep -m1 '^TEST_AJWT=' .gate-scratch 2>/dev/null | cut -d= -f2-); \
JOB=$(grep -m1 '^TEST_JOB=' .gate-scratch 2>/dev/null | cut -d= -f2-); \
echo "— client counter-edit WITHOUT reasoning (EXPECT 422 reasoning_required {field_key}):"; \
curl -s -X POST "https://dev.contract.august.style/api/jobs?_action=update-fields" \
  -H "Authorization: Bearer $CJWT" -H "Content-Type: application/json" \
  -d "{\"job_id\":\"$JOB\",\"fields\":[{\"field_key\":\"client_business\",\"value\":\"Probe A Group\"}]}" \
  -w '\nHTTP:%{http_code}\n'; \
echo "— client counter-edit WITH reasoning (EXPECT 200, flag back to admin):"; \
curl -s -X POST "https://dev.contract.august.style/api/jobs?_action=update-fields" \
  -H "Authorization: Bearer $CJWT" -H "Content-Type: application/json" \
  -d "{\"job_id\":\"$JOB\",\"fields\":[{\"field_key\":\"client_business\",\"value\":\"Probe A Group\",\"reasoning\":\"Group is the registered name.\"}]}" \
  | jq '{flag: .fields[0].pending_review_by, reasoning_in_event: .events[0].payload.reasoning}'; \
echo "— admin REJECTS the run (EXPECT restored_value = the pre-run state, flag back to client):"; \
curl -s -X POST "https://dev.contract.august.style/api/jobs?_action=review-change" \
  -H "Authorization: Bearer $AJWT" -H "Content-Type: application/json" \
  -d "{\"job_id\":\"$JOB\",\"verb\":\"reject\",\"target\":{\"kind\":\"field\",\"key\":\"client_business\"},\"reasoning\":\"The LLC name is what the bank knows.\"}" \
  | jq '{status, restored_value: .restored.value, flag: .restored.pending_review_by, ev: .events[0].type}'; \
echo "— reject again on the now-author-flagged row (EXPECT 409 no_rejectable_change):"; \
curl -s -X POST "https://dev.contract.august.style/api/jobs?_action=review-change" \
  -H "Authorization: Bearer $AJWT" -H "Content-Type: application/json" \
  -d "{\"job_id\":\"$JOB\",\"verb\":\"reject\",\"target\":{\"kind\":\"field\",\"key\":\"client_business\"},\"reasoning\":\"again\"}" \
  -w '\nHTTP:%{http_code}\n'
# EXPECT: 422 {"error":"reasoning_required","field_key":"client_business"} · flag "admin" +
#   reasoning echoed in the field_changed payload · restored_value "Probe A Studio LLC" (the
#   state the admin last stood on — run-OLDEST restore) + flag "client" + ev
#   "field_rejected" · 409 {"error":"no_rejectable_change",...} (the flag now points at the
#   CLIENT, so the admin holds nothing rejectable — reject fails loud, never silent)
```

**V5 — the agree dance (409 naming flags · awaiting · flip + email · ninth transition · lone re-agree).**

```bash
AJWT=$(grep -m1 '^TEST_AJWT=' .gate-scratch 2>/dev/null | cut -d= -f2-); \
CJWT=$(grep -m1 '^TEST_CJWT=' .gate-scratch 2>/dev/null | cut -d= -f2-); \
JOB=$(grep -m1 '^TEST_JOB=' .gate-scratch 2>/dev/null | cut -d= -f2-); \
echo "— admin agrees (EXPECT awaiting other_party):"; \
curl -s -X POST "https://dev.contract.august.style/api/jobs?_action=agree" \
  -H "Authorization: Bearer $AJWT" -H "Content-Type: application/json" \
  -d "{\"job_id\":\"$JOB\"}" | jq '{agreed, awaiting}'; \
echo "— client agrees while holding the counter-edit flag (EXPECT 409 must_review_first naming client_business):"; \
curl -s -X POST "https://dev.contract.august.style/api/jobs?_action=agree" \
  -H "Authorization: Bearer $CJWT" -H "Content-Type: application/json" \
  -d "{\"job_id\":\"$JOB\"}" | jq .; \
echo "— client approves then agrees (EXPECT agreed true + agreed_at):"; \
curl -s -X POST "https://dev.contract.august.style/api/jobs?_action=review-change" \
  -H "Authorization: Bearer $CJWT" -H "Content-Type: application/json" \
  -d "{\"job_id\":\"$JOB\",\"verb\":\"approve\",\"fields\":[\"client_business\"]}" >/dev/null; \
curl -s -X POST "https://dev.contract.august.style/api/jobs?_action=agree" \
  -H "Authorization: Bearer $CJWT" -H "Content-Type: application/json" \
  -d "{\"job_id\":\"$JOB\"}" | jq '{status, agreed, agreed_at}'; \
echo "— content edit at agreed (EXPECT status negotiating — the ninth transition):"; \
curl -s -X POST "https://dev.contract.august.style/api/jobs?_action=update-fields" \
  -H "Authorization: Bearer $AJWT" -H "Content-Type: application/json" \
  -d "{\"job_id\":\"$JOB\",\"fields\":[{\"field_key\":\"legal_jurisdiction\",\"value\":\"Oregon, USA\"}]}" \
  | jq '{status}'; \
echo "— lone re-agree by admin (EXPECT agreed false — client's prior agree is stale):"; \
curl -s -X POST "https://dev.contract.august.style/api/jobs?_action=agree" \
  -H "Authorization: Bearer $AJWT" -H "Content-Type: application/json" \
  -d "{\"job_id\":\"$JOB\"}" | jq '{agreed, awaiting}'
# ALSO after the flip: contract_agreed arrived at sean@august.style AND contract_agreed_client
# arrived at the probe client's inbox (both in email_log; the client copy BCCs sean@august.style).
```

**V6 — section CRUD (custom key shape · append position · no-op guard · delete + invalidation).**

```bash
CJWT=$(grep -m1 '^TEST_CJWT=' .gate-scratch 2>/dev/null | cut -d= -f2-); \
JOB=$(grep -m1 '^TEST_JOB=' .gate-scratch 2>/dev/null | cut -d= -f2-); \
S=$(curl -s -X POST "https://dev.contract.august.style/api/jobs?_action=add-section" \
  -H "Authorization: Bearer $CJWT" -H "Content-Type: application/json" \
  -d "{\"job_id\":\"$JOB\",\"title\":\"Probe Clause\",\"body\":\"Probe body text.\"}"); \
KEY=$(echo "$S" | jq -r '.section.section_key'); \
echo "$S" | jq '{key: .section.section_key, position: .section.position,
  flag: .section.pending_review_by, ev: .events[0].type}'; \
echo "$KEY" | grep -Eq '^custom_[0-9abcdefghjkmnpqrstvwxyz]{8}$' \
  && echo "key shape OK" || { echo "KEY SHAPE WRONG: $KEY"; exit 1; }; \
{ grep -v '^TEST_SECTION=' .gate-scratch 2>/dev/null || true; printf 'TEST_SECTION=%s\n' "$KEY"; } \
  > .gate-scratch.tmp && mv .gate-scratch.tmp .gate-scratch
# EXPECT: position 100 (top-tier append: library top tier ends at general=90; prev 90, next
#         prev+20=110 -> floor midpoint 100) · flag "admin" · ev "section_added"
AJWT=$(grep -m1 '^TEST_AJWT=' .gate-scratch 2>/dev/null | cut -d= -f2-); \
JOB=$(grep -m1 '^TEST_JOB=' .gate-scratch 2>/dev/null | cut -d= -f2-); \
KEY=$(grep -m1 '^TEST_SECTION=' .gate-scratch 2>/dev/null | cut -d= -f2-); \
echo "— add under a SUBSECTION (EXPECT 422 invalid_parent — depth-2):"; \
curl -s -X POST "https://dev.contract.august.style/api/jobs?_action=add-section" \
  -H "Authorization: Bearer $AJWT" -H "Content-Type: application/json" \
  -d "{\"job_id\":\"$JOB\",\"title\":\"Too Deep\",\"body\":\"x\",\"parent_key\":\"scope\"}" \
  -w '\nHTTP:%{http_code}\n'; \
echo "— demote a parent WITH children (EXPECT 422 invalid_parent):"; \
curl -s -X POST "https://dev.contract.august.style/api/jobs?_action=update-section" \
  -H "Authorization: Bearer $AJWT" -H "Content-Type: application/json" \
  -d "{\"job_id\":\"$JOB\",\"section_key\":\"ownership_authorship\",\"parent_key\":\"general\"}" \
  -w '\nHTTP:%{http_code}\n'; \
echo "— insert-between INSIDE a tier (EXPECT parent services_compensation, position 15 = floor((10+20)/2)):"; \
curl -s -X POST "https://dev.contract.august.style/api/jobs?_action=add-section" \
  -H "Authorization: Bearer $AJWT" -H "Content-Type: application/json" \
  -d "{\"job_id\":\"$JOB\",\"title\":\"Probe Sub\",\"body\":\"probe\",\"parent_key\":\"services_compensation\",\"after_key\":\"scope\"}" \
  | jq '{parent: .section.parent_key, position: .section.position}'; \
echo "— parent CASCADE delete (EXPECT deleted_child_keys = the 3 ownership children, ONE event):"; \
curl -s -X POST "https://dev.contract.august.style/api/jobs?_action=delete-section" \
  -H "Authorization: Bearer $AJWT" -H "Content-Type: application/json" \
  -d "{\"job_id\":\"$JOB\",\"section_key\":\"ownership_authorship\"}" \
  | jq '{deleted_section_key, deleted_child_keys, children_in_event: (.events[0].payload.children | length)}'; \
echo "— no-op update (row is FLAGGED for admin -> reasoning required at submit; EXPECT changed nothing: events [] + flag STILL admin — the reasoning is accepted-and-discarded on a no-change write):"; \
curl -s -X POST "https://dev.contract.august.style/api/jobs?_action=update-section" \
  -H "Authorization: Bearer $AJWT" -H "Content-Type: application/json" \
  -d "{\"job_id\":\"$JOB\",\"section_key\":\"$KEY\",\"body\":\"Probe body text.\",\"reasoning\":\"no-op probe\"}" \
  | jq '{events: (.events | length), flag: .section.pending_review_by}'; \
echo "— counter-edit by admin WITHOUT reasoning (EXPECT 422 reasoning_required):"; \
curl -s -X POST "https://dev.contract.august.style/api/jobs?_action=update-section" \
  -H "Authorization: Bearer $AJWT" -H "Content-Type: application/json" \
  -d "{\"job_id\":\"$JOB\",\"section_key\":\"$KEY\",\"body\":\"Probe body, revised.\"}" \
  -w '\nHTTP:%{http_code}\n'; \
echo "— counter-edit by admin WITH reasoning (EXPECT flag flips to client + reasoning in the event):"; \
curl -s -X POST "https://dev.contract.august.style/api/jobs?_action=update-section" \
  -H "Authorization: Bearer $AJWT" -H "Content-Type: application/json" \
  -d "{\"job_id\":\"$JOB\",\"section_key\":\"$KEY\",\"body\":\"Probe body, revised.\",\"reasoning\":\"Tightened the wording.\"}" \
  | jq '{flag: .section.pending_review_by, ev: .events[0].type, reasoning: .events[0].payload.reasoning}'; \
echo "— delete a LIBRARY section (EXPECT deleted + section_deleted with body_snapshot):"; \
curl -s -X POST "https://dev.contract.august.style/api/jobs?_action=delete-section" \
  -H "Authorization: Bearer $AJWT" -H "Content-Type: application/json" \
  -d "{\"job_id\":\"$JOB\",\"section_key\":\"non_solicitation\"}" \
  | jq '{deleted_section_key, snapshot_present: (.events[0].payload.body_snapshot != null)}'; \
echo "— unknown section (EXPECT 404 not_found):"; \
curl -s -X POST "https://dev.contract.august.style/api/jobs?_action=delete-section" \
  -H "Authorization: Bearer $AJWT" -H "Content-Type: application/json" \
  -d "{\"job_id\":\"$JOB\",\"section_key\":\"no_such_key\"}" | jq .
```

**V7 — tenant isolation (hostile Client B) + edit-lock 423.** Mint Client B exactly as V1's client block (names `TEST_CUSB`/`TEST_BJWT`), then:

```bash
BJWT=$(grep -m1 '^TEST_BJWT=' .gate-scratch 2>/dev/null | cut -d= -f2-); \
JOB=$(grep -m1 '^TEST_JOB=' .gate-scratch 2>/dev/null | cut -d= -f2-); \
curl -s -o /dev/null -w "B get: %{http_code}\n" \
  "https://dev.contract.august.style/api/jobs?_action=get&job_id=$JOB" \
  -H "Authorization: Bearer $BJWT"; \
curl -s -X POST "https://dev.contract.august.style/api/jobs?_action=update-fields" \
  -H "Authorization: Bearer $BJWT" -H "Content-Type: application/json" \
  -d "{\"job_id\":\"$JOB\",\"fields\":[{\"field_key\":\"client_name\",\"value\":\"pwn\"}]}" \
  | jq -c .; \
curl -s -X POST "https://dev.contract.august.style/api/jobs?_action=agree" \
  -H "Authorization: Bearer $BJWT" -H "Content-Type: application/json" \
  -d "{\"job_id\":\"$JOB\"}" | jq -c .
# EXPECT all three: 404 {"error":"not_found"} — NEVER 403, and no field of job A in any body
```

The 423 probe needs a `signing`-status job, unreachable through Slice-1 actions (`activate-signing` is Slice 2) — so it uses a sanctioned TEST-FIXTURE direct write (service key; NOT an app path; the owner table governs app code, and the fixture restores state immediately):

```bash
SUPABASE_URL=$(grep -m1 '^PREVIEW_SUPABASE_URL=' .env.reference | cut -d= -f2-); \
SEC=$(grep -m1 '^PREVIEW_SUPABASE_SECRET_KEY=' .env.reference | cut -d= -f2-); \
JOB=$(grep -m1 '^TEST_JOB=' .gate-scratch 2>/dev/null | cut -d= -f2-); \
AJWT=$(grep -m1 '^TEST_AJWT=' .gate-scratch 2>/dev/null | cut -d= -f2-); \
curl -s -X PATCH "$SUPABASE_URL/rest/v1/jobs?id=eq.$JOB" -H "apikey: $SEC" \
  -H "Authorization: Bearer $SEC" -H "Content-Type: application/json" \
  -d '{"status":"signing"}' >/dev/null; \
curl -s -X POST "https://dev.contract.august.style/api/jobs?_action=update-fields" \
  -H "Authorization: Bearer $AJWT" -H "Content-Type: application/json" \
  -d "{\"job_id\":\"$JOB\",\"fields\":[{\"field_key\":\"client_name\",\"value\":\"x\"}]}" \
  -o /dev/null -w "fields at signing: %{http_code}\n"; \
curl -s -X POST "https://dev.contract.august.style/api/jobs?_action=delete-section" \
  -H "Authorization: Bearer $AJWT" -H "Content-Type: application/json" \
  -d "{\"job_id\":\"$JOB\",\"section_key\":\"scope\"}" \
  -o /dev/null -w "section at signing: %{http_code}\n"; \
curl -s -X PATCH "$SUPABASE_URL/rest/v1/jobs?id=eq.$JOB" -H "apikey: $SEC" \
  -H "Authorization: Bearer $SEC" -H "Content-Type: application/json" \
  -d '{"status":"negotiating"}' >/dev/null; echo "fixture restored"
# EXPECT: 423 and 423 (bodies {"error":"edit_locked"})
```

**V8 — cancel semantics + cleanup (also proves `cancel_job_tx` for Phase 1.3).** Service-role RPC probes: cancel the probe job (EXPECT `status cancelled`, `voided_payment_ids` `[]` — no payment rows were authored in this phase's run), replay (EXPECT idempotent `cancelled`, nothing appended), then a `complete`-status fixture probe (EXPECT error code `P0409`):

```bash
SUPABASE_URL=$(grep -m1 '^PREVIEW_SUPABASE_URL=' .env.reference | cut -d= -f2-); \
SEC=$(grep -m1 '^PREVIEW_SUPABASE_SECRET_KEY=' .env.reference | cut -d= -f2-); \
JOB=$(grep -m1 '^TEST_JOB=' .gate-scratch 2>/dev/null | cut -d= -f2-); \
curl -s -X POST "$SUPABASE_URL/rest/v1/rpc/cancel_job_tx" -H "apikey: $SEC" \
  -H "Authorization: Bearer $SEC" -H "Content-Type: application/json" \
  -d "{\"p_job_id\":\"$JOB\"}" | jq -c .; \
curl -s -X POST "$SUPABASE_URL/rest/v1/rpc/cancel_job_tx" -H "apikey: $SEC" \
  -H "Authorization: Bearer $SEC" -H "Content-Type: application/json" \
  -d "{\"p_job_id\":\"$JOB\"}" | jq -c '{replay_status: .status, voided: .voided_payment_ids}'; \
curl -s -X PATCH "$SUPABASE_URL/rest/v1/jobs?id=eq.$JOB" -H "apikey: $SEC" \
  -H "Authorization: Bearer $SEC" -H "Content-Type: application/json" \
  -d '{"status":"complete"}' >/dev/null; \
curl -s -X POST "$SUPABASE_URL/rest/v1/rpc/cancel_job_tx" -H "apikey: $SEC" \
  -H "Authorization: Bearer $SEC" -H "Content-Type: application/json" \
  -d "{\"p_job_id\":\"$JOB\"}" | jq -c '{code}'; \
curl -s -X PATCH "$SUPABASE_URL/rest/v1/jobs?id=eq.$JOB" -H "apikey: $SEC" \
  -H "Authorization: Bearer $SEC" -H "Content-Type: application/json" \
  -d '{"status":"cancelled"}' >/dev/null; echo "probe job left cancelled (frozen record)"
# The cancelled probe job + probe clients stay in the dev DB as inert records (test-hygiene
# rule: the run records its ids under TEST_* in .gate-scratch; nothing depends on them).
```

Commit after green: `git add api/jobs.ts && git commit -m "feat(api): jobs negotiation half — get/list/create/open-to-client/update-fields/review-change/agree + nested-section CRUD [v8.4.1 Phase 1.2]"` (push `dev` freely; deploy = the push's preview build).

**Rollback notes.** Code: `git revert` the jobs.ts commit(s) and push (the preview redeploys; no other file is touched by this phase). DB: the §1.2.0 rollback migration (functions + columns are additive — dropping them cannot orphan data; the digest columns are only read by Phase 1.4, which must not have shipped if this phase is rolling back). Data: probe rows are cancelled/inert per V8; `events` is append-only by design — probe events stay, harmless. NEVER hand-delete `events` rows to "clean up" — the agree predicate reads them, and a doctored history is worse than a noisy one.

---

#### Pins settled at this phase's tail

1. **`update_money_tx` is the money write** — authored in §1.2.0; Phase 1.3's `update` calls it (consistency with the skeleton's own atomicity principle).
2. **NO `resend-invite` action in Slice 1 — settled.** `open-to-client` 409s on replay (correctly), so a transport-failed invite (`message_id: null`) recovers out of band, and that is enough: the failure is immediately visible to the admin (the response carries `email.message_id: null` and `email_log` records it), and recovery costs nothing because the invite body is a plain link to the login page — no token, no credential — so the admin can hand the client that URL directly. Adding the action would mean a new entry in the action inventory, a new rewrite entry, a new event, and new tests, for a failure Resend already retries. **Reversible decide-and-flag:** if live sending shows transport failures are real, `resend-invite` is one action beside `open-to-client` with the same guard minus the status transition.
3. **`agree` at `draft` → 400 `invalid_input`; at `signing`+ → 423 `edit_locked`** — pinned in the canonical table's notes; §1.2.6 implements it.
4. **`500 internal` is the canonical table's one 5xx row.**
5. **`ADMIN_NOTIFY_EMAIL = 'sean@august.style'` lives in Phase 1.0's `email.ts`** (this phase imports it); the duplicate BCC is suppressed transport-side when To == BCC.
6. **Phase 1.1's rewrite serializes unknown actions as canonical `400 invalid_input`.**

#### Decisions MADE here and flagged (reversible, skeleton-consistent)

- `section_write_tx` as an RPC (§1.2.0) — it carries the intent-placement/re-space/cascade/depth-guard mechanic (+ `section_place` as its internal helper).
- REAL reorders/reparents count as content changes (numbering renders from the tree); `section_changed` payload carries `old_position`/`new_position` + `old_parent_key`/`new_parent_key`. The order-preserving tier re-space is NOT a content change.
- `section_reviewed` event emitted by `review-change` approve (§1.2.6); `packet/data-flow.md`'s vocabulary carries it.
- `cancel` appends ONE `status_changed` event with additive `voided_payment_ids` (no new event type, no per-row events).
- Client envelope identical to admin's except `viewer.role` (the phase pin; `list`'s admin-only `client_id` key is the one stated exception, §1.2.3b).
- `review-change` approve has no status gate; `reviewed` lists = actually-cleared keys only. Reject IS status-gated (a content write).
- Duplicate `field_key`s in one `update-fields` batch → 400; batch validation is all-or-nothing.
- Section-key format `custom_<8-char Crockford>` + caller-supplied starting title/body (empty body allowed); placement is server-side intent resolution (§1.2.7).
- Reasoning is required AT SUBMIT on any write against a row flagged for the caller — a no-op counter-edit submit still demands it (the reasoning is then discarded on the no-change return); simpler than no-op-exempting, and the editor knows the flag state anyway.
- The `agree` post-flip stale re-check (system `status_changed` with `reason: 'stale_agree_guard'` — additive payload key).

#### Needs-verify at execution (flag-don't-assert)

- PostgREST passes a custom `errcode` through as the RPC error's `code` (`P0423`/`P0404`/`P0409`/`P0422`/`P422R`/`P409R`) — V0's service probe proves it before anything relies on the mapping.
- **NV-3**: the composite self-referential FK `(job_id, parent_key) → (job_id, section_key)` on a table whose PK is `(job_id, section_key)` — accepted by Postgres as written (standard, but probe at the V0 push) and plays well with the tx's delete-children-then-parent order.
- **NV-5**: one live probe that `review_reject_tx`'s in-tx event-run read (`payload->>'…_key'` filtered, `order by id desc`) matches the TS-side ordering assumptions (id-ordered, same-transaction visibility) — V4b exercises the path.
- supabase-js v2 serializes JS arrays/objects to `jsonb` RPC args as expected (V2's seed counts prove it).
- `moddatetime` fires on `insert … on conflict do update` (V4's flag flip shows a moving `updated_at`).
- Chained `.order().order()` tie-breaks on supabase-js v2 (events `created_at desc, id desc`) — confirm against current docs at execution.
- `supabase migration list --linked` flag shape on the current CLI (landmine 22's non-interactive rule applies).
- Supabase security advisor stays clean after the push (functions have `search_path` set + execute revoked) — read `get_advisors` once post-push.
---

### Phase 1.3 — `api/jobs.ts`, money half (`update` · `upsert-payment` · `delete-payment` · `cancel`)

**Files touched**: `api/jobs.ts` only (this phase adds the four money actions to the file Phase 1.2 starts). No migration — the one Slice-1 migration is Phase 1.2's; this phase only CALLS its `cancel_job_tx` RPC.
**Ground truth**: the PINNED SKELETON above (canonical error table, owner table, transaction story, helper contracts, and § Settled decisions — payment-schedule authoring, which carries every rule this phase implements) · `packet/data-flow.md` (the seam envelopes, line-for-line) · `supabase/migrations/20260722061452_v8_initial_schema.sql` (`jobs` + `payment_requests` CHECKs). *Rationale only:* the terminal payments design record in `../v8_3/`.
**Gates**: all four actions are **admin-only** (`requireAdmin`); the client authors neither money nor schedule. The client edits contract fields and sections; money and the payment schedule are the admin's alone to write. The client still SEES both — the read-only `subtotal`/`discount`/`total_due` catalog projections and the `payments` + `schedule_summary` blocks are in their `jobs.get` envelope — they simply have no write path to them.

**The RPC split:** `update` (money) CALLS Phase 1.2's **`update_money_tx`** — money is a compound write (jobs row + event + possible revert) and rides the skeleton's atomicity principle like its siblings. `upsert-payment`/`delete-payment` stay TS-side: each is ONE truth-row write plus ONE append-only history event plus (post-E1) a conditional status CAS — the pinned ordering is **truth row first, revert second, event third**: a crash between them leaves valid state with a missing history line (or a revert the next content write would re-assert), never corrupt state. `cancel` calls `cancel_job_tx` — it is called, never reimplemented inline. An event-append failure after a successful truth write is **logged and swallowed** (returning 500 after the write landed would push the admin into a retry; the no-op guards below make a lost-event retry harmless, but a create retry would double-insert — so success is reported when the truth row landed).

**Two settled pins the builder must not "fix" in passing:**
- **ALL money-and-schedule writes revert `agreed` (E1 — Sean approved 2026-07-28; REVERSES the earlier asymmetry).** `money_changed`, `payment_upserted`, and `payment_deleted` are ALL in the content-change set: a schedule re-split/re-date after both parties are done is a change to the contract they'll sign (the schedule prints in it), so `upsert-payment`/`delete-payment` at `agreed` perform the ninth-transition revert exactly like `update` — the owner table's transition-4 row names them. They still carry no review flags (schedule rows have no `pending_review_by`; the revert + digest + agree-invalidation are the review).
- **`kind` on the wire is `deposit` | `scheduled` ONLY** → anything else is `400 invalid_input`. The DB enum keeps all four values (`deposit|scheduled|completion|final`) because `final`/`completion` are Slice-3 INVOICE LABELS applied later; they are never authorable through `upsert-payment`. That is why `packet/data-flow.md`'s entity line lists four values while this action accepts two — the column and the wire are different surfaces, deliberately.

#### Action: `update` (money)

Request `{ job_id, total_cents?, discount_cents? }` → `{ job: <the JOB_KEYS pick-list — never the raw row; the RPC's full-row return carries `work_end` + both `*_last_notified_at`, which the envelope excludes by pin>, schedule_summary }` (seam § update). At least one of the two values present; each independent, any order; integer `≥ 0`; **NO** `discount ≤ total` check (schema comment: enforced at activation only). The write goes through **`update_money_tx`** (§1.2.0): money + `money_changed` + the revert (`agreed → negotiating`, owner-table transition 4) in ONE transaction, revert event treatment identical to the sibling functions (`money_changed` + a separate `status_changed {from, to}`). A same-values save is a no-op inside the tx: no event, no revert, current state returned.

| condition | response |
|---|---|
| missing/invalid JWT | 401 `unauthorized` |
| client role | 403 `admin_only` (`setup_required` where the flag gate fires first) |
| job absent | 404 `not_found` (in-tx `P0404`) |
| both values absent · non-integer · negative | 400 `invalid_input` (detail `{message}`) |
| `status ∉ {draft, negotiating, agreed}` | 423 `edit_locked` (in-tx `P0423`) |
| DB failure | 500 `internal` (the canonical table's one 5xx row) |

#### Action: `upsert-payment`

Request `{ job_id, id?, amount_cents, kind, milestone?, trigger_type, due_date? }` → `{ payment: <full 17-column row>, schedule_summary, status }` — **`status` is an additive envelope key (made-and-flagged with E1)**: a REAL create/edit at `agreed` now performs the ninth-transition revert (`payment_upserted` is a content change), and the surface must see the revert without a re-read; `packet/data-flow.md` carries the key. `id` absent = CREATE (server mints a fresh unique `pay_` via `mintId('pay')`; `position = MAX(position)+1` server-assigned append — never client-supplied, never reordered, which is exactly why the inline `unique(job_id, position)` is never transiently violated); `id` present = EDIT (only a `pending` row; `position`/`status` never touched). Deposit rules: ≤1 `deposit` per job; a deposit is **forced** `trigger_type='manual'` + `due_date=null` regardless of wire values (its trigger IS the signing event). `trigger_type='date'` ⇒ `due_date` required (`YYYY-MM-DD`); `'manual'` ⇒ `due_date` coerced null. `amount_cents` integer `> 0` (schema CHECK mirrored). A create retries bounded (×3) on `23505` — covers both a `pay_` PK collision (re-mint) and a concurrent `unique(job_id, position)` collision (re-read MAX). Event `payment_upserted` payload = `{ payment_id, created, before, after }` (before `null` on create). An EDIT whose effective values are all unchanged is a no-op (no event).

| condition | response |
|---|---|
| missing/invalid JWT · client role | 401 / 403 as above |
| job absent · edit-id absent-or-other-job | 404 `not_found` |
| `status ∉ {draft, negotiating, agreed}` | 423 `edit_locked` |
| `amount_cents` not integer > 0 · `kind ∉ {deposit,scheduled}` · bad `trigger_type` · date row without valid `due_date` · non-string `id` | 400 `invalid_input` |
| second `deposit` (create, or edit flipping a row to `deposit` beside an existing one) | 409 `duplicate_deposit` |
| edit target not `pending` | 409 `row_not_pending` (detail `{status}`) |

#### Action: `delete-payment`

Request `{ job_id, id }` → `{ ok: true, deleted_id, schedule_summary, status }` (seam line 87 + the additive E1 `status` key, as upsert). Hard row DELETE of a `pending` row in the accept-window; history survives in the `payment_deleted` event, whose payload snapshots the ENTIRE row (`{ payment_id, row }`) — that snapshot is what makes hard delete safe (seam § delete-payment). **At `agreed` the delete performs the ninth-transition revert (E1 — `payment_deleted` is a content change).** Post-signing single-row removal is Slice 3's `void-payment`, never this. Errors: same 401/403/404/423 ladder as upsert; non-`pending` target → 409 `row_not_pending`.

#### Action: `cancel`

Request `{ job_id }` → `{ ok: true, job_id, status: "cancelled" }` (seam line 91 — nothing more; no summary in the envelope). Terminal from ANY state except `complete` (409 `not_cancellable`) — including `draft`, and including after signing (locked decision 13). The handler pre-reads the job (404 / 409 / idempotency), then calls **Phase 1.2's `cancel_job_tx` RPC** — atomic bulk-flip of every `pending`/`requested` row to `void` (never `paid`), `status='cancelled'`, and the event, in one transaction. A repeat cancel on an already-`cancelled` job returns the success envelope idempotently without a duplicate event [decide-and-flag — the canonical table has no "already cancelled" code, and terminal-state re-assertion is not an error]. **NO email — deliberate** (locked decision 13; out-of-band). **SLICE-3 HOOK (named, left in place):** void/cancel must later also `checkout.sessions.expire` any open Checkout Session on the voided rows — the comment anchor below is where it rides.

#### The code (the money half of `api/jobs.ts` — complete; plugs into Phase 1.2's scaffold)

Phase 1.2 authors the file's head (imports, the default handler, the `_action` switch). This phase adds four `case` lines and four functions. The five interfaces it consumes — `requireAdmin`, `appendEvent`, `computeScheduleSummary`, `mintId`, and the `cancel_job_tx` RPC — **ARE Phase 1.0's and Phase 1.2's authored exports**, restated verbatim in the header comment below; this phase imports them and re-implements none of them. Nothing here is an assumption to reconcile later.

```ts
// ─── api/jobs.ts — MONEY HALF (Phase 1.3) ─────────────────────────────────────────────
// Dispatch cases to add to Phase 1.2's switch (verbatim):
//   case 'update':          return moneyUpdate(req, res);
//   case 'upsert-payment':  return upsertPayment(req, res);
//   case 'delete-payment':  return deletePayment(req, res);
//   case 'cancel':          return cancelJob(req, res);
//
// Imports consumed (file-head; Phase 1.2 already has all of these — .js extensions MANDATORY,
// landmine 7):
//   import { serviceClient, requireAdmin } from './_lib/supa.js';
//   import { mintId } from './_lib/ids.js';
//   import { appendEvent } from './_lib/events.js';
//   import { computeScheduleSummary } from './_lib/money.js';
//
// Phase-1.0 signatures (the AUTHORED forms; §1.2.1 is law):
//   requireAdmin(req) → { ok: true; user: AuthedUser } | GateFail{ ok:false, status, error, detail? }
//     (serialize a GateFail verbatim; internal ordering per the A2 pin)
//   appendEvent(db, { job_id, actor, type, payload? }) → Promise<EventRow>   (throws on DB error)
//   computeScheduleSummary({ total_cents, discount_cents }, payments) → the data-flow shape
//   mintId('pay') → 'pay_' + 14-char Crockford body (pure mint; insert-retry is caller-side)
//   rpc('update_money_tx', { p_job_id, p_actor, p_total_cents, p_discount_cents })
//     → { status, changed, job, events }        (§1.2.0; null param = keep that value)
//   rpc('cancel_job_tx', { p_job_id })          (§1.2.0 — ONE arg; the tx stamps actor 'admin'
//     itself, matching this admin-only action; A3 reconciled against 1.2's authored spec)

const MONEY_WINDOW = ['draft', 'negotiating', 'agreed'];   // the authoring accept-window
const AUTHORING_KINDS = ['deposit', 'scheduled'];          // final/completion are Slice-3 invoice
                                                           // labels, never authorable here
// DATE_RE and the payment column list are §1.2.2 prelude consts (same file):
// DATE_RE gates due_date here and update-fields' date values there; PAYMENT_SELECT
// is the ONE payment pick-list — a second byte-identical constant would be the
// known-wrong-twin pattern the plan bans.

async function loadJob(supa: any, job_id: unknown) {
  if (typeof job_id !== 'string' || !job_id) return null;
  const { data } = await supa.from('jobs').select('*').eq('id', job_id).maybeSingle();
  return data ?? null;
}

async function loadPayments(supa: any, job_id: string) {
  const { data, error } = await supa.from('payment_requests').select(PAYMENT_SELECT)
    .eq('job_id', job_id);
  if (error) throw error;
  const rows = data ?? [];
  // Canonical order — display order == fire order:
  rows.sort((a: any, b: any) =>
    ((b.kind === 'deposit' ? 1 : 0) - (a.kind === 'deposit' ? 1 : 0)) || (a.position - b.position));
  return rows;
}

// E1: schedule-row writes are CONTENT changes — at 'agreed' they perform the
// ninth-transition revert (owner table row 4 names upsert-payment/delete-payment). Conditional
// CAS + the sibling-identical status_changed { from, to } event; returns the post-write status.
// A lost CAS means another content write reverted first — same outcome, report 'negotiating'.
async function revertIfAgreed(supa: any, job: any): Promise<string> {
  if (job.status !== 'agreed') return job.status;
  await supa.from('jobs').update({ status: 'negotiating' })
    .eq('id', job.id).eq('status', 'agreed');
  try {
    await appendEvent(supa, { job_id: job.id, actor: 'admin', type: 'status_changed',
      payload: { from: 'agreed', to: 'negotiating' } });
  } catch (e) { console.error('event append failed (revert status_changed)', e); }
  return 'negotiating';
}

// ---- update (money) ------------------------------------------------------------------
// The compound write lives in update_money_tx (§1.2.0) — money + money_changed
// + the sibling-identical revert (status_changed {from,to}) in ONE transaction. TS validates,
// the tx guards (P0404/P0423) and no-ops on same values.
async function moneyUpdate(req: any, res: any) {
  const gate = await requireAdmin(req);
  if (!gate.ok) return res.status(gate.status).json({ error: gate.error, ...(gate.detail ?? {}) });
  const supa = serviceClient();
  const { job_id, total_cents, discount_cents } = req.body ?? {};
  if (typeof job_id !== 'string' || !job_id) {
    return res.status(400).json({ error: 'invalid_input', message: 'job_id required' });
  }
  if (total_cents === undefined && discount_cents === undefined) {
    return res.status(400).json({ error: 'invalid_input',
      message: 'at least one of total_cents, discount_cents is required' });
  }
  for (const [k, v] of [['total_cents', total_cents], ['discount_cents', discount_cents]] as const) {
    if (v !== undefined && (!Number.isInteger(v) || (v as number) < 0)) {
      return res.status(400).json({ error: 'invalid_input', message: `${k} must be an integer >= 0` });
    }
  }
  // NO discount<=total check — by design (schema comment; enforced at Slice-2 activation).
  const { data, error } = await supa.rpc('update_money_tx', {
    p_job_id: job_id, p_actor: 'admin',
    p_total_cents: total_cents ?? null, p_discount_cents: discount_cents ?? null
  });
  if (error) {
    const e: any = new Error(error.message ?? 'db error'); e.code = error.code; throw e;
  }                                                // P0404/P0423 map upstream (mapDbError)
  const payments = await loadPayments(supa, job_id);
  // The envelope is an explicit pick-list, never raw-row passthrough (the §1.2.3 pin:
  // the RPC's to_jsonb(v_job) carries work_end + both *_last_notified_at, which the
  // JOB_KEYS list deliberately excludes). pick/JOB_KEYS are §1.2.2's, same file.
  return res.status(200).json({ job: pick(data.job, JOB_KEYS),
    schedule_summary: computeScheduleSummary(data.job, payments) });
}

// ---- upsert-payment ------------------------------------------------------------------
async function upsertPayment(req: any, res: any) {
  const gate = await requireAdmin(req);
  if (!gate.ok) return res.status(gate.status).json({ error: gate.error, ...(gate.detail ?? {}) });
  const supa = serviceClient();
  const b = req.body ?? {};

  const job = await loadJob(supa, b.job_id);
  if (!job) return res.status(404).json({ error: 'not_found' });
  if (!MONEY_WINDOW.includes(job.status)) {
    return res.status(423).json({ error: 'edit_locked', status: job.status });
  }

  // Field validation (shared by create + edit):
  if (!Number.isInteger(b.amount_cents) || b.amount_cents <= 0) {
    return res.status(400).json({ error: 'invalid_input', message: 'amount_cents must be an integer > 0' });
  }
  if (!AUTHORING_KINDS.includes(b.kind)) {
    return res.status(400).json({ error: 'invalid_input',
      message: "kind must be 'deposit' or 'scheduled' (final/completion are Slice-3 invoice labels)" });
  }
  let trigger_type = b.trigger_type;
  let due_date = b.due_date ?? null;
  if (b.kind === 'deposit') {
    trigger_type = 'manual';   // FORCED — a deposit's trigger IS the signing event (disp. 5)
    due_date = null;           // FORCED — "a deposit with a future date" is nonsensical
  } else {
    if (trigger_type !== 'date' && trigger_type !== 'manual') {
      return res.status(400).json({ error: 'invalid_input', message: "trigger_type must be 'date' or 'manual'" });
    }
    if (trigger_type === 'date') {
      if (typeof due_date !== 'string' || !DATE_RE.test(due_date) || Number.isNaN(Date.parse(due_date))) {
        return res.status(400).json({ error: 'invalid_input',
          message: "trigger_type 'date' requires due_date (YYYY-MM-DD)" });
      }
    } else {
      due_date = null;         // manual rows carry no date (coerced)
    }
  }
  const milestone =
    typeof b.milestone === 'string' && b.milestone.trim() !== '' ? b.milestone.trim() : null;

  // Deposit cardinality: ≤1 per job, excluding the row being edited (disp. 3).
  if (b.kind === 'deposit') {
    let dup = supa.from('payment_requests').select('id')
      .eq('job_id', job.id).eq('kind', 'deposit').limit(1);
    if (typeof b.id === 'string') dup = dup.neq('id', b.id);
    const { data: dupRows } = await dup;
    if (dupRows && dupRows.length > 0) return res.status(409).json({ error: 'duplicate_deposit' });
  }

  const fields = { amount_cents: b.amount_cents, kind: b.kind, milestone, trigger_type, due_date };

  if (b.id === undefined) {
    // CREATE — server mints the id; position = MAX+1 pure append (never client-supplied,
    // never reordered, so the inline unique(job_id, position) is never transiently violated).
    // Bounded retry ×3 on 23505: covers a pay_ PK collision (re-mint) AND a concurrent
    // position collision (re-read MAX) — both re-derivable, so the whole attempt re-runs.
    for (let attempt = 0; attempt < 3; attempt++) {
      const { data: maxRow } = await supa.from('payment_requests').select('position')
        .eq('job_id', job.id).order('position', { ascending: false }).limit(1).maybeSingle();
      const row = { id: mintId('pay'), job_id: job.id, position: (maxRow?.position ?? 0) + 1, ...fields };
      const { data: created, error } =
        await supa.from('payment_requests').insert(row).select(PAYMENT_SELECT).single();
      if (!error && created) {
        const status = await revertIfAgreed(supa, job);   // E1: truth row -> revert -> event
        try {
          await appendEvent(supa, { job_id: job.id, actor: 'admin', type: 'payment_upserted',
            payload: { payment_id: created.id, created: true, before: null, after: created } });
        } catch (e) { console.error('event append failed (payment_upserted)', e); }
        const payments = await loadPayments(supa, job.id);
        return res.status(200).json({ payment: created,
          schedule_summary: computeScheduleSummary(job, payments), status });
      }
      if (error?.code !== '23505') return res.status(500).json({ error: 'internal' });
    }
    return res.status(500).json({ error: 'internal' });
  }

  // EDIT — only a pending row of THIS job; position/status untouched.
  if (typeof b.id !== 'string' || !b.id) {
    return res.status(400).json({ error: 'invalid_input', message: 'id must be a non-empty string when present' });
  }
  const { data: existing } = await supa.from('payment_requests').select(PAYMENT_SELECT)
    .eq('id', b.id).eq('job_id', job.id).maybeSingle();
  if (!existing) return res.status(404).json({ error: 'not_found' });  // other-tenant/other-job = 404,
                                                                       // existence-hiding rule
  if (existing.status !== 'pending') {
    return res.status(409).json({ error: 'row_not_pending', status: existing.status });
  }

  const changed = (Object.keys(fields) as (keyof typeof fields)[]).some(k => fields[k] !== (existing as any)[k]);
  if (!changed) {   // no-op edit: no event, no revert (NOT a content change)
    const payments = await loadPayments(supa, job.id);
    return res.status(200).json({ payment: existing,
      schedule_summary: computeScheduleSummary(job, payments), status: job.status });
  }
  const { data: updated, error } = await supa.from('payment_requests').update(fields)
    .eq('id', existing.id).eq('status', 'pending')   // status re-guarded in the WHERE
    .select(PAYMENT_SELECT).single();
  if (error || !updated) return res.status(500).json({ error: 'internal' });
  const status = await revertIfAgreed(supa, job);    // E1: truth row -> revert -> event
  try {
    await appendEvent(supa, { job_id: job.id, actor: 'admin', type: 'payment_upserted',
      payload: { payment_id: updated.id, created: false, before: existing, after: updated } });
  } catch (e) { console.error('event append failed (payment_upserted)', e); }
  const payments = await loadPayments(supa, job.id);
  return res.status(200).json({ payment: updated,
    schedule_summary: computeScheduleSummary(job, payments), status });
}

// ---- delete-payment ------------------------------------------------------------------
async function deletePayment(req: any, res: any) {
  const gate = await requireAdmin(req);
  if (!gate.ok) return res.status(gate.status).json({ error: gate.error, ...(gate.detail ?? {}) });
  const supa = serviceClient();
  const { job_id, id } = req.body ?? {};

  const job = await loadJob(supa, job_id);
  if (!job) return res.status(404).json({ error: 'not_found' });
  if (!MONEY_WINDOW.includes(job.status)) {
    return res.status(423).json({ error: 'edit_locked', status: job.status });
  }
  if (typeof id !== 'string' || !id) {
    return res.status(400).json({ error: 'invalid_input', message: 'id is required' });
  }
  const { data: existing } = await supa.from('payment_requests').select(PAYMENT_SELECT)
    .eq('id', id).eq('job_id', job.id).maybeSingle();
  if (!existing) return res.status(404).json({ error: 'not_found' });
  if (existing.status !== 'pending') {
    return res.status(409).json({ error: 'row_not_pending', status: existing.status });
  }

  const { error } = await supa.from('payment_requests').delete()
    .eq('id', existing.id).eq('status', 'pending');
  if (error) return res.status(500).json({ error: 'internal' });
  const status = await revertIfAgreed(supa, job);    // E1: truth row -> revert -> event
  try {
    // The hard delete is history-safe BECAUSE this event snapshots the entire row (seam).
    await appendEvent(supa, { job_id: job.id, actor: 'admin', type: 'payment_deleted',
      payload: { payment_id: existing.id, row: existing } });
  } catch (e) { console.error('event append failed (payment_deleted)', e); }
  const payments = await loadPayments(supa, job.id);
  return res.status(200).json({ ok: true, deleted_id: existing.id,
    schedule_summary: computeScheduleSummary(job, payments), status });
}

// ---- cancel --------------------------------------------------------------------------
async function cancelJob(req: any, res: any) {
  const gate = await requireAdmin(req);
  if (!gate.ok) return res.status(gate.status).json({ error: gate.error, ...(gate.detail ?? {}) });
  const supa = serviceClient();
  const { job_id } = req.body ?? {};

  const job = await loadJob(supa, job_id);
  if (!job) return res.status(404).json({ error: 'not_found' });
  if (job.status === 'complete') return res.status(409).json({ error: 'not_cancellable' });
  if (job.status === 'cancelled') {
    // Idempotent re-cancel: the terminal state already holds — succeed, no duplicate event
    // [decide-and-flag].
    return res.status(200).json({ ok: true, job_id: job.id, status: 'cancelled' });
  }

  // Atomic bulk-void + status + event — Phase 1.2's migration AUTHORS cancel_job_tx; we CALL it.
  // Contract (1.2's migration is authoritative): cancel_job_tx(p_job_id)
  // — ONE arg; the tx stamps actor 'admin' itself (this action is admin-only). It flips every
  // pending/requested row to void (never paid), sets status='cancelled', appends ONE
  // status_changed { from, to, voided_payment_ids } event, re-guards complete (P0409) and
  // idempotent re-cancel INSIDE the tx (the pre-check above is a courtesy read).
  const { error } = await supa.rpc('cancel_job_tx', { p_job_id: job.id });
  if (error) {
    const e: any = new Error(error.message ?? 'db error'); e.code = error.code; throw e;
  }                                                // P0404/P0409 map upstream (mapDbError)

  // Deliberately NO email (locked decision 13 — cancellation is out-of-band).
  // SLICE-3 HOOK (session-expiry rides here): checkout.sessions.expire on any open Stripe
  // Checkout Session refs held by the rows just voided — wired when Slice 3 lands.

  return res.status(200).json({ ok: true, job_id: job.id, status: 'cancelled' });
}
```

#### Verification (curl-driven on `https://dev.contract.august.style`; landmine-25 discipline throughout — every value re-sourced inline, captures recorded via UPSERT the moment they exist; role/tenant negatives beyond the single 401 probe ride the Phase 1.6 exit gate §B)

**V1 — admin JWT (capture + record).** Re-run this step whenever a later step gets a 401 (the JWT expires ~1h; it is source-re-derivable, so UPSERT is the right record form):
```bash
SUPABASE_URL=$(grep -m1 '^PREVIEW_SUPABASE_URL=' .env.reference | cut -d= -f2-); \
PK=$(grep -m1 '^SUPABASE_PUBLISHABLE_KEY=' .env.reference | cut -d= -f2-); \
ADMIN_EMAIL=$(grep -m1 '^ADMIN_EMAIL=' .env.reference | cut -d= -f2-); \
ADMIN_PASS=$(grep -m1 '^ADMIN_PASS=' .env.reference | cut -d= -f2-); \
[ -n "$ADMIN_EMAIL" ] || { echo "ADMIN_EMAIL missing from .env.reference — stop"; exit 1; }; \
JWT=$(curl -s "$SUPABASE_URL/auth/v1/token?grant_type=password" \
  -H "apikey: $PK" -H "Content-Type: application/json" \
  -d "$(jq -n --arg e "$ADMIN_EMAIL" --arg p "$ADMIN_PASS" '{email:$e, password:$p}')" | jq -r '.access_token'); \
[ -n "$JWT" ] && [ "$JWT" != null ] || { echo "admin sign-in FAILED — stop"; exit 1; }; \
{ grep -v '^VERIFY_JWT=' .gate-scratch 2>/dev/null || true; printf 'VERIFY_JWT=%s\n' "$JWT"; } \
  > .gate-scratch.tmp && mv .gate-scratch.tmp .gate-scratch; echo "JWT recorded"
```

**V2 — disposable actors (client + job; Phase 1.1/1.2 actions — they shipped before this phase).** One chained command; ids recorded via UPSERT:
```bash
JWT=$(grep -m1 '^VERIFY_JWT=' .gate-scratch 2>/dev/null | cut -d= -f2-); \
CUS=$(curl -s -X POST "https://dev.contract.august.style/api/auth?_action=create-client" \
  -H "Authorization: Bearer $JWT" -H "Content-Type: application/json" \
  -d '{"name":"P13 Verify","email":"sean+s1p13@august.style"}' | jq -r '.client.id'); \
[ -n "$CUS" ] && [ "$CUS" != null ] || { echo "create-client FAILED"; exit 1; }; \
{ grep -v '^VERIFY_CUS=' .gate-scratch 2>/dev/null || true; printf 'VERIFY_CUS=%s\n' "$CUS"; } \
  > .gate-scratch.tmp && mv .gate-scratch.tmp .gate-scratch; \
JOB=$(curl -s -X POST "https://dev.contract.august.style/api/jobs?_action=create" \
  -H "Authorization: Bearer $JWT" -H "Content-Type: application/json" \
  -d "{\"client_id\":\"$CUS\",\"title\":\"P13 money verify\"}" | jq -r '.job.id'); \
[ -n "$JOB" ] && [ "$JOB" != null ] || { echo "jobs create FAILED"; exit 1; }; \
{ grep -v '^VERIFY_JOB=' .gate-scratch 2>/dev/null || true; printf 'VERIFY_JOB=%s\n' "$JOB"; } \
  > .gate-scratch.tmp && mv .gate-scratch.tmp .gate-scratch; echo "actors: $CUS / $JOB"
```

**V3 — money arithmetic (independent values, any order, unbalanced saves fine).** Sets total then discount in two calls; asserts the summary math each time:
```bash
JWT=$(grep -m1 '^VERIFY_JWT=' .gate-scratch 2>/dev/null | cut -d= -f2-); \
JOB=$(grep -m1 '^VERIFY_JOB=' .gate-scratch 2>/dev/null | cut -d= -f2-); \
curl -s -X POST "https://dev.contract.august.style/api/jobs?_action=update" \
  -H "Authorization: Bearer $JWT" -H "Content-Type: application/json" \
  -d "{\"job_id\":\"$JOB\",\"total_cents\":500000}" \
  | jq -e '.schedule_summary.net_owed_cents == 500000 and .schedule_summary.balanced == false' \
  && curl -s -X POST "https://dev.contract.august.style/api/jobs?_action=update" \
  -H "Authorization: Bearer $JWT" -H "Content-Type: application/json" \
  -d "{\"job_id\":\"$JOB\",\"discount_cents\":50000}" \
  | jq -e '.job.total_cents == 500000 and .job.discount_cents == 50000
      and .schedule_summary.net_owed_cents == 450000
      and .schedule_summary.delta_cents == -450000 and .schedule_summary.balanced == false' \
  && echo "V3 PASS"
```

**V4 — deposit create with forced coercion.** Deliberately sends `trigger_type:"date"` + a `due_date` on a deposit; asserts the server FORCED `manual`/`null`, position 1, and the summary:
```bash
JWT=$(grep -m1 '^VERIFY_JWT=' .gate-scratch 2>/dev/null | cut -d= -f2-); \
JOB=$(grep -m1 '^VERIFY_JOB=' .gate-scratch 2>/dev/null | cut -d= -f2-); \
RESP=$(curl -s -X POST "https://dev.contract.august.style/api/jobs?_action=upsert-payment" \
  -H "Authorization: Bearer $JWT" -H "Content-Type: application/json" \
  -d "{\"job_id\":\"$JOB\",\"amount_cents\":200000,\"kind\":\"deposit\",\"trigger_type\":\"date\",\"due_date\":\"2026-09-01\"}"); \
echo "$RESP" | jq -e '.payment.kind == "deposit" and .payment.trigger_type == "manual"
  and .payment.due_date == null and .payment.position == 1
  and .schedule_summary.scheduled_cents == 200000 and .schedule_summary.delta_cents == -250000' \
  || { echo "V4 FAIL"; exit 1; }; \
DEP=$(echo "$RESP" | jq -r '.payment.id'); \
{ grep -v '^VERIFY_PAY_DEP=' .gate-scratch 2>/dev/null || true; printf 'VERIFY_PAY_DEP=%s\n' "$DEP"; } \
  > .gate-scratch.tmp && mv .gate-scratch.tmp .gate-scratch; echo "V4 PASS ($DEP)"
```

**V5 — milestone create balances the schedule** (fresh unique `pay_` id, position 2, `balanced:true`):
```bash
JWT=$(grep -m1 '^VERIFY_JWT=' .gate-scratch 2>/dev/null | cut -d= -f2-); \
JOB=$(grep -m1 '^VERIFY_JOB=' .gate-scratch 2>/dev/null | cut -d= -f2-); \
DEP=$(grep -m1 '^VERIFY_PAY_DEP=' .gate-scratch 2>/dev/null | cut -d= -f2-); \
RESP=$(curl -s -X POST "https://dev.contract.august.style/api/jobs?_action=upsert-payment" \
  -H "Authorization: Bearer $JWT" -H "Content-Type: application/json" \
  -d "{\"job_id\":\"$JOB\",\"amount_cents\":250000,\"kind\":\"scheduled\",\"milestone\":\"On first-draft delivery\",\"trigger_type\":\"date\",\"due_date\":\"2026-09-01\"}"); \
echo "$RESP" | jq -e --arg dep "$DEP" '.payment.id != $dep and .payment.position == 2
  and .schedule_summary.scheduled_cents == 450000 and .schedule_summary.delta_cents == 0
  and .schedule_summary.balanced == true' || { echo "V5 FAIL"; exit 1; }; \
M1=$(echo "$RESP" | jq -r '.payment.id'); \
{ grep -v '^VERIFY_PAY_M1=' .gate-scratch 2>/dev/null || true; printf 'VERIFY_PAY_M1=%s\n' "$M1"; } \
  > .gate-scratch.tmp && mv .gate-scratch.tmp .gate-scratch; echo "V5 PASS ($M1)"
```

**V6 — unbalanced save is non-blocking, then edit-in-place (id present, position stable):**
```bash
JWT=$(grep -m1 '^VERIFY_JWT=' .gate-scratch 2>/dev/null | cut -d= -f2-); \
JOB=$(grep -m1 '^VERIFY_JOB=' .gate-scratch 2>/dev/null | cut -d= -f2-); \
M1=$(grep -m1 '^VERIFY_PAY_M1=' .gate-scratch 2>/dev/null | cut -d= -f2-); \
curl -s -X POST "https://dev.contract.august.style/api/jobs?_action=update" \
  -H "Authorization: Bearer $JWT" -H "Content-Type: application/json" \
  -d "{\"job_id\":\"$JOB\",\"total_cents\":600000}" \
  | jq -e '.schedule_summary.delta_cents == -100000 and .schedule_summary.balanced == false' \
  && curl -s -X POST "https://dev.contract.august.style/api/jobs?_action=update" \
  -H "Authorization: Bearer $JWT" -H "Content-Type: application/json" \
  -d "{\"job_id\":\"$JOB\",\"total_cents\":500000}" | jq -e '.schedule_summary.balanced == true' \
  && curl -s -X POST "https://dev.contract.august.style/api/jobs?_action=upsert-payment" \
  -H "Authorization: Bearer $JWT" -H "Content-Type: application/json" \
  -d "{\"job_id\":\"$JOB\",\"id\":\"$M1\",\"amount_cents\":300000,\"kind\":\"scheduled\",\"milestone\":\"On first-draft delivery\",\"trigger_type\":\"date\",\"due_date\":\"2026-09-01\"}" \
  | jq -e --arg m1 "$M1" '.payment.id == $m1 and .payment.position == 2
      and .schedule_summary.delta_cents == 50000' \
  && curl -s -X POST "https://dev.contract.august.style/api/jobs?_action=upsert-payment" \
  -H "Authorization: Bearer $JWT" -H "Content-Type: application/json" \
  -d "{\"job_id\":\"$JOB\",\"id\":\"$M1\",\"amount_cents\":250000,\"kind\":\"scheduled\",\"milestone\":\"On first-draft delivery\",\"trigger_type\":\"date\",\"due_date\":\"2026-09-01\"}" \
  | jq -e '.schedule_summary.balanced == true' && echo "V6 PASS"
```

**V7 — input negatives (each asserts BOTH the status code and the canonical error string):**
```bash
JWT=$(grep -m1 '^VERIFY_JWT=' .gate-scratch 2>/dev/null | cut -d= -f2-); \
JOB=$(grep -m1 '^VERIFY_JOB=' .gate-scratch 2>/dev/null | cut -d= -f2-); \
B="https://dev.contract.august.style/api/jobs"; H="Content-Type: application/json"; \
A="Authorization: Bearer $JWT"; \
curl -s -X POST "$B?_action=upsert-payment" -H "$A" -H "$H" \
  -d "{\"job_id\":\"$JOB\",\"amount_cents\":100,\"kind\":\"deposit\",\"trigger_type\":\"manual\"}" \
  | jq -e '.error == "duplicate_deposit"' \
&& curl -s -X POST "$B?_action=upsert-payment" -H "$A" -H "$H" \
  -d "{\"job_id\":\"$JOB\",\"amount_cents\":100,\"kind\":\"scheduled\",\"trigger_type\":\"date\"}" \
  | jq -e '.error == "invalid_input"' \
&& curl -s -X POST "$B?_action=upsert-payment" -H "$A" -H "$H" \
  -d "{\"job_id\":\"$JOB\",\"amount_cents\":100,\"kind\":\"final\",\"trigger_type\":\"manual\"}" \
  | jq -e '.error == "invalid_input"' \
&& curl -s -X POST "$B?_action=update" -H "$A" -H "$H" \
  -d "{\"job_id\":\"$JOB\",\"total_cents\":-5}" | jq -e '.error == "invalid_input"' \
&& curl -s -X POST "$B?_action=update" -H "$A" -H "$H" \
  -d "{\"job_id\":\"$JOB\",\"total_cents\":50.5}" | jq -e '.error == "invalid_input"' \
&& curl -s -X POST "$B?_action=update" -H "$A" -H "$H" \
  -d '{"job_id":"job_nonexistent00","total_cents":1}' | jq -e '.error == "not_found"' \
&& curl -s -X POST "$B?_action=delete-payment" -H "$A" -H "$H" \
  -d "{\"job_id\":\"$JOB\",\"id\":\"pay_nonexistent00\"}" | jq -e '.error == "not_found"' \
&& [ "$(curl -s -o /dev/null -w '%{http_code}' -X POST "$B?_action=update" -H "$H" \
  -d "{\"job_id\":\"$JOB\",\"total_cents\":1}")" = "401" ] \
&& echo "V7 PASS"
```

**V8 — status-window 423s (DB-poke; the `signing`+ statuses don't exist organically until Slice 2).** Pokes `status='signing'` via PostgREST with the service key, asserts all three actions 423, pokes back:
```bash
SUPABASE_URL=$(grep -m1 '^PREVIEW_SUPABASE_URL=' .env.reference | cut -d= -f2-); \
SK=$(grep -m1 '^PREVIEW_SUPABASE_SECRET_KEY=' .env.reference | cut -d= -f2-); \
JWT=$(grep -m1 '^VERIFY_JWT=' .gate-scratch 2>/dev/null | cut -d= -f2-); \
JOB=$(grep -m1 '^VERIFY_JOB=' .gate-scratch 2>/dev/null | cut -d= -f2-); \
M1=$(grep -m1 '^VERIFY_PAY_M1=' .gate-scratch 2>/dev/null | cut -d= -f2-); \
curl -s -X PATCH "$SUPABASE_URL/rest/v1/jobs?id=eq.$JOB" -H "apikey: $SK" \
  -H "Authorization: Bearer $SK" -H "Content-Type: application/json" -d '{"status":"signing"}' \
  -o /dev/null; \
B="https://dev.contract.august.style/api/jobs"; H="Content-Type: application/json"; \
A="Authorization: Bearer $JWT"; \
curl -s -X POST "$B?_action=update" -H "$A" -H "$H" -d "{\"job_id\":\"$JOB\",\"total_cents\":1}" \
  | jq -e '.error == "edit_locked"' \
&& curl -s -X POST "$B?_action=upsert-payment" -H "$A" -H "$H" \
  -d "{\"job_id\":\"$JOB\",\"amount_cents\":1,\"kind\":\"scheduled\",\"trigger_type\":\"manual\"}" \
  | jq -e '.error == "edit_locked"' \
&& curl -s -X POST "$B?_action=delete-payment" -H "$A" -H "$H" \
  -d "{\"job_id\":\"$JOB\",\"id\":\"$M1\"}" | jq -e '.error == "edit_locked"' \
&& curl -s -X PATCH "$SUPABASE_URL/rest/v1/jobs?id=eq.$JOB" -H "apikey: $SK" \
  -H "Authorization: Bearer $SK" -H "Content-Type: application/json" \
  -d '{"status":"negotiating"}' -o /dev/null && echo "V8 PASS"
```

**V9 — `row_not_pending` 409s (DB-poke; `requested`/`paid` don't exist organically until Slice 3):**
```bash
SUPABASE_URL=$(grep -m1 '^PREVIEW_SUPABASE_URL=' .env.reference | cut -d= -f2-); \
SK=$(grep -m1 '^PREVIEW_SUPABASE_SECRET_KEY=' .env.reference | cut -d= -f2-); \
JWT=$(grep -m1 '^VERIFY_JWT=' .gate-scratch 2>/dev/null | cut -d= -f2-); \
JOB=$(grep -m1 '^VERIFY_JOB=' .gate-scratch 2>/dev/null | cut -d= -f2-); \
M1=$(grep -m1 '^VERIFY_PAY_M1=' .gate-scratch 2>/dev/null | cut -d= -f2-); \
curl -s -X PATCH "$SUPABASE_URL/rest/v1/payment_requests?id=eq.$M1" -H "apikey: $SK" \
  -H "Authorization: Bearer $SK" -H "Content-Type: application/json" \
  -d '{"status":"requested"}' -o /dev/null; \
B="https://dev.contract.august.style/api/jobs"; H="Content-Type: application/json"; \
A="Authorization: Bearer $JWT"; \
curl -s -X POST "$B?_action=upsert-payment" -H "$A" -H "$H" \
  -d "{\"job_id\":\"$JOB\",\"id\":\"$M1\",\"amount_cents\":1,\"kind\":\"scheduled\",\"trigger_type\":\"manual\"}" \
  | jq -e '.error == "row_not_pending"' \
&& curl -s -X POST "$B?_action=delete-payment" -H "$A" -H "$H" \
  -d "{\"job_id\":\"$JOB\",\"id\":\"$M1\"}" | jq -e '.error == "row_not_pending"' \
&& curl -s -X PATCH "$SUPABASE_URL/rest/v1/payment_requests?id=eq.$M1" -H "apikey: $SK" \
  -H "Authorization: Bearer $SK" -H "Content-Type: application/json" \
  -d '{"status":"pending"}' -o /dev/null && echo "V9 PASS"
```

**V10 — the `agreed` revert (money AND schedule rows, E1) + the no-op guard (DB-poke to `agreed`; the full both-agree dance rides the exit gate §A11).** Asserts: a REAL money write at `agreed` returns `status:"negotiating"` and lands `money_changed` + the A5-identical `status_changed {from:"agreed",to:"negotiating"}`; a SAME-VALUES write at `agreed` stays `agreed` and appends nothing; an `upsert-payment` at `agreed` ALSO reverts (E1):
```bash
SUPABASE_URL=$(grep -m1 '^PREVIEW_SUPABASE_URL=' .env.reference | cut -d= -f2-); \
SK=$(grep -m1 '^PREVIEW_SUPABASE_SECRET_KEY=' .env.reference | cut -d= -f2-); \
JWT=$(grep -m1 '^VERIFY_JWT=' .gate-scratch 2>/dev/null | cut -d= -f2-); \
JOB=$(grep -m1 '^VERIFY_JOB=' .gate-scratch 2>/dev/null | cut -d= -f2-); \
curl -s -X PATCH "$SUPABASE_URL/rest/v1/jobs?id=eq.$JOB" -H "apikey: $SK" \
  -H "Authorization: Bearer $SK" -H "Content-Type: application/json" -d '{"status":"agreed"}' -o /dev/null; \
N0=$(curl -s "$SUPABASE_URL/rest/v1/events?job_id=eq.$JOB&select=id" -H "apikey: $SK" \
  -H "Authorization: Bearer $SK" | jq 'length'); \
curl -s -X POST "https://dev.contract.august.style/api/jobs?_action=update" \
  -H "Authorization: Bearer $JWT" -H "Content-Type: application/json" \
  -d "{\"job_id\":\"$JOB\",\"total_cents\":500000,\"discount_cents\":50000}" \
  | jq -e '.job.status == "agreed"' || { echo "V10 FAIL (no-op reverted!)"; exit 1; }; \
N1=$(curl -s "$SUPABASE_URL/rest/v1/events?job_id=eq.$JOB&select=id" -H "apikey: $SK" \
  -H "Authorization: Bearer $SK" | jq 'length'); \
[ "$N0" = "$N1" ] || { echo "V10 FAIL (no-op appended an event)"; exit 1; }; \
curl -s -X POST "https://dev.contract.august.style/api/jobs?_action=update" \
  -H "Authorization: Bearer $JWT" -H "Content-Type: application/json" \
  -d "{\"job_id\":\"$JOB\",\"discount_cents\":60000}" \
  | jq -e '.job.status == "negotiating" and .schedule_summary.net_owed_cents == 440000' \
  || { echo "V10 FAIL (revert)"; exit 1; }; \
curl -s "$SUPABASE_URL/rest/v1/events?job_id=eq.$JOB&type=eq.money_changed&order=created_at.desc&limit=1" \
  -H "apikey: $SK" -H "Authorization: Bearer $SK" \
  | jq -e '.[0].payload.new.discount_cents == 60000' \
  || { echo "V10 FAIL (money_changed payload)"; exit 1; }; \
curl -s "$SUPABASE_URL/rest/v1/events?job_id=eq.$JOB&type=eq.status_changed&order=id.desc&limit=1" \
  -H "apikey: $SK" -H "Authorization: Bearer $SK" \
  | jq -e '.[0].payload.from == "agreed" and .[0].payload.to == "negotiating"' \
  || { echo "V10 FAIL (A5 status_changed missing)"; exit 1; }; \
curl -s -X PATCH "$SUPABASE_URL/rest/v1/jobs?id=eq.$JOB" -H "apikey: $SK" \
  -H "Authorization: Bearer $SK" -H "Content-Type: application/json" -d '{"status":"agreed"}' -o /dev/null; \
E1R=$(curl -s -X POST "https://dev.contract.august.style/api/jobs?_action=upsert-payment" \
  -H "Authorization: Bearer $JWT" -H "Content-Type: application/json" \
  -d "{\"job_id\":\"$JOB\",\"amount_cents\":1000,\"kind\":\"scheduled\",\"trigger_type\":\"manual\"}"); \
echo "$E1R" | jq -e '.status == "negotiating"' || { echo "V10 FAIL (E1 schedule revert)"; exit 1; }; \
E1ID=$(echo "$E1R" | jq -r '.payment.id'); \
curl -s -X POST "https://dev.contract.august.style/api/jobs?_action=delete-payment" \
  -H "Authorization: Bearer $JWT" -H "Content-Type: application/json" \
  -d "{\"job_id\":\"$JOB\",\"id\":\"$E1ID\"}" -o /dev/null; \
curl -s -X POST "https://dev.contract.august.style/api/jobs?_action=update" \
  -H "Authorization: Bearer $JWT" -H "Content-Type: application/json" \
  -d "{\"job_id\":\"$JOB\",\"discount_cents\":50000}" -o /dev/null && echo "V10 PASS (E1 probe row removed)"
```

**V11 — delete-payment + its snapshot event:**
```bash
SUPABASE_URL=$(grep -m1 '^PREVIEW_SUPABASE_URL=' .env.reference | cut -d= -f2-); \
SK=$(grep -m1 '^PREVIEW_SUPABASE_SECRET_KEY=' .env.reference | cut -d= -f2-); \
JWT=$(grep -m1 '^VERIFY_JWT=' .gate-scratch 2>/dev/null | cut -d= -f2-); \
JOB=$(grep -m1 '^VERIFY_JOB=' .gate-scratch 2>/dev/null | cut -d= -f2-); \
M1=$(grep -m1 '^VERIFY_PAY_M1=' .gate-scratch 2>/dev/null | cut -d= -f2-); \
curl -s -X POST "https://dev.contract.august.style/api/jobs?_action=delete-payment" \
  -H "Authorization: Bearer $JWT" -H "Content-Type: application/json" \
  -d "{\"job_id\":\"$JOB\",\"id\":\"$M1\"}" \
  | jq -e --arg m1 "$M1" '.ok == true and .deleted_id == $m1
      and .schedule_summary.scheduled_cents == 200000' \
&& curl -s "$SUPABASE_URL/rest/v1/events?job_id=eq.$JOB&type=eq.payment_deleted&order=created_at.desc&limit=1" \
  -H "apikey: $SK" -H "Authorization: Bearer $SK" \
  | jq -e --arg m1 "$M1" '.[0].payload.row.id == $m1 and .[0].payload.row.amount_cents == 250000' \
&& echo "V11 PASS"
```

**V12 — `not_cancellable`, then the real cancel (bulk-void, no email, idempotent repeat, frozen after).** Order matters: the `complete` poke runs BEFORE the real cancel:
```bash
SUPABASE_URL=$(grep -m1 '^PREVIEW_SUPABASE_URL=' .env.reference | cut -d= -f2-); \
SK=$(grep -m1 '^PREVIEW_SUPABASE_SECRET_KEY=' .env.reference | cut -d= -f2-); \
JWT=$(grep -m1 '^VERIFY_JWT=' .gate-scratch 2>/dev/null | cut -d= -f2-); \
JOB=$(grep -m1 '^VERIFY_JOB=' .gate-scratch 2>/dev/null | cut -d= -f2-); \
B="https://dev.contract.august.style/api/jobs"; H="Content-Type: application/json"; \
A="Authorization: Bearer $JWT"; \
curl -s -X PATCH "$SUPABASE_URL/rest/v1/jobs?id=eq.$JOB" -H "apikey: $SK" \
  -H "Authorization: Bearer $SK" -H "$H" -d '{"status":"complete"}' -o /dev/null; \
curl -s -X POST "$B?_action=cancel" -H "$A" -H "$H" -d "{\"job_id\":\"$JOB\"}" \
  | jq -e '.error == "not_cancellable"' || { echo "V12 FAIL"; exit 1; }; \
curl -s -X PATCH "$SUPABASE_URL/rest/v1/jobs?id=eq.$JOB" -H "apikey: $SK" \
  -H "Authorization: Bearer $SK" -H "$H" -d '{"status":"negotiating"}' -o /dev/null; \
E0=$(curl -s "$SUPABASE_URL/rest/v1/email_log?job_id=eq.$JOB&select=id" -H "apikey: $SK" \
  -H "Authorization: Bearer $SK" | jq 'length'); \
curl -s -X POST "$B?_action=cancel" -H "$A" -H "$H" -d "{\"job_id\":\"$JOB\"}" \
  | jq -e '.ok == true and .status == "cancelled"' || { echo "V12 FAIL (cancel)"; exit 1; }; \
curl -s "$SUPABASE_URL/rest/v1/payment_requests?job_id=eq.$JOB&select=id,status" \
  -H "apikey: $SK" -H "Authorization: Bearer $SK" \
  | jq -e 'all(.[]; .status == "void")' || { echo "V12 FAIL (void flip)"; exit 1; }; \
E1=$(curl -s "$SUPABASE_URL/rest/v1/email_log?job_id=eq.$JOB&select=id" -H "apikey: $SK" \
  -H "Authorization: Bearer $SK" | jq 'length'); \
[ "$E0" = "$E1" ] || { echo "V12 FAIL (cancel sent mail)"; exit 1; }; \
curl -s -X POST "$B?_action=cancel" -H "$A" -H "$H" -d "{\"job_id\":\"$JOB\"}" \
  | jq -e '.ok == true and .status == "cancelled"' \
&& curl -s -X POST "$B?_action=upsert-payment" -H "$A" -H "$H" \
  -d "{\"job_id\":\"$JOB\",\"amount_cents\":1,\"kind\":\"scheduled\",\"trigger_type\":\"manual\"}" \
  | jq -e '.error == "edit_locked"' && echo "V12 PASS"
```

**Test-data hygiene**: the run's job ends `cancelled` (terminal — satisfied by V12 itself); the `VERIFY_*` lines in `.gate-scratch` are the run's id record (testing addendum § method), and `rm -f .gate-scratch` is the whole cleanup. The client row + Stripe test-mode Customer stay (harmless; the exit gate mints its own).

#### Rollback (Phase 1.3)

- Code: `git revert` the Phase-1.3 `api/jobs.ts` commit(s) — the four cases + functions are additive to Phase 1.2's file, so the revert cannot orphan the negotiation half. Push `dev`; the preview redeploys without the money actions.
- Data: no schema to unwind (the migration is Phase 1.2's). The verification job is already terminal (`cancelled`); no further cleanup owed.
- The `VERIFY_*` lines in `.gate-scratch` may be left (any re-run upserts them) or cleared with `rm -f .gate-scratch`. `.env.reference` was never written to and needs no unwinding.

---

### Phase 1.4 — `api/email.ts` + the Email Worker + routing + the session-digest mechanism + `vercel.json`

**Files touched** — every row is required; the last one changes SHIPPED, LIVE code and must not be skipped:

| file | status | what |
|---|---|---|
| `api/email.ts` | NEW | the inbound endpoint (§1.4.b) |
| `cloudflare/email-worker.js` + `wrangler.toml` | NEW | `wrangler`-deployed, NOT a function (§1.4.c) |
| `api/_lib/digest.ts` | NEW | the digest sweep, shared by auth+health (§1.4.e) |
| `api/health.ts` | REWRITTEN | keep-alive + the idle-gated cron sweep (§1.4.e) |
| `api/auth.ts` | EXTENDED | the `end-session` beacon action (§1.4.e) |
| `vercel.json` | REWRITTEN | rewrites retired; cron + the one E8 rewrite (§1.4.f) |
| `api/google.ts` | EXTENDED | the self-closing mint window (§1.4.g) |
| `api/_lib/onboarding.ts` | NEW | the 8/12-day setup cadence sweep (§1.4.e.2) — `feat(slice1): onboarding.ts — the 8/12-day setup cadence sweep (day-8 reminder, day-12 admin notice) [phase 1.4.e]` |
| `api/webhook.ts` | NEW | the Resend `email.bounced` receiver (§1.4.h) — `feat(slice1): webhook.ts — Resend email.bounced receiver, manual svix HMAC, svix-id idempotency via unique index [phase 1.4.h]` |
| `assets/js/supabase-client.js` | NEW | the shared browser Supabase client — creation + export ONLY, no listeners (§1.4.f); Phase 1.5's api-client.js/session.js import it |
| **`assets/js/auth.js`** | **SHIPPED-CODE EDIT** | **two edits — the `?_action=me` pretty-path fix + the supabase-client import rewire; both ride the `vercel.json` commit (§1.4.f)** |

> ⚠️ **That last row is the one way this phase can break something already working.** `assets/js/auth.js` line 25 calls the pretty path `/api/auth/me`, which 404s the instant the new `vercel.json` deploys — the live login shell then fails to authenticate. The one-line fix is specced in §1.4.f, it lands in the SAME commit and deploy, and **Verification W7 exists solely to prove the shell still signs in afterward.** Do not treat it as a footnote to the `vercel.json` change; it is the change's other half.

**Ground truth**: the PINNED SKELETON (session-digest direction; error table), Slice-0 email as-built (`CONTRACT_PAYMENTS.md` § Email + `../v8_2/v8_2_0_IMPLEMENT.md` Phase 0.5 — zone facts, the plain-forward rule's exact shape), the landmines ledger 13/16/22/25, Phase 1.2's migration (adds `jobs.admin_last_notified_at` + `jobs.client_last_notified_at`, timestamptz null — this phase CONSUMES them).
**Docs verified live 2026-07-24** (developers.cloudflare.com): Email Workers runtime API — `export default { async email(message, env, ctx) }`, `message.from`/`to` (envelope addresses), `message.headers` (Headers), `message.rawSize`, `message.forward(rcptTo)`, `ctx.waitUntil` — current. Wrangler: `wrangler.toml` still fully supported (`wrangler.jsonc` merely recommended — TOML chosen: boring + known); minimal config = `name`/`main`/`compatibility_date`; `wrangler deploy --config <path>`; `wrangler secret put KEY` accepts piped stdin. Email Routing Rules API: `POST/PUT/DELETE /zones/{zone_id}/email/routing/rules[/{rule_identifier}]`; action `type` enum is `drop|forward|worker`. ⚠ needs-verify markers remain where flagged below.

#### 1.4.a — The inbound contract (what the Worker POSTs — pinned here)

**Metadata-only JSON** [decide-and-flag — supersedes the Slice-0 continuity note's "parse with postal-mime": no MIME parsing, no npm dependency in the Worker, nothing to break; the message BODY lives in Gmail (the forward), the platform logs the envelope + association]. The Worker POSTs to `https://dev.contract.august.style/api/email?_action=inbound` (landmine 16 — flipped to the apex host at Slice-4 go-live via one `wrangler.toml` var change + redeploy) with header `x-inbound-secret` and body:

```json
{
  "from": "<envelope MAIL FROM — a bare address, no display name>",
  "to": "<envelope RCPT TO>",
  "subject": "<Subject header or null>",
  "message_id": "<Message-ID header or null>",
  "date": "<Date header or null>",
  "raw_size": 12345,
  "headers": { "subject": "…", "message-id": "…", "date": "…", "in-reply-to": "…", "references": "…" }
}
```

`headers` carries only that curated five-key subset (`in-reply-to`/`references` are stored now so a later slice can thread replies to jobs without a contract change). The whole body lands in `email_log.payload` verbatim.

#### 1.4.b — `api/email.ts` (complete file)

Machine-called: NO JWT — the `x-inbound-secret` header is the entire gate (skeleton error table: wrong/missing secret → 401 `unauthorized`). Association is by from-addr against `clients.email` — pinned: **never** the `client_email` contract field. Unmatched sender → `client_id: null` (still logged). `job_id` stays null in Slice 1 (no job association mechanism yet — deliberate).

```ts
import { serviceClient } from './_lib/supa.js';

// POSTed by the Cloudflare Email Worker (cloudflare/email-worker.js) — machine-called, NO JWT.
// Contract pinned in Phase 1.4.a: metadata-only JSON + x-inbound-secret header.
export default async function handler(req: any, res: any) {
  const action = req.query._action as string;
  if (action !== 'inbound') {
    return res.status(400).json({ error: 'invalid_input', message: `unknown action: ${action}` });
  }

  const h = req.headers['x-inbound-secret'];
  const secret = Array.isArray(h) ? h[0] : h;
  // Mirror health.ts: an UNSET env var must fail closed, never compare-equal to undefined.
  if (!process.env.EMAIL_INBOUND_SECRET || secret !== process.env.EMAIL_INBOUND_SECRET) {
    return res.status(401).json({ error: 'unauthorized' });
  }

  const body = req.body ?? {};
  const from = typeof body.from === 'string' ? body.from.trim() : '';
  const to = typeof body.to === 'string' ? body.to.trim() : '';
  if (!from || !to) {
    return res.status(400).json({ error: 'invalid_input', message: 'from and to are required' });
  }

  const supa = serviceClient();
  // Case-insensitive exact match on clients.email. The ilike pattern is escaped because `_`
  // is an ilike wildcard AND a legal email character (foo_bar@x.com must not match fooXbar@).
  const pattern = from.replace(/[\\%_]/g, '\\$&');
  const { data: client } = await supa.from('clients')
    .select('id').ilike('email', pattern).maybeSingle();

  const { data: row, error } = await supa.from('email_log').insert({
    direction: 'in',
    from_addr: from,
    to_addr: to,
    subject: typeof body.subject === 'string' ? body.subject : null,
    message_id: typeof body.message_id === 'string' ? body.message_id : null,
    status: 'received',
    client_id: client?.id ?? null,
    payload: body
  }).select('id, client_id').single();
  if (error) return res.status(500).json({ error: 'internal' });

  return res.status(200).json({ ok: true, id: row.id, client_id: row.client_id });
}
```

#### 1.4.c — `cloudflare/email-worker.js` (complete file) + `cloudflare/wrangler.toml` + deploy

The Worker's job: (1) POST the metadata to the platform — **best-effort, non-blocking** (`ctx.waitUntil`, errors swallowed); (2) **always forward to Gmail** (delivery is identical to Slice 0's plain forward — mail must never be lost, even with the platform down).

**`cloudflare/email-worker.js`**:
```js
// Slice-1 inbound Email Worker — replaces Slice-0's plain-forward routing rule.
// Deployed via wrangler (NOT a Vercel function; NOT in the api/ 12-function count).
// Contract with /api/email?_action=inbound is pinned in IMPLEMENT Phase 1.4.a.
// Runtime API verified against live Cloudflare docs 2026-07-24 (email-workers/runtime-api).

const HEADER_KEYS = ['subject', 'message-id', 'date', 'in-reply-to', 'references'];

async function postInbound(message, env) {
  const headers = {};
  for (const k of HEADER_KEYS) {
    const v = message.headers.get(k);
    if (v) headers[k] = v;
  }
  await fetch(`${env.INBOUND_TARGET}/api/email?_action=inbound`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-inbound-secret': env.EMAIL_INBOUND_SECRET
    },
    body: JSON.stringify({
      from: message.from,        // envelope MAIL FROM (bare address — no display name)
      to: message.to,            // envelope RCPT TO
      subject: headers['subject'] ?? null,
      message_id: headers['message-id'] ?? null,
      date: headers['date'] ?? null,
      raw_size: message.rawSize,
      headers
    })
  });
}

export default {
  async email(message, env, ctx) {
    // Log-to-platform is best-effort and non-blocking; delivery NEVER waits on it or fails with it.
    ctx.waitUntil(postInbound(message, env).catch(() => {}));
    // Delivery — identical to Slice 0's plain forward. The destination must remain a verified
    // Email Routing destination address (it is: as-built Slice 0, Phase 0.5).
    await message.forward(env.FORWARD_TO);
  }
};
```

**`cloudflare/wrangler.toml`** (no `nodejs_compat` — the Worker uses only `fetch`/`Headers`; `main` resolves relative to this file ⚠ needs-verify at execution):
```toml
name = "contract-email-inbound"
main = "email-worker.js"
compatibility_date = "2026-07-24"

[vars]
# Landmine 16: dev host through Slices 1–3; flipped to https://contract.august.style at
# Slice-4 go-live (edit here + `wrangler deploy` — one line, one redeploy).
INBOUND_TARGET = "https://dev.contract.august.style"
FORWARD_TO = "sean@august.style"
```

**Keep `cloudflare/` off the public static root** (landmine 24 — the same class as Phase 1.0's `scripts` line: no build step means Vercel serves the repo root, and `wrangler.toml` names a personal forwarding address). Append to `.vercelignore`, in this phase because this phase creates the directory:
```bash
printf 'cloudflare\n' >> .vercelignore && git add .vercelignore && git commit -m "chore(slice1): keep cloudflare/ off the public static root (landmine 24) [phase 1.4.c]"
```
(W1 asserts the 404 on the deployed preview.)

**Deploy** (wrangler auth exists from Slice 0's `wrangler login` — a browser-OAuth HUMAN moment if expired; batch per § SETUP, landmine 22. Deploy BEFORE `secret put`: putting a secret on a not-yet-existing Worker triggers an interactive create prompt, which an agent run never sees — landmine 22):
```bash
wrangler deploy --config cloudflare/wrangler.toml
```
```bash
# EMAIL_INBOUND_SECRET is MINT-ONCE (landmine 25): minted in Slice 0, already seeded to all three
# Vercel scopes. Re-source the PREVIEW_ row from .env.reference — the Worker points at the dev preview
# (landmine 16). NEVER re-mint here (drift = wrong-secret 401s, landmine 8).
# printf '%s' — not echo — so no trailing newline enters the secret.
SECRET=$(grep -m1 '^PREVIEW_EMAIL_INBOUND_SECRET=' .env.reference | cut -d= -f2-); \
[ -n "$SECRET" ] || { echo "PREVIEW_EMAIL_INBOUND_SECRET missing from .env.reference — STOP (mint-once; landmine 25)"; exit 1; }; \
printf '%s' "$SECRET" | wrangler secret put EMAIL_INBOUND_SECRET --config cloudflare/wrangler.toml
```
(⚠ needs-verify at execution: whether `secret put` auto-creates a new deployed version — current docs say secrets apply to the live Worker; if a re-deploy is demanded, re-run the `deploy` line. Also assert `vercel env ls | grep EMAIL_INBOUND_SECRET` shows the name in all three scopes before the first live test — the Vercel side of the same secret.)

#### 1.4.d — Bind the routing rule to the Worker + remove the plain-forward rule (API; dashboard fallback named)

**Primary path — PUT-in-place (one atomic call: the bind and the removal are the same operation — no coverage gap, no dual-rule window).** ONE chained command (landmine 25: lookup → guard → consume). Zone id from `.env.reference`; the shell's `CLOUDFLARE_API_TOKEN` is profile-exported (landmine 25) and proven against these very endpoints by Slice 0's as-built ("the entire receive side was provisioned 100% via API"):
```bash
# BEFORE snapshot (apex + subdomain — capture the output; the swap is Email Routing CONFIG,
# not DNS, so these must be byte-identical after):
dig +short MX august.style; dig +short TXT august.style; dig +short MX contract.august.style
```
```bash
ZONE=$(grep -m1 '^CLOUDFLARE_ZONE_ID=' .env.reference | cut -d= -f2-); \
[ -n "$ZONE" ] || { echo "CLOUDFLARE_ZONE_ID missing — STOP"; exit 1; }; \
RULE=$(curl -s -H "Authorization: Bearer $CLOUDFLARE_API_TOKEN" \
  "https://api.cloudflare.com/client/v4/zones/$ZONE/email/routing/rules" \
  | jq -r '.result[] | select(.matchers[0].value == "sean@contract.august.style") | (.tag // .id)' \
  | head -n1); \
[ -n "$RULE" ] && [ "$RULE" != null ] || { echo "rule lookup failed — STOP (dashboard fallback below)"; exit 1; }; \
curl -s -X PUT -H "Authorization: Bearer $CLOUDFLARE_API_TOKEN" -H "Content-Type: application/json" \
  "https://api.cloudflare.com/client/v4/zones/$ZONE/email/routing/rules/$RULE" \
  -d '{"name":"slice1 worker inbound","enabled":true,"matchers":[{"type":"literal","field":"to","value":"sean@contract.august.style"}],"actions":[{"type":"worker","value":["contract-email-inbound"]}]}' \
  | jq '{success, errors, actions: .result.actions}'
# READ-BACK ASSERT (same command family): actions[0].type == "worker" and value == the script name.
```
```bash
# AFTER snapshot — assert byte-identical to BEFORE; any diff = STOP and investigate:
dig +short MX august.style; dig +short TXT august.style; dig +short MX contract.august.style
```
⚠ needs-verify at execution (flag-don't-assert): (a) the list-response identifier field — the jq handles both `tag` and `id`; (b) the `worker` action's `value` carrying the Worker **script name** — the action `type` enum is docs-verified 2026-07-24, the value semantics are asserted by the read-back plus the live-mail test in Verification; (c) **the routing-rules API path for the SUBDOMAIN-scoped address** — the rule matching `sean@contract.august.style` lives under the `august.style` ZONE's `/email/routing/rules` collection (there is no per-subdomain zone), which is what the `$ZONE` lookup above assumes; the list read-back proves it before the PUT writes; (d) if the token 403s on this endpoint (it did NOT in Slice 0), the dashboard fallback is authoritative.

**Fallback A — POST new + DELETE old** (if PUT is rejected): POST the same worker-rule body to `/zones/$ZONE/email/routing/rules`, verify it lists, then `curl -X DELETE .../rules/$RULE` on the old forward rule (same `$RULE` capture). During the seconds both exist, either rule delivers to Gmail (the Worker forwards too) — no mail lost; at worst one message misses its `email_log` row.
**Fallback B — dashboard** (~30s): Cloudflare Dashboard → Email Service → Email Routing → zone `august.style` → Routing rules → edit the `sean@contract.august.style` rule → Action: **Send to a Worker** → `contract-email-inbound` → Save.

#### 1.4.e — The session-digest mechanism (exact spec)

**The pinned model (skeleton § session-digest; rendering + coverage per design pass v8.4.1):** change-review notifications send **once per editing session per party per job**. Session close = (a) explicit exit — the `end-session` beacon, (b) frontend inactivity timeout — auto-logout fires the SAME beacon, (c) the daily cron sweep — belt-and-braces for sessions that died beaconless. Tracking = `jobs.admin_last_notified_at` / `jobs.client_last_notified_at` (Phase 1.2's migration): when a digest is sent TO party X for job J, `J.X_last_notified_at` is stamped. The digest for X covers the OTHER party's **digest-worthy events** (`DIGEST_EVENTS`, `events.ts` — content changes + approvals + the done-declaration, with `status_changed` query-only for the reopened notice) newer than that stamp, scoped to jobs in `status IN ('negotiating','agreed')` — see the scope comment in the code for the per-state reasons. The composer coalesces same-key churn into net rows, rolls approvals into one row, renders the done line only while the declaration stands, and NEVER prints a raw identifier or cent count (catalog labels, payload titles, `formatCents`).

**Beacon home:** `end-session` lands on **`/api/auth`** (its 7th action) — NOT on `/api/jobs`. Rationale: the beacon is session-scoped, not job-scoped (the caller names no job; the server scans), `/api/auth` already owns session lifecycle (login gate, password change), and the `jobs` inventory is action-complete. The skeleton's auth action list and Phase 1.1's dispatcher both carry it, and `packet/data-flow.md`'s auth section carries it too (CD renders the logout affordance against it).

**Three engineering pins inside the mechanism (each load-bearing):**
- **Stamp to the newest COVERED event, not `now()`** — an event landing between the query and the stamp stays newer than the stamp and rides the next sweep; no lost-notification window.
- **Send-then-stamp = at-least-once** — a stamp failure re-sends next sweep (benign duplicate); the reverse order (stamp-then-send) could silently lose a digest. A concurrent beacon+cron double-send is possible in a tiny window; accepted (solo-operator scale), noted.
- **The cron sweep only fires for DEAD sessions**: it skips any job whose newest unnotified change is younger than `SESSION_IDLE_MINUTES` — otherwise the 9am cron would mid-session-fire a digest the closing beacon then can't cover. The beacon path has no age gate (the session just closed by definition).

**Admin's digest address:** admin-facing digests go To **`ADMIN_NOTIFY_EMAIL` imported from `api/_lib/email.ts`** (`sean@august.style` — NOT `sean@contract.august.style`: mail to the contract subdomain routes through our OWN Email Worker → would log our own notification as inbound mail, a self-loop). The transport suppresses the duplicate BCC when To == the standing BCC.

**The E9 invariant, restated as LAW (Sean 2026-07-28; v8.4.1 restatement flagged in the design pass):** **no digest-worthy ACTION → NO email.** A party who did nothing generates NO digest — reading is never digest-worthy — and there is never a daily email for its own sake. A pure-approval session IS digest-worthy (approvals are what unblock agreement; the old content-changes-only read left the normal happy ending silent). The sweep queries `DIGEST_EVENTS`, so the covered set has ONE definition and future event types are absorbed by editing that constant alone.

**`api/_lib/digest.ts` (complete file)** — in the skeleton's file inventory; shared by `auth.ts` + `health.ts`, which is exactly why it can't live inline in either:
```ts
import { serviceClient } from './supa.js';
import { DIGEST_EVENTS, lastContentChangeAt } from './events.js';
import { sendEmail, ADMIN_NOTIFY_EMAIL } from './email.js';
import { changeReviewEmail } from './emails/change-review.js';
import type { DigestChange } from './emails/change-review.js';
import { catalogEntry } from './contract-fields.js';
import { formatCents } from './money.js';

// Phase-1.0 signatures (the authored forms; §1.2.1 is law):
//   DIGEST_EVENTS — the 13-member digest-worthy set (ONE definition, events.ts);
//     status_changed is QUERY-only (the reopened notice), never a row.
//   lastContentChangeAt(db, job_id) — the agree predicate's read; the done line
//     renders only while the closer's agreed postdates it.
//   sendEmail({ to, subject, html, text, template_key, job_id, client_id }) → { message_id }
//     — standing BCC + email_log live inside; BCC suppressed when to == ADMIN_NOTIFY_EMAIL.
//   changeReviewEmail(ChangeReviewParams) → { subject, html, text } — renders what
//     THIS module composes; subjects + audience copy live in the template.
//   formatCents(cents) — the ONE money formatter (money.ts).

export const SESSION_IDLE_MINUTES = 30;  // starter default (Sean/CD may tune; the frontend
                                         // inactivity timer MUST be >= this — see the CD note)
const ADMIN_NAME = 'Sean';               // display name for digest salutations

type Party = 'admin' | 'client';
const other = (p: Party): Party => (p === 'admin' ? 'client' : 'admin');

const trunc = (v: unknown, n = 60) => {
  const s = v == null ? '' : String(v);
  return s.length > n ? s.slice(0, n - 1) + '…' : s;
};

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July',
  'August', 'September', 'October', 'November', 'December'];
// Email-render date: a YYYY-MM-DD string prints '%B %d, %Y' ('September 01, 2026' —
// the same output format Slice 2's format_date pins), split as a STRING — never
// new Date('YYYY-MM-DD'), which parses as UTC midnight and prints the previous day
// west of UTC (Templates NV2's trap). Anything else echoes verbatim: negotiation-
// time date FIELDS are free text until Slice-2 canonicalization, and a truthful
// echo beats a wrong parse.
function humanDate(v: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v);
  if (!m) return v;
  const mi = Number(m[2]);
  if (mi < 1 || mi > 12) return v;
  return `${MONTHS[mi - 1]} ${m[3]}, ${m[1]}`;
}

// NO RAW IDENTIFIER EVER PRINTS (GOALS #3): fields render their catalog label,
// sections their payload title (unconditional since the §1.2.0 payload fold);
// the fallbacks are generic English — never a key, even on malformed input.
function fieldLabel(field_key: unknown): string {
  return catalogEntry(String(field_key ?? ''))?.label ?? 'a contract field';
}
function fieldValue(field_key: unknown, v: unknown): string {
  if (v == null || v === '') return '—';
  const s = String(v);
  const t = catalogEntry(String(field_key ?? ''))?.type;
  if (t === 'money' && /^\d+$/.test(s)) return formatCents(Number(s));
  if (t === 'date') return humanDate(s);
  return trunc(s);
}
function sectionTitle(p: any): string {
  const t = p?.title ?? p?.new_title ?? p?.old_title;
  return typeof t === 'string' && t.trim() ? trunc(t.trim()) : 'a section';
}

// Payment-row helpers — the EMAIL-SHORT due phrases (deliberately briefer than the
// contract's §2c phrases; both share humanDate's output so dates can never disagree).
function payLabel(row: any): string {
  if (row?.milestone) return trunc(String(row.milestone));
  if (row?.kind === 'deposit') return 'Booking payment';
  return row?.position != null ? `Payment ${row.position}` : 'a payment';
}
function payDue(row: any): string {
  if (row?.kind === 'deposit') return 'due on signing';
  if (row?.trigger_type === 'date' && row?.due_date) return `due ${humanDate(String(row.due_date))}`;
  return 'due on request';
}

export interface ComposedDigest {
  changes: DigestChange[];               // review-demanding rows, coalesced, first-occurrence order
  approvals: { label: string; detail?: string } | null;   // the ONE approvals roll-up
  done_at: string | null;                // the closer's newest 'agreed' event in the window
  reopened: boolean;                     // the window reverted an agreed contract
}

// The composer — a pure function over the window's events (ascending). Exported so a
// unit probe can drive it without a database. Coalescing (design pass N5): repeated
// events on one target merge to the session's NET effect; a net no-op renders
// 'edited and restored (no net change)' and is NEVER dropped (the write may hold a
// live review flag, and an email that undercounts the in-app list looks broken).
export function composeDigest(evs: any[]): ComposedDigest {
  type FieldDraft = { t: 'field'; field_key: string; first_old: unknown; last_new: unknown; reasoning?: string };
  type SectionDraft = { t: 'section'; title: string; renamed_from?: string; text: boolean; moved: boolean; reasoning?: string };
  type MoneyDraft = { t: 'money'; old: any; neu: any };
  type PayDraft = { t: 'payment'; created: boolean; deleted: boolean; before: any; last: any };
  type RowDraft = { t: 'row'; row: DigestChange };
  type Draft = FieldDraft | SectionDraft | MoneyDraft | PayDraft | RowDraft;

  const order: string[] = [];
  const drafts = new Map<string, Draft>();
  const start = (k: string, d: Draft) => { order.push(k); drafts.set(k, d); return d; };
  const approved: string[] = [];
  let done_at: string | null = null;
  let reopened = false;
  let seq = 0;

  for (const ev of evs) {
    const p = ev.payload ?? {};
    const reasoning = typeof p.reasoning === 'string' ? p.reasoning : undefined;
    switch (ev.type) {
      case 'field_changed': {
        const k = `f:${p.field_key}`;
        const d = drafts.get(k);
        if (d?.t === 'field') { d.last_new = p.new_value ?? null; if (reasoning) d.reasoning = reasoning; }
        else start(k, { t: 'field', field_key: String(p.field_key), first_old: p.old_value ?? null, last_new: p.new_value ?? null, reasoning });
        break;
      }
      case 'section_changed': {
        const k = `s:${p.section_key}`;
        let d = drafts.get(k);
        if (d?.t !== 'section') d = start(k, { t: 'section', title: sectionTitle(p), text: false, moved: false });
        const sd = d as SectionDraft;
        sd.title = sectionTitle(p);
        if ('old_title' in p && sd.renamed_from === undefined) sd.renamed_from = String(p.old_title ?? '');
        if ('old_body' in p || 'new_body' in p) sd.text = true;
        if ('new_position' in p || 'new_parent_key' in p || 'old_parent_key' in p) sd.moved = true;
        if (reasoning) sd.reasoning = reasoning;
        break;
      }
      case 'money_changed': {
        const d = drafts.get('money');
        if (d?.t === 'money') d.neu = p.new;
        else start('money', { t: 'money', old: p.old, neu: p.new });
        break;
      }
      case 'payment_upserted': {
        const k = `p:${p.payment_id}`;
        const d = drafts.get(k);
        if (d?.t === 'payment') { d.last = p.after; }
        else start(k, { t: 'payment', created: p.created === true, deleted: false, before: p.before ?? null, last: p.after });
        break;
      }
      case 'payment_deleted': {
        const k = `p:${p.payment_id}`;
        const d = drafts.get(k);
        if (d?.t === 'payment') { d.deleted = true; d.last = p.row ?? d.last; }
        else start(k, { t: 'payment', created: false, deleted: true, before: p.row ?? null, last: p.row ?? null });
        break;
      }
      case 'field_rejected':
        start(`x:${seq++}`, { t: 'row', row: {
          label: `Declined your change to ${fieldLabel(p.field_key)}`,
          detail: `restored to ${fieldValue(p.field_key, p.restored_value)}`,
          ...(reasoning ? { reasoning } : {}) } });
        break;
      case 'section_rejected':
        start(`x:${seq++}`, { t: 'row', row: {
          label: `Declined your change to the "${sectionTitle(p)}" section`,
          detail: p.deleted ? 'the added section was removed' : 'the previous text was restored',
          ...(reasoning ? { reasoning } : {}) } });
        break;
      case 'section_added':
        start(`x:${seq++}`, { t: 'row', row: {
          label: `New section: "${sectionTitle(p)}"`,
          ...(reasoning ? { reasoning } : {}) } });
        break;
      case 'section_deleted': {
        const kids = Array.isArray(p.children) ? p.children.length : 0;
        start(`x:${seq++}`, { t: 'row', row: {
          label: `Section "${sectionTitle(p)}" removed`,
          ...(kids > 0 ? { detail: `including ${kids} subsection${kids === 1 ? '' : 's'}` } : {}),
          ...(reasoning ? { reasoning } : {}) } });
        break;
      }
      case 'field_reviewed':   approved.push(fieldLabel(p.field_key)); break;
      case 'section_reviewed': approved.push(`the "${sectionTitle(p)}" section`); break;
      case 'agreed':           done_at = ev.created_at; break;   // ascending order: last wins
      case 'status_changed':
        if (p.from === 'agreed' && p.to === 'negotiating') reopened = true;
        break;                 // renders ONLY as the reopened notice — never a row
      default: break;          // unknown/future types render nothing (never a raw type name)
    }
  }

  const NC = 'edited and restored (no net change)';
  const changes: DigestChange[] = order.map((k) => {
    const d = drafts.get(k)!;
    switch (d.t) {
      case 'row': return d.row;
      case 'field': {
        const same = String(d.first_old ?? '') === String(d.last_new ?? '');
        return { label: fieldLabel(d.field_key),
          detail: same ? NC : `${fieldValue(d.field_key, d.first_old)} → ${fieldValue(d.field_key, d.last_new)}`,
          ...(d.reasoning ? { reasoning: d.reasoning } : {}) };
      }
      case 'section': {
        const parts: string[] = [];
        if (d.renamed_from !== undefined && d.renamed_from !== d.title) parts.push(`renamed from "${trunc(d.renamed_from)}"`);
        if (d.text) parts.push('text updated');
        if (d.moved) parts.push('moved');
        return { label: `Section "${d.title}" edited`,
          detail: parts.length ? parts.join(' · ') : NC,
          ...(d.reasoning ? { reasoning: d.reasoning } : {}) };
      }
      case 'money': {
        const o = d.old ?? { total_cents: 0, discount_cents: 0 };
        const nu = d.neu ?? o;
        const parts: string[] = [];
        if (o.total_cents !== nu.total_cents) parts.push(`Subtotal ${formatCents(o.total_cents)} → ${formatCents(nu.total_cents)}`);
        if (o.discount_cents !== nu.discount_cents) parts.push(`Discount ${formatCents(o.discount_cents)} → ${formatCents(nu.discount_cents)}`);
        return { label: 'Project pricing updated',
          detail: parts.length
            ? [...parts, `Total due ${formatCents(o.total_cents - o.discount_cents)} → ${formatCents(nu.total_cents - nu.discount_cents)}`].join(' · ')
            : NC };
      }
      case 'payment': {
        if (d.created && d.deleted) return { label: `Payment added, then removed — ${payLabel(d.last)}`, detail: 'no net change to the schedule' };
        if (d.deleted) return { label: `Payment removed — ${payLabel(d.last)}`, detail: formatCents(Number(d.last?.amount_cents ?? 0)) };
        if (d.created) return { label: `Payment added — ${payLabel(d.last)}`, detail: `${formatCents(Number(d.last?.amount_cents ?? 0))}, ${payDue(d.last)}` };
        const parts: string[] = [];
        const b = d.before ?? {}; const a = d.last ?? {};
        if (b.amount_cents !== a.amount_cents) parts.push(`${formatCents(Number(b.amount_cents ?? 0))} → ${formatCents(Number(a.amount_cents ?? 0))}`);
        if (payDue(b) !== payDue(a)) parts.push(`${payDue(b)} → ${payDue(a)}`);
        if ((b.milestone ?? null) !== (a.milestone ?? null)) parts.push(`renamed from "${payLabel(b)}"`);
        return { label: `Payment updated — ${payLabel(a)}`, detail: parts.length ? parts.join(' · ') : NC };
      }
    }
  });

  const approvals = approved.length === 0 ? null
    : approved.length === 1
      ? { label: `Approved your change to ${approved[0]}` }
      : { label: `Approved ${approved.length} of your changes`,
          detail: approved.slice(0, 6).join(' · ') + (approved.length > 6 ? ` · +${approved.length - 6} more` : '') };

  return { changes, approvals, done_at, reopened };
}

// One digest per (job, closing party) covering that party's digest-worthy events since
// the recipient's last notification. mode 'beacon' = a session just closed (no age
// gate); mode 'cron' = the daily belt-and-braces sweep (only sessions idle-dead fire).
// baseUrl: the portal link base — both callers derive it via requestBaseUrl(req)
// (the beacon's request; health.ts's cron request), landmine-16-correct on preview.
export async function runDigestSweep(
  opts: { mode: 'cron' } | { mode: 'beacon'; closer: Party; clientId?: string },
  baseUrl: string
): Promise<{ sent: number; errors: number }> {
  const supa = serviceClient();
  const out = { sent: 0, errors: 0 };
  const closers: Party[] = opts.mode === 'cron' ? ['admin', 'client'] : [opts.closer];
  const idleCutoffMs = Date.now() - SESSION_IDLE_MINUTES * 60_000;

  for (const closer of closers) {
    const recipient = other(closer);
    const col = `${recipient}_last_notified_at`;   // stamp on the RECIPIENT's column

    let jobsQ = supa.from('jobs')
      .select('id, client_id, title, status, contractor_legal_name, admin_last_notified_at, client_last_notified_at')
      // Scope: LIVE NEGOTIATIONS ONLY (design pass N8). draft — the client cannot
      // open it; the invite is that transition's notification (open-to-client stamps
      // client_last_notified_at in the same write). signing+ — write-frozen; the
      // Slice-2 signing package is that transition's own communication. cancelled —
      // locked decision 13's deliberate out-of-band silence. complete — inert.
      // agreed stays IN: its window is empty by construction (the flip stamps both
      // columns), and a revert makes it negotiating again — the scope must not lose
      // the session that caused the revert.
      .in('status', ['negotiating', 'agreed']);
    if (opts.mode === 'beacon' && closer === 'client' && opts.clientId) {
      jobsQ = jobsQ.eq('client_id', opts.clientId);  // a client's beacon scans only their jobs
    }
    const { data: jobs, error: jobsErr } = await jobsQ;
    if (jobsErr || !jobs) { out.errors++; continue; }
    // Full-table scan is deliberate: solo-operator scale (tens of jobs), daily/typed cadence.

    for (const job of jobs) {
      try {
        const since = (job as any)[col] as string | null;
        let evQ = supa.from('events')
          .select('id, actor, type, payload, created_at')
          .eq('job_id', job.id).eq('actor', closer)
          .in('type', [...DIGEST_EVENTS])
          .order('created_at', { ascending: true }).order('id', { ascending: true });
        if (since) evQ = evQ.gt('created_at', since);
        const { data: evs, error: evErr } = await evQ;
        if (evErr) { out.errors++; continue; }
        if (!evs || evs.length === 0) continue;    // E9 LAW: no digest-worthy action -> NO email

        const composed = composeDigest(evs);
        // The done line renders only while the declaration still STANDS: the closer's
        // latest agreed postdates the job's last content change (either author's — the
        // GLOBAL read, same clock the agree predicate uses) and the job has not already
        // flipped (the flip's transactional pair told both parties everything).
        let done = false;
        if (composed.done_at && job.status !== 'agreed') {
          const lc = await lastContentChangeAt(supa, job.id);
          done = !lc || Date.parse(composed.done_at) > Date.parse(lc);
        }
        // A window with nothing renderable (possible only when the closer's lone act
        // was a since-staled done-declaration) sends nothing and is NOT stamped — it
        // harmlessly re-composes to nothing on later sweeps. No stamp-without-send
        // path exists; the at-least-once posture stays single-shaped.
        if (composed.changes.length === 0 && !composed.approvals && !done) continue;

        const newest = evs[evs.length - 1].created_at;
        // Cron mode: only sessions presumed DEAD fire (compare as Date — PostgREST
        // timestamps come back "+00:00"-suffixed; string comparison would be wrong).
        if (opts.mode === 'cron' && new Date(newest).getTime() > idleCutoffMs) continue;

        const { data: client } = await supa.from('clients')
          .select('name, email').eq('id', job.client_id).single();
        if (!client) { out.errors++; continue; }
        const to = recipient === 'admin' ? ADMIN_NOTIFY_EMAIL : client.email;

        const msg = changeReviewEmail({
          audience: recipient,
          recipient_name: recipient === 'admin' ? ADMIN_NAME : client.name,
          counterparty_name: closer === 'admin' ? ADMIN_NAME : client.name,
          job_title: job.title,
          portal_url: `${baseUrl}/`,               // SETTLED: the app root — it routes an
                                                   // authenticated viewer to their console or
                                                   // portal; per-job deep links are a later
                                                   // enhancement and no copy promises one.
          changes: composed.changes,
          approvals: composed.approvals,
          done,
          reopened: composed.reopened
        });
        await sendEmail({
          to, subject: msg.subject, html: msg.html, text: msg.text,
          template_key: 'change_review', job_id: job.id, client_id: job.client_id
        });
        // Stamp to the NEWEST COVERED event (send-then-stamp; see the pins above).
        await supa.from('jobs').update({ [col]: newest }).eq('id', job.id);
        out.sent++;
      } catch (e) { console.error('digest failed for job', job.id, e); out.errors++; }
    }
  }
  return out;
}
```

**The `end-session` action (add to `api/auth.ts` — dispatch case + function; Phase 1.1 owns the file, this block is its flagged addition):**
```ts
// Replace Phase 1.1's reserved end-session stub (its dispatcher already carries the
// branch) with the real dispatch:
//   if (action === 'end-session') return endSession(req, res);

// Home (the skeleton's auth action list carries it): the session-close
// beacon. Fired by the frontend on explicit logout AND by the inactivity timer's auto-logout,
// BEFORE signOut() (the call needs the JWT). Either role — which is why it composes
// requireUser + the flag gate inline (neither role helper fits a both-roles action).
async function endSession(req: any, res: any) {
  const user = await requireUser(req);
  if (!user) return res.status(401).json({ error: 'unauthorized' });
  if (user.setupRequired) {
    // The standing gate (everything except me/complete-setup). Harmless here: a
    // setup-incomplete client cannot have authored content events.
    return res.status(403).json({ error: 'setup_required' });
  }
  let clientId: string | undefined;
  if (user.role === 'client') {
    const { data: client } = await serviceClient().from('clients')
      .select('id').eq('auth_user_id', user.userId).single();
    if (!client) return res.status(401).json({ error: 'unauthorized' });
    clientId = client.id;
  }
  const result = await runDigestSweep({ mode: 'beacon', closer: user.role, clientId },
                                      requestBaseUrl(req));
  return res.status(200).json({ ok: true, digests_sent: result.sent });
}
// (adds `import { runDigestSweep } from './_lib/digest.js';` and
//  `import { requestBaseUrl } from './_lib/email.js';` to auth.ts's file head)
```

**The inactivity path — ⚠ FLAGGED PACKET NOTE (orchestrator carries this into `packet/brief.md` §9 / the CD channel; CD designs the timeout UX, CC wires the call in Phase 1.5):**
> Both surfaces need an inactivity auto-logout at `SESSION_IDLE_MINUTES` (starter default 30 — a UX-tunable value, but it must stay **≥** the server constant in `api/_lib/digest.ts`, or the cron could digest a session the UI still considers live). On BOTH explicit logout and timer expiry the frontend fires the beacon **before** clearing auth, as `fetch('/api/auth?_action=end-session', { method: 'POST', keepalive: true, headers: { Authorization: 'Bearer <access_token>' } })` — `keepalive: true` survives the page unload; `navigator.sendBeacon` is NOT usable (it cannot carry the Authorization header). Then `supabase.auth.signOut()` + redirect to login. CD owns the treatment (warning before logout? silent?); the call contract above is pinned.

**The belt-and-braces — `api/health.ts` REWRITTEN (complete file; the cron sweep addition is gated by the existing `CRON_SECRET` check):**
```ts
import { serviceClient } from './_lib/supa.js';
import { runDigestSweep } from './_lib/digest.js';
import { runOnboardingSweep } from './_lib/onboarding.js';
import { requestBaseUrl } from './_lib/email.js';

export default async function handler(req: any, res: any) {
  const auth = req.headers['authorization'];
  if (!process.env.CRON_SECRET || auth !== `Bearer ${process.env.CRON_SECRET}`) {
    return res.status(401).json({ error: 'unauthorized' });   // canonical envelope (machine-called,
                                                              // but the error table is uniform)
  }
  const { error } = await serviceClient().from('events').select('id').limit(1);
  // Session-digest belt-and-braces (Phase 1.4): catches editing sessions that died beaconless
  // (closed laptop, crashed tab). Age-gated inside runDigestSweep — a mid-session 9am cron
  // pass fires nothing for a still-live session; NO changes -> NO email (E9 law).
  let digests = { sent: 0, errors: 0 };
  try { digests = await runDigestSweep({ mode: 'cron' }, requestBaseUrl(req)); } catch (e) {
    console.error('digest sweep failed', e); digests.errors = 1;
  }
  // Client-onboarding cadence (design pass v8.4.2 N11, §1.4.e.2): day-8 reminder to the client,
  // day-12 expiry notice to the admin. Triggers on setup_completed_at IS NULL — a fact we own —
  // NEVER on email opens, which fail in both directions. Rides this SAME daily invocation.
  let onboarding = { reminded: 0, expired_notified: 0, errors: 0 };
  try { onboarding = await runOnboardingSweep(requestBaseUrl(req)); } catch (e) {
    console.error('onboarding sweep failed', e); onboarding.errors = 1;
  }
  // Slice 3 adds here (same daily invocation): fire due date-trigger payment_requests → requested, + reminder dispatch.
  return res.status(error ? 500 : 200).json({ ok: !error, error: error?.message, digests, onboarding });
}
```
✅ **Cron-reality — SETTLED (E9, Sean 2026-07-28): beacon-only during dev.** Vercel crons fire on PRODUCTION only (landmine 8), and production is the frozen `main` keep-alive deploy — so through Slices 1–3 the daily sweep runs nowhere automatically, BY DESIGN: the beacon paths carry the mechanism, the sweep endpoint is **directly testable during dev** (W5 drives `/api/health` by hand against the preview — the CRON gate is just the header), and **at Slice-4 go-live the sweep rides the EXISTING daily keep-alive cron** (the promoted code lands under the cron that already fires — no new infra, no `main` touch during dev).

#### 1.4.e.2 — The client-onboarding cadence sweep (design pass v8.4.2 N11)

The cadence lives in `api/_lib/onboarding.ts`'s `runOnboardingSweep(baseUrl)`, called from `api/health.ts` beside `runDigestSweep` under the same `CRON_SECRET` gate. Its query:

```
select … from clients
 where setup_completed_at is null
   and setup_token_hash is not null
   and (setup_reminder_sent_at is null or setup_expiry_notified_at is null)
```

Two branches per row, against `setup_token_expires_at`:

- **`now() >= expires_at − SETUP_REMINDER_BEFORE_EXPIRY_DAYS (4)` and not yet expired and `setup_reminder_sent_at IS NULL`** → send `client_setup_reminder` to the client (a firmer, shorter re-send that names the deadline), then stamp `setup_reminder_sent_at`. With the 12-day TTL this is day 8 exactly, as locked; expressing it as "four days before the deadline" keeps it sensible if the TTL is ever tuned and removes a second copy of the number 12.
- **`now() >= expires_at` and `setup_expiry_notified_at IS NULL`** → send `client_setup_alert` to `ADMIN_NOTIFY_EMAIL` with `reason: "expired"`, then stamp `setup_expiry_notified_at`. **The token is not nulled at expiry** — it stays as a tombstone so redemption can distinguish `410 auth_link_expired` (better copy: "ask for a new link") from `410 auth_link_invalid`, which means expiry is computed in exactly one place.

**Triggering is on facts we own, never on email opens.** Research §6 is explicit and the failure is bidirectional: Apple Mail Privacy Protection pre-fetches images and reports opens the human never made, and any client with images off reads the message and reports nothing — so "not opened after N days" cannot distinguish *never saw it* from *reads mail with images off*, and an escalation built on that distinction is confidently wrong. `setup_completed_at IS NULL` is a fact in our own database.

**Three no-double-send guarantees, each named:** (1) every step has its own stamp column, checked in the `WHERE` and written after the send — send-then-stamp, at-least-once, the same posture as the digest, because a duplicate reminder is benign and a lost one is not; (2) **re-issue NULLs both stamps** along with the new token (`issueSetupToken` in Phase 1.1 and the N10 branch in §1.2.5 both do this), so a fresh cadence can never inherit a spent stamp and an old cadence can never fire against a new token; (3) `setup_completed_at IS NOT NULL` removes the row from the query entirely, so a client who finishes on day 9 never receives the day-12 notice.

**No client email on day 12.** The client receives nothing when the link expires: a message telling someone that a link they never used has expired is noise, and the operator is the right recipient of a stalled onboarding — re-issuing is one click.

**`api/_lib/onboarding.ts` — the complete file:**

```ts
import { serviceClient } from './supa.js';
import { sendEmail, requestBaseUrl, ADMIN_NOTIFY_EMAIL } from './email.js';
import { SETUP_REMINDER_BEFORE_EXPIRY_DAYS } from './auth-tokens.js';
import { clientSetupReminderEmail } from './emails/client-setup-reminder.js';
import { clientSetupAlertEmail } from './emails/client-setup-alert.js';

// ————————————————————————————————————————————————————————————————————————————
// The 8/12-day client-onboarding cadence (design pass v8.4.2 N11). Called from
// api/health.ts beside runDigestSweep, under the SAME CRON_SECRET gate — no new
// infrastructure, no new cron entry, and at go-live it rides the EXISTING daily
// keep-alive cron.
//
// TRIGGERS ON A FACT WE OWN (setup_completed_at IS NULL), NEVER ON EMAIL OPENS.
// Apple MPP fabricates opens; image-blocking suppresses them. "Not opened after
// N days" cannot distinguish "never saw it" from "reads mail with images off",
// so an escalation built on that distinction is confidently wrong.
//
// Send-then-stamp, at-least-once, matching the digest's posture: a duplicate
// reminder is benign and a lost one is not.
// ————————————————————————————————————————————————————————————————————————————

// Kept in step with §1.0.7's client-setup templates: onboarding has no job, so the
// contractor name is the platform's voice, not a job field (Phase 1.1 tail pin 8).
const CONTRACTOR_NAME = 'Sean August Horvath';

function expiresHuman(iso: string): string {
  return new Date(iso).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
}

export async function runOnboardingSweep(
  baseUrl: string
): Promise<{ reminded: number; expired_notified: number; errors: number }> {
  const out = { reminded: 0, expired_notified: 0, errors: 0 };
  const supa = serviceClient();

  // The WHERE is the whole no-double-send story: a completed client is not in the
  // set at all, and a client whose two stamps are both written is not either.
  const { data: rows, error } = await supa
    .from('clients')
    .select('id, name, email, setup_token_expires_at, setup_reminder_sent_at, setup_expiry_notified_at')
    .is('setup_completed_at', null)
    .not('setup_token_hash', 'is', null)
    .or('setup_reminder_sent_at.is.null,setup_expiry_notified_at.is.null');
  if (error) { console.error('onboarding sweep query failed', error); out.errors = 1; return out; }

  const now = Date.now();
  const reminderWindowMs = SETUP_REMINDER_BEFORE_EXPIRY_DAYS * 86_400_000;

  for (const c of rows ?? []) {
    if (!c.setup_token_expires_at) continue;              // no expiry = no cadence to run
    const expiresAt = Date.parse(c.setup_token_expires_at);
    try {
      // BRANCH 1 — the day-8 reminder. Expressed as "four days before the deadline"
      // so the number 12 lives in exactly one place (auth-tokens.ts).
      if (!c.setup_reminder_sent_at && now < expiresAt && now >= expiresAt - reminderWindowMs) {
        const t = clientSetupReminderEmail({
          client_name: c.name, contractor_name: CONTRACTOR_NAME,
          // The reminder does NOT re-mint: the original link is still live, and
          // minting here would silently invalidate the link already in the inbox.
          setup_url: `${baseUrl}/setup`,
          expires_human: expiresHuman(c.setup_token_expires_at)
        });
        await sendEmail({
          to: c.email, subject: t.subject, html: t.html, text: t.text,
          template_key: 'client_setup_reminder', client_id: c.id
        });
        await supa.from('clients')
          .update({ setup_reminder_sent_at: new Date().toISOString() }).eq('id', c.id);
        out.reminded++;
      }

      // BRANCH 2 — the day-12 admin notice. The CLIENT receives nothing: telling
      // someone a link they never used has expired is noise, and a stalled
      // onboarding is the operator's problem to act on (re-issue is one click).
      if (!c.setup_expiry_notified_at && now >= expiresAt) {
        const t = clientSetupAlertEmail({
          reason: 'expired', client_name: c.name, client_email: c.email,
          detail: null, console_url: `${baseUrl}/`
        });
        await sendEmail({
          to: ADMIN_NOTIFY_EMAIL, subject: t.subject, html: t.html, text: t.text,
          template_key: 'client_setup_alert', client_id: c.id
        });
        await supa.from('clients')
          .update({ setup_expiry_notified_at: new Date().toISOString() }).eq('id', c.id);
        out.expired_notified++;
      }
    } catch (e) {
      // One client's failure must never abort the sweep for the others.
      console.error('onboarding sweep row failed', c.id, e);
      out.errors++;
    }
  }
  return out;
}
```

**⚠️ The reminder's `setup_url` carries NO token, deliberately — and this is the one real cost the hash-only storage design pays.** The sweep cannot mint a fresh token (that would invalidate the link already sitting in the client's inbox, which is the opposite of a reminder's job) and it cannot recover the original (we store only its `sha256` — that is the entire point). So the reminder points at `/setup` bare.

**Consequence, stated as a requirement rather than papered over: the `/setup` page MUST render a tokenless state** (Surface 9, R27). Its content is fixed here so CD is not left to invent it: *"Your setup link is in the email we sent you — open that message and use its button. If you can't find it, reply to this email and Sean will send a new one."* There is no self-service re-issue affordance on that screen, and the reason is structural: self-service re-issue would have to accept an email address from an unauthenticated visitor and mail a live entry link to it, which is a strictly worse version of the surface `request-password-reset` already covers — and a pre-setup client has no password to reset, so that endpoint cannot serve them either. **Re-issue is the admin's one click** (`resend-setup-link`), and the day-12 alert is what tells him to make it.

*(The alternative — re-minting on the reminder and accepting that the day-0 link dies — was considered and rejected: a client who finally opens the first email on day 9 and finds a dead link is a worse outcome than one who follows a reminder to a page telling them where the live link is.)*

✅ **Cron-reality — the E9 parallel, pinned identically to the digest's.** Vercel crons fire on PRODUCTION only (landmine 8) and production is the frozen `main` keep-alive deploy, so through Slices 1–3 the onboarding sweep runs nowhere automatically, **by design**. The endpoint is **directly testable during dev** by driving `/api/health` by hand against the preview with the `CRON_SECRET` bearer, and the day-8 / day-12 thresholds are exercised by **back-dating `setup_token_expires_at`** with a service-key `PATCH` — the same fixture pattern W5 uses for the digest. At go-live the sweep rides the EXISTING daily keep-alive cron: no new infrastructure, no new cron entry, no `main` push during dev.

**Verification (W6 — the cadence, driven by fixture):**
```bash
SUPABASE_URL=$(grep -m1 '^PREVIEW_SUPABASE_URL=' .env.reference | cut -d= -f2-); \
SECRET=$(grep -m1 '^PREVIEW_SUPABASE_SECRET_KEY=' .env.reference | cut -d= -f2-); \
CRON=$(grep -m1 '^PREVIEW_CRON_SECRET=' .env.reference | cut -d= -f2-); \
CID=$(grep -m1 '^SLICE1_TEST_CLIENT_ID=' .gate-scratch 2>/dev/null | cut -d= -f2-); \
[ -n "$SUPABASE_URL" ] && [ -n "$SECRET" ] && [ -n "$CRON" ] && [ -n "$CID" ] || { echo "missing values"; exit 1; }; \
# back-date the expiry into the reminder window (3 days out => inside the 4-day window)
curl -s -X PATCH "$SUPABASE_URL/rest/v1/clients?id=eq.$CID" -H "apikey: $SECRET" -H "Authorization: Bearer $SECRET" \
  -H 'Content-Type: application/json' -H 'Prefer: return=minimal' \
  -d "{\"setup_completed_at\":null,\"setup_reminder_sent_at\":null,\"setup_expiry_notified_at\":null,\"setup_token_expires_at\":\"$(date -u -v+3d +%Y-%m-%dT%H:%M:%SZ)\"}"; \
curl -s 'https://dev.contract.august.style/api/health' -H "Authorization: Bearer $CRON" | jq '.onboarding'; \
curl -s 'https://dev.contract.august.style/api/health' -H "Authorization: Bearer $CRON" | jq '.onboarding'; \
# now push it past the deadline
curl -s -X PATCH "$SUPABASE_URL/rest/v1/clients?id=eq.$CID" -H "apikey: $SECRET" -H "Authorization: Bearer $SECRET" \
  -H 'Content-Type: application/json' -H 'Prefer: return=minimal' \
  -d "{\"setup_token_expires_at\":\"$(date -u -v-1d +%Y-%m-%dT%H:%M:%SZ)\"}"; \
curl -s 'https://dev.contract.august.style/api/health' -H "Authorization: Bearer $CRON" | jq '.onboarding'; \
curl -s "$SUPABASE_URL/rest/v1/email_log?client_id=eq.$CID&select=template_key,created_at&order=created_at.desc" \
  -H "apikey: $SECRET" -H "Authorization: Bearer $SECRET" | jq -r '.[].template_key' | sort | uniq -c
# EXPECT run 1: {"reminded":1,"expired_notified":0,"errors":0}
# EXPECT run 2: {"reminded":0,"expired_notified":0,"errors":0}  ← THE no-double-send guarantee
# EXPECT run 3: {"reminded":0,"expired_notified":1,"errors":0}
# EXPECT the tally: exactly ONE client_setup_reminder and exactly ONE client_setup_alert.
# Then set setup_completed_at back to a timestamp and re-run: all zeros — a completed client
# leaves the query entirely (guarantee 3). Restore the row before moving on.
# NOTE: `date -u -v+3d` is BSD/macOS. On GNU coreutils use `date -u -d '+3 days'`.
```

#### 1.4.f — `vercel.json` (complete REWRITTEN file) + the one-line frontend companion

Pretty-path rewrites are RETIRED (skeleton rewrite-map decision): the seam and CD both address `POST /api/<file>?_action=<name>` directly; the Slice-0 map was a contradictory second addressing scheme. **ONE sanctioned exception (E8, Sean 2026-07-28): the `/api/google/callback` rewrite stays** — the registered Google OAuth redirect URIs (console + `GOOGLE_REDIRECT_URI` in all three scopes) carry that pretty path, and one zero-risk line beats re-registering console URIs whose query-string tolerance is unverified. `cleanUrls`/`trailingSlash` stay (static-page behavior, not API rewrites). The cron block is unchanged.

```json
{
  "cleanUrls": true,
  "trailingSlash": false,
  "rewrites": [
    { "source": "/api/google/callback", "destination": "/api/google?_action=callback" }
  ],
  "crons": [
    { "path": "/api/health", "schedule": "0 9 * * *" }
  ]
}
```

**⚠ REQUIRED EDIT TO SHIPPED CODE — it is a Files-touched row, not a footnote, and it MUST ride the same commit and deploy as the `vercel.json` above.** The shipped `assets/js/auth.js` line 25 calls the pretty path `/api/auth/me`; with the rewrites gone that 404s and **the live login shell stops authenticating**. Landing `vercel.json` without this line is a production-visible break on the dev preview. One line changes to the seam form:
```js
// assets/js/auth.js line 25 — was: const r = await fetch('/api/auth/me', {
    const r = await fetch('/api/auth?_action=me', {
```
(+ update the stale comment mentions on lines 18/28 in passing). This is the ONLY shipped-frontend consumer of any retired path — W7's pre-flight grep re-proves it before the deploy.

**Two MORE shipped-code edits ride this same commit (design pass v8.4.2 R21) — three edits across two files, all one deploy.** The gate claim was renamed, and the view it used to open no longer exists.

```js
// assets/js/auth.js — was: if (me.mustChangePassword) return view('change');
  if (me.setupRequired) return location.assign('/setup');
```

**And the `change-form` DIES in both files.** Remove `index.html`'s `<!-- Forced password change: Slice 1 wires the server side; the Slice 0 admin has no flag. -->` block through its closing `</form>`; remove `auth.js`'s `$('change-form').addEventListener(…)` handler; remove `view()`'s `$('change-form').hidden = name !== 'change';` line. *Rationale, stated so a reviewer does not read it as scope creep:* the form is wired to a claim that no longer exists (`must_change_password`) and to an action this fold deletes (`change-password`), so leaving it is exactly the known-wrong-fact-beside-the-right-one the method forbids — and Phase 1.5 replaces the shell with CD's Surface 9 regardless. **W7's browser assert covers all three for free**: the shell still signing in, with no `change` view reachable, is the proof.

**Companion extraction (same commit):** `assets/js/supabase-client.js` is created (client creation + export only — contents below) and `auth.js` drops its own `createClient` in favour of `import { supabase } from './supabase-client.js'`. Rationale: Phase 1.5's `api-client.js`/`session.js` need `{ supabase }` on every authenticated page, and the shipped `auth.js` neither exports it nor survives import outside the login shell (it binds listeners on shell-only DOM ids and runs `loadSession()` at module top level). W7's browser assert covers the rewire for free — the shell still signing in proves the extracted client works end-to-end.

**`assets/js/supabase-client.js` — NEW, complete file:**

```js
// supabase-client.js — the ONE browser Supabase client: creation + export ONLY.
// No DOM access, no listeners, no side effects. auth.js binds the login shell's
// form listeners at module top level and runs loadSession() on import, so it is
// importable ONLY by pages carrying that markup — while api-client.js and
// session.js need the client on EVERY authenticated page. The client therefore
// lives here and everyone imports it; auth.js becomes a consumer like the rest.
// Values are the Phase-0.2 patch-backs (as-built; publishable — safe in-page).
import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';

const SUPABASE_URL = 'https://pmjynysgocwzeebojoja.supabase.co';
const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_aPaj36-AMFhk0E1KCQWsAQ_kvKvQn2O';

export const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);
```

**`assets/js/auth.js` rewire (same commit as the pretty-path fix)** — replace shipped lines 1–7

```js
import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';

// Patched with real values at the end of Phase 0.2 (they don't exist until the project is created).
const SUPABASE_URL = 'https://pmjynysgocwzeebojoja.supabase.co';
const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_aPaj36-AMFhk0E1KCQWsAQ_kvKvQn2O';

const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);
```

with

```js
// The client lives in supabase-client.js (creation + export only — Slice 1, §1.4.f):
// this module keeps ONLY the login-shell behavior and stays importable only by
// pages that carry the shell markup (it binds listeners + runs loadSession()).
import { supabase } from './supabase-client.js';
```

(everything from `const $ = (id) => …` down is untouched; the line-25 `/api/auth/me` → `?_action=me` fix above applies as already specced.) Pre-flight grep, alongside W7's existing one:

```bash
grep -rn "supabase } from './auth.js'" assets/ && echo "FAIL: a module imports the client from auth.js (shell-only)" || echo "OK: all client imports go through supabase-client.js"
```

Commit (this replaces the plain vercel.json+auth.js wording wherever Phase 1.4 cites it): `feat(web): retire pretty paths — vercel.json rewrite + auth.js seam fix + shared supabase-client.js extraction [v8.4.1 Phase 1.4.f]` (rollback note: the revert restores the rewrite map, the pretty-path call, AND the inlined client together, so login stays consistent at every point).

✅ **Google OAuth redirect URI — SETTLED (E8, Sean 2026-07-28): option (a), the single `/api/google/callback` rewrite** (in the file above). The registered console URIs and `GOOGLE_REDIRECT_URI` stay untouched; the token re-mint recovery path stays live; the query-string-URI console question never needs answering.

#### 1.4.g — `api/google.ts` becomes SELF-CLOSING (closes Slice 0's mint-window exception)

The Slice-0 skeleton called this "the admin-JWT gate" — that mechanism is IMPOSSIBLE here and is not what lands: both actions are **browser navigations** (a 302 out to Google's consent screen; Google's redirect back in) and a navigation cannot carry a Bearer header, while gating `callback` would break the E8 re-mint recovery path W6 asserts. The real gate is the mint window itself: **while `GOOGLE_REFRESH_TOKEN` is set in the serving scope, the window is CLOSED and both actions refuse.** Re-opening it (the E8 recovery path) is an operator act — remove/blank `GOOGLE_REFRESH_TOKEN` in the Vercel scope, redeploy, re-run `/api/google?_action=auth`; the registered redirect URIs keep working through the retained callback rewrite (§1.4.f).

**`api/google.ts` — the complete new file content** (the two action bodies are the shipped Slice-0 code verbatim; only the window check is new — the shipped mint-path error bodies stay as-built, operator-facing):

```ts
// api/google.ts — the one-time OAuth refresh-token mint (Slice 0), now SELF-CLOSING.
// Both actions are browser navigations (no Bearer header possible); the gate is the
// mint window: while GOOGLE_REFRESH_TOKEN is set for this deployment, both refuse
// 410 mint_window_closed. Re-mint = remove the env var, redeploy, re-run auth (E8).
export default async function handler(req: any, res: any) {
  const action = (req.query._action as string) ?? '';
  if (process.env.GOOGLE_REFRESH_TOKEN) {
    return res.status(410).json({
      error: 'mint_window_closed',
      message: 'GOOGLE_REFRESH_TOKEN is already provisioned for this deployment. To re-mint: remove it from the Vercel scope, redeploy, then open /api/google?_action=auth.'
    });
  }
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

Commit: `git add api/google.ts && git commit -m "feat(google): self-closing mint window — 410 mint_window_closed while GOOGLE_REFRESH_TOKEN is set; no JWT gate (browser navigations), E8 re-mint path preserved [v8.4.1 Phase 1.4.g]"`

**Doc impact — already applied at planning time:** `CONTRACT_PAYMENTS.md`'s gate-exception parenthetical (§ "every endpoint is gated") now describes the self-closing window; no execution-time doc edit is owed here.

#### 1.4.h — `api/webhook.ts` (the Resend bounce webhook — NEW, design pass v8.4.2 N12)

**Which events: `email.bounced`, and only that.** It is the only HIGH-trust signal that changes what the operator should *do*: `email.sent` is already in our own `email_log`, `email.delivered` is confirmation with no decision attached, and **`email.opened` is decoration that must never be a trigger** (Apple MPP fabricates opens; image-blocking suppresses them — research memo §6). `email.complained` is the obvious future addition and is named in § Later, not built.

**Where it lives: `api/webhook.ts`, ONE action `resend`** (`POST /api/webhook?_action=resend`), authored here and joined by Slice 3's `stripe` action in the same file. The Vercel function count after Slice 1 is **6 of 12** (`auth`, `jobs`, `email`, `health`, `google`, `webhook`). ⚠️ Because the file multiplexes by `?_action=`, **both webhook registration URLs carry the suffix** — Slice 3's Stripe endpoint registers as `…/api/webhook?_action=stripe`, never the bare path.

**The file uses Vercel's Web-standard `fetch` export** — not the project's `(req, res)` convention. This is a deliberate, documented, per-file deviation with one justification: signature verification requires a **byte-exact raw body**; Vercel's Node helpers populate `request.body` through a getter with no per-file opt-out; and the only documented opt-out (`NODEJS_HELPERS=0`) is a **project-wide environment variable** that would strip `req.body`/`req.query` from all five other handlers. The Web-standard signature gives the raw body and `request.headers.get(…)` with no configuration, no dependency, and no blast radius. The two styles coexist per-file in `/api` — verified against Vercel's Node.js runtime docs 2026-07-29. Slice 3's Stripe webhook inherits the same shape for the same reason, recorded here so Slice 3 does not rediscover it. **The canonical error envelope is unchanged; only its emitter is** (`Response.json({ error }, { status })`).

**Signature verification is manual HMAC**, honouring the zero-new-dependencies rule, per Svix's documented scheme: signed content = `` `${svix-id}.${svix-timestamp}.${rawBody}` ``; the secret has its `whsec_` prefix stripped and is base64-decoded to bytes; HMAC-SHA256 over the signed content, base64-encoded; the `svix-signature` header is space-delimited `v1,<sig>` entries, each compared with `timingSafeEqual` after stripping the `v1,` prefix; a `svix-timestamp` more than **five minutes** from now is rejected. Failure → `401 unauthorized` (the canonical code, matching every other machine-called gate).

**Idempotency is a database constraint, not a check-then-act.** `email_log.svix_id` + its partial unique index (§1.2.0) carry it: the handler INSERTs its row and treats a `23505` on that index as "already processed" → `200 { ok: true, duplicate: true }`. Redelivery is normal rather than exceptional, and an idempotency key that no constraint enforces is a race wearing a guarantee's clothes. **Proven against a real Postgres** — `.gate-scratch-b2/localdb/probe_R15_onboarding.sql` R15-5/R15-6.

**What the admin sees.** The handler joins the payload's `data.email_id` to `email_log.message_id` (the id Resend's send API returned, which we already store) to recover `client_id`, stamps `clients.email_bounce_at = now()`, and fires `client_setup_alert` with `reason: 'bounced'`. The console renders a loud **Bounced** state with the address and the reason — read from the `email_log` row the handler just wrote, which is why the reason needs no column of its own. **This is the path that catches the operator's typo in seconds rather than after twelve days of silence.**

```ts
// api/webhook.ts — Slice 1: the Resend email.bounced webhook. Slice 3 adds `stripe`.
// WEB-STANDARD fetch export, NOT the (req,res) convention: signature verification
// needs a byte-exact RAW body, Vercel's Node helpers populate request.body through
// a getter with no per-file opt-out, and the only documented opt-out
// (NODEJS_HELPERS=0) is a PROJECT-WIDE env var that would strip req.body/req.query
// from all five other handlers. Verified against Vercel's Node.js runtime docs
// 2026-07-29. Machine-called: no JWT — the svix signature is the entire gate.
import { createHmac, timingSafeEqual } from 'node:crypto';
import { serviceClient } from './_lib/supa.js';
import { sendEmail, ADMIN_NOTIFY_EMAIL } from './_lib/email.js';
import { clientSetupAlertEmail } from './_lib/emails/client-setup-alert.js';

const TOLERANCE_SECONDS = 300;   // Svix's own default replay window

function verify(raw: string, id: string, ts: string, sigHeader: string, secret: string): boolean {
  const age = Math.abs(Math.floor(Date.now() / 1000) - Number(ts));
  if (!Number.isFinite(age) || age > TOLERANCE_SECONDS) return false;
  const key = Buffer.from(secret.replace(/^whsec_/, ''), 'base64');
  const expected = createHmac('sha256', key).update(`${id}.${ts}.${raw}`).digest();
  for (const part of sigHeader.split(' ')) {
    const [v, sig] = part.split(',');
    if (v !== 'v1' || !sig) continue;
    const got = Buffer.from(sig, 'base64');
    if (got.length === expected.length && timingSafeEqual(got, expected)) return true;
  }
  return false;
}

export default {
  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    if (url.searchParams.get('_action') !== 'resend') {
      return Response.json({ error: 'invalid_input', message: 'unknown action' }, { status: 400 });
    }
    const raw = await request.text();                        // RAW — never JSON.stringify(parsed)
    const id = request.headers.get('svix-id') ?? '';
    const ts = request.headers.get('svix-timestamp') ?? '';
    const sig = request.headers.get('svix-signature') ?? '';
    const secret = process.env.RESEND_WEBHOOK_SECRET;
    if (!secret || !id || !ts || !sig || !verify(raw, id, ts, sig, secret)) {
      return Response.json({ error: 'unauthorized' }, { status: 401 });   // canonical envelope
    }
    let body: any;
    try { body = JSON.parse(raw); } catch {
      return Response.json({ error: 'invalid_input', message: 'malformed body' }, { status: 400 });
    }
    if (body?.type !== 'email.bounced') return Response.json({ ok: true, ignored: body?.type ?? null });

    const supa = serviceClient();
    const emailId = body?.data?.email_id ?? null;
    const to = Array.isArray(body?.data?.to) ? body.data.to[0] : (body?.data?.to ?? '');
    // Recover the client via the id Resend returned at send time (email_log.message_id).
    let client_id: string | null = null; let job_id: string | null = null;
    if (emailId) {
      const { data } = await supa.from('email_log')
        .select('client_id, job_id').eq('message_id', emailId).maybeSingle();
      client_id = data?.client_id ?? null; job_id = data?.job_id ?? null;
    }
    // Idempotency is the DATABASE's job: 23505 on email_log_svix_id_key == already processed.
    const { error: insErr } = await supa.from('email_log').insert({
      job_id, client_id, direction: 'in',
      from_addr: body?.data?.from ?? '', to_addr: to,
      subject: body?.data?.subject ?? null,
      message_id: emailId, status: 'bounced', svix_id: id, payload: body
    });
    if (insErr?.code === '23505') return Response.json({ ok: true, duplicate: true });
    if (insErr) return Response.json({ error: 'internal' }, { status: 500 });

    if (client_id) {
      await supa.from('clients').update({ email_bounce_at: new Date().toISOString() }).eq('id', client_id);
      const { data: c } = await supa.from('clients').select('id, name, email').eq('id', client_id).maybeSingle();
      if (c) {
        const b = body?.data?.bounce ?? {};
        const reason = [b.type, b.subType, b.message].filter(Boolean).join(' · ') || null;
        const t = clientSetupAlertEmail({
          reason: 'bounced', client_name: c.name, client_email: c.email,
          detail: reason, console_url: `https://${url.host}/`
        });
        await sendEmail({
          to: ADMIN_NOTIFY_EMAIL, subject: t.subject, html: t.html, text: t.text,
          template_key: 'client_setup_alert', client_id
        });
      }
    }
    return Response.json({ ok: true, client_id });
  }
};
```

**Files-touched row:** `api/webhook.ts` | NEW | `feat(slice1): webhook.ts — Resend email.bounced receiver, manual svix HMAC, svix-id idempotency via unique index [phase 1.4.h]`

**✅ SETUP item — ALREADY DONE (Sean, 2026-07-29, ahead of the gate).** The Resend endpoint is registered at `https://dev.contract.august.style/api/webhook?_action=resend`, subscribed to **`email.bounced` only**, and `RESEND_WEBHOOK_SECRET` is seeded to **all three Vercel scopes** (encrypted) and recorded in `.env.reference` as `PREVIEW_`/`DEV_`/`PROD_RESEND_WEBHOOK_SECRET`. The builder does NOT re-register it. The suffix is not optional: a bare `/api/webhook` registration is answered by the `400 unknown action` branch.

⚠️ **EXACTLY ONE Resend endpoint may be ENABLED at a time, and the go-live step is a SWAP, not an addition.** Resend has **no test/live mode split** — one account, one event stream — and **preview and production share ONE Supabase project** (`PREVIEW_SUPABASE_URL` == `PROD_SUPABASE_URL` in `.env.reference`). So two enabled endpoints means one bounce arriving twice at the same rows: two `email_log` inserts attempted and two `client_setup_alert` sends. This is NOT the Stripe situation, where two endpoints are correct precisely because test and live are separate worlds with separate data. **Discovered live during registration (2026-07-29):** a production endpoint was created alongside the dev one and then **disabled** — disabled rather than deleted deliberately, because Resend re-mints the signing secret on re-create, so disabling makes go-live a toggle instead of a re-registration. `PROD_RESEND_WEBHOOK_SECRET` currently mirrors the dev secret, because `.env.reference` records what is LIVE and the production endpoint is not.

**THE GO-LIVE STEP, stated so nobody has to invent it:** enable the production Resend endpoint (`https://contract.august.style/api/webhook?_action=resend`, `email.bounced` only), **disable the `dev.` one in the same sitting**, reveal the production endpoint's signing secret (Resend shows it any time, unlike Stripe which returns it only on create), and overwrite BOTH `PROD_RESEND_WEBHOOK_SECRET` in `.env.reference` and the Vercel `production` scope. Never leave both enabled, not even briefly.

**Verification (W7 — the webhook, signed by hand):**
```bash
SECRET=$(grep -m1 '^PREVIEW_RESEND_WEBHOOK_SECRET=' .env.reference | cut -d= -f2-); \
[ -n "$SECRET" ] || { echo "PREVIEW_RESEND_WEBHOOK_SECRET missing — SETUP item not done"; exit 1; }; \
URL='https://dev.contract.august.style/api/webhook?_action=resend'; \
SVIX_ID="msg_probe_$(date +%s)"; TS=$(date +%s); \
BODY='{"type":"email.bounced","data":{"email_id":"00000000-0000-0000-0000-000000000000","from":"sean@contract.august.style","to":["nobody@invalid.test"],"subject":"probe","bounce":{"type":"Permanent","subType":"General","message":"probe bounce"}}}'; \
SIG=$(printf '%s.%s.%s' "$SVIX_ID" "$TS" "$BODY" \
  | openssl dgst -sha256 -mac HMAC -macopt "hexkey:$(printf '%s' "${SECRET#whsec_}" | base64 -d | xxd -p -c 256)" -binary | base64); \
post() { curl -s -X POST "$URL" -H 'Content-Type: application/json' \
  -H "svix-id: $1" -H "svix-timestamp: $2" -H "svix-signature: v1,$3" -d "$4" -w ' HTTP:%{http_code}\n'; }; \
post "$SVIX_ID" "$TS" "$SIG" "$BODY"; \
post "$SVIX_ID" "$TS" "$SIG" "$BODY"; \
post "$SVIX_ID" "$TS" "$SIG" '{"type":"email.bounced","data":{"tampered":true}}'; \
post "msg_probe_unsigned" "$TS" "AAAA" "$BODY"
# EXPECT 1: {"ok":true,"client_id":null} HTTP:200   (no email_log row matches the fake email_id —
#           null client_id is correct, and the row is still logged for the audit trail)
# EXPECT 2: {"ok":true,"duplicate":true} HTTP:200   (SAME svix-id — the unique index answered,
#           not a check-then-act; this is the redelivery path Resend actually exercises)
# EXPECT 3: {"error":"unauthorized"} HTTP:401       (body tampered -> the signature no longer matches)
# EXPECT 4: {"error":"unauthorized"} HTTP:401       (garbage signature)
# ALSO: replay EXPECT-1's exact body with a svix-timestamp 10 minutes old -> 401 (the 5-minute window).
# ALSO: GET/POST the BARE path with no ?_action= -> {"error":"invalid_input"} HTTP:400 — this is the
#   check that catches a bare-path registration before it silently swallows every bounce.
# The end-to-end proof is the ONE inbox-proof sitting: create a client at an address that hard-bounces
# (e.g. a nonexistent mailbox on a domain you control), then confirm the client_setup_alert arrives.
```

#### Verification (Phase 1.4 — on `https://dev.contract.august.style`; landmine-25 discipline; run AFTER Phases 1.0–1.3 are deployed)

**W1 — deploy + binding verify.** `wrangler deploy` output names `contract-email-inbound`; `wrangler deployments list --config cloudflare/wrangler.toml` shows the new deployment (⚠ needs-verify: current subcommand name); the rules read-back (1.4.d) shows `actions[0].type == "worker"`; the BEFORE/AFTER `dig` outputs are byte-identical; and the `.vercelignore` line holds on the deployed preview — `curl -s -o /dev/null -w '%{http_code}' https://dev.contract.august.style/cloudflare/wrangler.toml` → **404** (a 200 means the Worker source + the forwarding address are being served publicly; landmine 24).

**W2 — inbound API direct (synthetic POST — isolates the API from the Worker).** Negatives first, then the association positive (the V2 client `sean+s1p13@august.style` exists from Phase 1.3's run — any seeded client works), then the unmatched-sender null:
```bash
SECRET=$(grep -m1 '^PREVIEW_EMAIL_INBOUND_SECRET=' .env.reference | cut -d= -f2-); \
B="https://dev.contract.august.style/api/email?_action=inbound"; H="Content-Type: application/json"; \
[ "$(curl -s -o /dev/null -w '%{http_code}' -X POST "$B" -H "$H" -d '{"from":"a@b.c","to":"d@e.f"}')" = "401" ] \
&& [ "$(curl -s -o /dev/null -w '%{http_code}' -X POST "$B" -H "$H" -H "x-inbound-secret: wrong" \
     -d '{"from":"a@b.c","to":"d@e.f"}')" = "401" ] \
&& curl -s -X POST "$B" -H "$H" -H "x-inbound-secret: $SECRET" \
     -d '{"from":"SEAN+S1P13@august.style","to":"sean@contract.august.style","subject":"assoc test","message_id":"<w2a@test>","raw_size":1}' \
     | jq -e '.ok == true and .client_id != null' \
&& curl -s -X POST "$B" -H "$H" -H "x-inbound-secret: $SECRET" \
     -d '{"from":"stranger@nowhere.example","to":"sean@contract.august.style","subject":"no assoc","message_id":"<w2b@test>","raw_size":1}' \
     | jq -e '.ok == true and .client_id == null' \
&& echo "W2 PASS"
```
(The first positive deliberately UPPERCASES the local part — proving the case-insensitive match.)

**W3 — real inbound end-to-end (the Worker path).** Sean (or the run, via Gmail) sends a real message to `sean@contract.august.style`. Assert BOTH halves: it arrives in the Gmail inbox (forward intact — delivery unchanged), AND:
```bash
SUPABASE_URL=$(grep -m1 '^PREVIEW_SUPABASE_URL=' .env.reference | cut -d= -f2-); \
SK=$(grep -m1 '^PREVIEW_SUPABASE_SECRET_KEY=' .env.reference | cut -d= -f2-); \
curl -s "$SUPABASE_URL/rest/v1/email_log?direction=eq.in&order=id.desc&limit=1" \
  -H "apikey: $SK" -H "Authorization: Bearer $SK" \
  | jq -e '.[0].to_addr == "sean@contract.august.style" and .[0].status == "received"
      and .[0].payload.message_id != null'
```
(Sender = the Gmail account → `client_id` null expected; the association positive was W2's. Allow ~a minute for delivery.)

**W4 — digest single-send + the never-one-per-edit negative.** Uses a fresh disposable client+job (same V1/V2 idiom as Phase 1.3, client email `sean+s1p14@august.style` — a real deliverable inbox via apex forwarding, so the inbox proof is real). Admin makes THREE `update-fields` edits, then asserts ZERO digests before the beacon, exactly ONE after, ZERO on an idle repeat, and a SECOND session → a second digest:
```bash
SUPABASE_URL=$(grep -m1 '^PREVIEW_SUPABASE_URL=' .env.reference | cut -d= -f2-); \
SK=$(grep -m1 '^PREVIEW_SUPABASE_SECRET_KEY=' .env.reference | cut -d= -f2-); \
JWT=$(grep -m1 '^VERIFY_JWT=' .gate-scratch 2>/dev/null | cut -d= -f2-); \
JOB=$(grep -m1 '^VERIFY_JOB14=' .gate-scratch 2>/dev/null | cut -d= -f2-); \
B="https://dev.contract.august.style"; H="Content-Type: application/json"; A="Authorization: Bearer $JWT"; \
for i in 1 2 3; do curl -s -X POST "$B/api/jobs?_action=update-fields" -H "$A" -H "$H" \
  -d "{\"job_id\":\"$JOB\",\"fields\":[{\"field_key\":\"project_scope\",\"value\":\"edit $i\"}]}" -o /dev/null; done; \
C0=$(curl -s "$SUPABASE_URL/rest/v1/email_log?job_id=eq.$JOB&template_key=eq.change_review&select=id" \
  -H "apikey: $SK" -H "Authorization: Bearer $SK" | jq 'length'); \
[ "$C0" = "0" ] || { echo "W4 FAIL — a digest fired per-edit"; exit 1; }; \
curl -s -X POST "$B/api/auth?_action=end-session" -H "$A" | jq -e '.ok == true and .digests_sent >= 1' \
  || { echo "W4 FAIL (beacon)"; exit 1; }; \
C1=$(curl -s "$SUPABASE_URL/rest/v1/email_log?job_id=eq.$JOB&template_key=eq.change_review&select=id" \
  -H "apikey: $SK" -H "Authorization: Bearer $SK" | jq 'length'); \
[ "$C1" = "1" ] || { echo "W4 FAIL — expected exactly ONE digest, got $C1"; exit 1; }; \
curl -s -X POST "$B/api/auth?_action=end-session" -H "$A" | jq -e '.digests_sent == 0' \
  || { echo "W4 FAIL — idle re-beacon re-sent"; exit 1; }; \
curl -s -X POST "$B/api/jobs?_action=update-fields" -H "$A" -H "$H" \
  -d "{\"job_id\":\"$JOB\",\"fields\":[{\"field_key\":\"project_scope\",\"value\":\"session two\"}]}" -o /dev/null; \
curl -s -X POST "$B/api/auth?_action=end-session" -H "$A" -o /dev/null; \
C2=$(curl -s "$SUPABASE_URL/rest/v1/email_log?job_id=eq.$JOB&template_key=eq.change_review&select=id" \
  -H "apikey: $SK" -H "Authorization: Bearer $SK" | jq 'length'); \
[ "$C2" = "2" ] && echo "W4 PASS (also eyeball: ONE digest email in the sean+s1p14 inbox per session, listing all 3 changes; BCC to sean@august.style present)"
```
(Setup for W4, run first with the V1/V2 idiom: create-client `sean+s1p14@august.style` → create-job → open-to-client → record `VERIFY_JOB14` via UPSERT. `project_scope` must be an admin-writable stored key per the Phase 1.0 catalog — substitute any stored-class key if it differs at fold.)

**W5 — the cron path (beaconless death).** Make one edit, do NOT beacon, age the event past the idle gate by DB-poke, then drive the cron by hand (works on the preview — the CRON gate is just the header).

**Run this on its own disposable job, NOT on `VERIFY_JOB14`.** W4 ends by beaconing that job, which stamps its `client_last_notified_at` to roughly now. The sweep selects unnotified changes with `created_at > <that stamp>`, so an event aged to `now-40m` is *older* than the stamp, matches nothing, and W5 fails — unless it happens to run more than forty minutes after W4. A step that passes or fails on wall-clock distance from the previous step is not a verification; it is a coin flip that reads as a product bug the first time it lands. A fresh job has both notify columns null, so the age gate is the only thing being tested and step order is the only ordering that matters.

```bash
SUPABASE_URL=$(grep -m1 '^PREVIEW_SUPABASE_URL=' .env.reference | cut -d= -f2-); \
SK=$(grep -m1 '^PREVIEW_SUPABASE_SECRET_KEY=' .env.reference | cut -d= -f2-); \
JWT=$(grep -m1 '^VERIFY_JWT=' .gate-scratch 2>/dev/null | cut -d= -f2-); \
CUS=$(grep -m1 '^VERIFY_CUS=' .gate-scratch 2>/dev/null | cut -d= -f2-); \
CRON=$(grep -m1 '^PREVIEW_CRON_SECRET=' .env.reference | cut -d= -f2-); \
B="https://dev.contract.august.style"; H="Content-Type: application/json"; A="Authorization: Bearer $JWT"; \
[ -n "$JWT" ] && [ -n "$CUS" ] && [ -n "$CRON" ] || { echo "W5 FAIL: missing JWT/CUS/CRON"; exit 1; }; \
SJOB=$(curl -s -X POST "$B/api/jobs?_action=create" -H "$A" -H "$H" \
  -d "{\"client_id\":\"$CUS\",\"title\":\"W5 beaconless sweep probe\"}" | jq -r '.job.id'); \
[ -n "$SJOB" ] && [ "$SJOB" != null ] || { echo "W5 FAIL: no job minted"; exit 1; }; \
printf 'VERIFY_JOB_W5=%s\n' "$SJOB" >> .gate-scratch; \
curl -s -X POST "$B/api/jobs?_action=open-to-client" -H "$A" -H "$H" -d "{\"job_id\":\"$SJOB\"}" -o /dev/null; \
curl -s -X POST "$B/api/jobs?_action=update-fields" -H "$A" -H "$H" \
  -d "{\"job_id\":\"$SJOB\",\"fields\":[{\"field_key\":\"project_scope\",\"value\":\"beaconless edit\"}]}" -o /dev/null; \
EV=$(curl -s "$SUPABASE_URL/rest/v1/events?job_id=eq.$SJOB&type=eq.field_changed&order=created_at.desc&limit=1&select=id" \
  -H "apikey: $SK" -H "Authorization: Bearer $SK" | jq -r '.[0].id'); \
[ -n "$EV" ] && [ "$EV" != null ] || { echo "W5 FAIL: no event to age"; exit 1; }; \
curl -s -X PATCH "$SUPABASE_URL/rest/v1/events?id=eq.$EV" -H "apikey: $SK" \
  -H "Authorization: Bearer $SK" -H "$H" \
  -d "{\"created_at\":\"$(date -u -v-40M '+%Y-%m-%dT%H:%M:%SZ')\"}" -o /dev/null; \
curl -s "$B/api/health" -H "Authorization: Bearer $CRON" | jq -e '.ok == true' >/dev/null \
  || { echo "W5 FAIL: sweep did not return ok"; exit 1; }; \
N1=$(curl -s "$SUPABASE_URL/rest/v1/email_log?job_id=eq.$SJOB&template_key=eq.change_review&select=id" \
  -H "apikey: $SK" -H "Authorization: Bearer $SK" | jq 'length'); \
[ "$N1" = "1" ] || { echo "W5 FAIL: expected ONE swept digest for the aged beaconless session, got $N1"; exit 1; }; \
curl -s "$B/api/health" -H "Authorization: Bearer $CRON" -o /dev/null; \
N2=$(curl -s "$SUPABASE_URL/rest/v1/email_log?job_id=eq.$SJOB&template_key=eq.change_review&select=id" \
  -H "apikey: $SK" -H "Authorization: Bearer $SK" | jq 'length'); \
[ "$N2" = "1" ] || { echo "W5 FAIL: a second sweep re-sent — the stamp did not advance (got $N2)"; exit 1; }; \
curl -s -X POST "$B/api/jobs?_action=cancel" -H "$A" -H "$H" -d "{\"job_id\":\"$SJOB\"}" -o /dev/null; \
echo "W5 PASS (one swept digest; second sweep silent — stamp advanced)"
```
(`date -u -v-40M` is the macOS form — this runs on Sean's machine like every other verification; 40 minutes clears `SESSION_IDLE_MINUTES = 30` with margin. The count is scoped to `job_id`, so other jobs in the shared preview database cannot make it pass or fail. The probe job is cancelled in-step and its id recorded to `.gate-scratch`.)

**W6 — rewrite retirement (+ the one E8 survivor).** `curl -s -o /dev/null -w '%{http_code}' https://dev.contract.august.style/api/auth/me` → **404** (pretty path gone); the same GET as `POST /api/auth?_action=me` with the V1 JWT → 200; `curl -s -w '\n%{http_code}\n' https://dev.contract.august.style/api/google/callback` → **410** with body `{"error":"mint_window_closed",…}` (the E8 rewrite resolves and the handler's own self-closing window answers, not the router — the preview scope carries `GOOGLE_REFRESH_TOKEN`, so the window is closed there by construction; the same GET on `?_action=auth` also answers 410, never a 302 to Google).

**W7 — THE SHIPPED LOGIN SHELL STILL AUTHENTICATES (the `assets/js/auth.js` companion edit, proved live).** This is the one Slice-1 change that can break already-working production-grade code, so it gets its own gate rather than a clause. After the `vercel.json` + `auth.js` commit deploys, open `https://dev.contract.august.style/` in a real browser, sign in as the admin, and assert all three: (a) the sign-in completes and the shell renders its authenticated state; (b) the Network tab shows the shell's identity call going to **`/api/auth?_action=me` returning 200** — and **no request to `/api/auth/me`**; (c) the console carries no fetch/404 error from the shell. A 404 on `/api/auth/me` in that log means the `auth.js` line did NOT ride the deploy — STOP, land it, redeploy, re-run. The pre-flight grep, cheap and run first:
```bash
grep -rn "/api/auth/me" assets/ index.html && echo "FAIL: a retired pretty path is still called by shipped frontend code" || echo "OK: no shipped caller of the retired pretty path"
```

#### Rollback (Phase 1.4)

- **Routing (the one non-git piece)** — restore Slice-0's plain-forward rule by PUT-ing the SAME rule id back to its Phase 0.5 shape (or POST it fresh if Fallback A deleted it):
```bash
ZONE=$(grep -m1 '^CLOUDFLARE_ZONE_ID=' .env.reference | cut -d= -f2-); \
RULE=$(curl -s -H "Authorization: Bearer $CLOUDFLARE_API_TOKEN" \
  "https://api.cloudflare.com/client/v4/zones/$ZONE/email/routing/rules" \
  | jq -r '.result[] | select(.matchers[0].value == "sean@contract.august.style") | (.tag // .id)' \
  | head -n1); \
[ -n "$RULE" ] && [ "$RULE" != null ] || { echo "rule lookup failed — dashboard fallback"; exit 1; }; \
curl -s -X PUT -H "Authorization: Bearer $CLOUDFLARE_API_TOKEN" -H "Content-Type: application/json" \
  "https://api.cloudflare.com/client/v4/zones/$ZONE/email/routing/rules/$RULE" \
  -d '{"name":"slice0 plain forward","enabled":true,"matchers":[{"type":"literal","field":"to","value":"sean@contract.august.style"}],"actions":[{"type":"forward","value":["sean@august.style"]}]}' \
  | jq '{success, actions: .result.actions}'
```
  Delivery to Gmail is unbroken in EITHER direction of this swap (the Worker forwards too) — mail is never at risk during rollback.
- **Worker**: `wrangler delete --config cloudflare/wrangler.toml` (optional — an unbound Worker is inert and free; leaving it deployed is harmless).
- **Code**: `git revert` the Phase-1.4 commits (`api/email.ts`, `api/_lib/digest.ts`, `api/health.ts`, `api/google.ts` (§1.4.g), the `auth.ts` end-session block, `vercel.json` + the `auth.js` companion edits + `supabase-client.js` — the revert restores the rewrite map, the pretty-path call, AND the inlined client together, so login stays consistent at every point).
- **Data**: `email_log` rows + `last_notified_at` stamps are history — leave them (append-only posture); the tracking COLUMNS are Phase 1.2's migration, untouched by this rollback.
---

### Phase 1.5 — the CD integration lap (gated on CD's `out/` returning — never on the A/B/C/D gate)

**Precondition**: CD's handback has arrived (the `out/` tree + `INTEGRATION.md` + `README.md`, and for a mid-build lap `CHANGELOG_GAPS.md` + `OPEN_QUESTIONS.md`). Phases 1.0–1.4 are built and per-phase-verified (the swap in 1.5.2 wires real fetches against the live preview API — it cannot be verified earlier). The tokens absorption (1.5.3) and the Places wiring (1.5.4) have no backend dependency and may run as soon as CD's values / Sean's key exist. **Nothing in this phase blocks the backend gate run (§A/§B of the testing addendum); §C of the testing addendum runs AFTER this phase completes.**

#### 1.5.1 — Handback intake protocol (the exact checklist; nothing ports before it completes)

**Staging rule**: CD's files land in a repo-root `handback/` directory (gitignored — add `handback/` to `.gitignore` in this phase's first commit), NEVER directly into the live tree. The audit runs over `handback/`; files reach `assets/**` / page roots only by the explicit per-file port step at the end. A file that skips staging skips the trap hunt — that is the failure mode this rule exists to close.

**Step 1 — file-by-file tag audit.** Build a written inventory table in the integration commit message (or a `handback/AUDIT.md`, also gitignored): one row per file — `path · tag (PORTABLE/SEAM/SANDBOX-ONLY) · disposition`. Rules:
- [ ] Every file carries exactly one tag (from CD's own marking per the packet's §1). **An untagged file is a STOP** — it goes back through Sean to CD for tagging; never infer the tag from the filename.
- [ ] **SANDBOX-ONLY** (the fake-backend shim, commented `<script>` loader lines, `SANDBOX_NOTES.md`): never ported. Disposition = `DROP`.
- [ ] **SEAM** (`data.js`): never copied wholesale. Diffed field-by-field against `packet/data.js` (the version CD received): (a) any RENAMED field = a silent integration break — STOP, reconcile with CD before anything ports; (b) any ADDED field/helper = a candidate reverse gap (Step 3) AND, if accepted, ported into the real seam adapter (1.5.2); (c) the mock rows themselves are never ported.
- [ ] **PORTABLE** (`*.html`, `*-app.js`, `portal.js`/`portal.css`, CD's `tokens.css`): each goes through the Step-2 trap hunt line-by-line BEFORE its port row is marked safe. PORTABLE means "won't mechanically break the build" — it does NOT mean back-end-neutral (COLLAB § the "safe to copy" trap).
- [ ] The inventory is complete when every file in `out/` has a row and no row says TBD.

**Step 2 — the line-by-line trap hunt** (over every PORTABLE + SEAM file — the hunt for backend work the front end silently created). Read every changed line; for each file, check each of these classes and record findings:
- [ ] **New fields**: any bound name not in `packet/data-flow.md` entities or the 28-key catalog — a binding to a column that doesn't exist (e.g. a `nickname`, a `notes`, a per-row `updated_reason`). Includes new keys inside `address`, new event `type` strings, new `payments[]` columns.
- [ ] **Implied states**: a UI state with no API source. Purely-client states are fine (`loading`, `saving`, form validation); a state that implies persisted data is not (`archived`, `starred`, a "last seen" indicator, an unread-count badge, a per-field comment thread). Each is either faked (STOP — it will lie in production) or a reverse gap.
- [ ] **Implied triggers/endpoints**: an affordance whose verb has no action in the seam — a "remind them" button, a "save draft" distinct from `update-fields`, an undo. (The client jobs LIST is no longer a gap — `jobs?_action=list` is pinned, §1.2.3b.) **A "resend invite" affordance is a REVERSE GAP TO RECORD, not a trigger to wire:** the action is deliberately absent in Slice 1 (Phase 1.2's tail pin 2), so if one appears in CD's build it goes into `REVERSE_GAPS.md` for disposal — never quietly implemented. Any `fetch`/URL literal in CD code that isn't `POST /api/<file>?_action=<name>` per the seam.
- [ ] **Persistence assumptions**: `localStorage`/`sessionStorage` writes that stand in for server state (a draft buffer, a dismissed-flag memory, a sort order the user sets); any ordering/grouping the UI maintains that the DB doesn't (PAYMENT `position` is server-assigned creation order — a payment-row drag-reorder is a REJECT-shaped gap; SECTION drag-reorder is SUPPORTED, but only through `update-section`'s `after_key`/`parent_key` intent params — client-side position math is the trap); anything cached across sessions that must survive a different device.
- [ ] **Computed-vs-stored violations**: a hardcoded or persisted value that the seam computes — money, `schedule_summary`, viewer-relative state, agreement status (brief §8). Also any client-side recomputation that DIVERGES from the mock's formulas.
- [ ] **String-contract bindings**: error codes bound in UI copy that aren't in the skeleton's canonical table; `template_key` strings invented — the pinned set is now **nine**: `invite` · `change_review` · `contract_agreed` · `contract_agreed_client` · `client_setup` · `client_setup_reminder` · `setup_complete` · `password_reset` · `client_setup_alert`; the gate error string is **`setup_required`**, NEVER `password_change_required`; status names outside the eight `jobs.status` values.
- [ ] **Token discipline**: hardcoded colors/sizes/fonts below the `:root` layer (packet §2 mandate); a second `:root` block; renamed token variables.
- [ ] **External requests**: CDN scripts, font imports, analytics, image URLs — each is a named posture decision, not an auto-port (the shipped shell's only external is the supabase-js CDN import; Google's Places loader is added deliberately in 1.5.4).
- [ ] **Accessibility floor presence**: a real `prefers-reduced-motion` fallback, full keyboard reach, visible focus (packet §2) — absence is a GAPS.md item back to CD, not something CC patches silently.
- [ ] **Section-editor assumptions**: the stored form is SETTLED (markdown-subset bodies; STRUCTURE lives in the `parent_key` rows — 2-tier tree, computed numbering, intent-param moves) — audit that CD's editor matches it and that `{{placeholders}}` are protected atoms. Mismatch with the pin = reverse gap.
- Every finding becomes a `REVERSE_GAPS.md` row (surface · what the UX needs · why) BEFORE any port — the trap hunt's output is tracked, never held in the reviewer's head.

**Step 3 — written disposal of every `REVERSE_GAPS.md` entry.** After the trap hunt, the file holds: the four seeded entries (#1 pay_-ids FOLDED-CONFIRMED · #2 section soft-delete DEFER→Slice 2 · #3 create-client profile FOLD + update-client deferred · #4 markdown subset FOLD→Slice-2 pass), CD's self-reported entries, and the trap-hunt findings. The disposal pass:
- [ ] Every row ends `FOLD → <exact doc + section where it landed>` or `REJECT → <written reason, Sean-confirmed>`. Nothing closes silently; "we'll remember" is not a disposition.
- [ ] The four seeded entries are RE-CONFIRMED against CD's actual build (did CD's editor really design to markdown-with-protected-tokens? did create-client's form capture the full profile?) — a seeded disposition contradicted by the build reopens as a new row.
- [ ] FOLDs that change Slice-1 behavior re-open the affected phase text and, if the gate has already certified it, route as a delta re-scope (`~/.agents/protocol/GAP_REVIEW.md`) — a fold is never patched into code without its doc landing first.
- [ ] REJECTs are Sean moments — batch them into ONE decision sitting (per § SETUP discipline), presented as: the row, the cost of meeting it, the cost of declining.
- [ ] Only when every row is disposed does the port begin: PORTABLE files copy into the live tree file-by-file, each with its own commit naming the audit row.

#### 1.5.2 — the `data.js` mock→real swap (per-surface seam mechanics; markup untouched)

**The shape of the swap.** CD's `*-app.js` files import `{ api, CATALOG, fieldViewerState, … }` from `data.js`. The swap replaces the FILE BEHIND THE IMPORT, not the importers: the repo's real `assets/js/data.js` keeps the identical export surface — `CATALOG` (verbatim from `api/_lib/contract-fields.ts`'s mirror), the pure helpers (`fieldViewerState` + any CD-added pure helpers accepted in the audit), and an `api` object with the SAME method names and return envelopes — but every method now performs a real fetch. The mock arrays (`clients`, `jobs`, `contract_fields`, …) and the mutation shims are deleted; no markup or `*-app.js` file changes for the swap itself.

**The shared fetch helper** (new file `assets/js/api-client.js`, imported only by the real `data.js`; exact contract):
```js
// api-client.js — the ONE fetch path for every /api call. 401/403 posture lives here, nowhere else.
import { supabase } from './supabase-client.js';   // the shared client module (creation + export
                                                   // only, §1.4.f) — NEVER auth.js: importing
                                                   // auth.js outside the login shell throws
                                                   // (top-level listeners on shell-only DOM ids)

class ApiError extends Error {
  constructor(status, code, detail) { super(code); this.status = status; this.code = code; this.detail = detail; }
}

async function token() {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) { location.assign('/'); throw new ApiError(401, 'unauthorized', {}); }
  return session.access_token;
}

// POST actions: call('jobs', 'update-fields', { job_id, fields })
// GET reads (the seam's two reads): get('jobs', 'get', { job_id }) / get('auth', 'me')
export async function call(file, action, body) {
  const r = await fetch(`/api/${file}?_action=${action}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${await token()}` },
    body: JSON.stringify(body ?? {}),
  });
  return handle(r);
}
export async function get(file, action, params) {
  const q = new URLSearchParams({ _action: action, ...(params ?? {}) });
  const r = await fetch(`/api/${file}?${q}`, { headers: { Authorization: `Bearer ${await token()}` } });
  return handle(r);
}

async function handle(r) {
  const payload = await r.json().catch(() => ({}));
  if (r.ok) return payload;
  // 401 unauthorized → the session is dead/invalid: sign out locally, back to login.
  if (r.status === 401) { await supabase.auth.signOut(); location.assign('/'); }
  // 403 setup_required → the setup gate: route to the account-setup view (Surface 9).
  // The claim lives in the JWT (data-flow: client MUST refreshSession after complete-setup).
  if (r.status === 403 && payload.error === 'setup_required') { location.assign('/#setup'); }
  // Everything else — admin_only, forbidden_field, projection_field, invalid_input, not_found,
  // the 409s, 423 edit_locked — is the SURFACE's business: throw, let the caller render it
  // (the canonical error string is the UI's binding key, per the skeleton's table).
  throw new ApiError(r.status, payload.error ?? 'invalid_input', payload);
}
```
Posture pins: (a) the two redirects (401, `setup_required`) are centralized here and ONLY here; (b) every other error surfaces to the calling view as an `ApiError` carrying the canonical code + detail — views bind copy to `err.code`, never to status alone; (c) the setup route target (`/#setup` above) matches however CD's shell names Surface 9's account-setup mode — reconcile the literal at the audit, don't invent a second router. **The three unauthenticated actions do not route through `handle`'s auth redirects at all** — `redeem-setup`, `request-password-reset` and `redeem-password-reset` are called before a session exists, so `api-client.js` exposes a `callPublic(action, body)` that posts without an `Authorization` header and throws `ApiError` on any non-2xx without redirecting (a 401 redirect on the reset screen would bounce the client off the page they were sent to).

**Per-surface swap map** (mock method → real call; envelopes already match line-for-line by seam construction):

| surface | mock (`data.js`) | real call |
|---|---|---|
| 1 dashboard | `api.listClients()` | `call('auth','list-clients')` |
| 1 dashboard | `api.getClient(id)` | `call('auth','get-client',{client_id:id})` |
| 2 create-client | `api.createClient(input)` | `call('auth','create-client',input)` |
| 2 re-issue | *(mock lacks it)* | `call('auth','resend-setup-link',{client_id,email?,send?})` — mints a fresh 12-day link, NULLs both cadence stamps, reveals the URL once; `409 setup_already_completed` after setup |
| 2 reset | *(mock lacks it)* | `call('auth','send-password-reset',{client_id})` — RENAMED from `reset-client-password`; sends the same link the self-service path sends, to the address of record, and cannot retarget it |
| 3 create-job | *(mock lacks it)* | `call('jobs','create',{client_id,title})` |
| 4 open | `api.openToClient(id)` | `call('jobs','open-to-client',{job_id:id})` |
| 5/7 read | `api.getJob(id, role)` | `get('jobs','get',{job_id:id})` — `viewer.role` comes FROM the server envelope; the mock's role argument is dropped (the JWT is the role; passing it was sandbox-only) |
| 5/7 write | `api.updateFields(id, fields, role)` | `call('jobs','update-fields',{job_id:id,fields})` — role arg dropped, same reason |
| 5/7 | `api.markReviewed(id, sets, role)` | `call('jobs','review-change',{job_id:id,verb:'approve',...sets})` — the wire action renamed; the REJECT verb is new (mock lacks it): `call('jobs','review-change',{job_id:id,verb:'reject',target,reasoning})` |
| 5/7 | `api.agree(id, role)` | `call('jobs','agree',{job_id:id})` — the mock returns `{ok:false,error:'must_review_first',…}`; the real path THROWS `ApiError(409,'must_review_first',{pending})` — the surface's agree handler catches and renders `pending` (audit checkpoint: CD code written against the mock's non-throwing shape must be adapted at the swap) |
| 5/7 sections | *(mock lacks them)* | `call('jobs','add-section'/'update-section'/'delete-section', …)` — intent params (`parent_key`/`after_key`), reasoning on counter-edits; NEVER client-computed positions |
| 1/7 jobs index | *(mock lacks it)* | `call('jobs','list',{})` — §1.2.3b; the client portal's home list (Surface 7) + the console's cross-client index |
| 6 money | `api.updateMoney(id, m)` | `call('jobs','update',{job_id:id,...m})` |
| 6 rows | `api.upsertPayment(id, row)` | `call('jobs','upsert-payment',{job_id:id,...row})` |
| 6 rows | `api.deletePayment(id, pid)` | `call('jobs','delete-payment',{job_id:id,id:pid})` |
| 6 cancel | `api.cancel(id)` | `call('jobs','cancel',{job_id:id})` |
| 9 setup | *(mock lacks it)* | `callPublic('auth','redeem-setup',{token,surname})` → navigate `action_link` → `call('auth','complete-setup',{email,new_password,name,business?,title?,phone?,address?,ein?})` then `await supabase.auth.refreshSession()` — the refresh is MANDATORY (the claim lives in the JWT; without it the gate loops) |
| 9 account | *(mock lacks it)* | `call('auth','update-account',{email?,new_password?,…profile})` — REPLACES `change-password`; partial updates, at least one key |
| 9 forgot | *(mock lacks it)* | `callPublic('auth','request-password-reset',{email})` — ALWAYS 200, so the screen never branches on the response; then `callPublic('auth','redeem-password-reset',{token,new_password})` |
| shell | *(auth.js `me`)* | `get('auth','me')` — replaces Slice-0's pretty-path `/api/auth/me` fetch in `auth.js` (the rewrite map is retired; skeleton decision) |

Where the table says *mock lacks it*: CD built those flows against the brief's envelopes with sandbox stand-ins — the audit confirms the stand-in shape matches `data-flow.md` before the real call replaces it.

#### 1.5.3 — CD's `tokens.css` values absorbed THROUGH the existing `:root` block

The shipped `assets/css/main.css` opens with the ONLY `:root` token block (its header comment is the contract: "Slice 1's system replaces these VALUES through this same block"). Absorption rules:
- CD's `tokens.css` file is NEVER linked or copied into the tree — it is a value donor, read side-by-side against `main.css`.
- For every token BOTH sides define: replace the value in `main.css`, keep the name. One concrete example — CD ships `--color-accent: #7a4a2b;`: the edit is `assets/css/main.css` line `  --color-accent: #2f5d50;` → `  --color-accent: #7a4a2b;`. Name untouched, block untouched, nothing else in the file changes for that token (nothing below `:root` hardcodes values — that's why the absorption is value-only by construction).
- Tokens CD ADDS (say `--color-accent-soft`, extra space steps): append them INTO the same `:root` block, grouped with their kin, each noted in the absorption commit. They become part of the project's token contract from then on.
- Tokens CD DROPS or renames: a rename is a STOP (the audit's renamed-field rule, CSS edition — existing rules reference the old name); a drop only lands if nothing below `:root` (or in CD's own PORTABLE css) references it.
- CD's non-token stylesheets (`portal.css` etc.) port as PORTABLE files per 1.5.1 — they must draw from tokens per the packet mandate; hardcoded values below the token layer were already trap-hunt findings.
- The stylesheet is never re-authored: `main.css`'s structure, comments, and rules below `:root` survive; Slice-1 surface styles arrive as CD's separate PORTABLE css files, not as rewrites of `main.css`.

#### 1.5.4 — Google Places (New) address autocomplete — CC writes this code

**Verified against live Google docs 2026-07-24** (developers.google.com — Places API (New) autocomplete + place-details pages, the JS "Place Autocomplete Data API" page, session-token page, api-security-best-practices):
- Autocomplete (New) REST: `POST https://places.googleapis.com/v1/places:autocomplete`, key in `X-Goog-Api-Key`, body `{ input, sessionToken, … }`, response `suggestions[].placePrediction.{placeId, text.text}`; response trimmed via `X-Goog-FieldMask`.
- Place Details (New) REST: `GET https://places.googleapis.com/v1/places/PLACE_ID`, field mask via `X-Goog-FieldMask` (no spaces allowed); **Essentials-tier fields confirmed to include `addressComponents`** (with `formattedAddress`, `location`, `postalAddress`, etc.); `sessionToken` passed on the Details call closes the session.
- Session tokens: UUID-v4 recommended; a session ends at the Details call; a reused token bills per-request (the trap); an abandoned session bills the queries only.
- **Key-restriction posture — the load-bearing verify**: Google's security-best-practices page does NOT list the Places web-service endpoints among the APIs sanctioned for website(referrer)-restricted keys; community reports show referrer-keyed direct calls being rejected on the legacy web service, and browser CORS support for direct `places.googleapis.com` calls is not documented. The **documented client-side path for a referrer-restricted key is the Maps JavaScript API places library** — which is exactly what the JS docs prescribe for custom autocomplete UIs: `await google.maps.importLibrary('places')` → `AutocompleteSuggestion.fetchAutocompleteSuggestions({ input, sessionToken, … })` → `suggestion.placePrediction.toPlace()` → `place.fetchFields({ fields: [...] })`, with `AutocompleteSessionToken` and the docs' own line that "a session is concluded when `fetchFields()` is called" (token association handled automatically). Same Essentials SKU economics (the JS docs name the Autocomplete Request / Place Details SKUs and the omitted-token per-request penalty).
- **Decision [decide-and-flag, reversible]:** wire through the **Maps JS places library**, not raw REST from the browser — it is the documented, boring mechanism for referrer-locked client-side keys (Sean's technical-judgment rule); the REST shapes above are recorded so a server-side proxy variant stays a drop-in if ever wanted. ⚠️ needs-verify at wiring: if live probing shows `places.googleapis.com` accepting referrer-keyed CORS calls, the REST path becomes an allowed simplification — probe, don't assume, and the field mask string for that variant is exactly `X-Goog-FieldMask: addressComponents`.

**Key posture (confirmed):** `GOOGLE_PLACES_API_KEY` is referrer-locked to `contract.august.style/*` + `dev.contract.august.style/*` and API-restricted (Sean's SETUP item). It is **safe in the page BY those restrictions** — same class as the hardcoded `SUPABASE_PUBLISHABLE_KEY` in the shipped `auth.js` and Slice-3's publishable Stripe keys. It is still recorded in `.env.reference` and seeded to all three Vercel scopes (rows already exist in `.example.env`), but the no-build frontend consumes it as a literal in the module below — patched in at this phase exactly like `auth.js`'s Phase-0.2 patch-back. It never appears in a committed file until the key itself exists and Sean has restricted it (verify the restriction on the key BEFORE the commit — an unrestricted key in a public page is the trap).

**Cost invariants carried into code** (the catalog's block is the authority):
- The ONLY fields ever requested: `fetchFields({ fields: ['addressComponents'] })` — the Essentials-tier request. Never widen (a rich-field request escalates the SKU to Pro/Enterprise, up to ~$32/1k).
- One `AutocompleteSessionToken` per lookup; consumed by `fetchFields()`; a FRESH token minted after each completed or abandoned lookup.
- Client-side throttle: debounce 300ms + minimum 3 typed characters before any request — so a normal address entry costs a handful of autocomplete events + 1 Details event, inside one session.
- The structural ceiling is Sean's GCP quota cap (~200 Autocomplete/day) + budget alert (SETUP) — the code's debounce is politeness, the quota is the guarantee.

**Complete example wiring** (new file `assets/js/address-autocomplete.js`, PORTABLE; CD designs the input + suggestion list markup — this module drives it through data attributes, markup untouched):
```js
// address-autocomplete.js — one lookup input fills the five structured address fields.
// The five fields stay ordinary inputs (hand-editable; they write through update-fields
// like any identity field). Autocomplete is input assistance ONLY — no new backend.
// COST INVARIANTS (contract-fields.catalog.md): Essentials-only fields, session tokens,
// debounce; the GCP quota cap is the hard ceiling. Never widen the fields list.

const GOOGLE_PLACES_API_KEY = 'PLACEHOLDER_PLACES_KEY'; // patched at 1.5 (referrer-locked; safe in-page)
const DEBOUNCE_MS = 300, MIN_CHARS = 3;

let placesLib = null;
async function loadPlaces() {           // lazy: Google loads only when an address group renders
  if (placesLib) return placesLib;
  if (!window.google?.maps?.importLibrary) {
    await new Promise((ok, fail) => {   // ⚠️ needs-verify at wiring: current bootstrap-loader snippet
      const s = document.createElement('script');
      s.src = `https://maps.googleapis.com/maps/api/js?key=${GOOGLE_PLACES_API_KEY}&libraries=places&loading=async&callback=__placesReady`;
      window.__placesReady = ok; s.onerror = fail; document.head.append(s);
    });
  }
  placesLib = await google.maps.importLibrary('places');
  return placesLib;
}

// component → catalog-field mapping (the five keys, data-flow.md names)
function mapComponents(components) {
  const pick = (type, short = false) => {
    const c = components.find(c => c.types.includes(type));
    return c ? (short ? c.shortText : c.longText) : '';
  };
  const line1 = [pick('street_number'), pick('route')].filter(Boolean).join(' ');
  return {
    client_address_line1:   line1,
    client_address_city:    pick('locality') || pick('postal_town') || pick('sublocality_level_1'),
    client_address_state:   pick('administrative_area_level_1', true),
    client_address_postal:  pick('postal_code'),
    client_address_country: pick('country', true),
  };
}

// wire(input, listEl, fieldEls): CD's lookup input, its suggestion listbox, and the five
// field inputs keyed by data-field-key. Called by the contract-form app.js on render.
export function wire(input, listEl, fieldEls) {
  let timer = null, token = null, active = [];
  input.addEventListener('input', () => {
    clearTimeout(timer);
    const q = input.value.trim();
    if (q.length < MIN_CHARS) { listEl.replaceChildren(); return; }
    timer = setTimeout(async () => {
      const { AutocompleteSuggestion, AutocompleteSessionToken } = await loadPlaces();
      token ??= new AutocompleteSessionToken();          // one token per lookup session
      const { suggestions } = await AutocompleteSuggestion.fetchAutocompleteSuggestions({
        input: q, sessionToken: token,
        // no type filter: a client may find their business BY NAME and still only
        // addressComponents are fetched (taste option: includedPrimaryTypes — CD/Sean call)
      });
      active = suggestions;
      listEl.replaceChildren(...suggestions.map((s, i) => {
        const li = document.createElement('li');
        li.role = 'option'; li.tabIndex = 0; li.dataset.i = i;
        li.textContent = s.placePrediction.text.text;
        return li;
      }));
    }, DEBOUNCE_MS);
  });
  listEl.addEventListener('click', (e) => pickSuggestion(e.target.closest('[data-i]')));
  listEl.addEventListener('keydown', (e) => { if (e.key === 'Enter') pickSuggestion(e.target.closest('[data-i]')); });
  async function pickSuggestion(li) {
    if (!li) return;
    const place = active[li.dataset.i].placePrediction.toPlace();
    await place.fetchFields({ fields: ['addressComponents'] });  // Essentials tier; ENDS the session
    token = null;                                                // fresh token for any next lookup
    const values = mapComponents(place.addressComponents ?? []);
    for (const [key, value] of Object.entries(values)) {
      const el = fieldEls[key]; if (!el) continue;
      el.value = value;                                          // plain inputs — stay hand-editable
      el.dispatchEvent(new Event('input', { bubbles: true }));   // the form's own dirty-tracking sees it
    }
    listEl.replaceChildren(); input.value = '';
  }
}
```
Integration requirement on CD's markup (an audit checkpoint, not a design dictate): the lookup input + a suggestion list element + the five field inputs addressable by their catalog `field_key` (e.g. `data-field-key="client_address_line1"`). The populated values save through the surface's normal `update-fields` flow — the module never calls the API. §C's browser test asserts the network log shows the session token + Essentials-only fetch (the cost invariant as a functional requirement).

#### 1.5.5 — inactivity auto-logout + `end-session` beacon (the integration requirement CD's shell must carry)

Per the skeleton's session-digest pin: a party's editing session closes on explicit exit OR frontend inactivity (auto-logout + the same beacon); the daily cron sweeps beaconless deaths. The FRONTEND half is a Phase-1.5 integration requirement on CD's shell — exact spec (new file `assets/js/session.js`, PORTABLE, imported by both console and portal shells):

```js
// session.js — inactivity auto-logout + the end-session beacon (session-digest mechanism,
// IMPLEMENT § Slice 1 skeleton). The beacon tells the server "my editing session closed;
// send the other party their ONE digest now" — Phase 1.4 owns the server side.
import { supabase } from './supabase-client.js';   // shared client — see api-client.js's note

const INACTIVITY_MS = 30 * 60 * 1000;   // 30 min [decide-and-flag: reversible; surfaced below]
const ACTIVITY_EVENTS = ['pointerdown', 'keydown', 'scroll'];

let timer = null, sent = false;

function arm() {
  clearTimeout(timer);
  timer = setTimeout(() => end('inactivity'), INACTIVITY_MS);
}

// The beacon MUST be fetch+keepalive, NOT navigator.sendBeacon: sendBeacon cannot carry the
// Authorization header, so a sendBeacon'd close arrives unauthenticated and 401s (the trap).
async function beacon() {
  if (sent) return; sent = true;                       // once per session close, client-side
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) return;
  try {
    await fetch('/api/auth?_action=end-session', {     // the ratified home — the
      method: 'POST', keepalive: true,                 //   skeleton's auth action list has it
      headers: { Authorization: `Bearer ${session.access_token}` },
    });
  } catch { /* the cron sweep is the belt-and-braces for a lost beacon */ }
}

async function end(reason) {
  await beacon();
  if (reason === 'inactivity') {
    await supabase.auth.signOut();
    location.assign('/#signed-out-inactive');          // CD renders the "signed out for
  }                                                    // inactivity" notice state
}

export function startSessionTracking(signOutButton) {
  ACTIVITY_EVENTS.forEach(ev => addEventListener(ev, arm, { passive: true }));
  document.addEventListener('visibilitychange', () => { if (!document.hidden) arm(); });
  // pagehide is the reliable leave event (unload is not, esp. iOS Safari): tab close /
  // navigate away fires the beacon; keepalive lets it complete after the page dies.
  addEventListener('pagehide', () => { beacon(); });
  // explicit exit: beacon FIRST, then the normal sign-out.
  signOutButton?.addEventListener('click', () => end('explicit'), { capture: true });
  arm();
}
```
Behavior pins CD's shell must carry: (a) the tracker starts on every authenticated view (console AND portal); (b) the inactivity sign-out lands the user on the login view with a visible "signed out for inactivity" state (CD designs it; its existence is behavior, not taste); (c) explicit sign-out routes through `end('explicit')` so the digest fires before the token dies; (d) multiple beacons are harmless — the server side (Phase 1.4) dedupes; the client-side `sent` flag is politeness. §A step 9 drives the beacon path by curl; §C drives the inactivity path in a real browser (with the interval shortened for the test — see Decisions surfaced: a testable threshold knob belongs in Phase 1.4's spec).

**Phase 1.5 Verification** (run as you go): the audit inventory complete with zero TBD rows; every `REVERSE_GAPS.md` row disposed in writing; the swap live = §C's first item (the full §A narrative through the real surfaces) is RUNNABLE; `grep -R "PLACEHOLDER_PLACES_KEY" assets/` returns nothing after the patch; the browser network log on one address lookup shows only session-token'd autocomplete + one Essentials `fetchFields`; the beacon fires on sign-out (one `end-session` POST in the log, one digest row in `email_log`).
**Rollback**: pre-port, deleting `handback/` is the whole rollback. Post-port, `git revert` the per-file port commits (each is single-file by rule); the token absorption reverts with `main.css`'s history; the Places key literal reverts with its patch commit (and the key itself can be rotated/deleted in GCP without touching the repo).

---

### Phase 1.6 — Slice 1 exit gate + subagent groupings + rollback (Slice-0 format)

#### The gate pointer

The Slice-1 exit gate is **§A (the no-UI lifecycle run) + §B (tenant-isolation negatives) of `v8_4_1_ADDENDUM_TESTING.md`**, run by the EXECUTING orchestrator as one scripted, re-runnable sequence against `https://dev.contract.august.style` — exact commands live in that addendum. The bar (addendum §D): §A + §B green as a single sequence BEFORE the backend is called done; §C (the browser lap) green — after Phase 1.5 — before Slice 1 as a whole is called shipped. Any failure = stop, fix via the method (doc bug folds back into the guide; code bug fixes forward), re-run from the top of the failing section. Per-phase Verification blocks live in Phases 1.0–1.5 and run as-you-go; the gate runs ONCE, end-to-end, at slice exit.

#### Slice 1 — Subagent groupings

**1.0 first — everything imports it** (`api/_lib/**` + the ONE Slice-1 migration authored in the same tranche: the six SQL functions — `create_job_with_seed` / `update_fields_tx` / `section_write_tx`+`section_place` / `review_reject_tx` / `update_money_tx` / `cancel_job_tx` — plus the session-digest tracking columns and the `contract_sections.parent_key` delta serve 1.2/1.3/1.4, so the migration rides the foundation tranche and the orchestrator applies it — `supabase db push` is an outward-facing act — before any consumer phase verifies). Then **1.1 (`auth.ts`) ∥ 1.4-code (`email.ts` + the Email Worker source + the `vercel.json` rewrite) ∥ 1.2-authoring (`jobs.ts`, negotiation half)** — three different files, genuinely parallel. **1.3 follows 1.2 SERIALLY and in the same peer's hands: they edit the same `api/jobs.ts`** — logical independence does not make same-file authorship parallel-safe (two peers writing one file is a merge conflict wearing a speed costume). **Verification order is stricter than authoring order**: 1.2's verify needs a real client (1.1 shipped), 1.3's needs a real job (1.2 shipped), 1.4's digest verify needs real content events (1.2 shipped) and its worker deploy needs `/api/email` LIVE — so verifies run 1.1 → 1.2 → 1.3 → 1.4 even where authoring overlapped. **1.5 is gated on CD's `out/` returning** (its swap-verify additionally needs 1.0–1.4 live; its 1.5.3/1.5.4 halves can start on CD-values/Places-key arrival). **1.6 last, orchestrator-run.** The orchestrator does NOT delegate: outward-facing creates (`supabase db push`, `wrangler deploy`, the Cloudflare routing-rule swap), the Sean checkpoints (batched per § SETUP: the CD relay moments; ONE inbox-proof sitting at gate end), branch state, commits, and every `.env.reference` write (it is the durable key record; peers read it freely and never write it — IMPLEMENT § Plan of attack). `.gate-scratch` is the run's own file and any verification may upsert it.

#### Slice 1 — Rollback notes (slice-wide)

- **Code**: every phase commits per-file on `dev`; `git revert` restores the Slice-0 surface (Slice 1 is additive: new files + extensions to `auth.ts`/`google.ts`/`supa.ts`; the `vercel.json` rewrite-map replacement reverts to the Slice-0 starting map with its commit). Nothing lands on `main` (the keep-alive deploy stands).
- **Migration**: additive-only (the six SQL functions + digest columns + the nullable `contract_sections.parent_key` and its two constraints). Supabase migrations have no auto-down — the migration file's header MUST carry its inverse (`drop function …; alter table … drop column …`) as a comment, and rolling back = applying that inverse via `supabase db push` of a follow-up migration, never hand-psql. Gate-run DATA needs no rollback: runs are self-contained (disposable actors, minted by the run; the run's own cleanup step cancels its job and records its ids — testing addendum § method).
- **Email Worker / routing**: the swap step that replaces Slice-0's plain-forward rule MUST first capture the existing rule's JSON (Cloudflare API read) into the commit message — the Phase-0.4 DNS pattern. Rollback = re-create the plain-forward rule from that record + remove the worker route (`wrangler` / dashboard); the worker itself can stay deployed inert.
- **Vercel env**: `GOOGLE_PLACES_API_KEY` rows remove per scope (`vercel env rm GOOGLE_PLACES_API_KEY <scope>`); the key itself is revocable in GCP independent of the repo.
- **Outward residue accepted as harmless**: test-mode Stripe Customers and gate-run auth users/`clients` rows persist unless the optional cleanup commands run (recorded per run); `create-client`'s pinned compensation ordering (skeleton § transaction story) means a failed create leaves NO orphan — the residual-orphan probe is Phase 1.1's verify, not a rollback concern.

---
---

## Foundation — Slice 0: SHIPPED (grounding only; the executable detail lives in the standing records)

✅ **Shipped and gate-passed 2026-07-22.** What exists and is live:

- **Supabase**: project `pmjynysgocwzeebojoja` (us-east-1, ES256), all 9 tables + the private `documents` Storage bucket, RLS on with no anon policies, signups disabled, admin user live. Schema authority = `supabase/migrations/20260722061452_v8_initial_schema.sql` + `CONTRACT_PAYMENTS.md` § Data Model.
- **Vercel**: project `prj_eqxbywmOPrx6b6iEsZDsVQbXy6tS`, `dev`→preview at `dev.contract.august.style`, all three env scopes seeded (prod=live Stripe, preview+dev=test), preview protection OFF. `vercel.json` carries a STARTING rewrite map — **Slice-1 detail replaces it with the complete map** (Phase 1.4).
- **Code on `dev`**: `api/auth.ts` (`me`), `api/health.ts` (CRON_SECRET-gated keep-alive), `api/google.ts` (OAuth mint — Slice 1 makes it self-closing, §1.4.g), `api/_lib/supa.ts` (`serviceClient`, `requireUser` — the base Slice 1 extends), `index.html` login shell + `assets/js/auth.js` + `assets/css/main.css` (the `:root` design-token block CD's values later replace THROUGH — never re-authored).
- **DNS/email**: both domains A `76.76.21.21`; Resend domain Verified (send proven end-to-end); Cloudflare Email Routing receives on the subdomain via a plain-forward rule → Gmail (**the Slice-1 Email Worker REPLACES that rule** once `/api/email` exists); apex mail untouched.
- **Google**: dedicated project `contract-august-style` (#377700331523), `drive.file`-only, Production; refresh token minted; app folder + both blank template docs created, ids seeded.
- **CDN**: `https://cdn.august.style/media/signature-horvath.png` serving.
- **`main`**: keep-alive-only prod deploy (`032a4eb`) — cron + static landing, no app; the one sanctioned `main` push until Slice-4 promotes.
- **ESM truth (build-proven)**: `api/**` relative imports MUST carry explicit `.js` extensions (Vercel runs Node ESM, not bundled; extensionless 500s `ERR_MODULE_NOT_FOUND`).

**The records**: as-built = `../v8_2/v8_2_0_SLICE0_BUILD_REPORT.md` (concrete ids + all 9 deviations) · the shipped executable guide, carrying the full Slice-0 phase body and its column-level schema commentary = `../v8_2/v8_2_0_IMPLEMENT.md` · schema truth = `supabase/migrations/20260722061452_v8_initial_schema.sql` · living architecture = `assets/docs/CONTRACT_PAYMENTS.md`.

---

## Later (direction only — detail arrives as each slice approaches its gate)

**Slice 1 detail lives above** (§ Slice 1 — the detailed phases). The superseded direction-blob that previously sat here has been cut; its load-bearing invariants (tenant scoping, out-of-band credentials, inbound-email scope boundary) live in the phases and the sections above.

**Slice 2 — Finalization, PDFs & signing (direction, rewritten 2026-07-28).** Prefab `contract_sections` are seeded from the library at JOB CREATION (a Slice-1 action) so they're editable through negotiation; the library CONTENT is authored in-repo (**`v8_4_1_ADDENDUM_TEMPLATES.md` §4 carries all 24 tree rows**) so it is a *reviewable artifact* — text living only inside a Google Doc can never be gap-reviewed against the database. **The library's data home is a code module** — `api/_lib/contract-sections-library.ts` (GENERATED, versioned in-repo, seeds job creation). **v8 templates = TWO docs, contract + invoice** (`balance` retired). **✅ DONE 2026-07-22 (early prep):** the two blank docs exist in `GOOGLE_APP_FOLDER_ID`, ids recorded + seeded to all three scopes.
**The render pipeline — the BUILDER model (verified against the live Docs API reference 2026-07-28; supersedes the placeholder-pair body):** the boundary is pinned — **template placeholder-land** keeps Sean's designed static frame (title, preamble — the parenthetical is `("AGREEMENT")`, the "or kon" nickname DROPPED per E6 — "The parties agree as follows:", the closing line, both signature blocks, footer), filled by `replaceAllText`/`replaceImage` with the doc-level tokens (`{{effective_date}}`, `{{client_identity_line}}`, `{{client_address}}`, `{{contract_number}}` = **`CONTRACT-<stem>`** per E6, the signature tokens, the `contractor-signature` inline image); **builder-land** is everything between "The parties agree as follows:" and the closing line — the template carries ONE anchor token there, **`{{contract_body}}`**, and the generator COMPOSES the whole numbered body in TS, walking the live section tree (numbering is a pure function of the tree: order the top tier by `(position asc, section_key asc)` and number them `1.` `2.` … ; within each top-level row, order its children the same way and number them `<parent index>.<child index>` — `1.1`, `1.2`, … — so nothing is stored and nothing is typed; body list lines as composed literal `(i)`/`(ii)` prefixes; inner `{{field}}` tokens resolved in TS during composition), landing it with `deleteContentRange` + one `insertText`, then styling recorded ranges via `updateParagraphStyle` `namedStyleType` HEADING_1/HEADING_2/NORMAL_TEXT (Sean styles the named styles in the Docs UI — "style the slot" becomes "style the named styles"; exact enum literals NV-1, roman `bulletPreset` NV-2, UTF-16 offset arithmetic NV-4 — needs-verify at detailing). Two `batchUpdate`s for index hygiene (body, then frame); the export runs only after both. **The Payment Schedule block is BUILDER-EMITTED after `payment`'s body** (the E3-confirmed format), never a row — **the money terms can never be edited or deleted out of the contract**. The no-loop `replaceAllText` limit binds only the frame + the whole **invoice**, which keeps the flat model (nothing repeats on it; `{{invoice_number}}` = **`INVOICE-<stem>-<n>`**, `<n>` = `payment_requests.position`; Sean's expected invoice REDESIGN is Docs-UI work over the same placeholder set). Party-added sections print IN PLACE in tree order; deleted sections leave no residue; clause numbers are never typed. Plumbing unchanged: `files.copy` → the two `batchUpdate`s (`replaceImage` objectId read from the COPY via `documents.get?fields=inlineObjects`, matched by alt text, `imageReplaceMethod:'CENTER_CROP'`, uri=`SIGNATURE_IMAGE_URL`) → `files.export` PDF (10MB cap) → Storage upload → `documents` row → temp doc deleted.
**The signing flow — the VERIFIED sequence (admin verification before the contractor signs):** (1) `activate-signing` (admin, from `agreed`) — freeze, enforce the schedule invariant + `422 zero_net_owed`, review render (BLANK contractor signature block + blank date line — signs-last, Sean 2026-07-24), email to client. (2) **Client signs** — typed name + date → `signatures(party='client')` row (+ `ip`/`user_agent`/`document_id` audit); status STAYS `signing`; the platform emails the ADMIN (`template_key: "signature_review"`, a new Slice-2 template): "<client> signed <job>; verify and approve." A client may RE-SIGN while un-approved (their row upserts; the admin reviews the latest) — also the fix path if the admin finds a problem (no in-band `reject-signature` in the minimal cut, D-6: out-of-band contact + re-sign; a named action is a future option). (3) **Admin verifies** on a Slice-2 admin surface (signature legal_name + date against the frozen contract). (4) **`approve-signature`** (NEW, admin-only, `POST /api/sign?_action=approve-signature`; precondition `status='signing'` AND a client signature row exists, else 409): writes `signatures(party='contractor')` stamping `signed_date` = now — **this moment IS the effective date** under signs-last-with-verification (both `{{effective_date}}` and `{{contractor_signed_date}}` read this single stored value on the signed render; the review copy printed both blank; never re-stamped) — runs the signed render (real signature PNG via `replaceImage`), **flips `signing → signed` (transition-6 owner = `approve-signature`, owner table row 6)**, and sends **the ONE email** to the client: the signed contract PDF + the first invoice PDF as attachments + the log-in-to-pay direction (the first payment request fires with it — the standing one-email pin, Sean 2026-07-24). **First-payment firing — ✅ SETTLED: order by `(kind='deposit') DESC, position ASC` (the booking payment wins over raw position); a future-dated first row is NOT fired early — the cron picks it up.** `active` arrives when the first payment lands (Slice 3). The payment link targets `/pay?pr=<payment_request_id>` (page is a Slice-3 deliverable; the link shape is fixed here). Helpers ported from `admin_push.py`: `format_currency`, `format_date` (+ `format_count_legal` for the terms spell-outs), payment-due math (per-request now, not per-price).

**Slice-2 migration — deferred schema carried from Slice 1 (all three are real obligations, not notes).** Slice 1 ships ONE additive migration and deliberately makes no other table-shape change, so three needs found during Slice-1 planning were routed here. They are recorded in one place because a deferral that lives only in a passing clause is indistinguishable from a silent drop:

1. **`contract_sections.deleted_at` + a retained `pending_review_by`** — soft-delete, so a deleted section can still carry a blocking review flag. Today a hard row-delete leaves no row to flag: deletion rides its `section_deleted` event, the digest, and agreement invalidation, which blocks `agreed` but is not a first-class per-row review the other party must clear. Source: `REVERSE_GAPS.md` #2. The Slice-0 schema comment already anticipates the column.
2. **`jobs.handoff_at`** — the anchor timestamp that starts the free-adjustment window. `adjustment_window_days` is a negotiable catalog term seeded at 30, and **it currently has nothing to count from**: no column records when final handoff happened. Written at the Slice-2/3 completion transition; the contract clause reads the field, the clock reads this column.
3. **`update-client`** (admin-only, `/api/auth`) — post-create correction of the reusable client profile and its Stripe customer. `create-client` captures the full profile, and per-job identity drift is covered by identity `contract_fields`, but the reusable `clients` row has no post-create write path. Source: `REVERSE_GAPS.md` #3. Trigger: the first time a client profile needs correcting after creation; owner is whoever details Slice 2.

**Slice 3 — Payments.** **Probe the live Stripe bundle on the deployed preview FIRST** (which init fn exists — `initCheckoutElementsSdk` per current docs; whether legacy 500-causing params behave under `customer`+elements). `/api/checkout` create-session: `ui_mode:'elements'`, `mode:'payment'`, `customer`, `line_items[0].price_data:{currency:'usd', unit_amount, product_data:{name:'Contracted work — <job.title> — Payment <n> of <N>'}}`, `payment_intent_data.receipt_email`, `metadata:{job_id, payment_request_id}`, `return_url=…?session_id={CHECKOUT_SESSION_ID}` (no `success_url` — disallowed with elements); session-status: retrieve w/ `expand:['payment_intent.latest_charge']` → validate metadata → mark paid + store `receipt_url`. `/api/webhook`: raw body → `constructEvent`; `checkout.session.completed` + `async_payment_succeeded/failed`; idempotent fulfillment (webhook AND return page both call the same guarded mark-paid). Frontend: stripe-js ≥8, `initCheckoutElementsSdk({clientSecret})`, Payment Element mount, zero `update*` over mounted elements; the checkout page lives at `/pay?pr=<payment_request_id>` (**whether that link requires an active client session — post-login redirect back to `/pay` — or is reachable via the `pr` capability on an expired session is a Slice-3 design-pass input**: session-required is the default lean); **the page's display data (amount, remaining balance, discount line) rides `create-session`'s RESPONSE** (no separate read action); **publishable-key selection is a hostname switch** — the static `checkout.js` hardcodes BOTH publishable keys (test + live; safe to expose) and picks by `location.hostname`. **✅ WEBHOOK REGISTRATION IS ALREADY DONE — do NOT register anything in this slice** (Sean, 2026-07-29, burned down ahead of the gate so execution never pauses for a human). BOTH Stripe endpoints exist and BOTH secrets are seeded, encrypted, in Vercel: **TEST** → `https://dev.contract.august.style/api/webhook?_action=stripe` (`we_1TyVQs4zGcNmpOAwrvYZ60jQ`, enabled) feeding the `preview` + `development` scopes, and **LIVE** → `https://contract.august.style/api/webhook?_action=stripe` feeding `production`. Both carry exactly three events — `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed` — and `.env.reference` records them as `PREVIEW_`/`DEV_`/`PROD_STRIPE_WEBHOOK_SECRET` (test secret shared by preview+dev, live secret in prod: **3 distinct secrets across 6 entries**, verifiable without printing values). The builder's only job here is a redeploy so the env vars bind. ⚠️ **Two endpoints is CORRECT for Stripe and WRONG for Resend** — Stripe's test and live are separate worlds with separate data, while Resend has one event stream against one shared Supabase project (see §1.4.h's one-enabled-endpoint rule). ⚠️ **The `?_action=stripe` suffix is REQUIRED on both URLs** — `api/webhook.ts` multiplexes Slice 1's `resend` action and Slice 3's `stripe` action in one file, so a bare-path registration is answered by the `400 unknown action` branch and silently swallows every event. *(If an endpoint ever needs re-creating: `stripe webhook_endpoints create --url '<quoted url>' --enabled-events <event>` ×3, syntax verified against CLI 1.41.1; `--enabled-events` is repeatable, one flag per event; the URL MUST be quoted or the shell globs the `?`. Never pipe `stripe` through `2>&1` — a version-upgrade notice on stderr merges into the JSON and makes a SUCCESSFUL create read as a failure. Never re-run `create` to diagnose; it is mutating and has already produced a duplicate. Inspect with `webhook_endpoints list`.)* Firing + reminders: the daily `/api/health` cron **fires** newly-due `date`-trigger rows (`pending → requested` + payment email) AND **reminds** on already-`requested` unpaid rows, deduped via `payment_requests.last_reminded_at` (cadences decided at Slice-3 detailing — never daily-spam). **Manual-trigger milestone rows** have their own admin-gated **`request-payment`** action on `/api/jobs`. A **date-triggered FINAL payment carries the same invoice as `mark-complete`**; `mark-complete` **never writes `status='complete'` itself** — only the final `paid` transition does (one owner per transition; consider renaming `request-completion` at Slice-3 detailing). First `paid` payment flips job `signed → active`; final one → `complete`. **Voiding a single payment request (`void-payment`, Slice-3-detailed)** is admin-only, from `pending`/`requested` only (never `paid` — refunds are a Stripe-side conversation); because the sum-invariant is enforced at signing-activation, a post-signing void must be paired with a matching adjustment; whole-job cancellation bulk-voids and is exempt (a cancelled schedule is frozen ledger). **Void/cancel also EXPIRE open sessions**: a Checkout Session minted for a row that then voids stays payable up to 24h — so `void-payment` and `cancel` call `checkout.sessions.expire` on any open session ref, and the guarded mark-paid defines its completed-but-void branch (log + surface — never a silent `paid`). **All-paid-wins ordering**: if the final `paid` is also the first (a one-row schedule — the go-live migration job's exact shape) `complete` wins directly over `active`; **zero-net-owed schedules are FORBIDDEN at activation (✅ settled — `422 zero_net_owed`), so `complete` keeps its single owner.** stripe-node v22 / API `2026-06-24.dahlia`.

**Slice 4 — Go-live & retirement.** Live Stripe keys → Production scope; register the LIVE-mode webhook endpoint (**`https://contract.august.style/api/webhook?_action=stripe`** — the `?_action=` suffix is REQUIRED: `api/webhook.ts` multiplexes Slice 1's `resend` action and Slice 3's `stripe` action in one file, and a bare-path registration is answered by the `400 unknown action` branch) → its signing secret into `STRIPE_WEBHOOK_SECRET` production scope; **also register the production Resend endpoint** (`https://contract.august.style/api/webhook?_action=resend`, `email.bounced` only) with its own `RESEND_WEBHOOK_SECRET` in the production scope; **preview protection STAYS OFF** (Sean's standing call — revisit only when the project is fully complete, NOT at go-live); **post-go-live rule: the dev preview is payments-OFF against the shared production DB** — a test-mode payment there would mark REAL `payment_requests` rows paid (regression runs that need checkout use a scratch job, or the test-mode webhook endpoint is disabled at promotion — Slice-4 detailing picks the mechanism); full agentic end-to-end on preview w/ test card; promote dev→main (first production deploy activates the cron); tag; migrate the legacy outstanding client (new client account + job + single `payment_requests` row for the balance) and collect it as the live proof (**full sign-through-platform flow vs admin-set status is a Slice-4 detailing input**); archive both legacy repos + old Vercel project; CONTRACT_PAYMENTS.md as-built sync by a fresh agent.

---

## Landmines ledger (settled truths — validate against reality, not training data; every entry is battle-verified — do not re-raise)

1. **Stripe renamed the product** (2026-03-25.dahlia): `ui_mode:'custom'`→`'elements'` (old value FAILS); client init per current docs = `initCheckoutElementsSdk({clientSecret})` — the legacy "use initCheckout" rule is inverted for stripe-js ≥8. `~/.agents/references/STRIPE_CHECKOUT.md` carries the dahlia breaking-update section; still binding: never `update*` over mounted elements; `applyPromotionCode` not `applyDiscount`; probe the live bundle on a real preview before building.
2. Stripe current: stripe-node **v22** pins `2026-06-24.dahlia`; stripe-js **≥8** required. `line_items[].price_data` IS supported with elements (docs' own example). `success_url`/`custom_fields`/`custom_text`/`after_expiration` disallowed with elements; `return_url` must embed `{CHECKOUT_SESSION_ID}`; expiry 30min–24h (24h = default).
3. Legacy 500s on `customer_creation`/`billing_address_collection`/`phone_number_collection` are NOT explained by current docs (all shown supported with elements) — old-beta artifact, most likely. Re-probe empirically in Slice 3 before relying on any of them.
4. Receipts: `payment_intent_data.receipt_email` forces the receipt **in live mode only**; test mode generally doesn't send. `receipt_url` from `expand:['payment_intent.latest_charge']`, links expire in 30 days (store, but don't treat as permanent).
5. Webhook signature verification needs the RAW body (Vercel body parsing must not touch it); fulfill idempotently — webhook and return-page both fire, possibly concurrently.
6. Vercel Hobby: 12-function cap current; `_`-prefixed FILES in `api/` are documented-excluded (underscore DIRECTORIES community-confirmed — keep shared code in `api/_lib/`, verify the count on first deploy). We land at 9 files.
7. Vercel `api/*.ts`: ESM is fine now (docs' primary pattern; Node 24 default) — the legacy "must be CommonJS" rule is dead. Don't `require()` ESM deps. **As-built addition (Slice 0, Deviation #1): relative `api/**` imports MUST carry explicit `.js` extensions** — Vercel runs Node ESM, not bundled; extensionless imports 500 with `ERR_MODULE_NOT_FOUND`.
8. Vercel crons: production-only (dev-phase keep-alive needs manual/CI pings ≥ weekly — solved as-built by the `main` keep-alive deploy); Hobby min interval = daily; `CRON_SECRET` auto-sent as `Authorization: Bearer`; empty/unset CRON_SECRET in a scope = silently inert (bit Everlastings). Cron-through-rewrite is UNDOCUMENTED → cron `path` targets the bare function path.
9. `vercel env add NAME preview` (bare) still fails (bug #16111 open) → always `preview dev`. Prod/preview adds default **Sensitive** (dashboard + `env pull` can't show them — `.env.reference` is the record; `--no-sensitive` only when pull-ability matters).
10. Vercel domain CNAME target is **per-project** now — read it from `vercel domains inspect <domain>` (dashboard fallback), never hardcode `cname.vercel-dns.com`. Branch-domain assignment is **dashboard-only**; the preview-protection toggle IS CLI-able — `vercel project protection ... --sso`. Cloudflare records for Vercel: **DNS-only (gray cloud)**.
11. Vercel 4.5MB request/response body cap → PDFs to clients go via Supabase Storage **signed URLs**, never streamed through functions; email attachments stay modest (base64 +33%; verify Resend's current message cap; Google export cap is 10MB — check size before attaching, fall back to a signed link).
12. Supabase: new projects get ONLY `sb_publishable_`/`sb_secret_` keys; CLI `projects api-keys` REDACTS the secret (issue #4775) → one-time Dashboard reveal. Free tier pauses after ~7 idle days; real DB queries reset it. `admin.createUser({email_confirm:true})` sends no email; no native must-change-password — enforce via `app_metadata` flag + API gate (never `user_metadata`: user-editable). JWT verify via `getClaims()` + asymmetric ES256 (as-built: this project IS ES256). `disable_signup` is the confirmed-correct Management-API field name (probe behaviorally per #21).
13. Email is a SPLIT STACK (Sean's 2026-07-20 revision — do not re-raise all-Cloudflare): **Resend sends** (free 3k/mo / 100/day, GA; domain verified via SPF/DKIM on the subdomain; payload `{from,to[],subject,text|html}` + `attachments:[{filename,content:<base64>}]`, cap **40MB post-base64** so the Google 10MB export is the binding constraint), **Cloudflare Email Routing receives** (free + GA on subdomains). Cloudflare Email Sending was researched and rejected for now (public beta + Workers Paid $5/mo); the swap path is `api/_lib/email.ts` + DNS records if/when it GAs. One SPF TXT per name — merge includes if they collide. **The apex `august.style` is Sean's personal mail — a HYBRID** (iCloud Custom Domain + Cloudflare Routing MX → Gmail); the BUILD never touches the apex (contract subdomain only). Deliverability from a brand-new subdomain is unproven — keep volume low, watch spam placement.
14. Google `replaceAllText` is text-only — the signature goes in via a pre-placed dummy image (alt text `contractor-signature`) + `replaceImage` (`CENTER_CROP`; dummy's dimensions control final render). Read the objectId from the COPY (`documents.get?fields=inlineObjects`, match by alt text) — don't trust template objectId survival across `files.copy` (undocumented). Image URI must be publicly fetchable, ≤2kB long; PNG/JPEG/GIF only (NOT webp — the signature bypasses the CDN's auto-webp route, uploaded as raw PNG).
15. Google `drive.file` scope = non-sensitive (no unverified warning, no 100-user cap) but reaches ONLY app-created files: the working folder, **both v8 templates**, and every temp copy must be created through the app (✅ folder + both templates exist, app-created). Legacy templates are unreachable — their content was extracted to `../resources/OLD_BUILD_TEMPLATES/` + the template addendum instead. Publishing to Production is STILL required (7-day Testing token expiry is scope-independent). Tokens unused 6 months auto-revoke.
16. **The production domain serves ONLY the keep-alive landing until Slice 4's promotion.** Every dev-phase URL — OAuth redirect, inbound-worker target, test-mode webhook endpoint, every verification `curl` — targets `dev.contract.august.style`. (As-built nuance: `contract.august.style` DOES resolve — to the static landing + cron-only deploy — but no app endpoint exists there until go-live.)
17. `mkid` (from `~/Development/scripts`), never `uid`; never `--uuid7` (leaks sequence). IDs must be non-sequential — that's their whole purpose. ⚠️ **AMENDED (2026-07-22/24): `mkid` is a PLANNING-TIME CLI on Sean's machine — a Vercel function cannot reach it. Runtime minting is `api/_lib/ids.ts` (the TS port, Phase 1.0); "just call mkid" in runtime code is the natural WRONG answer.** The `--family` shared stem is vestigial (locked decision 11's amendment) — nothing in Slice 1+ mints families.
18. Token hygiene: the shell's `CLOUDFLARE_API_TOKEN` is the DNS token and **never ships to Vercel** — it's used only for local provisioning. The only email credential in Vercel env is `RESEND_API_KEY`. **No credential VALUES appear in any committed file** — `.env.reference` (gitignored) is the durable record; committed docs name paths and key names only.
19. The `insert into storage.buckets` migration line was **accepted as-built** (the bucket exists) — but newer projects may reject it (storage schema owned by `supabase_storage_admin`); the dashboard fallback stands for any future bucket.
20. Old platform: nothing needs preserving; break any surviving symlinks/dead files freely. `new_job.py` is reference-reading only (pricing math), never imported. Legacy-migration and compatibility concerns are settled — don't re-raise them.
21. A Supabase Management API config PATCH with an **unrecognized field name is accepted-and-ignored** — 200 back, setting unchanged. So security-relevant config writes are verified BEHAVIORALLY (prove the behavior changed), never by HTTP status. (`disable_signup` was behaviorally proven in Slice 0.)
22. **Interactive CLIs run NON-interactive by default when an agent is detected** (`vercel --help`: "--non-interactive ... default when agent detected"; same for `supabase`). A prompt an agent is "supposed to answer" never appears — pass explicit flags (`vercel link --yes --project contract-payments`). `vercel login` / `supabase login` / `wrangler login` are browser-OAuth **human** moments — batch them per § SETUP.
23. **The target Supabase org (`tbehcmaddjhffderojlj`)** is CLI-confirmed as-built (the project lives in it). For any future org-level command, ASSERT `supabase orgs list` shows it first — never substitute whatever org is available.
24. **No build step → Vercel serves the repo root as the static root.** `.vercelignore` (shipped, Slice 0) keeps the planning corpus off the public preview — maintain it when adding new doc trees; no secret VALUES can leak (never committed) but an unlisted doc silently inverts the private-repo posture.
25. **Agent tool-calls do NOT share session shell state.** Each tool-call's shell initializes from the user's profile — so *profile-exported* vars (`CLOUDFLARE_API_TOKEN`, from `~/.zshrc`) persist, but **any value that is NOT profile-exported** — whether *session-minted* (`export FOO=…` mid-run) OR *copied in from another repo's `.env`* — is absent from the next tool-call's shell, so the downstream command runs with an empty var producing a WRONG-REASON failure (empty Bearer → misleading 401; **a bare `<ANGLE_BRACKET>` placeholder in a live command is the same trap wearing a "paste it here" costume** — not exclusively-executable; the `<…>` tokens that legitimately remain are illustrative-only — id/CLI-usage templates such as `<stem>`/`<id>`/`<NAME>`, and direction prose such as `<n>`/`<N>`/`<payment_request_id>`). Rule: any cross-tool-call value is recorded to a file the moment it exists, and every consumer re-sources it **inline in the same command** (`FOO=$(grep -m1 '^FOO=' <file> | cut -d= -f2-); …`). **TWO FILES, and the split is the point:** (a) **`.env.reference` is the durable key RECORD.** It is scope-prefixed (`DEV_` / `PREVIEW_` / `PROD_` on every Vercel scope value, bare on everything else) so no name repeats and an exact-match lookup can never return the wrong scope's key; nothing is ever deleted from it; and **no run ever writes to it** — it is populated by setup, by hand, and by the orchestrator. Slice-1 work runs against the deployed dev preview, which Vercel serves from the PREVIEW scope, so it reads the `PREVIEW_` rows — never `DEV_`, which is Vercel's DEVELOPMENT scope for `vercel dev`/localhost and is never exercised here. (b) **`.gate-scratch` is the run's own file** — every id, JWT, minted actor, and probe value a verification captures and re-reads (`SLICE1_TEST_*`, `TEST_*`, `VERIFY_*`, `GATE_*`). It lives at the repo root, is gitignored by the standing `.gate-scratch*` rule, and **cleanup deletes the whole file** (`rm -f .gate-scratch`) rather than stripping lines out of anything durable. **Three corollaries, both files:** (a) a fenced block is NOT an atomicity boundary — chain lookup→record→consume into ONE command (`; \`); an unguarded `printf '…=%s\n' "$X" >> .gate-scratch` with an empty `$X` poisons the file; (b) guard every value-bearing append non-empty before it writes (`[ -n "$X" ] && [ "$X" != null ]` — `jq -r` on an empty result yields the literal `null`); (c) every value-bearing write is re-run-safe via the strip-then-append UPSERT — `{ grep -v '^KEY=' .gate-scratch 2>/dev/null || true; printf 'KEY=%s\n' "$X"; } > .gate-scratch.tmp && mv .gate-scratch.tmp .gate-scratch`. A bare UNCONDITIONAL `>>` is the trap. **Randomly-minted shared secrets (`CRON_SECRET`, `EMAIL_INBOUND_SECRET`) are MINT-ONCE and are never re-minted by a run at all** — they were minted in Slice 0 and seeded to the Vercel scopes; a run re-sources the recorded value (`DEV_*` row) and a re-mint would produce a wrong-value Bearer 401 (landmine 8). Inline re-sourcing is required for both files, always, because **agent tool-calls do not share shell state** — that is this landmine's whole subject.
26. A CNAME shares its label with NO other record type (RFC 1034), and free-plan Cloudflare flattens CNAMEs at the apex only — so `contract.august.style` (which must also carry Email Routing's MX + SPF TXT) is an **A record** (`76.76.21.21`, Vercel's anchor IP; zone precedent: `for-jesse.` and `townsend.august.style`; Sean's call 2026-07-21) while `dev.contract.` stays a CNAME to the per-project target (no email at that label). Never "normalize" the A back to a CNAME; if `vercel domains verify` rejects the anchor IP, use the dashboard's recommended record for THIS project.

---

## Execution-time verifies — the consolidated needs-verify roster (**33 open Slice-1 probes** — 35 numbered, two CLOSED early by the real-Postgres harness, numbered below so the roster can be checked for completeness; each is ALSO flagged at its point of use)

**Verification-style convention:** two JWT idioms are BOTH sanctioned and deliberate — the per-phase verify blocks RE-MINT the admin JWT inside each chained command (it expires; source-re-derivable = UPSERT record), while the testing addendum's gate curls mint once under `GATE_`-prefixed `.gate-scratch` records (one sequence, one actor set); neither style is a bug to "fix" toward the other.

**Closed by live checks (2026-07-24):** Resend payload/bcc/attachments/response (coded in §1.0.6) · Stripe `customers.create` params + idempotencyKey + `customers.del()` (Phase 1.1) · Cloudflare Email Workers handler API + wrangler.toml + piped `secret put` + Email Routing rules endpoints (Phase 1.4) · Google Places JS `fetchAutocompleteSuggestions`/`fetchFields` shapes + Essentials field mask (Phase 1.5) · `format_date`/`format_currency` byte-verified against legacy `admin_push.py`.
**Closed 2026-07-28:** the Docs API `batchUpdate` request union for the Slice-2 builder (`insertText` · `updateParagraphStyle`+`namedStyleType` · `createParagraphBullets` · `insertPageBreak` · `deleteContentRange` · `replaceAllText` · `replaceImage` — all present as named; the no-loop limit binds `replaceAllText` templating only).

**OPEN — the Slice-1 roster: 35 numbered, 33 still open** (probes 1 and 3 were closed 2026-07-29 by running the migration against a real local Postgres — see `.gate-scratch-b2/`), **numbered so the count is checkable.** Every one is a flag-don't-assert probe with a NAMED live checkpoint — none is an unmade decision, and none blocks the gate. Each also appears inline at its point of use.

*Slice-1 DB / PostgREST (1–9)*
1. ✅ **CLOSED 2026-07-29, ahead of execution** — custom `errcode` passthrough as `error.code` (`P0423`/`P0404`/`P0409`/`P0422`/`P422R`/`P409R`). The whole Slice-1 migration was **RUN against a real local Postgres** (`.gate-scratch-b2/localdb/`, `probe_A_v841.sql`, 10/10) and each custom SQLSTATE surfaced intact. §1.2.9 V0's service probe still runs — it now confirms rather than discovers.
2. The 23505 passthrough text (`isPkCollision`'s `_pkey`/`(id)` narrowing; the code check is the hard gate) — **Phase 1.1's first live insert, and separately for `.rpc()` calls.**
3. ✅ **NV-3 — CLOSED 2026-07-29, ahead of execution.** The composite self-referential FK `(job_id, parent_key) → (job_id, section_key)` against the `(job_id, section_key)` PK, plus delete-children-then-parent ordering, **executed green** in the same real-Postgres run. Nothing here awaits the V0 push.
4. **NV-5** — `review_reject_tx`'s in-tx event-run read (`payload->>'…_key'` filtered, `order by id desc`) matches the TS ordering assumptions — **V4b exercises it.**
5. supabase-js v2 jsonb RPC arg serialization — **V2's seed counts prove it.**
6. `moddatetime` fires on `insert … on conflict do update` — **V4's flag flip shows a moving `updated_at`.**
7. Chained `.order().order()` tie-breaks on supabase-js v2 — **confirm against current docs at execution.**
8. `supabase migration list --linked` flag shape on the current CLI — **the V0 push.**
9. The Supabase security advisor staying clean post-push — **read `get_advisors` once after V0.**

*Auth / GoTrue (10–13)*
10. Duplicate-email signal (`code === 'email_exists'` + message-regex fallback) — **V7.**
11. `updateUserById` app_metadata merge-vs-replace (restating `role` makes it moot) — **V6 asserts role survival.**
12. Whether an admin-API password update revokes existing refresh tokens — **the browser lap (testing addendum §C).** Design pass v8.4.2 makes this HARMLESS by ordering the reset's password write BEFORE its `generateLink`, so the returned link is minted after any revocation; the probe now only decides whether OTHER live sessions survive.
13. Default constraint names `clients_pkey` / `clients_email_key` driving the 23505 branch split — **the first live 23505 message.**

*Vercel / host (14–16)*
14. `x-forwarded-host` carries the requested alias domain (`requestBaseUrl`) — **the first deployed send (Phase 1.2's `open-to-client`: the invite link must read `https://dev.contract.august.style/`).** Fallback if it fails: Phase 1.0's tail pin 3.
15. `node --experimental-strip-types` on the local Node v22 (≥22.6) — **`node -v` before §1.0.10 step 4; else those checks defer to the curl gate.**
16. `jobs(count)` embed zero-row shape — **V4 + exit-gate item 4.**

*Cloudflare — Phase 1.4 (17–22)*
17. Worker-action `value` semantics (the Worker script name) — **the §1.4.d read-back + the live-mail test.**
18. Rules-list identifier field (`tag` vs `id`; the jq handles both) — **the §1.4.d lookup.**
19. `wrangler secret put` versioning/ordering (does it auto-create a new deployed version?) — **the §1.4.c deploy.**
20. `wrangler deployments list` subcommand name — **W1.**
21. `--config`-relative `main` path resolution in `wrangler.toml` — **the §1.4.c deploy.**
22. **The Email Routing rules API path for the SUBDOMAIN-scoped address** (`sean@contract.august.style` matched under the `august.style` zone) — **the §1.4.d lookup; the dashboard fallback is authoritative if the token 403s.** (Also carried by the testing addendum.)

*Google Places — Phase 1.5 (23–26)*
23. Maps JS bootstrap-loader snippet currency — **the §1.5.4 wiring.**
24. The REST-with-referrer-CORS alternative (probe, don't assume) — **the §1.5.4 wiring; the REST field mask is recorded there if it proves out.**
25. `region` param naming — **the §1.5.4 wiring.**
26. SKU price re-check (Essentials tier) — **before the first live lookup.**

*Onboarding & auth — design pass v8.4.2 (27–35)*
27. **`generateLink({type:'magiclink'})` for an existing user under `disable_signup`** — confirm it still issues when signups are disabled. **Checkpoint: Phase 1.1's V4, the first live redemption.** Fallback: `type:'recovery'` produces an equally usable seconds-lived link for an existing user.
28. **`action_link` establishing a session from a server-obtained link.** The specced fallback is already built: `redeem-*` also returns `token_hash` for `POST /auth/v1/verify {type:'magiclink', token_hash}`. **Checkpoint: the same V4, and §C's browser lap.**
29. **`updateUserById({ email, email_confirm: true })` changing the address with no confirmation round-trip** — the docs say "changes are applied directly without confirmation flows" but do not state the combination. Fallback: a follow-up `updateUserById(id, { email_confirm: true })`. **Checkpoint: Phase 1.1's V6 email change.**
30. **`last_sign_in_at` availability via `auth.admin.listUsers()` / `getUserById()`** — the field backing the console's has-ever-signed-in signal. Fallback: render "sign-in history unavailable" rather than a wrong claim. **Checkpoint: Phase 1.1's V8.**
31. **Vercel's Web-standard `fetch` export coexisting with `(req,res)` handlers in the same `api/` tree, and `request.text()` returning the byte-exact raw body.** **Checkpoint: §1.4.h's hand-signed POST, BEFORE any live webhook fires against it.**
32. **Resend's `data.email_id` equalling the `id` its send API returns** — the join that recovers `client_id` from `email_log.message_id`; a mismatch silently degrades every bounce to an unattributed log row. **Checkpoint: a deliberate send to a known-invalid address at §1.4.h.**
33. **The `svix-signature` header format and the five-minute tolerance in Resend's ACTUAL deliveries** — the scheme is documented by Svix; what Resend emits is what must be seen once. **Checkpoint: the first live delivery — log the raw headers once, then remove the logging.**
34. **⚠️ NEW (2026-07-29, found during live registration): does Svix send the SAME `svix-id` to every endpoint for one message, or a distinct id per endpoint?** This decides whether the `email_log_svix_id_key` unique index absorbs multi-endpoint delivery on its own. It is why §1.4.h's one-enabled-endpoint rule exists as a *rule* rather than a preference: if the id is per-message the index dedupes and two endpoints would have been harmless; if it is per-endpoint, two enabled endpoints double-process every bounce against the one shared Supabase project. **Checkpoint: the first real bounce — read the `email_log` rows and compare `svix_id`.**
35. **Passkey API drift + whether the RP ID is settable or derived from the browser origin** — the surface is vendor-labelled experimental, and getting the RP ID wrong strands every enrolled credential. Re-verify `registerPasskey`/`signInWithPasskey`/`passkey.list` and the client flag against live docs, and pin the supabase-js version. **Checkpoint: Slice-4 detailing, BEFORE a single enrollment.**

**FORWARD SLICES — not Slice-1 gate items; listed so nothing is lost when each slice details:**
- *Slice-2 render/builder:* **NV-1** exact `NamedStyleType` enum literals (`HEADING_1`/`HEADING_2`/`NORMAL_TEXT`) · **NV-2** whether a lower-roman `bulletPreset` exists (else the composed literal `(i)` prefixes stand) · **NV-4** `insertText`+`updateParagraphStyle` range arithmetic in UTF-16 code units (the composer's offset bookkeeping must count the same) · **CDN** the scope of `cdn.august.style`'s plain-curl block vs Google's Docs image fetcher (`~/.agents/references/CDN_GUIDE.md`'s block rule; definitive proof at the first `replaceImage`).
- *Slice-2 templates — `v8_4_1_ADDENDUM_TEMPLATES.md` carries these as NV2–NV6 (its NV1, the America/New_York timezone pin, is CLOSED and pinned there):* **NV2** the TS date port avoiding the UTC-midnight previous-day trap · **NV3** `replaceAllText` matching a token whose characters span styled runs · **NV4** U+2212 minus rendering in the chosen Doc font (ASCII hyphen is the sanctioned fallback) · **NV5** `format_count_legal`'s 0–31 word bound (a larger value prints digits) · **NV6** the invoice's Stripe-methods blurb vs the real Slice-3 Elements method set.
- *Slice 3 (on the live preview):* whether stripe-js 8 also exposes `initCheckout`/`fetchClientSecret` aliases; the behavior of `customer_creation`/`billing_address_collection`/`phone_number_collection` under elements+customer (landmine 3).
- *Standing:* platform claims last verified against live docs 2026-07-20→28; re-verify CLI syntax and API/payload shapes against current docs at execution if months pass.

---

## Cross-references

- Architecture / data model / API surface → `assets/docs/CONTRACT_PAYMENTS.md` (living).
- Design → `v8_4_1_ADDENDUM_DESIGN.md` (lockstep) · templates/placeholders → `v8_4_1_ADDENDUM_TEMPLATES.md` (lockstep) · testing → `v8_4_1_ADDENDUM_TESTING.md` (lockstep) · `~/.agents/design/` (method).
- CD collaboration → `~/.agents/design/CLAUDE_DESIGN_COLLAB.md` (v1.4.0) · the packet = `packet/` (5 files incl. `CHANGES.md`; CD's whole world) · the channel = `REVERSE_GAPS.md`.
- Method → `~/.agents/AGENTS.md` · gate/review procedure → `~/.agents/protocol/GAP_REVIEW.md` · naming/versioning → `~/.agents/protocol/DIRECTORY_PROTOCOL.md` · branching/deploy/env keys → `~/.agents/protocol/GIT_AND_DEPLOY.md`.
- Gate history + provenance for PAST rounds → `../v8_2/_RATIONALE.md`; review records terminal in `../v8_0/` + `../v8_1/`; this set's `_RATIONALE.md` arrives at the Final Cuts.
- Sealed prior-round records (`../v8_3/`, rationale only — nothing here is required reading and angle A cannot open them): the pre-pivot IMPLEMENT with the full Slice-0 body · the three functionality-design passes · the executed doc-reconciliation burn-down · the assembly ledger. Legacy ground truth = `../resources/OLD_BUILD_TEMPLATES/`.
- Legacy reference → project memory `legacy-platform-pointers`; decisions + landmines → `v8-locked-decisions`, `v8-landmines-carryover`.
