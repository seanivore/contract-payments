# ⚠️ HISTORICAL — Slice 1 Detailing Phase — reconcile, SETUP, detail to executable depth, open the gate

> **The saved phase plan that opened the v8.3 round. Executed; kept as the record.** Written before the v8.3.1 renumbering, so the filenames it names as its intended output (`v8_3_0_IMPLEMENT.md`, `v8_3_0_REVIEW_PROMPTS.md`) never existed in that form. The live set is `../../v8_4/`.

## Context

Slice 0 is shipped and gate-passed. Slice 1's *logic* is settled (two functionality-design passes) and its *seam* is pinned (the CD packet at `assets/docs/archive/v8_3/packet/`), but Slice 1 has **never been detailed to executable depth** — the build guide carries a ~30-line summary of settled decisions where Slice 0 carries ~1,000 lines of exact commands. Three things must happen before the A/B/C/D gate can open, and a fresh-eyes breadth pass found they're blocked in a specific order:

- **Doc drift is live.** `v8_3_0_DOC_RECONCILIATION.md` catalogues real contradictions — most dangerously a 1,900-word superseded Slice-1 blob that still poses six questions the design passes closed. A fresh instance told to "detail Slice 1" would use it as the scope document and re-open all six.
- **There is no SETUP block.** DEV_RULES v4.11.0 names this project as the observed failure case: ~10 human items are scattered across five files, and the IMPLEMENT's "Open calls for Sean" lists only two, both resolved. A reader top-to-bottom concludes there are zero open human items.
- **Detailing itself hasn't started**, and DEV_RULES forbids the gate being the first reviewer — breadth passes come first.

Sean's confirmed scope call: the packet at `assets/docs/archive/v8_3/packet/` **is** what Claude Design receives, so the build guide must carry the backend *and* the shape of folding CD's packet-built deliverables into the repo. No throwaway in-repo UI is ever written — the only front end this project gets is the designed one.

**Intended outcome:** `v8_3_0_IMPLEMENT.md` becomes a document a fresh builder can execute for Slice 1 with nothing left to decide, with `v8_3_0_REVIEW_PROMPTS.md` generated and the gate ready for Sean to fire. No code.

## Step 1 — Reconcile the drift (FIRST, before any detailing)

Work `v8_3_0_DOC_RECONCILIATION.md` section by section, ticking each box. Highest-risk items and their dispositions:

