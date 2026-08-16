# Surface briefs — what to prototype with Claude Design, in what order

**⚠️ THIS IS NOT A WRITING ASSIGNMENT.** Every surface below is a **CD session brief**, never prose Sean owes. Read § The instrument rule before using it.

**Run 2026-07-29, read-only, against the whole corpus** (`CONTRACT_PAYMENTS.md`, `GOALS.md`, `README.md`, all of `archive/v8_4/`, `archive/v8_3/`, `archive/v8_0/PROJECT_UPDATE.md`, the onboarding research memo, legacy `v6_1/PAYMENTS_PLATFORM.md`). **Reframed 2026-07-30** from a walk-sweep into CD briefs, per Sean's settlement below.

## The instrument rule (settled 2026-07-30 — read this before ranking anything)

**Writing and prototyping produce the same result by different methods.** Sean, verbatim: *"the logic comes out of prototyping too, yes! and when it doesn't I occasionally have to write a bit to CD but it is much less prose when that happens. the writing and the prototyping have the same result just with different methods."* And: *"I either write exactly what to design, or by working with CD we edit prototypes getting to that same exact point. They are interchangeable."*

**Why both work.** The instrument's job is to surface the **state**; a peer derives the **rule** from it. Sean never wrote "15-minute lease, heartbeat every 4 minutes" — he wrote a locked editor and a resume prompt, and P1 derived the lease from those states. Prose surfaces states by narrating them; a prototype surfaces them by rendering them. Either substrate is enough for a design pass to work from.

**So the instrument is chosen on COST, not on shape.** Prototyping is far cheaper for Sean and is the DEFAULT. *"Writing that took hours and it is not a skill I can summon."* An earlier rule here — logic gets written, layout gets rendered — is **RETIRED**: it was wrong, and applying it would have cost Sean nine more multi-hour walks. Where a prototype leaves something genuinely undetermined, the fix is a **short note to CD inside the session**, not a document.

**The one real failure mode, and where it is handled.** A prototype renders the happy path unless asked otherwise — nobody clicks "force-quit mid-edit" in a mockup. `uxui_CONTRACT_EDITING.md` was productive precisely because its *Easy Return Memory* and *Attempting Second Change Submission* sections walked the UNhappy paths, and those two sections generated the lease and the anti-queue rule. **The remedy is NOT prose from Sean.** Each brief below carries a `→ States the render must include` line, and those lines belong in the CD packet as required states per surface, so CD builds them by default and nobody has to remember to ask.

**The five tests** — used here only to RANK how underdetermined a surface is, never as a writing bar: (1) name the screens in order · (2) interruption — they stop in the middle · (3) second actor — what is the other party seeing · (4) again — what does the second time look like · (5) two-readings — can this be read as a **permission** AND as a **mechanism**? Watch for **parity claims** ("both parties can X", "A mirrors B"): they state an outcome and are structurally incapable of stating a mechanism. Every known failure in this project's history was a parity claim.

**⚠️ AGENTS PRODUCE THE QUESTIONS, NEVER THE ANSWERS.** The questions under each surface are prompts for a CD session — things the prototype must end up answering. An agent that drafts the answers has destroyed the value.

## Session order

