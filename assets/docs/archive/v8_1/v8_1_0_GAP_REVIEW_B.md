# v8.1.0 Gap Review — Block B (Fidelity: repo + docs vs the real machine)

**Reviewed**: `v8_1_0_IMPLEMENT.md` (1,138 lines, end-to-end) + `v8_1_0_ADDENDUM_DESIGN.md` (in scope, read in full). Every factual claim checked against this machine with live command output or file reads — nothing changed, nothing deployed, no project created, no secret value printed.
**Reviewer**: fresh peer-agent instance, Block B charge from `v8_1_0_REVIEW_PROMPTS.md`.
**Date**: 2026-07-21.

## Verdict

**READY TO BUILD.** One MEDIUM command-syntax fix to fold (B1 — a wrong jq path inside an already-floored needs-verification note); everything else found is cosmetic doc staleness or information-only. The machine contradicts nothing load-bearing: every pre-flight claim, path, CLI surface, guard idiom, and DNS starting condition checked out, and all four A-round-9 polish folds are landed exactly as described.

**Single most important correction**: Phase 0.3's alias-confirm command uses jq path `.alias[]` — on this machine's CLI 56.4.0 the field is **`.aliases[]`**. As written the command prints nothing, a wrong-reason empty. One-token fix; details in B1.

---

## Ranked findings

### B1 · MEDIUM — `vercel inspect --format json` emits `aliases`, not `alias`

