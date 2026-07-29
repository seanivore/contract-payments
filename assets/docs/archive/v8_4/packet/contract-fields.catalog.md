# Contract-Field Catalog — Slice 1 (Sean-revised 2026-07-22, seam artifact)

**Packet v8.4.1** — same stamp on every file in this packet.

**What this is.** The authoritative list of every contract `field_key` — the spec that `api/_lib/contract-fields.ts` (mirrored to the frontend) will implement. It is a **seam-pin deliverable**: the `data.js` mock and the negotiation form render from it, job creation seeds `contract_fields` rows from it (stored/identity classes only), and Slice-2's Google-Docs template placeholders are `{{field_key}}` drawn from it — never invented separately. This list is complete on its own — the closing "Sean's calls" section records what changed and why, so nothing outside this packet needs opening.

**`field_key`** is flat `snake_case`.

**Unset means `null`, never `""`.** A seeded row whose value has never been set carries SQL `NULL` — the same convention `updated_by` and `pending_review_by` use. "Never set" and "deliberately set to empty" are genuinely different states: the first is what the required-field check looks for, and the second is a value someone chose. Render an unset field as an empty input; do not write `""` to mean unset.

**Column legend**
- **class** — `stored` (a normal `contract_fields` row) · `identity` (a `contract_fields` row *seeded from the `clients` row* at job creation, a per-job legal snapshot) · `projection` (read-only, **no row seeded** — rendered from `jobs`).
- **edit** — `either-party` (part of the two-way negotiation / change-flag cycle) · `admin-only` · `read-only`.
- **req** — required to reach signing (validated at `activate-signing`, Slice 2 — **not** continuously).

## Counterparty identity — seeded from the `clients` row at job creation

| order | field_key | label | type | class | edit | req |
|---|---|---|---|---|---|---|
| 10 | `client_name` | Client full / legal name | text | identity | either-party | yes |
| 20 | `client_business` | Client business name | text | identity | either-party | no |
| 30 | `client_title` | Client title / role | text | identity | either-party | no |
| 40 | `client_email` | Client email (as printed on contract) | email | **projection** | read-only | yes |
| 50 | `client_phone` | Client phone | tel | identity | either-party | no |
| 60 | `client_address_line1` | Street address | text | identity | either-party | no |
| 70 | `client_address_city` | City | text | identity | either-party | no |
| 80 | `client_address_state` | State / region | text | identity | either-party | no |
| 90 | `client_address_postal` | Postal code | text | identity | either-party | no |
| 100 | `client_address_country` | Country | text | identity | either-party | no |
| 105 | `client_ein` | Client EIN / tax id | text | identity | either-party | no |

**`client_ein` — added by design pass v8.4.2.** The counterparty's tax id. The reusable value lives on `clients.ein` and is set **by the client** at account setup (the same submit where they choose their email of record); the per-job row is the legal snapshot, exactly like every other identity attribute — which is precisely why it is `identity` and not a `clients`-only column: EIN can change mid-engagement (a sole proprietor incorporates) and a signed contract must reflect it as it stood at signing. `req: no`, because sole proprietors legitimately have none and a required EIN would block `activate-signing` for them. `{{client_ein}}` is a legal section-body token from the moment this row lands; whether the contract FRAME prints it is a Slice-2 template decision.

`client_email` is a **read-only projection from `clients.email`** — there is ONE client email. `clients.email` is the account address that does login, platform notifications, inbound-mail association, and the Stripe receipt; the contract and invoices simply print that same address via `{{client_email}}`. It is never separately editable in the contract form (so it can't drift from login/receipts); the admin changes it at the account level. (Same projection pattern as `project_title` ← `jobs.title` and the money fields.)

**Address — kept structured, but the form should use address autocomplete.** The five keys stay (clean contract tokens + a validated legal address); `clients.address` is `jsonb`, seeded onto them. The *form* should use an **address-lookup / autocomplete** input (the client types once, the structured fields fill) — this validates the legal address they're required to give and removes the "five fields to type" burden. **ADOPTED (Sean, 2026-07-22)** — autocomplete is in, specifically to simplify validation and make sure a real legal business address is captured. Provider = **Google Places (New)**; the key provisioning is handled on the build side (the canonical human-task item lives in the build guide's SETUP block, not here). The structured data model is unchanged either way, so design and build proceed against these five keys regardless.

