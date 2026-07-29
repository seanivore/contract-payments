# v8.4.1 — Functionality Design Pass: The Notification Layer (one mechanism, end to end)

**Date**: 2026-07-28 · **Status**: DESIGN PASS — feeds the v8.4.1 fold. Written against the v8.4.0 set (now renamed `v8_4_1_*` with this fold applied) — the guide + the three lockstep addenda + `packet/` as assembled at `dev @ ba6d545`; nothing here is code — every change lands through §3's ripple map.

**The three faults this resolves.** Email + review flags IS the product's entire coordination mechanism (the brief says so, and the KILL list forbids any other), and the v8.4.0 layer is wrong in three directions at once: **it fires when it must not** (the completing `agree` emails the admin even when the admin is the one who just clicked it, while repeat sweeps re-narrate history the flip already settled), **it is silent when it must fire** (three of the four `agree` outcomes notify nobody, and the pure-approval session — the normal happy ending, where a party approves everything and presses done — produces ZERO digest because approvals are not content changes), and **it speaks in database identifiers** (`Section "governing_law" edited`, `custom_a7k3m2p9` in a client's inbox, money as raw cents, `money_changed` with no detail at all). This pass designs the layer as ONE mechanism — three transactional lifecycle emails plus one per-session digest — with a single digest-worthy vocabulary, a single rendering ruleset that never leaks an internal name, and a per-audience voice. Locked decisions 1–13 are untouched; the beacon/cron transport (Phase 1.4.e), the `end-session` home, the stamp columns, and E9's cadence all STAND — this pass decides what the mechanism says, when it speaks beyond the current triggers, and to whom.

---

## §1 The design

**What stands unchanged (the foundation this builds on).** One digest email per editing session per party per job (Sean 2026-07-24); session close = the `end-session` beacon on `/api/auth` (explicit logout AND the inactivity auto-logout) with the idle-gated daily cron as belt-and-braces (E9: beacon-only during dev, the keep-alive cron at go-live); tracking = `jobs.admin_last_notified_at` / `jobs.client_last_notified_at`, send-then-stamp, stamp-to-newest-covered; `open-to-client` stamps `client_last_notified_at` in the same atomic write; every outbound send BCCs `sean@august.style` with the duplicate suppressed when To == BCC; admin-facing sends go To `ADMIN_NOTIFY_EMAIL` (`sean@august.style`, never the subdomain — the self-loop rule); no credential ever rides an email; `cancel` sends nothing (locked decision 13). Every decision below composes WITH that foundation; none reopens it.

### N1 — The complete notification surface is four emails, in two kinds; no fifth channel exists

Slice 1 sends **nine** template kinds. Four are the negotiation layer designed in this pass: **`invite`** (transactional, on `open-to-client`), **`change_review`** (the per-session digest — the only recurring negotiation email), **`contract_agreed`** (transactional, to the admin, on the flip to `agreed`), and **`contract_agreed_client`** (transactional, to the client, on the same flip). Five are the auth/onboarding layer added by **design pass v8.4.2**, which AMENDS this decision: **`client_setup`** (the 12-day setup link), **`client_setup_reminder`** (the day-8 firmer re-send), **`setup_complete`** (the welcome that proves the client's chosen address receives mail), **`password_reset`** (self-service recovery), and **`client_setup_alert`** (admin-facing: expired · bounced · identity-check burned). **The "no fifth channel" rule stands and always meant this**: there is no in-app notification centre, no unread badge, no toast stack, and no recurring cadence beyond the per-session digest and the onboarding cadence — the brief's KILL list is untouched. *Rationale*: goal 1 (one polished platform, boring underneath) and the brief's own line that flags + email are the entire coordination mechanism — coordination gaps are closed by making these emails say the right things at the right moments, never by inventing a channel. *(Goals 1, 3.)*

### N2 — What a digest-worthy session is: the closer's negotiation ACTIONS, not just content changes

The digest covers everything the closing party DID that the other party must hear about: the nine `CONTENT_CHANGE` types **plus `field_reviewed`, `section_reviewed`** (approvals — exactly what unblocks agreement) **and `agreed`** (the done-declaration). Reading is never digest-worthy: a session of pure browsing sends nothing. `status_changed` is queried but render-gated (N6) and never counts toward the send decision. The one definition lives beside `CONTENT_CHANGE` in `events.ts` as **`DIGEST_EVENTS` (13 members)**.

**[Made-and-flagged, reversible — the E9 restatement.]** E9's letter reads "no changes → no email"; this pass re-scopes "changes" to "digest-worthy actions" so the pure-approval session — the client approving everything Sean proposed and pressing done — finally tells Sean the negotiation moved. E9's spirit is untouched and restated as LAW: **no digest-worthy ACTION by the closing party → NO email**, and there is never a daily email for its own sake. The alternative (keeping approvals silent and bolting a separate "they approved" email on) would split one session into two emails and violate the one-digest-per-session pin, so it is rejected. *(Goals 2 — the change history is legible; 4 — Sean must learn "what needs me" from his inbox; the whole-product bullet "Notification is per session, not per keystroke".)*

### N3 — The four `agree` outcomes: first agrees ride the digest; the completing flip emails BOTH parties immediately

- **Client agrees first** (`awaiting: other_party`): no immediate email. The `agreed` event rides the client's session digest to the admin as the distinguished **done line** (N9) — "Dana Reyes is done making edits" — alongside whatever else the session did. *Why digest, not transactional*: a one-sided done is the same class as an edit (one party's posture, revocable by their own next keystroke), and the session digest is precisely the pinned cadence for that class; an immediate send would re-open per-action email by the back door.
- **Admin agrees first**: symmetric — the done line rides the admin's session digest to the client.
- **The completing flip — by EITHER party**: transactional, immediate, to BOTH: the admin gets **`contract_agreed`** (unchanged copy — his finalize to-do; kept even when he is the completer, because the email is the durable workwear record of the activate-signing obligation and one unconditional path cannot misfire on a who-clicked branch), and the client gets **`contract_agreed_client`** (NEW — the milestone confirmation: terms are settled, nothing is needed from you, the signature copy arrives by email). *Why transactional*: the flip is a bilateral state change to a legal instrument — the milestone moment of goal 2's "'final' means both parties assented" — and milestone confirmations are the paper trail both sides expect; it happens at most once per flip, so it cannot train anyone to ignore email. A re-flip after a revert re-sends the pair — each flip is genuinely news. *(Goals 2, 3, 4.)*
- **The flip stamps both digest columns.** In the same `agree` handler, after the two sends, `admin_last_notified_at` AND `client_last_notified_at` advance to now: both parties just assented to the exact current state, so everything before the flip is by definition seen — no post-flip digest may re-narrate pre-flip history (that is the fires-when-it-must-not half of the fault). Same posture as `open-to-client`'s stamp-in-write; same accepted email-failure posture as the invite (the stamp advances regardless of transport result — `email_log` carries the failure). *(Goal 5 — one source of truth for "notified"; the fix for redundant re-telling.)*

### N4 — Approvals coalesce into ONE digest row

All `field_reviewed`/`section_reviewed` events in the window collapse into a single row: `Approved your change to <label>` (one) or `Approved N of your changes` with the display names in the detail (first six, then `+k more`). *Rationale*: the recipient's question is "which of my proposals landed" — a compact roll-up answers it; per-item rows would visually drown the actual edits, and approvals carry no reasoning to preserve. Approvals never count toward the subject's review count (N9) — they demand nothing of the recipient. *(Goal 3.)*

### N5 — Same-key coalescing: every digest row is the session's NET effect, and nothing is ever omitted

Within one window, repeated events against the same target merge: `field_changed` per `field_key` (first `old_value` → last `new_value`, latest reasoning), `section_changed` per `section_key` (net renamed/text-updated/moved flags), `money_changed` (first `old` → last `new`), `payment_upserted`/`payment_deleted` per `payment_id` (created / updated / removed / added-then-removed as net verdicts). A net no-op renders `edited and restored (no net change)` — **never dropped**, because the write may have left a live review flag and an email that undercounts the in-app list would look broken. Rejects, adds, and deletes stay standalone rows (each is its own speech act). *Rationale*: the admin building a schedule saves row by row and the client fixing a typo edits twice — narrating keystroke churn is per-edit email wearing a digest costume. *(Goal 3; the whole-product cadence bullet.)*

### N6 — The reopened notice: a revert of an agreed contract is called out, from the query-only `status_changed`

When the window contains a `status_changed { from: 'agreed', to: 'negotiating' }` authored by the closer (every in-tx revert stamps the closer as actor; the `stale_agree_guard` system revert has actor `system` and is invisible here by construction), the digest carries one distinguished notice: *"This contract had been marked done by both of you — the changes below reopen it, so you'll each confirm you're done again once everything is settled."* `status_changed` renders ONLY this way — never as a generic row, never alone sufficient to send (it cannot occur without its same-transaction content event anyway). *Rationale*: the revert is the single most confusing moment in the flow (the brief demands it "never look like a glitch" in-app); the email face needs the same care. *(Goals 2, 3.)*

### N7 — Rendering never leaks an internal name; titles ride the event payloads; money has ONE formatter

Three mechanical guarantees, each with one home:

- **Section titles enter the payloads at write time.** `section_write_tx`'s `section_changed` payload gains an unconditional `title` (the row's post-write title), and `review_reject_tx`'s `section_rejected` payload gains `title` in both branches (the section row is already in scope in the SQL; the data was being dropped). `section_added`/`section_deleted`/`section_reviewed` already carry titles. The digest renders titles, with the generic fallback `a section` — a raw `section_key` (library or `custom_…`) never reaches an email under any input. Fields render their catalog `label`, fallback `a contract field`.
- **Money renders through `formatCents` in `api/_lib/money.ts`** — `$X,XXX.XX`, ASCII `$`, comma thousands, always two decimals, byte-matching the legacy `admin_push.py` port pinned in the templates addendum. Slice 2's `format_currency` IS this function (one home, so a digest line and a signed PDF can never disagree on a money string). Date-typed field values matching `YYYY-MM-DD` render `%B %d, %Y` by string-split (Templates NV2's no-`new Date()` discipline); free-text date values echo verbatim — a truthful echo beats a wrong parse.
- **`money_changed` gets a real detail** (N11), and payment rows render label + amount + a short due phrase (N12). *(Goal 3 — "nothing that smells like an internal tool leaks to a client"; goal 5 — money strings from one function.)*

### N8 — Sweep and beacon scope: `status IN ('negotiating', 'agreed')`

