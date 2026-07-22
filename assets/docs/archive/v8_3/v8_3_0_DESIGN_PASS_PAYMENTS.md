# v8.3.0 — Slice 1 Functionality Design Pass: Payment-Schedule Authoring

**Scope of this doc:** the FUNCTIONAL logic of how the flexible payment schedule is authored in Slice 1 — operations, states, validation, data shapes. It does NOT design visual treatment (a separate design track owns that), the Stripe checkout / pay page (Slice 3), the cron cadence (Slice 3), or the negotiation / change-flag / contract-field flow (a parallel pass). Every decision is traceable to `supabase/migrations/20260722061452_v8_initial_schema.sql` (the `jobs` + `payment_requests` tables and their comments), locked decisions 6/7/8/13, and the Slice 1–3 direction in `v8_2_0_IMPLEMENT.md` (lines 1104/1106/1108).

**The model this designs within (locked decision 7 — not re-opened):** no payment rows are seeded at job creation; during negotiation the admin fills — in any order, editable until finalization — the project `total_cents` (gross), an optional `discount_cents`, an optional booking payment (due on signing), and any number of milestone payments (each an amount + a `milestone` description + a date-or-manual trigger). `jobs.total_cents` is the single source of truth for money; contract-field money placeholders are read-only projections of it. The invariant `sum(non-void payment_requests.amount_cents) = total_cents − discount_cents` is enforced at signing-activation ONLY, never per-keystroke.

---

## The authoring model (operations, fields, status gate)

**Who authors:** admin only. The client edits contract fields/sections (parallel pass), never the money or the schedule. All three actions below are admin-gated on `/api/jobs`.