1. **The shell** — surfaces 1 + 6 + 4 prototyped together (they are one question; #6 dissolves if the Profile is home, #4 overlaps #1). Highest value: the navigation everything hangs off, pure layout, and its data envelope is being pinned right now.
2. **Money** — surface 2. The only surface where two different screens exist and were never reconciled; needs a decision, which a prototype session is good at producing.
3. **Signing** — surface 3. *"The moment of the product."*
4. Lower: checkout (Slice 3, defer) · the prefab library (Slice 2, cheapest, but carries a real collision — see #8) · cancellation (small).
5. **Notification emails (#9) — do NOT prototype.** P2 drafts them; Sean reacts to drafts. Cheapest instrument of the three.

## Required render states — the block that goes INTO the CD packet

A prototype renders the happy path unless asked otherwise. These are the states each surface's render must include, so CD builds them by default and Sean never has to remember to ask. **This list is the remedy for the one real failure mode named above — it is not a request for prose.**

- **1 · The Profile** — a row where **the other party holds the editor** · a client who never finished account setup · a cancelled job · a job completed a year ago · "their turn on three jobs, yours on one" · zero jobs at all.
- **2 · Money** — rows whose sum **exceeds** TOTAL COST · three staged changes mid-edit, not finalized · a `%` discount toggled to `$` with a value already in the box · a ghost row being filled · the client's view of the same screen.
- **3 · Signing** — a **wrong legal name caught at verify** · the client's re-sign after that · what the admin's screen says *while* the client is mid-signature · the client returning to an already-signed contract.
- **4 · Client portal** — first landing, before the values modal opens · **locked out because the admin holds the editor** (and what is still pressable) · two active jobs at once · a job cancelled a month ago.
- **5 · Checkout** — abandoned at the card fields, returned to tomorrow from the same link · a **declined** card · payment 2 of 5 (not payment 1) · a client who owes nothing right now.
- **6 · Console home** — twelve jobs, three needing you · a row where the client holds the editor · done-and-waiting vs. package-received · a three-week-old client who never set up.
- **7 · Job creation** — a half-filled draft reopened the next day · a typo spotted **after** open-to-client, and what the client sees meanwhile · a client who has not finished setup when the job is created.
- **8 · Prefab library** — a library edit while **twelve jobs are mid-negotiation** · `{{variables}}` shown in the library vs. inside a live contract · the undo path after breaking something.
- **9 · Emails** *(drafted by P2, not prototyped)* — the **second** package before the first was answered · a package that reopened an already-agreed contract · four approved and one rejected.
- **10 · Cancellation** — the confirm, naming what is destroyed · a job with one payment paid and two pending · the client's next login, which the system tells nothing **by design**.

---

## 1. THE PROFILE SURFACE — the home screen of the whole app

`CONTRACT_PAYMENTS.md:213–222` is its **entire existence**: one quote and four bullets, three days old. Referenced as a *destination* twice in the walk (`uxui_CONTRACT_EDITING.md:106`, `:128`). **DESCRIBED ONLY — fails all five.**

Test 5 is severe: a parity claim stacked on a mechanism claim in one breath. *"One surface, rendered for whoever is looking… the same shape, filled from the viewer's own scope"* + *"For the admin: every job across every client, with whose turn it is."* Read as **permission**: the admin may see across clients. Read as **mechanism**: there is a cross-client row list with a per-row turn indicator, and it replaces Surface 1. **Both readings are live in the corpus right now** — Surface 1 still exists as "the console home… the launch point for everything" (`brief.md:90`), and `v8_4_3` R14 just re-pinned `jobs.list`'s envelope with five viewer signals for a console whose screen nobody has drawn.

**Rank 1 — most expensive.** It is the navigation shell everything hangs off, it silently claims both Surface 1's job and Surface 9-mode-3's job, and the read that feeds it is being pinned this week.

1. You log in on a Tuesday morning with four live clients. What is the first screen, top to bottom, before you click anything?
2. A client with two jobs — one waiting on them to review, one waiting on a payment — logs in. What do they see, in what order?
3. Surface 1 today is a client roster you click into to reach a job list. When the Profile exists, what happens to that roster — where do you go to see *clients* rather than *work*?
4. After the review walk's exit B you land "back on your profile where you can see you approved the contract." What is on screen at that moment — where does the approval appear, and what is around it?
5. It is their turn on three jobs and yours on one. What does "whose turn it is" look like on a row — and can you act from the row, or must you open the job?
6. "What's next for payments" — a client with one paid and two upcoming milestones sees what, and can click what? You, same job, same day?
7. Where does a client change their email and password from — reached from the Profile, and does it look like part of it?
8. A cancelled job, and a job completed six months ago: are they here, and what does each look like?

---

## 2. MONEY + THE PAYMENT SCHEDULE UNDER PARITY

**PARTIALLY WALKED — and the walked part and the described part are different screens that have never been reconciled.**

Sean walked a Payment tab (`uxui_CONTRACT_EDITING.md:43–48`): TOTAL COST, a discount field with a **percent-or-dollar toggle**, rows of amount-or-formula (`=50%`, `remaining`) + MILESTONE text, `+`/`−` controls, two seeded rows plus a ghost third. Surface 6 (`brief.md:278–311`, still stamped **ADMIN-ONLY**) describes a *different* editor: `kind`, `trigger_type`, `due_date`, `position`, a live balance meter with `delta_cents`/`balanced`. **Four of those five concepts appear nowhere in the walk; the formula field and the discount toggle appear nowhere in Surface 6.**

Test 5 fires twice. *"`upsert-payment` and `delete-payment` become either-party"* — permission (a client may change the schedule) versus mechanism (from **which screen**? `brief.md:196–204` still says the client's values modal shows the schedule "admin editable, client read-only," and Surface 6 has no client entry point at all). And *"Amount expressions… or whatever P3 designs in their place"* — **a sentence that hands an unwritten screen to a future agent by name.**

**Rank 2.** Touches shipped `payment_requests`, an in-flight fold, and a peer pass already running.

1. On the Payment tab, you type `=50%` in a row. What happens on screen the instant you type it — before and after you leave the field?
2. Two rows and a ghost third. You fill the ghost. What appears — and what happens to TOTAL COST if the rows now exceed it?
3. The discount toggle flips `%` → `$` with a value in the box. What does the box show?
4. A client wants to cut the cost and re-split into three payments. Which screen do they do that on, and what do they see there that you also see?
5. Reviewing a change set where they moved money — what does the money change look like next to a clause change in the same walk?
6. "Deposit paid upon contract signature" — normal row, or a different kind that behaves differently? What tells you which you're looking at?
7. A row due "upon deliverable submission" vs one due on a date: what is different on screen while building them?
8. Three staged schedule changes, not finalized. What does the total/remaining readout show mid-edit — and what would the other party see if they looked right then?

---

## 3. THE SIGNING CEREMONY + THE ADMIN VERIFY SCREEN

**DESCRIBED ONLY — fails all five.** The entire admin surface is one clause (`IMPLEMENT:7945`): *"Admin verifies on a Slice-2 admin surface (signature legal_name + date against the frozen contract)."* Permission versus mechanism — two documents side by side? a queue? one job at a time? And the again test has a decided consequence nobody drew: *"A client may RE-SIGN while un-approved… also the fix path if the admin finds a problem"* — a loop with two actors and no screen. The design addendum itself calls this *"the moment of the product — deserves weight."*

1. The client clicks the link in the signing email. What is the first thing on screen — the PDF, a summary, a button?
2. They scroll to the bottom. What appears that wasn't there, and where do they type their name?
3. They submit. What does the confirmation say, and what can they do next from that screen?
4. While they're signing and you haven't approved, what does *your* job row and job screen say?
5. You open the verify screen. What are you looking at while checking their name and date, and what are the buttons?
6. Something's wrong — wrong legal name. What do you do on that screen, and what does the client see next login?
7. They re-sign after your phone call. What is different about the verify screen the second time?
8. You approve. What happens on your screen in the next five seconds, and what does the client get?

---

## 4. THE CLIENT PORTAL AS A PLACE

**DESCRIBED ONLY.** The contract editing *inside* it is walked; the portal *around* the contract is not. The corpus's purest parity claim, stated four times — *"the two role views… are the SAME surface, role-filtered"*, *"the only per-role difference remains `viewer.role`"*, *"Two audiences, one polished component system."* Each states an outcome and cannot say what the client actually sees. Goal 3 says this surface **sells the freelancer** — the highest-stakes surface in the product, defined by an equality. **Rank 4**, and cheap: it overlaps #1, so writing them together may collapse two questions into one.

1. The client finishes setup and lands in the portal for the first time. What is on screen before the values modal opens — is there anything behind it?
2. They close the modal. What do they see, and how do they know what they're supposed to do?
3. A client with two active jobs: how do they get from "logged in" to "the contract for job B"?
4. The contract is 24 sections long on a phone. What do they see first, and how do they move through it?
5. They're locked out because you hold the editor. What does their screen look like — and what, specifically, can they still press?
6. They finish the review walk and pick "approve the current state." Where are they when the page settles, and what does it say?
7. A client whose job you cancelled logs in a month later. What do they see?
8. What is in the portal that has nothing to do with the contract — is there anywhere else to go?

---

## 5. THE PAYMENT / CHECKOUT EXPERIENCE (Slice 3)

**DESCRIBED ONLY.** The richest owner prose is `v8_0/PROJECT_UPDATE.md:76, 81–82` — *"showing them the amount with any relevant details… what they'll owe still after this payment, any discounts they got"*, *"basically like a digital version of the invoice but informal"* — a sequence of outcomes, not screens. Test 2 is unanswerable and consequential: the mounted Stripe element is a fixed thing you design *around*, and the abandon-and-return path has a named open decision that a builder will otherwise settle. Test 4 is the whole point of the N-milestone model and has never been asked.

1. They click "pay" in the invoice email. What is the first screen — before any Stripe field appears?
2. What's above the card fields: which numbers, in what order, in what words?
3. This is payment 2 of 5. What's different from payment 1? From the last one?
4. They reach the card fields and close the tab, then come back tomorrow from the same link. What do they see?
5. The card is declined. What's on screen, and what can they do from there?
6. Payment succeeds. What's on the confirmation, and what can they download?
7. The moment their payment lands, what changes on *your* screen next time you look?
8. A client who owes nothing right now opens the portal. What does the payments part say?

---

## 6. THE CONSOLE HOME / JOBS LIST (Surface 1)

**DESCRIBED ONLY** — well-described at *state* level (eight statuses, empty/loading/error), zero screens. Test 5 fires on a sentence written by an agent, not the owner: *"The five signals answer the console's only real question — what needs me today? — and `status` alone cannot."* It names the question the screen must answer and then does not answer it. Five booleans on a row is a data shape, not a screen. **Ask this WITH #1** — if the Profile is the home, most of this dissolves; if it isn't, this is the screen you use every day.

1. Twelve jobs across five clients, three needing you. What's on screen, in what order?
2. How do you reach a specific job — client first, or job first?
3. A job where the client holds the editor right now: what does that row look like?
4. A job where you're done and waiting on them, versus one where they've sent a package: how do the rows differ?
5. Where do you start a new client, and a new job — here or elsewhere?
6. A client created three weeks ago who never completed setup: how does that show up?
7. What do the eight statuses look like at a glance — words, colors, positions?
8. A completed job from last year: on this screen at all?

---

## 7. JOB CREATION → OPEN-TO-CLIENT (Surfaces 3 + 4)

**DESCRIBED ONLY, and just destabilized.** `v8_4_3` N8 made `draft` run the *identical* machinery — lease, name-and-describe, stage, FINALIZE — with a pre-filled "Initial setup." Nobody has walked what that feels like with no counterparty: permission (the admin may edit a draft the same way) versus mechanism (the admin sees a name-your-change-session modal for a contract that has never existed).

1. You click "new job." What is the very next thing on screen?
2. You've typed a title. What happens — the contract, the modal, or back to a list?
3. You set up half the values and get pulled away. Tomorrow you open that draft. What does it say?
4. What tells you a draft is ready to open to the client — anything, or your judgment?
5. Where is "open to client" — on the row or in the contract — and what does the screen do after you press it?
6. You open it, then spot a typo in the scope. What do you do, and what does the client see meanwhile?
7. The client hasn't finished account setup and you create their job. What does the console tell you?
8. Does the client get anything besides the invite, and can you see what they got?

---

## 8. THE PREFAB SECTION LIBRARY AUTHORING SURFACE (Slice 2)

**DESCRIBED ONLY — a whole admin screen with one sentence** (`ADDENDUM_DESIGN.md:23`). Test 5: *"two different screens"* is a **distinction claim** — it says what this isn't, which reads as settled while saying nothing about what it is. A real collision is buried in it: the library is a **code module versioned in-repo**, so "editing the reusable section content" from a browser has no write path at all. **Cheapest walk on the list.**

1. You want to change the boilerplate every future contract starts from. Where do you go?
2. What's on that screen — a list of 24 sections, a document, something else?
3. You edit a clause in the library. What happens to the twelve jobs currently mid-negotiation?
4. Library sections carry `{{variables}}`. What do those look like while editing the library, versus inside a live contract?
5. You add a new section. Where does it land in the numbering, and how do you decide?
6. Is there a way to see what changed in the library and when — and does that matter to anyone but you?
7. You break something. What gets you back?
8. Is this reachable from the same place as everything else, or its own corner?

---

## 9. NOTIFICATION EMAILS (Surface 8)

**PARTIALLY WALKED** — the rendering rules are genuinely screen-grade for the digest-per-session model. The model moved: the **package** is now the unit of notification, and the consequence is explicitly deferred to P2. Fails the again test hardest (what does the *second* package look like in an inbox) and the second-actor test (the email is the recipient's only view of the change). A short walk here would **steer** P2 rather than rescue it.

1. A package arrives with eight changes. What does the subject line and the first two lines of the body say?
2. Where does the *name* they gave the session appear, versus the list of changes?
3. They changed the cost and added a clause justifying it. How do those two appear — together, separately, in what order?
4. They approved four of your changes and rejected one. What does that email look like?
5. You send a second package before they answered the first. What lands in their inbox, if anything?
6. What does the email want them to click, and where does it land them?
7. A package that reopened an already-agreed contract — what makes that email different?
8. What does "both parties are done" say to you, and what does the one to them say?

---

## 10. CANCELLATION

**DESCRIBED ONLY.** Terminal, irreversible, touches the shipped payments ledger (voids `pending`/`requested`, never `paid`), lives on a screen whose ownership just flipped to either-party, and the client — the second actor — is told nothing by the system **by design**. That combination deserves four sentences it does not have.

1. Where is cancel, and what do you see before you can press it?
2. What does the confirm say — what does it warn you you're destroying?
3. Right after, what does the job look like on your screen?
4. The client logs in next day. What do they see, and does anything explain it?
5. A job with one payment paid and two pending: what does the schedule look like after cancelling?
6. Is there any way back — and if not, does the screen say so?

---

## Two notes that are not surfaces

- **Live contradictions in the packet a designer would be handed TODAY**: Surface 6 still stamped ADMIN-ONLY, Surface 7's parity line, and the KILL list's *"No rigid turn-taking UI… locked-until-they-respond"* — which the editor lease now is. `v8_4_3` R25a fixes the KILL list; the others ride the ripple. Do not hand CD the packet until they land.
- **Onboarding (Surface 9) PASSES and is deliberately not ranked.** `v8_4_2_DESIGN_PASS_ONBOARDING.md` §2 names five screens, four redemption failure modes with copy intent, the abandon-mid-setup recovery, the bounce path, and eleven admin console states. **It is the one non-contract-editing surface that survives all five tests** — evidence the standard is reachable by a design pass when the behaviour is genuinely settled first.
