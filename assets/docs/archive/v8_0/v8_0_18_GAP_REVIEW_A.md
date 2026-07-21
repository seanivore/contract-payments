# v8.0.18 Gap Review — Angle A, Round 7

**Reviewed**: `v8_0_18_IMPLEMENT.md` (1066 lines) · `v8_0_18_ADDENDUM_DESIGN.md` (25 lines) · `CONTRACT_PAYMENTS.md` (296 lines) — read in full, end to end. No repo, no web; packet-only, per scope.
**Prior round**: v8.0.16 → Round 6 → NEEDS ANOTHER PASS (NARROW) on 2 HIGH + 1 MEDIUM + 3 LOW, folded at v8.0.17/v8.0.18.

---

## Disposition confirm/deny

### 1. SUPABASE_REF capture chain — **CONFIRM**
Phase 0.2's `create`→capture is genuinely one `; \`-chained command: `REGION`/`DB_PASS` re-sourced → `REF=$(supabase projects create … --output-format json | jq -r '.id')` → `[ -n "$REF" ] && [ "$REF" != null ]` guard → strip-then-append upsert writing both `SUPABASE_REF` and derived `SUPABASE_URL` (`https://<ref>.supabase.co`). `link` re-sources `$REF` inline on its own subsequent line, after the capture completes. The `--output-format json` capture carries a stated floor (`supabase projects list --output-format json | jq`, match by project name, hand-record, re-run from `supabase init`). No bare `<REF>` remains in a live command; `SUPABASE_URL` is derived-only, never hand-entered.
*Adjacent nit, not a disposition failure* — see Finding 3.