**Cost invariants — pin these at build (they are what keep it $0):**
- **Restrictive field mask, always.** The field mask decides the billing SKU: request ONLY the address components and you stay in **Places Essentials** (Autocomplete Requests $2.83/1k, Place Details Essentials $5/1k — each with **10,000 free events/month**). Requesting rich place data escalates to Pro/Enterprise SKUs (up to ~$32/1k). Never widen the mask beyond the address fields.
- **Use session tokens** (Autocomplete → Place Details in one session) so keystroke requests bill as one session, not many.
- **Hard quota cap — already in place.** Autocomplete requests are capped at 100/day and 30/min in the Google Cloud console (Google Maps Platform → Quotas, not APIs & Services), so exceeding the free tier is structurally impossible rather than merely unlikely. The key is also website-restricted to the two app hosts and API-restricted to Places API (New) + Maps JavaScript API.
- Expected real volume: each client enters an address once → a few hundred requests/month, ~2% of the free cap.
- *(Slice 3's Stripe checkout gets address autocomplete free from Stripe's own key — Address Element mounted with the Payment Element — so no key is needed there.)*

## Contractor identity — admin-only

| order | field_key | label | type | class | edit | req |
|---|---|---|---|---|---|---|
| 110 | `contractor_legal_name` | Contractor legal name | text | identity | admin-only | yes |

`contractor_legal_name` seeds from `jobs.contractor_legal_name` (schema default `'Sean August Horvath'`). Other contractor identity (business, address) is template-static in Slice 2, not a per-job field.

## Project

| order | field_key | label | type | class | edit | req |
|---|---|---|---|---|---|---|
| 120 | `project_title` | Project name | text | **projection** | read-only | yes |
| 130 | `project_scope` | Scope of work (client-readable) | textarea | stored | either-party | yes |
| 140 | `deliverables` | Deliverables | textarea | stored | either-party | yes |

- `project_title` is a **read-only projection from `jobs.title`** — one title, set/edited by the admin at the job level, printed on the contract as `{{project_title}}`. (No separate negotiable title field.)
- `project_scope` **merges the old `project_scope_summary` + `project_scope_full`** into one client-readable scope-of-work — a real description, but NOT an internal architecture doc; sized for a client to read.
- `deliverables` is its own field and should be **rendered prominently** in both the form and the contract layout (the concrete "what you get").

## Dates & legal

| order | field_key | label | type | class | edit | req |
|---|---|---|---|---|---|---|
| 160 | `work_start` | Work start date | date | stored | either-party | yes |
| 180 | `legal_jurisdiction` | Governing-law jurisdiction | text | stored | either-party | yes |

`work_start` is negotiated as a **stored** `contract_fields` row (text, date-typed input); the typed `jobs.work_start` column is the freeze-time canonical copy, written with a `text → date` parse at `activate-signing` (Slice 2). **There is no `work_end` field** — a target completion is expressed as a milestone payment (its `milestone` description + `due_date`), not a contract field.

## Money — read-only projection (never a `contract_fields` row)

| order | field_key | label | type | class | edit | req |
|---|---|---|---|---|---|---|
| 200 | `subtotal` | Subtotal (gross) | money | projection | read-only | — |
| 210 | `discount` | Discount | money | projection | read-only | — |
| 220 | `total_due` | Total due (net owed) | money | projection | read-only | — |

