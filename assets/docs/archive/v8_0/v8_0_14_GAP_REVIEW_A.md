# v8.0.14 Gap Review A — Round 5

**Reviewed (full read, no repo/web access, as instructed)**: `v8_0_14_IMPLEMENT.md` (1031 lines) · `v8_0_14_ADDENDUM_DESIGN.md` (25 lines) · `CONTRACT_PAYMENTS.md` (295 lines).
**Round context**: round 5 of Angle A. Round 4 (v8.0.12) returned NEEDS ANOTHER PASS (NARROW) on 1 MEDIUM + 5 LOW + 7 noted — all six dispositioned below.

**Bottom line on the value lens**: Slice 0 is executable start-to-finish from this packet with the fixes below — none require rethinking an approach, each is a missing guard/line/cross-reference. The admin→negotiate→sign→pay direction across Slices 1–4 is coherent and appropriately deferred; the one real design-coherence question (#5 below) belongs at Slice 2, not Slice 0.

---

    Verdict

    NEEDS ANOTHER PASS (NARROW) — one MEDIUM (a residual, unenforced landmine-25 corollary) plus four LOW-severity, single-line fixes. Nothing here touches a locked decision or requires re-architecture; fold these and this should close.

---

## Part 1 — Disposition confirm/deny

**1. [was M1 — block-atomicity + append-only poisoning] — CONFIRM (narrow), with a residual gap surfaced in Part 2**
The four named blocks are each genuinely single, chained commands now: Phase 0.4's zone lookup→guard→record→CNAME-loop (line 752), Phase 0.5's account lookup→guard→record→destination-list (line 815), Phase 0.6's folder-create (line 895), and Phase 0.7's upload (line 940) all match "lookup → guard → record → consume in one shell." The two named `.env.reference` records (`CLOUDFLARE_ZONE_ID` line 755, `CLOUDFLARE_ACCOUNT_ID` line 818) both carry the `[ -n "$X" ] && [ "$X" != null ]` guard exactly as described. That specific claim is accurate — confirmed.
But the disposition's own deny-triggers are independently tripped elsewhere in the same surface: "any value-bearing `>> .env.reference` append is unguarded" is true of the GOOGLE/R2 copy-lines (Part 2 #2), and "a re-mint could shadow an earlier record under first-match `grep -m1`" is true of *every* append in Phase 0.3–0.7 (Part 2 #1) — landmine 25's corollary (c), "edit-in-place-on-re-mint," is stated in the ledger but never demonstrated anywhere it would apply. The four named blocks pass; the disposition as a whole isn't fully closeable until Part 2 #1 is fixed.

**2. [was L1 — foreign-.env quoting] — CONFIRM**
Both copy lines (Phase 0.3 line 687 GOOGLE, Phase 0.7 line 933 R2) carry the assert-unquoted guard exactly as described (lines 692, 936), checking `grep -qE '^KEY="'` and exiting loud. Matches the disposition text.

**3. [was L4 — signature URL] — CONFIRM**
Phase 0.7's Verification (line 948) states the browser-UA 200 proves serving only, points at `.agents/CDN_GUIDE.md`'s block-rule scope to read at execution, and names the R2/Supabase fallback hosts, with definitive proof deferred to Slice 2's first `replaceImage`. Exact match.

**4. [was L2 — Phase 0.8 vs 0.2] — CONFIRM**
Phase 0.8 (line 953) opens "Finalize by hand," states the file exists since 0.2, says "do NOT recreate it," and names all seven machine-appended keys explicitly. Phase 0.2's own text (line 424) reciprocally confirms "`.env.reference` starts here in 0.2; Phase 0.8 finalizes it, it doesn't create it" — the two phases agree with each other. Exact match, no drift between the two references.

**5. [was L3 firing matrix + L5 Stripe keys] — CONFIRM**
The `request-payment` action (line 978, cross-referenced in `CONTRACT_PAYMENTS.md` line 183) fires `trigger_type='manual'` rows. Checked against the schema's CHECK constraint (line 567: `trigger_type in ('date','manual')`): both enum values now have a firing path — cron for `date`, this action for `manual` — no orphaned case. The cron's fire+remind verb is consistent across four independent mentions: `vercel.json`'s comment (line 125), `health.ts`'s comment (line 199), the Slice 3 narrative (line 978), and `CONTRACT_PAYMENTS.md` (line 189). The Stripe TEST-key retrieval is pinned to the Phase 0.3 checkpoint (line 662). All three sub-claims verified.

**6. [7 noted items] — CONFIRM all seven**
Checked each against source text: the NOT-DEFERRABLE cost clause (line 556), the stale-agree design-pass framing (line 974), all three `CONTRACT_PAYMENTS.md` nits (JWT-timing footnote line 192, section-CRUD annotation line 183, file-layout wording line 215), the Email-Routing-Rules URL in the Research log (line 1017), `<REF>`'s re-sourcing via `config.toml` (lines 430, 444, 657) and `VERCEL_CNAME_TARGET`'s guarded re-source (line 756), and the Slice-4 legacy-job entry path (line 980). All present and worded as described.

---

## Part 2 — Fresh findings, ranked by likelihood to derail

**1. [MEDIUM] Landmine 25's corollary (c) — "edit-in-place-on-re-mint" — has no implementation anywhere it would be needed**
*Location*: every value-bearing `.env.reference` write in Phase 0.3–0.7 — `VERCEL_CNAME_TARGET` (line 736), `CRON_SECRET`/`EMAIL_INBOUND_SECRET` (line 682), the GOOGLE copy (line 687), `CLOUDFLARE_ZONE_ID` (line 755), `CLOUDFLARE_ACCOUNT_ID` (line 818), the R2 copy (line 933), `GOOGLE_APP_FOLDER_ID` (line 904).
*What's missing*: landmine 25 (line 1010) claims a re-mint "must REPLACE the key's line in place, never append a duplicate" — but every write above is a bare `>>` append with no existence check. If any phase needs re-running after a partial failure (realistic — e.g., Phase 0.6's folder-create succeeds and writes `GOOGLE_APP_FOLDER_ID`, then a later unrelated step in the same sequence fails, and the phase gets re-run from the top), the second write appends a duplicate key. `grep -m1` reads first-match, so every downstream consumer silently keeps reading the first — possibly now-stale or orphaned — value forever. This is quieter and harder to catch than the empty-var case landmine 25 was built for, because nothing errors; it just silently uses the wrong value.
*Fix*: one canonical upsert pattern, pointed to from every append:
```bash
grep -q '^KEY=' .env.reference && sed -i '' "s|^KEY=.*|KEY=$VALUE|" .env.reference || printf 'KEY=%s\n' "$VALUE" >> .env.reference
```
(`sed -i ''` — the empty-string backup arg — is the BSD/macOS form; this machine is zsh-default per Phase 0.3's "preview dev" note, almost certainly macOS, and a GNU-style `sed -i 's/…/…/'` would either error or silently target the wrong argument.) At minimum, add one line to landmine 25: before re-running any credential block, grep `.env.reference` for the key first — if present, stop and ask Sean rather than re-appending.

**2. [LOW] The GOOGLE and R2 copy-into-`.env.reference` lines are unguarded for existence, only for quoting**
*Location*: Phase 0.3 line 687, Phase 0.7 line 933.
*What's missing*: disposition #2 fixed the quoting risk, but the grep can also just find nothing — if the source `.env`'s key spelling has drifted since the "verified present 2026-07-20" check, the copy is a silent no-op and `.env.reference` gains zero lines for that key. Pre-flight (lines 54–58) only asserts the source *file* exists (`test -f`), never that it contains these exact keys. Nothing downstream catches the resulting empty `$GOOGLE_CLIENT_ID`/`$R2_BUCKET_NAME` before Phase 0.6's OAuth mint or Phase 0.7's `aws s3 cp` consumes it — the identical failure class the v8.0.11→v8.0.12 fold already fixed once (empty `client_id` → `invalid_client`), reopened through a different door.
*Fix*: assert the line count right after each copy:
```bash
[ "$(grep -cE '^GOOGLE_(CLIENT_ID|CLIENT_SECRET)=' .env.reference)" -eq 2 ] || { echo "GOOGLE copy incomplete — check source .env key names"; exit 1; }
```
(same for `R2_(ACCOUNT_ID|BUCKET_NAME)`, expecting 2).

**3. [LOW] Phase 0.3's Vercel env-seed spells out all 3 scopes for `SUPABASE_URL` but only 1 of 3 for `CRON_SECRET`**
*Location*: lines 700–704.
*What's missing*: `SUPABASE_URL` gets three explicit lines (production / preview dev / development). `CRON_SECRET` gets one explicit line (production only, line 704), then "same three-line pattern for: …" as prose covering ten more variables. `CRON_SECRET` is the one this doc has already been burned on — landmine 8 says an empty `CRON_SECRET` in a scope is "silently inert (bit Everlastings)" — and Phase 0.3's own verification tests the cron auth against the *preview* deployment. If "same pattern" gets under-applied and `CRON_SECRET` only lands in `production`, the gate's own verification 401s for the wrong reason, in the one area the doc is most defensive about elsewhere.
*Fix*: spell out all three `CRON_SECRET` lines explicitly, matching the `SUPABASE_URL` treatment, rather than leaving it to the "same pattern" comment.

**4. [LOW] `--region <REGION>` in Phase 0.2's `projects create` is a bare, unresolved placeholder**
*Location*: line 428.
*What's missing*: "region" is checkpoint item 1 (line 424 lists the five checkpoint items), but the record-then-source list right below it names only `SUPABASE_DB_PASS`, `ADMIN_PASS`, `SUPABASE_ACCESS_TOKEN` — region never gets written to `.env.reference`, and the command has no "substitute the real value" instruction the way `THE_TARGET` gets in Phase 0.3 (line 736). This is landmine 25's own named failure mode — "a bare `<ANGLE_BRACKET>` placeholder is the same trap wearing a 'paste it here' costume" — applied to itself.
*Fix*: add `SUPABASE_REGION` to the record-then-source list and re-source it inline like `DB_PASS`:
```bash
REGION=$(grep -m1 '^SUPABASE_REGION=' .env.reference | cut -d= -f2-); DB_PASS=$(grep -m1 '^SUPABASE_DB_PASS=' .env.reference | cut -d= -f2-); supabase projects create contract-payments --org-id tbehcmaddjhffderojlj --region "$REGION" --db-password "$DB_PASS"
```

**5. [LOW] The design addendum's PDF-viewer carry-forward note has no corresponding surface in either architecture doc**
*Location*: `v8_0_14_ADDENDUM_DESIGN.md`, Carry-forward notes ("PDF viewer (pdfjs-dist) and its chrome will be restyled, not ported").
*What's missing*: this assumes a custom in-app PDF-rendering component is part of v8, but neither `IMPLEMENT.md` nor `CONTRACT_PAYMENTS.md` establishes one — the `documents` API's `get` action (`CONTRACT_PAYMENTS.md` line 185) only returns "a short-lived signed Storage URL," with nothing about embedding `pdfjs-dist` versus opening the signed URL and letting the browser handle it. The client's "review + typed-name signature" step (`IMPLEMENT.md` line 976) needs *some* reading experience, so this note may be load-bearing rather than stale — but it's genuinely undetermined from the packet which.
*Fix*: pin this at Slice 2 detailing — either add a `pdfjs-dist` reviewer to the addendum's Slice 2 surfaces list with a stated reason (inline annotation during review, etc.), or drop the carry-forward note if a signed-URL-in-new-tab is sufficient.

**6. [NOTED] `CONTRACT_PAYMENTS.md`'s "Sends in the flow" list omits the payment-request email itself**
*Location*: line 207. Lists "payment reminders (cron)" and "completion payment request w/ balance PDF" but not the general/first payment-request notification (fired by the signing transition, the cron's date-fire, or the new `request-payment` action) — a gap in an otherwise-comprehensive summary. Fix: add a line for it.

**7. [NOTED] Signing-transition auto-fire vs. the fired row's own `trigger_type` — worth a name on the Slice 2/3 design-pass punch list**
*Location*: `IMPLEMENT.md` line 976 ("the signed transition also fires the first payment"). The doc already flags the deposit-vs-position divergence as a deliberate open question for this mechanism; worth adding one more: if the first-by-position row has `trigger_type='date'` with a future `due_date`, does the signing transition fire it early (superseding the date), or wait? Same treatment as the deposit/position note — a named input, not a Slice-0 gap.

---

## Cross-consistency check (IMPLEMENT.md ↔ CONTRACT_PAYMENTS.md)

Checked line-by-line: the 9-table data model (types, CHECK-constraint enums, FK structure), the 9-function API surface and action names, the 8-status job lifecycle diagram, the file structure, and the locked-decisions summary all match exactly — no contradictions found. The only misses are #5 (addendum vs. architecture, above) and #6 (the Sends-list gap, above), both documentation completeness rather than actual conflicts.

---

## If you fix one thing

**#1 — give `.env.reference` writes a real upsert, not a bare append.** It's the one gap that's systemic (touches every credential in Slice 0, not one phase), ties directly to this round's own MEDIUM, and fails silently rather than loudly — the worst combination for a build that otherwise guards everything else this carefully.

---

## Verdict

**NEEDS ANOTHER PASS (NARROW)** — one MEDIUM (a residual, unenforced landmine-25 corollary) plus four LOW-severity, single-line fixes. Nothing here touches a locked decision or requires re-architecture; fold these and this should close.
