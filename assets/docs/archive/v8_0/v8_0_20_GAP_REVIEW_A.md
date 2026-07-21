# v8.0.20 Gap Review — Angle A, Round 8

**Reviewed**: `v8_0_20_IMPLEMENT.md` (1086 lines, full read) · `v8_0_20_ADDENDUM_DESIGN.md` (full read) · `CONTRACT_PAYMENTS.md` (296 lines, full read) — no repo, no web, per the review brief.
**Verdict**: NEEDS ANOTHER PASS (NARROW)
**If you fix one thing**: Phase 0.2's "Keys" block gets `SUPABASE_PUBLISHABLE_KEY` from the CLI's stdout and `SUPABASE_SECRET_KEY` from a one-time dashboard reveal — but never writes either into `.env.reference`. No printf, no heredoc, no UPSERT — the only credential site in the whole document that stops at "the value goes into `.env.reference`" as narration instead of a command. Both are consumed by `grep -m1` before Phase 0.2 ends. As written, the phase stalls on itself.

---

    NEEDS ANOTHER PASS (NARROW).

    All four folds confirm clean — the Resend MX template, CP's mark-complete caveat, the api-keys one-liner, and the four-value write mechanic all hold up against the actual text. The <ANGLE_BRACKET> sweep is still closed, and the condense pass didn't drop anything load-bearing (header, corollary labels, cross-references all check out).

    But the full read found a real gap sitting right next to where Fold #4 just landed: Phase 0.2's "Keys" block gets both Supabase keys (publishable via CLI stdout, secret via a one-time dashboard reveal) but never writes either into .env.reference — no printf, no heredoc, no UPSERT, unlike every other credential in the doc. Both get consumed by grep -m1 before the phase ends, and it cascades into Gate items 2 and 3. That's the headline finding. Four smaller items ride alongside it — same documentation-completeness class recurring at lower stakes (Resend/Google/signature keys), plus two soft direction-level flags for the design addendum.

---

## Dispositions

