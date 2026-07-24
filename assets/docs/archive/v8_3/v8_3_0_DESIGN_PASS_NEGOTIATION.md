# v8.3.0 — Functionality Design Pass: Contract Negotiation / Change-Flag Flow + Field Catalog (Slice 1)

Scope of this pass: the Google-Docs-style negotiation surface for Slice 1 — how field/section changes flag the other party, how review clears them, how both-agree is computed (with the stale-agree gap closed), the edit-lock boundary, `open-to-client`, and the concrete contract-field catalog that seeds `contract_fields`, renders the negotiation form, and supplies Slice 2's template placeholders.

Grounded entirely in: `supabase/migrations/20260722061452_v8_initial_schema.sql`, IMPLEMENT line 1104, locked decisions 3/7/9/13, and the legacy placeholder map in `admin_push.py` (lines 915–952). Nothing here invents a data shape not traceable to those.

**NOT owned here** (do not build from this doc): payment-schedule authoring/validation (parallel pass), section-library CONTENT + placeholder decomposition + detailed add/delete UX (Slice 2), signing/PDF (Slice 2), visual treatment (Claude Design track), and the already-specified auth/client-account actions (create-client, change-password, reset-client-password, list-clients, get-client, the `must_change_password` 403 gate, tenant-scoping). Where those touch the negotiation surface, it is noted, not redesigned.

---

## 0. The negotiation surface: three field classes

The schema comment on `contract_fields` says "one row per {{placeholder}} value; the negotiation surface" — every placeholder is a row EXCEPT money, which IMPLEMENT line 1104 explicitly makes a read-only projection of `jobs.total_cents`/`discount_cents`. Extending that projection concept consistently, every catalog entry falls into exactly one of three classes:

- **stored** — the value's only home is `contract_fields.value`. Seeded at job creation, carries the flag/review machinery (`updated_by`, `pending_review_by`), fully in the change cycle. This is the default class.
- **projection (money)** — NOT a `contract_fields` row at all. Rendered live from `jobs.total_cents`/`discount_cents`. Read-only to BOTH parties in the field editor; the admin changes the underlying number via `jobs.update` (owned by the payment-schedule pass). The catalog lists these so the form renders a read-only row and Slice 2 has the placeholder token, but the seeder must NOT create rows for them.
- **identity snapshot** — a `stored` field whose seed DEFAULT is read from the `clients` row at job creation (via the existing `get-client` read). After seeding it behaves exactly like any stored field. This makes the contract a per-job legal snapshot of the counterparty's identity (matching the legacy `job_data.customer` model) instead of a live mirror of the mutable `clients` profile — correct for a signed document, and it sidesteps the absence of an `update-client` action (see Backend Needs).

Editability (`admin-only` vs `either-party`) is an orthogonal catalog flag enforced by the server from the catalog module, not by the DB (`contract_fields` has no role column). One shared guard reads the catalog and authorizes each `field_key` write by caller role.

---

## 1. Field state model (viewer-relative)

A `contract_fields` row exposes three signals: `value`, `updated_by ∈ {admin, client, null}`, `pending_review_by ∈ {admin, client, null}`. Invariant that always holds after any write in this design: when `pending_review_by` is non-null it is the OPPOSITE party from `updated_by` (whoever edited flags the other). A freshly-seeded field is `updated_by = null, pending_review_by = null`.

For a viewer `V` (the other party is `O`), the field's state is a pure function of `pending_review_by` relative to `V`:

- **settled** — `pending_review_by IS NULL`. No outstanding flag. (`updated_by = null` → never touched; `updated_by` set → edited earlier and already reviewed. Both read as settled; `updated_by` + the event feed are the secondary "who last touched it" signal.)
- **awaiting-their-review** — `pending_review_by = O`. I (`V`) made the last edit; it's flagged for them. `updated_by = V`.
- **needs-my-review** — `pending_review_by = V`. They made the last edit; it's flagged for me. `updated_by = O`.

Admin and client see the SAME row and derive opposite states from it: a row with `pending_review_by = 'client'` is *awaiting-their-review* to the admin and *needs-my-review* to the client. The frontend computes this from the `viewer.role` echoed in `jobs.get`.

**Transitions** (all mutations append an `events` row — see §2):