- **Location**: IMPLEMENT Phase 0.3, the `PREVIEW_URL` needs-verification note (`v8_1_0_IMPLEMENT.md:810`): "confirm the exact alias string via `vercel inspect <any dev-deploy URL from vercel ls> --format json | jq -r '.alias[]'`".
- **Doc's claim**: `.alias[]` is the jq path to the deployment's alias list.
- **Machine shows**: on CLI 56.4.0 the JSON keys are `["aliases","builds","contextName","createdAt","id","name","readyState","target","url"]`; `jq '.alias'` returns `null`, so `jq -r '.alias[]'` emits nothing. `jq -r '.aliases[]'` works — verified read-only against a sibling preview deployment, returning `everlastings-git-dev-seanivore.vercel.app`.
- **Why it matters**: this is exactly the wrong-reason-empty class the doc's own landmine 25 discipline hunts — a builder running the confirm command as written gets silence and could conclude the alias doesn't exist. The floor (dashboard Domains page, hand-record `PREVIEW_URL=`) still saves the phase, but the primary confirm path is broken as written.
- **Fix**: change `jq -r '.alias[]'` → `jq -r '.aliases[]'` at that one site (the only occurrence in the packet — swept).
- **Bonus, from the same check (tightens the needs-verification)**: the git-branch alias FORM is now machine-confirmed on this account — `everlastings-git-dev-seanivore.vercel.app` matches `<project>-git-<branch>-<scope>.vercel.app` exactly, and a 55-character sibling alias (`freelance-payments-dev-git-freelance-payments-seanivore.vercel.app`, seen in a deployment's aliases array) is untruncated. The constructed `contract-payments-git-dev-seanivore.vercel.app` is 35 characters — truncation is a non-risk at this length. The execution-time confirm can stay as belt-and-suspenders, but it is no longer carrying real doubt. Also machine-re-confirmed: `vercel ls` prints only immutable hash URLs (never the git alias), and `vercel whoami` = `seanivore` — both exactly as the doc states. One related observation supporting the doc's confirm-don't-trust posture: deployment **hash-URL prefixes** do get shortened (project `freelance-payments-dev` produced `freelance-payments-<hash>-…` deployment URLs) — but the **git alias** uses the full project name, per the 55-char sibling above.

### B2 · LOW — CONTRACT_PAYMENTS.md file-structure tree still points the planning archive at `v8_0/`

- **Location**: `assets/docs/CONTRACT_PAYMENTS.md:220` — tree shows `└── archive/v8_0/  # v8 planning: IMPLEMENT, addenda, review prompts, gap reviews`.
- **Machine shows**: the active IMPLEMENT, addendum, and review prompts live in `archive/v8_1/`; the same doc's own header (line 4), Related Documentation (line 290), and README.md (line 60) all already point at v8_1.
- **Fix**: update the tree comment to `archive/v8_*/` or `archive/v8_1/` (cosmetic cross-doc staleness; no builder confusion likely given the three correct pointers).

### B3 · LOW — internal tension on the `disable_signup` field-name status

- **Location**: IMPLEMENT ledger #12 (line 1103) says "`disable_signup` is the confirmed-correct Management-API field name"; but Phase 0.2's PATCH note (line 476) still says "(Field name verified against the Management API reference at execution time — flagged needs-verification in § Research log)", and the Research log (line 1124) still lists "Management API auth-config field name for disabling signup" under **Open probes**.
- **What it is**: the ledger was updated to "confirmed" (the review-prompt ledger agrees) but the two older mentions weren't reconciled. Zero behavioral risk — landmine 21's behavioral signup probe is the real verify either way and is unconditionally in the plan.
- **Fix**: align lines 476 and 1124 with the ledger (or soften the ledger back to match); pick one status.

### B4 · LOW (lane: D) — starting rewrite map's header claim vs `reset-client-password`

- **Location**: `vercel.json` block header (line 104) claims the starting map "covers every path Slice 0 visits **plus the known Slice 1–3 shapes**"; the map has no `/api/auth/reset-client-password` entry, yet that path is a named, known Slice-1 shape — the Slice-1 text (line 1080) says "add `/api/auth/reset-client-password` to the rewrite map" and the addendum names it with "own rewrite-map entry".
- **What it is**: not a contradiction in behavior (the Slice-1 instruction to add it is explicit, and inert entries for not-yet-existing functions are declared fine), but the header's "known Slice 1–3 shapes" claim is looser than the map's contents. Same looseness applies to other CP.md-enumerated pretty paths (`mark-reviewed`, `request-payment`, `sign`, `documents` actions) — all legitimately deferred to slice detailing.
- **Fix**: either add the one inert `reset-client-password` rewrite now (it is fully specified) or soften the header to "the known Slice 1–3 shapes detailed so far". Tagged lane D because it is an interface-contract surface question; flagged here only because the header makes a coverage claim the file doesn't quite meet.

### B5 · INFO — registry drift since the 2026-07-20 pin notes (no action)

- `@supabase/supabase-js` is now 2.110.8 (doc said 2.110.7 was current as of 2026-07-20 — accurate then; `^2` covers). `stripe` 22.3.2 and `googleapis` 173.0.0 remain exactly current. `typescript` current is 7.0.2 and `@types/node` current is 26.1.1 — both consistent with the doc's deliberate-hold rationales (`^5` hold; `^24` tracks the runtime, not the newest types).
- The Supabase CLI self-reports an available update (2.109.1) — installed is still 2.100.0, so every flag-surface claim holds today; the doc's "re-confirm at execution as the flag surface shifts" instruction already covers a future update.

---

## Machine-verification record (what was checked and found CLEAN)

Every item below was verified against live output on this machine, 2026-07-21. Cited lines are `v8_1_0_IMPLEMENT.md` unless noted.

**Referenced paths — all exist as claimed**
- Signature PNG at `~/Development/freelance-payments/assets/media/signature-horvath.png`: 375×100, 8-bit RGBA (transparent), 14,904 bytes (≈15KB) — matches line 1026's "375×100, transparent, 15KB — verified" exactly.
- Legacy repos `~/Development/freelance-payments` and `~/Development/freelance-payments-dev` both present. `admin_push.py` at `.github/scripts/orchestration/` in both (matches CONTRACT_PAYMENTS.md:198's stated path); `new_job.py` at `assets/scripts/`; `src/config/pdfViewer.config.json` and `src/components/PaymentView.tsx` present (addendum carry-forward references).
- Project memory: `v8-locked-decisions.md`, `v8-landmines-carryover.md`, `legacy-platform-pointers.md`, `v8-planning-status.md` all present; the legacy-pointers paths spot-checked against disk and correct.
- `.agents/`: `DEV_RULES.md` is **v4.8.0** (updated 2026-07-21) with the phase-demarcation section and the peer-agent B/C/D gate provisions the header cites; `STRIPE_CUSTOM_CHECKOUT_GUIDE.md` carries the "BREAKING UPDATE — API release 2026-03-25.dahlia (verified against live docs 2026-07-20)" section with the inverted-init rule, probe-first, and no-`update*` composition rules; `CDN_GUIDE.md` documents image-route webp conversion, the raw `aws` R2 path, the `r2` profile, and "Cloudflare blocks plain curl" — and indeed never states the block-rule's scope, exactly as Phase 0.7's verification caveat says; `_DESIGN/` has `CLAUDE_DESIGN_COLLAB.md`, `INTERACTIVE_DESIGN_LANGUAGE.md`, `DESIGN_FUNNEL.md`.
- `archive/v8_0/`: all nine cited GAP_REVIEW_A records + `v8_0_21_REVIEW_PROMPTS.md` + `v8_0_22_IMPLEMENT.md`/`_ADDENDUM_DESIGN.md` + `PROJECT_UPDATE.md` present; `v8_0_21_GAP_REVIEW_A.md` verdict is literally "READY TO BUILD". `archive/v6_1/PAYMENTS_PLATFORM.md` exists (not opened — superseded per charge).
- **Phase-boundary copy claim verified**: `v8_1_0_IMPLEMENT.md` vs `v8_0_22_IMPLEMENT.md` differ by 16 diff lines — all header stamps and cross-reference pointers; the addendum pair differs by title line only. "Content-identical beyond stamps/pointers" is exact.

**Repo state — matches claims**
- Branches `main` + `dev` local and on origin; remote is `git@github.com:seanivore/contract-payments.git`; tree clean; `main` holds only the FIRST commit. GitHub default branch = `main` (via `gh repo view` — confirms line 720's "GitHub HEAD verified = main").
- Live `.gitignore` carries `.env`, `node_modules/`, and the blanket media ignores (`*.png` etc.) exactly as line 127 describes. The planned Phase 0.1 append's `.env.reference*` covers both `.env.reference` and the upsert's `.env.reference.tmp` (live absence pre-build is by design per the charge — not flagged). Bonus check: the live `*.lock` pattern does NOT catch `package-lock.json` (matches only a literal `.lock` suffix), so Phase 0.1's "commit package-lock.json" is unobstructed.
- `.example.env` is zero bytes ("replace the empty file" — accurate). No colliding files: `package.json`, `tsconfig.json`, `vercel.json`, `.vercelignore`, `index.html`, `api/`, `assets/js`, `assets/css`, `supabase/`, `email-worker/`, `package-lock.json`, `node_modules`, `.vercel` all absent. `.DS_Store` untracked. This repo's `.env` is confirmed an unrelated API-key grab-bag (Anthropic/OpenAI/etc. — names inspected, values never printed), matching line 59's warning.

**Slice 0 self-containment + machine safety — all pass**
- CLI versions exactly as pre-flight states: vercel 56.4.0 · supabase 2.100.0 · stripe 1.41.1 · gh 2.96.0 · mkid 1.1.0 (at `~/bin`, `~/Development/scripts` present) · aws 2.34.18 · jq 1.7.1 · node v22.21.0. wrangler NOT installed — consistent (Phase 0.5 installs it; see open flags below).
- `CLOUDFLARE_API_TOKEN` present in the tool-call shell, length 53 — matches "len-53, confirmed present" (line 48). `~/.aws` `r2` profile resolves. All four pre-flight external-dep tests pass: legacy `.env` (with `GOOGLE_CLIENT_ID`/`GOOGLE_CLIENT_SECRET`, both present and **unquoted** — the line-753 quoted-source guard's premise re-verified), `360-design/.env` (`R2_ACCOUNT_ID`/`R2_BUCKET_NAME`, present, unquoted), the signature PNG, the r2 profile.
- **`supabase orgs list` shows `tbehcmaddjhffderojlj | seanivore`** — the load-bearing org assertion (line 50, landmine 23) passes today on this CLI login.
- `supabase projects create --help` on the installed 2.100.0 confirms `--output-format` (text/json/stream-json) survives, `--region` is a slug-choice list (`us-east-1` etc. — the line-424 region-slug claim confirmed), and `--org-id`/`--db-password` are as used. `supabase projects api-keys` carries `--output-format` and `--project-ref`. `projects delete` exists (rollback path). The `.id` JSON field shape itself remains execution-time re-confirm per the doc (no project created — see open flags). The CLI also exposes `--agent choice  Override agent detection` — landmine 22's supabase agent-detection claim corroborated on-machine.
- Vercel surfaces all present on 56.4.0: `vercel project inspect` (line 722), `vercel domains inspect` + `verify` + `add <domain> [project]` (lines 798-800, 854), `vercel git connect` (line 719), `vercel inspect --wait` and `--format json` (line 816's needs-verification: **both flags present**), `vercel project protection` with `--sso  Apply action to SSO protection` (landmine 10's claim verbatim), and `--non-interactive  Run without interactive prompts (default when agent detected)` — landmine 22's quoted help text verbatim. **No `contract-payments` project exists** in the seanivore scope — Phase 0.3's "CREATE new project" is clean.
- **Shell-correctness, all machine-tested**: the `sk_test_`/`pk_test_` case-guard (fold c) behaves identically in `sh` and `zsh` — catches the literal `THE_STRIPE_TEST_*` sentinels AND `sk_live_` keys, passes real test-prefixed keys. The `sed -i '' -e "s|…|…|"` patch-back runs clean on this machine's `/usr/bin/sed` (confirmed BSD — rejects `--version`), both sentinels replaced in one invocation, `|` delimiter fine. zsh does NOT word-split an unquoted `$scope` ("preview dev" stays 1 arg; bash splits to 2) — the line-725 no-unquoted-loop rationale is machine-verified fact. The strip-then-append UPSERT and the MINT-ONCE `grep -q … || printf` idioms both tested: upsert replaces without duplication; mint-once preserves the first-minted values on re-run.
- **DNS starting conditions match landmine 13's hybrid-apex description exactly**: apex MX = `route1/2/3.mx.cloudflare.net`; apex TXT = SPF `include:_spf.mx.cloudflare.net` + `apple-domain=…` + `google-site-verification=…`. `payments.august.style` and `dev.payments.august.style` both LIVE (CNAME → `seanivore.github.io`) — Phase 0.4's deletion step has real records to remove, and the list-then-delete-by-id flow is content-agnostic. `contract.` / `dev.contract.` have no records (clean slate for 0.4) and no MX (clean slate for Resend/Routing SPF-merge). `cdn.august.style` resolves and is live (Phase 0.7's upload-independence claim holds).

**The four A-round-9 polish folds — all landed as described**
- (a) The Phase 0.2 auth-config PATCH (line 470) and the Rollback (line 693) both re-source `$REF` from `.env.reference`; the rollback carries the non-empty guard before the destructive `projects delete`; `supabase/config.toml` appears only as "informational only" (line 438) — nothing re-sources from it. Packet-wide grep confirms no surviving config.toml extraction.
- (b) The Phase 0.3 seed comment's binning matches every key's real write site: the "already recorded at this phase's checkpoint" set (`EMAIL_FROM`, `STRIPE_SECRET_KEY`, `STRIPE_PUBLISHABLE_KEY`, `STRIPE_WEBHOOK_SECRET`) all have shown UPSERT writes at lines 702-705, before `vercel link`; the "later, as minted" set genuinely mints later — `RESEND_API_KEY` (0.5, line 882), `GOOGLE_REFRESH_TOKEN` (0.6, line 986), `GOOGLE_APP_FOLDER_ID` (0.6, line 1003), `SIGNATURE_IMAGE_URL` (0.7, line 1052).
- (c) Case-guard: machine-verified both shells, sentinel-catching confirmed (above).
- (d) The addendum's `reset-client-password` entry (admin-gated one-time-reveal sibling, re-sets `must_change_password`, own rewrite-map entry, surface-placement deferred to the Slice-1 design pass) matches the IMPLEMENT's Slice-1 text point-for-point.

**Every Phase 0.3 re-source walked back to a shown write command** — 14 origins confirmed: `SUPABASE_URL`+`SUPABASE_REF` (line 436 chained capture), `SUPABASE_SECRET_KEY` (464), `SUPABASE_PUBLISHABLE_KEY` (460), `CRON_SECRET`/`EMAIL_INBOUND_SECRET` (739, mint-once), `GOOGLE_CLIENT_ID`/`GOOGLE_CLIENT_SECRET` (745, upsert-copy + count + quote guards), `STRIPE_SECRET_KEY` (702), `STRIPE_PUBLISHABLE_KEY` (703), `STRIPE_WEBHOOK_SECRET` (704), `EMAIL_FROM` (705), `VERCEL_CNAME_TARGET` (806), `PREVIEW_URL` (812-814), plus later-minted `RESEND_API_KEY`/`GOOGLE_REFRESH_TOKEN`/`GOOGLE_APP_FOLDER_ID`/`SIGNATURE_IMAGE_URL` (above). `GOOGLE_REDIRECT_URI` is the documented per-scope literal exception. No re-source reads a key that lacks a shown write.

**SQL internal consistency — clean**
- FK graph valid and creation-ordered (`signatures.document_id` added via ALTER after `documents` exists; `bigint` matches `documents.id bigserial`; text/uuid types align throughout). Nine tables = nine RLS enables = the commit message's "9 tables". `moddatetime` triggers on exactly the five tables carrying `updated_at` (clients, jobs, contract_fields, contract_sections, payment_requests) — none missing, none extra; per-table reuse of the `set_updated_at` trigger name is legal Postgres. Every column later slices reference exists: `payment_requests.milestone`, `.last_reminded_at`, `.kind='deposit'`, `contract_sections.pending_review_by`, `signatures.ip`/`user_agent`/`document_id`, `clients.stripe_customer_id`, `jobs.discount_cents`. `unique(job_id, position)` on payment_requests but deliberately not on contract_sections — matches the prose on both tables. Storage-bucket insert isolated in its own second migration (landmine 19 fallback documented at line 634).
- Status/kind/trigger/direction enums match CONTRACT_PAYMENTS.md's data-model section exactly.

**vercel.json + frontend + env inventory — clean (B4 header nit aside)**
- Every path a Slice 0 phase visits is served: `/api/auth/me` (rewrite), `/api/health` (cron on the bare path per landmine 8; gate curl hits it directly), `/api/google/auth` + `/callback` (rewrites — load-bearing for the 0.6 mint, present). The `.vercelignore` covers the whole planning corpus (`assets/docs`, `.agents`, `.claude`, `.cursor`, `.vscode`, `supabase`, `README.md`); no `.github` dir exists to miss; gitignored files (`.env`, `.env.reference`) never reach git-connected deploys.
- `auth.js` ↔ `index.html`: all 11 referenced DOM ids present and matched (`login-form`, `login-email`, `login-password`, `login-submit`, `change-form`, `change-password`, `session`, `session-email`, `session-role`, `signout`, `error`). `/api/auth/me` response shape `{userId, role, mustChangePassword}` (from `requireUser`) matches the consumer's `me.role` / `me.mustChangePassword` reads; failed-sign-in and unreachable-API branches both render errors. `main.css`: nothing below the `:root` block hardcodes a color/size/spacing value; the `[hidden]` `!important` note is correct (`.card{display:grid}` is later same-specificity).
- `.example.env`'s 19 keys cover every `process.env` read in every Slice 0 snippet (`SUPABASE_URL`, `SUPABASE_SECRET_KEY`, `CRON_SECRET`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI`). `SUPABASE_REF` and `PREVIEW_URL` are `.env.reference`-only working values, and Phase 0.8 (line 1059) explicitly enumerates both among the machine-captured lines to preserve — covered.

**Cross-doc consistency — clean (B2/B3 aside)**
- CONTRACT_PAYMENTS.md ↔ IMPLEMENT: nine tables, nine function files (= landmine 6's "we land at 9"), identical status/kind enums, identical env names (CP's table is declared abridged), matching email-flow inventory, matching lifecycle (including the signed-transition first-payment fire and its named Slice-1 edge case), the Slice-0 ungated `/api/google` exception mirrored in CP's API-surface note. README.md: stack, branch flow, split-stack email, active-roadmap pointer at `archive/v8_1/v8_1_0_IMPLEMENT.md` — all correct.
- **Landmines ledger**: the IMPLEMENT's 25 entries match the review prompt's block-inlined ledger entry-for-entry, all 25 topics, no drift in any settled disposition.

---

## Needs-verification flags that stay OPEN (remote/uninstallable — all already floored in-doc; none newly discovered)

- `wrangler email routing …` subcommand surface (dns get / enable / rule / addresses create): wrangler is not installed and installing it is a plan step, not a review step. Dashboard fallbacks documented at every site.
- `supabase projects create --output-format json` emitting `.id`: the flag exists on the installed CLI (confirmed); the field shape was machine-verified at v8.0.18 and can't be re-proven without creating a project — the doc's recover-via-`projects list` floor covers a shape change.
- `supabase projects api-keys` JSON field shape (doc flags it, hand-record floor present); `supabase link -p` durable password storage (flagged, `-p` carried explicitly on push).
- Management API `disable_signup` (behavioral signup probe is the real verify — landmine 21); Resend's returned DNS record set + payload/attachment caps; Cloudflare Email Routing rules POST shape + the DNS-scoped-token 403 fallbacks; `storage.buckets` insert acceptance (landmine 19); whether `vercel project protection --sso` toggles Vercel Authentication on this Hobby project (dashboard fallback); whether Google's Docs image fetcher passes the CDN's curl-block (execution-time read of the block rule + fallback hosts named).

---

## Review-lens summary

- **(a) Value**: a fresh builder can execute Slice 0 start-to-finish from this packet against this machine — every command's tool surface exists at the pinned versions, every cross-tool-call value has a written record + inline re-source, every guard idiom is machine-correct in this machine's shells, and the human moments are batched and named. The B1 jq path is the only command that misfires as written, and it has a documented floor. The admin→negotiate→sign→pay journey is coherently staged with Slice 0 delivering the thinnest real end-to-end proof.
- **(b) Broader mandate**: the whole packet was swept — every phase, the SQL, both env inventories, the rollbacks, the Slice 1–4 direction text, and the design addendum. The machine contradicts exactly one claim (B1).
- **(c) Flag-don't-assert**: everything unreachable read-only is flagged above, not asserted broken; the doc had already flagged every one of them itself with a fallback.

**Verdict: READY TO BUILD** (fold B1's one-token jq fix; B2–B4 are cosmetic and can ride the same fold).
