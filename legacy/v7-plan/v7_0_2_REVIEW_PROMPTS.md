# v7.0.2 Gap-Review Prompts — paste-ready, one self-contained block per angle

**For the human to launch the CERTIFIED fresh-instance gate** (DEV_RULES § The Gap-Review Gate). The in-session breadth passes (2 rounds, folded into v7.0.2) are NOT this gate — they share the drafting session's blind spots. Run each block below in a **genuinely separate instance**: **A** in a no-repo tool (ChatGPT / Claude.ai — paste the IMPLEMENT text, no repo); **B** and **C** as fresh Claude Code sessions in this repo. New instance per pass. Each writes findings to `assets/docs/v7_0/v7_0_2_GAP_REVIEW_<A|B|C>.md` (or prints the full file if it has no filesystem).

**Scope note (all angles):** v7.0.2 details **Slice 0 (Foundation)** to executable depth; Slices 1–4 are direction-only by design (DEV_RULES § Roadmap ≠ build queue) — judge Slice 0 as exclusively-executable, and Slices 1–4 only for direction/soundness, not missing build-depth. The current legacy system (Pages frontend + Vercel API + the `freelance-payments` branch) is the **proven, live substrate**; this build is a delta that must FIT it without regressing it — don't re-litigate settled/shipped behavior.

**Locked decisions — do NOT re-open (not gaps):** (1) vanilla rewrite, (2) Supabase Postgres, (3) publish Google OAuth to Production (skip verification), (4) keep Google Docs for PDFs. Review whether the PLAN to execute them is sound + self-contained, not whether the decisions are right.

