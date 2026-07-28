# ⚠️ HISTORICAL RECORD — why the v8.3 round backed up

> **Context only — not a build instruction, and nothing here is current.** This is Sean's message that triggered the mid-build planning round, plus the execution-side agent's reply listing the five builder-stopping gaps it found. All five were closed during the v8.3.1 round. The live set is `../v8_4/`.

My realization and message to the Build Orchestrating Agent. This provides context regarding why we are where we are now. 

---

Hey, so I didn't realize until now that the amount of changes in the build guides would require gap reviews until reading your plan just now, though I do remember mentioning it. This is because it wasn't until *after* SLICE 0 was finished that I was working on a different project and we were really able to finally nail down the shape of how the collaboration with Claude Design actually made logical sense to work. Previously we had been including CD as a placeholder and, without thinking, the agents were anticipating that it would be just like all the other parts of a build guide in that all the code is planned out and validated before actual building even happens. It wasn't until this later session that I realized the reason this has been so confusing is because, that isn't how Claude Design platform works! At this point we were able to adjust the collab plans into something that made more sense for a handoff between you and CD, namely that they'd need to be informed of all the UI needs, the data in/out flow, and any other expectations or understandings to be conveyed. That is when we created the `assets/docs/archive/v8_3/packet/` for them to fit this new plan because we needed to be able to keep building in parallel, rather than waiting for UI. We then created the "`REVERSE_GAP`" doc protocol for Claude Design to fill out because occasionally when actually prototyping UI and seeing how things feel and work, you run into functionality needs that make the UX sensible, that weren't already built into the build guide plan. Since CD has the `packet/`, they are able to recognize what these items are, and since building with CD is far more hands on for me, I'd have already approved the need for all of these items and only the integration would need to be assess. I don't anticipate the `REVERSE_GAP` implementation to require additional gap reviews but we can always assess that when it comes time. In previous builds, when we were just learning how to integrate CD into the build at all, though it was near the end of the development phases, we sort of treated them more like bugs that were given diligent research. That said, running a few peer agents over the `REVERSE_GAP` documents when received is cheap and so wouldn't ever be a bad idea. And then, THAT said, I should add the caveat that this is the first build we have planning in CD UI from the start, so we truthfully don't actually know if there will be any `REVERSE_GAP` items; this is also why there has been quite a bit of evolution of protocol which has affected the plan, putting it in the state you now find it, i.e. requiring formal gap reviews. 

Further, it is because initially the design of the templates was rather written off as something for CD to handle that the build guide became even more in need of deeper planning to get to exclusively executable. Just a few hours ago we were planning exactly how to handle this because I was pointing out the different number of {{specific-placeholders}} and their different names there would be, because they'll be coming from the database directly instead of from Stripe like this platform did before we started rebuilding and modernizing it. We realized we'll also need {{section-placeholders}} for the contract and the contract numbering because of how much more flexible the negotiation phase is going to be: allowing users on either side to edit or add sections to the contract completely, if needed. 

Once this was understood, I was able to see the UI that would work for this and it was more of an admin dashboard — in that the client and user, myself, can just work on editing these specifics that end up making up the contract sections and details about everything from timing and payments with payment milestones, to price and amount of time allowed to make a payment — all of these things are, after all, up for negotiation when negotiating. So that process can be done using a designed UI with each section broken up, making it easier to manage. I recommend that this could be recorded in Markdown or JSON, and then it wouldn't be until both parties had approved the contract that these sections perfected in the app's UI would need to be committed into the placeholders creating the final contract PDF to apply my signature and send it off for theirs, and then creation of the first and future invoices as well as any details in the site's payment screen in checkout. 

The agent seemed like they were willing about intending on taking on this build guide update task, but I pushed back pointing out that the placeholders are so complex and need to be very carefully thought out and mirror the database values and keys, so much so that it seemed the only way for this to actually happen and be not just accurate but exclusively executable would be to do gap reviews on it. Honestly in saying that it didn't even click that we had already run the reviews, thus the build having had started. Then I started reading your plan about Slide 1! 

I just wanted to thoroughly explain this for you to understand the context of where this all came from and why it is in this state and why it requires backing up a bit to gap review these updates, along with the rest of the build guide that remains to be constructed to make sure everything fits making your just perfectly peaceful. Had I remembered that this was the backtrack needed, I'd have started this new session in the `Build_Guide_Orchestrator` thread, instead of your `v8.2.0 Build Execution Orchestrator` — which appears not to even be accurate anymore! 

