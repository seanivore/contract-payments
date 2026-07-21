# v8.0.21 Gap Review — Angle A, Round 9

**Reviewed (full, end-to-end):** `v8_0_21_IMPLEMENT.md` (1129/1129 lines) · `v8_0_21_ADDENDUM_DESIGN.md` (25/25 lines) · `CONTRACT_PAYMENTS.md` (295/295 lines, supplementary/cross-check).
**Scope:** Slice 0 reviewed at executable/self-containment depth; Slices 1–4 reviewed at direction-completeness depth. Packet-only — no repo, no web.
**Prior round:** `v8_0_20_GAP_REVIEW_A.md` (round 8) — NARROW, six findings folded into this packet. This round: confirm/deny the folds, then re-hunt.

---

## Verdict

**READY TO BUILD.**

Zero HIGH findings. All six folds confirmed clean, no half-landings. The write-command class and the `<ANGLE_BRACKET>` class were both independently re-swept (not just trusted from the fold claims) and both close. No contradiction found between IMPLEMENT and CONTRACT_PAYMENTS. The four items above are polish — one moderate consistency gap with a contained blast radius (caught by an existing downstream check either way), one direction-naming omission matching a pattern this same round already accepted twice, two low-stakes wording/hardening notes. None block Slice 0 execution or the gate.

---

## Part 1 — Six-fold disposition

**1. CONFIRM.** Phase 0.2's Keys block now captures, guards non-empty, and UPSERTs `SUPABASE_PUBLISHABLE_KEY` in one chained command (table-form FLOOR + explicit recovery command on empty capture), and UPSERTs `SUPABASE_SECRET_KEY` from an explicit, quoted `'THE_SECRET'` substitute-me sentinel — named in-line as "the doc's hand-substitution convention," not a bare auto-sourced placeholder. Traced every `grep -m1` consumer of both keys (the signup probe, `createUser`, the `auth.js` patch-back) back to these writes; all post-date them in document order. No half-landing.

**2. CONFIRM.** The `auth.js` patch-back (Phase 0.2, close) shows the real `sed -i '' -e "s|PLACEHOLDER_SUPABASE_URL|$SUPABASE_URL|" -e "s|PLACEHOLDER_SUPABASE_PUBLISHABLE_KEY|$SUPABASE_PUBLISHABLE_KEY|" assets/js/auth.js` command, a `grep -q 'PLACEHOLDER_'` self-check that hard-exits before commit, and the commit line. The Gate (item 2) independently re-checks for a residual `PLACEHOLDER_` string on the *served* file — a second layer beyond what the fold asked for.

**3. CONFIRM.** Phase 0.2's checkpoint paragraph now explicitly names the strip-then-append UPSERT one-liner for correcting or re-running the four hand-entered values (`SUPABASE_REGION`, `SUPABASE_DB_PASS`, `ADMIN_PASS`, `SUPABASE_ACCESS_TOKEN`), distinct from the first-write heredoc: "never reuse the heredoc... instead edit each key in place with the strip-then-append UPSERT one-liner."

**4. CONFIRM.** Every value the Phase 0.3 Vercel seed re-sources now traces to a shown `.env.reference` write: `STRIPE_SECRET_KEY`/`STRIPE_PUBLISHABLE_KEY` (`THE_STRIPE_TEST_*` sentinels) + `STRIPE_WEBHOOK_SECRET` (`'pending-slice-3'` literal) + `EMAIL_FROM` (literal) all UPSERT at the Phase 0.3 checkpoint's open, before `vercel link`; `RESEND_API_KEY` at 0.5 step 3; `GOOGLE_REFRESH_TOKEN` at 0.6 step 3; `SIGNATURE_IMAGE_URL` at 0.7's close. `GOOGLE_REDIRECT_URI` is explicitly called out as the one value exempt by design (per-scope literal adds, never grep-sourced). Independent full cross-reference in Part 2 found no exception.

