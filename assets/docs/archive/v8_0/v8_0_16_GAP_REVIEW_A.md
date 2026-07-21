# v8.0.16 — Gap Review A, Round 6

**Reviewer**: cold read, fresh instance — packet only, no repo, no web, no memory of rounds 1–5.
**Read in full**: `v8_0_16_IMPLEMENT.md` (1051 lines) · `v8_0_16_ADDENDUM_DESIGN.md` (25 lines) · `CONTRACT_PAYMENTS.md` (296 lines) — every phase, the full migration SQL, the full landmines ledger, the research log, and both non-IMPLEMENT docs read end-to-end for cross-consistency, not sampled.
**Scope applied**: Slice 0 held to exclusively-executable self-containment; Slices 1–4 held to direction/completeness only (missing build-depth there is not a finding); locked decisions and the 25 landmines treated as settled and not re-litigated.

**Verdict: NEEDS ANOTHER PASS (NARROW)**

---

    Verdict: NEEDS ANOTHER PASS (NARROW). All six round-5 dispositions confirm clean. But there's a live one: <REF> in Phase 0.2's supabase link --project-ref <REF> is never captured — it's the exact bug class <REGION> got fixed for this same version, two lines above it, and it recurs again at the api-keys --project-ref <REF> step right after. Two more of the same shape turned up on the fresh hunt: a bare <preview> in Phase 0.3's own verification block (and Phase 0.4, which would make it resolve, runs after Phase 0.3), and VERCEL_CNAME_TARGET's upsert has no guard against silently writing the literal placeholder string into .env.reference if the substitution gets skipped.

---

## If you fix one thing

Phase 0.2: `supabase link --project-ref <REF> -p "$DB_PASS"`. `<REF>` is never captured anywhere — it's a bare placeholder sitting in a live (not commented-out) command, two lines below the `$REGION`/`$DB_PASS` inline-sourcing that this exact version just fixed for the identical failure mode. Everything in Phase 0.2 past that line, and everything in Slice 0 after it, depends on being linked to the right Supabase project.

---

## Disposition confirm/deny (round 5's six treatments)

### 1. [was MEDIUM] Every value-bearing `.env.reference` write is re-run-safe (upsert vs. mint-once) — **CONFIRM**

Verified all seven sites directly against their actual command text, not the summary:

| Site                                   | Phase | Line | Form                                     | Correct?                          |
| -------------------------------------- | ----- | ---- | ---------------------------------------- | --------------------------------- |
| `CRON_SECRET` / `EMAIL_INBOUND_SECRET` | 0.3   | 688  | mint-once (`grep -q …                    |                                   | printf … >>`) | ✓ |
| GOOGLE copy                            | 0.3   | 694  | upsert (strip → `.tmp` → `mv`)           | ✓                                 |
| `VERCEL_CNAME_TARGET`                  | 0.3   | 751  | upsert                                   | ✓ mechanically — see caveat below |
| `CLOUDFLARE_ZONE_ID`                   | 0.4   | 770  | upsert, guarded non-empty/non-null first | ✓                                 |
| `CLOUDFLARE_ACCOUNT_ID`                | 0.5   | 833  | upsert, guarded first                    | ✓                                 |
| `GOOGLE_APP_FOLDER_ID`                 | 0.6   | 919  | upsert, guarded first                    | ✓                                 |
| R2 copy                                | 0.7   | 949  | upsert                                   | ✓                                 |

None of the four deny conditions trigger anywhere: no bare unconditional `>>` survivors, the one randomly-minted pair correctly uses mint-once (not upsert) so a re-run can't drift from already-seeded Vercel scopes, `.env.reference.tmp` is covered by the broadened `.env.reference*` gitignore line from Phase 0.1, and every upsert reads `.env.reference` inside the `{ }` and writes the *different* file `.env.reference.tmp` before `mv` — never truncating the file it's reading.