Replaces `.neq('status', 'draft')`. Per state: **draft** — excluded (existing fold; the invite is that transition's notification). **negotiating** — the live case. **agreed** — stays IN scope, and is a structural no-op: the flip stamped both columns (N3), so an agreed job's window is empty; it must stay in scope because a revert makes the job `negotiating` again and the reverting session's digest must not be lost. **signing+** — excluded: the job is write-frozen (no digest-worthy event can occur), and the Slice-2 signing package is that transition's own communication. **cancelled** — excluded: locked decision 13 pins cancellation as out-of-band silence, and a digest about a job the admin just killed is noise about a dead thing. **complete** — excluded: nothing can change. One `.in(…)` covers beacon and cron alike (both ride `runDigestSweep`). *(Goals 3, 7 — no wasted sends; decision 13 preserved by construction.)*

### N9 — One rendering vocabulary, two audiences: where the voice actually differs

The digest body is audience-neutral by construction (rows are written recipient-relative — "Declined **your** change…"; money/schedule rows only ever appear client-bound because only the admin authors them). The audience-specific parts are pinned:

- **The done line** (rendered only while the declaration still stands — the closer's latest `agreed` postdates the job's last content change globally AND the job has not already flipped): to the **admin**: *"Dana Reyes is done making edits. Once you're done too, the contract is ready to finalize."* To the **client**: *"Sean is done making edits. Review the changes, and when everything reads right, press "I'm done making edits" — that's what makes the contract final for both of you."* A done-declaration the closer staled with their own later edits renders nothing (the edits speak for themselves).
- **Subjects** (the count `n` = review-demanding content rows after coalescing; approvals never count): done + changes → `<counterparty> is done — <n> change(s) to review — <job>`; done only → `<counterparty> is done making edits — <job>`; changes only → `<n> change(s) to review — <job>` (unchanged); approvals only → `<counterparty> approved your changes — <job>`.
- **The flip pair** is inherently per-audience (N3). The CTA label: `Review the change(s)` when `n > 0`, else `Open the contract`; both link to the app root — the portal/console lands the viewer where the review list greets them (deep links are out of scope, §4, and no email copy promises one). *(Goals 3, 4.)*

### N10 — The deliberate silences, restated so no reviewer reads them as gaps

**`cancel`** sends nothing (locked decision 13 — terminal, out-of-band). **Credentials** never ride email (locked decision 3; create-client and reset-client-password send nothing). **Per-edit** sends do not exist — `update-fields`, `review-change` (both verbs), the three section actions, `update` (money), and the payment actions all send nothing inline; the digest is their voice. **Drafts** are never digested. **`opened_to_client` and `job_created`** never render in a digest (the invite is open-to-client's notification; creation is admin-internal). **The re-scan of a dead-but-unrenderable window is accepted**: a window that composes to nothing (possible only when the closer's lone action was a since-staled done-declaration) is skipped without stamping and harmlessly re-composes to nothing on later sweeps — no stamp-without-send path exists, keeping the at-least-once posture single-shaped. **Worst-case latency is accepted**: a party who agrees and then neither logs out nor idles is covered by the next daily cron (the session-cadence doctrine, E9). *(Goals 3, 7.)*

### N11 — What `money_changed` says

Label: **`Project pricing updated`** (replaces the misleading `Payment terms updated` — "payment terms" collides with the negotiable terms FIELDS). Detail: the changed components and always the binding bottom line — `Subtotal $5,000.00 → $6,000.00 · Total due $4,500.00 → $5,400.00` (Discount included when it changed); a net no-op renders per N5. *Rationale*: the client must assent to this number (goal 2); `Total due` is what prints as `{{total_due}}` on the contract, so the email names the same figure the document will. *(Goals 2, 3, 5.)*

### N12 — What schedule rows say

Per net verdict (N5): **added** — `Payment added — <label>` / `$1,500.00, due September 01, 2026`; **updated** — `Payment updated — <label>` / the changed parts (`$1,500.00 → $2,000.00 · due on request → due September 01, 2026 · renamed from "…"`); **removed** — `Payment removed — <label>` / the amount; **added, then removed** — one row, `no net change to the schedule`. `<label>` = `milestone`, falling back to `Booking payment` (deposit) else `Payment <position>` (the invoice's own standalone-slot rule, §3 of the templates addendum). Email due phrases are the deliberate SHORT forms — `due on signing` / `due <Month DD, YYYY>` / `due on request` — briefer than the contract's §2c phrase (`due on request when the milestone is reached`), because an email detail line is glanced, not signed; the two vocabularies share the date format so they can never disagree on a date. *(Goals 2, 3.)*

---

## §2 The rendering rules — every event type, exact formats, worked examples

All 15 event types, with the digest line each produces. Lines are recipient-relative; unless a per-audience variant is shown, the admin-bound and client-bound lines are identical except names. `label` / `detail` / `reasoning` are the `DigestChange` row parts; reasoning always renders as its own quoted italic line when present. Formatting: money via `formatCents`, dates via the `%B %d, %Y` string-split, values truncated at 60 chars with `…`, null/empty as `—`.

- **`job_created`** — never renders (not in `DIGEST_EVENTS`; creation is admin-internal).
- **`opened_to_client`** — never renders (the invite email is this transition's notification).
- **`field_changed`** (coalesced per `field_key`) — label = the catalog label; detail = `<old> → <new>` per-type formatted; reasoning = the run's latest.
  - Both audiences: `Net payment window (days)` / `7 → 10` / *"10 days matches our AP run; 7 is too tight."*
  - Money-typed: `Late fee, per repeat window` / `$150.00 → $200.00` — never `15000 → 20000`.
  - Date-typed: `Work start date` / `— → September 01, 2026`.
  - Net no-op: `Client business name` / `edited and restored (no net change)`.
- **`field_reviewed`** (coalesced into the approvals row, N4) — one: `Approved your change to Net payment window (days)`; many: `Approved 3 of your changes` / `Net payment window (days) · Late fee, per repeat window · the "Revisions" section`.
- **`field_rejected`** — label `Declined your change to <label>`; detail `restored to <formatted restored_value>`; reasoning (always present — required on every reject).
  - To the client: `Declined your change to Deliverables` / `restored to —` / *"Scope was one site only — templates were not discussed."*
  - To the admin: `Declined your change to Revision day rate` / `restored to $435.00` / *"The day-rate increase wasn't what we discussed on the call."*
- **`section_added`** — label `New section: "<title>"`; no detail (the portal is one click away); reasoning if present. Example: `New section: "Accessibility Standard"`.
- **`section_changed`** (coalesced per `section_key`) — label `Section "<title>" edited` (title from the payload's unconditional `title` — the N7 SQL fold); detail = the net parts joined ` · `: `renamed from "<old title>"` / `text updated` / `moved`; empty parts → `edited and restored (no net change)`. Example, both audiences: `Section "Governing Law and Dispute Resolution" edited` / `text updated` — never `Section "governing_law" edited`.
- **`section_deleted`** — label `Section "<title>" removed`; detail `including <k> subsection(s)` when the cascade took children. Example: `Section "Ownership and Authorship" removed` / `including 3 subsections`.
- **`section_reviewed`** — into the approvals row as `the "<title>" section` (payload already carries `title`).
- **`section_rejected`** — label `Declined your change to the "<title>" section` (title per N7); detail `the added section was removed` (deleted branch) or `the previous text was restored`; reasoning always. Example, to the client: `Declined your change to the "Gate Special Terms" section` / `the added section was removed` / *"Let's fold this into Deliverables instead of a new clause."* — never `custom_a7k3m2p9`.
- **`money_changed`** (coalesced; client-bound only, by authorship) — per N11: `Project pricing updated` / `Subtotal $5,000.00 → $6,000.00 · Total due $4,500.00 → $5,400.00`.
- **`payment_upserted`** / **`payment_deleted`** (coalesced per `payment_id`; client-bound only) — per N12:
  - `Payment added — Booking payment` / `$2,500.00, due on signing`
  - `Payment updated — On first-draft delivery` / `$1,500.00 → $2,000.00 · due on request → due September 01, 2026`
  - `Payment removed — On launch` / `$1,000.00`
  - `Payment added, then removed — On launch` / `no net change to the schedule`
- **`agreed`** — never a row; renders as the done line per N9 (only while the declaration stands), with the two audience variants pinned there.
- **`status_changed`** — never a row; renders only as the N6 reopened notice when `from: 'agreed', to: 'negotiating'`; every other `status_changed` renders nothing.

**A worked multi-kind digest** (client closed a session that approved two changes, counter-edited one field with reasoning, added a section, and declared done; admin-bound):

> **Subject:** `Dana Reyes is done — 2 changes to review — Marketing site build`
>
> Hi Sean,
>
> Dana Reyes made 2 changes to **Marketing site build**:
>
> | Approved 2 of your changes — `Net payment window (days) · the "Revisions" section` |
> | `Late fee, per repeat window` — `$150.00 → $120.00` — *"Matching what we do with other vendors."* |
> | `New section: "Accessibility Standard"` |
>
> **Dana Reyes is done making edits. Once you're done too, the contract is ready to finalize.**
>
> [Review the changes] → the app root
>
> For each change you can approve it, edit it further (with a short note on why), or reject it to restore the previous wording. The contract is only final once you're both done making edits on the same version.

**The subject table** (from N9) and the never-a-raw-identifier rule (N7) are binding on every line above; the composer's fallbacks are `a contract field` / `a section` / `a payment` — generic English, never a key, even on malformed input.

---

## §3 The ripple map

Every file and section the fold touches. Apply the R-blocks below with Edit calls; each block carries the paste-ready replacement (or insertion) and names its anchor. Old text quoted in the R-blocks is byte-exact from the current documents.

| # | Target (file § section) | What changes |
|---|---|---|
| 1 | IMPLEMENT § Imminent slice · settled-decisions notification bullet | Digest-worthy set + flip pair — replacement bullet → **R1** |
| 2 | IMPLEMENT § Slice-1 skeleton · file inventory, `api/_lib/` row | `emails/` gains `contract-agreed-client` → **R2** |
| 3 | IMPLEMENT § Slice-1 skeleton · session-digest paragraph | Mechanism restated (actions, scope, flip stamps) → **R3** |
| 4 | IMPLEMENT Phase 1.0 intro + files table | "three templates" → four; new table row → **R4** |
| 5 | IMPLEMENT §1.0.4 `events.ts` | `DIGEST_EVENTS` + payload-comment titles → **R5** |
| 6 | IMPLEMENT §1.0.5 `money.ts` | `formatCents` appended → **R6** |
| 7 | IMPLEMENT §1.0.6 `email.ts` | `TemplateKey` union + 1 → **R7** |
| 8 | IMPLEMENT §1.0.7 emails | New intro prose; `change-review.ts` FULL replacement; NEW `contract-agreed-client.ts` → **R8** |
| 9 | IMPLEMENT §1.0.9 Verification step 4 | `DIGEST_EVENTS` length + `formatCents` asserts → **R9** |
| 10 | IMPLEMENT §1.2.0 migration SQL | `title` into `section_changed` + `section_rejected` payloads → **R10** |
| 11 | IMPLEMENT Phase 1.2 § behavioral pins | The only-sends pin names the pair + flip stamps → **R11** |
| 12 | IMPLEMENT §1.2.2 imports | `contractAgreedClientEmail` import line → **R12** |
| 13 | IMPLEMENT §1.2.6 `agree` | Flip tail code + gate-table row + V5 comment → **R13** |
| 14 | IMPLEMENT §1.4.e | Prose restatement + `digest.ts` FULL replacement → **R14** |
| 15 | TESTING §A step 9 headline · NEW step 10-d · 11c/11d block · 12a/12k notes · Sean checkpoint | Digest-worthy asserts + flip-pair assert → **R15** |
| 16 | `packet/brief.md` §5 item 8 · Surface 5 done ¶ · Surface 8 | Four emails; both-party flip; Surface 8 FULL replacement → **R16** |
| 17 | `packet/data-flow.md` events entity · `agree` action · server-rules digest bullet | Digest-worthy note; flip pair; digest rule rewrite → **R17** |
| 18 | `packet/data.js` | `title` parity in `section_changed`/`section_rejected` mock payloads → **R18** |
| 19 | `v8_4_1_ADDENDUM_DESIGN.md` § Surface 8 | Mirror of R16's Surface 8 → **R19** |
| 20 | `assets/docs/CONTRACT_PAYMENTS.md` § Email Architecture · "Sends in the flow" | Digest scope + agreement-complete pair → **R20** |

---

### R1 — IMPLEMENT § Imminent slice, the notification bullet

Replace the bullet beginning `**Notification fan-out (Sean 2026-07-24): one digest email per editing session**` with:

```markdown
- **Notification fan-out (Sean 2026-07-24; design pass v8.4.1): one digest email per editing session** — a party's editing session closes on explicit exit OR the inactivity auto-logout; at close, the other party receives ONE email covering the session's **digest-worthy actions**: the nine content-change types PLUS review approvals (`field_reviewed`/`section_reviewed`) and the done-declaration (`agreed`) — a pure-approval session digests; a pure-reading session never does (E9 restated: no digest-worthy ACTION → NO email). The completing `agree` flip is transactional and emails BOTH parties immediately — `contract_agreed` (admin, the finalize to-do) + `contract_agreed_client` (client, the agreement-complete confirmation) — and stamps both `*_last_notified_at` columns in the same handler (the flip IS the notification of everything up to it). Digest rendering is human by construction: catalog labels, section titles from the event payloads, `formatCents` money, the reopened-contract notice — never a raw key, id, or cent count. The serverless mechanism is specced in Phase 1.4.
```

### R2 — IMPLEMENT § skeleton file inventory, the `api/_lib/` row

In the `api/_lib/` inventory line, replace `` `emails/` (`invite`, `change-review`, `contract-agreed`) `` with:

```markdown
`emails/` (`invite`, `change-review`, `contract-agreed`, `contract-agreed-client`)
```

### R3 — IMPLEMENT § skeleton, the session-digest paragraph

Replace the paragraph beginning `**Session-digest mechanism (gap 1.5 policy is settled; the AUTHORED mechanism is Phase 1.4.e — this paragraph mirrors it):**` with:

```markdown
**Session-digest mechanism (gap 1.5 policy is settled; the AUTHORED mechanism is Phase 1.4.e — this paragraph mirrors it):** change-review notifications send ONCE per editing session per party per job. Session close = explicit exit (the `end-session` beacon on `/api/auth`) OR frontend inactivity timeout (auto-logout + the same beacon); the daily cron sweep is the belt-and-braces for sessions that died beaconless, idle-gated so it never mid-session-fires. Tracking = `jobs.admin_last_notified_at` / `jobs.client_last_notified_at` (this migration); the sweep stamps to the newest COVERED event, send-then-stamp (at-least-once). **The digest covers the closer's digest-worthy ACTIONS** — `DIGEST_EVENTS` in `events.ts` (the nine content changes + `field_reviewed` + `section_reviewed` + `agreed`, with `status_changed` query-only for the reopened notice) — so a pure-approval session digests and the done-declaration reaches the other party; sweep/beacon scope is `status IN ('negotiating','agreed')` (draft = the invite's job; signing+ frozen; cancelled = decision 13's silence; complete inert; agreed no-ops because the flip stamps both columns). **E9 pins (Sean 2026-07-28; v8.4.1 restatement flagged):** the **no-digest-worthy-action → NO-email invariant is load-bearing UX** — a party who did nothing generates NO digest, and there is never a daily email for its own sake; during dev the mechanism is **beacon-only** (Vercel crons are production-only and prod is the frozen keep-alive deploy) with the sweep endpoint **directly testable** by driving `/api/health` by hand against the preview; at go-live the sweep **rides the EXISTING daily keep-alive cron** — no new infra, no `main` touch during dev.
```

### R4 — IMPLEMENT Phase 1.0 intro + files table

(a) In the Phase 1.0 opening paragraph, replace `the Resend transport, the three Slice-1 email templates` with `the Resend transport, the four Slice-1 email templates`.

(b) In the Phase 1.0 files table, insert after the `api/_lib/emails/contract-agreed.ts` row:

```markdown
| `api/_lib/emails/contract-agreed-client.ts` | NEW | `feat(slice1): contract-agreed-client template — agreement-complete confirmation to the client [phase 1.0]` |
```

(The per-file commit count in §1.0.9 step 7 becomes **13**; edit `the 12 per-file commits` → `the 13 per-file commits`.)

### R5 — IMPLEMENT §1.0.4 `events.ts`

(a) In the canonical-payload header comment, replace the `section_changed` lines with:

```ts
//   section_changed   { section_key, title, old_title?, new_title?, old_body?, new_body?,
//                       old_position?, new_position?, old_parent_key?, new_parent_key?, reasoning? }
//                     (title = the row's post-write title, ALWAYS present — digests render it)
```

and replace the `section_rejected` first line with:

```ts
//   section_rejected  { section_key, title, reasoning, rejected_change_by,
```

(b) Insert after the `CONTENT_CHANGE_SET` export:

```ts
// The digest-worthy set (design pass v8.4.1): everything a party can DO in a
// negotiation session that the other party must hear about — the nine content
// changes, review approvals, and the done-declaration — plus status_changed,
// which is QUERY-ONLY (rendered solely as the agreed→negotiating "reopened"
// notice, never a row of its own, never sufficient to trigger a send).
// Reading is never digest-worthy. E9, restated as law: no digest-worthy
// ACTION by the closing party → NO email. THE definition, 13 members;
// the digest sweep queries exactly this.
export const DIGEST_EVENTS = [
  ...CONTENT_CHANGE,
  'field_reviewed',
  'section_reviewed',
  'agreed',
  'status_changed'
] as const satisfies readonly EventType[];
```

### R6 — IMPLEMENT §1.0.5 `money.ts` (append at end of file)

```ts
// The ONE money formatter (design pass v8.4.1): '$X,XXX.XX' — ASCII '$', comma
// thousands, always two decimals; byte-matches the legacy admin_push.py
// f"${dollars:,.2f}" port (verified 2026-07-24). Slice 1 renders digest emails
// with it; Slice 2's document generator imports THIS function as its
// format_currency — one home, so an email and a signed PDF can never disagree
// on a money string.
export function formatCents(cents: number): string {
  const sign = cents < 0 ? '-' : '';
  const abs = Math.abs(Math.trunc(cents));
  const dollars = Math.floor(abs / 100).toLocaleString('en-US');
  return `${sign}$${dollars}.${String(abs % 100).padStart(2, '0')}`;
}
```

### R7 — IMPLEMENT §1.0.6 `email.ts`

Replace:

```ts
// Slice-1 keys; later slices extend this union (payment_request, receipt, …).
export type TemplateKey = 'invite' | 'change_review' | 'contract_agreed';
```

with:

```ts
// Slice-1 keys; later slices extend this union (payment_request, receipt, …).
export type TemplateKey =
  | 'invite' | 'change_review' | 'contract_agreed' | 'contract_agreed_client';
```

### R8 — IMPLEMENT §1.0.7 — the templates

(a) Replace the §1.0.7 heading line and its shared-characteristics intro sentence: `#### 1.0.7 api/_lib/emails/ — the three Slice-1 template modules (full contents)` → `#### 1.0.7 api/_lib/emails/ — the four Slice-1 template modules (full contents)`, and in the parenthetical `the pinned file inventory names exactly three modules` → `the pinned file inventory names exactly four modules`.

(b) Replace the prose paragraph introducing `change-review.ts` (beginning `**`api/_lib/emails/change-review.ts`** — the session DIGEST`) with:

```markdown
**`api/_lib/emails/change-review.ts`** — the session DIGEST (Sean 2026-07-24: ONE email per editing session, never per-edit; rendering per design pass v8.4.1). Phase 1.4's digest mechanism COMPOSES the rows (coalescing, labels, the approvals roll-up, the done/reopened verdicts — `digest.ts` owns all of it); this module renders whatever it is handed and owns the subject + the per-audience copy: the subject table (done/changes/approvals variants), the reopened notice, and the audience-specific done line. Every change renders WITH its author's `reasoning` line when present — the digest email is the out-of-app face of the directed review list. No raw identifier ever reaches it: the composer hands it catalog labels, payload titles, and `formatCents` money only.
```

(c) Replace the entire `change-review.ts` code block with:

```ts
// ————————————————————————————————————————————————————————————————————————————
// change-review (template_key 'change_review') — the SESSION DIGEST (Sean
// 2026-07-24: one email per editing session per party, never per-edit;
// design pass v8.4.1). Phase 1.4's digest.ts composes the rows — coalesced
// content changes, the single approvals roll-up, the done/reopened verdicts —
// and this module renders them: subject variants, the reopened notice, the
// audience-specific done line. Variable-length by design (1 row or 40).
// ————————————————————————————————————————————————————————————————————————————

export interface DigestChange {
  label: string;       // e.g. 'Late fee, per repeat window' · 'Section "Revisions" edited'
  detail?: string;     // optional one-liner, e.g. '$150.00 → $200.00'
  reasoning?: string;  // the author's reasoning (counter-edits/rejects carry it);
                       // rendered verbatim-escaped as its own line under the change
}

export interface ChangeReviewParams {
  audience: 'admin' | 'client';   // who this digest is FOR — the done line's copy differs
  recipient_name: string;         // who receives the digest
  counterparty_name: string;      // who made the edits (the session closer)
  job_title: string;
  portal_url: string;             // the app root — no deep link is promised anywhere below
  changes: DigestChange[];        // review-demanding rows, already coalesced (composer's job)
  approvals: { label: string; detail?: string } | null;  // the ONE approvals roll-up row
  done: boolean;                  // the closer's done-declaration still stands
  reopened: boolean;              // this session reverted an agreed contract
}

const FONT = "ui-sans-serif, system-ui, -apple-system, 'Helvetica Neue', sans-serif";
const P = `margin:0 0 16px;font-family:${FONT};font-size:16px;line-height:1.5;color:#1a1a18;`;
const P_MUTED = `margin:0 0 12px;font-family:${FONT};font-size:13px;line-height:1.5;color:#6b6a66;`;

function esc(v: string): string {
  return v
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function button(href: string, label: string): string {
  return `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:24px 0;"><tr>
  <td style="border-radius:6px;background:#2f5d50;">
    <a href="${esc(href)}" style="display:inline-block;padding:12px 24px;font-family:${FONT};font-size:16px;font-weight:600;color:#ffffff;text-decoration:none;border-radius:6px;">${esc(label)}</a>
  </td></tr></table>`;
}

// The distinguished notice box (the done line + the reopened notice render through it).
function noteBox(html: string): string {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 16px;"><tr>
  <td style="border-left:3px solid #2f5d50;background:#f3f6f5;padding:12px 16px;font-family:${FONT};font-size:15px;line-height:1.5;color:#1a1a18;">${html}</td></tr></table>`;
}

function shell(title: string, preheader: string, bodyHtml: string): string {
  return `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(title)}</title></head>
<body style="margin:0;padding:0;background:#faf9f7;">
  <div style="display:none;max-height:0;overflow:hidden;mso-hide:all;">${esc(preheader)}</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#faf9f7;">
    <tr><td align="center" style="padding:32px 16px;">
      <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:600px;max-width:100%;">
        <tr><td style="font-family:${FONT};font-size:12px;letter-spacing:0.08em;color:#6b6a66;padding:0 8px 12px;">SEAN AUGUST HORVATH &middot; CONTRACT &amp; PAYMENTS</td></tr>
        <tr><td style="background:#ffffff;border:1px solid #e3e0da;border-radius:6px;padding:32px;">
${bodyHtml}
        </td></tr>
        <tr><td style="font-family:${FONT};font-size:12px;line-height:1.5;color:#6b6a66;padding:16px 8px 0;">Sent by Sean August Horvath &middot; sean@contract.august.style<br>Questions? Just reply to this email.</td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

export function changeReviewEmail(p: ChangeReviewParams): { subject: string; html: string; text: string } {
  const n = p.changes.length;
  const noun = n === 1 ? 'change' : 'changes';
  // The subject table (design pass §N9): the count is review-demanding rows only —
  // approvals never count toward it (they demand nothing of the recipient).
  const subject =
    p.done && n > 0 ? `${p.counterparty_name} is done — ${n} ${noun} to review — ${p.job_title}`
    : p.done        ? `${p.counterparty_name} is done making edits — ${p.job_title}`
    : n > 0         ? `${n} ${noun} to review — ${p.job_title}`
    :                 `${p.counterparty_name} approved your changes — ${p.job_title}`;
  const buttonLabel = n > 0 ? `Review the ${noun}` : 'Open the contract';

  const rowHtml = (c: DigestChange) => `<tr>
  <td style="padding:10px 0;border-top:1px solid #e3e0da;font-family:${FONT};font-size:15px;line-height:1.5;color:#1a1a18;">${esc(c.label)}${
    c.detail ? `<br><span style="font-size:13px;color:#6b6a66;">${esc(c.detail)}</span>` : ''
  }${
    c.reasoning ? `<br><span style="font-size:13px;color:#6b6a66;font-style:italic;">&ldquo;${esc(c.reasoning)}&rdquo;</span>` : ''
  }</td></tr>`;
  const rows = [
    ...(p.approvals ? [{ label: p.approvals.label, detail: p.approvals.detail } as DigestChange] : []),
    ...p.changes
  ].map(rowHtml).join('');

  const intro = n > 0
    ? `${esc(p.counterparty_name)} made ${n} ${noun} to <strong>${esc(p.job_title)}</strong>:`
    : `${esc(p.counterparty_name)} reviewed your proposed changes to <strong>${esc(p.job_title)}</strong>:`;
  const reopenedHtml = p.reopened
    ? noteBox(`This contract had been marked done by both of you &mdash; the changes below reopen it, so you&#39;ll each confirm you&#39;re done again once everything is settled.`)
    : '';
  const doneHtml = !p.done ? '' : p.audience === 'admin'
    ? noteBox(`<strong>${esc(p.counterparty_name)} is done making edits.</strong> Once you&#39;re done too, the contract is ready to finalize.`)
    : noteBox(`<strong>${esc(p.counterparty_name)} is done making edits.</strong> Review the changes, and when everything reads right, press &ldquo;I&#39;m done making edits&rdquo; &mdash; that&#39;s what makes the contract final for both of you.`);
  const explainerHtml = n > 0
    ? `<p style="${P_MUTED}">For each change you can approve it, edit it further (with a short note on why), or reject it to restore the previous wording. The contract is only final once you&#39;re both done making edits on the same version.</p>`
    : '';

  const html = shell(subject, `${p.counterparty_name} has updates on ${p.job_title} — review when you're ready.`, `
<h1 style="margin:0 0 16px;font-family:${FONT};font-size:22px;line-height:1.3;color:#1a1a18;">Updates on your contract</h1>
<p style="${P}">Hi ${esc(p.recipient_name)},</p>
<p style="${P}">${intro}</p>
${reopenedHtml}
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 16px;">${rows}</table>
${doneHtml}
${button(p.portal_url, buttonLabel)}
${explainerHtml}`);

  const textRows = [
    ...(p.approvals ? [`- ${p.approvals.label}${p.approvals.detail ? ` (${p.approvals.detail})` : ''}`] : []),
    ...p.changes.map((c) => `- ${c.label}${c.detail ? ` (${c.detail})` : ''}${c.reasoning ? `\n  "${c.reasoning}"` : ''}`)
  ].join('\n');
  const introText = n > 0
    ? `${p.counterparty_name} made ${n} ${noun} to "${p.job_title}":`
    : `${p.counterparty_name} reviewed your proposed changes to "${p.job_title}":`;
  const reopenedText = p.reopened
    ? `\nThis contract had been marked done by both of you — the changes below reopen it, so you'll each confirm you're done again once everything is settled.\n`
    : '';
  const doneText = !p.done ? '' : p.audience === 'admin'
    ? `\n${p.counterparty_name} is done making edits. Once you're done too, the contract is ready to finalize.\n`
    : `\n${p.counterparty_name} is done making edits. Review the changes, and when everything reads right, press "I'm done making edits" — that's what makes the contract final for both of you.\n`;
  const explainerText = n > 0
    ? `\nFor each change you can approve it, edit it further (with a short note on why), or reject it to restore the previous wording. The contract is only final once you're both done making edits on the same version.\n`
    : '';
  const text = `Hi ${p.recipient_name},

${introText}
${reopenedText}
${textRows}
${doneText}
${buttonLabel}: ${p.portal_url}
${explainerText}
— Sean August Horvath · sean@contract.august.style`;
  return { subject, html, text };
}
```

(d) Insert after the `contract-agreed.ts` block (new module, full contents):

```markdown
**`api/_lib/emails/contract-agreed-client.ts`** — sent on the flip to `agreed` (Phase 1.2's `agree`), TO the client (`template_key: "contract_agreed_client"`) — the agreement-complete confirmation: the terms are settled, nothing is needed from them, the signature copy arrives by email (that IS the Slice-2 flow; no real client exists before go-live, so the promise is safe from day one). Fires on EVERY flip, whichever party completed it (design pass N3).
```

```ts
// ————————————————————————————————————————————————————————————————————————————
// contract-agreed-client (template_key 'contract_agreed_client') — sent to the
// CLIENT when agree completes the flip to 'agreed' (design pass v8.4.1 N3):
// the milestone confirmation. Its admin sibling is contract-agreed.ts; the pair
// sends together on every flip, and the flip stamps both digest columns.
// ————————————————————————————————————————————————————————————————————————————

export interface ContractAgreedClientParams {
  client_name: string;
  job_title: string;
  contractor_name: string;   // jobs.contractor_legal_name
  portal_url: string;        // the app root
}

const FONT = "ui-sans-serif, system-ui, -apple-system, 'Helvetica Neue', sans-serif";
const P = `margin:0 0 16px;font-family:${FONT};font-size:16px;line-height:1.5;color:#1a1a18;`;
const P_MUTED = `margin:0 0 12px;font-family:${FONT};font-size:13px;line-height:1.5;color:#6b6a66;`;

function esc(v: string): string {
  return v
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function button(href: string, label: string): string {
  return `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:24px 0;"><tr>
  <td style="border-radius:6px;background:#2f5d50;">
    <a href="${esc(href)}" style="display:inline-block;padding:12px 24px;font-family:${FONT};font-size:16px;font-weight:600;color:#ffffff;text-decoration:none;border-radius:6px;">${esc(label)}</a>
  </td></tr></table>`;
}

function shell(title: string, preheader: string, bodyHtml: string): string {
  return `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(title)}</title></head>
<body style="margin:0;padding:0;background:#faf9f7;">
  <div style="display:none;max-height:0;overflow:hidden;mso-hide:all;">${esc(preheader)}</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#faf9f7;">
    <tr><td align="center" style="padding:32px 16px;">
      <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:600px;max-width:100%;">
        <tr><td style="font-family:${FONT};font-size:12px;letter-spacing:0.08em;color:#6b6a66;padding:0 8px 12px;">SEAN AUGUST HORVATH &middot; CONTRACT &amp; PAYMENTS</td></tr>
        <tr><td style="background:#ffffff;border:1px solid #e3e0da;border-radius:6px;padding:32px;">
${bodyHtml}
        </td></tr>
        <tr><td style="font-family:${FONT};font-size:12px;line-height:1.5;color:#6b6a66;padding:16px 8px 0;">Sent by Sean August Horvath &middot; sean@contract.august.style<br>Questions? Just reply to this email.</td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

export function contractAgreedClientEmail(p: ContractAgreedClientParams): { subject: string; html: string; text: string } {
  const subject = `Agreement complete — ${p.job_title}`;
  const html = shell(subject, `You're both done making edits — the contract's terms are settled.`, `
<h1 style="margin:0 0 16px;font-family:${FONT};font-size:22px;line-height:1.3;color:#1a1a18;">Agreement complete</h1>
<p style="${P}">Hi ${esc(p.client_name)},</p>
<p style="${P}">You and ${esc(p.contractor_name)} have both finished making edits to <strong>${esc(p.job_title)}</strong> &mdash; the contract&#39;s terms are now settled, exactly as you last reviewed them.</p>
<p style="${P}">Nothing is needed from you right now. ${esc(p.contractor_name)} will prepare the final document for signature, and you&#39;ll receive an email when it&#39;s ready to sign.</p>
${button(p.portal_url, 'View the agreed contract')}
<p style="${P_MUTED}">If anything changes before signing, both of you will be notified by email and asked to confirm the contract again.</p>`);
  const text = `Hi ${p.client_name},

You and ${p.contractor_name} have both finished making edits to "${p.job_title}" — the contract's terms are now settled, exactly as you last reviewed them.

Nothing is needed from you right now. ${p.contractor_name} will prepare the final document for signature, and you'll receive an email when it's ready to sign.

View the agreed contract: ${p.portal_url}

If anything changes before signing, both of you will be notified by email and asked to confirm the contract again.

— Sean August Horvath · sean@contract.august.style`;
  return { subject, html, text };
}
```

### R9 — IMPLEMENT §1.0.9 Verification step 4

(a) In the third node script, replace `const { EVENT_TYPES, CONTENT_CHANGE } = await import('./api/_lib/events.ts');` with `const { EVENT_TYPES, CONTENT_CHANGE, DIGEST_EVENTS } = await import('./api/_lib/events.ts');` and replace the vocabulary assert line with:

```
if (EVENT_TYPES.length !== 15 || CONTENT_CHANGE.length !== 9 || DIGEST_EVENTS.length !== 13) { console.error('event vocabulary drift'); process.exit(1); }
```

(b) In the second (money) node script, add to the import line `const { computeMoney, computeScheduleSummary, formatCents } = await import('./api/_lib/money.ts');` and append before its final `console.log`:

```
if (formatCents(450000) !== '$4,500.00' || formatCents(88) !== '$0.88' || formatCents(15000) !== '$150.00') { console.error('formatCents drift'); process.exit(1); }
```

### R10 — IMPLEMENT §1.2.0 migration SQL (three payload edits; the fix for "titles are in scope and dropped")

(a) In `section_write_tx`'s update branch, replace:

```sql
    insert into events (job_id, actor, type, payload)
      values (p_job_id, p_actor, 'section_changed',
              jsonb_build_object('section_key', v_row.section_key) || v_diff
```

with:

```sql
    insert into events (job_id, actor, type, payload)
      values (p_job_id, p_actor, 'section_changed',
              jsonb_build_object('section_key', v_row.section_key, 'title', v_row.title) || v_diff
```

(b) In `review_reject_tx`'s deleted-added-section branch, replace:

```sql
                jsonb_build_object('section_key', p_key, 'reasoning', v_reasoning,
                                   'rejected_change_by', v_author, 'restored', null,
```

with:

```sql
                jsonb_build_object('section_key', p_key, 'title', v_section.title,
                                   'reasoning', v_reasoning,
                                   'rejected_change_by', v_author, 'restored', null,
```

(c) In `review_reject_tx`'s restore branch, replace:

```sql
                jsonb_build_object('section_key', p_key, 'reasoning', v_reasoning,
                                   'rejected_change_by', v_author,
                                   'restored', jsonb_build_object('title', v_section.title,
```

with:

```sql
                jsonb_build_object('section_key', p_key, 'title', v_section.title,
                                   'reasoning', v_reasoning,
                                   'rejected_change_by', v_author,
                                   'restored', jsonb_build_object('title', v_section.title,
```

### R11 — IMPLEMENT Phase 1.2, the first behavioral pin

Replace the sentence `The only sends in this phase: open-to-client → invite, and agree's completing flip → contract_agreed.` (inside the "No per-change emails" pin) with:

```markdown
The only sends in this phase: `open-to-client` → `invite`, and `agree`'s completing flip → the transactional PAIR `contract_agreed` (To the admin) + `contract_agreed_client` (To the client) — on every flip, whichever party completed it — after which the same handler stamps BOTH `jobs.*_last_notified_at` columns (the flip is the notification of everything up to it; no post-flip digest re-narrates pre-flip history).
```

### R12 — IMPLEMENT §1.2.2 imports

In the `api/jobs.ts` file-head import block, after the `contract-agreed.js` import line, insert:

```ts
import { contractAgreedClientEmail } from './_lib/emails/contract-agreed-client.js';
```

### R13 — IMPLEMENT §1.2.6 `agree`

(a) Replace the flip tail (from `await appendEvent(sb, { job_id, actor: role, type: 'status_changed',` with payload `{ from: 'negotiating', to: 'agreed' }` through the final `return res.status(200).json({ ok: true, job_id, status: 'agreed', …` of the function) with:

```ts
  await appendEvent(sb, { job_id, actor: role, type: 'status_changed',
    payload: { from: 'negotiating', to: 'agreed' } });
  // Design pass v8.4.1 (N3): the flip is transactional news to BOTH parties,
  // whichever of them completed it — the admin gets contract_agreed (the
  // finalize to-do; also correct when he is the completer: the email is the
  // durable record of the activate-signing obligation), the client gets
  // contract_agreed_client (the agreement-complete confirmation). Both links
  // are the app root (deep links are a later enhancement; no copy promises one).
  const clientQ = await sb.from('clients').select('name, email').eq('id', job.client_id).single();
  throwIfError(clientQ.error);
  const adminMsg = contractAgreedEmail({ job_title: job.title, client_name: clientQ.data.name,
    job_url: `${requestBaseUrl(req)}/` });
  await sendEmail({ to: ADMIN_NOTIFY_EMAIL, subject: adminMsg.subject, html: adminMsg.html,
    text: adminMsg.text, template_key: 'contract_agreed', job_id, client_id: job.client_id });
  const clientMsg = contractAgreedClientEmail({ client_name: clientQ.data.name,
    job_title: job.title, contractor_name: job.contractor_legal_name,
    portal_url: `${requestBaseUrl(req)}/` });
  await sendEmail({ to: clientQ.data.email, subject: clientMsg.subject, html: clientMsg.html,
    text: clientMsg.text, template_key: 'contract_agreed_client', job_id, client_id: job.client_id });
  // Both parties just assented to the exact current state, so the flip IS the
  // notification of everything before it: advance BOTH digest stamps (same
  // stamp-with-the-transition posture as open-to-client; same accepted email-
  // failure posture — email_log carries a failed send, the stamp advances).
  const flipStamp = new Date().toISOString();
  await sb.from('jobs')
    .update({ admin_last_notified_at: flipStamp, client_last_notified_at: flipStamp })
    .eq('id', job_id);
  return res.status(200).json({ ok: true, job_id, status: 'agreed', agreed: true,
    agreed_at: verdict.agreed_at });
```

(b) In the `agree` gate/error table, replace the completing-assent row with:

```markdown
| completing assent | 200 `{ ok, status:"agreed", agreed:true, agreed_at }` + the `contract_agreed` (admin) / `contract_agreed_client` (client) pair + both digest stamps advanced |
```

(c) In V5's trailing comment, replace `# ALSO: contract_agreed email arrived at sean@august.style (inbox + email_log row) after the flip.` with:

```bash
# ALSO after the flip: contract_agreed arrived at sean@august.style AND contract_agreed_client
# arrived at the probe client's inbox (both in email_log; the client copy BCCs sean@august.style).
```

### R14 — IMPLEMENT §1.4.e — the mechanism

(a) Replace the paragraph beginning `**The pinned model (skeleton § session-digest):**` with:

```markdown
**The pinned model (skeleton § session-digest; rendering + coverage per design pass v8.4.1):** change-review notifications send **once per editing session per party per job**. Session close = (a) explicit exit — the `end-session` beacon, (b) frontend inactivity timeout — auto-logout fires the SAME beacon, (c) the daily cron sweep — belt-and-braces for sessions that died beaconless. Tracking = `jobs.admin_last_notified_at` / `jobs.client_last_notified_at` (Phase 1.2's migration): when a digest is sent TO party X for job J, `J.X_last_notified_at` is stamped. The digest for X covers the OTHER party's **digest-worthy events** (`DIGEST_EVENTS`, `events.ts` — content changes + approvals + the done-declaration, with `status_changed` query-only for the reopened notice) newer than that stamp, scoped to jobs in `status IN ('negotiating','agreed')` — see the scope comment in the code for the per-state reasons. The composer coalesces same-key churn into net rows, rolls approvals into one row, renders the done line only while the declaration stands, and NEVER prints a raw identifier or cent count (catalog labels, payload titles, `formatCents`).
```

(b) Replace the paragraph beginning `**The E9 invariant, restated as LAW (Sean 2026-07-28 — load-bearing UX):**` with:

```markdown
**The E9 invariant, restated as LAW (Sean 2026-07-28; v8.4.1 restatement flagged in the design pass):** **no digest-worthy ACTION → NO email.** A party who did nothing generates NO digest — reading is never digest-worthy — and there is never a daily email for its own sake. A pure-approval session IS digest-worthy (approvals are what unblock agreement; the old content-changes-only read left the normal happy ending silent). The sweep queries `DIGEST_EVENTS`, so the covered set has ONE definition and future event types are absorbed by editing that constant alone.
```

(c) Replace the entire `api/_lib/digest.ts` code block with:

```ts
import { serviceClient } from './supa.js';
import { DIGEST_EVENTS, lastContentChangeAt } from './events.js';
import { sendEmail, ADMIN_NOTIFY_EMAIL } from './email.js';
import { changeReviewEmail } from './emails/change-review.js';
import type { DigestChange } from './emails/change-review.js';
import { catalogEntry } from './contract-fields.js';
import { formatCents } from './money.js';

// Phase-1.0 signatures (the authored forms; §1.2.1 is law):
//   DIGEST_EVENTS — the 13-member digest-worthy set (ONE definition, events.ts);
//     status_changed is QUERY-only (the reopened notice), never a row.
//   lastContentChangeAt(db, job_id) — the agree predicate's read; the done line
//     renders only while the closer's agreed postdates it.
//   sendEmail({ to, subject, html, text, template_key, job_id, client_id }) → { message_id }
//     — standing BCC + email_log live inside; BCC suppressed when to == ADMIN_NOTIFY_EMAIL.
//   changeReviewEmail(ChangeReviewParams) → { subject, html, text } — renders what
//     THIS module composes; subjects + audience copy live in the template.
//   formatCents(cents) — the ONE money formatter (money.ts).

export const SESSION_IDLE_MINUTES = 30;  // starter default (Sean/CD may tune; the frontend
                                         // inactivity timer MUST be >= this — see the CD note)
const ADMIN_NAME = 'Sean';               // display name for digest salutations

type Party = 'admin' | 'client';
const other = (p: Party): Party => (p === 'admin' ? 'client' : 'admin');

const trunc = (v: unknown, n = 60) => {
  const s = v == null ? '' : String(v);
  return s.length > n ? s.slice(0, n - 1) + '…' : s;
};

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July',
  'August', 'September', 'October', 'November', 'December'];
// Email-render date: a YYYY-MM-DD string prints '%B %d, %Y' ('September 01, 2026' —
// the same output format Slice 2's format_date pins), split as a STRING — never
// new Date('YYYY-MM-DD'), which parses as UTC midnight and prints the previous day
// west of UTC (Templates NV2's trap). Anything else echoes verbatim: negotiation-
// time date FIELDS are free text until Slice-2 canonicalization, and a truthful
// echo beats a wrong parse.
function humanDate(v: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v);
  if (!m) return v;
  const mi = Number(m[2]);
  if (mi < 1 || mi > 12) return v;
  return `${MONTHS[mi - 1]} ${m[3]}, ${m[1]}`;
}

// NO RAW IDENTIFIER EVER PRINTS (GOALS #3): fields render their catalog label,
// sections their payload title (unconditional since the §1.2.0 payload fold);
// the fallbacks are generic English — never a key, even on malformed input.
function fieldLabel(field_key: unknown): string {
  return catalogEntry(String(field_key ?? ''))?.label ?? 'a contract field';
}
function fieldValue(field_key: unknown, v: unknown): string {
  if (v == null || v === '') return '—';
  const s = String(v);
  const t = catalogEntry(String(field_key ?? ''))?.type;
  if (t === 'money' && /^\d+$/.test(s)) return formatCents(Number(s));
  if (t === 'date') return humanDate(s);
  return trunc(s);
}
function sectionTitle(p: any): string {
  const t = p?.title ?? p?.new_title ?? p?.old_title;
  return typeof t === 'string' && t.trim() ? trunc(t.trim()) : 'a section';
}

// Payment-row helpers — the EMAIL-SHORT due phrases (deliberately briefer than the
// contract's §2c phrases; both share humanDate's output so dates can never disagree).
function payLabel(row: any): string {
  if (row?.milestone) return trunc(String(row.milestone));
  if (row?.kind === 'deposit') return 'Booking payment';
  return row?.position != null ? `Payment ${row.position}` : 'a payment';
}
function payDue(row: any): string {
  if (row?.kind === 'deposit') return 'due on signing';
  if (row?.trigger_type === 'date' && row?.due_date) return `due ${humanDate(String(row.due_date))}`;
  return 'due on request';
}

export interface ComposedDigest {
  changes: DigestChange[];               // review-demanding rows, coalesced, first-occurrence order
  approvals: { label: string; detail?: string } | null;   // the ONE approvals roll-up
  done_at: string | null;                // the closer's newest 'agreed' event in the window
  reopened: boolean;                     // the window reverted an agreed contract
}

// The composer — a pure function over the window's events (ascending). Exported so a
// unit probe can drive it without a database. Coalescing (design pass N5): repeated
// events on one target merge to the session's NET effect; a net no-op renders
// 'edited and restored (no net change)' and is NEVER dropped (the write may hold a
// live review flag, and an email that undercounts the in-app list looks broken).
export function composeDigest(evs: any[]): ComposedDigest {
  type FieldDraft = { t: 'field'; field_key: string; first_old: unknown; last_new: unknown; reasoning?: string };
  type SectionDraft = { t: 'section'; title: string; renamed_from?: string; text: boolean; moved: boolean; reasoning?: string };
  type MoneyDraft = { t: 'money'; old: any; neu: any };
  type PayDraft = { t: 'payment'; created: boolean; deleted: boolean; before: any; last: any };
  type RowDraft = { t: 'row'; row: DigestChange };
  type Draft = FieldDraft | SectionDraft | MoneyDraft | PayDraft | RowDraft;

  const order: string[] = [];
  const drafts = new Map<string, Draft>();
  const start = (k: string, d: Draft) => { order.push(k); drafts.set(k, d); return d; };
  const approved: string[] = [];
  let done_at: string | null = null;
  let reopened = false;
  let seq = 0;

  for (const ev of evs) {
    const p = ev.payload ?? {};
    const reasoning = typeof p.reasoning === 'string' ? p.reasoning : undefined;
    switch (ev.type) {
      case 'field_changed': {
        const k = `f:${p.field_key}`;
        const d = drafts.get(k);
        if (d?.t === 'field') { d.last_new = p.new_value ?? null; if (reasoning) d.reasoning = reasoning; }
        else start(k, { t: 'field', field_key: String(p.field_key), first_old: p.old_value ?? null, last_new: p.new_value ?? null, reasoning });
        break;
      }
      case 'section_changed': {
        const k = `s:${p.section_key}`;
        let d = drafts.get(k);
        if (d?.t !== 'section') d = start(k, { t: 'section', title: sectionTitle(p), text: false, moved: false });
        const sd = d as SectionDraft;
        sd.title = sectionTitle(p);
        if ('old_title' in p && sd.renamed_from === undefined) sd.renamed_from = String(p.old_title ?? '');
        if ('old_body' in p || 'new_body' in p) sd.text = true;
        if ('new_position' in p || 'new_parent_key' in p || 'old_parent_key' in p) sd.moved = true;
        if (reasoning) sd.reasoning = reasoning;
        break;
      }
      case 'money_changed': {
        const d = drafts.get('money');
        if (d?.t === 'money') d.neu = p.new;
        else start('money', { t: 'money', old: p.old, neu: p.new });
        break;
      }
      case 'payment_upserted': {
        const k = `p:${p.payment_id}`;
        const d = drafts.get(k);
        if (d?.t === 'payment') { d.last = p.after; }
        else start(k, { t: 'payment', created: p.created === true, deleted: false, before: p.before ?? null, last: p.after });
        break;
      }
      case 'payment_deleted': {
        const k = `p:${p.payment_id}`;
        const d = drafts.get(k);
        if (d?.t === 'payment') { d.deleted = true; d.last = p.row ?? d.last; }
        else start(k, { t: 'payment', created: false, deleted: true, before: p.row ?? null, last: p.row ?? null });
        break;
      }
      case 'field_rejected':
        start(`x:${seq++}`, { t: 'row', row: {
          label: `Declined your change to ${fieldLabel(p.field_key)}`,
          detail: `restored to ${fieldValue(p.field_key, p.restored_value)}`,
          ...(reasoning ? { reasoning } : {}) } });
        break;
      case 'section_rejected':
        start(`x:${seq++}`, { t: 'row', row: {
          label: `Declined your change to the "${sectionTitle(p)}" section`,
          detail: p.deleted ? 'the added section was removed' : 'the previous text was restored',
          ...(reasoning ? { reasoning } : {}) } });
        break;
      case 'section_added':
        start(`x:${seq++}`, { t: 'row', row: {
          label: `New section: "${sectionTitle(p)}"`,
          ...(reasoning ? { reasoning } : {}) } });
        break;
      case 'section_deleted': {
        const kids = Array.isArray(p.children) ? p.children.length : 0;
        start(`x:${seq++}`, { t: 'row', row: {
          label: `Section "${sectionTitle(p)}" removed`,
          ...(kids > 0 ? { detail: `including ${kids} subsection${kids === 1 ? '' : 's'}` } : {}),
          ...(reasoning ? { reasoning } : {}) } });
        break;
      }
      case 'field_reviewed':   approved.push(fieldLabel(p.field_key)); break;
      case 'section_reviewed': approved.push(`the "${sectionTitle(p)}" section`); break;
      case 'agreed':           done_at = ev.created_at; break;   // ascending order: last wins
      case 'status_changed':
        if (p.from === 'agreed' && p.to === 'negotiating') reopened = true;
        break;                 // renders ONLY as the reopened notice — never a row
      default: break;          // unknown/future types render nothing (never a raw type name)
    }
  }

  const NC = 'edited and restored (no net change)';
  const changes: DigestChange[] = order.map((k) => {
    const d = drafts.get(k)!;
    switch (d.t) {
      case 'row': return d.row;
      case 'field': {
        const same = String(d.first_old ?? '') === String(d.last_new ?? '');
        return { label: fieldLabel(d.field_key),
          detail: same ? NC : `${fieldValue(d.field_key, d.first_old)} → ${fieldValue(d.field_key, d.last_new)}`,
          ...(d.reasoning ? { reasoning: d.reasoning } : {}) };
      }
      case 'section': {
        const parts: string[] = [];
        if (d.renamed_from !== undefined && d.renamed_from !== d.title) parts.push(`renamed from "${trunc(d.renamed_from)}"`);
        if (d.text) parts.push('text updated');
        if (d.moved) parts.push('moved');
        return { label: `Section "${d.title}" edited`,
          detail: parts.length ? parts.join(' · ') : NC,
          ...(d.reasoning ? { reasoning: d.reasoning } : {}) };
      }
      case 'money': {
        const o = d.old ?? { total_cents: 0, discount_cents: 0 };
        const nu = d.neu ?? o;
        const parts: string[] = [];
        if (o.total_cents !== nu.total_cents) parts.push(`Subtotal ${formatCents(o.total_cents)} → ${formatCents(nu.total_cents)}`);
        if (o.discount_cents !== nu.discount_cents) parts.push(`Discount ${formatCents(o.discount_cents)} → ${formatCents(nu.discount_cents)}`);
        return { label: 'Project pricing updated',
          detail: parts.length
            ? [...parts, `Total due ${formatCents(o.total_cents - o.discount_cents)} → ${formatCents(nu.total_cents - nu.discount_cents)}`].join(' · ')
            : NC };
      }
      case 'payment': {
        if (d.created && d.deleted) return { label: `Payment added, then removed — ${payLabel(d.last)}`, detail: 'no net change to the schedule' };
        if (d.deleted) return { label: `Payment removed — ${payLabel(d.last)}`, detail: formatCents(Number(d.last?.amount_cents ?? 0)) };
        if (d.created) return { label: `Payment added — ${payLabel(d.last)}`, detail: `${formatCents(Number(d.last?.amount_cents ?? 0))}, ${payDue(d.last)}` };
        const parts: string[] = [];
        const b = d.before ?? {}; const a = d.last ?? {};
        if (b.amount_cents !== a.amount_cents) parts.push(`${formatCents(Number(b.amount_cents ?? 0))} → ${formatCents(Number(a.amount_cents ?? 0))}`);
        if (payDue(b) !== payDue(a)) parts.push(`${payDue(b)} → ${payDue(a)}`);
        if ((b.milestone ?? null) !== (a.milestone ?? null)) parts.push(`renamed from "${payLabel(b)}"`);
        return { label: `Payment updated — ${payLabel(a)}`, detail: parts.length ? parts.join(' · ') : NC };
      }
    }
  });

  const approvals = approved.length === 0 ? null
    : approved.length === 1
      ? { label: `Approved your change to ${approved[0]}` }
      : { label: `Approved ${approved.length} of your changes`,
          detail: approved.slice(0, 6).join(' · ') + (approved.length > 6 ? ` · +${approved.length - 6} more` : '') };

  return { changes, approvals, done_at, reopened };
}

// One digest per (job, closing party) covering that party's digest-worthy events since
// the recipient's last notification. mode 'beacon' = a session just closed (no age
// gate); mode 'cron' = the daily belt-and-braces sweep (only sessions idle-dead fire).
// baseUrl: the portal link base — both callers derive it via requestBaseUrl(req)
// (the beacon's request; health.ts's cron request), landmine-16-correct on preview.
export async function runDigestSweep(
  opts: { mode: 'cron' } | { mode: 'beacon'; closer: Party; clientId?: string },
  baseUrl: string
): Promise<{ sent: number; errors: number }> {
  const supa = serviceClient();
  const out = { sent: 0, errors: 0 };
  const closers: Party[] = opts.mode === 'cron' ? ['admin', 'client'] : [opts.closer];
  const idleCutoffMs = Date.now() - SESSION_IDLE_MINUTES * 60_000;

  for (const closer of closers) {
    const recipient = other(closer);
    const col = `${recipient}_last_notified_at`;   // stamp on the RECIPIENT's column

    let jobsQ = supa.from('jobs')
      .select('id, client_id, title, status, contractor_legal_name, admin_last_notified_at, client_last_notified_at')
      // Scope: LIVE NEGOTIATIONS ONLY (design pass N8). draft — the client cannot
      // open it; the invite is that transition's notification (open-to-client stamps
      // client_last_notified_at in the same write). signing+ — write-frozen; the
      // Slice-2 signing package is that transition's own communication. cancelled —
      // locked decision 13's deliberate out-of-band silence. complete — inert.
      // agreed stays IN: its window is empty by construction (the flip stamps both
      // columns), and a revert makes it negotiating again — the scope must not lose
      // the session that caused the revert.
      .in('status', ['negotiating', 'agreed']);
    if (opts.mode === 'beacon' && closer === 'client' && opts.clientId) {
      jobsQ = jobsQ.eq('client_id', opts.clientId);  // a client's beacon scans only their jobs
    }
    const { data: jobs, error: jobsErr } = await jobsQ;
    if (jobsErr || !jobs) { out.errors++; continue; }
    // Full-table scan is deliberate: solo-operator scale (tens of jobs), daily/typed cadence.

    for (const job of jobs) {
      try {
        const since = (job as any)[col] as string | null;
        let evQ = supa.from('events')
          .select('id, actor, type, payload, created_at')
          .eq('job_id', job.id).eq('actor', closer)
          .in('type', [...DIGEST_EVENTS])
          .order('created_at', { ascending: true }).order('id', { ascending: true });
        if (since) evQ = evQ.gt('created_at', since);
        const { data: evs, error: evErr } = await evQ;
        if (evErr) { out.errors++; continue; }
        if (!evs || evs.length === 0) continue;    // E9 LAW: no digest-worthy action -> NO email

        const composed = composeDigest(evs);
        // The done line renders only while the declaration still STANDS: the closer's
        // latest agreed postdates the job's last content change (either author's — the
        // GLOBAL read, same clock the agree predicate uses) and the job has not already
        // flipped (the flip's transactional pair told both parties everything).
        let done = false;
        if (composed.done_at && job.status !== 'agreed') {
          const lc = await lastContentChangeAt(supa, job.id);
          done = !lc || Date.parse(composed.done_at) > Date.parse(lc);
        }
        // A window with nothing renderable (possible only when the closer's lone act
        // was a since-staled done-declaration) sends nothing and is NOT stamped — it
        // harmlessly re-composes to nothing on later sweeps. No stamp-without-send
        // path exists; the at-least-once posture stays single-shaped.
        if (composed.changes.length === 0 && !composed.approvals && !done) continue;

        const newest = evs[evs.length - 1].created_at;
        // Cron mode: only sessions presumed DEAD fire (compare as Date — PostgREST
        // timestamps come back "+00:00"-suffixed; string comparison would be wrong).
        if (opts.mode === 'cron' && new Date(newest).getTime() > idleCutoffMs) continue;

        const { data: client } = await supa.from('clients')
          .select('name, email').eq('id', job.client_id).single();
        if (!client) { out.errors++; continue; }
        const to = recipient === 'admin' ? ADMIN_NOTIFY_EMAIL : client.email;

        const msg = changeReviewEmail({
          audience: recipient,
          recipient_name: recipient === 'admin' ? ADMIN_NAME : client.name,
          counterparty_name: closer === 'admin' ? ADMIN_NAME : client.name,
          job_title: job.title,
          portal_url: `${baseUrl}/`,               // SETTLED: the app root — it routes an
                                                   // authenticated viewer to their console or
                                                   // portal; per-job deep links are a later
                                                   // enhancement and no copy promises one.
          changes: composed.changes,
          approvals: composed.approvals,
          done,
          reopened: composed.reopened
        });
        await sendEmail({
          to, subject: msg.subject, html: msg.html, text: msg.text,
          template_key: 'change_review', job_id: job.id, client_id: job.client_id
        });
        // Stamp to the NEWEST COVERED event (send-then-stamp; see the pins above).
        await supa.from('jobs').update({ [col]: newest }).eq('id', job.id);
        out.sent++;
      } catch (e) { console.error('digest failed for job', job.id, e); out.errors++; }
    }
  }
  return out;
}
```

*(No change to `api/health.ts`, the `end-session` action, `session.js`, or the beacon contract — the mechanism's transport is untouched. W4/W5 pass unchanged: their probe events are content changes.)*

### R15 — TESTING addendum

(a) In the step-9 headline, replace `exactly ONE change-review email covering that session's changes — never one-per-edit.` with:

```markdown
exactly ONE change-review email covering that session's digest-worthy actions (v8.4.1: content edits, approvals, and the done-declaration — a pure-reading session sends NOTHING) — never one-per-edit.
```

(b) Insert immediately after step 10's fenced block (before 10b):

```markdown
**10-d. The pure-approval session digests** (v8.4.1 — the fault-2 regression probe): step 10's approvals are the admin's only actions since 9d's stamp, so the admin's beacon must produce exactly ONE digest to the client carrying the approvals roll-up — approvals are digest-worthy even though they are not content changes.
```

```bash
JWT=$(grep -m1 '^GATE_ADMIN_JWT=' .gate-scratch | cut -d= -f2-); \
SUPABASE_URL=$(grep -m1 '^PREVIEW_SUPABASE_URL=' .env.reference | cut -d= -f2-); \
SK=$(grep -m1 '^PREVIEW_SUPABASE_SECRET_KEY=' .env.reference | cut -d= -f2-); \
JOB=$(grep -m1 '^GATE_JOB_ID=' .gate-scratch | cut -d= -f2-); \
CE=$(grep -m1 '^GATE_CLIENT_A_EMAIL=' .gate-scratch | cut -d= -f2-); \
N0=$(curl -s "$SUPABASE_URL/rest/v1/email_log?job_id=eq.$JOB&template_key=eq.change_review&select=id" -H "apikey: $SK" -H "Authorization: Bearer $SK" | jq 'length'); \
curl -s -X POST "https://dev.contract.august.style/api/auth?_action=end-session" -H "Authorization: Bearer $JWT" \
  | jq -e '.ok==true and .digests_sent>=1' >/dev/null || { echo "FAIL 10-d: beacon sent nothing — the pure-approval session went silent"; exit 1; }; \
ROWS=$(curl -s "$SUPABASE_URL/rest/v1/email_log?job_id=eq.$JOB&template_key=eq.change_review&select=id,to_addr&order=id.asc" -H "apikey: $SK" -H "Authorization: Bearer $SK"); \
[ "$(printf '%s' "$ROWS" | jq 'length')" = "$((N0+1))" ] || { echo "FAIL 10-d: digest count did not advance by exactly one"; exit 1; }; \
printf '%s' "$ROWS" | jq -e --arg e "$CE" '.[-1].to_addr==$e' >/dev/null \
  && echo "PASS 10-d (the pure-approval digest reached the client)" || { echo "FAIL 10-d: recipient wrong"; exit 1; }
```

(c) Replace the 11c/11d fenced block with:

```bash
# 11c client approves the holdouts (review-change); 11d client agrees → agreed + the transactional
# PAIR (v8.4.1): contract_agreed to the admin AND contract_agreed_client to the client — on every
# flip, whichever party completed it — plus both digest stamps advanced; the agreement block
# reports agreed:true (drives the "Both parties are done" surface)
CJWT=$(grep -m1 '^GATE_CLIENT_A_JWT=' .gate-scratch | cut -d= -f2-); \
JOB=$(grep -m1 '^GATE_JOB_ID=' .gate-scratch | cut -d= -f2-); \
CE=$(grep -m1 '^GATE_CLIENT_A_EMAIL=' .gate-scratch | cut -d= -f2-); \
curl -s -X POST "https://dev.contract.august.style/api/jobs?_action=review-change" -H "Authorization: Bearer $CJWT" \
  -H 'Content-Type: application/json' -d "$(jq -n --arg j "$JOB" '{job_id:$j, verb:"approve", fields:["client_business"], sections:["scope"]}')" >/dev/null; \
RESP=$(curl -s -X POST "https://dev.contract.august.style/api/jobs?_action=agree" -H "Authorization: Bearer $CJWT" \
  -H 'Content-Type: application/json' -d "$(jq -n --arg j "$JOB" '{job_id:$j}')"); \
printf '%s' "$RESP" | jq -e '.ok==true and .agreed==true and .status=="agreed" and (.agreed_at|length)>0' >/dev/null \
  || { echo "FAIL 11d: $RESP"; exit 1; }; \
curl -s "https://dev.contract.august.style/api/jobs?_action=get&job_id=$JOB" -H "Authorization: Bearer $CJWT" \
  | jq -e '.agreement.agreed==true and (.agreement.client_agreed_at|length)>0' >/dev/null \
  || { echo "FAIL 11d: agreement block not agreed"; exit 1; }; \
SUPABASE_URL=$(grep -m1 '^PREVIEW_SUPABASE_URL=' .env.reference | cut -d= -f2-); \
SK=$(grep -m1 '^PREVIEW_SUPABASE_SECRET_KEY=' .env.reference | cut -d= -f2-); \
curl -s "$SUPABASE_URL/rest/v1/email_log?job_id=eq.$JOB&template_key=eq.contract_agreed&select=id" -H "apikey: $SK" -H "Authorization: Bearer $SK" \
  | jq -e 'length==1' >/dev/null || { echo "FAIL 11d: contract_agreed email"; exit 1; }; \
curl -s "$SUPABASE_URL/rest/v1/email_log?job_id=eq.$JOB&template_key=eq.contract_agreed_client&select=id,to_addr" -H "apikey: $SK" -H "Authorization: Bearer $SK" \
  | jq -e --arg e "$CE" 'length==1 and .[0].to_addr==$e' >/dev/null || { echo "FAIL 11d: contract_agreed_client email"; exit 1; }; \
curl -s "$SUPABASE_URL/rest/v1/jobs?id=eq.$JOB&select=admin_last_notified_at,client_last_notified_at" -H "apikey: $SK" -H "Authorization: Bearer $SK" \
  | jq -e '(.[0].admin_last_notified_at|length)>0 and (.[0].client_last_notified_at|length)>0' >/dev/null \
  && echo "PASS 11c/11d (flip pair sent, both stamps advanced)" || { echo "FAIL 11d: flip stamps missing"; exit 1; }
```

(d) Append after 12a's fenced block and after 12k's fenced block, one line each:

```markdown
*(v8.4.1 note: this re-flip re-sends the `contract_agreed`/`contract_agreed_client` pair and re-stamps both digest columns — expected, each flip is news; 11d pinned the single-flip counts, so repeat counts are not asserted.)*
```

(e) Replace the Sean's-checkpoint paragraph with:

```markdown
**Sean's ONE batched inbox checkpoint (end of the run)**: the invite renders + carries no credential; exactly one change-review digest per closed session (not one per edit), and every digest line is HUMAN — catalog labels and section titles, `$X,XXX.XX` money, no raw `field_key`/`section_key`/cent value anywhere (v8.4.1); the pure-approval digest (10-d) arrived with the approvals roll-up; the agreement-complete PAIR arrived — `contract_agreed` To him, plus the BCC copy of the client's `contract_agreed_client`; repeat flips (12a/12k) re-sent the pair; every send shows the BCC copy at `sean@august.style` (standing transport rule, once per template kind).
```

### R16 — `packet/brief.md`

(a) §5 item 8: replace `**Notification email templates** — the three transactional HTML emails (invite, change-review, contract-agreed). SYSTEM.` with:

```markdown
8. **Notification email templates** — the four transactional HTML emails (invite, change-review digest, contract-agreed to the admin, agreement-complete to the client). SYSTEM.
```

(b) Surface 5, "Done making edits." paragraph: replace `the job is agreed — show "Both parties are done — ready to finalize"; the admin is emailed to activate signing.` with:

```markdown
the job is agreed — show "Both parties are done — ready to finalize"; BOTH parties are emailed (the admin his finalize to-do; the client an agreement-complete confirmation of what happens next).
```

(c) Replace Surface 8 in full (from `### Surface 8 — Notification email templates (SYSTEM)` to the end of its "Data it binds" list) with:

```markdown
### Surface 8 — Notification email templates (SYSTEM)

**What it does.** The transactional HTML emails the platform sends. Four in Slice 1: the **invite** (on open-to-client), the **change-review digest** (one per editing session — the out-of-app face of the directed review list), the **contract-agreed** email to the admin, and the **agreement-complete** email to the client (the last two fire together, on the flip to `agreed`). They share the platform's visual language and NEVER carry a password or credential.

**What the user experiences.** The client receives an invite email — a link to log in and review/fill the contract, with no password inside. During negotiation, when the other party's editing session ENDS, the party now on the hook receives ONE digest email covering that session's actions: the content changes (each legible — old → new with real labels and section titles, money formatted as `$1,500.00`, never internal names or cents — plus the author's `reasoning` line when present), a single roll-up line for approvals ("Approved 3 of your changes"), a distinguished notice when the session reopened an already-agreed contract, and — when the closer declared done and it stands — a distinguished "«Name» is done making edits" line with the recipient's next step. One digest per editing session per party — never per keystroke — and a session with no digest-worthy action (edits, approvals, or a done-declaration; reading is not one) sends NOTHING. When both parties are done making edits, BOTH are emailed at once: the admin a "ready to finalize" to-do, the client an "agreement complete — here's what happens next" confirmation. Each is plain, robust HTML consistent with the app's look (design for broad email-client rendering — inline-safe, table-tolerant, no reliance on modern CSS that mail clients drop). Every email links to the app itself (login/portal); no email promises a per-change deep link.

**States it must render:**
- **Invite** (`template_key: "invite"`) — a login/review link, no password.
- **Change-review digest** (`template_key: "change_review"`) — the session's change list (one change and many); the approvals roll-up row; the reasoning line per change; the "reopened" notice variant; the "«Name» is done making edits" closing variant (admin-bound and client-bound next-step copy differ); the approvals-only variant (no content changes at all).
- **Contract-agreed** (`template_key: "contract_agreed"`) — to the admin: both parties are done making edits, ready to activate signing.
- **Agreement-complete** (`template_key: "contract_agreed_client"`) — to the client: terms are settled, nothing needed now, the signature copy arrives by email.
- **The shared header / footer / visual language** across all four.
- **The load-bearing rule, surfaced as a design constraint:** never a password or credential in any email.

**Data it binds:**
- Invite fires from open-to-client (`email: { to, template_key: "invite", message_id }`).
- The change-review digest (`template_key: "change_review"`) fires at the END of a party's editing session (session close / idle timeout — see § 2's end-session behavior), covering all of that session's digest-worthy actions; no digest-worthy action → no email.
- The contract-agreed / agreement-complete pair fires from `agree` on the flip to `agreed` (`template_key: "contract_agreed"` to the admin, `"contract_agreed_client"` to the client) — on every flip, whichever party completed it.
- Deliberate absence: `cancel` sends NO automated email (out-of-band by design).
```

### R17 — `packet/data-flow.md`

(a) In the entities list, append to the **events** entry (after the content-change-set sentence):

```markdown
The **digest-worthy set** adds `field_reviewed`, `section_reviewed`, and `agreed` on top of the content changes — approvals and the done-declaration ride the session digest even though they do not invalidate agreement — and a session with NO digest-worthy action sends no email at all.
```

(b) In the `agree` action line, replace `On the flip to `agreed`, emails the admin (`template_key:"contract_agreed"`).` with:

```markdown
On the flip to `agreed`, BOTH parties are emailed at once — the admin (`template_key:"contract_agreed"`, the finalize to-do) and the client (`template_key:"contract_agreed_client"`, the agreement-complete confirmation) — whichever party completed the flip.
```

(c) In "Server rules the UI must respect", replace the sentence `The out-of-app face of the same list is the session digest email — ONE "there are updates to review" email per editing session per party (`template_key: "change_review"`), rendering each change with its reasoning line; a session with no content changes sends NO email.` with:

```markdown
The out-of-app face of the same list is the session digest email — ONE email per editing session per party (`template_key: "change_review"`), covering that session's digest-worthy actions: content changes (rendered with real labels/titles, formatted money, and each reasoning line), a single approvals roll-up, a notice when the session reopened an agreed contract, and the closer's standing done-declaration; a session with no digest-worthy action sends NO email, and the email links to the portal (no per-change deep link is promised).
```

### R18 — `packet/data.js` (payload parity, two edits)

(a) In `updateSection`'s `_pushEvent(... 'section_changed', { section_key,` payload, add `title: row.title,` as the second key.

(b) In `reviewChange`'s two `section_rejected` `_pushEvent` payloads, add `title: row.title,` after `section_key: target.key,`.

### R19 — `v8_4_1_ADDENDUM_DESIGN.md` § Surface 8 (the CC-side mirror)

Replace section `### 8. Notification email templates — SYSTEM (client-facing + admin-facing recipients)` in full with:

```markdown
### 8. Notification email templates — SYSTEM (client-facing + admin-facing recipients)

- **What it does** — The transactional HTML emails the platform sends. Four in Slice 1: the **invite** (on open-to-client), **change-review digests** (**one digest per editing session** — the session closes on explicit exit or the inactivity auto-logout, then the other party gets ONE email covering that session's digest-worthy actions: content changes, approvals, and the done-declaration), and the **flip pair** — **contract-agreed** to the admin + **agreement-complete** to the client, both fired the moment both parties are done. Shared visual language with the platform; NEVER carries a password or credential.
- **What the user experiences** — The client receives an invite email — a link to log in and review/fill the contract, no password inside. During negotiation, when the other party finishes an editing session, you receive one "updates on your contract" email: each change legible (real labels and section titles, `$X,XXX.XX` money — never a raw key or cent count), a single "Approved N of your changes" roll-up, a distinguished notice if the session reopened an agreed contract, and a distinguished "«Name» is done making edits" line when their done-declaration stands. When both parties have agreed, the admin receives a "ready for signing" email AND the client receives an "agreement complete — here's what happens next" confirmation. Each is plain, robust HTML consistent with the app's look.
- **States it must render** — invite (`template_key:"invite"`) — login/review link, no password · change-review digest (`template_key:"change_review"`) — variable-length change list + approvals roll-up + reasoning lines + the reopened notice + the done-line closing (audience-specific next-step copy) + the approvals-only variant · contract-agreed (`template_key:"contract_agreed"`) — to the admin, ready for `activate-signing` · agreement-complete (`template_key:"contract_agreed_client"`) — to the client, terms settled + what happens next · the shared header/footer/visual language across all four · the load-bearing constraint surfaced as a design rule: NEVER a password/credential in any email.
- **Binds** — invite fires from open-to-client (`email:{ to, template_key:"invite", message_id }`); the change-review digest fires from the session-close mechanism (the `end-session` beacon / inactivity auto-logout; specced in IMPLEMENT Phase 1.4), covering the session's digest-worthy events (`DIGEST_EVENTS`) with each change's reasoning line rendered, linking into the portal (no per-change deep link promised); the contract-agreed / agreement-complete pair fires from `agree` on every flip to `agreed` (To `sean@august.style` / To `clients.email`), and the flip stamps both `*_last_notified_at` columns. Transport rule (not a template concern): every outbound send BCCs `sean@august.style` (suppressed when To equals it). Note the deliberate absence: `cancel` sends NO automated email (out-of-band by design). Required portal/console behavior CD designs around: the inactivity timeout auto-logs-out and fires the same `end-session` beacon as explicit exit.
```

### R20 — `assets/docs/CONTRACT_PAYMENTS.md` § Email Architecture, "Sends in the flow"

In the "Sends in the flow" bullet, replace `change-review notifications (one digest per editing session), contract-final notice (to admin),` with:

```markdown
change-review notifications (one digest per editing session, covering content edits, approvals, and done-declarations — never per-edit, nothing on a no-action session), the agreement-complete pair on the flip to `agreed` (contract-agreed to the admin + agreement-complete to the client, both digest stamps advanced in the same handler),
```

---

## §4 Explicitly out of scope — deliberately not designed here, with reasons

- **Per-job / per-change deep links in emails.** A Session-B item. Every email designed above links to the app root, and no copy promises more ("review the changes" routes through login to the portal, where the directed review list is the landing experience). When deep links land, only `portal_url`/`job_url` values change — no template shape changes.
- **The admin console's "what needs me today?" surface** (pending counts, `agreed` queue, has-signed-in). An open finding for a later fold; this pass makes the INBOX answer the question (the digest's done line + `contract_agreed`), which is the Slice-1-appropriate half.
- **Slice-2+ emails** — `signature_review`, the signing package (signed PDF + first invoice + first payment request in one email), payment requests, reminders, receipts. Their existence and template keys are already pinned in the guide's Slice-2/3 direction; their content is those slices' design work. Nothing here constrains them beyond `formatCents`/date-format sharing (N7) — which they inherit for free.
- **In-app notification affordances** (badges, toasts, an activity center). The brief's KILL list forbids them; the directed review list + the event feed remain the only in-app faces.
- **Cancellation communication.** Locked decision 13 pins it out-of-band; restated in N10, not reopened.
- **Digest delivery windows / quiet hours / batching across jobs.** One email per (job, session) is the pinned grain; cross-job batching would blur which contract moved and saves nothing at solo-operator volume (goal 7's ceilings are quota-level, not per-message).
- **The `delete-section`-needs-no-reasoning gap and the client-money-contest gap.** Interaction-design findings in the open-findings ledger, not notification faults; their eventual folds will ride this digest unchanged (deletes already render; a future money-contest verb would join `DIGEST_EVENTS` by editing one constant).
- **Forgot-password / auth emails — SUPERSEDED by design pass v8.4.2, which designs them in full.** This bullet was written against locked decision 3's temp-password onboarding; that decision is amended, the temp password is gone, and self-service password reset ships. The five auth-flow templates (`client_setup`, `client_setup_reminder`, `setup_complete`, `password_reset`, `client_setup_alert`) are specified in `v8_4_2_DESIGN_PASS_ONBOARDING.md` §1 N16 and §2. Nothing in the notification mechanism changes as a result: they are transactional sends through the same transport, they never join `DIGEST_EVENTS`, and the digest's own counts are untouched.

**Exit check**: every fault in the charge has a designed answer (fault 1 → N3; fault 2 → N2/N4; fault 3 → N7/N11/N12/§2; fault 4 → N8; floor item 5 → N9; floor item 6 → N5/N6/N10); nothing above is deferred, and no alternative is left open anywhere in this document.
