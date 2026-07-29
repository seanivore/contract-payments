# v8.4.1 Addendum — Templates (Google Docs contract + invoice; the placeholder/content contract)

**Lockstep version**: bumps with the same-version IMPLEMENT (`~/.agents/protocol/GAP_REVIEW.md § The documents`). **Always in gap-review scope** — this layer has never been gap-reviewed, and a hand-typed `{{client_adress_city}}` renders as literal text in a signed legal contract; the placeholder↔database trace is exactly what the gate must certify.

**Round status (v8.4.1)**: pre-gate. Slice 0 shipped and gate-passed 2026-07-22. Slice 1 is detailed to executable depth and has been through the orchestrator's self-review and the breadth passes; the A/B/C/D gate has NOT run. **Do not build Slice 1 until every angle returns READY TO BUILD.** No code lands in `api/**` or the frontend this round.

**What this is.** The authoritative `{{placeholder}}` set for the two v8 Google Docs templates, plus the prefab contract-section library (§4) that seeds `contract_sections` at job creation (a **Slice-1** consumer — `api/_lib/contract-sections-library.ts` — even though rendering is Slice 2). The placeholder names here are the exact strings the generator carries (frame tokens via `replaceAllText`; body tokens resolved in TS by the builder — §2a), and the section bodies here are the exact text the seeder writes.

**Ground truth it is derived from — nothing here is invented.** Every placeholder resolves to one of: a `field_key` in `packet/contract-fields.catalog.md` (the **29** fields, incl. the v8.3.1 terms group and `client_ein` at order 105 — design pass v8.4.2), a column on `jobs` / `clients` / `payment_requests` / `signatures`, or a value the app explicitly computes from those. Where the legacy contract needed something the v8 model does not carry, it is recorded in §6 (**Settled — do not re-open**) with the reason, rather than given a field. Sources: the legacy contract + invoice — **now in-repo at `../resources/OLD_BUILD_TEMPLATES/` (`contract.pdf` 8pp + `invoice.pdf` are the structural + textual ground truth; the `.txt` twins carry the hierarchy in leading-space indentation)** — the legacy token map `freelance-payments-dev/.github/scripts/orchestration/admin_push.py`, the field catalog, `packet/data-flow.md`, and `supabase/migrations/20260722061452_v8_initial_schema.sql`.

**The placeholder↔catalog byte-trace ran clean, in both directions** — zero spelling mismatches between the `{{placeholder}}` strings written here and the catalog `field_key`s / column names they resolve to, and no catalog field left without a consumer. The pins that trace produced (P1–P6) are marked at their homes in §2b, §2d, §2e, §3, and §5.

**What this does not own.** The generation pipeline's plumbing (`files.copy` → `batchUpdate` → `files.export` → Storage upload → `documents` row → temp-doc delete), the signing state machine, and the email sends are the IMPLEMENT's Slice-2 section. This addendum owns the *content contract* those steps move.

---

## 1. Overview

### Two templates, not three

v8 ships **two** Google Docs templates:

| template | env var | one doc per | `documents.kind` |
|---|---|---|---|
| Contract | `GOOGLE_TEMPLATE_CONTRACT_ID` | job (rendered twice — review copy, then signed copy) | `contract`, `signed_contract` |
| Invoice | `GOOGLE_TEMPLATE_INVOICE_ID` | **payment_request** | `invoice` |

**`balance` is retired.** The legacy balance doc existed only because the old scheme hardcoded exactly two payments (`price1.*` / `price2.*`): the second collection had no invoice of its own, so a separate "BALANCE" document was minted to carry it. Under the v8 model a job has **N** `payment_requests` rows, each one a first-class collection — so **every collection is just an invoice**, and the balance doc has nothing left to do. Consequences to hold: `GOOGLE_TEMPLATE_BALANCE_ID` was **deleted** from `.example.env`, `.env.reference`, and all Vercel scopes (✅ done 2026-07-22 — do not re-add it), and the `documents.kind` CHECK still accepts `'balance'` (Slice-0 vocabulary) but **nothing ever writes it** — no migration needed, it is simply vestigial.

### Structural rule 1 — `replaceAllText` cannot loop

The Google Docs API has no iteration primitive. A template cannot say "for each payment row, emit a line." Two consequences shape everything below:

- **The invoice is per-payment-request.** One `payment_requests` row → one `files.copy` → one invoice PDF. Every payment placeholder on it is a *fixed* placeholder describing THAT one collection (`{{payment_amount}}`, `{{payment_milestone}}`, `{{payment_due_date}}`, `{{payment_trigger}}`). Nothing on the invoice has to repeat — the invoice keeps the pure `replaceAllText` model.
- **The contract's schedule block is builder-emitted (v8.3.1).** The app still loops over the job's `payment_requests` rows **in TypeScript**, but the composed block (§2c format) now lands inside the BUILT contract body (§2a) — emitted after the `payment` subsection, or as the final body block if that row was deleted. It is never a section row, so the money terms can never be edited or deleted out of the contract. On the invoice the same block remains the one `{{payment_schedule}}` token (status variant, §3).

Party-ADDED sections need no trick anymore: the built body (§2a) emits every live row in tree order, so added sections print IN PLACE. (The old `{{additional_sections}}` appendix token is RETIRED — §2e.)

A second consequence of "insert is text-only": a `replaceAllText`-filled block is **plain text with `\n` paragraph breaks**, inheriting the paragraph style of the placeholder it replaced — no Docs tables, no mixed bold/italic. This now binds the INVOICE's generated block and the frame tokens only; the contract body is inserted and styled by the builder (§2a), so its headings carry real named styles.

### Structural rule 2 — two token levels; the body resolves in TS, the frame by `replaceAllText` (v8.3.1)

Section bodies are *data* (`contract_sections.body`), and that data itself contains `{{field_key}}` tokens — `{{project_scope}}`, `{{total_due}}`, `{{net_payment_days}}` (the "specifics"). The old outer→inner request-ordering machinery (21 placeholder pairs replaced first, inner tokens second, all in one ordered `batchUpdate`) is **SUPERSEDED for the contract body**: the builder (§2a) resolves inner tokens in TypeScript *during composition*, before any API call, so the body arrives at the Doc fully resolved. What remains of the model:

- **The frame still fills by `replaceAllText`** — the §2e document-level tokens + the `replaceImage` swap, in the builder's second `batchUpdate` (§2a). `matchCase: true` (every placeholder is lowercase `snake_case`, so case-sensitive matching is both correct and cheaper than the legacy's `matchCase: false`).
- **The invoice keeps the flat one-batch `replaceAllText` model unchanged** — nothing repeats on it (§3).
- **Nesting is still exactly one level deep.** A section body may contain catalog `{{field_key}}` tokens ONLY — never a section, generated-block, or document-meta token (`{{contract_body}}`, `{{payment_schedule}}`, …); §2g enforces this server-side at write time. The `payment` body therefore *refers to* the Payment Schedule in prose; the block itself is builder-emitted (§2c).
- A placeholder may appear **any number of times** — `replaceAllText` replaces all occurrences frame-side, and the builder resolves every occurrence body-side. `{{client_name}}` in the preamble and again in the signature block is one request, not two.
- Every FRAME placeholder must get a request, even when its value is null: unmatched tokens survive into the exported PDF as literal `{{…}}` text. The generator builds its replacement map from the **full** key list in §5 and substitutes `""` for absent values — never from "whatever fields happen to have rows."

### Naming

