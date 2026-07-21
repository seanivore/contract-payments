# v8.1.2 Gap Review — Angle D, pass D2 (interface contract — scoped re-run)

**Reviewed**: `assets/docs/CONTRACT_PAYMENTS.md` (v8.1.2, § API Surface + lifecycle + § Email Architecture) → `assets/docs/archive/v8_1/v8_1_2_IMPLEMENT.md` (header, locked decisions, Phase 0.1 rewrite map + migration SQL, Slices 1–4 direction section) → `v8_1_2_ADDENDUM_DESIGN.md` (all) → `v8_1_0_GAP_REVIEW_D.md` (the round-1 record, for F1–F14 definitions and the two blocked-surface verdicts).
**Charge**: D2 scoped re-run only — (1) confirm/deny F1–F14 as landed, (2) re-verdict the two round-1-blocked Slice-1 surfaces (admin dashboard, payment-schedule editor), (3) narrow fresh hunt over the folded enumeration. The full surfaces×endpoints matrix and the full lifecycle/send walks were NOT re-run — round 1's clean rows stand; the narrowing is deliberate per the charge.
**Method note**: every verdict below was checked against the current doc text, not the fold claims in the IMPLEMENT header; the one deny was verified mechanically (a case-insensitive grep for `open.to.client` over the addendum returns nothing).

---

## 1. Fold confirmations — F1–F14 (charge 1)

| Fold | Verdict | Landed at |
| --- | --- | --- |
| F1 list/get-client | **CONFIRM** | CP `auth` line + IMPLEMENT Slice 1 |
| F2 update + upsert/delete-payment | **CONFIRM** | CP `jobs` line + IMPLEMENT Slice 1 |
| F3 open-to-client (3 legs) | **DENY — half-landed** | 2 of 3 legs; see below |
| F4 cancel | **CONFIRM** | CP `jobs` line + IMPLEMENT Slice 1 |
| F5 void-payment | **CONFIRM** | CP `jobs` line + IMPLEMENT Slice 3 |
| F6 jobs-get events read-side | **CONFIRM** | CP `jobs get` + IMPLEMENT Slice 1 |
| F7 activate-signing affordance | **CONFIRM** | addendum Slice-2 bullet (leads it) |
| F8 prefab-library code home | **CONFIRM** | IMPLEMENT Slice 2 + addendum cross-ref |
| F9 pay-page payload on create-session | **CONFIRM** | CP `checkout` line + IMPLEMENT Slice 3 |
| F10 generate machine-internal | **CONFIRM** | CP `documents` line |
| F11 temp password server-mint/once | **CONFIRM** | IMPLEMENT Slice 1 |
| F12 catalog-before-CD-handoff | **CONFIRM** | IMPLEMENT Slice 1 + addendum mandate 3 |
| F13 envelope seam-pin rule | **CONFIRM** | addendum mandate 3 |
| F14 cancellation-sends-nothing | **CONFIRM** | CP send inventory + IMPLEMENT Slice 1 |

Per-fold evidence, half-landing test applied to each (action named ↔ consuming surface served, both directions):

