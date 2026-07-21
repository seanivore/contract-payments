# v8.1.0 Gap Review — Angle D (interface contract, contract charge)

**Reviewed**: `assets/docs/CONTRACT_PAYMENTS.md` (v8.1.0) → `v8_1_0_IMPLEMENT.md` (all 1137 lines) → `v8_1_0_ADDENDUM_DESIGN.md` → `.agents/_DESIGN/CLAUDE_DESIGN_COLLAB.md`, in that order, end-to-end.
**Charge**: pre-design contract charge only (DEV_RULES v4.8.0) — payload contract between surfaces and API, both directions, plus anchor walks (lifecycle + sends) and the Slice-1 handoff-executable test. Render charge out of scope (no executable-depth UI spec exists). Depth rule applied: Slices 1–4 judged at DIRECTION depth — endpoint names + data ownership must line up; field-level checks only where the docs specify fields.
**Tracked-open items validated as tracked where read (NOT findings)**: sign/status action split (CP § API Surface + IMPLEMENT Slice 2) ✓ · mark-complete rename (CP § API Surface + Slice 3) ✓ · signed-transition first-payment edge (CP lifecycle + Slice 2) ✓ · stale-agree rule (Slice 1) ✓ · section-DELETE review path (Slice 1, named Slice-2 input) ✓. None re-raised below.

---

## 1. Orphan list A — surface needs with NO providing endpoint/action

Walked every surface in the addendum's four slice bullets; each read/action traced against CP § API Surface + the IMPLEMENT. These came up empty:

1. **Client list / client detail read** — needed by the admin dashboard ("client list"), the create-job flow (pick a client), and the reset-client-password affordance ("an action off the client list or detail row"). No action anywhere returns clients: `auth` has only me · create-client · change-password · reset-client-password; `jobs` has no client read; `jobs list` can't substitute (a just-created client with zero jobs must appear). Three Slice-1 surfaces share one missing provider.
2. **Payment-schedule authoring writes** — the addendum's payment-schedule editor edits `jobs.total_cents`, `jobs.discount_cents`, and full CRUD over `payment_requests` rows (booking payment + any number of milestones, per locked decision 7). No owning action exists: `update-fields` is `contract_fields` only (and the money placeholders are explicitly read-only projections, so the money write is definitely NOT that path); nothing else on `jobs` touches money or schedule rows; `request-payment` only fires an already-authored row. The tracked Slice-1 design-pass items cover the authoring **UX** and the invariant's **enforcement point** — not the existence of the actions themselves, which is this charge's check. The platform's core-innovation surface currently has zero write providers.
3. **"Open to client" action** (`draft → negotiating`) — see the lifecycle walk (§ 3, transition 2). Actor + email described in three places; no endpoint action, no named surface affordance.
4. **Job cancellation action** — the addendum places it on the payment-schedule editor's job ("job cancellation lives on this screen's job too") and locked decision 13 + Slice 1 fully specify the semantics, but the `jobs` action enumeration has no `cancel`.
5. **Single-payment-request void** (Slice 3, direction depth) — locked decision 13 + Slice 3 prose specify it (admin-only, `pending`/`requested` only, paired-adjustment rule "naturally homed" near `request-payment`), but no void action appears in any enumeration.
6. **Change-history read** — `update-fields` "appends an `events` row with old/new", and the review UX is "Google-Docs-suggestion style" (routes the flagged party to review the change), which at direction depth implies reading what changed. No action serves `events` to any surface (whether `jobs get` embeds recent events or a separate read exists is unstated). The section-DELETE tracked item also leans on the events row being *reachable*.
7. **Pay-page invoice display read** (Slice 3, direction depth) — the payment screen shows "amount, remaining balance, discount line"; balance is always computed server-side from `payment_requests`. `checkout create-session` is documented as returning only the session client_secret, and no other action is named as the pay page's data source. Either create-session's response carries the display payload or a small read action is missing — unowned either way.
8. **Prefab section-library authoring** (Slice 2, direction depth) — the addendum names "the prefab-library authoring surface — editing the reusable section CONTENT itself" as its own screen, distinct from per-job section CRUD. The library has no data home in the nine tables (unlike the field catalog, which has a named code-module home, `api/_lib/contract-fields.ts`) and no endpoint. If the library is meant to be a code module edited by Sean/agent rather than a runtime surface, the addendum's surface framing is the misalignment; if it's a real screen, it needs a home + provider. Both docs omit — exactly the balanced-matrix class.

