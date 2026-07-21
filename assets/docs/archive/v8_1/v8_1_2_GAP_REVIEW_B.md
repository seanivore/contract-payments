# v8.1.2 Gap Review — Block B, Pass B2 (Fidelity: scoped confirm-the-folds re-run)

**Reviewed**: the v8.1.1 + v8.1.2 fold diffs in full (`git show` on commits `7d8c8f0`, `76b8415`, `e25f3a2`, `734918d` → v8.1.1 and `4f47c40`, `135e421`, `09b62b5`, `4c35718` → v8.1.2), plus every B-lane fold site read in the live `v8_1_2_IMPLEMENT.md` / `v8_1_2_REVIEW_PROMPTS.md` / `v8_1_2_ADDENDUM_DESIGN.md` / `CONTRACT_PAYMENTS.md` / `README.md`. Scoped per the B2 charge — the rest of the packet was NOT re-reviewed (it passed B1). Nothing changed, nothing deployed, no project created, no secret value printed; all machine checks read-only.
**Reviewer**: fresh peer-agent instance, Block B2 charge from `v8_1_2_REVIEW_PROMPTS.md`.
**Date**: 2026-07-21.

## Verdict

**READY TO BUILD.** All five B-lane folds (a)–(e) are landed exactly as charged — each one machine-confirmed, several with fresh independent evidence beyond B1's. The narrow hunt over the fold diffs found two LOW prose residues of the C1 fork resolution (a rollback line and a Phase 0.3 comment that still describe the pre-resolution two-CNAME world); the executable path is correct at both sites, so neither blocks build — fold the two one-liners and go.

**Single most important correction**: the Phase 0.4 **Rollback** line (`v8_1_2_IMPLEMENT.md:864`) still says "the new `contract.*`/`dev.contract.*` CNAMEs recreate from `VERCEL_CNAME_TARGET`" — post-resolution, `contract.` is an **A record** that recreates from the anchor IP `76.76.21.21`, not from the CNAME target. A verbatim rollback-replay would "normalize" the A back to a CNAME — the exact move landmine 26 forbids. One-line fix; details in B2-1.

---

## Charge (1) — the five folds, confirm/deny

### (a) Phase 0.3 alias-confirm → `jq -r '.aliases[]'` — **CONFIRMED, with fresh machine evidence**

- The live text (`v8_1_2_IMPLEMENT.md:812`) uses `jq -r '.aliases[]'` with the note "**the JSON key is `aliases` — PLURAL — on CLI 56.4.0; `.alias` returns null, a wrong-reason empty**". Packet-wide sweep: the only `.alias[]` singular occurrences left anywhere in `archive/v8_1/` are inside `v8_1_0_GAP_REVIEW_B.md` — the round-1 terminal record quoting the bug it found, correctly preserved.
- **Independently re-verified live** (not just trusting B1): installed CLI is 56.4.0; `vercel inspect <hash-URL> --format json` on a sibling deployment returns top-level keys `["aliases","builds","contextName","createdAt","id","name","readyState","target","url"]`; `jq -r '.alias'` → `null`; `jq -r '.aliases[]'` → the alias list.
- The note's machine-confirmed alias-form facts are **accurate as written**: the aliases array contained `freelance-payments-dev-git-freelance-payments-seanivore.vercel.app` — the 55-character sibling, untruncated, matching `<project>-git-<branch>-<scope>` exactly (project `freelance-payments-dev`, branch `freelance-payments`, scope `seanivore`), so the 35-character constructed `contract-payments-git-dev-seanivore` is truncation-safe as the note claims. Also re-confirmed in the same session: `vercel ls` printed only immutable hash URLs (never the git alias) and `vercel whoami` = `seanivore` — both exactly as the surrounding text states.

### (b) `disable_signup` reconciled at ALL former needs-verification sites — **CONFIRMED**