### 2. PREVIEW_URL capture — **CONFIRM**
`SCOPE=$(vercel whoami)` → guard → `PREVIEW_URL="https://contract-payments-git-dev-$SCOPE.vercel.app"` → upsert-record, one chained command. Explicitly not `dev.contract.august.style` (documented as unresolvable at this point — Phase 0.4's CNAME is a later job) and explicitly not scraped from `vercel ls` (documented as emitting only hash URLs, confirmed on-machine). A wait-for-READY gate precedes the three curls, and each curl re-sources `PREVIEW_URL` (and `CRON_SECRET`, where needed) inline in its own command line.

### 3. Phase 0.4 `THE_TARGET` guard — **CONFIRM**
`[ -n "$TARGET" ] && [ "$TARGET" != 'THE_TARGET' ] || { …; exit 1; }` sits at the consumer — immediately before the CNAME-record POST loop — not at the Phase 0.3 write template, which correctly has no `$TARGET` to test (it hardcodes the literal sentinel by design, pending manual substitution from the `vercel domains inspect` output).

### 4. env-add re-run convention — **CONFIRM**
Phase 0.3's env-seeding intro states the convention explicitly: a partial-failure re-run hits a loud "already exists" per already-seeded scope (expected, not a bug); `vercel env rm <KEY> <scope> --yes` then re-add, or skip the scopes that already succeeded; `.env.reference` writes are already re-run-safe (landmine 25c) so only the `env add` side needed the note.

### 5. Addendum section-editor distinction — **CONFIRM**
The addendum's Slice 2 surfaces list separates the prefab-library content-authoring screen from Slice 1's per-job negotiation-time section CRUD, matching the IMPLEMENT's own Slice 1/2 split. Consistent across both documents, including the "two different screens, not one surface listed twice" framing appearing near-verbatim in both.

### 6. CONTRACT_PAYMENTS.md lifecycle caveat — **CONFIRM**
The lifecycle diagram's first-payment-firing line now reads "(edge case pending Slice-1 design pass — see IMPLEMENT)," matching IMPLEMENT's own two-part open question (deposit-vs-position ordering, and whether a `trigger_type='date'` row fires early at signing). The fix is coherent and complete for this specific spot.
*However* — the same discipline isn't yet applied everywhere it should be. See Finding 2.

---

## Fresh-hunt: placeholder sweep

Full sweep of every `<…>` token in `v8_0_18_IMPLEMENT.md` (mechanical grep + manual classification of every hit, all ~50 occurrences). **Result: clean — confirms the packet's own claim.** Every live, executable Slice-0 command uses either a re-sourced shell variable (`"$REF"`, `"$TARGET"`, `"$ZONE"`, `"$ACCOUNT"`, `"$SCOPE"`, `"$FOLDER_ID"`) or a *commented-out* substitution template with an explicit instruction to replace the sentinel before running (`THE_TARGET`, the per-id legacy-DNS-record DELETE template). Every remaining `<…>` token is, without exception: an illustrative CLI/rollback usage pattern (`<stem>`, `<id>`, `<NAME>`, `<scope>`, `<KEY>`, `<domain>`) inside a comment or a Rollback note; a literal HTML tag in the login-page block; a literal RFC-5322 `Display Name <email>` value inside the Resend test-send JSON payload (not a placeholder at all); or Slice 1–4 direction prose (`<n>`, `<N>`, `<payment_request_id>`, `<job.title>`). No new instance of the round-6 bug class exists anywhere in the packet.

---

## Fresh-hunt findings

Ranked by likelihood to derail the build.

### 1. [MEDIUM — gate-relevant] Phase 0.5's Resend DNS-record-add has no worked template
**Where**: Phase 0.5, step 2 — *"Add those records via the Cloudflare API (same pattern as Phase 0.4, `$CLOUDFLARE_API_TOKEN`, DNS-only) → Resend dashboard shows the domain Verified."*
**What's missing**: this is the only DNS-*write* step in the entire packet given as pure prose with no code block. Everything else touching `dns_records` — Phase 0.4's two CNAMEs, the legacy-record deletes, Phase 0.5's own Email Routing rule-create a few lines later — is an explicit, copy-pasteable command. Resend returns a *variable*-length, *variable*-type set of records (SPF TXT + 1–3 DKIM TXT/CNAME rows + optional DMARC) that genuinely can't be hardcoded — but that's exactly the situation Phase 0.3 already solved for `VERCEL_CNAME_TARGET`: sentinel + explicit hand-substitution instruction + downstream guard. "Same pattern as Phase 0.4" reuses the *auth/endpoint* shape but not the *value-provenance* shape — Phase 0.4's own loop is for a fixed, known, 2-item CNAME set, which isn't a structural match for a dashboard-sourced, N-item, mixed-type set. An agent that adds only 1 of 2 required DKIM rows (a plausible slip when working off a dashboard table with nothing to check the count against) gets a silent "Pending" in Resend rather than a loud failure — and Gate item 4 (domain Verified, SPF/DKIM pass) is the first place this surfaces, after a DNS-propagation delay rather than immediately.
**Concrete fix**: add a generic templated block mirroring Phase 0.4's `for sub in …; do … done` shape — e.g. "for each `{type, name, content}` row Resend's dashboard shows: `curl -s -X POST -H \"Authorization: Bearer $CLOUDFLARE_API_TOKEN\" -H \"Content-Type: application/json\" \"https://api.cloudflare.com/client/v4/zones/$ZONE/dns_records\" -d \"{\\\"type\\\":\\\"<type>\\\",\\\"name\\\":\\\"<name>\\\",\\\"content\\\":\\\"<content>\\\",\\\"proxied\\\":false,\\\"ttl\\\":1}\"`" — plus a closing count-check ("rows Resend showed == records added") before moving to step 3.

### 2. [LOW — cross-doc consistency] CONTRACT_PAYMENTS.md's `mark-complete` entry doesn't carry the caveat IMPLEMENT.md itself raises
**Where**: CONTRACT_PAYMENTS.md, API Surface, the `jobs` row: *"… · request-payment (admin: fires a pending manual-trigger payment_request → requested + payment email) · mark-complete."*
**What's missing**: IMPLEMENT's own Slice 3 paragraph flags this exact endpoint as misleadingly named — `mark-complete` "never writes `status='complete'` itself" (only the final `paid` transition does), and explicitly floats renaming it to `request-completion` "so the name can't mislead a builder into double-owning the transition" — a named, open question. CONTRACT_PAYMENTS.md's one-line listing carries none of that; read alone, it implies the endpoint does what its name says. This is the identical "architecture doc reads more settled than the IMPLEMENT" defect class disposition 6 fixed for the lifecycle diagram — not yet applied here, even though the same table demonstrates it knows how (the neighboring `sign`/`status` entry already carries an equivalent "still a Slice-2 detail, pinned when Slice 2 is detailed" caveat).
**Concrete fix**: append a parenthetical matching the `sign`/`status` entry's style — *"· mark-complete (fires the completion payment request + balance invoice; does NOT itself set `status='complete'` — possible rename to `request-completion` is an open Slice-3 question, see IMPLEMENT)."*

### 3. [LOW] Phase 0.2's `api-keys` re-source isn't shown as a chained command
**Where**: Phase 0.2, right after the schema push: *"Keys: re-source the ref inline (`REF=$(grep -m1 '^SUPABASE_REF=' .env.reference | cut -d= -f2-)`), then `supabase projects api-keys --project-ref "$REF"` returns…"*
**What's missing**: every other credential-retrieval site in the document (the auth-config PATCH, the signup probe, the folder-create block, the R2 upload) is a fenced ` ```bash ` block with explicit `; \` chaining. This one is prose describing the same two pieces without showing them joined — phrased so "re-source… then run" could be read as two separate steps. Run as two separate tool-calls, `$REF` is empty for the `api-keys` call by landmine 25's own rule. Unlike the round-6 `SUPABASE_REF` bug this fails loud (an empty `--project-ref` is a CLI-level rejection, not a silent bad write to `.env.reference`), so the blast radius is small — but it's the one remaining credential re-source that doesn't match the document's own otherwise-universal formatting convention.
**Concrete fix**: fence it — `REF=$(grep -m1 '^SUPABASE_REF=' .env.reference | cut -d= -f2-); supabase projects api-keys --project-ref "$REF"` as one code block, matching every sibling site.

### 4. [LOW] No shown command for the first four hand-entered `.env.reference` values
**Where**: Phase 0.2's checkpoint paragraph — `SUPABASE_REGION`, `SUPABASE_DB_PASS`, `ADMIN_PASS`, `SUPABASE_ACCESS_TOKEN` are the first values ever written to `.env.reference` (the file "starts here in 0.2," per the same paragraph), entered from what Sean states at the checkpoint.
**What's missing**: every other write to this file in the document — machine-captured or hand-copied — has an explicit printf/upsert/mint-once command shown. The first four, on which every subsequent `grep -m1` in Phase 0.2 depends, don't. Low complexity (four `KEY=value` lines into a new file) and self-revealing if botched (every downstream re-source in the same phase fails immediately and obviously) — but it's the one gap in an otherwise fully-closed loop of "every value has a shown write."
**Concrete fix**: one line noting the mechanic, e.g. *"written via `cat >> .env.reference <<EOF` (or four individual `printf 'KEY=%s\n' \"value\" >> .env.reference` lines) — file is created fresh here, no upsert needed since these keys can't already exist."*

---

## Broader-mandate check (beyond the four findings above)

Cross-checked and found consistent, no further defects: SQL schema internals (the 5 tables carrying `updated_at` — `clients`, `jobs`, `contract_fields`, `contract_sections`, `payment_requests` — each have a matching `moddatetime` trigger; the 4 append-only/immutable tables — `signatures`, `documents`, `events`, `email_log` — correctly have neither column nor trigger; 5+4=9, matching the "9 tables" claim everywhere it appears); `mkid` family/prefix usage across locked-decision text, SQL comments, and CONTRACT_PAYMENTS.md; the 9-function-file count across landmine 6, CONTRACT_PAYMENTS.md's API Surface header, and the actual Slice 0–3 file list; addendum ↔ IMPLEMENT Slice 1/2/3 surface descriptions, including the `:root` design-token-block claim (verified directly against the committed `main.css`); cancellation semantics between Slice 1 (mechanism) and Slice 3 (invariant-exemption) text; signature-asset path and dimensions between locked decision 9 and Phase 0.7.

Slice 1–4 direction reviewed for end-to-end drivability, not build-depth: the full admin→negotiate→sign→pay→complete journey is named and coherent, including its deliberately-deferred decisions (payment-schedule authoring UX, PDF-reading-experience choice, stale-agree invalidation rule, section-delete review path) — each is explicitly flagged as a named design-pass input rather than silently assumed. One soft edge worth a note, not a ranked finding: the client portal's "fill-in view" is described only for a single in-progress negotiation; a repeat client with job history has no named list/navigation surface. Given the single-admin, one-engagement-at-a-time framing elsewhere in the packet, this reads as plausibly out-of-scope rather than an oversight — worth a one-line confirmation with Sean, not a blocking gap.

---

## If you fix one thing

Phase 0.5 step 2 (Finding 1) — it's the only DNS-write step in the document without a template, and it's the one that gates Slice 0's own verification checklist (gate item 4). A five-line addition (the generic per-record loop) closes it.

---

## Verdict

**NEEDS ANOTHER PASS (NARROW)** — narrowly scoped to Finding 1 (Phase 0.5 Resend DNS-record template), optionally folding Findings 2–4 in the same pass (all three are small, independent, non-interacting edits). All six round-6 dispositions confirmed with no regressions, and the specific bug class this round hunted for — bare live-command placeholders, un-chained cross-tool-call captures — is confirmed closed by a full mechanical sweep. Zero new HIGH findings: a meaningfully cleaner round than round 6. A fold addressing Finding 1 should clear Slice 0 for READY TO BUILD.