## 2. Orphan list B — endpoint actions with NO consuming surface

Exemptions applied per the charge: `webhook` (Stripe) · `email?_action=inbound` (Email Worker) · `health` (cron) · `google` (OAuth redirect) · `api/_lib/*` (shared code, not endpoints). Everything else traced:

| Action | Consumer | Status |
| --- | --- | --- |
| auth me | login shell / session bootstrap (Slice 0) | ✓ |
| auth create-client | create-client flow | ✓ |
| auth change-password | forced-change view | ✓ |
| auth reset-client-password | reset sibling (addendum names it) | ✓ |
| jobs create / get / list | create-job flow · negotiation form + portal · dashboard | ✓ |
| jobs update-fields / mark-reviewed / agree | contract-details form + portal fill-in (both parties) | ✓ |
| jobs update/add/delete-section | same surface, section CRUD | ✓ |
| jobs activate-signing | **no named surface** | ⚠ finding F7 |
| jobs request-payment / mark-complete | admin post-signing payment surface (addendum Slice 3) | ✓ |
| sign sign | typed-signature ceremony | ✓ |
| sign status | tracked-open split — not a finding | ✓ tracked |
| documents get | contract review PDF read (addendum Slice 2) + doc links | ✓ |
| documents generate | **no named caller** — internal-flow step or admin action? | ⚠ finding F10 |
| checkout create-session / session-status | payment screen · payment confirmation | ✓ |

**`activate-signing`**: the addendum's Slice-2 bullet lists only client-facing signing surfaces; no admin surface anywhere is named as carrying the "activate signing" affordance (the moment the whole finalization flow hinges on).
**`documents generate`**: every described generation (invoice at activation, signed PDF at sign, balance at completion) happens *inside* another action's flow. If `generate` is internal-only it isn't an endpoint action and should move out of the enumeration (or be marked machine-called); if it's a real admin action (regenerate/preview), its surface is unnamed.

## 3. Lifecycle walk — 8 states, transition by transition

| Transition | Actor | Surface | Endpoint | Verdict |
| --- | --- | --- | --- | --- |
| (create) → draft | admin | create-job flow | jobs create | ✓ |
| draft → negotiating | admin | **none named** | **none exists** | ⚠ F3 |
| negotiating → agreed | both | negotiation form / portal | jobs agree | ✓ (stale-agree tracked) |
| agreed → signing | admin | **none named** | jobs activate-signing | ⚠ F7 (surface only) |
| signing → signed | client | signature ceremony | sign sign | ✓ (first-payment edge tracked) |
| signed → active | machine (first paid) | pay screen → webhook/session-status | guarded mark-paid | ✓ exempt-machine |
| active → complete | machine (final paid) | same | same (mark-complete never sets it — correctly single-owner) | ✓ |
| any-but-complete → cancelled | admin | payment-schedule editor's job (addendum ✓) | **none exists** | ⚠ F4 |

The two ⚠-endpoint rows are the charge-3 class working as designed: both transitions are described with actor, effects, and (for open-to-client) an email, in CP's lifecycle + IMPLEMENT Slice 1 + locked decision 13 — and neither appears in any action inventory, so a two-doc comparison sails past them.

## 4. Email-send inventory walk (CP § Email Architecture)

| Send | Trigger | Link lands in | Verdict |
| --- | --- | --- | --- |
| change-review notification | update-fields / update-section flip | negotiation form / portal fill-in | ✓ |
| contract-final notice (admin) | jobs agree → agreed | admin job view | ✓ |
| signing activation + invoice PDF | activate-signing | contract review + signature ceremony | ✓ |
| signed-contract PDF | sign completion | (attachment; no action needed) | ✓ |
| payment request | sign transition · cron date-fire · request-payment | `/pay?pr=<id>` (link shape fixed Slice 2) | ✓ (session question tracked) |
| payment reminders | cron, `last_reminded_at`-deduped | `/pay` | ✓ |
| completion request + balance PDF | mark-complete · date-triggered final via cron | `/pay` | ✓ |

