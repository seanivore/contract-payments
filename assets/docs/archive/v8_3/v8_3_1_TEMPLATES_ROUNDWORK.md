# v8.3.1 Round Work — TEMPLATE/PLACEHOLDER layer (peer author deliverable)

**Charge**: the 7-item ROUND WORK list in `v8_3_1_ADDENDUM_TEMPLATES.md`'s masthead. **DOCUMENT-ONLY** — nothing below has been written into repo files; every proposal is paste-ready and labeled with WHERE it lands. Ground truth read in full: the templates addendum, `OLD_BUILD_TEMPLATES/` (contract.pdf all 8pp + invoice.pdf + both .txt twins), `packet/contract-fields.catalog.md` (19 fields as read at authoring time — the catalog is now **28**, per Item 6's disposition below), `packet/data-flow.md`, the Slice-0 schema migration, `v8_3_1_IMPLEMENT.md` (GOALS/SETUP/skeleton/terms paragraph), `v8_3_0_DESIGN_PASS_PAYMENTS.md`, `REVERSE_GAPS.md`. Additionally verified against the live legacy source `~/Development/freelance-payments-dev/.github/scripts/orchestration/admin_push.py` (lines 761–787): `format_date` = `strftime('%B %d, %Y')` (zero-padded day), `format_currency` = `f"${dollars:,.2f}"` (ASCII `$`, comma thousands, two decimals) — the addendum's ported-helper claims are byte-accurate. Also verified: `packet/data.js` carries exactly `scope`@10 + `payment`@40, matching the library (the §2a "reconciled" claim holds).

Conventions honored throughout: placeholders flat snake_case in double braces; nesting exactly one level; flag-don't-assert; proven contract language never silently rewritten — every deviation is listed.