- **F1 — CONFIRM.** CP § API Surface `auth` now enumerates `list-clients / get-client` with all three consuming surfaces in the same parenthetical (dashboard client list, create-job picker, reset affordance) plus the zero-job-client requirement; IMPLEMENT Slice 1 carries the matching text with "no other action serves them" and envelopes-at-seam-pin. All three surfaces from round-1 orphan A#1 are served. Not a half-landing in either direction.
- **F2 — CONFIRM.** Both docs enumerate `update` (job money — `total_cents`/`discount_cents`) + `upsert-payment`/`delete-payment` (booking payment + every milestone row), and both state the existence-is-contract / shapes-are-the-pass's split explicitly. The consuming surface (payment-schedule editor) was already in the addendum; the writes now have owners. Round-1 orphan A#2 closed.
- **F3 — DENY (half-landed).** Leg 1, the `open-to-client` action in CP's `jobs` enumeration with actor + transition + email: landed. Leg 2, the invitation row in CP § Email Architecture's send inventory ("open-to-client invitation … no password, credential delivery is out-of-band"): landed. Leg 3, the affordance named in the addendum: **not landed** — the addendum's Slice-1 bullet names eight surfaces and none carries open-to-client; the string does not appear anywhere in the addendum. Compounding it, IMPLEMENT Slice 1 asserts "the action is `open-to-client` on `/api/jobs` (in CP's enumeration + send inventory; **its home affordance is named in the addendum**, placed by the design pass)" — a cross-reference that does not resolve. This is exactly the deny-class the charge defines: the action is enumerated but no inventoried surface serves it, so the lifecycle's `draft → negotiating` transition is still not drivable through any surface a Slice-1 drafter would draft. See finding D2-1.
- **F4 — CONFIRM.** `cancel` in CP's enumeration (admin, any state except `complete`, terminal, bulk-voids per the lifecycle); IMPLEMENT Slice 1 names it with full semantics matching locked decision 13; the addendum's surface line ("job cancellation lives on this screen's job too") predates the fold and still serves it. Round-1 lifecycle row 8's missing endpoint closed.
- **F5 — CONFIRM.** `void-payment` in CP's enumeration, Slice-3-marked, with the pending/requested-only + paired-adjustment semantics; IMPLEMENT Slice 3 details it (and adds the sessions-expire rule for void/cancel — consistent with landmine 2's 24h session life). The charge's F5 test is enumeration: passed. A surface-side one-word gap is noted separately (finding D2-2), below the deny bar.
- **F6 — CONFIRM.** CP: `get (embeds the job's recent events rows — the change-history read side; envelope at the Slice-1 seam-pin)`; IMPLEMENT Slice 1: "read side owned too … so the review UX can show what changed." Round-1 orphan A#6 closed; the section-DELETE tracked item's events-reachability dependency is now grounded.
- **F7 — CONFIRM.** The addendum's Slice-2 bullet now leads with "admin activate-signing affordance … lives on the admin's job/contract view, exact placement the design pass's call." Round-1 orphan B's `activate-signing` row closed — this is the shape F3's leg 3 should have taken.
- **F8 — CONFIRM.** IMPLEMENT Slice 2 names the code-module home (`api/_lib/contract-sections-library.ts`, mirroring the field-catalog pattern, seeds job creation) and explicitly leaves the admin-authoring-screen question to the Slice-2 design pass, stating the addendum's "prefab-library authoring surface" resolves to whichever the pass picks. The addendum's phrase now carries "per IMPLEMENT Slice 2." The residual surface-vs-module framing tension is resolved by the stated conflict rule (IMPLEMENT wins) plus the explicit resolution clause — coherent, not a half-landing.
- **F9 — CONFIRM.** CP's `checkout` line and IMPLEMENT Slice 3 both state the display payload (amount, remaining balance, discount line) rides create-session's response alongside the client_secret, no separate read action, exact shape at Slice-3 detailing. The two docs are aligned verbatim on ownership (the header's post-fold breadth note says CP's line was aligned — verified true).
- **F10 — CONFIRM.** CP marks `generate` machine-internal (called inside activate-signing / sign / mark-complete), exposed only for admin regeneration/recovery, no routine surface — precisely the disposition round 1 asked for.
- **F11 — CONFIRM.** IMPLEMENT Slice 1: temp password "server-minted and returned once in the create/reset response, displayed ONCE" — covers both create-client and the reset sibling in one clause; the out-of-band delivery rule sits adjacent so no drafter infers an emailed credential.
- **F12 — CONFIRM.** IMPLEMENT Slice 1: "The catalog is authored BEFORE the CD handoff — it is part of the contract seam" with the concrete `data.js`/field_key rationale; addendum mandate 3 carries the matching "alongside the field catalog which is authored before the handoff."
- **F13 — CONFIRM.** Addendum mandate 3: envelopes pinned in `data-flow.md` at the Slice-1 seam-pin, BEFORE CD builds, never invented ad hoc by the packet drafter. This is the clause both § 2 re-verdicts lean on.
- **F14 — CONFIRM.** CP send inventory: "(Cancellation deliberately sends nothing — admin communicates out-of-band.)"; IMPLEMENT Slice 1 states it as deliberate with the pass-may-revisit note. The round-1 flag is resolved as intentional-and-stated.