- seed → `settled` (value = default, both flags null).
- `V` edits (`update-fields`): `value := new`, `updated_by := V`, `pending_review_by := O`. Now *awaiting-their-review* for V / *needs-my-review* for O.
- `O` clears it (`mark-reviewed`): `pending_review_by := null`. `updated_by` stays `V`. Back to *settled* for both.
- `V` edits again while its own flag is still pending (`pending_review_by = O`): `value := new`, `updated_by := V`, flag stays `O` (idempotent on the flag), a new event records the further change.
- **Counter-edit** — a row is *needs-my-review* for `V` (`pending_review_by = V`, `updated_by = O`) and `V`, instead of `mark-reviewed`, EDITS it: `value := new`, `updated_by := V`, `pending_review_by := O`. The counter-edit implicitly supersedes the pending review (overwriting IS accepting-then-changing) and flips the flag back to `O`. No separate `mark-reviewed` needed. This is the Google-Docs suggestion counter-loop.

There is no rigid turn-taking: either party may edit any either-party field at any writable status regardless of who edited last (IMPLEMENT: "no enforced back-and-forth ordering; the review flags + emails are the whole coordination mechanism").

---

## 2. The change → flag → review cycle

### Who may write which field, in which status

Write authorization is the conjunction of THREE checks, all server-side:

1. **Status gate** (§4): writable only in `draft` (admin only) and `negotiating` (both parties); at `agreed` a write is accepted and reverts status to `negotiating`; at `signing` and beyond it is hard-rejected `409`.
2. **Tenant gate**: a client-role caller is scoped to their own client's jobs (existing `requireJobAccess` helper); a client cannot touch another client's job, and cannot see/write a `draft` job at all.
3. **Field-class gate** (from the catalog): `admin-only` fields reject client writes `403`; `projection` (money) keys reject ALL `update-fields` writes `400` (they are not `contract_fields` rows — money changes go through `jobs.update`).

### Who may `mark-reviewed` what

Only the party the flag points at. `mark-reviewed` by party `P` is valid only for rows where `pending_review_by = P`; a request naming a row not flagged for `P` is a silent no-op for that row (not an error for the batch). Admin clears `pending_review_by = 'admin'` rows; client clears `pending_review_by = 'client'` rows (within their tenant scope). `mark-reviewed` sets `pending_review_by := null` and leaves `value` and `updated_by` untouched.

### Exact `events` row shapes

`events` columns: `job_id`, `actor ∈ {admin, client, system}`, `type text`, `payload jsonb`. The `type` vocabulary is a code convention (no DB enum — see Backend Needs). `actor` = the acting role.

- **Field change** (`update-fields`, one event per changed field):
  `type = 'field_changed'`
  `payload = { "field_key": <key>, "old_value": <prev|null>, "new_value": <new>, "pending_review_by": <other-party> }`
- **Field review** (`mark-reviewed`, one event per cleared field):
  `type = 'field_reviewed'`
  `payload = { "field_key": <key>, "reviewed_change_by": <updated_by>, "value": <current value> }`
- Section variants (§6): `'section_added'`, `'section_changed'`, `'section_deleted'`, `'section_reviewed'`.
- Money (owned by the payment-schedule pass, listed here because §3/§4 depend on it): `'money_changed'` with `payload = { "old_total_cents", "new_total_cents", "old_discount_cents", "new_discount_cents" }`.
- Status/lifecycle: `'job_created'`, `'opened_to_client'`, `'agreed'` (per-party assent), `'status_changed'` (`payload = { "from", "to" }`).

The **content-change set** — events that count as a substantive change of the contract, load-bearing for §3 and §4 — is exactly:
`{ field_changed, section_changed, section_added, section_deleted, money_changed }`.
`field_reviewed` / `section_reviewed` / `agreed` / `opened_to_client` / `job_created` / `status_changed` are NOT content changes (a review clears a flag; it does not re-open the contract).

---

## 3. Both-agree semantics — the stale-agree gap CLOSED

**Do not build the literal "both agree events present + zero pending flags" rule.** It certifies `agreed` even when one party never assented to the other's latest change (A agrees → B edits → A reviews without re-agreeing → B agrees → naive rule fires).