**DISPOSITIONS (2026-07-28 — Sean's E-answer batch + `v8_3_1_DESIGN_PASS_NEGOTIATION_2.md`; folded into `v8_3_1_ADDENDUM_TEMPLATES.md` this date. The body below stays as the standing record — nothing is deleted; read each item through its disposition):**

- **Item 1 — SUPERSEDED** (directive §I-3: NESTED sections as rows + a programmatically BUILT body). Neither drafted option landed; §1.4/§1.5's paste-ready blocks were NOT applied. Numbering is computed from the 2-tier tree (pass-2 §1.6); the appendix model and `{{additional_sections}}` retired with the placeholder-pair model (pass-2 §5); the E2 decision card is void.
- **Item 2 — CONFIRMED, APPLIED** (E3). §2.1's pinned block landed as ADDENDUM_TEMPLATES §2c verbatim (one delivery-mechanism update: contract-side the block is builder-emitted per §2a; the invoice keeps the document-level token); §2.2's §3 ripples applied.
- **Item 3 — APPLIED.** §3.1 landed as ADDENDUM_TEMPLATES §2g; the three 422 codes (`token_syntax` / `unknown_token` / `required_token_missing`) are now IN the IMPLEMENT's canonical error table (O1 accepted at the 2026-07-28 reconcile).
- **Item 4 — APPLIED.** The byte-trace ran clean; the P1–P6 pin fixes landed in ADDENDUM_TEMPLATES (§2b work_start print format, §2d audit-copy sentence, §2e seed mapping, §3 invoice-number/timezone pins, §5 projection note).
- **Item 5 — APPLIED.** U1–U5/U7 repairs landed in §4's notes; §5.5's static frame landed as §2e-bis (closing U6) — **with the `or "kon"` nickname DROPPED and the doc numbers as `CONTRACT-<stem>` / `INVOICE-<stem>-<n>`** (E6 overrides the drafted S6 form; the S6 email change to `sean@contract.august.style` stands).
- **Item 6 — APPLIED, EXTENDED** (E4 maximalist + E5). NINE terms fields, not seven: T1–T7 + `adjustment_window_days` (starter **30**, not the drafted 14) + `revision_window_hours` (pass-2 §7/D-4 reverses this item's "definitional" exclusion). Net **28** fields — 6.4's "26/27" arithmetic is superseded. The 6.3 body deltas applied, incl. the T8 clause with its thirty (30)-rendering starter; T9/`jobs.handoff_at` still rides the Slice-2 migration per O3.
- **Item 7 — CLOSED** (directive §I-3 answers the stored form): **markdown-subset text column stands** — document STRUCTURE lives in rows, so the structured-blocks candidate is moot. CD's weigh-in is no longer needed; REVERSE_GAPS #4 and the packet §9 entry close per pass-2 §8.

---

## ITEM 1 — §2a ↔ §6.6 numbering contradiction + the flat-vs-nested call

### 1.1 The contradiction, stated precisely

§2a: a section's rendered number `n` = "the 1-based ordinal of this section among the job's **live** sections sorted by `position`." §6.6: a party-ADDED (non-library) section renders inside `{{additional_sections}}` **after all 21 library slots regardless of its `position`**. These cannot both be true: a section added at position 45 (between `payment`@40 and `expenses`@50) would be *numbered* 5 under §2a's rule — shifting every later library section's number up by one — while *printing* after section 21. The printed contract would read 1, 2, 3, 4, 6, 7, … 22, then "5." at the end. Broken on its face; either the ordinal rule or the render placement must give.

The render placement CANNOT give — it is forced by `replaceAllText`-can't-loop (each library section needs its own pre-placed placeholder pair in the Doc; an arbitrary insert-in-place would need index arithmetic the design deliberately doesn't pay for). So the ordinal rule gives: **ordinals must be computed in RENDER order, not raw interleaved position order.**

### 1.2 The options, with mechanical consequences

**Option 1 — FLAT single-sequence numbering; appendix continues the sequence (RECOMMENDED).**
Every section is a top-level numbered clause: `1. Scope of Work` … `21. Entire Agreement`; party-added sections continue `22.`, `23.` … in the additional-sections block. Render order = live library sections by `position`, then live non-library sections by `position`; one counter over that whole sequence feeds both the 21 `{{section_<key>_title}}` requests and the headings inside the generated `{{additional_sections}}` block.
- Mechanics: pure app-side arithmetic over one dimension; no new data, no schema change, no Doc changes beyond what §7 already inserts.
- Deletion renumbers cleanly and automatically (that is already §2a's design).
- The library IS already flat — this option is "resolve the ordinal rule, change nothing else."
- Costs: the contract reads as 21+ top-level clauses, not the legacy's 9-article nested layout (a look/taste difference, not a legal one — the ONLY place the legacy nesting was load-bearing in prose, the "section 1.3" cross-reference, is already renamed). Appendix headings are plain text inside a generated block, so they inherit body styling, not the heading style (cosmetic, inherent to the appendix model under any numbering option).

**Option 2 — NESTED rendered numbering (`<article>.<m>`) via a grouping map.**
Keep flat storage; add a static grouping constant in the library: article 1 "Services and Compensation" = {scope, deliverables, term, payment, expenses, payment_system, revisions}; article 2 "Ownership and Authorship" = {ownership, authorship_showcase, exclusivity}; articles 3–8 = the six singletons (confidentiality → indemnity); article 9 "General" = {independent_contractor, governing_law, notices, severability, entire_agreement}. Render `1.` article headings + `1.1 …` sub-ordinals computed app-side.
- Mechanics this buys into: (a) 9 article-heading placeholder pairs added to the §7 skeleton (headings must be placeholders, not static text — if every member of an article is deleted, its heading must render `""` and every later article must renumber); (b) two-level ordinal arithmetic with empty-article elision; (c) a placement rule for party-added sections — cleanest is "added sections are always the final article, `10. Additional Terms`, numbered 10.1, 10.2 …" (avoids a `contract_sections.article` schema column and an extra UX question on add-section); (d) singleton articles (3–8) render as `3. CONFIDENTIALITY…` with no sub-number — a third numbering style in one document, or else force `3.1` under every heading (stilted).
- No schema change IF added-sections-as-final-article is accepted; otherwise a new column + add-section UX.
- Buys: the contract looks like the legacy PDF (nested legal numbering — the classic form).
- Still fully compatible with `replaceAllText` (all ordinals are computed before the API call) — the cost is complexity and edge cases, not feasibility.

**Option 3 — flat numbering + static unnumbered part headings (typography-only grouping).** Rejected: a static "OWNERSHIP AND AUTHORSHIP" heading orphans when its members are deleted, and fixing that re-imports Option 2's placeholder-heading machinery with none of its payoff.

**Option 4 — one generated `{{contract_body}}` block.** Perfect ordering and numbering freedom, but the entire contract becomes one plain-text run: no per-section heading typography anywhere. §6.6 already recommends against it; nothing in this analysis changes that.

### 1.3 Recommendation + rationale

**Option 1 (flat, render-order ordinals, appendix continues the sequence).** Rationale: numbering derives from exactly one computed dimension (render order), so add/delete/rename during negotiation can never desynchronize number from placement; zero new data structures; zero schema impact; zero new Doc-skeleton surface; the legacy's nesting was load-bearing in precisely one sentence, already renamed. Option 2 is fully buildable and is the better *look* — but it buys 9 more placeholder pairs, empty-article elision, article renumbering, and a singleton-article style question, purely for typographic tradition. Document structure is Sean's taste/legal call → decision card below.

### 1.4 Paste-ready — §2a replacement text (recommended option)

**WHERE: `v8_3_1_ADDENDUM_TEMPLATES.md` §2a, first bullet — replace the clause after "and `n` is":**

> `n` is the 1-based ordinal of this section in **render order**: the job's live LIBRARY sections sorted by `position` first, then its live non-library sections (the `{{additional_sections}}` block, §2e) sorted by `position`, continuing the same single sequence. One counter, computed once by the generator over the whole render sequence, feeds both request-group 1 (the library title replacements) and the numbered headings inside the generated `{{additional_sections}}` block. A `position` value alone does NOT determine `n` — a party-added section renders in the appendix block after all library slots regardless of its `position` (§6.6), so its ordinal comes from render order, never from raw interleaved position.

**WHERE: §2a, the "Clause numbering is rendered, not typed." paragraph — append one sentence:**

> Because ordinals are render-order, an added section's number always continues after the last live library clause (all 21 live → the first added section prints as `22.`), and deleting a section renumbers everything after it automatically on the next render.

**WHERE: §2e, the `{{additional_sections}}` row — replace the value cell with:**

> generated block: every live `contract_sections` row whose key is NOT in the library, `position` order; each section rendered as `"<n>. <title>"` + `\n` + body + a blank line, `n` continuing §2a's render-order sequence; `""` when there are none. (Headings inside the block are plain text — they inherit the slot's body styling, a known cosmetic cost of the appendix model.)

**WHERE: §5 contract table, `{{section_<key>_title}}` row — notes cell becomes:** `"<n>. " + contract_sections.title`, n from render order (§2a)

### 1.5 Paste-ready — §6.6 replacement text (recommended option)

**WHERE: `v8_3_1_ADDENDUM_TEMPLATES.md` §6, item 6 — replace the whole item:**

> *(⚠️ SUPERSEDED BLOCK — never applied. Item 1 was superseded by the nested-tree decision, so the appendix model below is dead and the unfilled `<date>` was never resolved. Read it as a discarded draft, not as text awaiting a value.)*
> 6. ✅ **Added sections land in an appendix — RESOLVED (ROUND WORK #1, Sean's numbering call <date>).** Party-added sections render inside `{{additional_sections}}` after all 21 library slots (a direct consequence of `replaceAllText` having no loop), and clause numbering is computed in RENDER order (§2a): live library sections by `position`, then appendix sections by `position`, one continuous flat sequence — so an added section's printed number always continues after the last live library clause, and the old contradiction (a position-5 insert *numbered* 5 but *printed* after 21) cannot arise. Numbering style = **flat 1–N** (Sean's call; the legacy's nested 1.1/9.4 layout was load-bearing in prose exactly once, already renamed per §2a). The single-`{{contract_body}}`-block alternative (perfect ordering, uniform plain-text styling, no per-section Doc design) remains rejected.

### 1.6 Decision card — Sean

**The question: how should clause numbers print on the v8 contract?** (Storage is flat either way; this is purely the rendered look. Either party can add/delete/rename sections during negotiation, so numbers are computed at render, never typed.)

- **Option 1 — flat 1–21 (recommended).** Every clause top-level: `1. Scope of Work` … `21. Entire Agreement`; anything a party adds prints at the end as `22.`, `23.`… Numbers always match page order, deletions renumber cleanly, nothing new to build or maintain. Trade: it doesn't look like the old contract's 9-article outline — more clauses at top level, no `1.1`-style subsections.
- **Option 2 — nested like the legacy (`1. SERVICES AND COMPENSATION` → `1.1 Deliverables` …).** Same 21 sections grouped under the legacy's 9 articles; added sections become a final `10. Additional Terms` article (`10.1`, `10.2`…). Looks like the proven contract. Trade: 9 extra heading placeholders in the template, "what happens when a whole article's sections are deleted" logic (heading vanishes + later articles renumber), and the 6 single-section articles print with no sub-number (two heading styles in one doc). All buildable — just more moving parts forever.
- **Option 3 — everything as one generated text block.** Maximum numbering freedom, but the whole contract body becomes one plain-text style — headings lose their typography. Not recommended (already rejected in §6.6).

**My recommendation: Option 1.** The nested look is tradition, not law — and every extra numbering mechanism is a permanent tax on a document two parties actively restructure during negotiation. If the nested look matters to you, Option 2 is safely buildable with the added-sections-as-final-article rule; say so and the §2a/§6.6 text lands in the Option-2 form instead.

---

## ITEM 2 — `{{payment_schedule}}` pinned for real

### 2.1 Paste-ready — replacement §2c

**WHERE: `v8_3_1_ADDENDUM_TEMPLATES.md` §2c — replace the whole section:**

> ### 2c. `{{payment_schedule}}` — PINNED (ROUND WORK #2, v8.3.1)
>
> **One occurrence, at document level in the template** — a styled body paragraph inside the Payment area of the Doc, NOT inside any section body. Reasons: (1) sections are deletable by either party, and the money terms must not be able to leave the contract; (2) nesting is one level deep, so a schedule token inside an injected body would arrive after its own request had already run.
>
> Rows = the job's `payment_requests` where `status != 'void'`, ordered `(kind='deposit') DESC, position ASC` (the same order the fire predicate and `jobs.get` use, so display order and fire order never disagree). **Void rows are excluded from the lines, the sums, and the counts in BOTH variants** (a voided milestone's history lives in events and the portal, not on legal paper). `k` = a row's 1-based index in that order; `N` = the row count.
>
> **One line per row — one template, one varying slot:**
>
> ```text
> Payment <k> of <N> — <label> — <amount>, <phrase> · <remaining> remaining.
> ```
>
> - **`label`** = `payment_requests.milestone` — free text; a deliverable OR a date-like phrase (the machine trigger lives in `phrase`, so a date-flavored milestone never conflicts with the due wording). Null fallback: `kind='deposit'` → `Booking payment`; any other kind → the label segment AND its `— ` separator are **elided** (never print `Payment 2 of 3 — Payment 2 — …`).
> - **`amount`** = `format_currency(amount_cents)` — the TS port of `admin_push.py` (`$X,XXX.XX`: ASCII `$`, comma thousands, always two decimals; the legacy source is `f"${dollars:,.2f}"`, verified 2026-07-24).
> - **`phrase`, contract variant** (the due phrase): `kind='deposit'` → `due on signing` · `trigger_type='date'` → `due ` + `format_date(due_date)` (`%B %d, %Y`, zero-padded day — `September 01, 2026`, matching the legacy port) · `trigger_type='manual'` → `due on request when the milestone is reached`.
> - **`remaining`** (the running remaining-due) = `format_currency((jobs.total_cents − jobs.discount_cents) − Σ amount_cents of rows 1..k)` — cumulative over the same filtered, ordered rows. **Schedule arithmetic, never ledger arithmetic**: a row's `paid` status does not change it — the ledger lives in `{{amount_paid_to_date}}` / `{{balance_outstanding}}` / `{{balance_after_payment}}` (§3). Because contracts render only after `activate-signing` enforces the sum invariant, and a post-signing single-row void must be paired with a matching adjustment (Slice 3), the final row's remaining is `$0.00` at every legitimate render. The generator does NOT clamp or hide a non-zero final remaining — printing it is the correct alarm that the invariant was bypassed.
> - **Discount trailer**, only when `jobs.discount_cents > 0` (mirrors the legacy's "(iii) Discount, if applicable"): a blank line, then `Discount applied: −` + `format_currency(discount_cents)` (U+2212 minus).
>
> **Contract variant, worked example** (subtotal $5,500.00 − discount $500.00 = net owed $5,000.00):
>
> ```text
> Payment 1 of 3 — Booking payment — $2,500.00, due on signing · $2,500.00 remaining.
> Payment 2 of 3 — On first-draft delivery — $1,500.00, due September 01, 2026 · $1,000.00 remaining.
> Payment 3 of 3 — On launch — $1,000.00, due on request when the milestone is reached · $0.00 remaining.
>
> Discount applied: −$500.00
> ```
>
> **Invoice status variant** — same rows, same order, same `k`/`N`/`label`/`amount`/`remaining`; only `phrase` differs (the state phrase): the invoice's OWN row → `due now (this invoice)` · `status='paid'` → `paid ` + `format_date(paid_at)` · `status='requested'` (another concurrently-open row) → `requested, awaiting payment` · `status='pending'` → `scheduled (` + its contract due phrase + `)`.
>
> ```text
> Payment 1 of 3 — Booking payment — $2,500.00, paid August 14, 2026 · $2,500.00 remaining.
> Payment 2 of 3 — On first-draft delivery — $1,500.00, due now (this invoice) · $1,000.00 remaining.
> Payment 3 of 3 — On launch — $1,000.00, scheduled (due on request when the milestone is reached) · $0.00 remaining.
>
> Discount applied: −$500.00
> ```
>
> **Why the invoice's remaining column is schedule math, not ledger math**: if it subtracted only *paid* rows it would double-report `{{balance_outstanding}}` and desynchronize the moment rows are paid out of order; as schedule math it states what the parties agreed remains after each scheduled payment, and it prints identically on contract and invoice — one generator, one mode flag on the phrase slot.
>
> **Date-handling rule for the TS port**: `due_date` is a Postgres `date` (`YYYY-MM-DD`) — never `new Date("YYYY-MM-DD")` then format (JS parses that as UTC midnight; a formatter west of UTC prints the PREVIOUS day). Format `date` columns by splitting the string. `paid_at` (timestamptz) and the invoice's generation date format in the pinned business timezone (America/New_York — see the timezone pin, §3 `{{invoice_date}}`).

### 2.2 Paste-ready — §3 ripples

**WHERE: §3 "Schedule block, status variant" paragraph + its code block — replace with:**

> **Schedule block, status variant.** Same placeholder name, same rows/order/line template as §2c; the renderer's mode flag swaps the due phrase for the state phrase (`due now (this invoice)` / `paid <date>` / `requested, awaiting payment` / `scheduled (<due phrase>)`) — which is what turns the legacy's fixed two-row Item/Term/Amount table into an itemization of any N rows. Example and full rules in §2c.

**WHERE: §3 "This payment" table, `{{payment_milestone}}` row — notes cell becomes:** `payment_requests.milestone`; null fallback `Booking payment` (deposit) else `Payment <k>` (§2c's ordinal — the elision rule applies only inside the generated block; this standalone slot always prints something)

**WHERE: §2c cross-reference in §1 (Structural rule 1, second bullet)** — no change needed; the "formats them into a single plain-text string" description remains accurate.

---

## ITEM 3 — server-side token-preservation validation

### 3.1 Paste-ready — new §2g

**WHERE: `v8_3_1_ADDENDUM_TEMPLATES.md`, new section after §2f (and §6.10's last sentence updates its pointer from "ROUND WORK #3" to "§2g"):**

> ### 2g. Server-side token preservation (ROUND WORK #3, v8.3.1)
>
> **The hazard.** Section bodies are negotiable data, and §2b's inner tokens are how the specifics enter the signed PDF. Nothing previously stopped `update-section` from accepting a body with `{{project_scope}}` deleted — the section survives, the scope silently vanishes from a signed legal document. (Deleting the whole SECTION stays allowed and is a different thing: deletion is *loud* — a `section_deleted` event, email, agree-invalidation — while token loss inside an edit was *silent*. This closes the silent path.)
>
> **Mechanism.**
> 1. `api/_lib/contract-sections-library.ts` exports, next to the 21 bodies, `REQUIRED_TOKENS: Record<section_key, string[]>` — **derived at module load by regexing the body constants themselves** (`/\{\{([a-z0-9_]+)\}\}/g`), never a hand-maintained twin list, so it cannot drift from the text. (When the terms-variable tokens land in bodies (§2b), this set absorbs them automatically.)
> 2. It also exports `ALLOWED_BODY_TOKENS` = the catalog `field_key` set, imported from `contract-fields.ts` (one source). Bodies may contain ONLY these — the §1 one-level-nesting rule: never `section_*`, `additional_sections`, `payment_schedule`, nor any document-meta token.
> 3. **`update-section`** validates the incoming body BEFORE writing:
>    - **(a) Syntax** — the body must tokenize cleanly: every `{{` closes with `}}` before the next `{{`; token text matches `^[a-z0-9_]+$`; no unmatched `{{` or `}}` remains.
>    - **(b) Known tokens** — every token ∈ `ALLOWED_BODY_TOKENS`. An unknown-but-well-formed token WILL print literally in a signed PDF, so the server rejects it (detail carries the offending tokens). The editor may allow "insert a field" UX only from the same mirrored list.
>    - **(c) Required set** — for a row whose `section_key` is in the library: every member of `REQUIRED_TOKENS[section_key]` must still be present in the new body.
> 4. **`add-section`** (party-added, non-library key): checks (a) + (b) only — no required set.
> 5. **The seeder self-checks**: job creation asserts every library body passes (a)–(c) against itself — a tripwire against future library edits shipping a typo'd token.
> 6. The section editor mirrors the same constants client-side for live warnings (the `contract-fields.ts` mirrored-catalog pattern); the server checks remain authoritative.
>
> **Error codes — SURFACED, not asserted (the IMPLEMENT's canonical error table owns codes; peers must not invent them).** Recommendation: three new **422** codes — `token_syntax` (detail `{message}`) · `unknown_token` (detail `{tokens:[…]}`) · `required_token_missing` (detail `{section_key, missing:[…]}`). 422 because the request is well-formed but semantically unacceptable, the same flavor as the activation set; the alternative (folding all three under 400 `invalid_input`) loses per-case UI bindability. The canonical table gains the three codes when the orchestrator accepts this — until then this section is the proposal, not the law.

### 3.2 Paste-ready — Phase 1.2 note

**WHERE: `v8_3_1_IMPLEMENT.md`, Phase 1.2 bullet, after "…(add-section key-minting pulled INTO Slice 1)":**

> , with server-side token-preservation validation per `v8_3_1_ADDENDUM_TEMPLATES.md` §2g (`update-section`: syntax + known-token + required-set; `add-section`: syntax + known-token; error codes per the canonical table once the §2g proposal is accepted)

**WHERE: `v8_3_1_IMPLEMENT.md`, Phase 1.0 bullet, `contract-sections-library.ts` clause — append:** "+ its `REQUIRED_TOKENS` (regex-derived from the bodies) and `ALLOWED_BODY_TOKENS` (imported from `contract-fields.ts`) exports (templates addendum §2g)".

---

## ITEM 4 — §5 ↔ catalog ↔ schema byte-trace, both directions

Method: every §5 row's placeholder string compared character-for-character against catalog `field_key`s, schema column names, and the addendum's own computed-value definitions; then the reverse sweep over all 19 catalog keys and every consumed schema column.

### 4.1 Direction A — every §5 placeholder → its source (verdicts)

| placeholder (distinct, both templates)                                        | source (exact spelling)                                        | verdict                                                                  |
| ----------------------------------------------------------------------------- | -------------------------------------------------------------- | ------------------------------------------------------------------------ |
| `{{section_<key>}}` ×21                                                       | `contract_sections.body`                                       | ✓ column                                                                 |
| `{{section_<key>_title}}` ×21                                                 | `contract_sections.title` + computed ordinal                   | ✓ (ordinal rule fixed by Item 1)                                         |
| `{{additional_sections}}`                                                     | generated (non-library live rows)                              | ✓ defined §2e                                                            |
| `{{payment_schedule}}`                                                        | generated                                                      | ✓ defined §2c (pinned by Item 2)                                         |
| `{{project_scope}}`                                                           | catalog `project_scope` (stored)                               | ✓ identical                                                              |
| `{{deliverables}}`                                                            | catalog `deliverables` (stored)                                | ✓ identical                                                              |
| `{{work_start}}`                                                              | catalog `work_start`; frozen `jobs.work_start`                 | ✓ (print format unpinned — fix P3)                                       |
| `{{legal_jurisdiction}}`                                                      | catalog `legal_jurisdiction`; `jobs.legal_jurisdiction`        | ✓ identical                                                              |
| `{{subtotal}}`                                                                | catalog `subtotal` ← `jobs.total_cents`                        | ✓                                                                        |
| `{{discount}}`                                                                | catalog `discount` ← `jobs.discount_cents`                     | ✓                                                                        |
| `{{total_due}}`                                                               | catalog `total_due` ← computed                                 | ✓                                                                        |
| `{{project_title}}`                                                           | catalog `project_title` ← `jobs.title`                         | ✓                                                                        |
| `{{client_name}}` `{{client_business}}` `{{client_title}}` `{{client_phone}}` | catalog identity keys                                          | ✓ identical ×4                                                           |
| `{{client_email}}`                                                            | catalog `client_email` ← `clients.email` (projection — NO row) | ✓ (generator must read `clients.email`, note P6)                         |
| `{{client_address_line1}}` `_city}}` `_state}}` `_postal}}` `_country}}`      | catalog identity keys                                          | ✓ identical ×5 (seed mapping note P2)                                    |
| `{{client_identity_line}}` `{{client_address}}`                               | computed, defined §2e                                          | ✓                                                                        |
| `{{contractor_legal_name}}`                                                   | catalog `contractor_legal_name` ← `jobs.contractor_legal_name` | ✓                                                                        |
| `{{contract_number}}`                                                         | computed `KON-` + `jobs.id` stem                               | ✓ (§6.5 answered)                                                        |
| `{{effective_date}}` `{{contractor_signed_date}}`                             | `signatures(party='contractor').signed_date`                   | ✓ column (semantics under signs-last = §2f round work, out of this item) |
| `{{client_signed_name}}`                                                      | `signatures(party='client').legal_name`                        | ✓                                                                        |
| `{{client_signed_date}}`                                                      | `signatures(party='client').signed_date`                       | ✓                                                                        |
| *(image)* `contractor-signature`                                              | env `SIGNATURE_IMAGE_URL`                                      | ✓ (audit-copy note P5)                                                   |
| `{{invoice_number}}`                                                          | computed `INV-<stem>-<payment_requests.position>`              | ✓ (divergence note P1)                                                   |
| `{{invoice_date}}`                                                            | computed generation date                                       | ✓ (timezone pin P4)                                                      |
| `{{payment_amount}}`                                                          | `payment_requests.amount_cents`                                | ✓                                                                        |
| `{{payment_milestone}}`                                                       | `payment_requests.milestone` + fallback                        | ✓ (fallback updated by Item 2)                                           |
| `{{payment_due_date}}` `{{payment_trigger}}`                                  | computed from `kind`/`trigger_type`/`due_date`                 | ✓                                                                        |
| `{{payment_position}}`                                                        | computed ordinal, non-void fire order                          | ✓ (divergence note P1)                                                   |
| `{{payment_count}}`                                                           | `schedule_summary.row_count` (non-void)                        | ✓ consistent with §2c filter                                             |
| `{{amount_paid_to_date}}`                                                     | `schedule_summary.paid_cents`                                  | ✓                                                                        |
| `{{balance_outstanding}}` `{{balance_after_payment}}`                         | computed, defined §3                                           | ✓                                                                        |
| `{{pay_url}}`                                                                 | computed from `payment_requests.id`                            | ✓                                                                        |

**Verdict: zero spelling mismatches.** Every §5 placeholder resolves to an identically-spelled catalog `field_key`, a real schema column, or a §-defined computed value. The §4 bodies' inner tokens byte-match §2b's table exactly (8 distinct: `project_scope`, `deliverables`, `work_start` ×2 sections, `subtotal`, `discount`, `total_due`, `client_email`, `legal_jurisdiction`) — no extra, no missing, all catalog-identical.

### 4.2 Direction B — every catalog key + every consumed column → a placeholder or a doesn't-print note

All **19 catalog keys** appear in §5's contract table (the 5 identity + 5 address + email as projection; `contractor_legal_name`; `project_title`; `project_scope`; `deliverables`; `work_start`; `legal_jurisdiction`; 3 money). ✓ complete.

Schema columns, by table (print target or explicit non-print):
- `clients`: `name`/`business`/`title`/`email`/`phone`/`address` → identity seeds → placeholders ✓. `id`, `auth_user_id`, `stripe_customer_id`, timestamps — **don't print** (platform/ledger plumbing).
- `jobs`: `id` → both number stems ✓ · `title` ✓ · `total_cents`/`discount_cents` ✓ · `work_start` ✓ · `legal_jurisdiction` ✓ · `contractor_legal_name` ✓ · `status`, timestamps — don't print · **`work_end` — orphan by decision (§6.2, Sean option (a)): never written, never printed** ✓ explicit.
- `contract_fields`: `value` → the stored/identity placeholders ✓; flag columns don't print.
- `contract_sections`: `title`/`body`/`position` ✓ (titles, bodies, ordinals); `is_edited`/`updated_by`/`pending_review_by` don't print.
- `signatures`: `legal_name`(client) ✓ · `signed_date`(both) ✓ · `legal_name`(contractor) — **doesn't print directly** (the printed name is `{{contractor_legal_name}}`; the signatures row is the audit copy) — note P5 · `signature_image_url` — note P5 · `ip`/`user_agent`/`document_id` — audit only, don't print.
- `payment_requests`: `id` → `{{pay_url}}` ✓ · `position` → `{{invoice_number}}` ✓ · `amount_cents`/`kind`/`milestone`/`trigger_type`/`due_date`/`status` → schedule + per-payment placeholders ✓ · `paid_at` → the invoice variant's `paid <date>` phrase ✓ (consumed by Item 2's pin) · `requested_at` — doesn't print (`{{invoice_date}}` is the generation moment, which coincides; keep the doc-meta value, don't dual-source) · `stripe_*`/`receipt_url`/`last_reminded_at` — don't print (receipts are Stripe's own emails, Slice 3).
- `documents` / `events` / `email_log`: metadata/history — don't print. (Note: legacy `{{docs.invoice.id}}` printed the doc id; v8's `{{invoice_number}}` deliberately derives from job stem + position instead — already listed in §3's replacement table.)

### 4.3 Pin-level findings (no spelling defects; each with its exact fix)

- **P1 — `{{payment_position}}` ordinal vs `{{invoice_number}}` raw `position` can differ.** `INV-<stem>-<position>` uses the raw column (stable, unique per job) while `{{payment_position}}` is the non-void fire-order ordinal — a deposit authored after two milestones has `position`=3 but ordinal 1: invoice `INV-x-3` saying "Payment 1 of 3". Deliberate (number stability beats prettiness — §6.5 pinned `position` as the suffix), but a builder WILL "fix" it unless told. **Fix (§3, after the doc-meta table):** add — "`{{invoice_number}}`'s suffix is the raw `position` (stable forever); `{{payment_position}}` is the fire-order ordinal among non-void rows. They can legitimately differ (a deposit authored last is `INV-…-3` yet `Payment 1 of 3`) — do not 'reconcile' them."
- **P2 — `client_address_postal` ← `clients.address.postal_code`.** The catalog key and the jsonb key are deliberately different spellings; the seeder maps them. **Fix (§2e, address row note + Phase 1.0 `contract-fields.ts`):** one sentence — "seed mapping: `address.line1→client_address_line1`, `city→_city`, `state→_state`, **`postal_code→client_address_postal`**, `country→_country` — the jsonb key and the field_key differ on postal by design; never 'align' them."
- **P3 — `{{work_start}}` print format unpinned.** The field is date-typed text pre-freeze, `jobs.work_start date` post-freeze; §2b/§3 never say what prints. **Fix (§2b, `work_start` row):** append "prints `format_date(jobs.work_start)` (`%B %d, %Y`) on both templates; the negotiation-time text value is input only" (both templates render post-activation, so the frozen column always exists).
- **P4 — `{{invoice_date}}` needs a timezone pin.** "Generation date" stamped from UTC prints tomorrow's date for an evening generation in the US. **Fix (§3 doc-meta row):** "generation date **in America/New_York**, `format_date`" — and the same pin governs every timestamptz→date formatting (`paid_at`, `signed_date`). Flagged as a pin, not silently patched — see needs-verify.
- **P5 — `signatures.signature_image_url` vs env.** The generator reads `SIGNATURE_IMAGE_URL` (env); the column is the audit copy. **Fix (§2d, one sentence):** "At contractor-sign time the `signatures` row stores `signature_image_url` = the env value used (audit); the generator always reads the env var."
- **P6 — projection resolution note.** §5's generator note (§1's "builds its replacement map from the full key list") should name the three no-row projections explicitly so the map builder can't look for `contract_fields` rows that don't exist. **Fix (§5, after the contract table):** "Projection keys have NO `contract_fields` row — the map builder reads `project_title`←`jobs.title`, money←`jobs`, `client_email`←`clients.email` directly."

---

## ITEM 5 — the 21 §4 bodies vs `contract.pdf` (+ invoice spec vs `invoice.pdf`)

### 5.1 Verbatim-confirmed (modulo the listed/blanket items below)

`expenses` (5) · `revisions` (7) · `ownership` (8) · `authorship_showcase` (9, incl. the preserved "hyperlinked the personal digital footprint" phrasing) · `confidentiality` (11) · `non_solicitation` (12) · `representations` (13) · `termination` (14) · `limitation_of_liability` (15, "sold 'as is'" preserved) · `indemnity` (16) · `notices` (19) · `severability` (20) · `entire_agreement` (21). Structural fidelity holds everywhere: the only (i)/(ii) detail lines in the legacy (1.3's payment list) are deliberately the `{{payment_schedule}}` block; the three article preambles fold exactly as §4's header says (1→`scope`, 2→`ownership`, 9→`independent_contractor`); no legacy sentence is dropped without a note except the items below.

### 5.2 Already-listed deviations (confirmed accurate as listed)

scope/deliverables restructure + `project_scope_summary`/`_full` merge + attachment-line retirement · `term`'s work_end→final-milestone rewrite · `payment`'s inline (i)/(ii)/(iii)→document-level schedule · `payment_system`'s retired login mechanics + per-milestone invoicing rewrite · the renamed "section 1.3" cross-reference · `governing_law`'s Commonwealth-qualifier move into the field value · `exclusivity`'s generalized example paragraph (understated — see U5) · the 7-day/$150 literals (now Item 6's extraction).

### 5.3 UNLISTED deviations found — each with its repair

- **U1 — `scope`:** the library adds the connective "The agreed scope of work is:" (not legacy text) and repairs the legacy's typo `(the "DELIVERABLES):` → `(the "DELIVERABLES").` (legacy never closes the quote; trailing colon became a period since the sub-clauses no longer follow inline). Both correct — but silent. **Repair:** add to body-1's italic note: *"The closing sentence 'The agreed scope of work is:' is new connective text (the scope now prints inline rather than under 1.1), and the legacy's unclosed quote/colon on ("DELIVERABLES): is repaired to ("DELIVERABLES")."*
- **U2 — `deliverables`:** the sentence **"All work described in the Scope of Work section of this Agreement is included in the Deliverables."** is NEW legal text (nothing like it in the legacy) — it adds substance (binds the scope into the Deliverables definition), contradicting §4's "No legal substance is added or removed." Likely deliberate (it replaces the retired "detailed scope attached" mechanism by tying the now-inline scope to the Deliverables), but it is a legal-text change → **Sean batch S5**. **Repair once confirmed:** list it in body-2's note as deliberate.
- **U3 — grammar modernizations (blanket):** "All work to be completed"→"All work **is** to be completed" · "The Freelancer to fulfill"→"**is** to fulfill" · "The Company to compensate"→"**is** to compensate" · "discount **rate** of"→"discount of" · 9's "this agreement"→"this Agreement" · 9.1's "laws … govern**s**"→"govern" (subject-verb repair) · 1.2's "deliverable usage"→"Deliverable usage". All meaning-neutral. **Repair:** one blanket sentence in §4's header note: *"'Lightly modernized' concretely means: inserted copulas ('is to'), defined-term capitalization, 'discount rate'→'discount', and the 9.1 subject-verb repair ('governs'→'govern') — nothing else."*
- **U4 — `payment_system` third change unlisted:** the italic note names two v8 changes but the body also (a) changes the portal URL `payments.august.style` → `contract.august.style`, (b) adds the new mechanics sentences ("Each payment request is emailed … presents an itemized list…"), (c) relabels "Payments Site / Last Name / Project Keyword" → "Payments Portal / Sign in as". **Repair:** extend the note: *"…and three surface changes: the portal URL is the v8 domain, the login labels became 'Payments Portal / Sign in as', and the per-request email mechanics sentences replace the sign-then-advance flow."*
- **U5 — `exclusivity` note understates:** paragraph 2's "standard **Product Catalog** updates" → "standard **content updates the Company was trained to perform**" is a generalization of an *operative* sentence, and paragraph 3 also changes "the online store"→"an online store" — the note claims "Operative sentences are verbatim. Only the illustrative paragraph is generalized." **Repair:** reword the note: *"Paragraphs two and three are generalized (the legacy's 'Product Catalog', 'the online store', 'Product JSON schema', podcasts/blog references were one engagement's specifics); all other sentences verbatim."*
- **U6 — the static frame is nowhere reviewable.** The legacy preamble (¶1 with its operative "legally binding exchange…" language + ¶2 "Roles and expectations…"), the closing line, the two signature blocks, the footer, and page 8's `{{project_scope_full}}` attachment page are template-frame content — §7 names the frame's *tokens* but not its *text*, so the frame's legal prose currently lives only in the legacy PDF. Text living only in a Doc can never be gap-reviewed (the addendum's own principle). **Repair: adopt §5.5 below as a new §2e-bis.**
- **U7 — invoice static text:** the legacy Terms copy is two-payment-shaped ("your first payment… your final payment"), the pay-at URL is the old domain, and the contact line uses `sean@august.style` — superseded by §6.4's `sean@contract.august.style`. **Repair: adopt the invoice half of §5.5.**

