# v8_0_12_GAP_REVIEW_A.md — Angle A, Round 4 (certifying read)

**Reviewed**: `v8_0_12_IMPLEMENT.md` (999 lines, read in full) · `CONTRACT_PAYMENTS.md` (296 lines, read in full) · `v8_0_12_ADDENDUM_DESIGN.md` (read in full).
**Method**: cold, out-of-repo, docs-only. Fold confirm/deny first, then the commissioned one-fresh-shell-per-command sweep of Slice 0, then whole-packet breadth (SQL, env lists, design addendum, cross-consistency), then the journey/value lens. Where a finding depends on repo/runtime/web state I can't see, it is flagged needs-verification, not asserted.
**Note on count**: the prompt says "seven folds" but lists six numbered items (item 6 bundles four noted items) — 9 distinct dispositions total. All 9 are dispositioned below; nothing skipped.

**VERDICT (stated up front, argued below): NEEDS ANOTHER PASS (NARROW)** — 1 MEDIUM + 5 LOW, every one a mechanical edit with zero open decisions and zero research; the confirm round is a micro-pass and should be the last.

---

## Part 1 — Fold dispositions

### Fold 1 (was the MEDIUM — inline-source sweep + provenance chain): **CONFIRM, with one residual (→ Finding M1)**

Checked against all three deny conditions:

**Deny condition A — "any Slice-0 command re-sources a value from `.env.reference` that no earlier command copies/mints INTO it": NOT TRIPPED.** Full provenance table, every grep-consumer traced to its writer:

