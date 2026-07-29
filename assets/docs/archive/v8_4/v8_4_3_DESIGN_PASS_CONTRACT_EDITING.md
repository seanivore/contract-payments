# v8.4.3 — Functionality Design Pass: the contract-editing spine (the editor lease, the change set, the review walk)

**Date**: 2026-07-29 · **Status**: DESIGN PASS — feeds the v8.4.3 fold. Written against the v8.4.1 set as it stands on `dev` **mid-fold**: the v8.4.2 onboarding pass's ripple blocks R7(b)–R20 are APPLIED, R21–R35 are NOT. Every anchor below was read from the live files at authoring time and carries its current line number. Nothing here is code — every change lands through §3's ripple map. **This pass is P1 of three**: P2 owns the notification/email layer and what `composeDigest` becomes; P3 owns the value/document layer (amount expressions, the discount toggle, the variable-modal tab groups, gated `{{variables}}` in bodies, the diff/post-it rendering contract, and the change counter's counting rule). §4 names every seam they bind to.

**Source of truth for this pass**: `assets/docs/archive/v8_4/uxui_CONTRACT_EDITING.md` — Sean walked the negotiation experience screen by screen. Where that document states a REQUIREMENT it is law; where it proposes a MECHANISM it is a strong default this pass may replace only by naming the requirement it serves and arguing the replacement serves it better. Every replacement is labelled **⟲ MECHANISM REPLACED** at the point it happens; there are three, all in §1, all listed again in the exit check.

**What this pass resolves.** The build guide's negotiation model was *underdetermined*, not wrong. `CONTRACT_PAYMENTS.md` has always said "both parties edit contract_fields/sections/money; a change flips the other party's review; each flagged change is answered per-change" — that sentence is TRUE and REMAINS TRUE. But it could not say how the flow works, so an earlier agent invented a coordination mechanism to fill the hole: a per-row `pending_review_by` flag, written by every individual write, reviewed one row at a time. Sean's walk replaces that invention. *"'pending_review_by' seems like a completely irrelevant term. There are two parties. The entire session being reviewed at once for all changes was always the plan here."* This pass designs what actually coordinates two people editing one legal document: a **lease** on the editor that expires on its own, a **staged edit store** so nothing is transmitted until the author says so, a **change set** that is named and described before the edits and reviewed as one package in the order the changes were made, and a **review walk** whose verdicts and closing message are the only things the platform hosts between the parties.

**What it amends.**

- **`pending_review_by`** — the column on `contract_fields` and `contract_sections`, the predicate clause in `evaluateAgreed`, the `409 must_review_first` detail, the `review-change` action, and `review_reject_tx` all go. The column is DROPPED (a migration delta on a shipped-but-empty schema). **D-5** (restore from the OLDEST event of the pending run) is dissolved rather than changed: the change item stores its own `before`, so no event-run walk exists to bound.
- **The ninth transition's trigger set** — transition 4 (`agreed → negotiating`) had six owners; it now has exactly one, `finalize-changes`. Staging never reverts, because staging never writes truth.
- **`422 reasoning_required`'s rule** — reasoning is no longer required on counter-edits. Authoring notes are OPTIONAL (Sean's post-it: *"this is optional, providing a place for a user who is making extensive changes to provide context"*); **review verdict notes are required on every verdict, and the closing message is required**. Same code, new producers, new detail.
- **Phase 1.3's money/schedule gates** — `update`, `upsert-payment` and `delete-payment` become **either-party** staged changes. This is the settlement of the live contradiction the architecture doc's § Functionality & Experience Specification already recorded ("the Slice-1 build guide's §1.3 had money and the payment schedule as admin-only writes with no per-change review, which is now superseded"). `contractor_legal_name` remains the only `admin-only` catalog key, with its stated reason.
- **B2 fold blocks 1, 2, 3 and 5** — absorbed or superseded; §3's **R0** dispositions each one line by line and names exactly what was reused from their RUN-GREEN SQL and what was dropped.

**What stands unchanged.** Every locked decision. The agree predicate's *shape* (both parties' latest `agreed` postdates the last content change) — only its flag clause changes. The 29-field catalog, the 24-row section library, the 2-tier `parent_key` tree, `section_place`'s placement math, `create_job_with_seed`, `cancel_job_tx` (plus two lines), the error envelope `{ error, ...detail }`, integer cents, explicit `.js` extensions, 404 existence-hiding, the transaction story's principle (single-system compound writes are Postgres functions called via RPC), and the whole v8.4.2 onboarding mechanism.

---

## AWAITING SEAN — **EMPTY**

Nothing on this list. Every fork in the source document was settled from the corpus (`uxui_CONTRACT_EDITING.md`, `CONTRACT_PAYMENTS.md` § Functionality & Experience Specification, `GOALS.md`), and every remaining call was reversible and goal-consistent, so it was **made and flagged** per `~/.agents/AGENTS.md § VI`. The flagged-reversible list is below so a reader can see exactly what was decided rather than asked, and how to reverse each in one line.

**One open micro-question in project memory is now DISSOLVED, not answered:** *"does commentary-on-every-change start at `negotiating` (working assumption) or also in `draft`?"* Under this design, authoring notes are optional everywhere and verdict notes are required inside a review walk — and **there is no review walk in `draft`**, because there is no counterparty to review (N8). The question had no remaining referent. Remove it from the ledger rather than carrying it.

**Flagged, reversible, decided here (each with its one-line reversal):**

| # | Decision | Reverse by |
|---|---|---|
| 1 | Editor lease = **15 minutes**, heartbeat every 4 (N1) | change `EDITOR_LEASE_MINUTES` in the migration + `api/_lib/editor.ts` |
| 2 | **The author of a submitted set cannot re-take the editor** (N7) — the single most product-shaped call here | drop the `and not exists (… state='submitted' … author = p_actor)` clause from `acquire_editor_tx` |
| 3 | **The reviewer must review before editing** (N7) — the A/B toggle is the only door out | drop the `P409V` raise from `acquire_editor_tx` |
| 4 | REMIND throttle = **24 hours** (N10) | change `REMIND_THROTTLE_HOURS` |
| 5 | In `draft`, FINALIZE auto-**closes** the set instead of leaving it submitted (N8) | drop the `case when v_job.status = 'draft'` in `finalize_change_set_tx` |
| 6 | A stale draft item is **dropped and named**, never merged (N4) | it is the whole of `rebase_change_set`; replacing it is a new design, not a flag |
| 7 | The "paged through once" APPROVE precondition is **client-side only** (N12) | it would need a new column, a new action, and telemetry — see N12's reasoning first |

---

## §1 The design

### N1 — The editor is a LEASE on the job row: first-come, symmetric, and it expires on its own

**`jobs` gains three columns** — `edit_lock_by` (`admin|client|null`), `edit_lock_acquired_at`, `edit_lock_expires_at`. Not a table: one job holds at most one lease by construction, and the `jobs` row is already the serialization point every compound write takes `for update`. (The onboarding pass reached the identical conclusion for the token pairs on `clients`, for the identical reason: a table would model a one-to-many that cannot occur and would put every read behind a join.)

**Acquisition is ONE conditional UPDATE — never check-then-act.** The whole mutex is this predicate, and it is why two simultaneous MAKE CHANGES clicks cannot both win:

```sql
update jobs
   set edit_lock_by = p_actor,
       edit_lock_acquired_at = now(),
       edit_lock_expires_at  = now() + make_interval(mins => 15)
 where id = p_job_id
   and (edit_lock_by is null or edit_lock_by = p_actor or edit_lock_expires_at <= now())
```

Zero rows updated = the other party holds a live lease → `409 editor_busy { held_by, expires_at }`. One statement, one round trip, no window.

**The lease is 15 minutes and is refreshed two ways.** (a) Every staged write refreshes it inside the same transaction — free, and it means an actively-typing author never loses it. (b) A dedicated **heartbeat** (`keep-editor`, every 4 minutes from the open editor) refreshes it for a holder who is reading and thinking rather than typing. Four minutes into fifteen survives two consecutive dropped requests; a backgrounded tab's throttled timer still fires well inside the window; a slept or crashed machine stops heartbeating, which is exactly the case the lease exists to time out.

**The heartbeat can never ACQUIRE.** `keep-editor` refreshes only when `edit_lock_by = caller` and the lease is still live; otherwise it returns `409 editor_lost` and the UI says *"your editing session timed out — your draft is saved; press MAKE CHANGES to continue."* Acquisition is always a deliberate human act. Without this split, a background poll would silently steal a lock the instant the real holder's lease lapsed.

**Nothing depends on a client telling us the lease is released.** ⟲ **MECHANISM REPLACED (1).** The prior design leaned on `navigator.sendBeacon` plus an inactivity timeout plus a nightly cron sweep — three unreliable signals stacked to answer one question. *Requirement served:* the other party must always be able to edit eventually, and one force-quit must never deadlock a contract. *Why the lease serves it better:* expiry is a fact of the row, evaluated by the same statement that grants the lease, and it holds when the client is a crashed tab, a closed laptop, a lost network, or a browser that never implemented the beacon at all. Explicit releases still exist and are still honoured — `finalize-changes`, `discard-changes`, `close-review`, and `end-session` all clear the lease — but every one of them is an *optimisation*, never a dependency. Delete all four and the system still works, fifteen minutes slower.

**No role priority, no force-unlock, for anyone.** Sean: *"anyone can make changes first, just needs to make sure no one else is — actually very much how real negotiations work too!"* The admin has no precedence and there is no break-glass. The 15-minute ceiling IS the recovery path, and the locked-out party is told exactly when it frees. A force-unlock would be a way for one party to interrupt the other mid-sentence in a legal document; the phone is the correct escalation, and the platform already declines to host discussion (`CONTRACT_PAYMENTS.md`: *"if they need to email at that point then they email NBD"*).

**What the locked-out party sees and can still do.** The full contract, read-only, at current truth, plus a banner naming the holder and the free-at time (`editor.held_by`, `editor.expires_at` in the `jobs.get` envelope). They can read every closed change set and its verdicts, and they can call `agree` (their assent to the state on screen is coherent; the other party's un-sent edits do not exist yet, and if those edits land the agree predicate invalidates the assent automatically). They cannot stage, finalize, or take the lease.

*(Goals 2 — the coordination mechanism is legible and cannot lose work; 4 — the admin is not privileged into a worse product; 1 — one boring column triple and one SQL predicate is the entire price.)*

### N2 — The package is the editing session: named and described BEFORE the edits, on the first modal screen

A change set carries a **name** (3–4 words, ≤ 60 chars) and a **description** (≈ two sentences, ≤ 600 chars), both required, both collected on the first modal screen *before* any editing. Sean's example is the specification: *"Changing number of payments"* / *"Adding a third payment milestone instead of just two."*

This ordering is the point, not a form-layout preference. **Intent reaches the reviewer ahead of evidence.** A reviewer who opens a package already knowing *"they are restructuring the payment schedule"* reads eight individual diffs as one argument; a reviewer handed eight diffs and asked to infer the argument is doing the author's work. It also disciplines the author: naming the thing you are about to do in four words is the cheapest possible check that you know what you are about to do.

**Mechanically, the name and description are what CREATE the set.** `open-editor` takes the lease and returns; `describe-change-set` writes name + description and inserts the `change_sets` row. Two calls, deliberately: the lease must be taken *before* the human types anything, or they compose a name and then discover they were locked out. `describe-change-set` is an idempotent upsert on the caller's open set, so revising the description after the edits grew is the same call.

**In `draft`, the same two screens run** (N8) — the UI pre-fills *"Initial setup"* / *"Setting up the contract before opening it to the client"* so the admin's cost is one click. That is a CD default, not a rule change: one code path, always.

*(Goals 2 — the change history is legible because each package explains itself; 3 — the client is handed an argument, not a diff dump.)*

### N3 — The staged edit store: `change_items`, one row per touched target, coalesced, invisible until FINALIZE

Unsent edits live in **`change_items`**, one row per (set, target_kind, target_key), holding the full `before` and `after` snapshots, the op, the author's optional note, and later the reviewer's verdict. They are *not* shadow columns on the truth tables (which cannot express adds and deletes), and *not* a jsonb array on the set (verdicts are per-item writes and want to be rows), and emphatically *not* `events` (which is append-only truth and whose `lastContentChangeAt` read the agree predicate depends on — putting unsent edits there would make an unsent keystroke invalidate an agreement).

**Five target kinds, three ops.** Kinds: `field` (key = `field_key`), `section` (key = `section_key`), `money` (key = the literal `'money'`), `title` (key = the literal `'title'`), `payment` (key = the `pay_` id). Keyless kinds carry a literal key rather than NULL so the uniqueness constraint needs no `nulls not distinct` and no Postgres-version probe. Ops: `set`, `add`, `remove`.

**`before` and `after` are both FULL comparable snapshots**, not partial diffs — TS builds `after` as `{...before, ...changes}` at stage time. This is what makes three separate things trivial: the reviewer's diff is complete without a join; the no-op test is one equality; the reject's restore point is `before` itself, with no event-run walk to reconstruct it.

**Order is never encoded as a position.** For sections, the comparable shape is `{ title, body, parent_key, after_key }` and `position` is stripped from every comparison — `after_key` (the key of the sibling immediately before you, `null` = first in the tier) is the position-free encoding of order. That keeps the guide's existing pin ("requests carry INTENT, never raw positions") true through the staging layer, makes a pure reorder a real comparable difference rather than an invisible one, and leaves `section_place`'s server-side re-spacing correctly outside the change model.

**Coalescing is an UPSERT on `(change_set_id, target_kind, target_key)`.** Edit the same field five times and the set holds one item: `before` from the first touch, `after` from the last, `seq` from the first touch. **`seq` is first-touch order** — that IS "the order the changes were made," it matches the digest composer's existing first-occurrence rule, and it makes the change counter honest (Sean: *"each section changed, added, or removed, counts as a single change"*).

**The op transition table is complete and total** — no case is left to a builder:

| existing item | incoming op | result |
|---|---|---|
| (none) | `set` / `add` / `remove` | that op |
| `set` | `set` | `set`, `after` replaced |
| `set` | `remove` | `remove`, `before` unchanged |
| `set` | `add` | `400 invalid_input` (target exists) |
| `add` | `set` | stays `add`, `after` replaced |
| `add` | `remove` | **the item is DELETED** — added and removed in one session is nothing at all |
| `add` | `add` | `400 invalid_input` |
| `remove` | `set` | `set` (un-delete + edit), `before` unchanged |
| `remove` | `add` | `400 invalid_input` |
| `remove` | `remove` | idempotent no-op |

**A `remove` on a section subsumes staged items on its descendants** (computed over truth plus staged adds); the response returns `subsumed_keys` so the UI can say so. Staging anything whose target is a descendant of a section already staged for removal is `409 parent_staged_for_removal { parent_key }` — a defensive backstop, since the UI does not render a section staged for deletion as editable.

**RESET** (Sean's sticky-menu button, *"revert changes they made since this part of the Contract editor UI loaded"*) is `unstage-change { job_id, item_ids: [...] }`. The client tracks which items it staged in this page load; the server just deletes rows. `seq` gaps are irrelevant — the walk orders by `seq`, not by contiguity.

*(Goals 2 — every negotiated value is a row, and now every *proposed* value is a row too; 5 — nothing about a legal instrument is reconstructed from an event replay when it can be stored.)*

### N4 — The stale-draft collision: invalidate and NAME, never merge

This is the one race the lease does not prevent, and it is real: A stages edits and walks away; A's lease expires with nothing sent and the draft saved; B takes the editor, rewrites §4, finalizes; A returns to a draft written against a §4 that no longer exists.

**Resolution: on resume, every staged item whose `before` no longer matches current truth is DROPPED from the set and named to the author, with its reason.** Three reasons: `target_gone` (the row was deleted), `target_moved` (truth changed underneath), `target_exists` (a staged `add` whose key is now taken — cosmically unlikely, guarded anyway).

**Why not show-as-conflict.** A conflict view is a three-way merge UI. `GOALS.md` #3 names the audience — *"non-technical business owners"* — and a merge conflict is the single most technical artifact in software. Invalidate-and-name has the properties that actually matter: it can never silently overwrite (the stale edit is not applied), it can never silently lose (every drop is named with its label and reason), and the author's recovery is to re-make the edit *having just been shown the new text* — which is a better outcome than merging blind, because the other party's change may well have made theirs unnecessary.

**Where it runs:** inside `acquire_editor_tx`, in the same transaction that grants the lease, so nothing can be editing while it rebases. The response carries `stale_dropped: [{ kind, key, label, reason }]` and the resume prompt renders it: *"3 of your unsent edits no longer apply because Sean changed those parts while you were away: Scope of Work, Late fee, and the 'Revisions' section (which he removed). Your other 5 edits are intact."*

**If every item is dropped, the set is deleted** and the response says so — the name and description described work that no longer exists, and carrying them forward would be a lie on the reviewer's first screen. The author starts fresh.

**`finalize_change_set_tx` re-runs the same staleness check as a fail-loud guard.** It should never fire — the lease was held continuously, and any lapse-and-re-acquire went through `acquire_editor_tx`, which rebases. If it does fire it raises `P409S` → **`409 stale_draft`, no detail**; the client re-calls `open-editor`, which rebases and returns the named drops. (Deliberately no detail on the wire: passing a structured list out of a PL/pgSQL `raise` would depend on PostgREST's `details` passthrough, which is an unverified surface, and the re-read path already exists and is better.)

*(Goals 2 — "the change history is legible"; 5 — no silent overwrite of anything that prints in a signed instrument.)*

### N5 — The change set object and its three-state machine

```
change_sets: id (chg_…) · job_id · author · name · description · state
             · review_message · reviewed_at · reminded_at
             · created_at · submitted_at · closed_at · updated_at
```

**States: `open` → `submitted` → `closed`.** There is no `discarded` state: **DISCARD hard-deletes the set and its items** and writes no event, because nothing was ever transmitted and a draft nobody saw is not history. That also keeps the partial indexes small and the invariants crisp.

**Two partial unique indexes ARE the "changes do not queue" rule, as database facts:**

- `unique (job_id, author) where state = 'open'` — **a party holds at most one open change set.**
- `unique (job_id) where state = 'submitted'` — **a job holds at most one set awaiting review.**

**The job's editing state is therefore exactly three, derivable in one query, and worth naming because every surface renders one of them:**

| state | condition | who may act |
|---|---|---|
| **IDLE** | no live lease, no submitted set | either party may `open-editor`; either may `agree` |
| **EDITING** | a live lease is held | the holder stages/finalizes/discards; the other reads and may `agree` |
| **REVIEW-PENDING** | a `submitted` set exists | the reviewer reviews; the author reads, may `remind`, and may `agree` |

**`change_items` carries both halves of the negotiation** — the author's proposal (`op`, `before`, `after`, `note`) and the reviewer's answer (`verdict`, `verdict_note`, `proposed`, `verdict_at`) — because they are answers to each other and splitting them across two tables would put every review render behind a join for no gain. One review pass per set, terminal; a later round is a later set.

**⟲ MECHANISM REPLACED (2) — there is no reply change set.** The obvious construction is that a review's rejections and counter-proposals become a new change set flowing back. It is wrong, and the source says so: *"Just like the approving user, or like making initial changes, it is locked, and then they can see the responses they made in turn with the notes they added. This allows them to directly adapt their changes to perhaps what was suggested in a note."* — the author **reads** the responses; they do not run a review walk on them. Sean's loop confirms it: *"A APPROVE. but then they make changes, I see them and accept. then approve again. they make changes again, i reject and add feedback."* — after "i reject and add feedback," the next move is "they make changes again," not "they review my rejection." *Requirement served:* the author must learn what happened to each of their changes and be able to respond. *Why reading serves it better than a second review walk:* a rejection restores a value the author already stood on and the counter-value is visible in the document; asking the author to formally approve their counterparty's restoration of the status quo would add a round trip, a second `submitted` set, and a lockout, to record a verdict on a change that already went their counterparty's way. The loop terminates on mutual exhaustion (the agree predicate), exactly as `CONTRACT_PAYMENTS.md` says.

*(Goals 2, 6 — the package is data, not prose; 7 — two tables and two partial indexes.)*

### N6 — FINALIZE is the only write to truth, and the only trigger of the ninth transition

`finalize-changes` is the hard submission gate Sean specified — *"The editing user must reach the end and hit that finalize button."* It does eight things in one Postgres transaction and nothing outside it:

1. Guards: job writable (`draft|negotiating|agreed`, else `423 edit_locked`), caller holds a live lease (else `409 editor_lost`), caller owns an `open` set (else `404 not_found`).
2. **Staleness pass** (N4) — fail loud, `409 stale_draft`.
3. **No-op drop** — any `set` item whose `after` equals current truth is deleted from the set. If the set empties, `422 empty_change_set` and the set stays open. Sending a reviewer a change that is not a change is noise, and it would make the change counter lie.
4. **Apply, in `seq` order**, each item to its truth row, emitting that item's normal content event with two additive payload keys: `change_set_id` and (when present) the author's `note`.
5. Deposit cardinality re-check across the post-apply schedule → `409 duplicate_deposit`.
6. `changes_submitted { change_set_id, name, description, item_count }` — the ONE event the notification layer binds to.
7. State → `submitted` (or `closed` when the job is `draft`, N8), `submitted_at = now()`.
8. **Release the lease**, then the ninth transition if the job was `agreed`.

**Truth is written at FINALIZE, not at review-close.** The source is explicit about what the reviewer sees: *"the text field that was changed has an illuminated stroke. Above or below the field the original value is shown"* — current-versus-original. The change is IN the document; the original is shown for comparison. That is also what makes a reject meaningful (it restores) rather than a veto (it declines to apply).

**⟲ MECHANISM REPLACED (3) — FINALIZE releases the lease rather than handing it to the reviewer.** *Requirement served:* after you submit, the editor belongs to the other party. *Why release serves it better:* a lease granted to someone who is not there expires in fifteen minutes anyway, and while it existed the review UI would have to distinguish "I hold a lease" from "it is my turn" — two concepts for one fact. The reservation is delivered by the acquisition predicate instead (N7), which is a database-enforced fact rather than a fifteen-minute hint.

**Transition 4 now has exactly ONE owner.** Today six actions can revert `agreed → negotiating`. Under staging, only FINALIZE writes content, so only FINALIZE reverts. `close-review` cannot: a job with a `submitted` set is never `agreed` (the predicate forbids it), so a review always runs at `negotiating`. Opening an editor and abandoning it never disturbs an agreed contract — a genuinely better property, and one the old model could not offer because opening the editor *was* writing.

*(Goals 2 — "a signed contract NEVER renders anything the parties didn't jointly assent to"; 5.)*

### N7 — Who may hold the editor: the author is locked out pending review, and the reviewer must review first

Two clauses on top of N1's predicate. Both are read directly out of the source and both were reasoned from each side before committing.

**(a) While a set is `submitted`, its AUTHOR cannot take the editor.** → `409 awaiting_their_review { change_set_id, submitted_at, reminded_at }`, and the UI offers **REMIND**.

*For:* Sean's sentence is *"When there are pending items for review, the contract editor is locked to the other party."* His *"Changes do not 'queue' — instead the status is available when the user logs in"* says a stack of unreviewed packages cannot form, and this clause is what makes that a database fact rather than a hope. And there is a correctness argument independent of preference: the review walk shows diffs against a document state, and if the author mutates truth while the reviewer is mid-walk, the diffs the reviewer is reading become lies about a legal instrument.

*Against:* it introduces an asymmetry into a mutex Sean deliberately made symmetric. But his symmetry statement — *"anyone can make changes first, just needs to make sure no one else is"* — is about **acquisition when the editor is free**, and this clause is about a period when it is not free. The genuine cost is the author who spots their own typo one second after sending: they are not stuck, because the reviewer will see it, REMIND exists, and the phone exists.

**COMMITTED: the author is locked out.** Reversal is line 2 of the flagged table.

**(b) While a set is `submitted`, the REVIEWER may take the editor only through the review.** `open-editor` returns `409 review_first { change_set_id, item_count }`; the sanctioned door into editing is the review's terminal **A** toggle.

*For:* it is Sean's own flow — the A/B toggle exists precisely so that "make my own edits" is reached *through* the review. It also protects the one-submitted-set invariant without a trap: the alternative (let the reviewer edit freely, then block their FINALIZE with `409 review_pending`) invites someone to stage twenty minutes of work and then be told they cannot send it.

*Against:* a reviewer who only wants to fix a typo must walk the review first. That is the cost of "answer them before you talk over them," and it is one Sean's design already chose.

**COMMITTED: review first.** Reversal is line 3.

**Together these give the three-state machine of N5 its teeth**: at any moment exactly one party can write, and which one is a fact of two rows, not a convention.

*(Goals 2 — no document ping-pong means no unanswered packages piling up; 3 — the client is never asked to reconcile two overlapping sets of changes.)*

### N8 — `draft` runs the identical machinery; FINALIZE auto-closes there because there is nobody to review

Settled law, in Sean's words: *"we would have to invent an entirely additional workflow for me to be able to edit things first outside of the proposed protocol with locking. Why do even more work when it would be for me so not even really UX?"*

So in `draft`: the admin calls `open-editor` (uncontended — the client cannot reach a `draft` job at all), names the set, stages, finalizes. Truth is written and every content event fires exactly as in `negotiating`.

**The one status-conditional line:** at `draft`, FINALIZE sets the set's state to **`closed`** with `closed_at = now()` instead of `submitted`. Reason: `submitted` means "awaiting the other party's review," and in `draft` there is no other party — leaving it submitted would trip N7(a) and lock the admin out of his own draft forever. One `case when` expression buys the whole of "one code path."

No notification fires in `draft`; `open-to-client` is the notification of everything that happened there, and it already stamps `client_last_notified_at` in the same write as the flip.

**And because there is no review in `draft`, the verdict-note requirement has no referent there** — which is what dissolves the open micro-question in project memory rather than answering it.

### N9 — The review walk: order-of-change traversal, three verdicts, a note on every one, a required closing message

**Entry.** The reviewer opens `get-change-set { job_id, change_set_id }` → the set's `name`, `description`, `author`, `submitted_at`, and its items ordered by `seq`. Sean: *"a modal that is similar to the contract editor UI that does also start by presenting the NAME and DESCRIPTION that the other party gave their changes. It also includes the date and time the changes were completed."*

**Traversal order is `seq ASC` — the order the changes were made** (first-touch, N3). Sean: *"it actually presents each section to you in the order they were changed, sort of like an online course or slide show… This continues until all changes have been reviewed in the order they were made."*

**Three verdicts, recorded one at a time.** `record-verdict { job_id, change_set_id, item_id, verdict, note, proposed? }`:

- **`approve`** — the staged change stands. No truth effect (it is already applied) and no event.
- **`reject`** — restore `before`. For `field`/`section` this emits the dedicated `field_rejected` / `section_rejected` event; for `money` / `title` / `payment` it emits the plain content event for the reversal with an additive `rejected_item_id`. (The asymmetry is deliberate and narrow: fields and sections are the two kinds whose reversal restores *text*, which every downstream render must distinguish from an ordinary edit; a money or date reversal is a value move whose old→new already tells the whole story.)
- **`propose`** — Sean's orange dot, *"a different value."* Writes the reviewer's `proposed` payload to truth as a normal content change authored by the reviewer. Allowed on `op='set'` and `op='add'` only; on a `remove` the meaningful answers are approve (it stays deleted) or reject (it comes back), so a `propose` there is `400 invalid_input {message}`.

**Verdicts are recorded incrementally; their EFFECTS apply atomically at close.** Recording is idempotent (re-recording overwrites), so a twenty-item walk survives a crashed tab with its progress intact — while the document does not mutate under a reviewer who is still making up their mind, and the closing message and the A/B choice remain part of one act with one send button.

**A note is required on every verdict, including approve.** Sean: *"Each has the same approve or reject icons, as well as the orange button where you can make your own changes. Again in all cases you must add notes to proceed."* And: *"the adding notes should be required because if you're going to counter something then you need to be able to speak up when you do it."* Missing → `422 reasoning_required { item_id, verdict }`. **This is not in tension with the bare-click APPROVE** (N12): that is the contract-level assent, a different act on a different surface. Inside a review flow, *"you're going to have to comment in virtually all cases or it isn't really a negotiation at all"* — and the one case the "virtually" covers is exactly the bare-click approve outside the walk. *(A note for CD, not a rule: the approve-note field should offer one-tap fills. The requirement is a non-empty note, not a long one.)*

**`close-review { job_id, change_set_id, message, next }`** — `409 review_incomplete { remaining: [item_id] }` if any item lacks a verdict; `422 reasoning_required { field: 'message' }` if the closing message is empty. It applies every effect in `seq` order, writes `review_message` + `reviewed_at`, flips the set to `closed`, and emits **ONE** `change_set_reviewed { change_set_id, name, verdicts: {approve, reject, propose}, message, next }`.

**The terminal A/B toggle is `next`, and it is exclusive by construction** (one enum, not two booleans — Sean: *"A and B must be check boxes or toggles that you can only pick one or the other"*):

- **`next: 'edit'`** (A, *"make any other of their own contract edits"*) — the lease is **kept**, granted to the reviewer inside the same transaction so nobody can slip in between. No `agreed` event. The UI goes straight to the name-and-describe screen for the reviewer's own new set.
- **`next: 'approve'`** (B, *"APPROVE the current state"*) — the lease is released and the reviewer's `agreed` event is appended, then the agree predicate runs and may flip the job. → *"takes you back to your profile where you can see you approved the contract at the time and date."*

**B is allowed even when the reviewer rejected or proposed things.** A reject restores a value the reviewer already stood on and a propose writes the value they want, so "the current state" after their own review is precisely a state they endorse. The predicate keeps it honest: those effects are content changes, so the author's prior assent (if any) is now stale and they must re-agree after reading the responses.

### N10 — REMIND: the author's only move while waiting

`remind { job_id }` — callable only by the author of the `submitted` set. Stamps `change_sets.reminded_at` and hands P2 the send. Throttled to **once per 24 hours per set** → `409 remind_throttled { retry_after_seconds }`. Twenty-four hours is the professional cadence for a solo operator nudging a client, and it is the interval that cannot be experienced as pestering.

Sean's framing is exactly this: *"Perhaps there is a button next to the status where you can 'remind' the other party triggering a reminder email to be sent about need for approval."* It is the whole of what the platform offers between packages, and that is deliberate — the platform hosts changes, verdicts and reasoning, never discussion.

### N11 — What happens to the existing machinery: every superseded claim, named and removed

The project forbids leaving a superseded claim beside its replacement, so this is exhaustive.

| existing | disposition | why |
|---|---|---|
| `contract_fields.pending_review_by` | **DROP the column** | Its whole job — "who owes a response on this row" — is now answered by one row (`change_sets` where `state='submitted'`). Keeping it unwritten would be a trap for a future reader; keeping it written would be a second source of truth for review state. The shipped table is EMPTY (no job has ever been created), so the drop is clean. |
| `contract_sections.pending_review_by` | **DROP the column** | Same, same, same. |
| `contract_fields.updated_by` · `contract_sections.updated_by` | **KEEP**, written by FINALIZE and by review effects | Not dead weight: it is the per-row "last changed by" the document view renders on every row, and P3's diff/post-it layer needs it at render time. Recomputing it from change history would be a join per row on every paint. It is now **display provenance only** — no predicate reads it. |
| `contract_sections.is_edited` | **KEEP**, unchanged | The document view's "this differs from the library" signal; orthogonal to review. |
| action `review-change` (both verbs) | **RETIRED** | Replaced by `record-verdict` + `close-review`. Per-row approve/reject was the per-row-flag model's API. |
| `review_reject_tx` + `section_place`'s `v_floor` run-walk + `P409R` + `409 no_rejectable_change` + **D-5** | **RETIRED WHOLESALE** | The event-run walk existed for exactly one reason: to reconstruct the pre-change state from history. `change_items.before` stores it. D-5 ("restore from the OLDEST event of the run, never crossing a review boundary") was a careful answer to a question that no longer exists. |
| `update_fields_tx` | **RETIRED** | Its truth-write moves into `finalize_change_set_tx`'s `field` branch. Its reasoning guard is gone (N11's `422` row). |
| `section_write_tx` | **RETIRED as a function**; its add/update/delete bodies, depth-2 guard, and cascade-snapshot logic **move verbatim into `finalize_change_set_tx`** | The mechanic is right; only its trigger moves from "an HTTP write" to "an apply step." |
| `section_place` | **SURVIVES BYTE-FOR-BYTE** | Placement math is still needed — `after_key` intent is resolved to an integer position at apply time, against final truth. The order-preserving re-space is still not a content change. |
| `update_money_tx` | **RETIRED** | Money becomes `target_kind='money'`, applied by FINALIZE. |
| `create_job_with_seed` | **UNCHANGED** | It never wrote `pending_review_by`; dropping the column is transparent to it. |
| `cancel_job_tx` | **+2 statements** | A terminal job must not keep a lease or a live draft: clear the lease, hard-delete `open` sets, and flip a `submitted` set to `closed`. Submitted sets are history (they were transmitted); open sets are not. |
| the `agree` predicate | **one clause changes** | "zero live pending flags across both tables" → "no `submitted` change set exists on this job." Two count queries become one existence query. Everything else — both agrees postdating the last content change, the `null` fallback to the job's `created_at`, the post-flip stale re-check — stands. |
| `409 must_review_first` | **SURVIVES**, new detail | Detail becomes `{ change_set_id, item_count }` instead of `{ pending: { fields, sections } }`. |
| the ninth transition | **one owner: `finalize-changes`** | N6. |
| `422 reasoning_required` | **SURVIVES**, new rule and producers | Was: required on counter-edits and rejects. Now: **not required when authoring** (the note is Sean's optional post-it), **required on every review verdict** (`{ item_id, verdict }`) **and on the closing message** (`{ field: 'message' }`). |
| `jobs.admin_last_notified_at` · `client_last_notified_at` · `runDigestSweep` · `SESSION_IDLE_MINUTES` | **P2's** — this pass changes only the TRIGGER | The unit of notification moves from "an editing session closed" to "a package was submitted / answered." `changes_submitted`, `change_set_reviewed` and `remind` are the three things to notify on. Whether the columns, the beacon path and the cron sweep survive, are repurposed, or retire is P2's decision, and this pass does not pre-empt it. The one thing this pass DOES require of `end-session` is that it release any lease the caller holds (R20). |

### N12 — The APPROVE precondition is a client-side affordance, never server state

The source says approval comes *"after paging through the contract one time."* **Not enforced server-side. Decided, and decided not to build.**

*What enforcing it would cost:* a scroll-telemetry action, a column (or a per-session store) to hold "has paged," and a new failure mode. *What it would buy:* nothing verifiable. Scrolling is not reading; a user reaches the bottom in two seconds; and the check would be trivially bypassable by anyone who wanted to, so the guarantee it appears to offer is one we cannot actually make. Worse, it would contradict a settled semantic — **APPROVE is a bare click** (`CONTRACT_PAYMENTS.md`: *"We talk on phone, I say no, they go on site and hit APPROVE, boom done."*) — and it would put friction on exactly the flow Sean named as the point.

**What we do instead, and what it honestly guarantees:** the approve control is disabled until the contract view has been scrolled to its end once in the current page session (a CD/P3 concern; no server call, no state). That guarantees the document was *rendered in full and traversed* before the control existed, which is the real, checkable part of the requirement. The durable legal artifact of assent is what it already was: `agreement.admin_agreed_at` / `client_agreed_at` and the `agreed` events behind them.

**No schema, no action, no error code.** This decision's entire footprint is one line in the design addendum and one behaviour note in the packet.

### N13 — Negotiation parity lands here: money, the schedule and the job title are either-party staged changes

The settled parity rule (`CONTRACT_PAYMENTS.md` § Functionality & Experience Specification, Sean 2026-07-29) is implemented by this pass because the staging layer is where "who may write what" now lives:

- **`update` becomes either-party** and carries `total_cents`, `discount_cents` **and `title`** (absorbing B2 fold 1's decision — see R0). All three stage; none writes truth.
- **`upsert-payment` and `delete-payment` become either-party** and stage.
- Every one of them is reviewable as an ordinary change item, with a diff, a note, and a verdict — Sean: *"They could change the cost and then add some other stipulation that makes sense for their cost change… The point is that when I see the notification and I can look at the diff of the change and approve or reject."*
- **A package IS the package rule.** Because a change set is one reviewable unit, "lower the cost AND add the stipulation justifying it" arrives together, is reviewed together, and is answered together, with no design work required — it falls out of N2.
- **`contractor_legal_name` remains the only `admin-only` catalog key**, with its stated reason (it is the contractor's own legal name). No other field is admin-only by default.

**A staged payment create mints its `pay_` id at STAGE time** so the item has a stable key for coalescing; apply inserts that id and assigns `position = MAX+1` in `seq` order (pure append, so the inline `unique(job_id, position)` is still never transiently violated). A `23505` on that id at apply fails the finalize loudly — at 32¹⁴ ≈ 1.2 × 10²¹ this is the same accepted class of risk §1.2.4 already reasons about for `job_` ids, and it is stated rather than hidden.

**The seam to P3 is exact: `change_items.after` always carries RESOLVED integer cents.** Amount expressions (`=50%`, `remaining`, or whatever P3 designs in their place) are resolved client-side or in the action's validation layer *before* an item is staged. No expression ever reaches the database, so no stored value is ever ambiguous, and the reviewer's diff always shows money as money.

### N14 — Event vocabulary: +3, −2

**ADD (3):**

- **`changes_submitted`** `{ change_set_id, name, description, item_count }` — emitted by FINALIZE, after the item events. **NOT a content change** (the item events already moved `lastContentChangeAt`; counting the wrapper too would double-count). It is the one event the notification layer binds to for "a package is ready for you."
- **`change_set_reviewed`** `{ change_set_id, name, verdicts: {approve, reject, propose}, message, next }` — emitted by `close-review`. Not a content change; the reject/propose *effects* emit their own content events.
- **`title_changed`** `{ old_title, new_title }` — absorbed from B2 fold 1. **IS a content change**: the title prints on the contract and on every invoice, so changing it after both parties are done must revert agreement exactly as money does.

**RETIRE (2):**

- **`field_reviewed`** and **`section_reviewed`** — per-row approve events belonged to the per-row-flag model. The whole set is reviewed at once and `change_set_reviewed` carries the tally; emitting N approve events per review is the churn "the entire session being reviewed at once" exists to remove.

**KEEP:** `field_rejected` and `section_rejected` (N9's stated asymmetry).

**The delta, stated unambiguously — the orchestrator reconciles the totals once, last, after all three peers land:**

- `EVENT_TYPES`: **15 + 3 − 2 = 16**.
- `CONTENT_CHANGE`: **9 + `title_changed` = 10**. (No member is removed: the two reject types stay, and the two retired types were never in it.)
- `DIGEST_EVENTS`: mechanically it must lose the two retired members and gain `changes_submitted` and `change_set_reviewed`; **its final composition is P2's call**, because P2 decides what a digest even is once the package is the unit of notification. This pass asserts only the two removals and the two candidates.
- **B2 fold blocks' count-correction block (17 / 11 / 15 and `restore-section`) is VOID** — see R0.

---

## §2 The flows

Every state and transition, both parties, including every failure path. Copy shown is **intent**, not final wording — CD owns the voice; the meaning each line must carry is what is pinned.

### 2.1 The happy path, end to end

| # | Actor | Act | System effect |
|---|---|---|---|
| 1 | client | clicks **MAKE CHANGES** | `open-editor` → lease held 15 min · no open set → the name/describe screen |
| 2 | client | names *"Changing number of payments"*, describes it | `describe-change-set` → `change_sets` row, state `open` |
| 3 | client | edits three payment rows + one clause | 4 × `stage-change` → 4 `change_items`, `seq` 1–4 · lease refreshed each time |
| 4 | client | (reads for six minutes) | 2 × `keep-editor` → lease refreshed |
| 5 | client | clicks **FINALIZE CHANGES** | `finalize-changes` → truth written · 4 content events + `changes_submitted` · state `submitted` · lease released |
| 6 | admin | is notified (P2) and opens the job | `jobs.get` → `review: { awaiting: 'me', item_count: 4 }` · MAKE CHANGES shows `review_first` |
| 7 | admin | clicks **REVIEW** | `get-change-set` → name, description, submitted_at, 4 items in `seq` order |
| 8 | admin | walks: approve, approve, propose a different date, reject the clause | 4 × `record-verdict`, each with a note |
| 9 | admin | writes the closing message, picks **B — approve the current state** | `close-review` → effects applied · `change_set_reviewed` · set `closed` · lease released · `agreed` event appended |
| 10 | client | reads the responses, agrees | `get-change-set` (verdicts now visible) → `agree` → both agrees postdate the last content change, no submitted set → **status `agreed`** |

### 2.2 Acquiring the editor — every outcome

`POST /api/jobs?_action=open-editor` req `{ job_id }`:

| condition | response |
|---|---|
| no/invalid JWT | `401 unauthorized` |
| client with `setup_required` | `403 setup_required` |
| nonexistent · other-tenant · client on `draft` | `404 not_found` |
| job status ∉ `{draft, negotiating, agreed}` | `423 edit_locked` |
| the other party holds a LIVE lease | `409 editor_busy { held_by, expires_at }` |
| a `submitted` set exists and the caller AUTHORED it | `409 awaiting_their_review { change_set_id, submitted_at, reminded_at }` |
| a `submitted` set exists and the caller is the REVIEWER | `409 review_first { change_set_id, item_count }` |
| ok, no open set | `200 { editor: {…}, change_set: null, stale_dropped: [] }` → the name/describe screen |
| ok, an open set exists, nothing stale | `200 { editor, change_set: {…}, items: [...], stale_dropped: [] }` → **"Continue your editing session?"** |
| ok, an open set exists, some items stale | `200 { …, stale_dropped: [{kind,key,label,reason}] }` → continue-prompt + the named drops |
| ok, an open set existed and EVERY item went stale | `200 { editor, change_set: null, stale_dropped: [...], set_discarded: true }` → "none of your unsent edits still apply" |

**The resume prompt is Sean's §"Attempting Second Change Submission" prompt, and this pass states its reading explicitly**, because the section's title invites a different one. Read the numbered example: *"If party A made changes and then tomorrow wants to make more changes, they should get prompted with 'The other party has not seen and approved your changes yet. You can finish and submit these changes now, or discard them' … Yes = lock access … Discard = no changes to the contract … If yes, as they move through the flow they can see the updates they had made."* Every clause is about work that was never sent: "finish and submit" (so it is unsubmitted), "the other party has not seen" (because nothing reached them), "no changes to the contract" (because nothing was applied), "they can see the updates they had made" (the staged draft repopulates). **So §"Attempting Second Change Submission" IS the resume-draft prompt of §"Easy Return Memory", with copy that names why it matters.** The separate statement in its first line — *"Changes do not 'queue' — instead the status is available when the user logs in"* — is about **submitted** sets, and it is served by `409 awaiting_their_review` plus REMIND. Two states, two prompts, both his.

**Resume copy intent** — *"You have unsent changes here from <date>: «<name>». The other party has not seen them. Continue where you left off, or discard them?"* Buttons: **CONTINUE** (no call — the lease is already held) · **DISCARD EDITS** (`discard-changes`).

### 2.3 Staging — the seven front doors and their shared spine

The existing content-write actions keep their names, request shapes and per-kind validation ladders; **what changes is that they stage instead of writing truth.** Keeping the vocabulary keeps `packet/data-flow.md`, `data.js`, CD's bindings and P3's value layer intact, and localises the change to the layer that actually moved.

| action | stages | kind / op |
|---|---|---|
| `update-fields` | N field values in one call | `field` / `set` × N, `seq` in array order |
| `add-section` | a new section | `section` / `add` |
| `update-section` | title · body · parent · order | `section` / `set` |
| `delete-section` | a section and its subtree | `section` / `remove` (+ `subsumed_keys`) |
| `update` | `total_cents` · `discount_cents` · `title` | `money` / `set` and/or `title` / `set` |
| `upsert-payment` | a schedule row (create or edit) | `payment` / `add` or `set` |
| `delete-payment` | a schedule row | `payment` / `remove` |

Every one of them runs the same spine, in this order: **validate the request** (unchanged per action — catalog `writeAuth`, the `number`/`money`/`date` value-shape gates, `validateSectionBody`'s three §2g token checks, deposit cardinality, `DATE_RE`) → **`requireJobAccess`** → **`stage_change_tx`** (which re-checks the lease and the open set under the jobs-row lock and does the coalescing UPSERT).

Shared failures across all seven: `409 editor_lost` (no live lease), `404 not_found` (no open set — call `describe-change-set` first), `409 parent_staged_for_removal { parent_key }`, `423 edit_locked`. Per-action failures are exactly the ladders already in the guide.

**Response shape, uniform:** `{ ok: true, job_id, change_set_id, item: {…}, item_count, subsumed_keys? }`. Note what is *absent*: no `status` key (staging never changes job status), no `events` array (nothing was evented), no truth row.

### 2.4 FINALIZE and DISCARD

`finalize-changes { job_id }`:

| condition | response |
|---|---|
| no live lease | `409 editor_lost` |
| no open set owned by the caller | `404 not_found` |
| status ∉ `{draft, negotiating, agreed}` | `423 edit_locked` |
| an item's `before` no longer matches truth | `409 stale_draft` → client re-calls `open-editor` for the named drops |
| every item was a net no-op | `422 empty_change_set` — the set stays open |
| the applied schedule would hold two deposits | `409 duplicate_deposit` |
| ok at `draft` | `200 { ok, job_id, status:"draft", change_set:{ state:"closed", item_count }, notified:false }` |
| ok at `negotiating` | `200 { ok, job_id, status:"negotiating", change_set:{ state:"submitted", item_count } }` |
| ok at `agreed` | `200 { ok, job_id, status:"negotiating", … }` — **the ninth transition, sole owner** |

`discard-changes { job_id }` → `200 { ok: true, job_id, discarded_item_count }`. Requires a live lease and an open set owned by the caller. Hard-deletes both, releases the lease, writes no event. *"Discard = no changes to the contract."*

### 2.5 The review walk, screen by screen

**Entry screen** — the set's `name`, `description`, author's display name, `submitted_at`, and the change counter (`item_count`; P3 owns how it distributes across tabs). Sean: *"There is a REVIEW button that opens up a modal that is similar to the contract editor UI."*

**Per item** — the diff (`before` → `after`), the author's optional note if present, and three controls: green check (`approve`), red X (`reject`), orange dot (`propose`). Every one opens the required note field. Sean's post-it *"just popup automatically and demand a response? That seems like it might be more sensible to create the 'negotiation' vibe."* — yes: the note field is present and required, not hidden behind a hover.

**Press-and-hold preview** — *"If you click and hold down the post-it icon, you can preview the previous text in full with the new text removed."* Pure client rendering over `before`/`after`; no call. P3 owns it.

| condition | response |
|---|---|
| caller is not the reviewer of a `submitted` set | `404 not_found` (existence-hiding — the author never learns a verdict early) |
| `verdict` not in `{approve, reject, propose}` · `propose` on a `remove` item | `400 invalid_input { message }` |
| empty note | `422 reasoning_required { item_id, verdict }` |
| ok | `200 { ok, item_id, verdict, verdict_at, remaining }` |

**Close** — `close-review { job_id, change_set_id, message, next }`:

| condition | response |
|---|---|
| any item lacks a verdict | `409 review_incomplete { remaining: [item_id] }` |
| empty closing message | `422 reasoning_required { field: "message" }` |
| `next` not in `{edit, approve}` | `400 invalid_input` |
| ok, `next:'edit'` | `200 { ok, change_set:{state:"closed"}, editor:{ held_by: <caller>, expires_at }, agreed:false }` |
| ok, `next:'approve'`, other party outstanding | `200 { ok, change_set:{state:"closed"}, editor:{held_by:null}, agreed:false, awaiting:"other_party" }` |
| ok, `next:'approve'`, completing assent | `200 { …, status:"agreed", agreed:true, agreed_at }` + `ensureStripeCustomer` + the flip pair |

**What the author sees afterwards.** While `submitted`, `review.items[].verdict*` are NULL for the author — they see what they sent, never a verdict in progress. Once `closed`, `get-change-set` returns every verdict, note, and the closing message, and `jobs.get`'s `last_review` block carries the summary so it is on screen at load. Sean: *"they can see the responses they made in turn with the notes they added. This allows them to directly adapt their changes."*

### 2.6 Waiting, reminding, and the two locked-out banners

**The author of a submitted set** sees: *"Your changes are with <other party> — sent <date>."* plus **REMIND**. `remind { job_id }` → `200 { ok, reminded_at }` · `409 remind_throttled { retry_after_seconds }` · `404 not_found` if they are not the author of a submitted set.

**The party locked out by a live lease** sees: *"<Other party> is making changes right now — the editor frees at <time> if they stop."* They can read everything, open closed sets, and `agree`.

### 2.7 `agree` — every outcome under the new model

| condition | response |
|---|---|
| status `draft` | `400 invalid_input` (a malformed ask) |
| status `signing`+ | `423 edit_locked` |
| a `submitted` set exists that the caller did NOT author | `409 must_review_first { change_set_id, item_count }` |
| the caller holds a lease with a NON-EMPTY open set | `409 unsent_changes { change_set_id, item_count }` |
| the caller holds a lease with an EMPTY open set | the set is deleted and the lease released, then proceed |
| the OTHER party holds a live lease | proceed — un-sent edits do not exist yet |
| a `submitted` set exists that the caller DID author | proceed — *"here is my final"* is coherent |
| assent recorded, other party outstanding/stale | `200 { ok, status:"negotiating", agreed:false, awaiting:"other_party" }` |
| completing assent | `200 { ok, status:"agreed", agreed:true, agreed_at }` + `ensureStripeCustomer` + the flip pair |
| already `agreed` | `200` idempotent success |

### 2.8 Every failure path in one place

Lease: `editor_busy` (someone else has it) · `editor_lost` (mine expired) · `review_first` (answer them first) · `awaiting_their_review` (they have not answered yet). Set: `404 not_found` (no open set) · `422 empty_change_set` · `409 stale_draft` · `409 parent_staged_for_removal`. Review: `409 review_incomplete` · `422 reasoning_required` · `404 not_found` (not your review). Agree: `409 must_review_first` · `409 unsent_changes`. Status: `423 edit_locked` everywhere at `signing`+. Remind: `409 remind_throttled`. Every one of these is in the canonical error table with a live producer (**R3**).

**Crash safety, restated as the guarantee Sean asked for** — *"If they make changes and leave their computer, or exit the tab, or turn off their phone, changes are not sent, but also not lost."* Tab close: the lease expires; items persist; resume prompt. Logout: `end-session` releases the lease; items persist. Crash mid-stage: the item's transaction either committed or did not. Crash mid-FINALIZE: the whole apply is one transaction — either the package landed and is `submitted`, or nothing happened and the set is still `open`. Crash mid-review: verdicts recorded so far persist; effects have not applied; the walk resumes.

---

## §3 The ripple map

Every file and section this fold touches. Each R-block carries **verbatim replacement text** and a **byte-exact anchor** (a unique quoted string from the live document, with the line number it sat on when this pass was written). Old text quoted in the anchors is byte-exact from the current documents.

**⚠ APPLY ORDER — read before the first Edit.** This pass was written against `dev` **mid-fold**: the v8.4.2 onboarding ripple blocks R7(b)–R20 are applied, **R21–R35 are not**, and the `git mv` to `v8_4_2_*` has not run. Two consequences: (a) apply the remaining onboarding blocks and the rename FIRST, then these — the addenda and packet anchors below are quoted from their pre-onboarding-fold text and will have shifted; (b) **re-locate every anchor at apply time by its quoted string, never by its line number.** The line numbers are navigation aids, not addresses.

**Peer boundaries.** P2's blocks (notification/email) and P3's blocks (value/document layer) land in the same fold. Where a block below touches a line a peer also owns, it is marked **[shared with P2]** or **[shared with P3]** and edits only its own clause.

| # | Target (file § section) | What changes |
|---|---|---|
| 0 | `.gate-scratch-b2/B2_FOLD_BLOCKS.md` | Folds 1/2/3/5 + the count block, dispositioned → **R0** |
| 1 | IMPLEMENT § Imminent slice — negotiation settled-decisions | The whole bullet block rebuilt → **R1** |
| 2 | IMPLEMENT § Skeleton — file inventory, `api/jobs.ts` + `_lib` + migration | 21 actions, `editor.ts`, the migration clause → **R2** |
| 3 | IMPLEMENT § Skeleton — canonical error table | 8 new 409s, 1 new 422, 1 retired, 2 restated → **R3** |
| 4 | IMPLEMENT § Skeleton — transition owner table row 4 | Six owners → one → **R4** |
| 5 | IMPLEMENT § Skeleton — transaction story | Six functions → nine, named → **R5** |
| 6 | IMPLEMENT § Skeleton — session-digest paragraph | The trigger moves; P2 owns the rest → **R6** *[shared with P2]* |
| 7 | IMPLEMENT § Skeleton — helper contracts | `editor.ts` + `mintId` prefix → **R7** |
| 8 | IMPLEMENT §1.0.2 `ids.ts` | `IdPrefix` gains `'chg'` → **R8** |
| 9 | IMPLEMENT §1.0.4 `events.ts` | +3 / −2, `CONTENT_CHANGE` 10 → **R9** *[shared with P2]* |
| 10 | IMPLEMENT §1.2.0 — the Slice-1 migration | The whole SQL rebuilt → **R10** |
| 11 | IMPLEMENT §1.2.1 — import contracts | New signatures → **R11** |
| 12 | IMPLEMENT §1.2.2 — file head + dispatcher | 21 cases, new SQLSTATE map → **R12** |
| 13 | IMPLEMENT §1.2.3 `get` | `editor` / `review` / `last_review` / `draft_set` → **R13** |
| 14 | IMPLEMENT §1.2.3b `list` | B2 fold 2's signals, rewritten → **R14** |
| 15 | IMPLEMENT §1.2.6 | `update-fields` stages · `review-change` retired · `agree` rebuilt → **R15** |
| 16 | IMPLEMENT §1.2.7 | The three section actions stage → **R16** |
| 17 | IMPLEMENT — NEW §1.2.10 | The editor + change-set + review actions, complete → **R17** |
| 18 | IMPLEMENT §1.2.8 | What the phase does not do → **R18** |
| 19 | IMPLEMENT — NEW §1.2.11 | Verification for the new spine → **R19** |
| 20 | IMPLEMENT Phase 1.3 | Money/schedule parity + staging → **R20** |
| 21 | IMPLEMENT §1.4.e `end-session` | Releases the lease → **R21** *[shared with P2]* |
| 22 | IMPLEMENT §1.5.5 + a new editor-heartbeat note | The 4-minute heartbeat is CD's shell requirement → **R22** |
| 23 | IMPLEMENT § Execution-time verifies | Retire 2 probes, add 4 → **R23** |
| 24 | `packet/data-flow.md` | Entities, actions, server rules → **R24** *[shared with P2, P3]* |
| 25 | `packet/brief.md` | The KILL list's turn-taking line + Surfaces 5/7 → **R25** *[shared with P3]* |
| 26 | `v8_4_1_ADDENDUM_DESIGN.md` | Surfaces 5/6/7 + the surfaces inventory → **R26** *[shared with P3]* |
| 27 | `v8_4_1_ADDENDUM_TESTING.md` | Which steps die, which are authored → **R27** |
| 28 | `assets/docs/CONTRACT_PAYMENTS.md` | Core Innovation, lifecycle, data model → **R28** |
| 29 | `REVERSE_GAPS.md` | Entry 2 CLOSES → **R29** |
| 30 | `packet/data.js` | Mock parity for the spine → **R30** *[shared with P2, P3]* |

---

### R0 — `.gate-scratch-b2/B2_FOLD_BLOCKS.md`: dispositioning folds 1, 2, 3 and 5 (and voiding the count block)

**This block writes nothing into `.gate-scratch-b2/` — that file is a scratch record and stays as it is.** It records the disposition so the orchestrator applies the right halves and drops the rest, and so a later reader never applies a superseded block.

**Fold 1 — job title edit path. PARTIALLY ABSORBED.**
- **KEPT:** the decision that `title` is editable and is a CONTENT change (it prints on the contract and every invoice); the new event type **`title_changed { old_title, new_title }`** placed after `money_changed` in both `EVENT_TYPES` and `CONTENT_CHANGE` (**R9**); the composer's `title` draft case (**P2's**, verbatim reusable — the coalescing shape `{first_old, last_new}` is unchanged).
- **DROPPED:** the `update_job_tx` SQL function **wholesale**, its revoke/grant signature change, and the `moneyUpdate → updateJob` TS rename. Reason: fold 1 puts `title` on an `update` action that is **admin-only and writes truth**; under N13 `update` is either-party, and under N6 it writes nothing — it stages. Its RUN-GREEN probe **B1** (title written · `title_changed` emitted · same-title save is a no-op · money+title = two content events, one revert) is preserved as behaviour and re-proved by **R19**'s V-E7 against the new apply path.
- **Fold 1's ripple list** (owner-table row 4, the skeleton content-change list, §1.2.8's "no money writes" bullet, Phase 1.3's header, `data-flow.md:95`, `brief.md:307`, ADDENDUM_DESIGN Surface 6 line 72, `data.js` `updateMoney`, TESTING step 12) is **superseded by R4, R9, R18, R20, R24, R25, R26, R27, R30** — do not apply it separately.

**Fold 2 — the admin list's "what needs me today?" signals. PARTIALLY ABSORBED.**
- **KEPT VERBATIM:** the `clientNames(sb, clientIds)` helper (nothing to do with review state); the "THREE reads total, never per-row" posture; the `viewer_agreed` predicate and its `created_at`-fallback clock; the pick-list discipline that keeps `created_at` out of the envelope.
- **REPLACED:** `pending_for_viewer` (an int count of flagged rows) — the rows it counted no longer carry flags. Its successor is four keys computed from ONE query against `change_sets` plus the existing `jobs` lease columns. **R14** carries the full replacement.
- **NOT MINE, leave as drafted:** `has_signed_in` on `list-clients` / `get-client` (onboarding's domain) and its `last_sign_in_at` probe.
- The fold's note that §1.2.3b's "the ONE role-shaped exception" pin must name **two** admin-only keys stands, and **R14** re-words it.

**Fold 3 — `pending_changes_for` on `jobs.get`. SUPERSEDED WHOLESALE.**
- **DROPPED:** the 7th SQL function, its `distinct on` walk over `events`, its `pending_changes` envelope key, and the `flagged`/`newest` CTEs. Its RUN-GREEN probe **B5** proved a mechanism that no longer has a job.
- **The requirement it served SURVIVES and is met natively:** "a flagged row must carry its old→new and its reasoning even when the job's history has outrun `jobs.get`'s 50-event window." Under the change-set model the pending changes ARE `change_items` rows, each holding its own complete `before` and `after` — no events join, no window, no `distinct on`, and PostgREST can express the query. **R13** replaces the key with the `review` pointer + `get-change-set`.
- **B7's pinned key set does NOT become 11.** **R13** pins it at **14**.

**Fold 5 — `delete-section` reasoning + `restore-section`. SUPERSEDED, with its mechanism harvested.**
- **DROPPED:** "reasoning is required ALWAYS on delete." Its stated premise — *"a delete leaves no row to carry a review flag, so the event's reasoning is the other party's ONLY account of why a clause is gone"* — is dissolved: a staged delete is a first-class `change_items` row whose `before` holds the full snapshot, which the reviewer walks and must answer with a required note. The author's note stays optional everywhere (N9).
- **DROPPED:** the `restore-section` action, its `p_op = 'restore'` branch, the new SQLSTATE `P409N`, the canonical row `409 not_restorable`, the event type `section_restored`, and its addition to `review_reject_tx`'s run-walk (that function is retired entirely). Reason: un-deleting is now two ordinary paths — an author un-stages (`unstage-change`), and a reviewer rejects the `remove` item.
- **HARVESTED — the RUN-GREEN restore mechanism is reused verbatim** as the reject effect for a `('section','remove')` item in `close_review_tx` (**R10**): re-insert the row and its children from the snapshot; **if the recorded parent has since been deleted, restore at top level with `reparented_to_top: true` rather than failing**, because a dead end there would strand the snapshot permanently. Probes **B3** (parent + both children return) and **B4** (rejecting a restore removes the row) map onto **R19**'s V-E5.

**The COUNT CORRECTION block (17 / 11 / 15 / 15 actions / 7 functions) is VOID.** It was computed against `title_changed` + `section_restored` with nothing retired. The current delta is **N14**: `EVENT_TYPES` 16, `CONTENT_CHANGE` 10, `DIGEST_EVENTS` P2's, `api/jobs.ts` **21 actions**, Slice-1 SQL functions **9** (+ two internal helpers, uncounted). The orchestrator reconciles once, last, after all three peers land.

**Peers' small notes at the block's tail (mock failures should `throw ApiError`; drop `job_id` from the mock's field/section/event rows) SURVIVE unchanged** — they are mock hygiene, untouched by this pass. Apply them with **R30**.

---

### R1 — IMPLEMENT § Imminent slice: the negotiation settled-decisions block

**Anchor** (line 116, unique): `**Settled decisions — negotiation / change-flag flow:**`

Replace that heading line **and the nine bullets that follow it** — i.e. everything from that line through the bullet ending `Section add/edit/delete uses the same flag/review mechanic.` (line 124, immediately before the line beginning `- **Contract-field catalog**: **29 keys**`) — with:

```markdown
**Settled decisions — the contract-editing spine (design pass v8.4.3):**
- **The editor is a LEASE on the job, first-come and symmetric.** `jobs` carries `edit_lock_by` / `edit_lock_acquired_at` / `edit_lock_expires_at`; acquisition is ONE conditional UPDATE (`where … and (edit_lock_by is null or edit_lock_by = actor or edit_lock_expires_at <= now())`), so two simultaneous MAKE CHANGES clicks cannot both win. The lease runs **15 minutes**, is refreshed by every staged write and by a 4-minute `keep-editor` heartbeat, and **expires on its own** — no client beacon is ever depended on (explicit releases exist on finalize/discard/close-review/end-session, and every one is an optimisation). No role priority, no force-unlock: the admin has no precedence, and the 15-minute ceiling IS the recovery path.
- **The package IS the editing session.** A change set carries a **name** (3–4 words) and a **description** (~2 sentences), both required and both collected on the FIRST modal screen, BEFORE the edits — intent reaches the reviewer ahead of evidence. `open-editor` takes the lease; `describe-change-set` creates the set.
- **Nothing is transmitted until FINALIZE (the hard submission gate).** Every content write stages into `change_items` — one row per touched target, coalesced on `(change_set_id, target_kind, target_key)`, `seq` = first-touch order, `before` and `after` both FULL comparable snapshots. Tab close, logout, crash: nothing sent, nothing lost. `finalize-changes` applies the whole set to truth in ONE transaction, emits each item's normal content event (with additive `change_set_id` + the author's optional `note`), emits `changes_submitted`, flips the set to `submitted`, and releases the lease.
- **`pending_review_by` is RETIRED — the column is dropped from both tables.** The whole set is reviewed at once, in the order the changes were made. Review state is ONE row: a `change_sets` row in state `submitted`. Two partial unique indexes are the "changes do not queue" rule as database facts — `unique (job_id, author) where state='open'` and `unique (job_id) where state='submitted'`.
- **A job is in exactly one of three editing states**: IDLE (no lease, no submitted set) · EDITING (a live lease is held) · REVIEW-PENDING (a submitted set awaits its reviewer). While a set is `submitted`, its AUTHOR cannot re-take the editor (`409 awaiting_their_review`, with REMIND as their only move) and the REVIEWER can only reach the editor THROUGH the review (`409 review_first`; the review's terminal A toggle is the sanctioned door).
- **The review walk**: `get-change-set` presents the name, description, author and submitted-at, then the items in `seq` order. Three verdicts — **approve** · **reject** (restore `before`) · **propose** (write the reviewer's value; not offered on a `remove`) — each recorded incrementally by `record-verdict` with a **REQUIRED note**, effects applied atomically by `close-review` together with a **REQUIRED closing message**. `close-review` emits ONE `change_set_reviewed` and takes the exclusive terminal toggle `next: 'edit' | 'approve'`: **edit** keeps the lease for the reviewer's own new set; **approve** releases it and appends the reviewer's `agreed`.
- **There is no reply change set.** The author READS the responses (`get-change-set` once the set is `closed`; `jobs.get`'s `last_review` block on load) and answers by editing again. That is Sean's loop verbatim — approve → they change → accept → approve again → they change → reject with feedback → … — with no round limit and no end case.
- **Authoring notes are OPTIONAL; review notes are REQUIRED.** `422 reasoning_required` no longer fires on counter-edits; its producers are `record-verdict` (`{item_id, verdict}`) and `close-review` (`{field:'message'}`). The bare-click APPROVE (`agree`) still never requires commentary — it is a different act on a different surface.
- **The stale-draft collision is invalidate-and-NAME, never merge.** On resume, any staged item whose `before` no longer matches truth is DROPPED and named with its reason (`target_gone` / `target_moved` / `target_exists`); if every item goes stale the set is deleted. `finalize-changes` re-runs the check as a fail-loud `409 stale_draft`.
- **The ninth transition has ONE owner: `finalize-changes`.** Staging never writes truth, so opening an editor and abandoning it cannot disturb an `agreed` contract. `close-review` cannot revert either — a job with a submitted set is never `agreed`.
- **Negotiation parity is implemented here**: `update` (money **and `title`**), `upsert-payment` and `delete-payment` are **either-party** staged changes, reviewable as ordinary items with a diff, a note and a verdict. A change may be a PACKAGE (lower the cost AND add the stipulation justifying it) reviewed as one unit — that falls out of the change set with no extra design. `contractor_legal_name` remains the ONLY `admin-only` catalog key, with its stated reason.
- **`draft` runs the identical machinery** (ONE editor, ONE code path — Sean 2026-07-29). The lease is uncontended, nothing is sent, and FINALIZE auto-**closes** the set instead of leaving it `submitted` (there is no counterparty to review, and leaving it submitted would lock the admin out of his own draft). `open-to-client` is the notification of everything that happened in `draft`.
- **Nested sections**: `contract_sections` remains a 2-tier tree stored as ROWS — `parent_key` null = top-level, else the parent's key; sibling order `(position, section_key)` within a tier; numbering (`1.` / `1.1`) COMPUTED, never stored. Placement is INTENT: staged items carry `after_key` (the key of the preceding sibling, `null` = first) and `section_place` resolves it to an integer position AT APPLY TIME; the order-preserving tier re-space is still NOT a content change. Parent deletes still cascade in one `section_deleted` event; a staged `remove` subsumes staged items on its descendants.
- **"Done making edits"**: the wire action stays `agree`; the SURFACE language is "I'm done making edits" / "You're done — waiting on <other party>" / "Both parties are done — ready to finalize". `agree` rejects `409 must_review_first` when a submitted set awaits the caller, and `409 unsent_changes` when the caller holds a non-empty open set (an EMPTY open set is deleted and the lease released, then the agree proceeds).
- **Stale-agree CLOSED**: `agreed ⟺` both parties have an `agreed` event postdating the last content change (the content-change set — ONE definition in `events.ts`) AND **no `submitted` change set exists on the job**.
- **Edit-lock**: writable in `draft` (admin) + `negotiating` (both); FINALIZE at `agreed` reverts `agreed → negotiating`; `signing`+ hard-rejects `423` — so PDFs always render a write-frozen, both-assented contract.
- `open-to-client` is admin-only `draft → negotiating` + the invite email; clients never see `draft` jobs.
- **Two-door variable editing (a UI composition, ZERO new write paths)**: a values MODAL presents every negotiable number up front and the sections view carries every `{{field}}` as an inline value chip — BOTH doors submit through the SAME staging actions, so items/coalescing/review/notification fire with no special-casing.
```

---

### R2 — IMPLEMENT § Slice-1 PINNED SKELETON: the file inventory

**(a) Anchor** (line 136, unique): `- \`api/jobs.ts\` — NEW; **14 actions**:`

Replace that whole bullet with:

```markdown
- `api/jobs.ts` — NEW; **21 actions**: `get` · `list` · `create` · `open-to-client` · `update` · `upsert-payment` · `delete-payment` · `update-fields` · `agree` · `add-section` · `update-section` · `delete-section` · `cancel` · **`open-editor`** · **`keep-editor`** · **`describe-change-set`** · **`unstage-change`** · **`finalize-changes`** · **`discard-changes`** · **`remind`** · **`get-change-set`** · **`record-verdict`** · **`close-review`**. (`review-change` is RETIRED with the per-row flag model, design pass v8.4.3 — `record-verdict` + `close-review` replace it; `list` is the client-portal jobs index. The seven content-write actions no longer write truth: they STAGE into the caller's open change set, and `finalize-changes` is the sole writer.)
```

*(Count check for the orchestrator: the list names 23 identifiers because `get` and `get-change-set` are both reads and `open-editor`/`keep-editor` are one lease pair; the **21** is the dispatcher's case count after `review-change` retires — reconcile it against §1.2.2's switch in R12 rather than counting prose.)*

**(b) Anchor** (line 140, unique substring): `` NEW: `ids.ts`, `contract-fields.ts`, `contract-sections-library.ts`, `events.ts`, `money.ts`, `email.ts` (transport), ``

In the `api/_lib/` bullet, replace that substring with:

```markdown
NEW: `ids.ts`, `contract-fields.ts`, `contract-sections-library.ts`, `events.ts`, `money.ts`, `editor.ts` (§1.0.9b — the contract-editing spine's constants and pure helpers: `EDITOR_LEASE_MINUTES`, `EDITOR_HEARTBEAT_MINUTES`, `REMIND_THROTTLE_HOURS`, `NOTE_MAX`, `CHANGE_SET_NAME_MAX`, `CHANGE_SET_DESC_MAX`, `TARGET_KINDS`, `comparableKeys`, `leaseExpiresAt`, `leaseIsLive`, `remindCutoffIso`, `remindRetryAfterSeconds`, and `itemLabel`; runtime-import-free, and deliberately holding no TS twin of the SQL `truth_snapshot` / `comparable`), `email.ts` (transport),
```

**(c) Anchor** (line 146, unique substring): `**table shape changes are exactly fourteen additive nullable columns**`

Replace the whole `supabase/migrations/` clause — from `` `supabase/migrations/` — ONE additive Slice-1 migration `` through the end of that sentence — with:

```markdown
`supabase/migrations/` — ONE Slice-1 migration (SQL functions for the transaction story + the session-digest tracking columns + the onboarding/auth-token columns + the **contract-editing spine**, design pass v8.4.3). **Table shape changes: seventeen additive nullable columns** — `jobs.admin_last_notified_at`, `jobs.client_last_notified_at`, **`jobs.edit_lock_by`**, **`jobs.edit_lock_acquired_at`**, **`jobs.edit_lock_expires_at`**, `contract_sections.parent_key` with its two constraints, **ten on `clients`** and **one on `email_log`** — **TWO NEW TABLES** (`change_sets`, `change_items`, both RLS-enabled with no policies, both with `moddatetime` triggers) — **TWO DROPPED COLUMNS** (`contract_fields.pending_review_by`, `contract_sections.pending_review_by`; the shipped tables are empty, so the drop is clean) — plus **three partial unique indexes** on the token hashes and `svix_id` and **two more** on `change_sets` (one-open-per-author, one-submitted-per-job).
```

---

### R3 — IMPLEMENT § Skeleton: the canonical error table

**(a) Anchor** (line 156, the whole 409 line, unique opener): `- **409 \`must_be_draft\`** (open-to-client on non-draft)`

Replace that entire line with:

```markdown
- **409 `must_be_draft`** (open-to-client on non-draft) · **409 `must_review_first`** (`agree` while a `submitted` change set awaits the caller's review; detail: `{change_set_id, item_count}`) · **409 `unsent_changes`** (`agree` while the caller holds a lease over a NON-EMPTY open set — finish or discard first; detail: `{change_set_id, item_count}`) · **409 `row_not_pending`** (edit/delete a non-`pending` payment row) · **409 `duplicate_deposit`** (a second `kind='deposit'` row — re-checked across the post-apply schedule at FINALIZE) · **409 `not_cancellable`** (cancel on `complete`) · **409 `email_in_use`** (create-client duplicate email — GoTrue duplicate OR a pre-existing `clients` row) · **409 `setup_already_completed`** (`resend-setup-link` on a client whose `setup_completed_at` is set) · **409 `editor_busy`** (the OTHER party holds a live editor lease; detail: `{held_by, expires_at}` — the locked-out surface renders the free-at time) · **409 `editor_lost`** (a staging/finalize/discard call without a live lease of your own — it expired; no detail; the UI says "your editing session timed out — your draft is saved") · **409 `review_first`** (the REVIEWER calls `open-editor` while a `submitted` set awaits them — the review's terminal A toggle is the door; detail: `{change_set_id, item_count}`) · **409 `awaiting_their_review`** (the AUTHOR of a `submitted` set calls `open-editor`; detail: `{change_set_id, submitted_at, reminded_at}` — REMIND is their move) · **409 `parent_staged_for_removal`** (staging under a section already staged for removal; detail: `{parent_key}`) · **409 `stale_draft`** (FINALIZE's fail-loud staleness guard; **no detail by design** — the client re-calls `open-editor`, which rebases and NAMES every drop) · **409 `review_incomplete`** (`close-review` with unverdicted items; detail: `{remaining:[item_id]}`) · **409 `remind_throttled`** (a second REMIND inside 24h; detail: `{retry_after_seconds}`).
```

**(b) Anchor** (line 157, the whole 422 line, unique opener): `- **422 \`reasoning_required\`** — counter-edit or reject without a non-empty \`reasoning\``

Replace that entire line with:

```markdown
- **422 `reasoning_required`** — a review verdict without a non-empty note (detail: `{item_id, verdict}`) or a `close-review` without a non-empty closing message (detail: `{field:"message"}`). **Authoring notes are OPTIONAL** (design pass v8.4.3 — the author's per-change note is Sean's optional post-it; the package's required name+description is what carries intent); the requirement attaches to the REVIEW flow, which is the only place a note answers someone. · **422 `empty_change_set`** — `finalize-changes` when every staged item turned out to be a net no-op against current truth; the set stays `open` and nothing is sent. · **422 `invalid_parent`** — nonexistent parent, depth-2 violation, self-parent, or demoting a parent that has children (detail: `{section_key?, parent_key}`).
```

**(c) Anchor** (line 163, unique substring): `**\`request-password-reset\` NEVER errors on a miss**`

Immediately BEFORE that sentence, insert into the table notes:

```markdown
**`409 no_rejectable_change` is RETIRED** — its producer (`review-change` reject over per-row flags) no longer exists; a reject is now a verdict on a `change_items` row, and a verdict on an item that is not in the caller's submitted set is `404 not_found` (existence-hiding, so the author never learns a verdict early). **`423 edit_locked` and `409 editor_busy` are different things and must never be conflated**: `edit_locked` is the STATUS freeze (`signing`+, and it is uniform across fields, sections, money and schedule), `editor_busy` is the LEASE being held by the other party at `negotiating`. 
```

---

### R4 — IMPLEMENT § Skeleton: the transition owner table, row 4

**Anchor** (line 172, unique): `| 4 | \`agreed\` → \`negotiating\` | ANY content write`

Replace that whole table row with:

```markdown
| 4 | `agreed` → `negotiating` | `finalize-changes` — **the SOLE owner** (design pass v8.4.3): staging never writes truth, so it never reverts; `close-review` never reverts either, because a job carrying a `submitted` set is never `agreed` |
```

---

### R5 — IMPLEMENT § Skeleton: the transaction story

**Anchor** (line 179, unique substring): `atomic by construction, SIX in the one Slice-1 migration:`

Replace from that substring through `` `cancel_job_tx` (bulk-void + event + status). `` with:

```markdown
atomic by construction, **NINE** in the one Slice-1 migration: `create_job_with_seed` (job row + 24 catalog field seeds + 24 section seeds + `job_created` event) · **`acquire_editor_tx`** (the lease's conditional UPDATE + the resume rebase, in one unit — so nothing can edit while a stale draft is being invalidated) · **`describe_change_set_tx`** (lease guard + the set's create-or-update upsert) · **`stage_change_tx`** (lease + open-set guard + the coalescing UPSERT + the op-transition table + descendant subsumption) · **`unstage_change_tx`** · **`finalize_change_set_tx`** (staleness pass + no-op drop + the whole apply in `seq` order + every content event + `changes_submitted` + the set flip + the lease release + the ninth transition) · **`discard_change_set_tx`** · **`close_review_tx`** (every verdict's effect in `seq` order + `change_set_reviewed` + the set flip + the `next` toggle's lease/agree outcome) · `cancel_job_tx` (bulk-void + event + status + lease clear + set cleanup). Two INTERNAL helpers are called only from inside those functions and are not RPC-exposed: `section_place` (intent → position, with the order-preserving tier re-space) and `truth_snapshot` (the comparable state of one target).
```

---

### R6 — IMPLEMENT § Skeleton: the session-digest paragraph *[shared with P2 — edit only the trigger clause]*

**Anchor** (line 181, unique opener): `**Session-digest mechanism (gap 1.5 policy is settled; the AUTHORED mechanism is Phase 1.4.e — this paragraph mirrors it):**`

Insert this sentence IMMEDIATELY AFTER that anchor phrase, before `change-review notifications send ONCE per editing session per party per job.`:

```markdown
⚠ **The TRIGGER moved (design pass v8.4.3): the unit of notification is now the PACKAGE, not the wall-clock session.** Nothing is transmitted until `finalize-changes`, so the three things worth notifying on are `changes_submitted` (a package is ready for you), `change_set_reviewed` (your package was answered) and `remind`. Whether the `jobs.*_last_notified_at` columns, the `end-session` beacon path and the daily cron sweep survive, are repurposed, or retire is the notification design pass's decision and is not pre-empted here; what IS settled is that no email may fire for an unsent edit, and that `end-session` additionally releases any editor lease the caller holds (§1.4.e).
```

---

### R7 — IMPLEMENT § Skeleton: helper contracts

**Anchor** (line 185, unique substring): `` `mintId(prefix)` = Crockford alphabet `0123456789abcdefghjkmnpqrstvwxyz`, body length 14, CSPRNG, `<prefix>_<body>`, unique-violation retry (bounded); ``

Replace that substring with:

```markdown
`mintId(prefix)` = Crockford alphabet `0123456789abcdefghjkmnpqrstvwxyz`, body length 14, CSPRNG, `<prefix>_<body>`, prefixes `cus | job | pay | chg`, unique-violation retry (bounded); `EDITOR_LEASE_MINUTES` (15) / `EDITOR_HEARTBEAT_MINUTES` (4) / `REMIND_THROTTLE_HOURS` (24) / `NOTE_MAX` (2000, the ONE bound for all three note-shaped fields) / `CHANGE_SET_NAME_MAX` (60) / `CHANGE_SET_DESC_MAX` (600) / `TARGET_KINDS` / `comparableKeys(kind)` / `leaseExpiresAt()` / `leaseIsLive(job)` / `remindCutoffIso()` / `remindRetryAfterSeconds(remindedAt)` / `itemLabel(item, entry?)` in `editor.ts` (§1.0.9b — ONE definition each; the module is runtime-import-free so §1.0.10's type-stripping spot-check can load it, and it holds **no** TypeScript twin of `truth_snapshot` / `comparable`, which are Postgres functions read under a lock only the transaction holds — `comparableKeys` describes the negotiated key set per kind, it does not re-read truth. `itemLabel` renders a change item as human text — catalog label, section title, "Project pricing", "Project name", or the payment's milestone — and is the ONE place the review list, the console, the stale-drop prompt and the notification layer read it from, so a raw key can never print; its body is authored by the notification amendment's P2-R39);
```

---

### R8 — IMPLEMENT §1.0.2 `api/_lib/ids.ts`

**(a) Anchor** (line 430, unique substring): `format \`<prefix>_<body>\`, prefixes \`cus | job | pay\`.`

Replace with:

```markdown
format `<prefix>_<body>`, prefixes `cus | job | pay | chg` (`chg_` is the change set's id — design pass v8.4.3).
```

**(b) Anchor** (line 441, unique): `export type IdPrefix = 'cus' | 'job' | 'pay';`

Replace with:

```ts
export type IdPrefix = 'cus' | 'job' | 'pay' | 'chg';   // chg_ = a change set (design pass v8.4.3)
```

---

### R9 — IMPLEMENT §1.0.4 `api/_lib/events.ts` *[shared with P2 — P2 owns `DIGEST_EVENTS`'s final composition]*

**(a) Anchor** (line 669, unique opener): `The vocabulary is **15 types**: it includes **\`section_reviewed\`**`

Replace that whole paragraph (through `the two reject events ARE (they change the contract text back).`) with:

```markdown
The vocabulary is **16 types** (design pass v8.4.3: **+3** `changes_submitted`, `change_set_reviewed`, `title_changed`; **−2** `field_reviewed`, `section_reviewed`). The two per-row review events are RETIRED with the per-row flag model — the whole set is reviewed at once and `change_set_reviewed` carries the tally, so emitting N approve events per review is exactly the churn "the entire session being reviewed at once" exists to remove. **`field_rejected`/`section_rejected` are KEPT**, deliberately and narrowly: fields and sections are the two kinds whose reversal restores *text*, which every downstream render must distinguish from an ordinary edit; a money/title/payment reversal is a value move whose old→new already tells the whole story, so it emits its plain content event with an additive `rejected_item_id`. `changes_submitted` and `change_set_reviewed` are **wrappers, NOT content changes** — each item already emitted its own content event inside the same transaction, and counting the wrapper too would double-count `lastContentChangeAt`. `title_changed` **IS** a content change: the title prints on the contract and on every invoice, so changing it after both parties are done must revert agreement exactly as money does.
```

**(b) Anchor** (line 690, unique): `//   section_reviewed  { section_key, reviewed_change_by, title }`

Replace the two payload-comment lines `//   field_reviewed    { field_key, reviewed_change_by, value }` (line 682) and `//   section_reviewed  { section_key, reviewed_change_by, title }` (line 690) — delete both — and insert, immediately after the `//   status_changed    { from, to }` line (line 699):

```ts
//   title_changed        { old_title, new_title }
//   changes_submitted    { change_set_id, name, description, item_count }
//   change_set_reviewed  { change_set_id, name, verdicts: {approve, reject, propose},
//                          message, next }
// Every content event emitted by finalize_change_set_tx / close_review_tx additionally
// carries `change_set_id`, and (author's optional post-it) `note` when one was written;
// a reject effect additionally carries `rejected_item_id`. These are ADDITIVE payload
// keys on the existing shapes — no consumer that ignores them breaks.
```

**(c) Anchor** (line 702, unique): `export const EVENT_TYPES = [`

Replace the whole `EVENT_TYPES` array literal (lines 702–718) with:

```ts
export const EVENT_TYPES = [
  'job_created',
  'opened_to_client',
  'field_changed',
  'field_rejected',       // a reject effect on a field (a content change)
  'section_added',
  'section_changed',
  'section_deleted',
  'section_rejected',     // a reject effect on a section (a content change)
  'money_changed',
  'title_changed',        // the job title — prints on the contract AND every invoice
  'payment_upserted',
  'payment_deleted',
  'changes_submitted',    // FINALIZE — the package wrapper; NOT a content change
  'change_set_reviewed',  // close-review — the verdict tally + closing message; NOT a content change
  'agreed',
  'status_changed'
] as const;
```

**(d) Anchor** (line 731, unique): `export const CONTENT_CHANGE = [`

Replace the `CONTENT_CHANGE` block's leading comment and array (lines 723–742) with:

```ts
// The content-change set: events that count as a substantive change of the
// contract. LOAD-BEARING for the agree predicate (an agree must postdate the
// newest of these) and for the agreed → negotiating revert. THE definition,
// TEN members: payment_upserted/payment_deleted are in per E1 (the schedule
// prints in the signed contract); field_rejected/section_rejected are in
// because a reject changes the contract text BACK; title_changed is in because
// the title prints on the contract and on every invoice (design pass v8.4.3).
// The two WRAPPERS — changes_submitted, change_set_reviewed — are deliberately
// OUT: each item already emitted its own content event inside the same
// transaction, so counting the wrapper would double-count. Agrees and status
// changes are not content changes.
export const CONTENT_CHANGE = [
  'field_changed',
  'section_added',
  'section_changed',
  'section_deleted',
  'money_changed',
  'title_changed',
  'payment_upserted',
  'payment_deleted',
  'field_rejected',
  'section_rejected'
] as const satisfies readonly EventType[];
export const CONTENT_CHANGE_SET: ReadonlySet<string> = new Set(CONTENT_CHANGE);
```

**(e) `DIGEST_EVENTS` (lines 744–758) — P2's block.** This pass asserts only the mechanical delta: `'field_reviewed'` and `'section_reviewed'` MUST leave (the types no longer exist and the `satisfies readonly EventType[]` check would fail to compile), and `'changes_submitted'` / `'change_set_reviewed'` are the two candidates that replace them. The final composition, the count, and the build-time `node` guard are P2's.


---

### R10 — IMPLEMENT §1.2.0: the Slice-1 migration

The migration keeps its name (`v8_slice1_negotiation_tx`) and its one-file discipline. Four edits, all inside the existing SQL fence that begins `-- Slice 1: transaction story (PINNED SKELETON) + session-digest tracking columns` (line 3601).

**(a) Anchor** (line 3585, unique opener): `One additive migration: table-shape changes are exactly fourteen additive nullable columns`

Replace that whole paragraph (through `` `update_money_tx` · `cancel_job_tx`. Generate the file with the repo's own convention (the CLI stamps the UTC timestamp prefix): `` ) with:

```markdown
One migration. **Seventeen additive nullable columns** — two on `jobs` (digest tracking), **three more on `jobs` (the editor lease)**, `contract_sections.parent_key` with its two constraints, ten on `clients` and one on `email_log`. **Two NEW tables** — `change_sets` and `change_items` (the contract-editing spine, design pass v8.4.3), both RLS-enabled with no policies and both carrying `moddatetime` triggers. **Two DROPPED columns** — `contract_fields.pending_review_by` and `contract_sections.pending_review_by`; both shipped tables are EMPTY (no job has ever been created — Slice 0 shipped the schema only), so the drop is clean and carries its CHECK away with it. **Five partial unique indexes** (two token hashes, `svix_id`, one-open-set-per-author, one-submitted-set-per-job). And **NINE** Postgres functions called via `serviceClient().rpc(...)`: `create_job_with_seed` · `acquire_editor_tx` · `describe_change_set_tx` · `stage_change_tx` · `unstage_change_tx` · `finalize_change_set_tx` · `discard_change_set_tx` · `close_review_tx` · `cancel_job_tx`, plus three INTERNAL helpers never exposed to RPC (`section_place`, `truth_snapshot`, `apply_target`). **RETIRED with the per-row flag model** (design pass v8.4.3): `update_fields_tx`, `section_write_tx`, `review_reject_tx`, `update_money_tx` — their truth-writing bodies move into `apply_target`, which `finalize_change_set_tx` and `close_review_tx` both drive. Generate the file with the repo's own convention (the CLI stamps the UTC timestamp prefix):
```

**(b) Anchor** (line 3596, unique substring): `` `P0423` → 423 `edit_locked` · `P0404` → 404 `not_found` · `P0409` → 409 `not_cancellable` · `P0422` → 422 `invalid_parent` · `P422R` → 422 `reasoning_required` ``

Replace from that substring through the end of the sentence (`supabase-js surfaces each as \`error.code\`.`) with:

```markdown
`P0423` → 423 `edit_locked` · `P0404` → 404 `not_found` · `P0409` → 409 `not_cancellable` · `P0422` → 422 `invalid_parent` · `P422R` → 422 `reasoning_required` · `P409B` → 409 `editor_busy` · `P409L` → 409 `editor_lost` · `P409V` → 409 `review_first` · `P409W` → 409 `awaiting_their_review` · `P409U` → 409 `unsent_changes` · `P409I` → 409 `review_incomplete` · `P409S` → 409 `stale_draft` · `P409P` → 409 `parent_staged_for_removal` · `P409D` → 409 `duplicate_deposit` · `P409T` → 409 `remind_throttled` · `P422E` → 422 `empty_change_set`. (`P409R` → `409 no_rejectable_change` is RETIRED with `review_reject_tx`.) Every code is exactly five characters from `[0-9A-Z]`, as SQLSTATE requires. supabase-js surfaces each as `error.code`. **No custom raise carries a structured `detail`** — the friendly `{…}` detail on every one of these comes from the TS pre-check, and the two cases where TS cannot pre-compute it (`P409S`, `P409I`) are deliberately detail-free on the wire with a named re-read path, so nothing depends on PostgREST's unverified `details` passthrough.
```

**(c) Insert the new DDL.** Anchor (line 3660, unique): `alter table contract_sections add column parent_key text;`

Immediately AFTER the three `contract_sections` statements that follow it (i.e. after the `contract_sections_no_self_parent` CHECK, line 3666), insert:

```sql
-- ===========================================================================
-- THE CONTRACT-EDITING SPINE (design pass v8.4.3)
-- ===========================================================================

-- The editor LEASE. One job holds at most one lease by construction, so it is
-- three columns on jobs rather than a table — and the jobs row is already the
-- serialization point every compound write takes `for update`. The lease
-- EXPIRES ON ITS OWN: nothing in this system depends on a client telling us it
-- was released (explicit releases exist on finalize/discard/close-review/
-- end-session and are optimisations, never dependencies). Acquisition is ONE
-- conditional UPDATE — never check-then-act — so two simultaneous MAKE CHANGES
-- clicks cannot both win. Symmetric and first-come: no role priority, no
-- force-unlock, and the 15-minute ceiling IS the recovery path.
alter table jobs add column edit_lock_by text check (edit_lock_by in ('admin','client'));
alter table jobs add column edit_lock_acquired_at timestamptz;
alter table jobs add column edit_lock_expires_at timestamptz;

-- The per-row review flag is RETIRED. "Who owes a response on this row" is now
-- answered by ONE row (a change_sets row in state 'submitted'), because the
-- whole set is reviewed at once, in the order the changes were made. Both
-- tables are EMPTY (Slice 0 shipped the schema; no job has ever been created),
-- so this drop is clean and takes its CHECK constraint with it. `updated_by`
-- SURVIVES on both tables as display provenance — the document view renders
-- "last changed by" per row and P3's diff layer reads it at paint time — but no
-- predicate reads it any more.
alter table contract_fields   drop column pending_review_by;
alter table contract_sections drop column pending_review_by;

-- change_sets: the PACKAGE. Named and described BEFORE the edits (the first
-- modal screen), so intent reaches the reviewer ahead of evidence.
-- Three states, no 'discarded': DISCARD hard-deletes, because a draft nobody
-- saw is not history. The two partial unique indexes below ARE the "changes do
-- not queue" rule as database facts.
create table change_sets (
  id text primary key,                                    -- chg_<14-char Crockford>
  job_id text not null references jobs(id) on delete cascade,
  author text not null check (author in ('admin','client')),
  name text not null,                                     -- 3-4 words, <= 60 chars (TS-validated)
  description text not null,                              -- ~2 sentences, <= 600 chars
  state text not null default 'open' check (state in ('open','submitted','closed')),
  review_message text,                                    -- the reviewer's REQUIRED closing message
  reviewed_at timestamptz,
  reminded_at timestamptz,                                -- REMIND's 24h throttle stamp
  created_at timestamptz not null default now(),
  submitted_at timestamptz,
  closed_at timestamptz,
  updated_at timestamptz not null default now()
);
create unique index change_sets_one_open_per_author
  on change_sets (job_id, author) where state = 'open';
create unique index change_sets_one_submitted_per_job
  on change_sets (job_id) where state = 'submitted';
create index change_sets_job_state on change_sets (job_id, state);

-- change_items: the staged edits AND the reviewer's answers, in one table
-- because they are answers to each other. One row per touched target, coalesced
-- by the unique constraint below; `seq` is FIRST-TOUCH order, which is exactly
-- "the order the changes were made" and is the review walk's traversal order.
-- `before` and `after` are both FULL comparable snapshots (not partial diffs),
-- which is what makes the reviewer's diff complete without a join, the no-op
-- test one equality, and the reject's restore point `before` itself — no event-
-- run walk to reconstruct it (which is why review_reject_tx and D-5 are gone).
-- target_key is NOT NULL: keyless kinds carry the literals 'money' and 'title',
-- so the unique index needs no NULLS NOT DISTINCT and no Postgres-version probe.
create table change_items (
  id bigserial primary key,
  change_set_id text not null references change_sets(id) on delete cascade,
  seq int not null,
  target_kind text not null
    check (target_kind in ('field','section','money','title','payment')),
  target_key text not null,                    -- field_key | section_key | 'money' | 'title' | pay_…
  op text not null check (op in ('set','add','remove')),
  before jsonb,                                -- NULL for op='add'
  after jsonb,                                 -- NULL for op='remove'
  note text,                                   -- the author's OPTIONAL post-it
  verdict text check (verdict in ('approve','reject','propose')),
  verdict_note text,                           -- REQUIRED on every verdict
  proposed jsonb,                              -- the reviewer's counter-value (verdict='propose')
  verdict_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (change_set_id, target_kind, target_key)
);
create index change_items_set_seq on change_items (change_set_id, seq);

alter table change_sets  enable row level security;   -- no policies: /api + service key only
alter table change_items enable row level security;
create trigger set_updated_at before update on change_sets
  for each row execute procedure extensions.moddatetime(updated_at);
create trigger set_updated_at before update on change_items
  for each row execute procedure extensions.moddatetime(updated_at);
```

**(d) Replace the four retired functions with the nine live ones.** Anchor for the START of the replaced region (line 3711, unique): `-- update_fields_tx: N field rows + N field_changed events + the agreed->negotiating`. Anchor for the END (line 4399, unique): the line `end $$;` that closes `update_money_tx`, immediately before `-- ---------------------------------------------------------------------------` and the `-- Lockdown:` comment (line 4401).

**`section_place` (lines 3795–3864) is INSIDE that region and SURVIVES BYTE-FOR-BYTE — carry it across unchanged.** `cancel_job_tx` (lines 4087–4132) is also inside it; it survives with the two-statement amendment in (e). Everything else in the region is deleted and replaced by the block below.

```sql
-- ---------------------------------------------------------------------------
-- truth_snapshot: INTERNAL. The comparable state of ONE target, or NULL when the
-- target does not exist. Called under the caller's jobs-row lock. Sections carry
-- `after_key` — the key of the preceding sibling in their tier, NULL = first —
-- because order must be expressed position-free: `after_key` is INTENT (the guide's
-- standing pin) and survives section_place's order-preserving re-space, while a raw
-- `position` would make a silent re-space look like a content change and a real
-- reorder look like nothing. `position` is carried for convenience and stripped by
-- comparable().
-- ---------------------------------------------------------------------------
create or replace function public.truth_snapshot(
  p_job_id text, p_kind text, p_key text
) returns jsonb
language plpgsql
stable
set search_path = public
as $$
declare v jsonb;
begin
  if p_kind = 'field' then
    select jsonb_build_object('value', f.value) into v
      from contract_fields f where f.job_id = p_job_id and f.field_key = p_key;
  elsif p_kind = 'section' then
    select jsonb_build_object(
             'title', s.title, 'body', s.body, 'parent_key', s.parent_key,
             'position', s.position,
             'after_key', (select c.section_key from contract_sections c
                            where c.job_id = p_job_id
                              and c.parent_key is not distinct from s.parent_key
                              and (c.position, c.section_key) < (s.position, s.section_key)
                            order by c.position desc, c.section_key desc limit 1))
      into v from contract_sections s
      where s.job_id = p_job_id and s.section_key = p_key;
  elsif p_kind = 'money' then
    select jsonb_build_object('total_cents', j.total_cents,
                              'discount_cents', j.discount_cents)
      into v from jobs j where j.id = p_job_id;
  elsif p_kind = 'title' then
    select jsonb_build_object('title', j.title) into v from jobs j where j.id = p_job_id;
  elsif p_kind = 'payment' then
    select jsonb_build_object('amount_cents', p.amount_cents, 'kind', p.kind,
                              'milestone', p.milestone, 'trigger_type', p.trigger_type,
                              'due_date', p.due_date, 'position', p.position,
                              'status', p.status)
      into v from payment_requests p where p.id = p_key and p.job_id = p_job_id;
  else
    raise exception 'truth_snapshot: bad kind %', p_kind;
  end if;
  return v;
end $$;

-- ---------------------------------------------------------------------------
-- comparable: INTERNAL, pure. Strips the keys that are SERVER-MANAGED rather than
-- negotiated, so equality means "the document says the same thing":
--   section  - position (section_place re-spaces without it being a change)
--            - children (a delete's snapshot payload, not a state)
--   payment  - position (creation-order append, never user-reordered)
--            - status   (a Slice-3 lifecycle move, not a content change)
-- ---------------------------------------------------------------------------
create or replace function public.comparable(p_kind text, p_snap jsonb)
returns jsonb
language sql
immutable
as $$
  select case
           when p_snap is null then null
           when p_kind = 'section' then p_snap - 'position' - 'children'
           when p_kind = 'payment' then p_snap - 'position' - 'status'
           else p_snap
         end;
$$;

-- ---------------------------------------------------------------------------
-- apply_target: INTERNAL. Writes ONE target to truth and appends ONE event.
-- This is where the retired update_fields_tx / section_write_tx / update_money_tx
-- bodies now live, unified — because FINALIZE (applying `after`) and CLOSE-REVIEW
-- (applying `before` on a reject, or `proposed` on a propose) are the same write
-- with different inputs, and two copies would be the known-wrong-twin pattern.
-- p_mode: 'write' (update/insert to p_state) | 'create' | 'delete'.
-- p_event_type: the caller decides (field_changed vs field_rejected, …).
-- p_meta: additive payload keys (change_set_id, note, rejected_item_id, …).
-- Returns the inserted event row as jsonb.
-- Guards raised here: P0422 invalid_parent (depth-2 / dangling / demote-with-
-- children) — the same rules section_write_tx enforced, unchanged.
-- ---------------------------------------------------------------------------
create or replace function public.apply_target(
  p_job_id text, p_actor text, p_kind text, p_key text,
  p_mode text, p_state jsonb, p_event_type text, p_meta jsonb
) returns jsonb
language plpgsql
set search_path = public
as $$
declare
  v_ev events%rowtype; v_payload jsonb;
  v_oldf contract_fields%rowtype; v_rowf contract_fields%rowtype;
  v_olds contract_sections%rowtype; v_rows contract_sections%rowtype;
  v_parentrow contract_sections%rowtype;
  v_job jobs%rowtype; v_pay payment_requests%rowtype; v_oldpay payment_requests%rowtype;
  v_parent text; v_has_after boolean; v_pos int; v_diff jsonb := '{}'::jsonb;
  v_children jsonb; v_child jsonb; v_reparented boolean := false;
  v_before jsonb;
begin
  if p_kind = 'field' then
    select * into v_oldf from contract_fields
      where job_id = p_job_id and field_key = p_key;
    insert into contract_fields (job_id, field_key, value, updated_by)
      values (p_job_id, p_key, p_state->>'value', p_actor)
      on conflict (job_id, field_key) do update
        set value = excluded.value, updated_by = excluded.updated_by
      returning * into v_rowf;
    v_payload := jsonb_build_object('field_key', p_key,
                   'old_value', v_oldf.value, 'new_value', v_rowf.value);
    if p_event_type = 'field_rejected' then
      v_payload := jsonb_build_object('field_key', p_key,
                     'rejected_value', v_oldf.value, 'restored_value', v_rowf.value);
    end if;

  elsif p_kind = 'section' and p_mode = 'create' then
    v_parent := p_state->>'parent_key';
    if v_parent is not null then
      select * into v_parentrow from contract_sections
        where job_id = p_job_id and section_key = v_parent;
      if not found or v_parentrow.parent_key is not null then
        raise exception 'apply_target: invalid parent %', v_parent using errcode = 'P0422';
      end if;
    end if;
    v_has_after := p_state ? 'after_key';
    v_pos := section_place(p_job_id, v_parent, v_has_after, p_state->>'after_key', null);
    insert into contract_sections
        (job_id, section_key, parent_key, position, title, body, is_edited, updated_by)
      values (p_job_id, p_key, v_parent, v_pos,
              p_state->>'title', p_state->>'body', true, p_actor)
      returning * into v_rows;
    -- Children ride ONLY on a restore (rejecting a staged delete): re-insert the
    -- snapshotted subtree under the row we just re-created. Harvested verbatim
    -- from B2 fold 5's RUN-GREEN restore, including its reparent-to-top rescue.
    if p_state ? 'children' then
      for v_child in select * from jsonb_array_elements(p_state->'children') loop
        insert into contract_sections
            (job_id, section_key, parent_key, position, title, body, is_edited, updated_by)
          values (p_job_id, v_child->>'section_key', p_key,
                  (v_child->>'position')::int, v_child->>'title', v_child->>'body',
                  true, p_actor);
      end loop;
    end if;
    v_payload := jsonb_build_object('section_key', p_key, 'parent_key', v_rows.parent_key,
                   'title', v_rows.title, 'position', v_rows.position);
    if v_reparented then
      v_payload := v_payload || jsonb_build_object('reparented_to_top', true);
    end if;

  elsif p_kind = 'section' and p_mode = 'write' then
    select * into v_olds from contract_sections
      where job_id = p_job_id and section_key = p_key for update;
    if not found then
      raise exception 'apply_target: section % not found', p_key using errcode = 'P0404';
    end if;
    v_parent := case when p_state ? 'parent_key' then p_state->>'parent_key'
                     else v_olds.parent_key end;
    if v_parent is distinct from v_olds.parent_key and v_parent is not null then
      if exists (select 1 from contract_sections
                  where job_id = p_job_id and parent_key = p_key) then
        raise exception 'apply_target: % has children — cannot demote', p_key
          using errcode = 'P0422';
      end if;
      select * into v_parentrow from contract_sections
        where job_id = p_job_id and section_key = v_parent;
      if not found or v_parentrow.parent_key is not null or v_parentrow.section_key = p_key then
        raise exception 'apply_target: invalid parent %', v_parent using errcode = 'P0422';
      end if;
    end if;
    if (p_state ? 'after_key') or v_parent is distinct from v_olds.parent_key then
      v_pos := section_place(p_job_id, v_parent, p_state ? 'after_key',
                             p_state->>'after_key', p_key);
    else
      v_pos := v_olds.position;
    end if;
    update contract_sections set
        title      = coalesce(p_state->>'title', title),
        body       = coalesce(p_state->>'body', body),
        parent_key = v_parent,
        position   = v_pos,
        is_edited  = true, updated_by = p_actor
      where job_id = p_job_id and section_key = p_key
      returning * into v_rows;
    if v_olds.title is distinct from v_rows.title then
      v_diff := v_diff || jsonb_build_object('old_title', v_olds.title,
                                             'new_title', v_rows.title);
    end if;
    if v_olds.body is distinct from v_rows.body then
      v_diff := v_diff || jsonb_build_object('old_body', v_olds.body,
                                             'new_body', v_rows.body);
    end if;
    if v_olds.parent_key is distinct from v_rows.parent_key then
      v_diff := v_diff || jsonb_build_object('old_parent_key', v_olds.parent_key,
                                             'new_parent_key', v_rows.parent_key);
    end if;
    if v_olds.position is distinct from v_rows.position then
      v_diff := v_diff || jsonb_build_object('old_position', v_olds.position,
                                             'new_position', v_rows.position);
    end if;
    v_payload := jsonb_build_object('section_key', p_key, 'title', v_rows.title) || v_diff;
    if p_event_type = 'section_rejected' then
      v_payload := jsonb_build_object('section_key', p_key, 'title', v_rows.title,
                     'deleted', false,
                     'restored', jsonb_build_object('title', v_rows.title, 'body', v_rows.body,
                                   'position', v_rows.position, 'parent_key', v_rows.parent_key));
    end if;

  elsif p_kind = 'section' and p_mode = 'delete' then
    select * into v_olds from contract_sections
      where job_id = p_job_id and section_key = p_key for update;
    if not found then
      raise exception 'apply_target: section % not found', p_key using errcode = 'P0404';
    end if;
    -- Snapshot children, delete children FIRST (the plain FK forbids the reverse),
    -- then the parent. ONE event carries the whole cascade — one content change,
    -- one review item, one digest line.
    select coalesce(jsonb_agg(jsonb_build_object('section_key', c.section_key,
                                                 'position', c.position,
                                                 'title', c.title, 'body', c.body)
                              order by c.position, c.section_key), '[]'::jsonb)
      into v_children from contract_sections c
      where c.job_id = p_job_id and c.parent_key = p_key;
    delete from contract_sections where job_id = p_job_id and parent_key = p_key;
    delete from contract_sections where job_id = p_job_id and section_key = p_key;
    v_payload := jsonb_build_object('section_key', p_key, 'parent_key', v_olds.parent_key,
                   'title', v_olds.title, 'position', v_olds.position,
                   'body_snapshot', v_olds.body, 'children', v_children);
    if p_event_type = 'section_rejected' then
      v_payload := v_payload || jsonb_build_object('deleted', true, 'restored', null);
    end if;

  elsif p_kind = 'money' then
    select * into v_job from jobs where id = p_job_id;
    update jobs set total_cents = coalesce((p_state->>'total_cents')::int, total_cents),
                    discount_cents = coalesce((p_state->>'discount_cents')::int, discount_cents)
      where id = p_job_id;
    v_payload := jsonb_build_object(
      'old', jsonb_build_object('total_cents', v_job.total_cents,
                                'discount_cents', v_job.discount_cents),
      'new', jsonb_build_object('total_cents', coalesce((p_state->>'total_cents')::int,
                                                        v_job.total_cents),
                                'discount_cents', coalesce((p_state->>'discount_cents')::int,
                                                            v_job.discount_cents)));

  elsif p_kind = 'title' then
    select * into v_job from jobs where id = p_job_id;
    update jobs set title = coalesce(p_state->>'title', title) where id = p_job_id;
    v_payload := jsonb_build_object('old_title', v_job.title,
                                    'new_title', coalesce(p_state->>'title', v_job.title));

  elsif p_kind = 'payment' and p_mode = 'create' then
    select coalesce(max(position), 0) + 1 into v_pos
      from payment_requests where job_id = p_job_id;
    insert into payment_requests (id, job_id, position, amount_cents, kind, milestone,
                                  trigger_type, due_date)
      values (p_key, p_job_id, v_pos, (p_state->>'amount_cents')::int, p_state->>'kind',
              p_state->>'milestone', p_state->>'trigger_type',
              nullif(p_state->>'due_date','')::date)
      returning * into v_pay;
    v_payload := jsonb_build_object('payment_id', p_key, 'created', true,
                                    'before', null, 'after', to_jsonb(v_pay));

  elsif p_kind = 'payment' and p_mode = 'write' then
    select * into v_oldpay from payment_requests
      where id = p_key and job_id = p_job_id for update;
    if not found then
      raise exception 'apply_target: payment % not found', p_key using errcode = 'P0404';
    end if;
    if v_oldpay.status <> 'pending' then
      raise exception 'apply_target: payment % not pending', p_key using errcode = 'P0409';
    end if;
    update payment_requests set
        amount_cents = coalesce((p_state->>'amount_cents')::int, amount_cents),
        kind         = coalesce(p_state->>'kind', kind),
        milestone    = p_state->>'milestone',
        trigger_type = coalesce(p_state->>'trigger_type', trigger_type),
        due_date     = nullif(p_state->>'due_date','')::date
      where id = p_key returning * into v_pay;
    v_payload := jsonb_build_object('payment_id', p_key, 'created', false,
                                    'before', to_jsonb(v_oldpay), 'after', to_jsonb(v_pay));

  elsif p_kind = 'payment' and p_mode = 'delete' then
    select * into v_oldpay from payment_requests
      where id = p_key and job_id = p_job_id for update;
    if not found then
      raise exception 'apply_target: payment % not found', p_key using errcode = 'P0404';
    end if;
    if v_oldpay.status <> 'pending' then
      raise exception 'apply_target: payment % not pending', p_key using errcode = 'P0409';
    end if;
    delete from payment_requests where id = p_key;
    v_payload := jsonb_build_object('payment_id', p_key, 'row', to_jsonb(v_oldpay));

  else
    raise exception 'apply_target: bad kind/mode %/%', p_kind, p_mode;
  end if;

  insert into events (job_id, actor, type, payload)
    values (p_job_id, p_actor, p_event_type, v_payload || coalesce(p_meta, '{}'::jsonb))
    returning * into v_ev;
  return jsonb_build_object('id', v_ev.id, 'actor', v_ev.actor, 'type', v_ev.type,
                            'payload', v_ev.payload, 'created_at', v_ev.created_at);
end $$;

-- ---------------------------------------------------------------------------
-- acquire_editor_tx: MAKE CHANGES. The lease's conditional UPDATE and the resume
-- REBASE in ONE unit, so nothing can be editing while a stale draft is invalidated.
-- Guards, in order: job exists (P0404) · writable window (P0423) · the author of a
-- submitted set is locked out (P409W) · the reviewer of a submitted set must review
-- first (P409V) · the other party holds a live lease (P409B).
-- The rebase drops every item whose `before` no longer matches truth and NAMES it;
-- if that empties the set, the set is DELETED (its name and description described
-- work that no longer exists). Nothing is ever merged — see the design pass N4.
-- Returns jsonb: { editor:{held_by,acquired_at,expires_at}, change_set: {…}|null,
--                  stale_dropped: [{kind,key,reason}], set_discarded: boolean }
-- ---------------------------------------------------------------------------
create or replace function public.acquire_editor_tx(
  p_job_id text, p_actor text, p_lease_minutes int
) returns jsonb
language plpgsql
set search_path = public
as $$
declare
  v_job jobs%rowtype; v_sub change_sets%rowtype; v_set change_sets%rowtype;
  v_it change_items%rowtype; v_truth jsonb;
  v_dropped jsonb := '[]'::jsonb; v_discarded boolean := false; v_left int;
begin
  if p_actor not in ('admin','client') then
    raise exception 'acquire_editor_tx: bad actor %', p_actor;
  end if;
  select * into v_job from jobs where id = p_job_id for update;
  if not found then
    raise exception 'acquire_editor_tx: job % not found', p_job_id using errcode = 'P0404';
  end if;
  if v_job.status not in ('draft','negotiating','agreed') then
    raise exception 'acquire_editor_tx: edit-locked (status %)', v_job.status
      using errcode = 'P0423';
  end if;

  select * into v_sub from change_sets
    where job_id = p_job_id and state = 'submitted';
  if found then
    if v_sub.author = p_actor then
      raise exception 'acquire_editor_tx: your changes are awaiting review'
        using errcode = 'P409W';
    else
      raise exception 'acquire_editor_tx: review their changes first'
        using errcode = 'P409V';
    end if;
  end if;

  if v_job.edit_lock_by is not null
     and v_job.edit_lock_by <> p_actor
     and v_job.edit_lock_expires_at > now() then
    raise exception 'acquire_editor_tx: editor held by %', v_job.edit_lock_by
      using errcode = 'P409B';
  end if;

  update jobs set edit_lock_by = p_actor,
                  edit_lock_acquired_at = now(),
                  edit_lock_expires_at  = now() + make_interval(mins => p_lease_minutes)
    where id = p_job_id
      and (edit_lock_by is null or edit_lock_by = p_actor or edit_lock_expires_at <= now())
    returning * into v_job;
  if not found then                       -- lost the race to a concurrent acquire
    raise exception 'acquire_editor_tx: editor just taken' using errcode = 'P409B';
  end if;

  select * into v_set from change_sets
    where job_id = p_job_id and author = p_actor and state = 'open' for update;
  if found then
    for v_it in select * from change_items where change_set_id = v_set.id order by seq loop
      v_truth := truth_snapshot(p_job_id, v_it.target_kind, v_it.target_key);
      if v_it.op = 'add' then
        if v_truth is not null then
          v_dropped := v_dropped || jsonb_build_object('kind', v_it.target_kind,
                         'key', v_it.target_key, 'reason', 'target_exists');
          delete from change_items where id = v_it.id;
        end if;
      elsif v_truth is null then
        v_dropped := v_dropped || jsonb_build_object('kind', v_it.target_kind,
                       'key', v_it.target_key, 'reason', 'target_gone');
        delete from change_items where id = v_it.id;
      elsif comparable(v_it.target_kind, v_it.before)
            is distinct from comparable(v_it.target_kind, v_truth) then
        v_dropped := v_dropped || jsonb_build_object('kind', v_it.target_kind,
                       'key', v_it.target_key, 'reason', 'target_moved');
        delete from change_items where id = v_it.id;
      end if;
    end loop;
    select count(*) into v_left from change_items where change_set_id = v_set.id;
    if v_left = 0 and jsonb_array_length(v_dropped) > 0 then
      delete from change_sets where id = v_set.id;   -- items cascade
      v_discarded := true; v_set := null;
    end if;
  end if;

  return jsonb_build_object(
    'editor', jsonb_build_object('held_by', v_job.edit_lock_by,
                'acquired_at', v_job.edit_lock_acquired_at,
                'expires_at', v_job.edit_lock_expires_at),
    'change_set', case when v_set.id is null then null else to_jsonb(v_set) end,
    'stale_dropped', v_dropped,
    'set_discarded', v_discarded);
end $$;

-- ---------------------------------------------------------------------------
-- describe_change_set_tx: the FIRST modal screen. Creates the caller's open set
-- (name + description are what CREATE it), or updates them on an existing one so
-- the author can revise a description that no longer fits. Requires a live lease.
-- Returns the set row as jsonb.
-- ---------------------------------------------------------------------------
create or replace function public.describe_change_set_tx(
  p_job_id text, p_actor text, p_set_id text, p_name text, p_description text
) returns jsonb
language plpgsql
set search_path = public
as $$
declare v_job jobs%rowtype; v_set change_sets%rowtype;
begin
  select * into v_job from jobs where id = p_job_id for update;
  if not found then
    raise exception 'describe_change_set_tx: job % not found', p_job_id using errcode='P0404';
  end if;
  if v_job.status not in ('draft','negotiating','agreed') then
    raise exception 'describe_change_set_tx: edit-locked' using errcode='P0423';
  end if;
  if v_job.edit_lock_by is distinct from p_actor or v_job.edit_lock_expires_at <= now() then
    raise exception 'describe_change_set_tx: no live editor lease' using errcode='P409L';
  end if;
  select * into v_set from change_sets
    where job_id = p_job_id and author = p_actor and state = 'open' for update;
  if found then
    update change_sets set name = p_name, description = p_description
      where id = v_set.id returning * into v_set;
  else
    insert into change_sets (id, job_id, author, name, description)
      values (p_set_id, p_job_id, p_actor, p_name, p_description)
      returning * into v_set;
  end if;
  update jobs set edit_lock_expires_at = greatest(edit_lock_expires_at, now())
    where id = p_job_id;   -- touch, not extend: the heartbeat owns extension
  return to_jsonb(v_set);
end $$;

-- ---------------------------------------------------------------------------
-- stage_change_tx: the ONE staging write behind all seven content actions.
-- Coalesces on (change_set_id, target_kind, target_key) — edit the same field five
-- times and the set holds one item, `before` from the first touch, `after` from the
-- last, `seq` from the first touch (which IS "the order the changes were made").
-- `before` is computed HERE, under the lock, by truth_snapshot — never trusted from
-- the caller. `after` is merged over the effective current state, so a partial and a
-- full payload behave identically.
-- The op-transition table is enforced literally (design pass N3): add→remove DELETES
-- the item (added and removed in one session is nothing at all); set→add, add→add and
-- remove→add are P0422-adjacent request errors and raise plain (the TS pre-check
-- returns 400 invalid_input first). A section `remove` SUBSUMES staged items on its
-- descendants and returns their keys; staging under a section already staged for
-- removal raises P409P.
-- Refreshes the lease as part of the same transaction — an actively-typing author can
-- never lose it.
-- Returns jsonb: { item:{…}, item_count, subsumed_keys:[…] }
-- ---------------------------------------------------------------------------
create or replace function public.stage_change_tx(
  p_job_id text, p_actor text, p_kind text, p_key text, p_op text,
  p_after jsonb, p_note text, p_lease_minutes int
) returns jsonb
language plpgsql
set search_path = public
as $$
declare
  v_job jobs%rowtype; v_set change_sets%rowtype; v_it change_items%rowtype;
  v_truth jsonb; v_base jsonb; v_after jsonb; v_seq int;
  v_children jsonb; v_subsumed jsonb := '[]'::jsonb; v_count int;
  v_note text := nullif(trim(coalesce(p_note, '')), '');
begin
  select * into v_job from jobs where id = p_job_id for update;
  if not found then
    raise exception 'stage_change_tx: job % not found', p_job_id using errcode='P0404';
  end if;
  if v_job.status not in ('draft','negotiating','agreed') then
    raise exception 'stage_change_tx: edit-locked (status %)', v_job.status using errcode='P0423';
  end if;
  if v_job.edit_lock_by is distinct from p_actor or v_job.edit_lock_expires_at <= now() then
    raise exception 'stage_change_tx: no live editor lease' using errcode='P409L';
  end if;
  select * into v_set from change_sets
    where job_id = p_job_id and author = p_actor and state = 'open' for update;
  if not found then
    raise exception 'stage_change_tx: no open change set' using errcode='P0404';
  end if;

  -- Guard: nothing may be staged under a section already staged for removal.
  if p_kind = 'section' then
    if exists (
      select 1 from change_items ci
        where ci.change_set_id = v_set.id and ci.target_kind = 'section' and ci.op = 'remove'
          and ( ci.target_key = coalesce(p_after->>'parent_key',
                  (select s.parent_key from contract_sections s
                     where s.job_id = p_job_id and s.section_key = p_key)) )
    ) then
      raise exception 'stage_change_tx: parent staged for removal' using errcode='P409P';
    end if;
  end if;

  select * into v_it from change_items
    where change_set_id = v_set.id and target_kind = p_kind and target_key = p_key
    for update;

  -- op transition table (design pass N3) --------------------------------------
  if found then
    if v_it.op = 'add' and p_op = 'remove' then
      delete from change_items where id = v_it.id;      -- added then removed = nothing
      select count(*) into v_count from change_items where change_set_id = v_set.id;
      update jobs set edit_lock_expires_at = now() + make_interval(mins => p_lease_minutes)
        where id = p_job_id;
      return jsonb_build_object('item', null, 'item_count', v_count,
                                'subsumed_keys', '[]'::jsonb);
    end if;
    if p_op = 'add' then
      raise exception 'stage_change_tx: % already staged', p_key using errcode='P0422';
    end if;
    v_base := coalesce(v_it.after, v_it.before, truth_snapshot(p_job_id, p_kind, p_key));
    v_seq  := v_it.seq;
  else
    v_base := truth_snapshot(p_job_id, p_kind, p_key);
    select coalesce(max(seq), 0) + 1 into v_seq from change_items where change_set_id = v_set.id;
  end if;

  if p_op = 'remove' then
    v_after := null;
    if not found then
      v_base := truth_snapshot(p_job_id, p_kind, p_key);
      if v_base is null then
        raise exception 'stage_change_tx: % not found', p_key using errcode='P0404';
      end if;
      if p_kind = 'section' then
        select coalesce(jsonb_agg(jsonb_build_object('section_key', c.section_key,
                                                     'position', c.position,
                                                     'title', c.title, 'body', c.body)
                                  order by c.position, c.section_key), '[]'::jsonb)
          into v_children from contract_sections c
          where c.job_id = p_job_id and c.parent_key = p_key;
        v_base := v_base || jsonb_build_object('children', v_children);
      end if;
    end if;
  else
    v_after := coalesce(v_base, '{}'::jsonb) || coalesce(p_after, '{}'::jsonb);
  end if;

  insert into change_items (change_set_id, seq, target_kind, target_key, op,
                            before, after, note)
    values (v_set.id, v_seq, p_kind, p_key, p_op,
            case when p_op = 'add' then null
                 when v_it.id is not null then v_it.before
                 else v_base end,
            v_after, v_note)
    on conflict (change_set_id, target_kind, target_key) do update
      set op = excluded.op, after = excluded.after,
          note = coalesce(excluded.note, change_items.note)
    returning * into v_it;

  -- A section removal subsumes every staged item on its descendants.
  if p_kind = 'section' and p_op = 'remove' then
    with kids as (
      select c.section_key from contract_sections c
        where c.job_id = p_job_id and c.parent_key = p_key
      union
      select ci.target_key from change_items ci
        where ci.change_set_id = v_set.id and ci.target_kind = 'section'
          and ci.op = 'add' and ci.after->>'parent_key' = p_key
    ), gone as (
      delete from change_items ci using kids k
        where ci.change_set_id = v_set.id and ci.target_kind = 'section'
          and ci.target_key = k.section_key
        returning ci.target_key)
    select coalesce(jsonb_agg(target_key), '[]'::jsonb) into v_subsumed from gone;
  end if;

  select count(*) into v_count from change_items where change_set_id = v_set.id;
  update jobs set edit_lock_expires_at = now() + make_interval(mins => p_lease_minutes)
    where id = p_job_id;
  return jsonb_build_object('item', to_jsonb(v_it), 'item_count', v_count,
                            'subsumed_keys', v_subsumed);
end $$;

-- ---------------------------------------------------------------------------
-- unstage_change_tx: Sean's sticky-menu RESET, server-side. Deletes the named
-- items from the caller's open set. Requires a live lease. Idempotent.
-- ---------------------------------------------------------------------------
create or replace function public.unstage_change_tx(
  p_job_id text, p_actor text, p_item_ids bigint[], p_lease_minutes int
) returns jsonb
language plpgsql
set search_path = public
as $$
declare v_job jobs%rowtype; v_set change_sets%rowtype; v_removed int; v_count int;
begin
  select * into v_job from jobs where id = p_job_id for update;
  if not found then
    raise exception 'unstage_change_tx: job % not found', p_job_id using errcode='P0404';
  end if;
  if v_job.edit_lock_by is distinct from p_actor or v_job.edit_lock_expires_at <= now() then
    raise exception 'unstage_change_tx: no live editor lease' using errcode='P409L';
  end if;
  select * into v_set from change_sets
    where job_id = p_job_id and author = p_actor and state = 'open' for update;
  if not found then
    raise exception 'unstage_change_tx: no open change set' using errcode='P0404';
  end if;
  with d as (delete from change_items
               where change_set_id = v_set.id and id = any(p_item_ids) returning 1)
  select count(*) into v_removed from d;
  select count(*) into v_count from change_items where change_set_id = v_set.id;
  update jobs set edit_lock_expires_at = now() + make_interval(mins => p_lease_minutes)
    where id = p_job_id;
  return jsonb_build_object('removed', v_removed, 'item_count', v_count);
end $$;

-- ---------------------------------------------------------------------------
-- discard_change_set_tx: DISCARD EDITS. Hard-deletes the set and its items and
-- releases the lease. Writes NO event — nothing was ever transmitted, and a draft
-- nobody saw is not history. "Discard = no changes to the contract."
-- ---------------------------------------------------------------------------
create or replace function public.discard_change_set_tx(p_job_id text, p_actor text)
returns jsonb
language plpgsql
set search_path = public
as $$
declare v_job jobs%rowtype; v_set change_sets%rowtype; v_n int;
begin
  select * into v_job from jobs where id = p_job_id for update;
  if not found then
    raise exception 'discard_change_set_tx: job % not found', p_job_id using errcode='P0404';
  end if;
  if v_job.edit_lock_by is distinct from p_actor or v_job.edit_lock_expires_at <= now() then
    raise exception 'discard_change_set_tx: no live editor lease' using errcode='P409L';
  end if;
  select * into v_set from change_sets
    where job_id = p_job_id and author = p_actor and state = 'open' for update;
  if not found then
    raise exception 'discard_change_set_tx: no open change set' using errcode='P0404';
  end if;
  select count(*) into v_n from change_items where change_set_id = v_set.id;
  delete from change_sets where id = v_set.id;                  -- items cascade
  update jobs set edit_lock_by = null, edit_lock_acquired_at = null,
                  edit_lock_expires_at = null
    where id = p_job_id;
  return jsonb_build_object('discarded_item_count', v_n);
end $$;

-- ---------------------------------------------------------------------------
-- finalize_change_set_tx: THE HARD SUBMISSION GATE and the ONLY write to truth.
-- Eight steps, one transaction: guards · staleness (fail-loud P409S) · net-no-op
-- drop · apply every item in seq order with its content event · deposit
-- cardinality · changes_submitted · state flip (submitted, or CLOSED at draft —
-- there is no counterparty to review, and leaving it submitted would lock the
-- admin out of his own draft) · lease release + the ninth transition.
-- The lease is RELEASED, not handed to the reviewer: the reservation is delivered
-- by acquire_editor_tx's submitted-set clauses, which is a database fact rather
-- than a 15-minute hint (design pass N6).
-- THIS FUNCTION IS THE SOLE OWNER OF TRANSITION 4 (agreed -> negotiating).
-- Returns jsonb: { status, change_set:{…}, item_count, events:[…] }
-- ---------------------------------------------------------------------------
create or replace function public.finalize_change_set_tx(
  p_job_id text, p_actor text
) returns jsonb
language plpgsql
set search_path = public
as $$
declare
  v_job jobs%rowtype; v_set change_sets%rowtype; v_it change_items%rowtype;
  v_truth jsonb; v_stale int := 0; v_count int; v_deposits int;
  v_meta jsonb; v_ev jsonb; v_events jsonb := '[]'::jsonb;
  v_new_status text; v_final_state text;
begin
  if p_actor not in ('admin','client') then
    raise exception 'finalize_change_set_tx: bad actor %', p_actor;
  end if;
  select * into v_job from jobs where id = p_job_id for update;
  if not found then
    raise exception 'finalize: job % not found', p_job_id using errcode='P0404';
  end if;
  if v_job.status not in ('draft','negotiating','agreed') then
    raise exception 'finalize: edit-locked (status %)', v_job.status using errcode='P0423';
  end if;
  if v_job.edit_lock_by is distinct from p_actor or v_job.edit_lock_expires_at <= now() then
    raise exception 'finalize: no live editor lease' using errcode='P409L';
  end if;
  select * into v_set from change_sets
    where job_id = p_job_id and author = p_actor and state = 'open' for update;
  if not found then
    raise exception 'finalize: no open change set' using errcode='P0404';
  end if;

  -- PASS 1 — staleness (fail loud; should never fire, the lease was held) and the
  -- net-no-op drop (sending a reviewer a change that is not a change is noise, and
  -- it would make the change counter lie).
  for v_it in select * from change_items where change_set_id = v_set.id order by seq loop
    v_truth := truth_snapshot(p_job_id, v_it.target_kind, v_it.target_key);
    if v_it.op = 'add' then
      if v_truth is not null then v_stale := v_stale + 1; end if;
    elsif v_truth is null then
      v_stale := v_stale + 1;
    elsif comparable(v_it.target_kind, v_it.before)
          is distinct from comparable(v_it.target_kind, v_truth) then
      v_stale := v_stale + 1;
    elsif v_it.op = 'set'
          and comparable(v_it.target_kind, v_it.after)
              is not distinct from comparable(v_it.target_kind, v_truth) then
      delete from change_items where id = v_it.id;
    end if;
  end loop;
  if v_stale > 0 then
    raise exception 'finalize: stale draft (% items)', v_stale using errcode='P409S';
  end if;
  select count(*) into v_count from change_items where change_set_id = v_set.id;
  if v_count = 0 then
    raise exception 'finalize: nothing to send' using errcode='P422E';
  end if;

  -- PASS 2 — apply, in seq order, each with its normal content event carrying the
  -- additive change_set_id (+ the author's optional note).
  for v_it in select * from change_items where change_set_id = v_set.id order by seq loop
    v_meta := jsonb_build_object('change_set_id', v_set.id)
              || case when v_it.note is null then '{}'::jsonb
                      else jsonb_build_object('note', v_it.note) end;
    if v_it.target_kind = 'field' then
      v_ev := apply_target(p_job_id, p_actor, 'field', v_it.target_key,
                           'write', v_it.after, 'field_changed', v_meta);
    elsif v_it.target_kind = 'section' then
      v_ev := case v_it.op
                when 'add'    then apply_target(p_job_id, p_actor, 'section', v_it.target_key,
                                     'create', v_it.after, 'section_added', v_meta)
                when 'remove' then apply_target(p_job_id, p_actor, 'section', v_it.target_key,
                                     'delete', null, 'section_deleted', v_meta)
                else               apply_target(p_job_id, p_actor, 'section', v_it.target_key,
                                     'write', v_it.after, 'section_changed', v_meta)
              end;
    elsif v_it.target_kind = 'money' then
      v_ev := apply_target(p_job_id, p_actor, 'money', 'money',
                           'write', v_it.after, 'money_changed', v_meta);
    elsif v_it.target_kind = 'title' then
      v_ev := apply_target(p_job_id, p_actor, 'title', 'title',
                           'write', v_it.after, 'title_changed', v_meta);
    elsif v_it.target_kind = 'payment' then
      v_ev := case v_it.op
                when 'add'    then apply_target(p_job_id, p_actor, 'payment', v_it.target_key,
                                     'create', v_it.after, 'payment_upserted', v_meta)
                when 'remove' then apply_target(p_job_id, p_actor, 'payment', v_it.target_key,
                                     'delete', null, 'payment_deleted', v_meta)
                else               apply_target(p_job_id, p_actor, 'payment', v_it.target_key,
                                     'write', v_it.after, 'payment_upserted', v_meta)
              end;
    end if;
    v_events := v_events || v_ev;
  end loop;

  select count(*) into v_deposits from payment_requests
    where job_id = p_job_id and kind = 'deposit' and status <> 'void';
  if v_deposits > 1 then
    raise exception 'finalize: two booking payments' using errcode='P409D';
  end if;

  insert into events (job_id, actor, type, payload)
    values (p_job_id, p_actor, 'changes_submitted',
            jsonb_build_object('change_set_id', v_set.id, 'name', v_set.name,
                               'description', v_set.description, 'item_count', v_count));

  v_final_state := case when v_job.status = 'draft' then 'closed' else 'submitted' end;
  update change_sets set state = v_final_state, submitted_at = now(),
         closed_at = case when v_final_state = 'closed' then now() else null end
    where id = v_set.id returning * into v_set;

  update jobs set edit_lock_by = null, edit_lock_acquired_at = null,
                  edit_lock_expires_at = null
    where id = p_job_id;

  v_new_status := v_job.status;
  if v_job.status = 'agreed' then                 -- THE ninth transition, sole owner
    update jobs set status = 'negotiating' where id = p_job_id;
    insert into events (job_id, actor, type, payload)
      values (p_job_id, p_actor, 'status_changed',
              jsonb_build_object('from', 'agreed', 'to', 'negotiating'));
    v_new_status := 'negotiating';
  end if;

  return jsonb_build_object('status', v_new_status, 'change_set', to_jsonb(v_set),
                            'item_count', v_count, 'events', v_events);
end $$;

-- ---------------------------------------------------------------------------
-- close_review_tx: the review's SEND button. Every verdict must already be
-- recorded (P409I names the stragglers) and the closing message is required
-- (P422R). Applies every effect in seq order, writes the message, flips the set
-- to closed, emits ONE change_set_reviewed, and resolves the exclusive terminal
-- toggle: 'edit' KEEPS the lease for the reviewer's own new set (granted inside
-- this transaction so nobody can slip in between); 'approve' releases it and
-- appends the reviewer's `agreed` (the caller then runs the agree predicate).
-- Effects: approve = nothing (already in truth, already evented at FINALIZE) ·
-- reject = restore `before` · propose = write `proposed`. Rejecting a staged
-- section DELETE re-inserts the row AND its snapshotted children (B2 fold 5's
-- RUN-GREEN restore, harvested); rejecting a staged section ADD deletes it.
-- Cannot revert `agreed`: a job carrying a submitted set is never `agreed`.
-- Returns jsonb: { change_set:{…}, verdicts:{approve,reject,propose},
--                  events:[…], editor:{…}, agreed_event:boolean }
-- ---------------------------------------------------------------------------
create or replace function public.close_review_tx(
  p_job_id text, p_actor text, p_set_id text, p_message text, p_next text,
  p_lease_minutes int
) returns jsonb
language plpgsql
set search_path = public
as $$
declare
  v_job jobs%rowtype; v_set change_sets%rowtype; v_it change_items%rowtype;
  v_msg text := nullif(trim(coalesce(p_message, '')), '');
  v_missing int; v_a int := 0; v_r int := 0; v_p int := 0;
  v_meta jsonb; v_ev jsonb; v_events jsonb := '[]'::jsonb;
  v_mode text; v_type text; v_state jsonb;
begin
  if p_next not in ('edit','approve') then
    raise exception 'close_review_tx: bad next %', p_next;
  end if;
  if v_msg is null then
    raise exception 'close_review_tx: closing message required' using errcode='P422R';
  end if;
  select * into v_job from jobs where id = p_job_id for update;
  if not found then
    raise exception 'close_review: job % not found', p_job_id using errcode='P0404';
  end if;
  if v_job.status not in ('draft','negotiating','agreed') then
    raise exception 'close_review: edit-locked (status %)', v_job.status using errcode='P0423';
  end if;
  select * into v_set from change_sets
    where id = p_set_id and job_id = p_job_id and state = 'submitted' for update;
  if not found or v_set.author = p_actor then
    raise exception 'close_review: not your review' using errcode='P0404';
  end if;
  select count(*) into v_missing from change_items
    where change_set_id = v_set.id and verdict is null;
  if v_missing > 0 then
    raise exception 'close_review: % items unreviewed', v_missing using errcode='P409I';
  end if;

  for v_it in select * from change_items where change_set_id = v_set.id order by seq loop
    v_meta := jsonb_build_object('change_set_id', v_set.id, 'reviewed_item_id', v_it.id)
              || jsonb_build_object('reasoning', v_it.verdict_note);
    if v_it.verdict = 'approve' then
      v_a := v_a + 1;
      continue;                                   -- already in truth, already evented
    elsif v_it.verdict = 'reject' then
      v_r := v_r + 1;
      v_meta := v_meta || jsonb_build_object('rejected_item_id', v_it.id,
                            'rejected_change_by', v_set.author);
      v_state := v_it.before;
      v_mode := case v_it.op when 'add' then 'delete'
                             when 'remove' then 'create'
                             else 'write' end;
      v_type := case v_it.target_kind
                  when 'field'   then 'field_rejected'
                  when 'section' then 'section_rejected'
                  when 'money'   then 'money_changed'
                  when 'title'   then 'title_changed'
                  else case v_it.op when 'add' then 'payment_deleted'
                                    else 'payment_upserted' end
                end;
    else                                          -- propose
      v_p := v_p + 1;
      if v_it.op = 'remove' then
        raise exception 'close_review: propose is not applicable to a removal';
      end if;
      v_meta := v_meta || jsonb_build_object('proposed_on_item_id', v_it.id);
      v_state := v_it.proposed;
      v_mode := 'write';
      v_type := case v_it.target_kind
                  when 'field'   then 'field_changed'
                  when 'section' then 'section_changed'
                  when 'money'   then 'money_changed'
                  when 'title'   then 'title_changed'
                  else 'payment_upserted' end;
    end if;
    v_ev := apply_target(p_job_id, p_actor, v_it.target_kind, v_it.target_key,
                         v_mode, v_state, v_type, v_meta);
    v_events := v_events || v_ev;
  end loop;

  update change_sets set state = 'closed', review_message = v_msg,
         reviewed_at = now(), closed_at = now()
    where id = v_set.id returning * into v_set;

  insert into events (job_id, actor, type, payload)
    values (p_job_id, p_actor, 'change_set_reviewed',
            jsonb_build_object('change_set_id', v_set.id, 'name', v_set.name,
              'verdicts', jsonb_build_object('approve', v_a, 'reject', v_r, 'propose', v_p),
              'message', v_msg, 'next', p_next));

  if p_next = 'edit' then
    update jobs set edit_lock_by = p_actor, edit_lock_acquired_at = now(),
                    edit_lock_expires_at = now() + make_interval(mins => p_lease_minutes)
      where id = p_job_id returning * into v_job;
  else
    update jobs set edit_lock_by = null, edit_lock_acquired_at = null,
                    edit_lock_expires_at = null
      where id = p_job_id returning * into v_job;
    insert into events (job_id, actor, type, payload)
      values (p_job_id, p_actor, 'agreed', '{}'::jsonb);
  end if;

  return jsonb_build_object('change_set', to_jsonb(v_set),
    'verdicts', jsonb_build_object('approve', v_a, 'reject', v_r, 'propose', v_p),
    'events', v_events,
    'editor', jsonb_build_object('held_by', v_job.edit_lock_by,
                'expires_at', v_job.edit_lock_expires_at),
    'agreed_event', p_next = 'approve');
end $$;
```

**(e) `cancel_job_tx` — two statements added.** Anchor (line 4125, unique): `  update jobs set status = 'cancelled' where id = p_job_id;`

Replace that single line with:

```sql
  update jobs set status = 'cancelled',
                  edit_lock_by = null, edit_lock_acquired_at = null,
                  edit_lock_expires_at = null                 -- a terminal job holds no editor
    where id = p_job_id;
  -- Open sets die with the job (nothing was ever transmitted); a submitted set is
  -- history (it WAS transmitted) and is closed rather than deleted.
  delete from change_sets where job_id = p_job_id and state = 'open';
  update change_sets set state = 'closed', closed_at = now()
    where job_id = p_job_id and state = 'submitted';
```

**(f) The lockdown block.** Anchor (line 4408, unique): `revoke execute on function public.create_job_with_seed(text, text, text, jsonb, jsonb)`

Replace the whole revoke/grant block (lines 4408–4428) with:

```sql
revoke execute on function public.create_job_with_seed(text, text, text, jsonb, jsonb)
  from public, anon, authenticated;
revoke execute on function public.section_place(text, text, boolean, text, text)
  from public, anon, authenticated;
revoke execute on function public.truth_snapshot(text, text, text)
  from public, anon, authenticated;
revoke execute on function public.comparable(text, jsonb)
  from public, anon, authenticated;
revoke execute on function public.apply_target(text, text, text, text, text, jsonb, text, jsonb)
  from public, anon, authenticated;
revoke execute on function public.acquire_editor_tx(text, text, int)
  from public, anon, authenticated;
revoke execute on function public.describe_change_set_tx(text, text, text, text, text)
  from public, anon, authenticated;
revoke execute on function public.stage_change_tx(text, text, text, text, text, jsonb, text, int)
  from public, anon, authenticated;
revoke execute on function public.unstage_change_tx(text, text, bigint[], int)
  from public, anon, authenticated;
revoke execute on function public.discard_change_set_tx(text, text)
  from public, anon, authenticated;
revoke execute on function public.finalize_change_set_tx(text, text)
  from public, anon, authenticated;
revoke execute on function public.close_review_tx(text, text, text, text, text, int)
  from public, anon, authenticated;
revoke execute on function public.cancel_job_tx(text)
  from public, anon, authenticated;
grant execute on function public.create_job_with_seed(text, text, text, jsonb, jsonb) to service_role;
grant execute on function public.acquire_editor_tx(text, text, int) to service_role;
grant execute on function public.describe_change_set_tx(text, text, text, text, text) to service_role;
grant execute on function public.stage_change_tx(text, text, text, text, text, jsonb, text, int) to service_role;
grant execute on function public.unstage_change_tx(text, text, bigint[], int) to service_role;
grant execute on function public.discard_change_set_tx(text, text) to service_role;
grant execute on function public.finalize_change_set_tx(text, text) to service_role;
grant execute on function public.close_review_tx(text, text, text, text, text, int) to service_role;
grant execute on function public.cancel_job_tx(text) to service_role;
-- section_place / truth_snapshot / comparable / apply_target are INTERNAL: called only
-- from inside the functions above (which run as their invoker, service_role), never via
-- RPC. They are revoked and NOT granted, deliberately.
```

**(g) The rollback migration.** Anchor (line 4444, unique): `drop function if exists public.create_job_with_seed(text, text, text, jsonb, jsonb);`

Replace the whole rollback SQL block (lines 4444–4469) with:

```sql
drop function if exists public.create_job_with_seed(text, text, text, jsonb, jsonb);
drop function if exists public.close_review_tx(text, text, text, text, text, int);
drop function if exists public.finalize_change_set_tx(text, text);
drop function if exists public.discard_change_set_tx(text, text);
drop function if exists public.unstage_change_tx(text, text, bigint[], int);
drop function if exists public.stage_change_tx(text, text, text, text, text, jsonb, text, int);
drop function if exists public.describe_change_set_tx(text, text, text, text, text);
drop function if exists public.acquire_editor_tx(text, text, int);
drop function if exists public.apply_target(text, text, text, text, text, jsonb, text, jsonb);
drop function if exists public.comparable(text, jsonb);
drop function if exists public.truth_snapshot(text, text, text);
drop function if exists public.section_place(text, text, boolean, text, text);
drop function if exists public.cancel_job_tx(text);
drop table if exists change_items;
drop table if exists change_sets;
alter table jobs drop column if exists edit_lock_by;
alter table jobs drop column if exists edit_lock_acquired_at;
alter table jobs drop column if exists edit_lock_expires_at;
-- The dropped review flags are restored EMPTY: both tables carried zero rows when
-- they were dropped, so there is nothing to reconstruct and no data loss to undo.
alter table contract_fields   add column pending_review_by text
  check (pending_review_by in ('admin','client'));
alter table contract_sections add column pending_review_by text
  check (pending_review_by in ('admin','client'));
alter table jobs drop column if exists admin_last_notified_at;
alter table jobs drop column if exists client_last_notified_at;
alter table contract_sections drop constraint if exists contract_sections_parent_fk;
alter table contract_sections drop constraint if exists contract_sections_no_self_parent;
alter table contract_sections drop column if exists parent_key;
drop index if exists clients_setup_token_hash_key;
drop index if exists clients_reset_token_hash_key;
drop index if exists email_log_svix_id_key;
alter table email_log drop column if exists svix_id;
alter table clients drop column if exists ein;
alter table clients drop column if exists setup_token_hash;
alter table clients drop column if exists setup_token_expires_at;
alter table clients drop column if exists setup_attempts;
alter table clients drop column if exists setup_reminder_sent_at;
alter table clients drop column if exists setup_expiry_notified_at;
alter table clients drop column if exists setup_completed_at;
alter table clients drop column if exists reset_token_hash;
alter table clients drop column if exists reset_token_expires_at;
alter table clients drop column if exists email_bounce_at;
```

**(h) The commit message.** Anchor (line 4438, unique substring): `` git add supabase/migrations/ && git commit -m "feat(db): Slice-1 tx functions ``

Replace the whole `git commit -m "…"` string with:

```
git add supabase/migrations/ && git commit -m "feat(db): Slice-1 tx functions (create_job_with_seed, acquire_editor_tx, describe/stage/unstage/discard/finalize_change_set_tx, close_review_tx, cancel_job_tx + section_place/truth_snapshot/comparable/apply_target) + change_sets/change_items + the jobs editor lease + DROP pending_review_by x2 + digest columns + parent_key tree + clients onboarding columns + email_log.svix_id + 5 partial unique indexes [v8.4.3]"
```


---

### R11 — IMPLEMENT §1.2.1: import contracts

**Anchor** (line 4512, unique): `// api/_lib/events.ts`

Replace from that line through the `computeScheduleSummary` line (line 4522) with:

```ts
// api/_lib/events.ts
CONTENT_CHANGE / CONTENT_CHANGE_SET   // the TEN-member set — ONE definition (design pass v8.4.3)
appendEvent(db, { job_id, actor, type, payload? }): Promise<EventRow>   // db handle FIRST
lastContentChangeAt(db, job_id): Promise<string | null>
  // newest content-change created_at, or NULL when none — the CALLER falls back to the
  // job's created_at (the agree predicate's LC; §1.2.6 does exactly this)

// api/_lib/editor.ts (§1.0.9b — the spine's constants + pure helpers; AUTHORED there
// in full. Runtime-import-free, so §1.0.10's type-stripping spot-check can load it.)
EDITOR_LEASE_MINUTES: 15          // the lease; refreshed by every staged write + the heartbeat
EDITOR_HEARTBEAT_MINUTES: 4       // the keep-editor cadence — 4 × 3 = 12 < 15 by design
REMIND_THROTTLE_HOURS: 24
CHANGE_SET_NAME_MAX: 60           // "3 or 4 word, max, name"
CHANGE_SET_DESC_MAX: 600          // "about two short sentences", with room
NOTE_MAX: 2000                    // the ONE bound for all three note-shaped fields:
                                  // the author's optional post-it, the reviewer's
                                  // required per-verdict note, and the closing message
TARGET_KINDS: readonly ['field','section','money','title','payment']
comparableKeys(kind): readonly string[]
  // the keys that are NEGOTIATED for that kind — a description of the shape, NOT a
  // second reader of truth. There is deliberately NO TS twin of the SQL truth_snapshot
  // or comparable (§1.2.0): the snapshot is read under a lock only the tx holds.
  // (field: value · section: title/body/parent_key/after_key — never `position` ·
  //  money: total_cents/discount_cents · title: title ·
  //  payment: amount_cents/kind/milestone/trigger_type/due_date — never position/status)
  // An unknown kind returns [] and therefore fails CLOSED at record-verdict.
leaseExpiresAt(minutes?): string     // the ONE place the app clock touches a lease
leaseIsLive(job): boolean            // jobs.get's `editor` block AND list's editor_held_by
remindCutoffIso(now?): string        // the throttle's two halves, from ONE constant:
remindRetryAfterSeconds(remindedAt, now?): number   // the filter and the 409 cannot disagree
itemLabel(item, entry?): string      // body authored by the notification amendment's P2-R39
  // renders ONE change item as human text and is the ONE home for that mapping —
  // a field's catalog label, a section's title, 'Project pricing', 'Project name',
  // or a payment's milestone. The review list, the console signals, the stale-drop
  // prompt and the notification layer all read it from here, so a raw key can NEVER
  // print (GOALS #3). Falls back to generic English, never to the key.

// api/_lib/money.ts (the exact data-flow.md shapes)
computeMoney(job): { subtotal_cents: number; discount_cents: number; total_due_cents: number }
computeScheduleSummary(job, payments): { total_cents; discount_cents; net_owed_cents;
  scheduled_cents; delta_cents; balanced; paid_cents; void_cents; row_count }
```

**And** replace the `evaluateAgreed` note (line 4555, anchor: `` `evaluateAgreed` is NOT an import — it lives in `api/jobs.ts` itself ``) — the sentence is still true; append to it:

```markdown
Its flag clause CHANGED with design pass v8.4.3: "zero live pending flags across both tables" (two count queries) is now "no `submitted` change set exists on this job" (one existence query). Everything else about the predicate — both agrees postdating the last content change, the `null` fallback to the job's `created_at`, the post-flip stale re-check — is unchanged.
```

---

### R12 — IMPLEMENT §1.2.2: file head + dispatcher

**(a) Anchor** (line 4562, unique): `// api/jobs.ts — Slice 1: jobs + negotiation. 14 actions.`

Replace the four header comment lines (4562–4567) with:

```ts
// api/jobs.ts — Slice 1: jobs + negotiation. 21 actions.
// The contract-editing spine (design pass v8.4.3): the seven content-write actions
// STAGE into the caller's open change set; finalize-changes is the SOLE writer of
// truth and the SOLE owner of transition 4.
// Phase 1.2 authors: get, list, create, open-to-client, update-fields, agree,
//   add-section, update-section, delete-section, and the spine actions —
//   open-editor, keep-editor, describe-change-set, unstage-change,
//   finalize-changes, discard-changes, remind, get-change-set, record-verdict,
//   close-review (§1.2.10).
// Phase 1.3 authors IN THIS FILE: update, upsert-payment, delete-payment, cancel
//   (the first three STAGE and are EITHER-PARTY — negotiation parity, design pass
//    v8.4.3; cancel = requireAdmin -> rpc('cancel_job_tx') -> { ok, job_id,
//    status:'cancelled' }; no email).
```

**(b) Anchor** (line 4570, unique): `import { mintId, mintSectionKey } from './_lib/ids.js';`

Insert immediately after it:

```ts
// REMIND_THROTTLE_HOURS is deliberately NOT imported here: both halves of the
// throttle (the filter's cutoff and the 409's retry-after) are derived inside
// editor.ts, so jobs.ts never re-does that arithmetic and never needs the number.
import {
  EDITOR_LEASE_MINUTES, EDITOR_HEARTBEAT_MINUTES,
  CHANGE_SET_NAME_MAX, CHANGE_SET_DESC_MAX, NOTE_MAX,
  comparableKeys, leaseExpiresAt, leaseIsLive,
  remindCutoffIso, remindRetryAfterSeconds, itemLabel
} from './_lib/editor.js';
```

**(b2) `catalogEntry` joins the contract-fields import.** Anchor (line 4575, the whole line, unique): `import { writeAuth, seedRows, catalogOrder, ALLOWED_BODY_TOKENS } from './_lib/contract-fields.js';`

Replace with:

```ts
import { writeAuth, seedRows, catalogOrder, catalogEntry, ALLOWED_BODY_TOKENS }
  from './_lib/contract-fields.js';
```

*(§1.2.10's `openEditor` and `getChangeSet` both pass `catalogEntry(key)` into `itemLabel` so a field renders its catalog label rather than its key. It was used and not imported — caught while authoring §1.0.9b.)*

**(c) Anchor** (line 4642, unique): `const FIELD_SELECT = 'field_key, value, updated_by, pending_review_by, updated_at';`

Replace those two constant lines (4642–4644) with:

```ts
// pending_review_by is GONE from both pick-lists — the column is dropped (design pass
// v8.4.3). `updated_by` stays: display provenance the document view renders per row.
const FIELD_SELECT = 'field_key, value, updated_by, updated_at';
const SECTION_SELECT = 'section_key, parent_key, position, title, body, is_edited, ' +
  'updated_by, updated_at';
const CHANGE_SET_SELECT = 'id, job_id, author, name, description, state, review_message, ' +
  'reviewed_at, reminded_at, created_at, submitted_at, closed_at';
const CHANGE_ITEM_SELECT = 'id, seq, target_kind, target_key, op, before, after, note, ' +
  'verdict, verdict_note, proposed, verdict_at';
```

**(d) Anchor** (line 4666, unique): `function mapDbError(e: any): { status: number; body: any } | null {`

Replace the whole function (4666–4674) with:

```ts
// The RPC->HTTP seam: custom SQLSTATEs raised inside the migration's functions.
// Every friendly {…} detail comes from the TS pre-check; the in-tx raise is the
// race-closer. The two codes TS cannot pre-compute — P409S (stale_draft) and
// P409I (review_incomplete) — are DELIBERATELY detail-free here and carry a named
// re-read path (open-editor rebases and names every drop; get-change-set lists the
// unverdicted items), so nothing depends on PostgREST's `details` passthrough.
function mapDbError(e: any): { status: number; body: any } | null {
  if (e?.code === 'P0423') return { status: 423, body: { error: 'edit_locked' } };
  if (e?.code === 'P0404') return { status: 404, body: { error: 'not_found' } };
  if (e?.code === 'P0409') return { status: 409, body: { error: 'row_not_pending' } };
  if (e?.code === 'P0422') return { status: 422, body: { error: 'invalid_parent' } };
  if (e?.code === 'P422R') return { status: 422, body: { error: 'reasoning_required' } };
  if (e?.code === 'P422E') return { status: 422, body: { error: 'empty_change_set' } };
  if (e?.code === 'P409B') return { status: 409, body: { error: 'editor_busy' } };
  if (e?.code === 'P409L') return { status: 409, body: { error: 'editor_lost' } };
  if (e?.code === 'P409V') return { status: 409, body: { error: 'review_first' } };
  if (e?.code === 'P409W') return { status: 409, body: { error: 'awaiting_their_review' } };
  if (e?.code === 'P409U') return { status: 409, body: { error: 'unsent_changes' } };
  if (e?.code === 'P409I') return { status: 409, body: { error: 'review_incomplete' } };
  if (e?.code === 'P409S') return { status: 409, body: { error: 'stale_draft' } };
  if (e?.code === 'P409P') return { status: 409, body: { error: 'parent_staged_for_removal' } };
  if (e?.code === 'P409D') return { status: 409, body: { error: 'duplicate_deposit' } };
  if (e?.code === 'P409T') return { status: 409, body: { error: 'remind_throttled' } };
  return null;
}
```

*(Note the ONE behavioural change hidden in this table: `P0409` used to map to `not_cancellable` and is now raised by `apply_target` for a non-`pending` payment row, so it maps to `row_not_pending`. `cancel_job_tx`'s complete-job guard also raises `P0409` — so `cancelJob`'s own catch maps it to `not_cancellable` locally before rethrowing. That local override is written into R20.)*

**(e) Anchor** (line 4684, unique): `    switch (action) {`

Replace the switch body (4684–4702) with:

```ts
    switch (action) {
      case 'list':                return await list(req, res);
      case 'create':              return await create(req, res);
      case 'open-to-client':      return await openToClient(req, res);
      // ---- the contract-editing spine (§1.2.10) ----
      case 'open-editor':         return await openEditor(req, res);
      case 'keep-editor':         return await keepEditor(req, res);
      case 'describe-change-set': return await describeChangeSet(req, res);
      case 'unstage-change':      return await unstageChange(req, res);
      case 'finalize-changes':    return await finalizeChanges(req, res);
      case 'discard-changes':     return await discardChanges(req, res);
      case 'remind':              return await remind(req, res);
      case 'get-change-set':      return await getChangeSet(req, res);
      case 'record-verdict':      return await recordVerdict(req, res);
      case 'close-review':        return await closeReview(req, res);
      // ---- staging front doors (§1.2.6 / §1.2.7) ----
      case 'update-fields':       return await updateFields(req, res);
      case 'add-section':         return await addSection(req, res);
      case 'update-section':      return await updateSection(req, res);
      case 'delete-section':      return await deleteSection(req, res);
      case 'agree':               return await agree(req, res);
      // ---- Phase 1.3 authors these four branches in this file ----
      case 'update':
      case 'upsert-payment':
      case 'delete-payment':
      case 'cancel':
        return bad(res, `action not yet implemented: ${action}`); // REPLACED by Phase 1.3
      default:
        return bad(res, `unknown action: ${action}`);
    }
```

*(`get-change-set` is a read but stays POST like every other action except `get` — it carries a body and the seam's addressing rule is "`get` is the one GET." Stated so a builder does not "fix" it.)*

---

### R13 — IMPLEMENT §1.2.3 `get`: the envelope

**(a) Anchor** (line 4714, unique substring): `**\`agreement\`** (a computed projection like \`money\`, never stored:`

Replace from `` `payments` (`(kind='deposit') DESC, position ASC` `` through the end of that paragraph with:

```markdown
`payments` (`(kind='deposit') DESC, position ASC` — display order == fire order; the deposit test is a TS sort because PostgREST can't order by an expression), `schedule_summary`, `events` (newest-first, cap 50, `id DESC` tie-break), **`agreement`** (a computed projection like `money`, never stored: `{ last_content_change_at, admin_agreed_at, client_agreed_at, agreed }`), and the four contract-editing-spine blocks (design pass v8.4.3, all computed, none stored): **`editor`** `{ held_by, expires_at, is_me }` — the lease, so the locked-out surface can name the holder and the free-at time · **`review`** `{ change_set_id, author, name, description, submitted_at, item_count, reminded_at, awaiting: 'me'|'them' } | null` — a POINTER to the submitted set, not its items; the walk fetches `get-change-set` · **`last_review`** `{ change_set_id, name, reviewed_at, verdicts, message } | null` — the most recent `change_set_reviewed`, so the author sees the responses on load · **`draft_set`** `{ change_set_id, name, description, item_count } | null` — **the CALLER'S OWN open set only, never the other party's** · `viewer`. **Replaces B2 fold 3's `pending_changes`**: the pending changes ARE `change_items` rows carrying their own complete `before`/`after`, so no events-window projection and no 7th SQL function is needed.
```

**(b) Anchor** (line 4724, unique): `  const [clientQ, fieldsQ, sectionsQ, paymentsQ, eventsQ, agreement] = await Promise.all([`

Replace the `Promise.all` through the closing `});` of the response (lines 4724–4756) with:

```ts
  const [clientQ, fieldsQ, sectionsQ, paymentsQ, eventsQ, setsQ, agreement] = await Promise.all([
    sb.from('clients').select(CLIENT_KEYS.join(', ')).eq('id', job.client_id).single(),
    sb.from('contract_fields').select(FIELD_SELECT).eq('job_id', jobId),
    sb.from('contract_sections').select(SECTION_SELECT).eq('job_id', jobId)
      .order('position', { ascending: true }).order('section_key', { ascending: true }),
    sb.from('payment_requests').select(PAYMENT_SELECT).eq('job_id', jobId)
      .order('position', { ascending: true }),
    sb.from('events').select(EVENT_SELECT).eq('job_id', jobId)
      .order('created_at', { ascending: false }).order('id', { ascending: false }).limit(50),
    // ONE query serves `review` + `draft_set`: the job's submitted set (at most one,
    // by the partial unique index) and the caller's own open set (at most one).
    sb.from('change_sets').select(CHANGE_SET_SELECT).eq('job_id', jobId)
      .in('state', ['open', 'submitted']),
    evaluateAgreed(jobId, job.created_at)      // §1.2.6 — the same code that gates agree
  ]);
  for (const q of [clientQ, fieldsQ, sectionsQ, paymentsQ, eventsQ, setsQ]) throwIfError(q.error);
  const fields = (fieldsQ.data ?? [])
    .sort((a: any, b: any) => catalogOrder(a.field_key) - catalogOrder(b.field_key));
  const payments = (paymentsQ.data ?? []).sort((a: any, b: any) =>
    Number(b.kind === 'deposit') - Number(a.kind === 'deposit') || a.position - b.position);
  const role = access.viewer.role;
  const sets = setsQ.data ?? [];
  const submitted = sets.find((s: any) => s.state === 'submitted') ?? null;
  // draft_set is the CALLER'S OWN open set. The other party's unsent draft is
  // invisible, always — nothing was transmitted, so there is nothing to show.
  const mine = sets.find((s: any) => s.state === 'open' && s.author === role) ?? null;
  const counts = await countItems(sb, [submitted?.id, mine?.id].filter(Boolean) as string[]);
  // last_review: the newest change_set_reviewed already in the capped feed; a job whose
  // history has outrun 50 events falls back to one targeted read.
  let lastReview: any =
    (eventsQ.data ?? []).find((e: any) => e.type === 'change_set_reviewed') ?? null;
  if (!lastReview) {
    const lr = await sb.from('events').select(EVENT_SELECT).eq('job_id', jobId)
      .eq('type', 'change_set_reviewed')
      .order('id', { ascending: false }).limit(1).maybeSingle();
    throwIfError(lr.error);
    lastReview = lr.data ?? null;
  }
  const leaseLive = leaseIsLive(job);        // ONE home (editor.ts) — the page and the
                                             // list row must answer this identically
  return res.status(200).json({
    job: pick(job, JOB_KEYS),
    client: pick(clientQ.data, CLIENT_KEYS),
    money: computeMoney(job),
    contract_fields: fields,
    contract_sections: sectionsQ.data ?? [],
    payments,
    schedule_summary: computeScheduleSummary(job, payments),
    events: eventsQ.data ?? [],
    agreement: {                               // computed, never stored
      last_content_change_at: agreement.last_content_change_at,
      admin_agreed_at: agreement.admin_agreed_at,
      client_agreed_at: agreement.client_agreed_at,
      agreed: agreement.agreed
    },
    editor: {                                  // the lease (design pass v8.4.3)
      held_by: leaseLive ? job.edit_lock_by : null,
      expires_at: leaseLive ? job.edit_lock_expires_at : null,
      is_me: leaseLive && job.edit_lock_by === role
    },
    review: submitted ? {
      change_set_id: submitted.id, author: submitted.author, name: submitted.name,
      description: submitted.description, submitted_at: submitted.submitted_at,
      reminded_at: submitted.reminded_at, item_count: counts[submitted.id] ?? 0,
      awaiting: submitted.author === role ? 'them' : 'me'
    } : null,
    last_review: lastReview ? {
      change_set_id: lastReview.payload?.change_set_id ?? null,
      name: lastReview.payload?.name ?? null,
      reviewed_at: lastReview.created_at,
      verdicts: lastReview.payload?.verdicts ?? null,
      message: lastReview.payload?.message ?? null
    } : null,
    draft_set: mine ? {
      change_set_id: mine.id, name: mine.name, description: mine.description,
      item_count: counts[mine.id] ?? 0
    } : null,
    viewer: { role }                           // the ONLY per-role difference in the envelope
  });
}

// Item counts for 0–2 change sets in ONE query — never per-set.
async function countItems(sb: any, setIds: string[]): Promise<Record<string, number>> {
  const out: Record<string, number> = {};
  if (setIds.length === 0) return out;
  const q = await sb.from('change_items').select('change_set_id').in('change_set_id', setIds);
  throwIfError(q.error);
  for (const r of q.data ?? []) out[r.change_set_id] = (out[r.change_set_id] ?? 0) + 1;
  return out;
}
```

**(c) The B7 envelope-key pin.** Wherever the testing addendum pins `jobs.get`'s jq-sorted key set, it becomes **14**:

```
["agreement","client","contract_fields","contract_sections","draft_set","editor","events","job","last_review","money","payments","review","schedule_summary","viewer"]
```

**(d) The §1.2.3 phase pin** (line 3579, anchor: `**The client's \`jobs.get\` envelope is IDENTICAL to the admin's except \`viewer.role\`.**`) — still true, and now carries one more clause. Append to that paragraph:

```markdown
Design pass v8.4.3 adds four computed blocks and does not weaken the pin: `editor` and `review` are the same facts for both parties (who holds the editor, whose turn it is), `last_review` is jointly-authored history, and **`draft_set` is per-viewer by construction rather than by filtering** — it is the caller's OWN unsent set, and the other party's unsent draft is not "hidden," it does not exist as far as the wire is concerned, because nothing was transmitted. The one field-level suppression in the whole envelope is `review.items[].verdict*` while a set is `submitted` — served by `get-change-set`, not here — so the author never learns a verdict before the reviewer presses send.
```

---

### R14 — IMPLEMENT §1.2.3b `list`: the console signals (B2 fold 2, rewritten)

**(a) Anchor** (line 4772, unique substring): `**PINNED envelope:** \`{ jobs: [ { id, title, status, total_cents, updated_at } ] }\`, newest-updated first.`

Replace with:

```markdown
**PINNED envelope:** `{ jobs: [ { id, title, status, total_cents, updated_at, awaiting_my_review, awaiting_their_review, change_count, editor_held_by, viewer_agreed } ] }`, newest-updated first; the admin's rows additionally carry `client_id` and `client_name`. The five signals answer the console's only real question — *what needs me today?* — and `status` alone cannot: **`awaiting_my_review`** (a submitted set the viewer must answer) separates *needs me* from *waiting on them*; **`viewer_agreed`** separates "I haven't declared done" from "I have, and I'm waiting"; **`editor_held_by`** shows "Sean is editing right now" so nobody clicks MAKE CHANGES into a 409. **This REPLACES B2 fold 2's `pending_for_viewer`** — the rows it counted no longer carry flags (design pass v8.4.3).
```

**(b) Anchor** (line 4779, unique): `// list — the jobs index (C1). Client: own non-draft; admin: all + client_id per row.`

Replace the whole `list` function and its trailing comment (lines 4779–4803) with:

```ts
// list — the jobs index. Client: own non-draft; admin: all + client_id/client_name.
// THREE reads total for a page of jobs, never N+1 (the same posture Phase 1.4.e's
// digest sweep already takes; full scans over the listed ids are deliberate at
// solo-operator scale). `created_at` and the lease columns are selected internally
// for the fallback clock and the editor signal but stay OUT of the envelope — the
// pick-list discipline.
const LIST_COLUMNS = 'id, client_id, title, status, total_cents, updated_at, created_at, ' +
  'edit_lock_by, edit_lock_expires_at';

async function viewerSignals(sb: any, rows: any[], viewer: 'admin' | 'client') {
  const submitted = new Map<string, { author: string; count: number }>();
  const agreed = new Set<string>();
  const ids = rows.map((r) => r.id);
  if (ids.length === 0) return { submitted, agreed };
  // ONE change_sets read + ONE change_items read + ONE events read.
  const [setsQ, evsQ] = await Promise.all([
    sb.from('change_sets').select('id, job_id, author').in('job_id', ids).eq('state', 'submitted'),
    sb.from('events').select('job_id, actor, type, created_at').in('job_id', ids)
      .in('type', [...CONTENT_CHANGE, 'agreed'])
  ]);
  throwIfError(setsQ.error); throwIfError(evsQ.error);
  const setIds = (setsQ.data ?? []).map((s: any) => s.id);
  const counts: Record<string, number> = {};
  if (setIds.length) {
    const ciQ = await sb.from('change_items').select('change_set_id').in('change_set_id', setIds);
    throwIfError(ciQ.error);
    for (const r of ciQ.data ?? []) counts[r.change_set_id] = (counts[r.change_set_id] ?? 0) + 1;
  }
  for (const s of setsQ.data ?? [])
    submitted.set(s.job_id, { author: s.author, count: counts[s.id] ?? 0 });
  // viewer_agreed = the viewer's newest `agreed` postdates the job's newest content
  // change (EITHER author's — the same global clock evaluateAgreed uses), falling back
  // to the job's created_at when no content change exists yet.
  const lc = new Map<string, number>(); const mine = new Map<string, number>();
  for (const e of evsQ.data ?? []) {
    const t = Date.parse(e.created_at);
    if (e.type === 'agreed') {
      if (e.actor === viewer && t > (mine.get(e.job_id) ?? 0)) mine.set(e.job_id, t);
    } else if (t > (lc.get(e.job_id) ?? 0)) lc.set(e.job_id, t);
  }
  for (const r of rows)
    if ((mine.get(r.id) ?? 0) > (lc.get(r.id) ?? Date.parse(r.created_at))) agreed.add(r.id);
  return { submitted, agreed };
}

// KEPT VERBATIM from B2 fold 2 — the admin console shows names, not cus_ ids.
async function clientNames(sb: any, clientIds: string[]) {
  const out = new Map<string, string>(); const ids = [...new Set(clientIds)];
  if (ids.length === 0) return out;
  const q = await sb.from('clients').select('id, name').in('id', ids);
  throwIfError(q.error);
  for (const c of q.data ?? []) out.set(c.id, c.name);
  return out;
}

function listRow(r: any, viewer: 'admin' | 'client', sig: any, name?: string) {
  const sub = sig.submitted.get(r.id) ?? null;
  const leaseLive = leaseIsLive(r);          // the same predicate jobs.get uses
  const row: any = {
    id: r.id, title: r.title, status: r.status, total_cents: r.total_cents,
    updated_at: r.updated_at,
    awaiting_my_review: !!sub && sub.author !== viewer,
    awaiting_their_review: !!sub && sub.author === viewer,
    change_count: sub ? sub.count : 0,
    editor_held_by: leaseLive ? r.edit_lock_by : null,
    viewer_agreed: sig.agreed.has(r.id)
  };
  if (viewer === 'admin') { row.client_id = r.client_id; row.client_name = name ?? null; }
  return row;
}

async function list(req: any, res: any) {
  const sb = serviceClient();
  const gate = await requireAdmin(req);
  if (gate.ok) {
    const q = await sb.from('jobs').select(LIST_COLUMNS)
      .order('updated_at', { ascending: false });
    throwIfError(q.error);
    const rows = q.data ?? [];
    const [sig, names] = await Promise.all([
      viewerSignals(sb, rows, 'admin'),
      clientNames(sb, rows.map((r: any) => r.client_id))
    ]);
    return res.status(200).json({
      jobs: rows.map((r: any) => listRow(r, 'admin', sig, names.get(r.client_id)))
    });
  }
  if (gate.error === 'admin_only') {
    const cg = await requireClient(req);
    if (!cg.ok) return res.status(cg.status).json({ error: cg.error, ...(cg.detail ?? {}) });
    const q = await sb.from('jobs').select(LIST_COLUMNS)
      .eq('client_id', cg.client.id).neq('status', 'draft')
      .order('updated_at', { ascending: false });
    throwIfError(q.error);
    const rows = q.data ?? [];
    const sig = await viewerSignals(sb, rows, 'client');
    return res.status(200).json({ jobs: rows.map((r: any) => listRow(r, 'client', sig)) });
  }
  return res.status(gate.status).json({ error: gate.error, ...(gate.detail ?? {}) });
}
// (adds `requireClient` to the supa.js import line — the ONE Slice-1 caller of that gate)
```

**(c) The role-shaped-exception pin.** Anchor (line 4775, unique substring): `**The one role-shaped envelope difference in Slice 1 (stated explicitly):**`

Replace that sentence through the end of the bullet with:

```markdown
**The role-shaped envelope difference in Slice 1 (stated explicitly, and it is now TWO keys):** the admin's rows EACH carry an additive **`client_id`** and **`client_name`** (the console's list needs the owner, by name — a client's own rows would only repeat their own id and name, so both keys are omitted on the client shape). Everything else is byte-identical, including the five contract-editing-spine signals, which are viewer-relative by computation rather than by role.
```

**(d) The two jq-sorted envelopes** (for the testing addendum's byte-exact asserts):

```
client — ["awaiting_my_review","awaiting_their_review","change_count","editor_held_by","id","status","title","total_cents","updated_at","viewer_agreed"]
admin  — ["awaiting_my_review","awaiting_their_review","change_count","client_id","client_name","editor_held_by","id","status","title","total_cents","updated_at","viewer_agreed"]
```

---

### R15 — IMPLEMENT §1.2.6: `update-fields` stages · `review-change` retires · `agree` rebuilt

**Replace the whole of §1.2.6** — from its heading (line 4947, anchor: `#### 1.2.6 \`update-fields\` · \`review-change\` · \`agree\``) through the `agree` gate table's final row (line 5268, `| already \`agreed\` (replay) | 200 idempotent success (no new event, no email) |`) — with the following. **`section_place` and the section actions are §1.2.7 and are handled by R16.**

```markdown
#### 1.2.6 `update-fields` · `agree`

**Surface-language pin (for CD — the wire vocabulary does NOT rename):** the party-facing affordance for `agree` is **"I'm done making edits"**; `agreed:false, awaiting:"other_party"` renders as "You're done — waiting on <other party>"; status `agreed` renders as "Both parties are done — ready to finalize". The review walk is `get-change-set` + `record-verdict` + `close-review` (§1.2.10); the `agreement` block (§1.2.3) drives the "Are you still done making edits?" re-confirm — shown when the viewer has a prior `agreed` event that is stale and no submitted set awaits them; default-YES; confirming just calls `agree`.

**`update-fields`** — `POST /api/jobs?_action=update-fields`, either party. Req `{ job_id, fields:[{ field_key, value, note? }] }`. **It STAGES** (design pass v8.4.3): nothing reaches `contract_fields`, no event is written, and no status changes. Validation is unchanged and still all-or-nothing BEFORE the RPC: status gate, tenant gate via `requireJobAccess`, field-class gate via the catalog's `writeAuth`, and the value-shape gate for `number` / `money` / `date` types. **The reasoning gate is GONE** — an authoring note is Sean's optional post-it, and the package's required name + description is what carries intent (the requirement moved to the review flow, §1.2.10). Duplicate `field_key` entries in one batch are still rejected (400). Each entry becomes one `stage_change_tx` call in array order, so `seq` follows the array. Coalescing means a second batch touching the same key updates the existing item rather than adding one. **This action sends NO email and writes NO truth** — the code contains neither and must never grow either.

```ts
// NOTE_MAX is IMPORTED from editor.ts (§1.0.9b) — ONE bound for all three
// note-shaped fields: the author's optional post-it, the reviewer's required
// per-verdict note, and the required closing message. Do not re-declare it here.
function cleanNote(v: unknown): string | null | 'bad' {
  if (v === undefined || v === null) return null;
  if (typeof v !== 'string' || v.trim() === '' || v.length > NOTE_MAX) return 'bad';
  return v.trim();
}

async function updateFields(req: any, res: any) {
  const { job_id, fields } = req.body ?? {};
  if (typeof job_id !== 'string' || !job_id || !Array.isArray(fields) || fields.length === 0)
    return bad(res, 'job_id and a non-empty fields array are required');
  const access = await requireJobAccess(req, job_id);
  if (!access.ok) return res.status(access.status).json({ error: access.error, ...(access.detail ?? {}) });
  if (!WRITABLE.has(access.job.status))                 // fast path; the RPC re-checks under lock
    return res.status(423).json({ error: 'edit_locked' });
  const seen = new Set<string>();
  for (const f of fields) {                             // whole-batch validation, nothing staged yet
    if (!f || typeof f.field_key !== 'string' || !f.field_key
        || !('value' in f) || (f.value !== null && typeof f.value !== 'string'))
      return bad(res, 'each fields entry needs field_key (string) and value (string|null)');
    if (seen.has(f.field_key)) return bad(res, `duplicate field_key in batch: ${f.field_key}`);
    seen.add(f.field_key);
    const auth = writeAuth(f.field_key, access.viewer.role);
    if (!auth.ok) return res.status(auth.status).json({ error: auth.error, ...auth.detail });
    if (f.value !== null && auth.entry.type === 'number' && !/^\d+(\.\d+)?$/.test(f.value))
      return bad(res, `${f.field_key} must be a decimal number string`);
    if (f.value !== null && auth.entry.type === 'money' && !/^\d+$/.test(f.value))
      return bad(res, `${f.field_key} must be an integer-cents string`);
    if (f.value !== null && auth.entry.type === 'date'
        && (!DATE_RE.test(f.value) || Number.isNaN(Date.parse(f.value))))
      return bad(res, `${f.field_key} must be a real date in YYYY-MM-DD form`);
    if (cleanNote(f.note) === 'bad')
      return bad(res, `note must be a non-empty string of at most ${NOTE_MAX} chars`);
  }
  const sb = serviceClient();
  let out: any = null;
  for (const f of fields) {                             // seq follows the array order
    const { data, error } = await sb.rpc('stage_change_tx', {
      p_job_id: job_id, p_actor: access.viewer.role,
      p_kind: 'field', p_key: f.field_key, p_op: 'set',
      p_after: { value: f.value },
      p_note: cleanNote(f.note), p_lease_minutes: EDITOR_LEASE_MINUTES
    });
    throwIfError(error);                                // P409L/P0404/P0423 map upstream
    out = data;
  }
  // NO email, NO truth write, NO status key — staging changes neither.
  return res.status(200).json({ ok: true, job_id, change_set_id: out.item?.change_set_id ?? null,
    item: out.item, item_count: out.item_count });
}
```

Gate/error table — `update-fields`:

| condition | response |
|---|---|
| no/invalid JWT | 401 `unauthorized` |
| client with `setup_required` | 403 `setup_required` |
| nonexistent/other-tenant job · client on `draft` | 404 `not_found` |
| malformed body · empty/duplicate/unknown keys · bad value shape · malformed note | 400 `invalid_input` |
| projection key (`client_email`, `project_title`, `subtotal`, `discount`, `total_due`) | 400 `projection_field` `{field_key}` |
| admin-only key (`contractor_legal_name`) from client | 403 `forbidden_field` `{field_key}` |
| no live editor lease (never taken, or expired) | 409 `editor_lost` |
| no open change set (name/description not yet given) | 404 `not_found` |
| status `signing`+ (pre-check or in-tx) | 423 `edit_locked` |
| ok | 200 `{ ok, job_id, change_set_id, item, item_count }` — **no `status`, no `events`** |

**`review-change` is RETIRED** (design pass v8.4.3). One review action with two verbs over per-row flags was the per-row-flag model's API; the whole set is now reviewed at once by `record-verdict` + `close-review` (§1.2.10). The old name survives only in historical records. `409 no_rejectable_change` retires with it.

**`agree`** — `POST /api/jobs?_action=agree`, either party. Req `{ job_id }`. The settled predicate, exactly: **`agreed` ⟺ both parties' latest `agreed` events postdate `LC` (the last content change: `max(created_at)` over this job's events with `type ∈ CONTENT_CHANGE`, falling back to the job's `created_at`) AND no `submitted` change set exists on this job.** The flip is a conditional-UPDATE CAS plus a post-flip stale re-check — unchanged, and still load-bearing, because a FINALIZE can land between the predicate and the CAS. Idempotent on an already-`agreed` job.

```ts
// The predicate, recomputed from events on every call (deliberately uncached).
// Timestamp comparison is Date.parse (numeric); a same-millisecond tie fails CLOSED.
// ALSO the source of jobs.get's `agreement` block.
async function evaluateAgreed(jobId: string, jobCreatedAt: string): Promise<{
  agreed: boolean; agreed_at: string | null;
  admin_agreed_at: string | null; client_agreed_at: string | null;
  last_content_change_at: string;
}> {
  const sb = serviceClient();
  const [lcRaw, agreesQ, subQ] = await Promise.all([
    lastContentChangeAt(sb, jobId),
    sb.from('events').select('actor, created_at').eq('job_id', jobId).eq('type', 'agreed')
      .order('created_at', { ascending: false }).order('id', { ascending: false }),
    // The flag clause, design pass v8.4.3: ONE existence query replaces the two
    // pending-flag counts. An outstanding package means the contract is mid-negotiation
    // by definition, whoever authored it.
    sb.from('change_sets').select('id', { count: 'exact', head: true })
      .eq('job_id', jobId).eq('state', 'submitted')
  ]);
  throwIfError(agreesQ.error); throwIfError(subQ.error);
  const lc = lcRaw ?? jobCreatedAt;
  const latest: any = { admin: null, client: null };
  for (const ev of agreesQ.data ?? []) if (!latest[ev.actor]) latest[ev.actor] = ev.created_at;
  const lcMs = Date.parse(lc);
  const agreed = !!latest.admin && !!latest.client
    && Date.parse(latest.admin) > lcMs && Date.parse(latest.client) > lcMs
    && (subQ.count ?? 0) === 0;
  const agreed_at = agreed
    ? (Date.parse(latest.admin) > Date.parse(latest.client) ? latest.admin : latest.client)
    : null;
  return { agreed, agreed_at, admin_agreed_at: latest.admin, client_agreed_at: latest.client,
           last_content_change_at: lc };
}

async function agree(req: any, res: any) {
  const { job_id } = req.body ?? {};
  if (typeof job_id !== 'string' || !job_id) return bad(res, 'job_id required');
  const access = await requireJobAccess(req, job_id);
  if (!access.ok) return res.status(access.status).json({ error: access.error, ...(access.detail ?? {}) });
  const job = access.job;
  const role = access.viewer.role;
  const sb = serviceClient();
  if (job.status === 'agreed') {                          // idempotent success no-op
    const v = await evaluateAgreed(job_id, job.created_at);
    return res.status(200).json({ ok: true, job_id, status: 'agreed', agreed: true,
      agreed_at: v.agreed_at });
  }
  if (job.status !== 'negotiating') {
    if (job.status === 'draft')
      return bad(res, 'agree requires status negotiating or agreed (job is draft)');
    return res.status(423).json({ error: 'edit_locked' });
  }
  // The two spine guards (design pass v8.4.3), in order.
  const setsQ = await sb.from('change_sets').select('id, author, state')
    .eq('job_id', job_id).in('state', ['open', 'submitted']);
  throwIfError(setsQ.error);
  const submitted = (setsQ.data ?? []).find((s: any) => s.state === 'submitted');
  if (submitted && submitted.author !== role) {
    // You cannot assent to a state you have not reviewed.
    const c = await sb.from('change_items').select('id', { count: 'exact', head: true })
      .eq('change_set_id', submitted.id);
    throwIfError(c.error);
    return res.status(409).json({ ok: false, error: 'must_review_first',
      change_set_id: submitted.id, item_count: c.count ?? 0 });
  }
  // A submitted set the CALLER authored is fine — "here is my final" is coherent.
  const mine = (setsQ.data ?? []).find((s: any) => s.state === 'open' && s.author === role);
  if (mine) {
    const c = await sb.from('change_items').select('id', { count: 'exact', head: true })
      .eq('change_set_id', mine.id);
    throwIfError(c.error);
    if ((c.count ?? 0) > 0)
      return res.status(409).json({ ok: false, error: 'unsent_changes',
        change_set_id: mine.id, item_count: c.count });
    // An EMPTY open set is housekeeping, not a decision: drop it and release the lease
    // rather than blocking an agree on a set that says nothing.
    await sb.from('change_sets').delete().eq('id', mine.id);
    await sb.from('jobs').update({ edit_lock_by: null, edit_lock_acquired_at: null,
      edit_lock_expires_at: null }).eq('id', job_id).eq('edit_lock_by', role);
  }
  await appendEvent(sb, { job_id, actor: role, type: 'agreed', payload: {} });  // per-party assent
  const verdict = await evaluateAgreed(job_id, job.created_at);
  if (!verdict.agreed)
    return res.status(200).json({ ok: true, job_id, status: 'negotiating',
      agreed: false, awaiting: 'other_party' });
  const flip = await sb.from('jobs').update({ status: 'agreed' })
    .eq('id', job_id).eq('status', 'negotiating').select('id');   // CAS: transition 3, sole owner
  throwIfError(flip.error);
  if (!flip.data?.length) {                               // lost the CAS: report current truth
    const now = await sb.from('jobs').select('status, created_at').eq('id', job_id).single();
    throwIfError(now.error);
    if (now.data.status === 'agreed') {
      const v = await evaluateAgreed(job_id, job.created_at);
      return res.status(200).json({ ok: true, job_id, status: 'agreed', agreed: true,
        agreed_at: v.agreed_at });
    }
    return res.status(200).json({ ok: true, job_id, status: now.data.status,
      agreed: false, awaiting: 'other_party' });
  }
  // Post-flip stale re-check: a FINALIZE can land between evaluation and the CAS.
  // An undeserved 'agreed' must never survive (activate-signing requires it; GOALS #5).
  const recheck = await evaluateAgreed(job_id, job.created_at);
  if (!recheck.agreed) {
    await sb.from('jobs').update({ status: 'negotiating' })
      .eq('id', job_id).eq('status', 'agreed');
    await appendEvent(sb, { job_id, actor: 'system', type: 'status_changed',
      payload: { from: 'agreed', to: 'negotiating', reason: 'stale_agree_guard' } });
    return res.status(200).json({ ok: true, job_id, status: 'negotiating',
      agreed: false, awaiting: 'other_party' });
  }
  await appendEvent(sb, { job_id, actor: role, type: 'status_changed',
    payload: { from: 'negotiating', to: 'agreed' } });
  const clientQ = await sb.from('clients').select('*').eq('id', job.client_id).single();
  throwIfError(clientQ.error);
  await ensureStripeCustomer(sb, clientQ.data);           // THE Stripe moment (v8.4.2 N15)
  const adminMsg = contractAgreedEmail({ job_title: job.title, client_name: clientQ.data.name,
    job_url: `${requestBaseUrl(req)}/` });
  await sendEmail({ to: ADMIN_NOTIFY_EMAIL, subject: adminMsg.subject, html: adminMsg.html,
    text: adminMsg.text, template_key: 'contract_agreed', job_id, client_id: job.client_id });
  const clientMsg = contractAgreedClientEmail({ client_name: clientQ.data.name,
    job_title: job.title, contractor_name: job.contractor_legal_name,
    portal_url: `${requestBaseUrl(req)}/` });
  await sendEmail({ to: clientQ.data.email, subject: clientMsg.subject, html: clientMsg.html,
    text: clientMsg.text, template_key: 'contract_agreed_client', job_id, client_id: job.client_id });
  const flipStamp = new Date().toISOString();
  await sb.from('jobs')
    .update({ admin_last_notified_at: flipStamp, client_last_notified_at: flipStamp })
    .eq('id', job_id);
  return res.status(200).json({ ok: true, job_id, status: 'agreed', agreed: true,
    agreed_at: verdict.agreed_at });
}
```

Gate/error table — `agree`:

| condition | response |
|---|---|
| no/invalid JWT | 401 `unauthorized` |
| client with `setup_required` | 403 `setup_required` |
| nonexistent/other-tenant job · client on `draft` | 404 `not_found` |
| status = `draft` | 400 `invalid_input` (a malformed ask) |
| status `signing`+ | 423 `edit_locked` (the job is write-frozen) |
| a `submitted` set the caller did NOT author | 409 `must_review_first` `{ change_set_id, item_count }` |
| the caller holds a lease over a NON-EMPTY open set | 409 `unsent_changes` `{ change_set_id, item_count }` |
| the caller holds a lease over an EMPTY open set | the set is deleted, the lease released, then proceed |
| the OTHER party holds a live lease | proceed — unsent edits do not exist yet |
| a `submitted` set the caller DID author | proceed — "here is my final" is coherent |
| assent recorded, other party outstanding/stale | 200 `{ ok, status:"negotiating", agreed:false, awaiting:"other_party" }` |
| completing assent | 200 `{ ok, status:"agreed", agreed:true, agreed_at }` + `ensureStripeCustomer` (non-blocking) + the `contract_agreed` / `contract_agreed_client` pair + both digest stamps advanced |
| already `agreed` (replay) | 200 idempotent success (no new event, no email) |
```

---

### R16 — IMPLEMENT §1.2.7: the three section actions stage

**Replace §1.2.7's mechanic paragraph and all three functions** — from line 5278 (anchor: `**Mechanic (all three)**: either party; three-check write auth`) through the closing fence of `deleteSection` (line 5381) — with:

```markdown
**Mechanic (all three)**: either party; the same three checks as before (status gate `draft`-admin / `negotiating`-both / `agreed`-both, `signing`+ → 423; tenant gate; no field-class gate — sections have no classes) **plus the two spine guards: a live editor lease and an open change set.** All three now **STAGE** — nothing reaches `contract_sections`, no event fires, no status changes, and there is no per-row flag to flip (the column is dropped). The reasoning requirement is GONE from authoring; a note is optional. **`section_place` is NOT called at stage time** — placement intent travels as `after_key` and is resolved against final truth by `apply_target` at FINALIZE, which is what keeps a staged reorder correct even if the tier re-spaces in between. **A staged `remove` on a parent SUBSUMES staged items on its descendants** (the response returns `subsumed_keys`), and staging under a section already staged for removal is `409 parent_staged_for_removal`. `validateSectionBody`'s three §2g token checks run at STAGE time — a body that drops a required token must never enter the store, let alone a signed PDF. Key-minting for a party-added section is unchanged (`mintSectionKey()` → `custom_<8-char Crockford>`), minted at stage time so the item has a stable coalescing key; the PK collision retry moves to FINALIZE's insert, where the key finally meets the table.

```ts
async function addSection(req: any, res: any) {
  const { job_id, title, body, parent_key } = req.body ?? {};
  if (typeof job_id !== 'string' || !job_id) return bad(res, 'job_id required');
  if (typeof title !== 'string' || !title.trim()) return bad(res, 'non-empty title required');
  if (typeof body !== 'string') return bad(res, 'body (string, may be empty) required');
  if (parent_key !== undefined && parent_key !== null && typeof parent_key !== 'string')
    return bad(res, 'parent_key must be a string or null when given');
  const hasAfter = 'after_key' in (req.body ?? {});
  const after_key = req.body?.after_key;
  if (hasAfter && after_key !== null && typeof after_key !== 'string')
    return bad(res, 'after_key must be a string or null when given');
  const note = cleanNote(req.body?.note);
  if (note === 'bad') return bad(res, `note must be a non-empty string of at most ${NOTE_MAX} chars`);
  const access = await requireJobAccess(req, job_id);
  if (!access.ok) return res.status(access.status).json({ error: access.error, ...(access.detail ?? {}) });
  if (!WRITABLE.has(access.job.status)) return res.status(423).json({ error: 'edit_locked' });
  // §2g: party-added body — syntax + known-token checks only (no required set for a custom_ key).
  const tok = validateSectionBody(null, body, ALLOWED_BODY_TOKENS);
  if (!tok.ok) return res.status(422).json({ error: tok.error, ...tok.detail });
  const key = mintSectionKey();                    // custom_<8-char Crockford body>
  const after: any = { section_key: key, title: title.trim(), body,
    parent_key: parent_key ?? null };
  if (hasAfter) after.after_key = after_key;       // presence vs absence is meaningful
  const { data, error } = await serviceClient().rpc('stage_change_tx', {
    p_job_id: job_id, p_actor: access.viewer.role, p_kind: 'section', p_key: key,
    p_op: 'add', p_after: after, p_note: note, p_lease_minutes: EDITOR_LEASE_MINUTES
  });
  throwIfError(error);
  return res.status(200).json({ ok: true, job_id, change_set_id: data.item?.change_set_id ?? null,
    section_key: key, item: data.item, item_count: data.item_count });
}

async function updateSection(req: any, res: any) {
  const b = req.body ?? {};
  const { job_id, section_key, title, body } = b;
  if (typeof job_id !== 'string' || !job_id || typeof section_key !== 'string' || !section_key)
    return bad(res, 'job_id and section_key required');
  if (title === undefined && body === undefined && !('parent_key' in b) && !('after_key' in b))
    return bad(res, 'at least one of title, body, parent_key, after_key required');
  if (title !== undefined && (typeof title !== 'string' || !title.trim()))
    return bad(res, 'title must be a non-empty string when given');
  if (body !== undefined && typeof body !== 'string')
    return bad(res, 'body must be a string when given');
  if ('parent_key' in b && b.parent_key !== null && typeof b.parent_key !== 'string')
    return bad(res, 'parent_key must be a string or null when given');
  if ('after_key' in b && b.after_key !== null && typeof b.after_key !== 'string')
    return bad(res, 'after_key must be a string or null when given');
  const note = cleanNote(b.note);
  if (note === 'bad') return bad(res, `note must be a non-empty string of at most ${NOTE_MAX} chars`);
  const access = await requireJobAccess(req, job_id);
  if (!access.ok) return res.status(access.status).json({ error: access.error, ...(access.detail ?? {}) });
  if (!WRITABLE.has(access.job.status)) return res.status(423).json({ error: 'edit_locked' });
  // §2g token preservation: (a) syntax, (b) known tokens, (c) the library row's required
  // set — a body that silently drops {{project_scope}} must never enter the change store.
  if (body !== undefined) {
    const tok = validateSectionBody(section_key, body, ALLOWED_BODY_TOKENS);
    if (!tok.ok) return res.status(422).json({ error: tok.error, ...tok.detail });
  }
  const after: any = {};
  if (title !== undefined) after.title = title.trim();
  if (body !== undefined) after.body = body;
  if ('parent_key' in b) after.parent_key = b.parent_key;
  if ('after_key' in b) after.after_key = b.after_key;
  const { data, error } = await serviceClient().rpc('stage_change_tx', {
    p_job_id: job_id, p_actor: access.viewer.role, p_kind: 'section', p_key: section_key,
    p_op: 'set', p_after: after, p_note: note, p_lease_minutes: EDITOR_LEASE_MINUTES
  });
  throwIfError(error);   // P409L → 409 editor_lost · P409P → 409 parent_staged_for_removal
  return res.status(200).json({ ok: true, job_id, change_set_id: data.item?.change_set_id ?? null,
    item: data.item, item_count: data.item_count });
}

async function deleteSection(req: any, res: any) {
  const { job_id, section_key } = req.body ?? {};
  if (typeof job_id !== 'string' || !job_id || typeof section_key !== 'string' || !section_key)
    return bad(res, 'job_id and section_key required');
  const note = cleanNote(req.body?.note);
  if (note === 'bad') return bad(res, `note must be a non-empty string of at most ${NOTE_MAX} chars`);
  const access = await requireJobAccess(req, job_id);
  if (!access.ok) return res.status(access.status).json({ error: access.error, ...(access.detail ?? {}) });
  if (!WRITABLE.has(access.job.status)) return res.status(423).json({ error: 'edit_locked' });
  const { data, error } = await serviceClient().rpc('stage_change_tx', {
    p_job_id: job_id, p_actor: access.viewer.role, p_kind: 'section', p_key: section_key,
    p_op: 'remove', p_after: null, p_note: note, p_lease_minutes: EDITOR_LEASE_MINUTES
  });
  throwIfError(error);
  // The snapshot (row + children) lands in the item's `before` — which is exactly what
  // makes a reviewer's REJECT able to restore the whole subtree (B2 fold 5, harvested).
  return res.status(200).json({ ok: true, job_id, change_set_id: data.item?.change_set_id ?? null,
    item: data.item, item_count: data.item_count, subsumed_keys: data.subsumed_keys });
}
```
```

**And replace the gate/error table** (lines 5383–5397) with:

```markdown
Gate/error table — all three section actions:

| condition | response |
|---|---|
| no/invalid JWT | 401 `unauthorized` |
| client with `setup_required` | 403 `setup_required` |
| nonexistent/other-tenant job · client on `draft` | 404 `not_found` |
| no live editor lease | 409 `editor_lost` |
| no open change set | 404 `not_found` |
| `section_key` matches no row (update/delete) | 404 `not_found` (in-tx `P0404`) |
| malformed body (per the validations above) | 400 `invalid_input` |
| staging under a section already staged for removal | 409 `parent_staged_for_removal` `{parent_key}` |
| a second `add` on the same staged key · an `add` over an existing target | 400 `invalid_input` (the op-transition table) |
| §2g body-token violation: malformed · unknown · a library row's required token dropped | 422 `token_syntax` `{message}` · `unknown_token` `{tokens}` · `required_token_missing` `{section_key, missing}` — nothing staged |
| status `signing`+ | 423 `edit_locked` |
| ok | 200 `{ ok, job_id, change_set_id, item, item_count, subsumed_keys? }` — **no `status`, no `events`, no truth row** |

**Reparent legality (`422 invalid_parent`) is enforced at APPLY, not at stage** — a promote/demote is legal against *final* truth, and a set may legitimately delete the offending child earlier in the same package. FINALIZE raises `P0422` from `apply_target` and the item that caused it is named by the response's `item_count` position; the UI's own tree already prevents the illegal shapes, so this is a backstop rather than a path.
```


---

### R17 — IMPLEMENT: NEW §1.2.10, the contract-editing spine actions (complete)

**Anchor** (line 5399, unique): `#### 1.2.8 What this phase deliberately does NOT do`

Insert the following NEW section IMMEDIATELY BEFORE that heading (so §1.2.10 sits after §1.2.7 and before §1.2.8 renumbers — keep the existing §1.2.8 / §1.2.9 numbers; the new section is deliberately numbered 1.2.10 and 1.2.11 so no existing cross-reference breaks):

```markdown
#### 1.2.10 The contract-editing spine — the editor lease, the change set, the review walk

Ten actions in the same file, same prelude, same error mapping. Together they are the whole coordination mechanism: **who may write** (the lease), **what a package is** (the change set), and **how it is answered** (the review walk). Nothing here writes truth except `finalize-changes` and `close-review`, and both do it inside their RPC.

**`open-editor`** — `POST /api/jobs?_action=open-editor`, either party. Req `{ job_id }`. THE MAKE CHANGES button, and also RESUME: it acquires or refreshes the lease and returns the caller's open set with any stale drops named. It is the ONLY action that acquires.

```ts
async function openEditor(req: any, res: any) {
  const { job_id } = req.body ?? {};
  if (typeof job_id !== 'string' || !job_id) return bad(res, 'job_id required');
  const access = await requireJobAccess(req, job_id);
  if (!access.ok) return res.status(access.status).json({ error: access.error, ...(access.detail ?? {}) });
  const sb = serviceClient();
  const { data, error } = await sb.rpc('acquire_editor_tx', {
    p_job_id: job_id, p_actor: access.viewer.role, p_lease_minutes: EDITOR_LEASE_MINUTES
  });
  if (error) {
    // The three 409s that need a friendly detail get it HERE — the in-tx raise is the
    // race-closer, and PostgREST's `details` passthrough is never relied on.
    if (error.code === 'P409B') {
      const j = await sb.from('jobs').select('edit_lock_by, edit_lock_expires_at')
        .eq('id', job_id).single();
      throwIfError(j.error);
      return res.status(409).json({ error: 'editor_busy',
        held_by: j.data.edit_lock_by, expires_at: j.data.edit_lock_expires_at });
    }
    if (error.code === 'P409W' || error.code === 'P409V') {
      const s = await sb.from('change_sets').select(CHANGE_SET_SELECT)
        .eq('job_id', job_id).eq('state', 'submitted').single();
      throwIfError(s.error);
      const c = await sb.from('change_items').select('id', { count: 'exact', head: true })
        .eq('change_set_id', s.data.id);
      throwIfError(c.error);
      return error.code === 'P409W'
        ? res.status(409).json({ error: 'awaiting_their_review', change_set_id: s.data.id,
            submitted_at: s.data.submitted_at, reminded_at: s.data.reminded_at })
        : res.status(409).json({ error: 'review_first', change_set_id: s.data.id,
            item_count: c.count ?? 0 });
    }
    throwIfError(error);
  }
  // Decorate the stale drops with HUMAN labels — the prompt must never print a raw key
  // (GOALS #3). itemLabel is editor.ts's ONE home for that mapping.
  const dropped = (data.stale_dropped ?? []).map((d: any) => ({
    ...d, label: itemLabel({ target_kind: d.kind, target_key: d.key }, catalogEntry(d.key))
  }));
  let items: any[] = [];
  if (data.change_set) {
    const q = await sb.from('change_items').select(CHANGE_ITEM_SELECT)
      .eq('change_set_id', data.change_set.id).order('seq', { ascending: true });
    throwIfError(q.error);
    items = q.data ?? [];
  }
  return res.status(200).json({ ok: true, job_id, editor: data.editor,
    change_set: data.change_set, items, stale_dropped: dropped,
    set_discarded: data.set_discarded === true,
    heartbeat_minutes: EDITOR_HEARTBEAT_MINUTES });
}
```

| condition | response |
|---|---|
| nonexistent/other-tenant job · client on `draft` | 404 `not_found` |
| status ∉ `{draft, negotiating, agreed}` | 423 `edit_locked` |
| the OTHER party holds a live lease | 409 `editor_busy` `{ held_by, expires_at }` |
| a `submitted` set the caller AUTHORED | 409 `awaiting_their_review` `{ change_set_id, submitted_at, reminded_at }` |
| a `submitted` set awaiting the CALLER | 409 `review_first` `{ change_set_id, item_count }` |
| ok | 200 `{ ok, job_id, editor, change_set\|null, items, stale_dropped, set_discarded, heartbeat_minutes }` |

**`keep-editor`** — `POST /api/jobs?_action=keep-editor`, either party. Req `{ job_id }`. The heartbeat, fired every `EDITOR_HEARTBEAT_MINUTES`. **It can never ACQUIRE** — that split is what stops a background poll from silently stealing a lease the moment the real holder's lapses. One conditional UPDATE; no RPC needed.

```ts
async function keepEditor(req: any, res: any) {
  const { job_id } = req.body ?? {};
  if (typeof job_id !== 'string' || !job_id) return bad(res, 'job_id required');
  const access = await requireJobAccess(req, job_id);
  if (!access.ok) return res.status(access.status).json({ error: access.error, ...(access.detail ?? {}) });
  const expires = leaseExpiresAt();          // the ONE app-clock lease write (editor.ts)
  const upd = await serviceClient().from('jobs')
    .update({ edit_lock_expires_at: expires })
    .eq('id', job_id).eq('edit_lock_by', access.viewer.role)
    .gt('edit_lock_expires_at', new Date().toISOString())   // REFRESH-ONLY: never acquires
    .select('edit_lock_by, edit_lock_expires_at');
  throwIfError(upd.error);
  if (!upd.data?.length) return res.status(409).json({ error: 'editor_lost' });
  return res.status(200).json({ ok: true, job_id,
    editor: { held_by: upd.data[0].edit_lock_by, expires_at: upd.data[0].edit_lock_expires_at,
              is_me: true } });
}
```

**`describe-change-set`** — `POST /api/jobs?_action=describe-change-set`, either party. Req `{ job_id, name, description }`. The FIRST modal screen; it is what CREATES the set, and it is an idempotent upsert so revising a description later is the same call.

```ts
async function describeChangeSet(req: any, res: any) {
  const { job_id, name, description } = req.body ?? {};
  if (typeof job_id !== 'string' || !job_id) return bad(res, 'job_id required');
  if (typeof name !== 'string' || !name.trim() || name.trim().length > CHANGE_SET_NAME_MAX)
    return bad(res, `name is required and must be at most ${CHANGE_SET_NAME_MAX} characters`);
  if (typeof description !== 'string' || !description.trim()
      || description.trim().length > CHANGE_SET_DESC_MAX)
    return bad(res, `description is required and must be at most ${CHANGE_SET_DESC_MAX} characters`);
  const access = await requireJobAccess(req, job_id);
  if (!access.ok) return res.status(access.status).json({ error: access.error, ...(access.detail ?? {}) });
  const { data, error } = await serviceClient().rpc('describe_change_set_tx', {
    p_job_id: job_id, p_actor: access.viewer.role, p_set_id: mintId('chg'),
    p_name: name.trim(), p_description: description.trim()
  });
  throwIfError(error);   // P409L → 409 editor_lost · P0423 → 423 · P0404 → 404
  return res.status(200).json({ ok: true, job_id, change_set: data });
}
```

**`unstage-change`** — `POST /api/jobs?_action=unstage-change`, either party. Req `{ job_id, item_ids: [number] }`. Sean's sticky-menu RESET. Idempotent; unknown ids are silently skipped (the `removed` count is the truth, not an echo — the same discipline `review-change` approve used to carry).

```ts
async function unstageChange(req: any, res: any) {
  const { job_id, item_ids } = req.body ?? {};
  if (typeof job_id !== 'string' || !job_id) return bad(res, 'job_id required');
  if (!Array.isArray(item_ids) || item_ids.length === 0
      || !item_ids.every((n: any) => Number.isInteger(n)))
    return bad(res, 'item_ids must be a non-empty array of integers');
  const access = await requireJobAccess(req, job_id);
  if (!access.ok) return res.status(access.status).json({ error: access.error, ...(access.detail ?? {}) });
  const { data, error } = await serviceClient().rpc('unstage_change_tx', {
    p_job_id: job_id, p_actor: access.viewer.role, p_item_ids: item_ids,
    p_lease_minutes: EDITOR_LEASE_MINUTES
  });
  throwIfError(error);
  return res.status(200).json({ ok: true, job_id, removed: data.removed,
    item_count: data.item_count });
}
```

**`finalize-changes`** — `POST /api/jobs?_action=finalize-changes`, either party. Req `{ job_id }`. **The hard submission gate.** The whole semantic lives in `finalize_change_set_tx` (§1.2.0). No email here — the notification layer binds to the `changes_submitted` event (design pass v8.4.1/v8.4.3 boundary).

```ts
async function finalizeChanges(req: any, res: any) {
  const { job_id } = req.body ?? {};
  if (typeof job_id !== 'string' || !job_id) return bad(res, 'job_id required');
  const access = await requireJobAccess(req, job_id);
  if (!access.ok) return res.status(access.status).json({ error: access.error, ...(access.detail ?? {}) });
  const { data, error } = await serviceClient().rpc('finalize_change_set_tx', {
    p_job_id: job_id, p_actor: access.viewer.role
  });
  throwIfError(error);   // P409L/P0404/P0423/P409S/P422E/P409D/P0422 all map upstream
  return res.status(200).json({ ok: true, job_id, status: data.status,
    change_set: data.change_set, item_count: data.item_count, events: data.events,
    notified: data.change_set.state === 'submitted' });
}
```

| condition | response |
|---|---|
| no live lease | 409 `editor_lost` |
| no open set owned by the caller | 404 `not_found` |
| status ∉ `{draft, negotiating, agreed}` | 423 `edit_locked` |
| an item's `before` no longer matches truth | 409 `stale_draft` (no detail — re-call `open-editor` for the named drops) |
| every item was a net no-op | 422 `empty_change_set` (the set stays `open`) |
| the applied schedule would hold two booking payments | 409 `duplicate_deposit` |
| an applied reparent is illegal (depth-2 / dangling / demote-with-children) | 422 `invalid_parent` |
| ok at `draft` | 200 `{ …, status:"draft", change_set:{state:"closed"}, notified:false }` |
| ok at `negotiating` | 200 `{ …, status:"negotiating", change_set:{state:"submitted"}, notified:true }` |
| ok at `agreed` | 200 `{ …, status:"negotiating", … }` — **the ninth transition, sole owner** |

**`discard-changes`** — `POST /api/jobs?_action=discard-changes`, either party. Req `{ job_id }` → `200 { ok, job_id, discarded_item_count }`. Hard-deletes the set and its items, releases the lease, writes no event. Errors: 409 `editor_lost` · 404 `not_found`.

```ts
async function discardChanges(req: any, res: any) {
  const { job_id } = req.body ?? {};
  if (typeof job_id !== 'string' || !job_id) return bad(res, 'job_id required');
  const access = await requireJobAccess(req, job_id);
  if (!access.ok) return res.status(access.status).json({ error: access.error, ...(access.detail ?? {}) });
  const { data, error } = await serviceClient().rpc('discard_change_set_tx', {
    p_job_id: job_id, p_actor: access.viewer.role
  });
  throwIfError(error);
  return res.status(200).json({ ok: true, job_id,
    discarded_item_count: data.discarded_item_count });
}
```

**`remind`** — `POST /api/jobs?_action=remind`, either party. Req `{ job_id }`. The author's only move while waiting. The throttle is a conditional UPDATE, not a check-then-act, so two taps cannot both send.

```ts
async function remind(req: any, res: any) {
  const { job_id } = req.body ?? {};
  if (typeof job_id !== 'string' || !job_id) return bad(res, 'job_id required');
  const access = await requireJobAccess(req, job_id);
  if (!access.ok) return res.status(access.status).json({ error: access.error, ...(access.detail ?? {}) });
  const sb = serviceClient();
  const role = access.viewer.role;
  const setQ = await sb.from('change_sets').select(CHANGE_SET_SELECT)
    .eq('job_id', job_id).eq('state', 'submitted').maybeSingle();
  throwIfError(setQ.error);
  if (!setQ.data || setQ.data.author !== role)
    return res.status(404).json({ error: 'not_found' });   // not your package to chase
  const cutoff = remindCutoffIso();          // the filter and the 409 below derive from
  const now = new Date().toISOString();      // ONE constant, in ONE place (editor.ts)
  // Conditional UPDATE = the throttle. `.or()` covers the never-reminded case.
  const upd = await sb.from('change_sets').update({ reminded_at: now })
    .eq('id', setQ.data.id).or(`reminded_at.is.null,reminded_at.lt.${cutoff}`)
    .select('id, reminded_at');
  throwIfError(upd.error);
  if (!upd.data?.length) {
    return res.status(409).json({ error: 'remind_throttled',
      retry_after_seconds: remindRetryAfterSeconds(setQ.data.reminded_at) });
  }
  // The SEND is the notification layer's (design pass v8.4.1 successor): this action
  // owns the throttle and the stamp; the email body and its template_key are P2's.
  return res.status(200).json({ ok: true, job_id, change_set_id: setQ.data.id,
    reminded_at: now });
}
```

**`get-change-set`** — `POST /api/jobs?_action=get-change-set`, either party. Req `{ job_id, change_set_id }`. The review walk's data, the author's read of the responses, and the history read — one shape for all three. **Verdicts are NULLED for the author while the set is `submitted`**, so nobody learns a verdict before the reviewer presses send.

```ts
async function getChangeSet(req: any, res: any) {
  const { job_id, change_set_id } = req.body ?? {};
  if (typeof job_id !== 'string' || !job_id
      || typeof change_set_id !== 'string' || !change_set_id)
    return bad(res, 'job_id and change_set_id required');
  const access = await requireJobAccess(req, job_id);
  if (!access.ok) return res.status(access.status).json({ error: access.error, ...(access.detail ?? {}) });
  const sb = serviceClient();
  const role = access.viewer.role;
  const setQ = await sb.from('change_sets').select(CHANGE_SET_SELECT)
    .eq('id', change_set_id).eq('job_id', job_id).maybeSingle();
  throwIfError(setQ.error);
  const set = setQ.data;
  // An `open` set belongs to its author alone — the other party's unsent draft is not
  // "hidden", it does not exist on the wire. 404, existence-hiding as everywhere else.
  if (!set || (set.state === 'open' && set.author !== role))
    return res.status(404).json({ error: 'not_found' });
  const itemsQ = await sb.from('change_items').select(CHANGE_ITEM_SELECT)
    .eq('change_set_id', set.id).order('seq', { ascending: true });
  throwIfError(itemsQ.error);
  const hideVerdicts = set.state === 'submitted' && set.author === role;
  const items = (itemsQ.data ?? []).map((it: any) => ({
    ...it,
    label: itemLabel(it, catalogEntry(it.target_key)),
    ...(hideVerdicts ? { verdict: null, verdict_note: null, proposed: null, verdict_at: null } : {})
  }));
  return res.status(200).json({ ok: true, job_id, change_set: set, items,
    viewer_is_reviewer: set.state === 'submitted' && set.author !== role,
    remaining: items.filter((i: any) => !i.verdict).map((i: any) => i.id) });
}
```

**`record-verdict`** — `POST /api/jobs?_action=record-verdict`, the reviewer only. Req `{ job_id, change_set_id, item_id, verdict, note, proposed? }`. Recorded incrementally so a twenty-item walk survives a crashed tab; **effects apply only at `close-review`**, so the document does not mutate under a reviewer still making up their mind. Idempotent — re-recording overwrites.

```ts
async function recordVerdict(req: any, res: any) {
  const b = req.body ?? {};
  const { job_id, change_set_id, item_id, verdict } = b;
  if (typeof job_id !== 'string' || !job_id
      || typeof change_set_id !== 'string' || !change_set_id
      || !Number.isInteger(item_id))
    return bad(res, 'job_id, change_set_id and an integer item_id are required');
  if (verdict !== 'approve' && verdict !== 'reject' && verdict !== 'propose')
    return bad(res, "verdict must be 'approve', 'reject' or 'propose'");
  const note = cleanNote(b.note);
  if (note === 'bad')
    return bad(res, `note must be a non-empty string of at most ${NOTE_MAX} chars`);
  // THE asymmetry that is NOT here: inside a review flow every verdict needs a note,
  // approve included (uxui_CONTRACT_EDITING.md: "in all cases you must add notes to
  // proceed"). The bare-click APPROVE is `agree`, a different act on a different surface.
  if (note === null)
    return res.status(422).json({ error: 'reasoning_required', item_id, verdict });
  const access = await requireJobAccess(req, job_id);
  if (!access.ok) return res.status(access.status).json({ error: access.error, ...(access.detail ?? {}) });
  const sb = serviceClient();
  const role = access.viewer.role;
  const setQ = await sb.from('change_sets').select('id, author, state')
    .eq('id', change_set_id).eq('job_id', job_id).eq('state', 'submitted').maybeSingle();
  throwIfError(setQ.error);
  if (!setQ.data || setQ.data.author === role)
    return res.status(404).json({ error: 'not_found' });   // not your review
  const itQ = await sb.from('change_items').select('id, op, target_kind, target_key, after')
    .eq('id', item_id).eq('change_set_id', change_set_id).maybeSingle();
  throwIfError(itQ.error);
  if (!itQ.data) return res.status(404).json({ error: 'not_found' });
  let proposed: any = null;
  if (verdict === 'propose') {
    if (itQ.data.op === 'remove')
      return bad(res, 'propose is not applicable to a removal — approve it or reject it');
    if (!b.proposed || typeof b.proposed !== 'object' || Array.isArray(b.proposed))
      return bad(res, 'propose requires a proposed object');
    // The seam to the value layer: `proposed` is a partial comparable snapshot whose
    // keys must belong to this kind, and money is ALWAYS resolved integer cents —
    // no expression ever reaches the database (design pass v8.4.3 N13).
    const allowed = new Set(comparableKeys(itQ.data.target_kind));
    for (const k of Object.keys(b.proposed))
      if (!allowed.has(k)) return bad(res, `proposed key not valid for a ${itQ.data.target_kind}: ${k}`);
    proposed = { ...(itQ.data.after ?? {}), ...b.proposed };
  }
  const upd = await sb.from('change_items')
    .update({ verdict, verdict_note: note, proposed, verdict_at: new Date().toISOString() })
    .eq('id', item_id).eq('change_set_id', change_set_id).select('id');
  throwIfError(upd.error);
  const rest = await sb.from('change_items').select('id')
    .eq('change_set_id', change_set_id).is('verdict', null);
  throwIfError(rest.error);
  return res.status(200).json({ ok: true, job_id, item_id, verdict,
    remaining: (rest.data ?? []).map((r: any) => r.id) });
}
```

**`close-review`** — `POST /api/jobs?_action=close-review`, the reviewer only. Req `{ job_id, change_set_id, message, next }` where `next` is `'edit' | 'approve'` (Sean's A/B toggle, exclusive by construction — ONE enum, not two booleans). The whole semantic lives in `close_review_tx` (§1.2.0). On `next:'approve'` the handler then runs the SAME completing-assent tail `agree` runs, so there is one path to `agreed` and one place the flip pair fires.

```ts
async function closeReview(req: any, res: any) {
  const { job_id, change_set_id, message, next } = req.body ?? {};
  if (typeof job_id !== 'string' || !job_id
      || typeof change_set_id !== 'string' || !change_set_id)
    return bad(res, 'job_id and change_set_id required');
  if (next !== 'edit' && next !== 'approve')
    return bad(res, "next must be 'edit' or 'approve'");
  const msg = cleanNote(message);
  if (msg === 'bad') return bad(res, `message must be at most ${NOTE_MAX} chars`);
  if (msg === null) return res.status(422).json({ error: 'reasoning_required', field: 'message' });
  const access = await requireJobAccess(req, job_id);
  if (!access.ok) return res.status(access.status).json({ error: access.error, ...(access.detail ?? {}) });
  const sb = serviceClient();
  const role = access.viewer.role;
  const { data, error } = await sb.rpc('close_review_tx', {
    p_job_id: job_id, p_actor: role, p_set_id: change_set_id,
    p_message: msg, p_next: next, p_lease_minutes: EDITOR_LEASE_MINUTES
  });
  if (error) {
    if (error.code === 'P409I') {                 // name the stragglers HERE, not in the raise
      const rest = await sb.from('change_items').select('id')
        .eq('change_set_id', change_set_id).is('verdict', null);
      throwIfError(rest.error);
      return res.status(409).json({ error: 'review_incomplete',
        remaining: (rest.data ?? []).map((r: any) => r.id) });
    }
    throwIfError(error);
  }
  if (next === 'edit') {
    return res.status(200).json({ ok: true, job_id, change_set: data.change_set,
      verdicts: data.verdicts, events: data.events, editor: data.editor, agreed: false });
  }
  // next === 'approve': close_review_tx already appended the reviewer's `agreed` event
  // inside the transaction. Now run the SAME completing-assent tail agree() runs — one
  // path to `agreed`, one place the flip pair and ensureStripeCustomer fire.
  const jobQ = await sb.from('jobs').select(JOB_COLUMNS).eq('id', job_id).single();
  throwIfError(jobQ.error);
  const outcome = await completeAssent(req, sb, jobQ.data, role);
  return res.status(200).json({ ok: true, job_id, change_set: data.change_set,
    verdicts: data.verdicts, events: data.events, editor: data.editor, ...outcome });
}
```

**`completeAssent` — the shared tail.** `agree` and `close-review(next:'approve')` both reach the flip, so the CAS + post-flip stale re-check + `ensureStripeCustomer` + the flip pair + the digest stamps live in ONE function that both call. Extract it from §1.2.6's `agree` (everything from `const verdict = await evaluateAgreed(...)` onward) into:

```ts
// The completing-assent tail, shared by agree() and close-review(next:'approve').
// The caller has ALREADY appended its own `agreed` event; this evaluates, flips, and
// fires. Two callers, ONE path to `agreed` — a second copy would be the known-wrong-
// twin pattern the plan bans.
async function completeAssent(req: any, sb: any, job: any, role: 'admin' | 'client') {
  const verdict = await evaluateAgreed(job.id, job.created_at);
  if (!verdict.agreed) return { status: job.status, agreed: false, awaiting: 'other_party' };
  const flip = await sb.from('jobs').update({ status: 'agreed' })
    .eq('id', job.id).eq('status', 'negotiating').select('id');
  throwIfError(flip.error);
  if (!flip.data?.length) {
    const now = await sb.from('jobs').select('status').eq('id', job.id).single();
    throwIfError(now.error);
    if (now.data.status !== 'agreed')
      return { status: now.data.status, agreed: false, awaiting: 'other_party' };
    const v = await evaluateAgreed(job.id, job.created_at);
    return { status: 'agreed', agreed: true, agreed_at: v.agreed_at };
  }
  const recheck = await evaluateAgreed(job.id, job.created_at);
  if (!recheck.agreed) {
    await sb.from('jobs').update({ status: 'negotiating' })
      .eq('id', job.id).eq('status', 'agreed');
    await appendEvent(sb, { job_id: job.id, actor: 'system', type: 'status_changed',
      payload: { from: 'agreed', to: 'negotiating', reason: 'stale_agree_guard' } });
    return { status: 'negotiating', agreed: false, awaiting: 'other_party' };
  }
  await appendEvent(sb, { job_id: job.id, actor: role, type: 'status_changed',
    payload: { from: 'negotiating', to: 'agreed' } });
  const clientQ = await sb.from('clients').select('*').eq('id', job.client_id).single();
  throwIfError(clientQ.error);
  await ensureStripeCustomer(sb, clientQ.data);
  const adminMsg = contractAgreedEmail({ job_title: job.title, client_name: clientQ.data.name,
    job_url: `${requestBaseUrl(req)}/` });
  await sendEmail({ to: ADMIN_NOTIFY_EMAIL, subject: adminMsg.subject, html: adminMsg.html,
    text: adminMsg.text, template_key: 'contract_agreed', job_id: job.id,
    client_id: job.client_id });
  const clientMsg = contractAgreedClientEmail({ client_name: clientQ.data.name,
    job_title: job.title, contractor_name: job.contractor_legal_name,
    portal_url: `${requestBaseUrl(req)}/` });
  await sendEmail({ to: clientQ.data.email, subject: clientMsg.subject, html: clientMsg.html,
    text: clientMsg.text, template_key: 'contract_agreed_client', job_id: job.id,
    client_id: job.client_id });
  const flipStamp = new Date().toISOString();
  await sb.from('jobs')
    .update({ admin_last_notified_at: flipStamp, client_last_notified_at: flipStamp })
    .eq('id', job.id);
  return { status: 'agreed', agreed: true, agreed_at: verdict.agreed_at };
}
```

*(§1.2.6's `agree` therefore ends at `await appendEvent(sb, { job_id, actor: role, type: 'agreed', payload: {} }); const outcome = await completeAssent(req, sb, job, role); return res.status(200).json({ ok: true, job_id, ...outcome });` — the code quoted in R15 shows the tail inline for readability; the builder extracts it once and both callers use it. **This extraction is not optional**: two copies of a flip that fires email and creates a Stripe customer is exactly the twin the plan forbids.)*

Gate/error table — `record-verdict` and `close-review`:

| condition | response |
|---|---|
| caller is not the reviewer of a `submitted` set · unknown item | 404 `not_found` |
| bad verdict · `propose` on a `remove` · a `proposed` key foreign to the kind | 400 `invalid_input` `{message}` |
| empty verdict note | 422 `reasoning_required` `{item_id, verdict}` |
| empty closing message | 422 `reasoning_required` `{field:"message"}` |
| `close-review` with unverdicted items | 409 `review_incomplete` `{remaining:[item_id]}` |
| status `signing`+ | 423 `edit_locked` |
| ok — `record-verdict` | 200 `{ ok, job_id, item_id, verdict, remaining }` |
| ok — `close-review`, `next:'edit'` | 200 `{ …, editor:{ held_by:<caller> }, agreed:false }` |
| ok — `close-review`, `next:'approve'` | 200 `{ …, editor:{ held_by:null }, status, agreed, agreed_at? }` |
```


---

### R18 — IMPLEMENT §1.2.8: what this phase deliberately does NOT do

**Anchor** (line 5402, unique opener): `- **No money writes, no \`payment_requests\` writes** — Phase 1.3,`

Replace that bullet and the one after it (the digest bullet, line 5403) with:

```markdown
- **No money writes, no `payment_requests` writes, no `jobs.title` write** — Phase 1.3 authors those three STAGING front doors (`update` · `upsert-payment` · `delete-payment`), all **either-party** under negotiation parity, all writing into `change_items` rather than truth. The truth-write for every one of them lives in THIS phase's `finalize_change_set_tx` → `apply_target`, which is also why `update_money_tx` no longer exists. Phase 1.3 still owns `cancel` (→ `cancel_job_tx`).
- **No notification sends and no `*_last_notified_at` reads/writes** — the notification layer's, and its TRIGGER moved with design pass v8.4.3: nothing is transmitted until `finalize-changes`, so `changes_submitted`, `change_set_reviewed` and `remind` are the three things worth notifying on. This phase guarantees only that those events carry everything a notification needs (actor + type + payload + `created_at`, plus the package's `name`/`description`/`item_count` and every item's `before`/`after`/`note`).
- **No merge UI and no conflict resolution** — the stale-draft collision is invalidate-and-NAME (design pass v8.4.3 N4), resolved inside `acquire_editor_tx`. A three-way merge is not designed here and is not a gap: §4 of the design pass carries the reason.
```

---

### R19 — IMPLEMENT: NEW §1.2.11, verification for the contract-editing spine

**Anchor** (line 5765, unique opener): `**Rollback notes.** Code: \`git revert\` the jobs.ts commit(s) and push`

Insert the following NEW section IMMEDIATELY BEFORE that paragraph, i.e. at the tail of §1.2.9's verification run:

```markdown
**V-E — the contract-editing spine (run after V0's migration push and V1/V2's actors exist; landmine-25 discipline throughout — every value re-sourced inline, nothing carried between tool calls).**

**V-E0 — the two new tables + the lease columns + the two DROPS exist, and the partial indexes bite.**
```bash
DB=$(grep -m1 '^PREVIEW_SUPABASE_DB_URL=' .env.reference | cut -d= -f2-); \
[ -n "$DB" ] || { echo "missing PREVIEW_SUPABASE_DB_URL"; exit 1; }; \
psql "$DB" -tAc "select count(*) from information_schema.columns
                  where table_name='jobs' and column_name like 'edit_lock%'"; \
psql "$DB" -tAc "select count(*) from information_schema.columns
                  where column_name='pending_review_by'"; \
psql "$DB" -tAc "select count(*) from information_schema.tables
                  where table_name in ('change_sets','change_items')"; \
psql "$DB" -tAc "select count(*) from pg_indexes
                  where indexname in ('change_sets_one_open_per_author',
                                      'change_sets_one_submitted_per_job')"
# EXPECT: 3 · 0 · 2 · 2   (three lease columns · the flag column is GONE from BOTH tables ·
#         both new tables · both partial unique indexes)
```

**V-E1 — the lease is a real mutex, and it is first-come with no role priority.** Two actors, two MAKE CHANGES:
```bash
AJWT=$(grep -m1 '^TEST_AJWT=' .gate-scratch | cut -d= -f2-); \
CJWT=$(grep -m1 '^TEST_CJWT=' .gate-scratch | cut -d= -f2-); \
JOB=$(grep -m1 '^TEST_JOB=' .gate-scratch | cut -d= -f2-); \
[ -n "$AJWT" ] && [ -n "$CJWT" ] && [ -n "$JOB" ] || { echo "run V1/V2/V3 first"; exit 1; }; \
U=https://dev.contract.august.style/api/jobs; \
echo "— CLIENT takes it first (EXPECT held_by client):"; \
curl -s -X POST "$U?_action=open-editor" -H "Authorization: Bearer $CJWT" \
  -H 'Content-Type: application/json' -d "{\"job_id\":\"$JOB\"}" | jq '.editor'; \
echo "— ADMIN tries (EXPECT 409 editor_busy — the admin has NO precedence):"; \
curl -s -X POST "$U?_action=open-editor" -H "Authorization: Bearer $AJWT" \
  -H 'Content-Type: application/json' -d "{\"job_id\":\"$JOB\"}" | jq -c '.'; \
echo "— CLIENT re-opens (EXPECT the SAME lease, refreshed, never a 409 against itself):"; \
curl -s -X POST "$U?_action=open-editor" -H "Authorization: Bearer $CJWT" \
  -H 'Content-Type: application/json' -d "{\"job_id\":\"$JOB\"}" | jq '.editor.held_by'; \
echo "— ADMIN heartbeat on a lease he does not hold (EXPECT 409 editor_lost, NEVER an acquire):"; \
curl -s -X POST "$U?_action=keep-editor" -H "Authorization: Bearer $AJWT" \
  -H 'Content-Type: application/json' -d "{\"job_id\":\"$JOB\"}" | jq -c '.'; \
psql "$(grep -m1 '^PREVIEW_SUPABASE_DB_URL=' .env.reference | cut -d= -f2-)" -tAc \
  "select edit_lock_by from jobs where id='$JOB'"
# EXPECT: {"held_by":"client",…} · {"error":"editor_busy","held_by":"client","expires_at":…} ·
#         "client" · {"error":"editor_lost"} · client
# THE POINT: the admin's failed heartbeat did NOT steal the lease. If the last line says
# `admin`, keep-editor is acquiring and the refresh-only split is broken — STOP.
```

**V-E2 — the lease EXPIRES ON ITS OWN (no beacon, no cron, no client involvement).**
```bash
DB=$(grep -m1 '^PREVIEW_SUPABASE_DB_URL=' .env.reference | cut -d= -f2-); \
JOB=$(grep -m1 '^TEST_JOB=' .gate-scratch | cut -d= -f2-); \
AJWT=$(grep -m1 '^TEST_AJWT=' .gate-scratch | cut -d= -f2-); \
psql "$DB" -tAc "update jobs set edit_lock_expires_at = now() - interval '1 minute'
                  where id='$JOB'"; \
curl -s -X POST "https://dev.contract.august.style/api/jobs?_action=open-editor" \
  -H "Authorization: Bearer $AJWT" -H 'Content-Type: application/json' \
  -d "{\"job_id\":\"$JOB\"}" | jq '.editor.held_by'
# EXPECT: "admin" — the client's dead session freed the contract with NOTHING running.
# This is the whole reason the lease replaced sendBeacon + inactivity + a nightly cron.
```

**V-E3 — the hard submission gate: staging writes NOTHING to truth, FINALIZE writes it all.**
```bash
AJWT=$(grep -m1 '^TEST_AJWT=' .gate-scratch | cut -d= -f2-); \
JOB=$(grep -m1 '^TEST_JOB=' .gate-scratch | cut -d= -f2-); \
DB=$(grep -m1 '^PREVIEW_SUPABASE_DB_URL=' .env.reference | cut -d= -f2-); \
U=https://dev.contract.august.style/api/jobs; H="Content-Type: application/json"; \
curl -s -X POST "$U?_action=describe-change-set" -H "Authorization: Bearer $AJWT" -H "$H" \
  -d "{\"job_id\":\"$JOB\",\"name\":\"Tightening the terms\",\"description\":\"Net 10 instead of 7, and a firmer late fee.\"}" \
  | jq '.change_set | {id, name, state}'; \
curl -s -X POST "$U?_action=update-fields" -H "Authorization: Bearer $AJWT" -H "$H" \
  -d "{\"job_id\":\"$JOB\",\"fields\":[{\"field_key\":\"net_payment_days\",\"value\":\"10\"},{\"field_key\":\"late_fee\",\"value\":\"20000\"}]}" \
  | jq '{item_count, has_status: has("status"), has_events: has("events")}'; \
echo "— TRUTH must be untouched (EXPECT 7 and 15000 — the SEEDED values):"; \
psql "$DB" -tAc "select value from contract_fields
                  where job_id='$JOB' and field_key in ('net_payment_days','late_fee')
                  order by field_key"; \
echo "— and NO events (EXPECT 0):"; \
psql "$DB" -tAc "select count(*) from events
                  where job_id='$JOB' and type in ('field_changed','changes_submitted')"; \
echo "— now FINALIZE:"; \
curl -s -X POST "$U?_action=finalize-changes" -H "Authorization: Bearer $AJWT" -H "$H" \
  -d "{\"job_id\":\"$JOB\"}" | jq '{status, item_count, state: .change_set.state, notified}'; \
echo "— TRUTH now moved (EXPECT 20000 and 10), and the lease is RELEASED:"; \
psql "$DB" -tAc "select value from contract_fields
                  where job_id='$JOB' and field_key in ('net_payment_days','late_fee')
                  order by field_key"; \
psql "$DB" -tAc "select coalesce(edit_lock_by,'NULL') from jobs where id='$JOB'"
# EXPECT: state "open" · {"item_count":2,"has_status":false,"has_events":false} ·
#         15000 / 7 · 0 · {"status":"negotiating","item_count":2,"state":"submitted","notified":true} ·
#         20000 / 10 · NULL
# THE POINT: two staged edits were invisible to truth and to the event log until FINALIZE.
# A `has_status:true` or a non-zero pre-finalize event count means a staging action is
# still writing through — STOP.
```

**V-E4 — the author is locked out and the reviewer must review first; REMIND throttles.**
```bash
AJWT=$(grep -m1 '^TEST_AJWT=' .gate-scratch | cut -d= -f2-); \
CJWT=$(grep -m1 '^TEST_CJWT=' .gate-scratch | cut -d= -f2-); \
JOB=$(grep -m1 '^TEST_JOB=' .gate-scratch | cut -d= -f2-); \
U=https://dev.contract.august.style/api/jobs; H="Content-Type: application/json"; \
echo "— the AUTHOR (admin) tries to edit again (EXPECT awaiting_their_review):"; \
curl -s -X POST "$U?_action=open-editor" -H "Authorization: Bearer $AJWT" -H "$H" \
  -d "{\"job_id\":\"$JOB\"}" | jq -c '.'; \
echo "— the REVIEWER (client) tries to edit without reviewing (EXPECT review_first):"; \
curl -s -X POST "$U?_action=open-editor" -H "Authorization: Bearer $CJWT" -H "$H" \
  -d "{\"job_id\":\"$JOB\"}" | jq -c '.'; \
echo "— REMIND, twice (EXPECT ok then remind_throttled):"; \
curl -s -X POST "$U?_action=remind" -H "Authorization: Bearer $AJWT" -H "$H" \
  -d "{\"job_id\":\"$JOB\"}" | jq -c '.'; \
curl -s -X POST "$U?_action=remind" -H "Authorization: Bearer $AJWT" -H "$H" \
  -d "{\"job_id\":\"$JOB\"}" | jq -c '.'; \
echo "— the CLIENT reminds someone else's package (EXPECT 404, not 403):"; \
curl -s -X POST "$U?_action=remind" -H "Authorization: Bearer $CJWT" -H "$H" \
  -d "{\"job_id\":\"$JOB\"}" | jq -c '.'; \
echo "— and the admin cannot AGREE past an unreviewed package of his own? he CAN (EXPECT awaiting):"; \
curl -s -X POST "$U?_action=agree" -H "Authorization: Bearer $AJWT" -H "$H" \
  -d "{\"job_id\":\"$JOB\"}" | jq -c '.'
# EXPECT: {"error":"awaiting_their_review",…} · {"error":"review_first","change_set_id":…,"item_count":2} ·
#         {"ok":true,…} · {"error":"remind_throttled","retry_after_seconds":…} ·
#         {"error":"not_found"} · {"ok":true,"status":"negotiating","agreed":false,"awaiting":"other_party"}
```

**V-E5 — the review walk: notes are required on EVERY verdict, the walk is ordered, and the three effects land.** Stage a delete first so the reject-a-removal restore (B2 fold 5's harvested mechanism) is exercised:
```bash
CJWT=$(grep -m1 '^TEST_CJWT=' .gate-scratch | cut -d= -f2-); \
JOB=$(grep -m1 '^TEST_JOB=' .gate-scratch | cut -d= -f2-); \
DB=$(grep -m1 '^PREVIEW_SUPABASE_DB_URL=' .env.reference | cut -d= -f2-); \
U=https://dev.contract.august.style/api/jobs; H="Content-Type: application/json"; \
SET=$(curl -s -X POST "$U?_action=get-change-set" -H "Authorization: Bearer $CJWT" -H "$H" \
  -d "{\"job_id\":\"$JOB\",\"change_set_id\":\"$(psql "$DB" -tAc "select id from change_sets where job_id='$JOB' and state='submitted'" | tr -d ' ')\"}"); \
echo "$SET" | jq '{n: (.items|length), order: [.items[].seq], labels: [.items[].label], reviewer: .viewer_is_reviewer}'; \
ID1=$(echo "$SET" | jq -r '.items[0].id'); ID2=$(echo "$SET" | jq -r '.items[1].id'); \
echo "— approve with NO note (EXPECT 422 — 'in all cases you must add notes to proceed'):"; \
curl -s -X POST "$U?_action=record-verdict" -H "Authorization: Bearer $CJWT" -H "$H" \
  -d "{\"job_id\":\"$JOB\",\"change_set_id\":\"$(echo "$SET"|jq -r .change_set.id)\",\"item_id\":$ID1,\"verdict\":\"approve\"}" | jq -c '.'; \
echo "— close with items unverdicted (EXPECT review_incomplete naming them):"; \
curl -s -X POST "$U?_action=close-review" -H "Authorization: Bearer $CJWT" -H "$H" \
  -d "{\"job_id\":\"$JOB\",\"change_set_id\":\"$(echo "$SET"|jq -r .change_set.id)\",\"message\":\"x\",\"next\":\"approve\"}" | jq -c '.'; \
curl -s -X POST "$U?_action=record-verdict" -H "Authorization: Bearer $CJWT" -H "$H" \
  -d "{\"job_id\":\"$JOB\",\"change_set_id\":\"$(echo "$SET"|jq -r .change_set.id)\",\"item_id\":$ID1,\"verdict\":\"approve\",\"note\":\"Net 10 works for our AP run.\"}" | jq -c '.remaining'; \
curl -s -X POST "$U?_action=record-verdict" -H "Authorization: Bearer $CJWT" -H "$H" \
  -d "{\"job_id\":\"$JOB\",\"change_set_id\":\"$(echo "$SET"|jq -r .change_set.id)\",\"item_id\":$ID2,\"verdict\":\"reject\",\"note\":\"200 is steep — 150 was fine.\"}" | jq -c '.remaining'; \
echo "— close, choosing A (EXPECT the lease HANDED to the reviewer, agreed false):"; \
curl -s -X POST "$U?_action=close-review" -H "Authorization: Bearer $CJWT" -H "$H" \
  -d "{\"job_id\":\"$JOB\",\"change_set_id\":\"$(echo "$SET"|jq -r .change_set.id)\",\"message\":\"Net 10 is fine; the late fee is too steep.\",\"next\":\"edit\"}" \
  | jq '{state: .change_set.state, verdicts, editor, agreed}'; \
echo "— the REJECT restored the late fee (EXPECT 15000) and the APPROVE left net at 10:"; \
psql "$DB" -tAc "select field_key||'='||value from contract_fields
                  where job_id='$JOB' and field_key in ('net_payment_days','late_fee')
                  order by field_key"; \
psql "$DB" -tAc "select type from events where job_id='$JOB'
                  order by id desc limit 4"
# EXPECT: 2 items, seq [1,2], HUMAN labels (never a raw key), reviewer true ·
#   {"error":"reasoning_required","item_id":…,"verdict":"approve"} ·
#   {"error":"review_incomplete","remaining":[…]} · [id2] · [] ·
#   {"state":"closed","verdicts":{"approve":1,"reject":1,"propose":0},
#    "editor":{"held_by":"client",…},"agreed":false} ·
#   late_fee=15000 / net_payment_days=10 ·
#   change_set_reviewed, field_rejected, … (NO field_reviewed — that type is RETIRED)
```

**V-E6 — the stale-draft collision is invalidated and NAMED, never merged.**
```bash
AJWT=$(grep -m1 '^TEST_AJWT=' .gate-scratch | cut -d= -f2-); \
CJWT=$(grep -m1 '^TEST_CJWT=' .gate-scratch | cut -d= -f2-); \
JOB=$(grep -m1 '^TEST_JOB=' .gate-scratch | cut -d= -f2-); \
DB=$(grep -m1 '^PREVIEW_SUPABASE_DB_URL=' .env.reference | cut -d= -f2-); \
U=https://dev.contract.august.style/api/jobs; H="Content-Type: application/json"; \
psql "$DB" -tAc "update jobs set edit_lock_by=null, edit_lock_expires_at=null where id='$JOB'"; \
psql "$DB" -tAc "delete from change_sets where job_id='$JOB' and state='open'"; \
curl -s -X POST "$U?_action=open-editor" -H "Authorization: Bearer $AJWT" -H "$H" -d "{\"job_id\":\"$JOB\"}" >/dev/null; \
curl -s -X POST "$U?_action=describe-change-set" -H "Authorization: Bearer $AJWT" -H "$H" \
  -d "{\"job_id\":\"$JOB\",\"name\":\"Scope wording\",\"description\":\"Tightening the scope paragraph.\"}" >/dev/null; \
curl -s -X POST "$U?_action=update-fields" -H "Authorization: Bearer $AJWT" -H "$H" \
  -d "{\"job_id\":\"$JOB\",\"fields\":[{\"field_key\":\"project_scope\",\"value\":\"ADMIN DRAFT TEXT\"}]}" >/dev/null; \
echo "— admin walks away: expire the lease, then the CLIENT changes the same field:"; \
psql "$DB" -tAc "update jobs set edit_lock_expires_at = now() - interval '1 minute' where id='$JOB'"; \
psql "$DB" -tAc "update contract_fields set value='CLIENT MOVED IT'
                  where job_id='$JOB' and field_key='project_scope'"; \
echo "— admin returns (EXPECT the item DROPPED and NAMED, with a human label):"; \
curl -s -X POST "$U?_action=open-editor" -H "Authorization: Bearer $AJWT" -H "$H" \
  -d "{\"job_id\":\"$JOB\"}" | jq '{stale_dropped, set_discarded, items: (.items|length)}'
# EXPECT: stale_dropped [{"kind":"field","key":"project_scope","reason":"target_moved",
#         "label":"Scope of work (client-readable)"}] · set_discarded true · items 0
# THE POINT: the admin's stale edit did NOT overwrite the client's text, and it did NOT
# vanish silently — it was named with the human label. A merge UI is never reached.
```

**V-E7 — negotiation parity: the CLIENT can stage money, the schedule and the title, and a package rides as one unit.**
```bash
CJWT=$(grep -m1 '^TEST_CJWT=' .gate-scratch | cut -d= -f2-); \
JOB=$(grep -m1 '^TEST_JOB=' .gate-scratch | cut -d= -f2-); \
DB=$(grep -m1 '^PREVIEW_SUPABASE_DB_URL=' .env.reference | cut -d= -f2-); \
U=https://dev.contract.august.style/api/jobs; H="Content-Type: application/json"; \
psql "$DB" -tAc "update jobs set edit_lock_by=null, edit_lock_expires_at=null, status='agreed' where id='$JOB'"; \
psql "$DB" -tAc "delete from change_sets where job_id='$JOB' and state in ('open','submitted')"; \
curl -s -X POST "$U?_action=open-editor" -H "Authorization: Bearer $CJWT" -H "$H" -d "{\"job_id\":\"$JOB\"}" >/dev/null; \
curl -s -X POST "$U?_action=describe-change-set" -H "Authorization: Bearer $CJWT" -H "$H" \
  -d "{\"job_id\":\"$JOB\",\"name\":\"Lower cost, added stipulation\",\"description\":\"Cutting the total and adding the clause that justifies it.\"}" >/dev/null; \
curl -s -X POST "$U?_action=update" -H "Authorization: Bearer $CJWT" -H "$H" \
  -d "{\"job_id\":\"$JOB\",\"total_cents\":450000,\"title\":\"Marketing site build (phase 1)\"}" | jq -c '.item_count'; \
curl -s -X POST "$U?_action=add-section" -H "Authorization: Bearer $CJWT" -H "$H" \
  -d "{\"job_id\":\"$JOB\",\"title\":\"Reduced Scope\",\"body\":\"Phase 2 is out of scope for this engagement.\"}" | jq -c '.item_count'; \
curl -s -X POST "$U?_action=finalize-changes" -H "Authorization: Bearer $CJWT" -H "$H" \
  -d "{\"job_id\":\"$JOB\"}" | jq '{status, item_count}'; \
psql "$DB" -tAc "select type from events where job_id='$JOB' order by id desc limit 6"
# EXPECT: item_count 2 (money + title coalesce to TWO items, one per target) · 3 · 
#   {"status":"negotiating","item_count":3} — THE NINTH TRANSITION, and its SOLE owner ·
#   the tail: status_changed, changes_submitted, section_added, title_changed, money_changed, …
# THE POINT: (a) the CLIENT wrote money — parity is real, not documented-only;
#   (b) the cost cut and its justifying clause arrived as ONE package with ONE name;
#   (c) exactly ONE status_changed fired for three content events (one revert, not three).
```

**V-E8 — the empty and the no-op gates.**
```bash
AJWT=$(grep -m1 '^TEST_AJWT=' .gate-scratch | cut -d= -f2-); \
JOB=$(grep -m1 '^TEST_JOB=' .gate-scratch | cut -d= -f2-); \
DB=$(grep -m1 '^PREVIEW_SUPABASE_DB_URL=' .env.reference | cut -d= -f2-); \
U=https://dev.contract.august.style/api/jobs; H="Content-Type: application/json"; \
psql "$DB" -tAc "update jobs set edit_lock_by=null, edit_lock_expires_at=null where id='$JOB'"; \
psql "$DB" -tAc "delete from change_sets where job_id='$JOB'"; \
curl -s -X POST "$U?_action=open-editor" -H "Authorization: Bearer $AJWT" -H "$H" -d "{\"job_id\":\"$JOB\"}" >/dev/null; \
curl -s -X POST "$U?_action=describe-change-set" -H "Authorization: Bearer $AJWT" -H "$H" \
  -d "{\"job_id\":\"$JOB\",\"name\":\"Nothing at all\",\"description\":\"A session that changes nothing.\"}" >/dev/null; \
echo "— finalize an EMPTY set (EXPECT 422 empty_change_set, set stays open):"; \
curl -s -X POST "$U?_action=finalize-changes" -H "Authorization: Bearer $AJWT" -H "$H" \
  -d "{\"job_id\":\"$JOB\"}" | jq -c '.'; \
echo "— stage a NET NO-OP (set net_payment_days to its current value), then finalize:"; \
CUR=$(psql "$DB" -tAc "select value from contract_fields where job_id='$JOB' and field_key='net_payment_days'" | tr -d ' '); \
curl -s -X POST "$U?_action=update-fields" -H "Authorization: Bearer $AJWT" -H "$H" \
  -d "{\"job_id\":\"$JOB\",\"fields\":[{\"field_key\":\"net_payment_days\",\"value\":\"$CUR\"}]}" | jq -c '.item_count'; \
curl -s -X POST "$U?_action=finalize-changes" -H "Authorization: Bearer $AJWT" -H "$H" \
  -d "{\"job_id\":\"$JOB\"}" | jq -c '.'; \
psql "$DB" -tAc "select state from change_sets where job_id='$JOB'"; \
echo "— DISCARD (EXPECT the set GONE and the lease released):"; \
curl -s -X POST "$U?_action=discard-changes" -H "Authorization: Bearer $AJWT" -H "$H" \
  -d "{\"job_id\":\"$JOB\"}" | jq -c '.'; \
psql "$DB" -tAc "select count(*) from change_sets where job_id='$JOB'"; \
psql "$DB" -tAc "select coalesce(edit_lock_by,'NULL') from jobs where id='$JOB'"
# EXPECT: {"error":"empty_change_set"} · 1 · {"error":"empty_change_set"} · open ·
#         {"ok":true,"discarded_item_count":0} · 0 · NULL
# THE POINT: a session that changed nothing sends nothing, twice over — once because it
# staged nothing, once because what it staged equalled truth. Neither is an error the
# reviewer ever sees.
```

**V-E9 — the `draft` path auto-closes and never locks the admin out.**
```bash
AJWT=$(grep -m1 '^TEST_AJWT=' .gate-scratch | cut -d= -f2-); \
CID=$(grep -m1 '^TEST_CLIENT=' .gate-scratch | cut -d= -f2-); \
U=https://dev.contract.august.style/api/jobs; H="Content-Type: application/json"; \
DB=$(grep -m1 '^PREVIEW_SUPABASE_DB_URL=' .env.reference | cut -d= -f2-); \
D=$(curl -s -X POST "$U?_action=create" -H "Authorization: Bearer $AJWT" -H "$H" \
  -d "{\"client_id\":\"$CID\",\"title\":\"Draft-path probe\"}" | jq -r '.job.id'); \
curl -s -X POST "$U?_action=open-editor" -H "Authorization: Bearer $AJWT" -H "$H" -d "{\"job_id\":\"$D\"}" >/dev/null; \
curl -s -X POST "$U?_action=describe-change-set" -H "Authorization: Bearer $AJWT" -H "$H" \
  -d "{\"job_id\":\"$D\",\"name\":\"Initial setup\",\"description\":\"Setting up the contract before opening it to the client.\"}" >/dev/null; \
curl -s -X POST "$U?_action=update-fields" -H "Authorization: Bearer $AJWT" -H "$H" \
  -d "{\"job_id\":\"$D\",\"fields\":[{\"field_key\":\"legal_jurisdiction\",\"value\":\"Texas\"}]}" >/dev/null; \
curl -s -X POST "$U?_action=finalize-changes" -H "Authorization: Bearer $AJWT" -H "$H" \
  -d "{\"job_id\":\"$D\"}" | jq '{status, state: .change_set.state, notified}'; \
echo "— and he can IMMEDIATELY open the editor again (EXPECT held_by admin, NOT a 409):"; \
curl -s -X POST "$U?_action=open-editor" -H "Authorization: Bearer $AJWT" -H "$H" \
  -d "{\"job_id\":\"$D\"}" | jq '.editor.held_by'; \
psql "$DB" -tAc "update jobs set status='cancelled' where id='$D'"
# EXPECT: {"status":"draft","state":"closed","notified":false} · "admin"
# THE POINT: draft runs the IDENTICAL machinery (one code path, Sean 2026-07-29) and the
# one status-conditional line — closed instead of submitted — is what stops the admin
# being locked out of his own draft forever.
```

**V-E10 — the retired surface is GONE.**
```bash
AJWT=$(grep -m1 '^TEST_AJWT=' .gate-scratch | cut -d= -f2-); \
JOB=$(grep -m1 '^TEST_JOB=' .gate-scratch | cut -d= -f2-); \
U=https://dev.contract.august.style/api/jobs; H="Content-Type: application/json"; \
curl -s -X POST "$U?_action=review-change" -H "Authorization: Bearer $AJWT" -H "$H" \
  -d "{\"job_id\":\"$JOB\",\"verb\":\"approve\",\"fields\":[]}" | jq -c '.'; \
curl -s "$U?_action=get&job_id=$JOB" -H "Authorization: Bearer $AJWT" \
  | jq -c 'keys'; \
curl -s "$U?_action=get&job_id=$JOB" -H "Authorization: Bearer $AJWT" \
  | jq -c '[.contract_fields[0] | keys]'
# EXPECT: {"error":"invalid_input","message":"unknown action: review-change"} ·
#   ["agreement","client","contract_fields","contract_sections","draft_set","editor","events",
#    "job","last_review","money","payments","review","schedule_summary","viewer"] ·
#   [["field_key","updated_by","updated_at","value"]]  ← NO pending_review_by anywhere
```
```

**And append to §1.2.9's rollback paragraph** (the anchor above): after `NEVER hand-delete \`events\` rows to "clean up"`, add:

```markdown
The same rule now covers `change_sets` / `change_items`: a `closed` set is the negotiation's record and a `submitted` one is a live obligation — never hand-delete either. An `open` set IS safe to delete by hand (nothing was ever transmitted), and that is exactly what `discard-changes` does.
```

---

### R20 — IMPLEMENT Phase 1.3: money/schedule parity + staging

**(a) Anchor** (line 5807, unique opener): `**Gates**: all four actions are **admin-only** (\`requireAdmin\`); the client authors neither money nor schedule.`

Replace that whole `**Gates**` paragraph with:

```markdown
**Gates**: `cancel` is **admin-only** (`requireAdmin` — locked decision 13: cancellation is a workflow termination, not a contract variable). The other three — `update` (money **and title**), `upsert-payment`, `delete-payment` — are **EITHER-PARTY** (`requireJobAccess`), and they **STAGE** rather than write. This is negotiation parity, settled by Sean 2026-07-29 and recorded in `CONTRACT_PAYMENTS.md` § Functionality & Experience Specification: *"There ain't nothing in a contract that isn't negotiable. They could change the cost and then add some other stipulation that makes sense for their cost change."* The earlier admin-only-money-with-no-review model is **SUPERSEDED**; a client's money or schedule change becomes an ordinary change item with a diff, a note and a verdict, and — because a change set is one reviewable package — a cost cut and the clause justifying it arrive, are reviewed, and are answered together with no extra design (design pass v8.4.3 N13).
```

**(b) Anchor** (line 5809, unique opener): `**The RPC split:** \`update\` (money) CALLS Phase 1.2's **\`update_money_tx\`**`

Replace that whole paragraph with:

```markdown
**The staging split:** `update`, `upsert-payment` and `delete-payment` each validate exactly as before and then call Phase 1.2's **`stage_change_tx`** — `update` with `target_kind:'money'` (key `'money'`) and/or `'title'` (key `'title'`), the two payment actions with `target_kind:'payment'` (key = the `pay_` id) and op `add` / `set` / `remove`. **`update_money_tx` no longer exists**; the truth-write for all three lives in `finalize_change_set_tx` → `apply_target`, which is also where `position = MAX+1` is assigned (still a pure append in `seq` order, so the inline `unique(job_id, position)` is still never transiently violated) and where the deposit-cardinality re-check runs across the post-apply schedule. **A staged payment CREATE mints its `pay_` id at STAGE time** so the item has a stable coalescing key; a `23505` on that id at apply fails the finalize loudly, which is the same accepted 1-in-10²¹ class §1.2.4 already reasons about for `job_` ids. `cancel` is unchanged: it calls `cancel_job_tx` (now also clearing the lease and cleaning up change sets, §1.2.0e).
```

**(c) Anchor** (line 5812, unique opener): `- **ALL money-and-schedule writes revert \`agreed\` (E1 — Sean approved 2026-07-28; REVERSES the earlier asymmetry).**`

Replace that bullet with:

```markdown
- **ALL money-and-schedule changes are CONTENT changes (E1, unchanged) — but the revert now happens exactly once, at FINALIZE.** `money_changed`, `title_changed`, `payment_upserted` and `payment_deleted` are all in the ten-member `CONTENT_CHANGE` set, so a package that touches the schedule after both parties are done reverts `agreed → negotiating` — ONCE for the whole package, however many rows it moved, because `finalize_change_set_tx` owns transition 4 alone (design pass v8.4.3 N6). Schedule rows still carry no review flag of their own; the change item IS the review unit.
```

**(d) Anchor** (line 5919, unique): `// ---- update (money) ------------------------------------------------------------------`

Replace `moneyUpdate` in full (lines 5919–5954) with:

```ts
// ---- update (money + title) — EITHER PARTY, STAGES -----------------------------------
// Negotiation parity (design pass v8.4.3): the client may change the cost, and the title
// is a content change because it prints on the contract AND every invoice. Nothing is
// written here — apply_target does it at FINALIZE, inside one transaction.
async function moneyUpdate(req: any, res: any) {
  const { job_id, total_cents, discount_cents, title } = req.body ?? {};
  if (typeof job_id !== 'string' || !job_id) {
    return res.status(400).json({ error: 'invalid_input', message: 'job_id required' });
  }
  if (total_cents === undefined && discount_cents === undefined && title === undefined) {
    return res.status(400).json({ error: 'invalid_input',
      message: 'at least one of total_cents, discount_cents, title is required' });
  }
  for (const [k, v] of [['total_cents', total_cents], ['discount_cents', discount_cents]] as const) {
    if (v !== undefined && (!Number.isInteger(v) || (v as number) < 0)) {
      return res.status(400).json({ error: 'invalid_input', message: `${k} must be an integer >= 0` });
    }
  }
  if (title !== undefined && (typeof title !== 'string' || !title.trim())) {
    return res.status(400).json({ error: 'invalid_input',
      message: 'title must be a non-empty string when given' });
  }
  const note = cleanNote(req.body?.note);
  if (note === 'bad') return bad(res, `note must be a non-empty string of at most ${NOTE_MAX} chars`);
  const access = await requireJobAccess(req, job_id);
  if (!access.ok) return res.status(access.status).json({ error: access.error, ...(access.detail ?? {}) });
  if (!WRITABLE.has(access.job.status)) return res.status(423).json({ error: 'edit_locked' });
  // NO discount<=total check — by design (schema comment; enforced at Slice-2 activation).
  const supa = serviceClient();
  let out: any = null;
  if (total_cents !== undefined || discount_cents !== undefined) {
    const after: any = {};
    if (total_cents !== undefined) after.total_cents = total_cents;
    if (discount_cents !== undefined) after.discount_cents = discount_cents;
    const { data, error } = await supa.rpc('stage_change_tx', {
      p_job_id: job_id, p_actor: access.viewer.role, p_kind: 'money', p_key: 'money',
      p_op: 'set', p_after: after, p_note: note, p_lease_minutes: EDITOR_LEASE_MINUTES
    });
    throwIfError(error);
    out = data;
  }
  if (title !== undefined) {
    const { data, error } = await supa.rpc('stage_change_tx', {
      p_job_id: job_id, p_actor: access.viewer.role, p_kind: 'title', p_key: 'title',
      p_op: 'set', p_after: { title: title.trim() }, p_note: note,
      p_lease_minutes: EDITOR_LEASE_MINUTES
    });
    throwIfError(error);
    out = data;
  }
  return res.status(200).json({ ok: true, job_id,
    change_set_id: out.item?.change_set_id ?? null, item: out.item, item_count: out.item_count });
}
```

**(e) `upsertPayment` and `deletePayment`.** Anchor (line 5957, unique): `async function upsertPayment(req: any, res: any) {`

Both functions keep **every line of their validation** — `amount_cents` integer `> 0`, `kind ∈ {deposit, scheduled}`, the deposit's forced `trigger_type='manual'` + `due_date=null`, the `date`-requires-`due_date` rule, the `milestone` trim, the `pending`-only edit guard — and change only their gate line and their tail:

- **Gate**: `const gate = await requireAdmin(req);` → `const access = await requireJobAccess(req, b.job_id);` with the same GateFail serialization, plus the `WRITABLE.has(access.job.status)` 423 fast path. (`loadJob` is still used for the `existing`-row reads; the job row now comes from `access.job`.)
- **Deposit cardinality at stage time stays as a FRIENDLY pre-check only** (it must also count staged adds/removes, which the client's own view already knows); **the authoritative check is FINALIZE's post-apply count** (`P409D` → `409 duplicate_deposit`). Say so in a comment so nobody "fixes" the duplication.
- **CREATE tail**: replace the insert/retry block with a single `stage_change_tx` call —
  ```ts
  const payId = mintId('pay');       // minted at STAGE time: the item needs a stable key
  const { data, error } = await supa.rpc('stage_change_tx', {
    p_job_id: job.id, p_actor: access.viewer.role, p_kind: 'payment', p_key: payId,
    p_op: 'add', p_after: fields, p_note: note, p_lease_minutes: EDITOR_LEASE_MINUTES });
  throwIfError(error);
  return res.status(200).json({ ok: true, job_id: job.id, payment_id: payId,
    change_set_id: data.item?.change_set_id ?? null, item: data.item,
    item_count: data.item_count });
  ```
- **EDIT tail**: same call with `p_key: b.id, p_op: 'set'`.
- **`deletePayment` tail**: same call with `p_op: 'remove', p_after: null`, returning `{ ok, job_id, payment_id, change_set_id, item, item_count }`.
- **`revertIfAgreed` is DELETED** — the revert is `finalize_change_set_tx`'s and only its.
- **`schedule_summary` leaves all three responses**: it is a projection of TRUTH, and truth has not moved. The staged schedule's running balance is computed client-side from `payments` + the open set's items — which is the same "compute, don't hardcode-and-persist" rule the meter already obeys. **[shared with P3 — the meter's exact staged-vs-truth presentation is P3's.]**

**(f) `cancelJob`'s local SQLSTATE override.** Anchor (line 6125, unique): `  const { error } = await supa.rpc('cancel_job_tx', { p_job_id: job.id });`

Replace the following `if (error) { … }` block with:

```ts
  if (error) {
    // P0409 now means "payment row not pending" in the shared map (apply_target raises it);
    // cancel_job_tx raises the SAME code for "job is complete", so this caller maps it
    // locally before the shared mapDbError can get it wrong.
    if (error.code === 'P0409') return res.status(409).json({ error: 'not_cancellable' });
    const e: any = new Error(error.message ?? 'db error'); e.code = error.code; throw e;
  }                                                // P0404 maps upstream (mapDbError)
```

**(g) The four gate/error tables in Phase 1.3** — replace every `| missing/invalid JWT | 401 unauthorized |` + `| client role | 403 admin_only |` pair for `update` / `upsert-payment` / `delete-payment` with:

```markdown
| missing/invalid JWT | 401 `unauthorized` |
| nonexistent/other-tenant job · client on `draft` | 404 `not_found` |
| no live editor lease | 409 `editor_lost` |
| no open change set | 404 `not_found` |
```

and add to each: `| ok | 200 { ok, job_id, change_set_id, item, item_count } — **staged, not written** |`. `cancel`'s table is unchanged (it stays admin-only, and `403 admin_only` stays on it).

---

### R21 — IMPLEMENT §1.4.e: `end-session` releases the lease *[shared with P2 — edit only the lease clause]*

**Anchor** (line 7012, unique): `  const result = await runDigestSweep({ mode: 'beacon', closer: user.role, clientId },`

Insert immediately BEFORE that line:

```ts
  // Release any editor lease this party holds (design pass v8.4.3). This is an
  // OPTIMISATION, never a dependency: the lease expires on its own in
  // EDITOR_LEASE_MINUTES whether or not this beacon ever arrives, which is the whole
  // reason the lease replaced the old sendBeacon + inactivity + nightly-cron stack.
  // The staged change set is deliberately LEFT ALONE — "changes are not sent, but also
  // not lost" (uxui_CONTRACT_EDITING.md § Easy Return Memory).
  await serviceClient().from('jobs')
    .update({ edit_lock_by: null, edit_lock_acquired_at: null, edit_lock_expires_at: null })
    .eq('edit_lock_by', user.role)
    .in('status', ['draft', 'negotiating', 'agreed'])
    .filter(user.role === 'client' ? 'client_id' : 'id', user.role === 'client' ? 'eq' : 'not.is',
            user.role === 'client' ? (clientId as string) : null);
```

*(The `.filter(...)` line above is deliberately explicit rather than clever: an ADMIN beacon releases every lease the admin holds across all jobs; a CLIENT beacon releases only leases on that client's own jobs. A builder who finds the ternary opaque should write it as two branches — the behaviour, not the expression, is what is pinned.)*

---

### R22 — IMPLEMENT §1.5.5: the editor heartbeat is a SEPARATE requirement from the auth-session timer

**Anchor** (line 7890, unique opener): `Behavior pins CD's shell must carry: (a) the tracker starts on every authenticated view`

Insert a new paragraph immediately BEFORE it:

```markdown
**The editor heartbeat is a DIFFERENT timer and does NOT belong in `session.js`** (design pass v8.4.3). `session.js` owns the AUTH session (30-minute inactivity → auto-logout + the `end-session` beacon). The editor lease is shorter (15 minutes) and belongs to the editor surface, so a new PORTABLE module `assets/js/editor-session.js` owns it: while the change editor is open it calls `POST /api/jobs?_action=keep-editor { job_id }` every `EDITOR_HEARTBEAT_MINUTES` (4, returned by `open-editor` so the client never hardcodes it), and on a `409 editor_lost` it stops the timer and renders the "your editing session timed out — your draft is saved; press MAKE CHANGES to continue" state rather than silently retrying. **Three behaviour pins CD's shell must carry:** (a) the heartbeat runs ONLY while the editor is open, never on a read-only contract view — a reader must never hold a lease; (b) `keep-editor` never acquires, so a heartbeat that arrives after the lease died is a UI state change, not a recovery; (c) the auth-inactivity timeout must stay **longer** than the editor lease, so the lease always dies first and the two timers can never disagree about whether a session is alive.
```

---

### R23 — IMPLEMENT § Execution-time verifies

**(a) Anchor** (line 7999, unique): `4. **NV-5** — \`review_reject_tx\`'s in-tx event-run read`

Replace that probe with:

```markdown
4. **RETIRED — NV-5** (`review_reject_tx`'s in-tx event-run read). The function is gone: a change item stores its own `before`, so there is no event run to walk and no ordering assumption to verify (design pass v8.4.3).
```

**(b) Anchor** (line 7996, unique): `1. Custom \`errcode\` passthrough as \`error.code\``

Replace with:

```markdown
1. Custom `errcode` passthrough as `error.code` — the set is now sixteen (`P0423`/`P0404`/`P0409`/`P0422`/`P422R`/`P422E`/`P409B`/`P409L`/`P409V`/`P409W`/`P409U`/`P409I`/`P409S`/`P409P`/`P409D`/`P409T`) — **§1.2.9 V0's service probe, before anything relies on the mapping. Already proved GREEN for the original six against a real Postgres (`.gate-scratch-b2` probe A3); the ten new codes share their shape exactly, so this is a re-confirm rather than an open question.**
```

**(c) Append four new probes** to the DB/PostgREST group:

```markdown
27. **Partial unique indexes as the "changes do not queue" enforcement** — two concurrent `describe-change-set` calls from the same party, and two concurrent `finalize-changes` on one job, must each produce exactly one winner and a `23505` for the loser rather than two rows. **Checkpoint: V-E1's second half, plus one deliberate double-fire.** Fallback if `23505` surfaces as an opaque 500: map it in `describeChangeSet`/`finalizeChanges` to `409 editor_busy` — the loser genuinely lost a race for the editor.
28. **`make_interval(mins => n)` and the `edit_lock_expires_at <= now()` comparison under PostgREST's `+00:00` timestamps** — the lease's whole correctness is this one comparison. **Checkpoint: V-E2, which back-dates the expiry by hand and asserts the other party can then acquire.**
29. **`jsonb - 'key'` in the `comparable()` immutable function, and `is distinct from` over `jsonb`** — the no-op drop and the staleness check both hang on jsonb equality semantics (key order must not matter; it does not for `jsonb`, but the claim is worth one live look). **Checkpoint: V-E8's net-no-op probe, which must return `422 empty_change_set` rather than sending a change.**
30. **`.or('reminded_at.is.null,reminded_at.lt.<iso>')` on supabase-js v2** — the REMIND throttle is a conditional UPDATE and its `.or()` filter is the whole guard. **Checkpoint: V-E4's double REMIND.** Fallback: two statements under the jobs-row lock inside a tiny RPC.
```

**(d) Anchor** (line 7986, unique substring): `(**26 open Slice-1 probes**, numbered below so the roster can be checked for completeness`

The count becomes **28** (26 − 1 retired [NV-5] − 2 closed early by the B2 harness [NV-3, custom errcode] + 4 new + 1 re-confirm restated). **Do not hand-edit the number from this block** — the orchestrator recomputes it once, last, after all three peers land, exactly as it does the event counts.


---

### R24 — `packet/data-flow.md` *[shared with P2 (the digest wording) and P3 (the value layer)]*

**(a) Entities.** Anchor (line 24, unique): `- **contract_fields** — pk \`(job_id, field_key)\`; \`value\`, \`updated_by\` (\`admin|client\`), \`pending_review_by\` (\`admin|client|null\`), \`updated_at\`. \`field_key\` set = the catalog.`

Replace that line and the `contract_sections` line after it with:

```markdown
- **contract_fields** — pk `(job_id, field_key)`; `value`, `updated_by` (`admin|client` — display provenance, "who last changed this"), `updated_at`. `field_key` set = the catalog. *(There is NO per-row review flag: the whole change set is reviewed at once — see `change_sets` below.)*
- **contract_sections** — pk `(job_id, section_key)`; `parent_key` (`null` = top-level section, else the parent's `section_key` — the contract is a 2-tier tree stored as rows), `position`, `title`, `body` (has `{{placeholders}}`), `is_edited`, `updated_by`, `updated_at`. **`position` is scoped WITHIN a tier**: sibling order = rows sharing `(job_id, parent_key)`, ordered `(position asc, section_key asc)`. Numbering (`1.` / `1.1`) is COMPUTED from the tree, never stored. Order is expressed to the API as `after_key` (the key of the preceding sibling, `null` = first), never as a raw position.
- **change_sets** — `id` (`chg_…`), `job_id`, `author` (`admin|client`), `name` (3–4 words), `description` (~2 sentences), `state` (`open|submitted|closed`), `review_message`, `reviewed_at`, `reminded_at`, `created_at`, `submitted_at`, `closed_at`. **The PACKAGE** — one editing session's worth of changes, named and described BEFORE the edits. At most one `open` per party per job and at most one `submitted` per job (both enforced by the database).
- **change_items** — `id`, `change_set_id`, `seq` (first-touch order = the review walk's order), `target_kind` (`field|section|money|title|payment`), `target_key`, `op` (`set|add|remove`), `before` / `after` (FULL comparable snapshots), `note` (the author's OPTIONAL post-it), and the reviewer's answer: `verdict` (`approve|reject|propose`), `verdict_note` (REQUIRED), `proposed`, `verdict_at`. One row per touched target — five edits to one field are ONE item, which is also how the change counter counts.
```

**(b) Events vocabulary.** Anchor (line 27, unique substring): `Type vocabulary: \`job_created\`, \`opened_to_client\`, \`field_changed\`, \`field_reviewed\`, \`field_rejected\``

Replace from that substring through the end of the bullet with:

```markdown
Type vocabulary (16): `job_created`, `opened_to_client`, `field_changed`, `field_rejected`, `section_added`, `section_changed`, `section_deleted`, `section_rejected`, `money_changed`, `title_changed`, `payment_upserted`, `payment_deleted`, `changes_submitted`, `change_set_reviewed`, `agreed`, `status_changed`. Every content event emitted by a FINALIZE or a review carries an additive `change_set_id` (plus the author's `note`, or `rejected_item_id` on a reject) — so the feed groups into packages. The **content-change set** (invalidates prior agrees; drives the revert) = `{field_changed, section_added, section_changed, section_deleted, money_changed, title_changed, payment_upserted, payment_deleted, field_rejected, section_rejected}` — ten. The two package WRAPPERS (`changes_submitted`, `change_set_reviewed`) are NOT content changes: each item already emitted its own. `field_reviewed` / `section_reviewed` no longer exist — the whole set is reviewed at once and `change_set_reviewed` carries the tally.
```

**(c) The `jobs.get` sample.** Anchor (line 64, unique): `  "agreement": { "last_content_change_at": "2026-07-22T06:20:00Z", "admin_agreed_at": null,`

Insert after the `agreement` block's closing line (line 65) — and delete `"pending_review_by": "admin"` / `"pending_review_by": "client"` / `"pending_review_by": null` from the `contract_fields` and `contract_sections` samples above (lines 46, 51, 54):

```json
  "editor": { "held_by": "client", "expires_at": "2026-07-22T06:35:00Z", "is_me": false },
  "review": { "change_set_id": "chg_8k2m…", "author": "client",
    "name": "Changing number of payments",
    "description": "Adding a third payment milestone instead of just two.",
    "submitted_at": "2026-07-22T06:31:00Z", "reminded_at": null,
    "item_count": 4, "awaiting": "me" },
  "last_review": { "change_set_id": "chg_3f9x…", "name": "Tightening the terms",
    "reviewed_at": "2026-07-21T18:02:00Z",
    "verdicts": { "approve": 2, "reject": 1, "propose": 0 },
    "message": "Net 10 is fine; the late fee is too steep." },
  "draft_set": null,
```

**(d) The actions section.** Anchor (line 90, unique): `### Jobs & negotiation — \`/api/jobs\``

Insert a NEW subsection immediately after that heading, before the `list` bullet:

```markdown
**The editing spine — read this before any write action below.** Nothing is transmitted until FINALIZE. A party clicks MAKE CHANGES (`open-editor`) and takes a **15-minute editor lease** that refreshes on every staged write and on a 4-minute `keep-editor` heartbeat, and that **expires on its own** — no beacon is ever required. They then NAME and DESCRIBE the change session (`describe-change-set`, the modal's first screen), edit freely (every write action below STAGES into `change_items`), and press FINALIZE (`finalize-changes`), which applies the whole package to truth in one transaction and hands it to the other party for review. Tab close, logout, crash: nothing is sent and nothing is lost — `open-editor` offers **"Continue your editing session?"** with CONTINUE / DISCARD EDITS, and names any staged edit that no longer applies because the other party changed that part while you were away. A job is in exactly ONE of three editing states, and every surface renders one of them: **IDLE** (either party may take the editor) · **EDITING** (someone holds the lease; the other party reads and may still approve) · **REVIEW-PENDING** (a package awaits its reviewer; its AUTHOR cannot re-take the editor and sees REMIND, its REVIEWER reaches the editor only through the review's terminal "make my own edits" toggle).

- **open-editor** (either party) — req `{ job_id }` → `{ ok, job_id, editor:{held_by, acquired_at, expires_at}, change_set:{…}|null, items:[…], stale_dropped:[{kind,key,label,reason}], set_discarded, heartbeat_minutes }`. Acquires or refreshes the lease AND resumes any unsent draft. Errors: `409 editor_busy {held_by, expires_at}` · `409 awaiting_their_review {change_set_id, submitted_at, reminded_at}` · `409 review_first {change_set_id, item_count}` · `423 edit_locked`.
- **keep-editor** (either party) — req `{ job_id }` → `{ ok, editor }`. The heartbeat. **Refresh-only — it can never acquire.** `409 editor_lost` when the lease is gone.
- **describe-change-set** (either party) — req `{ job_id, name, description }` → `{ ok, change_set }`. The first modal screen; it CREATES the set. Idempotent — call it again to revise. `400 invalid_input` on an empty or over-long name/description.
- **unstage-change** (either party) — req `{ job_id, item_ids:[…] }` → `{ ok, removed, item_count }`. The sticky menu's RESET.
- **finalize-changes** (either party) — req `{ job_id }` → `{ ok, job_id, status, change_set:{…state…}, item_count, events, notified }`. **The hard submission gate and the ONLY write to truth.** Errors: `409 editor_lost` · `409 stale_draft` (re-call `open-editor` for the named drops) · `422 empty_change_set` · `409 duplicate_deposit` · `422 invalid_parent` · `423 edit_locked`. At `agreed` it reverts to `negotiating` — it is the SOLE owner of that transition.
- **discard-changes** (either party) — req `{ job_id }` → `{ ok, discarded_item_count }`. Deletes the unsent set and releases the lease. Nothing was ever sent, so nothing is recorded.
- **remind** (the submitted set's AUTHOR) — req `{ job_id }` → `{ ok, change_set_id, reminded_at }` · `409 remind_throttled {retry_after_seconds}` (once per 24h) · `404 not_found` if it is not your package.
- **get-change-set** (either party) — req `{ job_id, change_set_id }` → `{ ok, change_set, items:[…with `label`…], viewer_is_reviewer, remaining:[item_id] }`. The review walk's data, the author's read of the responses, and history — one shape. **While a set is `submitted`, verdict fields come back NULL to its author.** An `open` set belongs to its author alone (`404` to anyone else).
- **record-verdict** (the reviewer) — req `{ job_id, change_set_id, item_id, verdict:"approve"|"reject"|"propose", note, proposed? }` → `{ ok, item_id, verdict, remaining }`. **A note is REQUIRED on every verdict, approve included** — inside a review flow you are answering someone. `propose` is not offered on a removal. Recorded incrementally; **effects apply only at close**, so the document does not move under a reviewer mid-walk. Errors: `422 reasoning_required {item_id, verdict}` · `400 invalid_input` · `404 not_found`.
- **close-review** (the reviewer) — req `{ job_id, change_set_id, message, next:"edit"|"approve" }` → `{ ok, change_set, verdicts:{approve,reject,propose}, events, editor, agreed, … }`. Applies every effect in order, records the REQUIRED closing message, emits ONE `change_set_reviewed`. The terminal A/B toggle is exclusive: **`edit`** keeps the editor for your own new package; **`approve`** releases it and records your assent to the current state. Errors: `409 review_incomplete {remaining}` · `422 reasoning_required {field:"message"}`.
```

**(e) The write actions.** In the `update` / `upsert-payment` / `delete-payment` / `update-fields` bullets (lines 95–98) and the three section bullets (lines 110–117), make four mechanical changes: **(i)** `(admin — money)` → `(either party — money + title)`; `(admin)` → `(either party)` on both payment actions; **(ii)** every response becomes `{ ok, job_id, change_set_id, item, item_count }` — **no `status`, no `events`, no truth row, because staging writes neither**; **(iii)** delete the `reasoning` requirement sentence from `update-fields` and `update-section` (authoring notes are optional; the key renames `reasoning` → `note`); **(iv)** append to each: *"STAGES into your open change set — call `describe-change-set` first, and `finalize-changes` when you are done. `409 editor_lost` if your lease expired; `404 not_found` if you have no open set."*

**(f) `review-change` (lines 118–125) is DELETED** and replaced by the `record-verdict` / `close-review` bullets in (d).

**(g) The server rules.** Anchor (line 132, unique opener): `- **Done making edits + the directed review**`

Replace that whole bullet with:

```markdown
- **Done making edits + the review** — the `agree` action IS the party-facing **"I'm done making edits"** state, and it is a **BARE CLICK**: it never requires a comment, because approving creates no work for anyone. (Notes are required inside the review WALK — a different act on a different surface: there you are answering someone.) `agree` refuses `409 must_review_first` when a package awaits your review, and `409 unsent_changes` when you are holding the editor with staged edits. The out-of-app face of a package is the notification the other party receives when you FINALIZE; a session that changed nothing sends nothing. After a party's review closes, if their prior "done" went stale (`agreement` block: their `*_agreed_at ≤ last_content_change_at`), the surface asks "Are you still done making edits?" (default YES → call `agree` again).
- **The editor is a first-come mutex with no role priority.** The admin has NO precedence and there is no force-unlock. The locked-out party sees who holds it and when it frees, can read everything, can open closed packages, and can still approve.
- **Approve-after-reading is a CLIENT-SIDE affordance, not a server rule.** The approve control stays disabled until the contract has been scrolled to its end once in the current page session; the server never checks it and never stores it. (Scrolling is not reading, and a claim we cannot verify must not be dressed as a guarantee.)
```

**(h)** Delete the `viewer-relative field/section state` bullet from § Computed (line 13) and replace it with:

```markdown
- **viewer-relative state** — computed from `review` + `editor`, never from a per-row flag: a row appears in the review walk iff a `change_items` row targets it in the submitted set; a row is *awaiting their answer* iff you authored that set; a row is *settled* otherwise. (`data.js` exposes this as `reviewStateFor(row, envelope)`.)
```

---

### R25 — `packet/brief.md` *[shared with P3]*

**(a) THE KILL LIST'S TURN-TAKING LINE IS NOW FALSE and must not survive.** Anchor (line 56, unique opener): `- **No rigid turn-taking UI.** Do not build a "your turn / their turn," locked-until-they-respond, ping-pong flow.`

Replace that whole bullet with:

```markdown
- **No document-ping-pong metaphor, and no *enforced ordering* of who edits first** — but DO build the editor lock and the turn it creates. Either party may take the editor whenever it is free: there is no baton, no "admin goes first," no role priority. What there IS: **one party holds the editor at a time** (a 15-minute lease, first-come), and **after you send a package the other party has the turn until they answer it**. Build that state honestly and legibly — who holds the editor, when it frees, whose move it is, and the REMIND button for the party who is waiting. What NOT to build is a redlined-document metaphor, a per-keystroke live-collab cursor, or any UI that implies edits are streaming to the other party as you type. They are not: nothing leaves your machine until FINALIZE.
```

**(b) The KILL list's field-count line.** Anchor (line 59, unique substring): `The field set is exactly the 28 in the catalog;`

Replace `the 28` with `the 29` *(and note this may already be done by the onboarding pass's R28 — check before editing).*

**(c) Surface 5.** Insert into Surface 5's "What the user experiences" — the editing spine is the surface's whole frame and CD cannot design it from the old text:

```markdown
**The editing session is a bounded, named act, and the surface must make that unmistakable.** The contract opens READ-ONLY with a **MAKE CHANGES** button. Pressing it takes the editor (a 15-minute lease that quietly refreshes while you work) and opens a modal whose **FIRST screen asks for a 3–4-word NAME and a two-sentence DESCRIPTION of what you are about to change** — before any edit, because that intent is what the other party reads first. Then the variable modal, then the full-contract surface, then **FINALIZE CHANGES** in the sticky bar. **Nothing reaches the other party until FINALIZE.** Close the tab, lose the network, walk away — the draft is saved and the editor quietly frees itself; on return the surface offers *"You have unsent changes here from <date>: «<name>». The other party has not seen them. Continue where you left off, or discard them?"* and — if the other party changed those parts while you were away — names exactly which of your unsent edits no longer apply, by their human names, so you can re-make them against the new text. **States to render:** read-only-with-MAKE-CHANGES · locked-out (*"Sean is making changes right now — the editor frees at 3:42 PM if he stops"*, everything readable, approve still available) · the name/describe screen (empty · validation · pre-filled on a `draft` job) · editing (with a live change counter) · resume-prompt (with and without stale drops) · awaiting-their-review (*"Your changes are with Dana — sent Tuesday"* + **REMIND**, and MAKE CHANGES unavailable) · needs-my-review (**REVIEW** as the primary action; MAKE CHANGES routes into the review, never around it) · session-timed-out (*"your draft is saved; press MAKE CHANGES to continue"*).

**The review walk** opens on the package's NAME, DESCRIPTION, author and date-and-time, then presents the changes **in the order they were made**, slide-show style. Per change: the diff, the author's note if they left one, and three verdicts — green check **approve**, red X **reject** (the previous value comes back), orange dot **propose a different value**. **Every one of them requires a note before you can move on** — that is the negotiation, and the field should be present and inviting rather than hidden behind a hover. Press-and-hold on the post-it previews the previous text in full. At the end: a **required closing message** and an exclusive two-way toggle — **(A) make my own edits** (you keep the editor and go straight to naming your own package) or **(B) approve the current state** (you are done; you land back on your profile showing that you approved, with the date and time). **Never build a fourth option and never allow both toggles at once.**
```

**(d) Surface 7** — add: *"The client's view is the same surface with the same editing spine: MAKE CHANGES, name-and-describe, stage, FINALIZE, review. **Money and the payment schedule are EDITABLE by the client** (negotiation parity) — they stage and are reviewed exactly like a clause. The only per-role difference in the whole negotiation surface remains `viewer.role`."*

---

### R26 — `v8_4_1_ADDENDUM_DESIGN.md` *[shared with P3]*

**(a) Surfaces inventory.** Anchor (line 22, unique substring): `contract-details form (the negotiation surface: the 2-tier section tree with per-row review flags at both tiers, computed numbering,`

Replace `with per-row review flags at both tiers` with `with the editing lease + named change-set flow (design pass v8.4.3)`, and replace `per-change approve/edit/REJECT with required reasoning` with `the ordered review walk with approve / reject / propose-a-value, a required note on every verdict and a required closing message`.

**(b) Surface 5.** Anchor (line 63, unique substring): `**The review flow**: the other party's changes build the directed review list`

Replace from that substring through `Both done → "Both parties are done — ready to finalize" + the admin's finalize email.` with:

```markdown
**The editing spine (design pass v8.4.3)**: the contract opens READ-ONLY behind **MAKE CHANGES**, which takes a 15-minute editor lease (first-come, symmetric — the admin has no precedence) and opens the modal's FIRST screen: a 3–4-word NAME and a ~2-sentence DESCRIPTION of the intended changes, before any edit. Everything after that STAGES — nothing reaches the other party until **FINALIZE CHANGES**. Leaving mid-session loses nothing and sends nothing; returning offers "Continue your editing session? / DISCARD EDITS" and names any staged edit the other party has since invalidated. **The review flow**: the reviewer opens the package on its name, description, author and submitted-at, walks the changes IN THE ORDER THEY WERE MADE, and answers each — **Approve** · **Reject** (restores the previous value) · **Propose a different value** — with a REQUIRED note on every one; then a REQUIRED closing message and the exclusive terminal toggle **(A) make my own edits** (keeps the editor) or **(B) approve the current state** (releases it and records assent). The author then READS the responses — there is no second review walk on a rejection. Both done → "Both parties are done — ready to finalize" + the admin's finalize email.
```

**(c) Surface 6.** Anchor (line 69, unique opener): `- **What it does** — Where the admin authors the money:`

Replace `Where the admin authors the money` with `Where **either party** authors the money (negotiation parity, design pass v8.4.3 — a client may cut the total and add the clause that justifies it, and both ride one reviewable package)`, and in the same surface replace `**ADMIN-ONLY**` in the heading with `**ADMIN + CLIENT** (cancellation stays ADMIN-ONLY)`. Add to its states list: `· read-only while the other party holds the editor · the staged-vs-truth balance meter (the meter reflects the STAGED schedule while you are editing and TRUTH otherwise — never a stored number)`.

**(d) Surface 7.** Delete the `must-change-password` clauses (the onboarding pass's R27 owns that) and add to its states list: `· the same editing spine as Surface 5, with money and the schedule editable`.

---

### R27 — `v8_4_1_ADDENDUM_TESTING.md`

This pass does not rewrite the 97k testing addendum; it names exactly what dies and what replaces it, so the orchestrator's edit is mechanical.

**DELETE outright** (their subjects no longer exist): every step exercising `review-change` (both verbs), every assertion on `pending_review_by` in a response body or a psql read, the `409 no_rejectable_change` negatives, the D-5 run-restore step (§A 10b-4 / 10b-6), and the `must_review_first` detail assert that reads `{pending:{fields,sections}}`.

**REWRITE in place** (same intent, new mechanism): §A's negotiation narrative becomes *open-editor → describe → stage → finalize → get-change-set → record-verdict ×N → close-review*; every `update-fields` assertion that expected a truth row or an event now asserts **no** truth row and **no** event until FINALIZE; §B's envelope pin becomes the 14-key `jobs.get` set (R13c) and the two 12/10-key `list` shapes (R14d); §A step 12's money steps become either-party staging.

**ADOPT WHOLESALE**: the ten V-E probes of **R19** are the new spine coverage and belong in §A as a contiguous block. They are written to be paste-ready and each names the failure it catches, including the three that are load-bearing beyond their own assertion — **V-E2** (the lease expires with nothing running, which is the whole reason the beacon stack was replaced), **V-E3** (staging is invisible to truth and to the event log, which is the hard submission gate itself), and **V-E6** (a stale edit neither overwrites nor vanishes silently).

**ADD to §C's browser lap**: hold the editor in one browser profile and confirm the other profile sees the locked-out banner with a live free-at time; let the lease expire without touching either browser and confirm the second profile can then take it; run the 4-minute heartbeat across a 20-minute session and confirm the lease never lapses under an active editor.

---

### R28 — `assets/docs/CONTRACT_PAYMENTS.md`

**(a) Core Innovation.** Anchor (line 94, unique substring): `a change by **either party, at any time** (no enforced turn-taking), flags it for the other's review — Google-Docs-suggestion style.`

Replace from that substring through the end of that bullet with:

```markdown
either party may take the contract editor whenever it is free (a first-come 15-minute lease — no role priority, no enforced ordering of who goes first), NAMES and DESCRIBES the change session before editing, and everything they do is staged privately until they press FINALIZE. The finalized **package** — a named, described, ordered set of changes — is what reaches the other party, who reviews it as one unit in the order the changes were made and answers each change **approve** · **reject** (restore the previous value) · **propose a different value**, with a note required on every verdict and a closing message required to send. "Final" = both parties assented to the exact current state with no package outstanding.
```

**(b)** In the same bullet's sections clause (line 95), replace `stored as rows carrying per-row review flags at both tiers` with `stored as rows in a 2-tier tree`.

**(c) The lifecycle diagram.** Anchor (line 145, unique): `    → both parties edit contract_fields/sections/money (a change flips pending_review_by to the`

Replace those three lines (145–147) with:

```
    → either party takes the contract editor (a first-come 15-minute lease that expires on its
      own), names + describes a change session, edits contract_fields/sections/money/schedule
      privately, and FINALIZES — which is the only write to truth and the only thing the other
      party ever sees; they then review the whole package at once, in the order the changes
      were made, answering each one approve / reject / propose-a-value with a note, and closing
      with a required message plus one of two exits: make my own edits, or approve as it stands
```

**(d) The ninth transition.** Anchor (line 151, unique substring — ⚠ **the lifecycle diagram is a fenced code block, so `agreed` carries NO backticks there; quote it plain or the match fails**): `── the NINTH transition: ANY content write while agreed (field, section, money, OR schedule`

Replace those three diagram lines (151–153) with:

```
  ── the NINTH transition: a FINALIZED package while agreed — its SOLE trigger, because staging
     writes nothing, so an abandoned editing session cannot disturb an agreed contract — REVERTS
     the job to negotiating; both parties must re-agree, and a signed contract always reflects
     joint assent
```

**(e) Data Model.** Anchor (line 232, unique): `- **contract_fields** — \`(job_id, field_key)\` = one {{placeholder}} value; \`updated_by\`, \`pending_review_by\` review flag; change history lands in \`events\``

Replace that line and the `contract_sections` line after it with:

```markdown
- **contract_fields** — `(job_id, field_key)` = one {{placeholder}} value; `updated_by` (display provenance); change history lands in `events`, and the *pending* change lands in `change_items`
- **contract_sections** — contract body sections (contain placeholders), a **2-tier tree** (`parent_key`; clause numbers computed from the tree, never stored), position-ordered within each tier, **full CRUD by either party** during negotiation through the staged change-set flow; seeded from a prefab library, not a fixed set
- **change_sets / change_items** — the contract-editing spine (v8.4.3). `change_sets` is the PACKAGE (`chg_…` id, author, name, description, `open|submitted|closed`, the reviewer's closing message); `change_items` is its ordered members, each holding the full `before`/`after` and the reviewer's verdict + note. Two partial unique indexes make "one open set per party, one submitted set per job" a database fact. The editor lease itself is three columns on `jobs` (`edit_lock_by` / `_acquired_at` / `_expires_at`) and expires on its own — no client beacon is ever depended on.
```

**(f) API Surface.** Anchor (line 251, unique substring — ⚠ **`review-change` is NOT backticked in the live line; quote it plain**): `· review-change (per-change **approve | reject**`

Replace that clause with: `· the editing spine — `open-editor` / `keep-editor` / `describe-change-set` / `unstage-change` / `finalize-changes` / `discard-changes` / `remind` / `get-change-set` / `record-verdict` / `close-review` (the lease, the package, and the review walk)`. And in the same bullet, change `update (admin: job money …)` to `update (either party: job money + title — staged)` and `upsert-payment / delete-payment (admin: …)` to `(either party: …)`.

**(g) Functionality & Experience Specification** — append a short subsection after the negotiation-parity block, so this section keeps its status as the canonical behaviour repository:

```markdown
### The editing spine — how a change actually travels (Sean, 2026-07-29, `archive/v8_4/uxui_CONTRACT_EDITING.md`)

Sean walked the negotiation experience screen by screen, and the walk settled the mechanism the parity rule had always implied. **The package IS the editing session** — named in 3–4 words and described in two sentences on the modal's first screen, *before* the edits, so intent reaches the reviewer ahead of evidence. **The editor locks, symmetrically and first-come**: *"anyone can make changes first, just needs to make sure no one else is — actually very much how real negotiations work too!"* — a 15-minute lease with no role priority and no force-unlock, which expires on its own so a force-quit can never deadlock a contract. **Nothing sends until FINALIZE**, explicitly reversing the earlier "logout counts as submitting" idea: *"the process should feel very intentional. Formal by force… If they make changes and leave their computer, or exit the tab, or turn off their phone, changes are not sent, but also not lost."* **The whole set is reviewed at once**: *"'pending_review_by' seems like a completely irrelevant term. There are two parties. The entire session being reviewed at once for all changes was always the plan here."* The reviewer walks the changes in the order they were made, answers each approve / reject / propose-a-different-value, and *"in all cases you must add notes to proceed"* — because *"if you're going to counter something then you need to be able to speak up when you do it."* That note requirement lives **inside the review flow only**: the contract-level APPROVE remains a bare click (*"we talk on phone, I say no, they go on site and hit APPROVE, boom done"*). The walk ends on a required message to the other party and an exclusive two-way choice — make my own edits, or approve the current state. And the same machinery runs in `draft`: *"we would have to invent an entirely additional workflow for me to be able to edit things first outside of the proposed protocol with locking. Why do even more work when it would be for me so not even really UX?"*
```

---

### R29 — `REVERSE_GAPS.md`: entry 2 CLOSES

**Anchor** (line 30, unique substring): `| 2 | \`contract_sections\` delete | A durable "deletion acknowledged" state (soft-delete column: \`deleted_at\` + retained \`pending_review_by\`)`

Replace that row's **Disposition** cell with:

```markdown
**FOLD — CLOSED (design pass v8.4.3).** The need was "a hard row-delete has no row left to carry a blocking review flag." Under the change-set model a staged delete IS a first-class reviewable object: a `change_items` row whose `before` holds the full snapshot (the row AND its children), which the reviewer walks in order, must answer with a note, and can REJECT — restoring the whole subtree, reparenting to top level if the recorded parent is gone. **No `deleted_at` column is needed and none is added**, which also retires the Slice-2 deferred-schema item this row created. The "blocking" property the entry actually wanted — a delete cannot be ignored — is now stronger than a flag: the package cannot close until every item, deletions included, carries a verdict.
```

**And delete the corresponding Slice-2 deferred-schema item** in IMPLEMENT § Later ("Slice-2 migration — deferred schema carried from Slice 1", item 1 — the section soft-delete column), replacing it with a one-line note: `~~section soft-delete column~~ — **CLOSED by design pass v8.4.3** (a staged delete is a reviewable change item carrying its own snapshot; no column needed).`

---

### R30 — `packet/data.js` *[shared with P2, P3]*

The mock realizes the seam, so it changes with it. Nine edits, all mechanical:

1. **Delete `pending_review_by`** from every `contract_fields` and `contract_sections` mock row, and delete `fieldViewerState(row, viewerRole)`. Replace it with `reviewStateFor(row, envelope)` computed from `envelope.review` + `envelope.editor` per **R24h**.
2. **Add two mock collections** — `changeSets` and `changeItems` — with at least one `closed` set (so the history/read path renders) and one `submitted` set of four items spanning `field`, `section`, `money` and `payment` (so the walk renders every kind).
3. **Add `editor`, `review`, `last_review`, `draft_set`** to the `jobs.get` mock envelope, and add the five signal keys (+ `client_name`) to the `list` mock rows.
4. **Add `api.openEditor / keepEditor / describeChangeSet / unstageChange / finalizeChanges / discardChanges / remind / getChangeSet / recordVerdict / closeReview`**, each mutating the mock collections so CD can drive the whole loop in the sandbox — including the three refusals a designer must be able to SEE: `editor_busy`, `awaiting_their_review`, `review_first`.
5. **Make the staging actions stage.** `api.updateFields`, `api.addSection`, `api.updateSection`, `api.deleteSection`, `api.updateMoney`, `api.upsertPayment`, `api.deletePayment` push into `changeItems` instead of mutating the truth arrays; only `api.finalizeChanges` mutates truth.
6. **Delete `api.reviewChange`.**
7. **`api.updateMoney` gains `title`** and both it and the payment mocks lose their admin-only guard (parity).
8. **Adopt B2's two surviving peer notes**: every mock failure `throw ApiError` (so `editor_busy`, `editor_lost`, `review_first`, `awaiting_their_review`, `must_review_first`, `unsent_changes`, `reasoning_required`, `review_incomplete`, `empty_change_set`, `remind_throttled` all surface the way the real client would see them), and drop `job_id` from the mock's `contract_fields` / `contract_sections` / `events` rows.
9. **A fake clock for the lease.** The mock's `editor.expires_at` must be a real future timestamp and the mock must let the sandbox fast-forward it (`api.__expireLease()`), because the locked-out banner and the resume prompt are states CD cannot design without being able to reach them.


---

## §4 Explicitly out of scope — deliberately not designed here, with reasons

**Peer-owned (named seams, not omissions).** These are in scope for this fold, in someone else's block.

- **The notification and email layer — P2.** What fires on `changes_submitted`, `change_set_reviewed` and `remind`; what `composeDigest` becomes now that the package rather than the wall-clock session is the unit; whether `jobs.admin_last_notified_at` / `client_last_notified_at`, the `end-session` beacon path and the daily cron sweep survive, are repurposed, or retire; and the final composition of `DIGEST_EVENTS`. **The seam this pass hands over is exact**: three events, each carrying everything a message needs — the package's `name`, `description` and `item_count`; every item's `before`, `after`, `note` and human `label` (via `itemLabel`); and the review's per-verdict tally plus its closing `message`. The one thing this pass DOES require is that `end-session` release the caller's editor lease (R21), and the one invariant it asserts is that no message may fire for an unsent edit.
- **The value and document layer — P3.** The amount-expression system that replaces `=50%` / `remaining`; the discount percent-or-dollar toggle; the variable-modal's tab groups; gated `{{variable}}` chunks in section bodies and their delete/re-home behaviour; the diff and post-it rendering contract, including press-and-hold preview; and the change counter's per-tab counting rule. **The seams**: (a) `change_items.after` for `target_kind='payment'` and `'money'` ALWAYS carries **resolved integer cents** — no expression ever reaches the database, so no stored value is ever ambiguous and the reviewer's diff always shows money as money; (b) `validateSectionBody`'s three §2g token checks run at STAGE time, so a body that drops a required token never enters the store; (c) the change counter derives from `count(change_items)` because coalescing already made it one item per target; (d) the diff's raw material is the item's `before`/`after` pair and its human name is `itemLabel`.

**Genuinely out of scope, each with its reason and its reopen trigger.**

- **Withdrawing a submitted package.** The author who spots their own typo one second after FINALIZE must wait for the reviewer. Sean did not design a withdraw, and adding one would let an author yank a package a reviewer is mid-walk on — which is the exact failure the author-lockout exists to prevent. The costs are already bounded: the reviewer will see the typo, REMIND exists, and the phone exists. **Reopen trigger:** if live use shows a real pattern of same-minute regret, a withdraw is one action (`state='submitted'` → delete, plus reversing the applied items) — but it needs its own design for what happens to a review already in progress, which is why it is not folded in blind.
- **A merge / conflict-resolution UI for the stale-draft collision.** Designed *around*, not omitted (N4). A three-way merge is the single most technical artifact in software and `GOALS.md` #3 names the audience as non-technical business owners. Invalidate-and-name has the two properties that matter — never silently overwrite, never silently lose — and the recovery is to re-make the edit having just been shown the new text.
- **Multi-party editing (three or more people on one contract).** The whole model is two parties: `author`/`reviewer`, `admin`/`client`, the lease's binary holder. Widening it touches tenancy, the signature record and the agree predicate together. It is a future initiative, not a gap in this one, and it is the same boundary the onboarding pass drew for multi-user client organisations.
- **Live collaborative editing (both parties typing at once).** Deliberately refused, and it is the KILL-list's real subject. Sean's model is a mutex precisely because a contract is not a document you co-type; it is a position you take and the other party answers. Operational transforms on a legal instrument would also make "what exactly did they assent to" unanswerable.
- **An in-app discussion thread on a change.** The platform hosts **changes, verdicts and reasoning — never discussion** (`CONTRACT_PAYMENTS.md`, Sean 2026-07-29: *"if they need to email at that point then they email NBD"*). Notes attach to changes and verdicts; the closing message attaches to a review; anything conversational is email, which the inbound-mail architecture already captures against the job. **Its absence is a DECISION, not a gap** — do not read a missing reply-to-a-note as an oversight.
- **A second review pass on a review's outcome.** N5's replaced mechanism, argued there from the source text. The author READS the responses and answers by editing again.
- **Server-enforced "you paged through the contract."** N12, with its full reasoning: it would need telemetry that cannot distinguish scrolling from reading, it would add a column and an action for an unverifiable claim, and it would contradict the settled bare-click APPROVE.
- **A force-unlock / break-glass on the editor lease.** N1. There is no role priority and no override for anyone, including the admin. The 15-minute ceiling is the recovery path and the phone is the escalation. **Reopen trigger:** never, on the current two-party model — the only version of this that would be safe is one where the lease holder is *asked*, which is discussion, which is off-platform.
- **Cancellation as a negotiable act.** Locked decision 13 stands untouched: `cancel` is admin-only, terminal, and sends nothing. It is a workflow termination, not a contract variable, so it sits outside the parity rule by kind rather than by exception.
- **Per-item deep links into a review.** Same disposition as the notification pass's §4 and B2's fold 6: emails link to the portal, no copy promises more, and the reopen is named there.
- **Reordering `change_items` after the fact, or editing a submitted package's name/description.** A package is a statement made at a moment; revising what you said after they started reading it is not a feature. Revision before FINALIZE is free (`describe-change-set` is an idempotent upsert).

---

## §5 Needs-verify probes — flag-don't-assert, each with a named live checkpoint

1. **The lease's conditional UPDATE returning zero rows through supabase-js `.select()`** — the entire mutex is "did this UPDATE touch a row." The pattern is already proven in this codebase (`open-to-client`'s atomic guard+write, `agree`'s CAS), so this is a re-confirm on a new predicate rather than an open question. **Checkpoint: R19's V-E1, the two-actor MAKE CHANGES race.** Fallback: none needed — the same statement shape already ships.
2. **`make_interval(mins => n)` plus `edit_lock_expires_at <= now()` against PostgREST's `+00:00`-suffixed timestamps.** The lease's whole correctness is this comparison, and the digest sweep already carries a scar from exactly this class (its `new Date(...)` note exists because string comparison would have been wrong). **Checkpoint: R19's V-E2, which back-dates the expiry by hand and asserts the other party can then acquire.**
3. **`jsonb` equality semantics under `is distinct from`, and `jsonb - 'key'` inside an `immutable` function.** The net-no-op drop and the staleness check both hang on it; key ORDER must not affect equality (it does not for `jsonb`, which normalises — but the claim is load-bearing enough to look at once). **Checkpoint: R19's V-E8's net-no-op probe, which must return `422 empty_change_set` rather than sending a non-change.** Fallback: compare `jsonb_strip_nulls(a) = jsonb_strip_nulls(b)` explicitly.
4. **Two partial unique indexes as concurrency enforcement** (`one open per author`, `one submitted per job`) — the "changes do not queue" rule is only real if a concurrent double-fire produces a `23505` rather than two rows. **Checkpoint: R19's V-E1's second half plus one deliberate concurrent `finalize-changes`.** Fallback: map the `23505` in `describeChangeSet` / `finalizeChanges` to `409 editor_busy` — the loser genuinely lost a race for the editor.
5. **`.or('reminded_at.is.null,reminded_at.lt.<iso>')` on supabase-js v2** — the REMIND throttle is a conditional UPDATE and this filter IS the guard; the `.or()` string grammar is the part worth seeing rather than recalling. **Checkpoint: R19's V-E4's double REMIND.** Fallback: two statements inside a tiny RPC under the jobs-row lock.
6. **A `bigint[]` RPC argument through supabase-js** (`unstage_change_tx`'s `p_item_ids`). Array-to-`jsonb` serialization is already on the roster and proven; a typed `bigint[]` is a different coercion path. **Checkpoint: the first `unstage-change` call in R19's V-E8 sequence.** Fallback: take `jsonb` and unwrap with `jsonb_array_elements_text(...)::bigint` inside the function.
7. **`apply_target` being callable from two different functions in the same transaction with `for update` locks already held** (`finalize_change_set_tx` and `close_review_tx` both drive it, and it takes its own row locks). Nested `for update` on a row the caller already locked is a no-op in Postgres, but this is the one structural claim in the migration that a reviewer should see proved rather than assumed. **Checkpoint: R19's V-E5, whose close-review applies a reject to a section — the deepest nesting in the design.**
8. **The `23505` on a stage-time-minted `pay_` id reaching `apply_target`'s insert** — the one accepted astronomically-rare failure (N13). It cannot be provoked honestly; what CAN be checked is that it surfaces as `500 internal` rather than a partial apply. **Checkpoint: force it once by staging a payment create and then inserting the same id by hand before FINALIZE; assert the finalize fails whole and the set is still `open`.**
9. **The frontend heartbeat surviving a backgrounded tab.** Chrome throttles background timers to ≥1/minute, which a 4-minute interval clears comfortably — but a sleeping machine stops it entirely, which is the *desired* behaviour and must be confirmed to be what actually happens rather than assumed. **Checkpoint: §C's browser lap — hold the editor, background the tab for 10 minutes, confirm the lease is still live; then sleep the machine for 20 and confirm it is not.**
10. **`moddatetime` on the two new tables.** Both carry `updated_at` and the trigger is copied from the shipped pattern; the only new thing is that `change_items` is updated by a function rather than by PostgREST. **Checkpoint: R19's V-E5 — a recorded verdict must move the item's `updated_at`.**

---

**Exit check** — every item in the charge has a designed answer with no TBD and no either/or.

(1) **The lease** — duration, refresh cadence and mechanism, what the locked-out party sees and can still do, displacement, and the race-free acquisition SQL → **N1** · §2.2 · **R10c/d** · V-E1/V-E2. (2) **The staged edit store** — shape, coalescing, the op-transition table, and how "continue your editing session? YES / DISCARD EDITS" is served → **N3** · §2.2 · **R10c/d** · **R17**. (3) **The stale-draft collision** — invalidate-and-name, three reasons, where it runs, what happens when everything goes stale, and the fail-loud guard at FINALIZE → **N4** · V-E6. (4) **The change-set object** — fields, lifecycle, the one-open/one-submitted rule as database facts, the explicit reading of §"Attempting Second Change Submission", and the committed answer on author lockout with both sides reasoned → **N5** · **N7** · §2.2. (5) **The actions** — FINALIZE · DISCARD · RESUME (= `open-editor`'s resume branch, stated) · REMIND · and the review verbs, each with its envelope, its full error ladder against the canonical table, and its transaction story → **N6** · **N9** · **N10** · **R17** · **R3**. (6) **The review walk** — `seq` traversal, three verdicts, required notes per change and in the closing message, the exclusive terminal A/B toggle, and exactly what a propose writes and how it re-enters the loop (it does not re-enter as a review; the author reads and edits — **N5**'s replaced mechanism, argued from the source) → **N9** · §2.5. (7) **The existing machinery** — every superseded claim named and removed in one table, including the two column drops, `review-change`, `review_reject_tx`, the three tx functions, the agree predicate's clause, the ninth transition's single owner, and `422 reasoning_required`'s new rule → **N11** · **R10** · **R15**. (8) **The APPROVE precondition** — decided NOT enforced server-side, with the reasoning and what is guaranteed instead → **N12**. (9) **B2 folds 1/2/3/5** — each dispositioned line by line, with what was reused from the RUN-GREEN SQL and what was dropped and why → **R0**. (10) **Event vocabulary** — +3 / −2 stated unambiguously, with `DIGEST_EVENTS`'s final composition explicitly handed to P2 and the B2 count block voided → **N14** · **R9**.

**Three of Sean's proposed mechanisms were replaced, each naming the requirement it serves**: the beacon+inactivity+cron release stack → a self-expiring lease (**N1**); a reply change set flowing back from a review → the author READS the responses (**N5**); FINALIZE handing the lease to the reviewer → FINALIZE releases it and the acquisition predicate reserves the editor (**N6**). Every other mechanism in `uxui_CONTRACT_EDITING.md` is KEPT, and where it is kept the reason is stated at the point of use. Nothing above is deferred without a named reason in §4, and no alternative is left open anywhere in this document.

---

### R31 — IMPLEMENT: NEW §1.0.9b, `api/_lib/editor.ts` — the file, complete

**Why this block exists, stated plainly:** R2(b), R7, R11 and R12(b) all declare exports from `api/_lib/editor.ts` and **no block wrote the file.** That is the exact failure this project has been burned by — the onboarding pass's R11/R14/R19/R20 each said "the complete file" for something that did not exist, and every one had to be authored from scratch downstream. P2's structural finding (1) caught it and authored **`itemLabel` only**, because the no-raw-identifier guarantee had no other home. **Everything else was owed by this pass and is written below.** `itemLabel` is NOT duplicated here — P2-R39 appends it to this same file and its signature is consumed unchanged.

**Numbered `1.0.9b` deliberately.** Phase 1.0 currently runs `1.0.1`–`1.0.9` (`auth-tokens.ts`), `1.0.10` (Verification), `1.0.11` (Rollback). Inserting a plain `1.0.10` would renumber two sections and break every existing `§1.0.10` cross-reference (the generated library's "the §1.0.10 node verify" comment among them). The guide already carries a `#### 1.2.3b \`list\`` for exactly this reason, so `1.0.9b` matches an existing precedent in the same document and renumbers nothing.

**(a) The section.** Anchor (line 2237, unique): `#### 1.0.10 Verification (run all; every command is self-contained — landmine-25 clean: no \`.env.reference\` reads/writes, no cross-tool-call values, no bare placeholders)`

Insert IMMEDIATELY BEFORE that heading:

````markdown
#### 1.0.9b `api/_lib/editor.ts` — NEW (the contract-editing spine's constants and pure helpers)

ONE home for every number and every shared predicate the editor lease, the change set and the review walk depend on. Imported by `api/jobs.ts` (§1.2.2) and `api/_lib/notify.ts`, and by nothing else.

Three properties of this module are load-bearing and a reviewer should check them first:

- **It is RUNTIME-IMPORT-FREE.** §1.0.10's step-4 spot-check loads it directly through `node --experimental-strip-types`, which never remaps a `'./x.js'` specifier onto an on-disk `x.ts` — the same constraint §1.0.8's generated library obeys. A type-only import would be erased and would be safe; a runtime import would not, so there is none.
- **Nothing here duplicates SQL.** `truth_snapshot`, `comparable`, `section_place` and `apply_target` are Postgres functions (§1.2.0) with **no TypeScript twin** — the snapshot must be read under the jobs-row lock only the transaction holds. What TS needs is the *key set* each kind compares on, which describes the shape rather than re-reading the truth.
- **Every constant here has more than one consumer.** That is why they are here instead of at their point of use: `EDITOR_LEASE_MINUTES` is read by seven staging calls plus `keep-editor`; `NOTE_MAX` guards three different note-shaped fields; `leaseIsLive` answers the same question on a page and on a list row.

```ts
// ————————————————————————————————————————————————————————————————————————————
// THE contract-editing spine's constants and pure helpers (design pass v8.4.3).
// Imported by api/jobs.ts and api/_lib/notify.ts; nothing else consumes it.
//
// RUNTIME-IMPORT-FREE ON PURPOSE: §1.0.10 step 4 loads this module through
// `node --experimental-strip-types`, which never remaps './x.js' onto an on-disk
// x.ts (the same constraint §1.0.8's generated library obeys). `import type`
// would be erased and would be safe; a runtime import would not, so there is
// none — and there is no need for one, since every export below is a constant
// or a pure function over plain shapes.
//
// NOTHING HERE DUPLICATES SQL. truth_snapshot / comparable / section_place /
// apply_target are Postgres functions (§1.2.0) and have NO TypeScript twin: the
// snapshot must be read under the jobs-row lock that only the transaction holds,
// and a second reader in TS would be the known-wrong-twin pattern the plan bans.
// What TS needs is the KEY SET each kind negotiates on — a description of the
// shape, not a second reader of the truth.
// ————————————————————————————————————————————————————————————————————————————

// ---- The editor lease ------------------------------------------------------
// 15 minutes, refreshed by every staged write (inside stage_change_tx) and by
// the 4-minute keep-editor heartbeat. THE PAIR IS LOAD-BEARING AS A PAIR, and
// a third number outside this file is part of the same constraint:
//   · 4 × 3 = 12 < 15  — the heartbeat clears the lease with room for two
//     consecutive dropped requests, and a backgrounded tab's throttled timer
//     (Chrome floors at ~1/min) still fires well inside the window.
//   · the frontend inactivity auto-logout (30 min, §1.5.5) must stay LONGER
//     than the lease, so the lease always dies first and the two timers can
//     never disagree about whether a session is alive.
// Change any one of the three and re-check all three.
export const EDITOR_LEASE_MINUTES = 15;
export const EDITOR_HEARTBEAT_MINUTES = 4;

// REMIND is a deliberate human nudge about an obligation that already exists.
// 24h is the professional cadence for a solo operator chasing a client — the
// longest interval that still lets you nudge daily, and the shortest that
// cannot be experienced as pestering.
export const REMIND_THROTTLE_HOURS = 24;

// ---- Text bounds -----------------------------------------------------------
// "a 3 or 4 word, max, name" and "space for about two short sentences, but with
// the corner grab to make the text box larger" (uxui_CONTRACT_EDITING.md § The
// UI Surfaces). Generous enough that nobody fights the field, tight enough that
// a name stays a name.
export const CHANGE_SET_NAME_MAX = 60;
export const CHANGE_SET_DESC_MAX = 600;

// ONE bound for every note-shaped field: the author's OPTIONAL per-change
// post-it, the reviewer's REQUIRED per-verdict note, and the REQUIRED closing
// message. Deliberately not three constants, and deliberately NOT named after
// any one of its three users — naming a shared bound after one caller is how
// twins start, and a builder who found `VERDICT_NOTE_MAX` guarding an author's
// post-it would reasonably add a second constant beside it.
export const NOTE_MAX = 2000;

// ---- Change-item targets ---------------------------------------------------
export const TARGET_KINDS = ['field', 'section', 'money', 'title', 'payment'] as const;
export type TargetKind = (typeof TARGET_KINDS)[number];

// The NEGOTIATED keys per kind — the TypeScript mirror of the SQL `comparable`
// (§1.2.0), which strips the SERVER-MANAGED ones from a snapshot before any
// equality test. Consumed by `record-verdict` (a reviewer's `proposed` object
// may carry only keys that belong to that kind) and realized by packet/data.js.
//
// WHAT IS ABSENT IS THE WHOLE POINT:
//   section — NO `position`. Order is expressed as `after_key` (the key of the
//     preceding sibling; null = first in the tier), so section_place's
//     order-preserving re-space never looks like a content change AND a real
//     reorder never looks like nothing. after_key is resolved to an integer
//     position by apply_target, at APPLY, against final truth.
//   payment — NO `position` (server-assigned creation-order append, never
//     user-reordered) and NO `status` (a Slice-3 lifecycle move, not a
//     negotiated value).
//   field   — `value` only. A field IS its value.
export const COMPARABLE_KEYS: Readonly<Record<TargetKind, readonly string[]>> = {
  field:   ['value'],
  section: ['title', 'body', 'parent_key', 'after_key'],
  money:   ['total_cents', 'discount_cents'],
  title:   ['title'],
  payment: ['amount_cents', 'kind', 'milestone', 'trigger_type', 'due_date']
};

// An unknown kind returns an EMPTY set, which fails CLOSED: record-verdict
// builds its allow-list from this, so an unrecognised target rejects every
// proposed key rather than accepting all of them.
export function comparableKeys(kind: string): readonly string[] {
  return COMPARABLE_KEYS[kind as TargetKind] ?? [];
}

// ---- Lease time math -------------------------------------------------------
// THE ONE PLACE THE APP CLOCK TOUCHES A LEASE. Every other lease WRITE is SQL
// (`now() + make_interval(mins => …)`) and every lease COMPARISON is the DB's
// (`edit_lock_expires_at > now()` / `<= now()`), so the two clocks meet in
// exactly one spot: keep-editor's refresh, which cannot express `now() +
// interval` through PostgREST without an RPC. NTP-level skew therefore makes a
// REFRESHED lease a few milliseconds longer or shorter than 15 minutes and does
// nothing else — it can never grant, deny, or transfer a lease, because those
// decisions are all made by the DB clock. Do NOT "fix" this into an RPC: the
// asymmetry is understood, bounded, and cheaper than a round trip every four
// minutes per open editor.
export function leaseExpiresAt(minutes: number = EDITOR_LEASE_MINUTES): string {
  return new Date(Date.now() + minutes * 60_000).toISOString();
}

// Is this job row's lease live RIGHT NOW? Two callers that MUST agree, because
// one renders "Sean is making changes" on a page (jobs.get's `editor` block) and
// the other renders it on a list row (`editor_held_by`). An expired-but-
// unreleased lease reads as FREE — that IS the design: nothing has to run for a
// dead session to free the contract.
export function leaseIsLive(job: {
  edit_lock_by?: string | null;
  edit_lock_expires_at?: string | null;
}): boolean {
  return !!job?.edit_lock_by && !!job.edit_lock_expires_at
    && Date.parse(job.edit_lock_expires_at) > Date.now();
}

// ---- REMIND throttle math --------------------------------------------------
// Both halves of the throttle derive from ONE constant in ONE place: the cutoff
// the conditional UPDATE filters on, and the retry-after the 409 reports. Two
// inline copies of this arithmetic is exactly where an off-by-one lands, and the
// two halves disagreeing would produce a 409 telling the user to come back at a
// moment the filter still rejects — a bug nobody would report because it looks
// like the button "just not working sometimes".
export function remindCutoffIso(now: number = Date.now()): string {
  return new Date(now - REMIND_THROTTLE_HOURS * 3_600_000).toISOString();
}

export function remindRetryAfterSeconds(
  remindedAt: string | null,
  now: number = Date.now()
): number {
  if (!remindedAt) return 0;              // never reminded — nothing to wait for
  const next = Date.parse(remindedAt) + REMIND_THROTTLE_HOURS * 3_600_000;
  return Math.max(1, Math.ceil((next - now) / 1000));
}
```

**`itemLabel` is appended to this same file by the notification amendment's P2-R39** — it is authored there because the "a raw key can never print" guarantee (GOALS #3) is that pass's invariant to hold. Its signature is `itemLabel(item, entry?)` and this pass consumes it unchanged at two call sites (§1.2.10's `openEditor` stale-drop decoration and `getChangeSet`'s per-item label). **Do not author a second copy here.**
````

**(b) The files-touched row.** Anchor (line 219, the whole row, unique): `| \`api/_lib/auth-tokens.ts\` | NEW | \`feat(slice1): auth-tokens.ts — setup/reset token mint + sha256 hash + surname matching + TTL constants [phase 1.0]\` |`

Insert IMMEDIATELY AFTER that row:

```markdown
| `api/_lib/editor.ts` | NEW | `feat(slice1): editor.ts — the contract-editing spine's constants (lease/heartbeat/throttle, text bounds) + comparableKeys + lease and throttle math [phase 1.0]` |
```

**(c) The phase intro.** Anchor (line 193, unique substring — chosen so P2-R7(a)'s anchor later in the SAME sentence survives byte-for-byte): `the two computed money blocks, the Resend transport,`

Replace with:

```markdown
the two computed money blocks, the editor-lease and change-set constants, the Resend transport,
```

**(d) Verification.** Anchor (line 2349, unique — the closing fence of the `auth-tokens` spot-check block, identified by the line before it): insert a new spot-check immediately AFTER the `auth-tokens.ts` block ends (the `console.log('auth-tokens OK');` / `"` / ` ``` ` sequence) and BEFORE `**5 — Credential-free templates**`:

````markdown
```bash
node --experimental-strip-types --input-type=module -e "
const m = await import('./api/_lib/editor.ts');
if (m.EDITOR_LEASE_MINUTES !== 15 || m.EDITOR_HEARTBEAT_MINUTES !== 4 || m.REMIND_THROTTLE_HOURS !== 24) { console.error('editor constant drift'); process.exit(1); }
if (!(m.EDITOR_HEARTBEAT_MINUTES * 3 < m.EDITOR_LEASE_MINUTES)) { console.error('the heartbeat must clear the lease with room for two dropped requests'); process.exit(1); }
if (m.NOTE_MAX !== 2000 || m.CHANGE_SET_NAME_MAX !== 60 || m.CHANGE_SET_DESC_MAX !== 600) { console.error('text bound drift'); process.exit(1); }
if (JSON.stringify(m.TARGET_KINDS) !== JSON.stringify(['field','section','money','title','payment'])) { console.error('TARGET_KINDS drift'); process.exit(1); }
if (m.comparableKeys('section').includes('position')) { console.error('section must NOT compare on position — a silent re-space would read as a content change'); process.exit(1); }
if (!m.comparableKeys('section').includes('after_key')) { console.error('section MUST compare on after_key — a real reorder would otherwise read as nothing'); process.exit(1); }
if (m.comparableKeys('payment').includes('position') || m.comparableKeys('payment').includes('status')) { console.error('payment must not compare on a server-managed key'); process.exit(1); }
if (m.comparableKeys('no_such_kind').length !== 0) { console.error('an unknown kind must fail CLOSED (empty allow-set)'); process.exit(1); }
if (m.leaseIsLive({ edit_lock_by: 'admin', edit_lock_expires_at: new Date(Date.now() - 1000).toISOString() }) !== false) { console.error('an expired lease MUST read free — nothing runs to release it'); process.exit(1); }
if (m.leaseIsLive({ edit_lock_by: null, edit_lock_expires_at: null }) !== false) { console.error('no lease must read free'); process.exit(1); }
if (m.leaseIsLive({ edit_lock_by: 'client', edit_lock_expires_at: new Date(Date.now() + 60000).toISOString() }) !== true) { console.error('a live lease must read held'); process.exit(1); }
const t0 = Date.parse('2026-07-29T12:00:00.000Z');
if (m.remindCutoffIso(t0) !== '2026-07-28T12:00:00.000Z') { console.error('throttle cutoff drift'); process.exit(1); }
if (m.remindRetryAfterSeconds('2026-07-29T06:00:00.000Z', t0) !== 64800) { console.error('retry_after math drift — the 409 and the filter would disagree'); process.exit(1); }
if (m.remindRetryAfterSeconds(null, t0) !== 0) { console.error('never-reminded must not wait'); process.exit(1); }
if (m.itemLabel({ target_kind: 'field', target_key: 'late_fee' }, { label: 'Late fee, per repeat window' }) !== 'Late fee, per repeat window') { console.error('field label drift'); process.exit(1); }
if (m.itemLabel({ target_kind: 'money' }) !== 'Project pricing') { process.exit(1); }
if (m.itemLabel({ target_kind: 'title' }) !== 'Project name') { process.exit(1); }
if (m.itemLabel({ target_kind: 'section', after: { title: 'Scope of Work' } }) !== 'Scope of Work') { process.exit(1); }
if (m.itemLabel({ target_kind: 'payment', before: { kind: 'deposit' } }) !== 'Booking payment') { process.exit(1); }
if (/[a-z]+_[a-z]+/.test(m.itemLabel({ target_kind: 'field', target_key: 'late_fee' }, null))) { console.error('a raw key reached a label — GOALS #3'); process.exit(1); }
console.log('editor OK');
"
```

The last six asserts exercise **`itemLabel`, which the notification amendment's P2-R39 appends to this same module** — they go red until that block is applied, and that is deliberate: a half-written `editor.ts` should fail the phase's own verification rather than reach Phase 1.2.
````

**(e) The commit count — a COORDINATION NOTE, deliberately not an edit.** P2-R7(c) rewrites the sentence `` `git log --oneline dev` shows the 19 per-file commits from the table; `` to say **22** (19 − `change-review.ts` + four negotiation templates). This block adds a twenty-third file. **P2-R7(c)'s number must therefore read 23, not 22.** It is left as a note rather than a competing edit because two blocks rewriting one sentence is how a count ends up wrong in both — the orchestrator reconciles it once, in P2-R7(c), exactly as it reconciles the event-type totals.

---

### R31-CORRECTIONS — six string-level fixes this block forces in EARLIER P1 blocks

Authoring the file surfaced defects in the blocks that declared it. All six are in **this pass's own replacement text**, none is quoted by P2 or P3, and all are corrected in place above — they are itemised here so the orchestrator can audit that the module and its declarations now agree.

1. **R7 and R2(b) named SQL functions as TypeScript exports.** Both listed `truthSnapshot(kind, key, sources)` and `comparable(kind, snap)` among `editor.ts`'s exports. Those are Postgres functions (§1.2.0) and must have **no TS twin** — the snapshot is read under a lock only the transaction holds. **R11 was right and R7/R2(b) were wrong**; both now name `comparableKeys` and the lease/throttle helpers. *(P2 read R11 as authoritative when it listed the owed exports, which is why its list is correct.)*
2. **`VERDICT_NOTE_MAX` and a local `const NOTE_MAX = 2000` were the same number under two names** — the twin pattern, three lines apart. Resolved to **one exported `NOTE_MAX`**; R15's local const becomes an import and R17's two `VERDICT_NOTE_MAX` references follow. **This diverges from P2's owed-export list in one word** — P2 named `VERDICT_NOTE_MAX` in *prose*, never in code it authored, so no P2 block breaks; flagged here rather than changed silently.
3. **`catalogEntry` was used twice in §1.2.10 and never imported.** R12 adds it to the `contract-fields.js` import line.
4. **The lease-live predicate was written inline twice** (R13's `get`, R14's `listRow`) — now `leaseIsLive(...)` from one home, because the two must agree.
5. **REMIND's throttle math was computed twice** (the `.or()` cutoff and the `retry_after_seconds`) — now `remindCutoffIso()` / `remindRetryAfterSeconds()`, so the filter and the 409 cannot disagree.
6. **`keep-editor`'s expiry was inline app-clock arithmetic** — now `leaseExpiresAt()`, whose comment is the only place the app-clock-versus-DB-clock asymmetry is explained, so nobody "fixes" it into an RPC.

