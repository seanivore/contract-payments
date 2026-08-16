# v8.4.3 — Functionality Design Pass, AMENDMENT: the editor FLOOR — two modes, one mutex, and the author's right to go back

**Date**: 2026-07-30 · **Status**: DESIGN PASS — feeds the v8.4.3 fold. **This is P4, and it AMENDS P1** (`v8_4_3_DESIGN_PASS_CONTRACT_EDITING.md`). It touches P2 (`v8_4_3_DESIGN_PASS_NOTIFICATIONS_AMENDMENT.md`) at four named seams and P3 (`v8_4_3_DESIGN_PASS_VALUE_LAYER.md`) at two. Everything in P1 that this pass makes false is **deleted, not annotated**, and §3 carries every deletion as a paste-ready block. Nothing here is code — every change lands through §3.

**Source of truth for this pass**: Sean's correction of 2026-07-30, quoted in full at the head of §1, plus `assets/docs/archive/v8_4/uxui_CONTRACT_EDITING.md`, `assets/docs/CONTRACT_PAYMENTS.md` § Functionality & Experience Specification, and `assets/docs/GOALS.md`. Where Sean states a REQUIREMENT it is law; where he proposes a MECHANISM it is a strong default this pass may replace only by naming the requirement it serves and arguing the replacement serves it better. There are **two** such replacements, both in §1, both listed again in the exit check.

**What this pass resolves.** P1's **N7** made two calls and flagged both as reversible. Sean has now corrected one of them and supplied the mechanism that must take its place. N7(a) — *the author of a submitted set cannot re-take the editor* — is **reversed**: the author may go back. But N7(a) was doing a second job nobody had named: it was the **only** thing stopping the author from rewriting truth while the reviewer was mid-walk, because in P1 *"`open-editor` … is the ONLY action that acquires"* and **opening a review takes no lock at all**. Deleting N7(a) without replacing that protection would let the diffs a reviewer is reading become false statements about a legal instrument. Sean reached the same place independently and named the fix in one clause: *"the editor would be locked, for this same reason."* So this pass builds **the FLOOR**: one mutex on the job, held in exactly one of two modes — `editing` or `reviewing` — where either mode excludes the other party entirely.

**What this pass decides.** That `jobs` carries a fourth lease column, `edit_lock_mode`, and that `acquire_editor_tx` gains a `p_mode` argument and serves both doors, so two simultaneous acquisitions in different modes still cannot both win. That the **anti-queue rule** — at most one package per job in `{open, submitted}` — is the invariant N7(a) was really protecting, and that it survives untouched. That a package under revision **stays `submitted`** rather than reopening, so the reviewer's obligation never lapses and the email P2 already sent is never made a lie. That `change_items` gains **`applied_at` / `applied_state`**, which makes "what truth does this item expect to find" an exact per-item fact instead of a per-set assumption. That two actions are added — **`open-review`** (the reviewing door) and **`release-editor`** (the symmetric, mode-agnostic "I'm done here") — bringing the dispatcher to twenty-five. And that **N7(b) SURVIVES**: the reviewer still may not reach the editor except through the review, for reasons argued from Sean's own sentence in **F6**, against the working assumption this pass was commissioned with.

**What stands unchanged.** Every locked decision. P1's N1 (the lease's duration, refresh cadence, self-expiry, no role priority, no force-unlock), N2, N3, N4, N5's change-set object and its two partial unique indexes, N6's *FINALIZE is the only write to truth*, N9's review walk and its verdicts, N10, N11, N12, N13, N14. P2's twelve template kinds, its inline-send posture and its deleted digest. P3 in full. The 29-field catalog, the 24-row library, `section_place`, the agree predicate's shape, the error envelope, integer cents, 404 existence-hiding.

---

## AWAITING SEAN — **EMPTY**

Nothing on this list. Every fork was settled from the corpus, and every remaining call was reversible and goal-consistent, so it was **made and flagged** per `~/.agents/AGENTS.md § VI`. The flagged-reversible list is below so a reader sees exactly what was decided rather than asked, and how to reverse each in one line.

| # | Decision | Reverse by |
|---|---|---|
| 1 | The floor is ONE column pair with TWO modes, not two locks (F1) | it is the whole of F1; two locks is a new design, not a flag |
| 2 | A package under revision stays **`submitted`**, never reopens (F3) | flip it to `open` in `acquire_editor_tx` — then read F3's four consequences first |
| 3 | `open-review` is a SEPARATE action rather than `get-change-set` taking the floor (F8) | fold it into `getChangeSet` behind a `take_floor: true` flag; the RPC is unchanged |
| 4 | `release-editor` exists and is mode-agnostic (F9) | delete the action; the floor then always costs a full 15 minutes |
| 5 | The reviewer sees only **applied** items; un-applied revisions are invisible to them (F10) | drop the `applied_at is not null` filter in `getChangeSet`/`openReview` — read F10 first |
| 6 | `close-review` silently discards the author's un-applied revisions rather than naming them (F10) | add `change_sets.revisions_dropped jsonb` + one `jobs.get` key + one prompt |
| 7 | `describe-change-set` may revise a **submitted** package's name/description while its author holds the editing floor (F3) | re-add `and state = 'open'` to the update branch of `describe_change_set_tx` |
| 8 | A re-FINALIZE that would leave the package saying nothing is `422 empty_change_set`, not a withdrawal (F5) | withdrawal is §4's named refusal with its reopen trigger — it is a new design, not a flag |
| 9 | `editor_busy` gains a `mode` detail key rather than a second error code (F1) | split it into `editor_busy` / `review_in_progress`; costs one SQLSTATE and one canonical row |
| 10 | REMIND stays callable while the reviewer holds the reviewing floor; hiding it is client-side (F9) | add a server refusal in `remind`; N12's posture argues against |

---

## ⚠ FOUR STRUCTURAL FINDINGS THE ORCHESTRATOR MUST SEE BEFORE APPLYING ANYTHING

**(1) This pass was commissioned on the working assumption that N7(b) is wrong. It is not, and this pass keeps it.** The commissioning brief read Sean's correction as retiring both halves of N7. Read clause by clause (F6), the correction retires only N7(a); Sean's sentence about the reviewer — *"which allows them to also make changes either to the specific things the first party made changes to, **or at the end** ask them if they want to start the contract editor in full to make changes anywhere"* — describes exactly the two doors N7(b) already sanctions, and *"at the end"* is the gate itself. **P1's flagged-reversible row 3 therefore STANDS and is NOT on the VOID list.** F6 argues it in full, including the symmetry objection and why it fails. If a later reader wants it reversed anyway, the reversal is still one line and it is still row 3.

**(2) P1 declares `api/_lib/editor.ts` exports and P2 authored one of them; this pass adds one more and does not re-author the file.** P4 adds only `EDITOR_MODES` and `EditorMode` to §1.0.9b (P4-R17 · P4-R32 · P4-R54c). Everything else in that module is P1's (R31) and P2's (`itemLabel`, P2-R39), unchanged.

**(3) Two counting defects already in P1, both found while re-reading rather than introduced here.** They are corrected inside this pass's blocks and named here so the orchestrator can audit them rather than rediscover them:
- **The action count.** P1's R2(a) says *"21 actions"* and R12(a) says *"21 actions"*, but R12(e)'s switch carries **22 `case` labels** and `get` is routed before the switch, for **23**. (Verified against the live dispatcher at `v8_4_1_IMPLEMENT.md:4676–4702`, where 13 cases + `get` = the guide's stated 14.) With this pass's two additions the true number is **25**. P1's own reconciliation note — *"the list names 23 identifiers because `get` and `get-change-set` are both reads and `open-editor`/`keep-editor` are one lease pair"* — is arithmetic about nothing and is deleted by P4-R14.
- **The internal-helper count.** P1's R5 says *"Two INTERNAL helpers"*, R10(a) says *"three INTERNAL helpers"*, and R10(f)'s lockdown revokes **four** (`section_place`, `truth_snapshot`, `comparable`, `apply_target`). Four is right. Corrected in P4-R16 and P4-R55.

**(4) A promise in P1's R0 that P1's own SQL does not keep.** R0's fold-5 harvest says a rejected section delete must, *"if the recorded parent has since been deleted, restore at top level with `reparented_to_top: true` rather than failing, because a dead end there would strand the snapshot permanently."* In R10(d)'s `apply_target`, the `section` + `create` branch **raises `P0422` on a missing parent** and `v_reparented` is declared, tested, and never assigned. The comment and the code are a known-wrong pair sitting three lines apart. **P4-R27 fixes the code to match the promise** — it is not this pass's subject, but leaving it would put a superseded claim beside its replacement, which the project forbids, and this pass's revision path (F5) can reach the same branch.

---

## VOID LIST — every P1 and P2 decision and block this pass supersedes

Each row names what dies and why in one line. Anything not on this list survives unchanged.

| Superseded | Disposition | Why |
|---|---|---|
| **P1 N7(a)** — *"While a set is `submitted`, its AUTHOR cannot take the editor"* | **REVERSED** (F2) | Sean: *"it does let them choose to re-lock the contract editor to edit their changes."* The invariant it was defending is the anti-queue rule, which survives without it; the correctness it was defending is now the floor's job. |
| **P1 flagged-reversible row 2** (the author lockout, "the single most product-shaped call here") | **DELETED** (P4-R1) | Its decision is reversed, so a table row offering to reverse it is a known-wrong fact. |
| **`409 awaiting_their_review`** — the canonical row, its detail `{change_set_id, submitted_at, reminded_at}`, and every producer | **RETIRED** (P4-R7 · P4-R12 · P4-R15 · P4-R38) | Its one producer was N7(a). No action can raise it. |
| **SQLSTATE `P409W`** and its `mapDbError` row | **RETIRED** (P4-R18 · P4-R33) | Same. The custom set goes sixteen → **fifteen**. |
| **P1 N5's three-state table** (IDLE / EDITING / REVIEW-PENDING) | **REPLACED** by the floor × package pair (F3 · P4-R3) | The taxonomy conflated two orthogonal facts — who holds the floor, and whether a package is outstanding — and the conflation is exactly what made N7(a) look necessary. |
| **P1 R1's bullet** *"A job is in exactly one of three editing states"* | **REWRITTEN** (P4-R13) | Same taxonomy, in the guide's settled-decisions block. |
| **P1 N7's title, both sub-clauses' framing, and its closing "Together these give the three-state machine of N5 its teeth"** | **REWRITTEN** (P4-R4) | N7 is now one clause (b) plus the floor; the "teeth" sentence describes a machine that no longer exists. |
| **P1 N8's stated reason** — *"leaving it submitted would trip N7(a) and lock the admin out of his own draft forever"* | **REPLACED** with a new reason (F11 · P4-R5) | The conclusion (auto-close at `draft`) is right and survives; its justification became false the moment N7(a) died, and a right rule with a dead reason is the first thing a later reader deletes. |
| **P1 N6's ⟲(3) sentence** *"The reservation is delivered by the acquisition predicate instead (N7)"* | **REWRITTEN** (P4-R6) | FINALIZE still releases the floor; what it reserves for the reviewer is now `review_first` alone, not a pair of clauses. |
| **P1 §2.2's two `submitted`-set rows, §2.4's finalize table, §2.6's author banner, §2.8's failure list** | **REWRITTEN** (P4-R7 · P4-R9 · P4-R10 · P4-R12) | Each names `awaiting_their_review` or asserts the author cannot edit. |
| **P1's `acquire_editor_tx` — its header comment, its guard order, its `P409W` raise, its single-mode UPDATE, and its "the caller's `open` set" working-set read** | **REPLACED WHOLESALE** (P4-R20) | Four changes at once; a patched version would be unreadable. |
| **P1's `finalize_change_set_tx` PASS 1 / PASS 2** | **REPLACED WHOLESALE** (P4-R25) | The staleness reference, the no-op rule, the mode selection and the re-submit path all change together (F4 · F5). |
| **P1's no-op rule** *"any `set` item whose `after` equals current truth is deleted from the set"* | **REPLACED** by `after == before` (F4) | The old test is only equivalent to the right one for a never-applied item, and after F2 a set can hold both kinds. |
| **P1 §4's out-of-scope entry "Withdrawing a submitted package"** | **REWRITTEN, NARROWED** (P4-R54a) | Its premise — *"the author who spots their own typo one second after FINALIZE must wait for the reviewer"* — is now false. Revision is in scope; reversal-to-nothing stays out, with its reopen trigger restated. |
| **P1 §4's entry "Reordering `change_items` after the fact, or editing a submitted package's name/description"** | **NARROWED** (P4-R54a) | Revising the name/description while holding the editing floor is now sanctioned (flagged-reversible 7). Reordering stays refused. |
| **P1 R2(a)'s "21 actions" + its reconciliation note; R12(a)'s "21 actions"** | **CORRECTED to 25** (P4-R14 · P4-R34) | Structural finding (3). |
| **P1 R5's "Two INTERNAL helpers"** | **CORRECTED to four** (P4-R16) | Structural finding (3). |
| **P1 R23(b)'s "the set is now sixteen"** | **CORRECTED to fifteen** (P4-R47) | `P409W` retires. |
| **P1 R19's V-E0 expectation `# EXPECT: 3 · 0 · 2 · 2`** and V-E1 / V-E4 / V-E9 probe bodies | **REWRITTEN** (P4-R45) | Four lease columns now; V-E4 asserts a lockout that no longer exists. |
| **P2-R5** (the skeleton migration clause, seventeen → fifteen) | **VOID — superseded** (P4-R55) | It rewrites the same sentence this pass must change to sixteen and to name a fourth lease column. P2's own reasoning is carried verbatim inside the superseding block. |
| **P2-R17(c)** (the §1.2.0 prose, seventeen → fifteen) | **VOID — superseded** (P4-R56) | Same sentence, same reason. **P2-R17's parts (a), (b), (d) and (e) are UNTOUCHED and still apply.** |
| **P2-R40(e)'s five-signal list** on the console surface | **AMENDED to six** (P4-R60c) | `editor_mode` joins the `jobs.list` row. |

**Not voided, explicitly** — so nobody assumes symmetry where there is none: **P1's N7(b), its `409 review_first`, its SQLSTATE `P409V`, and P1's flagged-reversible row 3 all STAND.** See structural finding (1) and F6.

---

## §1 The design

**Sean's correction, verbatim and complete.** Every decision below is read out of one of its eight clauses, and each decision names which.

> "I'm pretty sure that the rule was that, after any changes were submitted, the other party had to review them, which allows them to also make changes either to the specific things the first party made changes to, or at the end ask them if they want to start the contract editor in full to make changes anywhere. The initial party who submitted the changes cannot queue more changes until the other person reviews them, but it does let them choose to re-lock the contract editor to edit their changes — when this happens they should, hopefully obviously, be able to edit other sections of the contract too since that might be part of the reason they'd be going back. We're merely trying to avoid a queue because those queued batches of changes coming from either party would likely be based on things not resolved yet. If the original editor wants to make changes but the party who is reviewing the changes is already looking at them, the editor would be locked, for this same reason. Just to be clear, I'm using the term party because either side can initiate and have to approve changes. Both parties are equal in this way."

Clause map, so no clause is silently unused: **c1** *"the other party had to review them"* → F6, and `must_review_first` on `agree` (unchanged). **c2** *"either to the specific things … or at the end … the contract editor in full"* → F6 (the two sanctioned doors, both already built as `propose` and `next:'edit'`). **c3** *"cannot queue more changes until the other person reviews them"* → F3 (the anti-queue rule). **c4** *"it does let them choose to re-lock the contract editor to edit their changes"* → F2. **c5** *"be able to edit other sections of the contract too"* → F2, F4. **c6** *"we're merely trying to avoid a queue … based on things not resolved yet"* → F3, F6. **c7** *"if the original editor wants to make changes but the party who is reviewing … is already looking at them, the editor would be locked"* → F1, F8. **c8** *"either side can initiate and have to approve … Both parties are equal in this way"* → F13.

### F1 — The FLOOR: one mutex on the job, held in exactly one of two modes

**`jobs` gains a fourth lease column, `edit_lock_mode` (`editing | reviewing`), paired to `edit_lock_by` by a table CHECK.** Together the four columns are **the floor**: at most one party stands on it, in exactly one mode, for at most fifteen minutes, and **either mode excludes the other party entirely**.

*Read from c7.* Sean's sentence is a two-way exclusion stated in one direction: the editor is locked *against the author* while the reviewer is reading. The reverse — the reviewer is locked out while the author is revising — is the same fact and he says so with *"for this same reason."* One mutex expresses both. Two locks would express neither, because two locks can both be taken.

**Why a mode column rather than a second lock, stated as the mechanical argument rather than a preference.** The correctness property is *mutual exclusion between an editing session and a reviewing session on the same job*. A second lock (`review_lock_by`) gives you two independent acquisitions that a builder must remember to check against each other, in two places, forever — and P1's whole reason for one conditional UPDATE (*"never check-then-act"*) evaporates the moment the answer depends on two rows. With one column pair, **the existing acquisition predicate is unchanged and already correct for both doors**:

```sql
update jobs set edit_lock_by = p_actor,
                edit_lock_mode = p_mode,
                edit_lock_acquired_at = now(),
                edit_lock_expires_at  = now() + make_interval(mins => p_lease_minutes)
 where id = p_job_id
   and (edit_lock_by is null or edit_lock_by = p_actor or edit_lock_expires_at <= now())
```

Zero rows updated = the other party is standing on the floor. One statement, one round trip, no window — and **two simultaneous acquisitions in *different* modes cannot both win, which is precisely the case two locks would get wrong.**

**Everything P1's N1 says about the lease is unchanged and now says it about the floor**: fifteen minutes; refreshed by every staged write and by the four-minute heartbeat; **expires on its own**, so no client signal is ever depended on; first-come; **no role priority and no force-unlock, for anyone**; and the fifteen-minute ceiling IS the recovery path. `keep-editor` is mode-agnostic — it refreshes whatever the caller holds and still can never acquire. The same party may re-acquire in a different mode (the predicate's `edit_lock_by = p_actor` branch), which is how `close-review { next: 'edit' }` hands itself the editing floor inside one transaction.

**The 409 NAMES the mode, and it is one additive detail key rather than a second error code.** `409 editor_busy { held_by, mode, expires_at }`. The UI reads `mode` and picks the sentence:

- `mode: 'editing'` → *"Sean is making changes right now — the editor frees at 3:42 PM if he stops."*
- `mode: 'reviewing'` → *"Sean is reviewing your changes right now — the editor frees at 3:42 PM if he stops."*

A second code (`review_in_progress`) would buy nothing a consumer cannot get from `mode`, and would cost one SQLSTATE, one canonical row, one `mapDbError` line and one more thing every client must switch on. Flagged-reversible 9.

**What the locked-out party can still do is unchanged**: read the whole contract at current truth, read every closed package and its verdicts, and `agree` — subject only to `must_review_first`. Nothing about the floor blocks assent to what is on the screen.

*(Goals 2 — the coordination mechanism is legible and cannot lose work; 4 — the admin is not privileged into a worse product; 1 — one column and one enum is the entire price; 5 — a reviewer never reads a diff that is being rewritten under them.)*

### F2 — ⟲ MECHANISM REPLACED (1): N7(a) is reversed. The author of a submitted package MAY take the editing floor

*Read from c4 and c5.* **P1's N7(a) is deleted.** `acquire_editor_tx` raises no `P409W`; `409 awaiting_their_review` has no producer and retires; the author's `open-editor` succeeds whenever the floor is free.

*Requirement N7(a) served, in P1's own words:* two things at once, and separating them is the whole of this pass. **(i)** *"a stack of unreviewed packages cannot form"* — the anti-queue rule. **(ii)** *"if the author mutates truth while the reviewer is mid-walk, the diffs the reviewer is reading become lies about a legal instrument"* — a correctness argument P1 raised itself, and the reason it called this *"the single most product-shaped call here."*

*Why the replacement serves both better:* **(i) is served by the partial unique indexes, which were always the real enforcement.** `unique (job_id) where state = 'submitted'` makes a second outstanding package impossible whatever the author does with the editor; N7(a) was a second, softer guard in front of a database fact. **(ii) is served by the floor (F1), exactly and only where it is actually needed** — while the reviewer is *reading*. N7(a) enforced (ii) by locking the author out for the entire submitted window, which can be days; the floor enforces it for the minutes the reviewer is actually on the walk. The lockout was a proxy for a lock, and Sean supplied the lock.

**When the author takes the editing floor over their own submitted package, that package IS the working set.** They may:

- **revise any change already in it** — `stage_change_tx` coalesces onto the existing item exactly as it always did, so `before` stays the original pre-package truth and `after` becomes the new value. The reviewer eventually walks *one* item showing the net arc, not two;
- **add changes on targets the package never touched** (c5, *"be able to edit other sections of the contract too"*) — an ordinary new `change_items` row, `seq` = max + 1;
- **revise the package's own name and description** (`describe-change-set` is already an idempotent upsert). If the package now does something else, saying so is the point of having named it. Flagged-reversible 7; it narrows one line of P1's §4.

They may **not** create a second package, and they do not need to: there is exactly one, and it is theirs.

*(Goals 2 — the change history stays legible because the arc is one package with one name; 3 — a client who mistypes a number is not told to wait for the other party to notice; 6.)*

### F3 — The package under revision stays `submitted`. The anti-queue rule is the invariant that survives

*Read from c3 and c6.* Sean's rule is **not** "the author cannot edit." It is *"cannot **queue** more changes,"* and he gives the reason himself: *"those queued batches … would likely be based on things not resolved yet."* So the invariant is:

> **At most ONE package per job exists in `{open, submitted}`, and while one is `submitted` no party may build a second.**

**Decision: `open-editor` by the author of a `submitted` package does NOT reopen it.** The set's `state` stays `submitted` for the whole revision. Four consequences, each of which is why:

1. **The reviewer's obligation never lapses.** `jobs.get`'s `review` block, `list`'s `awaiting_my_review`, and the console's "what needs me today?" all keep pointing at a live package. Under a reopen, an author who revised and wandered off would leave truth carrying changes with **no outstanding review obligation attached to them** — a legal instrument holding unanswered edits that nothing was chasing.
2. **P2's email is never made a lie.** `changes_submitted` said *"N changes to review."* They still are. There is no pulled-back state for the reviewer's CTA to land on, no `404` on an email link, and no thirteenth template. This is the single strongest argument for `submitted`-throughout and it is why this pass chose it over the obvious reopen.
3. **The anti-queue rule stays a one-line database fact.** `unique (job_id) where state='submitted'` plus "the working set is the caller's set in `open` OR `submitted`" is the whole enforcement. Under a reopen, the author's set becomes `open`, the other party could take the floor after an expiry and open *their own* `open` set (P1's index is per-author), finalize it, and strand the first party's applied-but-unsubmitted package behind `unique (job_id) where state='submitted'` — the exact "queued batches based on things not resolved yet" Sean forbade, arrived at by a different road.
4. **N6 is untouched.** FINALIZE remains the only write to truth. A reopen that reverted truth would break it; a reopen that left truth alone would need every consequence above.

**So the wire vocabulary needs no new state, and the surface needs one sentence.** The author's own view says *"You're revising changes you already sent — FINALIZE sends the revision."* The reviewer's view says, while the author holds the floor, *"Dana is revising these changes right now — you'll be able to review at 3:42 PM if they stop"* (from `review` + `editor.mode`, both already in the envelope).

**`discard-changes` remains available ONLY on a package that was never submitted** (`discard_change_set_tx` already requires `state='open'`, so this costs nothing and raises no new error — the affordance is simply absent, and the action 404s as a backstop). *"Discard = no changes to the contract"* is literally true for an unsent draft and would be a lie for a transmitted package. The author's route out of a transmitted package is to revise it, or to let the reviewer reject — see F5 and §4.

### F4 — `applied_at` / `applied_state`: what truth an item expects to find

F2 makes a single change set able to hold **applied** items (already written to truth by a FINALIZE) beside **un-applied** ones (staged since). P1's rules cannot tell them apart, and both of P1's per-item tests break on the mix:

- **Staleness.** P1's rebase drops every item whose `before` no longer matches truth. Every applied item's `before` is by construction *not* current truth — FINALIZE wrote `after` there. A naive reopen would flag the entire package stale and delete it.
- **The net-no-op drop.** P1 drops any `set` item whose `after` equals current truth. For an applied item that is *always* true and would delete the whole package from itself at the next FINALIZE.

**`change_items` gains two nullable columns — `applied_at timestamptz` and `applied_state jsonb` — and one invariant carries both rules:**

> **The truth an item expects to find is `applied_state` when `applied_at is not null`, and `before` otherwise. Staleness is a mismatch with THAT reference, always. `before` is never re-derived: it is the diff origin the reviewer reads, written once, at first touch.**

Both columns are inside `create table change_items`, so **neither touches the "additive nullable columns" count** (which enumerates `alter table` on existing tables) — see §6.

**Two rules restated from that invariant, and they are simpler than what they replace:**

- **Staleness** — `comparable(kind, expected) is distinct from comparable(kind, truth_snapshot(...))`, where `expected` is the reference above. Identical to P1's for a never-applied item; correct for an applied one. Under the floor an applied item cannot go stale at all (only FINALIZE and `close_review_tx` move truth, and the latter closes the set), so the check stays exactly what P1 made it: **a fail-loud guard that should never fire.**
- **The net no-op** — an item is dropped when it **says nothing**, i.e. `comparable(after) is not distinct from comparable(before)`. Not "equals truth". For a never-applied, non-stale item the two tests are the same test (`before == truth`), so nothing is lost; for an applied item only the new one is right. It is also the honest statement of the rule P1 wrote in prose — *"sending a reviewer a change that is not a change is noise"* — and an `add` (`before` null, `after` set) or a `remove` (`before` set, `after` null) can never accidentally satisfy it.

