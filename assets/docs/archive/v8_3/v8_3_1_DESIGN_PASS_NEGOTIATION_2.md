# v8.3.1 — Functionality Design Pass 2: Negotiation UX, Nested Sections & Agreement Flow (Sean's 2026-07-28 directives)

**Lockstep-with-round note.** This pass rides the v8.3.1 mid-build planning round: it AMENDS the assembled `v8_3_1_IMPLEMENT.md` (pinned skeleton + spliced Phases 1.0–1.6), `v8_3_1_ADDENDUM_TEMPLATES.md`, and the CD packet — it does not replace them. The reconcile pass folds this document per its §8 ripple map alongside `v8_3_1_ASSEMBLY_LEDGER.md` (whose §I directives are this pass's charge, treated as law). Everything a directive does not touch is PRESERVED as settled: per-row review flags, the events model, the RPC transaction story, the session digest, tenant scoping/404 existence-hiding, the canonical error table (new codes are SURFACED in the tail, never invented), the 9-transition owner table (amended only where stated), the stale-agree predicate, and the `agree` CAS + post-flip re-check. Money is integer cents everywhere. First-pass ground truth: `v8_3_0_DESIGN_PASS_NEGOTIATION.md` (§ numbers cited as N-§n).

**Sean's directives folded here (ledger §I, verbatim charge):** (1) the Done-Making-Edits flow with per-change approve/edit/reject and required reasoning; (2) the admin signature-verification step; (3) nested sections as rows superseding flat-21, with drag-reorder, insert-between, computed numbering, and a programmatic PDF body; (4) two-door variable editing (values modal + inline); (5) maximalist variable extraction; (6) invoice review rigor + redesign expectation. Plus the §E answers this pass consumes: E1 (payment events join CONTENT_CHANGE — approved, subsumed here), E3 (schedule format confirmed), E4 (terms fields, expanded maximalist), E5 (**30-day** free-adjustment starter), E6 (drop "or kon"; `CONTRACT-<stem>` / `INVOICE-<stem>-<n>`).

---

## 1. Nested sections — the data model (directive §I-3)

### 1.1 The column delta (rides the Slice-1 migration, Phase 1.2 §1.2.0)

`contract_sections` gains ONE nullable column plus two constraints. The Slice-1 migration is authored-but-unpushed (no code until the gate clears), so this is an EDIT to §1.2.0's SQL, not a second migration. The skeleton's "no table shape changes except two nullable columns on jobs" line updates to name this third additive column.

```sql
-- v8.3.1 nested sections (directive I-3): 2-tier tree stored as rows.
-- parent_key NULL = top-level section (an "article"); else = the parent's section_key.
alter table contract_sections add column parent_key text;
alter table contract_sections
  add constraint contract_sections_parent_fk
  foreign key (job_id, parent_key) references contract_sections (job_id, section_key);
alter table contract_sections
  add constraint contract_sections_no_self_parent
  check (parent_key is distinct from section_key);
```

- **Why `parent_key text null` and not a depth/path column:** the tree is exactly two tiers (Sean's pin: sections → subsections; sub-points are in-body, §1.5), so one nullable self-reference is the whole structure. The composite FK `(job_id, parent_key) → (job_id, section_key)` keeps references inside the job (tenant-safe by construction) and rejects dangling parents at the DB.
- **No `on delete cascade` on the FK — deliberate.** Deletion must snapshot children into the `section_deleted` event (§1.4); a DB cascade would delete them silently past the event writer. The plain FK makes an un-snapshotted parent delete FAIL (FK violation) instead of orphaning or silently cascading — fail-loud is the correct default; `section_write_tx` deletes children explicitly first.
- **Depth-2 rule** (a CHECK cannot subquery): enforced inside `section_write_tx` — a row's `parent_key` must reference a row whose own `parent_key IS NULL`; violations raise a custom SQLSTATE mapped to the surfaced `422 invalid_parent` code (Decisions surfaced, D-1). The seeder self-check (templates §2g pattern) asserts the library obeys it.
- **Rollback** (append to §1.2.0's rollback migration): `alter table contract_sections drop constraint if exists contract_sections_parent_fk, drop constraint if exists contract_sections_no_self_parent; alter table contract_sections drop column if exists parent_key;`

### 1.2 Per-row review flags at every level — the whole point of rows over JSON

Nothing changes in the flag mechanic; it now simply applies at both tiers. A parent row (`parent_key IS NULL`) and each child row carry their OWN `updated_by` / `pending_review_by`. Editing a parent's title or preamble body flags the parent row only; editing a subsection flags that row only; approve/edit/reject (§3) operates at exactly the granularity of what changed. The viewer-relative state function (N-§1) is unchanged and per-row. `is_edited`, `moddatetime`, and the seed-settled posture (`updated_by null`, `pending_review_by null`) are unchanged.

### 1.3 Position semantics, insert-between, drag-reorder

- **Position is scoped WITHIN a tier**: sibling order = rows sharing the same `(job_id, parent_key)` (with `parent_key IS NULL` = the top tier), ordered `(position asc, section_key asc)` — the tie-break is pinned so collisions (schema allows them) stay deterministic. The library ships 10-spaced positions per tier (§2).
- **Requests carry INTENT, not raw positions** (supersedes Phase 1.2 §1.2.7's optional `position` param). `add-section` gains `parent_key?` (null/absent = top level) and `after_key?` (`null` = first among siblings; absent = append at end of the tier). `update-section` gains `parent_key?` (present = reparent) and `after_key?` (present = reposition); the raw `position` request param is RETIRED. Rationale: "click-between-to-insert" and drag-drop both know their neighbors, not integer encodings; server-side placement removes every client-side gap-math race.
- **Server placement algorithm** (inside `section_write_tx`, under the existing jobs-row lock): resolve the sibling list; `prev` = the `after_key` row's position (or `0` for first); `next` = the following sibling's position (or `prev + 20` for last). If `next − prev ≥ 2` → `position = floor((prev + next) / 2)`. Otherwise **re-space the tier**: rewrite the tier's positions to `10, 20, 30, …` in current order, then place. **Re-spacing is order-preserving, therefore NOT a content change**: no events, no flag flips, no `is_edited`, no revert — only the integer encodings changed, not the document. (The Phase 1.2 "position-only updates count as content changes" pin still binds actual REORDERS — see next bullet — the re-space is invisible by construction.)
- **Drag-reorder = `update-section` with `after_key` (± `parent_key`)** — a real order change, so it IS a content change (Phase 1.2's pin stands): `is_edited := true`, `updated_by := caller`, `pending_review_by := other`, one `section_changed` event whose payload gains additive `old_position`/`new_position` and (when reparenting) `old_parent_key`/`new_parent_key`, ninth-transition revert at `agreed`. Reparent legality: a subsection may be promoted to top level; a CHILDLESS top-level section may be demoted under a parent; a top-level section WITH children cannot be demoted (depth-2) → `422 invalid_parent`.
- **Numbering renders from the tree** (§1.6) — positions are never shown to users as numbers.

### 1.4 Delete cascading — parent deletes take their children, one event

`delete-section` on a parent deletes the parent AND all its children in the same `section_write_tx` transaction. Decision + justification: an orphaned subsection under a deleted article is structurally meaningless in a legal document, and the alternative (silently promoting children to top level) rewrites the contract's structure in a way neither party asked for — if a party wants to keep a child, they move it out first (`update-section` reparent), then delete the parent. The whole cascade is ONE `section_deleted` event (one content change, one digest line, one agree-invalidation):

```
type = 'section_deleted'
payload = { section_key, parent_key, title, position, body_snapshot,
            children: [ { section_key, position, title, body } ] }   // [] for childless rows
```

Children's pending flags vanish with their rows — exactly today's single-row-delete posture (N-§6): deletion carries no blocking flag; review rides the event + digest + the agree-invalidation (`section_deleted` stays in CONTENT_CHANGE). REVERSE_GAPS #2's soft-delete deferral to Slice 2 is unaffected.

### 1.5 Sub-points within subsections: IN-BODY, not rows — decided against the legacy PDF

Read against `OLD_BUILD_TEMPLATES/contract.pdf` (via its byte-true `.txt` twin): the legacy contract's ONLY (i)/(ii)/(iii) usage is the payment list inside clause 1.3 (`contract.txt` lines 44–54, "(i) Payment 1 … (ii) Payment 2 … (iii) Discount, if applicable") — which in v8 IS the generated payment-schedule block, not prose. No other clause in all 8 pages uses lettered/roman sub-points. Decision: **sub-points are list lines inside a subsection's `body`** (the existing `-`-prefixed line convention of the §4 library / markdown-subset posture), never rows. UX + review-granularity rationale: a third row tier would put single sentences under independent review flags (review noise — nobody negotiates "(ii)" separately from its clause), triple the tree machinery for a structure the proven contract never used, and complicate delete/reorder for near-zero benefit. The builder renders a body's list lines with computed `(i)`/`(ii)` prefixes (§5), so the legacy LOOK is preserved where a body wants it — as typography, not schema.

### 1.6 Numbering — an exact pure function of the tree

Computed at render (Doc builder AND the editing surfaces' live labels) — never typed, never stored (unchanged principle, templates §2a). Definition, over the job's LIVE rows:

```
siblings(parent) = rows where parent_key IS NOT DISTINCT FROM parent,
                   ordered by (position asc, section_key asc)

for i, top in enumerate(siblings(null), start=1):          // top tier
    number(top) = `${i}.`                                   // "1.", "2.", … "9."
    for j, sub in enumerate(siblings(top.section_key), 1):  // second tier
        number(sub) = `${i}.${j}`                           // "1.1", "1.2", …
```

Sub-point labels are render-only: within one body, its list lines take `(i) (ii) (iii) …` (lower-roman, resetting per body). Properties that make this the whole spec: deletion/insertion/reorder renumbers everything downstream automatically on the next computation; a top-level section with zero children is just a numbered clause with a body (the legacy articles 3–8 form); party-added sections number IN PLACE in the tree — the flat-render appendix model and its `22., 23., …` continuation are superseded (§5). ROUNDWORK Item 1's flat-vs-nested decision card (E2) is **SUPERSEDED by §I-3: nested, via rows + the programmatic body** — neither drafted option lands; §1.4/1.5 of ROUNDWORK are not applied.

---

## 2. The library restructure — flat 21 → the legacy tree (24 rows)

Mapping the 21 flat sections back onto `contract.pdf`'s real structure (cited from `contract.txt`): 9 articles — article 1 "SERVICES AND COMPENSATION" (line 12) with preamble prose (line 15) + subsections 1.1–1.6 (lines 18/28/35/66/82/103); article 2 "OWNERSHIP AND AUTHORSHIP" (line 116) with preamble (line 119) + 2.1–2.3 (lines 122/132/148); articles 3–8 flat with no subsections (lines 170/191/203/215/230/248); article 9 "GENERAL" (line 260) with a substantive preamble (line 263, the independent-contractor paragraph) + 9.1–9.4 (lines 268/272/276/280).

**Three NEW parent rows** carry the article headings; the existing 21 keys keep their §4-authored bodies except the two splits noted. `is_edited: false`, both flags null at seed, exactly as today.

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

**Bodies stay as authored in ADDENDUM_TEMPLATES §4** (with ROUNDWORK Item 6.3's terms-token deltas riding as already queued), EXCEPT two splits forced by a section becoming a parent — the addendum's article-preamble fold-in (§4 header) reverses now that parents exist to hold preambles:

- **`scope` SPLITS**: its first paragraph ("The Company retained the Freelancer. This Agreement ascribes … (the "DELIVERABLES").") is the legacy article-1 preamble (`contract.txt` line 15) → it becomes `services_compensation`'s body. `scope` keeps the remainder: "The agreed scope of work is:\n\n{{project_scope}}".
- **`ownership` SPLITS**: its first paragraph ("The Freelancer releases any and all ownership … when fully compensated.") is the legacy article-2 preamble (line 119) → it becomes `ownership_authorship`'s body. `ownership` keeps its remaining three paragraphs.
- **`general`'s body is `''`** (empty allowed; parents may be heading-only): the legacy article-9 preamble is substantive, so it stays a first-class reviewable row — `independent_contractor`, unsplit, now a subsection under `general` with its descriptive title kept. Deliberate deviation from the legacy's unnumbered-preamble form (it renders as 9.1 and shifts governing_law to 9.2, etc.); numbering is computed, so nothing else moves. Rationale: its own row = its own review flag + a title that says what it is.

Consequences to fold: the seeder writes **24 rows**; `gen-sections-library.mjs` (ledger C4) emits `parent_key` per row; templates §2g's `REQUIRED_TOKENS` derivation is untouched (regex over bodies — the split bodies carry their tokens with them: `{{project_scope}}` stays with `scope`; the two new parent bodies and `general` contain no tokens); Phase 1.2's verification counts update `sections 21` → `sections 24`.

---

## 3. The Done-Making-Edits flow (directive §I-1) — mapped onto the existing machinery

Minimal-new-parts inventory up front: **zero new tables, zero new columns, one renamed action (`mark-reviewed` → `review-change`), one new SQL function (`review_reject_tx`), one new envelope block (`agreement` in `jobs.get`), two new event types (`field_rejected`, `section_rejected`), a per-entry `reasoning` field on the existing write actions, and UI copy.** Everything else is the machinery the first pass settled, reframed.

### 3.1 "DONE MAKING EDITS" — the named agree-state (pin: reframe, not rename)

The wire action stays **`agree`**, the event type stays **`agreed`**, the status stays **`agreed`** — the settled predicate (both parties' latest `agreed` events postdate `LC` + zero live pending flags, N-§3) IS "both parties are done making edits with nothing unreviewed"; renaming the wire vocabulary would churn the migration SQL, the events history, the testing addendum, and the transition table for zero semantic gain. What changes is the SURFACE language, pinned for CD: the party-facing affordance is **"I'm done making edits"**; the `agreed:false, awaiting:"other_party"` response renders as "You're done — waiting on <other party>"; the `agreed` status renders as "Both parties are done — ready to finalize". The brief's Surface 5/7 rewrites (§8 drafts) carry this.

### 3.2 The directed review list — a VIEW over existing data, plus the digest email

When party A goes done and party B has edits to make, A's next session opens on **the review list**: every row (field, section, subsection) with `pending_review_by = viewer`, ordered catalog-order for fields then tree-order for sections, each item showing the change legibly (old → new from the row's latest `field_changed`/`section_changed` event payload, plus the author's `reasoning` when present) with the three per-change responses (§3.3). Deletions appear as non-blocking history entries from `section_deleted` events (unchanged posture). **No new endpoint**: the list is computed from the `jobs.get` envelope the surface already binds. The EMAIL half is the existing session digest (Phase 1.4.e, unchanged mechanism): one "there are updates to review" email per editing session per party, which now renders each change WITH its reasoning line (a `changeReviewEmail` template note, §8 ripple) — the digest email is the out-of-app face of the same directed list, deep-linking into it.

### 3.3 Per-change **approve / edit / reject** — reject is new; reasoning is REQUIRED on edit and reject

**Approve** = today's review-clear, renamed on the wire to `review-change` with `verb:"approve"` (semantics byte-identical to `mark-reviewed`: clears `pending_review_by` only where it equals the caller; silent skips; one `field_reviewed`/`section_reviewed` event per actually-cleared row; not a content change; not a transaction — idempotent sequential clears, per Phase 1.2 §1.2.6). `mark-reviewed` retires from the inventory (13 jobs actions stays 13; the ledger's C1 `list` addition is separate).

**Edit** = the existing counter-edit (`update-fields` / `update-section` on a row flagged for you — overwrite supersedes the pending review and re-flags the author, N-§1), now with **required reasoning**: `update-fields` entries and `update-section` requests gain an optional `reasoning` string that becomes REQUIRED when the write is a counter-edit — i.e. when the target row's `pending_review_by` = caller at write time. A fresh edit of a settled row needs no reasoning (Sean's directive scopes the requirement to responses on the review list). Enforcement is server-side per entry: a counter-edit entry without reasoning rejects the whole batch (batches stay all-or-nothing) with the surfaced `422 reasoning_required` (D-2). **Where reasoning lives: the EVENT payload** — `field_changed`/`section_changed` payloads gain an optional `reasoning` key. Not a column: reasoning is negotiation history attached to one change, which is exactly what `events` is; the review list and digest render it from there; rows stay current-state-only. Validation (one shared helper): required = non-empty after trim; max 2000 chars; plain text (stored verbatim; surfaces escape on render).

**Reject** — the NEW first-class response, distinct from counter-edit: "I refuse this change; put it back." Semantics (the Google-Docs reject-suggestion model): rejecting restores the row to its state before the author's pending run of changes, and flags the row BACK to the author with the reasoning attached.

- **Wire**: `review-change` with `verb:"reject"`, exactly ONE target per call (reasoning is per-change; batch rejects with one shared reasoning would be incoherent). Reasoning REQUIRED (`422 reasoning_required`).
- **Guard**: the target row must exist with `pending_review_by = caller` (else `409 no_rejectable_change`, D-3 — unlike approve's silent skip, a reject that cannot apply must not pretend it did).
- **The restore point** — pinned precisely because the flag is idempotent across consecutive edits: collect the target's newest-first run of consecutive content events authored by the OTHER party (the pending run: `field_changed`s for a field; `section_changed`s, possibly bottoming at a `section_added`, for a section). Restore from the OLDEST event of that run — its `old_value` (field) / its `old_*` diff keys (section) — i.e. the last state the rejecter had stood on, not merely the second-newest edit.
- **Per kind**: *field* — `value := run-oldest old_value`, `updated_by := rejecter`, `pending_review_by := author`. *Section edit* — restore the run's original `title`/`body`/`position`/`parent_key` values, same flag flip. *Section add* (run bottoms at `section_added`) — the reject DELETES the row (restoring "it didn't exist"), snapshotting it in the event; no flag survives (no row), the event + digest + agree-invalidation carry the review, exactly the delete posture.
- **Events**: `field_rejected` payload `{ field_key, rejected_value, restored_value, reasoning, rejected_change_by }`; `section_rejected` payload `{ section_key, reasoning, rejected_change_by, restored: {title, body, position, parent_key} | null, deleted: boolean, body_snapshot? }`. Both are CONTENT CHANGES (they change the contract text back) — see §3.6.
- **Atomicity**: one new SQL function in the §1.2.0 migration, `review_reject_tx(p_job_id text, p_actor text, p_kind text, p_key text, p_reasoning text)` — same shape as its siblings (jobs-row `for update` lock; in-tx status guard `P0423`/`P0404`; reads the event run in-tx; restore write + event + ninth-transition revert in one unit; EXECUTE revoked from public/anon/authenticated, granted to service_role; returns `{ status, target, restored | deleted_section_key, events }`). Restore-write + flag-flip + event + possible revert = 3–4 writes: squarely the skeleton's compound-write class.
- **The loop is legal**: the author, seeing "your change was rejected — <reasoning>", may approve the rejection (settled at the restored state), counter-edit (reasoning required — the row is flagged for them), or reject the rejection (reasoning required). That is negotiation, and the stale-agree predicate keeps it honest.

### 3.4 "Are you still done making edits?" — the re-confirm, mapped onto re-agree

The re-confirm is exactly a re-`agree` after review-clearing; no new endpoint, no new event. **Trigger, pinned**: the UI shows the prompt when ALL of — (a) the viewer holds zero pending flags (their review list just emptied via approvals/edits/rejects), (b) the viewer HAS a prior `agreed` event, and (c) that event is STALE (`viewer_agreed_at ≤ last_content_change_at` — they were done once, then content moved). Default-YES presentation; confirming calls `agree` (idempotent, N-§3 semantics unchanged: it either completes the agreement, or records the fresh assent and reports `awaiting:"other_party"`). Declining does nothing — the party keeps editing, which is the "door open to new edits" Sean asked for. A party with no prior `agreed` event just sees the normal "I'm done making edits" affordance (same endpoint).

**Envelope addition so the trigger is computable without scraping the capped events feed** — `jobs.get` gains one computed block (a projection, like `money`; never stored):

```json
"agreement": {
  "last_content_change_at": "2026-07-28T18:04:11Z",
  "admin_agreed_at": "2026-07-28T17:50:00Z",
  "client_agreed_at": null,
  "agreed": false
}
```

`*_agreed_at` = each party's latest `agreed` event (null if none); `agreed` = the standing predicate's verdict. Server-side this reuses `evaluateAgreed`/`lastContentChangeAt` (Phase 1.2 §1.2.6) — the same code, exposed read-side. The mock computes it via `data.js`'s existing `computeAgreement`.

### 3.5 Both DONE → admin finalize notification

Unchanged machinery: `agree`'s completing flip already emails `contract_agreed` to `ADMIN_NOTIFY_EMAIL` (Phase 1.2 §1.2.6; ledger A8 owns the address reconcile). Copy reframe only: "Both parties are done making edits — <job> is ready to finalize (activate signing)."

### 3.6 CONTENT_CHANGE — the ONE definition updates (folds E1 here)

`api/_lib/events.ts` / `data.js` / `data-flow.md`'s content-change set becomes:

```
CONTENT_CHANGE = { field_changed, section_added, section_changed, section_deleted,
                   money_changed, payment_upserted, payment_deleted,
                   field_rejected, section_rejected }
```

- `payment_upserted` / `payment_deleted` join per **E1 (approved)**: a schedule re-split/re-date after both parties are done is a change to the contract they'll sign (the schedule prints in it), so it reverts `agreed → negotiating` like every other content write. Phase 1.3's `upsert-payment`/`delete-payment` therefore also perform the ninth-transition revert at `agreed` (they are already allowed in `{draft, negotiating, agreed}`; the owner-table transition-4 line adds them as owners alongside `update`).
- `field_rejected` / `section_rejected` join because a reject changes the contract text (back): an agreement computed across an unseen reject would certify a state one party never assented to.
- Still NOT content changes: `field_reviewed`, `section_reviewed` (approve), `agreed`, `opened_to_client`, `job_created`, `status_changed`. The digest sweep needs no code change beyond the constant (it queries `in CONTENT_CHANGE`).

### 3.7 Action envelope deltas — exact shapes (data-flow.md conventions; canonical codes only + the surfaced tail)

**`update-fields`** (delta: per-entry `reasoning`; response/status semantics unchanged):

```json
// request
{ "job_id": "job_…", "fields": [
    { "field_key": "net_payment_days", "value": "10",
      "reasoning": "10 days matches our AP run; 7 is too tight." } ] }
// reasoning: REQUIRED per entry when that row is flagged for the caller (counter-edit);
// otherwise optional. Missing-when-required -> 422 reasoning_required {field_key} (whole batch rejected).
// response: unchanged { ok, job_id, status, fields:[…], events:[…] } — field_changed payloads
// now carry "reasoning" when provided.
```

**`update-section`** (delta: `reasoning` + intent params replace raw `position`):

```json
// request — >=1 of title/body/parent_key/after_key/reasoning-bearing content present
{ "job_id": "job_…", "section_key": "revisions",
  "title": "Revisions", "body": "…", 
  "parent_key": "services_compensation", "after_key": "payment_system",
  "reasoning": "required when this row is flagged for the caller" }
// response: { ok, job_id, status, section: { section_key, parent_key, position, title, body,
//   is_edited, updated_by, pending_review_by, updated_at }, events: […section_changed…] }
// no-change write: events [], row untouched (unchanged pin). position never client-supplied.
```

**`add-section`** (delta: `parent_key?`/`after_key?` replace `position?`):

```json
// request
{ "job_id": "job_…", "title": "Accessibility Standard", "body": "…",
  "parent_key": "services_compensation", "after_key": "deliverables" }
// parent_key absent/null = top level; after_key null = first sibling, absent = append.
// response: { ok, job_id, status, section: {…incl. parent_key, server-assigned position…},
//   events: […section_added (payload gains parent_key)…] }
```

**`delete-section`** (delta: cascade in the response):

```json
// request unchanged { "job_id": "job_…", "section_key": "ownership_authorship" }
// response: { ok, job_id, status, deleted_section_key,
//   deleted_child_keys: ["ownership","authorship_showcase","exclusivity"],
//   events: […ONE section_deleted with children snapshots…] }
```

**`review-change`** (NEW — replaces `mark-reviewed` on the wire):

```json
// approve (batch; silent skips exactly as mark-reviewed)
{ "job_id": "job_…", "verb": "approve",
  "fields": ["client_business"], "sections": ["term"] }
// -> { ok, job_id, reviewed: { fields: […actually cleared…], sections: […] }, events: […*_reviewed…] }

// reject (single target; reasoning required)
{ "job_id": "job_…", "verb": "reject",
  "target": { "kind": "section", "key": "revisions" },
  "reasoning": "The day-rate increase wasn't what we discussed on the call." }
// -> { ok, job_id, status, target: { kind, key },
//      restored: { …row after restore… } | null, "deleted_section_key": "…"?,
//      events: […field_rejected | section_rejected…] }
// errors: 422 reasoning_required · 409 no_rejectable_change · 423 edit_locked (reject IS a
// content write: signing+ rejects it; at agreed it applies and reverts — status shows it).
```

**`agree`** — wire-unchanged (§3.1); **`jobs.get`** — sections rows gain `parent_key`, envelope gains `agreement` (§3.4). Gate/error tables in Phase 1.2 extend accordingly; no other action changes.

---

## 4. Two-door variable editing (directive §I-4)

**Door 1 — the values MODAL.** One surface presenting every negotiable VALUE up front, before/alongside the prose: the terms group (§7: net days, late fee, revision rates + thresholds, exclusivity, notice, adjustment window), `work_start`, `legal_jurisdiction`, the money projections (`subtotal`/`discount`/`total_due`, read-only, pointing at the schedule editor), and the payment schedule (admin: the Surface-6 row editor inline or linked; client: read-only rows — schedule authoring stays admin-only, settled machinery). When it opens: **admin** — as a step of the job-creation onboarding wizard (Surface 3 grows: create → the modal seeded with starter defaults → adjust presets → proceed to open-to-client), and re-openable any time from the job view; **client** — on first open of a negotiating contract (first-open heuristic: the viewer has authored no events on the job; harmless if it re-shows — it is re-openable by design via a persistent "Terms & numbers" affordance on the contract surface). **Confirm = a VIEW over the normal actions, never a parallel write path (pinned):** the modal diffs its inputs against current values and submits exactly one `update-fields` batch of the CHANGED entries (schedule edits go through `upsert-payment`/`delete-payment`/`update` as on Surface 6) — so flags flip, events append, reasoning is demanded on counter-edits (a field flagged for the viewer shows its review state inside the modal and requires the reasoning input inline), the ninth-transition revert fires at `agreed`, and the session digest picks everything up with zero special-casing. Zero changed entries → zero requests → zero flags (no phantom review cycle).

**Door 2 — inline in the sections view.** Past the modal, the full contract renders as the nested tree with everything populated: prose editable per row (§3), and every `{{field}}` token presented as a bound value chip (showing the resolved current value, flag-state-aware) whose edit affordance writes through the SAME `update-fields` action. Language and values are both editable in place; the two doors are two views over one write path, so they can never disagree.

**Surface-level spec for the brief** (behavior/states, not visual treatment — the paste-ready Surface 5/7 rewrite in §8 carries this): modal states = seeded-defaults (admin first-run) · first-open (client) · re-opened · per-field the standard three review states + read-only money · confirm-diff summary ("3 values will change and flag Sean for review") · zero-change dismiss. Inline states = chip settled / needs-my-review / awaiting-their-review / read-only (projection), plus the §3 review-list states.

---

## 5. The render-pipeline delta (directive §I-3/§I-6) — Slice-2 direction REWRITE

**Verified against live Google Docs API reference docs, 2026-07-28** (developers.google.com/workspace/docs/api/reference/rest/v1/documents/request and …/documents): the `documents.batchUpdate` Request union includes `insertText` (location index OR endOfSegmentLocation), `updateParagraphStyle` (range + fields mask; `ParagraphStyle.namedStyleType` exists and is applied before other properties), `createParagraphBullets` (range + `bulletPreset`), `insertPageBreak`, `updateTextStyle`, `replaceAllText`, `replaceImage`, `deleteContentRange`, `insertInlineImage` — all present as named. Sean's premise holds: the no-loop limit binds `replaceAllText` templating only; a TS loop composing `insertText` + styling requests builds arbitrary repeated structure. (Exact `NamedStyleType` enum values and the roman-list `bulletPreset` name are needs-verify at Slice-2 detailing, NV-1/NV-2.)

**The boundary, pinned — what stays template placeholder-land vs what the builder generates:**

- **Template placeholder-land (Sean-designed static frame, kept):** the title, the preamble paragraphs (per §2e-bis, with the "or kon" nickname DROPPED — E6: the parenthetical becomes `("AGREEMENT")`), "The parties agree as follows:", the closing "The undersigned agree…" line, both signature blocks, the footer — with the §2e doc-level tokens (`{{effective_date}}`, `{{client_identity_line}}`, `{{client_address}}`, `{{contract_number}}` now `CONTRACT-<stem>`, the four signature tokens, the `contractor-signature` inline image) filled by `replaceAllText`/`replaceImage` exactly as specced. Page breaks around the body/signature seam are typed into the template (survive `files.copy`); `insertPageBreak` stays available if detailing wants builder-side breaks.
- **Builder-land (programmatic):** everything between "The parties agree as follows:" and the closing line — the numbered body. The template carries ONE anchor token there, **`{{contract_body}}`**, on its own body-styled paragraph. The 21 `{{section_<key>_title}}`/`{{section_<key>}}` placeholder pairs and `{{additional_sections}}` are **RETIRED from the template** — ADDENDUM_TEMPLATES §2a's pair model is SUPERSEDED for the body (replacement direction text below). The deleted-section empty-paragraph residue (§2a/§6.7) and the appendix numbering problem (§6.6/ROUNDWORK Item 1) vanish with them — the builder only emits live rows, in place.

**The builder (the settled model; request-by-request spec lands at Slice-2 detailing):**

1. `files.copy` the template (unchanged plumbing).
2. `documents.get` the COPY → locate the `{{contract_body}}` token's range (never trust template indexes — landmine 14's copy-id principle generalized).
3. **Compose the whole body in TS**, walking the §1.6 tree in order: for each row emit a heading paragraph (`number(row) + " " + title` — e.g. `1. Services and Compensation`, `1.1 Scope of Work`) and its body paragraphs with **`{{field}}` tokens resolved in TS during composition** (the builder holds the same §5 replacement map; resolving inner tokens before insertion removes the outer→inner request-ordering machinery for the body — only the frame still needs `replaceAllText`). Body list lines render with composed literal `(i) (ii)` prefixes (§1.5). After `payment`'s body, emit the **Payment Schedule block** (heading "Payment Schedule" + the E3-confirmed §2c lines, ROUNDWORK Item 2 pinned format); if `payment` was deleted, the block is emitted as the final body block instead — it is builder-emitted, not a row, so **the money terms can never be edited or deleted out of the contract** (strengthens the old document-level-token guarantee). While composing, record each paragraph's character offsets.
4. **`batchUpdate` #1** — delete the anchor (`deleteContentRange`), `insertText` the composed body at the anchor start, then style by recorded ranges: `updateParagraphStyle` with `namedStyleType` HEADING_1 for top-tier headings, HEADING_2 for subsection headings, NORMAL_TEXT default for bodies (Sean styles those named styles in the template's Docs UI — "style the slot" becomes "style the named styles"); optional `createParagraphBullets` for list ranges if detailing upgrades from literal prefixes. Styling requests don't shift indexes once the single insert has landed, so ranges stay valid within the batch.
5. **`batchUpdate` #2** — the frame: `replaceAllText` for the §2e doc-level tokens + `replaceImage` for the signature (blank-PNG on the review render per §2f signs-last). Two batches for index hygiene; the export runs only after both, so no half-rendered window.
6. Export/upload/`documents` row/temp-delete: unchanged.

**Replacement §2a direction text (lands in ADDENDUM_TEMPLATES §2a at fold):**

> ### 2a. The contract body is BUILT, not templated (v8.3.1 — supersedes the placeholder-pair model)
>
> The template's body area carries a single anchor token, `{{contract_body}}`. At render, the generator composes the entire numbered body in TypeScript — walking the live `contract_sections` tree (top tier by position, subsections by position within their parent; numbering `1.` / `1.1` computed per DESIGN_PASS_NEGOTIATION_2 §1.6) — and lands it with one `insertText`, then applies real heading styles (`updateParagraphStyle`, `namedStyleType` HEADING_1/HEADING_2) over the recorded ranges. Inner `{{field}}` tokens are resolved in TS during composition; the static frame's document-level tokens still fill via `replaceAllText`. The payment-schedule block (§2c format, unchanged) is builder-emitted after the `payment` subsection — never a row, never deletable. Consequences: the 21 `{{section_<key>}}`/`{{section_<key>_title}}` pairs and `{{additional_sections}}` no longer exist in the template; party-added sections print IN PLACE in tree order; deleted sections leave no residue; clause numbers are computed from the tree and never typed. The no-loop constraint (§1 structural rule 1) still governs `replaceAllText` templating — the invoice keeps that model — but the contract body loops in TS. Sean designs the frame and the named paragraph styles in the Docs UI; the builder supplies structure and text.

**The invoice** keeps the flat `replaceAllText` model (nothing repeats on it — §3 unchanged structurally). Directive §I-6's word-for-word review rigor is satisfied by §2e-bis (the invoice frame text is now reviewable, U7 repairs applied) with `{{invoice_number}}` → **`INVOICE-<stem>-<n>`** (`<n>` = `payment_requests.position`, unchanged semantics; the `INV-`/`KON-` prefixes are replaced per E6 — `{{contract_number}}` → `CONTRACT-<stem>` on both docs, §2e/§3/§5 rows update). The expected invoice REDESIGN is Sean's Docs-UI work over the same placeholder set; no pipeline change.

---

## 6. The signing-flow update (directive §I-2) — admin verification before the contractor signs

Slice-2 direction text updates to this sequence (replaces the §2f/CONTRACT_PAYMENTS auto-apply-after-client-signs wording):

1. `activate-signing` (admin, from `agreed`) — unchanged: freeze, review render (blank contractor signature block + blank date line per signs-last), email to client.
2. **Client signs** — typed name + date → `signatures(party='client')` row (+ ip/user_agent audit). Status STAYS `signing`. The platform emails the ADMIN: new Slice-2 template, `template_key: "signature_review"` — "<client> signed <job>; verify and approve." A client may re-sign while un-approved (their signature row upserts; the admin always reviews the latest) — that is also the fix path if the admin finds a problem (recourse below).
3. **Admin verifies** — a Slice-2 admin surface showing the client's signature legal_name + signed date against the frozen contract.
4. **`approve-signature`** — the NEW Slice-2 action (admin-only, `POST /api/sign?_action=approve-signature`; precondition: `status = 'signing'` AND a client signature row exists, else 409). It: writes `signatures(party='contractor')` (stamping `signed_date` = now — this moment IS the effective date under signs-last-with-verification; both `{{effective_date}}` and `{{contractor_signed_date}}` read this single stored value on the signed render, review copy printed both blank — re-pins §2f's date semantics, never re-stamped), runs the signed render (real signature PNG via `replaceImage`), flips `signing → signed` — **the transition-6 owner becomes `approve-signature`** (owner table row 6 updates from "signed-PDF generation") — and sends **the ONE email** to the client: the signed contract PDF + the first invoice PDF as attachments + the log-in-to-pay direction (the first payment request fires with it, per the standing one-email pin).
5. Admin rejection recourse: no in-band `reject-signature` action in the minimal cut — the admin contacts the client out-of-band and the client simply re-signs (step 2 upserts). A named `reject-signature` (clearing the client row + a notification) is a future option — surfaced, D-6.

---

## 7. Maximalist variable extraction (directive §I-5) — the consolidated table

Re-walked `contract.pdf` end-to-end under the maximalist lens (EVERY conceivably negotiable value becomes a field; legacy values verbatim as starters). ROUNDWORK Item 6's T1–T8 are the floor; one addition falls out of the maximalist re-walk (`revision_window_hours` — Item 6 had excluded it as "definitional"; under §I-5 a number printed in the contract that a party could contest is a field — the reversal is flagged, D-4). E5 pins `adjustment_window_days` starter = **30**. Terms rows seed WITH their starter (`value = default` — the catalog `default` column per ROUNDWORK 6.4); money starters are integer cents; `number` starters are decimal strings; legal counts print via `format_count_legal` ("seven (7)") so untouched defaults render byte-identical to the legacy.

**Terms group (new catalog rows; class `stored`, seeded with defaults):**

| order | field_key | label | type | edit | req | starter (legacy verbatim) | referenced by |
|---|---|---|---|---|---|---|---|
| 230 | `net_payment_days` | Net payment window (days) | number | either-party | yes | `7` — "seven (7) days" [1.5] | `payment_system` ×3 |
| 240 | `late_fee` | Late fee, per repeat window | money | either-party | yes | `15000` — "$150.00" [1.5] | `payment_system` |
| 250 | `revision_day_rate` | Revision day rate | money | either-party | yes | `43500` — "$435/day" [1.6] | `revisions` |
| 260 | `revision_hourly_rate` | Revision hourly rate | money | either-party | yes | `8800` — "$88/hour" [1.6] | `revisions` |
| 270 | `revision_hours_threshold` | Hourly-rate threshold (hours) | number | either-party | yes | `3` — "three (3)" [1.6] | `revisions` ×2 |
| 280 | `exclusivity_months` | Exclusivity maintenance period (months) | number | either-party | yes | `3` — "three (3) months" [2.3] | `exclusivity` ×3 |
| 290 | `termination_notice_days` | Termination notice (days) | number | either-party | yes | `7` — "seven (7) days written notice" [6] | `termination` |
| 300 | `adjustment_window_days` | Free-adjustment window (days) | number | either-party | yes | `30` — no legacy source; Sean 2026-07-28 (E5) | `revisions` (T8 clause, ROUNDWORK draft) |
| 310 | `revision_window_hours` | Revision session window (hours) | number | either-party | yes | `24` — "twenty-four (24) hour period" [1.6] | `revisions` |

The T8 drafted clause text (ROUNDWORK 6.2) lands in `revisions` with "thirty (30)"-rendering starter. The existing 19 catalog fields are unchanged and complete the consolidated negotiable set — **net: 28 fields** (19 + 9; supersedes ROUNDWORK 6.4's "26/27" arithmetic). `buildFieldSeeds` grows 14 → 23 seeded rows (terms seed with values); §2b's inner-token table grows to 17 (8 + the 9 terms tokens; `revision_window_hours` tokenizes the second "twenty-four (24)" occurrence's sentence per ROUNDWORK 6.3's rewrite pattern); §2g's `REQUIRED_TOKENS`/`ALLOWED_BODY_TOKENS` absorb them automatically.

**Considered and left as prose (named reasons — the maximalist stop-line is "a value the platform prints", not formulas/facts):** the liability cap (a formula — "the total sum paid" [7], not a number); non-solicitation duration ("until this Agreement ends with final payment" [4] — event-anchored); confidentiality survival (unbounded by design [3]); notice delivery methods (qualitative [9.2]); the portal URL + Stripe blurb (platform facts); the showcase portfolio URL `https://august.style` [2.2] and contractor identity/address (admin facts, template-static per the catalog); the late-fee repeat interval (deliberately the SAME variable as `net_payment_days` — legacy tied both to `{{price2.pay_days}}` [1.5]; a party wanting them to differ edits prose). Anchor-date accommodation (`jobs.handoff_at`, T9) stays routed to the Slice-2 migration per ROUNDWORK O3 — unchanged by this pass.

**Doc numbers + preamble (E6, restated as law for the fold):** `{{contract_number}}` = `CONTRACT-<stem>`; `{{invoice_number}}` = `INVOICE-<stem>-<n>` (`<n>` = `payment_requests.position`); the §2e-bis preamble parenthetical becomes `("AGREEMENT")` — the `or "kon"` nickname is dropped. ADDENDUM_TEMPLATES §6.5's "keep KON-/INV-" answer is superseded by E6; §2e/§3/§5's number rows update.

---

## 8. Ripple map — every doc/section this pass changes (the fold is mechanical)

**`v8_3_1_IMPLEMENT.md`:**
1. Skeleton § file inventory — `mark-reviewed` → `review-change` in the 13 jobs actions (C1's `list` separately makes 14); `api/sign` note gains `approve-signature` (Slice-2 forward pin).
2. Skeleton § canonical error table — the surfaced codes D-1/D-2/D-3 land (orchestrator accepts/edits): `422 reasoning_required` · `422 invalid_parent` · `409 no_rejectable_change`.
3. Skeleton § transition owner table — row 4 owners gain `upsert-payment`/`delete-payment` (E1); row 6 owner → `approve-signature` (Slice 2).
4. Skeleton § transaction story — adds `review_reject_tx`; § "no table shape changes" line names the third additive column (`contract_sections.parent_key` + constraints).
5. § Settled decisions (negotiation bullets) — CONTENT_CHANGE new definition (§3.6); nested-sections + done-making-edits one-liners; catalog 19 → 28.
6. Phase 1.0 — `contract-fields.ts`: +9 terms rows, `default` column, `number` type, `buildFieldSeeds` 14 → 23; `contract-sections-library.ts`: 24 rows with `parent_key` (+ generator C4); `events.ts`: CONTENT_CHANGE + 2 event types.
7. Phase 1.2 §1.2.0 — migration SQL: §1.1 column delta; `section_write_tx` gains `parent_key`/`after_key` placement + re-space + cascade delete + depth guard; NEW `review_reject_tx`; revokes/grants rows.
8. Phase 1.2 §1.2.1 — import contracts: `buildFieldSeeds` count, `authorizeFieldWrite` number/money-type validation note, `evaluateAgreed` exposure for the `agreement` block.
9. Phase 1.2 §1.2.3 `get` — sections `parent_key` + the `agreement` block; §1.2.6 — `update-fields` reasoning rule + `review-change` (replaces `mark-reviewed`, both verbs + gate/error tables); §1.2.7 — intent-param add/update, cascade delete, tie-break pin; §1.2.9 — superseded by this pass's §8 packet drafts; §1.2.10 — verification counts (fields 14→23, sections 21→24) + new negative probes (reasoning_required, invalid_parent, reject restore).
10. Phase 1.3 — `upsert-payment`/`delete-payment` gain the ninth-transition revert at `agreed` (E1) + their events now content changes.
11. Phase 1.4 — `changeReviewEmail` renders per-change reasoning; digest constant absorbs CONTENT_CHANGE automatically (state it); E9's no-changes→no-email invariant restated (already ledger law).
12. § Slice-2 direction text — the §5 builder model + §6 signing sequence replace the current signing/PDF direction lines.

**`v8_3_1_ADDENDUM_TEMPLATES.md`:** §2a → the §5 replacement direction block; §2b → +9 terms token rows (ROUNDWORK 6.5 extended per §7); §2c → ROUNDWORK Item 2's pinned block lands as-is (E3 confirmed); §2e → `{{additional_sections}}` row RETIRED, `contract_number` → `CONTRACT-<stem>`; §2e-bis (ROUNDWORK 5.5) lands with the "or kon" drop + `CONTRACT-` numbers; §2f/§6.8 → the §6 verified-signing sequence + date semantics; §3 → `INVOICE-<stem>-<n>`; §4 → the §2 restructured 24-row library (2 splits, new headers); §5 → section rows superseded note + terms rows + number-prefix updates; §6.5 → superseded-by-E6 note; §6.6/§6.7 → CLOSED by the builder model; §7 → skeleton-insertion spec shrinks to frame + `{{contract_body}}` anchor + named-styles note.

**`v8_3_1_TEMPLATES_ROUNDWORK.md` masthead dispositions:** Item 1 SUPERSEDED (§I-3 nested — neither drafted option; 1.4/1.5 do not apply); Item 2 CONFIRMED (E3, lands verbatim); Item 6 extended per §7 (starter 30; +`revision_window_hours`; count arithmetic superseded).

**`packet/data-flow.md`** (rides the ledger §D batch): entities — `contract_sections` gains `parent_key` (+ tier-scoped position note); events vocabulary + CONTENT_CHANGE line (§3.6); `jobs.get` sample — `parent_key` + `agreement` block; actions — `update-fields` reasoning sentence, `review-change` replacing `mark-reviewed`, section-CRUD block replaced (draft below); server-rules — done-making-edits/reasoning line. **Paste-ready section-CRUD replacement:**

```markdown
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
  sections:[…] }` → `{ ok, reviewed:{fields,sections}, events }` (silent skips). Reject:
  `{ job_id, verb:"reject", target:{kind:"field"|"section", key}, reasoning }` → restores the
  pre-change state, flags the author back, `…_rejected` event (a CONTENT change). Errors:
  422 reasoning_required · 409 no_rejectable_change · 423 edit_locked.
```

**`packet/brief.md`** — Surface 3 (+ the admin values-modal wizard step), Surface 6 (modal cross-reference; schedule edits at `agreed` now revert — E1), Surface 8 (D5 digest wording + reasoning lines in the change list), §9 stored-form entry CLOSED (below). **Paste-ready Surface 5 rewrite core (replaces the section-mechanic + review paragraphs; identity/money/field-type material stands):**

```markdown
**The contract is a 2-tier outline** — sections with subsections (e.g. "1. Services and
Compensation" → "1.1 Scope of Work"), numbers computed live from structure (never typed, they
renumber on every insert/delete/reorder). Per row, at BOTH tiers: the three viewer-relative review
states. Structure editing: click between rows to insert, X to delete (deleting a section takes its
subsections — confirm loudly), drag to reorder (a reorder IS a contract change and flags the other
party). Sub-points inside a body are list lines, rendered (i)/(ii) — not separate rows.

**Two doors to the variables.** A VALUES MODAL presents every negotiable number up front (terms:
net-payment days, late fee, revision rates/thresholds, exclusivity months, termination notice,
free-adjustment window; plus work start, jurisdiction; money read-only pointing at the payment
editor; the schedule — admin editable, client read-only). Admin: a job-creation wizard step +
re-openable. Client: opens on first contract open + re-openable. Confirm submits only CHANGED
values through the normal update actions — flags/events/digest fire as for any edit; zero changes
= zero writes. Past the modal, the sections view has everything inline: prose editable per row,
each {{value}} a protected chip showing the resolved value, editable in place through the same
actions. Two views, one write path.

**The review flow — approve / edit / reject, reasoning required on edit & reject.** The other
party's edits build your directed review list (also delivered as the one-per-session digest
email). Per change: **Approve** (accept — clears the flag) · **Edit** (counter-propose —
REQUIRES a short reasoning) · **Reject** (refuse — restores the previous text/value, flags it
back to the author, REQUIRES reasoning; a rejected added-section is removed). Reasoning renders
with the change in the list, the feed, and the digest.

**Done making edits.** The party-level state is "I'm done making edits" (the agree action).
After you clear your review list, if you'd been done before the other party's edits, the surface
asks **"Are you still done making edits?"** (default YES; declining keeps you editing). When BOTH
are done with zero pending flags, the job is agreed — show "Both parties are done — ready to
finalize"; the admin is emailed to activate signing. Any content edit while agreed (fields,
sections, money, OR schedule rows) reverts to negotiating — both re-confirm; surface the revert
clearly. Binds: the `agreement` block in jobs.get { last_content_change_at, admin_agreed_at,
client_agreed_at, agreed } drives the done/still-done prompts.
```

**Surface 7 delta (client side):** same rewrite role-filtered (unchanged principle) + "on first open of a negotiating contract, the values modal presents the important numbers first — tweakable before entering the contract; schedule read-only; re-openable."

**`packet/contract-fields.catalog.md`** — ROUNDWORK 6.4's terms section lands EXTENDED per §7 (orders 230–310, starter 30 at order 300, +`revision_window_hours` 310; net 28; `default` column + `number` type notes as drafted). **`packet/data.js`** — sections mock rows gain `parent_key` (scope under a `services_compensation` row — mock gains the parent row), CONTENT_CHANGE set updates (§3.6), terms field mock rows, `computeAgreement` exposed as the `agreement` block shape.

**`REVERSE_GAPS.md` #4 — ANSWERED; closing disposition line to write into the table:**

> **FOLD — CLOSED (Sean 2026-07-28, directives §I-3; `v8_3_1_DESIGN_PASS_NEGOTIATION_2.md`):** stored form = **markdown-subset text column stands** — document STRUCTURE lives in ROWS (the 2-tier `parent_key` tree), so bodies stay short formatted-prose-with-protected-tokens strings and the structured-blocks candidate is moot (its payoff — chunks that move as chunks — is delivered by rows). Rendering no longer translates markdown into a replaceAllText slot: the Slice-2 builder composes the body in TS (headings styled via `updateParagraphStyle`, list lines as composed `(i)` prefixes or `createParagraphBullets`). CD's weigh-in is no longer needed; the §9 entry closes.

**`assets/docs/CONTRACT_PAYMENTS.md`** — the two `[spec-only]` flow passages update at fold: the negotiation lines (~91–94: sections are a 2-tier tree; approve/edit/reject with required reasoning; done-making-edits framing) and the signing sequence (~146–150: insert the admin-verification step; contractor signature applies at `approve-signature`; the one email unchanged).

**Doc count: 8 documents** (IMPLEMENT · ADDENDUM_TEMPLATES · TEMPLATES_ROUNDWORK dispositions · data-flow.md · brief.md · contract-fields.catalog.md · data.js · REVERSE_GAPS.md) **+ CONTRACT_PAYMENTS.md = 9.**

---

## Decisions surfaced (recommendation first; the canonical table/orchestrator owns codes)

- **D-1 — new error code `422 invalid_parent`** (detail `{ section_key?, parent_key }`): nonexistent parent, depth-2 violation (parent has a parent), self-parent, or demoting a parent that has children. Recommend adopt; alternative is folding under `400 invalid_input` (loses UI bindability for a real drag-drop failure mode).
- **D-2 — new error code `422 reasoning_required`** (detail `{ kind, key }` / `{ field_key }`): counter-edit or reject without reasoning. Recommend 422 (well-formed but semantically unacceptable, same flavor as ROUNDWORK O1's token codes).
- **D-3 — new error code `409 no_rejectable_change`** (detail `{ kind, key }`): reject on a row not flagged for the caller / no pending change run. Recommend adopt (reject must fail loud, unlike approve's silent skip).
- **D-4 — `revision_window_hours` joins the terms set** under the maximalist lens, REVERSING ROUNDWORK Item 6's named exclusion ("it defines a working day"). Recommend include (directive §I-5 is explicit: every conceivably negotiable value); dropping it back to prose is a one-row deletion if Sean prefers the old reasoning.
- **D-5 — reject restores from the OLDEST event of the pending run** (§3.3) — the last state the rejecter stood on — not the newest edit's old_value. Recommend as pinned; the alternative (newest-only) silently keeps intermediate edits the rejecter never accepted.
- **D-6 — no in-band signature rejection in the minimal Slice-2 cut**: the client re-signs (upsert) after out-of-band contact; a named `reject-signature` action is a future option. Recommend minimal cut.
- **D-7 — `mark-reviewed` retires in favor of `review-change`** (verb approve|reject) rather than keeping both. Recommend retire (one review action, two verbs; the packet/testing rename is mechanical since no code exists yet).
- **D-8 — the values modal's client first-open trigger** = "viewer has authored zero events on the job" heuristic + always re-openable (harmless re-show). Recommend as pinned over adding a server-side seen-flag column.

## Needs-verify (execution/detailing-time; each flagged at point of use)

- **NV-1** — exact `NamedStyleType` enum literals (`HEADING_1`, `HEADING_2`, `NORMAL_TEXT`) in the live API (the field's existence verified 2026-07-28; the enum list was truncated in the fetched reference page).
- **NV-2** — `createParagraphBullets` `bulletPreset` options: whether a lower-roman numbered preset exists if detailing upgrades sub-points from composed literal `(i)` prefixes.
- **NV-3** — composite self-referential FK `(job_id, parent_key) → (job_id, section_key)` on a table whose PK is `(job_id, section_key)`: accepted by Postgres as written (standard, but probe in the V0 migration push) and plays well with the tx's delete-children-then-parent order.
- **NV-4** — `insertText` + `updateParagraphStyle` range arithmetic across the single body insert (UTF-16 code-unit indexing — the Docs API counts UTF-16 units; the composer's offset bookkeeping must too).
- **NV-5** — one live probe that `review_reject_tx`'s in-tx event-run read (`payload->>'field_key'` filtered, `order by id desc`) matches the TS-side event ordering assumptions (id-ordered, same-transaction visibility).
- Standing NV items untouched: ROUNDWORK NV1–NV6, ledger §G roster.