**Score: 13 CONFIRM · 1 DENY (F3, one-clause fix).**

## 2. Handoff-executable re-verdicts — the two round-1-blocked surfaces (charge 2)

- **Admin dashboard — DRAFTABLE NOW.** The round-1 blocker (no client read to mock) is gone: `auth list-clients` serves the client list (entity fields field-exact from the `clients` migration SQL), `jobs list` the job list, and the just-created-zero-job-client behavior is stated in both docs. The round-1 secondary inventions — the list envelope, whether job rows join client name — are envelope-class and now covered by addendum mandate 3: they are named seam-pin deliverables pinned in `data-flow.md` before CD builds, which is the exact condition round 1 set for envelope-level openness to be acceptable. Nothing remains that a drafter would have to invent.
- **Payment-schedule editor — DRAFTABLE NOW.** The round-1 blockers (no owning write actions; no cancel) are gone: `update` owns the money, `upsert-payment`/`delete-payment` own the rows, `cancel` owns the job kill, each with existence-is-contract stated and shapes assigned to the Slice-1 design pass. Row shapes are field-exact from the `payment_requests` SQL (`amount_cents`, `kind`, `milestone`, `trigger_type`, `due_date`, `position`, `status`); money from `jobs.total_cents`/`discount_cents`; the running sum stays client-computed; the kind-enum mapping remains tracked as a design-pass input (not a finding, unchanged). Write-request/response envelopes fall under the mandate-3 seam-pin rule. One seam-pin agenda note (not a finding, not a blocker): the editor's **read** path — whether the schedule rows arrive embedded in `jobs get` or via a dedicated read — is unstated; it is envelope-class (entity shape fixed, transport open) and resolves at the same seam-pin as the other envelopes, but the seam-pin drafter should treat it as an explicit line item so it's pinned deliberately rather than defaulted.

## 3. Narrow fresh hunt over the folded enumeration (charge 3)

New actions traced (consumer + lifecycle/send-walk consistency), exemptions unchanged from round 1:

| New action | Consumer | Status |
| --- | --- | --- |
| auth list-clients | dashboard client list · create-job picker · reset affordance | ✓ |
| auth get-client | client detail row/view (conditional — see note) | ✓ w/ note |
| jobs open-to-client | **no inventoried surface** | ⚠ = F3 deny |
| jobs update (money) | payment-schedule editor | ✓ |
| jobs upsert-payment / delete-payment | payment-schedule editor | ✓ |
| jobs cancel | payment-schedule editor's job | ✓ |
| jobs void-payment | admin post-signing payment surface (unlisted there) | ✓ w/ D2-2 |

