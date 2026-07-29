# v8.4.3 — Functionality Design Pass: the value and document layer (amount expressions, gated `{{variables}}`, the modal's tab groups, the diff contract)

**Date**: 2026-07-29 · **Status**: DESIGN PASS — feeds the v8.4.3 fold. **This pass is P3 of three.** P1 (`v8_4_3_DESIGN_PASS_CONTRACT_EDITING.md`) owns the contract-editing spine — the editor lease, the change set, the staged edit store, the review walk. **This pass BINDS to P1's objects and never redesigns them**: every value the UI edits becomes a `change_items` row through P1's `stage_change_tx`, every diff is rendered over P1's `before`/`after` snapshots, and the change counter is P1's `item_count`. P2 (`v8_4_3_DESIGN_PASS_NOTIFICATIONS_AMENDMENT.md`) owns the notification/email layer. §4 names every seam, in both directions.

**Source of truth for this pass**: `assets/docs/archive/v8_4/uxui_CONTRACT_EDITING.md` — Sean's own screen-by-screen walk, § "THE UI SURFACES" and § "FULL CONTRACT UI". Where that document states a **REQUIREMENT** it is law; where it proposes a **MECHANISM** it is a strong default this pass may replace only by naming the requirement it serves and arguing the replacement serves it better. Every replacement is labelled **⟲ MECHANISM REPLACED** at the point it happens; there are **four**, all in §1, all listed again in the exit check. Every mechanism KEPT is marked **✓ KEPT** with the reason.

**What this pass resolves.** Sean asked two questions in his own words and answered neither, deliberately:

> *"I'm open to this mechanism — but hopefully it is clear to you that we need to somehow help them be able to calculate values of any kind because they could have 10 milestone payments or 2. I gave 50% and remaining as basic examples but there must be a better way."*

> *"The {{section placeholders}} containing {{value placeholders}} were there from the very beginning! However, when putting it into practice, obviously we couldn't let users accidentally delete the important terms so we had to make them more robust somehow and this was my proposed solution though I'm open to other methods to achieve the same necessary UX."*

So `=50%` and `remaining` are **examples, not a spec**, and the chunked-variable mechanic is a **proposal against a stated requirement** ("nobody can accidentally destroy a key contract term"). This pass designs the value system that scales from two milestones to ten, the document system that makes a key term undestroyable, the tab groups that map every modal field onto the 29-key catalog, and the rendering contract for the post-it diff, RESET, the quick-add clause dropdown, and the change counter.

**What stands unchanged.** Every locked decision. P1's whole spine. The 29-field catalog's membership and classes. The 24-row section library's text. `ALLOWED_BODY_TOKENS` / `REQUIRED_TOKENS` / `validateSectionBody` and the one-level-nesting rule. The stored form of a section body (a markdown-subset text column carrying literal `{{field_key}}` tokens — `ADDENDUM_TEMPLATES` §6 item 10, "do not re-open"). Integer cents. The schema: `payment_requests.amount_cents int not null check (amount_cents > 0)`, `jobs.total_cents` / `discount_cents` `int not null … >= 0`. **This pass proposes ZERO migration deltas.**

---

## AWAITING SEAN — **EMPTY**

Nothing on this list. Both of Sean's open invitations were invitations to *decide*, not questions to return to him, and every remaining call was reversible and goal-consistent, so it was **made and flagged** (`~/.agents/AGENTS.md` § VI). The flagged-reversible list is below so a reader sees exactly what was decided rather than asked, with each reversal in one line.

| # | Decision | Reverse by |
|---|---|---|
| 1 | Amount shorthand resolves at ENTRY and is never stored (V1) | it is the whole of V1–V5; storing expressions is a new design, not a flag |
| 2 | Percentages are of **net owed** (`total − discount`), not gross total (V2) | change `netOwedCents` to `total_cents` in `resolveAmountInput`'s ctx |
| 3 | Split-evenly's residue cents go to the **LAST** row in fire order (V5) | move `amounts[n-1]` to `amounts[0]` in `splitEvenly` |
| 4 | The delete-block is replaced by warn-and-name + an activation gate (V11) | re-add a client-side block; the activation row stands either way |
| 5 | Sean's **"Freelancer" tab is read as "Parties"** and holds both parties (V14) | split `TAB_GROUPS[0]` into two groups; the field membership does not move |
| 6 | **Eight** value tabs, section-mirrored (V13) | merge groups 5–8 into one "Terms" tab; `TAB_GROUPS` is one constant |
| 7 | An authoring note is set-or-replace, never clearable to empty (V18) | it needs a `note` sentinel in P1's `stage_change_tx` — see V18's reasoning first |
| 8 | Money is capped client- AND server-side at `int4` max (V6) | drop `MONEY_MAX_CENTS`; the DB then 500s instead of 400s |

---

## §1 The design

### V1 — No amount expression is ever stored. The shorthand resolves AT ENTRY, into integer cents, and what survives is a plain number

**The requirement**, in Sean's words: *"we need to somehow help them be able to calculate values of any kind because they could have 10 milestone payments or 2."* The helping is real. The persistence is not.

**Decision: there is no expression column, no stored formula, no dependency graph, and no parser on the wire.** `payment_requests.amount_cents` is `int not null check (amount_cents > 0)` and it holds a resolved number, exactly as it does today. The shorthand is an **input coercion** — the same class of thing as typing `1,500` and getting `$1,500.00` — that runs in the browser on blur/Enter, replaces the cell's contents with the resolved amount, and is gone. What reaches `upsert-payment` is `amount_cents: 225000`, which its existing `Number.isInteger(b.amount_cents) && b.amount_cents > 0` guard already demands, and what reaches P1's `change_items.after` is that same integer — satisfying P1's N13 seam verbatim (*"`change_items.after` always carries RESOLVED integer cents … no expression ever reaches the database"*).

**Why not a stored grammar** — three reasons, in order of weight:

1. **A stored `=50%` makes a total change silently rewrite the signed contract.** The schedule prints in the contract (`ADDENDUM_TEMPLATES` §2c); an amount that moves because someone edited a different field is a contract change nobody authored and nobody reviewed. The charge states this as law — *"A silent recompute is forbidden"* — and the cheapest way to obey a prohibition is to remove the mechanism that could violate it. With no stored expression, a silent recompute is not policed; it is **impossible**.
2. **A grammar is a language to teach.** `GOALS.md` #3 names the audience as non-technical business owners. A mini-language needs a parser, error copy, precedence rules, and a help article; the value it adds over a button is one keystroke.
3. **Sean floated the replacement himself** — *"or maybe just prefab buttons for them to quick add amounts like half?"* — and then asked for better than both.

**⟲ MECHANISM REPLACED (1).** *Requirement served:* an author with two milestones or ten must be able to distribute the money without arithmetic. *What replaces it:* a **money input that accepts three shorthands and resolves them on the spot** (V2), plus a **two-command allocator** (V3). *Why it serves the requirement better:* the ten-row case becomes ONE click (Split evenly) instead of ten typed expressions; the two-row case stays two keystrokes (`50%`, `rest`); every resolved value is visible, editable, and answerable in review as a number rather than a formula the reviewer has to evaluate in their head; and the whole system has no state to go stale.

*(Goals 2 — every negotiated value is a row, never prose, and never a formula that has to be re-evaluated to know what was agreed; 5 — correctness where money and law meet; 6 — the schedule stays data.)*

### V2 — The three shorthands, their exact grammar, and every refusal

The amount cell accepts, case-insensitively, after `trim()`:

| input | meaning | resolves to |
|---|---|---|
| `1500` · `1,500` · `$1,500` · `1500.00` · `$1,500.50` | a money amount; a **bare number is DOLLARS** | `dollars * 100 + cents` |
| `50%` · `50 %` · `33.33%` · `=50%` | that percentage **of net owed** (`total_cents − discount_cents`) | `Math.round(netOwed * p / 100)` |
| `rest` · `remaining` · `=remaining` | net owed minus every OTHER live row on screen | `netOwed − otherRowsCents` |

**The leading `=` is accepted and ignored.** Sean's own examples are `=50%` and `remaining`; anyone who types the notation from the walk must not be met with an error. It is a courtesy, not a syntax.

**Percentages are of NET OWED, not gross total.** The signing invariant is `sum(non-void rows) = total − discount`; if percentages were of gross, a job with a discount could never be split to 100% and every percentage would be a trap. State it in the help text: the cell's hint is `Enter an amount like 1,500 — or 50% or "rest".`

**Every refusal, with its copy** (all inline on the cell; nothing is staged, nothing is lost):