**5. CONFIRM.** Addendum Slice-1 inventory names **create-job flow** as its own surface alongside create-client, correctly left as an open Slice-1 design-pass call ("may resolve to a lightweight action... the Slice-1 design pass decides").

**6. CONFIRM.** Addendum Slice-3 inventory names **admin post-signing payment surface**, correctly scoped to `request-payment`/`mark-complete`, correctly left undecided (schedule-editor-doubles-as-tracker vs. a dedicated surface — "named, not decided here").

All six land clean. No half-landings.

---

## Part 2 — Fresh hunt

**Write-command class (this round's headline charge).** Built the full `grep -m1 '^KEY='` consumer list independently of the fold claims — 17 distinct keys (`ADMIN_PASS`, `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_ZONE_ID`, `CRON_SECRET`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REFRESH_TOKEN`, `PREVIEW_URL`, `RESEND_API_KEY`, `SUPABASE_ACCESS_TOKEN`, `SUPABASE_DB_PASS`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_REF`, `SUPABASE_REGION`, `SUPABASE_SECRET_KEY`, `SUPABASE_URL`, `VERCEL_CNAME_TARGET`) — and traced every one back to its write (UPSERT, mint-once, or checkpoint hand-entry). All 17 resolve, all correctly precede their first consumer in document order. Zero unresolved consumers. Class closed, independent of the fold self-report.

**`<ANGLE_BRACKET>` sweep.** Hand-classified every remaining `<…>` token in the file: literal HTML tags in the login shell (`<head>`/`<body>`/`<span>`/`<p>` — false positives from bracket-matching, not placeholders at all), URL/id-shape illustrations paired immediately with a real capture (`<ref>` in a comment describing the canonical URL shape, `<scope>` in the alias description — the actual code computes `$SCOPE` from `vercel whoami` right next to it), commented-out CLI/rollback templates (`<KEY>`/`<NAME>`/`<id>`/`<domain>`, all either `#`-prefixed or in a Rollback line), an API shape descriptor (`<base64>`), and Slice 1–4 direction prose (`<n>`/`<N>`/`<payment_request_id>`/`<job.title>`). Zero bare placeholders in a live Slice-0 command. Independently re-confirmed closed.

**Condense-pass spot check.** Cross-references section, Research-log citations, and internal phase-to-phase pointers ("Phase 0.6's mint-window note," "gate item 4," "gate items 2/3") all resolve to real content at the cited location. No dangling reference found.

**Cross-consistency, IMPLEMENT vs. CONTRACT_PAYMENTS.** Compared the SQL schema against the Data Model section field-by-field across all 9 tables, the `status`/`kind`/`trigger_type` enums against the lifecycle diagram, and the API Surface's 9-function list against `vercel.json`'s rewrite map. No contradiction. CONTRACT_PAYMENTS.md's "abridged by design" framing accounts for every field it omits (audit columns, `is_edited`, etc.).

---

## Part 3 — Gap list (ranked by derail likelihood)

### 1. [MODERATE] Phase 0.2's auth-config PATCH re-derives `$REF` from `supabase/config.toml` instead of the already-guarded `.env.reference` value — unguarded, and the doc itself flags the source as unverified

**Location:** Phase 0.2, "Auth config" block, and its Phase 0.2 Rollback line.

Both places extract the project ref via `REF=$(sed -n 's/^project_id = "\(.*\)"$/\1/p' supabase/config.toml)` with no `[ -n "$REF" ]` guard — the one credential-adjacent extraction in the document that skips the guard pattern applied everywhere else (`SUPABASE_REF` itself, `ZONE`, `ACCOUNT`, `FOLDER_ID`, `PUB`, `TARGET` are all guarded non-empty with a hard-exit + recovery message). Compounding it: the `supabase link` step's own comment already flags this exact value as unverified — "verify the config.toml key at execution" — so the one spot using an admittedly-unverified extraction is also the one spot with no fallback. An unmatched `sed` pattern silently yields an empty `$REF`, producing `.../projects//config/auth` — not the clean "X missing" failure the rest of the document trains a builder to expect.

Impact is contained, not gate-blocking: the signup-probe verification immediately after this block is already a *behavioral* check (required regardless, per landmine 21 — a PATCH 200 doesn't prove the field took), and it would independently catch a no-op PATCH. So this doesn't silently pass the gate — it just fails less legibly than every other guarded value in the packet, and it sits on a destructive path too (Rollback's `projects delete "$REF"`).

**Fix:** source `REF` from `.env.reference` at both call sites instead (`REF=$(grep -m1 '^SUPABASE_REF=' .env.reference | cut -d= -f2-)`) — it's already captured and guarded there in the block immediately above. If `config.toml` is kept deliberately as a second-source cross-check, add the same `[ -n "$REF" ] || { echo "..."; exit 1; }` guard used everywhere else instead.

### 2. [LOW-MODERATE, direction-level] Design addendum's Slice-1 surface inventory doesn't name `reset-client-password`

**Location:** `v8_0_21_ADDENDUM_DESIGN.md`, Surfaces inventory, Slice 1 bullet.

Same shape as folds 5 and 6: IMPLEMENT's Slice-1 direction text names `reset-client-password` as its own admin-gated action with a distinct UI requirement ("new temp password shown once," matching create-client's reveal pattern) and its own rewrite-map entry ("add `/api/auth/reset-client-password` to the rewrite map") — but the addendum's inventory only names create-client's reveal, not this sibling. Direction-only is still correct here; only the naming is missing.

**Fix:** one clause on the create-client bullet — e.g. "(and its `reset-client-password` sibling — same one-time-reveal pattern, admin-triggered from the client detail view)" — or a standalone mention. Same resolution shape folds 5/6 already used: name it, let the Slice-1 pass decide the surface.

### 3. [LOW, wording] Phase 0.3 comment groups already-recorded values under "as minted"

**Location:** Phase 0.3, env-seeding comment block ("Plus later, as minted: ... `STRIPE_SECRET_KEY` + `STRIPE_PUBLISHABLE_KEY` ... `STRIPE_WEBHOOK_SECRET` ... `EMAIL_FROM`").

These four are actually written to `.env.reference` at the very top of Phase 0.3, before `vercel link` — they aren't "minted later" the way `GOOGLE_REFRESH_TOKEN` (doesn't exist until an OAuth round-trip in 0.6) or `SIGNATURE_IMAGE_URL` (doesn't exist as a served asset until 0.7's upload) are. No functional effect — the checkpoint text already says Stripe env is "defer-safe within Slice 0," nothing reads it until Slice 1 — but the wording could nudge a builder into an unnecessary second Vercel-seeding pass for values already sitting in `.env.reference` at wave-1 time.

**Fix:** split the comment list — Stripe keys/`EMAIL_FROM`/webhook-placeholder are "already recorded, seed now or with the batch" vs. the genuinely deferred three.

### 4. [LOW, optional hardening] No prefix guard on the Stripe TEST keys before they're seeded to all three Vercel scopes

**Location:** Phase 0.3 checkpoint, Stripe key retrieval.

Nothing checks `$STRIPE_SECRET_KEY` starts with `sk_test_` (and publishable with `pk_test_`) before the UPSERT. Locked decision 12 is explicit that only test keys belong in Preview/Dev scope before go-live; a checkpoint mis-click into live-mode keys would ship silently into all three scopes. Not a self-containment defect — optional hardening, cheap to add given the guard idiom is already established everywhere else.

---

## "If you fix one thing"

**#1 — the `config.toml` `$REF` extraction.** It's the single spot in the document that breaks the guard discipline the rest of the packet applies without exception, and it sits on a destructive path (Rollback's `projects delete`) as well as the auth-config PATCH. Low probability of firing, but after 8 rounds spent training a builder to expect one specific failure shape ("X missing — exit 1"), this is the one place they'd hit a different one.