- **Phase 0.2 PATCH note** (`:478`): "Field name `disable_signup` CONFIRMED present as a boolean in the Management API OpenAPI spec — api.supabase.com/api/v1-json, verified 2026-07-21 C-round; the behavioral probe below stays mandatory regardless, per landmine 21." ✓
- **Behavioral-probe rationale right below** (`:480`): the v8.1.2 breadth fix landed — "A wrong or renamed field name is accepted-and-ignored (the OpenAPI confirmation above notwithstanding — specs drift)". No "unverified" claim survives; the probe rationale now carries its own mandate independent of the confirmation. ✓
- **Research log open-probes line** (`:1134`): "Open probes: new-project signing-key default (ES256?)." with the explicit relocation note "(The auth-config field name `disable_signup` moved OFF this list 2026-07-21 — confirmed in the Management API OpenAPI spec … the Phase 0.2 probe stays behavioral per landmine 21.)" ✓
- **Consistency with ledger 12**: IMPLEMENT landmine #12 (`:1112`) says "confirmed-correct Management-API field name (still probe behaviorally per #21)"; the prompts ledger #12 says the same; landmine #21 at both homes carries the accepted-and-ignored rule. All four sites now say one thing. The behavioral probe itself (`:481–492`) is retained unconditionally, with both vars inline-re-sourced per landmine 25. ✓

### (c) `vercel.json` carries `reset-client-password`, block valid JSON — **CONFIRMED**

- The rewrite entry `{ "source": "/api/auth/reset-client-password", "destination": "/api/auth?_action=reset-client-password" }` is present in the Phase 0.1 starting map; the extracted block parses clean under `jq` (10 rewrite sources + the cron entry). Bonus: the `package.json` and `tsconfig.json` blocks also still parse (untouched by the folds, verified cheap). ✓

### (d) `.example.env` in the Phase 0.1 `.vercelignore` block — **CONFIRMED, coherent**

- `.example.env` is the last line of the `.vercelignore` block (`:144`). Coherence holds at all three related sites: the `.example.env` inventory step (`:148`) still creates it as a names-only key inventory (nothing secret — excluding it from the public preview is posture-consistency with landmine 24, not a leak fix); the Phase 0.3 verification's 404 probe (fetching `assets/docs/CONTRACT_PAYMENTS.md`) is unchanged and contradicts nothing; Phase 0.8's finalize step (`:1068–1069`) still uses `.example.env` as the completeness checklist for `.env.reference` — a repo-side read, unaffected by the deploy exclusion. ✓

### (e) The v8.1.2 fixes — **CONFIRMED, machine-checked**

