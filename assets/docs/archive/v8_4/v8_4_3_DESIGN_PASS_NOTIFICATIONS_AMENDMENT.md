# v8.4.3 — Functionality Design Pass, AMENDMENT: the notification layer under the hard submission gate

**Date**: 2026-07-29 · **Status**: DESIGN PASS — feeds the v8.4.3 fold. **This is P2 of three.** P1 (`v8_4_3_DESIGN_PASS_CONTRACT_EDITING.md`, 3,971 lines) owns the editor lease, the change set, the staged edit store, FINALIZE/DISCARD/RESUME/REMIND and the review walk; this pass BINDS to those objects and does not redesign them. P3 owns the value/document layer. This pass AMENDS `v8_4_1_DESIGN_PASS_NOTIFICATIONS.md`: everything in that document that is now false is **deleted**, not annotated, and §3 carries the deletion as a paste-ready block.

**Source of truth**: `assets/docs/archive/v8_4/uxui_CONTRACT_EDITING.md` — Sean's screen-by-screen walk. Where it states a REQUIREMENT it is law; where it proposes a MECHANISM it is a strong default this pass may replace only by naming the requirement it serves and arguing the replacement serves it better. Every replacement is labelled **⟲ MECHANISM REPLACED** at its point of use; there are **two**, both in §1, both listed again in the exit check. Every mechanism of Sean's that is KEPT says so where it is kept.

**What changed, and why it reaches this far.** The build guide notified via a **session digest**: it inferred that a party had stopped editing using three stacked heuristics — an exit beacon, a frontend inactivity timeout, and a nightly cron sweep — composed a window of that party's events since a watermark column, and mailed the other party. Sean's walk deletes the premise: *"We were thinking before that logout or other random unintentional session end before submitting contract changes should count as finalizing changes to send to the other users, but in writing the UX/UI it is clear that is not how this should work… The editing user must reach the end and hit that finalize button."* **One explicit declaration replaces three inference heuristics.** Everything the old layer built to compensate for not knowing when a session ended — the watermark columns, the window query, the age gate, the idle constant, the sweep, the send-then-stamp at-least-once posture, the accepted beacon/cron double-send, the "dead-but-unrenderable window" re-scan — exists to answer a question the FINALIZE button now answers exactly. All of it goes.

**What this pass decides.** That `composeDigest` becomes a composer over a CHANGE SET rather than a time window, and that its coalescing pass dies because P1 moved coalescing into the database. That `jobs.admin_last_notified_at` / `client_last_notified_at` are **removed from the Slice-1 migration** (a delta, stated). That `end-session` keeps exactly one job and it is not a notification job. That the cron sweep **survives**, loses the digest, and keeps the onboarding cadence, which is genuinely time-based. That the pinned template set goes from nine kinds to **twelve** — `change_review` retired, four negotiation kinds added — and that every one of them fires **inline, in the action that caused it**, at most once, guarded by the same database facts that guard the action. And that E9 survives, strengthened from a composer's emptiness check into a database precondition.

**What stands unchanged.** Every locked decision. The Resend transport, the standing BCC to `sean@august.style` with the duplicate suppressed when To == BCC, `ADMIN_NOTIFY_EMAIL = 'sean@august.style'` and the self-loop rule, `email_log` on every send, `requestBaseUrl(req)` as the link base, `sendEmail` never throwing, no credential in any email, `cancel` sending nothing (locked decision 13), the app root as every link target with no deep links promised anywhere, `formatCents` as THE money formatter shared with Slice 2, the `%B %d, %Y` string-split date rule and its no-`new Date('YYYY-MM-DD')` trap, and the five v8.4.2 auth/onboarding template kinds with their 8/12-day cadence.

---

## AWAITING SEAN — **EMPTY**

