`cd ~/Development/freelance-payments-dev && claude --resume refresh-freelance-payments-architecture`
`/model claude-opus-4-7[1m]`
`/effort high`

Kickoff prompt for the next session (also saved in v7_0_2_HANDOFF.md):
You are picking up the v7.0 standard-architecture refresh of freelance-payments-dev (a live
client-payment tool). A prior session produced an exclusively-executable plan and ran two
in-session breadth gap-review rounds; your job is a fresh completeness sweep using that work as
the baseline — a lower-effort self-driven gap pass before the certified fresh-instance gate. 

Read first, in order: (1) project memory —
~/.claude/projects/-Users-seanivore-Development-freelance-payments-dev/memory/MEMORY.md and the
files it indexes; (2) .agent/DEV_RULES.md; (3) assets/docs/v7_0/v7_0_2_IMPLEMENT.md end-to-end;
(4) assets/docs/v7_0/v7_0_2_REVIEW_PROMPTS.md; (5) .agent/STRIPE_CUSTOM_CHECKOUT_GUIDE.md; (6)
reference builds everlastings-website (EVERLASTINGS_STORE.md + vercel.json) and 360-design 
(AUGUST_STYLE.md).

Then do your OWN clean read-back of v7_0_2_IMPLEMENT, grounding each potential gap by opening the
repo surface (not memory) — focus on Slice 0 self-containment and whether the Slice 0 delta
regresses the live legacy app. The four decisions are LOCKED; respect the 13-entry landmines
ledger. Fold cheap gaps (bump by rename, current-only; commit per-file).

Then with Sean: (a) launch the certified gate via the three v7_0_2_REVIEW_PROMPTS blocks in
separate instances (A no-repo, B/C fresh Claude Code), fold, loop to convergence; and/or (b) if
greenlit, execute Slice 0 provisioning from the runbook — confirm CLI syntax via web first,
checkpoint each outward-facing create, record real IDs back into the doc. Do NOT change the
existing Vercel project's Production branch.