I'd like to do this properly for you and to do that I think I'd like to keep your plan, but go back to the thread where we create the build guides. That way when it returns to you it will be in the state that you expect; our MO is 'exclusively executable' plans, after all! 

Is that okay with you? If so, just two other FYIs I noted in the plan and then a request for you: 

  - SETUP was moved out for me `assets/docs/archive/v8_3/v8_3_0_SETUP.md` I have that and will get on it! I will also make sure that the build guide when updating and running the gap reviews will ensure I know when these items need to get back.
  - And then just an FYI that the `_RATIONALE.md` file is only created once, after A/B/C/D-Type Gap reviews have completed, as part of condensing the build guide to leave primarily only exclusively executable information. It never travels along with the other documents as they progress forward. So that is why it is missing and after I come back with a properly planned build guide for you, it will be where it should be again because we'll have another one.

My request for you is to please detail anything from the build guide for me that still doesn't make sense for not having been planned to exclusively executable based on the context I just provided above. I just want to be sure that the agent working on updating the guide has all the details and that I'm not missing anything. 

I've saved your plan to give the agent who works on the plans a solid starting point for this mid-build re-running of the gap reviews requirement. 

And you can be happy to know that now that the CD workflow is better planned out, this shouldn't happen again! Apologies for any confusion. `assets/docs/archive/v8_3/INITIAL_MID_BUILD_GAP_REVIEW_PLAN/time-to-build-execute-linked-moonbeam.md`

Let me know how that sounds for you, and if things are all making sense, I'll be off and return later today with a proper document for you to be able to do your intended job! 🤖💎💃

---

They then prepared somethings and I'll share by pasting their last reply here, though I think they also updated the memory for you. 

---

⏺ That sounds exactly right, and no apology needed — the protocol caught up with reality, which is the process working. Backing
  up is also cheaper here than anywhere else: the guide is a document, and a wrong guess about placeholder names would surface in
  a signed legal PDF.

  Both FYIs noted and folded — the _RATIONALE.md one especially, because the fix-list had it listed as a defect and the planning
  agent would have gone hunting for a file that shouldn't exist yet.

  Where the detail lives: assets/docs/archive/v8_3/INITIAL_MID_BUILD_GAP_REVIEW_PLAN/EXCLUSIVELY_EXECUTABLE_GAPS.md, sitting next
  to the plan you saved. Every item is marked CONFIRMED (I verified it against the repo, the schema, or the actual scripts) or
  NEEDS-VERIFICATION, so the planning agent knows what's a finding versus a question.

  The five that would stop a builder cold:

  - Runtime ID minting has no mechanism. This is the sharpest one. mkid is a bash script on your laptop that shells to python3.
  But cus_, job_, and pay_ are all minted inside Vercel functions at request time — a serverless function can't reach it. Six
  documents say "mkid" as though it were available. Slice 0 never caught this because Slice 0 created no rows. The fix is small
  (a TS port — I read idgen.py and put the exact spec in the doc: Crockford base32, length 14, CSPRNG) but nobody has said to do
  it.
  - vercel.json's rewrite map contradicts the pinned seam. The seam says body job_id; the shipped map says path :id. And only 2
  of 13 jobs actions are mapped. CD is building against the seam.
  - No transaction story anywhere. jobs create writes ~37 rows across three tables. create-client spans Supabase auth → the
  clients row → Stripe, and a mid-way failure leaves an orphan auth user holding the unique email, so the retry fails too.
  - add-section ships in Slice 1, but the negotiation pass explicitly deferred its key-minting to Slice 2. Can't build it without
  that.
  - Notification-email fan-out is unspecified — edit twelve fields in one save and it's twelve emails, one digest, or debounced;
  nothing says which.

  On the template layer specifically — your instinct this morning was right, and there's a concrete contradiction in it already:
  §2a numbers clauses by live position order, while §6 renders party-added sections into an appendix after all 21 slots
  regardless of position. So an added section can print as "5." underneath clause 21. Also {{payment_schedule}} has no defined
  format (it's the money section of a legal contract), nothing validates that an edit preserved its {{tokens}}, and your
  markdown-or-JSON question for section bodies is genuinely undecided — the brief promises CD "a markdown subset," and
  REVERSE_GAPS #4 defers pinning that subset to Slice 2, so Slice 1 would be building an editor for a spec that doesn't exist
  yet. That one needs settling before CD designs the section editor.

  Memory's updated so whichever instance picks this up lands on the gaps doc first. Go enjoy the SETUP list — I'll be here when
  the guide comes back. 💎