**Missing from the inventory**: the **open-to-client invitation** — IMPLEMENT Slice 1 specifies it ("emails the client a link to log in and fill in / review the details", PROJECT_UPDATE flow step 5), CP's send inventory omits it. Compounds F3: the send exists in one doc, its trigger action exists in none.
**Observation (flag, possibly deliberate)**: cancellation sends nothing — no client notification is specified anywhere for a cancelled job. If intentional (admin communicates out-of-band), one line saying so would keep a builder from inventing one.

## 5. Handoff-executable test — Slice-1 packet per CLAUDE_DESIGN_COLLAB

Test: could `data-flow.md` + a `data.js` mock matching real `/api` response shapes line-for-line + written UX descriptions be drafted from these docs ALONE, zero invented shapes? The exact migration SQL is a genuine strength here — every ENTITY is field-exact. The gaps are all on the action/response side.

- **Admin dashboard** — NOT draftable. Job-list rows draft cleanly from the `jobs` table; the client list has no endpoint to mock (F1). Also invented: the list envelope and whether list rows join client name.
- **Create-client flow** — draftable with one invented shape: the response (client row ✓ from table, but the one-time temp password field, and *who mints the password* — server or admin — is nowhere stated; "new temp password shown once" on the reset sibling implies server-mint, an inference not a spec).
- **Reset-client-password** — draftable by analogy to create-client; inherits the same invented response shape.
- **Create-job flow** — draftable at entity level (job row ✓); invented: the response envelope, and the seeded-fields question below.
- **Contract-details form** — mostly draftable: `contract_fields` + `contract_sections` rows are field-exact ✓, mine/theirs/pending-review states derive from `updated_by`/`pending_review_by` + role ✓. Invented: the `get` envelope (job + fields + sections + agree-state + pending events in one response? separate calls?), the write-request shapes (single-field vs batch), the shown-diff data (old/new — F6), and error behavior on concurrent edits. Plus: the mock needs CONCRETE `field_key`s, and the catalog (`api/_lib/contract-fields.ts`) is a Slice-1 deliverable that doesn't exist yet — from the docs alone every field key is an invention (see F12, an ordering note, not a flaw).
- **Payment-schedule editor** — NOT draftable. Rows draft from `payment_requests` ✓ and the running sum is client-computed ✓, but every write it fires lacks an action to mock (F2), and cancel lacks one too (F4). The kind-enum mapping is tracked ✓.
- **Client portal fill-in view** — same verdict as the contract-details form (role-filtered).
- **Notification email templates** — draftable as UX descriptions ✓ against the send inventory (once the open-to-client send is added).

Net: 2 of 8 surfaces are blocked outright (dashboard, schedule editor), and the rest are draftable at entity level with envelope/response inventions. The envelope-level inventions (list/get response shapes) are acceptable direction-depth openness **only if** they're named as seam-pin inputs — the CD protocol's whole safety property is "field names match line-for-line", which cannot survive a drafter inventing envelopes ad hoc.

## 6. Ranked findings

**F1 — HIGH — No client read provider.** Location: CP § API Surface (`auth`/`jobs` enumerations) vs addendum Slice 1. Three surfaces (dashboard client list, create-job client picker, reset-password affordance) need client rows; nothing serves them. Fix: add a client read to the enumeration — e.g. `auth` gains `list-clients`/`get-client` (admin), or a `clients` concern folded onto `jobs` — one line in CP § API Surface + a mention in IMPLEMENT Slice 1; function count unaffected (action on an existing file).

**F2 — HIGH — Payment-schedule authoring has no owning actions.** Location: CP § API Surface vs addendum Slice 1 (payment-schedule editor) + locked decision 7. Writes to `jobs.total_cents`/`discount_cents` and CRUD on `payment_requests` have no named endpoint. Fix: add to the `jobs` enumeration, direction-depth is enough — e.g. `update` (job money) · `upsert-payment`/`delete-payment` (schedule rows, Slice 1 details) — explicitly deferring shapes/UX to the already-tracked Slice-1 design pass. The pass owns the UX; the enumeration must own the actions.

**F3 — HIGH — `draft → negotiating` has no action, no surface, and its email is missing from the send inventory.** Location: CP lifecycle ("admin's explicit 'open to client' action") + IMPLEMENT Slice 1 vs CP § API Surface + § Email Architecture + addendum Slice 1. Fix: add `open-to-client` to the `jobs` enumeration; add the invitation send to CP's send inventory; name its home affordance in the addendum (dashboard job row or contract-details header — the design pass places it, the inventory just names it).