**Caveat, not a deny**: the upsert *mechanism* on `VERCEL_CNAME_TARGET` is sound — but the value it upserts has no capture mechanism at all (see Gap #3). That's a value-sourcing problem, not a re-run-safety problem, so it doesn't contradict this disposition's specific claim — it's just sitting right next to it.

### 2. [was LOW] Copy existence-count guards — **CONFIRM**

`GOOGLE_(CLIENT_ID|CLIENT_SECRET)` (line 697) and `R2_(ACCOUNT_ID|BUCKET_NAME)` (line 952) both assert `-eq 2` and exit loud on mismatch, worded identically. Both sit alongside their pre-existing unquoted-value assert (lines 702 and 955), unchanged.

### 3. [was LOW] `CRON_SECRET` seeded to all three scopes explicitly — **CONFIRM**

Three separate `vercel env add CRON_SECRET production` / `preview dev` / `development` lines (714–716), matching the `SUPABASE_URL` treatment. Confirmed absent from the "same three-line pattern for:" prose list at 720–738 — it isn't riding on an implied pattern, it has its own written-out block.

### 4. [was LOW] `SUPABASE_REGION` recorded-then-sourced, no bare `<REGION>` — **CONFIRM, but the fold note oversold it**

Checkpoint item (1) requires a region *slug* ("`us-east-1`, not a friendly name, or `projects create` fails") and line 428 sources it inline. This part is real.

But v8.0.16's own fold note claims "landmine-25's own `<ANGLE_BRACKET>` failure mode closed on itself" — it didn't. The identical failure mode is still open two lines later in the same fenced block (`<REF>`, line 430) and again in the very next paragraph (`<REF>`, line 440). See Gap #1.

### 5. [was LOW] Addendum names the pdfjs choice as a Slice-2 input — **CONFIRM**

Both places the disposition claims: the Surfaces-inventory Slice-2 line and the Carry-forward note. Cross-checked against `CONTRACT_PAYMENTS.md`'s Document Pipeline section and IMPLEMENT's own Slice 2 direction text — neither commits to a viewer choice either, so there's no contradiction hiding underneath this one.

### 6. [the 2 noted items] — **CONFIRM, both**

- `CONTRACT_PAYMENTS.md` line 207's "Sends in the flow" list carries "payment request (fired on signing, by the cron's `date`-trigger fire, or the admin `request-payment` action)" as its own item, distinct from "payment reminders (cron)" and "completion payment request w/ balance PDF."
- IMPLEMENT's Slice 2 text (line 995) names both the deposit-vs-position divergence *and* the second question — whether a `trigger_type='date'` first-by-position row fires early at signing or waits for the cron — as named, undecided design-pass inputs, not resolved through the fold.

---

## Gap list (ranked by derail likelihood)

### 1. [HIGH] Phase 0.2 — bare `<REF>` placeholder, twice, never captured

`supabase link --project-ref <REF> -p "$DB_PASS"` (line 430) is a live command in the same fenced block as the just-fixed `$REGION`/`$DB_PASS` inline-sourcing, so it reads like it belongs to the same auto-sourced pattern — it doesn't. `<REF>` only exists in the stdout of the preceding `supabase projects create` call (line 428); it's never written to `.env.reference`, never parsed into a variable, never chained into the same command. Run literally, this line fails outright. Even a human reading carefully gets no instruction to substitute — unlike Gap #3 below, nothing here says "fill this in."

It recurs immediately after the migration SQL: `supabase projects api-keys --project-ref <REF>` (line 440) has the identical bare placeholder. By that point `config.toml` would actually have `project_id` populated (assuming `link` somehow succeeded) — the fix used two paragraphs later for the Auth-config PATCH (`REF=$(sed -n 's/^project_id = "\(.*\)"$/\1/p' supabase/config.toml)`, line 444) and for the Rollback line (657) would work here too. It's just not applied at either of the two places that actually need it first.

**Fix**: capture `REF` the moment `create` returns, chained into the same command that records it — mirroring how `CLOUDFLARE_ZONE_ID`/`CLOUDFLARE_ACCOUNT_ID`/`GOOGLE_APP_FOLDER_ID` are captured via `curl | jq -r` + guard + upsert (e.g. `supabase projects create … --output json | jq -r '.id'`, if the CLI supports structured output here — needs-verification, not established in this packet). At minimum, give this line the same explicit "read the output above, substitute before running" treatment `VERCEL_CNAME_TARGET` gets, so it doesn't look like it belongs to the auto-sourced pattern around it when it doesn't.

### 2. [HIGH] Phase 0.3 — bare `<preview>` in "First deploy" verification, and the likely reading isn't live yet anyway

The verification block after `git push origin dev` (line 755) uses `<preview>` three times — `curl -s https://<preview>/api/auth/me`, the `CRON_SECRET`-gated health check, and the `.vercelignore` 404 check — without ever stating what it resolves to or how to get it.