Nothing on this list. Every fork was settled from the corpus (`uxui_CONTRACT_EDITING.md`, `CONTRACT_PAYMENTS.md` § Functionality & Experience Specification, `GOALS.md`, and P1's spine), and every remaining call was reversible and goal-consistent, so it was **made and flagged** per `~/.agents/AGENTS.md § VI`. The flagged-reversible list is below so a reader sees exactly what was decided rather than asked, and how to reverse each in one line.

| # | Decision | Reverse by |
|---|---|---|
| 1 | A bare, non-completing `agree` gets its OWN email (`party_done`, **D9**) | delete the `party_done` module + the one send site in `agree`; the console's `viewer_agreed` signal already carries the state |
| 2 | `change_review` is RETIRED rather than reused for the FINALIZE send (**D5**) | keep the string and drop `changes_submitted`; costs the `change_review`/`change_set_reviewed` one-letter collision in `email_log` |
| 3 | Twelve template kinds rather than eleven (i.e. #1 taken) (**D5**) | with #1 reversed the total is eleven; nothing else moves |
| 4 | REMIND is **stamp-then-send with a rollback on transport failure** (**D8**) | drop the rollback UPDATE and accept that a Resend hiccup eats the 24-hour window |
| 5 | `notified` on the FINALIZE response means the ACTUAL send result, not "a package was submitted" (**D7**) | return `data.change_set.state === 'submitted'` instead; the testing assert changes with it |
| 6 | The `submitted_at` stamp renders in **UTC with the label shown** (**D6**) | pick a timezone; but an email cannot know the reader's, and two parties may not share one |
| 7 | `itemLabel` returns the **bare name**, and consumers decorate (**D10**) | it is P1's declared helper with an unwritten body; this pass authored it — see D10's boundary note |

---

## ⚠ TWO STRUCTURAL FINDINGS THE ORCHESTRATOR MUST SEE BEFORE APPLYING ANYTHING

**(1) `api/_lib/editor.ts` has no authored file contents anywhere in the corpus.** P1 pins its exports in the skeleton (R2b), its signatures in §1.2.1 (R11), and imports it from `api/jobs.ts` (R12b) — but no phase writes the file. `EDITOR_LEASE_MINUTES`, `EDITOR_HEARTBEAT_MINUTES`, `REMIND_THROTTLE_HOURS`, `CHANGE_SET_NAME_MAX`, `CHANGE_SET_DESC_MAX`, `VERDICT_NOTE_MAX`, `TARGET_KINDS`, `comparableKeys` and `itemLabel` are all declared and none is written. **This pass authors `itemLabel` only** (P2-R34) — because it is the single guarantee that no raw identifier ever prints, which is this pass's invariant to hold, and "unstated is unbuilt." The remaining exports are P1's and are still owed. Do not open execution with `editor.ts` half-written.

**(2) Three of P1's blocks are edited by this pass rather than merely coexisted with, and one is superseded outright.** P1 flagged R6, R9, R21 and R24 as shared. R9 and R24 are true shared-clause edits and are handled that way. **R6 and R21 cannot be**: R6 inserts a sentence into a paragraph this pass deletes in full, and R21 inserts code immediately before a line this pass deletes (`const result = await runDigestSweep(...)`). Both are marked **VOID — superseded**, and P1's own text is carried **verbatim** inside the superseding blocks so nothing P1 decided is lost. In addition, P1's **R10, R2(c), R15, R17 and R18** carry the two stamp columns or a send site; this pass edits their *replacement text* in **POST-P1** blocks that quote P1's own strings byte-exactly. **Apply order is therefore: the v8.4.2 onboarding blocks R21–R35 and the `git mv` → P1's blocks → P3's blocks → THIS pass's blocks.** Every block below states its dependency in its header.

---

## §1 The design

### D1 — The unit of notification is the PACKAGE, and every send is INLINE

Nothing is transmitted until FINALIZE, so there are exactly three moments a package moves, and each is a single HTTP action with a single owner:

| moment | action | who is told | what they are told |
|---|---|---|---|
| a package is sent | `finalize-changes` | the REVIEWER | its name, its description, when, and every change in `seq` order |
| a package is answered | `close-review` | the AUTHOR | the verdict on every change with its required note, plus the required closing message |
| a package is still waiting | `remind` | the REVIEWER | that it is waiting, how long, and how many changes |

**Every one of these fires inline in its own handler, after the RPC commits, in the same request.** No sweep, no watermark, no queue, no eventual consistency. This is the single largest simplification the hard gate buys and it is the reason the stamp columns die (D2): a sweep needs a watermark to answer "what have I already told them"; an inline send does not, because the send and the movement are the same act.

**Failure posture, unchanged from every other transactional send in the system:** `sendEmail` never throws — it returns `{ sent, message_id, error? }` and writes the failure to `email_log`. A transport failure therefore never fails a FINALIZE, a close-review, or an agree. The package is `submitted` in the database and visible in the app regardless; the email is the out-of-app face, never the transport of truth. *(Goal 5 — the DB is the source of truth; goal 2 — the change history is legible with or without the mail.)*

**Idempotency comes free, and it is stronger than the posture it replaces.** FINALIZE cannot run twice on one set (it requires an `open` set owned by the caller and flips it to `submitted`). `close-review` cannot run twice (it requires `state='submitted'` and flips to `closed`). `remind` is a conditional UPDATE. **So each email fires at most once per package movement, enforced by the same partial unique indexes and state checks that enforce the movement itself.** The retired design's "send-then-stamp = at-least-once" posture, its accepted "concurrent beacon+cron double-send in a tiny window," and its "no stamp-without-send path exists" reasoning all had exactly one job — making an unreliable trigger safe — and all three retire with the trigger. *(Goals 1, 7.)*

*(Sean's mechanism KEPT: "After one party submits contract changes, the other user gets an email. The email has a URL that takes them to the admin so they can log in." — that is the FINALIZE send and its app-root link, built exactly as described.)*

### D2 — `jobs.admin_last_notified_at` / `client_last_notified_at` are REMOVED from the Slice-1 migration

Their whole job was to bound the digest's window: *the digest for X covers the OTHER party's events newer than `X_last_notified_at`.* With no window there is no bound to store.

Every other use was a consequence of that one, and each dies with it: `open-to-client` stamped `client_last_notified_at` in the same atomic write so a client's first digest would not replay pre-invite draft edits — but a client's first email is now the invite and their first *package* email is a FINALIZE they can see in full, so there is nothing to suppress. The `agree` flip stamped both columns so no post-flip digest could re-narrate pre-flip history — but no post-flip digest exists. `jobs.get`'s pick-list deliberately excluded them; that exclusion note goes with them.

**Is there a surviving question they could answer?** "When did we last email this party about this job" — already answered, and answered better, by `email_log` (`job_id` + `template_key` + `created_at` + `status`), which the console already reads for the onboarding state and which distinguishes *which* email rather than merely *when*. A second, coarser source of the same truth is the known-wrong-twin pattern the plan bans.

**This is a migration delta and it is clean.** The Slice-1 migration has not been pushed — Slice 0 shipped the schema only, and P1's R10 is rewriting the file wholesale. So the columns are **never added**, not dropped: two `alter table` lines leave §1.2.0's DDL, two lines leave the rollback, the count in P1's prose and skeleton goes **seventeen → fifteen**, and the commit message drops "digest columns." Nothing exists in production to migrate. *(Goal 1 — one boring schema; goal 5 — one source of truth for anything a human might ask.)*

### D3 — `end-session` keeps exactly ONE job, and it is not a notification job

`end-session` survives. It loses its entire notification role: `runDigestSweep` is deleted, `digests_sent` leaves its envelope, and the action sends **no email of any kind**. What remains is P1's R21 clause, and only it: **release any editor lease the caller holds.**

**Why the beacon keeps a job at all**, given that it is unreliable: because P1's lease expiry is what *guarantees* release, the beacon is what makes release *prompt*. An explicit sign-out that frees the editor immediately is a real product win — the other party is not locked out for the remainder of a 15-minute lease after their counterparty deliberately left. That is an optimisation with a hard floor beneath it, which is exactly the shape a beacon should have. **Delete the beacon entirely and nothing breaks; it is fifteen minutes slower.** ⟲ This is P1's MECHANISM REPLACED (1) inherited and completed on the notification side.

**Why it may never regain a notification role, stated as a rule for future readers:** a session ending is not a package moving. If a party edits for an hour and logs out, the correct number of emails is zero, because they sent nothing. The beacon cannot know anything the FINALIZE button does not know better, and re-attaching a send to it would resurrect exactly the inference stack Sean deleted.

**Envelope change:** `{ ok: true, digests_sent }` → `{ ok: true, leases_released }`. The new number is observable, assertable, and describes the action's only remaining effect. `data.js`, `data-flow.md`, the design addendum's Surface-8 binds note, §1.5.5's `session.js` comments and the testing addendum all carry it.

**Multiple beacons stay harmless, for a new reason:** the old answer was "the server dedupes" (the stamp). The new answer is that releasing an already-released lease updates zero rows. State it in the code, because the old reason is quoted in §1.5.5's CD pins and a reader will look for it.

### D4 — The cron sweep is NOT deleted: it loses the digest and keeps the onboarding cadence

`api/health.ts` stays, keeps its `CRON_SECRET` gate, keeps its DB liveness probe, and keeps **`runOnboardingSweep`**. It loses `runDigestSweep`, the `digests` block in its response, and the `SESSION_IDLE_MINUTES` age gate that existed only to keep the 9am cron from mid-session-firing.

**The line between what stays and what leaves is exactly "did a human declare intent?"** — and it is worth writing down because it is the rule that decides every future sweep:

- **LEAVES — the digest.** A party stopping editing is a human act with a declaration available: the FINALIZE button. Inferring it from wall-clock silence was always a workaround for not having that button. Now we have it.
- **STAYS — the onboarding cadence (§1.4.e.2).** A setup link approaching its 12-day expiry is **not** a human act. Nobody clicks "my link is about to expire"; the client's whole problem is that they have done nothing. Only a clock can notice, and the design already triggers on a fact we own (`setup_completed_at IS NULL`) rather than on email opens. Its day-8 reminder and day-12 admin alert, its three no-double-send guarantees, its per-step stamp columns, its re-issue NULLing, and its E9-parallel dev-testability posture all stand **byte-for-byte untouched**.

`SESSION_IDLE_MINUTES` is deleted from `api/_lib/` entirely. §1.5.5's `session.js` keeps its 30-minute auth-inactivity timer — that is an auth concern, not a digest concern — but its ordering constraint re-anchors: it used to be pinned "≥ `SESSION_IDLE_MINUTES`" so the cron could not digest a session the UI thought was live; it is now pinned **longer than `EDITOR_LEASE_MINUTES` (15)** so the editor lease always dies first and the two timers can never disagree about whether a session is alive. That re-anchor is P1's R22 clause (c) and this pass adopts it rather than restating it. *(Goals 1, 7 — no new infrastructure, and one fewer moving part than before.)*

### D5 — Twelve template kinds: `change_review` RETIRED, four negotiation kinds added

The pinned set was **nine** (`invite`, `change_review`, `contract_agreed`, `contract_agreed_client`, `client_setup`, `client_setup_reminder`, `setup_complete`, `password_reset`, `client_setup_alert`). Eight survive untouched. `change_review` does not.

| `template_key` | module | To | fired by | status |
|---|---|---|---|---|
| `invite` | `invite.ts` | client | `open-to-client` | unchanged |
| **`changes_submitted`** | `changes-submitted.ts` | reviewer | `finalize-changes` | **NEW** |
| **`change_set_reviewed`** | `change-set-reviewed.ts` | author | `close-review` | **NEW** |
| **`change_remind`** | `change-remind.ts` | reviewer | `remind` | **NEW** |
| **`party_done`** | `party-done.ts` | other party | `agree` (non-completing, new) | **NEW** |
| `contract_agreed` | `contract-agreed.ts` | admin | the completing flip | unchanged |
| `contract_agreed_client` | `contract-agreed-client.ts` | client | the completing flip | unchanged |
| `client_setup` | `client-setup.ts` | client | `create-client` · `resend-setup-link` | unchanged |
| `client_setup_reminder` | `client-setup-reminder.ts` | client | the onboarding sweep | unchanged |
| `setup_complete` | `setup-complete.ts` | client | `complete-setup` | unchanged |
| `password_reset` | `password-reset.ts` | client | `request-password-reset` · `send-password-reset` | unchanged |
| `client_setup_alert` | `client-setup-alert.ts` | admin | expiry · bounce · surname burn | unchanged |

**9 − 1 + 4 = TWELVE.** Twelve modules under `api/_lib/emails/`, twelve members of the `TemplateKey` union.

**Why `change_review` is retired rather than reused.** Its name is still *accurate* for the FINALIZE send, and the guide made it a named pin (§1.0.9 tail item 6) precisely to stop key-string drift, so reuse is the low-churn answer. It loses anyway, for one decisive reason: there are now three negotiation emails where there was one, and `email_log.template_key` is read as **data** — v8.4.2 gave `client_setup_reminder` its own key specifically so the sweep's no-double-send assertion and the console's "reminded" state could see it distinctly. If the FINALIZE send keeps `change_review`, the durable log reads `change_review` (a package arrived) beside `change_set_reviewed` (a package was answered) — **one letter apart, forever, in the artifact a human greps at 2am when a client says they never got the email.** That is a legibility hazard the pin was never meant to protect.

**And the naming choice is doing real work.** `changes_submitted` and `change_set_reviewed` are the **exact strings P1 assigned to the two events** (`EVENT_TYPES` gains `changes_submitted` and `change_set_reviewed`, N14). Making the `template_key` identical to the `events.type` collapses two vocabularies into one: "did the email for this event fire?" becomes a comparison of equal strings rather than a mapping a reader has to hold. `change_remind` and `party_done` are the only new coinages, and neither has an event because neither is a content change — `reminded_at` and the `agreed` event are their records.

**Why four modules and not two with flags.** The project's established pattern is one self-contained module per template kind — all nine existing modules define their own `FONT`/`esc`/`button`/`shell`, deliberately, so each is individually reviewable and no template can break another. Four new modules follow that pattern. The one place merging was genuinely tempting — `change_remind` re-sending `changes_submitted`'s body — is rejected on content grounds, not structure: a reminder's job is *"this is still waiting,"* and re-listing twelve rows the recipient already has in their inbox and on their screen is noise. `change_remind` is deliberately SHORT and carries **no rows**. (This is the same reasoning v8.4.2 used to give `client_setup_reminder` its own firmer, shorter copy rather than re-sending `client_setup`.)

**Not extracting a shared shell module is deliberate.** Doing it now would touch all twelve modules mid-fold, for chrome, and break the "each template file is complete on its own" property. Stated so nobody "fixes" it.

### D6 — What each new email says, and what it must NEVER contain

Copy below is **intent**, not final wording — CD owns the voice; the meaning each line must carry is what is pinned. §3's blocks carry the complete authored modules.

---

**`changes_submitted` — to the REVIEWER, on FINALIZE at `negotiating` or `agreed`.**

- **Subject:** `<set_name> — <n> change(s) to review — <job_title>` (name truncated at 60; `n` = `item_count`, which is exactly the row count, D7).
- **Preheader:** `<author> sent these <stamp> · <first 90 chars of the description>`.
- **Body, in this order:** the greeting · *"<author> sent you a set of changes to <job_title>."* · **the reopened notice** when this package reverted an `agreed` contract · **the PACKAGE BOX — the NAME in heading weight, the DESCRIPTION beneath it, and the sent-at stamp** · *"<n> change(s):"* · **the rows, one per change item, in `seq` order** (label · detail · the author's optional note, quoted-italic) · the CTA **Review the changes** → the app root · the explainer.
- **The package box is the whole point of the design and it comes BEFORE the rows.** Sean: *"a modal that is similar to the contract editor UI that does also start by presenting the NAME and DESCRIPTION that the other party gave their changes. It also includes the date and time the changes were completed."* The email is the out-of-app face of that modal and it opens the same way — **intent reaches the reviewer ahead of evidence**, in the inbox as on the screen. A reviewer who reads *"Changing number of payments / Adding a third payment milestone instead of just two"* before eight diffs reads them as one argument. *(Goals 2, 3.)*
- **The explainer describes the actual walk**, so the reviewer knows what they are being asked to do before they click: *"You'll go through the changes one at a time, in the order they were made. For each one you can approve it, decline it (which puts the previous version back), or propose a different value — each with a short note back to <author>. When you're through you'll leave them a message and choose whether to make your own changes or approve the contract as it stands."*
- **NEVER contains:** a raw `field_key`, `section_key`, `pay_` id or `chg_` id · a raw cent integer · any credential · any verdict (there are none yet) · the other party's unsent draft (it does not exist on the wire) · a per-item deep link (none exists, and no copy may imply one) · the word "digest."
- **`<stamp>` renders `<Month D, YYYY> at <h:mm A> UTC`**, label always shown. An email cannot know its reader's timezone and the two parties may not share one; the codebase's existing pattern (`onboarding.ts`'s `expiresHuman`) already renders UTC. The in-app surface localises because it has the browser's zone. Stated so nobody "fixes" it to a hardcoded zone.

---

**`change_set_reviewed` — to the AUTHOR, on `close-review`.**

- **Subject:** `<set_name> — <summary> — <job_title>` where `<summary>` is `all <n> change(s) approved` when nothing was declined or countered, else the non-zero verdict terms joined (`2 approved, 1 declined, 1 countered`).
- **Body, in this order:** the greeting · *"<reviewer> reviewed «<set_name>» on <job_title>."* · **the reviewer's CLOSING MESSAGE, quoted, in a distinguished box, FIRST** · the tally line · **the verdict rows in `seq` order** — the same label and detail the author read when they sent it, plus the outcome (`Approved` · `Declined — restored to $150.00` · `Countered — they propose $175.00`) and their **required note**, quoted · **the what-happens-next notice** · the CTA **See their responses** · the explainer.
- **The closing message leads because it is REQUIRED and therefore always present** — Sean made it required precisely so it is read, and it is the human half of the answer. The rows are the mechanical half.
- **The what-happens-next notice is where N9's done line survives, re-homed and now exact.** It fires from a state transition rather than a stale-declaration heuristic, so it can no longer be wrong:
  - `next: 'approve'`, to the **admin**: *"<Reviewer> is done making edits. Once you're done too, the contract is ready to finalize."*
  - `next: 'approve'`, to the **client**: *"<Reviewer> is done making edits. Review the current version, and when everything reads right, press "I'm done making edits" — that's what makes the contract final for both of you."*
  - `next: 'edit'`, either: *"<Reviewer> is making their own changes now. You'll get them in an email as soon as they send them — the contract editor is theirs until then."*
- **The explainer encodes P1's N5 (there is no reply change set) directly in the copy**, so the author is not left waiting for a review step that does not exist: *"There's nothing to review back — these are their answers to your changes. If you want to keep negotiating, make your changes and send them the same way you sent these."* Without that line the author's most likely next act is to wait. *(Goal 2.)*
- **NEVER contains:** raw identifiers or cents · any suggestion the author must formally approve the verdicts · the reviewer's newly-staged draft when `next:'edit'` (nothing is transmitted until they FINALIZE) · a deep link.

---

**`change_remind` — to the REVIEWER, on `remind`.**

- **Subject:** `Still waiting: <set_name> — <n> change(s) to review — <job_title>`.
- **Body:** the greeting · *"<author> is still waiting on your review of these changes to <job_title> — <n> change(s), sent <stamp>."* · the package box (name + description + stamp) · the CTA **Review the changes** · one closing line: *"If it all looks right, the review is quick — you can approve every change in one pass and be done."*
- **Deliberately SHORT and carrying NO rows** — they are in the first email and on the screen. Firmer than the original, not scoldy; the `client_setup_reminder` precedent, applied.
- **The closing line is checked against the rules and is not the bare-click APPROVE.** A reviewer holding an outstanding package **cannot** bare-click `agree` — P1's `agree` returns `409 must_review_first` and P1's `open-editor` returns `409 review_first`. Copy promising "just approve the contract" would describe a 409. What IS true is that a reviewer who is happy can walk the package quickly and approve every item, so that is what the line says. *(Goal 3 — the email must not teach a flow the server refuses.)*
- **NEVER contains:** the rows · a deadline that does not exist · a guilt line · raw identifiers.

---

**`party_done` — to the OTHER PARTY, on a first, non-completing, genuinely-new `agree`. (See D9 for why it exists.)**

- **Subject:** `<counterparty> is done making edits — <job_title>`.
- **Body:** the greeting · the done notice, **verbatim from the retired N9's two audience variants** (they were right; only their carrier changed) · the CTA **Open the contract** · one explainer line: *"Nothing is locked — either of you can still make changes; the contract is final only once you're both done on the same version."*
- **NEVER contains:** a change list (there is no package) · a count · raw identifiers · any implication that the recipient must act immediately.

### D7 — What `composeDigest` becomes: a composer over the CHANGE SET, with its coalescing pass deleted

`composeDigest(evs)` in `api/_lib/digest.ts` is replaced by **`composeChangeRows(items)`** and **`composeVerdictRows(items)`** in **`api/_lib/notify.ts`**. The file is renamed because its identity changed completely — a sweep became a composer plus three senders — and leaving the old name would make a reader look for a sweep that is not there.

**The coalescing pass dies, and it dies UPWARD into the database.** P1's `stage_change_tx` UPSERTs on `(change_set_id, target_kind, target_key)`: edit the same field five times and the set holds one row, `before` from the first touch, `after` from the last, `seq` from the first touch. That **is** the old composer's job — same rule, same first-occurrence ordering, evaluated once at write time under the jobs-row lock instead of re-derived on every render. So the whole `Draft`/`drafts`/`order`/`start()` machinery, the five draft types, the two-pass structure and the per-type merge branches are **deleted**. What survives is the *rendering*: `trunc`, `humanDate`, `fieldValue`, `payDue`, `formatCents`, and one total per-item row builder. The composer goes from ~150 lines to ~60 and from a stateful fold to a `map`.

**⟲ MECHANISM REPLACED (1) — the never-omit-the-no-op rule is replaced by a row-count IDENTITY.** *Requirement served:* an email must never undercount what the recipient will see in the app, because an email that disagrees with the screen looks broken and costs the platform its credibility (goal 3). *The retired mechanism:* render `edited and restored (no net change)` for a net no-op and never drop the row — because under the flag model a no-op write still left a live review flag, so the app's list counted a row the email might not. *Why the replacement is better:* under the hard gate a net no-op **cannot reach a package at all** — `finalize_change_set_tx` deletes every `set` item whose `after` equals current truth, and `422 empty_change_set` fires if that empties the set; P1's op-transition table deletes an `add`-then-`remove` item outright. So the app's `item_count` and the email's row count read the *same rows*. The rule becomes:

> **`composeChangeRows(items).length === items.length === change_set.item_count`, always. The composer filters nothing, merges nothing, and drops nothing.**

That is an *identity a harness can assert* rather than a rule a composer must remember to obey — the same class of improvement as replacing a check-then-act with a conditional UPDATE. And the retired copy string `edited and restored (no net change)` is **deleted**, because in a submitted package it would be a lie: every item there is a real change by construction. The composer's total-function backstop, for a `set` whose parts somehow compute empty, is the honest `edited`.

**The row builder is total across all five kinds and three ops** — no case is left to a builder:

| kind | op | label | detail |
|---|---|---|---|
| `field` | `set` | the catalog label | `<old> → <new>`, type-formatted |
| `title` | `set` | `Project name updated` | `<old> → <new>` |
| `money` | `set` | `Project pricing updated` | changed components + **always** `Total due <old> → <new>` |
| `section` | `add` | `New section — <title>` | — |
| `section` | `set` | `Section edited — <title>` | `renamed from "<old>"` · `text updated` · `moved`, joined ` · ` |
| `section` | `remove` | `Section removed — <title>` | `including <k> subsection(s)` when the snapshot carried children |
| `payment` | `add` | `Payment added — <milestone>` | `<amount>, <due phrase>` |
| `payment` | `set` | `Payment updated — <milestone>` | changed parts joined ` · ` |
| `payment` | `remove` | `Payment removed — <milestone>` | `<amount>` |

**Two copy changes from the retired §2, each with its reason.** (a) The section rows move from `Section "X" edited` to the **em-dash form** used by every payment row — it front-loads the ACT (which is what a scanning reviewer looks for), it makes all six section/payment forms read uniformly, and it removes the nested-quote failure entirely (a title containing `"` produced `Section ""Foo" Bar" edited` in the text part, where `esc()` does not run). (b) The `money` row now emits `Total due` **unconditionally** rather than only when a component changed — `total_due` is the number the client assents to and the number `{{total_due}}` prints, and a money item that reached a package changed something by construction. *(Goals 2, 3, 5.)*

**`moved` detection now includes `after_key`.** P1's `comparable()` strips `position` from a section snapshot and encodes order as `after_key` instead. A reorder therefore shows up as an `after_key` difference and nothing else — so a builder checking only `parent_key`/`position` would render a reorder as a change with an empty detail. The rule is written into the table above and into the harness assertion set.

**`composeVerdictRows(items)`** renders the same label and detail (so the author recognises what they sent) plus a total `outcome` string per verdict — `Approved` · `Declined — the addition was removed` / `Declined — it was put back` / `Declined — the previous wording was restored` / `Declined — restored to <value>` · `Countered — they rewrote it` / `Countered — they propose <value>` — and the reviewer's `verdict_note`, which is **always present** because P1 makes it required. Values render through the same `fieldValue`/`formatCents`/`humanDate` path, so a counter-proposed amount can never print as raw cents.

**The seam to P1's `itemLabel` is exact and non-duplicating.** `editor.ts` owns `itemLabel` — the human NAME of a target — and it is the ONE place that mapping lives, shared with the review list, the console signals and the stale-drop prompt. `notify.ts` owns the *email-shaped* rendering (`itemRow`), which calls `itemLabel` and adds op decoration, before/after formatting and money/date typing. The composer defines **no** label function of its own; the retired `fieldLabel` / `sectionTitle` / `payLabel` are deleted rather than moved, because keeping them would be the known-wrong twin. `itemLabel`'s authored body is D10.

### D8 — Where each send sits, exactly, and the one place ordering matters

- **`finalize-changes`** — read `access.job.status` **before** the RPC (that boolean is the reopened notice's only input), call the RPC, and if `change_set.state === 'submitted'` read the items in `seq` order and send. At `draft` the set auto-closes and there is no counterparty: **no email**, which is the retired N8's draft exclusion preserved as one `if` instead of a sweep scope.
  **`notified` in the response now means the actual transport result**, not "a package was submitted." It is the honest value — a `false` means the other party was not told, and `email_log` says why — and it never fails the FINALIZE.
- **`close-review`** — send **before** the `next === 'edit'` early return, so both terminal branches mail. The author gets the verdicts and the message whichever door the reviewer took.
  **The completing-flip double-send is accepted and named.** When `next: 'approve'` completes the flip, the author receives `change_set_reviewed` and then `contract_agreed` (or `contract_agreed_client`) in the same second. They say different things and demand different acts: one carries the per-item verdicts and the required closing message (content the author must read), the other is the finalize to-do (a durable workwear record). Collapsing them would either bury the to-do or lose the negotiation record from the inbox. It happens at most once per agreement cycle, and `change_set_reviewed`'s `next:'approve'` notice says *"…and they're done making edits,"* so the pair reads as one story. **Stated here so a reviewer does not read it as a bug.**
- **`remind`** — the throttle's conditional UPDATE runs first (P1's), then the send. **⟲ MECHANISM REPLACED (2) — stamp-then-send with a rollback, deliberately inverted from the retired digest's send-then-stamp.** *Requirement served:* Sean's *"a reminder email … about need for approval"* must not become pestering — the 24-hour throttle IS that requirement. *Why the inversion:* send-then-stamp exists to make a duplicate the safe failure. For a reminder, the duplicate is the *unsafe* failure — a doubled nudge is precisely the thing the throttle prevents. So the window is burned first. *And why the rollback:* burning the window on a Resend hiccup would leave Sean unable to retry for 24 hours with nothing sent, so a failed transport restores the previous `reminded_at` under a CAS on the value we just wrote, and the response carries `sent: false` so the UI can say *"we couldn't send that just now — try again."* Four lines, and it makes the throttle honest in both directions.
- **`agree`** — D9.
- **`open-to-client`** — unchanged except that it stops stamping (D2). The invite is still that transition's notification.
- **Everything else in the negotiation layer sends nothing, and now cannot.** `open-editor`, `keep-editor`, `describe-change-set`, all seven staging front doors, `unstage-change`, `discard-changes`, `get-change-set`, `record-verdict` and `cancel` contain no send. The retired pin said the staging actions "must never grow one"; under the hard gate that is no longer a discipline but a structural fact — **they have nothing to send, because nothing has been transmitted.**

### D9 — The one notification need with no package behind it: a bare "I'm done making edits"

Under the hard gate a party who clicks APPROVE and changes nothing produces no package, so the three package sends cannot reach the other party. That is Sean's named happy path — *"we talk on phone, I say no, they go on site and hit APPROVE, boom done"* — and it would be silent.

**Both sides, reasoned before committing.**

*For silence:* Sean's own sentence in the walk says the carrier is the app — *"If the other user already approved, you would also see this in your profile when you log in."* P1's R14 puts `viewer_agreed` and `awaiting_my_review` on every `list` row, so the console answers it on sight. And GOALS #4 says Sean *"runs his business through this console every day."*

*For an email:* the retired pass diagnosed this exact silence as **fault #2** — *"the pure-approval session — the normal happy ending, where a party approves everything and presses done — produces ZERO digest."* Most of that fault is now fixed and fixed better: approving *someone's changes* is `close-review`, which sends a real per-item email. What is left uncovered is only the **bare** declaration — and it is the terminal step of the whole negotiation, the one that unblocks `activate-signing`. Waiting for a login to learn that the contract is ready is exactly the "assent unlocks the document" connection GOALS' whole-product section says must be *wired*. Re-introducing a named, previously-diagnosed silence to save one template is the wrong trade.

**COMMITTED: `party_done` ships.** Reversal is line 1 of the flagged table.

**Three rules keep it from becoming chatter, and each closes a real double-send:**

1. **It fires ONLY from `agree`, never from `close-review`.** A `close-review(next:'approve')` already carries the done notice inside `change_set_reviewed`. This is the retired N3's rule preserved exactly — *"first agrees ride the digest"* — with the package email as the carrier instead of the window. **A done-declaration rides the package email when there is one, and gets its own email when there is not.**
2. **It fires only on a NEW declaration.** The handler reads `evaluateAgreed` once *before* appending, and skips the send when the caller's own latest `agreed` already postdates the last content change — so re-clicking "I'm done" while already standing sends nothing. Cost: one extra predicate read per `agree` (three queries, solo-operator scale), which is the honest price of knowing whether this was news.
3. **It fires only on a NON-completing agree.** A completing flip mails the pair instead.

**One accepted overlap, stated:** a party who authored a submitted package may also `agree` (P1 allows it — *"here is my final"*). The reviewer then holds both `changes_submitted` and `party_done`. That is two emails carrying two genuinely different facts ("here are my changes" and "and I'm not going to make more"), at most once, and the second is the one that tells the reviewer the negotiation can end. Accepted.

### D10 — `itemLabel`: authored here, because the no-raw-identifier guarantee has no other home

P1 declared `itemLabel(item, catalogEntry?)` in `editor.ts`, named its four consumers, and specified its behaviour — *"renders a change item as human text — catalog label, section title, 'Project pricing', 'Project name', or the payment's milestone — and is the ONE place the review list, the console and the notification layer read it from, so a raw key can never print… Falls back to generic English, never to the key."* — and did not write its body. **This pass writes it, to that specification, and changes nothing about it.** The boundary is explicit: this is filling a declared-but-unwritten helper that P1 assigned to the shared layer, not redesigning P1's object. The rest of `editor.ts` remains owed (finding 1 above).

**It returns the BARE name; consumers decorate.** That is what P1 literally specified ("a section's title") and it is the only form that composes into all four contexts — an email row label (`Section removed — Scope of Work`), a review-list row, a comma-separated stale-drop sentence, and a console signal. Returning a pre-decorated `the "X" section` would produce `New section — the "X" section` in the email and would force every other consumer to strip it.

**Fallbacks, each generic English, never a key:** `a contract field` (no catalog entry) · `an untitled section` (no title in either snapshot) · `Project pricing` · `Project name` · `Booking payment` for a `deposit` with no milestone, else `a payment` · `a contract change` for an unknown kind. The generic section case is **unreachable from an email** — an `add`'s `after` always carries a title (`add-section` requires a non-empty one), a `set`'s `after` is merged over `before`, and a `remove`'s `before` is the full snapshot — so it exists for P1's stale-drop path, which passes no snapshot.

**Note the deliberate deletion:** the retired `payLabel`'s `Payment <position>` fallback is gone. Under P1's model `position` is assigned at APPLY, so a staged payment create has none; inventing one would print a number that does not yet exist.

### D11 — `DIGEST_EVENTS` is DELETED

**Membership: the constant no longer exists.** Not "the empty set as a value" — the export, its fourteen-line comment block, its `satisfies` check and its `§1.0.9` length assert all leave `events.ts`.

Its sole consumer was `runDigestSweep`'s `.in('type', [...DIGEST_EVENTS])`. Every email is now composed from `change_sets` + `change_items` and fired inline, so **no notification anywhere reads the events table.** P1's `viewerSignals` queries `[...CONTENT_CHANGE, 'agreed']`, not this constant. A constant with zero consumers is worse than absent: the next reader asks "which events are digest-worthy?" — a question that no longer has a referent — and answers it by inventing a consumer.

**P1's mechanical delta is subsumed rather than contradicted.** P1 asserted that `DIGEST_EVENTS` "must lose the two retired members (`field_reviewed`, `section_reviewed` — the `satisfies readonly EventType[]` check would fail to compile) and gain `changes_submitted` and `change_set_reviewed` as candidates," and handed the final composition here. Deleting the constant satisfies the compile constraint absolutely and answers the composition question by dissolving it. **`EVENT_TYPES` (16) and `CONTENT_CHANGE` (10) are P1's and are untouched by this pass** — the orchestrator reconciles all counts once, last, after all three peers land.

**The one thing that would reopen it, named so a future fold does not re-derive it blind:** if a notification is ever composed from an *event query* rather than from a package — the most plausible candidate being a Slice-3 payment-activity roll-up — that fold defines its own constant next to `CONTENT_CHANGE`, for its own consumer, with its own name. It does not resurrect this one.

### D12 — E9 survives, and is now enforced by the database rather than checked by a composer

E9 is owner-pinned law: **no digest-worthy action → NO email**, and there is never a daily email for its own sake.

**Restated for the package era, with its wording changed and its force increased:**

> **NO PACKAGE MOVED → NO EMAIL.** Reading is never notifiable. Editing is never notifiable. Only sending, answering and nudging are — and each has a database precondition that makes an empty send impossible.

| the retired check | the new precondition | who enforces it |
|---|---|---|
| the window composed to zero rows → skip | `422 empty_change_set` — a set with nothing in it cannot FINALIZE | `finalize_change_set_tx` |
| a net no-op window → skip | the no-op drop deletes the item, then the same `422` fires | `finalize_change_set_tx` |
| a pure-reading session → no events → skip | no FINALIZE, no send | the action itself |
| a "dead but unrenderable" window re-scans harmlessly | **no such state exists** — there is no window | — |
| `close-review` had no analogue | every item verdicted (`409 review_incomplete`) + a non-empty message (`422 reasoning_required`) | `close_review_tx` |
| `remind` had no analogue | an outstanding `submitted` set + the 24h conditional UPDATE | `remind` |

**The letter changed; the spirit is the same and the guarantee is stronger.** The retired form was a `continue` in a loop — a rule the composer had to remember. The new form is a raised SQLSTATE — a rule the database will not let a builder forget. A future refactor can delete a `continue`; it cannot delete a `422` without the verification going red (V-E8, P2-V2).

**Three E9-adjacent facts, each stated because a reviewer will look for them:**
- **REMIND is not an E9 breach.** E9's targets are "a party who did nothing" and "a daily email for its own sake." REMIND is a deliberate human act, throttled to once per 24 hours per package, about an obligation that genuinely exists. It cannot fire without an outstanding package and it cannot fire twice in a day.
- **`party_done` is not an E9 breach.** It fires on an explicit declaration, once, only when the declaration is new and only when no package email carries it.
- **The onboarding cadence is not an E9 breach and never was** — it is time-based by nature (D4), triggers on a fact we own, and carries its own three no-double-send guarantees.

*(Goals 3, 4, 7 — the inbox stays worth reading, which is the only property that makes email a coordination mechanism at all.)*

---

## §2 The flows, end to end, including every failure mode

### 2.1 The happy path — one full round, with every email named

| # | Actor | Act | Email fired | To |
|---|---|---|---|---|
| 1 | client | MAKE CHANGES · names + describes · stages 4 edits | **none** | — |
| 2 | client | closes the tab and walks away | **none** | — |
| 3 | client | returns, resumes, FINALIZE | **`changes_submitted`** | admin (`ADMIN_NOTIFY_EMAIL`) |
| 4 | admin | opens the job, REVIEW, walks 4 items with notes | **none** | — |
| 5 | admin | closing message + **B — approve the current state** | **`change_set_reviewed`** | client |
| 5b | — | …and that completes the flip (client had agreed) | **`contract_agreed`** + **`contract_agreed_client`** | admin + client |
| 6 | client | (no flip at 5b) reads the responses, edits again, FINALIZE | **`changes_submitted`** | admin |
| 7 | admin | does not answer for a day; client presses REMIND | **`change_remind`** | admin |
| 8 | admin | reviews, closing message, **A — make my own edits** | **`change_set_reviewed`** | client |
| 9 | admin | FINALIZE his own package | **`changes_submitted`** | client |
| 10 | client | reviews, approves all, **B** — does not complete (admin's agree is stale) | **`change_set_reviewed`** | admin |
| 11 | admin | clicks "I'm done making edits" — completes | **`contract_agreed`** + **`contract_agreed_client`** | admin + client |

**Row 2 is the whole design.** Under the retired mechanism that tab close was a session end and mailed a digest of four unsent edits describing a contract the other party could not see. It now sends nothing, because nothing was sent.

**The bare-declaration variant of row 11**, when the admin's agree does NOT complete the flip: **`party_done`** to the client, and nothing else.

### 2.2 Every send site, with its full precondition ladder

| action | precondition for a send | if unmet |
|---|---|---|
| `finalize-changes` | the RPC returned `change_set.state === 'submitted'` | at `draft` the set closes → `notified:false`, no send |
| `finalize-changes` | — | `409 editor_lost` · `404 not_found` · `409 stale_draft` · `422 empty_change_set` · `409 duplicate_deposit` · `422 invalid_parent` · `423 edit_locked` all return **before** any send exists |
| `close-review` | the RPC committed | `409 review_incomplete` · `422 reasoning_required` · `404 not_found` · `423 edit_locked` return before the send |
| `remind` | the throttle UPDATE touched a row | `409 remind_throttled` · `404 not_found` return before the send |
| `agree` | the assent is NEW **and** the flip did not complete | a stale re-click sends nothing; a completing flip sends the pair instead |
| `agree` (completing) | the CAS flip won and the post-flip re-check held | the stale-agree guard reverts and returns `agreed:false` — **no email** |
| `open-to-client` | the atomic guard+write flipped `draft → negotiating` | `409 must_be_draft` returns before the invite |

### 2.3 Failure modes, each with its designed behaviour

- **Transport failure on any send.** `sendEmail` returns `{ sent:false, error }`, writes the `email_log` row, and the action returns its normal success envelope. FINALIZE carries `notified:false`; REMIND rolls its stamp back and carries `sent:false`; the flip pair and `party_done` carry nothing extra (their failure is visible in `email_log` and in Sean's own BCC absence). **No transport failure ever fails an action or rolls back a database transaction** — the DB is the source of truth (goal 5).
- **The client row is missing when a notify function reads it.** Logged, `{ sent:false }` returned, action succeeds. This is unreachable in practice (`jobs.client_id` is `on delete restrict`) and is handled rather than assumed.
- **A crash between the RPC commit and the send.** The package is `submitted`, the reviewer sees it on their next load with `review.awaiting: 'me'`, and the author sees `awaiting_their_review` with REMIND available. **REMIND is the recovery path for a lost first email** — which is a better recovery than the retired at-least-once sweep, because a human decides when to re-nudge rather than a cron re-narrating history.
- **A crash mid-review.** Verdicts recorded so far persist, effects have not applied, no email fired (the send is after `close_review_tx`). The walk resumes.
- **Two REMIND taps in the same second.** The conditional UPDATE lets exactly one win; the loser gets `409 remind_throttled`. One email.
- **A concurrent FINALIZE on the same job by both parties.** P1's partial unique index `unique (job_id) where state='submitted'` makes the loser a `23505`; at most one `changes_submitted` can exist per job at a time.
- **A reviewer who never reviews.** No further email fires on its own — ever. There is no cadence, no escalation, no nightly nudge. The author's REMIND is the only lever, throttled to daily, and the phone is the escalation. *(This is the KILL list and the "no fifth channel" rule, held.)*

### 2.4 What no longer happens at all — the retired behaviours, named so nobody looks for them

A digest for a session with unsent edits · a digest for a session of pure reading · a digest naming approvals as a roll-up row · a nightly cron email · an age-gated mid-session skip · a stamp-to-newest-covered write · a second digest after a stamp failure · a beacon+cron double-send · a `status_changed`-driven reopened notice from a queried window · a done line rendered from a stale-declaration heuristic · a `pending_review_by`-derived count in an email · an email for an event the other party has not been shown.

---

## §3 The ripple map

Every file and section this fold touches. Each block carries **verbatim replacement text** and a **byte-exact anchor** (a unique quoted string from the live document plus the line number it sat on when this pass was written). Blocks are numbered **P2-Rn** so they cannot collide with P1's or P3's.

**⚠ APPLY ORDER — read before the first Edit.**
1. The v8.4.2 onboarding blocks **R21–R35** and the `git mv` to `v8_4_2_*`. (Verified at authoring time: onboarding R1–R20 ARE applied to `v8_4_1_IMPLEMENT.md`; R21–R35 are NOT — `packet/brief.md` has no Surface 9, `v8_4_1_ADDENDUM_DESIGN.md` has no Surface 9, `packet/CHANGES.md` has no v8.4.2 entry. R35 IS applied to the notification pass — its `N1` already reads "nine template kinds.")
2. **P1's blocks** (`v8_4_3_DESIGN_PASS_CONTRACT_EDITING.md` §3).
3. **P3's blocks.**
4. **These blocks.** Every one marked **POST-P1-Rn** quotes P1's *replacement* text and cannot be applied before it.

**Re-locate every anchor at apply time by its quoted string, never by its line number.** Line numbers are navigation aids.

| # | Target | What changes | Shared? |
|---|---|---|---|
| 1 | IMPLEMENT § Imminent slice — the notification bullet | Rebuilt for the package model | — |
| 2 | IMPLEMENT § Roadmap/E-cards — three digest lines | Three sentence-level corrections | — |
| 3 | IMPLEMENT § Skeleton — file inventory | `digest.ts`→`notify.ts`; `health.ts`; the twelve email modules | **P1 R2** |
| 4 | IMPLEMENT § Skeleton — the session-digest paragraph | FULL replacement | **VOIDS P1 R6** |
| 5 | IMPLEMENT § Skeleton — migration clause | seventeen → fifteen columns | **POST-P1 R2(c)** |
| 6 | IMPLEMENT §1.0.4 `events.ts` | `DIGEST_EVENTS` DELETED | **P1 R9(e)** |
| 7 | IMPLEMENT Phase 1.0 intro + files table + commit count | 12 templates; 4 rows added, 1 deleted; 22 commits | — |
| 8 | IMPLEMENT §1.0.6 `email.ts` | `TemplateKey` → twelve; two comment fixes | — |
| 9 | IMPLEMENT §1.0.7 — `change-review.ts` | **DELETED in full** | — |
| 10 | IMPLEMENT §1.0.7 — NEW `changes-submitted.ts` | Complete module | — |
| 11 | IMPLEMENT §1.0.7 — NEW `change-set-reviewed.ts` | Complete module | — |
| 12 | IMPLEMENT §1.0.7 — NEW `change-remind.ts` | Complete module | — |
| 13 | IMPLEMENT §1.0.7 — NEW `party-done.ts` | Complete module | — |
| 14 | IMPLEMENT §1.0.9 Verification step 4 | The vocabulary assert | — |
| 15 | IMPLEMENT §1.0.9 tail pin 6 | The pinned template-key strings | — |
| 16 | IMPLEMENT Phase 1.2 behavioural pin 1 | The only-sends pin, rebuilt | — |
| 17 | IMPLEMENT §1.2.0 migration | The two columns leave DDL + rollback + commit msg | **POST-P1 R10** |
| 18 | IMPLEMENT §1.2.2 `JOB_KEYS` comment | The exclusion note | — |
| 19 | IMPLEMENT §1.2.5 `open-to-client` | Stops stamping | — |
| 20 | IMPLEMENT §1.2.6 `agree` | Stamps out, `party_done` in, gate table | **POST-P1 R15** |
| 21 | IMPLEMENT §1.2.10 `finalizeChanges` | The package send | **POST-P1 R17** |
| 22 | IMPLEMENT §1.2.10 `closeReview` | The review send | **POST-P1 R17** |
| 23 | IMPLEMENT §1.2.10 `remind` | The nudge send + rollback | **POST-P1 R17** |
| 24 | IMPLEMENT §1.2.10 `completeAssent` | Stamps out | **POST-P1 R17** |
| 25 | IMPLEMENT §1.2.8 | The notification bullet | **POST-P1 R18** |
| 26 | IMPLEMENT §1.4 heading + files table + ground truth | `notify.ts`; the digest leaves | — |
| 27 | IMPLEMENT §1.4.e | FULL replacement: `notify.ts`, `end-session`, `health.ts` | **VOIDS P1 R21** |
| 28 | IMPLEMENT §1.4 W4/W5 verification | Replaced by the package probes | — |
| 29 | IMPLEMENT §1.1 dispatcher stub + import note | `runDigestSweep` → nothing | — |
| 30 | IMPLEMENT §1.5.5 | The beacon's one job | **P1 R22** |
| 31 | IMPLEMENT § Execution-time verifies | 2 retired, 3 added | **P1 R23** |
| 32 | `packet/data-flow.md` | Events, `end-session`, `agree`, the server rule | **P1 R24 · P3 · onb R29** |
| 33 | `packet/brief.md` | §5 item 8 · Surface 5 done ¶ · Surface 8 | **P1 R25 · onb R28** |
| 34 | `v8_4_1_ADDENDUM_DESIGN.md` Surface 8 | FULL replacement | **SUPERSEDES onb R27(d)** |
| 35 | `v8_4_1_ADDENDUM_TESTING.md` | What dies, what replaces it | **P1 R27** |
| 36 | `packet/data.js` | `endSession`, the digest bookkeeping | **P1 R30 · P3** |
| 37 | `assets/docs/CONTRACT_PAYMENTS.md` | Email Architecture + the F&E spec | **P1 R28 · onb R34(e)** |
| 38 | `.gate-scratch-b2/digest/` → `notify/` | The harness, re-pointed | — |
| 39 | `api/_lib/editor.ts` — `itemLabel` | Authored body (the seam-gap fill) | **ADDITIVE to P1 R11** |
| 40 | `v8_4_1_DESIGN_PASS_NOTIFICATIONS.md` | The superseded pass, corrected | — |

---

### P2-R1 — IMPLEMENT § Imminent slice: the notification bullet

**Anchor** (line 126, unique opener): `- **Notification fan-out (Sean 2026-07-24; design pass v8.4.1): one digest email per editing session**`

Replace that entire bullet (it is one logical line, ending `The serverless mechanism is specced in Phase 1.4.`) with:

```markdown
- **Notification fan-out — the PACKAGE is the unit (Sean 2026-07-29; design pass v8.4.3 notification amendment).** Nothing is transmitted until FINALIZE, so there are exactly three moments a package moves and each mails ONE email, INLINE, in the action that caused it: **`finalize-changes`** → **`changes_submitted`** to the REVIEWER (carrying the package's NAME and DESCRIPTION *before* the changes — intent reaches the reviewer ahead of evidence — then every change item in `seq` order); **`close-review`** → **`change_set_reviewed`** to the AUTHOR (every verdict with its REQUIRED note, the REQUIRED closing message, and what the reviewer chose to do next); **`remind`** → **`change_remind`** to the reviewer (short, no rows, throttled to once per 24h per package). A first, non-completing, genuinely-new `agree` mails **`party_done`** to the other party — a done-declaration rides the package email when there is one and gets its own when there is not. The completing flip is unchanged: **`contract_agreed`** (admin) + **`contract_agreed_client`** (client), on every flip, whichever party completed it. **There is no session digest, no sweep, no watermark and no cron send** — the wall-clock heuristics existed to infer a session end and the FINALIZE button answers that exactly. **E9 restated: NO PACKAGE MOVED → NO EMAIL**, now enforced by database preconditions (`422 empty_change_set`, `409 review_incomplete`, the REMIND throttle) rather than by a composer's emptiness check. Rendering is human by construction: catalog labels and section titles via `itemLabel`, `formatCents` money, `%B %d, %Y` dates — never a raw key, id, or cent count. The mechanism is specced in Phase 1.4.e.
```

---

### P2-R2 — IMPLEMENT § Roadmap and the E-cards: three sentence-level corrections

**(a) Anchor** (line 36, unique substring): `notification fan-out = **one digest email per editing session** (exit or inactivity → auto-logout + send).`

Replace that clause with:

```markdown
notification fan-out = **one email per package movement** (FINALIZE → the reviewer · close-review → the author · REMIND → the reviewer), sent inline by the action itself — design pass v8.4.3 replaced the session digest when Sean's UX walk made FINALIZE a hard submission gate.
```

**(b) Anchor** (line 80, unique substring): `E9 digests are beacon-driven through dev, and at go-live the sweep rides the EXISTING daily keep-alive cron — no new infrastructure, no `main` push during dev, and the no-changes-means-no-email invariant is load-bearing UX.`

Replace with:

```markdown
E9's **no-changes-means-no-email invariant is load-bearing UX and it STANDS** (restated by design pass v8.4.3 as *no package moved → no email*); its beacon/cron transport clause is SUPERSEDED — negotiation email is now sent inline by the action that causes it, so nothing about it waits on a cron. The daily keep-alive cron still carries the **client-onboarding cadence** (§1.4.e.2), which is genuinely time-based, and that half of E9's dev-testability posture is unchanged.
```

**(c) Anchor** (line 93, unique substring): `notification emails (session-digest fan-out)`

Replace with:

```markdown
notification emails (one per package movement — design pass v8.4.3)
```

**(d) Anchor** (line 121, unique substring): `so flags/events/reasoning/digest fire with no special-casing.`

Replace with:

```markdown
so staging/coalescing/review/notification fire with no special-casing (design pass v8.4.3: both doors submit through the SAME `stage_change_tx`, and the package's one email covers whatever they staged).
```

---

### P2-R3 — IMPLEMENT § Skeleton: the file inventory *[shared with P1's R2 — edit only the clauses named here]*

**P1's R2 replaces the `api/jobs.ts` bullet (a) and the `api/_lib/` NEW-list substring (b) and the migration clause (c). This block edits a DIFFERENT substring of the same `api/_lib/` line, plus the `api/health.ts` line P1 does not touch. Apply P1's R2 first; the substring below survives it byte-for-byte.**

**(a) Anchor** (line 140, unique substring): `` `digest.ts` (the session-digest sweep — shared by `auth.ts` + `health.ts`), ``

Replace with:

```markdown
`notify.ts` (the notification layer — the change-set row/verdict composers + the four negotiation senders; called by `jobs.ts` only, design pass v8.4.3 — it REPLACES `digest.ts`, whose sweep is retired with the session-digest model),
```

**(b) Anchor** (line 140, unique substring): `` `emails/` (`invite`, `change-review`, `contract-agreed`, `contract-agreed-client`, `client-setup`, `client-setup-reminder`, `setup-complete`, `password-reset`, `client-setup-alert`). ``

Replace with:

```markdown
`emails/` — **TWELVE modules** (`invite`, `changes-submitted`, `change-set-reviewed`, `change-remind`, `party-done`, `contract-agreed`, `contract-agreed-client`, `client-setup`, `client-setup-reminder`, `setup-complete`, `password-reset`, `client-setup-alert`; `change-review.ts` is RETIRED with the session digest — design pass v8.4.3).
```

**(c) Anchor** (line 141, the whole line, unique): `- \`api/health.ts\` — REWRITTEN (keep-alive + the idle-gated digest sweep + the onboarding cadence sweep, Phase 1.4.e).`

Replace with:

```markdown
- `api/health.ts` — REWRITTEN (keep-alive + the onboarding cadence sweep, Phase 1.4.e). **The digest sweep is GONE** (design pass v8.4.3): negotiation email fires inline in its own action, so there is no window to sweep. What remains on the cron is the 8/12-day onboarding cadence, which is genuinely time-based — nobody ever declares "my setup link is about to expire," so only a clock can notice.
```

---

### P2-R4 — IMPLEMENT § Skeleton: the session-digest paragraph ⚠ **VOIDS P1's R6**

**P1's R6 inserts one sentence immediately after this paragraph's opening phrase. This block replaces the paragraph in full, so P1's insertion has no anchor. P1's R6 is VOID; every fact it carried is preserved verbatim below (the trigger moved to the package; the three notifiable events; the `end-session` lease release; the no-email-for-an-unsent-edit invariant).**

**Anchor** (line 181, unique opener): `**Session-digest mechanism (gap 1.5 policy is settled; the AUTHORED mechanism is Phase 1.4.e — this paragraph mirrors it):**`

Replace that entire paragraph (one logical line, ending `no new infra, no \`main\` touch during dev.`) with:

```markdown
**Notification mechanism — the PACKAGE is the unit (the AUTHORED mechanism is Phase 1.4.e; this paragraph mirrors it):** design pass v8.4.3 replaced the session digest with a hard submission gate, so **nothing is transmitted until `finalize-changes`** and the wall-clock inference stack that existed to guess a session end — the exit beacon, the frontend inactivity timeout and the nightly cron sweep — is retired along with the `jobs.*_last_notified_at` watermark columns (never added; see §1.2.0) and `SESSION_IDLE_MINUTES`. **Three package movements, three inline sends, one per action:** `finalize-changes` → **`changes_submitted`** to the reviewer (the package's NAME + DESCRIPTION first, then every change item in `seq` order); `close-review` → **`change_set_reviewed`** to the author (every verdict + its required note + the required closing message + the terminal `next`); `remind` → **`change_remind`** (short, no rows, once per 24h per package). A first, non-completing, genuinely-new `agree` sends **`party_done`**; the completing flip sends the unchanged `contract_agreed` / `contract_agreed_client` pair. Every send is INLINE in its own handler after the RPC commits — no sweep, no watermark, no queue — and `sendEmail` never throws, so a transport failure lands in `email_log` and never fails the action. **Idempotency is free and structural**: FINALIZE requires an `open` set and flips it to `submitted`; `close-review` requires `submitted` and flips it to `closed`; `remind` is a conditional UPDATE — so each email fires at most once per movement, enforced by the same database facts that enforce the movement. **`end-session` keeps exactly ONE job and it is not a notification job**: it releases any editor lease the caller holds, which is an optimisation over P1's self-expiring lease and never a dependency (§1.4.e). **E9 pins (Sean 2026-07-28, restated by design pass v8.4.3):** the no-email-without-a-real-change invariant is load-bearing UX and now reads **NO PACKAGE MOVED → NO EMAIL** — reading is never notifiable, editing is never notifiable, an unsent edit can never mail anything, and the guarantee is a database precondition (`422 empty_change_set` · `409 review_incomplete` · the REMIND throttle) rather than a composer's emptiness check. E9's beacon/cron transport clause is SUPERSEDED for negotiation email; the daily keep-alive cron still carries the **client-onboarding cadence** (§1.4.e.2) unchanged — it is genuinely time-based, it triggers on `setup_completed_at IS NULL` (a fact we own, never email opens), and its dev-testability posture (drive `/api/health` by hand against the preview with the `CRON_SECRET` bearer; at go-live it rides the EXISTING daily cron — no new infra, no `main` touch during dev) stands.
```

---

### P2-R5 — IMPLEMENT § Skeleton: the migration clause ⚠ **POST-P1's R2(c)**

**P1's R2(c) replaces the `supabase/migrations/` clause with a "seventeen additive nullable columns" text. Apply that first, then this.**

**Anchor** — P1's R2(c) replacement text, unique substring: `**Table shape changes: seventeen additive nullable columns** — \`jobs.admin_last_notified_at\`, \`jobs.client_last_notified_at\`, **\`jobs.edit_lock_by\`**,`

Replace from that substring through `**one on \`email_log\`** —` with:

```markdown
**Table shape changes: fifteen additive nullable columns** — **`jobs.edit_lock_by`**, **`jobs.edit_lock_acquired_at`**, **`jobs.edit_lock_expires_at`**, `contract_sections.parent_key` with its two constraints, **ten on `clients`** and **one on `email_log`** —
```

*(Also delete the now-duplicated `**\`jobs.edit_lock_acquired_at\`**, **\`jobs.edit_lock_expires_at\`**, \`contract_sections.parent_key\` with its two constraints, **ten on \`clients\`** and` fragment that followed the replaced substring in P1's text — the replacement above already carries all three lease columns, `parent_key` and the two counts, so the sentence must not repeat them.)*

**And in the same clause, replace** `(SQL functions for the transaction story + the session-digest tracking columns + the onboarding/auth-token columns + the **contract-editing spine**, design pass v8.4.3)` **with**:

```markdown
(SQL functions for the transaction story + the onboarding/auth-token columns + the **contract-editing spine**, design pass v8.4.3)
```

**Reason, carried in-line so the count is never re-derived wrong:** `jobs.admin_last_notified_at` and `jobs.client_last_notified_at` were the session digest's watermark. The digest is retired (design pass v8.4.3 notification amendment) and every negotiation email now fires inline in its own action, so nothing reads or writes them. The migration has not been pushed, so they are **never added** rather than dropped — 17 − 2 = **15**.

---

### P2-R6 — IMPLEMENT §1.0.4 `events.ts`: `DIGEST_EVENTS` is DELETED *[P1's R9(e), answered]*

**P1's R9(e) explicitly handed this constant's final composition here. The answer is that it has none: the constant is deleted. P1's R9 (a)–(d) are unaffected — apply them first.**

**Anchor** (line 744, unique opener): `// The digest-worthy set (design pass v8.4.1): everything a party can DO in a`

**DELETE** from that line through the closing `] as const satisfies readonly EventType[];` of the `DIGEST_EVENTS` array (line 758) — the comment block and the export together — **and delete the blank line that followed it**, so `CONTENT_CHANGE_SET`'s export is followed directly by `export interface EventRow {`.

Nothing replaces it. Rationale, for the fold record (do NOT paste this into the file — a deleted constant must leave no tombstone a reader can mistake for a definition):

> `DIGEST_EVENTS`'s sole consumer was `runDigestSweep`'s `.in('type', [...DIGEST_EVENTS])`. Every email is now composed from `change_sets` + `change_items` and fired inline by its own action, so **no notification anywhere reads the events table**. P1's `viewerSignals` queries `[...CONTENT_CHANGE, 'agreed']`, not this constant. A constant with zero consumers is worse than absent: the next reader asks "which events are digest-worthy?" — a question with no referent — and answers it by inventing a consumer. If a future fold ever composes a notification from an event query (the plausible candidate is a Slice-3 payment-activity roll-up), it defines its own constant beside `CONTENT_CHANGE`, for its own consumer, under its own name.

**Also, in the same file's header comment**, anchor (line 677, unique substring): `// consumers (the agree predicate, the change feed, the session digest) import`

Replace with:

```ts
// consumers (the agree predicate, the change feed, the console signals) import
```

**And** anchor (line 726, unique substring): `// digest (it queries \`in CONTENT_CHANGE\`). THE definition, nine members:`

*(This line sits inside the `CONTENT_CHANGE` comment block that **P1's R9(d) replaces wholesale**. P1's replacement text already omits every digest reference, so no edit is needed here — this note exists only so a reader of both blocks does not apply a third one.)*

---

### P2-R7 — IMPLEMENT Phase 1.0: intro, files table, commit count

**(a) Anchor** (line 193, unique substring): `the auth-token helpers, the nine Slice-1 email templates, and the 24-row nested-section prefab library.`

Replace with:

```markdown
the auth-token helpers, the **twelve** Slice-1 email templates, and the 24-row nested-section prefab library.
```

**(b) Anchor** (line 216, the whole table row, unique): `| \`api/_lib/emails/change-review.ts\` | NEW | \`feat(slice1): change-review digest template — variable-length session change list [phase 1.0]\` |`

Replace that single row with these **four** rows:

```markdown
| `api/_lib/emails/changes-submitted.ts` | NEW | `feat(slice1): changes-submitted template — the package email (name + description before the changes) [phase 1.0]` |
| `api/_lib/emails/change-set-reviewed.ts` | NEW | `feat(slice1): change-set-reviewed template — verdicts, required notes, the closing message, what happens next [phase 1.0]` |
| `api/_lib/emails/change-remind.ts` | NEW | `feat(slice1): change-remind template — the 24h-throttled nudge, deliberately short and row-free [phase 1.0]` |
| `api/_lib/emails/party-done.ts` | NEW | `feat(slice1): party-done template — a bare done-declaration with no package to ride [phase 1.0]` |
```

**(c) Anchor** (line 2366, unique substring): `\`git log --oneline dev\` shows the 19 per-file commits from the table;`

Replace with:

```markdown
`git log --oneline dev` shows the 22 per-file commits from the table (19 − `change-review.ts` + the four negotiation templates, design pass v8.4.3);
```

---

### P2-R8 — IMPLEMENT §1.0.6 `api/_lib/email.ts`

**(a) Anchor** (lines 947–952, the whole comment + union, unique opener): `// Slice-1 keys (nine — design pass v8.4.2 added the five auth-flow kinds);`

Replace those six lines with:

```ts
// Slice-1 keys (TWELVE): four negotiation kinds (design pass v8.4.3 — the package
// is the unit; `change_review` is RETIRED with the session digest), the flip pair,
// the invite, and the five auth-flow kinds (design pass v8.4.2). The two package
// keys are DELIBERATELY the same strings as their events.type — so "did the email
// for this event fire?" is a comparison of equal strings, not a mapping a reader
// has to hold. Later slices extend this union (payment_request, receipt, …).
export type TemplateKey =
  | 'invite'
  | 'changes_submitted' | 'change_set_reviewed' | 'change_remind' | 'party_done'
  | 'contract_agreed' | 'contract_agreed_client'
  | 'client_setup' | 'client_setup_reminder' | 'setup_complete'
  | 'password_reset' | 'client_setup_alert';
```

**(b) Anchor** (line 911, unique substring): `**One exception: when the To address IS the standing BCC** (admin-facing sends — \`contract_agreed\`, admin digests), **the duplicate BCC is suppressed**`

Replace with:

```markdown
**One exception: when the To address IS the standing BCC** (admin-facing sends — `contract_agreed`, `client_setup_alert`, and any negotiation email whose recipient is the admin), **the duplicate BCC is suppressed**
```

**(c) Anchor** (line 912, unique substring): `the To for every admin-facing notification; Phases 1.2 (\`contract_agreed\`) and 1.4 (admin digests) import it.`

Replace with:

```markdown
the To for every admin-facing notification; Phase 1.2 (`contract_agreed`) and Phase 1.4's `notify.ts` (any negotiation email bound for the admin) import it.
```

**(d) Anchor** (line 915, unique substring): `` `requestBaseUrl(req)` — the link-base helper for invite/digest emails: ``

Replace with:

```markdown
`requestBaseUrl(req)` — the link-base helper for every outbound email:
```

**(e) Anchor** (line 940, unique substring): `// Admin-facing sends (contract_agreed, admin digests) go To this address —`

Replace with:

```ts
// Admin-facing sends (contract_agreed, client_setup_alert, and any negotiation
// email whose recipient is the admin) go To this address —
```

**(f) Anchor** (line 1039, unique substring): `// Link base for emails (invite login link, digest portal link): the deployment`

Replace with:

```ts
// Link base for emails (the invite's login link, every negotiation email's portal
// link, the setup/reset links): the deployment
```


---

### P2-R9 — IMPLEMENT §1.0.7: `change-review.ts` is DELETED in full

**(a) Anchor** (line 1053, unique): `#### 1.0.7 \`api/_lib/emails/\` — the nine Slice-1 template modules (full contents)`

Replace with:

```markdown
#### 1.0.7 `api/_lib/emails/` — the twelve Slice-1 template modules (full contents)
```

*(If the shared-characteristics intro sentence beneath it still says "the pinned file inventory names exactly nine modules," change `nine` → `twelve` in the same edit.)*

**(b) DELETE** the whole `change-review.ts` region: from its prose paragraph (line 1152, unique opener) `**\`api/_lib/emails/change-review.ts\`** — the session DIGEST (Sean 2026-07-24: ONE email per editing session, never per-edit; rendering per design pass v8.4.1).` through the closing fence of its code block — i.e. the `}` on line 1299 and the ` ``` ` on line 1300, immediately before the blank line and `**\`api/_lib/emails/contract-agreed.ts\`** — sent on the flip to \`agreed\`` (line 1302).

The four modules of **P2-R10 · P2-R11 · P2-R12 · P2-R13** are inserted **in that same position**, in that order, so §1.0.7 reads `invite` → the four negotiation templates → `contract-agreed` → `contract-agreed-client` → the five auth-flow templates.

**Nothing survives from `change-review.ts`.** `DigestChange` is replaced by `ChangeRow` (a `note`, not a `reasoning`), `ChangeReviewParams` by four purpose-built param types, and `changeReviewEmail`'s four-way subject table by three purpose-built subject rules. Its shell chrome (`FONT`/`P`/`P_MUTED`/`esc`/`button`/`noteBox`/`shell`) is re-authored inside each new module, which is the established one-self-contained-module-per-kind pattern all nine existing templates follow — **do not extract a shared shell mid-fold**; it would touch twelve files for chrome and break the property that makes each template individually reviewable.

---

### P2-R10 — IMPLEMENT §1.0.7: NEW `api/_lib/emails/changes-submitted.ts` (full contents)

Insert at the position P2-R9(b) vacated:

**`api/_lib/emails/changes-submitted.ts`** — the PACKAGE email (`template_key: "changes_submitted"`), sent to the REVIEWER by `finalize-changes` at `negotiating` or `agreed` (never at `draft` — there is no counterparty). Phase 1.4's `notify.ts` composes the rows (one per `change_items` row, in `seq` order, filtered by nothing); this module renders them and owns the subject, the package box, the reopened notice and the explainer. **The NAME and DESCRIPTION render BEFORE the changes** — Sean: *"a modal that … does also start by presenting the NAME and DESCRIPTION that the other party gave their changes. It also includes the date and time the changes were completed."* The email is the out-of-app face of that modal and opens the same way. No raw identifier ever reaches it: `notify.ts` hands it `itemLabel` names, `formatCents` money and `%B %d, %Y` dates only.

```ts
// ————————————————————————————————————————————————————————————————————————————
// changes-submitted (template_key 'changes_submitted') — THE PACKAGE EMAIL
// (design pass v8.4.3). Sent to the REVIEWER the moment the other party presses
// FINALIZE, which is the ONLY moment anything is transmitted. Its structure is
// the review modal's structure: the package's NAME and DESCRIPTION first, then
// the changes in the order they were made. Intent reaches the reviewer ahead of
// evidence — a reviewer who reads "Changing number of payments / Adding a third
// payment milestone instead of just two" before eight diffs reads them as one
// argument instead of eight unrelated demands.
// Variable-length by design (1 row or 40). Rows are NEVER filtered, merged or
// dropped: changes.length === the package's item_count === the in-app change
// counter, always. Coalescing already happened in the database (stage_change_tx
// UPSERTs one row per touched target), so this module is a renderer, not a fold.
// ————————————————————————————————————————————————————————————————————————————

export interface ChangeRow {
  label: string;      // e.g. 'Late fee, per repeat window' · 'Section edited — Revisions'
  detail?: string;    // e.g. '$150.00 → $200.00'
  note?: string;      // the author's OPTIONAL note (Sean's post-it) — quoted-italic when present
}

export interface ChangesSubmittedParams {
  audience: 'admin' | 'client';   // who this is FOR (the explainer's voice is shared; kept for parity)
  recipient_name: string;         // the reviewer
  author_name: string;            // who sent the package
  job_title: string;
  set_name: string;               // 3–4 words — the SUBJECT's head
  set_description: string;        // ~2 sentences — rendered BEFORE the rows
  submitted_at: string;           // ISO timestamptz
  changes: ChangeRow[];           // one per change item, seq order, NEVER filtered
  reopened: boolean;              // this package reverted an already-agreed contract
  portal_url: string;             // the app root — no deep link is promised anywhere below
}

const FONT = "ui-sans-serif, system-ui, -apple-system, 'Helvetica Neue', sans-serif";
const P = `margin:0 0 16px;font-family:${FONT};font-size:16px;line-height:1.5;color:#1a1a18;`;
const P_MUTED = `margin:0 0 12px;font-family:${FONT};font-size:13px;line-height:1.5;color:#6b6a66;`;

function esc(v: string): string {
  return String(v ?? '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function cut(v: unknown, n = 60): string {
  const s = v == null ? '' : String(v);
  return s.length > n ? s.slice(0, n - 1) + '…' : s;
}

// Date + time of the FINALIZE, rendered in UTC WITH THE LABEL SHOWN. An email
// cannot know its reader's timezone and the two parties may not share one; the
// codebase's existing pattern (onboarding.ts's expiresHuman) already renders UTC.
// The in-app surface localises because it has the browser's zone. Do NOT "fix"
// this to a hardcoded zone. A full ISO timestamp carries its offset, so `new Date`
// is safe here — the Templates NV2 trap is `new Date('YYYY-MM-DD')` (UTC midnight),
// which is a DATE-ONLY string and is handled in notify.ts's humanDate, not here.
function stamp(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const date = d.toLocaleDateString('en-US',
    { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
  const time = d.toLocaleTimeString('en-US',
    { hour: 'numeric', minute: '2-digit', timeZone: 'UTC' });
  return `${date} at ${time} UTC`;
}

function button(href: string, label: string): string {
  return `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:24px 0;"><tr>
  <td style="border-radius:6px;background:#2f5d50;">
    <a href="${esc(href)}" style="display:inline-block;padding:12px 24px;font-family:${FONT};font-size:16px;font-weight:600;color:#ffffff;text-decoration:none;border-radius:6px;">${esc(label)}</a>
  </td></tr></table>`;
}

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

export function changesSubmittedEmail(p: ChangesSubmittedParams):
    { subject: string; html: string; text: string } {
  const n = p.changes.length;
  const noun = n === 1 ? 'change' : 'changes';
  // The package NAME leads the subject: it is what the recipient is being asked to
  // think about, and it survives mobile truncation ahead of the count and the job.
  const subject = `${cut(p.set_name, 60)} — ${n} ${noun} to review — ${p.job_title}`;
  const when = stamp(p.submitted_at);

  const rowHtml = (c: ChangeRow) => `<tr>
  <td style="padding:10px 0;border-top:1px solid #e3e0da;font-family:${FONT};font-size:15px;line-height:1.5;color:#1a1a18;">${esc(c.label)}${
    c.detail ? `<br><span style="font-size:13px;color:#6b6a66;">${esc(c.detail)}</span>` : ''
  }${
    c.note ? `<br><span style="font-size:13px;color:#6b6a66;font-style:italic;">&ldquo;${esc(c.note)}&rdquo;</span>` : ''
  }</td></tr>`;

  const packageBox = noteBox(
    `<strong style="font-size:16px;">${esc(p.set_name)}</strong><br>${esc(p.set_description)}` +
    (when ? `<br><span style="font-size:13px;color:#6b6a66;">Sent ${esc(when)}</span>` : ''));

  const reopenedHtml = p.reopened
    ? noteBox(`This contract had been marked done by both of you &mdash; these changes reopen it, so you&#39;ll each confirm you&#39;re done again once everything is settled.`)
    : '';

  const html = shell(subject,
    `${p.author_name} sent these${when ? ` ${when}` : ''} — ${cut(p.set_description, 90)}`, `
<h1 style="margin:0 0 16px;font-family:${FONT};font-size:22px;line-height:1.3;color:#1a1a18;">Changes to review</h1>
<p style="${P}">Hi ${esc(p.recipient_name)},</p>
<p style="${P}">${esc(p.author_name)} sent you a set of changes to <strong>${esc(p.job_title)}</strong>.</p>
${reopenedHtml}
${packageBox}
<p style="${P}">${n} ${noun}:</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 16px;">${p.changes.map(rowHtml).join('')}</table>
${button(p.portal_url, `Review the ${noun}`)}
<p style="${P_MUTED}">You&#39;ll go through the changes one at a time, in the order they were made. For each one you can approve it, decline it (which puts the previous version back), or propose a different value &mdash; each with a short note back to ${esc(p.author_name)}. When you&#39;re through you&#39;ll leave them a message and choose whether to make your own changes or approve the contract as it stands.</p>`);

  const textRows = p.changes
    .map((c) => `- ${c.label}${c.detail ? ` (${c.detail})` : ''}${c.note ? `\n  "${c.note}"` : ''}`)
    .join('\n');
  const reopenedText = p.reopened
    ? `\nThis contract had been marked done by both of you — these changes reopen it, so you'll each confirm you're done again once everything is settled.\n`
    : '';
  const text = `Hi ${p.recipient_name},

${p.author_name} sent you a set of changes to "${p.job_title}".
${reopenedText}
${p.set_name}
${p.set_description}${when ? `\nSent ${when}` : ''}

${n} ${noun}:
${textRows}

Review the ${noun}: ${p.portal_url}

You'll go through the changes one at a time, in the order they were made. For each one you can approve it, decline it (which puts the previous version back), or propose a different value — each with a short note back to ${p.author_name}. When you're through you'll leave them a message and choose whether to make your own changes or approve the contract as it stands.

— Sean August Horvath · sean@contract.august.style`;
  return { subject, html, text };
}
```

---

### P2-R11 — IMPLEMENT §1.0.7: NEW `api/_lib/emails/change-set-reviewed.ts` (full contents)

**`api/_lib/emails/change-set-reviewed.ts`** — the REVIEW ANSWER (`template_key: "change_set_reviewed"`), sent to the package's AUTHOR by `close-review`, on both terminal branches. It carries what the author cannot get anywhere else without logging in: the reviewer's REQUIRED closing message, every per-item verdict with its REQUIRED note, and what the reviewer chose to do next. Sean: *"Yes the adding notes should be required because if you're doing to counter something then you need to be able to speak up when you do it."* The closing message leads the body because it is the human half of the answer and it is always present.

```ts
// ————————————————————————————————————————————————————————————————————————————
// change-set-reviewed (template_key 'change_set_reviewed') — the REVIEW ANSWER
// (design pass v8.4.3). Sent to the AUTHOR of the package when the reviewer
// presses send, whichever terminal door they took ('edit' = they are making
// their own changes now; 'approve' = they are done making edits).
// THERE IS NO REPLY REVIEW WALK. The author READS these responses and answers by
// editing again — the explainer says so in as many words, because without it the
// author's most likely next act is to wait for a step that does not exist.
// The closing message and every verdict note are REQUIRED by close_review_tx, so
// this template never has to render an "absent" state for either.
// ————————————————————————————————————————————————————————————————————————————

export interface VerdictRow {
  label: string;        // the SAME row label the author read when they sent it
  detail?: string;      // the SAME before → after detail
  verdict: 'approve' | 'reject' | 'propose';
  outcome: string;      // 'Approved' · 'Declined — restored to $150.00' · 'Countered — they propose …'
  note: string;         // REQUIRED on every verdict — always non-empty
}

export interface ChangeSetReviewedParams {
  audience: 'admin' | 'client';   // who this is FOR — the done-notice copy differs
  recipient_name: string;         // the package's author
  reviewer_name: string;
  job_title: string;
  set_name: string;
  reviewed_at: string;            // ISO timestamptz
  tally: { approve: number; reject: number; propose: number };
  message: string;                // the REQUIRED closing message
  next: 'edit' | 'approve';       // the exclusive terminal toggle
  verdicts: VerdictRow[];         // seq order, one per item, NEVER filtered
  portal_url: string;
}

const FONT = "ui-sans-serif, system-ui, -apple-system, 'Helvetica Neue', sans-serif";
const P = `margin:0 0 16px;font-family:${FONT};font-size:16px;line-height:1.5;color:#1a1a18;`;
const P_MUTED = `margin:0 0 12px;font-family:${FONT};font-size:13px;line-height:1.5;color:#6b6a66;`;

function esc(v: string): string {
  return String(v ?? '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function cut(v: unknown, n = 60): string {
  const s = v == null ? '' : String(v);
  return s.length > n ? s.slice(0, n - 1) + '…' : s;
}

function stamp(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const date = d.toLocaleDateString('en-US',
    { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
  const time = d.toLocaleTimeString('en-US',
    { hour: 'numeric', minute: '2-digit', timeZone: 'UTC' });
  return `${date} at ${time} UTC`;
}

function button(href: string, label: string): string {
  return `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:24px 0;"><tr>
  <td style="border-radius:6px;background:#2f5d50;">
    <a href="${esc(href)}" style="display:inline-block;padding:12px 24px;font-family:${FONT};font-size:16px;font-weight:600;color:#ffffff;text-decoration:none;border-radius:6px;">${esc(label)}</a>
  </td></tr></table>`;
}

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

export function changeSetReviewedEmail(p: ChangeSetReviewedParams):
    { subject: string; html: string; text: string } {
  const n = p.verdicts.length;
  const allApproved = p.tally.reject === 0 && p.tally.propose === 0;
  const parts: string[] = [];
  if (p.tally.approve) parts.push(`${p.tally.approve} approved`);
  if (p.tally.reject) parts.push(`${p.tally.reject} declined`);
  if (p.tally.propose) parts.push(`${p.tally.propose} countered`);
  const summary = n === 0 ? 'reviewed'
    : allApproved ? `all ${n} ${n === 1 ? 'change' : 'changes'} approved`
    : parts.join(', ');
  const subject = `${cut(p.set_name, 60)} — ${summary} — ${p.job_title}`;
  const when = stamp(p.reviewed_at);

  // The done line, verbatim from the retired design pass N9 — it was right; only its
  // carrier changed. It now fires from a state transition instead of a stale-
  // declaration heuristic, so it can no longer be wrong.
  const nextHtml = p.next === 'edit'
    ? noteBox(`<strong>${esc(p.reviewer_name)} is making their own changes now.</strong> You&#39;ll get them in an email as soon as they send them &mdash; the contract editor is theirs until then.`)
    : p.audience === 'admin'
      ? noteBox(`<strong>${esc(p.reviewer_name)} is done making edits.</strong> Once you&#39;re done too, the contract is ready to finalize.`)
      : noteBox(`<strong>${esc(p.reviewer_name)} is done making edits.</strong> Review the current version, and when everything reads right, press &ldquo;I&#39;m done making edits&rdquo; &mdash; that&#39;s what makes the contract final for both of you.`);

  const rowHtml = (v: VerdictRow) => `<tr>
  <td style="padding:10px 0;border-top:1px solid #e3e0da;font-family:${FONT};font-size:15px;line-height:1.5;color:#1a1a18;">${esc(v.label)}${
    v.detail ? `<br><span style="font-size:13px;color:#6b6a66;">${esc(v.detail)}</span>` : ''
  }<br><strong style="font-size:14px;">${esc(v.outcome)}</strong><br><span style="font-size:13px;color:#6b6a66;font-style:italic;">&ldquo;${esc(v.note)}&rdquo;</span></td></tr>`;

  const html = shell(subject,
    `${p.reviewer_name} answered ${cut(p.set_name, 60)} — ${summary}`, `
<h1 style="margin:0 0 16px;font-family:${FONT};font-size:22px;line-height:1.3;color:#1a1a18;">Your changes were reviewed</h1>
<p style="${P}">Hi ${esc(p.recipient_name)},</p>
<p style="${P}">${esc(p.reviewer_name)} reviewed <strong>${esc(p.set_name)}</strong> on <strong>${esc(p.job_title)}</strong>${when ? ` on ${esc(when)}` : ''}.</p>
${noteBox(`<span style="font-style:italic;">&ldquo;${esc(p.message)}&rdquo;</span><br><span style="font-size:13px;color:#6b6a66;">&mdash; ${esc(p.reviewer_name)}</span>`)}
<p style="${P}">${esc(summary.charAt(0).toUpperCase() + summary.slice(1))}:</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 16px;">${p.verdicts.map(rowHtml).join('')}</table>
${nextHtml}
${button(p.portal_url, 'See their responses')}
<p style="${P_MUTED}">There&#39;s nothing to review back &mdash; these are their answers to your changes. If you want to keep negotiating, make your changes and send them the same way you sent these. The contract is final only once you&#39;re both done making edits on the same version.</p>`);

  const textRows = p.verdicts
    .map((v) => `- ${v.label}${v.detail ? ` (${v.detail})` : ''}\n  ${v.outcome}\n  "${v.note}"`)
    .join('\n');
  const nextText = p.next === 'edit'
    ? `${p.reviewer_name} is making their own changes now. You'll get them in an email as soon as they send them — the contract editor is theirs until then.`
    : p.audience === 'admin'
      ? `${p.reviewer_name} is done making edits. Once you're done too, the contract is ready to finalize.`
      : `${p.reviewer_name} is done making edits. Review the current version, and when everything reads right, press "I'm done making edits" — that's what makes the contract final for both of you.`;
  const text = `Hi ${p.recipient_name},

${p.reviewer_name} reviewed "${p.set_name}" on "${p.job_title}"${when ? ` on ${when}` : ''}.

"${p.message}"
— ${p.reviewer_name}

${summary.charAt(0).toUpperCase() + summary.slice(1)}:
${textRows}

${nextText}

See their responses: ${p.portal_url}

There's nothing to review back — these are their answers to your changes. If you want to keep negotiating, make your changes and send them the same way you sent these. The contract is final only once you're both done making edits on the same version.

— Sean August Horvath · sean@contract.august.style`;
  return { subject, html, text };
}
```

---

### P2-R12 — IMPLEMENT §1.0.7: NEW `api/_lib/emails/change-remind.ts` (full contents)

**`api/_lib/emails/change-remind.ts`** — the NUDGE (`template_key: "change_remind"`), sent to the REVIEWER by `remind`, at most once per 24 hours per package. Sean: *"Perhaps there is a button next to the status where you can 'remind' the other party triggering a reminder email to be sent about need for approval."* **Deliberately SHORT and carrying NO rows** — the changes are already in the recipient's inbox and on their screen; the reminder's only job is *"this is still waiting."* Firmer than the first email, never scoldy — the `client_setup_reminder` precedent, applied.

```ts
// ————————————————————————————————————————————————————————————————————————————
// change-remind (template_key 'change_remind') — the NUDGE (design pass v8.4.3).
// The author's ONLY move while waiting, throttled to once per 24h per package by
// the remind action's conditional UPDATE. No rows: re-listing twelve changes the
// recipient already has is noise, and the throttle exists precisely so this is
// never experienced as pestering.
// NOTE ON THE CLOSING LINE: it does NOT offer a bare-click approval. A reviewer
// holding an outstanding package cannot `agree` (409 must_review_first) and cannot
// take the editor (409 review_first) — copy promising "just approve it" would
// describe a 409. What IS true is that a happy reviewer can walk the package fast
// and approve every item, so that is what it says.
// ————————————————————————————————————————————————————————————————————————————

export interface ChangeRemindParams {
  audience: 'admin' | 'client';
  recipient_name: string;         // the reviewer
  author_name: string;            // who is waiting
  job_title: string;
  set_name: string;
  set_description: string;
  item_count: number;
  submitted_at: string;           // ISO timestamptz — "sent <stamp>"
  portal_url: string;
}

const FONT = "ui-sans-serif, system-ui, -apple-system, 'Helvetica Neue', sans-serif";
const P = `margin:0 0 16px;font-family:${FONT};font-size:16px;line-height:1.5;color:#1a1a18;`;
const P_MUTED = `margin:0 0 12px;font-family:${FONT};font-size:13px;line-height:1.5;color:#6b6a66;`;

function esc(v: string): string {
  return String(v ?? '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function cut(v: unknown, n = 60): string {
  const s = v == null ? '' : String(v);
  return s.length > n ? s.slice(0, n - 1) + '…' : s;
}

function stamp(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const date = d.toLocaleDateString('en-US',
    { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
  const time = d.toLocaleTimeString('en-US',
    { hour: 'numeric', minute: '2-digit', timeZone: 'UTC' });
  return `${date} at ${time} UTC`;
}

function button(href: string, label: string): string {
  return `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:24px 0;"><tr>
  <td style="border-radius:6px;background:#2f5d50;">
    <a href="${esc(href)}" style="display:inline-block;padding:12px 24px;font-family:${FONT};font-size:16px;font-weight:600;color:#ffffff;text-decoration:none;border-radius:6px;">${esc(label)}</a>
  </td></tr></table>`;
}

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

export function changeRemindEmail(p: ChangeRemindParams):
    { subject: string; html: string; text: string } {
  const n = p.item_count;
  const noun = n === 1 ? 'change' : 'changes';
  const subject = `Still waiting: ${cut(p.set_name, 60)} — ${n} ${noun} to review — ${p.job_title}`;
  const when = stamp(p.submitted_at);

  const html = shell(subject,
    `${p.author_name} is waiting on your review of ${cut(p.set_name, 60)}.`, `
<h1 style="margin:0 0 16px;font-family:${FONT};font-size:22px;line-height:1.3;color:#1a1a18;">Still waiting on your review</h1>
<p style="${P}">Hi ${esc(p.recipient_name)},</p>
<p style="${P}">${esc(p.author_name)} is still waiting on your review of these changes to <strong>${esc(p.job_title)}</strong> &mdash; ${n} ${noun}${when ? `, sent ${esc(when)}` : ''}.</p>
${noteBox(`<strong style="font-size:16px;">${esc(p.set_name)}</strong><br>${esc(p.set_description)}`)}
${button(p.portal_url, `Review the ${noun}`)}
<p style="${P_MUTED}">If it all looks right, the review is quick &mdash; you can approve every change in one pass and be done.</p>`);

  const text = `Hi ${p.recipient_name},

${p.author_name} is still waiting on your review of these changes to "${p.job_title}" — ${n} ${noun}${when ? `, sent ${when}` : ''}.

${p.set_name}
${p.set_description}

Review the ${noun}: ${p.portal_url}

If it all looks right, the review is quick — you can approve every change in one pass and be done.

— Sean August Horvath · sean@contract.august.style`;
  return { subject, html, text };
}
```

---

### P2-R13 — IMPLEMENT §1.0.7: NEW `api/_lib/emails/party-done.ts` (full contents)

**`api/_lib/emails/party-done.ts`** — the BARE DONE-DECLARATION (`template_key: "party_done"`), sent to the other party by `agree` when the declaration is genuinely new AND does not complete the flip. It exists because under the hard submission gate a party who reads the contract and simply approves produces no package — Sean's own named happy path (*"we talk on phone, I say no, they go on site and hit APPROVE, boom done"*) would otherwise be silent until the counterparty's next login. Its two audience variants are **verbatim from the retired design pass N9**: that copy was right, and only its carrier changed.

```ts
// ————————————————————————————————————————————————————————————————————————————
// party-done (template_key 'party_done') — the BARE DONE-DECLARATION (design pass
// v8.4.3). A done-declaration RIDES the package email when there is one and gets
// its own when there is not: close-review(next:'approve') carries the same notice
// inside change_set_reviewed, and a COMPLETING flip mails the contract_agreed
// pair instead — so this fires ONLY from `agree`, only when the caller's assent is
// new, and only when it did not complete the flip. Those three guards are what
// keep it from ever being a second email about the same fact.
// No change list, no count: there is no package behind it.
// ————————————————————————————————————————————————————————————————————————————

export interface PartyDoneParams {
  audience: 'admin' | 'client';   // who this is FOR — the next-step copy differs
  recipient_name: string;
  counterparty_name: string;      // who declared done
  job_title: string;
  portal_url: string;
}

const FONT = "ui-sans-serif, system-ui, -apple-system, 'Helvetica Neue', sans-serif";
const P = `margin:0 0 16px;font-family:${FONT};font-size:16px;line-height:1.5;color:#1a1a18;`;
const P_MUTED = `margin:0 0 12px;font-family:${FONT};font-size:13px;line-height:1.5;color:#6b6a66;`;

function esc(v: string): string {
  return String(v ?? '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function button(href: string, label: string): string {
  return `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:24px 0;"><tr>
  <td style="border-radius:6px;background:#2f5d50;">
    <a href="${esc(href)}" style="display:inline-block;padding:12px 24px;font-family:${FONT};font-size:16px;font-weight:600;color:#ffffff;text-decoration:none;border-radius:6px;">${esc(label)}</a>
  </td></tr></table>`;
}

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

export function partyDoneEmail(p: PartyDoneParams):
    { subject: string; html: string; text: string } {
  const subject = `${p.counterparty_name} is done making edits — ${p.job_title}`;
  const doneHtml = p.audience === 'admin'
    ? noteBox(`<strong>${esc(p.counterparty_name)} is done making edits.</strong> Once you&#39;re done too, the contract is ready to finalize.`)
    : noteBox(`<strong>${esc(p.counterparty_name)} is done making edits.</strong> Review the changes, and when everything reads right, press &ldquo;I&#39;m done making edits&rdquo; &mdash; that&#39;s what makes the contract final for both of you.`);

  const html = shell(subject,
    `${p.counterparty_name} has no further changes to ${p.job_title}.`, `
<h1 style="margin:0 0 16px;font-family:${FONT};font-size:22px;line-height:1.3;color:#1a1a18;">They&#39;re done making edits</h1>
<p style="${P}">Hi ${esc(p.recipient_name)},</p>
<p style="${P}">${esc(p.counterparty_name)} has no further changes to <strong>${esc(p.job_title)}</strong>.</p>
${doneHtml}
${button(p.portal_url, 'Open the contract')}
<p style="${P_MUTED}">Nothing is locked &mdash; either of you can still make changes. The contract is final only once you&#39;re both done on the same version.</p>`);

  const doneText = p.audience === 'admin'
    ? `${p.counterparty_name} is done making edits. Once you're done too, the contract is ready to finalize.`
    : `${p.counterparty_name} is done making edits. Review the changes, and when everything reads right, press "I'm done making edits" — that's what makes the contract final for both of you.`;
  const text = `Hi ${p.recipient_name},

${p.counterparty_name} has no further changes to "${p.job_title}".

${doneText}

Open the contract: ${p.portal_url}

Nothing is locked — either of you can still make changes. The contract is final only once you're both done on the same version.

— Sean August Horvath · sean@contract.august.style`;
  return { subject, html, text };
}
```

---

### P2-R14 — IMPLEMENT §1.0.9 Verification step 4: the vocabulary assert

**Anchor** (line 2298, unique): `const { EVENT_TYPES, CONTENT_CHANGE, DIGEST_EVENTS } = await import('./api/_lib/events.ts');`

Replace with:

```
const { EVENT_TYPES, CONTENT_CHANGE } = await import('./api/_lib/events.ts');
```

**And** anchor (line 2317, unique): `if (EVENT_TYPES.length !== 15 || CONTENT_CHANGE.length !== 9 || DIGEST_EVENTS.length !== 13) { console.error('event vocabulary drift'); process.exit(1); }`

Replace with:

```
if (EVENT_TYPES.length !== 16 || CONTENT_CHANGE.length !== 10) { console.error('event vocabulary drift'); process.exit(1); }
const ev = await import('./api/_lib/events.ts');
if ('DIGEST_EVENTS' in ev) { console.error('DIGEST_EVENTS is RETIRED (design pass v8.4.3) — a reader who finds it will invent a consumer'); process.exit(1); }
```

*(The 16 / 10 are P1's `EVENT_TYPES` and `CONTENT_CHANGE` deltas, restated here only because this line names all three counts in one expression and could not otherwise be left true. **The orchestrator reconciles every count once, last, after all three peers land** — do not hand-edit these two numbers from any other block.)*

---

### P2-R15 — IMPLEMENT §1.0.9 tail pin 6: the pinned template-key strings

**Anchor** (line 2383, the whole pin, unique opener): `6. **\`change_review\` is THE pinned template-key string**`

Replace that entire numbered item with:

```markdown
6. **The pinned `template_key` set is TWELVE strings, and they are the ONLY ones any surface may bind** — `invite` · `changes_submitted` · `change_set_reviewed` · `change_remind` · `party_done` · `contract_agreed` · `contract_agreed_client` · `client_setup` · `client_setup_reminder` · `setup_complete` · `password_reset` · `client_setup_alert`. Used identically by this phase's `TemplateKey` union, Phase 1.2's and Phase 1.4's sends, every `email_log` query, the packet, and the gate curls. **`change_review` is RETIRED** with the session digest (design pass v8.4.3) — it must not appear in code, in a query, or in copy. The two package keys are deliberately byte-identical to their `events.type` strings (`changes_submitted`, `change_set_reviewed`), so "did the email for this event fire?" is a comparison of equal strings rather than a mapping a reader has to hold; `change_remind` and `party_done` have no event because neither is a content change — `change_sets.reminded_at` and the `agreed` event are their records.
```

**Also** anchor (line 7633, unique substring): `\`template_key\` strings invented (the pinned set: \`invite\` · \`change_review\` · \`contract_agreed\`);`

Replace with:

```markdown
`template_key` strings invented (the pinned set is the TWELVE in §1.0.9 tail pin 6 — `change_review` is retired and must not appear);
```

---

### P2-R16 — IMPLEMENT Phase 1.2: behavioural pin 1

**Anchor** (line 3578, the whole bullet, unique opener): `- **No per-change emails.** \`update-fields\`, \`review-change\` (both verbs), and all three section actions send NO email`

Replace that entire bullet with:

```markdown
- **No per-change emails — and under the hard submission gate this is now structural, not a discipline.** The seven staging front doors (`update-fields`, the three section actions, and Phase 1.3's `update` / `upsert-payment` / `delete-payment`) plus `open-editor`, `keep-editor`, `describe-change-set`, `unstage-change`, `discard-changes`, `get-change-set` and `record-verdict` send NO email — they **have nothing to send**, because nothing is transmitted until FINALIZE (design pass v8.4.3). The sends in this phase are exactly four: `open-to-client` → `invite`; **`finalize-changes` → `changes_submitted`** to the reviewer (skipped at `draft` — the set auto-closes and there is no counterparty); **`close-review` → `change_set_reviewed`** to the author, on BOTH terminal branches; and `agree` → either **`party_done`** (a first, non-completing, genuinely-new declaration) or the completing flip's **`contract_agreed`** (To the admin) + **`contract_agreed_client`** (To the client). `remind` → `change_remind` is the fifth send and lives in this file too. **No handler stamps a `*_last_notified_at` column — the columns do not exist** (§1.2.0). Every send is INLINE, after its RPC commits, and `sendEmail` never throws, so a transport failure lands in `email_log` and never fails the action. `packet/data-flow.md` carries the same wording and agrees.
```

---

### P2-R17 — IMPLEMENT §1.2.0: the two digest columns leave the migration ⚠ **POST-P1's R10**

**P1's R10 rewrites §1.2.0's prose (a), the SQLSTATE sentence (b), inserts the spine DDL (c), replaces the function region (d), amends `cancel_job_tx` (e), the lockdown (f), the rollback (g) and the commit message (h). Apply all of R10 first. The four edits below then land on text that survives it (the DDL header block) or on P1's own replacement strings (the prose, the rollback, the commit message).**

**(a) The DDL. Anchor** (lines 3610–3613, four consecutive live lines P1's R10 does not touch, unique opener): `-- Session-digest tracking (Phase 1.4's mechanism reads/writes these; NULL = never notified).`

**DELETE all four lines** —

```sql
-- Session-digest tracking (Phase 1.4's mechanism reads/writes these; NULL = never notified).
-- Deliberately NOT in the jobs.get envelope (JOB_KEYS pick-list excludes them).
alter table jobs add column admin_last_notified_at timestamptz;
alter table jobs add column client_last_notified_at timestamptz;
```

— **and the blank line that followed them**, so the SQLSTATE header comment is followed directly by `-- Client onboarding & account self-service (design pass v8.4.2).`

**(b) The fence header. Anchor** (line 3601, unique): `-- Slice 1: transaction story (PINNED SKELETON) + session-digest tracking columns`

Replace that line with:

```sql
-- Slice 1: transaction story (PINNED SKELETON) + the contract-editing spine
```

*(The line beneath it — `-- + the nested-sections column delta + the client onboarding/auth-token columns` — stays as it is.)*

**(c) The prose. Anchor** — P1's R10(a) replacement text, unique substring: `One migration. **Seventeen additive nullable columns** — two on \`jobs\` (digest tracking), **three more on \`jobs\` (the editor lease)**, \`contract_sections.parent_key\` with its two constraints, ten on \`clients\` and one on \`email_log\`.`

Replace that sentence with:

```markdown
One migration. **Fifteen additive nullable columns** — **three on `jobs` (the editor lease)**, `contract_sections.parent_key` with its two constraints, ten on `clients` and one on `email_log`. *(The session-digest watermark pair — `jobs.admin_last_notified_at` / `jobs.client_last_notified_at` — is NOT added: the digest is retired and every negotiation email now fires inline in its own action, so nothing reads or writes them. The migration has never been pushed, so they are never created rather than dropped — design pass v8.4.3 notification amendment.)*
```

**(d) The rollback. Anchor** — P1's R10(g) replacement text, two consecutive lines, unique:

```sql
alter table jobs drop column if exists admin_last_notified_at;
alter table jobs drop column if exists client_last_notified_at;
```

**DELETE both lines.**

**(e) The commit message. Anchor** — P1's R10(h) replacement string, unique substring: `+ DROP pending_review_by x2 + digest columns + parent_key tree`

Replace that substring with:

```
+ DROP pending_review_by x2 + parent_key tree
```

---

### P2-R18 — IMPLEMENT §1.2.2: the `JOB_KEYS` exclusion comment

**Anchor** (lines 4632–4633, two consecutive lines, unique opener): `// The ENVELOPE pick-lists. Deliberate exclusions: jobs.work_end (orphan column, Sean option (a) —`

Replace both lines with:

```ts
// The ENVELOPE pick-lists. Deliberate exclusion: jobs.work_end (orphan column, Sean
// option (a) — never written, never served). The editor-lease columns are read into
// `editor` by a separate projection (§1.2.3), not through JOB_KEYS.
```

*(The two `*_last_notified_at` columns no longer exist — §1.2.0 — so an exclusion note naming them would send a reader looking for a column that was never created.)*

---

### P2-R19 — IMPLEMENT §1.2.5 `open-to-client`: it stops stamping

**(a) Anchor** (line 4891, unique — ⚠ **do NOT anchor on `  const flip = await sb.from('jobs')`: that prefix also matches `agree`'s CAS at line 5191**): `    // client_last_notified_at is stamped in the SAME write as the flip: every`

Replace the seven lines from `  const flip = await sb.from('jobs')` (line 4890, the line immediately ABOVE that comment) through `    .eq('id', job_id).eq('status', 'draft').select('id');    // atomic guard+write` (line 4896) —

```ts
  const flip = await sb.from('jobs')
    // client_last_notified_at is stamped in the SAME write as the flip: every
    // pre-invite draft edit (the values-modal wizard writes update-fields while
    // the job is still draft) is covered BY the invite. Without this the client's
    // first digest replays edits to a contract they had not been shown yet.
    .update({ status: 'negotiating', client_last_notified_at: new Date().toISOString() })
    .eq('id', job_id).eq('status', 'draft').select('id');    // atomic guard+write
```

— with:

```ts
  const flip = await sb.from('jobs')
    // No notification watermark is stamped here (design pass v8.4.3): the digest is
    // retired, so there is nothing to suppress. Every pre-invite draft edit was
    // FINALIZED into a change set that auto-closed with no email, and the invite is
    // still this transition's notification — the client's first sight of the contract
    // is the whole contract, not a replay of edits they never saw.
    .update({ status: 'negotiating' })
    .eq('id', job_id).eq('status', 'draft').select('id');    // atomic guard+write
```

---

### P2-R20 — IMPLEMENT §1.2.6 `agree`: stamps out, `party_done` in ⚠ **POST-P1's R15**

**P1's R15 replaces the whole of §1.2.6 and shows `agree`'s completing tail INLINE for readability, with a parenthetical (in P1's R17) instructing the builder to extract it into `completeAssent`. This block does that extraction in the text itself — which removes the duplicated stamp lines, gives the `party_done` send a home, and stops a builder from reading two different tails.**

**(a) Anchor** — P1's R15 replacement text, from `  await appendEvent(sb, { job_id, actor: role, type: 'agreed', payload: {} });  // per-party assent` through the function's closing `}` (the block that ends `    agreed_at: verdict.agreed_at });` followed by `}`).

Replace that entire region with:

```ts
  // Is this a NEW declaration? A party who is already standing and re-clicks "I'm
  // done" must not re-notify (design pass v8.4.3 notification amendment). Read the
  // predicate BEFORE appending — afterwards their own fresh event makes every
  // declaration look new. Cost: one extra predicate read per agree, which is the
  // honest price of knowing whether this was news.
  const pre = await evaluateAgreed(job_id, job.created_at);
  const mineAt = role === 'admin' ? pre.admin_agreed_at : pre.client_agreed_at;
  const isNewDeclaration = !mineAt
    || Date.parse(mineAt) <= Date.parse(pre.last_content_change_at);
  await appendEvent(sb, { job_id, actor: role, type: 'agreed', payload: {} });  // per-party assent
  // ONE path to `agreed` — completeAssent owns the CAS, the post-flip stale re-check,
  // ensureStripeCustomer and the flip pair, and close-review(next:'approve') calls the
  // SAME function (§1.2.10). Two copies of a flip that fires email and creates a Stripe
  // customer is exactly the twin the plan bans.
  const outcome = await completeAssent(req, sb, job, role);
  // A done-declaration RIDES the package email when there is one and gets its own when
  // there is not: close-review(next:'approve') carries the notice inside
  // change_set_reviewed, and a COMPLETING flip mails the contract_agreed pair — so
  // party_done fires ONLY here, only on a new declaration, only when nothing flipped.
  if (isNewDeclaration && !outcome.agreed) {
    await notifyPartyDone(job, role, requestBaseUrl(req));
  }
  return res.status(200).json({ ok: true, job_id, ...outcome });
}
```

**(b) The gate table. Anchor** — P1's R15 replacement text, the whole row, unique opener: `| completing assent | 200 \`{ ok, status:"agreed", agreed:true, agreed_at }\` + \`ensureStripeCustomer\` (non-blocking) + the \`contract_agreed\` / \`contract_agreed_client\` pair + both digest stamps advanced |`

Replace that row with these two rows:

```markdown
| assent recorded, other party outstanding, and this declaration is NEW | 200 `{ ok, status:"negotiating", agreed:false, awaiting:"other_party" }` + **`party_done`** to the other party (a bare done-declaration has no package email to ride — design pass v8.4.3) |
| completing assent | 200 `{ ok, status:"agreed", agreed:true, agreed_at }` + `ensureStripeCustomer` (non-blocking) + the `contract_agreed` / `contract_agreed_client` pair. **No `party_done`** — the pair is the news, and **no digest stamps** (the columns do not exist, §1.2.0) |
```

**(c) The imports.** Add to `api/jobs.ts`'s file head (P1's R12(b) already inserts an `editor.js` import block immediately after `ids.js`; append this beneath it):

```ts
import {
  notifyChangesSubmitted, notifyChangeSetReviewed, notifyChangeRemind, notifyPartyDone
} from './_lib/notify.js';
```

*(`contractAgreedEmail` / `contractAgreedClientEmail` / `sendEmail` / `ADMIN_NOTIFY_EMAIL` stay imported directly — the flip pair is authored inline in `completeAssent` and is not a `notify.ts` concern.)*

---

### P2-R21 — IMPLEMENT §1.2.10 `finalizeChanges`: the package send ⚠ **POST-P1's R17**

**Anchor** — P1's R17 replacement text, the whole `finalizeChanges` function, unique opener: `async function finalizeChanges(req: any, res: any) {`

Replace that entire function with:

```ts
async function finalizeChanges(req: any, res: any) {
  const { job_id } = req.body ?? {};
  if (typeof job_id !== 'string' || !job_id) return bad(res, 'job_id required');
  const access = await requireJobAccess(req, job_id);
  if (!access.ok) return res.status(access.status).json({ error: access.error, ...(access.detail ?? {}) });
  // Read BEFORE the RPC: this boolean is the reopened notice's ONLY input. After the
  // RPC the job is already `negotiating`, so the fact is gone. No event query needed,
  // and it cannot mis-fire on the `stale_agree_guard` system revert (actor 'system',
  // no package) the way a windowed status_changed read could.
  const wasAgreed = access.job.status === 'agreed';
  const sb = serviceClient();
  const { data, error } = await sb.rpc('finalize_change_set_tx', {
    p_job_id: job_id, p_actor: access.viewer.role
  });
  throwIfError(error);   // P409L/P0404/P0423/P409S/P422E/P409D/P0422 all map upstream
  // THE package send (design pass v8.4.3 notification amendment): inline, once, here.
  // At `draft` the set auto-closes and there is no counterparty — no email, which is
  // the retired sweep-scope's draft exclusion preserved as one `if`.
  let notified = false;
  if (data.change_set.state === 'submitted') {
    const itemsQ = await sb.from('change_items').select(CHANGE_ITEM_SELECT)
      .eq('change_set_id', data.change_set.id).order('seq', { ascending: true });
    throwIfError(itemsQ.error);
    const r = await notifyChangesSubmitted(access.job, data.change_set, itemsQ.data ?? [],
                                           wasAgreed, requestBaseUrl(req));
    notified = r.sent;
  }
  return res.status(200).json({ ok: true, job_id, status: data.status,
    change_set: data.change_set, item_count: data.item_count, events: data.events,
    notified });
}
```

**And in the same block's gate/error table**, replace the two `ok at` rows —

```markdown
| ok at `negotiating` | 200 `{ …, status:"negotiating", change_set:{state:"submitted"}, notified:true }` |
```

— with:

```markdown
| ok at `negotiating` | 200 `{ …, status:"negotiating", change_set:{state:"submitted"}, notified }` — **`notified` is the ACTUAL transport result**, not "a package was submitted": a `false` means the reviewer was not told and `email_log` says why. A mail failure never fails the FINALIZE, and REMIND is the recovery |
```

*(The `ok at draft` row already reads `notified:false` and stays as P1 wrote it; the `ok at agreed` row is unchanged.)*

---

### P2-R22 — IMPLEMENT §1.2.10 `closeReview`: the review send ⚠ **POST-P1's R17**

**Anchor** — P1's R17 replacement text, three consecutive lines, unique:

```ts
  if (next === 'edit') {
    return res.status(200).json({ ok: true, job_id, change_set: data.change_set,
      verdicts: data.verdicts, events: data.events, editor: data.editor, agreed: false });
```

Insert **immediately BEFORE** that `if (next === 'edit') {` line:

```ts
  // The review send (design pass v8.4.3 notification amendment) — BEFORE the `edit`
  // early return, so BOTH terminal doors mail. The author gets the verdicts, their
  // required notes and the required closing message; the `next` toggle chooses the
  // what-happens-next notice inside the template. There is no reply review walk —
  // the template's explainer says so, because otherwise the author waits for a step
  // that does not exist.
  const vItemsQ = await sb.from('change_items').select(CHANGE_ITEM_SELECT)
    .eq('change_set_id', change_set_id).order('seq', { ascending: true });
  throwIfError(vItemsQ.error);
  const jobQ0 = await sb.from('jobs').select('id, client_id, title').eq('id', job_id).single();
  throwIfError(jobQ0.error);
  await notifyChangeSetReviewed(jobQ0.data, data.change_set, vItemsQ.data ?? [], next,
                                requestBaseUrl(req));
```

**And append this paragraph immediately after the `closeReview` code fence**, so the double-send is named rather than discovered:

```markdown
**The completing-flip double-send is ACCEPTED and named.** When `next: 'approve'` completes the flip, the author receives `change_set_reviewed` and then `contract_agreed` (or `contract_agreed_client`) in the same second. They say different things and demand different acts: one carries the per-item verdicts and the required closing message — content the author must read — and the other is the finalize to-do, the durable record of the `activate-signing` obligation. Collapsing them would either bury the to-do or lose the negotiation record from the inbox. It happens at most once per agreement cycle, and `change_set_reviewed`'s `next:'approve'` notice already says *"…is done making edits,"* so the pair reads as one story. **Do not "fix" this by suppressing either message.**
```

---

### P2-R23 — IMPLEMENT §1.2.10 `remind`: the nudge send + the throttle rollback ⚠ **POST-P1's R17**

**Anchor** — P1's R17 replacement text, four consecutive lines at the tail of `remind`, unique opener: `  // The SEND is the notification layer's (design pass v8.4.1 successor): this action`

Replace those four lines —

```ts
  // The SEND is the notification layer's (design pass v8.4.1 successor): this action
  // owns the throttle and the stamp; the email body and its template_key are P2's.
  return res.status(200).json({ ok: true, job_id, change_set_id: setQ.data.id,
    reminded_at: now });
```

— with:

```ts
  // STAMP-THEN-SEND, deliberately inverted from the retired digest's send-then-stamp
  // (design pass v8.4.3 notification amendment). Send-then-stamp exists to make a
  // DUPLICATE the safe failure; for a reminder the duplicate is the UNSAFE failure —
  // a doubled nudge is exactly what the 24h throttle prevents. So the window is burned
  // first. And because burning it on a Resend hiccup would leave the author unable to
  // retry for a day with nothing sent, a failed transport RESTORES the previous stamp
  // under a CAS on the value we just wrote, and the response says `sent:false` so the
  // UI can offer the retry honestly.
  const cQ = await sb.from('change_items').select('id', { count: 'exact', head: true })
    .eq('change_set_id', setQ.data.id);
  throwIfError(cQ.error);
  const r = await notifyChangeRemind(access.job, setQ.data, cQ.count ?? 0,
                                     requestBaseUrl(req));
  if (!r.sent) {
    await sb.from('change_sets').update({ reminded_at: setQ.data.reminded_at })
      .eq('id', setQ.data.id).eq('reminded_at', now);   // CAS: only undo OUR stamp
    return res.status(200).json({ ok: true, job_id, change_set_id: setQ.data.id,
      sent: false, reminded_at: setQ.data.reminded_at });
  }
  return res.status(200).json({ ok: true, job_id, change_set_id: setQ.data.id,
    sent: true, reminded_at: now });
```

**And in P1's §2.6 / data-flow envelope for `remind`**, the success shape becomes `200 { ok, change_set_id, sent, reminded_at }` — `sent:false` means the throttle was rolled back and the button may be pressed again immediately.

---

### P2-R24 — IMPLEMENT §1.2.10 `completeAssent`: the stamps leave ⚠ **POST-P1's R17**

**Anchor** — P1's R17 replacement text, four consecutive lines at the tail of `completeAssent`, unique opener: `  const flipStamp = new Date().toISOString();`

Replace those four lines —

```ts
  const flipStamp = new Date().toISOString();
  await sb.from('jobs')
    .update({ admin_last_notified_at: flipStamp, client_last_notified_at: flipStamp })
    .eq('id', job.id);
  return { status: 'agreed', agreed: true, agreed_at: verdict.agreed_at };
```

— with:

```ts
  // No digest stamps: the columns do not exist (§1.2.0, design pass v8.4.3). The flip
  // pair above IS the notification, and nothing downstream re-narrates history.
  return { status: 'agreed', agreed: true, agreed_at: verdict.agreed_at };
```

---

### P2-R25 — IMPLEMENT §1.2.8: the notification bullet ⚠ **POST-P1's R18**

**Anchor** — P1's R18 replacement text, the whole bullet, unique opener: `- **No notification sends and no \`*_last_notified_at\` reads/writes** — the notification layer's, and its TRIGGER moved with design pass v8.4.3:`

Replace that entire bullet with:

```markdown
- **The notification sends in this phase are exactly three, and they are INLINE** (design pass v8.4.3 notification amendment): `finalize-changes` → `changes_submitted` to the reviewer · `close-review` → `change_set_reviewed` to the author · `agree` → `party_done` or the completing flip's pair. `remind` → `change_remind` is the fourth, in this file. **There are no `*_last_notified_at` reads or writes anywhere — the columns do not exist** (§1.2.0). There is no sweep, no watermark and no cron send: the wall-clock heuristics existed to infer a session end and FINALIZE answers that exactly. This phase also guarantees the shape the notification layer composes from — `change_items` rows carrying a full `before`/`after`, the author's optional `note`, the reviewer's `verdict` + required `verdict_note` + `proposed`, all in `seq` order, plus the set's `name`, `description`, `submitted_at`, `reviewed_at` and `review_message`.
```

---

### P2-R26 — IMPLEMENT Phase 1.4: heading, files table, ground truth

**(a) Anchor** (line 6422, the whole heading, unique): `### Phase 1.4 — \`api/email.ts\` + the Email Worker + routing + the session-digest mechanism + \`vercel.json\``

Replace with:

```markdown
### Phase 1.4 — `api/email.ts` + the Email Worker + routing + the notification layer + `vercel.json`
```

**(b) Anchor** (line 6430, the whole table row, unique): `| \`api/_lib/digest.ts\` | NEW | the digest sweep, shared by auth+health (§1.4.e) |`

Replace with:

```markdown
| `api/_lib/notify.ts` | NEW | the notification layer — the change-set composers + the four negotiation senders, called by `jobs.ts` (§1.4.e). **REPLACES `digest.ts`**, whose sweep is retired with the session digest (design pass v8.4.3) |
```

**(c) Anchor** (line 6431, the whole table row, unique): `| \`api/health.ts\` | REWRITTEN | keep-alive + the idle-gated cron sweep (§1.4.e) |`

Replace with:

```markdown
| `api/health.ts` | REWRITTEN | keep-alive + the onboarding cadence sweep (§1.4.e). **No digest sweep** — negotiation email fires inline in its own action |
```

**(d) Anchor** (line 6432, the whole table row, unique): `| \`api/auth.ts\` | EXTENDED | the \`end-session\` beacon action (§1.4.e) |`

Replace with:

```markdown
| `api/auth.ts` | EXTENDED | the `end-session` beacon action — it releases the caller's editor lease and sends NOTHING (§1.4.e) |
```

**(e) Anchor** (line 6440, unique substring): `**Ground truth**: the PINNED SKELETON (session-digest direction; error table), Slice-0 email as-built`

Replace from that substring through `this phase CONSUMES them).` with:

```markdown
**Ground truth**: the PINNED SKELETON (the notification-mechanism paragraph; the canonical error table), Slice-0 email as-built (`CONTRACT_PAYMENTS.md` § Email + `../v8_2/v8_2_0_IMPLEMENT.md` Phase 0.5 — zone facts, the plain-forward rule's exact shape), the landmines ledger 13/16/22/25, Phase 1.2's migration (adds the three `jobs.edit_lock_*` columns and the `change_sets` / `change_items` tables — this phase's `notify.ts` READS the latter two and never writes them), and design pass v8.4.3's notification amendment (the package is the unit; every send is inline; there are no watermark columns).
```

---

### P2-R27 — IMPLEMENT §1.4.e: FULL replacement ⚠ **VOIDS P1's R21**

**P1's R21 inserts a lease-release block immediately before `const result = await runDigestSweep({ mode: 'beacon', closer: user.role, clientId },` — a line this block deletes. P1's R21 is therefore VOID and must not be applied separately. P1's clause is preserved BELOW, verbatim in behaviour, inside the rewritten `endSession`; the only change is that P1's own offered simplification is taken (P1: *"A builder who finds the ternary opaque should write it as two branches — the behaviour, not the expression, is what is pinned."*).**

**Anchor for the START of the replaced region** (line 6628, unique): `#### 1.4.e — The session-digest mechanism (exact spec)`

**Anchor for the END** (line 7055, unique opener): `✅ **Cron-reality — SETTLED (E9, Sean 2026-07-28): beacon-only during dev.**` — replace **through the end of that paragraph**, i.e. through `no new infra, no \`main\` touch during dev)`, immediately before the blank line and `#### 1.4.e.2 — The client-onboarding cadence sweep (design pass v8.4.2 N11)` (line 7057).

**§1.4.e.2 is OUTSIDE the replaced region and survives BYTE-FOR-BYTE — carry it across untouched.**

Replace the whole region with:

````markdown
#### 1.4.e — The notification layer (exact spec)

**The pinned model (skeleton § notification mechanism; design pass v8.4.3):** the unit of notification is the **PACKAGE**, never a wall-clock session. Nothing is transmitted until `finalize-changes`, so there are exactly three moments a package moves, and each mails ONE email **inline, in its own action handler, after the RPC commits**:

| moment | action | To | `template_key` |
|---|---|---|---|
| a package is sent | `finalize-changes` (at `negotiating`/`agreed`) | the REVIEWER | `changes_submitted` |
| a package is answered | `close-review` (both terminal doors) | the AUTHOR | `change_set_reviewed` |
| a package is still waiting | `remind` (≤ once / 24h / package) | the REVIEWER | `change_remind` |

Plus two sends that are not package movements: a first, non-completing, genuinely-new `agree` → **`party_done`** to the other party, and the completing flip → the unchanged **`contract_agreed`** + **`contract_agreed_client`** pair (Phase 1.2's `completeAssent`).

**What was deleted, and why the deletion is total.** The retired session digest stacked three unreliable heuristics — an exit beacon, a frontend inactivity timeout, and a nightly cron sweep — to infer that a party had stopped editing. Sean's UX walk deleted the premise: *"The editing user must reach the end and hit that finalize button."* One explicit declaration replaces three inferences, so **everything built to compensate for not having it goes with it**: `runDigestSweep`, `composeDigest`'s coalescing fold, `SESSION_IDLE_MINUTES` and its age gate, `DIGEST_EVENTS`, the `jobs.*_last_notified_at` watermark columns (never added — §1.2.0), stamp-to-newest-covered, send-then-stamp's at-least-once posture, the accepted beacon+cron double-send, and the "dead-but-unrenderable window" re-scan. None of them has a surviving question to answer.

**Three engineering pins, each load-bearing:**
- **Idempotency is structural, not a posture.** FINALIZE requires an `open` set owned by the caller and flips it to `submitted`; `close-review` requires `submitted` and flips it to `closed`; `remind` is a conditional UPDATE. Each email therefore fires **at most once per movement**, enforced by the same database facts (including P1's two partial unique indexes) that enforce the movement itself.
- **A transport failure never fails an action.** `sendEmail` never throws — it returns `{ sent, message_id, error? }` and writes `email_log`. FINALIZE returns `notified:false`; REMIND rolls its throttle stamp back and returns `sent:false`; everything else returns its normal envelope. The DB is the source of truth; the email is the out-of-app face (goal 5).
- **The composer never filters.** `composeChangeRows(items).length === items.length === change_set.item_count`, always. Coalescing already happened in the database (`stage_change_tx` UPSERTs one row per touched target with `seq` = first-touch order), and net no-ops were already dropped by `finalize_change_set_tx` before the set could be submitted. The email's row count and the app's change counter read the same rows, so they cannot disagree — which is the identity that replaced the retired "never drop the no-op row" rule.

**Beacon home:** `end-session` stays on **`/api/auth`** (its 12th action). It **sends no email of any kind**. Its one job is to release any editor lease the caller holds — an optimisation over P1's self-expiring lease, never a dependency: delete it and the system still works, fifteen minutes slower. It may never regain a notification role, and the reason is worth stating for future readers: **a session ending is not a package moving.** A party who edits for an hour and logs out should generate zero emails, because they sent nothing.

**Admin's address:** admin-facing sends go To **`ADMIN_NOTIFY_EMAIL` imported from `api/_lib/email.ts`** (`sean@august.style` — NOT the contract subdomain, which would self-loop through our own inbound Email Worker). The transport suppresses the duplicate BCC when To == the standing BCC.

**The E9 invariant, restated as LAW (Sean 2026-07-28; design pass v8.4.3 restatement):** **NO PACKAGE MOVED → NO EMAIL.** Reading is never notifiable. Editing is never notifiable. An unsent edit can never mail anything, because it has not left the author's machine. The guarantee is now a **database precondition** rather than a composer's emptiness check — `422 empty_change_set` (a set with nothing in it, or nothing but net no-ops, cannot FINALIZE) · `409 review_incomplete` + `422 reasoning_required` (a review cannot close unanswered or unexplained) · the REMIND throttle's conditional UPDATE. A future refactor can delete a `continue`; it cannot delete a `422` without the verification going red. REMIND is not a breach (a deliberate human act, throttled, about an obligation that exists), `party_done` is not a breach (an explicit declaration, once, only when no package email carries it), and the onboarding cadence is not a breach (§1.4.e.2 — genuinely time-based, triggered on a fact we own).

**`api/_lib/notify.ts` (complete file)** — in the skeleton's file inventory. Its callers are `api/jobs.ts`'s `finalizeChanges`, `closeReview`, `remind` and `agree`, and nothing else; `auth.ts` and `health.ts` no longer import a notification module at all. It stays a `_lib` module rather than inlining into `jobs.ts` because the two composers are pure and are driven headless by the fold's harness.

```ts
import { serviceClient } from './supa.js';
import { sendEmail, ADMIN_NOTIFY_EMAIL } from './email.js';
import { catalogEntry } from './contract-fields.js';
import { itemLabel } from './editor.js';
import { formatCents } from './money.js';
import { changesSubmittedEmail } from './emails/changes-submitted.js';
import type { ChangeRow } from './emails/changes-submitted.js';
import { changeSetReviewedEmail } from './emails/change-set-reviewed.js';
import type { VerdictRow } from './emails/change-set-reviewed.js';
import { changeRemindEmail } from './emails/change-remind.js';
import { partyDoneEmail } from './emails/party-done.js';

// ————————————————————————————————————————————————————————————————————————————
// The notification layer (design pass v8.4.3). The PACKAGE is the unit: every
// email is composed from a change_sets row plus its change_items, and fired
// INLINE by the action that moved the package. There is no sweep, no watermark,
// no window and no cron send — the wall-clock heuristics existed to infer a
// session end and the FINALIZE button answers that exactly.
//
// COALESCING IS NOT HERE. stage_change_tx UPSERTs one row per (set, kind, key)
// with `before` from the first touch, `after` from the last and `seq` from the
// first — which IS the retired composer's job, evaluated once at write time
// under the jobs-row lock instead of re-derived on every render. This module is
// a RENDERER, not a fold: it maps items to rows and never filters, merges or
// drops. rows.length === items.length === change_set.item_count, always.
//
// NO RAW IDENTIFIER EVER PRINTS (GOALS #3): the human NAME of every target comes
// from editor.ts's itemLabel — the ONE home for that mapping, shared with the
// review list, the console signals and the stale-drop prompt. This module adds
// only the op decoration and the value formatting. Do NOT re-implement a label
// function here.
// ————————————————————————————————————————————————————————————————————————————

const ADMIN_NAME = 'Sean';               // display name for salutations and bylines
type Party = 'admin' | 'client';
const other = (p: Party): Party => (p === 'admin' ? 'client' : 'admin');

const trunc = (v: unknown, n = 60) => {
  const s = v == null ? '' : String(v);
  return s.length > n ? s.slice(0, n - 1) + '…' : s;
};

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July',
  'August', 'September', 'October', 'November', 'December'];
// Email-render DATE-ONLY value: a YYYY-MM-DD string prints '%B %d, %Y'
// ('September 01, 2026' — the same output format Slice 2's format_date pins),
// split as a STRING — never new Date('YYYY-MM-DD'), which parses as UTC midnight
// and prints the previous day west of UTC (Templates NV2's trap). Anything else
// echoes verbatim: negotiation-time date FIELDS are free text until Slice-2
// canonicalization, and a truthful echo beats a wrong parse. (The templates'
// own `stamp()` handles full ISO timestamps, which carry an offset and are safe.)
function humanDate(v: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v);
  if (!m) return v;
  const mi = Number(m[2]);
  if (mi < 1 || mi > 12) return v;
  return `${MONTHS[mi - 1]} ${m[3]}, ${m[1]}`;
}

// A field's VALUE, typed by the catalog: money as $X,XXX.XX (never cents), dates
// as %B %d, %Y, everything else truncated. Null/empty renders as an em-dash.
function fieldValue(field_key: unknown, v: unknown): string {
  if (v == null || v === '') return '—';
  const s = String(v);
  const t = catalogEntry(String(field_key ?? ''))?.type;
  if (t === 'money' && /^\d+$/.test(s)) return formatCents(Number(s));
  if (t === 'date') return humanDate(s);
  return trunc(s);
}

// Payment due phrases — the EMAIL-SHORT forms (deliberately briefer than the
// contract's §2c phrases; both share humanDate's output so dates can never disagree).
function payDue(row: any): string {
  if (row?.kind === 'deposit') return 'due on signing';
  if (row?.trigger_type === 'date' && row?.due_date) return `due ${humanDate(String(row.due_date))}`;
  return 'due on request';
}

// ONE target's state, rendered for a verdict outcome line. Never raw cents, never
// a raw key. Sections are described rather than quoted — a clause body does not
// belong inline in an outcome string.
function stateText(kind: string, key: string, snap: any): string {
  if (!snap) return '—';
  switch (kind) {
    case 'field':   return fieldValue(key, snap.value);
    case 'title':   return trunc(snap.title);
    case 'money':   return `Total due ${formatCents(
                             Number(snap.total_cents ?? 0) - Number(snap.discount_cents ?? 0))}`;
    case 'payment': return `${formatCents(Number(snap.amount_cents ?? 0))}, ${payDue(snap)}`;
    default:        return '—';
  }
}

// ————————————————————————————————————————————————————————————————————————————
// THE ROW BUILDER — total across all five target kinds and all three ops.
// Exported for the fold's headless harness; jobs.ts calls composeChangeRows.
// ————————————————————————————————————————————————————————————————————————————
export function itemRow(it: any): ChangeRow {
  const key = String(it.target_key ?? '');
  const name = itemLabel(it, catalogEntry(key));     // the ONE label home (editor.ts)
  const before = it.before ?? null;
  const after = it.after ?? null;
  const note = typeof it.note === 'string' && it.note.trim() ? it.note.trim() : undefined;
  const withNote = (r: ChangeRow): ChangeRow => (note ? { ...r, note } : r);

  switch (it.target_kind) {
    case 'field':
      return withNote({ label: name,
        detail: `${fieldValue(key, before?.value)} → ${fieldValue(key, after?.value)}` });

    case 'title':
      return withNote({ label: 'Project name updated',
        detail: `${trunc(before?.title)} → ${trunc(after?.title)}` });

    case 'money': {
      const ot = Number(before?.total_cents ?? 0);
      const od = Number(before?.discount_cents ?? 0);
      const nt = Number(after?.total_cents ?? ot);
      const nd = Number(after?.discount_cents ?? od);
      const parts: string[] = [];
      if (ot !== nt) parts.push(`Subtotal ${formatCents(ot)} → ${formatCents(nt)}`);
      if (od !== nd) parts.push(`Discount ${formatCents(od)} → ${formatCents(nd)}`);
      // Total due prints UNCONDITIONALLY: it is the number the client assents to and
      // the number {{total_due}} prints, and a money item that reached a package
      // changed something by construction.
      parts.push(`Total due ${formatCents(ot - od)} → ${formatCents(nt - nd)}`);
      return withNote({ label: 'Project pricing updated', detail: parts.join(' · ') });
    }

    case 'section': {
      if (it.op === 'add') return withNote({ label: `New section — ${name}` });
      if (it.op === 'remove') {
        const kids = Array.isArray(before?.children) ? before.children.length : 0;
        return withNote({ label: `Section removed — ${name}`,
          ...(kids > 0 ? { detail: `including ${kids} subsection${kids === 1 ? '' : 's'}` } : {}) });
      }
      const parts: string[] = [];
      if (typeof before?.title === 'string' && before.title !== after?.title)
        parts.push(`renamed from "${trunc(before.title)}"`);
      if (before?.body !== after?.body) parts.push('text updated');
      // `after_key` is P1's position-free order encoding (comparable() strips `position`),
      // so a pure reorder shows up HERE and nowhere else. A builder who checks only
      // parent_key/position renders a reorder with an empty detail.
      if ((before?.parent_key ?? null) !== (after?.parent_key ?? null)
          || (before?.after_key ?? null) !== (after?.after_key ?? null)) parts.push('moved');
      return withNote({ label: `Section edited — ${name}`,
        detail: parts.length ? parts.join(' · ') : 'edited' });
    }

    case 'payment': {
      if (it.op === 'add')
        return withNote({ label: `Payment added — ${name}`,
          detail: `${formatCents(Number(after?.amount_cents ?? 0))}, ${payDue(after)}` });
      if (it.op === 'remove')
        return withNote({ label: `Payment removed — ${name}`,
          detail: formatCents(Number(before?.amount_cents ?? 0)) });
      const parts: string[] = [];
      if (before?.amount_cents !== after?.amount_cents)
        parts.push(`${formatCents(Number(before?.amount_cents ?? 0))} → ` +
                   `${formatCents(Number(after?.amount_cents ?? 0))}`);
      if (payDue(before) !== payDue(after)) parts.push(`${payDue(before)} → ${payDue(after)}`);
      if ((before?.milestone ?? null) !== (after?.milestone ?? null))
        parts.push(`renamed from "${trunc(before?.milestone ?? 'a payment')}"`);
      return withNote({ label: `Payment updated — ${name}`,
        detail: parts.length ? parts.join(' · ') : 'edited' });
    }

    default:
      return withNote({ label: 'A contract change' });
  }
}

// The package's rows, in seq order, one per item. NEVER filtered.
export function composeChangeRows(items: any[]): ChangeRow[] {
  return (items ?? []).map(itemRow);
}

// The reviewer's outcome for ONE item — total across every (verdict, op, kind).
function verdictOutcome(it: any): string {
  const kind = String(it.target_kind ?? '');
  const key = String(it.target_key ?? '');
  if (it.verdict === 'approve') return 'Approved';
  if (it.verdict === 'reject') {
    if (it.op === 'add') return 'Declined — the addition was removed';
    if (it.op === 'remove') return 'Declined — it was put back';
    if (kind === 'section') return 'Declined — the previous wording was restored';
    return `Declined — restored to ${stateText(kind, key, it.before)}`;
  }
  if (kind === 'section') return 'Countered — they rewrote it';
  return `Countered — they propose ${stateText(kind, key, it.proposed)}`;
}

// The review answer's rows: the SAME label/detail the author read when they sent it,
// plus the outcome and the reviewer's REQUIRED note. NEVER filtered.
export function composeVerdictRows(items: any[]): VerdictRow[] {
  return (items ?? []).map((it) => {
    const base = itemRow(it);
    return {
      label: base.label,
      ...(base.detail ? { detail: base.detail } : {}),
      verdict: (it.verdict ?? 'approve') as VerdictRow['verdict'],
      outcome: verdictOutcome(it),
      note: String(it.verdict_note ?? '')
    };
  });
}

// ————————————————————————————————————————————————————————————————————————————
// THE SENDERS. One per package movement, called inline by api/jobs.ts. Each does
// its own client read (the handler already holds the job), resolves the To by
// party, and returns the transport result. NONE of them throws.
// ————————————————————————————————————————————————————————————————————————————

// Admin-facing mail goes to ADMIN_NOTIFY_EMAIL (sean@august.style, NEVER the
// contract subdomain — a subdomain To would self-loop through our own inbound
// Email Worker). `client` is always the job's client row, whoever the recipient is.
async function addressFor(party: Party, clientId: string):
    Promise<{ to: string; name: string; client: any } | null> {
  const { data, error } = await serviceClient().from('clients')
    .select('id, name, email').eq('id', clientId).single();
  if (error || !data) return null;
  return party === 'admin'
    ? { to: ADMIN_NOTIFY_EMAIL, name: ADMIN_NAME, client: data }
    : { to: data.email, name: data.name, client: data };
}

export async function notifyChangesSubmitted(
  job: any, set: any, items: any[], reopened: boolean, baseUrl: string
): Promise<{ sent: boolean }> {
  const author = set.author as Party;
  const reviewer = other(author);
  const who = await addressFor(reviewer, job.client_id);
  if (!who) { console.error('notify: client row missing for job', job.id); return { sent: false }; }
  const msg = changesSubmittedEmail({
    audience: reviewer,
    recipient_name: who.name,
    author_name: author === 'admin' ? ADMIN_NAME : who.client.name,
    job_title: job.title,
    set_name: set.name,
    set_description: set.description,
    submitted_at: set.submitted_at,
    changes: composeChangeRows(items),
    reopened,
    portal_url: `${baseUrl}/`     // SETTLED: the app root — it routes an authenticated
  });                             // viewer to their console or portal; per-job deep
                                  // links are a later enhancement and no copy promises one.
  const r = await sendEmail({ to: who.to, subject: msg.subject, html: msg.html, text: msg.text,
    template_key: 'changes_submitted', job_id: job.id, client_id: job.client_id });
  return { sent: r.sent };
}

export async function notifyChangeSetReviewed(
  job: any, set: any, items: any[], next: 'edit' | 'approve', baseUrl: string
): Promise<{ sent: boolean }> {
  const author = set.author as Party;          // the RECIPIENT — the package's author
  const reviewer = other(author);
  const who = await addressFor(author, job.client_id);
  if (!who) { console.error('notify: client row missing for job', job.id); return { sent: false }; }
  const tally = { approve: 0, reject: 0, propose: 0 };
  for (const it of items ?? []) {
    if (it.verdict === 'approve' || it.verdict === 'reject' || it.verdict === 'propose') {
      tally[it.verdict as keyof typeof tally]++;
    }
  }
  const msg = changeSetReviewedEmail({
    audience: author,
    recipient_name: who.name,
    reviewer_name: reviewer === 'admin' ? ADMIN_NAME : who.client.name,
    job_title: job.title,
    set_name: set.name,
    reviewed_at: set.reviewed_at,
    tally,
    message: set.review_message ?? '',
    next,
    verdicts: composeVerdictRows(items),
    portal_url: `${baseUrl}/`
  });
  const r = await sendEmail({ to: who.to, subject: msg.subject, html: msg.html, text: msg.text,
    template_key: 'change_set_reviewed', job_id: job.id, client_id: job.client_id });
  return { sent: r.sent };
}

export async function notifyChangeRemind(
  job: any, set: any, itemCount: number, baseUrl: string
): Promise<{ sent: boolean }> {
  const author = set.author as Party;
  const reviewer = other(author);
  const who = await addressFor(reviewer, job.client_id);
  if (!who) { console.error('notify: client row missing for job', job.id); return { sent: false }; }
  const msg = changeRemindEmail({
    audience: reviewer,
    recipient_name: who.name,
    author_name: author === 'admin' ? ADMIN_NAME : who.client.name,
    job_title: job.title,
    set_name: set.name,
    set_description: set.description,
    item_count: itemCount,
    submitted_at: set.submitted_at,
    portal_url: `${baseUrl}/`
  });
  const r = await sendEmail({ to: who.to, subject: msg.subject, html: msg.html, text: msg.text,
    template_key: 'change_remind', job_id: job.id, client_id: job.client_id });
  return { sent: r.sent };
}

export async function notifyPartyDone(
  job: any, doneBy: Party, baseUrl: string
): Promise<{ sent: boolean }> {
  const recipient = other(doneBy);
  const who = await addressFor(recipient, job.client_id);
  if (!who) { console.error('notify: client row missing for job', job.id); return { sent: false }; }
  const msg = partyDoneEmail({
    audience: recipient,
    recipient_name: who.name,
    counterparty_name: doneBy === 'admin' ? ADMIN_NAME : who.client.name,
    job_title: job.title,
    portal_url: `${baseUrl}/`
  });
  const r = await sendEmail({ to: who.to, subject: msg.subject, html: msg.html, text: msg.text,
    template_key: 'party_done', job_id: job.id, client_id: job.client_id });
  return { sent: r.sent };
}
```

**The `end-session` action (add to `api/auth.ts` — dispatch case + function; Phase 1.1 owns the file, this block is its flagged addition):**
```ts
// Replace Phase 1.1's reserved end-session stub (its dispatcher already carries the
// branch) with the real dispatch:
//   if (action === 'end-session') return endSession(req, res);

// The session-close beacon. Fired by the frontend on explicit logout AND by the
// inactivity timer's auto-logout, BEFORE signOut() (the call needs the JWT). Either
// role — which is why it composes requireUser + the flag gate inline (neither role
// helper fits a both-roles action).
//
// IT SENDS NO EMAIL, AND IT NEVER WILL. Nothing is transmitted until FINALIZE, so a
// session ending has nothing to send by construction: a party who edits for an hour
// and logs out should generate ZERO emails, because they sent nothing. Re-attaching
// a send here would resurrect exactly the inference stack the hard submission gate
// deleted (design pass v8.4.3).
//
// Its ONE job is to release any editor lease this party holds, so the other party is
// not locked out for the remainder of a 15-minute lease after a deliberate exit. That
// is an OPTIMISATION, never a dependency: the lease expires on its own in
// EDITOR_LEASE_MINUTES whether or not this beacon ever arrives, which is the whole
// reason the lease replaced the old sendBeacon + inactivity + nightly-cron stack.
// Delete this action entirely and nothing breaks — it is fifteen minutes slower.
//
// The staged change set is deliberately LEFT ALONE — "changes are not sent, but also
// not lost" (uxui_CONTRACT_EDITING.md § Easy Return Memory).
async function endSession(req: any, res: any) {
  const user = await requireUser(req);
  if (!user) return res.status(401).json({ error: 'unauthorized' });
  if (user.setupRequired) {
    // The standing gate (everything except me/complete-setup). Harmless here: a
    // setup-incomplete client cannot hold an editor lease.
    return res.status(403).json({ error: 'setup_required' });
  }
  const sb = serviceClient();
  let clientId: string | undefined;
  if (user.role === 'client') {
    const { data: client } = await sb.from('clients')
      .select('id').eq('auth_user_id', user.userId).single();
    if (!client) return res.status(401).json({ error: 'unauthorized' });
    clientId = client.id;
  }
  // Two explicit branches rather than one clever filter (P1's own instruction: the
  // BEHAVIOUR is what is pinned). An ADMIN beacon releases every lease the admin holds
  // across all jobs; a CLIENT beacon releases only leases on that client's own jobs.
  let q = sb.from('jobs')
    .update({ edit_lock_by: null, edit_lock_acquired_at: null, edit_lock_expires_at: null })
    .eq('edit_lock_by', user.role)
    .in('status', ['draft', 'negotiating', 'agreed']);
  if (user.role === 'client') q = q.eq('client_id', clientId as string);
  const { data, error } = await q.select('id');
  // A failed release must never fail a logout — the lease expires on its own.
  if (error) console.error('end-session: lease release failed', error);
  // Multiple beacons are harmless: releasing an already-released lease updates zero
  // rows. (The retired reason — "the server dedupes" — was the digest stamp, and it
  // is gone; this is the new reason, and §1.5.5's CD pins carry it.)
  return res.status(200).json({ ok: true, leases_released: data?.length ?? 0 });
}
// (adds nothing to auth.ts's imports beyond `serviceClient`, which it already has —
//  the `runDigestSweep` and `requestBaseUrl` imports the retired design needed are GONE)
```

**The inactivity path — ⚠ FLAGGED PACKET NOTE (orchestrator carries this into `packet/brief.md` §9 / the CD channel; CD designs the timeout UX, CC wires the call in Phase 1.5):**
> Both surfaces need an inactivity auto-logout (starter default 30 minutes — a UX-tunable value, but it must stay **longer than `EDITOR_LEASE_MINUTES` (15)**, so the editor lease always dies first and the two timers can never disagree about whether a session is alive). On BOTH explicit logout and timer expiry the frontend fires the beacon **before** clearing auth, as `fetch('/api/auth?_action=end-session', { method: 'POST', keepalive: true, headers: { Authorization: 'Bearer <access_token>' } })` — `keepalive: true` survives the page unload; `navigator.sendBeacon` is NOT usable (it cannot carry the Authorization header). Then `supabase.auth.signOut()` + redirect to login. CD owns the treatment (warning before logout? silent?); the call contract above is pinned. **The beacon sends no email — it releases the editor lease and returns `{ ok, leases_released }`.** The editor's own 4-minute `keep-editor` heartbeat is a SEPARATE timer in a separate module (§1.5.5).

**`api/health.ts` REWRITTEN (complete file):**
```ts
import { serviceClient } from './_lib/supa.js';
import { runOnboardingSweep } from './_lib/onboarding.js';
import { requestBaseUrl } from './_lib/email.js';

export default async function handler(req: any, res: any) {
  const auth = req.headers['authorization'];
  if (!process.env.CRON_SECRET || auth !== `Bearer ${process.env.CRON_SECRET}`) {
    return res.status(401).json({ error: 'unauthorized' });   // canonical envelope (machine-called,
                                                              // but the error table is uniform)
  }
  const { error } = await serviceClient().from('events').select('id').limit(1);
  // THE SESSION-DIGEST SWEEP IS GONE (design pass v8.4.3). Nothing is transmitted
  // until FINALIZE, so there is no wall-clock window to sweep and no watermark to
  // advance — every negotiation email fires inline in the action that caused it.
  // Do not re-add a notification sweep here: a cron cannot know anything the FINALIZE
  // button does not know better, and the columns it would need no longer exist.
  //
  // What REMAINS on this cron is the client-onboarding cadence, and the line between
  // them is exactly "did a human declare intent?" — a party stopping editing has a
  // button; a setup link approaching its 12-day expiry does not. Nobody clicks "my
  // link is about to expire"; the client's whole problem is that they have done
  // nothing, so only a clock can notice. It triggers on setup_completed_at IS NULL —
  // a fact we own — NEVER on email opens, which fail in both directions.
  let onboarding = { reminded: 0, expired_notified: 0, errors: 0 };
  try { onboarding = await runOnboardingSweep(requestBaseUrl(req)); } catch (e) {
    console.error('onboarding sweep failed', e); onboarding.errors = 1;
  }
  // Slice 3 adds here (same daily invocation): fire due date-trigger payment_requests → requested, + reminder dispatch.
  return res.status(error ? 500 : 200).json({ ok: !error, error: error?.message, onboarding });
}
```
✅ **Cron-reality — SETTLED (E9, Sean 2026-07-28; amended by design pass v8.4.3).** E9's **no-email-without-a-real-change invariant STANDS** and now reads *no package moved → no email*. Its beacon/cron transport clause is **SUPERSEDED for negotiation email**, which no longer waits on anything: every send is inline, so the whole notification layer is fully exercised on the dev preview by driving the actions themselves. What still rides the cron is the **client-onboarding cadence** (§1.4.e.2), and its posture is unchanged: Vercel crons fire on PRODUCTION only (landmine 8) and production is the frozen `main` keep-alive deploy, so through Slices 1–3 the sweep runs nowhere automatically **by design**; the endpoint is **directly testable during dev** (drive `/api/health` by hand against the preview with the `CRON_SECRET` bearer — the gate is just the header), and at Slice-4 go-live it rides the **EXISTING daily keep-alive cron** — no new infra, no new cron entry, no `main` touch during dev.
````

---

### P2-R28 — IMPLEMENT Phase 1.4 Verification: W4 and W5 are REPLACED

Both probes test the retired mechanism directly: **W4** asserts "zero digests before the beacon, exactly one after, zero on an idle re-beacon, a second session → a second digest," and **W5** asserts the cron path for a beaconless death. Neither subject exists. They are replaced by two probes that assert the *hard gate* and the *review/remind* half.

**Anchor for the START of the replaced region** (line 7517, unique opener): `**W4 — digest single-send + the never-one-per-edit negative.**`

**Anchor for the END** (line 7582, the whole parenthetical line, unique opener): `(\`date -u -v-40M\` is the macOS form — this runs on Sean's machine like every other verification;` — replace **through the end of that parenthetical**, immediately before the blank line and `**W6 — rewrite retirement (+ the one E8 survivor).**` (line 7584).

Replace the whole region with:

````markdown
**W4′ — THE HARD SUBMISSION GATE, proved by the inbox.** Staging must send NOTHING; FINALIZE must send exactly ONE; a second package must send a second. Uses a fresh disposable client+job (the V1/V2 idiom, client email `sean+s1p14@august.style` — a real deliverable inbox via apex forwarding, so the inbox proof is real).
```bash
SUPABASE_URL=$(grep -m1 '^PREVIEW_SUPABASE_URL=' .env.reference | cut -d= -f2-); \
SK=$(grep -m1 '^PREVIEW_SUPABASE_SECRET_KEY=' .env.reference | cut -d= -f2-); \
JWT=$(grep -m1 '^VERIFY_JWT=' .gate-scratch 2>/dev/null | cut -d= -f2-); \
JOB=$(grep -m1 '^VERIFY_JOB14=' .gate-scratch 2>/dev/null | cut -d= -f2-); \
B="https://dev.contract.august.style"; H="Content-Type: application/json"; A="Authorization: Bearer $JWT"; \
[ -n "$JWT" ] && [ -n "$JOB" ] || { echo "W4' FAIL: run the V1/V2 setup first"; exit 1; }; \
curl -s -X POST "$B/api/jobs?_action=open-editor" -H "$A" -H "$H" -d "{\"job_id\":\"$JOB\"}" -o /dev/null; \
curl -s -X POST "$B/api/jobs?_action=describe-change-set" -H "$A" -H "$H" \
  -d "{\"job_id\":\"$JOB\",\"name\":\"Tightening the terms\",\"description\":\"Net 10 instead of 7, and a firmer late fee.\"}" -o /dev/null; \
for i in 1 2 3; do curl -s -X POST "$B/api/jobs?_action=update-fields" -H "$A" -H "$H" \
  -d "{\"job_id\":\"$JOB\",\"fields\":[{\"field_key\":\"project_scope\",\"value\":\"edit $i\"}]}" -o /dev/null; done; \
C0=$(curl -s "$SUPABASE_URL/rest/v1/email_log?job_id=eq.$JOB&template_key=eq.changes_submitted&select=id" \
  -H "apikey: $SK" -H "Authorization: Bearer $SK" | jq 'length'); \
[ "$C0" = "0" ] || { echo "W4' FAIL — an email fired for an UNSENT edit ($C0)"; exit 1; }; \
echo "— three staged edits, ZERO emails. Now FINALIZE:"; \
curl -s -X POST "$B/api/jobs?_action=finalize-changes" -H "$A" -H "$H" -d "{\"job_id\":\"$JOB\"}" \
  | jq -e '.ok==true and .notified==true and .item_count==1' >/dev/null \
  || { echo "W4' FAIL — finalize did not report a real send (notified must be the TRANSPORT result)"; exit 1; }; \
C1=$(curl -s "$SUPABASE_URL/rest/v1/email_log?job_id=eq.$JOB&template_key=eq.changes_submitted&select=id,to_addr,status" \
  -H "apikey: $SK" -H "Authorization: Bearer $SK"); \
[ "$(printf '%s' "$C1" | jq 'length')" = "1" ] \
  || { echo "W4' FAIL — expected exactly ONE package email"; exit 1; }; \
printf '%s' "$C1" | jq -e '.[0].to_addr=="sean+s1p14@august.style"' >/dev/null \
  || { echo "W4' FAIL — the package email went to the wrong party"; exit 1; }; \
curl -s -X POST "$B/api/auth?_action=end-session" -H "$A" \
  | jq -e '.ok==true and has("leases_released") and (has("digests_sent")|not)' >/dev/null \
  || { echo "W4' FAIL — end-session still carries a notification envelope"; exit 1; }; \
C2=$(curl -s "$SUPABASE_URL/rest/v1/email_log?job_id=eq.$JOB&select=id" \
  -H "apikey: $SK" -H "Authorization: Bearer $SK" | jq 'length'); \
echo "W4' PASS (total emails on this job after the beacon: $C2 — the beacon added NONE)"
```
**THE POINT, and what a failure means.** Three staged edits produced ZERO email — under the retired mechanism a tab close at that moment mailed a digest of unsent edits describing a contract the other party could not see. `item_count==1` proves the coalescing happened in the DATABASE (three edits to one field = one item = one row), not in a composer. A non-zero `C0` means a staging action is sending — **STOP**. A `digests_sent` key on the beacon means the retired envelope survived — **STOP**. Also eyeball the inbox: ONE email, its subject leading with *"Tightening the terms"*, and the package NAME + DESCRIPTION rendered ABOVE the changes.

**W5′ — the review answer, the remind throttle, and the bare done-declaration.** Runs on the same job, as the client.
```bash
SUPABASE_URL=$(grep -m1 '^PREVIEW_SUPABASE_URL=' .env.reference | cut -d= -f2-); \
SK=$(grep -m1 '^PREVIEW_SUPABASE_SECRET_KEY=' .env.reference | cut -d= -f2-); \
AJWT=$(grep -m1 '^VERIFY_JWT=' .gate-scratch 2>/dev/null | cut -d= -f2-); \
CJWT=$(grep -m1 '^VERIFY_CJWT=' .gate-scratch 2>/dev/null | cut -d= -f2-); \
JOB=$(grep -m1 '^VERIFY_JOB14=' .gate-scratch 2>/dev/null | cut -d= -f2-); \
B="https://dev.contract.august.style"; H="Content-Type: application/json"; \
[ -n "$AJWT" ] && [ -n "$CJWT" ] && [ -n "$JOB" ] || { echo "W5' FAIL: missing actors"; exit 1; }; \
echo "— REMIND twice (EXPECT one send, then a throttle):"; \
curl -s -X POST "$B/api/jobs?_action=remind" -H "Authorization: Bearer $AJWT" -H "$H" \
  -d "{\"job_id\":\"$JOB\"}" | jq -e '.ok==true and .sent==true' >/dev/null \
  || { echo "W5' FAIL — remind did not send"; exit 1; }; \
curl -s -X POST "$B/api/jobs?_action=remind" -H "Authorization: Bearer $AJWT" -H "$H" \
  -d "{\"job_id\":\"$JOB\"}" | jq -e '.error=="remind_throttled"' >/dev/null \
  || { echo "W5' FAIL — the 24h throttle did not bite"; exit 1; }; \
[ "$(curl -s "$SUPABASE_URL/rest/v1/email_log?job_id=eq.$JOB&template_key=eq.change_remind&select=id" \
  -H "apikey: $SK" -H "Authorization: Bearer $SK" | jq 'length')" = "1" ] \
  || { echo "W5' FAIL — expected exactly ONE change_remind"; exit 1; }; \
SET=$(curl -s -X POST "$B/api/jobs?_action=get-change-set" -H "Authorization: Bearer $CJWT" -H "$H" \
  -d "{\"job_id\":\"$JOB\",\"change_set_id\":\"$(curl -s "$SUPABASE_URL/rest/v1/change_sets?job_id=eq.$JOB&state=eq.submitted&select=id" -H "apikey: $SK" -H "Authorization: Bearer $SK" | jq -r '.[0].id')\"}"); \
SID=$(echo "$SET" | jq -r '.change_set.id'); IID=$(echo "$SET" | jq -r '.items[0].id'); \
curl -s -X POST "$B/api/jobs?_action=record-verdict" -H "Authorization: Bearer $CJWT" -H "$H" \
  -d "{\"job_id\":\"$JOB\",\"change_set_id\":\"$SID\",\"item_id\":$IID,\"verdict\":\"reject\",\"note\":\"The old scope wording was clearer.\"}" -o /dev/null; \
curl -s -X POST "$B/api/jobs?_action=close-review" -H "Authorization: Bearer $CJWT" -H "$H" \
  -d "{\"job_id\":\"$JOB\",\"change_set_id\":\"$SID\",\"message\":\"Let's keep the original wording for now.\",\"next\":\"approve\"}" \
  | jq -e '.ok==true' >/dev/null || { echo "W5' FAIL — close-review"; exit 1; }; \
RV=$(curl -s "$SUPABASE_URL/rest/v1/email_log?job_id=eq.$JOB&template_key=eq.change_set_reviewed&select=id,to_addr" \
  -H "apikey: $SK" -H "Authorization: Bearer $SK"); \
printf '%s' "$RV" | jq -e 'length==1 and .[0].to_addr=="sean@august.style"' >/dev/null \
  || { echo "W5' FAIL — the review answer did not reach the package's AUTHOR"; exit 1; }; \
PD=$(curl -s "$SUPABASE_URL/rest/v1/email_log?job_id=eq.$JOB&template_key=eq.party_done&select=id" \
  -H "apikey: $SK" -H "Authorization: Bearer $SK" | jq 'length'); \
[ "$PD" = "0" ] || { echo "W5' FAIL — party_done double-fired alongside a close-review that carries the same notice ($PD)"; exit 1; }; \
curl -s -X POST "$B/api/jobs?_action=agree" -H "Authorization: Bearer $CJWT" -H "$H" \
  -d "{\"job_id\":\"$JOB\"}" -o /dev/null; \
PD2=$(curl -s "$SUPABASE_URL/rest/v1/email_log?job_id=eq.$JOB&template_key=eq.party_done&select=id" \
  -H "apikey: $SK" -H "Authorization: Bearer $SK" | jq 'length'); \
[ "$PD2" = "0" ] || { echo "W5' FAIL — a RE-declaration by a party already standing sent an email ($PD2)"; exit 1; }; \
echo "W5' PASS (one remind, one throttle, one review answer to the author, zero party_done)"
```
**THE POINT.** The review answer goes to the package's AUTHOR (not the reviewer), the 24-hour throttle is real, and `party_done`'s three guards hold — it does not fire beside a `close-review` that already carries the done notice, and it does not fire for a party re-declaring something they already stood on. Also eyeball the admin inbox: the review email leads with the client's **closing message**, then the declined item with its **required note**, then *"…is done making edits."*

**W5″ — the cron carries the onboarding cadence and NOTHING else.**
```bash
CRON=$(grep -m1 '^PREVIEW_CRON_SECRET=' .env.reference | cut -d= -f2-); \
curl -s 'https://dev.contract.august.style/api/health' -H "Authorization: Bearer $CRON" \
  | jq -e '.ok==true and has("onboarding") and (has("digests")|not)' \
  && echo "W5\" PASS (no digest block on the cron response)" \
  || { echo "W5\" FAIL — the retired digest sweep is still wired into health.ts"; exit 1; }
```
````

---

### P2-R29 — IMPLEMENT Phase 1.1: the `end-session` stub and its import note

**(a) Anchor** (line 2428, the whole line, unique): `// Phase 1.4 adds: import { runDigestSweep } from './_lib/digest.js';   (the end-session beacon, §1.4.e)`

**DELETE that line.** `end-session` imports nothing new — it uses `serviceClient`, which `auth.ts` already has (design pass v8.4.3: the action releases a lease and sends nothing).

**(b) Anchor** (lines 2589–2590, two consecutive lines, unique opener): `    // ---- Phase 1.4.e REPLACES this stub IN PLACE with \`return endSession(req, res);\``

Replace both lines with:

```ts
    // ---- Phase 1.4.e REPLACES this stub IN PLACE with `return endSession(req, res);`
    // (the session-close beacon; either role — requireUser + the setup gate inline. It
    //  releases the caller's editor lease and sends NO email — design pass v8.4.3.)
```

---

### P2-R30 — IMPLEMENT §1.5.5: the beacon's one job *[shared with P1's R22 — apply P1's insertion first]*

**P1's R22 inserts a new paragraph immediately BEFORE the `Behavior pins CD's shell must carry:` sentence, introducing `assets/js/editor-session.js` and the 4-minute editor heartbeat. That paragraph is P1's and is untouched here. The four edits below land on the surrounding text.**

**(a) Anchor** (line 7843, unique opener): `Per the skeleton's session-digest pin: a party's editing session closes on explicit exit OR frontend inactivity (auto-logout + the same beacon); the daily cron sweeps beaconless deaths. The FRONTEND half is a Phase-1.5 integration requirement on CD's shell`

Replace from that substring through `The FRONTEND half is a Phase-1.5 integration requirement on CD's shell` with:

```markdown
Per the skeleton's notification-mechanism pin: the AUTH session closes on explicit exit OR frontend inactivity (auto-logout + the same beacon). **The beacon no longer sends anything** (design pass v8.4.3) — nothing is transmitted until FINALIZE, so a session ending has nothing to send; its one job is to release the caller's editor lease promptly, which the lease's own 15-minute expiry guarantees anyway. The FRONTEND half is a Phase-1.5 integration requirement on CD's shell
```

**(b) Anchor** (lines 7846–7848, three consecutive lines, unique opener): `// session.js — inactivity auto-logout + the end-session beacon (session-digest mechanism,`

Replace those three comment lines with:

```js
// session.js — inactivity auto-logout + the end-session beacon (IMPLEMENT § Slice 1
// skeleton). The beacon tells the server "my session closed; release any editor lease
// I hold" — it sends NO email (design pass v8.4.3: nothing is transmitted until
// FINALIZE, so a session ending has nothing to send). Phase 1.4 owns the server side.
```

**(c) Anchor** (line 7851, the whole line, unique): `const INACTIVITY_MS = 30 * 60 * 1000;   // 30 min [decide-and-flag: reversible; surfaced below]`

Replace with:

```js
const INACTIVITY_MS = 30 * 60 * 1000;   // 30 min [decide-and-flag: reversible]. MUST stay
                                        // LONGER than EDITOR_LEASE_MINUTES (15) so the
                                        // editor lease always dies first and the two timers
                                        // can never disagree about whether a session is
                                        // alive. (It used to be pinned against the digest's
                                        // SESSION_IDLE_MINUTES, which no longer exists.)
```

**(d) Anchor** (line 7894, unique substring): `(d) multiple beacons are harmless — the server side (Phase 1.4) dedupes; the client-side \`sent\` flag is politeness. §A step 9 drives the beacon path by curl; §C drives the inactivity path in a real browser (with the interval shortened for the test — see Decisions surfaced: a testable threshold knob belongs in Phase 1.4's spec).`

Replace with:

```markdown
(d) multiple beacons are harmless because releasing an already-released lease updates zero rows — the retired reason ("the server dedupes") was the digest stamp and is gone; the client-side `sent` flag is politeness. §A drives the beacon path by curl (asserting `{ ok, leases_released }` and **no** `digests_sent`); §C drives the inactivity path in a real browser with the interval shortened for the test.
```

**(e) Anchor** (line 7896, unique substring): `the beacon fires on sign-out (one \`end-session\` POST in the log, one digest row in \`email_log\`).`

Replace with:

```markdown
the beacon fires on sign-out (one `end-session` POST in the log, returning `{ ok, leases_released }`, and **zero** new `email_log` rows — the beacon sends nothing).
```

---

### P2-R31 — IMPLEMENT § Execution-time verifies *[shared with P1's R23 — different probe rows]*

**P1's R23 retires NV-5, restates probe 1, appends probes 27–30 and tells the orchestrator to recompute the roster count last. This block retires two more and appends three; the count is likewise the orchestrator's, recomputed once, after all three peers land.**

**(a) RETIRE the two probes whose subjects no longer exist.** Search the roster for the entries about the digest sweep's `.in('type', [...DIGEST_EVENTS])` PostgREST array filter and about `new Date(newest).getTime()` versus PostgREST's `+00:00` timestamps in the cron age gate, and replace each with a one-line retirement in place:

```markdown
**RETIRED (design pass v8.4.3)** — the digest sweep is gone: there is no `DIGEST_EVENTS` array filter and no cron age gate to verify. Every negotiation email is composed from `change_sets` + `change_items` and fired inline by its own action.
```

*(If the roster as folded does not carry these as numbered rows, this half is a no-op — do not invent rows to retire.)*

**(b) APPEND three probes to the DB/PostgREST + transport group:**

```markdown
31. **`change_items.before` / `after` / `proposed` arriving through PostgREST as JS OBJECTS, not strings** — the whole row composer reads `before.title`, `after.amount_cents`, `proposed.value` directly. supabase-js parses `jsonb` to objects, which is the shipped behaviour every existing payload read already depends on; the new thing is only that a NULL column (`before` on an `add`, `after` on a `remove`) must arrive as `null` rather than the string `"null"`. **Checkpoint: W4′'s first `changes_submitted` — assert the email body contains a formatted money string and no `[object Object]`.** Fallback: a `JSON.parse` guard in `itemRow`'s snapshot reads.
32. **An inline `sendEmail` inside a handler that has already run a compound RPC, within the function's time budget** — `finalize-changes` now does `finalize_change_set_tx` (which can apply forty items) + one `change_items` read + one `clients` read + one Resend POST in a single request. Solo-operator packages are small and Resend's median is well under a second, but the composition is new. **Checkpoint: W4′, and the §C browser lap's largest package.** Fallback, in order: move the send behind `res` (fire-and-forget after the response is written), or return `notified: null` and let a later fold add a retry — **never** re-introduce a sweep.
33. **`sendEmail` returning `{ sent:false }` rather than throwing, on a real Resend rejection** — three behaviours hang on it: FINALIZE's honest `notified`, REMIND's throttle rollback, and the standing "a transport failure never fails an action." It is authored not to throw; what must be SEEN is a genuine 4xx from Resend taking that path. **Checkpoint: send `change_remind` once to a deliberately invalid address (a disposable client row), assert `200 { ok:true, sent:false }`, assert the `change_sets.reminded_at` rolled BACK to its prior value, and assert an immediate retry is accepted rather than throttled.**
```

---

### P2-R32 — `packet/data-flow.md` *[shared with P1's R24, P3, and onboarding R29 — each clause named]*

**Ordering:** onboarding R29 replaces the whole `### Client accounts — /api/auth` section and the "Passwordless onboarding" server rule; P1's R24 replaces the entities' `contract_fields`/`contract_sections` lines, the events vocabulary line, the `jobs.get` sample block, the write-action bullets and the "Done making edits" server rule. **This block edits four clauses none of them touches, plus one substring inside a bullet onboarding R29 rewrites (b, applied after it).**

**(a) The events entity's digest sentence.** Anchor (line 27, unique substring): `The **digest-worthy set** adds \`field_reviewed\`, \`section_reviewed\`, and \`agreed\` on top of the content changes — approvals and the done-declaration ride the session digest even though they do not invalidate agreement — and a session with NO digest-worthy action sends no email at all.`

*(This sentence sits at the tail of the bullet **P1's R24(b) replaces from `Type vocabulary: …` onward** — P1's replacement text ends at `…the whole set is reviewed at once and \`change_set_reviewed\` carries the tally.` and therefore already deletes it. **No edit is needed here** — this note exists only so a reader of both blocks does not apply a third one and re-introduce the sentence.)*

**(b) `end-session`.** Anchor (line 88, unique substring): `Closing your editing session is what sends the OTHER party their ONE change-review digest email (\`template_key: "change_review"\`); a session with no content changes sends nothing and returns \`digests_sent: 0\`. \`data.js\` realizes this as \`api.endSession(role)\`.`

Replace with:

```markdown
**It sends no email.** Nothing is transmitted until FINALIZE, so a session ending has nothing to send. Its one job is to release any **editor lease** you hold, so the other party is not locked out for the rest of the lease after you deliberately leave — an optimisation over the lease's own 15-minute expiry, never a dependency. Response `{ ok: true, leases_released }`. `data.js` realizes this as `api.endSession(role)`.
```

*(Also update this bullet's opening envelope `req \`{}\` → \`{ ok: true, digests_sent }\`` to `req \`{}\` → \`{ ok: true, leases_released }\`` in the same edit. **Apply after onboarding R29(a)**, which rewrites the section this bullet lives in.)*

**(c) The `agree` action's email clause.** Anchor (line 99, unique substring): `On the flip to \`agreed\`, BOTH parties are emailed at once — the admin (\`template_key:"contract_agreed"\`, the finalize to-do) and the client (\`template_key:"contract_agreed_client"\`, the agreement-complete confirmation) — whichever party completed the flip.`

Replace with:

```markdown
On the flip to `agreed`, BOTH parties are emailed at once — the admin (`template_key:"contract_agreed"`, the finalize to-do) and the client (`template_key:"contract_agreed_client"`, the agreement-complete confirmation) — whichever party completed the flip. A **non-completing** agree that is genuinely new instead emails the other party `template_key:"party_done"` ("«Name» is done making edits"), because a bare done-declaration has no package email to ride; re-declaring something you already stood on sends nothing.
```

**(d) The digest server rule.** Anchor (line 132, unique substring): `The out-of-app face of the same list is the session digest email — ONE email per editing session per party (\`template_key: "change_review"\`), covering that session's digest-worthy actions:`

*(This sentence sits inside the **"Done making edits + the directed review"** bullet that **P1's R24(g) replaces wholesale**. P1's replacement text says *"The out-of-app face of a package is the notification the other party receives when you FINALIZE; a session that changed nothing sends nothing."* — correct but thin. **Apply P1's R24(g) first, then append the following to its first bullet**, so the seam names the four negotiation emails CD must design around:*

```markdown
**The four negotiation emails, named so nothing on the surface implies one that does not exist:** pressing FINALIZE mails the other party **`changes_submitted`** — the package's NAME and DESCRIPTION first, then every change in the order they were made; closing a review mails the package's author **`change_set_reviewed`** — every verdict with its required note, the required closing message, and whether the reviewer is now editing or done; **REMIND** mails **`change_remind`**, short and row-free, at most once per 24 hours per package (a second press returns `409 remind_throttled { retry_after_seconds }`, and a `200 { sent: false }` means the transport failed and the button may be pressed again immediately); and a first, non-completing "I'm done making edits" mails **`party_done`**. **Nothing else in the negotiation surface sends email** — staging, resuming, discarding, heartbeating and recording a verdict are all silent, because nothing has been transmitted. There is no per-session digest, no daily email, and no in-app notification centre.
```

**(e) The KILL-adjacent rule.** Anchor (line 134, the whole bullet, unique opener): `- **No rigid turn-taking** — either party may edit any either-party field/section at any negotiable time; the review flags + notification emails are the entire coordination mechanism.`

*(P1's R25(a) rewrites the brief's version of this line. The data-flow copy is separate and is this pass's, because its second clause names the retired flags:)*

Replace with:

```markdown
- **No enforced ordering of who edits first, but there IS a turn** — either party may take the editor whenever it is free (a first-come 15-minute lease; no role priority), and after you send a package the other party has the turn until they answer it. The **editor lease + the change set + the four negotiation emails** are the entire coordination mechanism: there are no per-row review flags, no in-app notification centre, no unread badge and no message thread.
```

---

### P2-R33 — `packet/brief.md` *[shared with P1's R25 and onboarding R28 — Surface 8 is this pass's]*

**Ordering: onboarding R28 first (it rewrites §5 item 2, Surfaces 2/7, inserts Surface 9, and its (b)/(d) touch Surface 8 — see the note in P2-R34), then P1's R25, then this.**

⚠ **`packet/brief.md` is MIXED-WRAP** — verified at authoring time: §5's items and Surface 8's bullets are long single lines, but Surface 5's prose paragraphs are HARD-WRAPPED at ~95 columns. Quote line breaks exactly where they exist, and re-check each anchor's shape before editing rather than assuming the file's convention.

**(a) §5 item 8.** Anchor (line 74, the whole item, unique): `8. **Notification email templates** — the four transactional HTML emails (invite, change-review digest, contract-agreed to the admin, agreement-complete to the client). SYSTEM.`

Replace with:

```markdown
8. **Notification email templates** — the **twelve** transactional HTML emails: the invite; the four negotiation emails (package sent · package answered · package reminder · "they're done making edits"); the agreement-complete pair; and the five account emails (setup link, its reminder, setup-complete, password reset, and the admin's onboarding alerts). SYSTEM.
```

**(b) Surface 5's "Done making edits." paragraph.** ⚠ **`packet/brief.md` is HARD-WRAPPED** — quote the line breaks exactly or the match fails. Anchor (lines 216–218, three consecutive lines, unique):

```
finalize"; BOTH parties are emailed (the admin his finalize to-do; the client an
agreement-complete confirmation of what happens next). Any content edit while agreed (fields,
```

Replace those two lines with:

```
finalize"; BOTH parties are emailed (the admin his finalize to-do; the client an
agreement-complete confirmation of what happens next). A party who declares done FIRST does
not sit silent: the other party is emailed "«Name» is done making edits" right then, so nobody
has to log in to discover the negotiation moved. Any content edit while agreed (fields,
```

**(c) Surface 8 — replace in FULL** (lines 340–358: from `### Surface 8 — Notification email templates (SYSTEM)` through the last bullet of its "Data it binds" list, `- Deliberate absence: \`cancel\` sends NO automated email (out-of-band by design).` — the blank line and `## 7. Fixed elements` that follow are NOT part of the replacement) with:

```markdown
### Surface 8 — Notification email templates (SYSTEM)

**What it does.** The transactional HTML emails the platform sends — **twelve kinds**. They share the platform's visual language and **NEVER carry a password or credential**. Four of them are the negotiation layer and they are the ones with real structure: nothing a party types reaches the other party until they press **FINALIZE**, so every negotiation email is about a **package** — a named, described, ordered set of changes — never about a keystroke, a session, or a day.

**What the user experiences.**

The client's first email is the **invite** — a link to log in and review the contract, with no password inside.

During negotiation, **when the other party presses FINALIZE**, you receive one email about that package. It opens the way the review screen opens: the **name they gave it** ("Changing number of payments") and their **two-sentence description** of what they were doing, then the date and time they sent it — and only then the changes themselves, listed in the order they were made. Each change reads in plain English (real field labels and section titles, money as `$1,500.00`, dates as `September 01, 2026` — never an internal name or a raw number) with the author's own note beneath it when they left one. If the package reopened a contract you had both already agreed, a distinguished notice says so. One email per package. **Nothing you have not sent can ever generate an email**, so a half-finished editing session, a closed tab or a dead laptop is silent.

**When someone answers your package**, you get one email carrying what you cannot get anywhere else without logging in: their **message to you** (required, so it is always there), then every change with what they decided — approved, declined (and what came back), or countered with a different value — each with the note they had to write. It closes by telling you what happens next: they're making their own changes now, or they're done making edits.

**If your package is still unanswered**, you can press REMIND, and the other party gets one short nudge — the package name, how long it has been waiting, and a link. At most once a day, ever.

**When someone finishes without changing anything** — they read it, they're happy, they press "I'm done making edits" — the other party is told right away, because that is the moment the contract becomes ready to finalize.

**When both parties are done**, both are emailed at once: the admin a "ready to finalize" to-do, the client an "agreement complete — here's what happens next" confirmation.

Each is plain, robust HTML consistent with the app's look (design for broad email-client rendering — inline-safe, table-tolerant, no reliance on modern CSS that mail clients drop). Every email links to the app itself; **no email promises a per-change deep link.**

**States it must render:**
- **Invite** (`invite`) — a login/review link, no password.
- **Package sent** (`changes_submitted`) — the package box (name + description + sent-at) ABOVE the change list; the change list at one row and at forty; a row with a detail and a row without; a row with the author's note and a row without; the "this reopens an agreed contract" notice variant.
- **Package answered** (`change_set_reviewed`) — the reviewer's closing message; the verdict rows (approved · declined-with-what-came-back · countered-with-a-value), each with its required note; the all-approved variant; and the two what-happens-next variants ("they're editing now" / "they're done making edits", the latter with admin-bound and client-bound next-step copy).
- **Package reminder** (`change_remind`) — short, no change list, the package box and one line.
- **They're done** (`party_done`) — the done notice, admin-bound and client-bound copy.
- **Agreement complete pair** (`contract_agreed` to the admin · `contract_agreed_client` to the client).
- **The five account emails** (`client_setup` · `client_setup_reminder` · `setup_complete` · `password_reset` · `client_setup_alert`).
- **The shared header / footer / visual language** across all twelve.
- **The load-bearing rule, surfaced as a design constraint:** never a password or credential in any email.

**Data it binds:**
- Invite fires from `open-to-client` (`email: { to, template_key: "invite", message_id }`).
- `changes_submitted` fires from **`finalize-changes`**, to the reviewer, carrying the change set's `name`, `description`, `submitted_at` and its `change_items` in `seq` order. Never at `draft` (there is no counterparty), and **never for an edit that has not been finalized**.
- `change_set_reviewed` fires from **`close-review`**, to the package's author, on both terminal choices, carrying every item's `verdict` + `verdict_note`, the required `review_message`, and `next`.
- `change_remind` fires from **`remind`**, to the reviewer, at most once per 24 hours per package.
- `party_done` fires from **`agree`** when the declaration is new and does not complete the flip.
- The `contract_agreed` / `contract_agreed_client` pair fires from the completing flip, whichever party completed it.
- Deliberate absences: `cancel` sends NO automated email (out-of-band by design); there is no session digest, no daily email, no in-app notification centre, no unread badge and no toast stack.
```

---

### P2-R34 — `v8_4_1_ADDENDUM_DESIGN.md` § Surface 8 — FULL replacement ⚠ **SUPERSEDES onboarding R27(d)**

**Onboarding R27(d) instructs "Replace Surface 8's first two bullets to say **nine** templates, listing the five new kinds, and append to its Binds bullet." That instruction is superseded: the total is twelve, not nine, and the negotiation half is rebuilt. Apply THIS block INSTEAD of R27(d). Onboarding R27 (a)/(b)/(c)/(e) are unaffected and still apply.** *(The same substitution applies to onboarding R28(b)'s "four → nine" and R28(d)'s "Surface 8's nine kinds per R27(d)" — P2-R33(a)/(c) replaces both.)*

**Anchor** (line 81, unique): `### 8. Notification email templates — SYSTEM (client-facing + admin-facing recipients)`

Replace that heading **and its four bullets** (through the line ending `Required portal/console behavior CD designs around: the inactivity timeout auto-logs-out and fires the same \`end-session\` beacon as explicit exit.`) with:

```markdown
### 8. Notification email templates — SYSTEM (client-facing + admin-facing recipients)

- **What it does** — The transactional HTML emails the platform sends: **TWELVE kinds**. The **invite** (on `open-to-client`); the **four negotiation emails** — **package sent** (`changes_submitted`, on FINALIZE, to the reviewer), **package answered** (`change_set_reviewed`, on close-review, to the author), **package reminder** (`change_remind`, on REMIND, ≤ once/24h), and **"they're done making edits"** (`party_done`, on a first non-completing agree); the **flip pair** — `contract_agreed` to the admin + `contract_agreed_client` to the client, both the moment both parties are done; and the **five account emails** (`client_setup`, `client_setup_reminder`, `setup_complete`, `password_reset`, `client_setup_alert`). Shared visual language with the platform; NEVER a password or credential.
- **The structural fact that shapes every negotiation email** — **nothing is transmitted until a party presses FINALIZE.** So each of these is about a **package** (a named, described, ordered set of changes), never about a keystroke, a session or a day. There is **no session digest**, no daily email, and no email for work someone has not sent — a half-finished editing session, a closed tab or a dead laptop is completely silent.
- **What the user experiences** — The client's invite is a login/review link, no password inside. When the other party FINALIZES, you get one email that opens the way the review screen opens: **their 3–4-word name for the change session and their two-sentence description**, the date and time they sent it, and only then the changes, in the order they were made — each in plain English (real labels and section titles, `$X,XXX.XX` money, `September 01, 2026` dates — never a raw key or a cent count), with the author's own note beneath it when they left one, and a distinguished notice if the package reopened an already-agreed contract. When someone answers your package you get their **required message to you** first, then each change with what they decided (approved · declined, and what came back · countered, with the value they propose) and the note they had to write, closing with what happens next — they're editing now, or they're done. An unanswered package can be nudged once a day: short, no change list. A party who finishes without changing anything tells the other party right then. And when both are done, the admin gets "ready to finalize" and the client gets "agreement complete — here's what happens next."
- **States it must render** — invite (`invite`) · **package sent** (`changes_submitted`) — the package box ABOVE the list; one row and forty; row-with-detail and row-without; row-with-note and row-without; the reopened-contract notice · **package answered** (`change_set_reviewed`) — the closing message, the three verdict row shapes each with its required note, the all-approved variant, and the two what-happens-next variants (admin-bound and client-bound copy differ on "they're done") · **package reminder** (`change_remind`) — short, row-free · **they're done** (`party_done`) — two audience variants · the flip pair (`contract_agreed`, `contract_agreed_client`) · the five account emails · the shared header/footer/visual language across all twelve · the load-bearing constraint surfaced as a design rule: NEVER a password/credential in any email.
- **Binds** — invite from `open-to-client` (`email:{ to, template_key:"invite", message_id }`); `changes_submitted` from `finalize-changes` (the set's `name` / `description` / `submitted_at` + its `change_items` in `seq` order); `change_set_reviewed` from `close-review` (every `verdict` + `verdict_note`, the required `review_message`, and `next`); `change_remind` from `remind`; `party_done` from a first non-completing `agree`; the flip pair from the completing flip (To `sean@august.style` / To `clients.email`); and the five auth-flow kinds from `create-client`/`resend-setup-link` (`client_setup`), the onboarding sweep (`client_setup_reminder`), `complete-setup` (`setup_complete`), `request-password-reset`/`send-password-reset` (`password_reset`) and the sweep/webhook/burn paths (`client_setup_alert`, To `sean@august.style`). **Every negotiation send is INLINE in its own action** — there is no sweep and no watermark column. Transport rule (not a template concern): every outbound send BCCs `sean@august.style` (suppressed when To equals it). Deliberate absence: `cancel` sends NO automated email. Required portal/console behaviour CD designs around: the inactivity timeout auto-logs-out and fires the `end-session` beacon, which **sends nothing** — it releases the caller's editor lease and returns `{ ok, leases_released }`.
```

---

### P2-R35 — `v8_4_1_ADDENDUM_TESTING.md` *[shared with P1's R27 — different steps]*

This pass does not rewrite the 97k testing addendum; it names exactly what dies and what replaces it, so the orchestrator's edit is mechanical. **P1's R27 already deletes every `review-change` step, every `pending_review_by` assertion, the `409 no_rejectable_change` negatives, the D-5 run-restore step and the `must_review_first` detail assert, and adopts its own V-E block. These are the NOTIFICATION deltas on top of that.**

**DELETE outright** (their subjects no longer exist):
- **Step 9 in full** (`Session-digest notification`) and **step 10-d in full** (`The pure-approval session digests`) — both assert the retired mechanism directly. Step 10-d's fault-2 regression is now covered better by W5′, which asserts that answering a package mails a real per-item email.
- Every assertion reading `template_key=eq.change_review`, every `digests_sent` assertion, and every read of `admin_last_notified_at` / `client_last_notified_at` (the columns are never created — §1.2.0).
- The 12a/12k "*this re-flip re-sends the pair and re-stamps both digest columns*" notes — the re-send half stays true, the re-stamp half names columns that do not exist. Replace each with: *(design pass v8.4.3: this re-flip re-sends the `contract_agreed`/`contract_agreed_client` pair — expected, each flip is news. There are no digest stamps to re-advance.)*

**REWRITE in place** (same intent, new mechanism):
- **11c/11d's fenced block** — the `review-change` approve call is already deleted by P1's R27; the `agree` half stands, and its email asserts gain **`party_done`**: assert exactly ONE `party_done` row after the client's FIRST (non-completing) agree, and exactly ZERO after a second agree by the same party with no content change in between. The `contract_agreed` / `contract_agreed_client` asserts are unchanged; the `jobs?…select=admin_last_notified_at,client_last_notified_at` read is DELETED.
- **The §A narrative's notification spine** becomes: *stage → assert zero emails → FINALIZE → assert exactly one `changes_submitted` to the reviewer → REMIND → assert one `change_remind` then a `409 remind_throttled` → record verdicts → close-review → assert exactly one `change_set_reviewed` to the AUTHOR.*

**ADOPT WHOLESALE**: **W4′, W5′ and W5″** of P2-R28 are the new notification coverage and belong in §A as a contiguous block. Each names the failure it catches, and two are load-bearing beyond their own assertion — **W4′** (three staged edits produce zero email, which IS the hard submission gate) and **W5′**'s `party_done` guards (no double-fire beside a close-review; no fire on a re-declaration).

**ADD to §C's browser lap**: with two browser profiles open, have one party stage several edits and close the tab — confirm the other profile's inbox receives **nothing** and the job shows no pending review; then have the first party return, resume and FINALIZE — confirm exactly one email arrives and that its subject and its first visible block are the package's **name and description**, above the change list.

**Sean's ONE batched inbox checkpoint (end of the run)** — replace the existing paragraph with:

```markdown
**Sean's ONE batched inbox checkpoint (end of the run)**: the invite renders and carries no credential; **staged-but-unsent edits produced NOTHING** (the hard submission gate, proved from the inbox side); each FINALIZE produced exactly one email whose subject and first block are the package's NAME and DESCRIPTION, with the changes beneath in the order they were made and every line HUMAN — real labels and section titles, `$X,XXX.XX` money, `September 01, 2026` dates, no raw `field_key`/`section_key`/`pay_`/`chg_` and no cent value anywhere; the review answer arrived at the package's AUTHOR leading with the reviewer's required message, then every verdict with its required note, closing with what happens next; the REMIND nudge arrived once, short and row-free, and a second press was refused; "«Name» is done making edits" arrived on the bare declaration and did NOT arrive twice; the agreement-complete PAIR arrived — `contract_agreed` To him plus the BCC copy of the client's `contract_agreed_client`; repeat flips re-sent the pair; and every send shows the BCC copy at `sean@august.style` (standing transport rule, once per template kind).
```

---

### P2-R36 — `packet/data.js` *[shared with P1's R30 and P3 — three clauses]*

P1's R30 rewrites the mock's entities and `api.*` surface for the spine. These three clauses are the notification half:

1. **Delete the digest bookkeeping.** Remove `let _lastBeacon = { admin: 0, client: 0 };` and its two-line comment (`// end-session bookkeeping: the highest event id each party's last beacon covered. Lets the mock / answer digests_sent honestly …`). Nothing replaces it.
2. **Rewrite `endSession`** — the mock must stop teaching a mechanism that no longer exists. Replace the whole method and its comment block with:
   ```js
   // auth?_action=end-session — the session-close beacon (either role). Request {} →
   // response { ok, leases_released }. The shell fires it on explicit sign-out AND on the
   // inactivity auto-logout, BEFORE auth is cleared (the call needs the JWT). On the wire:
   // fetch('/api/auth?_action=end-session', { method: 'POST', keepalive: true,
   //   headers: { Authorization: 'Bearer <access_token>' } })
   // — keepalive survives the page unload; navigator.sendBeacon is NOT usable (it cannot
   // carry the Authorization header). IT SENDS NO EMAIL: nothing is transmitted until
   // FINALIZE, so a session ending has nothing to send. Its one job is to release any
   // editor lease you hold — an optimisation over the lease's own 15-minute expiry.
   endSession(callerRole = 'admin') {
     let leases_released = 0;
     for (const j of jobs) {
       if (j.edit_lock_by === callerRole && ['draft', 'negotiating', 'agreed'].includes(j.status)) {
         j.edit_lock_by = null; j.edit_lock_acquired_at = null; j.edit_lock_expires_at = null;
         leases_released++;
       }
     }
     return { ok: true, leases_released };
   },
   ```
3. **`api.finalizeChanges` returns `notified`** (P1's R30 item 4 authors the method; this clause pins the key): `notified: true` when the mock flipped the set to `submitted`, `false` at `draft`. The mock does not simulate a transport failure — CD has no state to render for one — but the key must exist so the real swap is a no-op.

*(The mock deliberately does **not** grow an outbox. Surface 8's emails are static template designs, not a rendered mock state, and inventing an in-app "sent" indicator would be an implied state with no API source — a KILL-list item.)*

---

### P2-R37 — `assets/docs/CONTRACT_PAYMENTS.md` *[shared with P1's R28 and onboarding R34(e)]*

**(a) Email Architecture, "Sends in the flow."** Anchor (line 275, unique substring): `change-review notifications (one digest per editing session, covering content edits, approvals, and done-declarations — never per-edit, nothing on a no-action session), the agreement-complete pair on the flip to \`agreed\` (contract-agreed to the admin + agreement-complete to the client, both digest stamps advanced in the same handler),`

Replace with:

```markdown
the four negotiation emails — **package sent** (on FINALIZE, to the reviewer, carrying the change session's name and description above the changes), **package answered** (on close-review, to the author, carrying every verdict with its required note and the required closing message), **package reminder** (on REMIND, at most once per 24h), and **"they're done making edits"** (on a first non-completing agree) — every one of them fired inline by its own action, never on a schedule and never for work that has not been sent; the agreement-complete pair on the flip to `agreed` (contract-agreed to the admin + agreement-complete to the client),
```

*(Onboarding R34(e) inserts the five account emails **at the head of the same list**; the two edits are independent clauses of one bullet and both apply.)*

**(b) Functionality & Experience Specification — append to the subsection P1's R28(g) adds** (`### The editing spine — how a change actually travels`):

```markdown
**And the notification layer follows the package, not the clock (design pass v8.4.3 notification amendment).** The hard submission gate deleted the premise the session digest was built on — Sean: *"We were thinking before that logout or other random unintentional session end before submitting contract changes should count as finalizing changes to send to the other users, but in writing the UX/UI it is clear that is not how this should work… Instead the process should feel very intentional. Formal by force."* So the three heuristics that used to infer a session end (an exit beacon, an inactivity timeout, a nightly sweep) and the watermark columns that bounded their window are all gone, and email now fires **inline, in the action that moved the package**: FINALIZE mails the reviewer, close-review mails the author, REMIND nudges once a day, and a bare "I'm done making edits" mails the other party because there is no package for it to ride. The invariant Sean pinned as load-bearing UX survives with its wording changed and its force increased — **no package moved → no email** — and it is now a database precondition (`422 empty_change_set`, `409 review_incomplete`, the REMIND throttle) rather than a rule a composer has to remember. The `email_log` keys for the two package emails are deliberately the same strings as their event types (`changes_submitted`, `change_set_reviewed`), so the record of what happened and the record of what was said about it are joined by equal words.
```

**(c) Data Model — the `jobs` bullet.** If it names `admin_last_notified_at` / `client_last_notified_at`, delete both from the list. They are never created (§1.2.0). If it does not name them, this clause is a no-op — do not add a tombstone.

---

### P2-R38 — the headless composer harness, RE-POINTED (not discarded)

The harness at `.gate-scratch-b2/digest/` extracted `composeDigest` verbatim from §1.4.e and drove it against a synthetic 12-EVENT session, asserting correct coalescing, the never-omit net-no-op row, and zero raw-identifier / raw-cent leakage. **It is re-pointed, not thrown away** — its raw-identifier and raw-cent assertions are the load-bearing half and they carry straight over; what changes is its subject (events → change-set ITEMS) and two of its assertions (coalescing moved into the database; the no-op row was replaced by a row-count identity).

**Move `.gate-scratch-b2/digest/` → `.gate-scratch-b2/notify/`** and rebuild it as three files:

**`prelude.ts`** — unchanged in shape; it gains **two** stubs and loses none:
- `catalogEntry` (the same five-row CATALOG: `client_business`, `project_scope`, `work_start`, `late_fee`, `net_payment_days`) and `formatCents` — **carry both over verbatim**.
- `export interface ChangeRow { label: string; detail?: string; note?: string }` — replaces `DigestChange` (`reasoning` → `note`).
- `export interface VerdictRow { label: string; detail?: string; verdict: 'approve'|'reject'|'propose'; outcome: string; note: string }` — NEW.
- **`itemLabel`** — copied verbatim from **P2-R39**, not stubbed. It is the guarantee under test; a stub would prove nothing.

**`composer.ts`** — the PURE half of `notify.ts`, extracted verbatim from **P2-R27**: `ADMIN_NAME` · `Party` · `other` · `trunc` · `MONTHS` · `humanDate` · `fieldValue` · `payDue` · `stateText` · `itemRow` · `composeChangeRows` · `verdictOutcome` · `composeVerdictRows`. **Stop before `addressFor`** — the four senders need `supa.js`/`email.js` and are not headless.

**`drive.ts` — the complete new file:**

```ts
import { composeChangeRows, composeVerdictRows } from './composer.ts';

// A synthetic SUBMITTED package: one change_sets row's worth of change_items, in
// seq order, spanning every target kind and every op — including the three traps
// the retired event-driven fixture could not reach.
const set = {
  id: 'chg_8k2m4p7q1w3e5r',
  job_id: 'job_7q4r9t',
  author: 'admin',
  name: 'Tightening the terms',
  description: 'Net 14 instead of 7, a firmer late fee, and the scope paragraph rewritten.',
  state: 'submitted',
  submitted_at: '2026-07-29T14:11:00Z',
  reviewed_at: '2026-07-29T16:02:00Z',
  review_message: 'Most of this works; the late fee is too steep and I want the old scope wording.'
};

const items = [
  { id: 1,  seq: 1,  target_kind: 'field',   target_key: 'late_fee',        op: 'set',
    before: { value: '15000' }, after: { value: '20000' },
    note: 'Matches our standard terms.' },
  { id: 2,  seq: 2,  target_kind: 'field',   target_key: 'work_start',      op: 'set',
    before: { value: null }, after: { value: '2026-09-01' }, note: null },
  { id: 3,  seq: 3,  target_kind: 'field',   target_key: 'net_payment_days', op: 'set',
    before: { value: '7' }, after: { value: '14' }, note: null },
  { id: 4,  seq: 4,  target_kind: 'title',   target_key: 'title',           op: 'set',
    before: { title: 'Marketing site build' },
    after:  { title: 'Marketing site — phase 1' }, note: null },
  { id: 5,  seq: 5,  target_kind: 'money',   target_key: 'money',           op: 'set',
    before: { total_cents: 500000, discount_cents: 50000 },
    after:  { total_cents: 650000, discount_cents: 50000 }, note: null },
  { id: 6,  seq: 6,  target_kind: 'section', target_key: 'custom_a7k3m2p9', op: 'add',
    before: null,
    after: { section_key: 'custom_a7k3m2p9', title: 'Accessibility Standard',
             body: 'The deliverables will meet WCAG 2.2 AA.', parent_key: null }, note: null },
  { id: 7,  seq: 7,  target_kind: 'section', target_key: 'scope',           op: 'set',
    before: { title: 'Scope of Work',           body: 'old body',
              parent_key: 'services_compensation', after_key: null },
    after:  { title: 'Scope of Work (revised)', body: 'new body',
              parent_key: 'services_compensation', after_key: null }, note: null },
  // THE after_key TRAP: comparable() strips `position`, so a pure reorder shows up
  // ONLY as an after_key difference. A builder who checks parent_key/position alone
  // renders this row with an empty detail.
  { id: 8,  seq: 8,  target_kind: 'section', target_key: 'revisions',       op: 'set',
    before: { title: 'Revisions', body: 'same body', parent_key: null, after_key: 'general' },
    after:  { title: 'Revisions', body: 'same body', parent_key: null, after_key: 'ownership' },
    note: null },
  { id: 9,  seq: 9,  target_kind: 'section', target_key: 'exclusivity',     op: 'remove',
    before: { title: 'Exclusivity', body: 'the old clause', parent_key: null, after_key: 'term',
              children: [{ section_key: 'excl_a' }, { section_key: 'excl_b' }] },
    after: null, note: 'Not relevant to this engagement.' },
  { id: 10, seq: 10, target_kind: 'payment', target_key: 'pay_9x2k1abcdefg', op: 'add',
    before: null,
    after: { amount_cents: 250000, kind: 'scheduled', milestone: 'On first-draft delivery',
             trigger_type: 'date', due_date: '2026-09-01' }, note: null },
  { id: 11, seq: 11, target_kind: 'payment', target_key: 'pay_zzz77vwxy0123', op: 'remove',
    before: { amount_cents: 100000, kind: 'scheduled', milestone: 'On launch',
              trigger_type: 'manual', due_date: null },
    after: null, note: null }
];

// The same items as the reviewer left them — every verdict carries its REQUIRED note.
const reviewed = items.map((it) => {
  if (it.id === 1) return { ...it, verdict: 'reject',  verdict_note: '200 is steep — 150 was fine.', proposed: null };
  if (it.id === 5) return { ...it, verdict: 'propose', verdict_note: 'Splitting the difference.',
                            proposed: { total_cents: 575000, discount_cents: 50000 } };
  if (it.id === 6) return { ...it, verdict: 'reject',  verdict_note: 'Fold it into Deliverables instead.', proposed: null };
  if (it.id === 9) return { ...it, verdict: 'reject',  verdict_note: 'I want to keep exclusivity.', proposed: null };
  return { ...it, verdict: 'approve', verdict_note: 'Fine by me.', proposed: null };
});

const rows = composeChangeRows(items);
const verdicts = composeVerdictRows(reviewed);
console.log(JSON.stringify({ set: { name: set.name }, rows, verdicts }, null, 2));

let fail = 0;
const check = (cond: boolean, msg: string) => { if (!cond) { console.error('FAIL: ' + msg); fail++; } };
const flat = JSON.stringify({ rows, verdicts });

// ── 1. THE IDENTITY that replaced "never drop the no-op row" ──────────────────
check(rows.length === items.length,
      `rows.length must EQUAL items.length (the composer filters nothing): ${rows.length} vs ${items.length}`);
check(verdicts.length === items.length,
      `verdict rows must EQUAL items.length: ${verdicts.length} vs ${items.length}`);
check(rows.every((r) => typeof r.label === 'string' && r.label.length > 0),
      'every row must carry a non-empty label');
// Order is seq order — the SAME order the review walk uses.
check(rows[0].label === 'Late fee, per repeat window', 'row order is not seq order');

// ── 2. Per-kind rendering ─────────────────────────────────────────────────────
check(rows[0].detail === '$150.00 → $200.00', `money-typed field: ${rows[0].detail}`);
check(rows[0].note === 'Matches our standard terms.', 'the author note must ride the row');
check(rows[1].detail === '— → September 01, 2026', `date-typed field: ${rows[1].detail}`);
check(rows[3].label === 'Project name updated', `title row: ${rows[3].label}`);
check(!!rows[4].detail && rows[4].detail.includes('Total due $4,500.00 → $6,000.00'),
      `money row must ALWAYS carry Total due: ${rows[4].detail}`);
check(rows[5].label === 'New section — Accessibility Standard', `section add: ${rows[5].label}`);
check(rows[6].detail === 'renamed from "Scope of Work" · text updated',
      `section set: ${rows[6].detail}`);
check(rows[7].detail === 'moved',
      `THE after_key TRAP: a pure reorder must render 'moved', got: ${rows[7].detail}`);
check(rows[8].label === 'Section removed — Exclusivity' && rows[8].detail === 'including 2 subsections',
      `section remove: ${rows[8].label} / ${rows[8].detail}`);
check(rows[9].label === 'Payment added — On first-draft delivery'
      && rows[9].detail === '$2,500.00, due September 01, 2026', `payment add: ${rows[9].detail}`);
check(rows[10].label === 'Payment removed — On launch' && rows[10].detail === '$1,000.00',
      `payment remove: ${rows[10].detail}`);

// ── 3. Verdict outcomes, total across (verdict, op, kind) ─────────────────────
check(verdicts[0].outcome === 'Declined — restored to $150.00', `reject/set: ${verdicts[0].outcome}`);
check(verdicts[4].outcome === 'Countered — they propose Total due $5,250.00',
      `propose/money must render a FORMATTED value: ${verdicts[4].outcome}`);
check(verdicts[5].outcome === 'Declined — the addition was removed', `reject/add: ${verdicts[5].outcome}`);
check(verdicts[8].outcome === 'Declined — it was put back', `reject/remove: ${verdicts[8].outcome}`);
check(verdicts[2].outcome === 'Approved', `approve: ${verdicts[2].outcome}`);
check(verdicts.every((v) => typeof v.note === 'string' && v.note.length > 0),
      'every verdict carries its REQUIRED note');

// ── 4. THE LOAD-BEARING RENDERING LAWS (carried over from the retired harness) ─
for (const k of ['late_fee', 'net_payment_days', 'work_start', 'field_key', 'section_key',
                 'scope', 'revisions', 'exclusivity', 'custom_a7k3m2p9',
                 'pay_9x2k1abcdefg', 'pay_zzz77vwxy0123', 'chg_', 'target_key'])
  check(!flat.includes(k), `RAW IDENTIFIER LEAKED: ${k}`);
for (const c of ['15000', '20000', '500000', '650000', '50000', '250000', '100000', '575000'])
  check(!flat.includes(c), `RAW CENT VALUE LEAKED: ${c}`);
check(flat.includes('$150.00') && flat.includes('$200.00') && flat.includes('$6,000.00')
      && flat.includes('$2,500.00') && flat.includes('$5,250.00'), 'formatted currency missing');
check(flat.includes('September 01, 2026'), 'date not humanised (the UTC-midnight trap)');

console.log(fail === 0 ? '\n✅ ALL ASSERTS PASS' : `\n❌ ${fail} ASSERT(S) FAILED`);
process.exit(fail === 0 ? 0 : 1);
```

**Run it exactly as before:** `node --experimental-strip-types .gate-scratch-b2/notify/drive.ts`.

**What each retired assertion became, stated so the re-point is auditable:** *"7 coalesced rows"* → **`rows.length === items.length`** (coalescing moved into `stage_change_tx`; the composer must never reduce a count). *"the net no-op row must render, never be dropped"* → **the same identity** (a net no-op cannot reach a package — `finalize_change_set_tx` drops it and `422 empty_change_set` fires). *"title must coalesce first-old → last-new"* → the `title` item's `before`/`after`, which the database already coalesced. *"the restore row"* → **RETIRED with `section_restored`** (void per P1's R0; un-deleting is now `unstage-change` or a reviewer's reject). The raw-identifier and raw-cent sweeps, and the currency/date-format checks, carry over unchanged and gain five new identifiers and two new cent values.

---

### P2-R39 — `api/_lib/editor.ts`: `itemLabel`'s authored body ⚠ **ADDITIVE to P1's R11 — see structural finding (1)**

P1 declared this helper, named its four consumers and specified its behaviour, and did not write it. **This block writes it to P1's specification and changes nothing about it.** The rest of `editor.ts` — `EDITOR_LEASE_MINUTES`, `EDITOR_HEARTBEAT_MINUTES`, `REMIND_THROTTLE_HOURS`, `CHANGE_SET_NAME_MAX`, `CHANGE_SET_DESC_MAX`, `VERDICT_NOTE_MAX`, `TARGET_KINDS`, `comparableKeys` — is P1's and is **still owed**.

Append to `api/_lib/editor.ts`:

```ts
// ————————————————————————————————————————————————————————————————————————————
// itemLabel — the HUMAN NAME of one change target, and the ONE home for that
// mapping. The review list, the console signals, the stale-drop prompt and the
// notification layer all read it from HERE, which is what makes "a raw key can
// never print" (GOALS #3) a single-site guarantee instead of four copies of a
// switch statement.
//
// It returns the BARE name and consumers decorate: an email row builds
// `Section removed — ${name}`, a stale-drop prompt builds a comma list, the
// review list renders it alone. Returning a pre-decorated form (`the "X" section`)
// would produce `New section — the "X" section` in one caller and force the other
// three to strip it.
//
// `entry` is the catalog row for a FIELD target (contract-fields.ts's
// catalogEntry(key)); it is ignored for every other kind and may be omitted.
// The snapshot is read from `after` first, then `before` — an `add` has no
// `before` and a `remove` has no `after`, and a `set` carries both.
// Every fallback is generic English. NEVER a key, on any input.
// ————————————————————————————————————————————————————————————————————————————
export function itemLabel(
  item: { target_kind?: string; target_key?: string; before?: any; after?: any },
  entry?: { label?: string } | null
): string {
  const cut = (v: unknown, n = 60) => {
    const s = v == null ? '' : String(v);
    return s.length > n ? s.slice(0, n - 1) + '…' : s;
  };
  const snap = item?.after ?? item?.before ?? null;
  switch (item?.target_kind) {
    case 'field':
      return entry?.label ?? 'a contract field';
    case 'section': {
      const t = snap?.title;
      return typeof t === 'string' && t.trim() ? cut(t.trim()) : 'an untitled section';
    }
    case 'money':
      return 'Project pricing';
    case 'title':
      return 'Project name';
    case 'payment': {
      const m = snap?.milestone;
      if (typeof m === 'string' && m.trim()) return cut(m.trim());
      if (snap?.kind === 'deposit') return 'Booking payment';
      // NOTE the deliberate absence of a `Payment <position>` fallback: `position` is
      // assigned at APPLY, so a staged payment create has none — inventing one would
      // print a number that does not exist yet.
      return 'a payment';
    }
    default:
      return 'a contract change';
  }
}
```

**The generic section case is unreachable from an email** — an `add`'s `after` always carries a title (`add-section` requires a non-empty one), a `set`'s `after` is merged over `before` by `stage_change_tx`, and a `remove`'s `before` is the full snapshot. It exists for P1's stale-drop path in `acquire_editor_tx`, which passes `{target_kind, target_key}` with no snapshot.

---

### P2-R40 — `v8_4_1_DESIGN_PASS_NOTIFICATIONS.md`: the superseded pass, corrected by DELETION

A superseded claim sitting beside its replacement is the specific defect this project forbids, so the false parts come out. What is deleted is every **design claim a reader could act on** and every **pasteable artifact** that is now wrong; the applied ripple blocks that remain true are left as the record of a fold that actually landed.

**(a) The status line.** Anchor (line 3, unique substring): `**Date**: 2026-07-28 · **Status**: DESIGN PASS — feeds the v8.4.1 fold.`

Replace with:

```markdown
**Date**: 2026-07-28 · **Status**: DESIGN PASS — fed the v8.4.1 fold (APPLIED). **⚠ PARTIALLY SUPERSEDED by `v8_4_3_DESIGN_PASS_NOTIFICATIONS_AMENDMENT.md`**, which replaced the session digest with the package model when Sean's UX walk made FINALIZE a hard submission gate. The superseded decisions have been **deleted from this document, not annotated** — what remains here is true. Superseded and removed: N2 (the digest-worthy set), N4 (the approvals roll-up), N5 (same-key coalescing and the never-omit no-op rule), N8 (the sweep scope), N10's two window-latency bullets, §2 in full (the per-event rendering rules), and §3's R3 · R5(b) · R9(a) · R14 (the `digest.ts` mechanism). What SURVIVES: N1 (the template inventory, now twelve kinds), N3's flip pair, N6 (the reopened notice), N7 (no raw identifiers · titles in payloads · ONE money formatter), N9 (the done line and the CTA rule), N11 (`money_changed`'s detail), N12 (schedule row phrasing), and §4.
```

**(b) The three-faults paragraph.** Anchor (line 5, unique substring): `This pass designs the layer as ONE mechanism — three transactional lifecycle emails plus one per-session digest —`

Replace from that substring through the end of the paragraph with:

```markdown
This pass designed the layer as ONE mechanism with a single rendering ruleset that never leaks an internal name and a per-audience voice. **Its transport half is superseded**: the per-session digest, the beacon/cron trigger and the `*_last_notified_at` stamp columns are all retired by design pass v8.4.3 (the package is the unit; every send is inline). **Its rendering half stands** — the no-raw-identifier rule, `formatCents`, the `%B %d, %Y` string-split date rule, the money and schedule phrasing, and the audience-specific done line all carried forward intact.
```

**(c) DELETE outright**, each in full, heading and body:
- **`### N2 — What a digest-worthy session is: the closer's negotiation ACTIONS, not just content changes`** (line 17) and its two paragraphs.
- **`### N4 — Approvals coalesce into ONE digest row`** (line 30) and its paragraph.
- **`### N5 — Same-key coalescing: every digest row is the session's NET effect, and nothing is ever omitted`** (line 34) and its paragraph.
- **`### N8 — Sweep and beacon scope: \`status IN ('negotiating', 'agreed')\``** (line 50) and its paragraph.
- In **N10** (line 62), the two sentences beginning `**The re-scan of a dead-but-unrenderable window is accepted**` and `**Worst-case latency is accepted**` — both describe a window that no longer exists. The rest of N10's silences (cancel · credentials · per-edit · drafts · `opened_to_client`/`job_created`) stand.
- In **N3** (line 23), the first two bullets (`**Client agrees first**` and `**Admin agrees first**`) and the fourth (`**The flip stamps both digest columns.**`) — the first two route a done-declaration onto a digest that no longer exists (its replacement is `party_done`, D9 of the amendment) and the fourth names columns that are never created. **The third bullet — the completing flip's transactional pair — stands and is unchanged.**
- **`## §2 The rendering rules — every event type, exact formats, worked examples`** (line 76) **in full**, through its closing paragraph at line 123. Every line of it renders an EVENT; the composer now renders a change ITEM, and its worked digest example is an email that can no longer be produced. Its surviving rules live on: no-raw-identifier and the fallbacks in N7, money in N11, schedule phrasing in N12, and the row shapes in the amendment's D7 table.
- **§3's `### R3`** in full (the skeleton's session-digest paragraph — replaced by P2-R4).
- **§3's `### R5` part (b) only** (the `DIGEST_EVENTS` export — deleted by P2-R6). **Part (a)'s payload-comment titles STAND.**
- **§3's `### R9` part (a) only** (the `DIGEST_EVENTS.length !== 13` assert — replaced by P2-R14). **Part (b)'s `formatCents` asserts STAND.**
- **§3's `### R14` in full** (the `digest.ts` mechanism — replaced by P2-R27). **This is the most important deletion in the block: R14 carries a complete, pasteable `runDigestSweep` + `composeDigest`, and a builder who finds it will build the retired mechanism.**

**(d) Correct N1's total.** Anchor (line 15, unique substring): `Slice 1 sends **nine** template kinds. Four are the negotiation layer designed in this pass: **\`invite\`** (transactional, on \`open-to-client\`), **\`change_review\`** (the per-session digest — the only recurring negotiation email), **\`contract_agreed\`** (transactional, to the admin, on the flip to \`agreed\`), and **\`contract_agreed_client\`** (transactional, to the client, on the same flip).`

Replace with:

```markdown
Slice 1 sends **twelve** template kinds. Seven are the negotiation layer: **`invite`** (transactional, on `open-to-client`), the four package emails added by **design pass v8.4.3** — **`changes_submitted`** (on FINALIZE, to the reviewer), **`change_set_reviewed`** (on close-review, to the author), **`change_remind`** (on REMIND) and **`party_done`** (on a first non-completing agree) — and the flip pair **`contract_agreed`** (to the admin) + **`contract_agreed_client`** (to the client). **`change_review` is RETIRED with the session digest.**
```

**(e) The §4 bullet that names a deep-link deferral** (line 1155) STANDS unchanged — it is still true and the amendment's §4 re-states its reopen trigger. The bullet at line 1156 (`**The admin console's "what needs me today?" surface**`) is now **CLOSED**, not deferred: replace it with:

```markdown
- **The admin console's "what needs me today?" surface — CLOSED.** Design pass v8.4.3 puts `awaiting_my_review`, `awaiting_their_review`, `change_count`, `editor_held_by` and `viewer_agreed` on every `jobs.list` row (P1's R14), so the console answers the question directly. The inbox half this pass built — the done line and the flip pair — stands beside it rather than substituting for it.
```

---

## §4 Explicitly out of scope — deliberately not designed here, with reasons

**Peer-owned (named seams, not omissions).**

- **The change-set/lock model itself — P1.** The editor lease, `change_sets` / `change_items`, the op-transition table, the staleness rebase, FINALIZE/DISCARD/RESUME/REMIND's transaction bodies, the review walk's verdicts and the terminal A/B toggle. **This pass binds and does not redesign.** The seam it consumes: a `change_sets` row (`name`, `description`, `author`, `state`, `submitted_at`, `reviewed_at`, `review_message`, `reminded_at`) plus its `change_items` in `seq` order, each carrying `target_kind`, `target_key`, `op`, full `before` / `after` snapshots, the author's optional `note`, and the reviewer's `verdict` / `verdict_note` / `proposed`. **The one thing this pass asks OF P1 that P1 has not yet delivered is `api/_lib/editor.ts`'s file contents** (structural finding 1) — `itemLabel` is authored here because the no-raw-identifier guarantee has no other home; the constants and `comparableKeys` are still owed.
- **The value and document layer — P3.** Amount expressions, the discount toggle, the variable-modal tab groups, gated `{{variables}}`, the diff/post-it rendering contract and the change counter's per-tab distribution. **The seams this pass depends on:** (a) `change_items.after` for `money` and `payment` always carries **resolved integer cents**, so `formatCents` can never be handed an expression; (b) the change counter is `count(change_items)`, which is exactly the email's row count — the two must not diverge, and `composeChangeRows`'s filters-nothing identity is this pass's half of that contract; (c) the in-app diff and the email row read the same `before`/`after` pair, so they can disagree about presentation but never about content.

**Genuinely out of scope, each with its reason and its reopen trigger.**

- **Per-job and per-change deep links in emails.** Unchanged from the retired pass: every email links to the app root, and no copy promises more. **Reopen trigger:** when deep links land, only the `portal_url` value changes — no template shape moves. Named again here because four new templates now carry the same promise-nothing rule and a reviewer should see it stated once for all of them.
- **An email when a party takes or loses the editor.** `editor_busy` and `editor_lost` are in-the-moment UI states with a live free-at time; mailing them would notify a person about a fifteen-minute condition that will have resolved before they read it. The console's `editor_held_by` signal (P1's R14) is the right surface. **Reopen trigger:** none foreseen — a lease is not a package.
- **An email when a package's author DISCARDS it.** Nothing was ever transmitted, so there is nothing to un-say. The retired pass's own rule ("a draft nobody saw is not history") applies to notification identically.
- **A digest across jobs, quiet hours, or any batching.** One email per package movement is the grain, and cross-job batching would blur which contract moved while saving nothing at solo-operator volume (goal 7's ceilings are quota-level, not per-message). This was out of scope before and is more clearly so now: a package is already a batch — of the author's own choosing, with a name they wrote.
- **Escalating an unanswered package on a schedule.** Deliberately refused. REMIND is a human act, throttled to daily; a system that nudges on its own would be a recurring cadence, which the brief's KILL list and the "no fifth channel" rule forbid, and it would be a cron re-narrating history — the exact shape the hard gate deleted. **The phone is the escalation.** *(Sean: "if they need to email at that point then they email NBD.")*
- **A reply-to-a-note thread on any email.** The platform hosts changes, verdicts and reasoning — **never discussion** (`CONTRACT_PAYMENTS.md`, Sean 2026-07-29). Replies to the platform address are already captured against the job by the inbound Email Worker, which is the designed answer. **Its absence is a DECISION, not a gap.**
- **Retry / dead-letter for a failed send.** `sendEmail` logs the failure and the action succeeds; REMIND is the human retry for a lost package email, and the admin sees a failed row in `email_log`. A retry queue would need durable state and a worker, which is a fifth channel wearing an infrastructure costume. **Reopen trigger:** if `email_log` ever shows a nonzero failure rate in real use, the fold is a `status='failed'` filter on the console, not a queue.
- **Slice-2+ emails** — `signature_review`, the signing package, payment requests, reminders, receipts. Their template keys are already pinned in the guide's Slice-2/3 direction; their content is those slices' design work. Nothing here constrains them beyond `formatCents` and the date format, which they inherit for free.
- **In-app notification affordances** (badges, toasts, an activity centre). The KILL list forbids them; the console's five `list` signals and the job's event feed remain the only in-app faces.
- **Cancellation communication.** Locked decision 13 pins it out-of-band. Unchanged, not reopened.
- **Localising the sent-at stamp.** An email cannot know its reader's timezone and the two parties may not share one; UTC with the label shown is the honest rendering, and the in-app surface localises because it has the browser's zone. **Reopen trigger:** a stored per-user timezone preference, which is a profile field nobody has asked for.
- **A `sent`/`delivered` indicator on the in-app package.** It would be an implied state whose only source is `email_log`, which the negotiation surfaces do not read; adding it would put a delivery claim in front of a client that Resend cannot actually guarantee. The admin's own BCC is his delivery proof.

---

## §5 Needs-verify probes — flag-don't-assert, each with a named live checkpoint

1. **`change_items.before` / `after` / `proposed` arriving through PostgREST as JS OBJECTS.** The entire row composer reads `before.title`, `after.amount_cents`, `proposed.total_cents` directly. supabase-js parses `jsonb` to objects — every existing payload read already depends on it — so the genuinely new part is only that a NULL column (`before` on an `add`, `after` on a `remove`) arrives as `null` and not the string `"null"`. **Checkpoint: W4′'s first `changes_submitted` — assert the body carries a formatted money string and contains no `[object Object]`.** Fallback: a `JSON.parse` guard on the snapshot reads inside `itemRow`.
2. **An inline `sendEmail` inside a handler that has already run a compound RPC, within Vercel's function budget.** `finalize-changes` now does `finalize_change_set_tx` (which can apply forty items) + one `change_items` read + one `clients` read + one Resend POST in a single request. The composition is new even though each part is proven. **Checkpoint: W4′, and §C's largest package.** Fallback, in order: write the response first and send after it, or return `notified: null` and let a later fold add a retry — **never** re-introduce a sweep.
3. **`sendEmail` returning `{ sent:false }` rather than throwing, on a real Resend rejection.** Three behaviours hang on it: FINALIZE's honest `notified`, REMIND's throttle rollback, and the standing "a transport failure never fails an action." **Checkpoint: send `change_remind` once to a deliberately invalid address, assert `200 { ok:true, sent:false }`, assert `reminded_at` rolled BACK, and assert an immediate retry is accepted rather than throttled.**
4. **The REMIND rollback UPDATE under a concurrent second press.** The rollback is CAS'd on the value we just wrote (`.eq('reminded_at', now)`), so a concurrent winner's stamp cannot be clobbered — but the interleaving is worth seeing once. **Checkpoint: W5′'s double REMIND, plus one deliberately concurrent pair against a deliverable address.** Fallback: drop the rollback and accept that a transport failure eats the 24-hour window (flagged-reversible #4).
5. **`itemLabel`'s generic fallbacks never printing a key, including on P1's snapshot-free stale-drop call.** The harness proves the email path; the stale-drop path passes `{target_kind, target_key}` with no `before`/`after`. **Checkpoint: P1's V-E6, whose expected output is a HUMAN label on a dropped item — and the same probe with a SECTION target, which must read `an untitled section`, never `scope`.**
6. **Subject-line truncation on real clients.** `<set_name> — <n> changes to review — <job_title>` can exceed 70 characters, which mobile clients cut. The design front-loads meaning so the truncation is graceful, but "graceful" is an observation, not a claim. **Checkpoint: Sean's batched inbox checkpoint — read the subjects on a phone.** Fallback: drop `— <job_title>` from the `changes_submitted` subject; the package name plus the count is the load-bearing half.
7. **`new Date(iso).toLocaleTimeString('en-US', { timeZone: 'UTC' })` on the Vercel Node runtime.** Full-ICU is standard on Node 24, and `onboarding.ts`'s `toLocaleDateString` already depends on it, so this is a re-confirm on a second method rather than an open question. **Checkpoint: W4′ — the package email's "Sent …" line must read `July 29, 2026 at 2:11 PM UTC`, never a bare ISO string.** Fallback: hand-format from `getUTCHours()`/`getUTCMinutes()`.
8. **The extra `evaluateAgreed` call in `agree` not changing the predicate's outcome.** The pre-read is purely observational (it decides only whether `party_done` fires), but it runs three queries before the caller's own `agreed` event is appended, and a reviewer should see that it cannot influence the flip. **Checkpoint: W5′'s two consecutive agrees by the same party — the first must send `party_done`, the second must send nothing, and neither may change `status`.**

---

**Exit check** — every item in the charge has a designed answer, with no TBD and no either/or.

(1) **`composeDigest`** → `composeChangeRows` + `composeVerdictRows` over a change SET, with the coalescing fold deleted upward into `stage_change_tx`, a total per-kind/per-op row table, and the filters-nothing row-count identity → **D7** · **P2-R27**. (2) **The stamp columns** → removed from the migration, never added, with the delta stated in the DDL, the prose, the rollback, the commit message and the skeleton count (17 → 15) → **D2** · **P2-R5** · **P2-R17**. (3) **`end-session`** → survives, releases the lease, sends nothing, envelope `{ ok, leases_released }`, and a stated rule for why it may never regain a send → **D3** · **P2-R27**. (4) **The cron sweep** → keeps the onboarding cadence byte-for-byte, loses the digest and `SESSION_IDLE_MINUTES`, with the "did a human declare intent?" line that decides every future sweep → **D4** · **P2-R27**. (5) **The emails** → four new kinds, each with trigger, recipient, `template_key`, subject shape, body order, copy intent and a NEVER-contains list, authored complete → **D5** · **D6** · **P2-R10**–**P2-R13**; the pinned total is **twelve** and `change_review` is **RETIRED**, not renamed → **D5** · **P2-R8** · **P2-R15**. (6) **`DIGEST_EVENTS`** → **DELETED**; P1's mechanical delta subsumed, the compile constraint satisfied absolutely, the reopen trigger named → **D11** · **P2-R6**. (7) **E9** → survives with its wording changed and its force increased (*no package moved → no email*), enforced by database preconditions rather than a composer check, with REMIND, `party_done` and the onboarding cadence each cleared explicitly → **D12**. (8) **The superseded pass** → corrected by **deletion**, not annotation: N2 · N4 · N5 · N8 · N3's three bullets · N10's two bullets · §2 in full · R3 · R5(b) · R9(a) · R14, with the surviving half named → **P2-R40**.

**Two of Sean's proposed mechanisms were replaced, each naming the requirement it serves**: the never-omit-the-no-op digest row → a row-count **identity** (`rows.length === items.length === item_count`), because under the hard gate a no-op cannot reach a package and an identity is assertable where a rule is only rememberable (**D7**); and REMIND's send-then-stamp → **stamp-then-send with a rollback**, because for a reminder the duplicate is the unsafe failure and the throttle IS the requirement (**D8**). **Every other mechanism in `uxui_CONTRACT_EDITING.md` is KEPT**, and where it is kept the reason is stated at the point of use — the email-on-submission with its login URL (**D1**), the name-and-description reaching the reviewer first (**D6**), REMIND as the only lever while waiting (**D6**, **D8**), and the review's verdicts-with-notes and required closing message as the email's content (**D6**). Nothing above is deferred without a named reason in §4, and no alternative is left open anywhere in this document.