| condition | copy |
|---|---|
| empty | *Enter an amount like 1,500 — or 50% or "rest".* |
| `%` or `rest` while `net owed ≤ 0` | *Set the total cost first.* |
| percentage `≤ 0` or `> 100` | *Use a percentage between 0 and 100.* |
| `rest` when the other rows already cover net owed | *The other rows already cover the full amount.* |
| a percentage that rounds to `0` cents | *That works out to less than a cent.* |
| a parsed amount `≤ 0` | *An amount must be greater than zero.* (the schema's `> 0` CHECK, surfaced before the request) |
| a parsed amount above `MONEY_MAX_CENTS` | *That is larger than this system can hold ($21,474,836.47).* (V6) |
| anything else | *Enter an amount like 1,500 — or 50% or "rest".* |

**A cell that will not resolve never stages.** The row stays on screen with its error; no `upsert-payment` fires; P1's change set is untouched. This is the load-bearing half of "no expression reaches the database" — the refusal is client-side and total, and the server's integer guard is the backstop, not the primary check.

### V3 — The allocator: two commands, both of which write explicit cents through the ordinary staging path

Buttons on the schedule editor's balance meter, not a formula bar:

- **Split evenly** — divides net owed across **all live rows** (the booking payment included; Sean's own default schedule *is* an even two-way split) and writes each row's cents. `floor(net/N)` to rows 1..N−1, the residue to row N in fire order. Disabled with a stated reason when `net owed ≤ 0` (*Set the total cost first*), when there are zero rows (*Add at least one payment row*), or when `net owed < N` (*$0.07 cannot be split across 10 payments*).
- **Balance the last row** — sets the last row in fire order to `net owed − Σ(the others)`. It is `rest` applied to one row, exposed as a button because "make it add up" is the single most common thing an author wants and typing `rest` into the right cell requires knowing which cell is last. Disabled when that would be `≤ 0`, with the same *The other rows already cover the full amount.*

**Both commands are compositions of `upsert-payment`, not a new action.** Split evenly over N rows fires N `upsert-payment` calls (each an EDIT — `id` present), which stage N `payment` items or coalesce onto the N that already exist. Nothing new crosses the seam; no server-side allocator exists to disagree with the client-side one.

**Why exactly two commands and not five.** "Split evenly" + `%` + `rest` + typed dollars covers the whole space an author can want: equal N-way, a stated fraction, the remainder, and an exact figure. A "split by percentages" dialog, a "weight the rows" control, and a "distribute the delta proportionally" button are all reachable by typing three cells, and each would add a surface that has to be explained. This is the ten-row case answered honestly: **one click, or ten cells — never ten formulas.**

*(Goals 4 — the admin runs his business through this daily and a ten-milestone schedule must not be a chore; 1 — one boring input and two buttons is the entire price.)*

### V4 — Nothing ever recomputes a sibling row. A total or discount change moves the METER, never a row

**This is the structural answer to "what happens to sibling rows when the total or discount changes."** Answer: **nothing. Ever. There is no code path that could.**

When `total_cents` or `discount_cents` changes, `schedule_summary.delta_cents` moves and `balanced` goes false. The meter says so — *"Scheduled $4,500.00 · Owed $5,000.00 · $500.00 short"* — and offers the two allocator commands right there. The author decides which rows absorb the change; the system never guesses. That is the correct division: the platform knows the arithmetic, the human knows which milestone the extra $500 belongs to.

**What this buys, stated plainly so nobody "improves" it later:**

- A reviewer's diff on a payment row is always a change the author made on purpose. There is no class of amount change that arrives as a side effect.
- The unbalanced state is not an error; it is a **valid saved state during negotiation** (settled: *"the balance is shown but only enforced at signing-activation"*). Both parties may sit in it for a week. `activate-signing`'s `422 schedule_unbalanced` is the one gate.
- A builder cannot introduce the forbidden silent recompute by accident, because there is nothing stored that would tell them what to recompute.

**The one thing that DOES follow a change automatically is a projection, and projections are not values**: `money.total_due_cents`, `schedule_summary.*`, and the `{{subtotal}}` / `{{discount}}` / `{{total_due}}` chips all re-read from `jobs` on every paint. They are computed, never stored, and they carry no review flag — the catalog already says so (`class: projection`, `edit: read-only`).

### V5 — The integer math, exactly, so two implementations cannot disagree

Every computation below is in **integer cents**. No amount is ever held as a float dollar value, at any point, in any layer.

- **Percent**: `Math.round(netOwedCents * p / 100)` where `p` is a `Number` with at most two decimal places. `netOwedCents * p` is exact for every value this system can hold (`p ≤ 100`, `netOwedCents ≤ 2_147_483_647` → product `≤ 2.15e11`, far inside `Number.MAX_SAFE_INTEGER`). Round half away from zero (JS `Math.round`'s behaviour for positives), stated so a reimplementation matches.
- **Split evenly**: `q = Math.floor(net / n)`; rows `1..n−1` get `q`; row `n` gets `net − q*(n−1)`. The sum is `net` **by construction**, not by accumulation — there is no rounding drift to accumulate.
- **Remainder / `rest`**: `net − Σ(other rows' amount_cents)`, over live (non-void) rows only, computed from the STAGED schedule (V7's `stagedSchedule`), not from truth — the author is distributing what is on screen.
- **Percentage DISPLAY** (V6's discount, and any "≈40% of the total" hint): `discount_cents / total_cents * 100`, formatted to at most one decimal and always prefixed `≈` unless it is exact to the cent. A displayed percentage is a derived read and must never round-trip back into a stored value.

**The money formatter is `formatCents` from `api/_lib/money.ts`, ported to the frontend by the SEAM.** One home, already pinned (*"one home, so an email and a signed PDF can never disagree on a money string"*). The value layer adds no second formatter.

### V6 — The discount's percent-or-dollar toggle: cents is always the store, the toggle is an INPUT MODE, and the field shows both units at all times

Sean: *"a discount field that has a percent or dollar toggle."* ✓ **KEPT**, with its persistence question answered.

**`jobs.discount_cents` stores cents. Always. The toggle chooses how you TYPE, never how it is kept.** In `%` mode the field computes `discount_cents = Math.round(total_cents * p / 100)` at entry and writes cents; in `$` mode it writes what you typed. There is no stored mode flag, and therefore no possibility of a stored mode disagreeing with a stored number.

**The field renders both units, always** — `$500.00 · 10% of $5,000.00`. This is strictly better than storing the mode: a stored "10%" would go stale the moment the total moved (V4: nothing recomputes), and a stale mode label is a lie printed next to a real number. A derived percentage is recomputed on every paint and is therefore true by construction. When the total later moves to $6,000, the field reads `$500.00 · ≈8.3% of $6,000.00` — which is exactly the situation, said out loud.

**The three edge cases, each decided:**

- **`total_cents = 0`** → `%` mode is offered but refuses to resolve, with *Set the total cost first.* (Not disabled — a disabled control with no explanation is the worse failure; a control that tells you what it needs is the better one.)
- **`discount > total`** → **warned, never blocked.** The schema deliberately carries no `discount ≤ total` CHECK (*"validated at signing-activation, where the schedule-sum invariant already makes discount>total unsatisfiable"*). The meter says *"The discount is larger than the total — net owed is negative"* and the save proceeds. **A builder must not add a block here**; that would contradict the schema comment and the settled "values stay independently editable in any order" rule.
- **`p > 100` in percent mode** → refused at the input (V2), because a percentage over 100 is a typo in a way that `discount > total` in dollars is not (someone genuinely might type a bigger discount first and fix the total second).

**Upper bound, both sides — `MONEY_MAX_CENTS = 2147483647`.** `jobs.total_cents`, `jobs.discount_cents` and `payment_requests.amount_cents` are all Postgres `int` (int4). A value above `2^31−1` is a numeric-overflow error from the driver, which the handler's top-level catch turns into `500 internal` — a user typo rendering as a server error. The client refuses it with the copy in V2, **and** `update` / `upsert-payment` gain one bound check each so the API returns `400 invalid_input` rather than a 500 (P3-R4, P3-R10). Named as a decision rather than a probe because `int4`'s range is a fact, not a belief.

### V7 — The Payment tab's schedule scaffold: NO rows are seeded, so Sean's two defaults and the ghost row are an unsaved client scaffold

**The fact that shapes this**: `payment_requests` rows are **not seeded at job creation** (schema comment: *"Rows are NOT seeded at job creation; they're authored during Slice 1's negotiation flow"*), and `create_job_with_seed` writes fields and sections only. So *"Initially the total cost is there and two rows"* cannot be data. It is the editor's opening state.

**The scaffold, exactly** — rendered whenever the job has zero live payment rows and no staged payment adds:

| row | prefilled | kind / trigger | staged? |
|---|---|---|---|
| 1 | amount `50%`, milestone **"Deposit paid upon contract signature"** | `deposit` (forces `trigger_type='manual'`, `due_date=null`) | only once its amount resolves |
| 2 | amount `rest`, milestone **"upon deliverable submission"** | `scheduled`, `trigger_type='manual'` | only once its amount resolves |
| 3 | **the ghost row** — placeholder text only, no values | — | never, until typed into |

✓ **KEPT — the ghost row is Sean's mechanism and it is the right one.** *"there is a third row added but it is just there with text field labels in the fields to show UX how it works."* It is the always-one-empty-row-at-the-bottom pattern: its inputs carry demonstrating placeholders (`1,500 or 50% or rest` · `what this payment is for` · `when`), typing into any of them materialises it as a real draft row and a fresh ghost appears beneath. It teaches the affordance by being the affordance, and it makes `+` almost unnecessary — which is why `+` stays anyway (Sean's `+`/`−` are ✓ **KEPT**): `+` scrolls to and focuses the ghost row, `−` removes a row.

**A row stages only when it is valid.** A draft row with a milestone and no amount is client-side only, marked *"Add an amount to save this row"*. This is forced by the schema (`amount_cents > 0` — there is no way to persist a half-row) and it is the honest reading: a milestone with no money attached is not yet a payment. The marker is what keeps it from feeling lost, and P1's guarantee ("changes are not sent, but also not lost") applies to STAGED items — this pass states plainly that an incomplete row is not one, so nobody assumes otherwise.

**`−` on a row that was never staged** is a pure client removal, no call. **`−` on a staged row**: if the item is an `add` in this set, `delete-payment` triggers P1's `add → remove` rule and the item is **deleted outright** ("added and removed in one session is nothing at all") — correct, and the counter drops. If the row exists in truth, it stages a `remove` and the reviewer sees a deletion.

### V8 — A redistribution IS reviewable: N rows = N change items, presented as ONE screen, answerable in one act

**The charge asks whether a recompute appears in the diff as its own reviewable change. Under V1–V4 there are no recomputes — but a REDISTRIBUTION is a real, authored, multi-row change, and this is its answer.**

**Data**: one `change_items` row per payment row, per P1's N3. Split-evenly over ten rows stages ten `payment` items with adjacent `seq`. The change counter counts ten (V19). Each carries its own complete `before`/`after`, so the reviewer sees *"On launch: $1,000.00 → $450.00"* per row, as money.

**Presentation** (mine — it changes no data and no apply order): **the review walk groups a RUN of adjacent items whose `target_kind` is `money` or `payment` into ONE screen**, rendering the whole schedule as a before → after table with the changed rows marked, plus the money line above it. The reviewer sees a schedule change as a schedule change, not as ten disconnected numbers.

**Verdicts stay per item** — P1's `record-verdict` is untouched, and every item still needs its own verdict and its own note. What the screen adds is a **run-level "same answer for all N" control**: pick a verdict, type one note, and the client fires N `record-verdict` calls with identical `verdict` + `note`. Each item stores its own answer; the DB shape and P1's `409 review_incomplete` guard are unchanged.

**⟲ MECHANISM REPLACED (4)** — the literal reading of *"in all cases you must add notes to proceed"* as *"type a separate note for every row"*. *Requirement served, and why this serves it better than the literal reading:* Sean's rule is that a verdict must never travel without reasoning. It is **not** a rule that reasoning be retyped ten times for one decision. Retyping would produce ten copies of "fine" and destroy the very signal the rule exists to create. One decision, one reason, recorded against every row it applies to, is the rule honoured rather than performed. Per-row override stays available for the reviewer who wants to approve eight and reject two.

### V9 — The storage contract for gated variables: the body still stores literal `{{field_key}}` text; the chip is a RENDER, and the round-trip must be byte-exact

**Nothing about storage changes.** `contract_sections.body` remains the settled markdown-subset text column containing literal `{{field_key}}` tokens (`ADDENDUM_TEMPLATES` §6 item 10 — *"do not re-open"*), `validateSectionBody`'s three §2g checks remain the server-side authority, and `ALLOWED_BODY_TOKENS` remains the catalog-derived vocabulary. A builder reading "atomic chunk" must not reach for a rich-text JSON document model: **the chip has no persistence of its own.**

**The editor's contract, in three rules:**

1. **Parse**: `body → nodes` by `/(\{\{[a-z0-9_]+\}\})/` — text runs and chip nodes, in order. A chip node carries only its `field_key`.
2. **Render**: a chip node renders as an inline, non-editable element showing the field's **label and current resolved value** (`Late fee · $150.00`), formatted per the catalog's `type` (`money` → `formatCents`, `number` → plain digits, `date`/`text`/`textarea` → the value, `—` when null).
3. **Serialize**: `nodes → body` by replacing each chip with exactly `{{` + `field_key` + `}}` and concatenating. **The serializer MUST return the input body byte-for-byte for an untouched section.** This is not a nicety: a serializer that normalises whitespace or newlines would make every open-and-close of a section a staged change, inflate the counter, and hand the reviewer edits nobody made.

**And the client must not stage a body it did not change.** Before every `update-section`, compare the serialized body to the body loaded from the envelope; equal → no call. P1's FINALIZE-time no-op drop is the backstop, but it fires too late to keep the counter honest (the item exists, and the counter lies, until FINALIZE). **The client guard is the primary one; the server drop is the safety net.** Both are stated so neither is mistaken for the other.

**Resolved values are display-only, always.** A chip never becomes an input in place inside the body — clicking it opens the field's editor (the modal's tab, focused on that field, or a small popover bound to the same `update-fields` call). This is what keeps "two doors, ONE write path" true through the chip layer, and it is why the body's stored text never contains a value.

### V10 — Chip protection: atomic, survives select-all-delete, and there are exactly three ways a token can leave a body

Sean's mechanism, quoted because its second half is the load-bearing one:

> *"Those variables are sort of chunked, however, and not simple to accidentally delete; you have to get the cursor up against the box or highlighting that the variable is inside, then hit backspace or deleted to break that 'field' at which point the variable can be edited. The prevents someone from CTRL-A select all'ing and deleting a field — the gated variable does not prevent the text field from being edited, but when they hit delete it remains in the box and then new text is added on either side of the variable."*

✓ **KEPT, and hardened into a rule an implementation can be checked against.**

**THE RULE: no text operation performed inside the body editor can remove a chip.** Not backspace, not delete, not select-all-and-type, not cut, not paste-over, not undo-into-a-state-without-it. Concretely, for a `contenteditable` body with `contenteditable="false"` chip spans: intercept `beforeinput` and the `Delete`/`Backspace` keydowns; when the operation's target range contains a chip, perform the operation on the surrounding text and **re-insert every chip that was inside the range, in order, at the collapse point**. Sean's own description of the outcome is the acceptance test: *"when they hit delete it remains in the box and then new text is added on either side of the variable."*

**The two-step arm** is kept as the *cursor* behaviour: a backspace whose caret sits immediately after a chip **selects** the chip (a visible armed state) rather than acting on it; a second backspace on an armed chip **removes it from this section** — and that is one of the three sanctioned exits below, so it routes through the same confirm. This is the only place a keystroke can remove a chip, it takes two deliberate presses against a highlighted target, and it is unreachable by any bulk operation.

**The three exits — the complete list, and nothing else removes a token from a body:**

1. **The armed-chip removal** above, or the chip's own `×` affordance — one confirm: *"Remove Late fee from this section? Its value is not deleted — you can put it back from the Insert value menu."* On a LIBRARY row whose `REQUIRED_TOKENS` include it, the client refuses before the confirm (*"This clause must print Late fee — the contract's own text depends on it."*) because the server would answer `422 required_token_missing` anyway; the client refusal is the same rule, said earlier and in English.
2. **Deleting the whole section** — loud, staged, reviewable, and gated by V11's warning.
3. **Rejecting a staged edit** — the reviewer restores `before`, which restores the token with it. Not a removal at all; listed so the enumeration is exhaustive.

**The deep property that makes all of this proportionate**, and it should be stated because it reframes the risk: **a token is a REFERENCE to a catalog row, and catalog rows are never deleted.** Removing `{{late_fee}}` from a body does not destroy the late fee — the value still exists, still shows in the modal, still edits, and can be re-inserted anywhere. What can actually be lost is the *sentence that gives the value legal effect*. So the protections are aimed correctly: at accidental token loss inside an edit (this decision), at accidental clause loss (V11), and at a required term ending up printed nowhere (V11's activation gate).

### V11 — ⟲ MECHANISM REPLACED (2): "delete-blocked-unless-re-homed" becomes **warn-and-name at delete + a hard gate at activation**

Sean's mechanism: *"if there is a gated variable in it then you get a pop-up informing the contract editor that they cannot remove a text box containing a gated variable unless that gated variable is first added to a different or new text box"* — and once re-homed, the delete proceeds behind *"Are you sure you want to remove a contract section containing a significant value?"*

*Requirement served:* **nobody can accidentally destroy a key contract term** — and, in Sean's own justification for the confirm, *"it helps prevent the user from completely destroying the document."*

*Why the hard block fails the requirement it was written for:*

- **It blocks the thing the product exists to allow.** Sean's own through-line: *"That is exactly why we made every section editable"* and *"a marketing contract can drop the web-design boilerplate."* Dropping the Revisions clause is a legitimate, common act. Under the block, a party who wants that clause GONE must first paste `{{revision_day_rate}}` into some unrelated section they do not want it in, purely to earn permission — which leaves the document worse than it started and teaches the user that the rule is theatre.
- **It guards the wrong moment.** A section delete under P1's model is **staged, named in the change set, shown to the other party as a first-class reviewable item with its full `before` snapshot, and rejectable — which restores the whole subtree.** The counterparty's review already is the check. A client-side block adds friction on top of a real review, for a change that has not left the machine yet.
- **It does not actually prevent the destructive outcome.** Delete the ONLY section mentioning `{{project_scope}}` — legally, honestly, with the other party's approval — and the contract can still reach signing with a scope-of-work value that prints nowhere. `activate-signing`'s existing `required_fields_missing` checks that required fields have VALUES, not that they still PRINT. **That hole is real, it is unnamed anywhere in the corpus, and it is exactly the "completely destroying the document" outcome Sean is pointing at.**

**What replaces it, in two parts:**

**(a) At delete time — warn and NAME, never block.** The delete confirm computes, client-side, which tokens in the doomed subtree appear in no other live section body, and says so:

> *"Delete “Revisions” and its 0 subsections?*
> *This is the only place the contract prints **Revision day rate**, **Revision hourly rate**, **Hourly-rate threshold**, **Revision session window**, and **Free-adjustment window**. Their values are kept and you can put them back from the Insert value menu — but they will not appear in the contract until you do.*
> *This change goes to Dana for review."*

Named values, stated consequence, stated reversibility, stated audience. If the subtree holds no last-occurrence tokens, the confirm is the ordinary cascade warning (✓ Sean's cascade confirm, KEPT).

**(b) At activation — a hard gate, at the one moment it is the last chance.** `activate-signing` (Slice 2) gains **`422 required_token_unprinted { fields: [field_key] }`**: every catalog field with `req: true` that is not printed by the static template frame must appear in at least one live section body. The frame-printed set is the constant `FRAME_PRINTED_KEYS` (12 keys, P3-R3), so the gate applies to exactly **13** fields — `project_scope`, `deliverables`, `work_start`, `legal_jurisdiction`, and the 9 terms. It joins the canonical table's already-named Slice-2 activation set beside `schedule_unbalanced` / `zero_net_owed` / `date_row_missing_due_date` / `required_fields_missing`, which is precisely where the guide says forward-pinned activation codes belong.

*Why this serves the requirement better:* it never blocks a legitimate negotiation move; it puts the warning where the loss is (the last occurrence) instead of where it is not (any occurrence); it keeps the counterparty's review as the real check; and it makes the genuinely destructive outcome — a signed PDF with no scope of work — **impossible** rather than merely discouraged. A block at delete time was an approximate guard at every delete; this is an exact guard at the one moment that matters.

### V12 — The `dormant` state, and the insert-variable dropdown as its fix-it tool

Because a body's tokens are free text and a section can be deleted, a field can end up **printing nowhere**. That state has never been named. It is now:

**`fieldPrintState(field_key, sections)` → `'frame'` | `'printed'` | `'dormant'`** — computed on every paint from the live section bodies plus `FRAME_PRINTED_KEYS`. No storage, no column, no endpoint.

- **`frame`** — printed by the static template frame; a party cannot affect it.
- **`printed`** — at least one live section body carries `{{field_key}}`.
- **`dormant`** — neither. The field still exists, still holds its value, still edits, and still stages — it simply does not appear in the contract.

**How it surfaces**, proportionate to the field's `req`:
- `req: true` and dormant → a **warning** on the field in the modal (*"Not printed in the contract — add it to a section, or signing will be blocked."*) and a count in the tab header. It is a warning rather than a block because negotiation is a working state; the block is V11(b), at activation.
- `req: false` and dormant → a quiet informational mark only. `client_ein` is dormant by default (no library body uses it, and whether the FRAME prints it is a deliberately-unmade Slice-2 template decision), so a warning there would be noise about a decision nobody has made yet.

**The sticky menu's "insert a value" dropdown is the fix.** ✓ **KEPT** — Sean's *"dropdowns where the contract editor can select any of the gated variables to add next to wherever their cursor is located"* — with its source pinned and its ordering made useful:

- Its universe is **`ALLOWED_BODY_TOKENS`** — the 29 catalog keys, already the exact set `validateSectionBody` will accept. It is mirrored from `contract-fields.ts` (§2g.2's *"the section editor mirrors the same allowed-token list for its 'insert a field' UX"*), so the menu can never offer a token the server would reject.
- It is **grouped by `TAB_GROUPS`** (V13), so the menu and the modal use one vocabulary.
- Each entry shows the field's **label, current value, and print state**, with **dormant entries surfaced first under a "Not printed anywhere" heading**. That turns the menu from a list into the repair tool for the exact problem V11(a) warns about — the user who just deleted Revisions opens the menu and sees the five orphaned values waiting at the top.
- Insert writes `{{field_key}}` at the caret and stages the section through the ordinary `update-section` call. A generated-block or document-meta token (`contract_body`, `payment_schedule`, the signature/date tokens) is not a `field_key` and therefore cannot appear in the menu at all — the one-level-nesting rule enforced by construction, not by a filter.

### V13 — The variable modal's tab groups: EIGHT tabs, section-mirrored, total and disjoint over the 29-key catalog

Sean: *"There are tabs down the side or across the top of the model for groups of values"*, naming **Freelancer · Payment · Project description · timeline**, and then: *"Other groups would mirror the way the contract is sectioned with stipulations that have dates, etc."*

**The decisive fact that makes a FIXED tab list correct rather than fragile**: `ALLOWED_BODY_TOKENS` is derived from the catalog, so **no negotiation can ever introduce a variable the modal does not already know**. A party may add a section, rewrite every word, and delete boilerplate — the variable universe stays the 29 catalog keys plus the money/schedule/title targets, forever. Sean says the same thing from the UX side: *"the modal values are 'evergreen' items that any contracted creative project would require. Special case information can go in the next full page section."* So the tabs are a **design-time constant**, not a runtime derivation, and they live in `contract-fields.ts` as `TAB_GROUPS` — one home, mirrored to the frontend like the catalog itself.

| # | tab key | label | mirrors (library `section_key`) | `field_key`s |
|---|---|---|---|---|
| 1 | `parties` | Parties | — | `client_name` · `client_business` · `client_title` · `client_email` · `client_phone` · `client_address_line1` · `client_address_city` · `client_address_state` · `client_address_postal` · `client_address_country` · `client_ein` · `contractor_legal_name` |
| 2 | `project` | Project | `scope` | `project_title` · `project_scope` · `deliverables` |
| 3 | `timeline` | Timeline | `term` | `work_start` |
| 4 | `payment` | Payment | `payment` | `subtotal` · `discount` · `total_due` |
| 5 | `payment_terms` | Payment terms | `payment_system` | `net_payment_days` · `late_fee` |
| 6 | `revisions` | Revisions | `revisions` | `revision_day_rate` · `revision_hourly_rate` · `revision_hours_threshold` · `revision_window_hours` · `adjustment_window_days` |
| 7 | `ongoing` | Ongoing terms | `exclusivity` | `exclusivity_months` · `termination_notice_days` |
| 8 | `legal` | Legal | `governing_law` | `legal_jurisdiction` |

**12 + 3 + 1 + 3 + 2 + 5 + 2 + 1 = 29.** Every catalog key appears in **exactly one** group; no key appears twice; no group names a key that is not in the catalog. That totality is asserted at build time by §1.0.10's verification (P3-R6), the same way the section library self-checks — not by a runtime throw, which would take the app down for a constant that a test can catch.

**The `mirrors` column is not decoration.** It is where the tab's label and ordering come from (tabs 5–8 are ordered by their mirrored clause's position in the tree), and it is what makes Sean's *"mirror the way the contract is sectioned"* literal rather than approximate. Tabs 1–4 mirror loosely (identity spans the whole preamble; Project spans `scope` + `deliverables`; Timeline spans `term` + the schedule's dates) and are the four Sean named by hand.

**Eight tabs, down the side** — his own first option, and eight scannable groups of 1–12 fields is the shape that makes the contract legible. Merging 5–8 into one "Terms" tab is the one-line reversal (flagged item 6) if the render says otherwise.

**Two fields in this table do not behave like the rest, and both are named at their tabs:** `client_email` (a read-only projection of `clients.email` — one email everywhere) and the three money rows (read-only projections of `jobs`). Their editing rule is V15's.

### V14 — ⟲ MECHANISM REPLACED (3): Sean's "Freelancer" tab is built as **Parties**, holding both sides, with the contractor's static identity shown read-only

Sean: *"The 'Freelancer' tab would include Name, Address, Phone, and any other information from the freelancer."*

**The mismatch, stated plainly** — this is exactly the "a tab field is a `field_key` or it does not exist" check the charge demands, and it fails on the literal reading:

- Contractor-side catalog rows: **`contractor_legal_name` and nothing else.** Contractor address, phone, title and business are **template-static** by settled decision (`ADDENDUM_TEMPLATES` §2e: *"Contractor identity other than the name is template-static (per the catalog): `Digital Business Consultant`, `Massachusetts, US`, phone, and contact email are typed into the Doc, not placeholder-ized. Only `{{contractor_legal_name}}` varies per job."*). Promoting them to fields would re-open a settled template decision, put Sean's own firm address into per-job negotiable data, and add rows nobody negotiates.
- Counterparty identity — the eleven fields that genuinely DO get filled in during negotiation (name, business, title, email, phone, five address parts, EIN) — is named by **no tab at all** in the walk. That is the actual hole.

*Requirement served:* the party-identity variables must be grouped in one reachable place and editable there.

*What replaces it:* **one `parties` tab holding both sides.** The counterparty's eleven fields render as inputs (with the address-autocomplete pattern the catalog already commits to, and `client_email` read-only per V15). `contractor_legal_name` renders as an input for the admin and read-only for the client — it is the ONLY `admin-only` key in the catalog and it survives the "no field is admin-only by default" rule with its stated reason (it is the contractor's own legal name). Below them, the **contractor's static block renders read-only, exactly as it will print** — title, business address, phone, contact email — marked *"printed from the contract template"*.

*Why this serves the requirement better:* it answers *"and any other information from the freelancer"* **literally** — the information is on the tab, visible, exactly as it will appear on the signed document — while telling the truth about which parts are per-job data and which are the firm's fixed identity. It invents zero fields, re-opens zero settled decisions, and closes the real gap (the counterparty's eleven fields had no home). And it puts both parties' identity in one place, which is what the contract's own preamble does.

### V15 — The Payment tab's fields are NOT `field_key`s, and the projection rule that governs every read-only field

**Stated because a builder reading only the catalog would render these read-only and leave no way to change them.**

| what the tab shows | what it actually writes | staged as |
|---|---|---|
| **Total cost** | `jobs.total_cents` via `update` | `money` / `set` |
| **Discount** (with the V6 toggle) | `jobs.discount_cents` via `update` | `money` / `set` |
| **Total due** | nothing — computed `total − discount` | — |
| **Payment rows** (amount · milestone · trigger · date) | `payment_requests` via `upsert-payment` / `delete-payment` | `payment` / `add`\|`set`\|`remove` |
| **Project name** (on the `project` tab) | `jobs.title` via `update` | `title` / `set` |

The catalog's `subtotal` / `discount` / `total_due` / `project_title` rows are the **read-only projections of those same sources**, and `writeAuth` correctly answers `400 projection_field` to anyone who tries to write them as fields.

**THE PROJECTION RULE, stated once and applied everywhere:** *a projection field is read-only **as a field**; its SOURCE is edited through that source's own target kind, and the UI renders the source's input in the place where the projection lives.* So the Payment tab shows editable Total cost and Discount (writing `money`), the Project tab shows an editable Project name (writing `title`), and the contract body's `{{subtotal}}` / `{{total_due}}` / `{{project_title}}` chips stay display-only and link to the tab that owns the source. `client_email` is the one projection with **no in-contract editor at all** — its source is the account address, changed at the account level (design pass v8.4.2 N5/N9), and the field says so.

**Both parties may edit the Payment tab.** Negotiation parity (P1 N13, settled by Sean 2026-07-29): `update`, `upsert-payment` and `delete-payment` are either-party staged changes. The pre-parity documents that call money "admin-only" are superseded; this pass carries the modal-side statement of it.

**Consequence nobody has stated, and it belongs here:** because every one of these writes goes through P1's `stage_change_tx`, **every editor surface is read-only unless the viewer holds the editor lease AND an open change set.** The standalone payment-schedule editor (Surface 6) opened outside an editing session renders as a read-only schedule with a MAKE CHANGES affordance — it is the same component as the Payment tab, in its non-editing state. There is no second write path and no surface that can write outside a change set.

### V16 — The quick-add clause dropdown: it restores LIBRARY clauses, which means `add-section` gains an optional `section_key`

Sean: *"It also has a dropdown that lists the most important clauses, so they could be 'quick added' if needed."*

**Which rows?** All 24 library rows seed at job creation, so the dropdown's real job is **putting back a clause that was removed** — plus one freehand entry. Its contents, computed:

1. **`Blank section`** — always first. Fires `add-section { title, body: '', parent_key?, after_key? }` with a `custom_` key, exactly as today.
2. **Every `SECTION_LIBRARY` row whose `section_key` is not currently live on this job**, listed in library order with its title, grouped by its parent ("Under Services and Compensation: Expenses, Revisions…"). Empty when nothing has been removed — and the menu says so (*"Every standard clause is in this contract."*) rather than rendering an empty list.

**Restoring must keep the library identity**, and that is what forces a small, well-bounded API change. `add-section` mints a `custom_` key; a restored Revisions clause with key `custom_9fk2…` would lose `REQUIRED_TOKENS['revisions']` protection (so `{{revision_day_rate}}` could then be edited out silently — a straight regression of §2g), lose its traceability to the library, and lose the generator's byte-diff guarantee.

**So `add-section` gains an optional `section_key`** (P3-R7): when supplied it must be a `SECTION_LIBRARY` key, must not already be live on the job, and must not already be staged in this set; `title` and `body` may then be omitted and default to the library's own; `validateSectionBody` runs **with that key**, so the restored clause is required-token-protected from the instant it lands. Everything else — placement intent (`parent_key` / `after_key`), staging, review — is unchanged. Twelve lines of validation, and it is the difference between a real restore and a lookalike.

**The one collision case, resolved with an existing action.** If the same change set already staged a `remove` on that key, P1's op-transition table answers `remove + add` → `400 invalid_input` — correctly, because the right move is not to re-add but to **undo the removal**. So the dropdown detects that state and the entry reads **"Undo removing Revisions"**, firing `unstage-change { item_ids: [that item] }`. One action, P1's own, no new mechanism, and the counter drops by one.

**Insert placement** follows the cursor: the caret's current section supplies `parent_key` and `after_key`, so a clause lands where the author is looking. If the restored row is a library PARENT (`services_compensation`, `ownership_authorship`, `general`), its `parent_key` is forced to `null` and its `after_key` to its library neighbour, because a top-level article cannot be nested (depth-2 → `422 invalid_parent`).

### V17 — RESET's exact scope, reconciled against P1's staged-edit store

Sean: *"a 'RESET' button to revert changes they made since this part of the Contract editor UI loaded."* P1: *"RESET is `unstage-change { job_id, item_ids: [...] }`. The client tracks which items it staged in this page load."*

Those two are compatible but not identical, and the gap is real: the values modal runs BEFORE the full-contract surface, so "this part of the UI" is narrower than "this page load", and P1's coalescing means a field touched in BOTH doors is **one** item — deleting it would silently revert the modal work too.

**The scope, decided exactly:**

- **RESET belongs to the FULL-CONTRACT surface** and reverts only what that surface can create: **`section` items (any op) and `field` items** (the inline value chips). `money`, `title` and `payment` items are never touched, because the schedule and the money are not editable from the full-contract surface at all — the payment-schedule block there is builder-emitted read-only text (`ADDENDUM_TEMPLATES` §2c: *"never a section row, so the money terms can never be edited or deleted out of the contract"*) and the money chips are projections. **This boundary is what makes RESET lossless**; without it there is a genuinely unrecoverable case (a payment row added in the modal and deleted here cannot be re-created with its original `pay_` id through the ordinary actions).
- **The baseline** is captured when the full-contract surface mounts: `{ itemId → after }` for every `section`/`field` item then present (from `open-editor`'s `items[]`, refreshed by each staging response).
- **RESET, in two moves:** (i) every `section`/`field` item **not** in the baseline → collected into ONE `unstage-change` call; (ii) every `section`/`field` item **in** the baseline whose current `after` differs from the baseline snapshot → **re-issue its original staging call with the baseline payload** (`update-fields` with the baseline value, `update-section` with the baseline title/body/parent/after_key). Coalescing puts `after` back exactly; `before` never moved; `seq` never moved.
- **Why re-issue rather than leave alone or delete**: leaving alone under-reverts (a chip edited here stays changed, contradicting Sean's sentence); deleting over-reverts (the modal's work vanishes, contradicting it in the other direction). Re-issuing is the only exact reading of "revert changes they made since this part loaded", and it needs no new endpoint.
- **What RESET never does**: it never touches the change set's name or description, never releases the lease, never reaches truth, never notifies anyone, and never affects the other party. It is invisible outside the author's own machine.
- **The confirm** (it destroys unsaved work): *"Undo the 6 changes you've made on this page? Your earlier changes in the values step stay."* — with the count and the second sentence both computed, so it is never a generic warning.
- **Empty state**: when the two sets are both empty, RESET is disabled with *"Nothing to undo on this page."*

**The modal has its own, smaller version** and it is not RESET: each field carries a per-field **revert-to-loaded** affordance (visible only while that field differs from its loaded value), which re-issues `update-fields` with the loaded value, or `unstage-change` when that item was created in this session and has no prior state. Sean's RESET is one button on the sticky bar of the full-contract surface; this is the field-level undo the modal wants, and keeping them distinct is what stops a single button from meaning two scopes.

### V18 — The post-it: reveal, pin, auto-light, the diff, the note, and press-and-hold

Sean's mechanism, ✓ **KEPT in full**, with every behaviour pinned:

- **Reveal on hover or tap; TAP to keep it open.** *"At the corner of every text field there is a little post-it note-like black line icon that shows when you hover or tap. If you hover, you then have to tap to keep the notepad open."* So: hover reveals the ICON (plus a one-line summary on its tooltip — *"3 additions, 1 removal"*); tap opens and **pins** the panel; tap the icon again or outside closes it. Hover alone never opens the panel — that would make the panel flicker across a document full of edited boxes.
- **Auto-light on change.** *"When you make changes to a text box, this little post-it icon automatically lights up."* The lit state is computed from **the open change set**: an item exists whose target is this section (`section`/`<section_key>`), or whose target is a field whose chip is inside this section. It is NOT computed from `contract_sections.is_edited` — `is_edited` means "differs from the library" and stays true forever after the first edit, which would light every box permanently after the first session.
- **The panel has exactly two parts, in Sean's order:** the auto diff on top, the optional note below.
- **The diff** — *"provided very simply just like in Google Docs Edits or Word Editor tools showing 'removed' and 'added' content."* Rendered client-side over the item's `before.body` → `after.body` (P1's full snapshots, no join, no server call), by a **word-level LCS over whitespace-delimited tokens with each `{{field_key}}` treated as ONE indivisible token** — so a chip never splits across a diff boundary and never renders as `{{late_` / `fee}}`. Removed runs render struck-through, added runs underlined/marked; unchanged runs are plain. Above 800 tokens on either side the diff falls back to paragraph granularity (same algorithm, paragraphs as tokens) — a bound that no library body approaches (the longest, `expenses`, is ~210 tokens) and that keeps the DP table under 2.5 MB.
- **A title change diffs the title line separately**, above the body diff; a reorder or reparent renders as a one-line statement (*"Moved to 1.4, under Services and Compensation"*) rather than a text diff, because position is not text.
- **The note** — *"There is a section below that auto-populated section that is obviously for adding text, that says 'describe your changes' — this is optional."* It binds to **P1's `change_items.note`**, the author's optional post-it, and it saves by re-issuing the same `update-section` / `update-fields` call carrying the current body/value **plus** the note. That is a legal, idempotent call that coalesces onto the existing item; it needs no new action and no change to P1's SQL. **A note cannot be cleared to empty** — P1's `note = coalesce(excluded.note, change_items.note)` keeps the old value when none is sent, and `cleanNote('')` is a 400. Overwriting works; blanking does not. Stated rather than fixed, because fixing it means a sentinel through a peer's function signature for a case that costs the author one word.
- **Press-and-hold to preview** — *"If you click and hold down the post-it icon, you can preview the previous text in full with the new text removed. Releasing that button reverts it to the changes you're previewing."* On `pointerdown`, the box renders `before` **plain** (chips resolved, no diff marks) and goes read-only; on `pointerup` / `pointercancel` / `pointerleave` / window blur it restores. **Keyboard equivalent, required by the packet's accessibility floor**: the same control is a toggle with `aria-pressed` — press once to hold the preview, press again to release — because press-and-hold has no keyboard analogue. Both bind the same state; neither writes anything.
- **One component, two bindings.** The identical post-it appears in the review walk bound to `verdict_note` instead of `note` (Sean: *"the post-it note icon we're familiar with where they can click to add thoughts"*), where it is **required** rather than optional and opens by default (P1's N9). Same glyph, same panel, same press-and-hold; the only differences are which field it writes and whether it may be empty.

### V19 — The change counter: what counts as one, and how the count distributes across the tabs

Sean: *"The change counter counts changed variables in the modal section, and each section changed, added, or removed, counts as a single change."*

**The counter IS P1's `item_count` — one per `change_items` row — and the review walk has exactly that many answerable units.** A counter that disagrees with the number of things you must answer is worse than no counter.

**The rule, per target kind:**

| kind | counts as | why |
|---|---|---|
| `field` | **1 per field**, however many times it was edited | coalescing; Sean's "changed variables" |
| `section` | **1 per section**, changed / added / removed alike | Sean's sentence, verbatim |
| `payment` | **1 per row**, added / edited / removed alike | a row is a schedule line the reviewer answers |
| `money` | **1 for the pair** — total and discount together | they are one sentence in the contract (*"the flat rate of {{subtotal}} … a discount of {{discount}} … the full balance due as {{total_due}}"*), they move together, and they are one decision to approve |
| `title` | **1** | the job name |

**A cascade counts once.** Deleting a parent takes its subsections in ONE `section_deleted` event and ONE change item (P1 subsumes staged descendants and returns `subsumed_keys`) — so a delete of an article with four subsections is **1**, not 5. That is the honest count: the reviewer answers one decision.

**Tab distribution** — Sean, on the review modal: *"counter numbers however are distributed across the tabs showing the number for number of changes to that variable group."* Every item maps to **exactly one** counter, so the tab counts always sum to the total:

- `field` → the tab that owns its `field_key` in `TAB_GROUPS` (V13).
- `title` → `project`. `money` and `payment` → `payment`.
- `section` → a ninth counter, **`contract`** — the section walk.

**Nine counters, summing to `item_count`, total and disjoint by construction.**

**And the presentation order reconciles Sean's tabs with P1's `seq` walk without changing either.** P1 pins the DATA order: `seq ASC` is first-touch order and `close_review_tx` applies effects in `seq` order. Sean pins the EXPERIENCE: tabbed counters for the variables, then the sections *"in the order they were changed, sort of like an online course or slide show."* Both hold at once if the walk **orders items by `seq` within each group, and orders the groups by their first item's `seq`**, with `contract` always last (it is the slideshow). Nothing about P1's data, traversal semantics, or apply order moves; the reviewer perceives "in the order the changes were made" at the level they actually perceive it — group by group, in the order the author reached them.

*(Goals 2 — the change history is legible; 3 — the client is handed an argument, not a diff dump.)*

---

## §2 The flows

Every path a value or a document edit can take, both parties, including every failure. Copy is **intent**, not final wording — CD owns the voice; the meaning each line must carry is what is pinned. Every call named here is P1's; this pass adds no action beyond `add-section`'s optional `section_key` (V16).

### 2.1 Authoring a schedule from zero — the modal's Payment tab, first run

| # | Actor | Act | System effect |
|---|---|---|---|
| 1 | admin | MAKE CHANGES on a fresh `draft` job | `open-editor` → lease · name/describe screen pre-filled *"Initial setup"* (P1 N8) |
| 2 | admin | opens the **Payment** tab | zero live rows → the V7 scaffold renders: two prefilled rows + the ghost row. **Nothing staged.** |
| 3 | admin | types `5000` in Total cost, blurs | resolves to `500000` cents → `update { total_cents: 500000 }` → `money`/`set` item, `seq` 1 · meter: *Scheduled $0.00 · Owed $5,000.00 · $5,000.00 short* |
| 4 | admin | flips the discount to `%`, types `10`, blurs | `Math.round(500000*10/100)` = `50000` → `update { discount_cents: 50000 }` → **coalesces onto the SAME `money` item** (counter stays 1) · field reads `$500.00 · 10% of $5,000.00` |
| 5 | admin | leaves row 1's `50%` and tabs out | net owed 450000 → `225000` → `upsert-payment { amount_cents: 225000, kind:'deposit', milestone:'Deposit paid upon contract signature' }` → `payment`/`add`, `seq` 2, `pay_` id minted at stage time |
| 6 | admin | leaves row 2's `rest`, tabs out | `450000 − 225000` = `225000` → `payment`/`add`, `seq` 3 · meter: **balanced** |
| 7 | admin | types a milestone into the ghost row, no amount | a draft row appears with *"Add an amount to save this row"*; a new ghost appears below. **Nothing staged** — the schema has no shape for an amountless row |
| 8 | admin | types `1,000` into it | resolves → staged, `seq` 4 · meter: *Scheduled $5,500.00 · Owed $4,500.00 · $1,000.00 over* |
| 9 | admin | clicks **Split evenly** | 3 rows, `floor(450000/3)=150000`, residue 0 → three `upsert-payment` EDITs → the three `payment` items coalesce (counter stays 4: money + 3 rows) · meter balanced |
| 10 | admin | FINALIZE | P1 applies all four items in `seq` order; `money_changed` + 3 × `payment_upserted`; the set closes (`draft`, N8) |

**What never happened in that flow**: no expression was stored, no row moved because another row moved, and no server-side allocator existed to disagree with the client's arithmetic.

### 2.2 Re-pricing an agreed contract — the package Sean described

Sean's case, verbatim: *"They could change the cost and then add some other stipulation that makes sense for their cost change."*

| # | Actor | Act | System effect |
|---|---|---|---|
| 1 | client | MAKE CHANGES on an `agreed` job | `open-editor` → lease (staging never disturbs `agreed`, P1 N6) |
| 2 | client | names *"Lower cost, added stipulation"* | `describe-change-set` |
| 3 | client | Payment tab: total `5000` → `4500` | `money`/`set` · meter goes $500 over |
| 4 | client | **Balance the last row** | last row `1,000` → `500` → `payment`/`set` · balanced |
| 5 | client | full-contract surface: **+** between clauses → *Blank section* → "Reduced Scope" | `add-section` → `section`/`add` |
| 6 | client | opens the new box's post-it, writes *"Phase 2 is out of scope at this price."* | re-issues `update-section` with body + `note` → coalesces onto the same item |
| 7 | client | FINALIZE | 3 items applied · `money_changed`, `payment_upserted`, `section_added`, then `changes_submitted` · **ONE** `status_changed {agreed → negotiating}` for the whole package (P1's sole owner) |
| 8 | admin | REVIEW | counter **3** — Payment 2, Contract text 1. The money+row screen renders as one before→after schedule table (V8); the section screen renders the added clause with the client's note |
| 9 | admin | approves the clause, rejects the money screen's two rows with one note | run-level "same answer for all" (V8) fires 2 × `record-verdict`; the clause's verdict is its own |
| 10 | admin | closing message + **(A) make my own edits** | `close-review` restores both `before` amounts, keeps the lease for the admin's own set |

**The package rule falls out with no design work** (P1 N2/N13): the cost cut and the clause justifying it arrived under one name, were read as one argument, and were answered together.

### 2.3 Editing a section body — every refusal the editor can produce

Happy path: open the box → chips render resolved (`Late fee · $150.00`) → type around them → blur → serialize → **compare to the loaded body** → differs → `update-section { job_id, section_key, body }` → `section`/`set` item → the post-it lights.

| condition | what happens |
|---|---|
| serialized body **equals** the loaded body | **no call at all** (V9's client guard). The counter never inflates and the reviewer never sees a non-change |
| select-all + Delete | every chip in the range is re-inserted at the collapse point; the surrounding text goes (V10). Nothing to refuse — the operation simply cannot remove a chip |
| backspace with the caret just after a chip | the chip **arms** (visible selected state). A second backspace routes to the removal confirm |
| removing a chip that `REQUIRED_TOKENS[section_key]` demands | refused client-side: *"This clause must print Late fee — the contract's own text depends on it."* (the server's `422 required_token_missing` is the backstop) |
| a body that fails §2g syntax | `422 token_syntax {message}` — **nothing staged** |
| a token outside `ALLOWED_BODY_TOKENS` (only reachable by paste) | `422 unknown_token {tokens}` — nothing staged |
| pasting `{{payment_schedule}}` or `{{contract_body}}` | the same `422 unknown_token` — a generated-block token is not a `field_key`, which is the one-level-nesting rule enforced by vocabulary rather than by a special case |
| the lease expired mid-typing | `409 editor_lost` → *"your editing session timed out — your draft is saved; press MAKE CHANGES to continue."* The unsent body stays in the box; pressing MAKE CHANGES re-acquires and re-stages it |
| the section was staged for removal earlier in this set | `409 parent_staged_for_removal` — the UI does not render a doomed section as editable, so this is a backstop |
| job at `signing`+ | `423 edit_locked` — the whole surface is read-only, and MAKE CHANGES is absent |

### 2.4 Removing a clause that holds the last occurrence of a term

1. Author clicks the box's delete icon.
2. The client computes, over the live tree, which tokens in this subtree appear nowhere else.
3. **Confirm** (V11a) names them, states that the values are kept, states that they will not print until re-inserted, and states that the change goes to the other party for review.
4. Confirm → `delete-section` → `section`/`remove` item carrying the full `before` snapshot (row + children). Staged descendants are subsumed; `subsumed_keys` is returned and the UI says so.
5. The affected fields immediately read **`dormant`** in the modal (V12); `req: true` ones show a warning and light their tab's counter.
6. The author fixes it now or later: the **Insert value** menu lists them first, under *"Not printed anywhere"*.
7. If they never fix it, the other party reviews the deletion and may **reject** it — which restores the row, its children, and its tokens.
8. If both parties approve it and it reaches `activate-signing` with a `req: true` field still unprinted → **`422 required_token_unprinted { fields: [...] }`**, naming exactly which. The contract cannot be frozen with a required term that prints nowhere.

### 2.5 RESET

1. Full-contract surface mounts → baseline snapshot of every `section`/`field` item's `after`.
2. Author edits: 3 new sections, 1 chip value, 1 body rewrite of a section that was already staged from the modal.
3. **RESET** → confirm: *"Undo the 5 changes you've made on this page? Your earlier changes in the values step stay."*
4. → one `unstage-change` for the 4 items created here; 1 re-issued `update-section` restoring the baseline body of the item that predates the mount.
5. Result: the surface reads exactly as it did at mount; the modal's work is intact; the change set's name and description are untouched; the lease is untouched; the other party saw nothing at any point.
6. **Failure paths**: `409 editor_lost` → the whole page re-enters the timed-out state and RESET is moot (the draft is saved; re-acquiring replays it). A partial failure mid-sequence leaves the surface in a mixed state — so the client fires the single `unstage-change` FIRST and the re-issues after, and on any error it stops and re-reads `open-editor`, which returns the true item list. **RESET never assumes it succeeded.**

### 2.6 The review walk over a value-heavy package

Entry: name, description, author, submitted-at, and the **nine counters** (V19) — eight value tabs plus **Contract text**. Tabs with zero changes render disabled with their zero, so the reviewer can see what was *not* touched.

- **Per value change**: label, old → new (money as money, dates as dates, numbers plain), the author's note if present, and the three verdicts — each opening the required note field.
- **Per money/payment run**: ONE screen, the whole schedule before → after, changed rows marked, the meter's before/after balance stated. Per-row verdict controls, plus the run-level "same answer for all N".
- **Contract text**: the slideshow, `seq` order, each section's post-it open by default showing its diff, press-and-hold for the clean prior text.
- **A removal** renders as the full prior text struck through with its children named — *"and its 2 subsections: Notices, Severability"*. Approve = it stays gone. Reject = the whole subtree comes back (P1's harvested restore, including the reparent-to-top rescue if the recorded parent is itself gone).
- **A propose** on a value writes the reviewer's number: the note field is required and the amount input is the same one the author used, with the same shorthand and the same refusals.
- **Closing**: the required message, then the exclusive **(A) make my own edits** / **(B) approve the current state**.
- **The unprinted-token banner**, computed over the closed set: tokens removed by this package and added back by no item in it are named on the closing screen — *"After these changes, Late fee prints nowhere in the contract."* Computed, never stored; it is the reviewer's version of V11(a)'s warning and it fires at the last moment before they approve.

### 2.7 Every failure path in one place

**Amount input** (all client-side, all inline, none staged): `empty` · `no_total` · `bad_percent` · `nothing_left` · `too_small` · `not_positive` · `over_max`. **Discount**: the same set, plus the non-blocking *discount exceeds the total* warning. **Body**: `422 token_syntax` · `422 unknown_token` · `422 required_token_missing` (all pre-empted client-side where possible, all authoritative on the server). **Section restore**: `400 invalid_input` for an unknown/live/already-staged `section_key`, `422 invalid_parent` for an illegal placement at apply. **Activation** (Slice 2): `422 required_token_unprinted`. **Everything else on these surfaces is P1's** — `editor_busy`, `editor_lost`, `review_first`, `awaiting_their_review`, `stale_draft`, `parent_staged_for_removal`, `empty_change_set`, `review_incomplete`, `reasoning_required`, `423 edit_locked`.

**Money bounds, both sides**: above `MONEY_MAX_CENTS` the client refuses with copy, and `update` / `upsert-payment` answer `400 invalid_input` — so an `int4` overflow can never reach Postgres and become a `500 internal` (V6).

---

## §3 The ripple map

Every file and section this pass touches. Each block carries **verbatim replacement text** and a **byte-exact anchor** — a unique quoted string from the live document plus the line number it sat on when this pass was written. **Re-locate every anchor by its quoted string, never by its line number**; the line numbers are navigation aids, and P1's and P2's blocks land in the same fold.

**⚠ APPLY ORDER.** This pass was written against `dev` **mid-fold**, in the same state P1 describes: the v8.4.2 onboarding ripple blocks R7(b)–R20 are applied, R21–R35 are not, and the `git mv` to `v8_4_2_*` has not run. Apply the remaining onboarding blocks and the rename FIRST, then **P1's blocks**, then these. Four blocks below (**P3-R7, P3-R8, P3-R9, P3-R10**) anchor on strings that **P1's replacement text introduces** — they are marked **[AFTER P1]** and are unapplicable before P1's R16/R19/R20 land. Four more are **[shared]** with a peer and edit only their own clause.

| # | Target (file § section) | What changes |
|---|---|---|
| 1 | IMPLEMENT § Imminent slice | NEW settled-decisions block: the value/document layer → **P3-R1** |
| 2 | IMPLEMENT § Skeleton — canonical error table | `422 required_token_unprinted` + two pins → **P3-R2** |
| 3 | IMPLEMENT §1.0.3 `contract-fields.ts` | `TAB_GROUPS` · `FRAME_PRINTED_KEYS` · `tabForField` + the stale-flag fixes → **P3-R3** |
| 4 | IMPLEMENT §1.0.5 `money.ts` | `MONEY_MAX_CENTS` → **P3-R4** |
| 5 | IMPLEMENT §1.0.8 the generated library | stale `pending_review_by` in the emitted comments → **P3-R5** |
| 6 | IMPLEMENT §1.0.10 Verification | the `TAB_GROUPS` totality check + the body round-trip check → **P3-R6** |
| 7 | IMPLEMENT §1.2.7 `add-section` | optional `section_key` — the library restore → **P3-R7** **[AFTER P1 R16]** |
| 8 | IMPLEMENT §1.2.7 gate table | three rows → **P3-R8** **[AFTER P1 R16]** |
| 9 | IMPLEMENT §1.2.11 | NEW probe V-E11 → **P3-R9** **[AFTER P1 R19]** |
| 10 | IMPLEMENT Phase 1.3 | the value pins + the money bound → **P3-R10** **[AFTER P1 R20]** |
| 11 | IMPLEMENT — NEW §1.5.6 | the two PORTABLE value-layer modules → **P3-R11** |
| 12 | IMPLEMENT § Execution-time verifies | +3 probes → **P3-R12** |
| 13 | `v8_4_1_ADDENDUM_TEMPLATES.md` §2g + §4 | the client-side gating contract + `required_token_unprinted` → **P3-R13** |
| 14 | `v8_4_1_ADDENDUM_TESTING.md` | the value-layer coverage → **P3-R14** |
| 15 | `v8_4_1_ADDENDUM_DESIGN.md` Surfaces 5/6 | the value layer's binds → **P3-R15** **[shared with P1 R26]** |
| 16 | `packet/brief.md` Surfaces 5/6 | the modal, the chips, the allocator, RESET, the post-it → **P3-R16** **[shared with P1 R25]** |
| 17 | `packet/contract-fields.catalog.md` | the tab groups + the projection rule + the stale flag → **P3-R17** |
| 18 | `packet/data-flow.md` | the value layer's computed block + the amount rule → **P3-R18** **[shared with P1 R24, P2]** |
| 19 | `packet/data.js` | the complete value-layer helpers → **P3-R19** **[shared with P1 R30, P2]** |
| 20 | `packet/CHANGES.md` | this pass's clause of the combined entry → **P3-R20** |
| 21 | `assets/docs/CONTRACT_PAYMENTS.md` | Core Innovation + the F&E subsection → **P3-R21** |

---

### P3-R1 — IMPLEMENT § Imminent slice: a NEW settled-decisions block for the value/document layer

**Anchor** (line 125, unique opener): `- **Contract-field catalog**: **29 keys**`

P1's R1 replaces the block that ENDS immediately before this line, so this line survives both passes. Insert the following **immediately BEFORE** it (i.e. between P1's rebuilt negotiation block and the catalog bullet):

```markdown
**Settled decisions — the value & document layer (design pass v8.4.3, P3):**
- **No amount expression is ever STORED.** `=50%` and `remaining` were Sean's examples, not a spec. The amount cell accepts three shorthands — a money amount (a bare number is DOLLARS), `N%` (of **net owed**, `total − discount`), and `rest`/`remaining` — and **resolves them in the browser at blur into integer cents**, which is what stages. There is no expression column, no stored formula, no dependency graph, and no parser on the wire; `upsert-payment`'s existing `Number.isInteger(amount_cents) && > 0` guard is unchanged and remains the server's whole contract. A leading `=` is accepted and ignored (Sean's own notation must never error).
- **NOTHING ever recomputes a sibling row.** A `total_cents` / `discount_cents` change moves `schedule_summary.delta_cents` and `balanced` — never an amount. The unbalanced meter IS the feedback, and it stays a valid saved state until `activate-signing`'s `422 schedule_unbalanced`. Because no expression survives the keystroke, the forbidden silent recompute is not policed — it is structurally impossible.
- **The allocator is two commands, both composed of ordinary `upsert-payment` calls**: **Split evenly** (`floor(net/N)` to rows 1..N−1, the residue to row N in fire order — exact by construction, no float, no drift) and **Balance the last row** (`net − Σ(others)`). Each is disabled with a stated reason rather than hidden (`net ≤ 0` · zero rows · `net < N`). No server-side allocator exists, so none can disagree with the client's arithmetic.
- **The discount toggle is an INPUT MODE, never a stored mode.** `jobs.discount_cents` always holds cents; `%` mode computes `Math.round(total_cents * p / 100)` at entry. The field renders **both units at all times** (`$500.00 · 10% of $5,000.00`) — a derived percentage is true on every paint, where a stored one would go stale the moment the total moved. `total_cents = 0` refuses percent mode with *"Set the total cost first"*; `discount > total` **warns and never blocks** (the schema deliberately carries no `discount ≤ total` CHECK — do not add one).
- **Money is bounded at `int4` on BOTH sides — `MONEY_MAX_CENTS = 2147483647`** (`money.ts`). `total_cents`, `discount_cents` and `amount_cents` are Postgres `int`; without the bound a user typo becomes a driver overflow and a `500 internal`. The client refuses it with copy and `update` / `upsert-payment` answer `400 invalid_input`.
- **No payment rows are seeded at job creation** (the shipped schema says so), so the Payment tab's opening state — total, two prefilled rows (`50%` / "Deposit paid upon contract signature"; `rest` / "upon deliverable submission") and a **ghost row** that demonstrates the affordance — is an UNSAVED client scaffold. A row stages only once it has a resolvable amount; a milestone with no amount has no shape in the schema and is marked *"Add an amount to save this row"*.
- **Gated `{{variables}}`: the STORAGE contract does not change.** `contract_sections.body` stays the markdown-subset text column carrying literal `{{field_key}}` tokens; §2g's `validateSectionBody` stays the server-side authority. The chip is a RENDER — parse on `/(\{\{[a-z0-9_]+\}\})/`, render the field's label + resolved value, and **serialize back byte-identically**. The client MUST NOT stage a section whose serialized body equals the loaded body (a normalising serializer would make every open-and-close a phantom change); FINALIZE's no-op drop is the backstop, not the primary guard.
- **No text operation inside the body editor can remove a chip** — not backspace, not select-all-and-type, not paste-over. A range operation containing a chip re-inserts every chip at the collapse point (Sean's own acceptance test: *"when they hit delete it remains in the box and then new text is added on either side of the variable"*). There are exactly THREE exits: the two-press armed-chip removal (behind a confirm; refused outright when `REQUIRED_TOKENS` demands it), deleting the whole section, and a reviewer's reject (which restores it).
- **"Delete-blocked-unless-re-homed" is REPLACED by warn-and-name + a hard activation gate.** A section delete is already staged, named, reviewable and rejectable, and a hard block would forbid the legitimate act the product exists to allow (*"a marketing contract can drop the web-design boilerplate"*). The delete confirm NAMES every token whose last live occurrence is in the doomed subtree; `activate-signing` gains **`422 required_token_unprinted { fields }`** — every `req: true` field not printed by the static template frame must appear in at least one live section body. That closes a real hole nobody had named: `required_fields_missing` checks that required fields have VALUES, never that they still PRINT.
- **`fieldPrintState(field_key, sections)` → `frame` | `printed` | `dormant`** — computed on every paint, never stored. A `req: true` dormant field warns in the modal; a `req: false` one is marked quietly (`client_ein` is dormant by design until a Slice-2 template decision). The sticky bar's **Insert value** menu is the repair tool: its universe is `ALLOWED_BODY_TOKENS`, it is grouped by `TAB_GROUPS`, and dormant entries sort FIRST under *"Not printed anywhere"*.
- **The variable modal has EIGHT tabs, section-mirrored, total and disjoint over the 29 keys** — `parties` (12) · `project` (3) · `timeline` (1) · `payment` (3) · `payment_terms` (2) · `revisions` (5) · `ongoing` (2) · `legal` (1). They are a design-time constant (`TAB_GROUPS` in `contract-fields.ts`) because `ALLOWED_BODY_TOKENS` is derived from the catalog, so **no negotiation can ever introduce a variable the modal does not already know**. §1.0.10 asserts totality at build time.
- **Sean's "Freelancer" tab is built as `parties` and holds BOTH sides.** Contractor-side identity beyond `contractor_legal_name` is template-static by settled decision (`ADDENDUM_TEMPLATES` §2e) and is rendered READ-ONLY exactly as it will print; the counterparty's eleven fields — which the literal tab list left homeless — are the tab's editable content.
- **The Payment tab's inputs are NOT `field_key`s.** Total cost and Discount write `jobs` via `update` (`money` target); the rows write `payment_requests` via `upsert-payment`/`delete-payment` (`payment` target); Project name writes `jobs.title` (`title` target). **THE PROJECTION RULE**: a projection field is read-only *as a field* (`400 projection_field`), and the UI renders its SOURCE's input in the place where the projection lives. `client_email` is the one projection with no in-contract editor — its source is the account address.
- **Every editor surface is read-only unless the viewer holds the lease AND an open change set.** The standalone payment-schedule editor opened outside an editing session is the same component in its non-editing state, with a MAKE CHANGES affordance. There is no second write path.
- **The quick-add clause dropdown restores LIBRARY clauses**, so **`add-section` gains an optional `section_key`**: a `SECTION_LIBRARY` key, not already live and not already staged, with `title`/`body` defaulting to the library's and `validateSectionBody` run against that key — so the restored clause is required-token-protected from the instant it lands. Restoring with a `custom_` key would silently drop §2g protection. When the same set already staged a `remove` on that key, the entry becomes **"Undo removing X"** → `unstage-change` (P1's op table answers `remove + add` with 400, correctly).
- **RESET belongs to the FULL-CONTRACT surface and touches only `section` and `field` items** — the money and the schedule are not editable there (the schedule block is builder-emitted read-only text; the money chips are projections), which is exactly what makes RESET lossless. It (a) `unstage-change`s every such item created since the surface mounted and (b) **re-issues** the staging call with the mount-time payload for every such item that predates it. It never touches the set's name/description, the lease, or truth.
- **The change counter IS `item_count`** — one per change item: 1 per field however many edits, 1 per section (changed/added/removed, a cascade included), 1 per payment row, **1 for the total+discount pair** (one sentence in the contract, one decision to approve), 1 for the title. It distributes across **nine** counters — the eight tabs plus `contract` — total and disjoint, always summing to `item_count`. The walk orders items by `seq` WITHIN each group and the groups by their first item's `seq`, with `contract` last: Sean's tabbed counters and slideshow, over P1's unchanged `seq` data and apply order.
- **The post-it**: hover reveals the ICON (with a one-line summary), TAP pins the panel. It auto-lights from the OPEN CHANGE SET, never from `is_edited` (which stays true forever after the first edit). The panel is the auto diff — a **word-level LCS with each `{{token}}` as ONE indivisible unit**, paragraph-granularity fallback above 800 tokens — over the optional *"describe your changes"* box, which binds P1's `change_items.note` and saves by re-issuing the same call with body + note. **Press-and-hold** previews `before` plain and read-only; the keyboard equivalent is the same control as an `aria-pressed` toggle. One component, two bindings: the review walk's instance writes `verdict_note` and is REQUIRED.
```

---

### P3-R2 — IMPLEMENT § Skeleton: the canonical error table

**Anchor** (line 159, unique, the whole line): `- **422** (Slice-2 activation set, named now so Slice 1 doesn't collide): \`schedule_unbalanced\` · \`zero_net_owed\` · \`date_row_missing_due_date\` · \`required_fields_missing\`.`

Replace that entire line with:

```markdown
- **422** (Slice-2 activation set, named now so Slice 1 doesn't collide): `schedule_unbalanced` · `zero_net_owed` · `date_row_missing_due_date` · `required_fields_missing` · **`required_token_unprinted`** (detail `{fields:[field_key]}` — design pass v8.4.3: every catalog field with `req: true` that is NOT printed by the static template frame must appear in at least one LIVE `contract_sections.body`. `required_fields_missing` checks that a required field has a VALUE; this checks that it still PRINTS. Both are needed: a party may legitimately delete the only clause that carried `{{project_scope}}`, and the value would survive into a signed PDF that shows no scope of work. The frame-printed set is the constant `FRAME_PRINTED_KEYS` in `contract-fields.ts` (12 keys), so the gate applies to exactly **13** fields — `project_scope`, `deliverables`, `work_start`, `legal_jurisdiction`, and the 9 terms).
```

**And add two table notes.** Anchor (line 163, unique substring): `**\`request-password-reset\` NEVER errors on a miss**`

Immediately BEFORE that sentence, insert:

```markdown
**No amount, total or discount value is ever accepted as an EXPRESSION** (design pass v8.4.3): `upsert-payment.amount_cents`, `update.total_cents` and `update.discount_cents` take integers only, and a `"50%"` string is `400 invalid_input` from the existing `Number.isInteger` guards. The `%` / `rest` shorthands resolve in the browser at entry and never cross the wire — do not add string parsing to these actions. **Money is additionally bounded at `MONEY_MAX_CENTS` (2147483647, the `int4` ceiling)** in the same guards, so a typo returns `400 invalid_input` instead of overflowing Postgres into the table's one `500 internal` row. 
```

---

### P3-R3 — IMPLEMENT §1.0.3 `api/_lib/contract-fields.ts`

**(a) The stale review-flag prose.** Anchor (line 496, unique substring): `` `updated_by`/`pending_review_by` are omitted → NULL (a freshly-seeded field is settled for both parties). ``

Replace that sentence with:

```markdown
`updated_by` is omitted → NULL (a freshly-seeded field has no author). *(The `pending_review_by` column is DROPPED by design pass v8.4.3 — the whole change set is reviewed at once; the seeder never wrote it and is unaffected.)*
```

**(b) The same line inside the code comment.** Anchor (line 626, unique): `// updated_by / pending_review_by are omitted → NULL: freshly seeded = settled.`

Replace with:

```ts
// updated_by is omitted → NULL: a freshly seeded field has no author.
// (pending_review_by is GONE — the column is dropped, design pass v8.4.3.)
```

**(c) The new exports.** Anchor (line 659, unique): `export const ALLOWED_BODY_TOKENS: ReadonlySet<string> =`

Insert the following **immediately AFTER** that export's closing line (`  new Set(CONTRACT_FIELD_CATALOG.map((e) => e.field_key));`, line 660), still inside the same fenced block:

```ts

// ————————————————————————————————————————————————————————————————————————————
// The value layer (design pass v8.4.3). Three constants that MUST live beside
// the catalog, because all three are statements ABOUT the catalog and would
// drift the instant they lived anywhere else.
// ————————————————————————————————————————————————————————————————————————————

// FRAME_PRINTED_KEYS — the catalog fields printed by the contract's STATIC
// FRAME (ADDENDUM_TEMPLATES §2e: preamble, parties block, signature block),
// which no party can delete because the frame is not a section row. Every
// other field prints only if some LIVE section body carries its {{token}}.
// This set is what makes the Slice-2 activation gate `required_token_unprinted`
// checkable, and what keeps fieldPrintState from crying wolf over the identity
// fields. client_ein is deliberately ABSENT: no library body uses it and
// whether the FRAME prints it is an unmade Slice-2 template decision (§2g.2).
export const FRAME_PRINTED_KEYS: ReadonlySet<string> = new Set([
  'project_title',
  'client_name', 'client_business', 'client_title', 'client_email', 'client_phone',
  'client_address_line1', 'client_address_city', 'client_address_state',
  'client_address_postal', 'client_address_country',
  'contractor_legal_name'
]);

// TAB_GROUPS — the variable modal's tabs, the review modal's counters, and the
// "Insert value" menu's grouping, in ONE place. A design-time CONSTANT rather
// than a runtime derivation, and that is safe by construction: ALLOWED_BODY_TOKENS
// is derived from this same catalog, so no negotiation can ever introduce a
// variable the modal does not already know (Sean: the modal's values are the
// "evergreen" items any contracted creative project requires). `mirrors` names
// the library section_key the group mirrors — Sean's "other groups would mirror
// the way the contract is sectioned" — and orders tabs 5-8 by that clause's
// place in the tree. Totality + disjointness over the 29 keys is asserted at
// BUILD time (§1.0.10), never by a runtime throw.
export type TabKey =
  | 'parties' | 'project' | 'timeline' | 'payment'
  | 'payment_terms' | 'revisions' | 'ongoing' | 'legal';

export interface TabGroup {
  key: TabKey;
  label: string;
  mirrors: string | null;          // a SECTION_LIBRARY section_key, or null
  field_keys: readonly string[];
}

export const TAB_GROUPS: readonly TabGroup[] = [
  { key: 'parties', label: 'Parties', mirrors: null, field_keys: [
      'client_name', 'client_business', 'client_title', 'client_email', 'client_phone',
      'client_address_line1', 'client_address_city', 'client_address_state',
      'client_address_postal', 'client_address_country', 'client_ein',
      'contractor_legal_name' ] },
  { key: 'project', label: 'Project', mirrors: 'scope', field_keys: [
      'project_title', 'project_scope', 'deliverables' ] },
  { key: 'timeline', label: 'Timeline', mirrors: 'term', field_keys: [
      'work_start' ] },
  { key: 'payment', label: 'Payment', mirrors: 'payment', field_keys: [
      'subtotal', 'discount', 'total_due' ] },
  { key: 'payment_terms', label: 'Payment terms', mirrors: 'payment_system', field_keys: [
      'net_payment_days', 'late_fee' ] },
  { key: 'revisions', label: 'Revisions', mirrors: 'revisions', field_keys: [
      'revision_day_rate', 'revision_hourly_rate', 'revision_hours_threshold',
      'revision_window_hours', 'adjustment_window_days' ] },
  { key: 'ongoing', label: 'Ongoing terms', mirrors: 'exclusivity', field_keys: [
      'exclusivity_months', 'termination_notice_days' ] },
  { key: 'legal', label: 'Legal', mirrors: 'governing_law', field_keys: [
      'legal_jurisdiction' ] }
];

const TAB_BY_FIELD: ReadonlyMap<string, TabKey> = new Map(
  TAB_GROUPS.flatMap((g) => g.field_keys.map((k) => [k, g.key] as [string, TabKey]))
);

// The tab that owns a field. Total over the catalog by the §1.0.10 assertion,
// so the undefined branch is unreachable for any key writeAuth has accepted.
export function tabForField(field_key: string): TabKey | undefined {
  return TAB_BY_FIELD.get(field_key);
}

// The tab a CHANGE ITEM counts against — the review modal's per-tab counters
// (design pass v8.4.3). Nine buckets: the eight above plus 'contract' for the
// section walk. Total and disjoint, so the tab counts always sum to item_count.
export type CounterKey = TabKey | 'contract';
export function tabForItem(item: { target_kind: string; target_key: string }): CounterKey {
  if (item.target_kind === 'section') return 'contract';
  if (item.target_kind === 'title') return 'project';
  if (item.target_kind === 'money' || item.target_kind === 'payment') return 'payment';
  return tabForField(item.target_key) ?? 'contract';   // unreachable: writeAuth gates the key
}
```

---

### P3-R4 — IMPLEMENT §1.0.5 `api/_lib/money.ts`: the `int4` ceiling

**Anchor** (line 895, unique): `export function formatCents(cents: number): string {`

Insert the following **immediately BEFORE** that line, inside the same fence:

```ts
// MONEY_MAX_CENTS — the int4 ceiling, and the reason it is a CONSTANT rather
// than a comment: jobs.total_cents, jobs.discount_cents and
// payment_requests.amount_cents are all Postgres `int`, so 2_147_483_647 cents
// ($21,474,836.47) is a hard limit of the shipped schema. Without an explicit
// bound in the TS validators a user typo (dollars typed as cents, a stray
// zero) reaches the driver as a numeric overflow and surfaces as the canonical
// table's one 500 `internal` row — a server error for user input. The bound
// turns it into 400 `invalid_input`, and the value layer's amount input refuses
// it in the browser first, with copy (design pass v8.4.3).
export const MONEY_MAX_CENTS = 2147483647;

```

---

### P3-R5 — IMPLEMENT §1.0.8: the generated library's stale review-flag comments

The generator emits these comments into `contract-sections-library.ts` and `--check` byte-diffs them, so a stale line here is a stale line in shipped code.

**(a)** Anchor (line 2018, unique substring): `// pending_review_by are omitted → NULL — a freshly-seeded section is settled`

Replace the two comment lines it belongs to — `// Job-creation seeds: one contract_sections row per library entry (Phase 1.2's` … through `// for both parties. Party-ADDED sections never come from here.` (lines 2016–2019) — with:

```ts
// Job-creation seeds: one contract_sections row per library entry (Phase 1.2's
// create_job_with_seed RPC consumes this as a jsonb array). updated_by is
// omitted → NULL: a freshly-seeded section has no author. (pending_review_by
// is GONE — the column is dropped, design pass v8.4.3: the whole change set is
// reviewed at once.) Party-ADDED sections never come from here — but a REMOVED
// library clause is restored FROM here, by add-section's optional section_key
// (§1.2.7, design pass v8.4.3), which is why SECTION_LIBRARY carries the full
// title + body + parent_key + position of every row and not just its key.
```

**(b)** No generator-script change is needed: `SECTION_LIBRARY` already exports `section_key`, `parent_key`, `position`, `title` and `body` per row, which is the complete input the library restore needs, and `REQUIRED_TOKENS` is already keyed by `section_key`, so a restored clause is protected the instant it lands.

---

### P3-R6 — IMPLEMENT §1.0.10 Verification: two build-time assertions the value layer depends on

**Anchor** (line 2237, unique, the whole heading): `#### 1.0.10 Verification (run all; every command is self-contained — landmine-25 clean: no \`.env.reference\` reads/writes, no cross-tool-call values, no bare placeholders)`

Append the following two steps to the end of that section's step list (immediately before §1.0.11's heading, `#### 1.0.11 Rollback`):

````markdown
**V-VL1 — `TAB_GROUPS` is TOTAL and DISJOINT over the catalog** (design pass v8.4.3). The modal's tabs, the review counters and the Insert-value menu all read this constant; a key in two groups double-counts a change, and a key in none is unreachable in the UI. Asserted at build time rather than by a runtime throw — a constant that a test can catch must never take the app down.
```bash
node --experimental-strip-types --input-type=module -e "
const m = await import('./api/_lib/contract-fields.ts');
const cat = m.CONTRACT_FIELD_CATALOG.map((e) => e.field_key);
const tabbed = m.TAB_GROUPS.flatMap((g) => g.field_keys);
const dup = tabbed.filter((k, i) => tabbed.indexOf(k) !== i);
const missing = cat.filter((k) => !tabbed.includes(k));
const alien = tabbed.filter((k) => !cat.includes(k));
const frameAlien = [...m.FRAME_PRINTED_KEYS].filter((k) => !cat.includes(k));
if (dup.length || missing.length || alien.length || frameAlien.length) {
  console.error('FAIL', { dup, missing, alien, frameAlien }); process.exit(1);
}
console.log('OK: TAB_GROUPS total+disjoint over ' + cat.length + ' keys in '
  + m.TAB_GROUPS.length + ' groups; FRAME_PRINTED_KEYS ' + m.FRAME_PRINTED_KEYS.size
  + ' all in catalog');"
# EXPECT: OK: TAB_GROUPS total+disjoint over 29 keys in 8 groups; FRAME_PRINTED_KEYS 12 all in catalog
```

**V-VL2 — every library body round-trips through the chip parser byte-identically** (design pass v8.4.3). The section editor renders `{{token}}` as an atomic chip and serializes it back; if the serializer is not byte-exact, every open-and-close of a section becomes a staged change, the counter lies, and the reviewer is handed edits nobody made. The 24 library bodies are the fixture that has to survive it.
```bash
node --experimental-strip-types --input-type=module -e "
const m = await import('./api/_lib/contract-sections-library.ts');
const parse = (b) => String(b).split(/(\{\{[a-z0-9_]+\}\})/).filter((t) => t !== '')
  .map((t) => /^\{\{[a-z0-9_]+\}\}\$/.test(t)
    ? { kind: 'chip', field_key: t.slice(2, -2) } : { kind: 'text', text: t });
const serialize = (n) => n.map((x) => x.kind === 'chip' ? '{{' + x.field_key + '}}' : x.text).join('');
const bad = m.SECTION_LIBRARY.filter((s) => serialize(parse(s.body)) !== s.body);
if (bad.length) { console.error('FAIL round-trip: ' + bad.map((s) => s.section_key).join(',')); process.exit(1); }
const chips = m.SECTION_LIBRARY.flatMap((s) => parse(s.body).filter((n) => n.kind === 'chip'));
const distinct = new Set(chips.map((c) => c.field_key));
console.log('OK: ' + m.SECTION_LIBRARY.length + '/24 bodies round-trip byte-exact; '
  + chips.length + ' chip occurrences, ' + distinct.size + ' distinct');"
# EXPECT: OK: 24/24 bodies round-trip byte-exact; 24 chip occurrences, 17 distinct
# (17 distinct is ADDENDUM_TEMPLATES §2b's "Seventeen" — the count is cross-checked here.
#  24 occurrences because net_payment_days appears ×4, exclusivity_months ×3, and
#  work_start / revision_hours_threshold ×2 each.)
```
````

---

### P3-R7 — IMPLEMENT §1.2.7: `add-section` gains an optional `section_key` (the library restore) **[AFTER P1 R16]**

⚠ **This block anchors on text P1's R16 INTRODUCES.** Apply P1's R16 first, then this. **What I changed:** `addSection`'s signature, validation and body — nothing else. **What I left to P1:** the mechanic paragraph, `updateSection`, `deleteSection`, and every staging/lease/§2g rule in them.

**(a) Anchor** — the last sentence of P1's R16 mechanic paragraph, unique: `Key-minting for a party-added section is unchanged (\`mintSectionKey()\` → \`custom_<8-char Crockford>\`), minted at stage time so the item has a stable coalescing key; the PK collision retry moves to FINALIZE's insert, where the key finally meets the table.`

Append immediately after it, in the same paragraph:

```markdown
 **`add-section` additionally accepts an OPTIONAL `section_key` (design pass v8.4.3), and it is what makes the sticky bar's quick-add clause dropdown a real RESTORE rather than a lookalike.** When supplied it must name a `SECTION_LIBRARY` row, must not already be live on this job, and must not already be staged in this set; `title` and `body` then default to the library row's own text. Re-adding a removed clause under a freshly-minted `custom_` key would silently drop its `REQUIRED_TOKENS[section_key]` protection — so a restored Payment clause could then have `{{total_due}}` edited straight out of it, which is exactly the §2g hole the token-preservation layer exists to close — and it would break the library's traceability and the generator's byte-diff guarantee. `validateSectionBody` therefore runs with the LIBRARY key, so the clause is required-token-protected from the instant it lands. **If the same change set already staged a `remove` on that key, this is not the path**: P1's op table answers `remove + add` with `400 invalid_input`, correctly, because the right move is to undo the removal — the dropdown detects that state, renders "Undo removing «title»", and calls `unstage-change` instead.
```

**(b) Anchor** — the opening of P1's R16 `addSection`, unique: `async function addSection(req: any, res: any) {`

Replace the whole `addSection` function (from that line through its closing `}` immediately before `async function updateSection`) with:

```ts
async function addSection(req: any, res: any) {
  const { job_id, title, body, parent_key, section_key } = req.body ?? {};
  if (typeof job_id !== 'string' || !job_id) return bad(res, 'job_id required');
  // section_key present = RESTORE a removed LIBRARY clause (design pass v8.4.3).
  // Absent = a freehand party-added section, minted custom_ as before.
  const isRestore = section_key !== undefined;
  if (isRestore && (typeof section_key !== 'string' || !section_key))
    return bad(res, 'section_key must be a non-empty string when given');
  const lib = isRestore ? SECTION_LIBRARY.find((s) => s.section_key === section_key) : undefined;
  if (isRestore && !lib)
    return bad(res, `section_key must name a library clause: ${section_key}`);
  const useTitle = isRestore ? (title ?? lib!.title) : title;
  const useBody  = isRestore ? (body ?? lib!.body)  : body;
  if (typeof useTitle !== 'string' || !useTitle.trim()) return bad(res, 'non-empty title required');
  if (typeof useBody !== 'string') return bad(res, 'body (string, may be empty) required');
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
  // A restore must not collide with a LIVE row. (The staged-collision case —
  // this set already holds a `remove` on the key — is answered by stage_change_tx's
  // op table as 400; the UI routes that state to unstage-change instead.)
  if (isRestore) {
    const live = await serviceClient().from('contract_sections').select('section_key')
      .eq('job_id', job_id).eq('section_key', section_key).maybeSingle();
    throwIfError(live.error);
    if (live.data) return bad(res, `${section_key} is already in this contract`);
  }
  // §2g: a RESTORE validates against the LIBRARY key, so REQUIRED_TOKENS applies from
  // the instant the clause lands. A freehand add has no required set (non-library key).
  const tok = validateSectionBody(isRestore ? section_key : null, useBody, ALLOWED_BODY_TOKENS);
  if (!tok.ok) return res.status(422).json({ error: tok.error, ...tok.detail });
  // A library PARENT can only be top-level (depth-2); force it rather than let the
  // caller's cursor context produce a 422 invalid_parent at apply.
  const libIsParent = isRestore && lib!.parent_key === null;
  const key = isRestore ? (section_key as string) : mintSectionKey();
  const after: any = { section_key: key, title: useTitle.trim(), body: useBody,
    parent_key: libIsParent ? null : (isRestore ? (parent_key ?? lib!.parent_key) : (parent_key ?? null)) };
  if (hasAfter) after.after_key = after_key;       // presence vs absence is meaningful
  const { data, error } = await serviceClient().rpc('stage_change_tx', {
    p_job_id: job_id, p_actor: access.viewer.role, p_kind: 'section', p_key: key,
    p_op: 'add', p_after: after, p_note: note, p_lease_minutes: EDITOR_LEASE_MINUTES
  });
  throwIfError(error);   // P0422 → 400/422 (already staged) · P409L · P409P · P0404
  return res.status(200).json({ ok: true, job_id, change_set_id: data.item?.change_set_id ?? null,
    section_key: key, restored_from_library: isRestore, item: data.item, item_count: data.item_count });
}
```

**(c)** `SECTION_LIBRARY` joins §1.2.2's import line from `./_lib/contract-sections-library.js` — the module is already imported there for `validateSectionBody`; add the named export to the same import statement rather than a second one.

---

### P3-R8 — IMPLEMENT §1.2.7: three rows on the gate table **[AFTER P1 R16]**

**Anchor** — a row P1's R16 introduces, unique: `| a second \`add\` on the same staged key · an \`add\` over an existing target | 400 \`invalid_input\` (the op-transition table) |`

Insert these three rows immediately after it:

```markdown
| `section_key` given but not a library key · already live on the job | 400 `invalid_input` `{message}` — the restore path (design pass v8.4.3) |
| `section_key` given for a clause this set already staged for REMOVAL | 400 `invalid_input` (P1's `remove + add`) — the UI calls `unstage-change` instead ("Undo removing X") |
| a RESTORED library body failing its own `REQUIRED_TOKENS` (only reachable if the caller overrides `body`) | 422 `required_token_missing` `{section_key, missing}` — validated against the LIBRARY key, not `null` |
```

**And append to the block's closing paragraph.** Anchor (the last sentence of P1's R16 block, unique): `the UI's own tree already prevents the illegal shapes, so this is a backstop rather than a path.`

Append:

```markdown
 A restored library PARENT (`services_compensation` · `ownership_authorship` · `general`) is forced to `parent_key: null` by the handler for the same reason — a top-level article cannot be nested, and forcing it beats letting the caller's cursor context produce a `422 invalid_parent` at apply.
```

---

### P3-R9 — IMPLEMENT §1.2.11: NEW probe V-E11 **[AFTER P1 R19]**

**Anchor** — P1's R19 final probe heading, unique: `**V-E10 — the retired surface is GONE.**`

Insert the following immediately BEFORE it (so V-E11 renumbers to sit after V-E9; the orchestrator may renumber the pair — the ORDER is what matters, not the digits):

````markdown
**V-E11 — the library RESTORE keeps its identity, and therefore keeps its §2g protection** (design pass v8.4.3). This is the probe that catches the lookalike: a clause restored under a `custom_` key would accept a body with its required tokens stripped.
```bash
AJWT=$(grep -m1 '^TEST_AJWT=' .gate-scratch | cut -d= -f2-); \
JOB=$(grep -m1 '^TEST_JOB=' .gate-scratch | cut -d= -f2-); \
DB=$(grep -m1 '^PREVIEW_SUPABASE_DB_URL=' .env.reference | cut -d= -f2-); \
U=https://dev.contract.august.style/api/jobs; H="Content-Type: application/json"; \
psql "$DB" -tAc "update jobs set edit_lock_by=null, edit_lock_expires_at=null, status='negotiating' where id='$JOB'"; \
psql "$DB" -tAc "delete from change_sets where job_id='$JOB'"; \
curl -s -X POST "$U?_action=open-editor" -H "Authorization: Bearer $AJWT" -H "$H" -d "{\"job_id\":\"$JOB\"}" >/dev/null; \
curl -s -X POST "$U?_action=describe-change-set" -H "Authorization: Bearer $AJWT" -H "$H" \
  -d "{\"job_id\":\"$JOB\",\"name\":\"Dropping revisions\",\"description\":\"This engagement does not need the revisions clause.\"}" >/dev/null; \
echo "— delete the Revisions clause, then FINALIZE so it is really gone from truth:"; \
curl -s -X POST "$U?_action=delete-section" -H "Authorization: Bearer $AJWT" -H "$H" \
  -d "{\"job_id\":\"$JOB\",\"section_key\":\"revisions\"}" | jq -c '.item_count'; \
curl -s -X POST "$U?_action=finalize-changes" -H "Authorization: Bearer $AJWT" -H "$H" \
  -d "{\"job_id\":\"$JOB\"}" >/dev/null; \
psql "$DB" -tAc "select count(*) from contract_sections where job_id='$JOB' and section_key='revisions'"; \
psql "$DB" -tAc "update jobs set edit_lock_by=null, edit_lock_expires_at=null where id='$JOB'"; \
psql "$DB" -tAc "delete from change_sets where job_id='$JOB' and state='submitted'"; \
curl -s -X POST "$U?_action=open-editor" -H "Authorization: Bearer $AJWT" -H "$H" -d "{\"job_id\":\"$JOB\"}" >/dev/null; \
curl -s -X POST "$U?_action=describe-change-set" -H "Authorization: Bearer $AJWT" -H "$H" \
  -d "{\"job_id\":\"$JOB\",\"name\":\"Putting revisions back\",\"description\":\"Restoring the standard revisions clause.\"}" >/dev/null; \
echo "— quick-add it back BY LIBRARY KEY, title/body omitted (EXPECT restored_from_library true):"; \
curl -s -X POST "$U?_action=add-section" -H "Authorization: Bearer $AJWT" -H "$H" \
  -d "{\"job_id\":\"$JOB\",\"section_key\":\"revisions\"}" \
  | jq -c '{section_key, restored_from_library, item_count}'; \
echo "— a SECOND restore of a live/staged key (EXPECT 400, not a duplicate):"; \
curl -s -X POST "$U?_action=add-section" -H "Authorization: Bearer $AJWT" -H "$H" \
  -d "{\"job_id\":\"$JOB\",\"section_key\":\"revisions\"}" | jq -c '.error'; \
echo "— an unknown library key (EXPECT 400):"; \
curl -s -X POST "$U?_action=add-section" -H "Authorization: Bearer $AJWT" -H "$H" \
  -d "{\"job_id\":\"$JOB\",\"section_key\":\"not_a_clause\"}" | jq -c '.error'; \
echo "— THE POINT: the restored key is REQUIRED-TOKEN protected (EXPECT required_token_missing):"; \
curl -s -X POST "$U?_action=update-section" -H "Authorization: Bearer $AJWT" -H "$H" \
  -d "{\"job_id\":\"$JOB\",\"section_key\":\"revisions\",\"body\":\"Revisions are billed at our standard rates.\"}" \
  | jq -c '{error, missing}'
# EXPECT: 1 · 0 · {"section_key":"revisions","restored_from_library":true,"item_count":1} ·
#         "invalid_input" · "invalid_input" ·
#         {"error":"required_token_missing","missing":["revision_day_rate","revision_hourly_rate",
#          "revision_hours_threshold","revision_window_hours","adjustment_window_days"]}
# A restore that minted a custom_ key would return 200 on that last call — the clause would
# have silently lost every rate it exists to state. That is the whole reason for the param.
```
````

---

### P3-R10 — IMPLEMENT Phase 1.3: the value pins and the money bound **[AFTER P1 R20]**

⚠ **Anchors on text P1's R20 introduces.** **What I changed:** three added pins and two bound checks. **What I left to P1:** the parity gate rewrite, the staging split, the `stage_change_tx` calls, `revertIfAgreed`'s deletion, and `cancelJob`'s SQLSTATE override.

**(a) The no-expression / bound pin.** Anchor — the last sentence of P1's R20(b), unique: `\`cancel\` is unchanged: it calls \`cancel_job_tx\` (now also clearing the lease and cleaning up change sets, §1.2.0e).`

Append to that paragraph:

```markdown
 **Two value-layer pins ride these three actions (design pass v8.4.3, P3) and a builder must not "simplify" either away.** (1) **No amount, total or discount value is ever an EXPRESSION on the wire.** The `%` / `rest` shorthands and the discount's percent mode resolve in the BROWSER at entry, into integer cents; `"50%"` reaching this action is a `400 invalid_input` from the existing `Number.isInteger` guard, and that is correct — do not add string parsing here. It is also why nothing recomputes: no expression is stored, so a `total_cents` change moves the balance meter and never an amount row. (2) **Money is bounded at `MONEY_MAX_CENTS` (`money.ts`, the `int4` ceiling = 2147483647).** Without it a typo overflows Postgres and surfaces as `500 internal`; with it the API answers `400 invalid_input`, which is what a typo deserves.
```

**(b) The bound in `moneyUpdate`.** Anchor — inside P1's R20(d) replacement, unique: `    if (v !== undefined && (!Number.isInteger(v) || (v as number) < 0)) {`

Replace that line and its body with:

```ts
    if (v !== undefined && (!Number.isInteger(v) || (v as number) < 0)) {
      return res.status(400).json({ error: 'invalid_input', message: `${k} must be an integer >= 0` });
    }
    if (v !== undefined && (v as number) > MONEY_MAX_CENTS) {   // the int4 ceiling (v8.4.3)
      return res.status(400).json({ error: 'invalid_input',
        message: `${k} must be at most ${MONEY_MAX_CENTS} (the largest amount this system holds)` });
    }
```

*(`MONEY_MAX_CENTS` joins the `./_lib/money.js` import line §1.2.2 already carries for `computeMoney` / `computeScheduleSummary` / `formatCents`.)*

**(c) The bound in `upsertPayment`.** Anchor (line 5970, unchanged by P1 — P1's R20(e) keeps "every line of their validation"): `  if (!Number.isInteger(b.amount_cents) || b.amount_cents <= 0) {`

Replace that line and its two-line body with:

```ts
  if (!Number.isInteger(b.amount_cents) || b.amount_cents <= 0) {
    return res.status(400).json({ error: 'invalid_input', message: 'amount_cents must be an integer > 0' });
  }
  if (b.amount_cents > MONEY_MAX_CENTS) {                       // the int4 ceiling (v8.4.3)
    return res.status(400).json({ error: 'invalid_input',
      message: `amount_cents must be at most ${MONEY_MAX_CENTS}` });
  }
```

**(d) The scaffold pin.** Anchor — P1's R20(e) bullet, unique: `- **\`schedule_summary\` leaves all three responses**`

Insert this bullet immediately BEFORE it:

```markdown
- **No payment rows are seeded at job creation, and that is deliberate** (the shipped schema: *"Rows are NOT seeded at job creation"*). The Payment tab's opening state — a total, two prefilled rows and a **ghost row** — is an UNSAVED CLIENT SCAFFOLD, not data (design pass v8.4.3 V7). A row reaches this action only once it carries a resolvable `amount_cents > 0`; a milestone with no amount has no shape in the schema and never stages. **Do not add a seeder** — it would put two rows a party never authored into every contract's history.
```

---

### P3-R11 — IMPLEMENT: NEW §1.5.6 — the two PORTABLE value-layer modules (CC writes this code)

**Anchor** (line 7901, unique, the whole heading): `### Phase 1.6 — Slice 1 exit gate + subagent groupings + rollback (Slice-0 format)`

Insert the following NEW section immediately BEFORE that heading (so it closes Phase 1.5, after §1.5.5):

````markdown
#### 1.5.6 — the value-layer modules — CC writes this code (design pass v8.4.3)

Two PORTABLE, **pure**, dependency-free ES modules. They carry the logic behind the amount input, the allocator, the discount toggle, the chip parser and the post-it diff — everything that must behave identically in CD's sandbox and in production, and that a second implementation would get subtly wrong. They ship in `packet/data.js` first (SEAM: CD builds against them; the audit ports the helpers, §1.5.1 Step 1), and land here as their own files at the swap. **No function below touches the DOM, the network, or `localStorage`** — they take values and return values, which is what makes them the same code on both sides of the seam.

Same precedent as §1.5.4's Places wiring: **CC authors it; CD consumes it.** The parallel matters — a helper CD reimplements is a helper that will disagree with production about money.

**`assets/js/contract-values.js`** — money in, money out. Every function returns integer CENTS and none of them stores anything.

```js
// contract-values.js — the value layer's arithmetic (design pass v8.4.3). PURE:
// no DOM, no fetch, no storage. Integer cents everywhere; no amount is ever held
// as a float dollar value at any point, in any layer.
//
// The load-bearing property of this whole module: a shorthand resolves ONCE, at
// the moment it is typed, against the numbers on screen at that moment. Nothing
// here is stored and nothing re-evaluates later — which is why a total change can
// never silently rewrite an amount that prints in a signed contract.

// The int4 ceiling. jobs.total_cents / jobs.discount_cents /
// payment_requests.amount_cents are all Postgres `int`. MIRROR of
// api/_lib/money.ts's MONEY_MAX_CENTS — one source, that file.
export const MONEY_MAX_CENTS = 2147483647;

// MIRROR of api/_lib/money.ts's formatCents, byte-identical by contract: '$X,XXX.XX',
// ASCII '$', comma thousands, always two decimals. One home is money.ts; this is the
// no-build frontend's copy of it, exactly as contract-fields.ts's catalog is mirrored.
// If money.ts changes, this changes in the same commit.
export function formatCents(cents) {
  const sign = cents < 0 ? '-' : '';
  const abs = Math.abs(Math.trunc(cents));
  const dollars = Math.floor(abs / 100).toLocaleString('en-US');
  return `${sign}$${dollars}.${String(abs % 100).padStart(2, '0')}`;
}

export const AMOUNT_HELP = 'Enter an amount like 1,500 — or 50% or "rest".';

// resolveAmountInput(raw, ctx) → { ok:true, cents } | { ok:false, reason, message }
//   ctx = { netOwedCents, otherRowsCents } — BOTH integers, BOTH read from the
//   schedule currently on screen (the STAGED one — see stagedSchedule below).
// Accepts, case-insensitively, after trim: a money amount (a BARE NUMBER IS
// DOLLARS), `N%` (of NET OWED, because the signing invariant is
// sum(rows) = total - discount and a percentage of gross could never reach 100),
// and `rest`/`remaining`. A leading '=' is accepted and IGNORED — Sean's own
// notation (`=50%`) must never error for anyone who types it out of habit.
export function resolveAmountInput(raw, ctx) {
  const s = String(raw ?? '').trim().toLowerCase().replace(/^=/, '').trim();
  const net = Number(ctx?.netOwedCents ?? 0);
  const others = Number(ctx?.otherRowsCents ?? 0);
  if (s === '') return { ok: false, reason: 'empty', message: AMOUNT_HELP };

  if (s === 'rest' || s === 'remaining') {
    if (!(net > 0)) return { ok: false, reason: 'no_total', message: 'Set the total cost first.' };
    const cents = net - others;
    if (cents <= 0) return { ok: false, reason: 'nothing_left',
      message: 'The other rows already cover the full amount.' };
    return { ok: true, cents };
  }

  const pct = s.match(/^(\d{1,3}(?:\.\d{1,2})?)\s*%$/);
  if (pct) {
    if (!(net > 0)) return { ok: false, reason: 'no_total', message: 'Set the total cost first.' };
    const p = Number(pct[1]);
    if (!(p > 0) || p > 100) return { ok: false, reason: 'bad_percent',
      message: 'Use a percentage between 0 and 100.' };
    const cents = Math.round(net * p / 100);       // integer cents; never float dollars
    if (cents <= 0) return { ok: false, reason: 'too_small',
      message: 'That works out to less than a cent.' };
    return { ok: true, cents };
  }

  const money = s.match(/^\$?\s*(\d{1,3}(?:,\d{3})*|\d+)(?:\.(\d{1,2}))?$/);
  if (money) {
    const dollars = Number(money[1].replace(/,/g, ''));
    const cents = dollars * 100 + Number((money[2] ?? '').padEnd(2, '0'));
    if (!Number.isSafeInteger(cents) || cents <= 0) return { ok: false, reason: 'not_positive',
      message: 'An amount must be greater than zero.' };
    if (cents > MONEY_MAX_CENTS) return { ok: false, reason: 'over_max',
      message: `That is larger than this system can hold (${formatCents(MONEY_MAX_CENTS)}).` };
    return { ok: true, cents };
  }
  return { ok: false, reason: 'unparseable', message: AMOUNT_HELP };
}

// resolveDiscountInput(raw, mode, totalCents) → the same result shape.
// The toggle is an INPUT MODE, never a stored mode: jobs.discount_cents always
// holds cents. In '%' mode we compute against the GROSS total (a discount is a
// reduction OF the total, unlike a payment row's share of what is owed).
export function resolveDiscountInput(raw, mode, totalCents) {
  const total = Number(totalCents ?? 0);
  const s = String(raw ?? '').trim().replace(/^=/, '').trim();
  if (s === '') return { ok: true, cents: 0 };                 // an emptied discount is zero
  if (mode === 'percent') {
    if (!(total > 0)) return { ok: false, reason: 'no_total', message: 'Set the total cost first.' };
    const m = s.match(/^(\d{1,3}(?:\.\d{1,2})?)\s*%?$/);
    if (!m) return { ok: false, reason: 'unparseable', message: 'Enter a percentage, like 10.' };
    const p = Number(m[1]);
    if (!(p >= 0) || p > 100) return { ok: false, reason: 'bad_percent',
      message: 'Use a percentage between 0 and 100.' };
    return { ok: true, cents: Math.round(total * p / 100) };
  }
  const r = resolveAmountInput(s, { netOwedCents: 0, otherRowsCents: 0 });
  if (!r.ok && r.reason === 'not_positive') return { ok: true, cents: 0 };  // '$0' is a legal discount
  return r;
}

// discountLabel(discountCents, totalCents) → the dual-unit string the field ALWAYS
// shows: '$500.00 · 10% of $5,000.00'. A DERIVED percentage is true on every paint;
// a stored one would go stale the moment the total moved (nothing recomputes).
export function discountLabel(discountCents, totalCents) {
  const d = Number(discountCents ?? 0), t = Number(totalCents ?? 0);
  if (!(t > 0)) return formatCents(d);
  const raw = d / t * 100;
  const rounded = Math.round(raw * 10) / 10;
  const exact = Math.round(t * rounded / 100) === d;
  return `${formatCents(d)} · ${exact ? '' : '≈'}${rounded}% of ${formatCents(t)}`;
}

// splitEvenly(netOwedCents, n) → { ok:true, amounts:[cents] } | { ok:false, reason, message }
// floor to rows 1..n-1, the RESIDUE to row n (last in fire order). The sum is
// netOwedCents BY CONSTRUCTION — there is no accumulation and therefore no drift.
export function splitEvenly(netOwedCents, n) {
  const net = Number(netOwedCents ?? 0);
  if (!(net > 0)) return { ok: false, reason: 'no_total', message: 'Set the total cost first.' };
  if (!Number.isInteger(n) || n < 1) return { ok: false, reason: 'no_rows',
    message: 'Add at least one payment row.' };
  if (net < n) return { ok: false, reason: 'too_small',
    message: `${formatCents(net)} cannot be split across ${n} payments.` };
  const q = Math.floor(net / n);
  const amounts = new Array(n).fill(q);
  amounts[n - 1] = net - q * (n - 1);
  return { ok: true, amounts };
}

// balanceLastRow(netOwedCents, amounts) → the cents the LAST row must hold for the
// schedule to add up. `rest` applied to one row, exposed as a button because "make
// it add up" is the commonest intent and typing `rest` into the right cell requires
// knowing which cell is last.
export function balanceLastRow(netOwedCents, amounts) {
  const net = Number(netOwedCents ?? 0);
  if (!(net > 0)) return { ok: false, reason: 'no_total', message: 'Set the total cost first.' };
  if (!Array.isArray(amounts) || amounts.length === 0) return { ok: false, reason: 'no_rows',
    message: 'Add at least one payment row.' };
  const others = amounts.slice(0, -1).reduce((s, c) => s + Number(c || 0), 0);
  const cents = net - others;
  if (cents <= 0) return { ok: false, reason: 'nothing_left',
    message: 'The other rows already cover the full amount.' };
  return { ok: true, cents };
}

// stagedSchedule(envelope, items) — the schedule you are LOOKING AT: truth
// (envelope.job + envelope.payments) overlaid with the open change set's `money`
// and `payment` items. It is what the balance meter and every `%`/`rest`
// resolution read while an editing session is open, because the author is
// distributing the numbers on screen, not the numbers on file. A projection,
// never stored — the same rule the truth meter already obeys.
// Ordering: truth rows keep display order (deposit first, then position); staged
// ADDS have no position until FINALIZE, so they follow, in `seq` order.
export function stagedSchedule(envelope, items) {
  const list = Array.isArray(items) ? items : [];
  const m = list.find((i) => i.target_kind === 'money');
  const job = {
    total_cents:    m?.after?.total_cents    ?? envelope.job.total_cents,
    discount_cents: m?.after?.discount_cents ?? envelope.job.discount_cents,
  };
  const truth = new Map((envelope.payments ?? []).map((p) => [p.id, { ...p, _staged: null }]));
  const added = [];
  for (const it of list.filter((i) => i.target_kind === 'payment').sort((a, b) => a.seq - b.seq)) {
    if (it.op === 'remove') {
      const row = truth.get(it.target_key);
      if (row) row._staged = 'removed';
      continue;
    }
    const base = truth.get(it.target_key);
    const next = { ...(base ?? { id: it.target_key, status: 'pending', position: null }),
                   ...it.after, id: it.target_key, _staged: it.op === 'add' ? 'added' : 'edited' };
    if (base) truth.set(it.target_key, next); else added.push(next);
  }
  const live = [...truth.values()].filter((r) => r._staged !== 'removed' && r.status !== 'void');
  live.sort((a, b) => (Number(b.kind === 'deposit') - Number(a.kind === 'deposit'))
                      || (a.position - b.position));
  const rows = [...live, ...added];
  const net_owed_cents = job.total_cents - job.discount_cents;
  const scheduled_cents = rows.reduce((s, r) => s + Number(r.amount_cents || 0), 0);
  return {
    job, rows,
    summary: {
      total_cents: job.total_cents, discount_cents: job.discount_cents, net_owed_cents,
      scheduled_cents, delta_cents: scheduled_cents - net_owed_cents,
      balanced: (scheduled_cents - net_owed_cents === 0 && net_owed_cents > 0),
      paid_cents: rows.filter((r) => r.status === 'paid')
                      .reduce((s, r) => s + Number(r.amount_cents || 0), 0),
      void_cents: 0, row_count: rows.length,
    },
  };
}

// otherRowsCents(sched, exceptId) — the ctx `rest` and the meter need. Excludes the
// row being edited so `rest` means "what the OTHERS have not claimed".
export function otherRowsCents(sched, exceptId) {
  return sched.rows.filter((r) => r.id !== exceptId)
                   .reduce((s, r) => s + Number(r.amount_cents || 0), 0);
}

// meterLine(summary) — the balance meter's one sentence, so console, portal and
// modal never word it differently.
export function meterLine(s) {
  if (s.balanced) return `Scheduled ${formatCents(s.scheduled_cents)} · balanced`;
  if (!(s.net_owed_cents > 0)) return `Scheduled ${formatCents(s.scheduled_cents)} · set the total cost`;
  const d = s.delta_cents;
  return `Scheduled ${formatCents(s.scheduled_cents)} · Owed ${formatCents(s.net_owed_cents)} · `
       + `${formatCents(Math.abs(d))} ${d > 0 ? 'over' : 'short'}`;
}
```

**`assets/js/contract-tokens.js`** — the chip parser, the print state, and the post-it diff.

```js
// contract-tokens.js — gated {{variables}} and the post-it diff (design pass
// v8.4.3). PURE: no DOM, no fetch, no storage. The STORAGE contract does not
// change — contract_sections.body is still the markdown-subset text column
// carrying literal {{field_key}} tokens, and validateSectionBody (server) is
// still the authority. Everything here is RENDERING over that text.
import { formatCents } from './contract-values.js';

export const TOKEN_RE = /\{\{[a-z0-9_]+\}\}/;
const SPLIT_RE = /(\{\{[a-z0-9_]+\}\})/;

// parseBody(body) → [{ kind:'text', text } | { kind:'chip', field_key }]
export function parseBody(body) {
  return String(body ?? '').split(SPLIT_RE).filter((t) => t !== '')
    .map((t) => (TOKEN_RE.test(t) && t.startsWith('{{'))
      ? { kind: 'chip', field_key: t.slice(2, -2) }
      : { kind: 'text', text: t });
}

// serializeBody(nodes) → string. THE ROUND-TRIP RULE: for an UNTOUCHED body,
// serializeBody(parseBody(b)) === b, byte for byte. A serializer that normalises
// whitespace or newlines would make every open-and-close of a section a staged
// change — inflating the counter and handing the reviewer edits nobody made.
// §1.0.10's V-VL2 asserts it against all 24 library bodies.
export function serializeBody(nodes) {
  return (nodes ?? []).map((n) => n.kind === 'chip' ? `{{${n.field_key}}}` : n.text).join('');
}

// tokensIn(body) → string[] — distinct field_keys, in first-appearance order.
export function tokensIn(body) {
  return [...new Set(parseBody(body).filter((n) => n.kind === 'chip').map((n) => n.field_key))];
}

// chipText(field_key, lookup) — what a chip DISPLAYS: the field's label and its
// resolved value, formatted per the catalog `type`. `lookup(field_key)` returns
// { label, type, value } (data.js wires it to CATALOG + the envelope). The chip
// is display-only, always: clicking it opens the field's editor, it never becomes
// an input in place — which is what keeps "two doors, ONE write path" true.
export function chipText(field_key, lookup) {
  const e = lookup(field_key) ?? {};
  const label = e.label ?? field_key;
  const v = e.value;
  if (v === null || v === undefined || v === '') return `${label} · —`;
  if (e.type === 'money') return `${label} · ${formatCents(Number(v))}`;
  return `${label} · ${v}`;
}

// printedTokens(sections) → Set<field_key> present in at least one LIVE body.
export function printedTokens(sections) {
  const out = new Set();
  for (const s of sections ?? []) for (const t of tokensIn(s.body)) out.add(t);
  return out;
}

// fieldPrintState(field_key, sections, framePrintedKeys) → 'frame'|'printed'|'dormant'
// COMPUTED on every paint, never stored. 'dormant' = the field exists, holds its
// value, edits and stages — it simply appears nowhere in the contract. A req:true
// dormant field warns in the modal; activate-signing refuses it outright
// (422 required_token_unprinted). A req:false one is marked quietly.
export function fieldPrintState(field_key, sections, framePrintedKeys) {
  if (framePrintedKeys.has(field_key)) return 'frame';
  return printedTokens(sections).has(field_key) ? 'printed' : 'dormant';
}

// lastOccurrenceTokens(subtree, allSections) → the field_keys whose ONLY live
// occurrence is inside `subtree`. This is what the delete confirm NAMES
// (design pass v8.4.3 V11a) — warn where the risk is, not at every delete.
export function lastOccurrenceTokens(subtree, allSections) {
  const doomed = new Set(subtree.map((s) => s.section_key));
  const elsewhere = printedTokens((allSections ?? []).filter((s) => !doomed.has(s.section_key)));
  return [...new Set(subtree.flatMap((s) => tokensIn(s.body)))].filter((t) => !elsewhere.has(t));
}

// ---- The post-it diff -------------------------------------------------------
// Word-level LCS over whitespace-delimited tokens, with each {{token}} treated as
// ONE INDIVISIBLE unit — so a chip never splits across a diff boundary and never
// renders as `{{late_` / `fee}}`. Above the cap it falls back to paragraph
// granularity (same algorithm, paragraphs as units): no library body approaches
// the cap (the longest, `expenses`, is ~210 tokens) and the bound keeps the DP
// table under ~2.5 MB. Pure rendering over P1's before/after snapshots — no join,
// no server call, nothing stored.
export const DIFF_TOKEN_CAP = 800;

function tokenize(s) {
  return String(s ?? '').split(/(\{\{[a-z0-9_]+\}\}|\s+)/).filter((t) => t !== '');
}

function lcsRuns(a, b) {
  const n = a.length, m = b.length;
  const w = m + 1;
  const dp = new Uint32Array((n + 1) * w);
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      dp[i * w + j] = a[i] === b[j]
        ? dp[(i + 1) * w + (j + 1)] + 1
        : Math.max(dp[(i + 1) * w + j], dp[i * w + (j + 1)]);
    }
  }
  const out = [];
  const push = (op, text) => {
    const last = out[out.length - 1];
    if (last && last.op === op) last.text += text; else out.push({ op, text });
  };
  let i = 0, j = 0;
  while (i < n && j < m) {
    if (a[i] === b[j]) { push('=', a[i]); i++; j++; }
    else if (dp[(i + 1) * w + j] >= dp[i * w + (j + 1)]) { push('-', a[i]); i++; }
    else { push('+', b[j]); j++; }
  }
  while (i < n) push('-', a[i++]);
  while (j < m) push('+', b[j++]);
  return out;
}

// diffBody(before, after) → [{ op:'='|'-'|'+', text }] — '-' renders struck
// through, '+' renders marked, '=' plain. Google-Docs "removed / added", which is
// exactly what Sean asked the post-it to show.
export function diffBody(before, after) {
  const a = tokenize(before), b = tokenize(after);
  if (a.length <= DIFF_TOKEN_CAP && b.length <= DIFF_TOKEN_CAP) return lcsRuns(a, b);
  const split = (s) => String(s ?? '').split(/(\n{2,})/).filter((t) => t !== '');
  return lcsRuns(split(before), split(after));
}

// diffSummary(runs) → 'no change' | '3 additions, 1 removal' — the post-it icon's
// hover tooltip (hover reveals the ICON and this line; TAP pins the panel).
export function diffSummary(runs) {
  const add = runs.filter((r) => r.op === '+' && r.text.trim() !== '').length;
  const del = runs.filter((r) => r.op === '-' && r.text.trim() !== '').length;
  if (!add && !del) return 'no change';
  const part = (n, one, many) => `${n} ${n === 1 ? one : many}`;
  return [add ? part(add, 'addition', 'additions') : null,
          del ? part(del, 'removal', 'removals') : null].filter(Boolean).join(', ');
}

// changeCounts(items, tabForItem) → { total, byTab } — Sean's change counter.
// ONE per change item: 1 per field however many edits (coalescing), 1 per section
// (changed/added/removed, a cascade INCLUDED — one decision), 1 per payment row,
// 1 for the total+discount pair, 1 for the title. Nine buckets, total and
// disjoint, always summing to item_count.
export function changeCounts(items, tabForItem) {
  const byTab = {};
  for (const it of items ?? []) {
    const k = tabForItem(it);
    byTab[k] = (byTab[k] ?? 0) + 1;
  }
  return { total: (items ?? []).length, byTab };
}

// walkOrder(items, tabForItem) → the review walk's presentation order: items by
// `seq` WITHIN each group, groups by their first item's `seq`, with 'contract'
// LAST (it is Sean's slideshow). P1's DATA order and apply order are `seq` and do
// not move — this orders only what the reviewer sees, which is how Sean's tabbed
// counters and "in the order they were changed" hold at the same time.
export function walkOrder(items, tabForItem) {
  const groups = new Map();
  for (const it of [...(items ?? [])].sort((a, b) => a.seq - b.seq)) {
    const k = tabForItem(it);
    if (!groups.has(k)) groups.set(k, { key: k, firstSeq: it.seq, items: [] });
    groups.get(k).items.push(it);
  }
  return [...groups.values()].sort((x, y) =>
    (x.key === 'contract') - (y.key === 'contract') || x.firstSeq - y.firstSeq);
}

// paymentRuns(order) → within the `payment` group, the adjacent-by-seq runs of
// money/payment items that render as ONE before→after schedule screen (V8). Each
// item keeps its own verdict; the screen adds a run-level "same answer for all N"
// that fires N record-verdict calls with an identical verdict + note.
export function paymentRuns(groupItems) {
  const runs = [];
  for (const it of groupItems) {
    const last = runs[runs.length - 1];
    if (last && it.seq === last[last.length - 1].seq + 1) last.push(it); else runs.push([it]);
  }
  return runs;
}
```

**Port rows for §1.5.1's audit inventory** (both are CC-authored, so they arrive from `packet/data.js` as SEAM helpers rather than from CD's `out/`):

| file | tag | disposition |
|---|---|---|
| `assets/js/contract-values.js` | PORTABLE (CC-authored) | created at this phase; `data.js` re-exports it |
| `assets/js/contract-tokens.js` | PORTABLE (CC-authored) | created at this phase; `data.js` re-exports it |

**The one drift risk, named**: `formatCents` and `MONEY_MAX_CENTS` exist in BOTH `api/_lib/money.ts` and `contract-values.js`, because the no-build frontend cannot import server TS. That is the same sanctioned mirroring the catalog already uses (`contract-fields.ts` → the frontend `CATALOG`), and it carries the same rule: **`money.ts` is the one home; the mirror changes in the same commit or not at all.** Both copies carry a header saying so.
````

---

### P3-R12 — IMPLEMENT § Execution-time verifies: three value-layer probes

**Anchor** — the tail of P1's R23(c) appended block, unique: `30. **\`.or('reminded_at.is.null,reminded_at.lt.<iso>')\` on supabase-js v2**`

Append these three after that entry's paragraph (the numbers continue P1's; the orchestrator recomputes the roster count once, last, exactly as it does the event counts):

```markdown
31. **Chip atomicity under BULK text operations, across engines** — the load-bearing claim of the gated-variable layer is Sean's own acceptance test: *"when they hit delete it remains in the box and then new text is added on either side of the variable."* A `contenteditable="false"` span inside a `contenteditable` host is deleted as one unit by every engine, but **select-all-then-type**, **cut**, **paste-over-a-range**, and the `deleteByCut` / `insertReplacementText` / `historyUndo` `inputType`s are handled differently by Chromium, WebKit and Gecko, and a single uncovered `inputType` is a silently destroyed contract term. **Checkpoint: §C's browser lap** — in each of the three engines, in a body containing two chips: (a) `Ctrl/Cmd-A` then type — both chips survive, the typed text lands around them; (b) select a range spanning one chip and paste — the chip survives at the collapse point; (c) cut a range spanning a chip, then undo — the body returns byte-identical. **Fallback if an engine cannot be tamed through `beforeinput`:** re-derive the body from the pre-operation node list and re-apply the text delta, which is a heavier but engine-independent path — and the server's `422 required_token_missing` still catches the library rows regardless.
32. **Press-and-hold on TOUCH** — the post-it's *"click and hold down… to preview the previous text"* collides with the platform long-press: iOS Safari raises the callout/selection UI and Android Chrome raises the context menu, both of which can swallow `pointerup` and strand the preview open. **Checkpoint: §C's browser lap on a real phone** — hold the post-it, confirm the prior text renders and that releasing (and dragging off, and backgrounding the tab) all restore. **Fallback:** `touch-action: none` + `user-select: none` + `contextmenu` prevention on the icon only; if that still fights the platform, the touch affordance becomes a tap-toggle (the keyboard equivalent already is one, for the accessibility floor), which loses nothing but the gesture.
33. **`--experimental-strip-types` availability for V-VL1/V-VL2** — §1.0.10's step 4 already flags that the local Node must be ≥22.6, and the two new value-layer assertions ride the same loader. **Checkpoint: `node -v` before §1.0.10.** If the flag is unavailable, both assertions move to the Phase-1.6 gate as a pair of `jq` checks over `jobs.get` (every catalog key appears in exactly one rendered tab; every seeded body round-trips) rather than being skipped — they guard a counter that would otherwise lie and a phantom-change class that would otherwise reach a reviewer.
```

---

### P3-R13 — `v8_4_1_ADDENDUM_TEMPLATES.md` §2g + §4: the client-side gating contract and the unprinted-token gate

**(a) The client contract.** Anchor (line 299, unique opener): `**Error codes — CANONICAL (all three carry in the IMPLEMENT's canonical error table):**`

Insert the following NEW numbered items into §2g's **Mechanism** list, immediately BEFORE that line (i.e. after item 6, the mirrored-constants item):

```markdown
7. **The EDITOR's half of the contract (design pass v8.4.3).** The server checks above are authoritative; these are how the token never gets edited out in the first place, and they change NOTHING about storage — the body remains this markdown-subset text column carrying literal `{{field_key}}` tokens.
   - **Parse / render / serialize.** Split on `/(\{\{[a-z0-9_]+\}\})/`; render each token as an ATOMIC inline chip showing the field's label and its resolved value (`Late fee · $150.00`, formatted per the catalog `type`); serialize back by replacing each chip with exactly `{{` + `field_key` + `}}`. **The round-trip must be byte-exact for an untouched body** — a normalising serializer would make every open-and-close a staged change, inflate the change counter, and hand the reviewer edits nobody made. §1.0.10's V-VL2 asserts it against all 24 bodies here.
   - **No text operation inside the editor can remove a chip.** Not backspace, not delete, not select-all-and-type, not cut, not paste-over. A range operation containing a chip performs on the surrounding text and RE-INSERTS every chip at the collapse point — Sean's own acceptance test: *"when they hit delete it remains in the box and then new text is added on either side of the variable."* Exactly three exits: a two-press armed-chip removal (behind a confirm), deleting the whole section, and a reviewer's reject (which restores it).
   - **A chip is display-only.** Clicking it opens that field's editor — it never becomes an input in place, which is what keeps "two doors, ONE write path" true through the chip layer and why the stored body never contains a value.
   - **The "insert a value" menu** (the sticky bar's dropdown) draws from `ALLOWED_BODY_TOKENS`, grouped by `TAB_GROUPS`, each entry showing the field's label, current value and print state, with DORMANT entries first under *"Not printed anywhere"*. A generated-block or document-meta token (`contract_body`, `payment_schedule`, the signature/date tokens) is not a `field_key` and therefore cannot appear in the menu at all — §1's one-level-nesting rule enforced by vocabulary rather than by a filter.
8. **The unprinted-token gate — a NEW Slice-2 activation code (design pass v8.4.3).** §2g.3(c) stops a LIBRARY row's required token being edited OUT of its body. It cannot stop the whole SECTION being deleted, which is a legitimate, loud, reviewable act (*"a marketing contract can drop the web-design boilerplate"*) — and which leaves the field's value intact but printing NOWHERE. `activate-signing`'s existing `required_fields_missing` checks that required fields have VALUES, never that they still PRINT, so a contract could be frozen with a scope-of-work value and no scope-of-work clause. **`activate-signing` therefore gains `422 required_token_unprinted { fields: [field_key] }`**: every catalog field with `req: true` that is not in `FRAME_PRINTED_KEYS` must appear in at least one live `contract_sections.body`. The frame set is the 12 keys §2e prints in the static frame (which no party can delete because the frame is not a section row), so the gate covers exactly **13** fields — `project_scope`, `deliverables`, `work_start`, `legal_jurisdiction`, and the 9 terms. **During negotiation it is a WARNING, never a block**: a dormant `req: true` field is marked in the values modal and named in the delete confirm; the hard stop is at activation, which is the last moment it can be caught and the first moment it is unambiguously wrong.
```

**(b) The delete confirm's requirement, stated where the library lives.** Anchor (line 387, unique substring): `Job creation seeds one \`contract_sections\` row per entry (\`job_id\`, \`section_key\`, \`parent_key\`, \`position\`, \`title\`, \`body\`, \`is_edited: false\`, \`updated_by: null\`, \`pending_review_by: null\`).`

Replace that sentence with:

```markdown
Job creation seeds one `contract_sections` row per entry (`job_id`, `section_key`, `parent_key`, `position`, `title`, `body`, `is_edited: false`, `updated_by: null`) — *(the `pending_review_by` column is DROPPED by design pass v8.4.3; the whole change set is reviewed at once)*. **A library row that a party REMOVES can be restored from here**: the quick-add clause dropdown lists every library key not currently live and calls `add-section` with the optional `section_key` (design pass v8.4.3), so the clause comes back under its OWN key with its own `REQUIRED_TOKENS` protection — restoring it as a `custom_` row would silently strip that protection, which is why the parameter exists.
```

---

### P3-R14 — `v8_4_1_ADDENDUM_TESTING.md`: the value-layer coverage

This pass does not rewrite the testing addendum; it names exactly what to add, so the orchestrator's edit is mechanical. P1's R27 owns the negotiation-narrative rewrite; these are additive and do not overlap it.

**ADD to §A, beside step 8i** (the §2g negatives), as **step 8j — the value layer's server-side contract.** Three asserts, all on `dev.contract.august.style`, all inside an open change set:
- `upsert-payment` with `amount_cents: "50%"` → **400 `invalid_input`** (a shorthand must never reach the API; the resolution is a browser-side coercion by design).
- `update` with `total_cents: 3000000000` → **400 `invalid_input`**, NOT `500 internal` (the `int4` bound, `MONEY_MAX_CENTS`).
- `upsert-payment` with `amount_cents: 0` → **400 `invalid_input`** (the schema's `> 0` CHECK, refused before the request).

**ADD to §A as step 8k — the library restore** (the full sequence is written paste-ready in the IMPLEMENT as **V-E11**, P3-R9; §A carries it as a step rather than duplicating it): delete a library clause · FINALIZE · restore it by `section_key` · assert `restored_from_library: true` · assert a body stripping its required tokens is refused `422 required_token_missing`. **That last assert is the point of the step** — a restore that minted a `custom_` key would return 200 there.

**ADD to §C's browser lap** (after Phase 1.5 wires CD's UI), five checks:
1. **Chip atomicity**, per probe 31 — select-all-and-type, paste-over, cut-then-undo, in all three engines; every chip survives every one.
2. **The round-trip**, live — open a seeded section, click into it, click out **without typing**; assert **no** `update-section` fires and the change counter does not move.
3. **The allocator** — set a total, add ten rows, click **Split evenly**; assert the ten amounts sum EXACTLY to net owed and the residue landed on the last row; then change the total and assert **no amount moved** and the meter went unbalanced.
4. **The discount toggle** — enter `10` in `%` mode against a $5,000 total; assert the field reads `$500.00 · 10% of $5,000.00`; raise the total to $6,000 and assert the stored cents did not move and the label now reads `≈8.3%`.
5. **RESET** — edit in the modal, then edit three sections and one chip on the full-contract surface, then RESET; assert the three sections and the chip returned to their mount state, the modal's change is **intact**, and the change set's name/description are untouched.

**ADD to §D (the Slice-1 ship bar)**: *no literal `{{` survives into any rendered surface* is already Slice 2's; Slice 1's twin is **no raw `field_key` is ever visible in the UI** — every chip, every review row, every counter label reads a human label (the `itemLabel` / catalog-label rule, `GOALS.md` #3).

---

### P3-R15 — `v8_4_1_ADDENDUM_DESIGN.md` Surfaces 5 & 6 **[shared with P1 R26 — I edit only the Binds lines]**

**What I changed:** Surface 5's Binds line and Surface 6's Binds line. **What I left to P1:** the surfaces inventory (line 22), Surface 5's "What the user experiences" (line 63), Surface 6's "What it does" + heading + states list (lines 69/72's states clause), and Surface 7 (line 79).

**(a) Surface 5's Binds.** Anchor (line 65, unique substring): `The money rows are read-only projections — changing them is the payment editor's \`update\`, never this surface.`

Replace that sentence with:

```markdown
**THE PROJECTION RULE (design pass v8.4.3)**: a projection field is read-only *as a field* (`400 projection_field`), and the UI renders its SOURCE's input where the projection lives — so `subtotal`/`discount`/`total_due` show the payment editor's money inputs (the `money` target, `update`), `project_title` shows an editable **Project name** bound to `jobs.title` (the `title` target, `update` — either-party under parity), and `client_email` alone has NO in-contract editor because its source is the account address. Additionally binds: **`TAB_GROUPS`** (the values modal's eight section-mirrored tabs and the review modal's nine counters — `contract-fields.ts`, total and disjoint over the 29 keys), **`fieldPrintState`** (`frame`/`printed`/`dormant`, computed from the live bodies + `FRAME_PRINTED_KEYS`), and the post-it's diff over the change item's `before`/`after` (word-level, `{{token}}` indivisible).
```

**(b) Surface 6's Binds.** Anchor (line 72, unique substring): `The admin's values modal cross-links to this editor for schedule rows.`

Replace that sentence with:

```markdown
The values modal's **Payment** tab and this editor are the SAME component against the same actions — one is embedded in the change editor, one is its standalone home — and **both are READ-ONLY unless the viewer holds the editor lease and an open change set** (design pass v8.4.3: every write stages, so there is no surface that can write outside a change set). **The amount cell accepts a money amount, `N%` (of net owed) or `rest`, resolves it to integer cents in the browser at blur, and stages the number** — no expression is ever stored or sent, and the discount's percent-or-dollar toggle is an INPUT MODE over the same `discount_cents` column, with the field always showing both units (`$500.00 · 10% of $5,000.00`). **Nothing recomputes**: a total change moves the meter, never a row; the two allocator commands (**Split evenly**, **Balance the last row**) are the way rows move, each a batch of ordinary `upsert-payment` calls. No payment rows are seeded at job creation, so the opening two rows + ghost row are an unsaved client scaffold.
```

---

### P3-R16 — `packet/brief.md` Surfaces 5 & 6 **[shared with P1 R25 — different anchors]**

**What I changed:** three inserts into Surface 5 and one into Surface 6. **What I left to P1:** the KILL list's turn-taking bullet (line 56), the field-count line (line 59), Surface 5's editing-spine paragraphs, and Surface 7's parity sentence.

**(a) The values modal's tabs.** Anchor (line 196, unique opener): `**Two doors to the variables.** A VALUES MODAL presents every negotiable number up front (terms:`

Replace that whole paragraph (through `Two views, one write path.`) with:

```markdown
**Two doors to the variables.** A **VALUES MODAL** presents every negotiable value up front, in **eight tabs down the side**, and the tabs mirror the contract's own sections so a user recognises each group from the document: **Parties** (the counterparty's name, business, title, email, phone, five address fields and EIN — plus the contractor's legal name, and below it the contractor's fixed identity shown READ-ONLY exactly as it will print) · **Project** (project name, scope of work, deliverables) · **Timeline** (work start) · **Payment** (total cost, discount, the schedule rows) · **Payment terms** (net-payment days, late fee) · **Revisions** (day rate, hourly rate, hours threshold, session window, free-adjustment window) · **Ongoing terms** (exclusivity months, termination notice) · **Legal** (governing-law jurisdiction). Those eight cover all 29 catalog fields, each in exactly one tab. Admin: a job-creation wizard step, re-openable. Client: opens on first contract open, re-openable from a persistent "Terms & numbers" affordance. Confirm submits only CHANGED values, in a fixed order (fields → money → title → payment rows) so the review walk's order is predictable; zero changes = zero requests. Past the modal, the sections view has everything inline: prose editable per row, each `{{value}}` an atomic chip showing the resolved value — click it to edit, through the same write path. **Two views, one write path.**

**The amount cell, and why there is no formula language.** Each schedule row's amount accepts three things and resolves them the moment you leave the cell: a money amount (**a bare number is dollars** — `1,500`), a percentage (`50%`, always of **net owed**), or `rest` (whatever the other rows have not claimed). What lands in the field is a plain number you can see and edit; nothing keeps a formula. So **a total change never moves an amount** — it moves the balance meter, which then offers the two commands that do move amounts: **Split evenly** (across all rows, exact to the cent) and **Balance the last row**. That is the ten-milestone case in one click and the two-milestone case in two keystrokes. Every refusal is inline and specific (*Set the total cost first* · *The other rows already cover the full amount* · *Use a percentage between 0 and 100*), and a cell that will not resolve simply does not save.

**The discount toggle** switches how you TYPE, never how the value is kept: percent or dollars in, cents stored, and the field always shows both — `$500.00 · 10% of $5,000.00`. Change the total later and the discount does not move; the label just tells the truth (`≈8.3% of $6,000.00`). A discount larger than the total is **warned, never blocked** — it is a legal in-progress state and only signing-activation refuses it.
```

**(b) The gated variables and the post-it.** Anchor (line 223, unique opener): `**Section bodies are rich text (a markdown subset), not plain text**`

Replace that whole paragraph with:

```markdown
**Section bodies are rich text (a markdown subset), not plain text** — real contract prose with bold/lists, plus inline `{{placeholders}}`. **Each placeholder renders as an ATOMIC CHIP** showing the field's label and its current value (`Late fee · $150.00`), and **no text operation can destroy one**: select-all-and-delete, paste-over, cut — the surrounding text goes, the chips stay, and new text lands on either side of them. Removing a chip takes two deliberate presses against a highlighted target (or its own `×`) and asks first; on a clause whose own text depends on it, the answer is no, with the reason. A chip is display-only — clicking it opens that field's editor, never an input inside the prose. The sticky bar's **Insert value** menu puts any of the 29 values at the cursor, grouped by the same eight tabs, with any value that currently prints NOWHERE listed first under *"Not printed anywhere"* — because a value can survive a deleted clause and then appear in no part of the contract, and that menu is how you give it a home again. Deleting a section that holds the only copy of a value says so by name before it goes.

**The post-it.** At the corner of every text box, a small notepad icon: **hover reveals it** (with a one-line summary — *"3 additions, 1 removal"*), **tap opens and pins it**. It **lights automatically** when that box has an unsent change. Inside: the diff on top — removed text struck through, added text marked, Google-Docs style — and below it an optional **"Describe your changes"** box for anyone making extensive edits. **Press and hold the icon to preview the previous text in full**, released to return (a keyboard toggle does the same, and must exist). The identical post-it appears in the review walk, where the note is REQUIRED rather than optional.

**RESET**, in the sticky bar, undoes everything you changed **on this page** since it loaded — the sections and the inline values — and says how many before it does. Your earlier work in the values step stays. Pressing "I'm done making edits" while a package awaits your review is blocked with a message that routes you to it.
```

**(c) Surface 6.** Anchor (line 280, unique opener): `**What it does.** Where the admin authors the money:`

Replace that sentence's opening clause `Where the admin authors the money:` with:

```markdown
Where **either party** authors the money (negotiation parity — a client may cut the total and add the clause that justifies it, and both ride ONE reviewable package):
```

**And append to Surface 6's "What the user experiences" paragraph** (anchor, unique: `The job can be cancelled from here (terminal; it voids \`pending\`/\`requested\` rows, never touches \`paid\` rows, and sends no email).`):

```markdown
 **This editor and the values modal's Payment tab are the same component** — one standalone, one embedded in the change editor — and **both are read-only unless you hold the editor and have named a change session**; outside one, the schedule reads as a schedule with a MAKE CHANGES affordance. Amounts accept `1,500`, `50%` or `rest` and resolve to a plain number as you leave the cell; **Split evenly** and **Balance the last row** sit on the meter. A brand-new job has NO rows — it opens with the total, two suggested rows (a signing deposit at 50%, the rest on delivery) and a third **ghost row** whose placeholder text shows how a row works; typing in the ghost row makes it real and a fresh ghost appears beneath. A row saves only once it has an amount.
```

---

### P3-R17 — `packet/contract-fields.catalog.md`: the tab groups, the projection rule, and the stale flag

**(a) The stale convention line.** Anchor (line 9, unique substring): `the same convention \`updated_by\` and \`pending_review_by\` use.`

Replace with:

```markdown
the same convention `updated_by` uses. *(The `pending_review_by` column is retired by design pass v8.4.3 — a change is reviewed as part of its change SET, not as a per-row flag.)*
```

**(b) A NEW section, immediately before § "Sean's calls".** Anchor (line 105, unique, the whole heading): `## Sean's calls (2026-07-22) — what changed from the pass first-cut`

Insert before it:

```markdown
## Tab groups — how the values modal presents these 29 fields (design pass v8.4.3)

The negotiation surface's **values modal** presents every field below in **eight tabs down the side**, and the grouping mirrors the contract's own sections (Sean: *"Other groups would mirror the way the contract is sectioned"*). It is a **fixed** list, exported as `TAB_GROUPS` from `contract-fields.ts` alongside this catalog, and that is safe by construction: the legal body-token vocabulary is DERIVED from this catalog, so no negotiation can ever introduce a variable the modal does not already know. Every key appears in **exactly one** group, asserted at build time.

| tab | mirrors (library section) | field_keys |
|---|---|---|
| **Parties** | — (the preamble + signature blocks) | `client_name` · `client_business` · `client_title` · `client_email` · `client_phone` · `client_address_line1` · `client_address_city` · `client_address_state` · `client_address_postal` · `client_address_country` · `client_ein` · `contractor_legal_name` |
| **Project** | `scope` | `project_title` · `project_scope` · `deliverables` |
| **Timeline** | `term` | `work_start` |
| **Payment** | `payment` | `subtotal` · `discount` · `total_due` |
| **Payment terms** | `payment_system` | `net_payment_days` · `late_fee` |
| **Revisions** | `revisions` | `revision_day_rate` · `revision_hourly_rate` · `revision_hours_threshold` · `revision_window_hours` · `adjustment_window_days` |
| **Ongoing terms** | `exclusivity` | `exclusivity_months` · `termination_notice_days` |
| **Legal** | `governing_law` | `legal_jurisdiction` |

**12 + 3 + 1 + 3 + 2 + 5 + 2 + 1 = 29.**

**THE PROJECTION RULE — how the five `read-only` rows are actually edited.** A projection field is read-only **as a field** (`update-fields` answers `400 projection_field` to anyone), but four of the five have a SOURCE that IS negotiable, and the UI renders that source's input in the place where the projection lives:

| projection | its source | edited by |
|---|---|---|
| `subtotal` | `jobs.total_cents` | `update` (the `money` target) — **either party** |
| `discount` | `jobs.discount_cents` | `update` (the `money` target) — **either party** |
| `total_due` | computed `total − discount` | nothing — it is arithmetic |
| `project_title` | `jobs.title` | `update` (the `title` target) — **either party** |
| `client_email` | `clients.email` | **nothing in the contract** — the account address, changed at the account level |

So the Payment tab shows editable Total cost and Discount, the Project tab shows an editable **Project name**, and the contract body's `{{subtotal}}` / `{{total_due}}` / `{{project_title}}` chips stay display-only and link to the tab that owns the source. `client_email` is the one projection with no editor anywhere in the contract, and its field says so.

**Print state — a field can exist and print NOWHERE.** Section bodies are freely editable and sections are deletable, so a field's `{{token}}` can end up in no live body. `fieldPrintState(field_key)` computes `frame` (printed by the static template frame, which no party can delete — 12 keys: `project_title`, the ten `client_*` identity keys, `contractor_legal_name`), `printed`, or `dormant`. A `req: true` field that goes dormant is **warned** in the modal and **refused at signing-activation** (`422 required_token_unprinted`); a `req: false` one is marked quietly. `client_ein` is dormant by design — no library body uses it, and whether the contract FRAME prints it is a deliberately-unmade Slice-2 template decision.

**The contractor's identity beyond `contractor_legal_name` is TEMPLATE-STATIC** (`ADDENDUM_TEMPLATES` §2e) and is therefore not in this catalog. The Parties tab renders it read-only, exactly as it will print, so the tab answers "and any other information from the freelancer" without inventing per-job rows for a firm's fixed address.
```

---

### P3-R18 — `packet/data-flow.md` **[shared with P1 R24 and P2 — different anchors]**

**What I changed:** two inserts, at anchors no peer touches. **What I left to P1:** the entities block (lines 24–25), the events vocabulary (27), the `jobs.get` sample (64) and the `pending_review_by` deletions from it, the actions subsection (90), the write-action bullets (95–98, 110–117), `review-change`'s deletion (118–125), the server rules (132) and the computed viewer-state bullet (13). **What I left to P2:** every digest sentence.

**(a) § Computed, never stored.** Anchor (line 14, unique opener): `- **\`agreement\`** \`{ last_content_change_at, admin_agreed_at, client_agreed_at, agreed }\``

Insert the following two bullets immediately AFTER that bullet:

```markdown
- **the STAGED schedule** — while an editing session is open, the balance meter reads `stagedSchedule(envelope, items)`: truth (`job` + `payments[]`) overlaid with the open change set's `money` and `payment` items. Computed on every paint, never stored — the same rule the truth meter obeys. It is also the context every `%` / `rest` amount resolves against, because an author is distributing the numbers on screen, not the numbers on file.
- **field print state** — `fieldPrintState(field_key)` → `frame` (printed by the static contract template, which no party can delete) · `printed` (some LIVE section body carries `{{field_key}}`) · `dormant` (neither — the field exists, holds its value and still edits, but appears nowhere in the contract). Computed from the live `contract_sections` bodies plus the 12-key frame set. A `req: true` dormant field is warned in the values modal and refused at signing-activation; a `req: false` one is marked quietly. There is no column and no endpoint for this — it is a read over the bodies you already have.
```

**(b) The actions preamble — the money-on-the-wire pin.** Anchor (line 79, unique, the whole line): `Every action is \`POST /api/<file>?_action=<name>\` and (except the reads \`get\` / \`list\`) returns the affected object plus any recomputed \`money\` / \`schedule_summary\`. Money is integer cents throughout.`

Replace that line with:

```markdown
Every action is `POST /api/<file>?_action=<name>` and (except the reads `get` / `list`) returns the affected object plus any recomputed `money` / `schedule_summary`. Money is integer cents throughout.

**Money on the wire is ALWAYS a resolved integer, never an expression.** `amount_cents`, `total_cents` and `discount_cents` take integers only — `"50%"` is `400 invalid_input`. The amount cell's shorthands (a bare number = dollars · `N%` of **net owed** · `rest`) and the discount's percent-or-dollar toggle are **browser-side input coercions**: they resolve the moment you leave the field and what is sent is the number. Nothing stores a formula, so **nothing recomputes** — changing the total moves `schedule_summary.delta_cents` and `balanced`, never an amount row, and an unbalanced schedule is a valid saved state until signing-activation. Both ends are additionally bounded at `2147483647` cents (the `int4` ceiling), so a typo returns `400 invalid_input` rather than a server error. `data.js` realizes all of it as `resolveAmountInput` / `resolveDiscountInput` / `splitEvenly` / `balanceLastRow` / `stagedSchedule`.
```

---

### P3-R19 — `packet/data.js` **[shared with P1 R30 and P2 — items 10–15 are mine]**

**What I left to P1:** items 1–9 of R30 (dropping `pending_review_by`, `reviewStateFor`, the `changeSets`/`changeItems` collections, the four new envelope blocks, the ten spine methods, making the staging actions stage, deleting `api.reviewChange`, `title` on `updateMoney`, the `ApiError` sweep, the lease clock). **What I left to P2:** anything digest-shaped. My additions assume P1's items are already in.

10. **Paste the value layer in, verbatim from P3-R11.** Both modules' complete function bodies go into `data.js` as one `// ---- the value layer (design pass v8.4.3) ----` region, exported: `MONEY_MAX_CENTS` · `formatCents` · `AMOUNT_HELP` · `resolveAmountInput` · `resolveDiscountInput` · `discountLabel` · `splitEvenly` · `balanceLastRow` · `stagedSchedule` · `otherRowsCents` · `meterLine` · `TOKEN_RE` · `parseBody` · `serializeBody` · `tokensIn` · `chipText` · `printedTokens` · `fieldPrintState` · `lastOccurrenceTokens` · `DIFF_TOKEN_CAP` · `diffBody` · `diffSummary` · `changeCounts` · `walkOrder` · `paymentRuns`. **The ONLY edit to the pasted code is deleting `contract-tokens.js`'s `import { formatCents } from './contract-values.js';` line** — one file now, so the import is local. They ship here first precisely so CD builds against the real arithmetic instead of reimplementing it; §1.5.6 extracts them back into the two modules at the swap, and the audit's SEAM rule ports them unchanged.
11. **Mirror the three catalog constants** that the tabs and the print state read: `TAB_GROUPS` · `FRAME_PRINTED_KEYS` · `tabForField` · `tabForItem`, byte-identical to `contract-fields.ts`'s (P3-R3) minus the TypeScript types. They sit beside `CATALOG` in the same file, for the same reason `CATALOG` does.
12. **Give the mock a DORMANT field, deliberately.** CD cannot design a state it cannot reach. The mock's `contract_sections` rows carry `{{project_scope}}` and `{{total_due}}` but no body carries `{{late_fee}}` — so `fieldPrintState('late_fee', …)` returns `dormant` out of the box, the Payment-terms tab shows its warning, and the Insert-value menu's *"Not printed anywhere"* group is non-empty on first load. Add a one-line comment saying it is deliberate, so nobody "fixes" it.
13. **Give the mock a multi-token body**, so the chip layout, the atomic-delete behaviour and the diff are all designable. Replace the mock `payment` section's body with the library's own shape: `'The Company is to compensate the Freelancer the flat rate of {{subtotal}}. The Freelancer has granted the Company a discount of {{discount}}, leaving the full balance due as {{total_due}}, payable according to the Payment Schedule set out in this Agreement (the "PAYMENTS").'` — three chips in one paragraph, which is the real density.
14. **`api.upsertPayment` and `api.updateMoney` enforce the value contract**, so the sandbox refuses exactly what production refuses: a non-integer or `≤ 0` `amount_cents` → `throw new ApiError(400, 'invalid_input', {…})`; any of the three money values above `MONEY_MAX_CENTS` → the same. **A string like `'50%'` must throw here too** — that is the mock teaching the rule (resolve in the input, send the number), and a mock that quietly accepted it would ship a UI that sends expressions.
15. **Add `api.__scaffoldRows()`** — returns the two suggested rows + the ghost row for a job with zero payments (V7), so CD can render the first-run Payment tab without inventing fixture data. It returns UNSAVED shapes and mutates nothing; the comment says so, because the seeded-vs-scaffold distinction is exactly the thing a mock usually blurs.

---

### P3-R20 — `packet/CHANGES.md`: this pass's clause of the combined entry

The v8.4.3 fold changes the packet for three reasons at once (P1's spine, P2's notifications, this pass's value layer), so the orchestrator writes **ONE** entry, not three. This is the clause it must contain for this pass; P1's and P2's clauses merge beside it under the same version heading.

```markdown
**The value layer (design pass v8.4.3).**
- **Amounts and money never carry an expression.** The schedule row's amount cell accepts `1,500`, `50%` (of net owed) or `rest` and resolves it to a plain number as you leave the cell; the discount's percent-or-dollar toggle is an input mode over the same cents column and the field shows both units at once. **Nothing recomputes** — a total change moves the balance meter, never an amount. Two commands move amounts: **Split evenly** and **Balance the last row**. `data.js` ships the real arithmetic (`resolveAmountInput`, `splitEvenly`, `balanceLastRow`, `stagedSchedule`, `discountLabel`, `meterLine`) — use it; do not reimplement it, or the sandbox and production will disagree about money.
- **The values modal now has EIGHT named tabs** that mirror the contract's sections and cover all 29 fields, exported as `TAB_GROUPS`. Sean's "Freelancer" tab is built as **Parties** and holds both sides — the counterparty's twelve editable fields plus the contractor's fixed identity, shown read-only exactly as it prints.
- **`{{placeholders}}` are ATOMIC CHIPS.** They show the field's label and value, they survive select-all-delete and paste-over, and removing one takes two deliberate presses plus a confirm. `data.js` ships `parseBody` / `serializeBody` (**byte-exact round-trip — do not normalise whitespace**), `chipText`, `fieldPrintState` and `lastOccurrenceTokens`.
- **A value can print NOWHERE** (its clause was deleted) — that is the new `dormant` state, it is in the mock on `late_fee` deliberately, and the sticky bar's **Insert value** menu lists dormant values first so it doubles as the repair tool.
- **The post-it** is specified: hover reveals the icon, tap pins the panel, it auto-lights on change, it holds the diff (`diffBody` — word-level, chips indivisible) over an optional "Describe your changes" box, and press-and-hold previews the prior text (a keyboard toggle must do the same).
- **The change counter** is one per changed thing — one per field however many edits, one per section including a cascade, one per payment row, one for the total+discount pair — distributed across nine counters (the eight tabs plus Contract text) that always sum to the total. `changeCounts` and `walkOrder` are in the mock.
- **RESET** is scoped to the full-contract page and undoes only what you changed there; the values step's work stays.
```

---

### P3-R21 — `assets/docs/CONTRACT_PAYMENTS.md`: Core Innovation + the F&E subsection

**(a) Core Innovation, the two-doors bullet.** Anchor (line 96, unique opener): `+ Two doors to the variables: a **values modal** presents every negotiable number up front`

Replace that whole bullet with:

```markdown
  + Two doors to the variables: a **values modal** presents every negotiable value up front in **eight tabs that mirror the contract's own sections** (Parties · Project · Timeline · Payment · Payment terms · Revisions · Ongoing terms · Legal — all 29 catalog fields, each in exactly one tab), and the sections view carries the same values inline as **atomic chips** that show the resolved value and cannot be destroyed by any bulk text operation — two views over ONE write path, so they can never disagree. Money is never a formula: an amount cell accepts `1,500`, `50%` or `rest` and resolves it to integer cents **as you type**, so a total change moves the balance meter and never silently rewrites an amount that prints in a signed contract
```

**(b) The Functionality & Experience Specification's new subsection.** Anchor (line 226, unique, the whole heading): `## Data Model`

Insert the following immediately BEFORE that heading — which places it after the negotiation-parity block, after the Profile block, and after whatever subsection P1's R28(g) appends, in any apply order:

```markdown
### The value and document layer — how a number and a clause behave (Sean, 2026-07-29, `archive/v8_4/uxui_CONTRACT_EDITING.md`)

Two of Sean's notes on the editing walk are open invitations rather than specs, and both are recorded here verbatim because the design that answers them is only legible against them.

> "I'm open to this mechanism — but hopefully it is clear to you that we need to somehow help them be able to calculate values of any kind because they could have 10 milestone payments or 2. I gave 50% and remaining as basic examples but there must be a better way." *(on the `=50%` / `remaining` row defaults)*

**So `=50%` and `remaining` are EXAMPLES, not the specification** — and the answer is that **no amount expression is ever stored**. The amount cell accepts a money amount (a bare number is dollars), `N%` of net owed, or `rest`, and resolves it in the browser the moment you leave the cell; integer cents is what is kept, reviewed, and printed. Two commands do the distributing — **Split evenly** across all rows (exact to the cent by construction) and **Balance the last row** — so ten milestones is one click and two is two keystrokes. The consequence that matters legally: **nothing recomputes**. Changing the total moves the balance meter and never an amount, because there is no stored formula that could move one. A schedule that no longer adds up is a valid, visible, saved state until `activate-signing` refuses it — never a silent correction to a document someone is about to sign. The discount's percent-or-dollar toggle works the same way: an input mode over one cents column, with the field always showing both units so a derived percentage can never go stale.

> "The {{section placeholders}} containing {{value placeholders}} were there from the very beginning! However, when putting it into practice, obviously we couldn't let users accidentally delete the important terms so we had to make them more robust somehow and this was my proposed solution though I'm open to other methods to achieve the same necessary UX."

**The requirement is "nobody can accidentally destroy a key contract term", and the mechanism is his proposal, kept.** A `{{placeholder}}` renders as an **atomic chip** — no text operation inside a section body can remove one, select-all-and-delete included; Sean's own acceptance test is *"when they hit delete it remains in the box and then new text is added on either side of the variable."* One part of his proposal is replaced: a section holding a "gated variable" is **not blocked from deletion unless the value is re-homed** — that would forbid the legitimate act this whole design exists to allow (*"a marketing contract can drop the web-design boilerplate"*), and a deletion is already staged, named, reviewable and rejectable. Instead the confirm **names every value whose last remaining home is in the clause being deleted**, and `activate-signing` gains a hard gate — a required term that prints nowhere cannot reach a signature. That closes a hole nobody had named: the existing check confirms a required field has a VALUE, never that it still PRINTS.

The reframing underneath both answers, and it is why the protections sit where they do: **a `{{token}}` is a reference to a catalog row, and catalog rows are never deleted.** Removing a token from a body never destroys a value — it can only leave that value with no sentence to give it legal effect. So the system guards the sentence, not the number: chips inside an edit, a naming confirm at a delete, a visible **dormant** state for any value that currently prints nowhere, an insert-value menu that lists those first so they can be re-homed, and one absolute refusal at the moment of freezing.
```

---

## §4 Explicitly out of scope — deliberately not designed here, with reasons

**Peer-owned (named seams, not omissions).** These are in scope for this fold, in someone else's block.

- **The contract-editing spine — P1.** The editor lease, the change set, `change_items`, the op-transition table, the staleness rebase, FINALIZE/DISCARD, the review walk's verbs and its required notes, the agree predicate, the migration. **What this pass hands P1 back, exactly**: every value edit arrives through the seven existing staging front doors with a resolved integer where a number belongs, so `stage_change_tx` needs no value-shaped special case; `change_items.after` for `money` and `payment` carries integer cents only (P1's N13 seam, honoured); `validateSectionBody`'s three §2g checks still run at STAGE time and this pass adds a fourth *client-side* refusal (the required-token chip removal) that fails earlier and never replaces the server's. **The one API amendment this pass makes to a P1-owned action is `add-section`'s optional `section_key`** (P3-R7), and it is additive — every existing call shape behaves identically.
- **The notification and email layer — P2.** What fires on `changes_submitted` / `change_set_reviewed` / `remind`, what `composeDigest` becomes, and `DIGEST_EVENTS`'s composition. **What this pass hands P2**: the human rendering of any value is `itemLabel` + `formatCents` + the catalog label — never a raw `field_key`, never a cent count (`GOALS.md` #3); the package's `item_count` is the change counter and is safe to quote in a subject line; and a money or schedule change reads as `label: old → new` with both sides already in the item, so no email needs to join anything to describe one.

**Genuinely out of scope, each with its reason and its reopen trigger.**

- **A stored expression / spreadsheet model** (a formula column, cross-row references, recalculation). This is V1's replaced mechanism and the reason is the whole of V1: a stored formula makes an unauthored change to a legal instrument possible, and the value it adds over a resolve-at-entry input is one keystroke. **Reopen trigger:** a real user pattern of "I want this row to STAY 50% of whatever the total becomes" — at which point the honest design is not a formula but a **re-run the allocator** prompt when the total changes, which is one banner, not a dependency graph.
- **Payment-row drag-reorder.** `payment_requests.position` is server-assigned creation order, `unique(job_id, position)` is inline and not deferrable, and first-payment firing order depends on it. The guide already names a row drag-reorder as a REJECT-shaped reverse gap. Fire order is `(kind='deposit') DESC, position ASC` and the deposit is what people actually want first. **Reopen trigger:** it costs a constraint-recreating migration, so it is a Slice-2 schema question, not a Slice-1 UI one.
- **Rich text beyond the settled markdown subset** — tables, images, nested list levels, arbitrary inline styling in section bodies. Settled at `ADDENDUM_TEMPLATES` §6 item 10 ("do not re-open"): structure lives in ROWS, bodies stay short formatted prose with protected tokens, and the Slice-2 builder composes headings and `(i)`/`(ii)` list lines in TS. A body that could hold a table would need a Docs-side translation for a shape the tree already expresses better.
- **Character-level diff.** The post-it diffs at word granularity because that is what Google Docs and Word show and what a contract reader parses; a character diff of a re-typed sentence renders as confetti. **Reopen trigger:** none foreseen — if a case appears, the fix is a secondary "show exact changes" toggle over the same runs, not a different default.
- **Conditional or generated clause logic** (`{{#if discount}}`, computed sentences, clause variants). The one-level-nesting rule forbids it by vocabulary, and the two places the contract genuinely needs conditionality are already solved without it: the elision in `{{client_identity_line}}` / `{{client_address}}` is composed in TS, and the discount trailer is a builder-emitted line. A clause the parties want only sometimes is a clause they add or delete — which the section tree already does, reviewably.
- **Clearing an authoring note to empty.** P1's `note = coalesce(excluded.note, change_items.note)` keeps the previous value when none is sent, and `cleanNote('')` is a `400`. Overwriting works; blanking does not. Fixing it means threading a sentinel through a peer's function signature to serve a case that costs the author one word, so it is **named rather than fixed** (V18). **Reopen trigger:** Sean asking for it — it is one `case when` in `stage_change_tx` plus one branch in `cleanNote`.
- **An "in-place" chip editor inside the prose.** A chip opens its field's editor; it never becomes an input inside the body. Editing a value in two structurally different places is how "two doors, ONE write path" quietly becomes two write paths, and the popover reaches the same field in one click anyway.
- **Multi-currency, tax/VAT lines, and rounding modes.** Money is integer USD cents everywhere by locked decision, Stripe sees one amount at checkout, and no template carries a tax line. A tax line is a schedule row with a milestone today. **Reopen trigger:** a client outside the US whose invoice legally requires a VAT line — a Slice-3 payments question, since it touches Stripe and the invoice template together.
- **Undo/redo beyond RESET.** RESET reverts the page's changes to their mount state; DISCARD drops the whole unsent set. A keystroke-level undo stack over a staged store would need history nobody stores, and the browser's own undo already covers typing inside one box. **Reopen trigger:** none — the two coarse undos map to how the surface is actually used (a session, a page).
- **A "suggested range" affordance on a rejection.** Sean floats it once — *"you might offer a suggested range they might try instead"* — and it is already served: the reviewer's `propose` writes an actual counter-value, and their required note carries the range in words. A structured range would be a fourth verdict shape with no data model and no place in the contract.
- **Live collaborative chip editing.** Refused for the same reason P1 refuses live co-editing: the editor is a mutex, and a contract is a position you take, not a document you co-type.

---

## §5 Needs-verify probes — flag-don't-assert, each with a named live checkpoint

Each entry is something this pass RELIES on but has not proven. **None is an unmade decision** — the decision is above; what is unproven is a runtime or rendering behaviour only the live thing can settle. Each carries its checkpoint and, where it could fail, the sanctioned fallback.

1. **Chip atomicity under bulk text operations, in all three engines.** The whole gated-variable layer rests on it. A `contenteditable="false"` span is deleted as one unit everywhere, but **select-all-then-type**, **cut**, **paste-over-a-range** and the `deleteByCut` / `insertReplacementText` / `historyUndo` `inputType`s are handled differently by Chromium, WebKit and Gecko, and one uncovered `inputType` is a silently destroyed contract term. **Checkpoint: §C's browser lap** (P3-R14's check 1) in all three engines. **Fallback:** re-derive the body from the pre-operation node list and re-apply the text delta — heavier, engine-independent; and the server's `422 required_token_missing` still catches every library row regardless.
2. **The byte-exact round-trip against CD's ACTUAL editor.** V-VL2 proves the parser/serializer pair in isolation; it does not prove that whatever contenteditable host CD builds hands back `\n` rather than `<div>`/`<br>`, or that it does not trim trailing whitespace. A serializer that normalises would make every open-and-close a phantom staged change. **Checkpoint: §1.5.1's trap hunt (the section-editor row) plus §C's check 2** — open a seeded section, click in, click out without typing, assert **zero** requests and an unmoved counter. **Fallback:** normalise BOTH sides through the same function before comparing, and treat the normalised form as the stored form — decided only if the live editor forces it, because it changes what "byte-exact" means.
3. **Press-and-hold on touch.** The post-it's hold-to-preview collides with the platform long-press: iOS Safari raises the callout/selection UI, Android Chrome the context menu, and either can swallow `pointerup` and strand the preview open. **Checkpoint: §C on a real phone** — hold, release, drag-off, and background-the-tab all restore. **Fallback:** `touch-action: none` + `user-select: none` + `contextmenu` prevention scoped to the icon; failing that the touch affordance becomes a tap-toggle, which the keyboard path already is.
4. **`formatCents`'s `toLocaleString('en-US')` in the BROWSER copy.** `api/_lib/money.ts` runs on Vercel's Node with a known ICU build; the mirror runs in whatever browser and locale the client has. An explicitly-passed locale should be immune to the host locale, and a small-ICU build still supports `en-US` — but the money string is printed beside a signed contract, so the claim is worth seeing rather than recalling. **Checkpoint: §C, with the browser forced to a non-Latin-grouping locale (`de-DE`, `hi-IN`)** — assert `formatCents(500000)` is exactly `$5,000.00`. **Fallback:** hand-group with a regex (`/\B(?=(\d{3})+(?!\d))/g`), which removes the dependency entirely — three lines, in both copies, same commit.
5. **`--experimental-strip-types` for V-VL1 / V-VL2.** §1.0.10 already flags the ≥22.6 requirement for its own step 4, and the two new assertions ride the same loader. **Checkpoint: `node -v` before §1.0.10.** **Fallback:** both move to the Phase-1.6 gate as `jq` checks over a live `jobs.get` (every catalog key renders in exactly one tab; every seeded body round-trips) — moved, never skipped: one guards a counter that would otherwise lie, the other a phantom-change class that would otherwise reach a reviewer.
6. **The `dormant` computation's cost on the largest realistic contract.** `fieldPrintState` re-scans every live body per field on every paint; at 29 fields × ~40 sections that is ~1,160 regex passes over a few hundred characters each. It should be invisible, and `printedTokens` is memoisable per section-array identity in one line — but "should be" is not "is", on the surface Sean uses daily. **Checkpoint: §C, on a job grown to 40 sections** — assert no perceptible input lag while typing in a body. **Fallback:** compute `printedTokens` once per render pass and pass the Set down, which the signature already allows.

**One thing that looked like a probe and is NOT, so nobody re-opens it:** `stagedSchedule`'s overlay of a staged payment ADD. P1's `stage_change_tx` sets `before` to NULL for `op='add'` and computes `after` as `coalesce(truth_snapshot(...),'{}') || p_after` — and `truth_snapshot` returns NULL for a `pay_` id that does not exist yet, so a staged add's `after` is **exactly the payload the action sent**: `amount_cents`, `kind`, `milestone`, `trigger_type`, `due_date`, with no `position` and no `status`. That was read from P1's SQL, not assumed, and `stagedSchedule` defaults both accordingly (`status: 'pending'`, `position: null`, appended after the truth rows in `seq` order).

---

**Exit check** — every item in the charge has a designed answer, with no TBD and no either/or.

(1) **The amount-expression system** — the exact grammar and whether there is one at all (**V2**: there is an INPUT grammar and no STORED one), how it is stored against an integer-cents schema (**V1**: it is not — resolution happens at entry), when it resolves (**V1/V2**: on blur/Enter, against the staged schedule on screen), what happens to sibling rows when the total or discount changes (**V4**: nothing, ever, structurally), and whether a recompute appears in the diff as its own reviewable change (**V8**: there are no recomputes; a REDISTRIBUTION is N reviewable items on one screen with a run-level answer). Scales to two milestones or ten by **V3**'s two commands. Silent recompute is not policed but impossible. → **V1–V5, V8** · **P3-R10, P3-R11, P3-R19**. (2) **The percent-or-dollar discount toggle** against `jobs.discount_cents` → **V6**, with all three edges decided and the `int4` bound found. (3) **The signing invariant** `sum(positive rows) = total − discount` respected — `splitEvenly` and `balanceLastRow` produce it exactly, the meter reports it continuously, and `activate-signing` remains its one enforcement. (4) **Gated `{{variables}}`** — the requirement named and Sean's mechanism KEPT (**V10**), the storage contract stated (**V9**: unchanged — literal tokens in a text column), what the editor renders (**V9**), and how a re-home appears in the diff (**V12** + the closing-screen unprinted banner in §2.6). One sub-mechanism replaced with its requirement argued (**V11**). (5) **The variable modal's tab groups** — every tab field mapped onto the 29-key catalog, **all 29 in exactly one tab**, arithmetic shown and asserted at build time (**V13**, **P3-R6**); the fields Sean named with no catalog row named explicitly and resolved without inventing rows (**V14**); the Payment tab's non-`field_key` inputs named for what they are (**V15**); his row-1 / row-2 / ghost-row defaults built as an unsaved scaffold, with the reason (**V7**). (6) **The quick-add clause dropdown** — which rows, what insert does, and the one API amendment it forces (**V16**, **P3-R7/R8/R9**). (7) **RESET's exact scope**, reconciled against P1's staged store, including the coalescing collision and the lossless-boundary argument (**V17**). (8) **The post-it diff contract** — added/removed rendering with a written algorithm, the auto-light rule and what it must NOT read, the optional describe-your-changes box and its binding, and click-and-hold with its keyboard equivalent (**V18**, **P3-R11**). (9) **The change counter's counting rule**, quoted and extended to the kinds Sean did not enumerate, plus the tab distribution and its reconciliation with P1's `seq` walk (**V19**).

**Four of Sean's proposed mechanisms were replaced, each naming the requirement it serves**: (1) `=50%` / `remaining` as stored row defaults → a resolve-at-entry input plus a two-command allocator (**V1**); (2) delete-blocked-unless-re-homed → warn-and-name at delete plus a hard `422 required_token_unprinted` at activation (**V11**); (3) the "Freelancer" tab → a **Parties** tab holding both sides, with the contractor's template-static identity shown read-only (**V14**); (4) a note required per row on a multi-row redistribution → one decision, one reason, recorded against every row it applies to (**V8**). Everything else in `uxui_CONTRACT_EDITING.md`'s value and document layer is **KEPT** — the atomic chunks and their select-all survival, the two-press arm, the insert-variable dropdown, the removal confirm, the `+`/`−` row controls, the ghost row, the post-it's hover-then-tap and auto-light and diff and optional note and press-and-hold, RESET, the quick-add clause list, and the change counter's own counting rule — and at every one the reason it is kept is stated at the point of use. **No alternative is left open anywhere in this document, and nothing is deferred without a named reason in §4.**