| Key                                                       | Writer (into `.env.reference`)                                                                                                                                        | Consumers                            | Order OK                                                                              |
| --------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------ | ------------------------------------------------------------------------------------- |
| `SUPABASE_DB_PASS`, `ADMIN_PASS`, `SUPABASE_ACCESS_TOKEN` | 0.2 checkpoint recording instruction (human-minted — an executable writer is impossible for values Sean invents; the instruction names the exact keys)                | 0.2 ×5                               | ✓                                                                                     |
| `SUPABASE_URL` / `PUBLISHABLE_KEY` / `SECRET_KEY`         | 0.2 "join as minted" + dashboard-reveal instruction                                                                                                                   | 0.2 probe + admin script; 0.3 seeds  | ✓                                                                                     |
| `CRON_SECRET` + `EMAIL_INBOUND_SECRET`                    | 0.3 atomic `printf` mint (executable)                                                                                                                                 | 0.3 seeds + verify curl; gate step 3 | ✓                                                                                     |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET`               | 0.3 `grep -E '^GOOGLE_(CLIENT_ID\|CLIENT_SECRET)=' ~/Development/freelance-payments/.env >> .env.reference` (executable — the previously-missing writer, now present) | 0.3 seeds; 0.6 both mints            | ✓ (0.6 after 0.3 per groupings)                                                       |
| `GOOGLE_REDIRECT_URI`                                     | exempted per-scope literal; both URIs written verbatim in 0.6 step 1; "hand-write both" instruction in 0.3                                                            | 0.3 seeds only                       | ✓                                                                                     |
| `GOOGLE_REFRESH_TOKEN`                                    | 0.6 step 3 instruction (human copies from browser — necessarily manual)                                                                                               | 0.6 both mint blocks                 | ✓                                                                                     |
| `CLOUDFLARE_ZONE_ID`                                      | 0.4 `printf` (executable)                                                                                                                                             | 0.4 deletes; 0.5 routing rule        | ✓ (0.5 after 0.4)                                                                     |
| `CLOUDFLARE_ACCOUNT_ID`                                   | 0.5 `printf` (executable)                                                                                                                                             | 0.5 destination-add                  | ✓                                                                                     |
| `RESEND_API_KEY`                                          | 0.5 step 3 instruction                                                                                                                                                | 0.5 test send                        | ✓                                                                                     |
| `R2_ACCOUNT_ID` / `R2_BUCKET_NAME`                        | 0.7 `grep -E ... ~/Development/360-design/.env >> .env.reference` (executable)                                                                                        | 0.7 upload + rollback                | ✓ (self-contained in-phase; groupings let 0.7 run early — its writer travels with it) |

No orphaned re-source exists anywhere in Slice 0.

**Deny condition B — "any bare `<ANGLE_BRACKET>` credential placeholder remains": NOT TRIPPED.** Remaining angle brackets are all non-credential identifiers/choices with documented sources: `<REGION>` (checkpoint choice), `<REF>` (printed by `projects create`; durable source documented as `project_id` in `supabase/config.toml`), `<VERCEL_CNAME_TARGET>` (from `domains inspect`, dashboard fallback), `<id>` (from the immediately-prior `jq` listing), `<preview>` (deploy output). The Phase 0.7 `<R2_BUCKET>`↔`R2_BUCKET_NAME` mismatch is reconciled — writer, consumers, and pre-flight all agree on `R2_BUCKET_NAME`. Landmine 25 is broadened to copied-from-another-repo values as claimed.

**Deny condition C — "any non-profile-exported value consumed without inline-sourcing": TRIPPED AT COMMAND GRANULARITY, satisfied at block granularity.** This is the residual. The fold rewrote four blocks; two of them came out command-atomic and two block-atomic:

- 0.6 **Verification re-mint** (lines ~886–892): every line ends `; \` — one command. **Compliant.**
- 0.7 **Rollback** (line ~916): fully `;`-chained one-liner. **Compliant.**
- 0.6 **folder-create mint** (lines ~870–877): the three grep-sources are bare standalone assignments; `ACCESS=$(curl …)` is a fourth command consuming them; the folder-create curl is a fifth consuming `$ACCESS`. **Not command-atomic.**
- 0.7 **upload** (lines ~906–911): copy line, two bare assignments, then the `aws s3 cp` consumer — four commands. **Not command-atomic.**

Under the packet's own operative execution model — Phase 0.2 re-sources `DB_PASS` per line *within a single fenced block* precisely because a fenced block is not an atomicity boundary, and landmine 25 says "inline in the **same command**" — an agent that executes per-line mints the OAuth token with empty credentials (`invalid_client`, the exact wrong-reason failure the sweep exists to kill) and runs `aws s3 cp` with an empty bucket/endpoint. The same pre-existing pattern also sits in 0.4/0.5 (outside this fold's scope — evidence this is a packet-wide convention gap the fold didn't extend to, not a botched fold). Consolidated as **Finding M1** below, which also covers a nastier second-order effect the sweep's own storage layer has.

**Net: the fold's substance landed** — placeholders gone, provenance complete, key names reconciled, landmine broadened. Confirm, carrying M1.

### Fold 2 (Phase 0.5 routing rule): **CONFIRM**

The concrete curl is present and correct in every claimed respect: `POST …/zones/$ZONE/email/routing/rules` with `$ZONE` re-sourced inline (`; \`-chained — this block is command-atomic), `matchers:[{type:"literal",field:"to",value:"sean@contract.august.style"}]` / `actions:[{type:"forward",value:["sean@august.style"]}]` / `name` / `enabled`. That body matches the Email Routing Rules API shape as I know it (matcher type `literal` on field `to`; action type `forward` with an array value); the packet's own needs-verification flag + "re-verify at execution" stance is retained and correct. The DNS-token-scope-403 caveat with dashboard and `wrangler email routing rule` fallbacks mirrors the destination-add treatment as claimed. Block-internal ordering is coherent: dig-before → `dns get` → `enable` (no-op) → dashboard subdomain add → account resolve → destination list/add → rule → dig-after. Replaces the old "dashboard or rules API" with a command for the API path. Closed.

### Fold 3 (`payment_requests.position` reorder note): **CONFIRM** (one precision refinement → N1)

The note is present verbatim as described: load-bearing `unique(job_id, position)`, deferred-constraint / temp-offset swap options, creation-order-only escape, assigned to the Slice-1 design pass, mirroring the `contract_sections` treatment (deliberately non-unique there, Slice-2 pass may tighten). One refinement worth half a clause (N1): the constraint as written in the migration is not DEFERRABLE — Postgres inline uniques default `NOT DEFERRABLE`, and `SET CONSTRAINTS … DEFERRED` errors on a non-deferrable constraint — so the "deferred-constraint" option carries a hidden migration cost the "temp-offset" option doesn't. Say so, so the design pass prices the two options correctly rather than discovering it at build time.

### Fold 4 (Cloudflare token presence-guard): **CONFIRM**

`[ -n "$CLOUDFLARE_API_TOKEN" ] || { echo "CLOUDFLARE_API_TOKEN missing"; exit 1; }` is literally the first line of Phase 0.4's block, tagged "first token use — fail fast (landmine 25)", and the pre-flight quotes the guard and points at that exact location rather than merely describing it. First-use-only placement is coherent (the token is profile-exported, so it either exists for all of 0.4/0.5 or none). Closed.

### Fold 5 (Phase 0.3 env-seed grep-canonical): **CONFIRM**

The `SUPABASE_URL` worked example is three explicit `KEY=$(grep -m1 '^KEY=' .env.reference | cut -d= -f2-); printf '%s' "$KEY" | vercel env add KEY <scope>` lines including the load-bearing `preview dev` two-arg split; `CRON_SECRET` production is shown in the identical form with "the exact same grep-source-then-pipe form" stated; "Same three-line pattern for: …" now unambiguously means grep-source-then-pipe for every listed value, with `GOOGLE_REDIRECT_URI` explicitly carved out as the per-scope-literal exception. No bare-literal reading survives. Closed.

### Fold 6 (the four noted items): **CONFIRM all four**

- **6a** `/pay?pr=<id>`: Slice 3 direction carries the session-vs-capability question verbatim, flagged as a Slice-3 design-pass input with "session-required is the default lean." ✓
- **6b** `CONTRACT_PAYMENTS.md` `sign · status`: the sign action now spells out the full client-sign chain (typed name+date → `signatures` row → contractor auto-seed → signed-PDF regen → email) and names the `sign`/`status` split a Slice-2 detail. ✓
- **6c** Phase 0.7 DNS-independence: the subagent groupings state the upload targets already-live `cdn.august.style`, can run alongside 0.2/0.5-prep/0.6-prep, and only the env-add waits on 0.3. ✓
- **6d** Pre-flight external-deps count: "three files from OTHER repos … plus the shared `~/.aws` r2 profile … check all four" — matches, and all four checks are executable `test`/`aws configure list` lines. ✓

---

## Part 2 — Commissioned one-fresh-shell sweep (the four specific asks)

**Does EVERY command carry its own env?** No — four blocks fail at command granularity, everything else passes: 0.4 zone lookup → `printf` record → CNAME `for`-loop (three commands sharing `$ZONE`); 0.5 account lookup → `printf` record → destination *list* (three sharing `$ACCOUNT`; the destination *add* correctly re-sources); 0.6 folder-create (five commands sharing three creds + `$ACCESS`); 0.7 upload (four commands sharing the R2 pair). Fully compliant: all of 0.2, all 0.3 seeds + verification curls, 0.4's guard/deletes, 0.5's destination-add + routing rule, 0.6's verification re-mint, 0.7's rollback, gate step 3. → **M1**.

**Do the grep key names match the recorded keys?** Yes, all of them. `grep -E '^GOOGLE_(CLIENT_ID|CLIENT_SECRET)='` copies lines whose key names are exactly what 0.6 greps back; the R2 copy preserves `R2_ACCOUNT_ID=`/`R2_BUCKET_NAME=` exactly as 0.7 and the rollback grep them; `CLOUDFLARE_ZONE_ID`/`CLOUDFLARE_ACCOUNT_ID` printf-writers match their consumers; `CRON_SECRET`/`EMAIL_INBOUND_SECRET` match; the human-recorded keys (`SUPABASE_DB_PASS`, `ADMIN_PASS`, `SUPABASE_ACCESS_TOKEN`) are named identically at record-instruction and consumer. One adjacent hedge the name-match can't cover: the copy imports the *source repos' quoting* verbatim → **L1**.

**Does the routing-rule body match the Email-Routing-Rules API?** Yes, per my knowledge of the API (zone-scoped rules; `literal`/`to` matcher; `forward` action with array value; `name`/`enabled` top-level). Keep the packet's needs-verification flag — that stance is correct and I can't web-verify from here.

**Is any non-profile-exported var consumed across blocks without inline-sourcing?** No. Cross-block hygiene is clean everywhere; the only exposure is intra-block per-line splitting (M1). `$CLOUDFLARE_API_TOKEN` is the sole cross-command bare var, and it's profile-exported by design with the fold-4 guard at first use.

---

## Part 3 — Findings, ranked by likelihood to derail the build

### M1 (MEDIUM) — Four block-atomic credential sequences + a durable `.env.reference` poisoning mechanism

**Location**: Phase 0.4 (`ZONE=$(curl …)` / `printf 'CLOUDFLARE_ZONE_ID=…' >> .env.reference` / the CNAME `for`-loop); Phase 0.5 (`ACCOUNT=$(curl …)` / `printf 'CLOUDFLARE_ACCOUNT_ID=…'` / the destination list); Phase 0.6 folder-create block; Phase 0.7 upload block.

**What's wrong**: these are multi-command sequences whose later commands consume vars set by earlier ones, with no `; \`/`&&` chaining — while the packet's own model (landmine 25's "inline in the **same command**"; Phase 0.2 re-sourcing per line *inside* a fenced block; the sibling blocks 0.6-verification and 0.7-rollback, written by the same fold, chained correctly) treats a fenced block as NOT an atomicity boundary. A per-line-executing agent gets: empty-cred OAuth mint → misleading `invalid_client`; empty-bucket `aws s3 cp`. Worse — and this is the part that makes it MEDIUM rather than LOW — the 0.4/0.5 **record lines poison the substrate**: run standalone, `printf 'CLOUDFLARE_ZONE_ID=%s\n' "$ZONE"` appends `CLOUDFLARE_ZONE_ID=` (empty) to `.env.reference`; because every consumer uses `grep -m1` (first match) against an **append-only** file, that empty record permanently shadows any later corrected append — the 0.4 deletes and the fold-2 routing rule then silently curl `…/zones//…` forever, and the "fix" of re-appending a good line doesn't fix it. The same first-match-vs-append interaction bites legitimate re-mints later (e.g., a re-minted `GOOGLE_REFRESH_TOKEN` appended below the stale one is never read).