### 5.4 Invoice spec vs `invoice.pdf` — structural verdict

Every legacy slot is covered or explicitly retired: `#` number ✓ · Date ✓ · Project ✓ · Starting ✓ · **Ending — dropped, listed** ✓ · Payment X of N ✓ · Amount Due ✓ (one token fills header + totals) · identity blocks ✓ (per-line address fields, blanks acceptable) · Item/Term/Amount table → the §2c status-variant block ✓ · Subtotal/Discount/Total ✓ · Amount Paid → a real ledger sum ✓ · Amount Due (bottom) → the disambiguated balance pair ✓ · pay-at ✓ (`{{pay_url}}`). Gaps are the static-text items in U7 only.

### 5.5 Paste-ready — proposed new §2e-bis "The static frame, verbatim" (repairs U6 + U7)

**WHERE: `v8_3_1_ADDENDUM_TEMPLATES.md`, new subsection after §2e** (and §7's skeleton bullet then points here for the frame's exact text):

> ### 2e-bis. The static frame — exact text (reviewable here, inserted programmatically per §7)
>
> **Contract frame** (legacy preamble adapted: dotted tokens → v8 composed tokens; contractor identity static per the catalog; contact email per §6.4):
>
> ```text
> INDEPENDENT CONTRACTOR AGREEMENT
>
> This independent contractor freelance project agreement ("AGREEMENT" or "kon"), dated {{effective_date}} (the "EFFECTIVE DATE") is made between {{client_identity_line}}, {{client_address}} (the "COMPANY") and {{contractor_legal_name}}, Digital Business Consultant, Massachusetts, US (the "FREELANCER"), to delineate the exclusive terms and conditions encompassing and circumscribing a legally binding exchange of monetary compensation for hired professional digital web services.
>
> Roles and expectations define the mutual obligations establishing the Company's specifications, project scope, and requirements for the Freelancer to expedite service-developed deliverables.
>
> The parties agree as follows:
>
> [ the 21 {{section_<key>_title}} / {{section_<key>}} pairs, §4 order ]
> [ {{payment_schedule}} — inside the Payment area ]
> [ {{additional_sections}} ]
>
> The undersigned agree to and accept the terms of this Agreement as of the dates below.
>
> FREELANCER
> Full Name: {{contractor_legal_name}}
> Title: Digital Business Consultant
> Company: {{contractor_legal_name}}
> Address: Massachusetts, US
> Email: sean@contract.august.style
> Email: sean@august.style
>         SIGNED   [inline image: contractor-signature]
>         DATED    {{contractor_signed_date}}
>
> COMPANY
> Full Name: {{client_name}}
> Title: {{client_title}}
> Company: {{client_business}}
> Address: {{client_address}}
> Email: {{client_email}}
> Phone: {{client_phone}}
>         SIGNED   {{client_signed_name}}
>         DATED    {{client_signed_date}}
>
> [footer: Independent Contractor Freelance Agreement · page number]
> ```
>
> Frame notes: the preamble keeps the legacy's `"AGREEMENT" or "kon"` nickname (it is the KON- document-number echo — Sean may cut it); the preamble/signature blocks use the composed `{{client_identity_line}}`/`{{client_address}}` per §2e's elision rule; the legacy's page-8 `{{project_scope_full}}` attachment page is retired (the merged `project_scope` prints inline in `scope`); `{{effective_date}}`'s semantics under signs-last are §2f's round work — this frame is agnostic to that outcome.
>
> **Invoice frame** (static text only — the placeholder slots are §3's):
>
> ```text
> INVOICE
> # {{invoice_number}}
>
> Date      {{invoice_date}}
> Project   {{project_title}}
> Starting  {{work_start}}
> Payment   {{payment_position}} of {{payment_count}} payments
>
> Amount Due  {{payment_amount}}
>
> {{contractor_legal_name}}            Billing                        Client
> Digital Business Consultant          {{client_business}}            {{client_name}}
> Massachusetts, US                    {{client_address_line1}}       {{client_title}}
>               {{client_address_city}}, {{client_address_state}} {{client_address_postal}}
> sean@august.style                         {{client_phone}}               {{client_email}}
>
> [itemization slot: {{payment_schedule}} — status variant]
>
> Terms
> Please submit each payment as its milestone is reached — you will receive an email with an invoice and a payment link each time.
> Late payments are subject to fees stipulated in the service agreement.
>
> Subtotal                       {{subtotal}}
> Discount                       {{discount}}
> Total                          {{total_due}}
> Amount Paid                    {{amount_paid_to_date}}
> Balance outstanding            {{balance_outstanding}}
> Remaining after this payment   {{balance_after_payment}}
>
> Pay at {{pay_url}}
> Payments are processed on the next page of our payments portal by Stripe. They can be made via Credit, debit, ACH, PayPal, and other popular services.
>
> If you have any questions regarding this invoice, please contact {{contractor_legal_name}} at sean@contract.august.style
>
> Thank you for your business.
> ```
>
> Invoice frame notes: the legacy's "Ending" row is retired with `work_end` (§3's mapping table); the Terms copy is the schedule-neutral rewrite of the legacy's two-payment wording ("Late payments…" kept verbatim); the contact line's address changes to `sean@contract.august.style` per §6.4 and the name becomes `{{contractor_legal_name}}`; the Stripe methods blurb is kept — verify its wording against the Slice-3 Elements method set before go-live.

