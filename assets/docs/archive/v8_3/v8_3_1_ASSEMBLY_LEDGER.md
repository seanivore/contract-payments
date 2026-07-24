# v8.3.1 Assembly Ledger — the reconcile pass works this to ZERO (then removes the IMPLEMENT's ASSEMBLED banner)

**What this is.** Six peer authors wrote the Slice-1 phases + template round work in parallel against the pinned skeleton (2026-07-24). Their sections are spliced into `v8_3_1_IMPLEMENT.md` / `v8_3_1_ADDENDUM_TESTING.md` as delivered; `v8_3_1_TEMPLATES_ROUNDWORK.md` holds the template proposals (unapplied — most await Sean's batch). Every known cross-peer seam, table addition, inventory addition, packet edit, owner decision, and needs-verify is enumerated HERE. The reconcile pass (next session, before the self-review loop) resolves each item in order §B → §C → §A → §E-answers → §D → §G, ticking as it goes. Nothing on this list is optional; an item that turns out moot is ticked with a one-line reason.

## A. Cross-peer interface reconciles (doc bugs by construction — parallel authorship; fix, don't debate)

- [ ] **A1** Phase 1.1 composes shipped `requireUser` + inline gates; Phase 1.0 authored `requireAdmin`/`requireClient`/`requireJobAccess` returning `GateFail` results; Phase 1.2 §1.2.1 pins signatures it compiles against. Converge ALL handlers on 1.0's authored helpers (mechanical swap in 1.1; diff 1.2/1.3's assumed signatures against 1.0's actual file).
- [ ] **A2** Gate ordering pin (1.1): `password_change_required` fires BEFORE `admin_only` (blanket pre-gate). Assert 1.0's helper composition produces this and 1.2/1.3/1.4 handlers inherit it.
- [ ] **A3** `cancel_job_tx` — 1.2 pinned `(p_job_id, p_actor)` + return shape + internal complete-guard + `P0409`; 1.3's `cancel` calls it. Diff the two specs line-level (args, return keys, event semantics `status_changed{from,to,voided_payment_ids}`).
- [ ] **A4** Signatures 1.3/1.4 ASSUMED from 1.0 (`appendEvent`, `computeScheduleSummary`, `sendEmail`, `changeReviewEmail`) — diff against 1.0's authored files; fix call sites, not the foundation.
- [ ] **A5** Revert event treatment: does the ninth-transition revert append `status_changed` alongside the content event? 1.2's tx and 1.3's money handler must do the IDENTICAL thing (1.3 said "mirror 1.2" — verify the mirror).
- [ ] **A6** Money-write atomicity posture: 1.3 wrote money+revert as one row-update with event-second ordering; 1.2 asked whether `update_money_tx` should join the migration (the skeleton's own atomicity principle says compound = RPC; money = jobs row + event + possible status revert = 3 writes). Pick ONE posture and state why (lean: add `update_money_tx` — consistency beats cleverness; cheap since the migration exists).
- [ ] **A7** `CONTRACTOR_LEGAL_NAME_DEFAULT`: 1.0 exports a TS constant cross-commented with the schema default; 1.2's `create_job_with_seed` may seed from the inserted job row instead. ONE home.
- [ ] **A8** Admin-recipient address: pin `sean@august.style` for admin-facing sends (`contract_agreed`, admin digests) — 1.2 proposed the `ADMIN_NOTIFY_EMAIL` const, 1.4 independently chose it (a subdomain To would self-loop through our own Worker). Reconcile with the standing BCC rule (To == BCC on admin sends → suppress the duplicate or accept it; pick + state).
- [ ] **A9** Email casing: 1.1 lowercases at create; confirm 1.4's inbound from-addr matching lowercases too.
- [ ] **A10** `change_review` template_key: minted by 1.0, consumed by 1.4 + the gate curls — confirm the exact string everywhere + queue the packet pin (D4).
- [ ] **A11** Shipped `auth.ts`'s non-canonical `unknown action` string — align to the canonical table in 1.1's rewrite (`400 invalid_input` unless the table gains `unknown_action`).
- [ ] **A12** 1.1's Verification re-mints the admin JWT per command; the gate curls (testing §A) mint once under `GATE_` records — both valid; make the IMPLEMENT's verify blocks and the addendum's gate consistent in style or state the difference once.

## B. Canonical-error-table additions (skeleton edit FIRST — codes are law)

- [ ] **B1** ADD `500 internal` — `{error:"internal"}`, no detail (all four backend peers require it).
- [ ] **B2** Duplicate email on create-client: pick `409 email_in_use` (recommended — the UI wants a distinct signal) vs 1.1's provisional `400 invalid_input`; propagate to 1.1's handler + testing negatives.
- [ ] **B3** `agree` called at a non-agreeable status (draft/signing+): 1.2 provisionally used `400 invalid_input`; decide whether it deserves a named code (candidates: reuse `423 edit_locked` for signing+, `409` family for draft) and propagate.
- [ ] **B4** Token-preservation codes (roundwork item 3 proposes three `422` codes) — land WITH the §2g fold (E-answers first).
- [ ] **B5** Re-cancel of a cancelled job: 1.3 pinned idempotent-success (made-and-flagged); confirm and make testing assert exactly that.

## C. Inventory additions (skeleton's file/action inventory update)

- [ ] **C1** **NEW ACTION `jobs?_action=list`** — the client portal has NO way to list its own jobs (found by the testing peer; a true shared-omission gap). Needs: skeleton inventory 13→14 actions, a seam envelope (draft it into the D-batch), a Phase 1.2 handler spec (tenant-scoped, non-draft only, admin gets all-or-param'd), Surface 7/brief binds, and a gate-curl step.
- [ ] **C2** `end-session` action on `/api/auth` (1.4 authored it there — ratify the home) + `api/_lib/digest.ts` + the rewritten `health.ts` (idle-gated digest sweep) → inventory + skeleton's session-digest paragraph updated to match the authored mechanism.
- [ ] **C3** Frontend integration modules from 1.5: `assets/js/api-client.js`, `assets/js/address-autocomplete.js`, the inactivity/beacon JS — named in the inventory (PORTABLE-side, CC-authored at 1.5).
- [ ] **C4** `scripts/gen-sections-library.mjs` (1.0's generator) — inventory + a note in ADDENDUM_TEMPLATES §4 that the library TS is generated from §4 (never hand-edited).
- [ ] **C5** The `auth.js` one-line pretty-path login fix riding the `vercel.json` retirement commit (1.4 specced it — make sure it's IN the phase text, not just flagged).

## D. Packet-edit queue (ONE batch; CD is mid-flight on aesthetics only — apply before real surfaces, tell Sean it landed)

- [ ] **D1** Section-CRUD envelopes → `data-flow.md` (1.2 drafted paste-ready).
- [ ] **D2** `jobs list` envelope → `data-flow.md` + brief Surface 7 binds (per C1).
- [ ] **D3** Event vocabulary: add `section_reviewed` (and any other 1.0 `EVENT_TYPES` delta) → `data-flow.md`.
- [ ] **D4** Pin `template_key: "change_review"` → `data-flow.md` + brief Surface 8 (closes the brief's §9 starter entry about the unpinned key).
- [ ] **D5** Brief Surface 8 still says change-review emails "fire from the flag step" — update to the session-digest model (one digest per editing session).
- [ ] **D6** Brief/packet note: the inactivity auto-logout + `end-session` beacon is a required portal/console behavior (CD designs the timeout UX; the beacon JS is CC-side) — add to the architecture line or Surface notes.
- [ ] **D7** IF Sean approves E1 (payment events join CONTENT_CHANGE): update `data-flow.md`'s content-change set + the design-pass banner + `data.js`'s `CONTENT_CHANGE` + brief §6 wording.
- [ ] **D8** IF Sean approves the terms fields (E4): the catalog file gains the new rows (a live packet file — apply with the batch, never silently).

## E. Sean's decision batch (answers fold at reconcile; recommendations first)

- [ ] **E1** **Schedule edits vs agreement (GOALS #2 collision — strongest recommendation of the round):** `payment_upserted`/`payment_deleted` are NOT in the content-change set, so after both parties agree, milestone rows can be re-split/re-dated without re-agreement and still render into the signed contract (the activation invariant only checks the SUM). **Recommend: add both payment events to CONTENT_CHANGE** — a schedule edit at `agreed` reverts to `negotiating` like every other content change. (Amends one settled design-pass line; that's why it's yours.)
- [ ] **E2** Rendered clause numbering: **flat 1–21 in render order (recommended; §2a/§6.6 replacement text drafted in ROUNDWORK)** vs recreating the legacy nested look (1. → 1.2/1.3 → (i)/(ii)) via a grouping map — full decision card in `v8_3_1_TEMPLATES_ROUNDWORK.md` item 1.
- [ ] **E3** `{{payment_schedule}}` line format — your example realized (`Payment k of N — label — $X, due-phrase · $Y remaining.`); confirm or tweak (ROUNDWORK item 2 has the samples).
- [ ] **E4** Adopt the **7 legacy-backed terms fields** (net-days, late fee, day rate, hourly rate, hours threshold, exclusivity period, expense terms — exact list + starters in ROUNDWORK item 6) as negotiable catalog fields with legacy starter values. Recommend: yes.
- [ ] **E5** The **free-adjustment window** — a NEW clause with no legacy source: your example said 30 days; the roundwork drafted 14. Pick the starter + approve the drafted clause text (ROUNDWORK item 6/S3).
- [ ] **E6** The drafted static-frame text blocks (contract preamble/signature frame + invoice static text — previously unreviewable; now §2e-bis in ROUNDWORK): approve, incl. printing `sean@contract.august.style` and keeping the "or kon" nickname line.
- [ ] **E7** One legal-text addition the fidelity pass flagged (the deliverables cross-reference sentence): keep-and-list (recommended) or drop.
- [ ] **E8** Google OAuth callback under the rewrite retirement: **keep the single `/api/google/callback` rewrite (recommended — zero-risk, one line)** vs re-registering `?_action=` URIs in the console.
- [ ] **E9** Digest sweep cron reality (prod cron = the frozen keep-alive deploy): **beacon-only until go-live (recommended; the sweep activates at Slice-4 promotion)** vs refreshing the `main` keep-alive deploy now (needs your main-push sign-off) vs a manual cadence.
- [ ] **E10** GOALS block: no goals notes found in any DEV_RULES copy on this machine — point me at where they were written, or the drafted GOALS block in the IMPLEMENT stands as v1 (it feeds every review prompt).

## F. Made-and-flagged register (peer decisions, reversible, listed so the gate sees them; overturn = normal fold)

`section_write_tx` as a fourth SQL function · position-only section edits count as content changes · the `section_reviewed` event · cancel's single-event semantics (`status_changed{from,to,voided_payment_ids}`) · client envelope IDENTICAL to admin's except `viewer.role` · the post-flip stale-agree CAS re-check · wire `kind` restricted to `deposit|scheduled` · no-op money save emits nothing (no phantom revert) · idempotent re-cancel · metadata-only inbound contract (no MIME parse) · `SESSION_IDLE_MINUTES=30` starter · `requestBaseUrl` off `x-forwarded-host` (no new env var) · the sections library as a GENERATED artifact (`gen-sections-library.mjs` + byte-diff check) · temp password = 4×4 groups, 54-char no-lookalike alphabet, `crypto.randomInt` · Places via the Maps JS `places` library (referrer-keyed path) · gate-run `GATE_`-prefixed `.env.reference` records · Stripe TEST key selected by `sk_test_` VALUE-prefix (a bare `grep -m1` would grab the live key) · transport-failed invite has no in-band resend (`open-to-client` 409s on replay; a `resend-invite` action is a named future option).

## G. Needs-verify roster (consolidate into the IMPLEMENT's § Execution-time verifies at reconcile; each is ALSO flagged at its point of use)

**Closed by this round's live checks (2026-07-24):** Resend payload/bcc/attachments/response · Stripe customers.create params + idempotencyKey + `customers.del()` · Cloudflare Email Workers handler API + wrangler.toml + piped `secret put` + Email Routing rules endpoints · Google Places JS `fetchAutocompleteSuggestions`/`fetchFields` shapes + Essentials field mask · `format_date`/`format_currency` byte-verified against legacy `admin_push.py`.
**Open (verify at execution, flagged inline):** `x-forwarded-host` = requested alias domain · PostgREST 23505 passthrough text + custom `errcode` → `error.code` (V0 probes first) · supabase-js jsonb RPC arg serialization · `moddatetime` on `on conflict do update` · chained `.order().order()` tie-breaks · `supabase migration list --linked` flag shape · `node --experimental-strip-types` on local Node v22 · GoTrue duplicate-email signal + `updateUserById` app_metadata merge-vs-replace + refresh-token revocation on password update · default constraint names `clients_pkey`/`clients_email_key` · `jobs(count)` embed zero-row shape · worker-action `value` semantics + rules-list `tag` vs `id` + `secret put` versioning/ordering + `wrangler deployments list` name + `--config`-relative `main` path · routing-rules API path for the subdomain-scoped address · Maps JS bootstrap-loader currency + REST-with-referrer-CORS alternative + `region` param naming + SKU price re-check · timezone pin (America/New_York proposed) + TS date-split UTC trap + `replaceAllText` across styled runs + U+2212 font support + spell-out helper bound (0–31) + the invoice's Stripe-methods blurb vs the real Slice-3 method set · Google console tolerance for query-string redirect URIs (only if E8 chooses re-registration).

## H. Reconcile-pass procedure (next session, clean context)

1. Work §B then §C (the skeleton is law — fix the law first), then §A (interface diffs, mechanical), folding edits directly into the spliced phases.
2. Take Sean's §E answers (batched in-chat) → fold E1–E9 (templates edits apply from ROUNDWORK's paste-ready blocks; D7/D8 ride only if approved).
3. Apply §D as ONE packet batch (+ tell Sean the packet updated — he may be mid-CD).
4. Rebuild the IMPLEMENT's § Execution-time verifies from §G; sweep ROUNDWORK's P1–P6 pin fixes + §2e-bis into the templates addendum; tick every ROUND WORK masthead item or point it at its pending E-card.
5. Delete the ASSEMBLED banner; patch-bump if DEV_RULES cadence calls for it; commit per file; THEN the clean self-read + the two breadth subagents per fold round until dry; THEN `v8_3_x_REVIEW_PROMPTS.md`.
