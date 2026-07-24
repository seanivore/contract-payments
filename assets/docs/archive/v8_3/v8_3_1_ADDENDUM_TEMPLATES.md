# v8.3.1 Addendum — Templates (Google Docs contract + invoice; the placeholder/content contract)

**Lockstep version**: bumps with the same-version IMPLEMENT (DEV_RULES § Addendums). **Always in gap-review scope** — this layer has never been gap-reviewed, and a hand-typed `{{client_adress_city}}` renders as literal text in a signed legal contract; the placeholder↔database trace is exactly what the gate must certify.

**What this is.** The authoritative `{{placeholder}}` set for the two v8 Google Docs templates, plus the prefab contract-section library (§4) that seeds `contract_sections` at job creation (a **Slice-1** consumer — `api/_lib/contract-sections-library.ts` — even though rendering is Slice 2). The placeholder names here are the exact strings the generator's `replaceAllText` requests carry, and the section bodies here are the exact text the seeder writes.

**Ground truth it is derived from — nothing here is invented.** Every placeholder resolves to one of: a `field_key` in `packet/contract-fields.catalog.md` (the 19 fields), a column on `jobs` / `clients` / `payment_requests` / `signatures`, or a value the app explicitly computes from those. Where the legacy contract needed something the v8 model does not carry, it is listed under **Open questions** rather than given a field. Sources: the legacy contract + invoice — **now in-repo at `OLD_BUILD_TEMPLATES/` (`contract.pdf` 8pp + `invoice.pdf` are the structural + textual ground truth; the `.txt` twins carry the hierarchy in leading-space indentation)** — the legacy token map `freelance-payments-dev/.github/scripts/orchestration/admin_push.py`, the field catalog, `packet/data-flow.md`, and `supabase/migrations/20260722061452_v8_initial_schema.sql`.

**What this does not own.** The generation pipeline's plumbing (`files.copy` → `batchUpdate` → `files.export` → Storage upload → `documents` row → temp-doc delete), the signing state machine, and the email sends are the IMPLEMENT's Slice-2 section. This addendum owns the *content contract* those steps move.