---

## ITEM 6 — the terms-variable extraction pass (Sean's reframe: every negotiable term = a starter default)

Full walk of `contract.pdf`, every clause. Extraction principle applied (and worth stating in the addendum): a term earns a **field** only when its value is (a) mechanically consumed by the platform (late-fee/reminder math), or (b) a number a party plausibly tweaks without wanting to rewrite legal prose. Everything qualitative stays negotiable **through section-body editing** — sections are first-class CRUD, so prose terms are already negotiable without fields.

### 6.1 The extraction table

| #   | field_key                                 | legacy starter (verbatim)                                | type            | feeds bodies (occurrences)      | anchor date               |
| --- | ----------------------------------------- | -------------------------------------------------------- | --------------- | ------------------------------- | ------------------------- |
| T1  | `net_payment_days`                        | "seven (7) days" ["{{price2.pay_days}} days"]            | number          | `payment_system` ×3             | `requested_at` (exists)   |
| T2  | `late_fee`                                | "$150.00" ["{{price2.late_fee}}"]                        | money           | `payment_system` ×1             | `requested_at` (exists)   |
| T3  | `revision_day_rate`                       | "$435/day"                                               | money           | `revisions` ×1                  | —                         |
| T4  | `revision_hourly_rate`                    | "$88/hour"                                               | money           | `revisions` ×1                  | —                         |
| T5  | `revision_hours_threshold`                | "three (3)" hours                                        | number          | `revisions` ×2                  | —                         |
| T6  | `exclusivity_months`                      | "three (3) months"                                       | number          | `exclusivity` ×3                | handoff (T9)              |
| T7  | `termination_notice_days`                 | "seven (7) days written notice"                          | number          | `termination` ×1                | — (notice is out-of-band) |
| T8  | `adjustment_window_days`                  | **NOT IN LEGACY** — Sean's starter needed (recommend 14) | number          | `revisions` (new clause — Sean) | handoff (T9)              |
| T9  | *(anchor, not a field)* `jobs.handoff_at` | —                                                        | timestamptz col | —                               | IS the anchor             |