- **Slice-1 paren balance**: machine count on the live paragraph = 42 open / 42 close, **net 0** (the v8.1.1 C5 insertion's missing closer is restored as the double `))` after "browser-only theater", correctly closing both the inner `(requireUser …)` and the outer `(clears the flag …)` parentheticals). Slices 2/3/4 paragraphs also net 0.
- **Phase 0.4 block**: extracted and passed `bash -n` clean. The `; \`-chain is unbroken — lookup → non-empty/non-null zone guard → UPSERT record → `$TARGET` re-source → sentinel guard → A-record POST → CNAME POST, all ONE command, with the `$TARGET` guard preceding both curls and `dev.contract.` consuming `$TARGET` inside the same chain (landmine 25 corollary (a) intact). Both `-d` payloads unescape to valid JSON (`{"type":"A","name":"contract.august.style","content":"76.76.21.21","proxied":false,"ttl":1}` and the CNAME twin). The delete-step commands each carry their own inline `$ZONE` re-source, as before.
- **Bonus zone-precedent check** (read-only `dig`): `for-jesse.august.style` and `townsend.august.style` both resolve to **A 76.76.21.21** live — landmine 26's precedent claim holds against real DNS, not just the screenshot. `contract.`/`dev.contract.` currently return no records — the clean slate Phase 0.4 expects.

---

## Charge (2) — narrow fresh hunt over the fold diffs: ranked findings

### B2-1 · LOW — Phase 0.4 Rollback line still describes two CNAMEs recreated from `VERCEL_CNAME_TARGET`

- **Location**: `v8_1_2_IMPLEMENT.md:864` — "**Rollback**: DNS records are recreatable (… the new `contract.*`/`dev.contract.*` CNAMEs recreate from `VERCEL_CNAME_TARGET` + `CLOUDFLARE_ZONE_ID` in `.env.reference`)."
- **What the fold landed vs missed**: the v8.1.2 fold rewrote the fork note, the intro line, and the record block to A + CNAME — but the phase's Rollback sentence kept the pre-resolution wording. Post-resolution, `contract.` is an A record whose content is the fixed anchor IP `76.76.21.21` (landmine 26); it does not derive from `VERCEL_CNAME_TARGET` at all. Only `dev.contract.` recreates from the target.
- **Why it matters**: a builder replaying rollback-then-recreate from this sentence would mint `contract.` as a CNAME — the precise "normalize the A back to a CNAME" move landmine 26 forbids, and it would silently re-open the MX/CNAME collision the whole fork existed to solve. Softener: the resolution note and the record block sit directly above and are loudly correct, so the misread requires skipping them.
- **Fix (one line)**: "…the `contract.` A recreates from the anchor IP `76.76.21.21` (landmine 26) and the `dev.contract.` CNAME from `VERCEL_CNAME_TARGET` + `CLOUDFLARE_ZONE_ID` in `.env.reference`."

### B2-2 · LOW — Phase 0.3 target-record comment: "both subdomains share the one target"

- **Location**: `v8_1_2_IMPLEMENT.md:803` (the `VERCEL_CNAME_TARGET` record step's comment) — "…then run this with the real value substituted for THE_TARGET (**both subdomains share the one target**)".
- **What it is**: same residue class as B2-1 — after the resolution, only `dev.contract.` consumes the target; `contract.`'s DNS record is the anchor IP. Recording the target stays REQUIRED (the Phase 0.4 chain hard-exits without it), so execution is unaffected; the parenthetical just mis-describes who consumes it.
- **Fix (one clause)**: "(the `dev.contract.` CNAME consumes it; `contract.` is an A record per Phase 0.4 / landmine 26)".

*(Both tagged lane B — doc-vs-doc fidelity within the fold's own blast radius. No lane-C/D findings: the folds introduced no pipe or payload-contract changes beyond what C2/D2 already own.)*

---

## Narrow-hunt record (what else was checked in the diffs and found CLEAN)

- **Fence balance**: `v8_1_2_IMPLEMENT.md` = 72 fences (even, matches the fold commit's claim); `v8_1_2_REVIEW_PROMPTS.md` = 0; `CONTRACT_PAYMENTS.md` = 6 (even). No fold hunk opens or closes a fence unpaired.
- **Ledger integrity**: the prompts file inlines the ledger **three times, byte-identical** (extracted and md5-matched), **26 entries each**; the IMPLEMENT's landmines section runs 1–26 with #26 verbatim-matching the prompts copy; prompts #12/#21 match IMPLEMENT #12/#21 in substance. The v8.1.1→v8.1.2 ledger delta is exactly the one new entry (26) — no settled disposition drifted.
- **Path references in the fold diffs — all resolve**: `v8_1_0_GAP_REVIEW_B/C/D.md`, `archive/v8_0/v8_0_21_GAP_REVIEW_A.md` + `v8_0_21_REVIEW_PROMPTS.md`, `PROJECT_UPDATE.md`, `.agents/DEV_RULES.md`, `.agents/STRIPE_CUSTOM_CHECKOUT_GUIDE.md`, `.agents/_DESIGN/CLAUDE_DESIGN_COLLAB.md` all exist. Future-file references (`api/_lib/contract-sections-library.ts` etc.) are declared as Slice-1/2 deliverables — not path claims.
- **Stale version references**: none. README (`:60`), CP header (`:4`), CP roadmap (`:106`), CP related-docs (`:290`) all point at `v8_1_2_IMPLEMENT.md`; the IMPLEMENT's design cross-ref points at `v8_1_2_ADDENDUM_DESIGN.md`; the round-2 prompt blocks write to `v8_1_2_GAP_REVIEW_B/C/D.md`. Every remaining `v8_1_0` citation is a round-1 record reference (correct per the charge); every `v8.1.1` mention is genealogy prose, not a file pointer.
- **The worktree matches the fold commits**: current `v8_1_2_IMPLEMENT.md` and `v8_1_2_ADDENDUM_DESIGN.md` are byte-identical to their `4f47c40`/`135e421` blobs (the two later commits touched only CP + README + prompts).
- **The ADDENDUM folds**: v8.1.0→v8.1.1 landed F7 (the admin activate-signing affordance opens the Slice-2 inventory bullet) and F13 (mandate 3 pins list/get/write response envelopes as `data-flow.md` seam-pin deliverables before CD builds); v8.1.1→v8.1.2 is title-only, exactly as the lockstep commit claims.
- **The CP folds**: the v8.1.1 enumeration additions (open-to-client, update, upsert-/delete-payment, cancel, void-payment, request-payment, the `jobs get` events read-side, documents-generate machine-internal, the tenant-scoping sentence, the file-tree `v8_0/ + v8_1/` fix — closing round-1's B2 finding) and the v8.1.2 create-session line ("returns the session client_secret + the pay page's display payload — amount, remaining balance, discount line; exact shape at Slice-3 detailing") match the IMPLEMENT's Slice 1/3 text point-for-point — F9 now lives in both docs.
- **The prompts regeneration**: superseded round-1 charge paragraphs trimmed (killing the `.alias[]` residue that had been quoted inside B2's own block), C2's DO-NOT-LAUNCH gate replaced with the resolution-confirm charge, the scope note bumped to v8.1.2, D2's depth-rule + handoff-test definitions retained. Every rewritten fold paragraph checked for paren/bracket balance — all net 0 (header, resolution note, Phase 0.4 intro, rollback line, Phase 0.5 checkpoint).
- **Fork-language sweep**: no "OPEN" or "unresolved" fork language survives anywhere; the Phase 0.4 note is ✓-RESOLVED form, the header says resolved, CP says "the resolved DNS fork folded", and the cross-ref's "C1 fork open" correctly describes the historical round-1 record.
- **Phase 0.5 coexistence marker**: present (`:868`) and consistent with landmine 26 (MX + SPF TXT coexist with the A record; "the collision this used to be is resolved").

---

## Review-lens summary

- **(a) Value**: the five folds land a packet a fresh builder can still execute start-to-finish — the one command block the folds rewrote (Phase 0.4) is shell-correct, chained, guarded, and valid-JSON'd, and the alias-confirm command now emits the right thing on this machine's CLI. The two residues are prose in a rollback/comment, not in any executed path.
- **(b) Broader mandate, within scope**: the hunt covered every hunk of all eight fold commits (IMPLEMENT ×2, ADDENDUM ×2, PROMPTS ×2, CP+README ×2) — not just the five charge items; the design addendum's two folds were verified, not skipped.
- **(c) Flag-don't-assert**: nothing here depends on an unseen service; every claim above is a repo read, a diff read, or read-only command output (`vercel inspect`/`ls`/`whoami`, `dig`, `jq`, `bash -n`). The standing open flags from B1 (wrangler surface, Resend record set, storage.buckets insert, `--sso` toggle, etc.) are untouched by these folds and stay as-floored.

**Verdict: READY TO BUILD** (fold B2-1's one-line rollback fix and B2-2's one-clause comment fix — both are C1-resolution residue outside any executed command; no re-review needed after the fold).