- **Cut the superseded Slice-1 blob** at `v8_3_0_IMPLEMENT.md` `## Later (direction only)` outright. A SUPERSEDED banner is not enough for 1,900 imperative words; the "Imminent slice — Slice 1" section carries the settled truth, and anything in the blob still load-bearing (the tenant-scoping invariant, credential-delivery-is-out-of-band, the inbound-email scope boundary) migrates *into* the detailed phases rather than being deleted.
- **Locked decisions #5 and #11** in both `v8_3_0_IMPLEMENT.md` and `memory/v8-locked-decisions.md` — three templates → two (`balance` retired), "reuse existing OAuth client" → the new `contract-august-style` project, `--family pay` shared stem → a fresh unique `mkid --prefix pay` per row.
- **Active-doc pointers** (`MEMORY.md`, `memory/v8-planning-status.md`, `CONTRACT_PAYMENTS.md` masthead + 5 body refs, `README.md` roadmap row) → `archive/v8_3/v8_3_0_IMPLEMENT.md`; SUPERSEDED banner on `archive/v8_2/BUILD_KICKOFF_PROMPT.md`.
- **`CONTRACT_PAYMENTS.md:136–147`** — the lifecycle is missing the settled ninth transition (`agreed → negotiating` on a content write) and still calls first-payment-firing "pending Slice-1 design pass". Angle C reads this doc first; it would gap-review Slice 1 against a state machine missing Slice 1's own transition.
- **Packet files** (`data-flow.md`'s "Sean to confirm" ID note, `brief.md:27`'s dangling anchor promise, `data.js`'s same-stem client/job ids) — fix these **before** Sean's CD session, since they are the live handoff. If the session has already started, note the diff for him rather than silently editing under CD.
- **Cross-file contradictions** — `client_email` (three live versions; authoritative = read-only projection), the `payments` vs `payment_requests` embed name, 19 vs 21 fields, and `IMPLEMENT:79`'s `work_*` glob silently re-including the dropped `work_end`.
- **Stale cross-refs** — `_RATIONALE.md` (doesn't exist in `v8_3/`), DEV_RULES v4.8.0 → v4.11.0, CLAUDE_DESIGN_COLLAB v1.2.0 → v1.4.0, `v8_2_0_ADDENDUM_DESIGN.md` → `v8_3_0_`.
- **`.env.reference` strays** (`ORDER_NOTIFY_EMAIL`, `PRODUCT_API_KEY`, `RESEND_FROM_EMAIL`, `RESEND_REPLY_TO_EMAIL` — absent from `.example.env`, and `RESEND_FROM_EMAIL` duplicates `EMAIL_FROM`) — **quarantine under a comment header, don't delete**; it's the durable secret record and a wrong delete is expensive.

Commit per file with per-file detail. **No version rename this phase** — the v8_3_0 file names are the pre-gate state; patch bumps land as gate folds arrive.

## Step 2 — Author the `## SETUP` block

One named block at the very top of `v8_3_0_IMPLEMENT.md`, sourced from `v8_3_0_SETUP.md`: every human-hands item with its 3-minute-rule disposition (agent-runnable at an authenticated terminal vs. genuinely Sean-only), each marked ✓-with-date as it lands, **empty by execution kickoff**.

- Remove each item from the place it was hiding (`packet/contract-fields.catalog.md`, the Slice-3 direction paragraph, `TEMPLATE_SPEC` §6) so there is exactly one home — the renamed-preflight anti-pattern is the failure mode DEV_RULES names.
- `v8_3_0_SETUP.md` stays as Sean's readable companion but declares the IMPLEMENT block canonical, and the two are always updated together.
- Add `GOOGLE_PLACES_API_KEY` to `.example.env` and `.env.reference` (the Places key currently has no env home).
- Rewrite `TEMPLATE_SPEC` §7 from a 9-item hand-transcription checklist to "Sean designs the look; the app inserts the text via `batchUpdate`."

## Step 3 — Detail Slice 1 to exclusively-executable depth

**Orchestrator pins the shared skeleton first**, then delegates. Pinning before the fan-out is what stops peers inventing conflicting shapes: the file inventory, every helper's exact signature, the `?_action=` rewrite map, the error-code table (`403` admin-only key, `400` projection key, `409 must_review_first` / `must_be_draft` / `row_not_pending`, `423` edit-lock), and the status-transition owner table.

Ground truth for every phase: `packet/data-flow.md` **line-for-line** (CD may already be building against it), the two design passes for logic, `supabase/migrations/20260722061452_v8_initial_schema.sql` for columns, and Slice 0's existing `api/_lib/supa.ts` (`serviceClient`, `requireUser`) for the patterns to extend rather than replace.

Proposed phases, mirroring Slice 0's `Phase 0.x` density:

- **1.0 — `api/_lib` foundation.** Extend `supa.ts` with `requireAdmin` / `requireJobAccess` (tenant scoping by `auth_user_id → clients.id`, since RLS is locked with no policies and role checks alone are not isolation) and the `must_change_password` 403 gate; new `contract-fields.ts` (the 19-key catalog + the single catalog-driven write-auth helper used by both `update-fields` and the seeder, which skips `class=projection`); `events.ts` (type vocabulary + the `CONTENT_CHANGE` set as one shared constant + the append helper); `money.ts` (`money` + `schedule_summary` computation, the exact shapes in `data-flow.md`); `email.ts` transport (Resend REST) + `emails/` (invite, change-review, contract-agreed — never a credential in any email); `contract-sections-library.ts` seeded from `TEMPLATE_SPEC` §4's 21 bodies.
- **1.1 — `api/auth.ts`.** `me` (exists) + `create-client` (mint `cus_` via `mkid`, `auth.admin.createUser` with `email_confirm:true`, server-minted temp password returned once, Stripe Customer create, full profile capture per REVERSE_GAPS #3), `list-clients`, `get-client`, `change-password` (clears the flag server-side; the client must `refreshSession()`), `reset-client-password`.
- **1.2 — `api/jobs.ts`, negotiation half.** `get` (the whole envelope: job / client / money / contract_fields / contract_sections / payments / schedule_summary / events / viewer, ordered and capped as specified), `create` (mint `job_`, seed fields from the catalog + sections from the library), `open-to-client`, `update-fields`, `mark-reviewed`, `agree` (the closed stale-agree rule — agrees must postdate the last content change), `add-/update-/delete-section`.
- **1.3 — `api/jobs.ts`, money half.** `update` (emits `money_changed`, performs the `agreed → negotiating` revert), `upsert-payment` (server-minted `pay_` id, `position = MAX+1`, never client-supplied, deposit constraints), `delete-payment`, `cancel` (bulk-void `pending`/`requested`, never `paid`, no email).
- **1.4 — `api/email.ts` + routing.** The inbound handler (`x-inbound-secret`, log-and-associate by from-addr, `client_id null` for unmatched), the Cloudflare Email Worker that **replaces** Slice 0's plain-forward rule now that a POST target exists, and the full `vercel.json` rewrite map for every new action. Function count after Slice 1: 5 of 12.
- **1.5 — CD integration lap.** The named shape for folding CD's `out/` into the repo: the PORTABLE / SEAM / SANDBOX-ONLY tag discipline, the **line-by-line trap hunt** over every changed file (the hunt for backend work the front end silently created — not a mechanical safety check), swapping `data.js`'s mock arrays for real `fetch` calls without touching markup, absorbing CD's `tokens.css` values through the existing `:root` block in `assets/css/main.css`, wiring **address autocomplete** (Google Places New — the restrictive field mask that keeps it in the Essentials free tier, session tokens, the referrer-restricted key), and disposing every `REVERSE_GAPS.md` entry in writing (fold or reject-with-reason; nothing closes silently). This lap is gated on CD's return, not on the backend.
- **1.6 — Slice 1 exit gate.** A curl-driven end-to-end that proves the whole lifecycle with no UI at all (create client → temp password → create job → open-to-client → both parties edit → flags → review → agree → stale-agree invalidation → schedule authoring → cancel), plus the browser flows once CD's UI is wired, plus tenant-isolation negative tests (client B cannot read client A's job; no one sees a `draft`).
- **Subagent groupings + rollback** for the executing orchestrator, in Slice 0's format.

**Delegation.** Peers write 1.0 through 1.6 in parallel against the pinned skeleton; the orchestrator assembles, reconciles overlaps (1.2 and 1.3 share `api/jobs.ts`), and does a clean end-to-end read-back itself. Detailing is document work only — nothing lands in `api/` or the frontend.

**Known items to settle while detailing** (surface to Sean if either turns into a real fork rather than a mechanical call): the markdown subset for `contract_sections.body` that the section editor must support (REVERSE_GAPS #4 pins the Docs translation at Slice 2, but CD needs the subset now); and `work_end` — detail against Sean's option (a), the orphan column left unwritten, so options (b)/(c) stay a small delta.

## Step 4 — Self-read, then breadth subagents

Read the assembled guide end-to-end clean first (the cheap gaps get found by cheap means), fold, then run the two breadth subagents — owner-journey and integration, through the project lens. **The gate is never the first reviewer.** State the breadth-before-gate step in the IMPLEMENT itself, since `:57` currently reads "detail → the A/B/C/D gate" with nothing between.

## Step 5 — Generate `v8_3_0_REVIEW_PROMPTS.md` and hand off

One fully self-contained copy-paste block per angle, each carrying the three-part lens (North Star / broader mandate / read-in-full + co-design + flag-don't-assert), **the landmines ledger inlined in every block** (deliberate duplication — a block gets copied out alone), the angle's charge, the output spec, and the exact file list handed to that angle. Angle A stays external and no-repo. D's charge is chosen by the artifact test at generation time: the seam is pinned but no executable-depth UI spec exists yet, so absent CD output D runs the contract charge scoped to the not-yet-pinned surfaces; if CD's `out/` has landed by then it runs the render charge. Then hand Sean the compact arg + round-1 kick-off.

## Files

- **Reconcile:** `v8_3_0_IMPLEMENT.md`, `assets/docs/CONTRACT_PAYMENTS.md`, `README.md`, `assets/docs/archive/v8_2/BUILD_KICKOFF_PROMPT.md`, `v8_3_0_TEMPLATE_SPEC.md`, `v8_3_0_ADDENDUM_DESIGN.md`, `v8_3_0_DESIGN_PASS_NEGOTIATION.md`, `packet/data-flow.md`, `packet/brief.md`, `packet/data.js`, `.example.env`, `.env.reference`, and memory (`MEMORY.md`, `v8-locked-decisions.md`, `v8-planning-status.md`, `v8-build-progress.md`).
- **Author:** the `## SETUP` block + the detailed Slice-1 phases in `v8_3_0_IMPLEMENT.md`; `v8_3_0_REVIEW_PROMPTS.md` (new).
- **Read-only ground truth:** `packet/data-flow.md`, `packet/contract-fields.catalog.md`, `packet/brief.md`, both design passes, `supabase/migrations/*.sql`, `api/_lib/supa.ts`, `api/auth.ts`, `vercel.json`, `.agents/DEV_RULES.md`, `.agents/_DESIGN/CLAUDE_DESIGN_COLLAB.md`.
- **Untouched:** `api/**` (no code), the frontend, `main`.

## Verification

- Every `v8_3_0_DOC_RECONCILIATION.md` box ticked, then a grep sweep proves it: no surviving `v8_2_0_IMPLEMENT.md`-as-active pointer, no `--family pay`, no three-template locked decision, no `work_*` glob, no `payment_requests` embed name, no 21-field table.
- **The SETUP block is the only home** for human items — grep each item's old location and confirm it's gone from there.
- **Handoff-executable test on the detail:** trace every endpoint, field name, and envelope key in the new Slice-1 phases to `packet/data-flow.md` or a schema column. Any orphan in either direction is a defect, because CD may already be building against that seam.
- **Cold-read test:** the phases contain no "decide X", no "TBD", no bare `<ANGLE_BRACKET>` in a live command (landmine 25), and every cross-tool-call value is captured-and-re-sourced from `.env.reference` inline.
- `git status` shows nothing under `api/` or the frontend changed; `git log` shows per-file commits on `dev`; `main` still at `032a4eb`.
- Both breadth reports exist and their findings are folded before the prompts are generated.

## Deferred — not missing

- The A/B/C/D gate rounds themselves (Sean kicks off each round; peers run B/C/D under the five guardrails; A stays external).
- The Slice-1 build — no code until every angle returns READY.
- The CD session, the aesthetic anchor, and CD's `out/` (Sean's parallel track; the CC track does not wait on it).
- Slices 2–4 stay direction-only.