Home for T1–T8: **new catalog `contract_fields` rows** — class `stored`, edit `either-party`, req `yes`, **seeded WITH their starter value** (a new catalog concept: a `default` column — see 6.4). NOT jobs columns: post-signing the rows are already immutable (`signing`+ hard-rejects writes), so the frozen contract term IS the row — no freeze-time copy needed (unlike `work_start`, which needed a typed date column for cron arithmetic). Slice-3 consumers (late-fee/reminder math) parse the frozen row values; numeric validation happens at `update-fields` (catalog-typed input → 400 `invalid_input`) and is re-asserted at activation.

### 6.2 Per-item notes

- **T1/T2** — the §6.1 flag stands and sharpens: with `requested_at` as the anchor and `net_payment_days`/`late_fee` as data, Slice 3 CAN compute lateness mechanically (reminder escalation, a late-fee line on a future invoice); whether it ever *charges* the fee automatically is a Slice-3 design input. The late-fee repeat interval is deliberately the SAME variable as the net window (the legacy tied both to `{{price2.pay_days}}`); a party wanting them to differ edits the prose — one variable, two uses, zero extra fields.
- **T3/T4/T5** — the "twenty-four (24) hour period" stays template-static: it is the *definition* of a working day, not a bargaining term (named reason). The threshold appears twice, both occurrences tokenized.
- **T6** — exclusivity's legal anchor is conjunctive ("the day the final Payment is made … the Deliverables are live online, and everything … is complete") — a human-affirmed moment, NOT derivable as `MAX(paid_at)` without shrinking the legal definition. Hence T9.
- **T7** — no anchor tracking: notice is given out-of-band; the platform prints the term, it doesn't police it.
- **T8** — **the post-handoff free-adjustment window has no legacy clause at all** (verified: no such term anywhere in `contract.pdf`). It is on Sean's wanted list (IMPLEMENT § terms-variable layer), so it needs THREE Sean inputs: the starter value (recommend **fourteen (14) days**), the clause text (draft below — a legal-text ADDITION, his call), and confirmation it lands in `revisions` (the natural home). Draft clause, appended as a final `revisions` paragraph: *"For a period of {{adjustment_window_days}} days following final handoff of the Deliverables, the Freelancer will make small adjustments and corrections to the delivered work at no additional charge. Work that expands the project scope, and any request after this window closes, is charged at the revision rates above."*
- **T9 — the anchor home** — proposal: `jobs.handoff_at timestamptz` (nullable), stamped when handoff is affirmed (default: the same Slice-3 transition that sets `complete`; an explicit admin action can front-run it if handoff precedes final payment). It serves BOTH clocks (T6 exclusivity, T8 adjustment window). **Schema-accommodation conflict, surfaced**: the Slice-1 migration is pinned "no table shape changes" — so this column rides the **Slice-2 migration** that REVERSE_GAPS #2 already anticipates (section soft-delete columns), keeping the Slice-1 pin intact. Routed as a REVERSE_GAPS-style entry for the orchestrator, not assumed.
- **Stays template-static / prose-negotiable, with named reasons**: the 24-hour window (definition, T5 note) · expense-handling mode (qualitative — edit the `expenses` body) · non-solicitation duration ("until final payment" — event-anchored, not numeric) · the liability cap (a formula — "total sum paid" — not a number) · confidentiality survival (unbounded by design) · portal URL + Stripe blurb (platform facts, not terms) · contractor static identity (admin fact).