### Decision: agrees must postdate the last content change (option a), implemented via a computed `last_change_at`. This subsumes option (b) — the last change invalidates ALL prior agrees, so both parties must re-assent to the final state.

### How "agreed" is computed (from `events`, no schema change)

The IMPLEMENT already stores per-party assent as `agreed` events, and `events` is append-only — so agreement is a pure read over `events` + a scan of live pending flags. Define, for a job:

- `LC = last_change_at` = `max(created_at)` over `events` whose `type` is in the content-change set (§2). If none, treat as the job's creation time.
- For party `P`, `agreed_at(P)` = `created_at` of `P`'s most recent `agreed` event, or `null`.
- **`agreed_now` ⟺** for BOTH `P ∈ {admin, client}`: `agreed_at(P)` is non-null AND `agreed_at(P) > LC`, AND no live `contract_fields` OR `contract_sections` row has a non-null `pending_review_by`.

The postdate clause is load-bearing; the zero-pending clause is implied by it (a pending flag means a content change newer than any pre-flag agree) but is kept as an explicit, cheap backstop and makes intent legible.

Walk the canonical gap: A agrees at t1 → B edits (`field_changed` at t2, LC=t2) → A `mark-reviewed` at t3 (no content change, LC still t2) → B agrees at t4. Check: `agreed_at(B)=t4 > t2` ✓, but `agreed_at(A)=t1 > t2` ✗ → NOT agreed. A must re-agree (`agreed_at(A) → t5 > t2`). Correct.

### The `agree` action and the flip to `jobs.status = 'agreed'`

`agree` is the SINGLE owner of the `negotiating → agreed` transition. On `agree` by caller `P`:

1. **Reject `409` if `P` has any `pending_review_by = P` row** (fields or sections) — you cannot assent to a state you have not reviewed. Response names the outstanding items so the UI routes the user to them.
2. Append `{ actor: P, type: 'agreed', payload: {} }`.
3. Recompute `agreed_now`. Because step 1 guarantees the OTHER party is the only one who could still hold flags, and any content change would have advanced `LC` past the just-written agree, `agree` is always the completing action — `mark-reviewed` alone never reaches `agreed`.
4. If `agreed_now` AND `status = 'negotiating'`: set `status := 'agreed'` (append `status_changed`), and **email the admin** (Sean) that both parties agreed and the job is ready for `activate-signing`. Idempotent: calling `agree` on an already-`agreed` job is a success no-op.

No dedicated column is required. If per-request recomputation ever costs (it will not at this scale — a handful of events per job), a cached `jobs.agreed_at` marker could memoize it; noted as optional in Backend Needs, not built.

---

## 4. Edit-lock boundary

**Writable statuses for field/section/money writes:**

| status                                         | field/section writes                    | note                                        |
| ---------------------------------------------- | --------------------------------------- | ------------------------------------------- |
| `draft`                                        | admin only                              | client has no visibility yet (§5)           |
| `negotiating`                                  | both (per field class)                  | the normal negotiation window               |
| `agreed`                                       | accepted → **reverts to `negotiating`** | the owned NINTH transition                  |
| `signing`                                      | **hard reject `409`**                   | contract is write-frozen for PDF generation |
| `signed` / `active` / `complete` / `cancelled` | **hard reject `409`**                   | terminal-for-editing                        |

### Decision at `agreed`: revert `agreed → negotiating` (the owned ninth transition)

A legal field/section/money write arriving while `status = 'agreed'` is ACCEPTED; the handler additionally sets `status := 'negotiating'` (append `status_changed`), sets the change's `pending_review_by` on the other party as normal, and emails them. Rationale: `agreed` is a soft milestone (both assented), and either party reopening one point before signing is ordinary. Hard-rejecting would dead-end the UX ("we're agreed but I need one tweak → stuck"). Reverting is safe because §3's invalidation already handles the bookkeeping — the new change advances `LC`, so both agrees are stale and both must re-assent regardless. The revert is owned jointly by `update-fields`, `update-section`, `add-section`, `delete-section`, and `jobs.update` (money) — any of them, when it fires at `status = 'agreed'`, performs the revert.

This is the ninth `jobs.status` transition, previously unstated: **`agreed → negotiating`**, owner = "any accepted content write while agreed."