**Concrete fix** (mechanical, one sitting):
1. Chain each of the four sequences into one command, exactly like their compliant siblings — e.g. `ZONE=$(curl … | jq -r '.result[0].id'); [ -n "$ZONE" ] || exit 1; printf 'CLOUDFLARE_ZONE_ID=%s\n' "$ZONE" >> .env.reference; for sub in contract dev.contract; do …; done` — and the 0.6/0.7 blocks in the `; \` style of the 0.6 verification re-mint.
2. Guard every `>> .env.reference` record non-empty (`[ -n "$X" ] || exit 1` before the append) so a failed lookup can never write a poisoned record.
3. Kill the shadowing class at the read side or the write side: either switch the canonical re-source to last-match (`grep '^KEY=' .env.reference | tail -1 | cut -d= -f2-`) or add one sentence to landmine 25: "re-mints EDIT the existing line in place — never append a duplicate key; a fenced block is not an atomicity boundary — chain multi-step credential sequences into one command."

### L1 (LOW, needs-verification) — The two grep-copies import unknown quoting from foreign `.env` files

**Location**: 0.3's `grep -E '^GOOGLE_(CLIENT_ID|CLIENT_SECRET)=' ~/Development/freelance-payments/.env >> .env.reference`; 0.7's R2 equivalent from `~/Development/360-design/.env`.
**Gap**: the copy is verbatim. If either source file quotes values (`GOOGLE_CLIENT_SECRET="abc…"` — a common .env convention), every downstream `cut -d= -f2-` yields a quote-wrapped credential → `invalid_client` at the OAuth mint / a bogus `s3://"bucket"/…` path — the same wrong-reason-failure class landmine 25 exists to prevent, arriving through its own plumbing. Pre-flight verified the keys are *present*, not that they're unquoted; I can't see the files, so this is flagged, not asserted.
**Fix**: one step at each copy line — either assert-unquoted (`grep -E '^R2_(ACCOUNT_ID|BUCKET_NAME)="' ~/Development/360-design/.env && { echo "quoted values — normalize first"; exit 1; }`) or normalize at copy time (`sed -E 's/^([A-Z_]+)="?([^"]*)"?$/\1=\2/'` in the pipe).