**ROUND WORK (this deepening round — flagged, not silently patched):**
1. **Resolve the §2a ↔ §6.6 numbering contradiction** — §2a numbers clauses by live position order while §6.6 renders party-added sections into an appendix after all 21 slots regardless of position (a position-5 insert would be *numbered* 5 but *printed* after 21). Tied to Sean's structural call: the library FLATTENED the legacy hierarchy (legacy 1.1/1.2/1.3 subsections each became a top-level section, 1–21) while the legacy PDF reads as nested legal numbering (1. → 1.2/1.3 → (i)/(ii)) — **flat-vs-nested rendered numbering is a Sean call in the round's decision batch.**
2. **Pin the `{{payment_schedule}}` format for real** (§2c is a draft): Sean's example shape adds a **running remaining-due** per row ("payment 1 — start of work — $25 · $75 remaining"), milestones may be a date OR a deliverable, and currency/date formats must be exact.
3. **Spec server-side token-preservation validation** — nothing currently stops an edit from deleting `{{project_scope}}` out of a section body, silently dropping the scope from a signed PDF.
4. **Run the §5 ↔ catalog ↔ schema byte-trace both directions** (every placeholder to a source; every catalog key + consumed column to a placeholder or an explicit non-print note).
5. **Verify the 21 §4 bodies against `OLD_BUILD_TEMPLATES/contract.pdf`** — structure (numbering, nesting, (i)/(ii) detail lines) and text fidelity; the proven contract text is the starting point (Sean: do NOT rewrite that wheel); deviations must be deliberate and listed (e.g. the retired payment-portal/login-keyword mechanics in legacy 1.5).
6. **Fold the terms-variable extraction** (Sean 2026-07-24: every negotiable term becomes a variable with a legacy starter default — see the IMPLEMENT § Slice 1) — several of this spec's "template-static policy" texts (net terms, late fee, revision rates, adjustment window, exclusivity period) become `{{placeholders}}` backed by data with starter values; §§2b/2e/5/6 update together when that lands.
7. **Section-body stored form** — pending CD's weigh-in (markdown subset vs structured blocks; IMPLEMENT § SETUP); §6.10's "plain text" posture updates to the pinned answer (REVERSE_GAPS #4 owns the markdown→Docs translation at Slice 2 either way).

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

- **The invoice is per-payment-request.** One `payment_requests` row → one `files.copy` → one invoice PDF. Every payment placeholder on it is a *fixed* placeholder describing THAT one collection (`{{payment_amount}}`, `{{payment_milestone}}`, `{{payment_due_date}}`, `{{payment_trigger}}`). Nothing on the invoice has to repeat.
- **The contract renders the whole schedule as ONE app-generated block.** The app loops over the job's `payment_requests` rows **in TypeScript**, formats them into a single plain-text string, and that string is the replacement value for one placeholder: `{{payment_schedule}}`. The Doc sees one token; the looping happened before the API call.

The same trick covers the one other unbounded list — contract sections a party ADDS during negotiation — via `{{additional_sections}}` (§2e).

A second consequence of "insert is text-only": an app-generated block is **plain text with `\n` paragraph breaks**, inheriting the paragraph style of the placeholder it replaced. It cannot be a Docs table, and it cannot carry mixed bold/italic. Design the schedule block's slot in the Doc as a single styled body paragraph and let the block fill it.

### Structural rule 2 — nested placeholders, resolved by ORDERING one batch

Section bodies are *data* (`contract_sections.body`), and that data itself contains placeholders — `{{project_scope}}`, `{{total_due}}`, `{{legal_jurisdiction}}`. So the contract has **two levels**:

- **Outer** — `{{section_*}}` tokens that live in the template Doc and are replaced with body text pulled from `contract_sections`.
- **Inner** — the `{{field_key}}` tokens that arrive *inside* that injected body text (the "specifics").

This works because a single `documents.batchUpdate` executes its `requests[]` array **in order**, each against the document state the previous request left behind. So the generator issues **one** `batchUpdate` whose requests are ordered outer → inner:

| # | requests | replaces | notes |
|---|---|---|---|
| 1 | `{{section_<key>_title}}` ×21 | rendered heading, or `""` | one per library key |
| 2 | `{{section_<key>}}` ×21 | `contract_sections.body`, or `""` | injects inner tokens |
| 3 | `{{additional_sections}}` | generated block of non-library sections, or `""` | injects inner tokens |
| 4 | `{{payment_schedule}}` | generated schedule block | fully rendered, no inner tokens |
| 5 | every `{{field_key}}` | the field's value | hits template-level AND injected occurrences |
| 6 | document meta + signature text | dates, ids, typed names | |
| 7 | `replaceImage` `contractor-signature` | the signature PNG | objectId read from the COPY first |

**Rules that ordering imposes — state them in the generator as comments:**

- Nesting is **exactly one level deep**. A section body may contain `{{field_key}}` tokens; it may **never** contain another `{{section_*}}`, `{{additional_sections}}`, or `{{payment_schedule}}` token, because those requests have already run by the time the body lands. (The `payment` section's body therefore *refers to* the Payment Schedule in prose; the schedule block itself lives at document level in the template — see §2c.)
- Requests 1–4 and 5 must be in the **same** `batchUpdate`. Splitting them into two API calls also works but doubles the round-trips and opens a window where a half-rendered doc could be exported.
- `replaceAllText` with `matchCase: true`. Every placeholder here is lowercase `snake_case`, so case-sensitive matching is both correct and cheaper than the legacy's `matchCase: false`.
- A placeholder may appear **any number of times** in a template — `replaceAllText` replaces all occurrences. `{{client_name}}` in the preamble and again in the signature block is one request, not two.
- Every placeholder in the template must get a request, even when its value is null: unmatched tokens survive into the exported PDF as literal `{{…}}` text. The generator builds its replacement map from the **full** key list in §5 and substitutes `""` for absent values — never from "whatever fields happen to have rows."

### Naming

Flat `snake_case` inside double braces: `{{client_name}}`, `{{section_payment}}`, `{{payment_schedule}}`. No dots (the legacy's `{{price1.unit_amount}}` / `{{customer.address.line1}}` style is gone), no camelCase, no spaces inside the braces.

Section placeholders use the **semantic** `section_key`, not the legacy clause number: `{{section_payment}}`, not `{{section_1_3_payment}}`. The legacy number is recorded in the library's `legacy` column for traceability, but it must not be baked into an identifier — sections are add/delete/reorder-able by either party during negotiation, so a key carrying "1.3" would go stale the first time someone deletes 1.2. The rendered clause **number** is computed at render time from live position order (§2a); the **key** never changes.

---

## 2. Contract template spec

### 2a. Top-level section placeholders

Twenty-one library sections, each shipping as a **placeholder pair** in the Doc:

- `{{section_<key>_title}}` — placed on a line styled as the Doc's clause-heading style. Replaced with `"<n>. <title>"`, where `title` is `contract_sections.title` (a *negotiable* column — either party may rename a clause, so the title cannot be static text in the Doc) and `n` is the 1-based ordinal of this section among the job's **live** sections sorted by `position`.
- `{{section_<key>}}` — placed in the paragraph beneath, styled as body text. Replaced with `contract_sections.body`.

A section the parties **deleted** has no row; both of its placeholders are replaced with `""`, leaving two empty paragraphs. (Cosmetic residue only. Removing the paragraphs entirely would require index arithmetic and a `deleteContentRange` pass — deliberately not paid for here.)

Clause numbering is **rendered, not typed.** Do not type "1.1" into the Doc; the ordinal comes from live position order. Correspondingly, **no section body cross-references another clause by number** — the legacy's one numeric cross-reference ("Payments outlined in the Agreement section 1.3", legacy 1.5) is rewritten to name the clause instead ("the Payment section of this Agreement"). This is the only place the legacy numbering was load-bearing in prose.

| # | section_key | title | position | legacy source |
|---|---|---|---|---|
| 1 | `scope` | Scope of Work | 10 | 1. preamble + 1.1 (partial) |
| 2 | `deliverables` | Deliverables | 20 | 1.1 |
| 3 | `term` | Term | 30 | 1.2 |
| 4 | `payment` | Payment | 40 | 1.3 |
| 5 | `expenses` | Expenses | 50 | 1.4 |
| 6 | `payment_system` | Payment System | 60 | 1.5 |
| 7 | `revisions` | Revisions | 70 | 1.6 |
| 8 | `ownership` | Ownership | 80 | 2. preamble + 2.1 |
| 9 | `authorship_showcase` | Authorship & Showcase Rights | 90 | 2.2 |
| 10 | `exclusivity` | Exclusivity Maintenance Period | 100 | 2.3 |
| 11 | `confidentiality` | Confidentiality and Non-Disclosure | 110 | 3 |
| 12 | `non_solicitation` | Non-Solicitation | 120 | 4 |
| 13 | `representations` | Representations | 130 | 5 |
| 14 | `termination` | Term and Termination | 140 | 6 |
| 15 | `limitation_of_liability` | Limitation of Liability | 150 | 7 |
| 16 | `indemnity` | Indemnity | 160 | 8 |
| 17 | `independent_contractor` | Independent Contractor Status | 170 | 9. preamble |
| 18 | `governing_law` | Governing Law and Dispute Resolution | 180 | 9.1 |
| 19 | `notices` | Notices | 190 | 9.2 |
| 20 | `severability` | Severability | 200 | 9.3 |
| 21 | `entire_agreement` | Entire Agreement | 210 | 9.4 |

`position` is 10-spaced (matching the field catalog's ordering convention) so an inserted section can take a gap value without renumbering the library. `contract_sections.position` is deliberately non-unique, so gaps and collisions are both harmless.

The mock in `packet/data.js` carries two illustrative rows — ✅ reconciled 2026-07-24: `scope` (position 10) and `payment` (position 40), both matching this library (the old `terms` stand-in is gone).

### 2b. The specifics — placeholders that live INSIDE section bodies

Eight placeholders appear inside library section bodies. All eight are catalog `field_key`s, so all eight are already `contract_fields` rows or `jobs` projections; the generator resolves them in request-group 5.

| placeholder | appears in | source |
|---|---|---|
| `{{project_scope}}` | `scope` | catalog `project_scope` (stored, either-party) |
| `{{deliverables}}` | `deliverables` | catalog `deliverables` (stored, either-party) |
| `{{work_start}}` | `term`, `payment_system` | catalog `work_start` (stored) — frozen to `jobs.work_start` at activate-signing |
| `{{subtotal}}` | `payment` | projection of `jobs.total_cents` |
| `{{discount}}` | `payment` | projection of `jobs.discount_cents` |
| `{{total_due}}` | `payment` | projection of `jobs.total_cents − jobs.discount_cents` |
| `{{client_email}}` | `payment_system` | projection of `clients.email` |
| `{{legal_jurisdiction}}` | `governing_law` | catalog `legal_jurisdiction` (stored) |

`{{project_scope}}` and `{{deliverables}}` are `textarea` fields: multi-paragraph values insert as literal `\n` paragraph breaks and inherit the body paragraph's style. They cannot carry rich text (no bold, no bullets rendered as Docs list items) — plain paragraphs only.

Sections added by a party during negotiation may contain any of these same tokens (they are injected before request-group 5, so they resolve identically). A body containing an *unknown* token renders that token literally into the PDF; the section editor should say so.

### 2c. `{{payment_schedule}}`

**One occurrence, at document level in the template** — a styled body paragraph inside the Payment area of the Doc, NOT inside any section body. Reasons: (1) sections are deletable by either party, and the money terms must not be able to leave the contract; (2) nesting is one level deep, so a schedule token inside an injected body would arrive after its own request had already run.

Replacement value is generated in TypeScript from the job's `payment_requests` rows where `status != 'void'`, ordered `(kind='deposit') DESC, position ASC` (the same order the fire predicate and `jobs.get` use, so display order and fire order never disagree). One line per row:

```text
(i)   Booking payment — $2,500.00, due on signing.
(ii)  On first-draft delivery — $1,500.00, due September 01, 2026.
(iii) On launch — $1,000.00, due on request when the milestone is reached.

Discount applied: −$500.00
```

Per-line composition:

- **Label** = `payment_requests.milestone`. It is nullable — fall back to `"Booking payment"` when `kind='deposit'`, otherwise `"Payment <ordinal>"`.
- **Amount** = `format_currency(amount_cents)` (helper ported from `admin_push.py`: `$X,XXX.XX`).
- **Due phrase** — `kind='deposit'` → `"due on signing"`; `trigger_type='date'` → `"due " + format_date(due_date)` (`%B %d, %Y`, ported); `trigger_type='manual'` → `"due on request when the milestone is reached"`.
- **Discount line** appended only when `jobs.discount_cents > 0` (mirrors the legacy's "(iii) Discount, if applicable").

The invoice reuses the same placeholder name with a **status variant** — see §3.

### 2d. The contractor signature image

Not a text placeholder. The template carries an **inline image** whose **alt text (description) is exactly `contractor-signature`**; the generator swaps its content with `replaceImage`.

- Read the objectId **from the COPY**, not the template: `documents.get?fields=inlineObjects`, match on the alt text. Template objectIds surviving `files.copy` is undocumented behavior and must not be relied on (IMPLEMENT landmine 14).
- `replaceImage` request in the same batch, `imageReplaceMethod: 'CENTER_CROP'`, `uri = SIGNATURE_IMAGE_URL` (`https://cdn.august.style/media/signature-horvath.png`, raw PNG — `replaceImage` accepts PNG/JPEG/GIF, **not** webp, which is why the asset bypasses the CDN's auto-webp image route).
- The **dummy image's dimensions in the template control the final rendered size** — size the placeholder image in the Doc exactly as the signature should print (the source PNG is 375×100, transparent).
- Requirement on the dummy: it must be a real inline image (Insert → Image), not a drawing or a table cell background, and it must be the only object carrying that alt text.

### 2e. Document-level placeholders

These live in the template's static frame (preamble, parties block, signature block, footer) — not in any section body, so no party can delete them during negotiation.

| placeholder | value |
|---|---|
| `{{contract_number}}` | `KON-<stem>`, where `<stem>` is `jobs.id` minus the `job_` prefix |
| `{{effective_date}}` | `signatures(party='contractor').signed_date`, formatted — **captured once at activate-signing and reused verbatim on the signed regeneration** |
| `{{project_title}}` | projection of `jobs.title` |
| `{{client_name}}` · `{{client_business}}` · `{{client_title}}` · `{{client_email}}` · `{{client_phone}}` | catalog identity fields (per-job snapshot rows seeded from `clients`) |
| `{{client_address_line1}}` · `{{client_address_city}}` · `{{client_address_state}}` · `{{client_address_postal}}` · `{{client_address_country}}` | catalog identity fields |
| `{{client_identity_line}}` | computed — `"<name>, <title> of <business>"` with empty parts and their punctuation elided |
| `{{client_address}}` | computed — one-line `"line1, city, state postal, country"` with empty parts elided |
| `{{contractor_legal_name}}` | catalog `contractor_legal_name` ← `jobs.contractor_legal_name` |
| `{{additional_sections}}` | generated block: every live `contract_sections` row whose key is NOT in the library, title + body, position order; `""` when there are none |
| `{{contractor_signed_date}}` | `signatures(party='contractor').signed_date`, formatted |
| `{{client_signed_name}}` | `signatures(party='client').legal_name` — `""` on the review copy |
| `{{client_signed_date}}` | `signatures(party='client').signed_date`, formatted — `""` on the review copy |

**Why the two composed lines exist.** `client_title`, `client_business`, and every address part are optional in the catalog (`req: no`). The legacy preamble reads `{{customer.name}}, {{customer.title}} of {{customer.business}}, {{customer.address.line1}}, …` — with an empty title or business that renders as `"Dana Reyes,  of , 12 Main St"`. `replaceAllText` cannot do conditionals, so the elision has to happen in the app: `{{client_identity_line}}` and `{{client_address}}` are those two runs of text composed in TypeScript. Use the composed forms wherever punctuation joins optional parts (preamble, signature block); use the individual fields where each sits on its own line and a blank line is acceptable (the invoice's address block).

**Contractor identity other than the name is template-static** (per the catalog): `Digital Business Consultant`, `Massachusetts, US`, phone, and contact email are typed into the Doc, not placeholder-ized. Only `{{contractor_legal_name}}` varies per job.

### 2f. Two render modes, one template

The same contract template is rendered twice, differing only in the signature values:

| | `documents.kind = 'contract'` (review copy) | `documents.kind = 'signed_contract'` |
|---|---|---|
| when | `activate-signing` — emailed to the client to review | after the client's typed signature |
| `{{contractor_signed_date}}` / `{{effective_date}}` | filled | **same values, re-used** |
| `replaceImage` | applied | applied |
| `{{client_signed_name}}` / `{{client_signed_date}}` | `""` | filled |

**⚠️ REVERSED BY SEAN (2026-07-24) — the contractor signs LAST.** Sean's call (standard DocuSign-convention practice: the sender signs last): the client's review copy carries a **blank contractor signature block** — no signature image; after the client signs, the contractor signature is auto-applied and the finished signed contract is emailed to the client **together with the first invoice + the first payment request (one email)**. The mechanical objection this spec previously raised (`replaceImage` can't *remove* the dummy image from a review copy) is ROUND WORK to solve — the natural mechanism is that the review render `replaceImage`s the dummy with a **transparent blank PNG** (same 375×100 box, same alt-text mechanism, no index math) and the signed render uses the real `SIGNATURE_IMAGE_URL`; the round also re-pins the semantics of `{{effective_date}}` vs `{{contractor_signed_date}}` under signs-last (the "do not re-stamp" landmine below still binds: whatever dates print, both renders must read the same stored values, never `now()` twice). The §2f table's signature rows update accordingly when this is detailed.

**Landmine — do not re-stamp the effective date.** The signed regeneration is a fresh `files.copy` of the template, so a naive `format_date(now())` would print a *different* effective/contractor-signed date than the copy the client reviewed, and the two PDFs (both hashed into `documents`) would disagree on the contract's own date. Both renders must read `signatures(party='contractor').signed_date`, which is written once at activate-signing.

---

## 3. Invoice template spec

**One invoice per `payment_requests` row.** Generated when a row flips to `requested` — at signing for the row(s) due at signing, by the Slice-3 cron for date rows, by `request-payment` for manual rows. `documents.payment_request_id` is the FK that makes each invoice traceable to its collection.

### Placeholder set

**Doc meta**

| placeholder | value |
|---|---|
| `{{invoice_number}}` | computed — `INV-<stem>-<position>` (`<stem>` = `jobs.id` minus `job_`; `<position>` = `payment_requests.position`) |
| `{{invoice_date}}` | computed — generation date, `format_date` |
| `{{project_title}}` | projection of `jobs.title` |
| `{{contract_number}}` | computed — `KON-<stem>`, ties the invoice to its contract |
| `{{work_start}}` | catalog `work_start` (frozen `jobs.work_start` post-signing) |

**This payment** (replaces the whole `price1.*` / `price2.*` scheme)

| placeholder | value |
|---|---|
| `{{payment_amount}}` | `format_currency(payment_requests.amount_cents)` |
| `{{payment_milestone}}` | `payment_requests.milestone`, with the §2c null fallback |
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

**Schedule block, status variant.** Same placeholder name and same ordering as §2c; the renderer takes a mode flag and appends each row's state, which is what turns the legacy's fixed two-row Item/Term/Amount table into an itemization of any N rows:

```text
(i)   Booking payment — $2,500.00 — paid August 14, 2026.
(ii)  On first-draft delivery — $1,500.00 — due now (this invoice).
(iii) On launch — $1,000.00 — scheduled, due on request when the milestone is reached.
```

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
| `{{contract.work_end}}` | — | no `work_end` field in v8 (§6 open question 2) |
| `{{product.login_name}}` / `{{product.login_keyword}}` | — | auth is email + password now, not last-name + keyword |
| `bal-xxx-xxx.txt` entirely | — | balance retired; every collection is an invoice |
| `{{price2.pay_days}}` / `{{price2.late_fee}}` | — | no source in the v8 model (§6 open question 1) |

---

## 4. The prefab section library

This is the content of `api/_lib/contract-sections-library.ts`. Job creation seeds one `contract_sections` row per entry (`job_id`, `section_key`, `position`, `title`, `body`, `is_edited: false`, `updated_by: null`, `pending_review_by: null`). **The Doc holds the placeholders, the library holds the text** — the placeholders are inserted into the Doc programmatically (§7), never hand-typed, so the two cannot disagree: a never-edited job renders exactly the words below.

Wording is the legacy contract's, lightly modernized: defined terms (COMPANY / FREELANCER / DELIVERABLES / PAYMENTS) preserved, sentences preserved, the one numeric cross-reference renamed, and the two-payment assumptions in 1.3 / 1.5 replaced with schedule-neutral language. No legal substance is added or removed.

**Article-preamble handling.** The legacy's numbered articles (1, 2, 9) carried substantive preamble sentences ahead of their sub-clauses. `contract_sections` is a flat list, so those preambles fold into a section: article 1's into `scope`, article 2's into `ownership`, and article 9's — the independent-contractor status paragraph, the most substantive of the three — becomes its own section, `independent_contractor`. Articles 3–8 have no sub-clauses and map one-to-one.

---

**1 · `scope` — "Scope of Work" — position 10** *(legacy 1. preamble + 1.1)*

```text
The Company retained the Freelancer. This Agreement ascribes the Freelancer's orchestration of services that produce the Company's digital product (the "DELIVERABLES").

The agreed scope of work is:

{{project_scope}}
```

---

**2 · `deliverables` — "Deliverables" — position 20** *(legacy 1.1)*

```text
The Freelancer was hired by the Company to create:

{{deliverables}}

All work described in the Scope of Work section of this Agreement is included in the Deliverables.
```

*(The legacy's "A more detailed project scope is attached to this document." is retired: the catalog merged `project_scope_summary` + `project_scope_full` into one client-readable `project_scope` that now prints inline, so there is no attachment to point at.)*

---

**3 · `term` — "Term" — position 30** *(legacy 1.2)*

```text
The Freelancer begins work upon receipt of the Company's first project payment for services rendered, slated to start {{work_start}}.

All work is to be completed and delivered to the Company, including any training and Deliverable usage educational tutorials, by the date shown for the final milestone in the Payment Schedule of this Agreement.
```

*(The legacy's second `{{contract.work_end}}` has no v8 source — the catalog dropped `work_end` on the grounds that a completion target is expressed as a milestone. The clause therefore points at the schedule's final milestone rather than at a date field. See §6 open question 2.)*

---

**4 · `payment` — "Payment" — position 40** *(legacy 1.3)*

```text
The Company and the Freelancer determined and documented in this Agreement all services to be rendered.

The Freelancer is to fulfill all requests for development and design.

The Company is to compensate the Freelancer the flat rate of {{subtotal}}. The Freelancer has granted the Company a discount of {{discount}}, leaving the full balance due as {{total_due}}, payable according to the Payment Schedule set out in this Agreement (the "PAYMENTS").

Except as otherwise required by law, the Company shall not withhold any sums or payments made to the Freelancer for social security or federal, state, and local tax, nor liabilities or contributions.

Withholdings, liabilities, and contribution financial responsibilities are solely the Freelancer's to complete.

Further, the Freelancer hereby acknowledges their understanding that services rendered are not covered by unemployment compensation laws, nor are they intended to be covered by workers' compensation laws.
```

*(The legacy's inline "(i) Payment 1 … (ii) Payment 2 … (iii) Discount" list is gone — that list IS `{{payment_schedule}}`, which lives at document level in the template so no party can delete the money terms out of the contract.)*

---

**5 · `expenses` — "Expenses" — position 50** *(legacy 1.4)*

```text
Development expenses may include costs related to and serving for production of Deliverables according to agreed-upon Company-defined Deliverable requirements. These are included but not limited to costs of Deliverable digital and online architecture, website, domain, and digital media hosting, user-interface, graphic, system and motion design, integrated frontend and backend automation, artificial intelligence services, and other service obligations as defined in the project scope for which this Agreement is formed.

Please refer to your project scope and/or project implementation documentation to review the expense details discussed at initiation and onboarding. All expenses arising from production of the Deliverable have been identified, extensively researched, then calculated. These expenditures were detailed and presented to the Company during planning.

The Freelancer will initiate any digital service architecture needed for these expenses, and then notify the Company, providing any necessary details needed for the Company to complete payments of these services. This intention is to keep billing logins and Company credit card details with Company only, unless otherwise discussed.

Please note that if the Company should become unresponsive during these phases of development, the Freelancer will keep development moving and on schedule by covering expenses as necessary.

These expenses do not require any further, additional pre-approval by the Company on a specific, per cost basis. The Company will reimburse the Freelancer any and all of these expenses directly or else have them added to their final payment invoice.
```

---

**6 · `payment_system` — "Payment System" — position 60** *(legacy 1.5)*

```text
Payments set out in the Payment section of this Agreement will be requested by the Freelancer of the Company through the Freelancer's client payments portal, the same system that supplied and coordinated signing of this Agreement.

Payments Portal: https://contract.august.style
Sign in as: {{client_email}}

The Company signs in with the email address above and the password provided to the Company directly by the Freelancer. Each payment request is emailed to the Company with a link to its own invoice, which the Company may download for its records, and to the page where that payment is taken. The payment system presents an itemized list alongside requests for billing details needed for taxation purposes. It was developed using Stripe, Inc. embedded interfaces and provides the Company with a large number of popular payment methods to choose from.

In addition to the outlined Payments in this Agreement, the Company agrees to pay the Freelancer within seven (7) days of receiving access to download each invoice.

Work is slated to begin {{work_start}} and will continue regardless of unexpected delay in payment. After those seven (7) days, the Company will incur a late fee of $150.00. This late fee repeats for every seven (7) days without payment.

Each subsequent Payment becomes due as its milestone is reached, as shown in the Payment Schedule. The Company will receive an email at that time; the send date of that email is when the seven (7) day count begins. Please pay promptly after receiving payment request emails.
```

⚠️ **Two literals in this body are Sean's to set, and they are the one place the legacy carried per-job values the v8 model does not.** The legacy used `{{price2.pay_days}}` and `{{price2.late_fee}}` — per-price columns with no v8 equivalent. Written here as template-static policy (**seven (7) days**, **$150.00**), the same way the legacy already hardcoded the revision rates and the exclusivity period. Confirm both numbers before the library seeds anything; making them per-job instead is §6 open question 1.

*(Rewritten from the legacy for two v8 changes: the login no longer uses `{{product.login_name}}` + `{{product.login_keyword}}` — v8 authenticates with the client's email and an out-of-band password — and the "one for the first initial payment, and one for the final payment" two-invoice wording is replaced by per-milestone invoicing.)*

---

**7 · `revisions` — "Revisions" — position 70** *(legacy 1.6)*

```text
The Company will incur additional fees for revisions requested which are outside of the documented Deliverable project scope as laid out in this Agreement.

This work will be charged at the Freelancer's standard rates. Rates for revisions are charged at a day rate of $435/day. Smaller revisional work may qualify for payment at an hourly rate of $88/hour only if the work required is estimated to take three (3) or fewer consecutive hours in any twenty-four (24) hour period. More consequential work that takes over three (3) hours a session is charged at the day rate.
```

*(Rates are template-static, exactly as in the legacy.)*

---

**8 · `ownership` — "Ownership" — position 80** *(legacy 2. preamble + 2.1)*

```text
The Freelancer releases any and all ownership of product or service that results from their work along with Deliverables when fully compensated.

The Company will own all service rendered Deliverables from the Freelancer as outlined in this Agreement's project scope details.

This is included but not limited to intellectual property rights.

Ownership is contingent on the Company fulfilling all compensation obligations, paying the Freelancer according to the Agreement Payments.
```

---

**9 · `authorship_showcase` — "Authorship & Showcase Rights" — position 90** *(legacy 2.2)*

```text
The Company is fully aware and agrees to permit the Freelancer to showcase any and all Deliverables and related work from this development project.

This includes permitting the Freelancer to produce visual materials such as images and videos highlighting the development project in full. This will be showcased online, including but not limited to the Freelancer's portfolio at https://august.style — as well as personal websites, networking platforms, social media, as well as offline in print literature.

The Company can attribute their service cost discount as thanks for understanding. The Freelancer's intention and the purpose of sharing Deliverables in this way is for personal brand recognition and marketing of the Freelancer's digital products and various services.

In addition, the Company acknowledges and understands that there will be a development attribute to 'Sean August Horvath' hyperlinked the personal digital footprint resources of the Freelancer's choice. The Freelancer acknowledges that this attribution will not be 'loud' or overly bold on their product. Rather it will be very out of the way, and, if applicable, mentioned in an About or Bio type section of the online platform or digital application.

These Authorship and Showcase Rights clauses stand unless discussed and agreed upon in writing or if the Company requires the Freelancer to sign a non-disclosure agreement; this may also influence attribution. If the Company is looking to alter this Authorship and Showcase Rights clause, it must be discussed with the Freelancer and then documented before signing this Agreement.
```

---

**10 · `exclusivity` — "Exclusivity Maintenance Period" — position 100** *(legacy 2.3)*

```text
After completion of the project, the Freelancer will maintain exclusive rights for any maintenance of the digital Deliverables might need. The exclusivity period lasts for three (3) months, starting the day the final Payment is made to the Freelancer, the Deliverables are live online, and everything in the scope or outlined in this Agreement is complete.

The Company understands the meaning of this and agrees to the Exclusivity Period. This means the Company agrees to hire the Freelancer's services for any update and maintenance the Deliverables may require that are outside of the standard content updates the Company was trained to perform.

For example, adding a product to an online store is expected to be handled by the Company. If the Company needs additional tutorials for adding products beyond those that had already been provided, that would qualify as hired services and payment to the Freelancer would be required. A more likely example is comprehensive altering of an underlying data schema when a new element is needed on a page that does not exist and was not defined in the current Deliverable project scope build — that would be new development and not maintenance.

If the Company does not need any maintenance for three (3) months, then the exclusivity period simply expires. After the three (3) month period Company may hire any outside service to work on the Freelancer-produced Deliverables.

Company understands that this clause protects the Freelancer's reputation during the critical post-launch period while Deliverables are highlighted in the Freelancer's portfolio showcase and networking materials, while accommodating for flexibility for the Company.
```

*(Operative sentences are verbatim. Only the illustrative paragraph is generalized — the legacy named "Product JSON schema", "podcasts or audio readings of blogs", and "the blog site is also not in this scope", which are specific to one past engagement. This is the most engagement-specific section in the library and the one most likely to be edited or deleted per job.)*

---

**11 · `confidentiality` — "Confidentiality and Non-Disclosure" — position 110** *(legacy 3)*

```text
The Freelancer and the Company recognize that a productive business relationship may result in exposure of trade secrets, business, proprietary and/or technical information including without limitation, information concerning strategy, customers, financial details. These trade secrets include any improvements and enhancements that were created or developed under this Agreement for the Deliverables.

The Freelancer and the Company both agree and confirm in signing this Agreement that they will not share information marked confidential, nonpublic or otherwise, with a third party.

If exposure of any internal information becomes necessary for the Freelancer or the Company, the disclosing party must first provide written explanation first; the exposed party must then provide written permission in response.

Each party must continue to follow the obligations within this Confidentiality and Non-Disclosure clause even after conclusion of this Agreement and completion of required Deliverables, including after all payments have been made to the Freelancer and even if months have passed.
```

---

**12 · `non_solicitation` — "Non-Solicitation" — position 120** *(legacy 4)*

```text
Under this Agreement, and until this Agreement ends with final payment to the Freelancer, the Company and the Freelancer will not discuss or in any way encourage the other party's employees, service providers, clients, etc. to stop working for the other party for any reason.
```

---

**13 · `representations` — "Representations" — position 130** *(legacy 5)*

```text
The Company and the Freelancer acknowledge they understand that signing this Agreement represents an affirmative, confirming that both the Company and the Freelancer have the authority and ability to enter into and perform all obligations, services, communications, and commitments required of the Freelancer and the Company according to the outlined contents of this Agreement.
```

---

**14 · `termination` — "Term and Termination" — position 140** *(legacy 6)*

```text
As a signatory of this Agreement, both the Freelancer and the Company understand and acknowledge that they are permitted to end this Agreement at any time and for any reason, as long as they provide seven (7) days written notice.

The Company maintains an obligation to pay the Freelancer for all work completed when the Agreement ends, and will reimburse the Freelancer for any prior expenses as outlined earlier in this Agreement.
```

---

**15 · `limitation_of_liability` — "Limitation of Liability" — position 150** *(legacy 7)*

```text
The Freelancer is solely responsible for directing and controlling the performance of the services, including the time, place, and manner in which the Services are performed. The Freelancer uses their best effort, energy, and skill in their own name and in whatever manner as they see fit.

The Company understands and acknowledges that the Freelancer's Deliverables are sold 'as is'.

The Company's maximum liability is the total sum paid by the Company to the Freelancer under this Agreement in the Payments section.
```

---

**16 · `indemnity` — "Indemnity" — position 160** *(legacy 8)*

```text
The Company will, under this Agreement, save and hold harmless the Freelancer from any and all damages, liabilities, costs, losses, or expenses arising out of any claim, demand, or action by a third party as a result of the work outlined in the project scope of this Agreement that the Freelancer produced and delivered under this Agreement.
```

---

**17 · `independent_contractor` — "Independent Contractor Status" — position 170** *(legacy 9. preamble)*

```text
The Company and the Freelancer understand and agree expressly that the Freelancer is an independent contractor and nothing in this Agreement shall be construed in any way or manner to create between them a relationship of employer and employee, principal and agent, partners or any other relationship other than that of two independent parties contracting each other solely for the purpose of carrying out the provisions of this specific project scope and Agreement.
```

---

**18 · `governing_law` — "Governing Law and Dispute Resolution" — position 180** *(legacy 9.1)*

```text
The Company and the Freelancer understand that the laws of {{legal_jurisdiction}} govern the rights and obligations of the Freelancer and the Company under this Agreement without regard to conflict of law provisions of the state.
```

*(The legacy hardcoded "the Commonwealth of" ahead of the token, which only reads correctly for Massachusetts / Pennsylvania / Virginia / Kentucky. The qualifier now belongs to the field value — the admin enters e.g. "the Commonwealth of Massachusetts" — so the clause is jurisdiction-neutral.)*

---

**19 · `notices` — "Notices" — position 190** *(legacy 9.2)*

```text
Both the Freelancer and the Company acknowledge and understand that all notices, messages, feedback, or requests sent to the other party shall always exist in writing and delivered by email or registered mail. Notices must be delivered to the party's address listed in this Agreement as well as on the Invoice.
```

---

**20 · `severability` — "Severability" — position 200** *(legacy 9.3)*

```text
The Company and the Freelancer understand that if any one section or part of this Agreement is changed, disregarded, or otherwise in some way deemed unenforceable, the rest of the Agreement, in its entirety, remains enforceable. A flaw or loophole in one clause does not negate all clauses.
```

---

**21 · `entire_agreement` — "Entire Agreement" — position 210** *(legacy 9.4)*

```text
Both the Freelancer and the Company acknowledge and understand that this Agreement supersedes all other Agreements, both written and oral, between the Freelancer and the Company.
```

---

## 5. Placeholder → data-source mapping

Every placeholder in both templates. **Source classes:** `catalog` = a `field_key` from `contract-fields.catalog.md` (already a `contract_fields` row or a `jobs` projection) · `column` = read straight off a table · `computed` = derived by the app from listed columns · `generated` = an app-built multi-line block.

### Contract

| placeholder | source | notes |
|---|---|---|
| `{{section_<key>}}` ×21 | column | `contract_sections.body`; `""` if deleted |
| `{{section_<key>_title}}` ×21 | computed | `"<n>. " + contract_sections.title`, n from live position order |
| `{{additional_sections}}` | generated | live sections not in the library, title + body, position order |
| `{{payment_schedule}}` | generated | `payment_requests` where `status != 'void'`, fire order |
| `{{project_scope}}` | catalog | `project_scope` |
| `{{deliverables}}` | catalog | `deliverables` |
| `{{work_start}}` | catalog | `work_start`; `jobs.work_start` is the frozen copy |
| `{{legal_jurisdiction}}` | catalog | `legal_jurisdiction` |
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
| `{{contract_number}}` | computed | `KON-` + `jobs.id` minus `job_` |
| `{{effective_date}}` | column | `signatures(contractor).signed_date`; reused on regeneration |
| `{{contractor_signed_date}}` | column | `signatures(contractor).signed_date` |
| `{{client_signed_name}}` | column | `signatures(client).legal_name`; `""` on the review copy |
| `{{client_signed_date}}` | column | `signatures(client).signed_date`; `""` on the review copy |
| *(image)* `contractor-signature` | env | `replaceImage`, uri = `SIGNATURE_IMAGE_URL` |

### Invoice

| placeholder | source | notes |
|---|---|---|
| `{{invoice_number}}` | computed | `INV-<stem>-<payment_requests.position>` |
| `{{invoice_date}}` | computed | generation date |
| `{{contract_number}}` | computed | `KON-<stem>` |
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

**Placeholders with no data source: none.** Every token above resolves. The two *legacy* values that have no v8 source — net payment terms in days and the late fee — are deliberately **not** placeholders: they are written as literal policy text in the `payment_system` body, and the question of whether they should become fields is open question 1 below.

---

## 6. Open questions / possible reverse gaps

Route anything that turns into a schema or endpoint change through `REVERSE_GAPS.md`. **Sean answered the owner-call items 2026-07-24** — his overarching reframe: **every negotiable term is a STARTER DEFAULT (legacy values verbatim), never fixed policy** — which converts several "template-static" postures below into the terms-variable extraction (ROUND WORK #6 in the masthead).

1. ✅ **Net payment terms + late fee — ANSWERED.** Starters = the legacy values (**7 days, $150.00**), and per Sean's reframe they become **negotiable terms variables with those starters**, not frozen prose — the extraction pass gives them their data-model home (per-contract override without touching code). *(The "a late fee that is only prose is never actually charged" flag stands — the extraction decides what the system does with the value beyond printing it.)*

2. ✅ **`jobs.work_end` — ANSWERED: option (a).** A completion target is just another milestone next to a paypoint; the `term` clause points at the schedule's final milestone; the orphan column stays unwritten. ((b)/(c) remain small future deltas.)

3. ✅ **Revision rates — ANSWERED.** Legacy values confirmed as the starters ($435/day; $88/hour under three consecutive hours in 24h) — and per the reframe they ride the terms-variable extraction like the rest.

4. ✅ **Contractor contact email — ANSWERED: `sean@contract.august.style`** (the sending address — replies just work). Standing companion rule: every outbound platform email BCCs `sean@august.style` (transport-level, not a template concern).

5. ✅ **Document number scheme — ANSWERED: keep `KON-<stem>` / `INV-<stem>-<position>`** (legacy-echoing prefixes confirmed; `position`, not the `pay_` id, is the human-facing suffix).

6. **Added sections land in an appendix, not in place** — a direct consequence of `replaceAllText` having no loop. The alternative is to give up per-section typography and render the **entire** contract body as one generated `{{contract_body}}` block (perfect ordering, uniform plain-text styling, no per-section Doc design). Recommendation stands: keep the 21 slots + appendix — **but the numbering contradiction with §2a and Sean's flat-vs-nested rendering call are ROUND WORK #1** (masthead); this question closes with that resolution.

7. **Deleted sections leave two empty paragraphs.** Cosmetic only. Removing them needs `documents.get` index math plus `deleteContentRange` — not worth it unless deletion turns out to be routine.

8. ✅ **Contractor pre-signed review copy — REVERSED (Sean, 2026-07-24): the contractor signs LAST.** See §2f — review copy carries a blank contractor block; the blank-image render mechanism + date semantics are ROUND WORK.

9. **`documents.kind = 'balance'` is now unreachable.** No migration proposed — the CHECK simply admits a value nothing writes. Flagging so a future reader does not go looking for the code path.

10. **Section bodies' stored form — pending CD's weigh-in** (markdown subset vs structured blocks; the ask is in `packet/brief.md` §9, pinned before the B/C/D loop closes). As authored, the library bodies are plain paragraphs with `-`-prefixed list lines; whatever form is pinned, the markdown→Docs formatting translation stays a Slice-2 deliverable (REVERSE_GAPS #4), and server-side token preservation is ROUND WORK #3.

---

## 7. Division of labor — the app inserts the text; Sean designs the look

*(Rewritten 2026-07-24 — the earlier hand-transcription checklist was superseded: placeholder spelling is too load-bearing to trust to typing. Content is inserted programmatically; Sean's job is visual design only.)*

Two Google Docs, created **through the app** — ✅ **already done (2026-07-22)**: both blank docs exist in `GOOGLE_APP_FOLDER_ID`, and their ids are recorded in `.env.reference` + seeded to all three Vercel scopes (`GOOGLE_TEMPLATE_CONTRACT_ID` / `GOOGLE_TEMPLATE_INVOICE_ID`). (`drive.file` only reaches app-created files — the legacy templates are unreachable, which is why the content is re-created rather than copied.)

### What the APP does (a one-time template-skeleton insertion, specced at Slice-2 detailing)

- Inserts the **entire placeholder skeleton** into each blank doc via `batchUpdate` `insertText` requests — the static frame (title, preamble with `{{effective_date}}` / `{{client_identity_line}}` / `{{client_address}}` + the static contractor identity line, "The parties agree as follows:", signature block, footer), all 21 `{{section_<key>_title}}` + `{{section_<key>}}` pairs in §4 order, `{{payment_schedule}}` (exactly one occurrence, document level, Payment area), `{{additional_sections}}` (after the last section slot, before the signature block), and the invoice's full layout skeleton (header ids, the "Payment `{{payment_position}}` of `{{payment_count}}`" line, amount, identity blocks, itemization slot, totals block, `{{pay_url}}`).
- Because the app writes every token from §5's key list, **placeholder spelling is exact by construction** — no hand-typed `{{client_adress_city}}` can exist. The skeleton-insert runs once per template and is verified by a `documents.get` read-back that diffs the found `{{…}}` set against §5 (any mismatch is a defect).
- No clause numbers are inserted — numbering is rendered per §2a (as resolved by ROUND WORK #1).

### What SEAN does (visual design only, in the Docs UI)

- [ ] Page setup: typography, margins, header/footer; a heading style for clause titles, a body style for clause text; apply styles over the app-inserted skeleton (**style the slot, not the value** — a replaced token inherits the styling of the text it replaced; bold the placeholder if the value should print bold).
- [ ] The **dummy signature image** (the one thing the API can't place well): Insert → Image in the contractor signature slot, sized exactly as the signature should print (source PNG is 375×100, transparent), then right-click → Alt text → **Description: `contractor-signature`** (exact, lowercase, no trailing space); it must be a real inline image and the only object with that alt text.
- [ ] Visual QA against a preview render (the app can render a sample job into a copy so the layout is judged with real text — never edit the template's tokens while doing so).
- [ ] Don't move/split tokens while styling: keep each `{{token}}` on one line, paste as plain text if pasting at all, and leave the templates untouched after design sign-off — every generation is a `files.copy` of these exact docs. (Repeating a token is fine — every occurrence gets filled.)