- **Lifecycle/send contradiction check — none found.** `open-to-client` = `draft → negotiating` + invitation email matches the round-1 lifecycle row 2 and closes the round-1 missing send row; `cancel` matches locked decision 13, the lifecycle's cancelled rules, and F14's no-email statement; the money/schedule actions respect the signing-activation invariant timing and don't collide with the edit-lock design-pass input (money is stated editable "until finalization"); `void-payment`'s paired-adjustment + sessions-expire additions are consistent with decision 13 and landmine 2. All new actions are admin-marked in CP, consistent with the tenant-scoping invariant paragraph. No new action re-opens a tracked item, a landmine, or a locked decision.
- **Note (not a finding) — `get-client`'s consumer is conditional**: it exists only if the Slice-1 design pass mints a client detail view (the addendum's reset line already carries the latitude — "an action off the client list or detail row"). Acceptable direction-depth openness; the pass may collapse it into `list-clients` at detailing with no contract harm.
- **Cross-lane, `lane: C`, LOW — starting rewrite map vs the grown enumeration.** Phase 0.1's `vercel.json` self-describes as covering "every path Slice 0 visits plus the known Slice 1–3 shapes" and now carries the folded inert `reset-client-password` entry — but none of the other eight newly-enumerated actions. Nothing breaks (`?_action=` direct calls work without a rewrite, and the map is documented as grown at slice detailing), but the "known Slice 1–3 shapes" clause is now stale relative to the enumeration it sits beside: a Slice-1 detailer could read the map as the authoritative pretty-path set. Fix is either one wording touch ("a starting subset — grown at each slice's detailing") or adding the inert entries then; flagged, not asserted, since routing behavior is lane C's walk.

## 4. Ranked findings

**D2-1 — MED — F3 half-landed: the open-to-client affordance is not in the addendum, and the IMPLEMENT says it is.** Location: `v8_1_2_ADDENDUM_DESIGN.md` Slice-1 bullet (omission) + `v8_1_2_IMPLEMENT.md` Slice 1, the clause "its home affordance is named in the addendum" (dangling cross-reference). The action and its email landed; the surface leg didn't — so the admin still cannot drive `draft → negotiating` through any inventoried surface, and a Slice-1 packet drafter following the IMPLEMENT's pointer will trust a resolution that doesn't exist. Concrete fix (one clause, F7's pattern): add to the addendum's Slice-1 bullet an **admin open-to-client affordance** entry — "the action that opens a draft job to the client (`draft → negotiating` + invitation email); lives in the admin's job context (dashboard job row or contract-details header), exact placement the design pass's call." The IMPLEMENT clause then becomes true as written; no IMPLEMENT edit needed.

**D2-2 — LOW — `void-payment` missing from the addendum's Slice-3 admin-actions parenthetical.** Location: `v8_1_2_ADDENDUM_DESIGN.md` Slice-3 bullet — the admin post-signing payment surface lists "(`request-payment` firing on manual-trigger rows, `mark-complete`)" but not `void-payment`, which the same surface must carry (it is admin-only and post-signing-relevant per the paired-adjustment rule). Fix: add `void-payment` to that parenthetical — one word; the surface-or-doubled-editor question it feeds is already named there.

**D2-3 — LOW — `lane: C` — the Phase 0.1 starting-map description is stale relative to the folded enumeration** (detail in § 3). Fix: one wording touch in the map's parenthetical, or the inert entries at Slice-1 detailing.

No other findings. Nothing read contradicts the landmines ledger or a locked decision.

## 5. The single most important contract risk

**The dangling cross-reference in D2-1 — a false assertion is worse than the omission it papers over.** Round 1's headline risk was symmetric omission (both inventories missing the same actions, so comparisons pass clean). The fold closed that class everywhere except one leg — and replaced the omission with a pointer that claims the leg landed. That's the more dangerous artifact: a drafter or a future gap pass following "its home affordance is named in the addendum" will check the box without looking, reintroducing the exact invented-affordance risk the fold existed to close, on the one transition (`draft → negotiating`) that starts every client-facing flow. One clause in the addendum defuses it entirely.

## 6. Verdict

**NEEDS ANOTHER PASS (NARROW)** — a single MED half-landing (one clause in the addendum's Slice-1 bullet, plus its now-self-healing IMPLEMENT cross-ref) and two LOW one-liners; F1/F2/F4–F14 are confirmed landed, both round-1-blocked surfaces are draftable now, and the fresh hunt found no new orphan and no walk contradiction — the re-verify scope is exactly the three fix sites named above.