**The three owning actions (existence is contract per IMPLEMENT; shapes are this pass's output):**

- `update` — sets job money: `total_cents` and/or `discount_cents`. The two are independent editable values, set in any order; either may be written without the other.
- `upsert-payment` — creates or edits one schedule row (the booking payment or any milestone).
- `delete-payment` — hard-deletes one schedule row (pre-signing only; the post-signing single-row removal is Slice 3's `void-payment`, a different action).

**Per-row authoring fields** (map 1:1 onto `payment_requests` columns):

- `amount_cents` — required, integer `> 0` (the schema CHECK forbids a `$0` row; this is deliberate and aligns with disposition 6).
- `kind` — `deposit` for the booking payment, `scheduled` for every milestone (disposition 3). The wire carries `kind` directly; the UI's "booking payment" vs "add milestone" affordances pick it.
- `milestone` — free text, what the payment is FOR (e.g. "On first-draft delivery"); nullable. For a booking payment it defaults to a label like "Booking payment (due on signing)".
- `trigger_type` — `date` or `manual`. Forced to `manual` for a booking payment.
- `due_date` — required (non-null) when `trigger_type='date'`; coerced null when `manual`.
- `position` — server-assigned, append-order; NOT accepted from the client (disposition 4).
- `status` — always starts `pending`; never an authoring input.

**Editable-in-which-status (server-enforced money/schedule lock):**

- `draft`, `negotiating`, `agreed` — all three actions accepted (money + schedule are live-editable "until finalization").
- `signing`, `signed`, `active`, `complete`, `cancelled` — all three rejected (`423 locked` / `409`). Post-signing schedule change happens through Slice 3's `request-payment` / `void-payment` / `mark-complete`, never through the authoring actions.
- A write arriving at `agreed` is accepted by the payment actions; whether that write also reverts `agreed → negotiating` is the field/section edit-lock pass's call (the same "ninth transition" question it owns) — the payment actions follow whatever that pass pins, but their own accept-window is `{draft, negotiating, agreed}`.

**Every authoring write appends an `events` row** (`actor='admin'`, `type` in `money_changed` / `payment_upserted` / `payment_deleted`, `payload` carrying before/after), so the change-history read side (`jobs.get` embeds recent `events`) shows money and schedule changes the same way it shows field edits.

---

## Dispositions

### 1. The authoring model — rule, mechanism, rationale

**Rule.** Money (`update`) and schedule rows (`upsert-payment` / `delete-payment`) are independent, order-free, admin-only edits accepted while `status ∈ {draft, negotiating, agreed}`; nothing about them is validated against the total until signing-activation.

**Mechanism.** Three thin actions on the existing `/api/jobs` file (zero function-count impact). `update` writes `jobs.total_cents` / `jobs.discount_cents` (each validated integer `≥ 0`, mirroring the schema CHECKs — and NO `discount ≤ total` check, by design). `upsert-payment` inserts (mint a fresh id, append `position`) or edits one `payment_requests` row. `delete-payment` removes one `pending` row. Each returns a recomputed `schedule_summary` so the editor's balance meter updates without a refetch. Field-level envelopes in **Seam data shapes** below.

**Rationale.** This is the literal shape of locked decision 7: "filled and edited in any order during negotiation … not seeded at job creation." Keeping money and each row as independent writes — rather than one big "save schedule" transaction — is what makes "the schedule may be empty while the total is still being negotiated" a first-class state instead of an error.

### 2. Invariant enforcement — rule, mechanism, rationale

**Rule.** The balance invariant is checked exactly once, inside Slice 2's `activate-signing`, in the same transaction that flips `status → signing`. Two conditions must hold:
- `net_owed = total_cents − discount_cents` must be `> 0` (disposition 6), and
- `sum(amount_cents) where status != 'void'` must `= net_owed`.

Nothing enforces it earlier — confirmed: there is no continuous DB CHECK (the schema comment says so explicitly), and `update` / `upsert-payment` / `delete-payment` never sum-check.

**Mechanism.** `activate-signing` reads the job + all its rows, computes `net_owed` and `scheduled`, and either proceeds or returns a structured `422` WITHOUT changing status (the job stays `agreed`/`negotiating`, fully re-editable):

```
422 {
  error: "schedule_unbalanced",
  net_owed_cents: 500000,
  scheduled_cents: 450000,
  delta_cents: -50000,        // scheduled − net_owed; negative = under-scheduled
  message: "Scheduled payments total $4,500.00 but net owed is $5,000.00 (short by $500.00)."
}
```

Sibling activation errors: `zero_net_owed` (disposition 6) and `date_row_missing_due_date` (a `trigger_type='date'` row with null `due_date` — also caught at upsert-time, re-asserted here as belt-and-suspenders because the cron can't fire a dateless date-row). `discount > total` needs no dedicated error: it forces `net_owed < 0`, and a sum of strictly-positive rows can never be negative, so `schedule_unbalanced` (or `zero_net_owed`) catches it — exactly as the schema comment intends.

**What the admin functionally sees.** All through negotiation the editor shows a **non-blocking balance meter** (scheduled vs net owed, with the signed delta) computed from `jobs.get`'s `schedule_summary.balanced` flag — it never blocks a keystroke; an unbalanced schedule saves fine. Only pressing "Activate signing" runs the hard check; on failure the `422` surfaces inline (the informational meter becomes the blocker) naming the shortfall/overage, and the admin fixes the total, the discount, or a row and retries. This preserves "editable in any order, nothing locked until finalization."

**Rationale.** One enforcement point, owned by one action, at the first moment the number must be true (the invoice needs it) — matches the schema's own design note and the IMPLEMENT's "enforced at signing-activation … NOT on every keystroke."

### 3. The `kind` enum — rule, mechanism, rationale

**Rule (pinned mapping).**
- `deposit` = the booking payment. Zero-or-one per job; fires at signing (disposition 5).
- `scheduled` = every milestone. The authoring default for any non-booking row, whether date- or manual-triggered.
- `final` / `completion` = NOT on the Slice-1 authoring path. The `complete` transition and the balance / paid-in-full PDF are driven by **balance reaching zero**, not by `kind`. These two values stay in the enum as optional descriptive labels a downstream slice may stamp for invoice wording ("Final payment"); the authoring layer never forces the admin to choose among four kinds.

**Mechanism.** `upsert-payment` writes `deposit` or `scheduled` only, and enforces "at most one `deposit` per job." Slice 3's `mark-complete` / `request-completion` finds the end-of-project collection(s) as the remaining `pending` rows (in practice the last one), not by a `kind` tag, and never writes `status='complete'` itself — the final `paid` transition (balance → zero) is the sole owner of `complete`. Downstream predicates that want the "closing" label may read `kind IN ('final','completion')`, but must treat balance-zero as the truth.

**Rationale.** Two things genuinely depend on `kind`: the signing fire prefers `deposit` (disposition 5). Everything about closing (`complete`, the balance PDF) is more robustly driven by the money math than by a hand-set tag — a `kind='final'` that disagreed with the arithmetic would be a bug generator, and a second owner of `complete` would break the "one owner per transition" rule the IMPLEMENT repeatedly enforces. Keeping `final`/`completion` as optional labels honors the existing enum (no migration) while removing them from the load-bearing path.

**Recommendation (non-blocking, no migration now):** a future enum tidy could collapse to `deposit` / `scheduled` / `final` (drop `completion`, which is redundant). Flagged, not actioned.

### 4. The `position` uniqueness / reorder problem — rule, mechanism, rationale

`unique(job_id, position)` is inline and NOT deferrable, so a naive two-step swap transiently violates it. The three options, priced:

- **(a) Deferred constraint.** Drop the inline `unique` and re-add it `deferrable initially immediate`, then wrap each reorder in a transaction that `set constraints … deferred`. **Cost: a constraint-recreating MIGRATION** (drop + re-add) plus every reorder running inside an explicit deferred-constraint transaction. Buys clean atomic multi-row reorder.
- **(b) Temp-offset swap.** No migration. Reorder in two UPDATEs inside one transaction: first add a large constant to every affected row's `position` (adding the same constant to all rows is bijective → never collides), then write the final `1..N`. **Cost: two writes per reorder, no schema change, no constraint change.**
- **(c) Creation-order-only positions / no user reorder.** `position` assigned append-only at insert (`MAX(position)+1`), never mutated. **Cost: zero — no special handling, matching the schema comment's own "no special handling is needed" branch.**

**RECOMMENDATION: (c).** Rationale: `position` is load-bearing for exactly one thing — which row fires first at signing — and disposition 5 nails that by preferring `kind='deposit'` in the fire predicate, which makes `position` non-load-bearing for correctness. After signing, firing order is driven by `due_date` (cron) and manual triggers, not by `position`. Display order is a presentational sort (`(kind='deposit') DESC, position ASC`) that needs no reorder writes. So there is nothing for a reorder feature to fix in Slice 1; adopting (a) or (b) would be speculative machinery. If a later slice genuinely wants drag-reorder, adopt **(b) temp-offset** (no migration) — do NOT pay for (a)'s migration speculatively. **No migration is required by this pass.**

**Position assignment rule:** on create, `position = COALESCE(MAX(position) WHERE job_id = :job, 0) + 1` (pure append). The booking deposit is NOT reserved a slot — its "fires first / shows first" behavior comes from the `kind='deposit'` ordering, not from a position value, so it can be authored before or after milestones with no swap.

### 5. First-payment firing — rule, mechanism, rationale

Slice 2 fires this at the `signed` transition; the RULE is authored here.

**Which row fires — rule.** Signing fires every row **due at signing**, ordered `(kind='deposit') DESC, position ASC`. "Due at signing" = `kind='deposit'` (always — a booking payment is by definition due on signing) OR (`trigger_type='date'` AND `due_date <= signing_date` — an already-arrived calendar row). In the overwhelmingly common case that is exactly one row: the booking deposit. If there is no deposit and no already-due date row, **signing fires nothing** — every other row waits for its own trigger (IMPLEMENT: "signing completes with nothing requested yet — the cron picks them up").

**Deposit-vs-position divergence — rule.** Resolved by the fire predicate preferring `kind='deposit'` over raw `position` (the fire query is `… where status='pending' and <due-at-signing> order by (kind='deposit') desc, position asc limit 1` for the single-fire case). A deposit fires first regardless of where its `position` sits — this is the sanctioned "fire-query prefers `kind='deposit'`" fork, and it is what lets disposition 4 keep positions pure-append with no reorder.

**Future-dated first row — rule.** Signing does NOT fire it early. A `trigger_type='date'` row with a future `due_date` is left for the cron to fire on its due_date. Firing early would demand payment before the calendar date the client agreed to.

**Manual first row (no deposit) — rule.** Not fired at signing. A `manual` trigger means an admin / real-world event gates it ("on first-draft delivery" is not "on signing"); the admin fires it later via Slice 3's `request-payment`. **To collect money the moment the client signs, author it as the booking payment (`kind='deposit'`).** This nudges correct authoring: "due at signing" has exactly one representation — the deposit.

**Booking-payment authoring constraint.** A booking payment is always written `trigger_type='manual'`, `due_date=null` — its trigger is the signing event itself, realized by the fire predicate's `kind='deposit'` clause. This prevents a nonsensical "deposit with a future date." The cron (which fires `trigger_type='date'` rows) therefore never touches the deposit, and the admin's `request-payment` (manual rows) is never used on it — no double-firing, clean ownership.

**Rationale.** "Fire at signing" exists to collect what is owed the instant the contract is signed, which is precisely the booking deposit (plus any date row whose date already passed). Everything else has its own agreed trigger and must not be pulled forward automatically. Preferring `kind` over `position` also removes the last reason `position` would need to be reorderable.

### 6. Zero-net-owed / 100%-discount — rule, mechanism, rationale

**Rule: FORBID zero-net-owed at signing-activation.** `activate-signing` rejects with `422 zero_net_owed` when `total_cents − discount_cents <= 0`. No second owner is given to `complete`.

**Mechanism.** The `net_owed > 0` guard is the first of activation's two conditions (disposition 2). Because every `amount_cents > 0`, a `net_owed` of `0` also forces zero rows (a sum of positives can't be zero with ≥1 row), so this one guard subsumes "schedule not empty" as well.

```
422 {
  error: "zero_net_owed",
  net_owed_cents: 0,
  message: "Net owed is $0.00 (total minus discount). A signable schedule must collect a positive amount — reduce the discount or raise the total."
}
```

**Rationale.** A payments platform has no coherent "signed, active, awaiting $0" state — there is no `paid` event to ever drive `complete`, which is exactly the gap. The alternative (letting activation auto-complete a zero-owed job) would give `complete` a SECOND owner, fracturing the "one owner per transition" invariant the state machine depends on; the final-`paid` transition must remain the sole owner. A genuinely pro-bono / 100%-discount engagement doesn't need this system's payment machinery; if it needs a signed PDF, that's a contract concern, not a $0 schedule. Forbidding is the minimal, single-owner-preserving choice, and it's the natural extension of the schema author's "the schedule-sum invariant makes `discount > total` unsatisfiable."

### 7. Seam data shapes

See the consolidated **Seam data shapes** section below (field names match the schema line-for-line).

---

## Seam data shapes

Field names are the `payment_requests` / `jobs` columns verbatim. Cents are integers. `schedule_summary` is ALWAYS computed, never stored.

### Read side — `payment_requests` embedded in `jobs.get`

Each row is the canonical projection (all 17 columns):

```json
{
  "id": "pay_ab12cd",
  "job_id": "job_ab12cd",
  "position": 2,
  "amount_cents": 250000,
  "kind": "scheduled",
  "milestone": "On first-draft delivery",
  "trigger_type": "date",
  "due_date": "2026-08-15",
  "status": "pending",
  "stripe_checkout_session_id": null,
  "stripe_payment_intent_id": null,
  "receipt_url": null,
  "requested_at": null,
  "paid_at": null,
  "last_reminded_at": null,
  "created_at": "2026-07-22T06:14:52Z",
  "updated_at": "2026-07-22T06:14:52Z"
}
```

`jobs.get` envelope (payment-relevant slice; `events` / `contract_fields` / `contract_sections` are embedded by the parallel passes and omitted here):

```json
{
  "job": {
    "id": "job_ab12cd",
    "client_id": "cus_ab12cd",
    "title": "Marketing site build",
    "status": "negotiating",
    "total_cents": 500000,
    "discount_cents": 50000,
    "work_start": null,
    "work_end": null,
    "legal_jurisdiction": null,
    "contractor_legal_name": "Sean August Horvath",
    "created_at": "2026-07-22T06:14:52Z",
    "updated_at": "2026-07-22T06:20:00Z"
  },
  "payments": [ /* canonical rows, ordered (kind='deposit') DESC, position ASC */ ],
  "schedule_summary": {
    "total_cents": 500000,
    "discount_cents": 50000,
    "net_owed_cents": 450000,
    "scheduled_cents": 450000,
    "delta_cents": 0,
    "balanced": true,
    "paid_cents": 0,
    "void_cents": 0,
    "row_count": 2
  }
}
```

`schedule_summary` derivations: `net_owed_cents = total_cents − discount_cents`; `scheduled_cents = Σ amount_cents where status != 'void'`; `delta_cents = scheduled_cents − net_owed_cents`; `balanced = (delta_cents == 0 && net_owed_cents > 0)`; `paid_cents`/`void_cents` = the `status`-filtered sums (present now for the later slices' balance views); `row_count` = non-void rows. The `payments` order is the same `(kind='deposit') DESC, position ASC` the fire predicate uses, so display order and fire order never disagree.

### Write side — `update` (money)

```
POST /api/jobs?_action=update
```
```json
{ "job_id": "job_ab12cd", "total_cents": 500000, "discount_cents": 50000 }
```
- `total_cents` and `discount_cents` are each optional; at least one required. Independent — either alone, in any order.
- Validation: each present value is an integer `≥ 0` (mirrors the CHECKs). NO `discount ≤ total` check. `status ∈ {draft, negotiating, agreed}` else `423`.

Response:
```json
{
  "job": { "id": "job_ab12cd", "status": "negotiating", "total_cents": 500000, "discount_cents": 50000, "updated_at": "2026-07-22T06:20:00Z" },
  "schedule_summary": { /* recomputed — the balance meter refreshes without a refetch */ }
}
```

### Write side — `upsert-payment`

```
POST /api/jobs?_action=upsert-payment
```
```json
{
  "job_id": "job_ab12cd",
  "id": "pay_ab12cd",
  "amount_cents": 250000,
  "kind": "scheduled",
  "milestone": "On first-draft delivery",
  "trigger_type": "date",
  "due_date": "2026-08-15"
}
```
- `id` absent → CREATE (server mints the id, appends `position`); `id` present → EDIT that row.
- `position` is NOT accepted from the client — server-assigned (disposition 4).
- Server validation: `status ∈ {draft, negotiating, agreed}`, caller admin, `amount_cents` integer `> 0`, `kind ∈ enum`. If `kind='deposit'`: enforce ≤1 deposit per job (reject the second), force `trigger_type='manual'` + `due_date=null`. If `trigger_type='date'`: `due_date` required; if `manual`: `due_date` coerced null. On EDIT: the row must exist, belong to the job, and be `status='pending'` (a `requested`/`paid`/`void` row is Slice 3's territory, not re-authorable here) — else `409`; `position` unchanged.

Response:
```json
{
  "payment": { /* the full canonical payment_requests row */ },
  "schedule_summary": { /* recomputed */ }
}
```

### Write side — `delete-payment`

```
POST /api/jobs?_action=delete-payment
```
```json
{ "job_id": "job_ab12cd", "id": "pay_ab12cd" }
```
- Hard row DELETE (rows aren't seeded; history lives in `events`, so a `payment_deleted` event snapshots the removed row). Valid only for `status ∈ {draft, negotiating, agreed}` and a `pending` row. Post-signing single-row removal is Slice 3's `void-payment`, not this.

Response:
```json
{ "ok": true, "deleted_id": "pay_ab12cd", "schedule_summary": { /* recomputed */ } }
```

---

## Backend needs surfaced

Format: **surface · what's needed · why.**

1. **payment_requests id minting for N rows** — *surface:* `jobs` `upsert-payment` (create branch). *what's needed:* pin that each payment_request `id` is minted per-row and unique (a fresh `mkid --prefix pay` per row). *why:* the schema comment `pay_<stem> (same stem as its job)` and locked-decision-11's "shared stem per job docs" predate the corrected many-payments model (locked decision 7). `id` is the PRIMARY KEY; a single shared `pay_<stem>` cannot be every row's PK. **Recommendation:** every payment_request row gets its own `mkid --prefix pay` id; the family `pay_` stem reserved at job creation is vestigial for the multi-payment schedule (it documented a one-payment intent the model outgrew). This is an ID-convention finding, NOT a schema change — but it lightly reinterprets locked-decision-11 language, so the orchestrator should confirm it.

2. **Position reorder migration — NOT NEEDED** — *surface:* `payment_requests.position` `unique(job_id, position)`. *what's needed:* nothing. *why:* this pass recommends creation-order-only positions with no user reorder (disposition 4, option c), so the inline non-deferrable unique is never transiently violated. No drop-and-re-add-`deferrable` migration is required. If a future slice adds drag-reorder, use the temp-offset swap (option b, still no migration) before ever considering the deferrable-constraint migration (option a).

3. **`due_date`-required-for-date-rows is a handler validation, not a DB CHECK** — *surface:* `upsert-payment` + `activate-signing`. *what's needed:* enforce `trigger_type='date' ⇒ due_date NOT NULL` in the handlers. *why:* the schema intentionally leaves `due_date` nullable (manual rows have none); a dateless date-row would be un-fireable by the cron. Handler-level, no migration.

4. **No continuous `discount ≤ total` or sum-invariant CHECK is wanted** — *surface:* `jobs` / `payment_requests` schema. *what's needed:* leave the schema as-is. *why:* both invariants live in `activate-signing` (dispositions 2, 6); a continuous CHECK would force total-before-discount ordering and break the "any order" model. Closing the loop, not a gap.

**Net:** the only genuine finding is #1 (id minting). No migration is produced by this pass.

---

## Downstream contract (what this hands forward)

- **Slice 2 `activate-signing`** owns the invariant: `net_owed = total_cents − discount_cents` must be `> 0` AND `Σ(non-void amount_cents) = net_owed`; on failure return `422` (`schedule_unbalanced` / `zero_net_owed` / `date_row_missing_due_date`) with NO status change. Stamp nothing on `kind` (final/completion stay optional labels).
- **Slice 2 `signed` fire** uses the predicate: fire rows due at signing (`kind='deposit'` always, or `trigger_type='date'` with `due_date <= signing_date`), ordered `(kind='deposit') DESC, position ASC`; never fire a future-date or manual row at signing; if nothing is due, fire nothing.
- **Slice 3 cron** fires `trigger_type='date' AND status='pending' AND due_date <= today`; it never touches the deposit (which is `manual`). **Slice 3 `request-payment`** fires pending `manual` milestones. **Slice 3 `mark-complete` / `request-completion`** fires the remaining pending collection(s) and never writes `complete`; the final `paid` (balance → zero) is the sole owner of `complete`, and zero-net-owed can never reach here because activation forbade it.