`subtotal ← jobs.total_cents` · `discount ← jobs.discount_cents` · `total_due ← jobs.total_cents − jobs.discount_cents`. Rendered read-only to BOTH parties; the admin changes the underlying numbers via the payment-schedule editor (`jobs?_action=update`). The seeder creates NO rows for projection fields (`project_title` + the three money fields); the Slice-2 generator fills those placeholders from `jobs`.

## Terms — the negotiable numbers of the clauses (Sean, 2026-07-28: maximalist extraction)

Every conceivably negotiable VALUE printed in the contract's clauses is a field, with the legacy contract's values verbatim as starter defaults. Two conventions this group introduces:

- **The `default` column.** Terms rows are the only fields with a seeded starter value: **they seed WITH their default** (`value = default` at job creation) — unlike identity seeds (copied from the `clients` row) and the other stored seeds (which start empty). A default is the stored `value` string exactly: `money` defaults are integer cents; `number` defaults are plain decimal strings.
- **The `number` type.** A numeric count or duration. The form input is numeric; the rendered CONTRACT prints it via legal spell-out ("seven (7)"), so an untouched default prints byte-identical to the legacy contract. The spell-out is render-side only — the stored value is just the number.

| order | field_key | label | type | class | edit | req | default |
|---|---|---|---|---|---|---|---|
| 230 | `net_payment_days` | Net payment window (days) | number | stored | either-party | yes | `7` |
| 240 | `late_fee` | Late fee, per repeat window | money | stored | either-party | yes | `15000` |
| 250 | `revision_day_rate` | Revision day rate | money | stored | either-party | yes | `43500` |
| 260 | `revision_hourly_rate` | Revision hourly rate | money | stored | either-party | yes | `8800` |
| 270 | `revision_hours_threshold` | Hourly-rate threshold (hours) | number | stored | either-party | yes | `3` |
| 280 | `exclusivity_months` | Exclusivity period (months) | number | stored | either-party | yes | `3` |
| 290 | `termination_notice_days` | Termination notice (days) | number | stored | either-party | yes | `7` |
| 300 | `adjustment_window_days` | Free-adjustment window (days) | number | stored | either-party | yes | `30` |
| 310 | `revision_window_hours` | Revision session window (hours) | number | stored | either-party | yes | `24` |

These are the values the negotiation surface's VALUES MODAL presents up front (see the brief's Surface 5); inline, each appears as a bound value chip inside the section prose. All are two-way negotiable and required — they always print in the contract, which is why they seed with a value instead of empty.

## Sean's calls (2026-07-22) — what changed from the pass first-cut

- **Merged** `project_scope_summary` + `project_scope_full` → one `project_scope` (client-readable, not an architecture doc); `deliverables` kept + rendered prominently.
- **Dropped** `work_end` — a completion target is a milestone, not a field.
- **`project_title`** → read-only projection from `jobs.title` (one detailed, accurate title; no duplicate).
- **`client_email`** → read-only projection from `clients.email` (one email everywhere: login, notifications, inbound-mail, Stripe receipt, and printed on the contract/invoices).
- **Address** → structured fields retained, and the form uses autocomplete/lookup — **adopted by Sean 2026-07-22**, specifically so validation stays simple and a real legal business address gets captured. Provider is Google Places (New); the key is provisioned build-side. (See the address entry above, which is the authoritative statement of this decision.)
- **Added (Sean, 2026-07-28)** — the terms group: 9 negotiable clause values (orders 230–310), extracted under the maximalist lens, seeded WITH their legacy-verbatim defaults (the `default` column + `number` type conventions above).
- **Added (design pass, 2026-07-29)** — `client_ein` (order 105, identity, optional): the client supplies it at account setup, and it snapshots per job like every other identity field.

Net: **29 fields** (19 as revised 2026-07-22, + the 9 terms fields 2026-07-28, + `client_ein` 2026-07-29). Job creation seeds **24** rows (29 minus the 5 projections).