Worse than an undefined placeholder: per the Subagent-groupings note (line 977), **Phase 0.4 (DNS) runs after Phase 0.3**, and Phase 0.6 independently states `dev.contract.august.style` is only "live from Phase 0.3/0.4" (line 903) — meaning at the point Phase 0.3's own verification runs, the custom domain most likely doesn't resolve yet (the Cloudflare CNAME that makes it resolve is Phase 0.4's job). So `<preview>` almost certainly has to mean Vercel's auto-generated `*.vercel.app` deployment URL — but the doc never says so, and never says how to find it when deploying via `git push` + GitHub integration rather than `vercel deploy` (which would print a URL directly).

**Fix**: state explicitly what `<preview>` is (most likely `vercel ls` / `vercel inspect` against the just-pushed deployment) and confirm it's reachable pre-Phase-0.4 — or move this verification to run after Phase 0.4 and use `dev.contract.august.style` by name, the way the Slice-0 gate and Phase 0.4's own verification already correctly do.

### 3. [MEDIUM] Phase 0.3 — `VERCEL_CNAME_TARGET` upsert has no guard against writing the placeholder itself

Unlike its five sibling upserts, this one doesn't chain a scripted lookup — it's commented out (line 751) with explicit instructions to "run this with the real value substituted for `THE_TARGET`." That's an honest way to handle a value the doc flags as "needs-verification: whether `inspect` or `verify` prints the target on the current CLI" (dashboard given as fallback) — but the command itself carries none of the `[ -n "$X" ] && [ "$X" != null ]`-style guard every machine-derived upsert gets. If the substitution is skipped, mistyped, or the template is run as literally written, it silently writes the string `THE_TARGET` into `.env.reference` — which Phase 0.4 then feeds straight into the Cloudflare CNAME record's `content` field. That's a silent bad-DNS-record outcome, not a loud one, in a doc that otherwise converts every other silent failure mode into a loud one on purpose.

**Fix**: `[ -n "$TARGET" ] && [ "$TARGET" != 'THE_TARGET' ] || { echo "VERCEL_CNAME_TARGET not substituted"; exit 1; }` before the upsert, matching the guard shape used everywhere else.

### 4. [LOW] Phase 0.3 — re-running the `vercel env add` batch after a partial failure isn't addressed

Landmine 25 / disposition 1 make every `.env.reference` *write* re-run-safe, but the downstream `vercel env add KEY scope` calls that actually consume those values aren't given the same treatment. The doc notes in passing, while justifying `CRON_SECRET`'s mint-once choice, that "an already-seeded scope errors LOUDLY on re-add; rm-then-add or skip" (line 684–685) — a loud error is the right failure mode, not a bug — but if Phase 0.3 is re-run after a partial failure (say `development` fails on a flaky connection while `production`/`preview` succeed), re-running the batch hits that loud error on every already-seeded var with no stated skip/rm convention. Not a self-containment defect on its own — the error is legible and the fix is inferable — but worth a one-line note given how carefully every other re-run scenario here is spelled out.

### 5. [LOW] Design addendum — "contract section editor" (Slice 2) vs. "section-level add/edit/delete" (Slice 1): same shape, no stated relationship

Slice 1's surfaces bullet already covers section add/edit/delete as part of the negotiation-time contract-details form. Slice 2's surfaces bullet separately lists "contract section editor." Read against IMPLEMENT's Slice 2 direction text, the likely intent is that these are two different things — Slice 1's is the per-job, either-party negotiation-time editing; Slice 2's is authoring the *prefab library content itself* ("the library CONTENT... is defined here in Slice 2") — but the addendum doesn't say this, and the two bullets read, at a glance, like the same surface listed twice. This feeds directly into the Claude Design collaboration starting at Slice 1; worth one clarifying line before that work begins so the two don't get built as one screen by accident, or built twice.

### 6. [LOW] `CONTRACT_PAYMENTS.md`'s lifecycle diagram states the first-payment-firing rule as settled; IMPLEMENT flags the same rule as having an open edge case

`CONTRACT_PAYMENTS.md` (line 147): "the signed transition fires the first payment request (the optional booking payment if one was authored, else the first milestone)" — stated flatly, no caveat.
IMPLEMENT (line 995): the same rule, immediately followed by "those two rules can diverge if a deposit is authored at a non-first `position`... a named input, not decided here."

Per `CONTRACT_PAYMENTS.md`'s own conflict rule, IMPLEMENT wins, so nothing is actually broken — but a reader who only opens the architecture doc (explicitly written to be a fresh AI instance's first stop) would walk away thinking this is settled. Cheap fix: append "(edge case pending Slice-1 design pass — see IMPLEMENT)" to that clause.

---

## Additional cross-consistency checks (clean)

Beyond the six dispositions, verified independently against the actual text rather than assumed: the 9-table migration SQL is internally well-ordered (the `signatures.document_id` reference is resolved via a post-`documents` `ALTER`, not a forward reference that would fail); `payment_requests`' `unique(job_id, position)` vs. `contract_sections`' deliberate non-uniqueness is consistent with how each is actually used, including the reorder-swap constraint tradeoff called out for the Slice-1 pass; `CONTRACT_PAYMENTS.md`'s nine-table data model matches the SQL field-for-field, including every check-constraint enum's exact value set; the nine-function API surface listed in `CONTRACT_PAYMENTS.md` matches IMPLEMENT's action-by-action treatment with no orphaned or missing actions; and the apex-mail dig-before/after guard in Phase 0.5, despite superficially resembling a cross-tool-call state risk, is a same-shell diagnostic and doesn't need landmine-25 treatment. The `freelance-payments` vs. `freelance-payments-dev` path distinction between IMPLEMENT (no `-dev`, used for Google creds + the signature asset) and `CONTRACT_PAYMENTS.md` (`-dev`, used for the legacy placeholder-map reference) looked like a drift on first read but resolves cleanly — Slice 4's roadmap line names both repos as separately archived, so these are two real, distinct legacy repos, not a typo.

---

**Verdict: NEEDS ANOTHER PASS (NARROW)** — the fold process is converging (all six round-5 dispositions hold under a skeptical re-read of the actual command text, not just their summaries), but Gap #1 is a genuine, concrete self-containment defect in Slice 0's earliest infrastructure phase, and it's the exact bug class this round was specifically re-checking. The remaining surface is narrow and localized: capture `<REF>` (Gap #1), name `<preview>`'s source (Gap #2), guard `VERCEL_CNAME_TARGET` (Gap #3). Fix those three and this packet should clear.