Flat `snake_case` inside double braces: `{{client_name}}`, `{{net_payment_days}}`, `{{payment_schedule}}`. No dots (the legacy's `{{price1.unit_amount}}` / `{{customer.address.line1}}` style is gone), no camelCase, no spaces inside the braces.

Section KEYS stay **semantic** (`payment`, not `1_3_payment`): the legacy clause number is recorded in the library's `legacy` column for traceability, but it must not be baked into an identifier — sections are add/delete/reorder-able by either party during negotiation, so a key carrying "1.3" would go stale the first time someone deletes 1.2. There are no `{{section_*}}` placeholders anymore (§2a — the body is built from rows); the rendered clause **number** is computed at render time from the tree (§2a); the **key** never changes.

---

## 2. Contract template spec

### 2a. The contract body is BUILT, not templated (v8.3.1 — supersedes the placeholder-pair model)

The template's body area carries a single anchor token, `{{contract_body}}`. At render, the generator composes the entire numbered body in TypeScript — walking the live `contract_sections` tree (top tier by position, subsections by position within their parent) — and lands it with one `insertText`, then applies real heading styles (`updateParagraphStyle`, `namedStyleType` HEADING_1/HEADING_2) over the recorded ranges. Inner `{{field}}` tokens are resolved in TS during composition; the static frame's document-level tokens still fill via `replaceAllText`. The payment-schedule block (§2c format, unchanged) is builder-emitted after the `payment` subsection — never a row, never deletable. Consequences: the 21 `{{section_<key>}}`/`{{section_<key>_title}}` pairs and `{{additional_sections}}` no longer exist in the template; party-added sections print IN PLACE in tree order; deleted sections leave no residue; clause numbers are computed from the tree and never typed. The no-loop constraint (§1 structural rule 1) still governs `replaceAllText` templating — the invoice keeps that model — but the contract body loops in TS. Sean designs the frame and the named paragraph styles in the Docs UI; the builder supplies structure and text.

**Numbering is a pure function of the live tree** — computed at render (and by the editing surfaces for their live labels), never typed and never stored. Sibling order is the rows sharing a `parent_key`, ordered `(position asc, section_key asc)` (the same tie-break §4 pins). Top-tier rows number `1.`, `2.`, … in that order; each subsection numbers `<its parent's index>.<its own index within that parent>` — `1.1`, `1.2`, … Sub-point labels *inside* a body are render-only lower-roman `(i)`/`(ii)`/`(iii)`, resetting per body. Properties that make this the whole spec: any delete, insert, or reorder renumbers everything downstream automatically on the next computation; a top-level row with zero children is simply a numbered clause with a body (the legacy articles 3–8 form); and party-added sections number IN PLACE in the tree.

The library itself — 24 rows, a 2-tier tree — is §4's table + bodies. Correspondingly, **no section body cross-references another clause by number** — the legacy's one numeric cross-reference ("Payments outlined in the Agreement section 1.3", legacy 1.5) is rewritten to name the clause instead ("the Payment section of this Agreement"); numbers renumber automatically on every insert/delete/reorder.

*(The mock in `packet/data.js` carries `parent_key` on its section rows — including the `services_compensation` parent row — so the packet mock and this tree agree.)*

### 2b. The specifics — placeholders that live INSIDE section bodies

**Seventeen** placeholders appear inside library section bodies (the 8 original + the 9 terms tokens — the v8.3.1 terms extraction). All are catalog `field_key`s, so all are `contract_fields` rows or `jobs` projections; the builder resolves them in TS during body composition (§2a).

| placeholder | appears in | source |
|---|---|---|
| `{{project_scope}}` | `scope` | catalog `project_scope` (stored, either-party) |
| `{{deliverables}}` | `deliverables` | catalog `deliverables` (stored, either-party) |
| `{{work_start}}` | `term`, `payment_system` | catalog `work_start` (stored) — frozen to `jobs.work_start` at activate-signing; prints `format_date(jobs.work_start)` (`%B %d, %Y`) on both templates — the negotiation-time text value is input only (both templates render post-activation, so the frozen column always exists) |
| `{{subtotal}}` | `payment` | projection of `jobs.total_cents` |
| `{{discount}}` | `payment` | projection of `jobs.discount_cents` |
| `{{total_due}}` | `payment` | projection of `jobs.total_cents − jobs.discount_cents` |
| `{{client_email}}` | `payment_system` | projection of `clients.email` |
| `{{legal_jurisdiction}}` | `governing_law` | catalog `legal_jurisdiction` (stored) |
| `{{net_payment_days}}` | `payment_system` (×4) | catalog `net_payment_days` (terms, default 7) — prints spelled: "seven (7)"; the ¶6 email-count sentence tokenized too (2026-07-28 fold note 1 — no negotiable number left as prose) |
| `{{late_fee}}` | `payment_system` | catalog `late_fee` (terms, cents, default 15000) — prints `format_currency` |
| `{{revision_day_rate}}` | `revisions` | catalog `revision_day_rate` (terms, default 43500) — prints `format_currency` |
| `{{revision_hourly_rate}}` | `revisions` | catalog `revision_hourly_rate` (terms, default 8800) — prints `format_currency` |
| `{{revision_hours_threshold}}` | `revisions` (×2) | catalog `revision_hours_threshold` (terms, default 3) — spelled |
| `{{revision_window_hours}}` | `revisions` | catalog `revision_window_hours` (terms, default 24) — spelled (reverses the earlier "defines a working day" exclusion) |
| `{{exclusivity_months}}` | `exclusivity` (×3) | catalog `exclusivity_months` (terms, default 3) — spelled |
| `{{termination_notice_days}}` | `termination` | catalog `termination_notice_days` (terms, default 7) — spelled |
| `{{adjustment_window_days}}` | `revisions` | catalog `adjustment_window_days` (terms, default 30 — Sean 2026-07-28/E5; NO legacy source) — spelled |

**Rendering rule**: the builder formats per catalog type — `money` → `format_currency` · `number` day/month/hour counts → the legal spell-out helper `format_count_legal(n)` = `"seven (7)"` (English words for 0–31, else plain digits — flag if ever exceeded; Templates NV5, §8). So `{{net_payment_days}}` prints `seven (7)`, making the rendered sentences byte-identical to the legacy when defaults are untouched.

`{{project_scope}}` and `{{deliverables}}` are `textarea` fields: multi-paragraph values insert as literal `\n` paragraph breaks and inherit the body paragraph's style. They cannot carry rich text (no bold, no bullets rendered as Docs list items) — plain paragraphs only; body list lines render with composed `(i)`/`(ii)` prefixes (§2a).

Sections added by a party during negotiation may contain any of these same tokens (the builder resolves them identically). Unknown or malformed tokens no longer reach a PDF: §2g rejects them server-side at write time (`422 unknown_token` / `422 token_syntax`); the section editor mirrors the same allowed-token list for its "insert a field" UX.

### 2c. `{{payment_schedule}}` — PINNED (E3 confirmed 2026-07-28)

**Delivery.** On the CONTRACT the block is **builder-emitted** into the built body (§2a) — a "Payment Schedule" heading + the lines below, emitted after the `payment` subsection (or as the final body block if that row was deleted); it is never a section row, so **the money terms can never be edited or deleted out of the contract**. On the INVOICE it remains **one document-level `{{payment_schedule}}` token** (the invoice keeps the flat `replaceAllText` model), status variant. The draft's original reasons stand: sections are deletable by either party, and the money terms must not be able to leave the contract; section bodies may never carry generated-block tokens (§2g).

Rows = the job's `payment_requests` where `status != 'void'`, ordered `(kind='deposit') DESC, position ASC` (the same order the fire predicate and `jobs.get` use, so display order and fire order never disagree). **Void rows are excluded from the lines, the sums, and the counts in BOTH variants** (a voided milestone's history lives in events and the portal, not on legal paper). `k` = a row's 1-based index in that order; `N` = the row count.

**One line per row — one template, one varying slot:**

```text
Payment <k> of <N> — <label> — <amount>, <phrase> · <remaining> remaining.
```