**Two op-transition amendments, and only two** (P1's table is otherwise unchanged and still total):

| existing item | incoming op | P1 | amended |
|---|---|---|---|
| `add`, **applied** | `remove` | the item is DELETED | **`after := null`** — the item stays, and FINALIZE reverses it in truth (F5) |
| `remove`, **applied** | `set` | `set`, `before` unchanged | unchanged in shape; FINALIZE re-creates the row from `after` (F5's mode rule) |

Deleting an applied `add` item would leave the created section standing in truth with nothing in the package pointing at it. The row must survive long enough for FINALIZE to unwind it.

**`unstage-change` (Sean's sticky-menu RESET) becomes total across both kinds**: an **un-applied** item is deleted (P1's behaviour, unchanged); an **applied** item has `after := applied_state`, which undoes the un-sent revision and leaves the sent change standing. That is precisely *"revert changes they made since this part of the Contract editor UI loaded"*, and it means RESET can never silently orphan a truth change. P3's client-side RESET (which re-issues the mount-time payload for pre-mount items rather than unstaging them) keeps working unchanged and is now safe either way.

### F5 — Re-FINALIZE: apply what changed, reverse what says nothing, send once

`finalize-changes` gains one guard change and one pass rewrite. Its identity does not move: **still the only write to truth, still the sole owner of the ninth transition, still one transaction.**

- **Guard.** The working set is the caller's set in `state in ('open','submitted')` — at most one by the two partial indexes — and the caller must hold the floor **in `editing` mode**.
- **PASS 1 — staleness (F4's reference) and net-nothing.** An item that says nothing is dropped if it was never applied, and **marked for REVERSAL if it was**: FINALIZE writes `before` back to truth with the item's ordinary content event, then removes the item from the package. That is how an author takes back one change out of several, and it falls out of ordinary editing — they type the old value.
- **PASS 2 — apply, in `seq` order, only where truth would actually move.** `comparable(after) is distinct from comparable(truth)` → apply and stamp `applied_at`/`applied_state`; otherwise skip with no write and **no event**. This is what stops a re-FINALIZE of a four-item package with one revision from emitting four events. For a never-applied, non-stale item the condition is always true (PASS 1 guaranteed `after != before` and `before == truth`), so nothing changes for a first FINALIZE.
- **The apply MODE is derived from the states, not from `op`** — total, and it is the only formulation that survives revision:

| current truth | target state | mode | event type (by kind) |
|---|---|---|---|
| null | non-null | `create` | `section_added` · `payment_upserted` |
| non-null | null | `delete` | `section_deleted` · `payment_deleted` |
| non-null | non-null | `write` | `field_changed` · `section_changed` · `money_changed` · `title_changed` · `payment_upserted` |
| null | null | — | skip |

  The `both null → skip` row is not a nicety: it is what makes a cascade safe. Reverting an added parent deletes its added children with it; the children's own reversals then find nothing on both sides and skip, instead of raising `P0404`. A reversal by the AUTHOR always emits the **plain** content type — `field_rejected` / `section_rejected` belong to the reviewer's verdict and must not be borrowed.

- **Post-FINALIZE invariant, and it is what F10 rests on:** *every item remaining in the set has `applied_at is not null`.* PASS 1 removed the ones that said nothing; PASS 2 applied or confirmed the rest.
- **`422 empty_change_set` covers the re-send case, with no new code.** Its meaning is unchanged — *"this send would say nothing"* — and only its arithmetic differs: a first FINALIZE fires it on zero items; a re-FINALIZE fires it when nothing was applied and nothing was reversed, **and when the reversals would empty the package entirely.** The second half is the deliberate refusal of a full withdrawal (F3, §4): the transaction rolls back whole, so truth is left exactly as last submitted and the author is told to revise into something that says something, or to let the reviewer reject.
- **`changes_submitted` fires again, carrying `revised: true`.** The package moved, so the reviewer must be told, and the payload says whether it is a first send or a revision so P2's template can lead with it. `submitted_at` re-stamps. `state` is already `submitted`; at `draft` it still becomes `closed` (F11).

*(Goals 2, 5 — a signed contract never renders anything the parties did not jointly assent to, and every reversal is a real, evented content change rather than a silent un-write.)*

### F6 — N7(b) SURVIVES: the reviewer still reaches the editor only through the review

This pass was commissioned on the reading that N7(b) is wrong. **Having checked it against the source, it is not, and reversing it would re-open the queue Sean is closing.** The argument, since disagreeing with the brief requires one.

**Sean's own sentence describes N7(b) rather than contradicting it.** c2: *"which allows them to also make changes either to the specific things the first party made changes to, **or at the end** ask them if they want to start the contract editor in full to make changes anywhere."* Both routes are inside or after the walk, and both already exist: the per-item route is `record-verdict { verdict: 'propose' }`, the full-editor route is `close-review { next: 'edit' }`, which hands the reviewer the editing floor inside the same transaction. **"At the end" is the gate.** There is no third route in the correction, and the correction is otherwise extremely specific about what the author may do.

**The anti-queue reason applies to the reviewer with more force, not less.** c6: *"queued batches … would likely be based on things not resolved yet."* A package composed by someone who has not yet answered the outstanding one is the definition of that. And P1 already named the trap on the mechanical side: without N7(b) the reviewer edits freely for twenty minutes and their FINALIZE hits `unique (job_id) where state='submitted'` — a `23505` after the work, instead of a clear refusal before it.

**The symmetry objection, and why it fails.** c8 says *"Both parties are equal in this way."* Read the whole clause: *"either side can **initiate** and have to approve changes. Both parties are equal in this way."* The equality Sean asserts is that **either party may be the author and either may be the reviewer** — not that author and reviewer have identical powers inside one round. He creates the asymmetry himself in c1: *"the other party **had to** review them."* An obligation is not a symmetry violation; it is the thing being negotiated over.

**What the two parties actually have is symmetric, and it is one sentence.** While a package is outstanding, **each party has exactly one legitimate move — the author revises, the reviewer reviews — and the floor gives it to whichever of them asks first.** Read that with `admin` and `client` swapped and it is the same sentence, which is the test F13 applies to every rule in this pass.

**What DOES change about N7(b): its justification, not its rule.** P1 defended it partly as protection for the walk. The floor does that now. N7(b) stands on the anti-queue rule and on *"at the end"* alone, and P4-R4 rewrites it to say so. Its error, detail and SQLSTATE are untouched: `409 review_first { change_set_id, item_count }`, `P409V`.

### F7 — The floor is checked FIRST, before the package clauses

P1's `acquire_editor_tx` checks the submitted-set clauses and only then the lease. With N7(a) gone that order produces the wrong answer twice:

- The **author** calling `open-editor` while the reviewer is mid-walk must be told **`editor_busy { mode: 'reviewing' }`** — Sean's c7, exactly. Under P1's order they would fall through to a `P409W` that no longer exists.
- The **reviewer** calling `open-editor` while the author is revising must be told **`editor_busy { mode: 'editing' }`**, not `review_first`: they cannot review either, because the floor is held, so the free-at time is the actionable fact. When it frees they get `review_first`, which is then true and actionable.

**So: job exists (`P0404`) → writable window (`P0423`) → the floor (`P409B`) → the mode-specific package clause (`P409V` for an editing acquisition by the reviewer of an outstanding package; `P0404` for a reviewing acquisition by anyone who is not that reviewer) → the conditional UPDATE.** The UPDATE is still the authoritative race-closer and still raises `P409B` if it touches zero rows.

### F8 — `open-review` is the reviewing door, and the walk's writes require the floor

**`open-review { job_id, change_set_id }`** — the REVIEW button. It calls the same `acquire_editor_tx` with `p_mode := 'reviewing'` and returns the floor plus the walk's data: the package's name, description, author, `submitted_at`, and its items in `seq` order. It is available only to the reviewer of a `submitted` package (`404 not_found` otherwise — existence-hiding, as everywhere).

**Why a separate action rather than `get-change-set` taking the floor.** `get-change-set` serves three readers — the reviewer's walk, the author's read of the responses, and the history read of a closed package. Making a read acquire a mutex for one of its three callers is the kind of hidden effect a builder cannot see at the call site. A separate action also mirrors `open-editor` exactly, which is what Sean's *"either side can initiate"* deserves: **two doors, one shape, one predicate.** Flagged-reversible 3. `get-change-set` stays a pure read and is unchanged.

**`record-verdict` and `close-review` require the floor in `reviewing` mode**, and return `409 editor_lost` without it — the same failure, the same copy shape and the same recovery as a staging call whose lease died: *"your review session timed out — your verdicts are saved; press REVIEW to continue."* Verdicts are already recorded incrementally and idempotently (P1's N9), so a timed-out walk resumes with its progress intact.

**`close-review`'s terminal toggle is now a mode transition, which is what it always wanted to be.** `next: 'edit'` sets `edit_lock_mode := 'editing'` in the same transaction (P1's "the lease is kept, granted to the reviewer inside the same transaction so nobody can slip in between" — now precisely expressible). `next: 'approve'` releases the floor and nulls the mode.

### F9 — `release-editor`: the explicit exit, symmetric across both modes — and the honest cost of the reviewing floor

**The cost, stated first because it is real.** A reviewer who opens the walk and wanders off blocks the author for up to fifteen minutes. That is a new way to be blocked that did not exist under P1, and it is the price of the correctness N7(a) used to buy for free. It is bounded by four things, in order of how often each will actually be the one that fires:

1. **The heartbeat runs only while the review is open** — the same rule P1's R22 pins for the editor. A reviewer who closes the modal but stays on the page stops refreshing, and the floor dies in ≤ 15 minutes with nothing running.
2. **`release-editor`**, below, on any explicit exit.
3. **`close-review`** releases (on `approve`) or converts (on `edit`).
4. **`end-session`** releases on sign-out (P2-R27, which now also nulls the mode).

Compare the alternative honestly: under N7(a) the author was blocked for the *entire submitted window*, which is days, not minutes, and had no release at all. **Fifteen minutes is a strict improvement on the thing it replaces**, and the locked-out party is told exactly when it frees and by whom, doing what.

**`release-editor { job_id }` → `200 { ok, job_id, released: boolean, editor: { held_by: null, mode: null } }`.** One conditional UPDATE (`.eq('edit_lock_by', role)`), no RPC, mode-agnostic: it releases whatever the caller holds. It **never errors on "you did not hold it"** — it returns `released: false` — because it is fired from close/back affordances and an exit that can fail is an exit people stop using. It writes no event, sends no email, and **touches nothing else**: staged items persist, verdicts persist, the package's state is untouched. *"Changes are not sent, but also not lost"* holds on both sides of the floor.

**It also closes a gap P1 left open**: an author who took the editor, staged nothing, and pressed Back had no way to free it short of `discard-changes` (which deletes their set) or logging out. Now there is one, and it is the same one the reviewer uses.

**It is an OPTIMISATION, never a dependency** — P1's N1 rule, inherited verbatim. Delete the action and nothing breaks; the floor is fifteen minutes slower to free.

**REMIND stays callable while the reviewer holds the reviewing floor.** Hiding the button while `editor.mode === 'reviewing'` is a client-side affordance (they are reading it right now; nudging them is silly), not a server rule — the same posture N12 takes for the paged-through-once precondition, and for the same reason: a refusal we cannot state a correctness argument for should not become a 409. Flagged-reversible 10.

### F10 — The reviewer walks only APPLIED items; `close-review` cleans up the rest

An author revising a submitted package can stage items the reviewer has never been shown — a revision to an applied item, or a change on a brand-new target. If the author then releases the floor without re-finalizing, those items sit in a `submitted` package. Two things must be true and neither is automatic:

- **The reviewer must never be asked to answer a change that is not in the document.** `open-review` and `get-change-set` filter to `applied_at is not null` **when the caller is the reviewer**; the author sees their whole set. `review.item_count` on `jobs.get`, `change_count` on `jobs.list`, and `close_review_tx`'s completeness check all count applied items only. Without this filter, `409 review_incomplete` would name an item the reviewer has never seen and cannot see.
- **A closed package must contain exactly what was reviewed.** `close_review_tx`, before it applies any verdict, reverts every un-applied revision (`after := applied_state` where `applied_at is not null`) and deletes every never-applied item. The package that lands in history is the one that was answered.

**The author's un-sent revisions are discarded, and not named.** This is the one place this pass accepts a loss, so it is stated plainly rather than buried. To reach it, the author must revise a package they had already handed over, abandon the session, and be beaten to the floor by the reviewer. What is lost was never transmitted, was never seen by anyone, and describes a document state the review has now moved past. **The recovery is the loop**: they read the responses and edit again, which is what they would have done anyway. Naming the drop would need a `change_sets.revisions_dropped` column, a `jobs.get` key and a one-shot prompt with no surface to render it — flagged-reversible 6, and the fold is three small pieces if live use says otherwise.

*(This is the same disposition N4 takes for the stale-draft collision — never silently overwrite; here, additionally, never silently diverge — with the naming half traded away for a case that requires abandonment.)*

### F11 — N8's `draft` auto-close SURVIVES, on a new reason

P1's N8 closes the package instead of submitting it at `draft`, and gives the reason: *"leaving it submitted would trip N7(a) and lock the admin out of his own draft forever."* **That reason is now false** — N7(a) is gone and the admin could re-take his own draft freely.

**The rule is still right, and its real reason is better.** `submitted` means *"awaiting the other party's review."* A `draft` job has no other party. If the package stayed `submitted`, it would survive `open-to-client` and the client's very first act on the contract would be a mandatory review walk over **the admin's own setup of the document** — twenty-odd items they had no part in, each demanding a note. It would also make the client the reviewer of a package they must answer before they can edit anything (N7(b)), which turns the invite into a homework assignment. One `case when` still buys the whole of "one code path," and it now buys it for a reason that does not depend on a deleted decision.

### F12 — `agree` extends `unsent_changes`; `must_review_first` is untouched

`agree`'s two spine guards keep their codes and their shapes. One predicate widens:

- **`409 must_review_first { change_set_id, item_count }`** — a `submitted` package the caller did **not** author. **Unchanged**, and it is c1 in the wire: you cannot assent to a state you have not answered. (`item_count` is the applied count, F10.)
- **`409 unsent_changes { change_set_id, item_count }`** — P1 fires this when the caller holds the floor over a **non-empty `open` set**. It must now also fire when the caller holds the editing floor over a **`submitted` set carrying un-sent revisions** (any item with `applied_at is null`, or with `after` differing from `applied_state`). Without the extension an author could say "I'm done" while holding revisions that would then be silently discarded by F10's cleanup — assent recorded against a document the author was in the middle of changing.
- **The empty case.** P1 deletes an empty `open` set and releases the lease, then proceeds. Extended: a **`submitted`** set with no un-sent revisions is **not deleted** (it is transmitted history) — the floor is released and the agree proceeds. *"Here is my final"* stays coherent.

### F13 — The symmetry audit

c8 is a requirement, so it gets a test rather than an assurance. **Every rule in this pass reads identically with `admin` and `client` swapped.** The audit, rule by rule:

| rule | admin-side | client-side | symmetric? |
|---|---|---|---|
| floor acquisition | first-come, no precedence | first-come, no precedence | ✓ |
| `editing` mode | any party with no outstanding package they must review | same | ✓ |
| `reviewing` mode | the reviewer of the outstanding package | same | ✓ |
| author may re-take and revise | ✓ | ✓ | ✓ |
| reviewer must review first | ✓ | ✓ | ✓ |
| `release-editor` | ✓ | ✓ | ✓ |
| REMIND | the author of the outstanding package | same | ✓ |
| `must_review_first` on `agree` | ✓ | ✓ | ✓ |
| lease duration / heartbeat / expiry | 15 / 4 / self | 15 / 4 / self | ✓ |
| force-unlock | none | none | ✓ |

**Two role-shaped facts survive this pass and neither is a floor rule**, so both are named rather than left to be rediscovered: `contractor_legal_name` is the only `admin-only` catalog key (P1 N13, with its stated reason), and `cancel` is admin-only (locked decision 13, a workflow termination rather than a contract variable). **The `draft` window is not an asymmetry either** — the client cannot reach a `draft` job at all, so there is no rule there that reads differently; there is simply no counterparty.

### F14 — The notification consequence: nothing is falsified, and a revision re-sends

The commissioning brief flagged a real hazard: *"if the author can now pull their set back, the counterparty was already emailed about changes that no longer exist."* **F3's choice of `submitted`-throughout is partly what removes it.** The package never leaves `submitted`, the reviewer's CTA always lands on a live review, and `changes_submitted` is never retroactively false.

What IS new is that a package can move **twice**. P2's D1 table has three moments; there is now a fourth, and it reuses the third's template rather than adding one:

| moment | action | who is told | what changes |
|---|---|---|---|
| a package is **revised and re-sent** | `finalize-changes` on a `submitted` set | the REVIEWER | `changes_submitted` again, with `revised: true` |

**One additive payload key and one subject prefix.** `finalize_change_set_tx` returns `revised` (computed from `submitted_at is not null` *before* the re-stamp) and puts it in the `changes_submitted` event payload; `finalizeChanges` passes it to `notifyChangesSubmitted`; the subject gains a leading `Revised — ` and the preheader says so. Nothing else in P2's module moves. P4-R58 and P4-R59 carry it, both marked **POST-P2**, and the copy is P2's owner's to reword.

**No email fires when the author merely takes the floor, and none fires when they release it.** A floor is not a package — P2's §4 already refuses to mail lease events, and this pass holds that line. The reviewer learns the author is revising from the surface, which has a live free-at time an email could never have.

**Spam bound, since a re-send is now reachable in a loop.** Each re-send requires the author to take the floor, change something the package does not already say, and press FINALIZE; `422 empty_change_set` refuses a re-send that would say nothing new. There is no cron, no retry and no automatic re-notification. The floor of "one email per deliberate human act" that P2 established is unchanged.

### F15 — What the envelopes carry: one key on `editor`, one on the list row, one widened block

- **`jobs.get`'s `editor`** → `{ held_by, mode, expires_at, is_me }`. The envelope's **fourteen-key set is unchanged** (`editor` is one key).
- **`jobs.get`'s `review`** → unchanged in shape; `item_count` is now the **applied** count (F10).
- **`jobs.get`'s `draft_set`** → widens from "the caller's own `open` set" to **"the caller's own WORKING set, when it has something un-sent in it"**: their `open` set, or their `submitted` set when it carries un-sent revisions. Keys become `{ change_set_id, name, description, item_count, state, unsent_count }`; it is `null` when there is nothing to resume. This is what drives the resume prompt uniformly across both cases, and it **leaks nothing**: it is the caller's own work, and the other party's unsent draft still does not exist on the wire.
- **`jobs.list`'s row** gains **`editor_mode`** beside `editor_held_by`, from a column already in the row read. The console's sentence needs it: *"Sean is editing"* and *"Sean is reviewing"* are different answers to *what needs me today?* and no other key can distinguish them. Client rows go 10 → **11** keys, admin rows 12 → **13**.
- **`awaiting_my_review` / `awaiting_their_review` SURVIVE and stay true.** They report whether an outstanding package exists and whose it is — facts that are still exactly what they were. What changed is only what `awaiting_their_review` *implies*: it no longer means "you cannot edit." Its console copy becomes *"With Dana — you can still revise"* plus REMIND.

---

## §2 The flows

Copy is **intent**, not final wording — CD owns the voice; the meaning each line must carry is what is pinned.

### 2.1 The author goes back, revises, and re-sends

| # | Actor | Act | System effect |
|---|---|---|---|
| 1 | client | FINALIZE, 4 items | truth written · 4 content events + `changes_submitted {revised:false}` · set `submitted` · floor released · admin emailed |
| 2 | client | spots a typo, clicks **MAKE CHANGES** | `open-editor` → floor in `editing` · working set = the **submitted** package, 4 items, all applied |
| 3 | client | fixes the number and adds a clause | 2 × `stage_change_tx` — one coalesces onto item 2 (`before` untouched), one is a new `seq 5`, `applied_at` null |
| 4 | client | clicks **FINALIZE CHANGES** | PASS 2 applies **two** targets · 2 content events · `changes_submitted {revised:true}` · `submitted_at` re-stamped · floor released · admin emailed *"Revised — …"* |
| 5 | admin | clicks **REVIEW** | `open-review` → floor in `reviewing` · 5 items in `seq` order, each showing its ORIGINAL `before` → the current `after` |

**Step 3 is the whole of F2 and F4.** The reviewer never sees "15000 → 20000" followed by "20000 → 18000"; they see one item, `15000 → 18000`, because coalescing already made the package the net arc.

### 2.2 The two doors collide — Sean's c7, in both directions

| # | Actor | Act | Response |
|---|---|---|---|
| 1 | admin | **REVIEW** | `open-review` → `200`, floor `reviewing`, expires 3:42 PM |
| 2 | client | **MAKE CHANGES** | `409 editor_busy { held_by:"admin", mode:"reviewing", expires_at:"…3:42…" }` → *"Sean is reviewing your changes right now — the editor frees at 3:42 PM if he stops."* |
| 3 | admin | closes the modal and walks away | the heartbeat stops |
| 4 | — | 3:42 PM | the floor is free with nothing running |
| 5 | client | **MAKE CHANGES** | `200` — floor `editing`, the submitted package is the working set |

Mirrored, with the roles swapped, it is step 1 = `open-editor` by the client and step 2 = `409 editor_busy { mode:"editing" }` to the admin. **Same table, same sentences, different names** — which is F13's test passing.

### 2.3 Acquiring the floor — every outcome

`POST /api/jobs?_action=open-editor` req `{ job_id }`:

| condition | response |
|---|---|
| no/invalid JWT | `401 unauthorized` |
| client with `setup_required` | `403 setup_required` |
| nonexistent · other-tenant · client on `draft` | `404 not_found` |
| job status ∉ `{draft, negotiating, agreed}` | `423 edit_locked` |
| **the OTHER party stands on the floor, in EITHER mode** | `409 editor_busy { held_by, mode, expires_at }` |
| a `submitted` package awaits the CALLER's review | `409 review_first { change_set_id, item_count }` |
| ok, no working set | `200 { editor:{…,mode:"editing"}, change_set: null, stale_dropped: [] }` → the name/describe screen |
| ok, an **`open`** working set | `200 { …, change_set:{state:"open"}, items, stale_dropped }` → **"Continue your editing session?"** |
| ok, a **`submitted`** working set | `200 { …, change_set:{state:"submitted"}, items, stale_dropped: [] }` → **"You're revising changes you already sent"** |
| ok, an `open` set existed and EVERY item went stale | `200 { …, change_set: null, stale_dropped:[…], set_discarded: true }` |

**A `submitted` working set is never discarded by the rebase**, however its items compare — it is transmitted history and the reviewer is still pointed at it. (Under the floor its items cannot go stale at all; the check stays as P1's fail-loud guard.)

`POST /api/jobs?_action=open-review` req `{ job_id, change_set_id }`:

| condition | response |
|---|---|
| the OTHER party stands on the floor, in either mode | `409 editor_busy { held_by, mode, expires_at }` |
| no `submitted` package · not this job's · the caller AUTHORED it | `404 not_found` |
| job status ∉ `{draft, negotiating, agreed}` | `423 edit_locked` |
| ok | `200 { ok, job_id, editor:{…,mode:"reviewing"}, change_set, items, remaining, heartbeat_minutes }` |

`POST /api/jobs?_action=release-editor` req `{ job_id }` → `200 { ok, job_id, released, editor:{ held_by:null, mode:null } }`. `404 not_found` for a job the caller cannot see; **never a 409**.

### 2.4 FINALIZE and DISCARD, under revision

`finalize-changes { job_id }`:

| condition | response |
|---|---|
| no live floor, or the floor is held in `reviewing` mode | `409 editor_lost` |
| no `open`-or-`submitted` set owned by the caller | `404 not_found` |
| an item's expected truth no longer matches | `409 stale_draft` → re-call `open-editor` |
| a FIRST finalize with zero items | `422 empty_change_set` — the set stays `open` |
| a RE-finalize that applies nothing and reverses nothing | `422 empty_change_set` — the package stays exactly as last sent |
| a RE-finalize whose reversals would empty the package | `422 empty_change_set` — the whole transaction rolls back; §4's named refusal |
| ok at `draft` | `200 { …, status:"draft", change_set:{state:"closed"}, revised:false, notified:false }` |
| ok, FIRST send | `200 { …, change_set:{state:"submitted"}, revised:false, notified }` |
| ok, RE-send | `200 { …, change_set:{state:"submitted"}, revised:true, notified }` |
| ok at `agreed` | `200 { …, status:"negotiating", … }` — the ninth transition, sole owner |

`discard-changes { job_id }` — requires the editing floor **and a set in state `open`**. On a `submitted` package it is `404 not_found`, and the affordance is absent from the surface. *"Discard = no changes to the contract"* is true of an unsent draft and would be a lie about a transmitted package.

### 2.5 What each party sees while a package is outstanding

**The AUTHOR** — *"Your changes are with Dana — sent Tuesday."* Two affordances: **REMIND** (throttled, once per 24h) and **MAKE CHANGES** (*"revise what you sent"*). If Dana is on the walk, MAKE CHANGES is replaced by *"Dana is reviewing them right now — you'll be able to revise at 3:42 PM if they stop."*

**The REVIEWER** — **REVIEW** as the primary action; MAKE CHANGES routes into the review, never around it (`409 review_first`). If the author is revising, both are replaced by *"Dana is revising these changes right now — you'll be able to review at 3:42 PM if they stop."*

**Either party locked out by the floor** — the full contract, read-only, at current truth, plus the banner naming the holder, the mode and the free-at time. They can read every closed package and its verdicts, and they can `agree` unless a package awaits their review.

### 2.6 Every failure path in one place

**Floor**: `editor_busy { held_by, mode, expires_at }` (the other party is standing on it, in either mode) · `editor_lost` (mine expired, or I hold the wrong mode for this call) · `review_first` (answer them before you edit). **Package**: `404 not_found` (no working set / not your review / not your package to chase) · `422 empty_change_set` (a send that would say nothing) · `409 stale_draft` · `409 parent_staged_for_removal`. **Review**: `409 review_incomplete` · `422 reasoning_required`. **Agree**: `409 must_review_first` · `409 unsent_changes`. **Status**: `423 edit_locked` everywhere at `signing`+. **Remind**: `409 remind_throttled`. **Retired by this pass**: `409 awaiting_their_review`.

**Crash safety, restated for both modes.** Editing: the floor expires, staged items persist, the resume prompt names any drop. Reviewing: the floor expires, recorded verdicts persist, the walk resumes from `remaining`. Mid-re-FINALIZE: one transaction — either the revision landed and re-notified, or nothing happened and the package is exactly as last sent.

---

## §3 The ripple map

Every file and section this pass touches. Each block carries **verbatim replacement text** and a **byte-exact anchor** (a unique quoted string plus the line number it sat on when this pass was written). Blocks are numbered **P4-Rn** so they cannot collide with P1's, P2's or P3's.

**⚠ APPLY ORDER — read before the first Edit.**
1. The v8.4.2 onboarding blocks **R21–R35** and the `git mv` to `v8_4_2_*`.
2. **P4-R1 … P4-R54** — these edit **`v8_4_3_DESIGN_PASS_CONTRACT_EDITING.md` (P1) itself**, at the source, so that P1's own ripple blocks land already correct. **They must be applied BEFORE any of P1's blocks are folded into the guide.**
3. **P1's blocks**, as amended.
4. **P3's blocks.**
5. **P2's blocks**, with **P2-R5 and P2-R17(c) VOID** — replaced by P4-R55 and P4-R56.
6. **P4-R57 … P4-R61** — marked **POST-P2** or **P3**; each states its dependency in its header.

**Why P4 edits P1's document rather than re-patching the guide after P1 lands.** P1 has not been folded — not one of its R-blocks is applied. Correcting the source is one edit per site instead of two, it leaves no window in which the guide carries a superseded rule, and it keeps every P2 anchor that quotes P1's replacement text valid *except* the two this pass explicitly voids. **Re-locate every anchor at apply time by its quoted string, never by its line number** — a markdown formatter is active in this repo and has silently re-padded a table before.

**Known non-unique strings in P1, restated because a wrong pick here is silent**: `const flipStamp = new Date().toISOString();` appears TWICE (R15's inline `agree` tail at line 2603 and R17's `completeAssent` at line 3168). **This pass touches neither.** `end $$;` appears once per SQL function; every function block below is anchored on its unique `-- <function_name>:` header comment and ends at the `-- ---` divider that follows it.

| # | Target (P1 § / block) | What changes |
|---|---|---|
| 1 | P1 flagged-reversible table, rows 2–3 | row 2 deleted, row 3 re-worded, 4 rows added |
| 2 | P1 N1 — the locked-out paragraph + the acquisition SQL | the mode |
| 3 | P1 N5 — the three-state table | the floor × package pair |
| 4 | P1 N7 — the whole decision | rewritten: (a) reversed, (b) re-argued |
| 5 | P1 N8 — the status-conditional line | a new reason |
| 6 | P1 N6 — ⟲(3) | what FINALIZE reserves |
| 7 | P1 §2.2 — the acquisition table | `awaiting_their_review` out, `open-review` in |
| 8 | P1 §2.3 — the staging spine | the working set |
| 9 | P1 §2.4 — FINALIZE / DISCARD | the re-send rows |
| 10 | P1 §2.6 — the two banners | revise + mode |
| 11 | P1 §2.7 — `agree` | `unsent_changes` widened |
| 12 | P1 §2.8 — every failure path | rewritten |
| 13 | P1 R1 — the settled-decisions block | three bullets |
| 14 | P1 R2(a) — the action inventory | 21 → 25 |
| 15 | P1 R3 — the canonical error table | 409 line + a table note |
| 16 | P1 R5 — the transaction story | signature + helper count |
| 17 | P1 R7 — helper contracts | `EDITOR_MODES` |
| 18 | P1 R10(b) — the SQLSTATE sentence | `P409W` retires |
| 19 | P1 R10(c) — the DDL | `edit_lock_mode` + 2 item columns |
| 20 | P1 R10(d) — `acquire_editor_tx` | replaced wholesale |
| 21 | P1 R10(d) — `describe_change_set_tx` | mode + working set |
| 22 | P1 R10(d) — `stage_change_tx` | mode + working set + applied ops |
| 23 | P1 R10(d) — `unstage_change_tx` | mode + applied revert |
| 24 | P1 R10(d) — `discard_change_set_tx` | mode + open-only |
| 25 | P1 R10(d) — `finalize_change_set_tx` | replaced wholesale |
| 26 | P1 R10(d) — `close_review_tx` | mode + cleanup + applied-only |
| 27 | P1 R10(d) — `apply_target` | the reparent-to-top defect |
| 28 | P1 R10(e) — `cancel_job_tx` | clears the mode |
| 29 | P1 R10(f) — the lockdown | one signature |
| 30 | P1 R10(g) — the rollback | mode + constraint + signature |
| 31 | P1 R10(h) — the commit message | the floor |
| 32 | P1 R11 — §1.2.1 import contracts | `EDITOR_MODES` |
| 33 | P1 R12(d) — `mapDbError` | `P409W` out |
| 34 | P1 R12(a)(e) — header + dispatcher | 25 actions, +2 cases |
| 35 | P1 R13 — `jobs.get` | `editor.mode` · `draft_set` · applied counts |
| 36 | P1 R14 — `jobs.list` | `editor_mode` + three pins |
| 37 | P1 R15 — `agree` | `unsent_changes` widened |
| 38 | P1 R17 — `openEditor` | mode, no `P409W` |
| 39 | P1 R17 — NEW `openReview` + `releaseEditor` | authored |
| 40 | P1 R17 — `getChangeSet` | the applied filter |
| 41 | P1 R17 — `recordVerdict` + `closeReview` | the reviewing floor |
| 42 | P1 R17 — the two gate tables | rewritten |
| 43 | P1 R18 — §1.2.8 | the merge-UI bullet |
| 44 | P1 R19 — the V-E probes | V-E0/1/4/9 + NEW V-E11/V-E12 |
| 45 | P1 R22 — the heartbeat pin | both modes |
| 46 | P1 R23 — execution-time verifies | fifteen + two probes |
| 47 | P1 R24 — `packet/data-flow.md` | the spine paragraph + 3 actions |
| 48 | P1 R25 — `packet/brief.md` | Surface 5 |
| 49 | P1 R26 — `v8_4_1_ADDENDUM_DESIGN.md` | Surface 5 |
| 50 | P1 R27 — `v8_4_1_ADDENDUM_TESTING.md` | what dies, what is added |
| 51 | P1 R28 — `assets/docs/CONTRACT_PAYMENTS.md` | data model + F&E spec |
| 52 | P1 R30 — `packet/data.js` | the mock's floor |
| 53 | P1 R31 — §1.0.9b `editor.ts` | `EDITOR_MODES` + one assert |
| 54 | P1 §4 · §5 · exit check | narrowed / added / restated |
| 55 | **P2-R5** | **VOID** → sixteen |
| 56 | **P2-R17(c)** | **VOID** → sixteen |
| 57 | P2-R27 `endSession` | clears the mode |
| 58 | P2-R21 `finalizeChanges` | `revised` |
| 59 | P2-R10 `changes-submitted.ts` | the revised variant |
| 60 | P2 D1 · §2.1 · §2.2 · R1 · R40(e) | the fourth moment |
| 61 | P3 §1 V-? consequence + §2 error list | two sentences |

---

### P4-R1 — P1's flagged-reversible table: row 2 dies, row 3 is re-worded, four rows join

**Target**: `assets/docs/archive/v8_4/v8_4_3_DESIGN_PASS_CONTRACT_EDITING.md`

**Anchor** (lines 32–33, two consecutive rows, unique):

```markdown
| 2 | **The author of a submitted set cannot re-take the editor** (N7) — the single most product-shaped call here | drop the `and not exists (… state='submitted' … author = p_actor)` clause from `acquire_editor_tx` |
| 3 | **The reviewer must review before editing** (N7) — the A/B toggle is the only door out | drop the `P409V` raise from `acquire_editor_tx` |
```

Replace both rows with:

```markdown
| 2 | **The floor is ONE column pair with TWO modes** (N7 · P4 F1), not two independent locks | it is the whole of F1; two locks is a new design, not a flag |
| 3 | **The reviewer must review before editing** (N7 · re-argued in P4 F6) — the terminal toggle is the door out | drop the `P409V` raise from `acquire_editor_tx` |
| 3a | **A package under revision stays `submitted`**, never reopens (P4 F3) | flip it to `open` in `acquire_editor_tx` — read F3's four consequences first |
| 3b | **`open-review` is a separate action** rather than `get-change-set` taking the floor (P4 F8) | fold it into `getChangeSet` behind a `take_floor: true` flag; the RPC is unchanged |
| 3c | **`release-editor` exists and is mode-agnostic** (P4 F9) | delete the action; the floor then always costs a full 15 minutes |
| 3d | **`close-review` silently discards the author's un-applied revisions** (P4 F10) | add `change_sets.revisions_dropped jsonb` + one `jobs.get` key + one prompt |
```

*(P1's original row 2 is DELETED rather than re-worded: its decision is reversed by P4's F2, so a row offering to reverse it would be a known-wrong fact standing beside its replacement. Rows 1 and 4–7 of P1's table are untouched.)*

---

### P4-R2 — P1 N1: the acquisition SQL carries the mode, and the locked-out banner names it

**Target**: P1, §1 N1.

**(a) Anchor** (lines 50–55, inside the `sql` fence, unique):

```sql
update jobs
   set edit_lock_by = p_actor,
       edit_lock_acquired_at = now(),
       edit_lock_expires_at  = now() + make_interval(mins => 15)
 where id = p_job_id
   and (edit_lock_by is null or edit_lock_by = p_actor or edit_lock_expires_at <= now())
```

Replace with:

```sql
update jobs
   set edit_lock_by = p_actor,
       edit_lock_mode = p_mode,            -- 'editing' | 'reviewing' (P4 F1)
       edit_lock_acquired_at = now(),
       edit_lock_expires_at  = now() + make_interval(mins => 15)
 where id = p_job_id
   and (edit_lock_by is null or edit_lock_by = p_actor or edit_lock_expires_at <= now())
```

**(b) Anchor** (line 58, unique opener): `Zero rows updated = the other party holds a live lease → `409 editor_busy { held_by, expires_at }`. One statement, one round trip, no window.`

Replace that whole line with:

```markdown
Zero rows updated = the other party stands on the floor → `409 editor_busy { held_by, mode, expires_at }`. One statement, one round trip, no window — and because the mode rides the SAME row and the SAME predicate, two simultaneous acquisitions in DIFFERENT modes cannot both win either (P4 F1). The lease is a **floor** rather than an editor lock: one party stands on it, in exactly one of two modes — `editing` (MAKE CHANGES) or `reviewing` (REVIEW) — and either mode excludes the other party entirely.
```

**(c) Anchor** (line 68, unique opener): `**What the locked-out party sees and can still do.** The full contract, read-only, at current truth, plus a banner naming the holder and the free-at time (`editor.held_by`, `editor.expires_at` in the `jobs.get` envelope).`

Replace that sentence with:

```markdown
**What the locked-out party sees and can still do.** The full contract, read-only, at current truth, plus a banner naming the holder, **what they are doing**, and the free-at time (`editor.held_by`, `editor.mode`, `editor.expires_at` in the `jobs.get` envelope) — *"Sean is making changes right now"* vs *"Sean is reviewing your changes right now"*, each with *"the editor frees at 3:42 PM if he stops."*
```

---

### P4-R3 — P1 N5: the three-state table becomes the floor × package pair

**Target**: P1, §1 N5.

**Anchor** (lines 148–154, the sentence and the whole table, unique opener): `**The job's editing state is therefore exactly three, derivable in one query, and worth naming because every surface renders one of them:**`

Replace that line and the four table lines beneath it with:

```markdown
**A job's editing state is TWO orthogonal facts, and conflating them is what once made an author lockout look necessary (P4 F3).** The **FLOOR** — free, or held by one party in one mode — and the **PACKAGE** — none, a never-sent draft, or one outstanding submitted package. Every surface renders the pair, and three rules cover it entirely:

| the floor | the package | who may act |
|---|---|---|
| FREE | none | either party may `open-editor`; either may `agree` |
| FREE | outstanding | its AUTHOR may `open-editor` (to revise) or `remind`; its REVIEWER may `open-review`; the reviewer's `open-editor` → `409 review_first`; both read; only the author may `agree` |
| HELD, either mode | any | the holder acts; the other party reads, and may `agree` unless a package awaits their review |

1. **The floor is a mutex**: at most one party, in exactly one mode, for at most fifteen minutes, first-come when free.
2. **The mode is what you asked for**: `open-editor` → `editing`; `open-review` → `reviewing`.
3. **Who may ask for what**: `open-editor` is refused to the reviewer of an outstanding package (`409 review_first`, N7); `open-review` is available only to that reviewer. Everything else is open to either party, identically.
```

---

### P4-R4 — P1 N7: (a) is REVERSED, (b) is re-argued, and the floor takes over the protection

**Target**: P1, §1 N7.

**Anchor** — the whole of N7, from its heading (line 183, unique): `### N7 — Who may hold the editor: the author is locked out pending review, and the reviewer must review first` through the line (line 203, unique opener): `**Together these give the three-state machine of N5 its teeth**: at any moment exactly one party can write, and which one is a fact of two rows, not a convention.`

Replace that entire region with:

```markdown
### N7 — Who may stand on the floor: the author may go back, and the reviewer must review first

⚠ **AMENDED by design pass P4 (`v8_4_3_DESIGN_PASS_EDITOR_FLOOR.md`), on Sean's correction of 2026-07-30.** The original (a) — *the author of a submitted set cannot take the editor* — is **REVERSED and deleted**; `409 awaiting_their_review` and SQLSTATE `P409W` retire with it. The original (b) **STANDS**. What replaces (a)'s protective half is the floor's second mode (P4 F1), because (a) was silently the only thing stopping an author from rewriting truth while a reviewer was mid-walk.

**(a) — REVERSED. While a package is `submitted`, its AUTHOR MAY take the editing floor and revise it.** Sean: *"The initial party who submitted the changes cannot queue more changes until the other person reviews them, but it does let them choose to re-lock the contract editor to edit their changes — when this happens they should, hopefully obviously, be able to edit other sections of the contract too since that might be part of the reason they'd be going back."*

The invariant that survives is the **anti-queue rule**, which is what he actually asked for and what he gave the reason for — *"We're merely trying to avoid a queue because those queued batches of changes coming from either party would likely be based on things not resolved yet."* At most one package per job in `{open, submitted}`, enforced by the two partial unique indexes, which were always the real enforcement. The author's re-take creates no second package: **their submitted package IS the working set** (P4 F3), it stays `submitted` throughout so the reviewer's obligation never lapses and the notification is never made a lie, and every edit coalesces onto it — so the reviewer eventually walks the net arc, once, under one name.

The correctness half of (a) — *"if the author mutates truth while the reviewer is mid-walk, the diffs the reviewer is reading become lies about a legal instrument"* — is now served exactly and only where it is needed. Sean named the fix himself: *"If the original editor wants to make changes but the party who is reviewing the changes is already looking at them, the editor would be locked, for this same reason."* That is the floor's `reviewing` mode, and it locks the author out for the minutes the reviewer is actually reading rather than for the days a package may sit.

**(b) — STANDS. While a package is `submitted`, the REVIEWER reaches the editing floor only THROUGH the review.** `open-editor` returns `409 review_first { change_set_id, item_count }`; the sanctioned door is the review's terminal **A** toggle, which converts the floor from `reviewing` to `editing` inside one transaction.

*For, and this is read straight out of the correction:* Sean's own sentence gives the reviewer exactly two ways to make changes — *"either to the specific things the first party made changes to, **or at the end** ask them if they want to start the contract editor in full to make changes anywhere."* Both are inside or after the walk, and both are already built (`record-verdict { verdict: 'propose' }` and `close-review { next: 'edit' }`). **"At the end" is the gate.** The anti-queue reason applies to the reviewer with more force than to the author: a package composed by someone who has not yet answered the outstanding one is precisely *"based on things not resolved yet."* And the mechanical alternative is a trap — let the reviewer edit freely and their FINALIZE hits `unique (job_id) where state='submitted'` as a `23505` after twenty minutes of work, instead of a clear refusal before it.

*Against, and why it fails:* symmetry. Sean says *"Both parties are equal in this way."* Read the whole clause — *"either side can **initiate** and have to approve changes"* — and the equality asserted is that either party may be author and either may be reviewer, not that author and reviewer hold identical powers inside one round. He creates that asymmetry himself in the same message: *"the other party **had to** review them."* What IS symmetric is the thing that matters: **while a package is outstanding each party has exactly one legitimate move — the author revises, the reviewer reviews — and the floor gives it to whichever asks first.** That sentence reads identically with `admin` and `client` swapped.

**COMMITTED: the author may go back; the reviewer answers first.** Reversals are rows 2 and 3 of the flagged table.

**Together, the floor and the anti-queue rule replace the three-state machine (N5, as amended):** at any moment at most one party may write, which one is a fact of one row, and at most one package can be outstanding, which is a fact of one index.
```

---

### P4-R5 — P1 N8: the `draft` auto-close keeps its rule and gets a true reason

**Target**: P1, §1 N8.

**Anchor** (line 213, unique substring): `Reason: `submitted` means "awaiting the other party's review," and in `draft` there is no other party — leaving it submitted would trip N7(a) and lock the admin out of his own draft forever.`

Replace that sentence with:

```markdown
Reason: `submitted` means "awaiting the other party's review," and in `draft` there is no other party. A package left `submitted` would survive `open-to-client`, so the client's very first act on the contract would be a mandatory review walk over **the admin's own setup of the document** — twenty-odd items they had no part in, each demanding a note — and, under N7(b), they could not edit anything until they had finished it. The invite would arrive as homework. *(P4 F11: this replaces the original reason, "leaving it submitted would trip N7(a) and lock the admin out of his own draft forever," which became false when N7(a) was reversed. The rule is unchanged; a right rule resting on a dead reason is the first thing a later reader deletes.)*
```

---

### P4-R6 — P1 N6: what FINALIZE reserves for the reviewer

**Target**: P1, §1 N6.

**Anchor** (line 177, unique substring): `The reservation is delivered by the acquisition predicate instead (N7), which is a database-enforced fact rather than a fifteen-minute hint.`

Replace that sentence with:

```markdown
The reservation is delivered by N7(b)'s acquisition clause instead — the reviewer's `open-editor` is refused until they have answered — which is a database-enforced fact rather than a fifteen-minute hint. **The reviewer takes the floor when they open the review** (`open-review`, in `reviewing` mode, P4 F8), and that acquisition is what keeps the author from rewriting truth under them.
```

---

### P4-R7 — P1 §2.2: the acquisition table

**Target**: P1, §2.2.

**(a) Anchor** (lines 350–357, eight consecutive table rows, unique opener): `| the other party holds a LIVE lease | `409 editor_busy { held_by, expires_at }` |`

Replace those eight rows — from that line through `| ok, an open set existed and EVERY item went stale | `200 { editor, change_set: null, stale_dropped: [...], set_discarded: true }` → "none of your unsent edits still apply" |` — with:

```markdown
| **the OTHER party stands on the floor, in EITHER mode** | `409 editor_busy { held_by, mode, expires_at }` |
| a `submitted` package awaits the CALLER's review | `409 review_first { change_set_id, item_count }` |
| ok, no working set | `200 { editor: {…, mode:"editing"}, change_set: null, stale_dropped: [] }` → the name/describe screen |
| ok, an **`open`** working set, nothing stale | `200 { editor, change_set: {state:"open"}, items: [...], stale_dropped: [] }` → **"Continue your editing session?"** |
| ok, an **`open`** working set, some items stale | `200 { …, stale_dropped: [{kind,key,label,reason}] }` → continue-prompt + the named drops |
| ok, an `open` working set where EVERY item went stale | `200 { editor, change_set: null, stale_dropped: [...], set_discarded: true }` → "none of your unsent edits still apply" |
| ok, a **`submitted`** working set (the author going back — P4 F2) | `200 { editor, change_set: {state:"submitted"}, items: [...], stale_dropped: [] }` → **"You're revising changes you already sent — FINALIZE sends the revision"** |
```

**(b)** Immediately AFTER that table, insert:

```markdown
**A `submitted` working set is NEVER discarded by the rebase**, however its items compare: it is transmitted history and the reviewer is still pointed at it. (Under the floor its items cannot go stale at all — only FINALIZE and `close_review_tx` move truth, and the latter closes the package — so the check stays exactly what it is elsewhere: a fail-loud guard that should never fire.)

**`open-review` is the other door, same predicate, same shape** (P4 F8) — `POST /api/jobs?_action=open-review { job_id, change_set_id }`:

| condition | response |
|---|---|
| the OTHER party stands on the floor, in either mode | `409 editor_busy { held_by, mode, expires_at }` |
| no `submitted` package · not this job's · the caller AUTHORED it | `404 not_found` |
| job status ∉ `{draft, negotiating, agreed}` | `423 edit_locked` |
| ok | `200 { ok, job_id, editor: {…, mode:"reviewing"}, change_set, items, remaining, heartbeat_minutes }` |

**And `release-editor` is the exit from either mode** — `POST /api/jobs?_action=release-editor { job_id }` → `200 { ok, job_id, released, editor: { held_by: null, mode: null } }`. It **never errors on "you did not hold it"** (`released: false`), because it is fired from close/back affordances and an exit that can fail is an exit people stop using. It writes no event, sends no email, and leaves staged items and recorded verdicts exactly where they are.
```

---

### P4-R8 — P1 §2.3: the staging spine reads the WORKING set

**Target**: P1, §2.3.

**(a) Anchor** (line 376, unique substring): `→ **`requireJobAccess`** → **`stage_change_tx`** (which re-checks the lease and the open set under the jobs-row lock and does the coalescing UPSERT).`

Replace with:

```markdown
→ **`requireJobAccess`** → **`stage_change_tx`** (which re-checks, under the jobs-row lock, that the caller stands on the floor **in `editing` mode** and owns a WORKING set — one in state `open` OR `submitted`, at most one by the two partial indexes — and then does the coalescing UPSERT).
```

**(b) Anchor** (line 378, unique substring): `Shared failures across all seven: `409 editor_lost` (no live lease), `404 not_found` (no open set — call `describe-change-set` first),`

Replace with:

```markdown
Shared failures across all seven: `409 editor_lost` (no live floor of your own, or you hold it in `reviewing` mode), `404 not_found` (no working set — call `describe-change-set` first),
```

---

### P4-R9 — P1 §2.4: FINALIZE gains the re-send rows; DISCARD is open-only

**Target**: P1, §2.4.

**(a) Anchor** (lines 386–396, the whole `finalize-changes` table body, unique opener): `| no live lease | `409 editor_lost` |`

Replace those eleven rows — through `| ok at `agreed` | `200 { ok, job_id, status:"negotiating", … }` — **the ninth transition, sole owner** |` — with:

```markdown
| no live floor, or the floor is held in `reviewing` mode | `409 editor_lost` |
| no `open`-or-`submitted` set owned by the caller | `404 not_found` |
| status ∉ `{draft, negotiating, agreed}` | `423 edit_locked` |
| an item's expected truth no longer matches (P4 F4) | `409 stale_draft` → client re-calls `open-editor` for the named drops |
| a FIRST finalize with zero items | `422 empty_change_set` — the set stays `open` |
| a RE-finalize that applies nothing and reverses nothing | `422 empty_change_set` — the package stays exactly as last sent |
| a RE-finalize whose reversals would EMPTY the package | `422 empty_change_set` — the transaction rolls back whole; §4's named refusal of a withdrawal |
| the applied schedule would hold two deposits | `409 duplicate_deposit` |
| ok at `draft` | `200 { ok, job_id, status:"draft", change_set:{ state:"closed", item_count }, revised:false, notified:false }` |
| ok at `negotiating`, FIRST send | `200 { ok, job_id, status:"negotiating", change_set:{ state:"submitted", item_count }, revised:false }` |
| ok at `negotiating`, RE-send (the author went back and revised) | `200 { …, change_set:{ state:"submitted", item_count }, revised:true }` — `submitted_at` re-stamped, the reviewer re-notified |
| ok at `agreed` | `200 { ok, job_id, status:"negotiating", … }` — **the ninth transition, sole owner** |
```

**(b) Anchor** (line 398, unique opener): `` `discard-changes { job_id }` → `200 { ok: true, job_id, discarded_item_count }`. Requires a live lease and an open set owned by the caller. ``

Replace that whole line with:

```markdown
`discard-changes { job_id }` → `200 { ok: true, job_id, discarded_item_count }`. Requires the floor in `editing` mode **and a set in state `open`** — on a `submitted` package it is `404 not_found` and the affordance is absent from the surface, because *"Discard = no changes to the contract"* is true of an unsent draft and would be a lie about a transmitted package (P4 F3). Hard-deletes both, releases the floor, writes no event. The author's route out of a transmitted package is to revise it, or to let the reviewer reject it — §4.
```

---

### P4-R10 — P1 §2.6: the two banners

**Target**: P1, §2.6.

**Anchor** (lines 430 and 432, two lines separated by a blank line; quote both, unique opener): `**The author of a submitted set** sees: *"Your changes are with <other party> — sent <date>."* plus **REMIND**.`

Replace **both** paragraphs — from that opener through `They can read everything, open closed sets, and `agree`.` — with:

```markdown
**The author of a submitted package** sees: *"Your changes are with <other party> — sent <date>."* with **two** affordances — **REMIND** (`remind { job_id }` → `200 { ok, reminded_at }` · `409 remind_throttled { retry_after_seconds }` · `404 not_found` if they are not the author of a submitted package) and **MAKE CHANGES**, which now means *"revise what you sent"* (P4 F2). If the reviewer is on the walk, MAKE CHANGES is replaced by *"<Other party> is reviewing them right now — you'll be able to revise at <time> if they stop."* REMIND stays callable in that state; hiding the button while `editor.mode === 'reviewing'` is a client-side affordance, not a server rule.

**The reviewer of a submitted package** sees **REVIEW** as the primary action. MAKE CHANGES routes into the review rather than around it (`409 review_first`, N7b). If the author is revising, both are replaced by *"<Other party> is revising these changes right now — you'll be able to review at <time> if they stop."*

**Either party locked out by the floor** sees: *"<Other party> is making changes right now"* or *"<Other party> is reviewing your changes right now"* — `editor.mode` picks the sentence — each with *"the editor frees at <time> if they stop."* They can read everything, open closed packages, and `agree`.
```

---

### P4-R11 — P1 §2.7: `agree`'s two spine guards

**Target**: P1, §2.7.

**Anchor** (lines 441–442, two consecutive table rows, unique opener): `| the caller holds a lease with a NON-EMPTY open set | `409 unsent_changes { change_set_id, item_count }` |`

Replace both rows — through `| the caller holds a lease with an EMPTY open set | the set is deleted and the lease released, then proceed |` — with:

```markdown
| the caller holds the editing floor over a NON-EMPTY `open` set | `409 unsent_changes { change_set_id, item_count }` |
| the caller holds the editing floor over a `submitted` set carrying **un-sent revisions** (P4 F12) | `409 unsent_changes { change_set_id, item_count }` — `item_count` counts the un-sent ones |
| the caller holds the editing floor over an EMPTY `open` set | the set is deleted, the floor released, then proceed |
| the caller holds the editing floor over a `submitted` set with NO un-sent revisions | the floor is released — the set is **kept** (transmitted history) — then proceed |
```

---

### P4-R12 — P1 §2.8: every failure path

**Target**: P1, §2.8.

**Anchor** (line 451, unique opener): `Lease: `editor_busy` (someone else has it) · `editor_lost` (mine expired) · `review_first` (answer them first) · `awaiting_their_review` (they have not answered yet).`

Replace from that opener through `Remind: `409 remind_throttled`.` with:

```markdown
Floor: `editor_busy { held_by, mode, expires_at }` (the other party stands on it, in EITHER mode) · `editor_lost` (mine expired, or I hold the wrong mode for this call) · `review_first` (answer them before you edit). Package: `404 not_found` (no working set · not your review · not your package to chase) · `422 empty_change_set` (a send that would say nothing — zero items, or a re-send that changes nothing, or one whose reversals would empty the package) · `409 stale_draft` · `409 parent_staged_for_removal`. Review: `409 review_incomplete` · `422 reasoning_required`. Agree: `409 must_review_first` · `409 unsent_changes`. Status: `423 edit_locked` everywhere at `signing`+. Remind: `409 remind_throttled`. **RETIRED by design pass P4: `409 awaiting_their_review` — its only producer was N7(a).**
```

---

### P4-R13 — P1 R1: the settled-decisions block

**Target**: P1, §3 R1's replacement markdown.

**(a) Anchor** (line 544, the whole bullet, unique opener): `- **A job is in exactly one of three editing states**: IDLE (no lease, no submitted set) · EDITING (a live lease is held) · REVIEW-PENDING (a submitted set awaits its reviewer).`

Replace that entire bullet (it ends `the review's terminal A toggle is the sanctioned door).`) with:

```markdown
- **A job's editing state is TWO orthogonal facts**: the **FLOOR** (free, or held by ONE party in ONE of two modes — `editing` or `reviewing`) and the **PACKAGE** (none · a never-sent draft · one outstanding `submitted` package). `jobs` carries `edit_lock_mode` beside `edit_lock_by`; **either mode excludes the other party entirely**, and the 409 names it (`409 editor_busy { held_by, mode, expires_at }`) so the UI can say "Sean is editing" or "Sean is reviewing". While a package is `submitted`, **its AUTHOR MAY re-take the editing floor and revise it** — the package stays `submitted`, every edit coalesces onto it, and re-FINALIZE re-sends it (Sean 2026-07-30: *"it does let them choose to re-lock the contract editor to edit their changes… be able to edit other sections of the contract too"*). The **REVIEWER** still reaches the editing floor only THROUGH the review (`409 review_first`; the review's terminal A toggle converts the floor from `reviewing` to `editing` in one transaction). **The invariant is the ANTI-QUEUE rule, not a lockout**: at most one package per job in `{open, submitted}`, a database fact via the two partial unique indexes — *"We're merely trying to avoid a queue because those queued batches… would likely be based on things not resolved yet."*
- **The floor has an explicit exit and an explicit reviewing door.** `open-review` takes the floor in `reviewing` mode and returns the walk's data; `record-verdict` and `close-review` require it (`409 editor_lost` without it, with the same "your session timed out — your verdicts are saved" recovery a staging call has). `release-editor` releases whatever mode the caller holds, never errors, and touches nothing else — an OPTIMISATION, never a dependency: the floor still expires on its own.
- **A change item records what truth it expects to find.** `change_items` carries `applied_at` / `applied_state`; the expected truth is `applied_state` when applied and `before` otherwise, and `before` is never re-derived (it is the diff origin the reviewer reads, written once at first touch). The net-no-op test is therefore **`after == before`** — "this item says nothing" — not "`after` equals current truth", which is only the same test for a never-applied item. FINALIZE applies only where truth would actually move, so a re-send of a four-item package with one revision emits ONE event; an item that has come to say nothing is REVERSED in truth (its ordinary content event) and dropped from the package.
```

**(b) Anchor** (line 553, unique substring): ``and `409 unsent_changes` when the caller holds a non-empty open set (an EMPTY open set is deleted and the lease released, then the agree proceeds).``

Replace with:

```markdown
and `409 unsent_changes` when the caller holds the editing floor over a non-empty `open` set **or over a `submitted` set carrying un-sent revisions** (an EMPTY `open` set is deleted and the floor released; a `submitted` set with no un-sent revisions is KEPT and the floor released; then the agree proceeds).
```

---

### P4-R14 — P1 R2(a): the action inventory is TWENTY-FIVE

**Target**: P1, §3 R2(a).

**(a) Anchor** (line 569, the whole bullet, unique opener): `- `api/jobs.ts` — NEW; **21 actions**: `get` · `list` · `create` · `open-to-client` ·`

Replace that entire bullet with:

```markdown
- `api/jobs.ts` — NEW; **25 actions**: `get` · `list` · `create` · `open-to-client` · `update` · `upsert-payment` · `delete-payment` · `update-fields` · `agree` · `add-section` · `update-section` · `delete-section` · `cancel` · **`open-editor`** · **`open-review`** · **`keep-editor`** · **`release-editor`** · **`describe-change-set`** · **`unstage-change`** · **`finalize-changes`** · **`discard-changes`** · **`remind`** · **`get-change-set`** · **`record-verdict`** · **`close-review`**. (`review-change` is RETIRED with the per-row flag model, design pass v8.4.3 — `record-verdict` + `close-review` replace it; `list` is the client-portal jobs index. The seven content-write actions no longer write truth: they STAGE into the caller's working change set, and `finalize-changes` is the sole writer. `open-editor` / `open-review` are the floor's two doors and `release-editor` is its exit — design pass P4.)
```

**(b) Anchor** (line 572, the whole parenthetical, unique opener): `*(Count check for the orchestrator: the list names 23 identifiers because `get` and `get-change-set` are both reads and `open-editor`/`keep-editor` are one lease pair;`

Replace that entire parenthetical line with:

```markdown
*(Count check for the orchestrator: **25 = 24 dispatcher `case` labels + `get`**, which is routed before the switch because it is the one GET. The list above names exactly 25 identifiers, one per action — there is no double-counting to explain away. **This CORRECTS a defect in the original block, which said 21 while its own R12(e) switch carried 22 cases plus `get` = 23** (verified against the live dispatcher at `v8_4_1_IMPLEMENT.md:4676–4702`, where 13 cases + `get` = the guide's stated 14). Reconcile against §1.2.2's switch after P4-R34 lands rather than counting prose.)*
```

---

### P4-R15 — P1 R3: the canonical error table

**Target**: P1, §3 R3.

**(a) Anchor** — inside R3(a)'s replacement markdown, unique substring: `` · **409 `editor_busy`** (the OTHER party holds a live editor lease; detail: `{held_by, expires_at}` — the locked-out surface renders the free-at time) · ``

Replace that clause with:

```markdown
 · **409 `editor_busy`** (the OTHER party stands on the editor FLOOR, in EITHER mode; detail: `{held_by, mode, expires_at}` — `mode` is `editing` or `reviewing`, and it is what lets the locked-out surface say "Sean is making changes" vs "Sean is reviewing your changes", each with the free-at time) · 
```

**(b) Anchor** — inside R3(a)'s replacement markdown, unique substring: `` · **409 `awaiting_their_review`** (the AUTHOR of a `submitted` set calls `open-editor`; detail: `{change_set_id, submitted_at, reminded_at}` — REMIND is their move) ``

**DELETE that clause entirely** (including its leading ` · `). `409 awaiting_their_review` is retired: its only producer was N7(a), which design pass P4 reversed.

**(c) Anchor** — inside R3(a)'s replacement markdown, unique substring: `` · **409 `editor_lost`** (a staging/finalize/discard call without a live lease of your own — it expired; no detail; the UI says "your editing session timed out — your draft is saved") ``

Replace with:

```markdown
 · **409 `editor_lost`** (a staging/finalize/discard call without the floor in `editing` mode, or a `record-verdict`/`close-review` without it in `reviewing` mode — expired, or the wrong mode; no detail; the UI says "your editing session timed out — your draft is saved" / "your review session timed out — your verdicts are saved")
```

**(d) Anchor** — inside R3(b)'s replacement markdown, unique substring: `**422 `empty_change_set`** — `finalize-changes` when every staged item turned out to be a net no-op against current truth; the set stays `open` and nothing is sent.`

Replace with:

```markdown
**422 `empty_change_set`** — `finalize-changes` when the send would say nothing. Three arithmetics, one meaning (design pass P4 F5): a FIRST finalize whose items all turned out to say nothing (`after == before`) — the set stays `open`; a RE-finalize of a `submitted` package that applies nothing and reverses nothing; and a RE-finalize whose reversals would empty the package entirely — the transaction rolls back whole and the package stays exactly as last sent, because a transmitted package is not withdrawable (§4).
```

**(e) Anchor** — inside R3(c)'s replacement markdown, unique substring: `**`423 `edit_locked`` and `409 `editor_busy`` are different things and must never be conflated**`

Replace from that substring through the end of that sentence (`…`editor_busy` is the LEASE being held by the other party at `negotiating`.`) with:

```markdown
**`423 edit_locked` and `409 editor_busy` are different things and must never be conflated**: `edit_locked` is the STATUS freeze (`signing`+, and it is uniform across fields, sections, money and schedule), `editor_busy` is the FLOOR being held by the other party at `negotiating` — and `editor_busy`'s `mode` says whether they are editing or reviewing, which is the difference between "wait" and "they are answering you right now."
```

---

### P4-R16 — P1 R5: the transaction story

**Target**: P1, §3 R5's replacement markdown.

**(a) Anchor** (line 639, unique substring): `` · **`acquire_editor_tx`** (the lease's conditional UPDATE + the resume rebase, in one unit — so nothing can edit while a stale draft is being invalidated) · ``

Replace with:

```markdown
 · **`acquire_editor_tx(job, actor, mode, lease_minutes)`** (the FLOOR's conditional UPDATE — ONE predicate serving BOTH doors, `editing` and `reviewing`, so two simultaneous acquisitions in different modes cannot both win — plus the resume rebase, in one unit, so nothing can edit while a stale draft is being invalidated) · 
```

**(b) Anchor** (line 639, unique substring): `Two INTERNAL helpers are called only from inside those functions and are not RPC-exposed: `section_place` (intent → position, with the order-preserving tier re-space) and `truth_snapshot` (the comparable state of one target).`

Replace with:

```markdown
**FOUR** INTERNAL helpers are called only from inside those functions and are not RPC-exposed: `section_place` (intent → position, with the order-preserving tier re-space), `truth_snapshot` (the comparable state of one target), `comparable` (strips the server-managed keys before any equality test) and `apply_target` (writes ONE target to truth and appends ONE event). *(This CORRECTS a defect in the original block, which said two here, three in R10(a), while R10(f)'s lockdown revokes four. Four is right.)*
```

---

### P4-R17 — P1 R7: helper contracts

**Target**: P1, §3 R7's replacement markdown.

**Anchor** (line 663, unique substring): `` / `TARGET_KINDS` / `comparableKeys(kind)` / `leaseExpiresAt()` / ``

Replace with:

```markdown
 / `TARGET_KINDS` / `EDITOR_MODES` (`['editing','reviewing']` — the floor's two modes, design pass P4) / `comparableKeys(kind)` / `leaseExpiresAt()` / 
```

---

### P4-R18 — P1 R10(b): the SQLSTATE sentence

**Target**: P1, §3 R10(b)'s replacement markdown.

**Anchor** (line 791, unique substring): `` · `P409V` → 409 `review_first` · `P409W` → 409 `awaiting_their_review` · `P409U` → 409 `unsent_changes` ``

Replace with:

```markdown
 · `P409V` → 409 `review_first` · `P409U` → 409 `unsent_changes`
```

**And in the same sentence**, anchor (unique substring): `(`P409R` → `409 no_rejectable_change` is RETIRED with `review_reject_tx`.)`

Replace with:

```markdown
(`P409R` → `409 no_rejectable_change` is RETIRED with `review_reject_tx`; **`P409W` → `409 awaiting_their_review` is RETIRED with N7(a)** — design pass P4 — so the custom set is **FIFTEEN**.)
```

---

### P4-R19 — P1 R10(c): the DDL gains `edit_lock_mode` and two item columns

**Target**: P1, §3 R10(c)'s inserted SQL.

**(a) Anchor** (lines 812–814, three consecutive lines, unique):

```sql
alter table jobs add column edit_lock_by text check (edit_lock_by in ('admin','client'));
alter table jobs add column edit_lock_acquired_at timestamptz;
alter table jobs add column edit_lock_expires_at timestamptz;
```

Replace with:

```sql
alter table jobs add column edit_lock_by text check (edit_lock_by in ('admin','client'));
-- The MODE is what makes one column pair a two-door mutex (design pass P4). Opening
-- the EDITOR takes the floor in 'editing'; opening a REVIEW takes it in 'reviewing';
-- either excludes the other party entirely, and both go through the SAME conditional
-- UPDATE, so two simultaneous acquisitions in different modes cannot both win. A
-- second lock column would have been two acquisitions a builder must remember to
-- check against each other — which is the check-then-act this design exists to avoid.
alter table jobs add column edit_lock_mode text
  check (edit_lock_mode in ('editing','reviewing'));
alter table jobs add column edit_lock_acquired_at timestamptz;
alter table jobs add column edit_lock_expires_at timestamptz;
-- Holder and mode are one fact and must never disagree. jobs is EMPTY (Slice 0 shipped
-- the schema; no job has ever been created), so a table CHECK is free to add here.
alter table jobs add constraint jobs_edit_lock_mode_paired
  check ((edit_lock_by is null) = (edit_lock_mode is null));
```

**(b) Anchor** (lines 873–877, five consecutive lines inside `create table change_items`, unique opener): `  note text,                                   -- the author's OPTIONAL post-it`

Replace those five lines — through `  verdict_at timestamptz,` — with:

```sql
  note text,                                   -- the author's OPTIONAL post-it
  -- WHAT TRUTH THIS ITEM EXPECTS TO FIND (design pass P4). A package's author may go
  -- back and revise it after FINALIZE, so ONE set can hold items already written to
  -- truth beside items staged since. `before` is NEVER re-derived — it is the diff
  -- origin the reviewer reads, written once at first touch. These two say what the
  -- LAST apply left in truth, so the staleness check has an exact per-item reference:
  --   expected := case when applied_at is null then before else applied_state end
  -- applied_state is legitimately NULL for an applied removal, which is why the
  -- "has it been applied" bit is a separate timestamp rather than a null test.
  applied_at timestamptz,
  applied_state jsonb,
  verdict text check (verdict in ('approve','reject','propose')),
  verdict_note text,                           -- REQUIRED on every verdict
  proposed jsonb,                              -- the reviewer's counter-value (verdict='propose')
  verdict_at timestamptz,
```

*(The three lines between `note` and `verdict_at` in the original — `verdict`, `verdict_note`, `proposed` — are carried through unchanged above; the block replaces the contiguous run so the two new columns land in one edit.)*

---

### P4-R20 — P1 R10(d): `acquire_editor_tx`, replaced wholesale

**Target**: P1, §3 R10(d)'s SQL.

**Anchor** — the entire function block, from its header comment (line 1204, unique): `-- acquire_editor_tx: MAKE CHANGES. The lease's conditional UPDATE and the resume` through the `end $$;` that closes it (line 1303), i.e. everything up to the `-- ---------------------------------------------------------------------------` divider that introduces `describe_change_set_tx`.

Replace that entire block with:

```sql
-- ---------------------------------------------------------------------------
-- acquire_editor_tx: the FLOOR's ONE acquisition, serving BOTH doors.
--   p_mode = 'editing'   -> MAKE CHANGES (open-editor)
--   p_mode = 'reviewing' -> REVIEW       (open-review)
-- The conditional UPDATE and the resume REBASE in ONE unit, so nothing can be
-- editing while a stale draft is invalidated. Because both modes go through the
-- SAME predicate on the SAME row, two simultaneous acquisitions in DIFFERENT
-- modes cannot both win — which is exactly what two independent lock columns
-- would have got wrong (design pass P4 F1).
--
-- GUARD ORDER IS LOAD-BEARING (P4 F7): job exists (P0404) -> writable window
-- (P0423) -> THE FLOOR (P409B) -> the mode-specific package clause -> the UPDATE.
-- The floor comes FIRST because "someone is standing on it, here is when it
-- frees" is the actionable fact in every collision, in both directions:
--   · the AUTHOR asking to edit while the reviewer reads   -> P409B mode=reviewing
--   · the REVIEWER asking to edit while the author revises -> P409B mode=editing
-- Sean, 2026-07-30: "If the original editor wants to make changes but the party
-- who is reviewing the changes is already looking at them, the editor would be
-- locked, for this same reason."
--
-- THE AUTHOR OF A SUBMITTED PACKAGE IS NOT LOCKED OUT (P4 F2 — this REVERSES the
-- original N7(a) and its P409W). Their submitted package IS the working set and
-- STAYS 'submitted': the reviewer's obligation never lapses and the notification
-- already sent is never made a lie. The REVIEWER still cannot take the editing
-- floor while a package awaits them (P409V, N7(b), re-argued in P4 F6).
--
-- The rebase drops every item whose EXPECTED truth (applied_state when applied,
-- else before) no longer matches and NAMES it; if that empties an 'open' set the
-- set is DELETED. A 'submitted' set is NEVER deleted by the rebase — it is
-- transmitted history. Nothing is ever merged — see the design pass N4.
-- Returns jsonb: { editor:{held_by,mode,acquired_at,expires_at}, change_set:{…}|null,
--                  stale_dropped: [{kind,key,reason}], set_discarded: boolean }
-- ---------------------------------------------------------------------------
create or replace function public.acquire_editor_tx(
  p_job_id text, p_actor text, p_mode text, p_lease_minutes int
) returns jsonb
language plpgsql
set search_path = public
as $$
declare
  v_job jobs%rowtype; v_sub change_sets%rowtype; v_set change_sets%rowtype;
  v_it change_items%rowtype; v_truth jsonb; v_expected jsonb;
  v_dropped jsonb := '[]'::jsonb; v_discarded boolean := false; v_left int;
begin
  if p_actor not in ('admin','client') then
    raise exception 'acquire_editor_tx: bad actor %', p_actor;
  end if;
  if p_mode not in ('editing','reviewing') then
    raise exception 'acquire_editor_tx: bad mode %', p_mode;
  end if;
  select * into v_job from jobs where id = p_job_id for update;
  if not found then
    raise exception 'acquire_editor_tx: job % not found', p_job_id using errcode = 'P0404';
  end if;
  if v_job.status not in ('draft','negotiating','agreed') then
    raise exception 'acquire_editor_tx: edit-locked (status %)', v_job.status
      using errcode = 'P0423';
  end if;

  -- 1. THE FLOOR, first (P4 F7). Either mode excludes the other party.
  if v_job.edit_lock_by is not null
     and v_job.edit_lock_by <> p_actor
     and v_job.edit_lock_expires_at > now() then
    raise exception 'acquire_editor_tx: floor held by % (%)',
      v_job.edit_lock_by, v_job.edit_lock_mode using errcode = 'P409B';
  end if;

  -- 2. The mode-specific package clause.
  select * into v_sub from change_sets
    where job_id = p_job_id and state = 'submitted';
  if p_mode = 'editing' then
    -- N7(b) STANDS: the reviewer answers before they edit. N7(a) is GONE: the
    -- author may go back, and their submitted package becomes the working set.
    if found and v_sub.author <> p_actor then
      raise exception 'acquire_editor_tx: review their changes first'
        using errcode = 'P409V';
    end if;
  else
    -- 'reviewing' is available only to the reviewer of an outstanding package.
    -- 404, existence-hiding, exactly as everywhere else.
    if not found or v_sub.author = p_actor then
      raise exception 'acquire_editor_tx: no review for you here' using errcode = 'P0404';
    end if;
  end if;

  -- 3. The acquisition. Still ONE conditional UPDATE, never check-then-act.
  update jobs set edit_lock_by = p_actor,
                  edit_lock_mode = p_mode,
                  edit_lock_acquired_at = now(),
                  edit_lock_expires_at  = now() + make_interval(mins => p_lease_minutes)
    where id = p_job_id
      and (edit_lock_by is null or edit_lock_by = p_actor or edit_lock_expires_at <= now())
    returning * into v_job;
  if not found then                       -- lost the race to a concurrent acquire
    raise exception 'acquire_editor_tx: floor just taken' using errcode = 'P409B';
  end if;

  -- 4. The working set + the rebase. For 'reviewing' the working set is the
  --    package under review and there is nothing of the caller's to rebase.
  if p_mode = 'reviewing' then
    v_set := v_sub;
  else
    select * into v_set from change_sets
      where job_id = p_job_id and author = p_actor
        and state in ('open','submitted') for update;
    if found then
      for v_it in select * from change_items where change_set_id = v_set.id order by seq loop
        v_truth := truth_snapshot(p_job_id, v_it.target_kind, v_it.target_key);
        v_expected := case when v_it.applied_at is null then v_it.before
                           else v_it.applied_state end;
        if v_it.applied_at is null and v_it.op = 'add' then
          if v_truth is not null then
            v_dropped := v_dropped || jsonb_build_object('kind', v_it.target_kind,
                           'key', v_it.target_key, 'reason', 'target_exists');
            delete from change_items where id = v_it.id;
          end if;
        elsif v_expected is null and v_truth is null then
          null;                            -- an applied removal, still removed: fine
        elsif v_truth is null then
          v_dropped := v_dropped || jsonb_build_object('kind', v_it.target_kind,
                         'key', v_it.target_key, 'reason', 'target_gone');
          delete from change_items where id = v_it.id;
        elsif comparable(v_it.target_kind, v_expected)
              is distinct from comparable(v_it.target_kind, v_truth) then
          v_dropped := v_dropped || jsonb_build_object('kind', v_it.target_kind,
                         'key', v_it.target_key, 'reason', 'target_moved');
          delete from change_items where id = v_it.id;
        end if;
      end loop;
      select count(*) into v_left from change_items where change_set_id = v_set.id;
      -- Only a NEVER-SENT package can be discarded by the rebase. A submitted one
      -- is history and the reviewer is still pointed at it.
      if v_left = 0 and jsonb_array_length(v_dropped) > 0 and v_set.state = 'open' then
        delete from change_sets where id = v_set.id;   -- items cascade
        v_discarded := true; v_set := null;
      end if;
    end if;
  end if;

  return jsonb_build_object(
    'editor', jsonb_build_object('held_by', v_job.edit_lock_by,
                'mode', v_job.edit_lock_mode,
                'acquired_at', v_job.edit_lock_acquired_at,
                'expires_at', v_job.edit_lock_expires_at),
    'change_set', case when v_set.id is null then null else to_jsonb(v_set) end,
    'stale_dropped', v_dropped,
    'set_discarded', v_discarded);
end $$;
```

---

### P4-R21 — P1 R10(d): `describe_change_set_tx` takes the mode and the working set

**Target**: P1, §3 R10(d)'s SQL.

**(a) Anchor** (lines 1306–1307, two consecutive comment lines, unique): 

```sql
-- describe_change_set_tx: the FIRST modal screen. Creates the caller's open set
-- (name + description are what CREATE it), or updates them on an existing one so
```

Replace with:

```sql
-- describe_change_set_tx: the FIRST modal screen. Creates the caller's open set
-- (name + description are what CREATE it), or updates them on the caller's WORKING
-- set — which may be 'submitted' when its author has gone back to revise it (design
-- pass P4 F2). Revising the name/description of a package you are revising is the
-- point of having named it; the package still cannot be RE-ORDERED (§4), and a
-- reviewer sees the current name because they will be re-notified at re-FINALIZE.
-- Requires the floor in 'editing' mode. Updates them on an existing one so
```

**(b) Anchor** (lines 1326–1328, three consecutive lines, unique by message):

```sql
  if v_job.edit_lock_by is distinct from p_actor or v_job.edit_lock_expires_at <= now() then
    raise exception 'describe_change_set_tx: no live editor lease' using errcode='P409L';
  end if;
```

Replace with:

```sql
  if v_job.edit_lock_by is distinct from p_actor
     or v_job.edit_lock_mode is distinct from 'editing'
     or v_job.edit_lock_expires_at <= now() then
    raise exception 'describe_change_set_tx: no live editing floor' using errcode='P409L';
  end if;
```

**(c) Anchor** (lines 1329–1330, two consecutive lines, unique in this function):

```sql
  select * into v_set from change_sets
    where job_id = p_job_id and author = p_actor and state = 'open' for update;
```

Replace with:

```sql
  select * into v_set from change_sets
    where job_id = p_job_id and author = p_actor
      and state in ('open','submitted') for update;
```

---

### P4-R22 — P1 R10(d): `stage_change_tx` — the mode, the working set, and the two applied-op amendments

**Target**: P1, §3 R10(d)'s SQL. Four edits, none of them structural.

**(a) Anchor** (lines 1382–1384, three consecutive lines, unique by message):

```sql
  if v_job.edit_lock_by is distinct from p_actor or v_job.edit_lock_expires_at <= now() then
    raise exception 'stage_change_tx: no live editor lease' using errcode='P409L';
  end if;
```

Replace with:

```sql
  if v_job.edit_lock_by is distinct from p_actor
     or v_job.edit_lock_mode is distinct from 'editing'
     or v_job.edit_lock_expires_at <= now() then
    raise exception 'stage_change_tx: no live editing floor' using errcode='P409L';
  end if;
```

**(b) Anchor** (lines 1385–1389, five consecutive lines, unique by message):

```sql
  select * into v_set from change_sets
    where job_id = p_job_id and author = p_actor and state = 'open' for update;
  if not found then
    raise exception 'stage_change_tx: no open change set' using errcode='P0404';
  end if;
```

Replace with:

```sql
  -- THE WORKING SET: the caller's set in 'open' OR 'submitted'. At most one exists,
  -- by the two partial unique indexes. 'submitted' means its author has gone back to
  -- revise a package they already sent (design pass P4 F2/F3) — it does NOT reopen,
  -- so the reviewer's obligation never lapses and the email already sent stays true.
  select * into v_set from change_sets
    where job_id = p_job_id and author = p_actor
      and state in ('open','submitted') for update;
  if not found then
    raise exception 'stage_change_tx: no working change set' using errcode='P0404';
  end if;
```

**(c) Anchor** (lines 1409–1417, the op-transition branch's first case, unique opener): `    if v_it.op = 'add' and p_op = 'remove' then`

Replace from that line through its `    end if;` (the line immediately before `    if p_op = 'add' then`) with:

```sql
    if v_it.op = 'add' and p_op = 'remove' then
      if v_it.applied_at is null then
        delete from change_items where id = v_it.id;    -- added then removed = nothing
      else
        -- An APPLIED add: the row EXISTS in truth. Deleting the item here would leave
        -- it standing with nothing in the package pointing at it. Keep the row and let
        -- FINALIZE unwind it: after := null makes the item say nothing against its
        -- null `before`, which PASS 1 turns into a REVERSAL + a drop (P4 F4/F5).
        update change_items set after = null where id = v_it.id;
      end if;
      select count(*) into v_count from change_items where change_set_id = v_set.id;
      update jobs set edit_lock_expires_at = now() + make_interval(mins => p_lease_minutes)
        where id = p_job_id;
      return jsonb_build_object('item', null, 'item_count', v_count,
                                'subsumed_keys', '[]'::jsonb);
    end if;
```

**(d)** Immediately AFTER the `-- op transition table (design pass N3) --------------------------------------` comment line (line 1408, unique), insert:

```sql
    -- P4 amendment: the table below is unchanged EXCEPT for the applied-`add` case in
    -- the branch that follows. An APPLIED `remove` + `set` still becomes a `set` with
    -- `before` unchanged — FINALIZE's state-derived mode (P4 F5) sees truth null and a
    -- non-null target and re-CREATES the row, so "un-delete + edit" works on a package
    -- that has already been sent exactly as it does on one that has not.
```

---

### P4-R23 — P1 R10(d): `unstage_change_tx` — the mode, and RESET on an applied item

**Target**: P1, §3 R10(d)'s SQL.

**(a) Anchor** (lines 1486–1487, two consecutive comment lines, unique):

```sql
-- unstage_change_tx: Sean's sticky-menu RESET, server-side. Deletes the named
-- items from the caller's open set. Requires a live lease. Idempotent.
```

Replace with:

```sql
-- unstage_change_tx: Sean's sticky-menu RESET, server-side — "revert changes they
-- made since this part of the Contract editor UI loaded". Total across both kinds of
-- item (design pass P4 F4): a NEVER-APPLIED item is deleted; an APPLIED item has
-- `after` restored to `applied_state`, which undoes the un-sent revision and leaves
-- the SENT change standing. Deleting an applied item would silently orphan a truth
-- change, so it is never done here — and the `removed` count reports the truth, not
-- an echo of the request. Requires the floor in 'editing' mode. Idempotent.
```

**(b) Anchor** (lines 1501–1503, three consecutive lines, unique by message):

```sql
  if v_job.edit_lock_by is distinct from p_actor or v_job.edit_lock_expires_at <= now() then
    raise exception 'unstage_change_tx: no live editor lease' using errcode='P409L';
  end if;
```

Replace with:

```sql
  if v_job.edit_lock_by is distinct from p_actor
     or v_job.edit_lock_mode is distinct from 'editing'
     or v_job.edit_lock_expires_at <= now() then
    raise exception 'unstage_change_tx: no live editing floor' using errcode='P409L';
  end if;
```

**(c) Anchor** (lines 1504–1511, eight consecutive lines, unique opener): `  select * into v_set from change_sets`  — the one inside `unstage_change_tx`, identified by the `unstage_change_tx: no open change set` message two lines below it.

Replace from that line through `  select count(*) into v_removed from d;` with:

```sql
  select * into v_set from change_sets
    where job_id = p_job_id and author = p_actor
      and state in ('open','submitted') for update;
  if not found then
    raise exception 'unstage_change_tx: no working change set' using errcode='P0404';
  end if;
  -- APPLIED items: revert the un-sent revision, keep the sent change.
  with r as (update change_items set after = applied_state
               where change_set_id = v_set.id and id = any(p_item_ids)
                 and applied_at is not null returning 1)
  select count(*) into v_removed from r;
  -- NEVER-APPLIED items: nothing was transmitted, so the row goes.
  with d as (delete from change_items
               where change_set_id = v_set.id and id = any(p_item_ids)
                 and applied_at is null returning 1)
  select v_removed + count(*) into v_removed from d;
```

---

### P4-R24 — P1 R10(d): `discard_change_set_tx` — the mode, and open-only

**Target**: P1, §3 R10(d)'s SQL.

**(a) Anchor** (lines 1519–1521, three consecutive comment lines, unique):

```sql
-- discard_change_set_tx: DISCARD EDITS. Hard-deletes the set and its items and
-- releases the lease. Writes NO event — nothing was ever transmitted, and a draft
-- nobody saw is not history. "Discard = no changes to the contract."
```

Replace with:

```sql
-- discard_change_set_tx: DISCARD EDITS. Hard-deletes the set and its items and
-- releases the floor. Writes NO event — nothing was ever transmitted, and a draft
-- nobody saw is not history. "Discard = no changes to the contract."
-- AVAILABLE ONLY ON A NEVER-SENT PACKAGE (state = 'open', design pass P4 F3): that
-- sentence is TRUE of an unsent draft and would be a LIE about a transmitted one.
-- A submitted package the author is revising 404s here and the affordance is absent
-- from the surface; the route out of a transmitted package is to revise it, or to
-- let the reviewer reject it, which restores every value with a note.
```

**(b) Anchor** (lines 1534–1536, three consecutive lines, unique by message):

```sql
  if v_job.edit_lock_by is distinct from p_actor or v_job.edit_lock_expires_at <= now() then
    raise exception 'discard_change_set_tx: no live editor lease' using errcode='P409L';
  end if;
```

Replace with:

```sql
  if v_job.edit_lock_by is distinct from p_actor
     or v_job.edit_lock_mode is distinct from 'editing'
     or v_job.edit_lock_expires_at <= now() then
    raise exception 'discard_change_set_tx: no live editing floor' using errcode='P409L';
  end if;
```

**(c) Anchor** (lines 1544–1546, three consecutive lines, unique in this function): 

```sql
  update jobs set edit_lock_by = null, edit_lock_acquired_at = null,
                  edit_lock_expires_at = null
    where id = p_job_id;
```

Replace with:

```sql
  update jobs set edit_lock_by = null, edit_lock_mode = null,
                  edit_lock_acquired_at = null, edit_lock_expires_at = null
    where id = p_job_id;
```

*(⚠ **This three-line shape recurs.** It appears in `discard_change_set_tx`, in `finalize_change_set_tx`, and in `close_review_tx`'s `else` branch. **P4-R24(c) applies ONLY to the copy inside `discard_change_set_tx`**, identified by the `select count(*) into v_n from change_items` line above it. The other two are carried inside P4-R25's and P4-R26's replacement text and must not be edited separately.)*

---

### P4-R25 — P1 R10(d): `finalize_change_set_tx`, replaced wholesale

**Target**: P1, §3 R10(d)'s SQL.

**Anchor** — the entire function block, from its header comment (line 1551, unique): `-- finalize_change_set_tx: THE HARD SUBMISSION GATE and the ONLY write to truth.` through the `end $$;` that closes it (line 1688), i.e. everything up to the `-- ---------------------------------------------------------------------------` divider that introduces `close_review_tx`.

Replace that entire block with:

```sql
-- ---------------------------------------------------------------------------
-- finalize_change_set_tx: THE HARD SUBMISSION GATE and the ONLY write to truth.
-- One transaction: guards · staleness (fail-loud P409S) · net-nothing pass ·
-- apply-what-moved in seq order with its content event · deposit cardinality ·
-- changes_submitted · state · floor release + the ninth transition.
--
-- IT SERVES BOTH A FIRST SEND AND A RE-SEND (design pass P4 F5). The author of a
-- submitted package may go back and revise it (P4 F2); the package STAYS
-- 'submitted' throughout, so the working set here is the caller's set in 'open'
-- OR 'submitted'. A re-send re-stamps submitted_at and re-notifies, and the
-- returned `revised` flag is what lets the email lead with it.
--
-- EVERY PER-ITEM DECISION USES THE PER-ITEM TRUTH REFERENCE (P4 F4):
--   expected := case when applied_at is null then before else applied_state end
-- because one set can now hold items already written to truth beside items staged
-- since. `before` is never re-derived: it is the diff origin the reviewer reads.
--
-- THE NET-NOTHING TEST IS `after == before`, not `after == truth`. For a
-- never-applied, non-stale item those are the same test; for an applied one only
-- the first is right. An item that has come to say nothing is REVERSED in truth
-- (its ordinary content event — never a *_rejected type, which belongs to the
-- reviewer) and dropped from the package. That is how an author takes one change
-- back out of several, and it falls out of ordinary editing: they type the old
-- value.
--
-- THE APPLY MODE IS DERIVED FROM THE STATES, NOT FROM `op` — the only formulation
-- that survives revision. truth null + target set -> create; truth set + target
-- null -> delete; both set -> write; BOTH NULL -> SKIP. That last row is not a
-- nicety: reverting an added parent cascades its added children away, and their
-- own reversals then find nothing on either side and skip instead of raising.
--
-- POST-CONDITION, and F10 rests on it: every item still in the set has
-- applied_at IS NOT NULL.
--
-- THIS FUNCTION IS THE SOLE OWNER OF TRANSITION 4 (agreed -> negotiating).
-- Returns jsonb: { status, change_set:{…}, item_count, revised, events:[…] }
-- ---------------------------------------------------------------------------
create or replace function public.finalize_change_set_tx(
  p_job_id text, p_actor text
) returns jsonb
language plpgsql
set search_path = public
as $$
declare
  v_job jobs%rowtype; v_set change_sets%rowtype; v_it change_items%rowtype;
  v_truth jsonb; v_expected jsonb; v_target jsonb;
  v_stale int := 0; v_count int; v_deposits int;
  v_applied int := 0; v_reversed int := 0; v_revised boolean;
  v_meta jsonb; v_ev jsonb; v_events jsonb := '[]'::jsonb;
  v_mode text; v_type text; v_new_status text; v_final_state text;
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
  if v_job.edit_lock_by is distinct from p_actor
     or v_job.edit_lock_mode is distinct from 'editing'
     or v_job.edit_lock_expires_at <= now() then
    raise exception 'finalize: no live editing floor' using errcode='P409L';
  end if;
  select * into v_set from change_sets
    where job_id = p_job_id and author = p_actor
      and state in ('open','submitted') for update;
  if not found then
    raise exception 'finalize: no working change set' using errcode='P0404';
  end if;
  v_revised := v_set.submitted_at is not null;   -- read BEFORE the re-stamp below

  -- PASS 1 — staleness (fail loud; should never fire, the floor was held) and the
  -- net-nothing pass. An item that says nothing is dropped if it was never sent,
  -- and MARKED for reversal if it was (marked by after := before, which PASS 2
  -- reads as "write `before` back", then removes).
  for v_it in select * from change_items where change_set_id = v_set.id order by seq loop
    v_truth    := truth_snapshot(p_job_id, v_it.target_kind, v_it.target_key);
    v_expected := case when v_it.applied_at is null then v_it.before
                       else v_it.applied_state end;
    if v_it.applied_at is null and v_it.op = 'add' then
      if v_truth is not null then v_stale := v_stale + 1; end if;
    elsif v_expected is null and v_truth is null then
      null;                                  -- an applied removal, still removed
    elsif v_truth is null then
      v_stale := v_stale + 1;
    elsif comparable(v_it.target_kind, v_expected)
          is distinct from comparable(v_it.target_kind, v_truth) then
      v_stale := v_stale + 1;
    elsif comparable(v_it.target_kind, v_it.after)
          is not distinct from comparable(v_it.target_kind, v_it.before) then
      if v_it.applied_at is null then
        delete from change_items where id = v_it.id;
      else
        v_reversed := v_reversed + 1;        -- PASS 2 writes `before` back, then drops
      end if;
    end if;
  end loop;
  if v_stale > 0 then
    raise exception 'finalize: stale draft (% items)', v_stale using errcode='P409S';
  end if;

  -- PASS 2 — apply in seq order, ONLY where truth would actually move. A re-send of
  -- a four-item package with one revision therefore emits ONE event, not four.
  for v_it in select * from change_items where change_set_id = v_set.id order by seq loop
    v_target := case when comparable(v_it.target_kind, v_it.after)
                          is not distinct from comparable(v_it.target_kind, v_it.before)
                     then v_it.before          -- a reversal: put the original back
                     else v_it.after end;
    v_truth  := truth_snapshot(p_job_id, v_it.target_kind, v_it.target_key);
    if comparable(v_it.target_kind, v_target)
       is not distinct from comparable(v_it.target_kind, v_truth) then
      v_mode := null;                          -- already there (incl. both-null): skip
    elsif v_truth is null then
      v_mode := 'create';
    elsif v_target is null then
      v_mode := 'delete';
    else
      v_mode := 'write';
    end if;

    if v_mode is not null then
      v_meta := jsonb_build_object('change_set_id', v_set.id)
                || case when v_it.note is null then '{}'::jsonb
                        else jsonb_build_object('note', v_it.note) end;
      v_type := case v_it.target_kind
                  when 'field'   then 'field_changed'
                  when 'money'   then 'money_changed'
                  when 'title'   then 'title_changed'
                  when 'section' then case v_mode when 'create' then 'section_added'
                                                  when 'delete' then 'section_deleted'
                                                  else 'section_changed' end
                  else                case v_mode when 'delete' then 'payment_deleted'
                                                  else 'payment_upserted' end
                end;
      v_ev := apply_target(p_job_id, p_actor, v_it.target_kind, v_it.target_key,
                           v_mode, v_target, v_type, v_meta);
      v_events := v_events || v_ev;
      v_applied := v_applied + 1;
    end if;

    if comparable(v_it.target_kind, v_it.after)
       is not distinct from comparable(v_it.target_kind, v_it.before) then
      delete from change_items where id = v_it.id;   -- it says nothing; it leaves
    else
      update change_items set applied_at = now(), applied_state = v_it.after
        where id = v_it.id;
    end if;
  end loop;

  select count(*) into v_count from change_items where change_set_id = v_set.id;
  -- "This send would say nothing." Three arithmetics, one meaning (P4 F5). The third
  -- — reversals that would empty a transmitted package — rolls the whole transaction
  -- back, so truth is left exactly as last sent: a transmitted package is not
  -- withdrawable (see the design pass §4).
  if v_count = 0 or (v_applied = 0 and v_reversed = 0) then
    raise exception 'finalize: nothing to send' using errcode='P422E';
  end if;

  select count(*) into v_deposits from payment_requests
    where job_id = p_job_id and kind = 'deposit' and status <> 'void';
  if v_deposits > 1 then
    raise exception 'finalize: two booking payments' using errcode='P409D';
  end if;

  insert into events (job_id, actor, type, payload)
    values (p_job_id, p_actor, 'changes_submitted',
            jsonb_build_object('change_set_id', v_set.id, 'name', v_set.name,
                               'description', v_set.description, 'item_count', v_count,
                               'revised', v_revised));

  v_final_state := case when v_job.status = 'draft' then 'closed' else 'submitted' end;
  update change_sets set state = v_final_state, submitted_at = now(),
         closed_at = case when v_final_state = 'closed' then now() else null end
    where id = v_set.id returning * into v_set;

  update jobs set edit_lock_by = null, edit_lock_mode = null,
                  edit_lock_acquired_at = null, edit_lock_expires_at = null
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
                            'item_count', v_count, 'revised', v_revised,
                            'events', v_events);
end $$;
```

---

### P4-R26 — P1 R10(d): `close_review_tx` — the reviewing floor, the applied-only walk, and the cleanup

**Target**: P1, §3 R10(d)'s SQL. Five edits.

**(a) Anchor** (lines 1691–1702, the header comment block, unique opener): `-- close_review_tx: the review's SEND button. Every verdict must already be`

Replace from that line through `-- Cannot revert `agreed`: a job carrying a submitted set is never `agreed`.` with:

```sql
-- close_review_tx: the review's SEND button. Requires the FLOOR in 'reviewing'
-- mode (design pass P4 F8) — the same guard, the same P409L, and the same "your
-- review session timed out; your verdicts are saved" recovery a staging call has.
-- Every verdict must already be recorded (P409I names the stragglers) and the
-- closing message is required (P422R). Applies every effect in seq order, writes
-- the message, flips the set to closed, emits ONE change_set_reviewed, and
-- resolves the exclusive terminal toggle: 'edit' CONVERTS the floor from
-- 'reviewing' to 'editing' in this transaction so nobody can slip in between;
-- 'approve' releases it and appends the reviewer's `agreed`.
--
-- THE WALK IS OVER APPLIED ITEMS ONLY (P4 F10). A package's author may go back and
-- stage revisions the reviewer has never been shown; asking a reviewer to answer a
-- change that is not in the document would be incoherent, and P409I would name an
-- item they cannot see. So the completeness check and the effect loop both filter
-- on applied_at IS NOT NULL, and this function CLEANS UP first: every un-sent
-- revision is reverted (after := applied_state) and every never-applied item is
-- deleted, so the package that lands in history is exactly the one that was
-- answered. Those un-sent revisions are DISCARDED, not named — see F10 for the
-- reasoning and the one-line reversal.
--
-- Effects: approve = nothing (already in truth, already evented at FINALIZE) ·
-- reject = restore `before` · propose = write `proposed`. Rejecting a staged
-- section DELETE re-inserts the row AND its snapshotted children (B2 fold 5's
-- RUN-GREEN restore, harvested); rejecting a staged section ADD deletes it.
-- Cannot revert `agreed`: a job carrying a submitted set is never `agreed`.
```

**(b) Anchor** (lines 1730–1732, three consecutive lines, unique by message):

```sql
  if v_job.status not in ('draft','negotiating','agreed') then
    raise exception 'close_review: edit-locked (status %)', v_job.status using errcode='P0423';
  end if;
```

Replace with:

```sql
  if v_job.status not in ('draft','negotiating','agreed') then
    raise exception 'close_review: edit-locked (status %)', v_job.status using errcode='P0423';
  end if;
  if v_job.edit_lock_by is distinct from p_actor
     or v_job.edit_lock_mode is distinct from 'reviewing'
     or v_job.edit_lock_expires_at <= now() then
    raise exception 'close_review: no live reviewing floor' using errcode='P409L';
  end if;
```

**(c) Anchor** (lines 1738–1742, five consecutive lines, unique by message):

```sql
  select count(*) into v_missing from change_items
    where change_set_id = v_set.id and verdict is null;
  if v_missing > 0 then
    raise exception 'close_review: % items unreviewed', v_missing using errcode='P409I';
  end if;
```

Replace with:

```sql
  -- CLEANUP FIRST (P4 F10): the closed package must contain exactly what was
  -- answered. Un-sent revisions revert; never-applied items go.
  update change_items set after = applied_state
    where change_set_id = v_set.id and applied_at is not null
      and after is distinct from applied_state;
  delete from change_items
    where change_set_id = v_set.id and applied_at is null;
  select count(*) into v_missing from change_items
    where change_set_id = v_set.id and applied_at is not null and verdict is null;
  if v_missing > 0 then
    raise exception 'close_review: % items unreviewed', v_missing using errcode='P409I';
  end if;
```

**(d) Anchor** (line 1744, unique in this function — the effect loop's opener, distinguished from `finalize`'s by the `v_meta := jsonb_build_object('change_set_id', v_set.id, 'reviewed_item_id', v_it.id)` line beneath it):

```sql
  for v_it in select * from change_items where change_set_id = v_set.id order by seq loop
```

Replace with:

```sql
  for v_it in select * from change_items
                where change_set_id = v_set.id and applied_at is not null
                order by seq loop
```

**(e) Anchor** (lines 1796–1806, the terminal toggle, unique opener): `  if p_next = 'edit' then`

Replace from that line through its closing `  end if;` with:

```sql
  if p_next = 'edit' then
    -- The A toggle is a MODE CONVERSION, which is what it always wanted to be:
    -- the reviewer keeps the floor and steps from 'reviewing' into 'editing'
    -- inside this transaction, so nobody can slip in between (P4 F8).
    update jobs set edit_lock_by = p_actor, edit_lock_mode = 'editing',
                    edit_lock_acquired_at = now(),
                    edit_lock_expires_at = now() + make_interval(mins => p_lease_minutes)
      where id = p_job_id returning * into v_job;
  else
    update jobs set edit_lock_by = null, edit_lock_mode = null,
                    edit_lock_acquired_at = null, edit_lock_expires_at = null
      where id = p_job_id returning * into v_job;
    insert into events (job_id, actor, type, payload)
      values (p_job_id, p_actor, 'agreed', '{}'::jsonb);
  end if;
```

**(f) Anchor** (line 1811, unique in this function): `    'editor', jsonb_build_object('held_by', v_job.edit_lock_by,`

Replace that line and the one after it (`                'expires_at', v_job.edit_lock_expires_at),`) with:

```sql
    'editor', jsonb_build_object('held_by', v_job.edit_lock_by,
                'mode', v_job.edit_lock_mode,
                'expires_at', v_job.edit_lock_expires_at),
```

---

### P4-R27 — P1 R10(d): `apply_target` keeps R0's reparent-to-top promise

**Target**: P1, §3 R10(d)'s SQL. **This is a defect fix, not a floor change** — see structural finding (4). R0 promises that a rejected section delete whose recorded parent is gone *"restore[s] at top level with `reparented_to_top: true` rather than failing"*, and the code raises `P0422` instead while `v_reparented` is declared, tested, and never assigned. This pass's revision path (P4-R25's `create` mode) reaches the same branch, so the pair cannot be left standing.

**Anchor** (lines 1015–1022, eight consecutive lines, unique opener): `    v_parent := p_state->>'parent_key';`

Replace from that line through the `    end if;` that closes the parent check (the line immediately before `    v_has_after := p_state ? 'after_key';`) with:

```sql
    v_parent := p_state->>'parent_key';
    if v_parent is not null then
      select * into v_parentrow from contract_sections
        where job_id = p_job_id and section_key = v_parent;
      if not found then
        -- RESTORE RESCUE (R0's fold-5 harvest, now actually implemented): the
        -- recorded parent has since been deleted. A raise here would strand the
        -- snapshot permanently, so the section comes back at TOP LEVEL and the
        -- event says so. Only a MISSING parent is rescued — a parent that exists
        -- but is itself nested would break the 2-tier rule and still raises.
        v_parent := null; v_reparented := true;
      elsif v_parentrow.parent_key is not null then
        raise exception 'apply_target: invalid parent %', v_parent using errcode = 'P0422';
      end if;
    end if;
```

---

### P4-R28 — P1 R10(e): `cancel_job_tx` clears the mode

**Target**: P1, §3 R10(e)'s replacement SQL.

**Anchor** (unique substring inside R10(e)'s replacement text): 

```sql
  update jobs set status = 'cancelled',
                  edit_lock_by = null, edit_lock_acquired_at = null,
                  edit_lock_expires_at = null                 -- a terminal job holds no editor
    where id = p_job_id;
```

Replace with:

```sql
  update jobs set status = 'cancelled',
                  edit_lock_by = null, edit_lock_mode = null,
                  edit_lock_acquired_at = null,
                  edit_lock_expires_at = null                 -- a terminal job holds no floor
    where id = p_job_id;
```

---

### P4-R29 — P1 R10(f): the lockdown block, one signature

**Target**: P1, §3 R10(f)'s replacement SQL.

**(a) Anchor** (lines 1848–1849, two consecutive lines, unique):

```sql
revoke execute on function public.acquire_editor_tx(text, text, int)
  from public, anon, authenticated;
```

Replace with:

```sql
revoke execute on function public.acquire_editor_tx(text, text, text, int)
  from public, anon, authenticated;
```

**(b) Anchor** (line 1865, unique): `grant execute on function public.acquire_editor_tx(text, text, int) to service_role;`

Replace with:

```sql
grant execute on function public.acquire_editor_tx(text, text, text, int) to service_role;
```

---

### P4-R30 — P1 R10(g): the rollback

**Target**: P1, §3 R10(g)'s replacement SQL.

**(a) Anchor** (line 1890, unique): `drop function if exists public.acquire_editor_tx(text, text, int);`

Replace with:

```sql
drop function if exists public.acquire_editor_tx(text, text, text, int);
```

**(b) Anchor** (line 1898, unique): `alter table jobs drop column if exists edit_lock_by;`

Replace that line with:

```sql
alter table jobs drop constraint if exists jobs_edit_lock_mode_paired;
alter table jobs drop column if exists edit_lock_by;
alter table jobs drop column if exists edit_lock_mode;
```

---

### P4-R31 — P1 R10(h): the commit message

**Target**: P1, §3 R10(h)'s replacement string.

**Anchor** (unique substring): `+ the jobs editor lease + DROP pending_review_by x2`

Replace with:

```
+ the jobs editor floor (by/mode/acquired/expires + the paired CHECK) + DROP pending_review_by x2
```

---

### P4-R32 — P1 R11: §1.2.1 import contracts

**Target**: P1, §3 R11's replacement text.

**Anchor** (line 1963, unique): `TARGET_KINDS: readonly ['field','section','money','title','payment']`

Replace with:

```ts
TARGET_KINDS: readonly ['field','section','money','title','payment']
EDITOR_MODES: readonly ['editing','reviewing']   // the floor's two modes (design pass P4)
type EditorMode = 'editing' | 'reviewing'
```

---

### P4-R33 — P1 R12(d): `mapDbError` loses `P409W`

**Target**: P1, §3 R12(d)'s replacement TypeScript.

**Anchor** (line 2083, the whole line, unique): `  if (e?.code === 'P409W') return { status: 409, body: { error: 'awaiting_their_review' } };`

**DELETE that line.** `409 awaiting_their_review` is retired with N7(a) (design pass P4 F2) and no function raises `P409W`. The custom set is **fifteen**.

---

### P4-R34 — P1 R12(a)(e): the header and the dispatcher

**Target**: P1, §3 R12's replacement TypeScript.

**(a) Anchor** (line 2004, unique): `// api/jobs.ts — Slice 1: jobs + negotiation. 21 actions.`

Replace that line and the four beneath it (through `//   close-review (§1.2.10).`) with:

```ts
// api/jobs.ts — Slice 1: jobs + negotiation. 25 actions (24 dispatcher cases + `get`,
// which is routed before the switch because it is the one GET).
// The contract-editing spine (design pass v8.4.3): the seven content-write actions
// STAGE into the caller's working change set; finalize-changes is the SOLE writer of
// truth and the SOLE owner of transition 4.
// The editor FLOOR (design pass P4): ONE mutex on the job, held in ONE of two modes —
// `editing` (open-editor) or `reviewing` (open-review) — either excluding the other
// party entirely. release-editor is the exit from either.
// Phase 1.2 authors: get, list, create, open-to-client, update-fields, agree,
//   add-section, update-section, delete-section, and the spine actions —
//   open-editor, open-review, keep-editor, release-editor, describe-change-set,
//   unstage-change, finalize-changes, discard-changes, remind, get-change-set,
//   record-verdict, close-review (§1.2.10).
```

**(b) Anchor** (lines 2106–2107, two consecutive lines, unique):

```ts
      case 'open-editor':         return await openEditor(req, res);
      case 'keep-editor':         return await keepEditor(req, res);
```

Replace with:

```ts
      case 'open-editor':         return await openEditor(req, res);
      case 'open-review':         return await openReview(req, res);
      case 'keep-editor':         return await keepEditor(req, res);
      case 'release-editor':      return await releaseEditor(req, res);
```

---

### P4-R35 — P1 R13: `jobs.get` — `editor.mode`, the working `draft_set`, and the applied counts

**Target**: P1, §3 R13.

**(a) Anchor** — inside R13(a)'s replacement markdown, unique substring: `**`editor`** `{ held_by, expires_at, is_me }` — the lease, so the locked-out surface can name the holder and the free-at time`

Replace with:

```markdown
**`editor`** `{ held_by, mode, expires_at, is_me }` — the FLOOR, so the locked-out surface can name the holder, **what they are doing** (`mode` is `editing` or `reviewing` — design pass P4) and the free-at time
```

**(b) Anchor** — inside R13(a)'s replacement markdown, unique substring: `**`draft_set`** `{ change_set_id, name, description, item_count } | null` — **the CALLER'S OWN open set only, never the other party's**`

Replace with:

```markdown
**`draft_set`** `{ change_set_id, name, description, item_count, state, unsent_count } | null` — **the CALLER'S OWN WORKING set when it has something un-sent in it, never the other party's**: their `open` set, or their `submitted` set while they hold un-sent revisions on it (design pass P4 F15). `null` when there is nothing to resume, which is what drives the resume prompt uniformly across both cases
```

**(c) Anchor** (lines 2175–2178, four consecutive lines, unique):

```ts
  // draft_set is the CALLER'S OWN open set. The other party's unsent draft is
  // invisible, always — nothing was transmitted, so there is nothing to show.
  const mine = sets.find((s: any) => s.state === 'open' && s.author === role) ?? null;
  const counts = await countItems(sb, [submitted?.id, mine?.id].filter(Boolean) as string[]);
```

Replace with:

```ts
  // draft_set is the CALLER'S OWN WORKING set — their `open` set, or their
  // `submitted` set while they hold un-sent revisions on it (design pass P4 F15).
  // The other party's unsent work is invisible, always: nothing was transmitted,
  // so there is nothing to show.
  const mine = sets.find((s: any) =>
    s.author === role && (s.state === 'open' || s.state === 'submitted')) ?? null;
  const counts = await countItems(sb, [submitted?.id, mine?.id].filter(Boolean) as string[]);
```

**(d) Anchor** (lines 2207–2211, five consecutive lines, unique opener): `    editor: {                                  // the lease (design pass v8.4.3)`

Replace with:

```ts
    editor: {                                  // the FLOOR (design pass v8.4.3 / P4)
      held_by: leaseLive ? job.edit_lock_by : null,
      mode: leaseLive ? job.edit_lock_mode : null,   // 'editing' | 'reviewing'
      expires_at: leaseLive ? job.edit_lock_expires_at : null,
      is_me: leaseLive && job.edit_lock_by === role
    },
```

**(e) Anchor** (lines 2225–2228, four consecutive lines, unique opener): `    draft_set: mine ? {`

Replace with:

```ts
    draft_set: (mine && (counts.unsent[mine.id] ?? 0) > 0) ? {
      change_set_id: mine.id, name: mine.name, description: mine.description,
      item_count: counts.applied[mine.id] ?? counts.all[mine.id] ?? 0,
      state: mine.state, unsent_count: counts.unsent[mine.id] ?? 0
    } : null,
```

**(f) Anchor** (lines 2233–2241, the whole `countItems` helper, unique opener): `// Item counts for 0–2 change sets in ONE query — never per-set.`

Replace that helper with:

```ts
// Item counts for 0–2 change sets in ONE query — never per-set. Three tallies, one
// read (design pass P4 F10/F15): `all` is every row; `applied` is what the REVIEWER
// will walk (a package's author may hold revisions the reviewer has never been shown,
// and asking someone to answer a change that is not in the document is incoherent);
// `unsent` is what its OWN author still has to send — a never-applied item, or an
// applied one whose `after` has moved off `applied_state`.
async function countItems(sb: any, setIds: string[]): Promise<{
  all: Record<string, number>; applied: Record<string, number>;
  unsent: Record<string, number>;
}> {
  const out = { all: {} as Record<string, number>, applied: {} as Record<string, number>,
                unsent: {} as Record<string, number> };
  if (setIds.length === 0) return out;
  const q = await sb.from('change_items')
    .select('change_set_id, applied_at, after, applied_state').in('change_set_id', setIds);
  throwIfError(q.error);
  for (const r of q.data ?? []) {
    out.all[r.change_set_id] = (out.all[r.change_set_id] ?? 0) + 1;
    if (r.applied_at) out.applied[r.change_set_id] = (out.applied[r.change_set_id] ?? 0) + 1;
    const unsent = !r.applied_at
      || JSON.stringify(r.after ?? null) !== JSON.stringify(r.applied_state ?? null);
    if (unsent) out.unsent[r.change_set_id] = (out.unsent[r.change_set_id] ?? 0) + 1;
  }
  return out;
}
```

**(g) Anchor** (line 2215, unique substring): `reminded_at: submitted.reminded_at, item_count: counts[submitted.id] ?? 0,`

Replace with:

```ts
      reminded_at: submitted.reminded_at, item_count: counts.applied[submitted.id] ?? 0,
```

**(h) A pick-list note, appended to R13(d)'s replacement paragraph** (anchor — its final sentence, unique substring): `so the author never learns a verdict before the reviewer presses send.`

Append immediately after it:

```markdown
**One selection note that is easy to miss**: the job row read by `requireJobAccess` must carry all FOUR floor columns (`edit_lock_by`, `edit_lock_mode`, `edit_lock_acquired_at`, `edit_lock_expires_at`) so `leaseIsLive` and the `editor` block can be computed without a second read — and `JOB_KEYS`, the envelope's pick-list, must carry **none** of them. The `editor` block is the only place the floor reaches the wire, and it is computed, never picked. Same discipline as `created_at`.
```

**(i) The `unsent` tally in the `js`/comparison line** — `JSON.stringify` is used above as a total, dependency-free deep-equal over two jsonb values that PostgREST returns as parsed objects with **stable key order per row** (they come from the same `jsonb` column, and `jsonb` normalises key order on write). It is a *display* predicate — it decides whether a resume prompt appears — and never a correctness gate: every authoritative comparison is SQL's `comparable(...) is distinct from`, under the row lock. Stated so nobody upgrades it into a shared helper or downgrades the SQL to match it. **Probe 4 in §5 checks it.**

---

### P4-R36 — P1 R14: `jobs.list` carries `editor_mode`

**Target**: P1, §3 R14.

**(a) Anchor** (line 2265, unique substring): `**PINNED envelope:** `{ jobs: [ { id, title, status, total_cents, updated_at, awaiting_my_review, awaiting_their_review, change_count, editor_held_by, viewer_agreed } ] }`, newest-updated first;`

Replace with:

```markdown
**PINNED envelope:** `{ jobs: [ { id, title, status, total_cents, updated_at, awaiting_my_review, awaiting_their_review, change_count, editor_held_by, editor_mode, viewer_agreed } ] }`, newest-updated first;
```

**(b) Anchor** — in the same paragraph, unique substring: `**`editor_held_by`** shows "Sean is editing right now" so nobody clicks MAKE CHANGES into a 409.`

Replace with:

```markdown
**`editor_held_by`** + **`editor_mode`** show *"Sean is editing right now"* versus *"Sean is reviewing your changes right now"* so nobody clicks MAKE CHANGES into a 409, and so the console can tell "wait" from "they are answering you" — two different answers to *what needs me today?*, and no other key distinguishes them (design pass P4 F15). **`awaiting_their_review` no longer implies you cannot edit**: its author may go back and revise, so its copy is *"With Dana — you can still revise"* plus REMIND.
```

**(c) Anchor** (lines 2279–2280, two consecutive lines, unique):

```ts
const LIST_COLUMNS = 'id, client_id, title, status, total_cents, updated_at, created_at, ' +
  'edit_lock_by, edit_lock_expires_at';
```

Replace with:

```ts
const LIST_COLUMNS = 'id, client_id, title, status, total_cents, updated_at, created_at, ' +
  'edit_lock_by, edit_lock_mode, edit_lock_expires_at';
```

**(d) Anchor** (line 2337, unique): `    editor_held_by: leaseLive ? r.edit_lock_by : null,`

Replace with:

```ts
    editor_held_by: leaseLive ? r.edit_lock_by : null,
    editor_mode: leaseLive ? r.edit_lock_mode : null,   // 'editing' | 'reviewing' (P4)
```

**(e) Anchor** (lines 2387–2388, the two jq-sorted envelopes, unique):

```
client — ["awaiting_my_review","awaiting_their_review","change_count","editor_held_by","id","status","title","total_cents","updated_at","viewer_agreed"]
admin  — ["awaiting_my_review","awaiting_their_review","change_count","client_id","client_name","editor_held_by","id","status","title","total_cents","updated_at","viewer_agreed"]
```

Replace with:

```
client — ["awaiting_my_review","awaiting_their_review","change_count","editor_held_by","editor_mode","id","status","title","total_cents","updated_at","viewer_agreed"]
admin  — ["awaiting_my_review","awaiting_their_review","change_count","client_id","client_name","editor_held_by","editor_mode","id","status","title","total_cents","updated_at","viewer_agreed"]
```

*(Eleven client keys, thirteen admin keys.)*

**(f) Anchor** — inside `viewerSignals`, unique substring: `    submitted.set(s.job_id, { author: s.author, count: counts[s.id] ?? 0 });`

Replace the `change_items` read and this line — anchor the three consecutive lines beginning `    const ciQ = await sb.from('change_items').select('change_set_id').in('change_set_id', setIds);` — with:

```ts
    const ciQ = await sb.from('change_items').select('change_set_id')
      .in('change_set_id', setIds).not('applied_at', 'is', null);
    throwIfError(ciQ.error);
    for (const r of ciQ.data ?? []) counts[r.change_set_id] = (counts[r.change_set_id] ?? 0) + 1;
```

*(`change_count` is what the REVIEWER will walk, so it counts applied items only — the same rule `jobs.get`'s `review.item_count` obeys, design pass P4 F10. The console and the job page must never disagree about how many changes are waiting.)*

**(g)** In the same block's role-shaped-exception pin, anchor (unique substring): `including the five contract-editing-spine signals, which are viewer-relative by computation rather than by role.`

Replace with:

```markdown
including the SIX contract-editing-spine signals, which are viewer-relative by computation rather than by role.
```

---

### P4-R37 — P1 R15: `agree`'s spine guards widen

**Target**: P1, §3 R15's replacement TypeScript and its gate table.

**(a) Anchor** (lines 2545–2558, from `  const mine = ...` through the closing `  }` of that branch, unique opener): `  const mine = (setsQ.data ?? []).find((s: any) => s.state === 'open' && s.author === role);`

Replace from that line through `      edit_lock_expires_at: null }).eq('id', job_id).eq('edit_lock_by', role);` and its closing `  }` with:

```ts
  // The caller's WORKING set — `open`, or `submitted` while they are revising it
  // (design pass P4 F12). Assent must not be recorded over work the caller has not
  // sent: under F10 those revisions would be silently discarded the moment the other
  // party opened the review, so "I'm done" would have been said about a document the
  // caller was in the middle of changing.
  const mine = (setsQ.data ?? []).find((s: any) => s.author === role);
  if (mine) {
    const c = await sb.from('change_items')
      .select('id, applied_at, after, applied_state').eq('change_set_id', mine.id);
    throwIfError(c.error);
    const unsent = (c.data ?? []).filter((r: any) => !r.applied_at
      || JSON.stringify(r.after ?? null) !== JSON.stringify(r.applied_state ?? null));
    if (unsent.length > 0)
      return res.status(409).json({ ok: false, error: 'unsent_changes',
        change_set_id: mine.id, item_count: unsent.length });
    // Nothing un-sent. An EMPTY `open` set is housekeeping and is dropped; a
    // `submitted` set is transmitted HISTORY and is KEPT. Either way the floor is
    // released so "I'm done making edits" is not said while standing on it.
    if (mine.state === 'open') await sb.from('change_sets').delete().eq('id', mine.id);
    await sb.from('jobs').update({ edit_lock_by: null, edit_lock_mode: null,
      edit_lock_acquired_at: null, edit_lock_expires_at: null })
      .eq('id', job_id).eq('edit_lock_by', role);
  }
```

**(b) Anchor** — in R15's `setsQ` read, unique substring: `.eq('job_id', job_id).in('state', ['open', 'submitted']);`

Unchanged — quoted here only to confirm it already returns both states, which is what (a) relies on.

**(c) Anchor** — R15's `agree` gate table, two consecutive rows (lines 2622–2623), unique opener — ⚠ **note "over a", not "with a": §2.7's table at line 441 uses "with a" and is a DIFFERENT site, edited by P4-R11**:

```markdown
| the caller holds a lease over a NON-EMPTY open set | 409 `unsent_changes` `{ change_set_id, item_count }` |
| the caller holds a lease over an EMPTY open set | the set is deleted, the lease released, then proceed |
```

Replace both rows with:

```markdown
| the caller holds the editing floor over a NON-EMPTY `open` set | 409 `unsent_changes` `{ change_set_id, item_count }` |
| the caller holds the editing floor over a `submitted` set carrying un-sent revisions | 409 `unsent_changes` `{ change_set_id, item_count }` — `item_count` counts the un-sent ones |
| the caller holds the editing floor over an EMPTY `open` set | the set is deleted, the floor released, then proceed |
| the caller holds the editing floor over a `submitted` set with no un-sent revisions | the floor is released, the set is KEPT, then proceed |
```

---

### P4-R38 — P1 R17: `openEditor`

**Target**: P1, §3 R17's replacement TypeScript.

**(a) Anchor** (line 2772, unique opener): `**`open-editor`** — `POST /api/jobs?_action=open-editor`, either party. Req `{ job_id }`. THE MAKE CHANGES button, and also RESUME: it acquires or refreshes the lease and returns the caller's open set with any stale drops named. It is the ONLY action that acquires.`

Replace that whole line with:

```markdown
**`open-editor`** — `POST /api/jobs?_action=open-editor`, either party. Req `{ job_id }`. THE MAKE CHANGES button, and also RESUME: it takes the FLOOR in **`editing`** mode and returns the caller's WORKING set — their `open` set, or their `submitted` package when they have gone back to revise it (design pass P4 F2) — with any stale drops named. **`open-editor` and `open-review` are the only two actions that acquire**, and they acquire the same floor through the same predicate, so they can never both win.
```

**(b) Anchor** (lines 2781–2783, three consecutive lines, unique):

```ts
  const { data, error } = await sb.rpc('acquire_editor_tx', {
    p_job_id: job_id, p_actor: access.viewer.role, p_lease_minutes: EDITOR_LEASE_MINUTES
  });
```

Replace with:

```ts
  const { data, error } = await sb.rpc('acquire_editor_tx', {
    p_job_id: job_id, p_actor: access.viewer.role, p_mode: 'editing',
    p_lease_minutes: EDITOR_LEASE_MINUTES
  });
```

**(c) Anchor** (lines 2787–2793, the `P409B` branch, unique opener): `    if (error.code === 'P409B') {`

Replace from that line through its closing `    }` with:

```ts
    if (error.code === 'P409B') {
      // The 409 NAMES THE MODE (design pass P4 F1): "Sean is making changes" and
      // "Sean is reviewing your changes" are different sentences, and the surface
      // cannot pick one without it.
      const j = await sb.from('jobs')
        .select('edit_lock_by, edit_lock_mode, edit_lock_expires_at')
        .eq('id', job_id).single();
      throwIfError(j.error);
      return res.status(409).json({ error: 'editor_busy',
        held_by: j.data.edit_lock_by, mode: j.data.edit_lock_mode,
        expires_at: j.data.edit_lock_expires_at });
    }
```

**(d) Anchor** (lines 2794–2806, the `P409W || P409V` branch, unique opener): `    if (error.code === 'P409W' || error.code === 'P409V') {`

Replace from that line through its closing `    }` with:

```ts
    if (error.code === 'P409V') {
      // N7(b) STANDS (design pass P4 F6): the reviewer answers before they edit.
      // P409W / `awaiting_their_review` is RETIRED — the AUTHOR of a submitted
      // package may now take this floor and revise it (P4 F2).
      const s = await sb.from('change_sets').select(CHANGE_SET_SELECT)
        .eq('job_id', job_id).eq('state', 'submitted').single();
      throwIfError(s.error);
      const c = await sb.from('change_items').select('id', { count: 'exact', head: true })
        .eq('change_set_id', s.data.id).not('applied_at', 'is', null);
      throwIfError(c.error);
      return res.status(409).json({ error: 'review_first', change_set_id: s.data.id,
        item_count: c.count ?? 0 });
    }
```

**(e) Anchor** — `openEditor`'s gate table body (lines 2830–2835). ⚠ **`| nonexistent/other-tenant job · client on `draft` | 404 `not_found` |` occurs FIVE times in P1 (lines 2465, 2618, 2744, 2830, 3642) and must NOT be used to locate this table.** The disambiguator is the unique row two below it:

```markdown
| a `submitted` set the caller AUTHORED | 409 `awaiting_their_review` `{ change_set_id, submitted_at, reminded_at }` |
```

Find that row (it appears once), then replace the SIX consecutive rows that end with it and the two on either side — i.e. from the `| nonexistent/other-tenant job · client on `draft` | 404 `not_found` |` two rows ABOVE it through `| ok | 200 `{ ok, job_id, editor, change_set\|null, items, stale_dropped, set_discarded, heartbeat_minutes }` |` two rows BELOW it — with:

```markdown
| nonexistent/other-tenant job · client on `draft` | 404 `not_found` |
| status ∉ `{draft, negotiating, agreed}` | 423 `edit_locked` |
| the OTHER party stands on the floor, in EITHER mode | 409 `editor_busy` `{ held_by, mode, expires_at }` |
| a `submitted` package awaits the CALLER's review | 409 `review_first` `{ change_set_id, item_count }` |
| ok | 200 `{ ok, job_id, editor:{…,mode:"editing"}, change_set\|null, items, stale_dropped, set_discarded, heartbeat_minutes }` — `change_set.state` is `"open"` for a draft and `"submitted"` when the author has gone back to revise a package they already sent |
```

---

### P4-R39 — P1 R17: NEW `open-review` and `release-editor`, authored in full

**Target**: P1, §3 R17's replacement markdown.

**Anchor** (line 2837, unique opener): `**`keep-editor`** — `POST /api/jobs?_action=keep-editor`, either party. Req `{ job_id }`. The heartbeat, fired every `EDITOR_HEARTBEAT_MINUTES`.`

Insert the following IMMEDIATELY BEFORE that line, and then apply (c) to the `keep-editor` paragraph itself:

````markdown
**`open-review`** — `POST /api/jobs?_action=open-review`, the reviewer only. Req `{ job_id, change_set_id }`. THE REVIEW button: it takes the FLOOR in **`reviewing`** mode and returns the walk's data. Same RPC, same predicate, same row as `open-editor` — which is the whole reason two people cannot be editing and reviewing the same contract at the same moment (design pass P4 F1/F8).

**Why this is a separate action rather than `get-change-set` taking the floor**: `get-change-set` serves three readers — the reviewer's walk, the author's read of the responses, and the history read of a closed package. Making a read acquire a mutex for one of its three callers is a hidden effect a builder cannot see at the call site. Two doors, one shape.

```ts
async function openReview(req: any, res: any) {
  const { job_id, change_set_id } = req.body ?? {};
  if (typeof job_id !== 'string' || !job_id
      || typeof change_set_id !== 'string' || !change_set_id)
    return bad(res, 'job_id and change_set_id required');
  const access = await requireJobAccess(req, job_id);
  if (!access.ok) return res.status(access.status).json({ error: access.error, ...(access.detail ?? {}) });
  const sb = serviceClient();
  const { data, error } = await sb.rpc('acquire_editor_tx', {
    p_job_id: job_id, p_actor: access.viewer.role, p_mode: 'reviewing',
    p_lease_minutes: EDITOR_LEASE_MINUTES
  });
  if (error) {
    if (error.code === 'P409B') {
      const j = await sb.from('jobs')
        .select('edit_lock_by, edit_lock_mode, edit_lock_expires_at')
        .eq('id', job_id).single();
      throwIfError(j.error);
      return res.status(409).json({ error: 'editor_busy',
        held_by: j.data.edit_lock_by, mode: j.data.edit_lock_mode,
        expires_at: j.data.edit_lock_expires_at });
    }
    throwIfError(error);   // P0404 (not your review) · P0423 map upstream
  }
  // The RPC returns the submitted package; the caller asked for a specific id, so a
  // mismatch is a stale link and 404s rather than silently opening a different one.
  if (!data.change_set || data.change_set.id !== change_set_id)
    return res.status(404).json({ error: 'not_found' });
  // APPLIED ITEMS ONLY (design pass P4 F10): a package's author may hold revisions
  // the reviewer has never been shown, and asking someone to answer a change that is
  // not in the document is incoherent — close-review's completeness check obeys the
  // same filter, so `remaining` here and P409I there can never disagree.
  const itemsQ = await sb.from('change_items').select(CHANGE_ITEM_SELECT)
    .eq('change_set_id', change_set_id).not('applied_at', 'is', null)
    .order('seq', { ascending: true });
  throwIfError(itemsQ.error);
  const items = (itemsQ.data ?? []).map((it: any) => ({
    ...it, label: itemLabel(it, catalogEntry(it.target_key))
  }));
  return res.status(200).json({ ok: true, job_id, editor: data.editor,
    change_set: data.change_set, items,
    remaining: items.filter((i: any) => !i.verdict).map((i: any) => i.id),
    heartbeat_minutes: EDITOR_HEARTBEAT_MINUTES });
}
```

| condition | response |
|---|---|
| nonexistent/other-tenant job · client on `draft` | 404 `not_found` |
| status ∉ `{draft, negotiating, agreed}` | 423 `edit_locked` |
| the OTHER party stands on the floor, in EITHER mode | 409 `editor_busy` `{ held_by, mode, expires_at }` |
| no `submitted` package · not this job's · the caller AUTHORED it · a stale `change_set_id` | 404 `not_found` |
| ok | 200 `{ ok, job_id, editor:{…,mode:"reviewing"}, change_set, items, remaining, heartbeat_minutes }` |

**`release-editor`** — `POST /api/jobs?_action=release-editor`, either party. Req `{ job_id }`. The explicit exit from EITHER mode: the editor's close/back affordance and the review's "step away". It is the answer to the one cost the reviewing floor introduces — a reviewer who opens the walk and wanders off blocks the author for up to fifteen minutes (design pass P4 F9) — and it closes a gap the original design left open, where an author who took the editor and staged nothing had no way to free it short of `discard-changes` (which deletes their set) or logging out.

**It never errors on "you did not hold it"** — it returns `released: false`. An exit that can fail is an exit people stop using. It writes no event, sends no email, and touches nothing else: staged items persist, recorded verdicts persist, the package's state is untouched. *"Changes are not sent, but also not lost"* holds on both sides of the floor.

**It is an OPTIMISATION, never a dependency** (N1's rule, inherited): delete this action and nothing breaks — the floor is fifteen minutes slower to free.

```ts
async function releaseEditor(req: any, res: any) {
  const { job_id } = req.body ?? {};
  if (typeof job_id !== 'string' || !job_id) return bad(res, 'job_id required');
  const access = await requireJobAccess(req, job_id);
  if (!access.ok) return res.status(access.status).json({ error: access.error, ...(access.detail ?? {}) });
  const upd = await serviceClient().from('jobs')
    .update({ edit_lock_by: null, edit_lock_mode: null,
              edit_lock_acquired_at: null, edit_lock_expires_at: null })
    .eq('id', job_id).eq('edit_lock_by', access.viewer.role)
    .select('id');
  throwIfError(upd.error);
  // Releasing a floor you no longer hold updates zero rows and is a success, not a
  // conflict: this is fired from close/back affordances, sometimes twice.
  return res.status(200).json({ ok: true, job_id, released: !!upd.data?.length,
    editor: { held_by: null, mode: null, expires_at: null, is_me: false } });
}
```
````

**(c) Anchor** (line 2837, unique substring, within the `keep-editor` paragraph): `The heartbeat, fired every `EDITOR_HEARTBEAT_MINUTES`. **It can never ACQUIRE** — that split is what stops a background poll from silently stealing a lease the moment the real holder's lapses. One conditional UPDATE; no RPC needed.`

Replace with:

```markdown
The heartbeat, fired every `EDITOR_HEARTBEAT_MINUTES` **from an open editor OR an open review** — it is **mode-agnostic** and refreshes whatever the caller holds (design pass P4). **It can never ACQUIRE** — that split is what stops a background poll from silently stealing the floor the moment the real holder's lapses. One conditional UPDATE; no RPC needed.
```

**(d) Anchor** (lines 2853–2855, the `keepEditor` return, unique):

```ts
  return res.status(200).json({ ok: true, job_id,
    editor: { held_by: upd.data[0].edit_lock_by, expires_at: upd.data[0].edit_lock_expires_at,
              is_me: true } });
```

Replace with:

```ts
  return res.status(200).json({ ok: true, job_id,
    editor: { held_by: upd.data[0].edit_lock_by, mode: upd.data[0].edit_lock_mode,
              expires_at: upd.data[0].edit_lock_expires_at, is_me: true } });
```

**(e) Anchor** (line 2850, unique): `    .select('edit_lock_by, edit_lock_expires_at');`

Replace with:

```ts
    .select('edit_lock_by, edit_lock_mode, edit_lock_expires_at');
```

---

### P4-R40 — P1 R17: `getChangeSet` shows the reviewer only what is in the document

**Target**: P1, §3 R17's replacement TypeScript.

**(a) Anchor** (lines 3003–3004, two consecutive lines, unique):

```ts
  const itemsQ = await sb.from('change_items').select(CHANGE_ITEM_SELECT)
    .eq('change_set_id', set.id).order('seq', { ascending: true });
```

Replace with:

```ts
  // The REVIEWER sees applied items only (design pass P4 F10): a package's author may
  // have gone back and staged revisions nobody has been shown, and a walk over a change
  // that is not in the document is incoherent. The AUTHOR sees their whole set,
  // revisions included — it is their own work.
  const isReviewer = set.state === 'submitted' && set.author !== role;
  let itemsSel = sb.from('change_items').select(CHANGE_ITEM_SELECT)
    .eq('change_set_id', set.id);
  if (isReviewer) itemsSel = itemsSel.not('applied_at', 'is', null);
  const itemsQ = await itemsSel.order('seq', { ascending: true });
```

**(b) Anchor** (lines 3006, unique): `  const hideVerdicts = set.state === 'submitted' && set.author === role;`

Replace with:

```ts
  const hideVerdicts = set.state === 'submitted' && set.author === role;
  // NOTE the deliberate asymmetry of the two rules above: the AUTHOR of a submitted
  // package sees every item but no verdicts (nobody learns a verdict before the
  // reviewer presses send); the REVIEWER sees every verdict but only the applied
  // items (nobody is asked to answer a change that is not in the document).
```

**(c) Anchor** (line 3013, unique substring): `    viewer_is_reviewer: set.state === 'submitted' && set.author !== role,`

Replace with:

```ts
    viewer_is_reviewer: isReviewer,
```

**(d)** In the same block's prose paragraph, anchor (unique substring): `**Verdicts are NULLED for the author while the set is `submitted`**, so nobody learns a verdict before the reviewer presses send.`

Replace with:

```markdown
**Verdicts are NULLED for the author while the set is `submitted`**, so nobody learns a verdict before the reviewer presses send — and **items the author has staged but not yet re-sent are invisible to the reviewer** (design pass P4 F10), so nobody is asked to answer a change that is not in the document. **`get-change-set` is a pure READ and takes no floor**; the reviewer's floor comes from `open-review`.
```

---

### P4-R41 — P1 R17: `recordVerdict` requires the reviewing floor

**Target**: P1, §3 R17's replacement TypeScript.

**Anchor** (lines 3040–3042, THREE consecutive lines). ⚠ **The two-line pair `const sb = serviceClient();` + `const role = access.viewer.role;` occurs FOUR times in P1 (lines 2958, 2993, 3040, 3092) — never anchor on it alone. The third line below is what makes this occurrence unique; it appears once in the whole document:**

```ts
  const sb = serviceClient();
  const role = access.viewer.role;
  const setQ = await sb.from('change_sets').select('id, author, state')
```

Replace those three lines with:

```ts
  const sb = serviceClient();
  const role = access.viewer.role;
  // The REVIEWING floor is required to write a verdict (design pass P4 F8) — the same
  // guard, the same code and the same recovery a staging call has, because the reason
  // is the same: while you are answering, the document must not move under you.
  // `close-review` needs no TS twin of this check — its RPC raises P409L under the
  // row lock, and `editor_lost` carries no detail for a pre-check to supply.
  if (!leaseIsLive(access.job) || access.job.edit_lock_by !== role
      || access.job.edit_lock_mode !== 'reviewing')
    return res.status(409).json({ error: 'editor_lost' });
  const setQ = await sb.from('change_sets').select('id, author, state')
```

*(The third line is carried through unchanged — it is the disambiguator, not a target.)*

---

### P4-R42 — P1 R17: the two gate tables

**Target**: P1, §3 R17's replacement markdown.

**(a) Anchor** — `finalize-changes`'s gate table (lines 2922–2931), **ten consecutive rows**, unique opener — ⚠ note the backtick placement, which differs from §2.4's row at line 388 (`| no live lease | \`409 editor_lost\` |`, edited by P4-R9): `| no live lease | 409 `editor_lost` |`

Replace from that row through `| ok at `agreed` | 200 `{ …, status:"negotiating", … }` — **the ninth transition, sole owner** |` with:

```markdown
| no live floor, or the floor is held in `reviewing` mode | 409 `editor_lost` |
| no `open`-or-`submitted` set owned by the caller | 404 `not_found` |
| status ∉ `{draft, negotiating, agreed}` | 423 `edit_locked` |
| an item's expected truth no longer matches | 409 `stale_draft` (no detail — re-call `open-editor` for the named drops) |
| a FIRST send with zero items · a RE-send that changes nothing · a RE-send whose reversals would empty the package | 422 `empty_change_set` |
| the applied schedule would hold two booking payments | 409 `duplicate_deposit` |
| an applied reparent is illegal (depth-2 / demote-with-children) | 422 `invalid_parent` |
| ok at `draft` | 200 `{ …, status:"draft", change_set:{state:"closed"}, revised:false, notified:false }` |
| ok at `negotiating`, FIRST send | 200 `{ …, change_set:{state:"submitted"}, revised:false, notified:true }` |
| ok at `negotiating`, RE-send | 200 `{ …, change_set:{state:"submitted"}, revised:true, notified:true }` — `submitted_at` re-stamped, the reviewer re-notified |
| ok at `agreed` | 200 `{ …, status:"negotiating", … }` — **the ninth transition, sole owner** |
```

**(b) Anchor** — the `record-verdict` / `close-review` gate table, first row, unique: `| caller is not the reviewer of a `submitted` set · unknown item | 404 `not_found` |`

Insert immediately AFTER that row:

```markdown
| the caller does not hold the floor in `reviewing` mode (expired, or never taken) | 409 `editor_lost` — press REVIEW again; recorded verdicts are intact |
```

---

### P4-R43 — P1 R18: §1.2.8

**Target**: P1, §3 R18's replacement markdown.

**Anchor** — the third bullet, unique opener: `- **No merge UI and no conflict resolution** — the stale-draft collision is invalidate-and-NAME (design pass v8.4.3 N4), resolved inside `acquire_editor_tx`.`

Replace that whole bullet with:

```markdown
- **No merge UI and no conflict resolution** — the stale-draft collision is invalidate-and-NAME (design pass v8.4.3 N4), resolved inside `acquire_editor_tx`. A three-way merge is not designed here and is not a gap: §4 of the design pass carries the reason.
- **No withdrawal of a transmitted package, and no email for a floor event** — an author may REVISE a package they already sent (design pass P4 F2) and re-FINALIZE re-sends it, but a package cannot be un-sent: a re-send whose reversals would empty it is `422 empty_change_set` and the whole transaction rolls back. Taking or releasing the floor mails nothing to anyone — a floor is not a package, and the surface carries a live free-at time an email never could.
```

---

### P4-R44 — P1 R19: the V-E probes

**Target**: P1, §3 R19's replacement markdown.

**(a) V-E0.** Anchor (unique): `                  where table_name='jobs' and column_name like 'edit_lock%'"; \`

Unchanged — but its EXPECT line moves. Anchor (unique): `# EXPECT: 3 · 0 · 2 · 2   (three lease columns · the flag column is GONE from BOTH tables ·`

Replace that line and the one below it (`#         both new tables · both partial unique indexes)`) with:

```
# EXPECT: 4 · 0 · 2 · 2   (FOUR floor columns — by/mode/acquired/expires, design pass P4 ·
#         the flag column is GONE from BOTH tables · both new tables · both partial indexes)
```

**And append one assertion to the same V-E0 block**, immediately before its closing fence:

```bash
psql "$DB" -tAc "select count(*) from information_schema.columns
                  where table_name='change_items' and column_name in ('applied_at','applied_state')"; \
psql "$DB" -tAc "select count(*) from pg_constraint where conname='jobs_edit_lock_mode_paired'"
# EXPECT: 2 · 1   (the per-item truth reference, and the holder/mode pairing CHECK)
```

**(b) V-E1** — its title and its last two probes. Anchor (unique): `**V-E1 — the lease is a real mutex, and it is first-come with no role priority.** Two actors, two MAKE CHANGES:`

Replace with:

```markdown
**V-E1 — the FLOOR is a real mutex, it is first-come with no role priority, and the 409 NAMES THE MODE.** Two actors, two MAKE CHANGES:
```

And anchor (unique): `# EXPECT: {"held_by":"client",…} · {"error":"editor_busy","held_by":"client","expires_at":…} ·`

Replace with:

```
# EXPECT: {"held_by":"client","mode":"editing",…} ·
#         {"error":"editor_busy","held_by":"client","mode":"editing","expires_at":…} ·
```

**(c) V-E4 — the probe that asserted the retired lockout.** Anchor (unique): `**V-E4 — the author is locked out and the reviewer must review first; REMIND throttles.**`

Replace that heading line with:

```markdown
**V-E4 — the AUTHOR MAY GO BACK, the reviewer must review first, and REMIND throttles.**
```

**And separately**, anchor the THREE consecutive lines inside the same bash fence (lines 3318–3320, unique opener):

```bash
echo "— the AUTHOR (admin) tries to edit again (EXPECT awaiting_their_review):"; \
curl -s -X POST "$U?_action=open-editor" -H "Authorization: Bearer $AJWT" -H "$H" \
  -d "{\"job_id\":\"$JOB\"}" | jq -c '.'; \
```

Replace those three lines with:

```bash
echo "— the AUTHOR (admin) goes back to revise (EXPECT 200, working set state=submitted):"; \
curl -s -X POST "$U?_action=open-editor" -H "Authorization: Bearer $AJWT" -H "$H" \
  -d "{\"job_id\":\"$JOB\"}" | jq '{mode: .editor.mode, state: .change_set.state, items: (.items|length)}'; \
curl -s -X POST "$U?_action=release-editor" -H "Authorization: Bearer $AJWT" -H "$H" \
  -d "{\"job_id\":\"$JOB\"}" | jq -c '.released'; \
```

**And replace the V-E4 EXPECT block's first line** — anchor (unique): `# EXPECT: {"error":"awaiting_their_review",…} · {"error":"review_first","change_set_id":…,"item_count":2} ·`

Replace with:

```
# EXPECT: {"mode":"editing","state":"submitted","items":2} · true ·
#         {"error":"review_first","change_set_id":…,"item_count":2} ·
# THE POINT: the author is NOT locked out (design pass P4 F2) — their SUBMITTED package
# is the working set and it stays submitted, so the reviewer's obligation and the email
# already sent both stay true. The REVIEWER is still gated (N7b, F6).
```

**(d) V-E9.** Anchor (unique): `# THE POINT: draft runs the IDENTICAL machinery (one code path, Sean 2026-07-29) and the`

Replace that line and the two below it with:

```
# THE POINT: draft runs the IDENTICAL machinery (one code path, Sean 2026-07-29) and the
# one status-conditional line — closed instead of submitted — is what stops the client's
# FIRST act on the contract being a mandatory review walk over the admin's own setup
# (design pass P4 F11; this REPLACES the original reason, which cited the retired N7(a)).
```

**(e) TWO NEW PROBES**, appended immediately after V-E10's closing fence:

````markdown
**V-E11 — the floor's two modes exclude each other, in BOTH directions, and `release-editor` frees it.**
```bash
AJWT=$(grep -m1 '^TEST_AJWT=' .gate-scratch | cut -d= -f2-); \
CJWT=$(grep -m1 '^TEST_CJWT=' .gate-scratch | cut -d= -f2-); \
JOB=$(grep -m1 '^TEST_JOB=' .gate-scratch | cut -d= -f2-); \
DB=$(grep -m1 '^PREVIEW_SUPABASE_DB_URL=' .env.reference | cut -d= -f2-); \
U=https://dev.contract.august.style/api/jobs; H="Content-Type: application/json"; \
SET=$(psql "$DB" -tAc "select id from change_sets where job_id='$JOB' and state='submitted'" | tr -d ' '); \
[ -n "$SET" ] || { echo "run V-E3 first — no submitted package"; exit 1; }; \
psql "$DB" -tAc "update jobs set edit_lock_by=null, edit_lock_mode=null, edit_lock_expires_at=null where id='$JOB'"; \
echo "— the REVIEWER (client) opens the review (EXPECT mode reviewing):"; \
curl -s -X POST "$U?_action=open-review" -H "Authorization: Bearer $CJWT" -H "$H" \
  -d "{\"job_id\":\"$JOB\",\"change_set_id\":\"$SET\"}" | jq '{mode: .editor.mode, n: (.items|length)}'; \
echo "— the AUTHOR (admin) tries to edit (EXPECT editor_busy naming mode reviewing):"; \
curl -s -X POST "$U?_action=open-editor" -H "Authorization: Bearer $AJWT" -H "$H" \
  -d "{\"job_id\":\"$JOB\"}" | jq -c '.'; \
echo "— the reviewer steps away (EXPECT released true):"; \
curl -s -X POST "$U?_action=release-editor" -H "Authorization: Bearer $CJWT" -H "$H" \
  -d "{\"job_id\":\"$JOB\"}" | jq -c '{released, held: .editor.held_by}'; \
echo "— NOW the author gets it, in editing mode:"; \
curl -s -X POST "$U?_action=open-editor" -H "Authorization: Bearer $AJWT" -H "$H" \
  -d "{\"job_id\":\"$JOB\"}" | jq '.editor.mode'; \
echo "— and the REVIEWER now cannot review (EXPECT editor_busy naming mode editing):"; \
curl -s -X POST "$U?_action=open-review" -H "Authorization: Bearer $CJWT" -H "$H" \
  -d "{\"job_id\":\"$JOB\",\"change_set_id\":\"$SET\"}" | jq -c '.'; \
echo "— releasing a floor you do not hold is a SUCCESS, not a 409:"; \
curl -s -X POST "$U?_action=release-editor" -H "Authorization: Bearer $CJWT" -H "$H" \
  -d "{\"job_id\":\"$JOB\"}" | jq -c '.released'
# EXPECT: {"mode":"reviewing","n":2} ·
#   {"error":"editor_busy","held_by":"client","mode":"reviewing","expires_at":…} ·
#   {"released":true,"held":null} · "editing" ·
#   {"error":"editor_busy","held_by":"admin","mode":"editing","expires_at":…} · false
# THE POINT: ONE column pair, TWO modes, mutual exclusion in BOTH directions — Sean's
# "if the original editor wants to make changes but the party who is reviewing the
# changes is already looking at them, the editor would be locked, for this same reason."
# If BOTH the open-review and the open-editor above return 200, the mode is not being
# written or not being read and the floor is not a mutex — STOP.
```

**V-E12 — the author goes back, revises, and re-sends: ONE package, ONE item per target, ONE event per real move.**
```bash
AJWT=$(grep -m1 '^TEST_AJWT=' .gate-scratch | cut -d= -f2-); \
JOB=$(grep -m1 '^TEST_JOB=' .gate-scratch | cut -d= -f2-); \
DB=$(grep -m1 '^PREVIEW_SUPABASE_DB_URL=' .env.reference | cut -d= -f2-); \
U=https://dev.contract.august.style/api/jobs; H="Content-Type: application/json"; \
psql "$DB" -tAc "update jobs set edit_lock_by=null, edit_lock_mode=null, edit_lock_expires_at=null, status='negotiating' where id='$JOB'"; \
psql "$DB" -tAc "delete from change_sets where job_id='$JOB'"; \
curl -s -X POST "$U?_action=open-editor" -H "Authorization: Bearer $AJWT" -H "$H" -d "{\"job_id\":\"$JOB\"}" >/dev/null; \
curl -s -X POST "$U?_action=describe-change-set" -H "Authorization: Bearer $AJWT" -H "$H" \
  -d "{\"job_id\":\"$JOB\",\"name\":\"Terms tightening\",\"description\":\"Net 10 and a firmer late fee.\"}" >/dev/null; \
curl -s -X POST "$U?_action=update-fields" -H "Authorization: Bearer $AJWT" -H "$H" \
  -d "{\"job_id\":\"$JOB\",\"fields\":[{\"field_key\":\"net_payment_days\",\"value\":\"10\"},{\"field_key\":\"late_fee\",\"value\":\"20000\"}]}" >/dev/null; \
curl -s -X POST "$U?_action=finalize-changes" -H "Authorization: Bearer $AJWT" -H "$H" \
  -d "{\"job_id\":\"$JOB\"}" | jq -c '{revised, item_count}'; \
BEFORE=$(psql "$DB" -tAc "select count(*) from events where job_id='$JOB'" | tr -d ' '); \
echo "— the author GOES BACK (EXPECT 200, submitted, 2 items, all applied):"; \
curl -s -X POST "$U?_action=open-editor" -H "Authorization: Bearer $AJWT" -H "$H" \
  -d "{\"job_id\":\"$JOB\"}" | jq '{state: .change_set.state, n: (.items|length), unapplied: [.items[] | select(.applied_at == null)] | length}'; \
echo "— revise ONE of them and add a NEW target:"; \
curl -s -X POST "$U?_action=update-fields" -H "Authorization: Bearer $AJWT" -H "$H" \
  -d "{\"job_id\":\"$JOB\",\"fields\":[{\"field_key\":\"late_fee\",\"value\":\"18000\"},{\"field_key\":\"legal_jurisdiction\",\"value\":\"Texas\"}]}" | jq -c '.item_count'; \
echo "— RE-FINALIZE (EXPECT revised true, 3 items):"; \
curl -s -X POST "$U?_action=finalize-changes" -H "Authorization: Bearer $AJWT" -H "$H" \
  -d "{\"job_id\":\"$JOB\"}" | jq -c '{revised, item_count, state: .change_set.state}'; \
AFTER=$(psql "$DB" -tAc "select count(*) from events where job_id='$JOB'" | tr -d ' '); \
echo "events added by the re-send: $((AFTER-BEFORE))"; \
psql "$DB" -tAc "select before->>'value' || ' -> ' || (after->>'value')
                  from change_items ci join change_sets cs on cs.id=ci.change_set_id
                  where cs.job_id='$JOB' and ci.target_key='late_fee'"; \
psql "$DB" -tAc "select count(*) from change_sets where job_id='$JOB'"
# EXPECT: {"revised":false,"item_count":2} · {"state":"submitted","n":2,"unapplied":0} · 3 ·
#         {"revised":true,"item_count":3,"state":"submitted"} ·
#         events added by the re-send: 3   (late_fee + legal_jurisdiction + changes_submitted —
#                                            NOT net_payment_days, which did not move) ·
#         15000 -> 18000 · 1
# THE POINT: (a) the reviewer walks ONE item for late_fee showing the ORIGINAL 15000 as
#   its diff origin, not two items and not 20000 — `before` is written once, at first
#   touch, and never re-derived; (b) an unchanged item emits NO event on a re-send;
#   (c) there is exactly ONE package on the job, which is the anti-queue rule.
# If the count is 2 packages, or late_fee reads 20000 -> 18000, or 4 events were added,
# the coalescing or the per-item truth reference is wrong — STOP.
```
````

---

### P4-R45 — P1 R22: the heartbeat serves both modes

**Target**: P1, §3 R22's replacement markdown.

**(a) Anchor** (line 3683, unique substring): `so a new PORTABLE module `assets/js/editor-session.js` owns it: while the change editor is open it calls `POST /api/jobs?_action=keep-editor { job_id }` every `EDITOR_HEARTBEAT_MINUTES` (4, returned by `open-editor` so the client never hardcodes it), and on a `409 editor_lost` it stops the timer and renders the "your editing session timed out — your draft is saved; press MAKE CHANGES to continue" state rather than silently retrying.`

Replace with:

```markdown
so a new PORTABLE module `assets/js/editor-session.js` owns it — **for BOTH modes of the floor** (design pass P4): while the change editor **or the review walk** is open it calls `POST /api/jobs?_action=keep-editor { job_id }` every `EDITOR_HEARTBEAT_MINUTES` (4, returned by `open-editor` and `open-review` so the client never hardcodes it), and on a `409 editor_lost` it stops the timer and renders the timed-out state rather than silently retrying — *"your editing session timed out — your draft is saved; press MAKE CHANGES to continue"* in `editing` mode, *"your review session timed out — your verdicts are saved; press REVIEW to continue"* in `reviewing`. **It also fires `POST /api/jobs?_action=release-editor { job_id }` on any explicit exit** (closing the editor, leaving the review, the back affordance) — never on `unload`, because nothing in this design may depend on a beacon; the call is an optimisation over an expiry that happens anyway.
```

**(b) Anchor** (line 3683, unique substring at the tail of the same paragraph): `**Three behaviour pins CD's shell must carry:** (a) the heartbeat runs ONLY while the editor is open, never on a read-only contract view — a reader must never hold a lease;`

Replace from that substring through the end of the paragraph with:

```markdown
**Four behaviour pins CD's shell must carry:** (a) the heartbeat runs ONLY while the editor or the review is open, never on a read-only contract view and never on a closed review modal — **a reader must never hold the floor**, and this pin is what bounds the one cost the reviewing mode introduces (design pass P4 F9); (b) `keep-editor` never acquires, so a heartbeat that arrives after the floor died is a UI state change, not a recovery; (c) the auth-inactivity timeout must stay **longer** than the editor lease, so the floor always dies first and the two timers can never disagree about whether a session is alive; (d) **the locked-out banner reads `editor.mode`** and must say *"is making changes"* or *"is reviewing your changes"* accordingly — the two are different waits and conflating them tells the user nothing.
```

---

### P4-R46 — P1 R23: the execution-time verifies

**Target**: P1, §3 R23.

**(a) Anchor** (line 3703, unique substring): `the set is now sixteen (`P0423`/`P0404`/`P0409`/`P0422`/`P422R`/`P422E`/`P409B`/`P409L`/`P409V`/`P409W`/`P409U`/`P409I`/`P409S`/`P409P`/`P409D`/`P409T`)`

Replace with:

```markdown
the set is now **fifteen** (`P0423`/`P0404`/`P0409`/`P0422`/`P422R`/`P422E`/`P409B`/`P409L`/`P409V`/`P409U`/`P409I`/`P409S`/`P409P`/`P409D`/`P409T` — `P409W` retires with N7(a), design pass P4)
```

**(b)** Append two probes to the same block's numbered list (after probe 30):

```markdown
31. **The floor's mode surviving a round trip through PostgREST, and the paired CHECK biting.** The whole two-door mutex is one enum column that must be written by `acquire_editor_tx`, read back by `jobs.get`/`jobs.list`, and nulled by every release path; the `jobs_edit_lock_mode_paired` CHECK exists so a partial release can never leave a holder with no mode. **Checkpoint: V-E11, which asserts exclusion in both directions and reads `mode` off both 409s.** Fallback if the CHECK proves awkward against any partial-update path: drop the constraint and keep the invariant in the functions — but then add an assertion to V-E0 that no row ever has one of the pair null.
32. **`.not('applied_at', 'is', null)` on supabase-js v2**, used in four places to separate what the reviewer walks from what the author still holds (`openReview`, `getChangeSet`, `viewerSignals`, and `countItems`'s tally). The filter grammar is the part worth seeing rather than recalling. **Checkpoint: V-E12's `unapplied` assertion plus V-E11's `n`.** Fallback: select `applied_at` and filter in TS — the row counts here are small by construction (one package).
```

---

### P4-R47 — P1 R24: `packet/data-flow.md`

**Target**: P1, §3 R24's replacement markdown.

**(a) Anchor** — R24(a)'s `change_items` bullet, unique substring: `and the reviewer's answer: `verdict` (`approve|reject|propose`), `verdict_note` (REQUIRED), `proposed`, `verdict_at`.`

Replace with:

```markdown
the reviewer's answer — `verdict` (`approve|reject|propose`), `verdict_note` (REQUIRED), `proposed`, `verdict_at` — and **`applied_at` / `applied_state`**, which say what the last FINALIZE left in truth. Those two exist because a package's author may go back and revise a package they already sent, so ONE set can hold items already written to truth beside items staged since; `before` is never re-derived and stays the reviewer's diff origin.
```

**(b) Anchor** — R24(c)'s inserted JSON, unique line: `  "editor": { "held_by": "client", "expires_at": "2026-07-22T06:35:00Z", "is_me": false },`

Replace with:

```json
  "editor": { "held_by": "client", "mode": "reviewing",
    "expires_at": "2026-07-22T06:35:00Z", "is_me": false },
```

**(c) Anchor** — R24(d)'s spine paragraph, unique substring: `A job is in exactly ONE of three editing states, and every surface renders one of them: **IDLE** (either party may take the editor) · **EDITING** (someone holds the lease; the other party reads and may still approve) · **REVIEW-PENDING** (a package awaits its reviewer; its AUTHOR cannot re-take the editor and sees REMIND, its REVIEWER reaches the editor only through the review's terminal "make my own edits" toggle).`

Replace with:

```markdown
**The FLOOR is one mutex with two modes, and it is the other half of the model.** One party stands on it at a time, in exactly one of `editing` (MAKE CHANGES) or `reviewing` (REVIEW), and **either mode excludes the other party entirely** — `409 editor_busy { held_by, mode, expires_at }`, where `mode` is what lets the surface say *"Sean is making changes"* versus *"Sean is reviewing your changes"*, each with the free-at time. A job's editing state is therefore TWO facts, not one: **the floor** (free · held-editing · held-reviewing) and **the package** (none · a never-sent draft · one outstanding `submitted` package). While a package is outstanding, **its AUTHOR may take the editing floor and REVISE it** — the package stays `submitted`, every edit coalesces onto it so the reviewer walks the net arc once, and re-FINALIZE re-sends it (`revised: true`). Its **REVIEWER** reaches the editing floor only through the review's terminal "make my own edits" toggle (`409 review_first`). At most ONE package per job exists in `{open, submitted}` — that is the whole of the "changes do not queue" rule, and it is a database fact.
```

**(d) Anchor** — R24(d)'s `open-editor` bullet, unique opener: `- **open-editor** (either party) — req `{ job_id }` → `{ ok, job_id, editor:{held_by, acquired_at, expires_at}, change_set:{…}|null, items:[…], stale_dropped:[{kind,key,label,reason}], set_discarded, heartbeat_minutes }`.`

Replace that bullet — through `Errors: `409 editor_busy {held_by, expires_at}` · `409 awaiting_their_review {change_set_id, submitted_at, reminded_at}` · `409 review_first {change_set_id, item_count}` · `423 edit_locked`.` — with:

```markdown
- **open-editor** (either party) — req `{ job_id }` → `{ ok, job_id, editor:{held_by, mode:"editing", acquired_at, expires_at}, change_set:{…}|null, items:[…], stale_dropped:[{kind,key,label,reason}], set_discarded, heartbeat_minutes }`. Takes the floor in `editing` mode and returns the caller's WORKING set — their unsent draft, **or the package they already sent when they are going back to revise it** (`change_set.state === "submitted"`). Errors: `409 editor_busy {held_by, mode, expires_at}` · `409 review_first {change_set_id, item_count}` · `423 edit_locked`.
- **open-review** (the reviewer of a submitted package) — req `{ job_id, change_set_id }` → `{ ok, job_id, editor:{held_by, mode:"reviewing", expires_at}, change_set, items:[…], remaining, heartbeat_minutes }`. THE REVIEW button. Same floor, same predicate as `open-editor`, so the two can never both be held. **Items are the ones actually in the document**: a package's author may hold revisions nobody has been shown, and you are never asked to answer a change that is not there. Errors: `409 editor_busy {held_by, mode, expires_at}` · `404 not_found` · `423 edit_locked`.
- **release-editor** (either party) — req `{ job_id }` → `{ ok, job_id, released, editor:{held_by:null, mode:null} }`. The explicit exit from either mode, fired on close/back. **Never errors on "you did not hold it"** — `released:false`. Staged items and recorded verdicts are untouched.
```

**(e) Anchor** — R24(d)'s `keep-editor` bullet, unique substring: `The heartbeat. **Refresh-only — it can never acquire.** `409 editor_lost` when the lease is gone.`

Replace with:

```markdown
The heartbeat, from an open editor OR an open review — **mode-agnostic**, refreshing whatever you hold. **Refresh-only — it can never acquire.** `409 editor_lost` when the floor is gone.
```

**(f) Anchor** — R24(d)'s `finalize-changes` bullet, unique substring: `Errors: `409 editor_lost` · `409 stale_draft` (re-call `open-editor` for the named drops) · `422 empty_change_set` · `409 duplicate_deposit` · `422 invalid_parent` · `423 edit_locked`.`

Replace with:

```markdown
It also RE-SENDS a package its author went back and revised, returning `revised: true` and re-stamping `submitted_at`; a re-send emits an event only for the targets that actually moved. Errors: `409 editor_lost` · `409 stale_draft` (re-call `open-editor` for the named drops) · `422 empty_change_set` (a send that would say nothing — including a re-send that changes nothing, and one whose reversals would empty the package: **a transmitted package cannot be un-sent**) · `409 duplicate_deposit` · `422 invalid_parent` · `423 edit_locked`.
```

**(g) Anchor** — R24(g)'s second bullet, unique opener: `- **The editor is a first-come mutex with no role priority.** The admin has NO precedence and there is no force-unlock.`

Replace that whole bullet with:

```markdown
- **The editor floor is a first-come mutex with no role priority, and it has two modes.** The admin has NO precedence and there is no force-unlock, in either mode. The locked-out party sees who holds it, **what they are doing** (`editor.mode`), and when it frees; can read everything; can open closed packages; and can still approve. While a package is outstanding, the author may go back and revise it — `awaiting_their_review` on the console means *"with them — you can still revise"*, plus REMIND.
```

---

### P4-R48 — P1 R25: `packet/brief.md`

**Target**: P1, §3 R25's replacement markdown.

**(a) Anchor** — R25(a)'s replacement bullet, unique substring: `What there IS: **one party holds the editor at a time** (a 15-minute lease, first-come), and **after you send a package the other party has the turn until they answer it**.`

Replace with:

```markdown
What there IS: **one party stands on the editor FLOOR at a time** (a 15-minute lease, first-come) **in one of two modes — making changes, or reviewing changes — and either one locks the other party out**, so a reviewer is never reading diffs that are being rewritten under them. And **after you send a package the other party owes you an answer before they can edit** — though you may go back and revise what you sent while you wait.
```

**(b) Anchor** — R25(c)'s Surface 5 text, unique substring: `**States to render:** read-only-with-MAKE-CHANGES · locked-out (*"Sean is making changes right now — the editor frees at 3:42 PM if he stops"*, everything readable, approve still available)`

Replace from that substring through `· session-timed-out (*"your draft is saved; press MAKE CHANGES to continue"*).` with:

```markdown
**States to render:** read-only-with-MAKE-CHANGES · **locked-out, TWO variants driven by `editor.mode`** (*"Sean is making changes right now — the editor frees at 3:42 PM if he stops"* and *"Sean is reviewing your changes right now — the editor frees at 3:42 PM if he stops"*; everything readable, approve still available) · the name/describe screen (empty · validation · pre-filled on a `draft` job) · editing (with a live change counter) · resume-prompt (with and without stale drops) · **revising-a-sent-package** (*"You're revising changes you already sent — FINALIZE sends the revision"*, the change counter shows the whole package, and DISCARD EDITS is ABSENT because a sent package cannot be un-sent) · awaiting-their-review (*"Your changes are with Dana — sent Tuesday"* + **REMIND** + **MAKE CHANGES, which now means "revise what you sent"**) · needs-my-review (**REVIEW** as the primary action; MAKE CHANGES routes into the review, never around it) · session-timed-out, TWO variants (*"your draft is saved; press MAKE CHANGES to continue"* and *"your verdicts are saved; press REVIEW to continue"*).

**Every surface that can hold the floor needs an explicit way OFF it.** A close/back affordance on the editor and a "step away" on the review both call `release-editor`, because a reviewer who wanders off with the floor blocks the other party for the rest of the fifteen minutes. This is the one new cost of locking the review, and the exit is how it is paid.
```

---

### P4-R49 — P1 R26: `v8_4_1_ADDENDUM_DESIGN.md`

**Target**: P1, §3 R26's replacement markdown.

**Anchor** — R26(b)'s replacement text, unique substring: `which takes a 15-minute editor lease (first-come, symmetric — the admin has no precedence)`

Replace with:

```markdown
which takes a 15-minute editor FLOOR in `editing` mode (first-come, symmetric — the admin has no precedence). **The floor has a second mode**: opening a review takes it in `reviewing`, and either mode locks the other party out entirely, so the surface's locked-out banner has two variants driven by `editor.mode` and both carry the free-at time. **While a package is with the other party its author may go back and revise it** — the package stays outstanding, the change counter shows the whole of it, and FINALIZE re-sends it; DISCARD EDITS is absent there, because a sent package cannot be un-sent. Every floor-holding surface carries an explicit exit (`release-editor`)
```

---

### P4-R50 — P1 R27: `v8_4_1_ADDENDUM_TESTING.md`

**Target**: P1, §3 R27's replacement markdown.

**(a) Anchor** — R27's DELETE paragraph, unique substring: `and the `must_review_first` detail assert that reads `{pending:{fields,sections}}`.`

Replace with:

```markdown
and the `must_review_first` detail assert that reads `{pending:{fields,sections}}`. **ALSO DELETE every assertion that an author is locked out of the editor while their package is under review** (`409 awaiting_their_review` — the error is retired with N7(a), design pass P4) — the correct assertion is now the opposite, and it is V-E4's first probe.
```

**(b) Anchor** — R27's ADOPT paragraph, unique substring: `**ADOPT WHOLESALE**: the ten V-E probes of **R19** are the new spine coverage and belong in §A as a contiguous block.`

Replace with:

```markdown
**ADOPT WHOLESALE**: the **twelve** V-E probes of **R19** are the new spine coverage and belong in §A as a contiguous block.
```

**(c) Anchor** — R27's ADD paragraph, unique substring: `**ADD to §C's browser lap**: hold the editor in one browser profile and confirm the other profile sees the locked-out banner with a live free-at time;`

Replace from that substring through the end of the paragraph with:

```markdown
**ADD to §C's browser lap**: hold the editor in one browser profile and confirm the other profile sees the locked-out banner with a live free-at time **and the right sentence for the mode**; open a REVIEW in one profile and confirm the other profile's MAKE CHANGES is refused with *"is reviewing your changes"* rather than *"is making changes"*; press the review's step-away and confirm the other profile can take the editor **immediately**, not in fifteen minutes; let the reviewing floor expire untouched and confirm the same; let the lease expire without touching either browser and confirm the second profile can then take it; run the 4-minute heartbeat across a 20-minute session in BOTH modes and confirm neither floor lapses under an active user; and drive one full **go-back-and-revise** lap — send a package, re-open MAKE CHANGES, change one value, FINALIZE — confirming the reviewer's walk then shows ONE item per target carrying its ORIGINAL before-value.
```

---

### P4-R51 — P1 R28: `assets/docs/CONTRACT_PAYMENTS.md`

**Target**: P1, §3 R28's replacement markdown.

**(a) Anchor** — R28(e)'s `change_sets / change_items` bullet, unique substring: `The editor lease itself is three columns on `jobs` (`edit_lock_by` / `_acquired_at` / `_expires_at`) and expires on its own — no client beacon is ever depended on.`

Replace with:

```markdown
The editor FLOOR is four columns on `jobs` (`edit_lock_by` / `edit_lock_mode` / `_acquired_at` / `_expires_at`, with a CHECK pairing holder and mode) and expires on its own — no client beacon is ever depended on. **One mutex, two modes**: `editing` and `reviewing`, either excluding the other party, so a reviewer never reads diffs being rewritten under them. `change_items` additionally carries `applied_at` / `applied_state` — what the last FINALIZE left in truth — because a package's author may go back and revise a package they already sent.
```

**(b) Anchor** — R28(a)'s Core Innovation replacement, unique substring: `either party may take the contract editor whenever it is free (a first-come 15-minute lease — no role priority, no enforced ordering of who goes first)`

Replace with:

```markdown
either party may take the contract editor whenever it is free (a first-come 15-minute floor — no role priority, no enforced ordering of who goes first, and a second mode that locks the editor while the other party is actually reviewing)
```

**(c) Anchor** — R28(a)'s replacement, unique substring: `"Final" = both parties assented to the exact current state with no package outstanding.`

Replace with:

```markdown
The author may go back and revise a package while it waits — it stays outstanding and re-sending it re-notifies — but they cannot queue a second one, and they cannot un-send the first. "Final" = both parties assented to the exact current state with no package outstanding.
```

**(d) Anchor** — R28(g)'s appended F&E subsection, unique substring: `And the same machinery runs in `draft`:`

Insert immediately BEFORE that sentence:

```markdown
**Sean corrected the turn-taking a day later, and the correction is the whole of the editor floor** (2026-07-30): *"The initial party who submitted the changes cannot queue more changes until the other person reviews them, but it does let them choose to re-lock the contract editor to edit their changes — when this happens they should, hopefully obviously, be able to edit other sections of the contract too since that might be part of the reason they'd be going back. We're merely trying to avoid a queue because those queued batches of changes coming from either party would likely be based on things not resolved yet. If the original editor wants to make changes but the party who is reviewing the changes is already looking at them, the editor would be locked, for this same reason."* So **the rule is anti-queue, not anti-edit**: at most one package per job, and the author of an outstanding one may go back and revise it rather than being frozen out until it is answered. And the lock Sean names in his last sentence is a **second mode on the same mutex** — opening a review takes the editor floor in `reviewing` mode, which excludes the author for exactly as long as the reviewer is actually reading. He closes with the symmetry that governs every rule in the model: *"I'm using the term party because either side can initiate and have to approve changes. Both parties are equal in this way."* — read as written, that is *either side may be author and either may be reviewer*, and it sits beside his own *"the other party had to review them"*: the reviewer owes an answer before they may edit, whichever party they are.

```

---

### P4-R52 — P1 R30: `packet/data.js`

**Target**: P1, §3 R30's replacement markdown.

**(a) Anchor** — item 3, unique substring: `3. **Add `editor`, `review`, `last_review`, `draft_set`** to the `jobs.get` mock envelope, and add the five signal keys (+ `client_name`) to the `list` mock rows.`

Replace with:

```markdown
3. **Add `editor` (with `mode`), `review`, `last_review`, `draft_set` (with `state` and `unsent_count`)** to the `jobs.get` mock envelope, and add the **six** signal keys — `awaiting_my_review`, `awaiting_their_review`, `change_count`, `editor_held_by`, **`editor_mode`**, `viewer_agreed` — plus `client_name` to the `list` mock rows.
```

**(b) Anchor** — item 4, unique substring: `4. **Add `api.openEditor / keepEditor / describeChangeSet / unstageChange / finalizeChanges / discardChanges / remind / getChangeSet / recordVerdict / closeReview`**, each mutating the mock collections so CD can drive the whole loop in the sandbox — including the three refusals a designer must be able to SEE: `editor_busy`, `awaiting_their_review`, `review_first`.`

Replace with:

```markdown
4. **Add `api.openEditor / openReview / keepEditor / releaseEditor / describeChangeSet / unstageChange / finalizeChanges / discardChanges / remind / getChangeSet / recordVerdict / closeReview`**, each mutating the mock collections so CD can drive the whole loop in the sandbox — including the refusals a designer must be able to SEE: **`editor_busy` in BOTH modes** (`{held_by, mode:'editing'|'reviewing', expires_at}` — they are two different banners and both must be reachable) and `review_first`. `409 awaiting_their_review` does NOT exist and must not be mocked. `api.openEditor` must be able to return a `change_set` whose `state` is `"submitted"` — that is the go-back-and-revise state, and its surface differs from a resume (no DISCARD, a "revision" framing, the whole package in the counter).
```

**(c) Anchor** — item 8, unique substring: `(so `editor_busy`, `editor_lost`, `review_first`, `awaiting_their_review`, `must_review_first`, `unsent_changes`, `reasoning_required`, `review_incomplete`, `empty_change_set`, `remind_throttled` all surface the way the real client would see them)`

Replace with:

```markdown
(so `editor_busy`, `editor_lost`, `review_first`, `must_review_first`, `unsent_changes`, `reasoning_required`, `review_incomplete`, `empty_change_set`, `remind_throttled` all surface the way the real client would see them)
```

**(d) Anchor** — item 9, unique substring: `9. **A fake clock for the lease.** The mock's `editor.expires_at` must be a real future timestamp and the mock must let the sandbox fast-forward it (`api.__expireLease()`), because the locked-out banner and the resume prompt are states CD cannot design without being able to reach them.`

Replace with:

```markdown
9. **A fake clock for the floor, and a mode switch.** The mock's `editor.expires_at` must be a real future timestamp and the mock must let the sandbox fast-forward it (`api.__expireLease()`) and plant either mode on either party (`api.__holdFloor('admin','reviewing')`), because the two locked-out banners, the resume prompt, the revise-a-sent-package state and the timed-out-review state are all states CD cannot design without being able to reach them.
10. **`change_items` mock rows carry `applied_at` / `applied_state`.** The submitted mock package's items are all applied; add one un-applied revision to the AUTHOR's view of it so the "you have un-sent revisions" prompt is reachable — and make sure the REVIEWER's `getChangeSet` does NOT return it, because that filter is a correctness rule, not a display choice.
```

---

### P4-R53 — P1 R31: §1.0.9b `editor.ts`

**Target**: P1, §3 R31's replacement text.

**(a) Anchor** (lines 4079–4080, two consecutive lines, unique):

```ts
export const TARGET_KINDS = ['field', 'section', 'money', 'title', 'payment'] as const;
export type TargetKind = (typeof TARGET_KINDS)[number];
```

Replace with:

```ts
export const TARGET_KINDS = ['field', 'section', 'money', 'title', 'payment'] as const;
export type TargetKind = (typeof TARGET_KINDS)[number];

// ---- The floor's two modes -------------------------------------------------
// ONE mutex on the job, held in exactly ONE mode, either excluding the other
// party (design pass P4). `editing` is MAKE CHANGES; `reviewing` is REVIEW. They
// share one column pair and one conditional UPDATE, which is precisely why two
// simultaneous acquisitions in different modes cannot both win — a second lock
// column would have been two acquisitions a builder must remember to check
// against each other. Exported because the mode reaches the wire in three
// places: jobs.get's `editor` block, jobs.list's `editor_mode`, and the
// `editor_busy` detail — and all three must spell it the same way.
export const EDITOR_MODES = ['editing', 'reviewing'] as const;
export type EditorMode = (typeof EDITOR_MODES)[number];
```

**(b) Anchor** — R31(d)'s spot-check, unique line: `if (JSON.stringify(m.TARGET_KINDS) !== JSON.stringify(['field','section','money','title','payment'])) { console.error('TARGET_KINDS drift'); process.exit(1); }`

Insert immediately AFTER that line:

```
if (JSON.stringify(m.EDITOR_MODES) !== JSON.stringify(['editing','reviewing'])) { console.error('EDITOR_MODES drift — the floor is a two-mode mutex and both spellings reach the wire'); process.exit(1); }
```

**(c) Anchor** — R31(a)'s bullet list, unique substring: `- **Every constant here has more than one consumer.** That is why they are here instead of at their point of use: `EDITOR_LEASE_MINUTES` is read by seven staging calls plus `keep-editor`;`

Replace with:

```markdown
- **Every constant here has more than one consumer.** That is why they are here instead of at their point of use: `EDITOR_LEASE_MINUTES` is read by seven staging calls plus `open-editor`, `open-review` and `keep-editor`; `EDITOR_MODES` is spelled at three wire sites that must agree;
```

---

### P4-R54 — P1 §4, §5 and the exit check

**Target**: P1, §4 · §5 · the exit check.

**(a) Anchor** (line 3964, the whole bullet, unique opener): `- **Withdrawing a submitted package.** The author who spots their own typo one second after FINALIZE must wait for the reviewer.`

Replace that entire bullet with:

```markdown
- **Withdrawing a transmitted package — un-sending it, as opposed to REVISING it.** ⚠ **This entry is NARROWED by design pass P4.** Revision is now IN scope: the author of a submitted package may take the editing floor, change what it says, add targets it never touched, and re-FINALIZE, which re-sends it (P4 F2/F5). What stays out is making it *not have happened*: a re-FINALIZE whose reversals would empty the package is `422 empty_change_set`, the whole transaction rolls back, and truth is left exactly as last sent. *Why:* un-sending needs a state the reviewer's live CTA can land on, an event type, a thirteenth email template, and an answer to "what happens to a review already in progress" — four pieces for a case with a cheap existing route. **The route:** revise into a package that still says something, or let the reviewer REJECT, which restores every value with a note and costs the author nothing but the other party's time. **Reopen trigger:** if live use shows a real pattern of same-session regret on a whole package, the fold is a `withdraw` action + one event type + one template, designed together and not one at a time.
```

**(b) Anchor** (line 3971, the whole bullet, unique opener): `- **A force-unlock / break-glass on the editor lease.** N1. There is no role priority and no override for anyone, including the admin.`

Replace that entire bullet with:

```markdown
- **A force-unlock / break-glass on the editor floor, in EITHER mode.** N1, and it now covers the reviewing mode too (P4 F1/F9): a reviewer who is mid-walk cannot be evicted by the author any more than the reverse. There is no role priority and no override for anyone, including the admin. The fifteen-minute ceiling is the recovery path, `release-editor` is the courteous exit, and the phone is the escalation. **Reopen trigger:** never, on the current two-party model — the only safe version is one where the holder is *asked*, which is discussion, which is off-platform.
```

**(c) Anchor** (line 3974, the whole bullet, unique opener): `- **Reordering `change_items` after the fact, or editing a submitted package's name/description.**`

Replace that entire bullet with:

```markdown
- **Reordering `change_items` after the fact.** `seq` is first-touch order and it IS "the order the changes were made"; re-sequencing it would make the review walk a rearranged account of a real sequence. Still refused. **(Design pass P4 NARROWS the other half of this entry: editing a submitted package's name and description IS now allowed while its author holds the editing floor, because they may also be changing what the package DOES, and a name that no longer describes it would be worse than no name. The reviewer is re-notified at re-FINALIZE, so they never read a stale name without also being told the package moved.)**
```

**(d) Append to §4's peer-owned list** — anchor (line 3959, unique opener): `- **The notification and email layer — P2.**`

Insert immediately BEFORE that bullet:

```markdown
- **The editor floor's two modes, the author's right to go back, and the per-item truth reference — P4** (`v8_4_3_DESIGN_PASS_EDITOR_FLOOR.md`). This pass's N7(a) is REVERSED there and `409 awaiting_their_review` retires; N7(b) STANDS, re-argued. Read P4 before applying any block in this section: it edits this document at thirty-odd sites, and its blocks land BEFORE these do.
```

**(e) Append two probes to §5** — anchor (line 3989, unique opener): `10. **`moddatetime` on the two new tables.**`

Insert immediately AFTER probe 10:

```markdown
11. **The floor's `mode` surviving the round trip, and the `jobs_edit_lock_mode_paired` CHECK.** Everything about the two-door mutex hangs on one enum column being written, read and nulled consistently by five paths (`acquire_editor_tx`, `keep-editor`, `release-editor`, `discard`/`finalize`/`close-review`'s releases, and `cancel_job_tx`). **Checkpoint: design pass P4's V-E11, which asserts exclusion in both directions and reads `mode` off both 409s.**
12. **`comparable(kind, after) is not distinct from comparable(kind, before)` as the net-nothing test, with `before` NULL on an add and `after` NULL on a remove.** `is not distinct from` treats two NULLs as equal, which is exactly right for the both-null skip in FINALIZE's mode selection and exactly wrong if it ever ran on an add/remove pair — it cannot, because one side is always non-null there, but the claim is load-bearing enough to see once. **Checkpoint: P4's V-E12, plus one deliberate add-then-remove of a section inside a single revision session, which must leave no section and no orphan item.**
```

**(f) The exit check.** Anchor (line 3995, unique substring): `(4) **The change-set object** — fields, lifecycle, the one-open/one-submitted rule as database facts, the explicit reading of §"Attempting Second Change Submission", and the committed answer on author lockout with both sides reasoned → **N5** · **N7** · §2.2.`

Replace with:

```markdown
(4) **The change-set object** — fields, lifecycle, the one-open/one-submitted rule as database facts, the explicit reading of §"Attempting Second Change Submission", and the committed answer on who may hold the editor with both sides reasoned → **N5** · **N7** (⚠ **N7(a) was REVERSED by design pass P4 on Sean's 2026-07-30 correction; N7(b) stands. The invariant is the anti-queue rule, and the protection N7(a) silently provided is now the floor's `reviewing` mode.**) · §2.2.
```

**(g)** Anchor (line 3997, unique substring): `**Three of Sean's proposed mechanisms were replaced, each naming the requirement it serves**:`

Replace with:

```markdown
**Three of Sean's proposed mechanisms were replaced by this pass, each naming the requirement it serves** (design pass P4 replaces two more — the author lockout, and the "reopen the package" reading of a going-back author):
```

---

### P4-R55 — **VOIDS P2-R5.** The skeleton migration clause is SIXTEEN columns

**Target**: `assets/docs/archive/v8_4/v8_4_1_IMPLEMENT.md`, § Slice-1 PINNED SKELETON, after P1's R2(c) has landed. ⚠ **POST-P1's R2(c). P2-R5 must NOT be applied** — it rewrites the same sentence to fifteen and would drop `edit_lock_mode` from the enumeration. Everything P2-R5 decided is carried verbatim below.

**Anchor** — P1's R2(c) replacement text, unique substring: `**Table shape changes: seventeen additive nullable columns** — \`jobs.admin_last_notified_at\`, \`jobs.client_last_notified_at\`, **\`jobs.edit_lock_by\`**, **\`jobs.edit_lock_acquired_at\`**, **\`jobs.edit_lock_expires_at\`**, \`contract_sections.parent_key\` with its two constraints, **ten on \`clients\`** and **one on \`email_log\`** —`

Replace that whole substring with:

```markdown
**Table shape changes: sixteen additive nullable columns** — **four on `jobs` (the editor FLOOR: `edit_lock_by`, `edit_lock_mode`, `edit_lock_acquired_at`, `edit_lock_expires_at`, plus the `jobs_edit_lock_mode_paired` CHECK)**, `contract_sections.parent_key` with its two constraints, **ten on `clients`** and **one on `email_log`** —
```

**And in the same clause, replace** `(SQL functions for the transaction story + the session-digest tracking columns + the onboarding/auth-token columns + the **contract-editing spine**, design pass v8.4.3)` **with**:

```markdown
(SQL functions for the transaction story + the onboarding/auth-token columns + the **contract-editing spine**, design pass v8.4.3)
```

**The arithmetic, carried in-line so it is never re-derived wrong.** P1 wrote **17** = 2 digest + 3 lease + `parent_key` + 10 `clients` + 1 `email_log`. **P2 removes 2**: `jobs.admin_last_notified_at` / `client_last_notified_at` were the session digest's watermark; the digest is retired and every negotiation email fires inline in its own action, so nothing reads or writes them — and because the migration has never been pushed they are **never added** rather than dropped. **P4 adds 1**: `jobs.edit_lock_mode`, which is what makes the floor a two-door mutex. **17 − 2 + 1 = 16**, four of them on `jobs`. *(`change_items.applied_at` and `applied_state` are inside `create table change_items` and are deliberately NOT in this count, which enumerates `alter table` on tables that already exist.)*

---

### P4-R56 — **VOIDS P2-R17(c).** The §1.2.0 prose is SIXTEEN columns

**Target**: `v8_4_1_IMPLEMENT.md` §1.2.0, after P1's R10(a) has landed. ⚠ **POST-P1's R10(a). P2-R17 parts (a), (b), (d) and (e) are UNTOUCHED and still apply** — only its part (c) is void.

**Anchor** — P1's R10(a) replacement text, unique substring: `One migration. **Seventeen additive nullable columns** — two on \`jobs\` (digest tracking), **three more on \`jobs\` (the editor lease)**, \`contract_sections.parent_key\` with its two constraints, ten on \`clients\` and one on \`email_log\`.`

Replace that sentence with:

```markdown
One migration. **Sixteen additive nullable columns** — **four on `jobs` (the editor FLOOR: `edit_lock_by`, `edit_lock_mode`, `edit_lock_acquired_at`, `edit_lock_expires_at`, with the `jobs_edit_lock_mode_paired` CHECK pairing holder and mode)**, `contract_sections.parent_key` with its two constraints, ten on `clients` and one on `email_log`. *(The session-digest watermark pair — `jobs.admin_last_notified_at` / `client_last_notified_at` — is NOT added: the digest is retired and every negotiation email now fires inline in its own action, so nothing reads or writes them; the migration has never been pushed, so they are never created rather than dropped — design pass v8.4.3 notification amendment. `edit_lock_mode` is the floor's second door — design pass P4. `change_items.applied_at` / `applied_state` are inside the new table and are not in this count.)*
```

**And in the same paragraph**, anchor (unique substring): `plus three INTERNAL helpers never exposed to RPC (\`section_place\`, \`truth_snapshot\`, \`apply_target\`)`

Replace with:

```markdown
plus **four** INTERNAL helpers never exposed to RPC (`section_place`, `truth_snapshot`, `comparable`, `apply_target` — the lockdown block revokes exactly these four)
```

---

### P4-R57 — P2-R27's `endSession` clears the mode ⚠ **POST-P2-R27**

**Target**: `v8_4_1_IMPLEMENT.md` §1.4.e, after P2-R27's full replacement has landed.

**Anchor** — inside P2-R27's rewritten `endSession`, the lease-release UPDATE's object literal, unique substring: `{ edit_lock_by: null, edit_lock_acquired_at: null, edit_lock_expires_at: null }`

Replace with:

```ts
{ edit_lock_by: null, edit_lock_mode: null,
  edit_lock_acquired_at: null, edit_lock_expires_at: null }
```

*(If P2-R27's text spells the same object across more than one branch — it releases an admin's leases across all jobs and a client's only on their own — apply the same replacement to **every** occurrence within `endSession`. `edit_lock_mode` must always move with `edit_lock_by`: the `jobs_edit_lock_mode_paired` CHECK rejects a row that has one without the other, so a release that nulls only the holder would raise. **This is the single most likely place for that CHECK to bite, which is why it is called out rather than left to be discovered by a failing integration test.**)*

**And in P2-R27's envelope note**, the count `leases_released` keeps its name and its meaning: a floor released in either mode counts once.

---

### P4-R58 — P2-R21's `finalizeChanges` carries `revised` ⚠ **POST-P2-R21**

**Target**: `v8_4_1_IMPLEMENT.md` §1.2.10, after P2-R21's full replacement of `finalizeChanges` has landed.

**(a) Anchor** — P2-R21's replacement text, unique substring:

```ts
    const r = await notifyChangesSubmitted(access.job, data.change_set, itemsQ.data ?? [],
                                           wasAgreed, requestBaseUrl(req));
```

Replace with:

```ts
    const r = await notifyChangesSubmitted(access.job, data.change_set, itemsQ.data ?? [],
                                           wasAgreed, requestBaseUrl(req),
                                           data.revised === true);
```

**(b) Anchor** — P2-R21's replacement text, the return, unique substring:

```ts
  return res.status(200).json({ ok: true, job_id, status: data.status,
    change_set: data.change_set, item_count: data.item_count, events: data.events,
    notified });
```

Replace with:

```ts
  return res.status(200).json({ ok: true, job_id, status: data.status,
    change_set: data.change_set, item_count: data.item_count, events: data.events,
    revised: data.revised === true, notified });
```

*(`revised` comes from `finalize_change_set_tx`, which reads `submitted_at is not null` BEFORE re-stamping it — design pass P4 F5. It is the only input the "Revised —" subject needs, and reading it after the RPC would be too late for exactly the reason P2 already documented for `wasAgreed`.)*

---

### P4-R59 — P2-R10's `changes-submitted.ts` gets its revised variant ⚠ **POST-P2-R10** *[P2's owner may reword the copy]*

**Target**: `v8_4_1_IMPLEMENT.md` §1.0.7, after P2-R10's `changes-submitted.ts` module has landed, plus P2-R27's `notifyChangesSubmitted`.

**A package can now move twice** (design pass P4 F14): its author may go back, revise it, and re-FINALIZE, which re-sends it. The reviewer must be able to tell a first send from a revision **in the subject line**, because a second email under an identical subject reads as a duplicate and gets ignored.

**(a) The module's signature and subject.** `changesSubmittedEmail({...})` gains `revised: boolean`. The subject becomes:

```ts
const subject = `${revised ? 'Revised — ' : ''}${trunc(set_name, 60)} — ${n} change${n === 1 ? '' : 's'} to review — ${job_title}`;
```

**(b) The preheader and the lead line**, when `revised` is true:

- preheader: `<author> revised these and re-sent them <stamp> · <first 90 chars of the description>`
- lead: *"<author> revised the changes they sent you on <job_title> and sent them again."*
- and one line under the package box: *"This replaces what they sent before — the list below is the current version."*

**(c) The NEVER-contains list is unchanged, and gains one entry**: **never a diff of the revision against the previous send.** The reviewer's walk shows each change against its ORIGINAL pre-package value (`before` is written once, at first touch, and never re-derived — P4 F4), so a "what changed since last time" section in the email would describe a comparison the app deliberately does not make.

**(d) `notifyChangesSubmitted(job, set, items, wasAgreed, baseUrl, revised)`** — one more positional argument, threaded straight through to the template. Its `email_log` `template_key` stays **`changes_submitted`**: a revision is the same kind of message to the same recipient, and splitting the key would make "did the package email fire?" two questions in the durable log for no gain. *(This is P2's D5 reasoning applied to a case D5 did not yet have.)*

**⚠ This block is P4 naming a requirement inside P2's module. The mechanism is fixed (the subject must distinguish a revision); the exact wording is P2's owner's to set, and re-wording it changes nothing else.**

---

### P4-R60 — P2's design text: the fourth moment ⚠ **POST-P2**

**Target**: `assets/docs/archive/v8_4/v8_4_3_DESIGN_PASS_NOTIFICATIONS_AMENDMENT.md`.

**(a) D1's table.** Anchor (line 49, unique): `| a package is still waiting | `remind` | the REVIEWER | that it is waiting, how long, and how many changes |`

Insert immediately AFTER that row:

```markdown
| a package is **revised and re-sent** | `finalize-changes` on a `submitted` set | the REVIEWER | that it changed and what it says now — `changes_submitted` again, with `revised: true` and a `Revised — ` subject (design pass P4 F14) |
```

**(b) §2.2's send-site ladder.** Anchor (line 309, unique): `| `finalize-changes` | the RPC returned `change_set.state === 'submitted'` | at `draft` the set closes → `notified:false`, no send |`

Insert immediately AFTER that row:

```markdown
| `finalize-changes` (a RE-send) | the RPC returned `revised: true` and applied or reversed at least one item | a re-send that would say nothing is `422 empty_change_set` and returns **before** any send exists — the throttle on re-notification is the database, not a timer |
```

**(c) P2-R40(e)'s console bullet.** Anchor — inside P2-R40(e)'s replacement markdown, unique substring: `puts `awaiting_my_review`, `awaiting_their_review`, `change_count`, `editor_held_by` and `viewer_agreed` on every `jobs.list` row (P1's R14)`

Replace with:

```markdown
puts `awaiting_my_review`, `awaiting_their_review`, `change_count`, `editor_held_by`, `editor_mode` and `viewer_agreed` on every `jobs.list` row (P1's R14, amended by P4-R36 — `editor_mode` is what separates *"Sean is editing"* from *"Sean is reviewing your changes"*, two different answers to the console's question)
```

**(d) §4's floor-event bullet.** Anchor (line 2804, unique substring): `- **An email when a party takes or loses the editor.**`

Replace that bullet's final sentence — anchor: `**Reopen trigger:** none foreseen — a lease is not a package.` — with:

```markdown
**Reopen trigger:** none foreseen — a floor is not a package, and design pass P4's second mode does not change that: a reviewer opening a review, an author going back to revise, and either of them stepping away are all in-the-moment states with a live free-at time that the surface carries and an email never could.
```

---

### P4-R61 — P3: two sentences

**Target**: `assets/docs/archive/v8_4/v8_4_3_DESIGN_PASS_VALUE_LAYER.md`.

**(a) Anchor** (line 306, unique substring): `**every editor surface is read-only unless the viewer holds the editor lease AND an open change set.**`

Replace with:

```markdown
**every editor surface is read-only unless the viewer holds the editor floor IN `editing` MODE and owns a WORKING change set** (one in `open` state, or the `submitted` package they are going back to revise — design pass P4 F2/F3).
```

**(b) Anchor** (line 479, unique substring): `**Everything else on these surfaces is P1's** — `editor_busy`, `editor_lost`, `review_first`, `awaiting_their_review`, `stale_draft`, `parent_staged_for_removal`, `empty_change_set`, `review_incomplete`, `reasoning_required`, `423 edit_locked`.`

Replace with:

```markdown
**Everything else on these surfaces is P1's** — `editor_busy` (now carrying `mode`), `editor_lost`, `review_first`, `stale_draft`, `parent_staged_for_removal`, `empty_change_set`, `review_incomplete`, `reasoning_required`, `423 edit_locked`. (**`awaiting_their_review` is RETIRED** — design pass P4 F2: the author of a submitted package may go back and revise it, so nothing raises it.)
```

---

## §4 Explicitly out of scope — deliberately not designed here, with reasons

**Peer-owned (named seams, not omissions).**

- **The spine itself — P1.** The lease's duration and refresh cadence, the change set, the staged store, the op-transition table, the stale-draft rebase, FINALIZE/DISCARD/RESUME/REMIND's bodies, the review walk's three verdicts and its required notes, the terminal A/B toggle, the event vocabulary. **This pass amends four decisions inside it and redesigns nothing else.** The seam it consumes and gives back: one `jobs` row carrying four floor columns, and `change_items` carrying two more.
- **The notification layer — P2.** What each email says. This pass hands over exactly one new fact — a package can move a fourth time, and the reviewer must be able to tell a revision from a first send in the subject line (F14 · P4-R58 · P4-R59). It changes no template's structure and adds no thirteenth kind.
- **The value and document layer — P3.** Unchanged in every respect except two sentences (P4-R61): the read-only rule now names the mode and the working set, and `awaiting_their_review` leaves its error list. P3's RESET design is unaffected and is now safe against applied items either way (F4).

**Genuinely out of scope, each with its reason and its reopen trigger.**

- **Un-sending a transmitted package.** Revision is in; withdrawal is out. See P4-R54(a) for the four pieces it would need and the two cheap routes that already exist.
- **Naming the author's discarded revisions after a review closes first.** F10, with its one-line reversal (flagged 6). The loss requires abandonment and what is lost was never transmitted.
- **A queue of packages, in any form.** This is the thing Sean is closing, said plainly so nobody re-opens it as a convenience: *"We're merely trying to avoid a queue because those queued batches of changes coming from either party would likely be based on things not resolved yet."* At most one package per job, forever, whatever the floor is doing. **Reopen trigger: none.**
- **Letting the reviewer edit before answering.** F6. If it is ever reversed it is still one line (`P409V`), but the anti-queue rule then needs a different guard and the `23505`-after-twenty-minutes trap comes back — reverse it only together with a design for that.
- **A third floor mode** (e.g. "signing", "reading"). Two modes exist because two acts can conflict over the same document. A reader holds nothing, deliberately (P4-R45 pin (a)), and `signing`+ is a status freeze rather than a floor. **Reopen trigger:** a Slice-2 act that must exclude editing for longer than fifteen minutes — at which point the honest answer is probably a status, not a mode.
- **Making the floor's lease length mode-dependent** (e.g. a longer reviewing lease for a long walk). Tempting and refused: two durations means two recovery stories, two heartbeat cadences and two things to get wrong, and the heartbeat already keeps an ACTIVE reviewer's floor alive indefinitely. The fifteen minutes is a ceiling on ABSENCE, and absence looks the same in both modes. **Reopen trigger:** live evidence that reviewers routinely lose the floor mid-walk despite the heartbeat, which would be a heartbeat bug first.
- **Telling the reviewer, by email, that the author is revising.** F14 and P2's §4, held. A floor is not a package.
- **Multi-party editing, live collaborative editing, an in-app discussion thread, per-item deep links, server-enforced "you paged through".** All unchanged from P1's §4, and none is touched by the floor.

---

## §5 Needs-verify probes — flag-don't-assert, each with a named live checkpoint

1. **The two-mode conditional UPDATE as a real mutex under concurrency.** The whole design is that `open-editor` and `open-review` write the same row through the same predicate, so a simultaneous pair cannot both win. The statement shape is already proven in this codebase (`open-to-client`'s atomic guard+write, `agree`'s CAS, P1's own lease), so what is genuinely new is only the mode column riding along. **Checkpoint: P4-R44's V-E11, plus one deliberately concurrent `open-editor` / `open-review` pair.** Fallback: none needed — the same statement shape already ships.
2. **`alter table jobs add constraint jobs_edit_lock_mode_paired check ((edit_lock_by is null) = (edit_lock_mode is null))` against every release path.** Six sites null the floor (`discard`, `finalize`, `close-review`'s approve branch, `release-editor`, `agree`'s empty-set branch, `endSession`) and the CHECK rejects any that nulls one without the other. **Checkpoint: V-E11's release + V-E8's discard + a sign-out with the floor held (P2's W-block).** ⚠ **P4-R57 exists because `endSession` is the likeliest site to miss.** Fallback: drop the constraint and add a V-E0 assertion that no row ever holds one of the pair alone.
3. **`.not('applied_at', 'is', null)` on supabase-js v2**, at four sites. The filter grammar is the part worth seeing rather than recalling. **Checkpoint: V-E11's item count and V-E12's `unapplied` tally.** Fallback: select the column and filter in TS — the row counts are one package's worth by construction.
4. **`JSON.stringify(after) !== JSON.stringify(applied_state)` as the "un-sent revision" display predicate.** It is used in `countItems` and in `agree`'s guard, and it depends on PostgREST returning both `jsonb` columns with the same key order — which `jsonb` guarantees on write, but this is a claim rather than a memory. It is deliberately a *display* predicate everywhere except `agree`, where a false negative would let assent be recorded over un-sent work. **Checkpoint: V-E12, whose `draft_set` must be non-null between the revision and the re-FINALIZE and null after it; plus one `agree` attempted mid-revision, which must return `409 unsent_changes`.** Fallback: compare in SQL via a tiny `select count(*) … where after is distinct from applied_state` RPC, which is the authoritative form anyway.
5. **`is not distinct from` over two NULL `jsonb` values inside `comparable()`**, which is what makes FINALIZE's both-null skip work and what keeps a cascade-reverted child from raising `P0404`. Postgres semantics say two NULLs are "not distinct", so the skip fires — but this is the single line that turns a reversal cascade from a crash into a no-op. **Checkpoint: §4's add-a-parent-and-a-child, then revert the parent, inside one revision session.**
6. **The `changes_submitted` event firing twice for one package, and P2's row-count identity surviving it.** P2 asserts `composeChangeRows(items).length === items.length === change_set.item_count`. After a re-send every item in the set is applied (F5's post-condition), so the identity holds — but it holds *because* of a post-condition proved in a different pass's SQL. **Checkpoint: V-E12 followed by P2's W4′, asserting the second email's row count equals the response's `item_count`.**
7. **`apply_target`'s reparent-to-top rescue, now that it exists** (P4-R27). It was a comment before and is code now, so it has never run. **Checkpoint: P1's V-E5 extended — stage a delete of a PARENT and of one of its children in one package, FINALIZE, then REJECT the child's removal while the parent's removal stands approved; the child must return at top level with `reparented_to_top: true` rather than raising `422 invalid_parent`.**
8. **The heartbeat's mode-agnosticism under a review that outlives the walk's first fifteen minutes.** `keep-editor` filters on `edit_lock_by` alone, so it refreshes a `reviewing` floor without knowing it is one — which is the intent, and it means a long walk never lapses. **Checkpoint: the browser lap in P4-R50 — a 20-minute review with the 4-minute heartbeat running, and the author confirming `editor_busy { mode: 'reviewing' }` throughout.**
9. **Whether `requireJobAccess`'s job read already selects the floor columns.** P1's R13/R14 read `job.edit_lock_by` and `job.edit_lock_expires_at` off `access.job` without saying where they came from, and this pass adds `edit_lock_mode` to that set plus a `recordVerdict` guard that depends on it. **This is a flag, not an assertion: I could not confirm from the corpus that `requireJobAccess` selects `*` or a named list.** **Checkpoint: read `api/_lib/supa.ts`'s `requireJobAccess` at build time and, if it uses a pick-list, add all four floor columns to it — and add one assert to V-E11 that `jobs.get`'s `editor.mode` is non-null while a floor is held.**

---

## §6 Count impact — every number this pass moves, at every site

**Stated once, here, so the orchestrator reconciles in one place.** P1's own instruction applies: recompute from the live text after all four passes land rather than trusting prose.

**Additive nullable columns on EXISTING tables** — the number in P1's R2(c) and R10(a), rewritten by P2 and again by P4:

| stage | number | composition |
|---|---|---|
| P1 as written | 17 | 2 digest + **3 floor** + `parent_key` + 10 `clients` + 1 `email_log` |
| after P2 (−2) | 15 | the digest watermark pair is never added |
| **after P4 (+1)** | **16** | **4 floor** (`edit_lock_by`, **`edit_lock_mode`**, `_acquired_at`, `_expires_at`) + `parent_key` + 10 `clients` + 1 `email_log` |

- **Sites**: P1 R2(c) and P1 R10(a) still say "seventeen" and are **deliberately left alone** so P2's anchors survive; the number becomes correct only after **P4-R55** (skeleton) and **P4-R56** (§1.2.0 prose), which **VOID and replace P2-R5 and P2-R17(c)**. P2-R17's parts (a), (b), (d), (e) still apply.
- **Also moved**: `V-E0` expects **4** lease columns, not 3 (**P4-R44a**). `CONTRACT_PAYMENTS.md`'s data-model bullet says **four**, not three (**P4-R51a**). The commit message names the floor (**P4-R31**).

**Table constraints**: **+1** — `jobs_edit_lock_mode_paired`. Sites: P4-R19(a) (DDL), P4-R30(b) (rollback), P4-R44(a) (V-E0's assert).

**Columns inside `create table change_items`**: **15 → 17** (`applied_at`, `applied_state`). **These are NOT in the "additive nullable columns" count**, which enumerates `alter table` on tables that already exist — stated because it is the obvious way to get 16 wrong.

**SQLSTATEs**: **16 → 15**. `P409W` retires with N7(a); nothing is added. Sites: P1 R10(b) (**P4-R18**), P1 R12(d)'s `mapDbError` (**P4-R33**), P1 R23(b)'s "the set is now sixteen" (**P4-R46a**).

**Canonical error rows**: **−1**. `409 awaiting_their_review` is deleted (**P4-R15b**). `409 editor_busy` gains a `mode` detail key; no code is added.

**`api/jobs.ts` actions**: **21 (as P1 wrote it) → 25**, and P1's 21 was itself wrong by two. **25 = 24 dispatcher `case` labels + `get`** (routed before the switch as the one GET). Added: `open-review`, `release-editor`. Sites: P1 R2(a) (**P4-R14**), P1 R12(a) header and R12(e) switch (**P4-R34**). *Verified against the live dispatcher at `v8_4_1_IMPLEMENT.md:4676–4702` — 13 cases + `get` = the guide's stated 14, which is the arithmetic P1's 21 does not satisfy.*

**Slice-1 SQL functions**: **NINE, unchanged.** `open-review` reuses `acquire_editor_tx`; `release-editor` is one conditional UPDATE with no RPC. **One SIGNATURE changes**: `acquire_editor_tx(text, text, int)` → `acquire_editor_tx(text, text, text, int)`, at four sites — R10(d)'s definition (**P4-R20**), R10(f)'s revoke and grant (**P4-R29**), R10(g)'s drop (**P4-R30a**).

**Internal helpers**: **FOUR**, and P1 said two in R5 and three in R10(a) while revoking four. Corrected at **P4-R16** and **P4-R56**.

**Event types**: **16, unchanged.** No type is added or retired. `changes_submitted`'s payload gains an additive `revised` key.

**`jobs.get` envelope keys**: **14, unchanged.** `editor` gains `mode` inside itself; `draft_set` gains `state` and `unsent_count` inside itself.

**`jobs.list` row keys**: client **10 → 11**, admin **12 → 13** (`editor_mode`). Sites: the pinned envelope prose, the two jq-sorted asserts, the role-shaped-exception pin's "five signals" → "six" (**P4-R36**), and P2-R40(e)'s console bullet (**P4-R60c**).

**Email template kinds**: **12, unchanged.** A revision re-uses `changes_submitted` and its `template_key`.

**Execution-time verify probes**: P1's R23 count instruction is unchanged in form — **+2** here (**P4-R46b**), on top of P1's own arithmetic. **Do not hand-edit the total**; recompute last.

**V-E probes**: **10 → 12** (V-E11, V-E12). Site: **P4-R44e**, and the testing addendum's "ten V-E probes" → "twelve" (**P4-R50b**).

**Files touched by this pass**: five — `v8_4_3_DESIGN_PASS_CONTRACT_EDITING.md` (54 blocks), `v8_4_1_IMPLEMENT.md` (2, both POST-P1/POST-P2), `v8_4_3_DESIGN_PASS_NOTIFICATIONS_AMENDMENT.md` (1), `v8_4_3_DESIGN_PASS_VALUE_LAYER.md` (1), plus the three POST-P2 blocks that land in `v8_4_1_IMPLEMENT.md` through P2's own text. **No new file is created and no code file is touched.**

---

**Exit check** — every item in the charge has a designed answer, with no TBD and no either/or.

(1) **N7(a) reversed** — the author may go back, with both sides reasoned, the invariant that survives named (anti-queue), and the protection it silently provided re-homed → **F2** · **F3** · **P4-R4**. (2) **N7(b) checked and KEPT** — against the working assumption this pass was commissioned with, argued from Sean's own *"or at the end"*, with the symmetry objection answered → **F6** · structural finding (1). (3) **The floor** — one column pair, two modes, one predicate, the guard order, the 409 that names the mode, and why it is not two locks → **F1** · **F7** · **P4-R19** · **P4-R20**. (4) **The reviewer's door and the walk's writes** — `open-review`, the floor requirement on `record-verdict`/`close-review`, and the terminal toggle as a mode conversion → **F8** · **P4-R26** · **P4-R39** · **P4-R41**. (5) **The blocking cost, honestly** — named, bounded four ways, and given an explicit exit that also closes a gap P1 left → **F9** · **P4-R39**. (6) **The mixed set** — `applied_at`/`applied_state`, the staleness reference, the `after == before` no-op rule, the two op-transition amendments, and RESET made total → **F4** · **P4-R19b** · **P4-R22** · **P4-R23**. (7) **Re-FINALIZE** — apply-what-moved, reverse-what-says-nothing, the state-derived mode, the post-condition F10 rests on, and `422 empty_change_set`'s three arithmetics → **F5** · **P4-R25**. (8) **The reviewer never answers a phantom** — the applied-only filter at four sites and `close-review`'s cleanup, with the one accepted loss stated plainly → **F10** · **P4-R26** · **P4-R40**. (9) **N8's reason repaired** — the rule kept, its dead justification replaced → **F11** · **P4-R5**. (10) **`agree`** — `must_review_first` untouched, `unsent_changes` widened, the empty cases split by set state → **F12** · **P4-R37**. (11) **Symmetry** — audited rule by rule, with the two surviving role-shaped facts named → **F13**. (12) **The notification consequence** — not falsified by construction, one fourth moment, one subject prefix, no thirteenth template → **F14** · **P4-R58** · **P4-R59** · **P4-R60**. (13) **The counts** — every number moved, at every site, in one table → **§6**. (14) **Three defects already in P1** — the action count, the helper count, and the reparent promise its SQL does not keep → structural findings (3) and (4) · **P4-R14** · **P4-R16** · **P4-R27**.

**Two of P1's mechanisms were replaced, each naming the requirement it serves**: the author lockout → the floor's second mode, because the requirement was *"a reviewer must never read diffs that are being rewritten under them"* and a lockout enforced it for days where a lock enforces it for minutes (**F1/F2**); and the obvious reopen-the-package reading of a going-back author → the package stays `submitted`, because the requirement was *"the reviewer's obligation and the email already sent must both stay true"* and reopening satisfies neither (**F3**). **P1's N7(b), and every other decision in P1, P2 and P3 not named on the VOID list, is KEPT** — and where it is kept the reason is stated at the point of use. Nothing above is deferred without a named reason in §4, and no alternative is left open anywhere in this document.