### 6.3 Paste-ready — §4 body deltas (exact sentence rewrites; only the shown sentences change)

**`payment_system` (body 6), paragraphs 4–5 — replace with:**

> ```text
> In addition to the outlined Payments in this Agreement, the Company agrees to pay the Freelancer within {{net_payment_days}} days of receiving access to download each invoice.
>
> Work is slated to begin {{work_start}} and will continue regardless of unexpected delay in payment. After those {{net_payment_days}} days, the Company will incur a late fee of {{late_fee}}. This late fee repeats for every {{net_payment_days}} days without payment.
> ```

…and DELETE the "⚠️ Two literals in this body are Sean's to set…" paragraph (superseded by the extraction; §6.1 already marks the answer).

**`revisions` (body 7), paragraph 2 — replace with:**

> ```text
> This work will be charged at the Freelancer's standard rates. Rates for revisions are charged at a day rate of {{revision_day_rate}}/day. Smaller revisional work may qualify for payment at an hourly rate of {{revision_hourly_rate}}/hour only if the work required is estimated to take {{revision_hours_threshold}} or fewer consecutive hours in any twenty-four (24) hour period. More consequential work that takes over {{revision_hours_threshold}} hours a session is charged at the day rate.
> ```

…and the italic note becomes: *(Rates and the hourly threshold are negotiable terms variables with the legacy values as starters — v8.3.1 extraction; the twenty-four (24) hour window is template-static: it defines a working day, it is not a bargaining term.)* Plus T8's new final paragraph if Sean adopts it.

