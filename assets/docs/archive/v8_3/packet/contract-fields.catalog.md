# Contract-Field Catalog — Slice 1 (first cut, seam artifact)

**What this is.** The authoritative list of every contract `field_key` — the spec that `api/_lib/contract-fields.ts` (mirrored to the frontend) will implement. It is a **seam-pin deliverable**: the `data.js` mock and the negotiation form render from it, job creation seeds `contract_fields` rows from it (stored/identity classes only), and Slice-2's Google-Docs template placeholders are `{{field_key}}` drawn from it — never invented separately. Source: `v8_3_0_DESIGN_PASS_NEGOTIATION.md` §7.

**`field_key`** is flat `snake_case` (legacy dotted `customer.business` keys are flattened).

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
| 40 | `client_email` | Client email (as printed on contract) | email | identity | either-party | yes |
| 50 | `client_phone` | Client phone | tel | identity | either-party | no |
| 60 | `client_address_line1` | Street address | text | identity | either-party | no |
| 70 | `client_address_city` | City | text | identity | either-party | no |
| 80 | `client_address_state` | State / region | text | identity | either-party | no |
| 90 | `client_address_postal` | Postal code | text | identity | either-party | no |
| 100 | `client_address_country` | Country | text | identity | either-party | no |

## Contractor identity — admin-only

| order | field_key | label | type | class | edit | req |
|---|---|---|---|---|---|---|
| 110 | `contractor_legal_name` | Contractor legal name | text | identity | admin-only | yes |

`contractor_legal_name` seeds from `jobs.contractor_legal_name` (schema default `'Sean August Horvath'`). Other contractor identity (business, address) is template-static in Slice 2, not a per-job field.

## Project scope

| order | field_key | label | type | class | edit | req |
|---|---|---|---|---|---|---|
| 120 | `project_title` | Project name | text | stored | either-party | yes |
| 130 | `project_scope_summary` | Scope summary (one line) | text | stored | either-party | yes |
| 140 | `project_scope_full` | Full scope / description | textarea | stored | either-party | yes |
| 150 | `deliverables` | Deliverables | textarea | stored | either-party | yes |

`project_title` seeds from `jobs.title` at creation (the admin's internal job title becomes the contract's default project name; they may legitimately diverge afterward).

## Dates & legal

| order | field_key | label | type | class | edit | req |
|---|---|---|---|---|---|---|
| 160 | `work_start` | Work start date | date | stored | either-party | yes |
| 170 | `work_end` | Target completion date | date | stored | either-party | no |
| 180 | `legal_jurisdiction` | Governing-law jurisdiction | text | stored | either-party | yes |

These are negotiated as **stored** `contract_fields` (text) because that is where the flag/review machinery lives and they are genuinely two-way negotiable ("can we push the start date?"). The typed `jobs.work_start` / `jobs.work_end` / `jobs.legal_jurisdiction` columns are the FREEZE-TIME canonical copy — written with a `text → date` parse at `activate-signing` (Slice 2), then write-frozen so they cannot drift. Until freeze those columns stay null and nothing reads them.

## Money — read-only projection (never a `contract_fields` row)

| order | field_key | label | type | class | edit | req |
|---|---|---|---|---|---|---|
| 200 | `subtotal` | Subtotal (gross) | money | projection | read-only | — |
| 210 | `discount` | Discount | money | projection | read-only | — |
| 220 | `total_due` | Total due (net owed) | money | projection | read-only | — |

`subtotal ← jobs.total_cents` · `discount ← jobs.discount_cents` · `total_due ← jobs.total_cents − jobs.discount_cents`. Rendered read-only to BOTH parties; the admin changes the underlying numbers via the payment-schedule editor (`jobs?_action=update`). The seeder creates NO rows for these; the Slice-2 generator fills `{{subtotal}}`/`{{discount}}`/`{{total_due}}` from `jobs`. In the `jobs.get` envelope these are the `money` block (`subtotal_cents`/`discount_cents`/`total_due_cents`); per-payment amounts belong to `payments[]` / the payment-schedule pass, not this catalog.

## Open calls flagged for Sean's review

- **`deliverables` vs `project_scope_full`** — kept separate (the task lists deliverables explicitly); collapse into one if the contract body treats them as one.
- **Address decomposition** — kept as five keys (clean tokens, matches legacy placeholders); `clients.address` is `jsonb`, seeded onto these five. Could collapse to a single multiline `client_address`.
- **`client_email` as an either-party field** — this is the email PRINTED ON THE CONTRACT, deliberately decoupled from `clients.email` (login / mail-association / Stripe receipt). A client editing it must NOT change `clients.email`. Consider making it admin-only if the decoupling is confusing.
- **`project_title` duplicating `jobs.title`** — intentional (internal label vs contract-facing name); confirm you want both.
- **`work_end` optional** — many design engagements are open-ended; set required if every contract must carry an end date.
