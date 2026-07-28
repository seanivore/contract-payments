# Reverse Gaps — Slice 1 (Clients & negotiation)

**What this is.** The tracked channel for **backend needs that the UI build surfaces** — the requirements nobody speced up front that only become visible once the front end exists. Per `~/.agents/design/CLAUDE_DESIGN_COLLAB.md` (§ The loop), this replaces the old unnamed "safe-to-copy trap" hunt with a first-class artifact: gap reviews read THIS file to verify the UI's technical requirements and the backend actually match.

**Who fills it.** Two sources, both landing here:
- **Claude Design, during the build (primary).** While building the UI against the technical packet, CD notices where the experience needs something the build guide didn't plan for — a state the API doesn't expose, a field that must persist, a trigger/notification the flow implies (e.g. a "remind me" the schedule needs, a popup that needs a server signal). CD writes it here (or in its `OPEN_QUESTIONS.md` back-end items, which fold here).
- **Claude Code, at handback (safety net).** CC's line-by-line trap hunt over every changed file catches the back-end needs a UX change created silently that CD didn't self-report.

**How each entry is disposed.** CC dispositions every line explicitly — **nothing closes silently**:
- **Fold (the default).** The need is real → fold it into the build guide (schema / endpoint / behavior change) and route it like any other gate fold. Because the UI is being perfected *with* Claude Design, folding is the normal outcome — the reverse gap is the design telling us what the backend actually needs.
- **Reject (the rare exception).** Only when a need shouldn't be met as-asked — and that's a Sean moment (the innovative-solution calls), never a silent drop. Record the written reason.

**Format** — one row per gap:

| # | Surface | What the UX needs | Why the UX needs it | Disposition |
|---|---------|-------------------|---------------------|-------------|
| — | — | — | — | — |

*(Disposition = `FOLD → <where it landed in the build guide>` or `REJECT → <reason, Sean-confirmed>`.)*

---

## Entries

The channel's main use is CD's build-time discoveries — it's empty of those until the build lap. Seeded below are the genuine backend GAPS the **functionality-design passes** surfaced before CD starts (schema/plan changes, not mere implementation detail). The passes' full "backend needs" lists (mostly implementation invariants — a catalog-driven write-auth helper, seeder-skips-projection, an `events.type` shared constant, `jobs.update` emitting `money_changed`, inbound-mail/Stripe using `clients.email`) fold directly into the build guide's Slice-1 section and are NOT gaps; the terminal design records in `../v8_3/` carry them under "Backend needs surfaced" — rationale only, not required reading.

| # | Surface | What the UX needs | Why the UX needs it | Disposition |
|---|---------|-------------------|---------------------|-------------|
| 1 | `jobs` upsert-payment (create) | Each `payment_requests.id` minted fresh + unique (`mkid --prefix pay` per row) | The schema's `pay_<stem>` "same stem as its job" (from locked-decision-11, written for a fixed 1–2-payment model) collides on the PK under the many-milestones model (locked decision 7) | **FOLD — CONFIRMED (Sean, 2026-07-22)**: unique `mkid --prefix pay` per row; the shared `pay_` family stem is now vestigial for the schedule |
| 2 | `contract_sections` delete | A durable "deletion acknowledged" state (soft-delete column: `deleted_at` + retained `pending_review_by`) | A hard row-delete has no row left to carry a blocking review flag; today deletion rides an `events` row + email + the agree-invalidation, which blocks `agreed` but isn't a first-class per-row review | **FOLD → `v8_4_0_IMPLEMENT.md` § Later, "Slice-2 migration — deferred schema carried from Slice 1", item 1.** The column is a deliberate schema change and Slice 1 ships one additive migration only, so it is carried, not dropped — the target block names it, its reason, and its source. |
| 3 | `create-client` / client profile | `create-client` captures `business`/`title`/`phone`/`address` so identity fields seed with good defaults; an admin `update-client` if the reusable profile/Stripe customer must be corrected post-create | The contract's identity fields seed from `clients`; without profile capture they seed blank. Per-job edits are covered by identity `contract_fields`, but the reusable profile has no post-create write | **FOLD → two places.** Profile capture landed in Slice 1 (`create-client` takes the full profile). The post-create write path is **FOLD → `v8_4_0_IMPLEMENT.md` § Later, "Slice-2 migration — deferred schema carried from Slice 1", item 3** — `update-client`, admin-only on `/api/auth`, triggered the first time a profile needs correcting after creation. |
| 4 | Contract sections — negotiation editor (Slice 1) → PDF render (Slice 2) | A defined **markdown subset** for `contract_sections.body`, plus a **markdown → Google-Docs formatting translation** at render | Section bodies need formatting (bold, lists) so the negotiation UI shows real contract text — but `replaceAllText` inserts PLAIN text, so `**bold**` would render literally in a signed legal PDF. Needs a post-insert `updateTextStyle` / `createParagraphBullets` pass over known ranges, or a deliberately constrained subset | **FOLD — CLOSED (Sean 2026-07-28, directives §I-3; `v8_3_1_DESIGN_PASS_NEGOTIATION_2.md`):** stored form = **markdown-subset text column stands** — document STRUCTURE lives in ROWS (the 2-tier `parent_key` tree), so bodies stay short formatted-prose-with-protected-tokens strings and the structured-blocks candidate is moot (its payoff — chunks that move as chunks — is delivered by rows). Rendering no longer translates markdown into a replaceAllText slot: the Slice-2 builder composes the body in TS (headings styled via `updateParagraphStyle`, list lines as composed `(i)` prefixes or `createParagraphBullets`). CD's weigh-in is no longer needed; the §9 entry closes. |
