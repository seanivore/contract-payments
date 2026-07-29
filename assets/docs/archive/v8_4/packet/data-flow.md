# data-flow.md — Slice 1 Contract Seam (Clients & negotiation)

**Packet v8.4.1** — same stamp on every file in this packet.

**For Claude Design: design TO this; do NOT implement it.** This is the entity / field / action contract for the Slice-1 admin console + client portal. The `data.js` mock in this packet realizes it — every field name here matches the real `/api` response line-for-line, so the mock arrays later swap for real responses without touching markup. Handback tags: **PORTABLE** (`*.html`, `*-app.js`, `portal.js/css`) · **SEAM** (`data.js` — port added helpers/fields, never the mock rows) · **SANDBOX-ONLY** (the fake-backend shim + commented `<script>` lines).

**This document is complete on its own** — every entity, field, and action envelope you need to design against the contract is here; you never have to open another file (the field set is also itemized in `contract-fields.catalog.md`, and `data.js` realizes these shapes as a mock). Field names below are the real API's names verbatim; all money is integer cents. *(For the Claude Code side: these shapes trace to the DB schema + the Slice-1 functionality-design passes.)*

## Computed, never stored (the mock must COMPUTE these, not hardcode-and-persist)

- **`money`** `{ subtotal_cents, discount_cents, total_due_cents }` — from `jobs.total_cents` / `discount_cents` (`total_due = total − discount`). The contract form's read-only money fields bind here.
- **`schedule_summary`** `{ total_cents, discount_cents, net_owed_cents, scheduled_cents, delta_cents, balanced, paid_cents, void_cents, row_count }` — from `payments[]` + `jobs`. The payment editor's live balance meter binds here. (`total_due_cents` in `money` == `net_owed_cents` here — same value, two surfaces.)
- **viewer-relative field/section state** — a pure function of `pending_review_by` vs `viewer.role`: `null` = settled · `== viewer` = *needs-my-review* (the other party changed it) · `== other` = *awaiting-their-review* (I changed it).
- **`agreement`** `{ last_content_change_at, admin_agreed_at, client_agreed_at, agreed }` — from `events`: `*_agreed_at` = each party's latest `agreed` event (null if none); `agreed` ⟺ both parties' latest `agreed` events postdate the last content change AND zero live pending flags. Returned as a block in `jobs.get` (sample below); it drives the "I'm done making edits" / "Are you still done making edits?" surface prompts.
- **`onboarding_state` / `email_delivery` / `last_sign_in_at`** — the console's per-client onboarding view, derived from the `clients` timestamps and GoTrue's `last_sign_in_at`. Never stored as an enum: `completed` if `setup_completed_at` is set, else `expired` if the token's expiry has passed, else `reminded` if a reminder was sent, else `invited` if a token hash exists, else `not_started`.

## ID note — settled (Sean-confirmed 2026-07-22)

Each `payment_requests.id` is a **fresh unique** `pay_` id per row, minted server-side. The older "shared stem per job docs" phrasing predates the corrected many-milestones model (locked decision 7); `id` is the PK, so a single shared `pay_<stem>` cannot be every row's PK — the shared `pay_` family stem is vestigial for the schedule. (`jobs.id` = `job_<stem>`, `clients.id` = `cus_<stem>` are unchanged; a client's stem is never a job's stem — one client owns many jobs.) The mock uses distinct `pay_*` ids per row to reflect this.

## Entities (field names = DB columns)