### L2 (LOW) — Phase 0.8 contradicts Phase 0.2 on who creates `.env.reference`

**Location**: 0.8 opens "**Create** by hand…"; 0.2 states "`.env.reference` **starts here in 0.2**; Phase 0.8 finalizes it, **it doesn't create it**."
**Gap**: mixed truth inside the certified slice. A literal 0.8 reading invites rewriting the file from scratch at the end — losing or reordering the machine-appended lines (`CLOUDFLARE_ZONE_ID`, `CLOUDFLARE_ACCOUNT_ID`, `R2_*`, the minted secrets), and under `grep -m1` first-match semantics, reordering changes behavior (see M1.3).
**Fix**: reword 0.8's first sentence: "Finalize by hand (the file exists since 0.2; the machine-appended lines from 0.3–0.7 are already in it — organize, don't recreate)…" — and while there, name `CLOUDFLARE_ZONE_ID` + the R2 pair in 0.8's accounts-section enumeration (it currently names only the Cloudflare *account id*).

### L3 (LOW, direction-level) — The payment-request firing matrix has a missing cell and a verb mismatch

**Location**: Slice 3 direction (IMPLEMENT) + `CONTRACT_PAYMENTS.md` lifecycle + API surface.
**Gap**: three firing paths exist for `pending → requested`. (1) Signing-fire: specified (Slice 2, with the deposit-vs-position divergence properly named for the S1 pass). (2) Date rows: CP says the cron **fires** them ("remaining payment_requests fire (date cron or admin trigger)"), while the IMPLEMENT's S3 text gives the cron only **reminder** language ("dispatches due-date emails, deduped via `last_reminded_at`") — the flip itself is implied under "payment_requests lifecycle" but never assigned. (3) Manual rows: **no named action anywhere** — the Slice-0 schema ships `trigger_type in ('date','manual')` and a `milestone` description whose whole use-case ("on first-draft delivery") is a manual fire, CP's lifecycle asserts "admin trigger," yet the jobs action list (create · get · list · update-fields · mark-reviewed · update-section · agree · activate-signing · mark-complete) contains nothing that flips a pending manual milestone to `requested`+email — `mark-complete` explicitly fires only completion rows. That's a capability that reads covered but isn't drivable from the enumerated surface.
**Fix**: name `request-payment` (admin-gated; pending→requested + payment email; the natural future home for S3's paired-adjustment rule on single-voids) in CP's jobs list and the IMPLEMENT's S3 direction line, and align the cron's verb (cron **fires** newly-due date rows and **reminds** on cadence — or whatever S3's pass decides, but say which doc is right today). Action-level on the existing `jobs` function — zero function-count impact. Detail stays with the S3 pass; only the enumeration lands now.

### L4 (LOW, needs-verification) — `SIGNATURE_IMAGE_URL`'s real consumer is Google's fetcher, and only a browser UA is verified

**Location**: Phase 0.7 verification ("URL returns the PNG publicly (Google fetches it server-side with no auth at `replaceImage` time)") vs. its own preceding note ("Plain-curl 403 is expected per CDN_GUIDE — spoof a browser UA to verify").
**Gap**: the CDN discriminates by UA. Google's Docs image fetcher is neither a browser nor curl; whether CDN_GUIDE's 403 rule passes it is unknowable from this packet, and a block would surface only at Slice 2's first `replaceImage` — late, and after 0.7's verification had said "proven." The verification claim over-asserts what it tested.
**Fix**: one line in 0.7's Verification: "browser-UA 200 proves serving, not Google-fetcher passage — read `.agents/CDN_GUIDE.md`'s block-rule scope at execution (the agent has the repo); if it filters non-browser UAs generally, carve the exception now or plan the fallback host (R2 public/dev URL or the Supabase public bucket); definitive proof lands at Slice 2's first generation."

### L5 (LOW) — Stripe test-key retrieval is an unpinned human moment

**Location**: named only inside 0.3's env-list comment ("from the Stripe Dashboard → Developers → API keys, test mode").
**Gap**: locked decision 12 mandates seeding at setup, and Slice 1's Stripe-Customer create is the first real consumer — but no checkpoint enumerates the dashboard retrieval (0.2 carefully batches its five human items precisely so "Sean isn't pulled back three times"; 0.3's checkpoint is unenumerated; 0.5's covers Resend only). As written, an agent hits the list item mid-seed and pulls Sean in ad hoc.
**Fix**: one line — add "Stripe dashboard → copy TEST keys → `.env.reference`" to a checkpoint enumeration (0.2's batched visit is the natural host, since it's the same sitting as the Supabase dashboard reveals), or explicitly mark it defer-safe ("nothing in Slice 0 reads Stripe env; may ride any later Sean moment before Slice 1").

### Noted (no rank — record-and-move items)

- **N1** — append to the fold-3 note: the inline `unique(job_id, position)` is `NOT DEFERRABLE` by default, so the deferred-constraint option costs a constraint-recreating migration; temp-offset costs none. One clause so the S1 pass prices both.
- **N2** — stale-agree hole in the stated S1 direction: "both agree events present + zero pending = agreed" is satisfiable by an agree that predates later edits (A agrees; B edits; A `mark-reviewed`s without re-agreeing; B agrees → `agreed` without A's assent to B's change). Name agree-invalidation (agrees must postdate the last change, or any change voids prior agrees) as an explicit S1 design-pass input so the literal rule doesn't get built.
- **N3** — CP mixed-truth nits, one line each: (a) "Every request except webhook/inbound-email/cron carries a Supabase JWT" is untrue for `/api/google` until Slice 1 gates it (the IMPLEMENT's mint-window note) — footnote the timing; (b) the API surface lists only `update-section` while both docs assert full section CRUD — annotate "(+ add/delete-section — S2 pass)"; (c) file-structure's "final layout decided in Slice 2 design work" vs. the addendum's "real design work begins with Slice 1" — say "Slice 1–2."
- **N4** — the 2026-07-21 Email-Routing-Rules re-verification is asserted (header + 0.5 comment) but has no source-URL line in the Research log, unlike every other verified claim. Add it — the log is the provenance ledger.
- **N5** — `<REF>` polish (optional): the config.toml note is adequate; making it executable once (`REF=$(sed -n 's/^project_id = "\(.*\)"$/\1/p' supabase/config.toml)`) lets the auth PATCH and rollback re-source it like everything else.
- **N6** — Slice 4's legacy-balance job enters the state machine by an unstated path (full mini-contract signed through the platform — which would be the truest live test — vs. admin sets status directly). Name it now as an S4-detailing input so the live-test plan is a decision, not a discovery.
- **N7** — (optional parity) `VERCEL_CNAME_TARGET` is used once and never recorded; recording it in `.env.reference` gives the 0.4 rollback the same recreate-from-record property `CLOUDFLARE_ZONE_ID` has.

---

## Part 4 — Cross-consistency (IMPLEMENT ↔ CONTRACT_PAYMENTS ↔ addendum)

No hard contradictions. The status lifecycle, schema, nine-function surface, env inventory (abridged-by-design), split-stack email, cancellation semantics, deliberate non-seeding of `SUPABASE_PUBLISHABLE_KEY`, and "signed-fires-first-payment" rule all agree across the three docs. Soft nits are N3(a–c) plus the fire-vs-remind verb inside L3. The design addendum is fully consistent with the IMPLEMENT and its mandate 2 genuinely lands: Phase 0.1's `main.css` is a real `:root` token block with zero hardcoded values below it (checked rule by rule — the one non-token declaration, `[hidden]{display:none !important}`, is structural and its `!important` is correctly justified in-file).

## Part 5 — Journey/value lens

Slice 0's gate is deliverable end-to-end from this packet alone: login shell → patched keys → deployed preview → DNS → `getClaims`-verified `/api/auth/me` → `role: admin`, with the failed-sign-in branch, env-activating final redeploy, and every external service proven by its own verification step. The admin→negotiate→sign→pay journey is drivable across Slices 1–4 at direction depth, with exactly one enumerated-capability hole (L3's manual-fire cell) and two logic holes correctly routed as design-pass inputs rather than fold material (N2 stale-agree, the deposit-position divergence already named in-doc). The 13 locked decisions are executed soundly by the plan as written; nothing here re-opens one.

## If you fix one thing

**M1 — and specifically its record-guard/last-match half.** The chaining errors fail loud; the poisoning fails silent: one standalone `printf` of an empty `$ZONE` writes a record that `grep -m1` against an append-only file will return *forever*, corrupting the exact substrate every other landmine-25 safeguard re-sources from — including the fold-2 routing rule this round certified. Guarding the appends and defining re-mint semantics (last-match or edit-in-place) makes the whole `.env.reference` architecture self-healing instead of self-shadowing.

## Verdict

**NEEDS ANOTHER PASS (NARROW)** — scope: fold M1's chain+guard edits and the five one-line LOWs (L1–L5); N-items at author's discretion. Zero open decisions, zero research, one sitting of mechanical edits; the confirm round is a micro-pass and, cleanly folded, the next verdict is READY TO BUILD.