- **`label`** = `payment_requests.milestone` — free text; a deliverable OR a date-like phrase (the machine trigger lives in `phrase`, so a date-flavored milestone never conflicts with the due wording). Null fallback: `kind='deposit'` → `Booking payment`; any other kind → the label segment AND its `— ` separator are **elided** (never print `Payment 2 of 3 — Payment 2 — …`).
- **`amount`** = `format_currency(amount_cents)` — the TS port of `admin_push.py` (`$X,XXX.XX`: ASCII `$`, comma thousands, always two decimals; the legacy source is `f"${dollars:,.2f}"`, verified 2026-07-24).
- **`phrase`, contract variant** (the due phrase): `kind='deposit'` → `due on signing` · `trigger_type='date'` → `due ` + `format_date(due_date)` (`%B %d, %Y`, zero-padded day — `September 01, 2026`, matching the legacy port) · `trigger_type='manual'` → `due on request when the milestone is reached`.
- **`remaining`** (the running remaining-due) = `format_currency((jobs.total_cents − jobs.discount_cents) − Σ amount_cents of rows 1..k)` — cumulative over the same filtered, ordered rows. **Schedule arithmetic, never ledger arithmetic**: a row's `paid` status does not change it — the ledger lives in `{{amount_paid_to_date}}` / `{{balance_outstanding}}` / `{{balance_after_payment}}` (§3). Because contracts render only after `activate-signing` enforces the sum invariant, and a post-signing single-row void must be paired with a matching adjustment (Slice 3), the final row's remaining is `$0.00` at every legitimate render. The generator does NOT clamp or hide a non-zero final remaining — printing it is the correct alarm that the invariant was bypassed.
- **Discount trailer**, only when `jobs.discount_cents > 0` (mirrors the legacy's "(iii) Discount, if applicable"): a blank line, then `Discount applied: −` + `format_currency(discount_cents)` (U+2212 minus — Templates NV4, §8).

**Contract variant, worked example** (subtotal $5,500.00 − discount $500.00 = net owed $5,000.00):

```text
Payment 1 of 3 — Booking payment — $2,500.00, due on signing · $2,500.00 remaining.
Payment 2 of 3 — On first-draft delivery — $1,500.00, due September 01, 2026 · $1,000.00 remaining.
Payment 3 of 3 — On launch — $1,000.00, due on request when the milestone is reached · $0.00 remaining.

Discount applied: −$500.00
```

**Invoice status variant** — same rows, same order, same `k`/`N`/`label`/`amount`/`remaining`; only `phrase` differs (the state phrase): the invoice's OWN row → `due now (this invoice)` · `status='paid'` → `paid ` + `format_date(paid_at)` · `status='requested'` (another concurrently-open row) → `requested, awaiting payment` · `status='pending'` → `scheduled (` + its contract due phrase + `)`.

```text
Payment 1 of 3 — Booking payment — $2,500.00, paid August 14, 2026 · $2,500.00 remaining.
Payment 2 of 3 — On first-draft delivery — $1,500.00, due now (this invoice) · $1,000.00 remaining.
Payment 3 of 3 — On launch — $1,000.00, scheduled (due on request when the milestone is reached) · $0.00 remaining.

Discount applied: −$500.00
```

**Why the invoice's remaining column is schedule math, not ledger math**: if it subtracted only *paid* rows it would double-report `{{balance_outstanding}}` and desynchronize the moment rows are paid out of order; as schedule math it states what the parties agreed remains after each scheduled payment, and it prints identically on contract and invoice — one generator, one mode flag on the phrase slot.

**Date-handling rule for the TS port**: `due_date` is a Postgres `date` (`YYYY-MM-DD`) — never `new Date("YYYY-MM-DD")` then format (JS parses that as UTC midnight; a formatter west of UTC prints the PREVIOUS day). Format `date` columns by splitting the string (Templates NV2, §8). `paid_at` (timestamptz) and the invoice's generation date format in the pinned business timezone (America/New_York — see the timezone pin, §3 `{{invoice_date}}`).

### 2d. The contractor signature image

Not a text placeholder. The template carries an **inline image** whose **alt text (description) is exactly `contractor-signature`**; the generator swaps its content with `replaceImage`.

- Read the objectId **from the COPY**, not the template: `documents.get?fields=inlineObjects`, match on the alt text. Template objectIds surviving `files.copy` is undocumented behavior and must not be relied on (IMPLEMENT landmine 14).
- `replaceImage` request in the same batch, `imageReplaceMethod: 'CENTER_CROP'`, `uri = SIGNATURE_IMAGE_URL` (`https://cdn.august.style/media/signature-horvath.png`, raw PNG — `replaceImage` accepts PNG/JPEG/GIF, **not** webp, which is why the asset bypasses the CDN's auto-webp image route).
- The **dummy image's dimensions in the template control the final rendered size** — size the placeholder image in the Doc exactly as the signature should print (the source PNG is 375×100, transparent).
- Requirement on the dummy: it must be a real inline image (Insert → Image), not a drawing or a table cell background, and it must be the only object carrying that alt text.
- **Audit copy (P4-trace/P5)**: at contractor-sign time (`approve-signature`, §2f) the `signatures` row stores `signature_image_url` = the env value used (audit); the generator always reads the env var.

### 2e. Document-level placeholders

These live in the template's static frame (preamble, parties block, signature block, footer) — not in any section body, so no party can delete them during negotiation.

| placeholder | value |
|---|---|
| `{{contract_number}}` | `CONTRACT-<stem>`, where `<stem>` is `jobs.id` minus the `job_` prefix (E6 — the legacy-echo `KON-` prefix is retired) |
| `{{effective_date}}` | `signatures(party='contractor').signed_date`, formatted — **stamped ONCE at `approve-signature` (§2f); `""` on the review copy; reused verbatim on any regeneration** |
| `{{project_title}}` | projection of `jobs.title` |
| `{{client_name}}` · `{{client_business}}` · `{{client_title}}` · `{{client_email}}` · `{{client_phone}}` | catalog identity fields (per-job snapshot rows seeded from `clients`) |
| `{{client_address_line1}}` · `{{client_address_city}}` · `{{client_address_state}}` · `{{client_address_postal}}` · `{{client_address_country}}` | catalog identity fields |
| `{{client_identity_line}}` | computed — `"<name>, <title> of <business>"` with empty parts and their punctuation elided |
| `{{client_address}}` | computed — one-line `"line1, city, state postal, country"` with empty parts elided |
| `{{contractor_legal_name}}` | catalog `contractor_legal_name` ← `jobs.contractor_legal_name` |
| `{{additional_sections}}` | **RETIRED (v8.3.1)** — superseded by the builder (§2a): party-added sections print IN PLACE in tree order; no appendix block exists |
| `{{contractor_signed_date}}` | `signatures(party='contractor').signed_date`, formatted — `""` on the review copy (§2f) |
| `{{client_signed_name}}` | `signatures(party='client').legal_name` — `""` on the review copy |
| `{{client_signed_date}}` | `signatures(party='client').signed_date`, formatted — `""` on the review copy |

**Why the two composed lines exist.** `client_title`, `client_business`, and every address part are optional in the catalog (`req: no`). The legacy preamble reads `{{customer.name}}, {{customer.title}} of {{customer.business}}, {{customer.address.line1}}, …` — with an empty title or business that renders as `"Dana Reyes,  of , 12 Main St"`. `replaceAllText` cannot do conditionals, so the elision has to happen in the app: `{{client_identity_line}}` and `{{client_address}}` are those two runs of text composed in TypeScript. Use the composed forms wherever punctuation joins optional parts (preamble, signature block); use the individual fields where each sits on its own line and a blank line is acceptable (the invoice's address block).

**Contractor identity other than the name is template-static** (per the catalog): `Digital Business Consultant`, `Massachusetts, US`, phone, and contact email are typed into the Doc, not placeholder-ized. Only `{{contractor_legal_name}}` varies per job.

**Seed mapping (P2)**: `address.line1→client_address_line1`, `city→_city`, `state→_state`, **`postal_code→client_address_postal`**, `country→_country` — the jsonb key and the field_key deliberately differ on postal; never "align" them.

### 2e-bis. The static frame — exact text (reviewable here, inserted programmatically per §7)

**Contract frame** (legacy preamble adapted: dotted tokens → v8 composed tokens; contractor identity static per the catalog; contact email per §6.4; the `or "kon"` nickname DROPPED per E6):

```text
INDEPENDENT CONTRACTOR AGREEMENT

This independent contractor freelance project agreement ("AGREEMENT"), dated {{effective_date}} (the "EFFECTIVE DATE") is made between {{client_identity_line}}, {{client_address}} (the "COMPANY") and {{contractor_legal_name}}, Digital Business Consultant, Massachusetts, US (the "FREELANCER"), to delineate the exclusive terms and conditions encompassing and circumscribing a legally binding exchange of monetary compensation for hired professional digital web services.

Roles and expectations define the mutual obligations establishing the Company's specifications, project scope, and requirements for the Freelancer to expedite service-developed deliverables.

The parties agree as follows:

[ {{contract_body}} — the single body anchor (§2a): the builder composes the whole numbered body
  + the Payment Schedule block here, from the live section tree ]

The undersigned agree to and accept the terms of this Agreement as of the dates below.

FREELANCER
Full Name: {{contractor_legal_name}}
Title: Digital Business Consultant
Company: {{contractor_legal_name}}
Address: Massachusetts, US
Email: sean@contract.august.style
Email: sean@august.style
        SIGNED   [inline image: contractor-signature]
        DATED    {{contractor_signed_date}}

COMPANY
Full Name: {{client_name}}
Title: {{client_title}}
Company: {{client_business}}
Address: {{client_address}}
Email: {{client_email}}
Phone: {{client_phone}}
        SIGNED   {{client_signed_name}}
        DATED    {{client_signed_date}}

[footer: Independent Contractor Freelance Agreement · page number]
```

Frame notes: the legacy's `"AGREEMENT" or "kon"` nickname is **DROPPED** (E6 2026-07-28 — a Stripe-sku-era artifact): the parenthetical is `("AGREEMENT")`. The preamble/signature blocks use the composed `{{client_identity_line}}`/`{{client_address}}` per §2e's elision rule; the legacy's page-8 `{{project_scope_full}}` attachment page is retired (the merged `project_scope` prints inline in `scope`); `{{effective_date}}` semantics are pinned by §2f (stamped once at `approve-signature`; blank on the review copy). Page breaks around the body/signature seam are typed into the template (they survive `files.copy`).

**Invoice frame** (static text only — the placeholder slots are §3's):

```text
INVOICE
# {{invoice_number}}

Date      {{invoice_date}}
Project   {{project_title}}
Starting  {{work_start}}
Payment   {{payment_position}} of {{payment_count}} payments

Amount Due  {{payment_amount}}

{{contractor_legal_name}}            Billing                        Client
Digital Business Consultant          {{client_business}}            {{client_name}}
Massachusetts, US                    {{client_address_line1}}       {{client_title}}
              {{client_address_city}}, {{client_address_state}} {{client_address_postal}}
sean@august.style                         {{client_phone}}               {{client_email}}

[itemization slot: {{payment_schedule}} — status variant]

Terms
Please submit each payment as its milestone is reached — you will receive an email with an invoice and a payment link each time.
Late payments are subject to fees stipulated in the service agreement.

Subtotal                       {{subtotal}}
Discount                       {{discount}}
Total                          {{total_due}}
Amount Paid                    {{amount_paid_to_date}}
Balance outstanding            {{balance_outstanding}}
Remaining after this payment   {{balance_after_payment}}

Pay at {{pay_url}}
Payments are processed on the next page of our payments portal by Stripe. They can be made via Credit, debit, ACH, PayPal, and other popular services.

If you have any questions regarding this invoice, please contact {{contractor_legal_name}} at sean@contract.august.style

Thank you for your business.
```

Invoice frame notes: the legacy's "Ending" row is retired with `work_end` (§3's mapping table); the Terms copy is the schedule-neutral rewrite of the legacy's two-payment wording ("Late payments…" kept verbatim); the contact line's address changes to `sean@contract.august.style` per §6.4 and the name becomes `{{contractor_legal_name}}`; the Stripe methods blurb is kept — verify its wording against the Slice-3 Elements method set before go-live (Templates NV6, §8). The expected invoice REDESIGN (Sean, 2026-07-28) is Sean's Docs-UI work over this same placeholder set; no pipeline change.

### 2f. Two render modes, one template — the VERIFIED signing sequence (Sean, 2026-07-28)

The same contract template is rendered twice, differing only in the signature values:

| | `documents.kind = 'contract'` (review copy) | `documents.kind = 'signed_contract'` |
|---|---|---|
| when | `activate-signing` — emailed to the client to review | at `approve-signature` (below) |
| contractor signature image | `replaceImage` with a **transparent blank PNG** (same 375×100 box, same alt-text mechanism — no index math) | `replaceImage` with the real `SIGNATURE_IMAGE_URL` |
| `{{contractor_signed_date}}` / `{{effective_date}}` | `""` (nothing is stamped yet) | filled — both read the ONE stored `signatures(party='contractor').signed_date` |
| `{{client_signed_name}}` / `{{client_signed_date}}` | `""` | filled |

**The sequence (the contractor signs LAST, with an admin verification step; supersedes the earlier auto-apply-after-client-signs wording):**

1. **`activate-signing`** (admin, from `agreed`) — freeze, review render (blank contractor block per the table), email to the client.
2. **Client signs** — typed name + date → `signatures(party='client')` row (+ ip/user_agent audit). Status STAYS `signing`. The platform emails the ADMIN (Slice-2 template, `template_key: "signature_review"`): "<client> signed <job>; verify and approve." A client may re-sign while un-approved (their signature row upserts; the admin reviews the latest) — also the fix path if the admin spots a problem.
3. **Admin verifies** — a Slice-2 admin surface showing the client's `legal_name` + signed date against the frozen contract.
4. **`approve-signature`** — the NEW Slice-2 action (admin-only, `POST /api/sign?_action=approve-signature`; precondition: `status = 'signing'` AND a client signature row exists, else 409). It writes `signatures(party='contractor')`, stamping `signed_date = now()` — **this moment IS the effective date** under signs-last-with-verification; runs the signed render (real signature PNG); flips `signing → signed` (the transition-6 owner is now `approve-signature`); and sends **the ONE email** to the client: signed contract PDF + first invoice PDF as attachments + the log-in-to-pay direction (the first payment request fires with it, per the standing one-email pin).
5. Admin rejection recourse: no in-band `reject-signature` in the minimal cut — out-of-band contact; the client re-signs (step-2 upsert). A named `reject-signature` action is a future option.

**Landmine — do not re-stamp the effective date.** Both `{{effective_date}}` and `{{contractor_signed_date}}` read the single stored `signatures(party='contractor').signed_date`, written once at `approve-signature`; the review copy prints both blank; no render ever calls `format_date(now())` for either. Any regeneration reuses the stored value verbatim, so the two PDFs (both hashed into `documents`) can never disagree on the contract's own date.

### 2g. Server-side token preservation

**The hazard.** Section bodies are negotiable data, and §2b's inner tokens are how the specifics enter the signed PDF. Nothing previously stopped `update-section` from accepting a body with `{{project_scope}}` deleted — the section survives, the scope silently vanishes from a signed legal document. (Deleting the whole SECTION stays allowed and is a different thing: deletion is *loud* — a `section_deleted` event, digest line, agree-invalidation — while token loss inside an edit was *silent*. This closes the silent path.)

**Mechanism.**
1. `api/_lib/contract-sections-library.ts` exports, next to the 24 bodies, `REQUIRED_TOKENS: Record<section_key, string[]>` — **derived at module load by regexing the body constants themselves** (`/\{\{([a-z0-9_]+)\}\}/g`), never a hand-maintained twin list, so it cannot drift from the text. (The terms tokens (§2b) are absorbed automatically; the two parent bodies and `general`'s empty body simply contribute empty required sets.)
2. `ALLOWED_BODY_TOKENS` = the catalog `field_key` set, exported by **`contract-fields.ts` itself** (derived from its own catalog array — same module, one source, zero drift) and PASSED to the library's validator by every caller. It deliberately does NOT live in the generated library module: that module stays runtime-import-free so the IMPLEMENT's §1.0.10 `node --experimental-strip-types` verify can load it (node never remaps a `./x.js` specifier onto an on-disk `x.ts`). Bodies may contain ONLY these — the §1 one-level-nesting rule: never a generated-block or document-meta token (`contract_body`, `payment_schedule`, signature/date tokens, …). Design pass v8.4.2's `client_ein` joins this set automatically (the vocabulary is derived from the catalog array), so `{{client_ein}}` is a LEGAL body token from the moment the catalog lands; no library body uses it, so `REQUIRED_TOKENS` and the generator are untouched — and §2a's **Seventeen** placeholders count is therefore unchanged. Whether the contract FRAME prints the counterparty's EIN in its identity block is a Slice-2 template decision, named here and deliberately not made.
3. **`update-section`** validates the incoming body BEFORE writing:
   - **(a) Syntax** — the body must tokenize cleanly: every `{{` closes with `}}` before the next `{{`; token text matches `^[a-z0-9_]+$`; no unmatched `{{` or `}}` remains.
   - **(b) Known tokens** — every token ∈ `ALLOWED_BODY_TOKENS`. An unknown-but-well-formed token would print literally into a signed PDF, so the server rejects it (detail carries the offending tokens). The editor may allow "insert a field" UX only from the same mirrored list.
   - **(c) Required set** — for a row whose `section_key` is in the library: every member of `REQUIRED_TOKENS[section_key]` must still be present in the new body.
4. **`add-section`** (party-added, non-library key): checks (a) + (b) only — no required set.
5. **The library self-checks at build/verify time** (v8.4.1 — the tripwire against a future library edit shipping a typo'd token): the IMPLEMENT's §1.0.10 verification asserts every one of the 24 bodies passes (a)–(c) against itself, and the generator's `--check` byte-diff re-runs on every regeneration. A per-job-creation runtime re-assert is deliberately NOT added: the library is immutable compiled code between deploys, so re-validating the same static data on every insert would be pure overhead — the build-time face IS the enforcement.
6. The section editor mirrors the same constants client-side for live warnings (the `contract-fields.ts` mirrored-catalog pattern); the server checks remain authoritative.

**Error codes — CANONICAL (all three carry in the IMPLEMENT's canonical error table):** `422 token_syntax` (detail `{message}`) · `422 unknown_token` (detail `{tokens:[…]}`) · `422 required_token_missing` (detail `{section_key, missing:[…]}`). 422 because the request is well-formed but semantically unacceptable — the same flavor as the activation set.

One markdown-subset rule rides along (§6.10): no formatting marker may split a token — `{{project_**scope**}}` fails syntax, since `*` breaks `^[a-z0-9_]+$`.

---

## 3. Invoice template spec

**One invoice per `payment_requests` row.** Generated when a row flips to `requested` — at signing for the row(s) due at signing, by the Slice-3 cron for date rows, by `request-payment` for manual rows. `documents.payment_request_id` is the FK that makes each invoice traceable to its collection.

### Placeholder set

**Doc meta**

| placeholder | value |
|---|---|
| `{{invoice_number}}` | computed — `INVOICE-<stem>-<position>` (`<stem>` = `jobs.id` minus `job_`; `<position>` = `payment_requests.position`; prefix per E6 — `INV-` retired) |
| `{{invoice_date}}` | computed — generation date **in America/New_York**, `format_date` (the same timezone pin governs every timestamptz→date print: `paid_at`, `signed_date`) |
| `{{project_title}}` | projection of `jobs.title` |
| `{{contract_number}}` | computed — `CONTRACT-<stem>`, ties the invoice to its contract |
| `{{work_start}}` | catalog `work_start` (frozen `jobs.work_start` post-signing; prints `format_date`) |

**Pin (P1 — do not "reconcile")**: `{{invoice_number}}`'s suffix is the raw `position` (stable forever, unique per job); `{{payment_position}}` is the fire-order ordinal among non-void rows. They can legitimately differ — a deposit authored after two milestones is `INVOICE-…-3` yet prints "Payment 1 of 3". Number stability beats prettiness; leave them alone.

**This payment** (replaces the whole `price1.*` / `price2.*` scheme)

| placeholder | value |
|---|---|
| `{{payment_amount}}` | `format_currency(payment_requests.amount_cents)` |
| `{{payment_milestone}}` | `payment_requests.milestone`; null fallback `Booking payment` (deposit) else `Payment <k>` (§2c's ordinal — the elision rule applies only inside the generated block; this standalone slot always prints something) |
| `{{payment_due_date}}` | `format_date(due_date)`, or `"On signing"` (`kind='deposit'`), or `"On request"` (`trigger_type='manual'`) |
| `{{payment_trigger}}` | the human due-phrase from §2c (`"due on signing"` / `"due September 01, 2026"` / `"due on request when the milestone is reached"`) |
| `{{payment_position}}` | computed — 1-based ordinal of this row among non-void rows in fire order |
| `{{payment_count}}` | computed — count of non-void rows (`schedule_summary.row_count`) |

`{{payment_amount}}` can be typed into the Doc in both the header "Amount Due" slot and the totals block — one `replaceAllText` request fills every occurrence, which is why the legacy needed `{{payment1_due}}` twice and v8 needs one name once.

**Job money and running balance**

| placeholder | value |
|---|---|
| `{{subtotal}}` | projection of `jobs.total_cents` |
| `{{discount}}` | projection of `jobs.discount_cents` |
| `{{total_due}}` | projection of `total_cents − discount_cents` (net owed) |
| `{{amount_paid_to_date}}` | computed — `Σ amount_cents WHERE status='paid'` at generation time (`schedule_summary.paid_cents`); excludes this invoice, which is `requested` |
| `{{balance_outstanding}}` | computed — `total_due − amount_paid_to_date` (**includes** this invoice) |
| `{{balance_after_payment}}` | computed — `total_due − amount_paid_to_date − payment_amount` (what remains **after** this invoice is paid) |
| `{{payment_schedule}}` | generated block, **status variant** — see below |

Both balances are given because an invoice legitimately wants both numbers and the legacy conflated them: the old balance doc's "Amount Paid / Balance Due" pair was really `{{payment1_due}}` / `{{payment2_due}}` — the two hardcoded slots, not a computed ledger. Label them unambiguously in the Doc ("Balance outstanding" / "Remaining after this payment").

**Schedule block, status variant.** Same placeholder name, same rows/order/line template as §2c; the renderer's mode flag swaps the due phrase for the state phrase (`due now (this invoice)` / `paid <date>` / `requested, awaiting payment` / `scheduled (<due phrase>)`) — which is what turns the legacy's fixed two-row Item/Term/Amount table into an itemization of any N rows. Example and full rules in §2c.

**Identity and portal**

| placeholder | value |
|---|---|
| `{{client_name}}` · `{{client_business}}` · `{{client_title}}` · `{{client_email}}` · `{{client_phone}}` | catalog identity fields |
| `{{client_address_line1}}` · `{{client_address_city}}` · `{{client_address_state}}` · `{{client_address_postal}}` · `{{client_address_country}}` | catalog identity fields (the invoice's address block puts these on their own lines, so blanks are cosmetically fine) |
| `{{client_address}}` | computed one-liner, if the design prefers a single line |
| `{{contractor_legal_name}}` | catalog `contractor_legal_name` |
| `{{pay_url}}` | computed — `https://contract.august.style/pay?pr=<payment_requests.id>` |

Contractor address / title / phone / contact email are template-static, as on the contract.

### How this replaces the legacy scheme

| legacy token | v8 | why |
|---|---|---|
| `{{docs.invoice.id}}-{{price1.count}}` | `{{invoice_number}}` | one computed number per collection |
| `{{price1.count}} of {{product.total_payments}}` | `{{payment_position}} of {{payment_count}}` | counted from live rows, not a stored total |
| `{{price1.unit_amount}}` / `{{price2.unit_amount}}` | `{{payment_amount}}` + `{{payment_schedule}}` | one row's amount here; all rows in the generated block |
| `{{price1.nickname}}` / `{{price2.nickname}}` | `{{payment_milestone}}` | per-row `payment_requests.milestone` |
| `{{price1.pay_by}}` / `{{price2.pay_by}}` | `{{payment_due_date}}` / `{{payment_trigger}}` | per-row `due_date` + `trigger_type` |
| `{{payment1_due}}` / `{{payment2_due}}` | `{{payment_amount}}` | the two hardcoded slots collapse into one per-invoice value |
| `{{amount_paid}}` (literal `"$0.00"`) | `{{amount_paid_to_date}}` | a real ledger sum over `status='paid'` rows |
| `{{amount_due}}` (marked DEFUNCT in `admin_push.py`) | `{{balance_outstanding}}` / `{{balance_after_payment}}` | computed, unambiguous |
| `{{subtotal}}` / `{{amount_off}}` / `{{total}}` | `{{subtotal}}` / `{{discount}}` / `{{total_due}}` | catalog money projections off `jobs` |
| `{{customer.*}}` (dotted) | `{{client_*}}` (flat) | catalog identity naming |
| `{{contract.work_end}}` | — | no `work_end` field in v8 (§6 item 2 — settled) |
| `{{product.login_name}}` / `{{product.login_keyword}}` | — | auth is email + password now, not last-name + keyword |
| `bal-xxx-xxx.txt` entirely | — | balance retired; every collection is an invoice |
| `{{price2.pay_days}}` / `{{price2.late_fee}}` | `{{net_payment_days}}` / `{{late_fee}}` | terms variables with the legacy starters (v8.3.1 extraction — §6.1 closed) |

---

## 4. The prefab section library — the legacy TREE (24 rows, v8.3.1)

This is the content of `api/_lib/contract-sections-library.ts`. Job creation seeds one `contract_sections` row per entry (`job_id`, `section_key`, `parent_key`, `position`, `title`, `body`, `is_edited: false`, `updated_by: null`, `pending_review_by: null`). **The library holds the text; the builder (§2a) composes it into the Doc** — a never-edited job renders exactly the words below. The library TS is a **GENERATED artifact**: `scripts/gen-sections-library.mjs` emits it from this §4 (incl. `parent_key` per row) and a byte-diff check keeps them identical — never hand-edit the TS.

Wording is the legacy contract's, lightly modernized: defined terms (COMPANY / FREELANCER / DELIVERABLES / PAYMENTS) preserved, sentences preserved, the one numeric cross-reference renamed, and the two-payment assumptions in 1.3 / 1.5 replaced with schedule-neutral language. **"Lightly modernized" concretely means**, exhaustively: inserted copulas ("is to"), defined-term capitalization, "discount rate"→"discount", and the 9.1 subject-verb repair ("governs"→"govern") — nothing else. Deliberate legal-substance deltas are individually noted at their bodies (the deliverables cross-reference sentence is KEPT per Sean/E7).

**Article-preamble handling — REVERSED (v8.3.1).** The flat library folded the legacy's article preambles into sections; with the 2-tier tree, parents exist to hold them again: article 1's preamble is `services_compensation`'s body, article 2's is `ownership_authorship`'s, and article 9's — the independent-contractor paragraph, the most substantive of the three — stays a first-class reviewable row (`independent_contractor`, now a subsection under `general`, whose own body is empty). That is a deliberate deviation from the legacy's unnumbered-preamble form (it renders as 9.1 and shifts governing_law to 9.2, etc.; numbering is computed, so nothing else moves) — its own row = its own review flag + a title that says what it is. Articles 3–8 have no sub-clauses and stay top-level one-to-one. The two splits this forces are marked at `services_compensation`/`scope` and `ownership_authorship`/`ownership`.

| # | section_key | parent_key | position | title | legacy source |
|---|---|---|---|---|---|
| 1 | `services_compensation` | — | 10 | Services and Compensation | 1. heading + preamble |
| 2 | `scope` | `services_compensation` | 10 | Scope of Work | 1. preamble (partial) + 1.1 (partial) |
| 3 | `deliverables` | `services_compensation` | 20 | Deliverables | 1.1 |
| 4 | `term` | `services_compensation` | 30 | Term | 1.2 |
| 5 | `payment` | `services_compensation` | 40 | Payment | 1.3 |
| 6 | `expenses` | `services_compensation` | 50 | Expenses | 1.4 |
| 7 | `payment_system` | `services_compensation` | 60 | Payment System | 1.5 |
| 8 | `revisions` | `services_compensation` | 70 | Revisions | 1.6 |
| 9 | `ownership_authorship` | — | 20 | Ownership and Authorship | 2. heading + preamble |
| 10 | `ownership` | `ownership_authorship` | 10 | Ownership | 2.1 |
| 11 | `authorship_showcase` | `ownership_authorship` | 20 | Authorship & Showcase Rights | 2.2 |
| 12 | `exclusivity` | `ownership_authorship` | 30 | Exclusivity Maintenance Period | 2.3 |
| 13 | `confidentiality` | — | 30 | Confidentiality and Non-Disclosure | 3 |
| 14 | `non_solicitation` | — | 40 | Non-Solicitation | 4 |
| 15 | `representations` | — | 50 | Representations | 5 |
| 16 | `termination` | — | 60 | Term and Termination | 6 |
| 17 | `limitation_of_liability` | — | 70 | Limitation of Liability | 7 |
| 18 | `indemnity` | — | 80 | Indemnity | 8 |
| 19 | `general` | — | 90 | General | 9. heading |
| 20 | `independent_contractor` | `general` | 10 | Independent Contractor Status | 9. preamble |
| 21 | `governing_law` | `general` | 20 | Governing Law and Dispute Resolution | 9.1 |
| 22 | `notices` | `general` | 30 | Notices | 9.2 |
| 23 | `severability` | `general` | 40 | Severability | 9.3 |
| 24 | `entire_agreement` | `general` | 50 | Entire Agreement | 9.4 |

`position` is 10-spaced WITHIN each tier (sibling order = rows sharing `(job_id, parent_key)`, ordered `(position asc, section_key asc)` — the tie-break is pinned) and deliberately non-unique, so gaps and collisions are both harmless. The server places rows from intent params (`parent_key`/`after_key`) and silently re-spaces a tier when a gap runs out — order-preserving, so NOT a content change.

---

**1 · `services_compensation` — "Services and Compensation" — top-level, position 10** *(legacy 1. heading + preamble)*

```text
The Company retained the Freelancer. This Agreement ascribes the Freelancer's orchestration of services that produce the Company's digital product (the "DELIVERABLES").
```

*(SPLIT from `scope` (v8.3.1): this is the legacy article-1 preamble, returned to its parent now that parents exist. The legacy's unclosed quote/colon on ("DELIVERABLES): is repaired to ("DELIVERABLES") — the sub-clauses no longer follow inline (U1).)*

---

**2 · `scope` — "Scope of Work" — under `services_compensation`, position 10** *(legacy 1. preamble (partial) + 1.1 (partial))*

```text
The agreed scope of work is:

{{project_scope}}
```

*(SPLIT (v8.3.1): the first paragraph — the legacy article-1 preamble — moved to `services_compensation`'s body above. The remaining sentence "The agreed scope of work is:" is new connective text (U1): the scope now prints inline rather than under 1.1.)*

---

**3 · `deliverables` — "Deliverables" — under `services_compensation`, position 20** *(legacy 1.1)*

```text
The Freelancer was hired by the Company to create:

{{deliverables}}

All work described in the Scope of Work section of this Agreement is included in the Deliverables.
```

*(The legacy's "A more detailed project scope is attached to this document." is retired: the catalog merged `project_scope_summary` + `project_scope_full` into one client-readable `project_scope` that now prints inline, so there is no attachment to point at. The closing sentence "All work described in the Scope of Work section of this Agreement is included in the Deliverables." is a deliberate legal-text ADDITION — KEPT per Sean, E7 2026-07-28 (U2): it replaces the retired scope-attachment mechanism by binding the now-inline scope into the Deliverables definition.)*

---

**4 · `term` — "Term" — under `services_compensation`, position 30** *(legacy 1.2)*

```text
The Freelancer begins work upon receipt of the Company's first project payment for services rendered, slated to start {{work_start}}.

All work is to be completed and delivered to the Company, including any training and Deliverable usage educational tutorials, by the date shown for the final milestone in the Payment Schedule of this Agreement.
```

*(The legacy's second `{{contract.work_end}}` has no v8 source — the catalog dropped `work_end` on the grounds that a completion target is expressed as a milestone. The clause therefore points at the schedule's final milestone rather than at a date field. See §6 item 2 — settled.)*

---

**5 · `payment` — "Payment" — under `services_compensation`, position 40** *(legacy 1.3)*

```text
The Company and the Freelancer determined and documented in this Agreement all services to be rendered.

The Freelancer is to fulfill all requests for development and design.

The Company is to compensate the Freelancer the flat rate of {{subtotal}}. The Freelancer has granted the Company a discount of {{discount}}, leaving the full balance due as {{total_due}}, payable according to the Payment Schedule set out in this Agreement (the "PAYMENTS").

Except as otherwise required by law, the Company shall not withhold any sums or payments made to the Freelancer for social security or federal, state, and local tax, nor liabilities or contributions.

Withholdings, liabilities, and contribution financial responsibilities are solely the Freelancer's to complete.

Further, the Freelancer hereby acknowledges their understanding that services rendered are not covered by unemployment compensation laws, nor are they intended to be covered by workers' compensation laws.
```

*(The legacy's inline "(i) Payment 1 … (ii) Payment 2 … (iii) Discount" list is gone — that list IS the Payment Schedule block, builder-emitted after this subsection (§2a/§2c) so no party can delete the money terms out of the contract.)*

---

**6 · `expenses` — "Expenses" — under `services_compensation`, position 50** *(legacy 1.4)*

```text
Development expenses may include costs related to and serving for production of Deliverables according to agreed-upon Company-defined Deliverable requirements. These are included but not limited to costs of Deliverable digital and online architecture, website, domain, and digital media hosting, user-interface, graphic, system and motion design, integrated frontend and backend automation, artificial intelligence services, and other service obligations as defined in the project scope for which this Agreement is formed.

Please refer to your project scope and/or project implementation documentation to review the expense details discussed at initiation and onboarding. All expenses arising from production of the Deliverable have been identified, extensively researched, then calculated. These expenditures were detailed and presented to the Company during planning.

The Freelancer will initiate any digital service architecture needed for these expenses, and then notify the Company, providing any necessary details needed for the Company to complete payments of these services. This intention is to keep billing logins and Company credit card details with Company only, unless otherwise discussed.

Please note that if the Company should become unresponsive during these phases of development, the Freelancer will keep development moving and on schedule by covering expenses as necessary.

These expenses do not require any further, additional pre-approval by the Company on a specific, per cost basis. The Company will reimburse the Freelancer any and all of these expenses directly or else have them added to their final payment invoice.
```

---

**7 · `payment_system` — "Payment System" — under `services_compensation`, position 60** *(legacy 1.5)*

```text
Payments set out in the Payment section of this Agreement will be requested by the Freelancer of the Company through the Freelancer's client payments portal, the same system that supplied and coordinated signing of this Agreement.

Payments Portal: https://contract.august.style
Sign in as: {{client_email}}

The Company signs in with the email address above and the password provided to the Company directly by the Freelancer. Each payment request is emailed to the Company with a link to its own invoice, which the Company may download for its records, and to the page where that payment is taken. The payment system presents an itemized list alongside requests for billing details needed for taxation purposes. It was developed using Stripe, Inc. embedded interfaces and provides the Company with a large number of popular payment methods to choose from.

In addition to the outlined Payments in this Agreement, the Company agrees to pay the Freelancer within {{net_payment_days}} days of receiving access to download each invoice.

Work is slated to begin {{work_start}} and will continue regardless of unexpected delay in payment. After those {{net_payment_days}} days, the Company will incur a late fee of {{late_fee}}. This late fee repeats for every {{net_payment_days}} days without payment.

Each subsequent Payment becomes due as its milestone is reached, as shown in the Payment Schedule. The Company will receive an email at that time; the send date of that email is when the {{net_payment_days}} day count begins. Please pay promptly after receiving payment request emails.
```

*(Rewritten from the legacy for two v8 changes — the login no longer uses `{{product.login_name}}` + `{{product.login_keyword}}` (v8 authenticates with the client's email and an out-of-band password), and the "one for the first initial payment, and one for the final payment" two-invoice wording is replaced by per-milestone invoicing — and three surface changes (U4): the portal URL is the v8 domain, the login labels became "Payments Portal / Sign in as", and the per-request email mechanics sentences replace the sign-then-advance flow. The net window and late fee are negotiable terms variables with the legacy starters — v8.3.1 extraction, seven (7) days / $150.00 as defaults.)*

---

**8 · `revisions` — "Revisions" — under `services_compensation`, position 70** *(legacy 1.6 + the NEW adjustment-window clause)*

```text
The Company will incur additional fees for revisions requested which are outside of the documented Deliverable project scope as laid out in this Agreement.

This work will be charged at the Freelancer's standard rates. Rates for revisions are charged at a day rate of {{revision_day_rate}}/day. Smaller revisional work may qualify for payment at an hourly rate of {{revision_hourly_rate}}/hour only if the work required is estimated to take {{revision_hours_threshold}} or fewer consecutive hours in any {{revision_window_hours}} hour period. More consequential work that takes over {{revision_hours_threshold}} hours a session is charged at the day rate.

For a period of {{adjustment_window_days}} days following final handoff of the Deliverables, the Freelancer will make small adjustments and corrections to the delivered work at no additional charge. Work that expands the project scope, and any request after this window closes, is charged at the revision rates above.
```

*(Rates, the hourly threshold, the session window, and the free-adjustment window are negotiable terms variables — v8.3.1 extraction with the legacy values as starters: $435/day, $88/hour, three (3) hours, twenty-four (24) hours. The session-window variable reverses the earlier "it defines a working day" exclusion — Sean's directive maximalist. The final paragraph is a NEW clause with no legacy source (T8): adopted by Sean with starter thirty (30) days — E5, 2026-07-28.)*

---

**9 · `ownership_authorship` — "Ownership and Authorship" — top-level, position 20** *(legacy 2. heading + preamble)*

```text
The Freelancer releases any and all ownership of product or service that results from their work along with Deliverables when fully compensated.
```

*(SPLIT from `ownership` (v8.3.1): this is the legacy article-2 preamble, returned to its parent now that parents exist.)*

---

**10 · `ownership` — "Ownership" — under `ownership_authorship`, position 10** *(legacy 2.1)*

```text
The Company will own all service rendered Deliverables from the Freelancer as outlined in this Agreement's project scope details.

This is included but not limited to intellectual property rights.

Ownership is contingent on the Company fulfilling all compensation obligations, paying the Freelancer according to the Agreement Payments.
```

*(SPLIT (v8.3.1): the first paragraph — the legacy article-2 preamble — moved to `ownership_authorship`'s body above; the remaining three paragraphs are unchanged.)*

---

**11 · `authorship_showcase` — "Authorship & Showcase Rights" — under `ownership_authorship`, position 20** *(legacy 2.2)*

```text
The Company is fully aware and agrees to permit the Freelancer to showcase any and all Deliverables and related work from this development project.

This includes permitting the Freelancer to produce visual materials such as images and videos highlighting the development project in full. This will be showcased online, including but not limited to the Freelancer's portfolio at https://august.style — as well as personal websites, networking platforms, social media, as well as offline in print literature.

The Company can attribute their service cost discount as thanks for understanding. The Freelancer's intention and the purpose of sharing Deliverables in this way is for personal brand recognition and marketing of the Freelancer's digital products and various services.

In addition, the Company acknowledges and understands that there will be a development attribute to 'Sean August Horvath' hyperlinked the personal digital footprint resources of the Freelancer's choice. The Freelancer acknowledges that this attribution will not be 'loud' or overly bold on their product. Rather it will be very out of the way, and, if applicable, mentioned in an About or Bio type section of the online platform or digital application.

These Authorship and Showcase Rights clauses stand unless discussed and agreed upon in writing or if the Company requires the Freelancer to sign a non-disclosure agreement; this may also influence attribution. If the Company is looking to alter this Authorship and Showcase Rights clause, it must be discussed with the Freelancer and then documented before signing this Agreement.
```

---

**12 · `exclusivity` — "Exclusivity Maintenance Period" — under `ownership_authorship`, position 30** *(legacy 2.3)*

```text
After completion of the project, the Freelancer will maintain exclusive rights for any maintenance of the digital Deliverables might need. The exclusivity period lasts for {{exclusivity_months}} months, starting the day the final Payment is made to the Freelancer, the Deliverables are live online, and everything in the scope or outlined in this Agreement is complete.

The Company understands the meaning of this and agrees to the Exclusivity Period. This means the Company agrees to hire the Freelancer's services for any update and maintenance the Deliverables may require that are outside of the standard content updates the Company was trained to perform.

For example, adding a product to an online store is expected to be handled by the Company. If the Company needs additional tutorials for adding products beyond those that had already been provided, that would qualify as hired services and payment to the Freelancer would be required. A more likely example is comprehensive altering of an underlying data schema when a new element is needed on a page that does not exist and was not defined in the current Deliverable project scope build — that would be new development and not maintenance.

If the Company does not need any maintenance for {{exclusivity_months}} months, then the exclusivity period simply expires. After the {{exclusivity_months}} month period Company may hire any outside service to work on the Freelancer-produced Deliverables.

Company understands that this clause protects the Freelancer's reputation during the critical post-launch period while Deliverables are highlighted in the Freelancer's portfolio showcase and networking materials, while accommodating for flexibility for the Company.
```

*(Paragraphs two and three are generalized (U5) — the legacy's "Product Catalog", "the online store", "Product JSON schema", and podcasts/blog references were one engagement's specifics; all other sentences verbatim. The period is a terms variable, starter three (3) months — v8.3.1 extraction. This is the most engagement-specific section in the library and the one most likely to be edited or deleted per job.)*

---

**13 · `confidentiality` — "Confidentiality and Non-Disclosure" — top-level, position 30** *(legacy 3)*

```text
The Freelancer and the Company recognize that a productive business relationship may result in exposure of trade secrets, business, proprietary and/or technical information including without limitation, information concerning strategy, customers, financial details. These trade secrets include any improvements and enhancements that were created or developed under this Agreement for the Deliverables.

The Freelancer and the Company both agree and confirm in signing this Agreement that they will not share information marked confidential, nonpublic or otherwise, with a third party.

If exposure of any internal information becomes necessary for the Freelancer or the Company, the disclosing party must first provide written explanation first; the exposed party must then provide written permission in response.

Each party must continue to follow the obligations within this Confidentiality and Non-Disclosure clause even after conclusion of this Agreement and completion of required Deliverables, including after all payments have been made to the Freelancer and even if months have passed.
```

---

**14 · `non_solicitation` — "Non-Solicitation" — top-level, position 40** *(legacy 4)*

```text
Under this Agreement, and until this Agreement ends with final payment to the Freelancer, the Company and the Freelancer will not discuss or in any way encourage the other party's employees, service providers, clients, etc. to stop working for the other party for any reason.
```

---

**15 · `representations` — "Representations" — top-level, position 50** *(legacy 5)*

```text
The Company and the Freelancer acknowledge they understand that signing this Agreement represents an affirmative, confirming that both the Company and the Freelancer have the authority and ability to enter into and perform all obligations, services, communications, and commitments required of the Freelancer and the Company according to the outlined contents of this Agreement.
```

---

**16 · `termination` — "Term and Termination" — top-level, position 60** *(legacy 6)*

```text
As a signatory of this Agreement, both the Freelancer and the Company understand and acknowledge that they are permitted to end this Agreement at any time and for any reason, as long as they provide {{termination_notice_days}} days written notice.

The Company maintains an obligation to pay the Freelancer for all work completed when the Agreement ends, and will reimburse the Freelancer for any prior expenses as outlined earlier in this Agreement.
```

*(The notice period is a terms variable, starter seven (7) days — v8.3.1 extraction. The platform prints the term; it does not police notice, which is given out-of-band.)*

---

**17 · `limitation_of_liability` — "Limitation of Liability" — top-level, position 70** *(legacy 7)*

```text
The Freelancer is solely responsible for directing and controlling the performance of the services, including the time, place, and manner in which the Services are performed. The Freelancer uses their best effort, energy, and skill in their own name and in whatever manner as they see fit.

The Company understands and acknowledges that the Freelancer's Deliverables are sold 'as is'.

The Company's maximum liability is the total sum paid by the Company to the Freelancer under this Agreement in the Payments section.
```

---

**18 · `indemnity` — "Indemnity" — top-level, position 80** *(legacy 8)*

```text
The Company will, under this Agreement, save and hold harmless the Freelancer from any and all damages, liabilities, costs, losses, or expenses arising out of any claim, demand, or action by a third party as a result of the work outlined in the project scope of this Agreement that the Freelancer produced and delivered under this Agreement.
```

---

**19 · `general` — "General" — top-level, position 90** *(legacy 9. heading)*

```text
```

*(Heading-only parent — the empty body is allowed (parents may be heading-only). The legacy article-9 preamble is substantive, so it stays a first-class reviewable row: `independent_contractor`, below.)*

---

**20 · `independent_contractor` — "Independent Contractor Status" — under `general`, position 10** *(legacy 9. preamble)*

```text
The Company and the Freelancer understand and agree expressly that the Freelancer is an independent contractor and nothing in this Agreement shall be construed in any way or manner to create between them a relationship of employer and employee, principal and agent, partners or any other relationship other than that of two independent parties contracting each other solely for the purpose of carrying out the provisions of this specific project scope and Agreement.
```

---

**21 · `governing_law` — "Governing Law and Dispute Resolution" — under `general`, position 20** *(legacy 9.1)*

```text
The Company and the Freelancer understand that the laws of {{legal_jurisdiction}} govern the rights and obligations of the Freelancer and the Company under this Agreement without regard to conflict of law provisions of the state.
```

*(The legacy hardcoded "the Commonwealth of" ahead of the token, which only reads correctly for Massachusetts / Pennsylvania / Virginia / Kentucky. The qualifier now belongs to the field value — the admin enters e.g. "the Commonwealth of Massachusetts" — so the clause is jurisdiction-neutral.)*

---

**22 · `notices` — "Notices" — under `general`, position 30** *(legacy 9.2)*

```text
Both the Freelancer and the Company acknowledge and understand that all notices, messages, feedback, or requests sent to the other party shall always exist in writing and delivered by email or registered mail. Notices must be delivered to the party's address listed in this Agreement as well as on the Invoice.
```

---

**23 · `severability` — "Severability" — under `general`, position 40** *(legacy 9.3)*

```text
The Company and the Freelancer understand that if any one section or part of this Agreement is changed, disregarded, or otherwise in some way deemed unenforceable, the rest of the Agreement, in its entirety, remains enforceable. A flaw or loophole in one clause does not negate all clauses.
```

---

**24 · `entire_agreement` — "Entire Agreement" — under `general`, position 50** *(legacy 9.4)*

```text
Both the Freelancer and the Company acknowledge and understand that this Agreement supersedes all other Agreements, both written and oral, between the Freelancer and the Company.
```

---

## 5. Placeholder → data-source mapping

Every placeholder in both templates. **Source classes:** `catalog` = a `field_key` from `contract-fields.catalog.md` (already a `contract_fields` row or a `jobs` projection) · `column` = read straight off a table · `computed` = derived by the app from listed columns · `generated` = an app-built multi-line block.

### Contract

| placeholder | source | notes |
|---|---|---|
| *(section pairs ×42 + `{{additional_sections}}`)* | — | **SUPERSEDED (v8.3.1, §2a)** — the body is BUILT from `contract_sections` rows (titles, bodies, computed tree numbers); no section placeholders exist in the template |
| `{{contract_body}}` | — | the single body anchor token (§2a); deleted and replaced by the built body at render |
| *(payment-schedule block)* | generated | builder-emitted inside the body (§2c) — `payment_requests` where `status != 'void'`, fire order; NOT a template token on the contract |
| `{{project_scope}}` | catalog | `project_scope` |
| `{{deliverables}}` | catalog | `deliverables` |
| `{{work_start}}` | catalog | `work_start`; `jobs.work_start` is the frozen copy; prints `format_date` (§2b) |
| `{{legal_jurisdiction}}` | catalog | `legal_jurisdiction` |
| `{{net_payment_days}}` | catalog | terms variable, seeded default `7` — spelled "seven (7)" |
| `{{late_fee}}` | catalog | terms variable, seeded default `15000` cents — `format_currency` |
| `{{revision_day_rate}}` | catalog | terms variable, seeded default `43500` cents — `format_currency` |
| `{{revision_hourly_rate}}` | catalog | terms variable, seeded default `8800` cents — `format_currency` |
| `{{revision_hours_threshold}}` | catalog | terms variable, seeded default `3` — spelled |
| `{{revision_window_hours}}` | catalog | terms variable, seeded default `24` — spelled |
| `{{exclusivity_months}}` | catalog | terms variable, seeded default `3` — spelled |
| `{{termination_notice_days}}` | catalog | terms variable, seeded default `7` — spelled |
| `{{adjustment_window_days}}` | catalog | terms variable, seeded default `30` (E5; no legacy source) — spelled |
| `{{subtotal}}` | catalog | projection of `jobs.total_cents` |
| `{{discount}}` | catalog | projection of `jobs.discount_cents` |
| `{{total_due}}` | catalog | projection of `total_cents − discount_cents` |
| `{{project_title}}` | catalog | projection of `jobs.title` |
| `{{client_name}}` | catalog | identity |
| `{{client_business}}` | catalog | identity, optional |
| `{{client_title}}` | catalog | identity, optional |
| `{{client_email}}` | catalog | projection of `clients.email` |
| `{{client_phone}}` | catalog | identity, optional |
| `{{client_address_line1}}` | catalog | identity, optional |
| `{{client_address_city}}` | catalog | identity, optional |
| `{{client_address_state}}` | catalog | identity, optional |
| `{{client_address_postal}}` | catalog | identity, optional |
| `{{client_address_country}}` | catalog | identity, optional |
| `{{client_identity_line}}` | computed | name / title / business, empty parts + punctuation elided |
| `{{client_address}}` | computed | the five address fields on one line, empties elided |
| `{{contractor_legal_name}}` | catalog | ← `jobs.contractor_legal_name` |
| `{{contract_number}}` | computed | `CONTRACT-` + `jobs.id` minus `job_` (E6) |
| `{{effective_date}}` | column | `signatures(contractor).signed_date`; stamped once at `approve-signature`; `""` on the review copy; reused on regeneration |
| `{{contractor_signed_date}}` | column | `signatures(contractor).signed_date`; `""` on the review copy |
| `{{client_signed_name}}` | column | `signatures(client).legal_name`; `""` on the review copy |
| `{{client_signed_date}}` | column | `signatures(client).signed_date`; `""` on the review copy |
| *(image)* `contractor-signature` | env | `replaceImage`; blank PNG on the review render, `SIGNATURE_IMAGE_URL` on the signed render (§2f) |

**Projection resolution (P6)**: projection keys have NO `contract_fields` row — the replacement-map/composition builder reads `project_title`←`jobs.title`, money←`jobs.total_cents`/`discount_cents`, `client_email`←`clients.email` directly; never go looking for rows that don't exist.

### Invoice

| placeholder | source | notes |
|---|---|---|
| `{{invoice_number}}` | computed | `INVOICE-<stem>-<payment_requests.position>` (E6) |
| `{{invoice_date}}` | computed | generation date, America/New_York (P4) |
| `{{contract_number}}` | computed | `CONTRACT-<stem>` |
| `{{project_title}}` | catalog | projection of `jobs.title` |
| `{{work_start}}` | catalog | `work_start` |
| `{{payment_amount}}` | column | `payment_requests.amount_cents` |
| `{{payment_milestone}}` | column | `payment_requests.milestone` + null fallback |
| `{{payment_due_date}}` | computed | `due_date`, or "On signing" / "On request" |
| `{{payment_trigger}}` | computed | from `kind` + `trigger_type` + `due_date` |
| `{{payment_position}}` | computed | ordinal among non-void rows, fire order |
| `{{payment_count}}` | computed | `schedule_summary.row_count` |
| `{{payment_schedule}}` | generated | status variant |
| `{{subtotal}}` | catalog | projection of `jobs.total_cents` |
| `{{discount}}` | catalog | projection of `jobs.discount_cents` |
| `{{total_due}}` | catalog | net owed |
| `{{amount_paid_to_date}}` | computed | `schedule_summary.paid_cents` |
| `{{balance_outstanding}}` | computed | `total_due − paid_to_date` |
| `{{balance_after_payment}}` | computed | `total_due − paid_to_date − payment_amount` |
| `{{pay_url}}` | computed | `https://contract.august.style/pay?pr=<payment_requests.id>` |
| `{{client_*}}` (11 keys) | catalog | same identity set as the contract |
| `{{contractor_legal_name}}` | catalog | ← `jobs.contractor_legal_name` |

**Placeholders with no data source: none.** Every token above resolves. The legacy's net-payment-terms and late-fee literals are now the `{{net_payment_days}}` / `{{late_fee}}` terms fields (v8.3.1 extraction — §6.1 closed); no template-static policy values remain that a party could plausibly negotiate (the maximalist stop-line: a value the platform prints, not formulas/facts).

---

## 6. Settled — do not re-open

**These ten are the dead-end-decision record**: each was a live question about this layer, each is now answered, and the answer is recorded here so a reviewer can read the live decision against the one it replaced instead of re-litigating it. Nothing in this section is an open fork. If something genuinely NEW turns into a schema or endpoint change, route it through `REVERSE_GAPS.md` — do not re-open an entry below.

**Sean answered the owner-call items 2026-07-24** — his overarching reframe: **every negotiable term is a STARTER DEFAULT (legacy values verbatim), never fixed policy** — which converts several "template-static" postures below into the terms-variable extraction.

1. ✅ **Net payment terms + late fee — CLOSED by the v8.3.1 terms extraction**: `net_payment_days` + `late_fee` are catalog terms fields (defaults 7 / $150.00), tokenized in `payment_system`. The "a prose late fee is never charged" flag graduates: the values are now data with `requested_at` as the anchor — whether Slice 3 charges automatically vs. prints-and-reminds is a Slice-3 design input.

2. ✅ **`jobs.work_end` — ANSWERED: option (a).** A completion target is just another milestone next to a paypoint; the `term` clause points at the schedule's final milestone; the orphan column stays unwritten. ((b)/(c) remain small future deltas.)

3. ✅ **Revision rates — CLOSED by the extraction**: `revision_day_rate` / `revision_hourly_rate` / `revision_hours_threshold` are terms fields with the legacy starters — plus `revision_window_hours` (reversing the earlier "definitional" exclusion) and the NEW `adjustment_window_days` (starter 30, E5).

4. ✅ **Contractor contact email — ANSWERED: `sean@contract.august.style`** (the sending address — replies just work). Standing companion rule: every outbound platform email BCCs `sean@august.style` (transport-level, not a template concern).

5. ✅ **Document number scheme — the 2026-07-24 "keep `KON-`/`INV-`" answer is SUPERSEDED by E6 (Sean, 2026-07-28)**: the prefixes are **`CONTRACT-<stem>` / `INVOICE-<stem>-<position>`** (plainer; "KON" was a Stripe-sku-era artifact). Unchanged half: `position`, not the `pay_` id, stays the human-facing suffix.

6. ✅ **Added-sections appendix — CLOSED by the builder model (v8.3.1, §2a)**: party-added sections print IN PLACE in tree order; the appendix, its numbering contradiction, and the flat-vs-nested question all vanish. The old "one generated `{{contract_body}}` block loses heading typography" objection is answered too — the built body IS one composed block, but with real named heading styles applied by `updateParagraphStyle`.

7. ✅ **Deleted-section residue — CLOSED by the builder model (v8.3.1, §2a)**: the builder only emits live rows, so deletion leaves no residue; no index math needed.

8. ✅ **Contractor pre-signed review copy — RESOLVED: the contractor signs LAST, with admin verification (Sean 2026-07-24 + Sean's directive, 2026-07-28).** §2f carries the pinned sequence: blank-PNG review render, client signs (status stays `signing`), admin verifies, `approve-signature` stamps the one signed date (= the effective date) and sends the one combined email.

9. **`documents.kind = 'balance'` is now unreachable.** No migration proposed — the CHECK simply admits a value nothing writes. Flagging so a future reader does not go looking for the code path.

10. ✅ **Section bodies' stored form — CLOSED (Sean, 2026-07-28)**: the **markdown-subset text column stands** — document STRUCTURE lives in ROWS (the 2-tier `parent_key` tree), so bodies stay short formatted-prose-with-protected-tokens strings and the structured-blocks candidate is moot (its payoff — chunks that move as chunks — is delivered by rows). Rendering: the Slice-2 builder composes the body in TS (§2a; headings via `updateParagraphStyle`, list lines as composed `(i)` prefixes or `createParagraphBullets`). Server-side token preservation is §2g (incl. the one subset rule: no formatting marker may split a token). CD's weigh-in is no longer needed — the packet §9 entry and REVERSE_GAPS #4 are both closed.

---

## 7. Division of labor — the app inserts the skeleton; Sean designs the look

*(This section is sized to the built-body model (§2a): the contract template carries the FRAME plus one anchor; the 21 placeholder pairs are gone. The earlier hand-transcription checklist is SUPERSEDED and does not come back — placeholder spelling is too load-bearing to trust to typing.)*

Two Google Docs, created **through the app** — ✅ **already done (2026-07-22)**: both blank docs exist in `GOOGLE_APP_FOLDER_ID`, and their ids are recorded in `.env.reference` + seeded to all three Vercel scopes (`GOOGLE_TEMPLATE_CONTRACT_ID` / `GOOGLE_TEMPLATE_INVOICE_ID`). (`drive.file` only reaches app-created files — the legacy templates are unreachable, which is why the content is re-created rather than copied.)

### What the APP does (a one-time template-skeleton insertion, specced at Slice-2 detailing)

- **Contract**: inserts the static FRAME exactly per §2e-bis — title, preamble (with the §2e doc-level tokens), "The parties agree as follows:", then the single anchor token **`{{contract_body}}`** on its own body-styled paragraph, then the closing line, both signature blocks, and the footer. Page breaks around the body/signature seam are typed into the template (they survive `files.copy`; `insertPageBreak` stays available if Slice-2 detailing wants builder-side breaks). NO section placeholders, NO schedule token, NO clause numbers — the builder supplies the entire body at render (§2a).
- **Invoice**: the full layout skeleton per §2e-bis's invoice frame — header ids, the "Payment `{{payment_position}}` of `{{payment_count}}`" line, amount, identity blocks, the `{{payment_schedule}}` itemization slot (the invoice keeps this token), totals block, `{{pay_url}}`.
- Because the app writes every token from §5's key list, **placeholder spelling is exact by construction** — no hand-typed `{{client_adress_city}}` can exist. The skeleton-insert runs once per template and is verified by a `documents.get` read-back that diffs the found `{{…}}` set against §5's frame tokens + the `{{contract_body}}` anchor (any mismatch is a defect).

### What SEAN does (visual design only, in the Docs UI) — the steps live in the build guide

**ONE home for the human steps: the SETUP block at the top of `v8_4_1_IMPLEMENT.md`**, under *Later slices · Slice 2 · Google Docs template design*. Four steps sit there — page setup plus the three named paragraph styles; the dummy signature image and its alt text; visual QA against a preview render; and the don't-move-a-token rule while styling. They are deliberately NOT restated here. A hands-on checklist kept in two places is how the two copies drift, and this addendum owns the *content contract* those steps decorate, not the sitting.

Two facts from that block are things the BUILDER depends on, so they stay pinned in this document as well as being Sean's to set up:

- The builder applies clause typography by `namedStyleType` — `HEADING_1` (top-tier clause headings), `HEADING_2` (subsection headings), `NORMAL_TEXT` (body) — over the ranges it records while composing (§2a). Frame tokens are different and still follow style-the-slot: a replaced token inherits the styling of the text it replaced, so bold the placeholder if the value should print bold.
- The `replaceImage` swap matches the dummy signature image on its alt-text **Description**, exactly `contractor-signature` — lowercase, no trailing space, a real inline image, and the only object in the document carrying that alt text (§2d). The dummy's dimensions in the template control the final rendered size (source PNG 375×100, transparent).

The standing constraint behind all of it: every generation is a `files.copy` of these exact documents, so a token moved, split, or re-typed during styling is a defect that reaches a signed PDF (it is also the mitigation Templates NV3 leans on — §8). Repeating a token is fine — every occurrence gets filled.

---

## 8. Needs-verify — the five open probes this layer owns

**Flag, don't assert.** Every entry below is something this addendum RELIES on but has not proven. **None of them is an open decision** — the decision is made and written above; what is unproven is a runtime or rendering behavior that only the live thing can settle. Each carries the checkpoint where it gets settled and, where the probe could fail, the sanctioned fallback. A reviewer should be able to count five here.

**These five mirror into the IMPLEMENT's consolidated `## Execution-time verifies` roster**, labelled *Templates NV2–NV6* so they do not collide with the design-pass NV series. If an entry is here and not there, that is a gap in the roster, not a duplicate to delete.

**NV1 is CLOSED and is deliberately not carried as open.** The business-timezone pin is **America/New_York**, pinned at §3 `{{invoice_date}}` and governing every `timestamptz`→date print (`invoice_date`, `paid_at`, `signed_date`); §2c's date-handling rule and §5's invoice table already state it. Do not re-open it.

- **Templates NV2 — the TS date port.** §2c pins that a Postgres `date` column (`due_date`) is formatted by SPLITTING the `YYYY-MM-DD` string, never by `new Date("YYYY-MM-DD")` and then formatting — JS parses that as UTC midnight, and a formatter west of UTC prints the PREVIOUS day, which on a signed contract is a wrong payment due date. That the split-the-string port actually avoids the trap is believed, not proven. **Checkpoint: a unit test in Slice 2's generator**, exercising a date that would visibly shift under the naive path. The legacy Python helper was immune to this class of bug, so the legacy PDFs are not evidence either way.

- **Templates NV3 — `replaceAllText` across styled runs.** A frame token whose characters span bold/plain style runs *within a single paragraph* is BELIEVED to still match, on the understanding that Google matches paragraph text rather than individual runs. That understanding is not verified against live API behavior. Exposure is already minimized by the styling discipline now held in the build guide's SETUP block (§7) — keep each token on one line, paste as plain text — but that is mitigation, not proof, and a token that silently fails to match survives into the exported PDF as literal `{{…}}`. **Checkpoint: Slice 2's first render**, with a deliberately part-bolded token in a scratch copy.

- **Templates NV4 — the U+2212 minus glyph.** §2c's discount trailer prints `Discount applied: −` with U+2212 MINUS SIGN, not an ASCII hyphen. Whether U+2212 has a glyph in the font Sean picks is unverified; a missing glyph renders as tofu on a legal document. **Checkpoint: the visual QA step in the build guide's SETUP block** — it is visible at a glance on the first preview render. **ASCII hyphen `-` is the sanctioned fallback**: if the glyph is missing, change §2c and the generator together and nothing else moves.

- **Templates NV5 — the `format_count_legal` bound.** §2b's spell-out helper prints English words for 0–31 and plain digits above that. The bound is believed to cover every realistic value of the spelled terms fields — `net_payment_days` 7, `revision_hours_threshold` 3, `revision_window_hours` 24, `exclusivity_months` 3, `termination_notice_days` 7, `adjustment_window_days` 30 — all of which sit inside it. But these are negotiable starter defaults, so a party can legitimately agree a value above 31; that value prints digits-only, which is acceptable output but currently silent. **Checkpoint: the helper's implementation in Slice 2 — flag in code** (a log line or dev-visible warning) whenever a value exceeds the bound, so a digits-only render is never a surprise discovered on paper.

- **Templates NV6 — the invoice Stripe-methods blurb.** §2e-bis's invoice frame tells the client payments "can be made via Credit, debit, ACH, PayPal, and other popular services." That sentence names payment methods, and the ACTUAL set is whatever the Slice-3 Stripe Elements configuration enables; the two have never been compared. An invoice promising a method the checkout does not offer is a client-facing defect. **Checkpoint: before go-live, against the Slice-3 Elements method set.** If they disagree, the frame sentence is what changes — it is prose in the template, not a token, so it costs a Docs edit and no code.