*(The brief asks for "six dispositions." Only four folds are numbered, so I've read the six as the four folds + the `<ANGLE_BRACKET>` re-sweep + the condense-integrity check — both separately, explicitly charged to this round. Flagging the read rather than guessing silently.)*

### 1. Resend DNS — MX-capable per-record template (was MEDIUM) — **CONFIRM**
Phase 0.5 step 2 now carries two explicit `curl … /dns_records` forms: TXT/CNAME (`proxied:false`, no priority) and MX (`priority` present — Cloudflare rejects an MX POST without it). Both use the `THE_TYPE`/`THE_NAME`/`THE_CONTENT`/`THE_PRIORITY` substitute-me sentinels — explicit, not bare — and both re-source `$CLOUDFLARE_ZONE_ID` inline. The record-set enumeration explicitly names MX alongside SPF/DKIM/DMARC. A count-check ("records you added == rows Resend showed, across ALL types") sits immediately before the domain shows Verified. None of the six deny conditions trigger.

### 2. `CONTRACT_PAYMENTS.md`'s `mark-complete` caveat (was LOW) — **CONFIRM**
CP's API Surface entry now reads: fires the completion payment request + balance invoice, does **not** itself set `status='complete'`, a rename to `request-completion` flagged as an open Slice-3 question — the same caveat, same "open question" hedge, as IMPLEMENT's Slice 3 section, word for word in substance. Neither document reads as more settled than the other.

### 3. `api-keys` reveal as one fenced command (was LOW) — **CONFIRM**
`REF=$(grep -m1 '^SUPABASE_REF=' .env.reference | cut -d= -f2-); supabase projects api-keys --project-ref "$REF"` — one line, chained, matches the sibling-credential-site convention used everywhere else. Not prose describing two steps.

### 4. Checkpoint shows the write mechanic for the four first hand-entered values (was LOW) — **CONFIRM, narrowly**
Phase 0.2's checkpoint paragraph now shows the heredoc/printf mechanic for `SUPABASE_REGION`/`SUPABASE_DB_PASS`/`ADMIN_PASS`/`SUPABASE_ACCESS_TOKEN`, and correctly notes the file is created fresh here so no upsert/strip is needed on the first write. The deny condition — "the first values every downstream `grep -m1` in Phase 0.2 depends on still have no shown write" — does not trigger, narrowly, for those four.

**But**: the fold's own boundary sits two paragraphs before an unaddressed instance of the identical problem — see New Finding #1. Confirming the fold as scoped; the adjacent gap it didn't cover is real and is this round's headline finding.

### 5. `<ANGLE_BRACKET>` sweep — **CONFIRM, still closed**
Re-swept the full packet, phase by phase. Every remaining `<…>` token is one of the pre-approved classes: rollback/CLI-usage templates that only get filled after a prior step returns a real value (`<id>` in Phase 0.4's commented per-record DNS delete and the Phase 0.2 `auth.admin.deleteUser(<id>)` note, `vercel env rm <NAME> <scope>`, `vercel inspect <any dev-deploy URL from \`vercel ls\`>`), or Slice 1–4 direction prose (`<job.title>`, `<n>`/`<N>`, `<payment_request_id>`). Nothing reads as auto-sourced-but-uncaptured in a live Slice-0 command. (Note: `auth.js`'s two sentinels use a different, ALL-CAPS convention — `PLACEHOLDER_SUPABASE_URL` / `PLACEHOLDER_SUPABASE_PUBLISHABLE_KEY` — not angle brackets, so they're outside this specific sweep's class by the doc's own taxonomy. They're still a real gap; see New Finding #2.)

### 6. Condense integrity — **CONFIRM, clean**
Checked all three stated targets:
- **Header**: orients a cold reader (initiative, revision context, required reading, the "if you find missing context" policy) without the stripped round-by-round narration. Nothing it points to is missing.
- **Landmines ledger's corollary labels**: (a)/(b)/(c) are still fully defined at landmine 25's entry. Earlier in-text shorthand (e.g. "landmine 25a" at the `SUPABASE_REF` capture) forward-references that definition, but every such site also restates its own rationale inline ("capture → guard → record, so `$REF` survives to the record… an un-chained record would run in a fresh tool-call shell with `$REF` empty") — a reader hits the working explanation before the formal label, not a bare unexplained tag.
- **Cross-references**: every in-text "§ Section" pointer (Cross-references, Research log, Locked decisions) resolves to a section that actually exists in the packet.

No dangling reference, no orphaned rationale, no value used-but-never-introduced traced back to the condense specifically.

---

## New findings — ranked by likelihood to derail the build

### 1. [MEDIUM, gate-relevant] Phase 0.2 never writes `SUPABASE_PUBLISHABLE_KEY` / `SUPABASE_SECRET_KEY` into `.env.reference`

**Where**: the "Keys" block, immediately after Fold #3's now-fixed reveal command.

**What's missing**: `supabase projects api-keys --project-ref "$REF"` prints the publishable key to stdout; the secret key comes from a one-time Dashboard reveal (redacted by the CLI, per issue #4775). The doc says "value goes into `.env.reference` + Vercel env (Phase 0.3)" — and stops there. No printf, no heredoc, no UPSERT, unlike every other credential in the document (`CLOUDFLARE_ZONE_ID`, `GOOGLE_APP_FOLDER_ID`, `R2_ACCOUNT_ID`/`R2_BUCKET_NAME`, and the four values Fold #4 just fixed two paragraphs earlier).

**Why it derails**: both values are consumed via `grep -m1` before Phase 0.2 even ends — `SUPABASE_SECRET_KEY` by the admin-user-creation script in the very next block, `SUPABASE_PUBLISHABLE_KEY` by the "prove it took" signup probe later in the same phase. Neither is profile-exported or mintable from a re-derivable source; per landmine 25's own rule, anything not written to `.env.reference` the moment it exists is gone by the next tool-call. As written, an executing agent either freelances the write (breaking "exclusively-executable") or the next `grep -m1` comes back empty and `createUser`/the signup probe fails on an undefined key — a real error, but one whose actual cause (a missing documentation step, not a Supabase problem) isn't obvious from the failure itself.

**Cascades to**: Phase 0.3's Vercel env seed for `SUPABASE_SECRET_KEY` ("same three-line pattern for…") also re-sources from `.env.reference` — so if the write never happened, that seed is empty too, and Gate item 3 (`/api/health` → `{"ok":true}`, which needs `SUPABASE_SECRET_KEY` in the deployed function's env) never passes. `SUPABASE_PUBLISHABLE_KEY` is also the stated "probe + patch source" for `auth.js`'s sentinel replacement (per CP's Quick Reference table) — so Gate item 2's "no `PLACEHOLDER_` string survives" check is downstream of this same missing write.

**Corroborating evidence it's a real gap, not a misreading**: Phase 0.8's recap of "the machine-captured lines from 0.2–0.7 … already in it" enumerates `SUPABASE_REF`/`SUPABASE_URL`, `CLOUDFLARE_ZONE_ID`, `CLOUDFLARE_ACCOUNT_ID`, `VERCEL_CNAME_TARGET`, `PREVIEW_URL`, `R2_ACCOUNT_ID`/`R2_BUCKET_NAME`, `CRON_SECRET`/`EMAIL_INBOUND_SECRET`, `GOOGLE_CLIENT_ID`/`GOOGLE_CLIENT_SECRET`, `GOOGLE_APP_FOLDER_ID` — and never mentions either Supabase key. There's genuinely no write step anywhere in the packet.