**F4 — MED-HIGH — `cancel` absent from the `jobs` enumeration.** Location: CP § API Surface vs locked decision 13 + CP lifecycle + addendum Slice 1. Semantics fully specified; action unnamed. Fix: one enumeration entry (`cancel` — admin, any state except `complete`, bulk-voids per decision 13).

**F5 — MED — Single-request void absent from any enumeration** (Slice 3 depth). Location: locked decision 13 + IMPLEMENT Slice 3 vs CP § API Surface. Fix: add `void-payment` (or fold onto `request-payment`'s file listing) to the Slice-3 line of the enumeration, marked Slice-3-detailed.

**F6 — MED — Change-history read path unnamed.** Location: IMPLEMENT Slice 1 (events old/new append; suggestion-style review) vs CP § API Surface. The write side is specified; no read side exists for any surface to show what changed. Fix: state the ownership — e.g. "`jobs get` embeds the job's recent `events`" or a `history` action — direction-depth one-liner; shapes to the design pass.

**F7 — MED — `activate-signing` has no named consuming surface.** Location: addendum inventory (Slices 1–2). Fix: name its home in the addendum (admin job/contract view once `agreed`), decision of exact placement stays with the design pass.

**F8 — MED — Prefab section library: no data home, no provider for the named authoring surface.** Location: addendum Slice 2 vs IMPLEMENT Slice 2 + data model. Fix: pick and state the home — a code-module library (mirroring `contract-fields.ts`, making the "surface" an authoring convention not a screen) or a table + admin action; one sentence in IMPLEMENT Slice 2 resolves which contract Slice 2 designs to.

**F9 — MED — Pay-page display read unowned** (Slice 3 depth). Location: addendum Slice 3 vs CP § API Surface (`checkout` returns client_secret only). Fix: one line assigning ownership (create-session response carries the invoice-display payload, or a `payment-context` read) — shapes deferred to Slice-3 detailing.

**F10 — LOW-MED — `documents generate` consumer ambiguous.** Location: CP § API Surface. Fix: mark it machine-internal (and drop from the action enumeration) or name its admin surface.

**F11 — LOW — create-client/reset response underspecified for the seam**: the one-time temp password's transport (response field) and mint ownership (server, presumably) are inferences. Fix: one clause in IMPLEMENT Slice 1 ("server mints; returned once in the create/reset response").

**F12 — LOW — ordering note, not a flaw**: the field catalog (`api/_lib/contract-fields.ts`) must exist before the CD packet is drafted, or the `data.js` mock invents field keys. Worth one line in the Slice-1 direction ("catalog authored before the CD handoff — it IS part of the contract seam").

**F13 — LOW — envelope shapes are legitimately open at direction depth but are nowhere named as seam-pin deliverables.** Fix: one line in the addendum's mandate 3 or IMPLEMENT Slice 1: "list/get/write envelopes are pinned in `data-flow.md` at the Slice-1 seam-pin, before CD builds."

**F14 — LOW — flag**: no cancellation notification email specified anywhere; if deliberate, say so.

No cross-lane (B/C) findings surfaced that aren't already covered above; nothing in the landmines ledger was contradicted by anything read, and none of the findings re-open a landmine or a locked decision.

## 7. The single most important contract risk

**The API surface's action inventory has not caught up to the negotiated-flexibility model that IS the product.** The core-innovation loop — open the job to the client, author/edit the money and the flexible schedule, cancel if it dies — is fully specified as *behavior* (locked decisions 7/13, lifecycle, Slice-1 prose) yet has **zero owning actions** in the one enumeration every builder and every CD packet will read (F1–F4 are all this one class). Because both inventories omit the same things, a surface↔endpoint comparison passes clean while the admin literally cannot drive draft→negotiating or author a schedule through any documented call. One targeted enumeration fold closes the entire class.

## 8. Verdict

**NEEDS ANOTHER PASS (NARROW)** — one class of fix (action-enumeration completeness in CP § API Surface + three naming lines in the addendum/IMPLEMENT); the data model, lifecycle ownership, send inventory (minus one row), machine-caller exemptions, and tracked-open discipline are all coherent, and no finding requires design or architecture rework.