- **clients** — `id` (`cus_…`), `auth_user_id`, `name`, `business`, `title`, `email`, `phone`, `ein`, `address` (`{line1, city, state, postal_code, country}`), `stripe_customer_id`, `created_at`, `updated_at`.
- **jobs** — `id` (`job_…`), `client_id`, `title`, `status` (`draft|negotiating|agreed|signing|signed|active|complete|cancelled`), `total_cents`, `discount_cents`, `work_start`, `legal_jurisdiction`, `contractor_legal_name`, `created_at`, `updated_at`. *(No `work_end` — a completion target is just a milestone in the payment schedule.)*
- **contract_fields** — pk `(job_id, field_key)`; `value`, `updated_by` (`admin|client`), `pending_review_by` (`admin|client|null`), `updated_at`. `field_key` set = the catalog.
- **contract_sections** — pk `(job_id, section_key)`; `parent_key` (`null` = top-level section, else the parent's `section_key` — the contract is a 2-tier tree stored as rows), `position`, `title`, `body` (has `{{placeholders}}`), `is_edited`, `updated_by`, `pending_review_by`, `updated_at`. **`position` is scoped WITHIN a tier**: sibling order = rows sharing `(job_id, parent_key)`, ordered `(position asc, section_key asc)` — the tie-break is pinned so ordering is always deterministic. Numbering (`1.` / `1.1`) is COMPUTED from the tree, never stored. (The seeded library is 24 rows; library CONTENT is Slice 2 — the flag/review mechanic and the tree CRUD are Slice 1.)
- **payment_requests** — `id` (`pay_…`, unique per row), `job_id`, `position`, `amount_cents`, `kind` (column allows `deposit|scheduled|completion|final`; **only `deposit` and `scheduled` are authorable from the UI** — `completion` and `final` are set server-side in later slices, so never offer them as choices), `milestone`, `trigger_type` (`date|manual`), `due_date`, `status` (`pending|requested|paid|void`), `stripe_checkout_session_id`, `stripe_payment_intent_id`, `receipt_url`, `requested_at`, `paid_at`, `last_reminded_at`, `created_at`, `updated_at`.
- **events** — `id`, `job_id`, `actor` (`admin|client|system`), `type`, `payload` (jsonb), `created_at`. Type vocabulary: `job_created`, `opened_to_client`, `field_changed`, `field_reviewed`, `field_rejected`, `section_added`, `section_changed`, `section_deleted`, `section_reviewed`, `section_rejected`, `money_changed`, `payment_upserted`, `payment_deleted`, `agreed`, `status_changed`. The **content-change set** (invalidates prior agrees; drives the session digest) = `{field_changed, section_added, section_changed, section_deleted, money_changed, payment_upserted, payment_deleted, field_rejected, section_rejected}` — schedule edits and rejects change the contract that will be signed, so they revert `agreed → negotiating` like every other content write. The **digest-worthy set** adds `field_reviewed`, `section_reviewed`, and `agreed` on top of the content changes — approvals and the done-declaration ride the session digest even though they do not invalidate agreement — and a session with NO digest-worthy action sends no email at all.
- *(Slice 2/3, not in the Slice-1 UI: `signatures`, `documents`, `email_log`.)*

## Read — `GET jobs.get` (the negotiation surface, one call)

Admin gets any job; a client gets only their OWN non-`draft` jobs.

```json
{
  "job": { "id": "job_7q4r9t", "client_id": "cus_ab12cd", "title": "Marketing site build",
    "status": "negotiating", "total_cents": 500000, "discount_cents": 50000,
    "work_start": null, "legal_jurisdiction": null,
    "contractor_legal_name": "Sean August Horvath",
    "created_at": "2026-07-22T06:14:52Z", "updated_at": "2026-07-22T06:20:00Z" },
  "client": { "id": "cus_ab12cd", "name": "Dana Reyes", "business": "Reyes Studio", "title": "Owner",
    "email": "dana@reyes.studio", "phone": "+1 555 0100",
    "address": { "line1": "12 Main St", "city": "Austin", "state": "TX", "postal_code": "78701", "country": "US" } },
  "money": { "subtotal_cents": 500000, "discount_cents": 50000, "total_due_cents": 450000 },
  "contract_fields": [
    { "field_key": "client_name", "value": "Dana Reyes", "updated_by": "client", "pending_review_by": "admin", "updated_at": "…" }
  ],
  "contract_sections": [
    { "section_key": "services_compensation", "parent_key": null, "position": 10, "title": "Services and Compensation",
      "body": "The Company retained the Freelancer. This Agreement ascribes the terms under which the Freelancer will produce the agreed deliverables (the \"DELIVERABLES\").",
      "is_edited": false, "updated_by": null, "pending_review_by": null, "updated_at": "…" },
    { "section_key": "scope", "parent_key": "services_compensation", "position": 10, "title": "Scope of Work",
      "body": "The agreed scope of work is:\n\n{{project_scope}}",
      "is_edited": true, "updated_by": "admin", "pending_review_by": "client", "updated_at": "…" }
  ],
  "payments": [
    { "id": "pay_9x2k1", "job_id": "job_7q4r9t", "position": 1, "amount_cents": 200000, "kind": "deposit",
      "milestone": "Booking payment", "trigger_type": "manual", "due_date": null, "status": "pending",
      "stripe_checkout_session_id": null, "stripe_payment_intent_id": null, "receipt_url": null,
      "requested_at": null, "paid_at": null, "last_reminded_at": null, "created_at": "…", "updated_at": "…" }
  ],
  "schedule_summary": { "total_cents": 500000, "discount_cents": 50000, "net_owed_cents": 450000,
    "scheduled_cents": 450000, "delta_cents": 0, "balanced": true, "paid_cents": 0, "void_cents": 0, "row_count": 2 },
  "agreement": { "last_content_change_at": "2026-07-22T06:20:00Z", "admin_agreed_at": null,
    "client_agreed_at": null, "agreed": false },
  "events": [
    { "id": 124, "actor": "client", "type": "field_changed",
      "payload": { "field_key": "client_business", "old_value": "Reyes Co", "new_value": "Reyes Studio", "pending_review_by": "admin" },
      "created_at": "…" }
  ],
  "viewer": { "role": "admin" }
}
```

`payments[]` is ordered `(kind='deposit') DESC, position ASC` (display order == fire order). `events` is newest-first, capped (~50). `client.*` supplies identity-field defaults/display (from the `get-client` read).

## Actions

Every action is `POST /api/<file>?_action=<name>` and (except the reads `get` / `list`) returns the affected object plus any recomputed `money` / `schedule_summary`. Money is integer cents throughout.

### Client accounts — `/api/auth` (admin console)

- **create-client** (admin) — req `{ name, email, business?, title?, phone?, address?{line1,city,state,postal_code,country}, ein? }` → `{ client: {id:"cus_…", name, email, …, stripe_customer_id: null}, setup: { url, expires_at, email: { to, template_key:"client_setup", message_id } } }`. Mints the `cus_` id and a **12-day setup link**; the URL is **displayed once** in the admin UI because only its hash is stored, AND emailed. **No credential exists** — no temp password is minted. `stripe_customer_id` is `null` here by design; the Stripe Customer is created at the `agree` flip.
- **list-clients** (admin) — → `{ clients: [ { id, name, business, email, job_count, created_at, onboarding_state, email_delivery, last_sign_in_at, setup_expires_at } ] }`. Feeds the dashboard client list + the create-job picker; a just-created zero-job client must appear. The four onboarding keys are **computed, never stored**.
- **get-client** (admin) — req `{ client_id }` → `{ client: {…full profile…}, jobs: [ { id, title, status, total_cents, updated_at } ], onboarding: {…fuller block…} }`.
- **resend-setup-link** (admin) — req `{ client_id, email?, send? }` → `{ setup: { url, expires_at, email? } }`. Re-issues, **invalidating the previous link**; `email?` retargets a mistyped address (pre-setup only); `send: false` mints without sending. `409 setup_already_completed` once the client has set up — after setup the client owns their address and an admin-minted entry link must fail loud.
- **send-password-reset** (admin) — req `{ client_id }` → `{ ok, expires_at, email }`. Sends the same link the self-service path sends, to the address of record. Reveals nothing; cannot retarget.
- **redeem-setup** (**UNAUTHENTICATED**) — req `{ token, surname }` → `{ action_link, token_hash, client }`. `403 identity_check_failed` `{ attempts_remaining }` · `410 auth_link_invalid` · `410 auth_link_expired`. Five wrong surnames burn the token.
- **complete-setup** (client, **setup-gate-exempt**) — req `{ email, new_password, name, business?, title?, phone?, address?, ein? }` → `{ ok: true, setup_required: false, client }`. The client MUST `supabase.auth.refreshSession()` afterward — the claim lives in the JWT and without the refresh the gate loops. **Server gate:** while `setup_required` is true, every JWT-gated action except `me` / `complete-setup` returns **403 `setup_required`**.
- **update-account** (client, self) — req `{ email?, new_password?, name?, business?, title?, phone?, address?, ein? }` → `{ ok, client }`. **Replaces `change-password`.** Partial update; at least one key.
- **request-password-reset** (**UNAUTHENTICATED**) — req `{ email }` → **always** `{ ok: true }`, whether or not the address matches an account (account-enumeration posture). Throttled to one send per 15 minutes per client, invisibly.
- **redeem-password-reset** (**UNAUTHENTICATED**) — req `{ token, new_password }` → `{ action_link, token_hash }`. Signs the client back in rather than returning them to a login form.
- **end-session** (either party) — req `{}` → `{ ok: true, digests_sent }`. The session-close beacon: the shell fires it on explicit sign-out AND on the inactivity auto-logout, **BEFORE auth is cleared** (the call needs the JWT). On the wire it is `fetch('/api/auth?_action=end-session', { method: 'POST', keepalive: true, headers: { Authorization: 'Bearer <access_token>' } })` — `keepalive: true` survives the page unload; `navigator.sendBeacon` is **not** usable (it cannot carry the Authorization header). Closing your editing session is what sends the OTHER party their ONE change-review digest email (`template_key: "change_review"`); a session with no content changes sends nothing and returns `digests_sent: 0`. `data.js` realizes this as `api.endSession(role)`.

### Jobs & negotiation — `/api/jobs`

- **list** (either party) — req `{}` → `{ jobs: [ { id, title, status, total_cents, updated_at } ] }`. A client gets ONLY their own non-`draft` jobs; the admin gets ALL jobs, with `client_id` added per row. Feeds the client portal's job list.
- **create** (admin) — req `{ client_id, title }` → `{ job: {…, status:"draft"} }`. Mints `job_` id; seeds `contract_fields` from the catalog (stored + identity classes; projection classes get NO row — terms rows seed WITH their `default` value); seeds the prefab `contract_sections` (the 24-row library tree; library content is Slice 2). Client sees nothing until `open-to-client`.
- **open-to-client** (admin) — req `{ job_id }` → `{ ok, job_id, status:"negotiating", setup_issued, email:{ to, template_key:"invite", message_id } }`. Sends the invite — a **plain login-page link** when the client has completed account setup, or a **freshly-minted setup link** when they have not (a client who has not set up cannot sign in, so a login link would be a dead end at the exact moment we are asking them to act). Guarded to `draft` only (`409 must_be_draft` otherwise). Sends the invite email — a **plain link to the login page** (no token, no magic link; the temp password travels out-of-band and no platform email ever carries a credential).
- **update** (admin — money) — req `{ job_id, total_cents?, discount_cents? }` (≥1 required, each independent, any order) → `{ job:{…}, schedule_summary:{…recomputed} }`. Each value integer `≥ 0`; NO `discount ≤ total` check. Allowed in `{draft, negotiating, agreed}` (`423` otherwise). Emits a `money_changed` event (in the content-change set) and, at `agreed`, reverts to `negotiating`.
- **upsert-payment** (admin) — req `{ job_id, id?, amount_cents, kind, milestone?, trigger_type, due_date? }` → `{ payment:{…full row}, status, schedule_summary:{…} }` (`status` surfaces the revert-at-`agreed` without a re-read). `id` absent = CREATE (server mints `pay_` id + appends `position = MAX+1`); present = EDIT. `position` never client-supplied. `amount_cents > 0`; `kind='deposit'` ⇒ ≤1 per job, forced `trigger_type='manual'` + `due_date=null`; `trigger_type='date'` ⇒ `due_date` required. EDIT only a `pending` row (`409` otherwise). Allowed in `{draft, negotiating, agreed}`. Emits a `payment_upserted` event (in the content-change set) and, at `agreed`, reverts to `negotiating` — the schedule prints in the contract, so re-splitting/re-dating it is a content change.
- **delete-payment** (admin) — req `{ job_id, id }` → `{ ok, deleted_id, status, schedule_summary:{…} }`. Hard delete (snapshots a `payment_deleted` event — in the content-change set; at `agreed`, reverts to `negotiating` — `status` surfaces it); a `pending` row in `{draft, negotiating, agreed}` only.
- **update-fields** (either party) — req `{ job_id, fields:[ { field_key, value, reasoning? } ] }` → `{ ok, job_id, status, fields:[{field_key, value, updated_by, pending_review_by, updated_at}], events:[…field_changed…] }`. Server sets `updated_by = caller`, flips `pending_review_by = other`, one `field_changed` event per field. **`reasoning` is REQUIRED per entry when that row is flagged for the caller** (a counter-edit — responding to the other party's change); otherwise optional. Missing-when-required → `422 reasoning_required { field_key }`, whole batch rejected (batches are all-or-nothing). Provided reasoning rides the `field_changed` event payload and renders in the review list, the feed, and the digest. Sample entry: `{ "field_key": "net_payment_days", "value": "10", "reasoning": "10 days matches our AP run; 7 is too tight." }`. Rejects admin-only keys from a client (`403`) and projection keys from anyone (`400`); at `agreed` accepts and returns `status:"negotiating"` (the revert); at `signing`+ **`423`** (edit-locked — same code as every edit-lock rejection).
- **agree** (either party) — req `{ job_id }` → success `{ ok, status:"agreed", agreed:true, agreed_at }` OR `{ ok, status:"negotiating", agreed:false, awaiting:"other_party" }`; rejected `409 { error:"must_review_first", pending:{fields,sections} }` if the caller still holds flags. The party-facing language for this action is **"I'm done making edits"** (see server rules below). On the flip to `agreed`, BOTH parties are emailed at once — the admin (`template_key:"contract_agreed"`, the finalize to-do) and the client (`template_key:"contract_agreed_client"`, the agreement-complete confirmation) — whichever party completed the flip.
- **cancel** (admin) — req `{ job_id }` → `{ ok, job_id, status:"cancelled" }`. Terminal, any state except `complete`; bulk-flips every `pending`/`requested` payment row to `void` (never touches `paid`). Sends NO automated email (out-of-band, deliberate).

### Sections — nested tree + CRUD (Slice 1)

Sections are a 2-tier tree stored as rows: `parent_key` null = top-level section, else the parent's
key; sibling order = (position, section_key) within a tier; numbering (1. / 1.1) is COMPUTED from
the tree, never stored. Same per-row flag/review mechanic at both tiers. Requests carry intent —
`parent_key` / `after_key` — never raw positions (the server places and, when a gap runs out,
silently re-spaces without events). Reorders and reparents ARE content changes.

- **add-section** — req `{ job_id, title, body, parent_key?, after_key? }` → `{ ok, job_id, status,
  section:{ section_key, parent_key, position, … }, events:[…section_added…] }`.
- **update-section** — req `{ job_id, section_key, title?, body?, parent_key?, after_key?,
  reasoning? }` (reasoning REQUIRED when the row is flagged for the caller) → `{ ok, job_id,
  status, section:{…}, events:[…section_changed…] }`. No-change writes return events [].
- **delete-section** — req `{ job_id, section_key }` → `{ ok, job_id, status, deleted_section_key,
  deleted_child_keys:[…], events:[…ONE section_deleted with children snapshots…] }`. A parent
  delete cascades to its children; still no blocking flag (event + digest + agree-invalidation).
- **review-change** (replaces mark-reviewed) — approve: `{ job_id, verb:"approve", fields:[…],
  sections:[…] }` → `{ ok, job_id, reviewed:{fields,sections}, events }`. **`reviewed` lists the
  keys ACTUALLY cleared, not an echo of the request** — a key that was not flagged for the caller
  (the other party's flag, an already-clear row, an unknown key) is silently skipped and does NOT
  appear; mark only the returned keys as reviewed in the UI. Reject:
  `{ job_id, verb:"reject", target:{kind:"field"|"section", key}, reasoning }` → restores the
  pre-change state, flags the author back, `…_rejected` event (a CONTENT change). Errors:
  422 reasoning_required · 409 no_rejectable_change · 423 edit_locked.

## Server rules the UI must respect (behavioral — decided; CD honors them, doesn't build them)

- **Setup-link onboarding** — the client receives a **setup link** (12 days, single-use), redeems it with their **last name** as a light second factor, then chooses their **email of record**, a password, and their profile including **EIN** in one submit. There is no temp password anywhere. Until that submit lands, `setup_required` is true and the ONLY reachable surfaces are `me` and `complete-setup` — every other JWT-gated action returns **403 `setup_required`**. After it lands the client MUST `supabase.auth.refreshSession()` (the claim lives in the JWT). **Self-service password reset ships**: a "Forgot your password?" link, a 7-day token, and a screen that signs the client straight back in; the request endpoint ALWAYS returns `200 { ok: true }` regardless of whether the address matches an account.
- **Tenant isolation** — a client sees only their own jobs, and only once `negotiating`+ (never `draft`).
- **Edit-lock** — fields/sections/money/schedule rows are writable in `draft` (admin) and `negotiating` (both). ANY content write at `agreed` — a field, a section, money, OR a schedule row — is accepted but **reverts the job to `negotiating`** (both must re-agree). At `signing`+ writes hard-reject (`423`). So a signed contract always reflects a state both parties assented to.
- **Done making edits + the directed review** — the `agree` action IS the party-facing **"I'm done making edits"** state. The other party's edits build the viewer's directed review list (every row with `pending_review_by = viewer`, computed from the `jobs.get` envelope — no separate endpoint); per change the responses are **approve / edit / reject**, with reasoning REQUIRED on a counter-edit and on every reject (`422 reasoning_required`). The out-of-app face of the same list is the session digest email — ONE email per editing session per party (`template_key: "change_review"`), covering that session's digest-worthy actions: content changes (rendered with real labels/titles, formatted money, and each reasoning line), a single approvals roll-up, a notice when the session reopened an agreed contract, and the closer's standing done-declaration; a session with no digest-worthy action sends NO email, and the email links to the portal (no per-change deep link is promised). After a party's review list empties, if their prior "done" went stale (`agreement` block: their `*_agreed_at ≤ last_content_change_at`), the surface asks "Are you still done making edits?" (default YES → call `agree` again; declining just keeps editing).
- **Read-only projections** — `subtotal`/`discount`/`total_due` (from `jobs` money) and `project_title` (from `jobs.title`) are never editable in the contract form; the admin changes the money via the payment-schedule editor and the title at the job level. `client_email` is a **read-only projection from `clients.email`** — there is one client email (login, notifications, inbound-mail, Stripe receipt) and the contract/invoices print that same address; it's never separately editable, so it can't drift.
- **No rigid turn-taking** — either party may edit any either-party field/section at any negotiable time; the review flags + notification emails are the entire coordination mechanism.