### Decision at `signing` and beyond: hard freeze

Once the admin calls `activate-signing` (Slice 2), PDFs generate against a frozen snapshot; a write must never race the render or invalidate a document a party is signing. So `signing` and every later status hard-reject writes. There is no `signing → negotiating` reopen in this design — to change a signing contract the admin `cancel`s (locked decision 13) and re-creates, or a future explicit-reopen action is added deliberately.

### The freeze is airtight because `activate-signing` requires `status = 'agreed'`

`activate-signing` (Slice-2-owned action; its precondition is pinned HERE) may only run from `status = 'agreed'`. Combined with the two rules above: (1) to reach `agreed` both parties assented to the exact current state with zero pending flags and no newer change (§3); (2) any post-agreement edit reverts to `negotiating`, so you cannot be at `agreed` with an unassented change; (3) the instant status becomes `signing`, all writes reject. Therefore the PDFs always render against a write-frozen, both-assented contract — with no continuous lock needed, just the status gate.

---

## 5. `open-to-client` — `draft → negotiating` + invitation

Action `open-to-client` on `/api/jobs`, **admin-only**.

- **Guard**: admin role; job must be `status = 'draft'` (any other status → `409` no-op). Draft is the admin's private staging state.
- **Effect**: `status := 'negotiating'`; append `{ actor: 'admin', type: 'opened_to_client', payload: {} }` + `status_changed`; send the invitation email to `clients.email` (Resend, `template_key: 'invite'`), logged to `email_log`. The email is a link to log in and review/fill the contract — **no password in it** (locked decision 3: credential delivery is out-of-band; Sean hands the login + temp password to the client himself).
- **Client visibility before vs after** (a tenant-scoping rule this pass pins):
  - **Before (`draft`)**: the client has NO access. Client-role `jobs.list` / `jobs.get` must EXCLUDE `draft` jobs for that client server-side; a client hitting a draft job's id gets `404`/`403`. A draft job is invisible even if the client somehow knows the id.
  - **After (`negotiating`+)**: the job appears in the client's `jobs.list` and `jobs.get` returns the full negotiation payload (§8). The client may now edit either-party fields, add/edit/delete sections, `mark-reviewed`, and `agree`.
  - Client-visible status set = `{ negotiating, agreed, signing, signed, active, complete, cancelled }` (everything except `draft`). A `cancelled` job stays visible to the client read-only as record.

---

## 6. Section change-flag mechanic (negotiation-time only)

Sections reuse the fields' flag/review/events machinery. `contract_sections` carries the same `updated_by` + `pending_review_by`, plus `position` (non-unique, presentational), `title`, `body`, `is_edited`. **In scope here: only the negotiation-time flag/review semantics.** OUT of scope (Slice 2): the section-library CONTENT, the `{{placeholder}}` decomposition of bodies, and the detailed add/delete/reorder UX. This pass pins the mechanic those will build on.

Three actions (enumerated as `update-section`, `add-section`, `delete-section`), each either-party, each subject to the §4 status gate and §2 tenant gate:

- **`add-section`** — insert a row with a newly-minted `section_key` (unique within the job; the key-minting detail and body template are Slice 2), `title`, `body`, `position`. Set `is_edited := true`, `updated_by := caller`, `pending_review_by := other`. Append `{ type: 'section_added', payload: { section_key, title, position } }`. Email the other party.
- **`update-section`** — update `title` and/or `body` (and/or `position` — reorder is presentational and `position` is non-unique, so no swap-collision hazard, unlike `payment_requests`). Set `is_edited := true`, `updated_by := caller`, `pending_review_by := other`. Append `{ type: 'section_changed', payload: { section_key, old_title?, new_title?, old_body?, new_body? } }` (only the changed sub-fields; bodies may be long — the event stores full old/new for parity with fields, flagged as a size consideration in Backend Needs). Email the other party. State transitions and counter-edit behave exactly as for fields (§1).
- **`delete-section`** — a REAL row delete (schema comment: "A delete is a real row delete; negotiation history lives in events"). The row is gone, so there is **no `pending_review_by` to set** — the deletion's review rides its event + the email. Append `{ type: 'section_deleted', payload: { section_key, title, position, body_snapshot } }` (snapshot the content so it is reviewable and re-addable), `actor = caller`. Email the other party.