**`exclusivity` (body 10)** — three substitutions: "lasts for **{{exclusivity_months}}** months" (¶1) · "does not need any maintenance for **{{exclusivity_months}}** months" and "After the **{{exclusivity_months}}** month period" (¶4). Italic note gains: *(The period is a terms variable, starter three (3) months.)*

**`termination` (body 14)** — "as long as they provide **{{termination_notice_days}}** days written notice." Italic note (new): *(The notice period is a terms variable, starter seven (7) days.)*

**Rendering rule (add to §2b's tail):** the generator formats per catalog type — `money` → `format_currency` · `number` day/month/hour counts → the legal spell-out helper `format_count_legal(n)` = `"seven (7)"` (English words for 0–31, else plain digits — flag if ever exceeded). So `{{net_payment_days}}` prints `seven (7)`, making the rendered sentences byte-identical to the legacy when defaults are untouched.

### 6.4 Paste-ready — catalog-file addition (⚠️ ORCHESTRATOR-SURFACED: `packet/contract-fields.catalog.md` is a live CD packet file — this edit must be applied by the orchestrator under the packet drift rules, never assumed)

**WHERE: `packet/contract-fields.catalog.md`, new section before "Sean's calls":**

> ## Terms — negotiable starter defaults (v8.3.1 extraction; seeded WITH values)
>
> | order | field_key | label | type | class | edit | req | default |
> |---|---|---|---|---|---|---|---|
> | 230 | `net_payment_days` | Net payment window (days) | number | stored | either-party | yes | `7` |
> | 240 | `late_fee` | Late fee, per repeat window | money | stored | either-party | yes | `15000` |
> | 250 | `revision_day_rate` | Revision day rate | money | stored | either-party | yes | `43500` |
> | 260 | `revision_hourly_rate` | Revision hourly rate | money | stored | either-party | yes | `8800` |
> | 270 | `revision_hours_threshold` | Hourly-rate threshold (hours) | number | stored | either-party | yes | `3` |
> | 280 | `exclusivity_months` | Exclusivity maintenance period (months) | number | stored | either-party | yes | `3` |
> | 290 | `termination_notice_days` | Termination notice (days) | number | stored | either-party | yes | `7` |
>
> *(Order 300 `adjustment_window_days` joins this table when Sean sets its starter — it has no legacy value.)*
>
> **`default` is a new catalog column, used only by this group** — terms rows seed with `value = default` at job creation (every other stored field still seeds empty). **`number` is a new type** (integer count, stored as its decimal string); `money` here is a **stored input for the first time** (integer cents as a string — the projections stay read-only). The form renders `money` as a currency input writing cents and `number` as an integer input; `update-fields` validates by type (non-numeric → 400 `invalid_input`). Net: **26 fields** (was 19), 27 with `adjustment_window_days`.

Ripples the orchestrator also owns: `packet/data-flow.md` (the contract_fields seeding sentence + the typed-validation note) and `packet/data.js` (mock terms rows) — CD may already be building; packet edits follow the drift rules.

### 6.5 Paste-ready — §2b / §5 / §6 deltas

**§2b table — 7 new rows (table grows 8 → 15 inner placeholders):**

> | `{{net_payment_days}}` | `payment_system` (×3) | catalog `net_payment_days` (terms, default 7) — prints spelled: "seven (7)" |
> | `{{late_fee}}` | `payment_system` | catalog `late_fee` (terms, cents, default 15000) — prints `format_currency` |
> | `{{revision_day_rate}}` | `revisions` | catalog `revision_day_rate` (terms, default 43500) |
> | `{{revision_hourly_rate}}` | `revisions` | catalog `revision_hourly_rate` (terms, default 8800) |
> | `{{revision_hours_threshold}}` | `revisions` (×2) | catalog `revision_hours_threshold` (terms, default 3) — spelled |
> | `{{exclusivity_months}}` | `exclusivity` (×3) | catalog `exclusivity_months` (terms, default 3) — spelled |
> | `{{termination_notice_days}}` | `termination` | catalog `termination_notice_days` (terms, default 7) — spelled |

**§5 contract table — the same 7 placeholders added as `catalog` rows** (notes: "terms variable, seeded default"). §2g's `REQUIRED_TOKENS`/`ALLOWED_BODY_TOKENS` absorb them automatically (derived from bodies/catalog — the design's payoff).