**Landmines ledger (the "settled — do not re-raise" truths; validate against reality, not training data):**
1. Stripe: `initCheckout({fetchClientSecret})` NOT `initCheckoutElementsSdk`; never `update*` over a mounted element (double-writer → `confirm()` blocked); probe the live bundle first.
2. Stripe payment-only: no `shipping_address_collection`/`shipping_options` (invoice, not goods); the "$0 shipping or canConfirm stuck false" rule applies only with shipping collection on.
3. Vercel cap 12 functions; the port lands at 6 — a dedicated `/api/health` keep-alive is fine; still consolidate via `?_action=`.
4. `freelance-payments` branch is load-bearing for the LIVE app (`admin-push.yml`, `user-exit-events.yml`, `api/track-event.js:110`) — Slice 0 only ADDS `main`/`dev`; all rename/delete deferred to Slice 3; keep `.github/workflows/` on `main` until then.
5. `.env` is already untracked + gitignored — no `git rm --cached`; only `.env.reference` needs gitignoring.
6. `vercel.json` is a MERGE target (has `rewrites` + CORS `headers`) — add `crons`, never replace.
7. `dist/` is gitignored — tracked docs live in `assets/docs/`.
8. Google OAuth: publish to Production, skip verification (one-time unverified click); 7-day expiry is Testing-mode/issuance-based (a cron can't fix it); service account blocked on consumer Google (`storageQuotaExceeded`); keep `/api/google/callback` path stable.
9. Keep Google Docs for PDFs — settled.
10. Supabase free-tier pauses ~7d inactivity (manual restore) → keep-alive cron once `/api/health` exists; CLI not MCP; RLS on / no anon policies / service-role server-side; no session/JWT → mutating calls re-present the login each time.
11. `api/*.ts` → CommonJS (ES2020 crashes the deployed runtime; masked by `vercel dev`); test on the real preview URL.
12. Existing Vercel project is **git-connected/push-triggered** (deploy hook retired) — `vercel link` to it; do NOT change its Production branch before Slice 4 (auto-deploys to the live API).
13. `vercel env add NAME preview` (bare) hits CLI bug #16111 → use `... preview dev`.

---

## BLOCK A — Cold / no-repo (self-containment + completeness). Run in a NO-REPO tool; paste the full IMPLEMENT text.

You are doing a pre-build gap review. Effort: maximum. Read the ENTIRE doc end-to-end; do not ration tokens; do not skim. You change nothing — your only output is findings, written to `assets/docs/v7_0/v7_0_2_GAP_REVIEW_A.md` (or print the full file if you have no filesystem).

You have ONLY the doc (pasted below) — NO repo. That absence is the point: anywhere you'd have to open a file, recall an API's behavior, guess a value, or make a decision the doc didn't make, that is a self-containment defect in **Slice 0**.

Review lens (all three): (a) **value** — could a fresh builder EXECUTE Slice 0 start-to-finish from this doc alone? (b) **broader mandate** — search the WHOLE doc (Slice 0 phases, the schema SQL, env steps, landmines, Slices 1–4 direction) for anything not exclusively-executable, any unvalidated assumption, any place a builder must discover/decide; don't let the lens narrow scope. (c) **read-in-full, flag-don't-assert** — where a finding depends on repo/runtime you can't see, FLAG it "needs-verification," never assert "broken."

Respect the scope note, locked decisions, and landmines above (don't re-raise them).

OUTPUT: a gap list RANKED by how likely each is to derail Slice 0 (location, what's missing/ambiguous, the concrete fix); the single most important "if you fix one thing"; one-line verdict — READY TO BUILD / NEEDS ANOTHER PASS / NEEDS ANOTHER PASS (NARROW). Be concrete ("Phase 0.3 cites `/api/health` but no Slice-0 phase builds it" beats "check endpoints").

[PASTE `assets/docs/v7_0/v7_0_2_IMPLEMENT.md` IN FULL HERE]

---

## BLOCK B — Fidelity (repo + doc). Run as a fresh Claude Code session in this repo.

You are doing a pre-build fidelity gap review. Effort: maximum. Read the full `assets/docs/v7_0/v7_0_2_IMPLEMENT.md` end-to-end, then verify EVERY factual claim against the real repo. Change nothing; write findings to `assets/docs/v7_0/v7_0_2_GAP_REVIEW_B.md`.

Verify with file evidence: the schema SQL vs `assets/docs/uid-xxx-xxx.json` (any field with no home? any invented column?); every referenced path exists (`api/*.js`, `src/App.tsx`, `src/components/*`, `.github/workflows/*`, `.github/scripts/*`); the branch-dependency claims (`grep freelance-payments` in workflows + `api/track-event.js`); `.env` really untracked + gitignored; `dist/` gitignored; `vercel.json` really carries `rewrites` + CORS `headers`; Stripe really `ui_mode:'custom'`; the env-var key names vs the actual `.env`. For each Slice-0 command, confirm it's safe against THIS repo's real state.

Review lens (all three: value / broader-mandate / read-in-full-flag-don't-assert). Respect the scope note, locked decisions, and landmines (don't re-raise unless folded WRONG).

OUTPUT: ranked fidelity mismatches (location, the doc's claim, what the repo shows with `file:line`, the fix); the single most important correction; one-line verdict (READY TO BUILD / NEEDS ANOTHER PASS / NARROW).

---

## BLOCK C — Integration (repo + architecture + web). Run as a fresh Claude Code session in this repo.

You are doing a pre-build integration gap review. Effort: maximum. Read `assets/docs/PAYMENTS_PLATFORM.md` (the living architecture — note it still describes the LEGACY build) FIRST, then the full `assets/docs/v7_0/v7_0_2_IMPLEMENT.md`. You have repo + web access. Change nothing; write findings to `assets/docs/v7_0/v7_0_2_GAP_REVIEW_C.md`.

Hunt system-fit gaps (through the lens): function-cap math for Slice 1's `?_action=` grouping; the Supabase RLS/no-session access model (any hole in the login + gate-update + event-write paths?); the Slice-0→1→3 sequencing (branch default vs Pages vs workflows vs the Vercel Production branch — the delta must not regress the live app); Google Production-publish correctness for restricted scopes (verify current Google docs); Supabase + Vercel CLI command currency (verify current); the Stripe payment-only subset vs the guide; DNS cutover ordering (Slice 3). Compare against the proven Everlastings pattern (`everlastings-website/vercel.json`, `EVERLASTINGS_STORE.md`).

Review lens (all three). Settled-base + locked-decisions + landmines as above.

OUTPUT: ranked system-fit gaps (location, issue, concrete fix, source URL for external facts); the single most important integration risk; one-line verdict (READY TO BUILD / NEEDS ANOTHER PASS / NARROW); a "Sources:" list.

---

**After the gate:** fold real findings → bump (rename, current-only) → regenerate this prompts file with the updated ledger → re-run only the angle(s) whose lane a fold touched (scoped + narrowed) → repeat until each angle's fresh pass finds nothing load-bearing → Sean approves → execute Slice 0 (or promote to a BUILD). The per-angle `GAP_REVIEW_<angle>.md` files are kept standing (the rigor trail); this prompts file is current-only.