### The DELETE review path (the exception)

Because `events` is append-only and the row is gone, a deletion **cannot carry a blocking per-row review flag**. Decision for negotiation-time: **a deletion notifies (event + email) but creates no outstanding `pending_review_by` obligation**; the other party's recourse is to `add-section` it back (which flags the deleter) or raise it out-of-band. This keeps the pending-flag set well-defined over LIVE rows only, which §3 relies on (a deletion can never leave a dangling pending flag that would wedge the agreement predicate).

The safety net is §3 itself: `section_deleted` IS in the content-change set, so a deletion advances `LC` and invalidates BOTH parties' prior agrees — the job cannot reach `agreed` (and therefore cannot be signed) until both parties re-assent to the post-deletion state. So a deletion carries no per-row review task but still blocks finalization until acknowledged-by-re-agreement. Slice 2 may add a soft-delete column to give deletions a first-class reviewable row — a deliberate schema change, flagged there (schema comment already anticipates it), not made here.

`section_reviewed` (clearing a live section's flag) is the section analogue of `field_reviewed`: `payload = { section_key, reviewed_change_by, ... }`, only valid for rows where `pending_review_by = caller`.

---

## 7. The contract-field CATALOG (first cut for Sean's review)

> **⬆ REVISED by Sean (2026-07-22) — `packet/contract-fields.catalog.md` is now authoritative (19 fields).** Changes: merged `project_scope_summary` + `project_scope_full` → one client-readable `project_scope` (deliverables rendered prominently); dropped `work_end` (a completion target is a milestone, not a field); `project_title` → read-only projection from `jobs.title`; `client_email` → admin-only; address kept structured with the form using autocomplete/lookup. The first-cut below is retained as the design rationale.

The shared module `api/_lib/contract-fields.ts` (mirrored to the frontend) defines every `field_key`. Job creation seeds `contract_fields` rows for every **stored** / **identity** entry (NOT the **projection** entries); the negotiation form renders from this list in `order`; Slice 2's template placeholders are `{{field_key}}` drawn from this list — never invented separately. `field_key` is flat `snake_case` (the legacy dotted `customer.business` keys are flattened). Column meaning: **class** = stored / identity / projection (§0); **edit** = either-party / admin-only; **req** = required to reach signing (validated at `activate-signing`, Slice 2 — NOT continuously).

### Counterparty identity (seeded from the `clients` row at job creation; per-job legal snapshot)

| order | field_key                | label                                 | type  | class    | edit         | req |
| ----- | ------------------------ | ------------------------------------- | ----- | -------- | ------------ | --- |
| 10    | `client_name`            | Client full / legal name              | text  | identity | either-party | yes |
| 20    | `client_business`        | Client business name                  | text  | identity | either-party | no  |
| 30    | `client_title`           | Client title / role                   | text  | identity | either-party | no  |
| 40    | `client_email`           | Client email (as printed on contract) | email | identity | either-party | yes |
| 50    | `client_phone`           | Client phone                          | tel   | identity | either-party | no  |
| 60    | `client_address_line1`   | Street address                        | text  | identity | either-party | no  |
| 70    | `client_address_city`    | City                                  | text  | identity | either-party | no  |
| 80    | `client_address_state`   | State / region                        | text  | identity | either-party | no  |
| 90    | `client_address_postal`  | Postal code                           | text  | identity | either-party | no  |
| 100   | `client_address_country` | Country                               | text  | identity | either-party | no  |

### Contractor identity (admin-only)

| order | field_key               | label                 | type | class    | edit       | req |
| ----- | ----------------------- | --------------------- | ---- | -------- | ---------- | --- |
| 110   | `contractor_legal_name` | Contractor legal name | text | identity | admin-only | yes |

`contractor_legal_name` seeds from `jobs.contractor_legal_name` (schema default `'Sean August Horvath'`). Other contractor identity (business name, address) is template-static in Slice 2, not a per-job field.

### Project scope

| order | field_key               | label                    | type     | class  | edit         | req |
| ----- | ----------------------- | ------------------------ | -------- | ------ | ------------ | --- |
| 120   | `project_title`         | Project name             | text     | stored | either-party | yes |
| 130   | `project_scope_summary` | Scope summary (one line) | text     | stored | either-party | yes |
| 140   | `project_scope_full`    | Full scope / description | textarea | stored | either-party | yes |
| 150   | `deliverables`          | Deliverables             | textarea | stored | either-party | yes |

`project_title` seeds from `jobs.title` at creation (the admin's internal job title becomes the contract's default project name; they may legitimately diverge afterward).

### Dates & legal

| order | field_key            | label                      | type | class  | edit         | req |
| ----- | -------------------- | -------------------------- | ---- | ------ | ------------ | --- |
| 160   | `work_start`         | Work start date            | date | stored | either-party | yes |
| 170   | `work_end`           | Target completion date     | date | stored | either-party | no  |
| 180   | `legal_jurisdiction` | Governing-law jurisdiction | text | stored | either-party | yes |

Decision (a genuine fork): `work_start` / `work_end` / `legal_jurisdiction` are negotiated as **stored** `contract_fields` (text), because that is the only place the flag/review machinery lives and these are genuinely two-way negotiable ("can we push the start date?"). The typed `jobs.work_start` / `jobs.work_end` / `jobs.legal_jurisdiction` columns are the FREEZE-TIME canonical copy — written (with `text → date` parse) at `activate-signing`, then the contract is write-frozen so they cannot drift. Until freeze those columns stay null and nothing reads them. Rejected alternative: edit them as admin-only `jobs.update` columns outside the flag cycle — rejected because it breaks the uniform two-way review model (a client couldn't flag a start-date change) and contradicts IMPLEMENT's "both parties edit contract_fields."

### Money (read-only projection — never a `contract_fields` row)

| order | field_key   | label                | type  | class      | edit      | req |
| ----- | ----------- | -------------------- | ----- | ---------- | --------- | --- |
| 200   | `subtotal`  | Subtotal (gross)     | money | projection | read-only | —   |
| 210   | `discount`  | Discount             | money | projection | read-only | —   |
| 220   | `total_due` | Total due (net owed) | money | projection | read-only | —   |

`subtotal ← jobs.total_cents`, `discount ← jobs.discount_cents`, `total_due ← jobs.total_cents − jobs.discount_cents`. Rendered read-only to BOTH parties in the editor; the admin changes the underlying numbers via `jobs.update` (payment-schedule pass). The seeder creates NO rows for these; the Slice-2 generator fills `{{subtotal}}`/`{{discount}}`/`{{total_due}}` from `jobs`, not from `contract_fields`. Per-payment amounts, nicknames, due dates, `amount_paid`, `amount_due` (legacy `price1/price2.*`) are NOT in this catalog — they belong to the payment-schedule pass and `payment_requests`.

### Fields flagged for Sean's review

- **`deliverables` vs `project_scope_full`** — the task lists deliverables explicitly, but legacy folded deliverables into scope. Kept separate; collapse if the contract body treats them as one.
- **Address decomposition** — kept as five keys to match legacy placeholders and give clean tokens; could collapse to a single multiline `client_address`. `clients.address` is `jsonb`, so seeding maps its keys onto these five.
- **`client_email` as an either-party contract field** — this is the email PRINTED ON THE CONTRACT and is decoupled from `clients.email` (the login / mail-association / Stripe-receipt address). A client editing it here must NOT change `clients.email` (see Backend Needs). Consider making it admin-only if the decoupling is confusing.
- **`project_title` duplicating `jobs.title`** — intentional (internal label vs contract-facing name); confirm you want both.
- **`work_end` optional** — many design engagements are open-ended; set required if every contract must carry an end date.

---

## 8. Seam data shapes

Field names match the schema line-for-line. All money is `int` cents. Envelopes below are the negotiation seam; the CD `data.js` mock and Slice-2 generator build to them.

### `jobs.get` (embedded surface)

Admin gets any job; client gets only their own non-`draft` jobs (§5).

```json
{
  "job": {
    "id": "job_…", "client_id": "cus_…", "title": "…", "status": "negotiating",
    "total_cents": 0, "discount_cents": 0,
    "work_start": null, "work_end": null, "legal_jurisdiction": null,
    "contractor_legal_name": "Sean August Horvath",
    "created_at": "…", "updated_at": "…"
  },
  "client": {
    "id": "cus_…", "name": "…", "business": "…", "title": "…",
    "email": "…", "phone": "…", "address": { "line1": "…", "city": "…", "state": "…", "postal_code": "…", "country": "…" }
  },
  "money": {
    "subtotal_cents": 0, "discount_cents": 0, "total_due_cents": 0
  },
  "contract_fields": [
    { "field_key": "client_name", "value": "…", "updated_by": "client", "pending_review_by": "admin", "updated_at": "…" }
  ],
  "contract_sections": [
    { "section_key": "…", "position": 0, "title": "…", "body": "… {{placeholders}} …",
      "is_edited": true, "updated_by": "admin", "pending_review_by": "client", "updated_at": "…" }
  ],
  "events": [
    { "id": 123, "actor": "client", "type": "field_changed",
      "payload": { "field_key": "client_business", "old_value": "…", "new_value": "…", "pending_review_by": "admin" },
      "created_at": "…" }
  ],
  "payment_requests": [],
  "viewer": { "role": "admin" }
}
```

Notes: `money.*` are the projection catalog rows (§7) — the form binds the read-only money fields here, NOT from `contract_fields`. `client.*` supplies identity-field DEFAULTS/display and comes from the existing `get-client` read. `events` is newest-first, capped (e.g. last 50). `payment_requests[]` is embedded but its shape is owned by the payment-schedule pass. `viewer.role` drives the §1 viewer-relative state computation.

### `update-fields` (POST `/api/jobs?_action=update-fields`)

```json
// request (batch; one event per changed field)
{ "job_id": "job_…", "fields": [ { "field_key": "work_start", "value": "2026-08-01" } ] }
```
```json
// response
{ "ok": true, "job_id": "job_…", "status": "negotiating",
  "fields": [ { "field_key": "work_start", "value": "2026-08-01", "updated_by": "client", "pending_review_by": "admin", "updated_at": "…" } ],
  "events": [ { "id": 124, "actor": "client", "type": "field_changed",
    "payload": { "field_key": "work_start", "old_value": null, "new_value": "2026-08-01", "pending_review_by": "admin" }, "created_at": "…" } ] }
```
Server sets `updated_by = caller`, `pending_review_by = other`. Rejects admin-only keys from a client (`403`), projection keys from anyone (`400`), non-writable status (`409`) — or, at `agreed`, accepts and returns `status: "negotiating"` (the §4 revert). Response echoes `status` precisely so the UI sees a revert.

### `mark-reviewed` (POST `/api/jobs?_action=mark-reviewed`)

```json
// request — fields and/or sections
{ "job_id": "job_…", "fields": [ "client_business" ], "sections": [ ] }
```
```json
// response
{ "ok": true, "job_id": "job_…",
  "reviewed": { "fields": [ "client_business" ], "sections": [ ] },
  "events": [ { "id": 125, "actor": "admin", "type": "field_reviewed",
    "payload": { "field_key": "client_business", "reviewed_change_by": "client", "value": "…" }, "created_at": "…" } ] }
```
Clears `pending_review_by` only where it equals the caller; other-party or already-null rows are silently skipped (not errors).

### `agree` (POST `/api/jobs?_action=agree`)

```json
// request
{ "job_id": "job_…" }
```
```json
// success — agreement completed
{ "ok": true, "job_id": "job_…", "status": "agreed", "agreed": true, "agreed_at": "…" }
```
```json
// success — assent recorded, still waiting on the other party (or a re-agree)
{ "ok": true, "job_id": "job_…", "status": "negotiating", "agreed": false, "awaiting": "other_party" }
```
```json
// rejected — caller has unreviewed changes
// HTTP 409
{ "ok": false, "error": "must_review_first",
  "pending": { "fields": [ "legal_jurisdiction" ], "sections": [ ] } }
```
On the flip to `agreed`, the server emails the admin (`template_key: 'contract_agreed'`).

### `open-to-client` (POST `/api/jobs?_action=open-to-client`, admin-only)

```json
// request
{ "job_id": "job_…" }
```
```json
// response
{ "ok": true, "job_id": "job_…", "status": "negotiating",
  "email": { "to": "client@…", "template_key": "invite", "message_id": "…" } }
```
`409` if the job is not in `draft`.

---

## Backend needs surfaced

Each: **surface · what's needed · why.**

1. **`clients` profile · no `update-client` action exists · the contract needs `business`/`title`/`phone`/`address`, but the only client-write is `create-client`.** Resolved in-design by snapshotting identity into per-job **identity** `contract_fields` (either-party editable), so no new action is strictly required for the contract to be correctable. Flag: if the reusable profile / Stripe customer must be corrected post-create (e.g. a wrong address that Stripe should also carry), an admin `update-client` is still needed. Also: `create-client` should capture `business`/`title`/`phone`/`address` so the identity fields seed with good defaults (else they seed blank and are filled during negotiation).

2. **`contract_fields` · no per-field editability/projection column · the `admin-only` vs `either-party` and `read-only projection` distinctions live only in `api/_lib/contract-fields.ts`.** The DB will store any write to any `field_key`; the catalog-driven guard is the ONLY protection. Need: one centralized helper that reads the catalog and authorizes each `field_key` write by role, used by BOTH `update-fields` and the seeder. Implementation invariant, not a schema change.

3. **Money placeholders · projection catalog rows have no `contract_fields` rows · `{{subtotal}}`/`{{discount}}`/`{{total_due}}` must be filled from `jobs`, not `contract_fields`.** Need: the seeder must skip `class = projection` entries, and the Slice-2 generator must source those placeholders from `jobs.total_cents`/`discount_cents`. Honored via the `class` flag; the generator must read it.

4. **Section deletion · no durable "acknowledged" state · `events` is append-only and `delete-section` removes the row, so a deletion cannot carry a blocking per-row review flag.** Resolved by: deletion notifies (event + email) and relies on §3's `last_change_at` invalidation to block `agreed` until both re-assent. If a first-class BLOCKING review of deletions is wanted, Slice 2 needs a **soft-delete column** on `contract_sections` (`deleted_at` + retained `pending_review_by`) — a deliberate schema change flagged for Slice 2 (the schema comment already anticipates it).

5. **`events.type` · no DB enum/constraint · `type` is free `text`.** The vocabulary (`field_changed`, `field_reviewed`, `section_*`, `money_changed`, `agreed`, `opened_to_client`, `job_created`, `status_changed`) is a code convention only. Need: keep the type strings + the content-change set in a shared constant so producers (`jobs`) and consumers (the agreement predicate, the change feed) cannot drift. No DB enforcement needed, but the constant is load-bearing for §3.

6. **`money_changed` event · owned by the payment-schedule / `jobs.update` action, but the negotiation predicate depends on it · a price change after agreement must force re-agreement.** Need: `jobs.update` (money) MUST append a `money_changed` event (counted in the content-change set) AND perform the §4 `agreed → negotiating` revert. This pass specifies only that interaction; the action's shape/UX is the payment-schedule pass's.

7. **Freeze-time canonicalization · `work_start`/`work_end`/`legal_jurisdiction` negotiated as text `contract_fields` but typed `jobs` columns exist · the columns give the PDF/record a typed value.** Need: `activate-signing` (Slice 2) copies field → column with a `text → date` parse; the `type: 'date'` catalog flag + a client-side date picker should keep the text parseable, and freeze validates (a garbage date blocks activation). Until freeze the columns stay null and nothing reads them.

8. **`client_email` decoupling · the contract-display email (identity `contract_field`) is separate from `clients.email` (login / mail-association / Stripe receipt).** Need (implementation invariant): inbound-mail association by from-addr and Stripe `receipt_email` must use `clients.email`, NEVER the `client_email` contract field — so a client editing the printed email does not misroute mail or receipts.

9. **Agreement recomputation · computed from `events` on every `agree` · fine at this scale.** Optional: a cached `jobs.agreed_at` / `jobs.last_change_at` pair would memoize the predicate. Not built (events per job are few); noted only so a later reviewer knows it was a considered, deliberate non-decision.

---

*Design pass for Slice 1 negotiation. Field catalog is a first cut for Sean's review — the flagged fields in §7 are the open calls.*