**Fix**: two UPSERT lines, same shape as everywhere else in the document — one after the `api-keys` command captures the publishable key (verify at execution whether `--output-format json | jq -r` is supported on this command the way it is on `projects create`, or whether it needs parsing from table output), one after the human pastes the secret key from the dashboard reveal.

### 2. [LOW] `auth.js`'s two sentinels are checklisted, never scripted

**Where**: Phase 0.1 commits `PLACEHOLDER_SUPABASE_URL` / `PLACEHOLDER_SUPABASE_PUBLISHABLE_KEY`; Phase 0.2's Verification says "patch-back done"; Gate item 2 re-checks "no `PLACEHOLDER_` string survives." Three touchpoints, zero commands showing the actual substitution.

**Why it's low, not medium**: once Finding #1 is fixed, both real values sit in `.env.reference` by the time this runs, and a `str_replace`/`sed -i` substitution is about as low-inference an edit as exists — unlikely to actually stall an agent the way an empty grep result would.

**Fix**: show the `sed -i` or two `str_replace` calls explicitly where "patch-back done" currently just asserts the outcome, matching the document's standard everywhere else.

### 3. [LOW] The four-hand-entered-values correction path is prose, not a command

**Where**: the same Phase 0.2 checkpoint paragraph Fold #4 fixed.

**What's missing**: the checkpoint says a correction, or "a from-the-top re-run of 0.2," edits the existing line in place rather than re-appending — but the only write command shown for these four values *is* the bare-append heredoc, which is only safe the first time. A from-scratch re-run against a `.env.reference` that already has these four lines (e.g., after a mid-phase failure) needs the same strip-then-append UPSERT used everywhere else in the doc, and that substitution isn't shown for this case.

**Fix**: either point the re-run case at the standard UPSERT one-liner explicitly, or note plainly that the heredoc is single-use and the agent must check for existing lines first.

### 4. [LOW] Same "value → `.env.reference`" narration-without-command pattern recurs three more times

**Where**: `RESEND_API_KEY` (Phase 0.5 step 3), `GOOGLE_REFRESH_TOKEN` (Phase 0.6 step 3), `SIGNATURE_IMAGE_URL` (Phase 0.7 close) — each says "→ `.env.reference`" with no printf/heredoc shown, same class as Finding #1.

**Why it's low, not medium**: by Phase 0.5 onward the UPSERT/append idiom has been modeled a dozen-plus times over; an agent that's executed 0.2–0.4 has effectively been trained by the document itself on the pattern by the time it reaches these. Worth a consistency pass, not a blocker.

### 5. [LOW, direction-level] Design addendum's Slice-1 surface list has no "create-job flow" entry

**Where**: the Surfaces inventory names "create-client flow" as its own bullet but goes straight from "admin dashboard (client list, job list)" to "contract-details form." Job creation — the `mkid --prefix job --family pay` mint plus the `contract_fields` seed from the catalog — isn't named as its own surface the way client creation is, despite being comparably load-bearing for the journey.

**Why it's low**: Slice-1 direction is appropriately sparse pre-design-pass; this may simply be intended as a lightweight action on the admin dashboard rather than its own flow. Flagging so it doesn't fall through when Slice 1 is actually detailed — not asserting it's missing by accident.

### 6. [LOW, direction-level] No named surface for post-signing admin payment actions

**Where**: `request-payment` (manual-trigger firing) and `mark-complete` are Slice-3 admin actions on `jobs`/`payment_requests`, but the addendum's Slice-3 bullet ("payment screen, Stripe Payment Element theming, payment confirmation") reads entirely client-facing. It's not stated whether the Slice-1 payment-schedule editor doubles as the admin's post-signing payment-tracking view, or whether Slice 3 needs its own admin surface.

**Why it's low**: same reasoning as #5 — direction-level, not yet due for resolution, flagged so the Slice-3 design pass doesn't miss it.

---

## Verdict: NEEDS ANOTHER PASS (NARROW)

Every fold from round 7 landed correctly and coherently; none half-lands, none introduces a new problem. The condense didn't drop anything load-bearing — header, corollary labels, and cross-references all check out. The `<ANGLE_BRACKET>` class stays closed.

This round's full read found one new, concrete gap sitting directly in Slice 0's critical path (Finding #1) — adjacent to, but outside the scope of, the fold that just ran two paragraphs before it — plus a small cluster of the identical documentation-completeness class (#2–#4) and two direction-level flags for the Slice-1/3 design pass (#5–#6). Fold #1, extend the same fix to #2–#4, and this should clear.
