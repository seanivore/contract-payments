# v8.0.5 Gap-Review Prompts — paste-ready, one self-contained block per angle

**For the human to launch the CERTIFIED fresh-instance gate** (DEV_RULES § The Gap-Review Gate). The in-session work so far — two breadth rounds (v8.0.1), Sean's email-send revision (v8.0.2), a post-fold breadth round (v8.0.3), a fresh-session machine-grounded self gap-hunt (v8.0.4), and that session's two-subagent breadth round (v8.0.5: api/google.ts verbatim, Slice 3 test-webhook registration, schema hardening, apex-MX guard) — is folded and is NOT the gate. Run each block in a **genuinely separate instance**: **A** in a no-repo tool (Claude.ai — paste the IMPLEMENT + design addendum text in full, no repo); **B**/**C** as fresh Claude Code sessions in this repo. New instance per pass. Each writes findings to `assets/docs/archive/v8_0/v8_0_5_GAP_REVIEW_<A|B|C>.md` (or prints the full file if it has no filesystem). **Angle D (design-correctness) is deferred** — the design addendum is direction-only by design; it activates when the addendum carries substantive UI spec. Until then B and C MUST still read the design addendum: it is always in scope; do not skip it.

**Scope note (all angles):** v8.0.5 details **Slice 0 (Foundation)** to executable depth; Slices 1–4 are direction-only by design (DEV_RULES § Roadmap ≠ build queue) — judge Slice 0 as exclusively-executable, and Slices 1–4 only for direction/soundness/completeness against the product flow, not missing build-depth. This is a **clean rebuild** — there is no live substrate to protect; the legacy platform is reference-only and being retired.

**Locked decisions — do NOT re-open (not gaps):** the 12 in the IMPLEMENT § Locked decisions (vanilla+TS-ESM, Supabase CLI, Supabase Auth w/ in-platform client creation + temp passwords, Resend-send + Cloudflare-Routing-receive email, Google Docs PDFs w/ drive.file scope, Stripe elements w/ ad-hoc price_data, N milestones, no coupons, typed+PNG signatures, contract.august.style domains, mkid IDs, Vercel new-project/env model). Review whether the PLAN to execute them is sound + self-contained, not whether they're right.

**Landmines ledger (settled — do not re-raise; validate against reality, not training data):**
1. Stripe renamed `ui_mode:'custom'`→`'elements'` (2026-03-25.dahlia; old value fails); client init per current docs `initCheckoutElementsSdk({clientSecret})` — the legacy "use initCheckout" rule is INVERTED for stripe-js ≥8; `.agents/STRIPE_CUSTOM_CHECKOUT_GUIDE.md` carries a dahlia breaking-update section (2026-07-20); its no-`update*`-over-mounted-elements + probe-first rules still hold.
2. stripe-node v22 / API `2026-06-24.dahlia`; `line_items[].price_data` supported with elements; `success_url`/`custom_fields`/`custom_text`/`after_expiration` disallowed; `return_url` embeds `{CHECKOUT_SESSION_ID}`; expiry 30min–24h.
3. Legacy 500s on `customer_creation`/`billing_address_collection`/`phone_number_collection` unexplained by current docs — flagged for empirical Slice 3 probe; not a plan gap.
4. Receipts: `payment_intent_data.receipt_email` forces receipts in live mode only; `receipt_url` via `expand:['payment_intent.latest_charge']`, 30-day links.
5. Webhook raw body for `constructEvent`; idempotent fulfillment (webhook + return page race).
6. Vercel Hobby 12-fn cap; `_`-prefixed api files excluded (dirs community-confirmed — count verified on first deploy); plan lands at 9.
7. Vercel api/*.ts ESM is current practice (old CommonJS rule dead); Node 24 default.
8. Vercel crons: production-only (dev-phase keepalive = manual weekly pings), Hobby daily minimum, `CRON_SECRET` auto-Bearer, empty secret = silently inert; cron paths target bare function paths (rewrite behavior undocumented).
9. `vercel env add NAME preview` bare fails (bug #16111 open) → `preview dev`; prod/preview adds default Sensitive (`.env.reference` is the record).
10. Vercel domain CNAME target is per-project (from `domains inspect`/dashboard, never `cname.vercel-dns.com`); branch-domain assignment is dashboard-only; the preview-protection toggle may be CLI-able via `vercel project protection` (new in CLI 56 — needs-verification, dashboard fallback); Cloudflare records DNS-only (gray cloud).
11. 4.5MB Vercel body cap → PDFs via Supabase Storage signed URLs; email attachments stay modest (base64 +33%; Resend's current message cap is an open probe); Google export cap 10MB.
12. Supabase: new projects get only `sb_` keys; CLI redacts `sb_secret_` (one-time dashboard reveal); free tier pauses ~7 idle days; `admin.createUser({email_confirm:true})` sends no email; must-change-password = `app_metadata` flag + API gate (never user_metadata); `getClaims()` + asymmetric keys.
13. Email is a SPLIT STACK (Sean's revision — do not re-raise all-Cloudflare): Resend sends (free 3k/mo, GA; SPF/DKIM on the subdomain; API payload/limits flagged open-probe), Cloudflare Routing receives (free/GA on subdomains); one SPF TXT per name (merge includes if they collide); human steps: Gmail destination verify + possibly dashboard subdomain-add; new-subdomain deliverability unproven (low volume, watch spam). Cloudflare Email Sending rejected for now (beta + Workers Paid $5/mo); swap path isolated in api/_lib/email.ts.
14. Google: replaceAllText is text-only → signature via pre-placed dummy image (alt `contractor-signature`) + `replaceImage` CENTER_CROP, objectId read from the COPY; image URI publicly fetchable, PNG/JPEG/GIF (not webp → raw-PNG R2 upload path with explicit `--endpoint-url`).
15. Google `drive.file` scope: non-sensitive (no warning/cap) but app-created files only — folder/templates/copies all created through the app; legacy templates unreachable (content re-created manually in Slice 2); Production publish still required (7-day Testing expiry is scope-independent).
16. Production domain serves NOTHING until Slice 4's first main promotion — all dev-phase URLs (OAuth redirect, inbound-worker target, verification) use `dev.contract.august.style`.
17. `mkid` never `uid`, never `--uuid7`; non-sequential IDs are the point; one `--family` stem per job's document set.
18. Token hygiene: shell `CLOUDFLARE_API_TOKEN` = DNS-scoped, stays local (provisioning only, never ships to Vercel); the only email credential in Vercel env is `RESEND_API_KEY`.
19. `storage.buckets` insert inside the migration is flagged needs-verification (dashboard-create fallback documented in the doc) — not a gap unless the fallback is missing where you read it.
20. Old platform: nothing needs preserving; break surviving symlinks/dead files freely; legacy scripts (`admin_push.py`, `new_job.py`) are reference-reading only, never imported — legacy-migration/compat concerns are settled, don't re-raise.

---

## BLOCK A — Cold / no-repo (self-containment + completeness). Run in Claude.ai; paste the two docs in full; NO repo.

You are doing a pre-build gap review. Effort: maximum. Read the ENTIRE packet end-to-end; do not ration tokens; do not skim; do not narrow to a specialty. You change nothing — your only output is findings; print the full contents of `v8_0_5_GAP_REVIEW_A.md` for the human to save.

You have ONLY the docs pasted below — NO repo, NO web. That absence is the point: anywhere you'd have to open a file, recall an API's behavior, guess a value, or make a decision the docs didn't make, that is a self-containment defect in **Slice 0** (the only slice at executable depth). For Slices 1–4 (direction-only by design), review direction/completeness against the product flow the Initiative describes — a capability that reads "covered" but isn't truly drivable end-to-end is a real gap; missing build-depth there is NOT.

Review lens (all three): (a) **value** — could a fresh builder EXECUTE Slice 0 start-to-finish from this packet alone, and does the whole plan actually deliver the admin→negotiate→sign→pay journey least-friction? (b) **broader mandate** — search the WHOLE packet (every phase, the SQL, env lists, the design addendum — do not neglect it) for anything not exclusively-executable, any unvalidated assumption, any place a builder must discover or decide; don't let the lens narrow what gets reviewed. (c) **read-in-full, co-design, flag-don't-assert** — a gap is a gap whether it's a flaw in what's written OR something the build should address but omitted; where a finding depends on repo/runtime/web you can't see, FLAG it "needs-verification," never assert "broken."

Respect the scope note, the 12 locked decisions, and the landmines ledger above (all inlined for you since you have no other context) — don't re-raise them.

OUTPUT: a gap list RANKED by likelihood to derail the build (location, what's missing/ambiguous, the concrete fix); the single most important "if you fix one thing"; one-line verdict — READY TO BUILD / NEEDS ANOTHER PASS / NEEDS ANOTHER PASS (NARROW). Be concrete ("Phase 0.6 cites X but no phase creates it" beats "check the phases").

[PASTE `assets/docs/archive/v8_0/v8_0_5_IMPLEMENT.md` IN FULL, THEN `v8_0_5_ADDENDUM_DESIGN.md` IN FULL]

---

## BLOCK B — Fidelity (repo + docs). Run as a fresh Claude Code session in this repo.

You are doing a pre-build fidelity gap review. Effort: maximum. Read `assets/docs/archive/v8_0/v8_0_5_IMPLEMENT.md` AND `v8_0_5_ADDENDUM_DESIGN.md` (always in scope — do not skip it) end-to-end, then verify EVERY factual claim against the real machine. Do not ration tokens; do not skim. Change nothing; write findings to `assets/docs/archive/v8_0/v8_0_5_GAP_REVIEW_B.md`.

Verify with evidence (open the real surface, cite `file:line` or command output): every referenced path exists (signature PNG at the stated path + stated dimensions; legacy repos; memory files; `.agents/` docs; templates); repo state matches claims (branches, `.gitignore` contents vs the planned appends, `.example.env` emptiness, no colliding files); every Slice 0 command is self-contained (no placeholder unresolvable from the doc) and safe against THIS machine's real state (installed CLI versions, `~/.aws` r2 profile, `CLOUDFLARE_API_TOKEN` presence — never print secret values); the SQL is internally consistent (FKs, checks, every column later slices reference); the vercel.json rewrites cover every path any phase visits; the env-var inventory covers every var any snippet reads; cross-doc consistency with `assets/docs/CONTRACT_PAYMENTS.md` and `README.md` (table names, endpoints, enums, env names — mixed truth is a defect). Where a claim depends on a remote service you can't exercise read-only, FLAG needs-verification, never assert broken.

Review lens (all three: value / broader-mandate / read-in-full-flag-don't-assert). Respect the scope note, locked decisions, and landmines (don't re-raise unless folded WRONG).

OUTPUT: ranked fidelity mismatches (location, the doc's claim, what the machine shows, the fix); the single most important correction; one-line verdict (READY TO BUILD / NEEDS ANOTHER PASS / NARROW).

---

## BLOCK C — Integration (repo + architecture + web). Run as a fresh Claude Code session in this repo.

You are doing a pre-build integration gap review. Effort: maximum. Read `assets/docs/CONTRACT_PAYMENTS.md` (living architecture) FIRST, then the full `v8_0_5_IMPLEMENT.md` + `v8_0_5_ADDENDUM_DESIGN.md` (always in scope — do not skip it). You have repo + web access. Do not ration tokens. Change nothing; write findings to `assets/docs/archive/v8_0/v8_0_5_GAP_REVIEW_C.md`.

Hunt system-fit gaps through the lens: the auth model end-to-end (JWT verify per endpoint, role gates, must-change-password enforcement, the no-session-email recovery path); the Slice 0 phase-dependency graph (what each phase consumes from prior phases — env values, domains, tokens — any cycle or gap); the 12-function trajectory across all slices (does the full endpoint map stay ≤12 with room for surprises); cron math (production-only keepalive vs the dev-phase pause risk — is the mitigation stated and sufficient); the email architecture against current Cloudflare docs (verify the REST send + subdomain routing claims via web — cite URLs); the Stripe slice-3 direction against current Stripe docs (verify elements naming + price_data via web — cite URLs); the Google drive.file plan (template-through-app consequences fully traced — temp folder, copies, export); DNS cutover ordering + the old-platform deletion; Supabase free-tier + keys claims against current docs. Compare against the proven Everlastings pattern (`~/Development/everlastings-website/vercel.json`, `assets/docs/EVERLASTINGS_STORE.md`). Where web and doc disagree, the finding cites the URL; where you can't verify, FLAG needs-verification.

Review lens (all three). Scope note + locked decisions + landmines as above.

OUTPUT: ranked system-fit gaps (location, issue, concrete fix, source URL for external facts); the single most important integration risk; one-line verdict (READY TO BUILD / NEEDS ANOTHER PASS / NARROW); a "Sources:" list.

---

**After the gate:** validate each finding before folding (flag-don't-assert cuts both ways) → fold real findings → bump (rename, current-only) → regenerate this prompts file with the updated ledger → re-run only the angle(s) whose lane a fold touched (scoped + narrowed — tell the passed angle it passed, name the change, ask it to confirm only that; the narrowing is deliberate) → repeat until each angle's fresh pass finds nothing load-bearing → condense (archeology → `_RATIONALE.md`, human items resolved in-chat) → Sean approves → execute Slice 0. Per-angle `GAP_REVIEW_<angle>.md` files are kept standing (the rigor trail); this prompts file is current-only (rename on bump).
