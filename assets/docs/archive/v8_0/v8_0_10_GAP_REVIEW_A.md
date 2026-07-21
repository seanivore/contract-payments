# v8.0.10 Gap Review — Angle A, Round 3

**Date**: 2026-07-20 · **Reviewer**: fresh instance, no memory of rounds 1–2 (per this round's own instruction) · **Packet**: `v8_0_10_IMPLEMENT.md` (958 ln) + `v8_0_10_ADDENDUM_DESIGN.md` (25 ln) + `CONTRACT_PAYMENTS.md` (296 ln), read in full — no repo, no web
**Verdict**: **NEEDS ANOTHER PASS (NARROW)**

---

    NEEDS ANOTHER PASS (NARROW). Six of seven folds confirmed closed clean. Fold 2 denies: the $CLOUDFLARE_API_TOKEN reasoning itself is correct, but Phase 0.6 (Google OAuth) and Phase 0.7 (R2 signature upload) both consume credentials that are explicitly recorded to .env.reference via bare <ANGLE_BRACKET> placeholders instead of the inline-grep pattern used everywhere else — which directly contradicts the round's own "packet-wide" claim. That's the fix-one-thing.

---

## If you fix one thing

Phase 0.6 and Phase 0.7 don't actually get the "packet-wide inline-source" treatment the v8.0.10 header claims for them. `GOOGLE_REFRESH_TOKEN` / `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` (Phase 0.6) and `R2_ACCOUNT_ID` / `R2_BUCKET_NAME` (Phase 0.7) are each explicitly stated to be recorded into `.env.reference`, but every command that consumes them uses a bare `<ANGLE_BRACKET>` placeholder instead of the `$(grep -m1 '^KEY=' .env.reference | cut -d= -f2-)` pattern used for every other credential in the doc. Phase 0.6's own Verification block proves the doc *knows* about the cross-tool-call problem right there — it re-mints `$ACCESS` specifically because "`$ACCESS` from the folder-create block is a different tool-call by now" — but doesn't extend that same care to the three values feeding that mint. Full detail: Gap 1.

---

## Fold dispositions (round 2 → round 3)

1. **CONFIRM** — closed. `$DB_PASS` (create/link/db push), `$SUPABASE_ACCESS_TOKEN` (auth PATCH), the signup-probe `$SUPABASE_URL`/`$SUPABASE_PUBLISHABLE_KEY`, and the admin-script env (`SUPABASE_URL`/`SUPABASE_SECRET_KEY`/`ADMIN_PASS`) are all inline-sourced from `.env.reference` in the same command. The Phase 0.2 checkpoint states record-then-source ordering; landmine 25 generalizes the rule.

2. **DENY** — the round's claim was that `$CLOUDFLARE_API_TOKEN` needs no inline-sourcing because it's profile-exported, and that specific claim is correct: `~/.zshrc` export, persists into every tool-call shell, presence-guard described at Pre-flight. But the round explicitly asked to deny if any session-minted var is still consumed later without inline-sourcing — and one is. Phase 0.6's `GOOGLE_REFRESH_TOKEN` (captured live at step 3, an unambiguous session-mint) is consumed in a later, separately-acknowledged tool-call via a bare placeholder, not sourced from `.env.reference` the way everything else is. See Gap 1.

3. **CONFIRM** — closed. No document claims a continuous `discount ≤ total` CHECK anywhere; the SQL carries only independent non-negativity checks on `total_cents` and `discount_cents`; the signing-activation / schedule-sum-invariant story is consistent across `CONTRACT_PAYMENTS.md`'s Data Model, the migration comment, and the Slice-1 narrative.

4. **CONFIRM** — closed. `SUPABASE_PUBLISHABLE_KEY` is absent from the Phase 0.3 Vercel-seed list (with the no-consumer rationale spelled out inline), present in `.example.env`'s inventory, and `CONTRACT_PAYMENTS.md`'s quick-reference table tags it "local record only." All three agree.

5. **CONFIRM** — closed. The Slice-1 narrative names the DELETE exception explicitly (a hard-deleted row has no `pending_review_by` to carry, so `events` + the notification email ride the review path instead) and assigns the soft-delete option to the Slice-2 design pass as a deliberate choice, not an accident.

6. **CONFIRM** — closed. The migration comment documents the asymmetry, and the SQL itself backs it up: `contract_sections` carries no `unique(job_id, position)`, `payment_requests` does. Prose and schema agree.

7. **CONFIRM** — closed. Slice 2's narrative names the position-vs-deposit divergence explicitly and assigns its resolution to the Slice-1 design pass (either pin the booking payment to position 1, or have the fire-query prefer `kind='deposit'`).

---

## Ranked gaps

### Gap 1 — MEDIUM — Phase 0.6 / Phase 0.7: credentials recorded to `.env.reference`, never read back from it

**Where**: Phase 0.6 — both `ACCESS=$(curl ... refresh_token=<GOOGLE_REFRESH_TOKEN>&client_id=<GOOGLE_CLIENT_ID>&client_secret=<GOOGLE_CLIENT_SECRET> ...)` blocks (the initial mint under the `GOOGLE_APP_FOLDER_ID` step, and the re-mint under **Verification**). Phase 0.7 — the `aws s3 cp ... s3://<R2_BUCKET>/... --endpoint-url "https://<R2_ACCOUNT_ID>..."` upload command and its Rollback line.

**What's missing**: every other credential in Slice 0 — `DB_PASS`, `SUPABASE_ACCESS_TOKEN`, `SUPABASE_URL`/`PUBLISHABLE_KEY`, `CRON_SECRET`, `EMAIL_INBOUND_SECRET`, `RESEND_API_KEY`, `CLOUDFLARE_ZONE_ID`/`ACCOUNT_ID` — gets `$(grep -m1 '^KEY=' .env.reference | cut -d= -f2-)` at point of use, precisely because a fresh tool-call's shell doesn't retain a prior tool-call's exports (landmine 25). `GOOGLE_REFRESH_TOKEN` (session-minted at Phase 0.6 step 3 — "copy the refresh token → `.env.reference` + `vercel env add`"), `GOOGLE_CLIENT_ID`/`GOOGLE_CLIENT_SECRET`, and `R2_ACCOUNT_ID`/`R2_BUCKET_NAME` (Phase 0.7: "record both into `.env.reference`") are each stated to land there too — but every command consuming them uses a bare placeholder instead. Small bonus defect riding along: Phase 0.7's own comment names the source key `R2_BUCKET_NAME`, but the command references `<R2_BUCKET>` — the doc doesn't even agree with itself on what to call it.

**Fix**: apply the established pattern at both mint sites in Phase 0.6 and the upload/rollback commands in Phase 0.7:
```bash
GOOGLE_REFRESH_TOKEN=$(grep -m1 '^GOOGLE_REFRESH_TOKEN=' .env.reference | cut -d= -f2-)
GOOGLE_CLIENT_ID=$(grep -m1 '^GOOGLE_CLIENT_ID=' .env.reference | cut -d= -f2-)
GOOGLE_CLIENT_SECRET=$(grep -m1 '^GOOGLE_CLIENT_SECRET=' .env.reference | cut -d= -f2-)
ACCESS=$(curl -s -X POST "https://oauth2.googleapis.com/token" \
  -d "grant_type=refresh_token&refresh_token=$GOOGLE_REFRESH_TOKEN&client_id=$GOOGLE_CLIENT_ID&client_secret=$GOOGLE_CLIENT_SECRET" | jq -r '.access_token')
```
and reconcile the Phase 0.7 comment/command on one key name (`R2_BUCKET_NAME`, matching the source `.env` file) before applying the same `$(grep ...)` treatment there.

### Gap 2 — LOW — Phase 0.5's plain-forward routing rule has no runnable command

**Where**: "Slice 0 routing rule: PLAIN FORWARD — `sean@contract.august.style` → `sean@august.style` (dashboard or rules API)."

**What's missing**: every other Cloudflare Email Routing step in this phase is fully specified — the subdomain-add is explicitly called out as "dashboard-only... ~30s," the destination-address list/add has concrete curls. This one line offers two options and gives a command for neither.

**Fix**: confirm whether Cloudflare's Email Routing Rules API can create this forward rule; if so, add the curl the way every other step in this phase has one. If not (or if unverified), mark it dashboard-only like the subdomain-add step, so a fresh builder isn't left choosing between two paths with a command for neither.

### Gap 3 — LOW, needs-verification — `payment_requests.position` doesn't get the reorder-safety note `contract_sections.position` got

**Where**: Phase 0.2 SQL — `payment_requests` carries `unique(job_id, position)`; `contract_sections` deliberately doesn't, with an inline comment explaining why.

**What's missing**: the design addendum says schedule rows are "editable in any order," which may or may not include position-swapping. If the Slice-1 payment-schedule editor ever lets the admin reorder milestone rows, a naive two-step `UPDATE` sequence transiently collides with the unique constraint. Nothing flags this for the Slice-1 design pass the way the parallel `contract_sections` case was flagged — it's the one asymmetric-position table that didn't get the "will this bite reordering" pass.

**Fix**: either a one-line comment on the `payment_requests` migration (deferred-constraint note, or an explicit "position is creation-order only, never user-reordered"), or add it to the existing list of Slice-1 design-pass inputs alongside the other three items that already got that treatment.

### Gap 4 — LOW — `CLOUDFLARE_API_TOKEN`'s presence-guard is described, not written

**Where**: Pre-flight's `[ -n "$CLOUDFLARE_API_TOKEN" ] || { echo "..."; exit 1; }` line vs. Phase 0.4/0.5's actual command blocks.

**What's missing**: the guard is introduced as "cheap... at first use anyway," but doesn't appear as a literal line anywhere Phase 0.4 or 0.5 actually spends the token.

**Fix**: paste it as the first line of Phase 0.4's zone-lookup block, or reframe the Pre-flight mention as an available pattern rather than something already placed.

### Gap 5 — LOW — Phase 0.3's env-seed worked examples mix sourcing styles under one label

**Where**: the `SUPABASE_URL` three-scope example (bare `<value>`) sits immediately above the `CRON_SECRET` example (`$(grep -m1 ...)`), both introduced as "the same three-line pattern."

**What's missing**: which style the remaining vars in that "same pattern" list (`SUPABASE_SECRET_KEY`, `GOOGLE_CLIENT_ID`/`SECRET`, etc.) should follow isn't stated outright — the two shown examples don't source their value the same way, so "same pattern" is ambiguous between "same 3-scope shape" and "same 3-scope shape plus grep-sourcing."

**Fix**: pick the grep-sourced version as canonical (consistent with the rest of the doc), or note explicitly that `SUPABASE_URL`/`DB_PASS`-class values are checkpoint-immediate and exempt.

---

## Smaller items (noted, not ranked)

- **`/pay?pr=<id>` auth requirement is unstated.** `CONTRACT_PAYMENTS.md`'s "every request... carries a Supabase JWT" implies the client needs an active session to reach checkout, but nothing says whether an emailed payment link is meant to carry the client straight through, or can dead-end at a login wall on an expired session — worth a line in the Slice-3 direction given the review's own least-friction bar.
- **`sign · status`** (`CONTRACT_PAYMENTS.md`'s API surface: "standalone: triggers PDF regen + email") is named but never explained anywhere in IMPLEMENT's Slice-2 narrative — what triggers it, and why it's separate from `sign` itself.
- **Subagent groupings** sequences Phase 0.7 after Phase 0.4 ("need the live domain"), but 0.7 only touches the independent `cdn.august.style` — no actual dependency on `contract.august.style`/`dev.contract.august.style` DNS. It could run alongside 0.2 / 0.5-prep / 0.6-prep instead.
- Pre-flight says "three Slice 0 steps read files from OTHER repos" then lists four `test`/`aws configure` checks — cosmetic miscount only.

---

## Verdict rationale

Six of seven round-2 folds land exactly as claimed. The seventh (#2) only half-lands: the profile-vs-session reasoning is correct where it was applied, but the packet-wide sweep this round's own header claims — the thing round 3 was specifically asked to re-verify — has two live exceptions, Phase 0.6 and Phase 0.7, both in the exact failure mode landmine 25 exists to prevent. That's a narrow, mechanically-fixable defect (same three-line pattern, two more places) rather than a structural one. The design addendum's standing mandates check out against the actual Phase 0.1 code (every CSS token is consumed, none hardcoded below the `:root` block; the login shell's error state is real and wired). Nothing else in Slice 0's schema, RLS posture, API surface, or gate turned up a comparable issue, and Slices 1–4's direction holds together against the data model with no unresolved contradiction between `CONTRACT_PAYMENTS.md` and the IMPLEMENT.

**NEEDS ANOTHER PASS (NARROW)**
