# v8.1.3 Gap Review — Angle D, pass D3 (interface contract — scoped confirm)

**Reviewed**: `assets/docs/CONTRACT_PAYMENTS.md` (§ API Surface + lifecycle + § Email Architecture send inventory) → `assets/docs/archive/v8_1/v8_1_3_IMPLEMENT.md` (header fold claims, Slice 1 direction, Slice 2/3 corroboration) → `v8_1_3_ADDENDUM_DESIGN.md` (all 25 lines) → `v8_1_2_GAP_REVIEW_D.md` (the D2 record, for the D2-1/D2-2 definitions and prescribed fixes).
**Charge**: D3 scoped confirm only — (1) confirm/deny D2-1 (F3 leg 3: the open-to-client affordance named in the addendum's Slice-1 bullet, both sides of the IMPLEMENT cross-reference verified), (2) confirm/deny D2-2 (`void-payment` in the addendum's Slice-3 admin-actions parenthetical), (3) one narrow sweep of CP's admin-facing enumeration against the addendum's surface inventory. The matrix and the lifecycle/send/handoff walks were NOT re-run — they stand per the charge; the narrowing is deliberate.
**Method note**: both folds verified against the current doc text, not the IMPLEMENT header's fold claims; each checked mechanically first (case-insensitive grep) and then read in context for the half-landing test. The D2 deny was itself grep-established, so the same instrument confirms the fix: `open.to.client` now hits the addendum exactly once, at the Slice-1 bullet.

---

## 1. Fold confirmations (charges 1–2)

**Fold 1 — open-to-client affordance in the addendum — CONFIRM, fully landed.** The addendum's Slice-1 bullet (line 17) now carries, second in the surface list: "**the open-to-client affordance** (the admin's explicit `draft → negotiating` action — the moment the client first sees the job; lives on the dashboard job row or the contract-details header, exact placement the design pass's call)." All three elements the charge specifies are present: the admin's `draft → negotiating` action, the dashboard-job-row-or-contract-details-header candidate homes, and the placement-is-the-pass's-call latitude — this is D2-1's prescribed fix landed in F7's shape (the shape D2 explicitly named as the model). Half-landing test applied in both directions: the action (CP `jobs` enumeration, line 183: `open-to-client (admin: draft → negotiating + the invitation email)`) now has an inventoried consuming surface, and the surface names the exact action and actor. Not a half-landing.

**Cross-reference — resolves TRUE on both sides.** The IMPLEMENT Slice-1 clause (line 1090): "the action is **`open-to-client`** on `/api/jobs` (in CP's enumeration + send inventory; its home affordance is named in the addendum, placed by the design pass)." All three legs of that pointer verified against current text: CP's enumeration carries the action with actor + transition + email (line 183); CP's send inventory carries the invitation row with the no-password/out-of-band rule (line 207); the addendum names the home affordance with placement deferred to the design pass (line 17). The D2 headline risk — a false assertion papering over an omission — is gone: the clause is now true as written. One non-finding nuance for the record: the addendum entry describes the moment ("the client first sees the job") without repeating the invitation email; that email is owned by CP's send inventory + the IMPLEMENT, and its design home is the same bullet's "notification email templates" surface — the charge's fold definition does not include it and no drafter path is harmed.

**Fold 2 — `void-payment` in the Slice-3 admin-actions parenthetical — CONFIRM, fully landed.** The addendum's Slice-3 bullet (line 19), admin post-signing payment surface: "(`request-payment` firing on manual-trigger rows, `void-payment`, `mark-complete`)" — the one word D2-2 asked for, in the exact parenthetical, inside the bullet that carries the tracked surface-or-doubled-editor question ("named, not decided here" — unchanged, still tracked). Consistent with IMPLEMENT Slice 3's semantics (admin-only, `pending`/`requested` only, paired-adjustment, session-expire) — the parenthetical's placement on the admin post-signing surface matches the action's post-signing relevance. Not a half-landing.

**Score: 2 CONFIRM · 0 DENY.**

## 2. Narrow sweep — CP's admin-facing enumeration vs the addendum's surface inventory (charge 3)

Every action the charge lists, traced to a surface home in the addendum (a bullet's parenthetical counts; machine-called/recovery-only exempt):

| Admin-facing action | Surface home in the addendum | Status |
| --- | --- | --- |
| open-to-client | Slice-1 open-to-client affordance entry | ✓ (fold 1) |
| cancel | Slice-1 payment-schedule editor ("job cancellation lives on this screen's job too") | ✓ |
| update (job money) | Slice-1 payment-schedule editor (amount + discount, editable in any order) | ✓ |
| upsert-payment / delete-payment | Slice-1 payment-schedule editor (booking payment + milestone rows) | ✓ |
| list-clients | Slice-1 admin dashboard (client list) · create-job flow · reset sibling | ✓ |
| get-client | reset sibling's "action off the client list or detail row" (conditional) | ✓ w/ standing note |
| activate-signing | Slice-2 admin activate-signing affordance entry | ✓ |
| request-payment | Slice-3 admin-actions parenthetical | ✓ |
| void-payment | Slice-3 admin-actions parenthetical | ✓ (fold 2) |
| mark-complete | Slice-3 admin-actions parenthetical | ✓ |

- `update`/`upsert-payment`/`delete-payment` appear by owned behavior, not by literal action name — the payment-schedule editor bullet describes exactly the money and row edits those actions own, which is the sweep's test (a surface home, not a string match) and the same mapping D2's § 3 table accepted.
- `get-client`'s consumer remains conditional on the pass minting a client detail view — D2's note stands unchanged; acceptable direction-depth openness, not a finding.
- Exempt, verified still marked so: `documents generate` (machine-internal, admin regeneration/recovery only, "no routine surface" — CP line 185); webhook / email inbound / health cron / google OAuth (machine-called).
- Beyond the charge's list, the enumeration's other admin actions all have homes too (diligence, not scope-creep): `create-client` → Slice-1 create-client flow; `reset-client-password` → its named sibling entry; `jobs create` → the Slice-1 create-job flow entry. No orphan anywhere in the admin-facing set.

**Sweep result: clean — zero admin-facing actions without a surface home.**

## 3. Ranked findings

None. Both folds fully landed; the sweep found no orphan; nothing read contradicts the landmines ledger, a locked decision, or a tracked item. (D2-3, `lane: C`, was folded per the IMPLEMENT header — the rewrite-map coverage claim — and is C's to confirm, not re-verified here.)

## 4. The single most important contract risk

**Concentration at the Slice-1 seam-pin — a discipline risk, not a doc gap.** With the enumeration↔inventory mapping now closed in both directions, everything envelope-class funnels to one deliverable: the list/get/write envelopes, the `jobs get` events-embed shape, and the schedule-editor read path (D2's agenda note — embedded in `jobs get` vs a dedicated read — still legitimately open) all resolve at the mandate-3 seam-pin, before CD builds. That is the designed venue and it is tracked where it should be — but it means the contract's remaining integrity rests on the seam-pin drafter enumerating those items deliberately rather than defaulting any of them. The mitigation already exists in the docs (mandate 3's never-invented-ad-hoc rule + the agenda note); it needs following, not another pass.

## 5. Verdict

**CONTRACT READY** — this certifies doc-coherence + seam-draftability ONLY; wiring itself is proven later at seam-pin, Slice-0 execution, and the first CD integration lap. Both D2 residues are confirmed landed with no half-landing, the cross-reference resolves true on both sides, and the admin-facing sweep is clean — the D lane's interface-contract charge has nothing further to re-verify at this depth.