**§6.1 — replace the tail:** "✅ CLOSED by the v8.3.1 terms extraction: `net_payment_days` + `late_fee` are catalog terms fields (defaults 7 / $150.00), tokenized in `payment_system`. The 'a prose late fee is never charged' flag graduates: the values are now data with `requested_at` as the anchor — whether Slice 3 charges automatically vs. prints-and-reminds is a Slice-3 design input."

**§6.3 — replace the tail:** "✅ CLOSED by the extraction: `revision_day_rate` / `revision_hourly_rate` / `revision_hours_threshold` are terms fields with the legacy starters."

**§3's legacy-mapping table, last row:** `{{price2.pay_days}}` / `{{price2.late_fee}}` | `{{net_payment_days}}` / `{{late_fee}}` | terms variables with legacy starters (v8.3.1 extraction).

**Masthead ROUND WORK #6:** mark folded when the above lands.

---

## ITEM 7 — stored-form contingency (markdown subset vs structured blocks) — ✅ CLOSED, CD's weigh-in withdrawn (see the dispositions at the top of this file)

Whatever CD picks, **nothing in Items 1–6 moves**: placeholder names, the §5 mapping, the numbering resolution, the schedule block, and the terms extraction are all storage-form-agnostic (the schedule and additional-sections blocks are generated at render, and inner-token replacement happens against whatever text the Slice-2 translation emits). The fold is mechanical, four touchpoints:

- **Markdown subset**: `contract_sections.body` stays ONE string — the §4 bodies are ALREADY valid subset text (plain paragraphs, `-` list lines); §2g's validation regexes run on the raw string unchanged, with ONE added rule: *no formatting markers may split a token* (`{{project_**scope**}}` must fail syntax — the token regex already enforces this since `*` breaks `^[a-z0-9_]+$`). Slice 2's REVERSE_GAPS #4 pass owns the markdown→Docs `updateTextStyle`/`createParagraphBullets` translation. §6.10's "plain text" posture line updates to name the subset.
- **Structured blocks**: `body` becomes a JSON block array (paragraph/list items) — the §4 bodies need a one-time mechanical conversion (each blank-line-separated paragraph → a block); §2g validation runs over the concatenation of the blocks' text content (tokens cannot span blocks — add that rule); the seeder/library store block arrays; the Docs translation walks blocks instead of parsing markdown. `data-flow.md`'s `body` shape line changes (packet edit — orchestrator).
- **Either way** the generator's §1 request ordering, `REQUIRED_TOKENS` derivation (regex the concatenated text), and every §5 claim are untouched.
- **WHERE this lands**: §6.10 rewrites to the pinned answer + this touchpoint list; ROUND WORK #7 closes with it.

---

## Decisions surfaced — Sean batch (recommendation FIRST in each)

- **S1 — Flat vs nested clause numbering** (Item 1 card). **Recommend flat 1–N, render-order ordinals, appendix continues the sequence.** Nested (legacy-look `1.1`…) is buildable at a named, permanent complexity cost; one generated block loses heading typography.
- **S2 — The payment-schedule line format** (Item 2) — your example realized: `Payment 1 of 3 — Booking payment — $2,500.00, due on signing · $2,500.00 remaining.` **Recommend confirming as pinned** (contract + invoice variants shown in §2c above); this prints in every signed contract, so it's yours to veto.
- **S3 — Free-adjustment window**: no such clause exists in the legacy contract, so it needs your starter value and clause approval. **Recommend: adopt `adjustment_window_days`, starter fourteen (14) days, drafted clause appended to `revisions`** (draft in Item 6.2/T8). Also fine to drop it — then T8 and order-300 simply never land.
- **S4 — The terms field set** (Item 6, T1–T7): **recommend adopting all seven** with the legacy starters verbatim. If any feels like over-structuring (e.g. `termination_notice_days`), it reverts to prose — negotiable by editing the section body instead.
- **S5 — The deliverables addition**: "All work described in the Scope of Work section of this Agreement is included in the Deliverables." is NEW legal text (not legacy). **Recommend KEEP** (it replaces the retired scope-attachment mechanism by binding scope into the Deliverables definition) and list it as a deliberate deviation — but it's a legal-substance addition, so it's your call.
- **S6 — The static-frame text blocks** (Item 5.5): contract preamble/signature frame + invoice Terms/contact rewrite, including the email change to `sean@contract.august.style` and keeping the preamble's `"or kon"` nickname. **Recommend adopt as drafted**; flag anything you want reworded (the Terms copy and the adjustment of the closing labels are the only non-legacy sentences).

## Surfaced to the ORCHESTRATOR (not Sean)

- **O1 — three new 422 codes** (`token_syntax` / `unknown_token` / `required_token_missing`) for the canonical error table (Item 3 — the table owns codes; proposal only).
- **O2 — the catalog-file edit** (Item 6.4): live CD packet file — apply under packet drift rules; ripples to `data-flow.md` + `data.js`.
- **O3 — `jobs.handoff_at`**: schema column, conflicts with the Slice-1 migration's "no table shape changes" pin — recommend bundling into the Slice-2 migration REVERSE_GAPS #2 already anticipates; route as a reverse-gap entry.
- **O4 — the P1–P6 pin sentences** (Item 4.3) and the U1–U7 deviation-note repairs (Item 5.3) — small addendum edits, all paste-ready above.

## Needs-verify list

- **NV1 — timezone pin**: America/New_York proposed for every timestamptz→date print (`invoice_date`, `paid_at`, `signed_date`) — confirm with Sean/orchestrator, then pin in §3 (Item 4.3/P4).
- **NV2 — the TS date port**: prove the split-the-string formatting avoids the UTC-midnight previous-day trap (unit test in Slice 2's generator; the legacy Python helper was immune).
- **NV3 — `replaceAllText` across styled runs**: a token whose characters span bold/plain style runs within one paragraph is believed to still match (Google matches paragraph text, not runs) — §7's "keep each token on one line, paste plain" already minimizes exposure; prove at Slice 2's first render.
- **NV4 — U+2212 minus** in the discount trailer renders in the chosen Doc font (trivial; check at Sean's visual QA — ASCII hyphen is the sanctioned fallback).
- **NV5 — `format_count_legal` bound**: words for 0–31 cover days/months/hours realistically; a value >31 prints digits-only — acceptable, but flag in code.
- **NV6 — invoice Stripe-methods blurb** wording vs the actual Slice-3 Elements method set, before go-live (Item 5.5 note).
