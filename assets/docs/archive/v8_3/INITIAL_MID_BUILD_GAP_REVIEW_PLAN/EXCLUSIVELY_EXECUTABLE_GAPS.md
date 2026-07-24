# What the build guide still doesn't answer — gap inventory for the Slice-1 detailing round

**Who this is for.** The Build-Guide Orchestrator taking `v8_3_0_IMPLEMENT.md` back through detailing + gap reviews. Companion to `time-to-build-execute-linked-moonbeam.md` in this folder (the phase plan). Written by the execution-side instance after reading the whole v8_3 corpus, the schema, and the Slice-0 as-built code.

**What counts as a gap here.** Not "underdocumented" — *a place a builder would have to decide something*, per DEV_RULES: the builder LOCATES and APPLIES, never DISCOVERS or DECIDES. Slice 0 is the calibration bar (exact commands, exact file contents, exact captures). Slice 1 currently sits at summary depth: it names every action and its envelope, and settles the logic — but no file is specced, no code is written, and the items below are decisions nobody has made.

Each entry marks **CONFIRMED** (I verified it against the repo/schema/scripts) or **NEEDS-VERIFICATION** (I could not see enough to be sure — treat as a question, not a defect).

## 0. First: three things the reconciliation fix-list gets wrong

`v8_3_0_DOC_RECONCILIATION.md` was written before Sean's context about how the CD collaboration actually works. Correct these before working the list, or the round will "fix" things that aren't broken:

- **`_RATIONALE.md` missing is BY DESIGN, not a stale cross-reference.** Sean: it is created *once*, after the A/B/C/D reviews complete, as part of condensing the guide down to exclusively-executable content. It never travels forward with the docs. The fix is to correct the IMPLEMENT's forward-reference wording (it currently promises a file that won't exist until this round's own condense), not to hunt for the file.
- **SETUP has already moved out** to `v8_3_0_SETUP.md` and Sean owns it. The remaining job is the `## SETUP` block *inside* the IMPLEMENT plus removing each item from the five places it's currently hiding — and making sure the guide states, at each point of use, when a SETUP item must be back in hand.
- **The `REVERSE_GAPS.md` protocol is not an unfinished mechanism.** It is the settled channel: CD self-reports needs it discovers while prototyping, Sean has already approved them live in that hands-on session, and only the *integration* needs assessing. Don't plan additional gap-review rounds for reverse gaps by default — Sean's standing note is that running a couple of cheap peer agents over the received `REVERSE_GAPS.md` is never a bad idea, and it's also possible this build produces none, since it's the first one planned with CD in the loop from the start.

## 1. Load-bearing — these stop a builder cold

**1.1 · Runtime ID minting has no mechanism at all. CONFIRMED — the sharpest gap in the corpus.**

`mkid` is a local shell script (`~/bin/mkid`) that `exec`s `python3 ~/Development/scripts/uid/mkid.py`. But `cus_`, `job_`, and `pay_` ids are all minted **inside Vercel functions at request time** — `create-client`, `jobs create`, `upsert-payment`. A serverless function cannot shell out to a script on Sean's laptop. Every document says "mkid" as though it were reachable: locked decision 11, landmine 17, `packet/data-flow.md`'s ID note, `REVERSE_GAPS.md` #1, the payments pass, the addendum. Slice 0 never caught this because Slice 0 created no rows.

- **What the guide must add:** an `api/_lib/ids.ts` port, specced exactly. The source algorithm (verified in `idgen.py`): Crockford base32 alphabet `0123456789abcdefghjkmnpqrstvwxyz` (no `i/l/o/u`), body length **14**, cryptographic entropy (`secrets` in Python → `crypto.randomBytes`/`webcrypto` in Node, never `Math.random`), format `<prefix>_<body>`.
- Say explicitly that **`mkid` the CLI is a planning-time tool only** and the runtime uses the port, so the two can't drift.
- Pin PK-collision handling (unique-violation → retry N times) — cheap, and the alternative is a 500 nobody can reproduce.
- Note `--family` is now **vestigial**: `pay_` ids are per-row unique (REVERSE_GAPS #1, Sean-confirmed) and a client id can never share a job's stem. Nothing in Slice 1 needs family minting.
- This deserves a **landmines-ledger entry**, because "just use mkid" is the natural wrong answer.

**1.2 · The `vercel.json` rewrite map contradicts the pinned seam. CONFIRMED.**

`packet/data-flow.md` pins every action as `POST /api/<file>?_action=<name>` with **`job_id` in the body**. The shipped `vercel.json` instead carries `/api/jobs/:id/fields` → `/api/jobs?id=:id&_action=update-fields` — a path parameter named `id`, not a body `job_id`. Two addressing schemes, both live, and the seam is the one CD is building against.

- Only **2 of the 13** `/api/jobs` actions have rewrites; `list-clients`, `get-client`, and `/api/email` have none.
- Decide one scheme and write the complete map. If the pretty paths aren't used (CD's brief tells CD to call `?_action=` directly), say so and prune them rather than leaving a contradictory map in the repo.
- Confirm the Slice-3 `/api/checkout/*` entries stay inert-but-present, as in Slice 0's pattern.

**1.3 · No transaction or atomicity story for any multi-row write. CONFIRMED unplanned.**

`supabase-js` has no client-side transactions, and several Slice-1 actions are inherently compound:

- `jobs create` writes a job row + ~15 `contract_fields` rows + 21 `contract_sections` rows + a `job_created` event.
- `cancel` bulk-flips every `pending`/`requested` payment row + writes an event.
- `update-fields` writes N field rows + N events and may flip `jobs.status`.
- **Worst case — `create-client` spans three systems**: `auth.admin.createUser` → `clients` row → Stripe Customer. A failure midway leaves an orphan auth user holding the unique email, so the retry fails too, and there is no documented cleanup.

The guide needs an explicit decision per compound action: a Postgres function called via RPC, or a documented compensating/idempotent ordering with a stated partial-failure state. Either is fine; silence is not.

**1.4 · `add-section` is a Slice-1 action whose key-minting was deferred to Slice 2. CONFIRMED.**

`v8_3_0_DESIGN_PASS_NEGOTIATION.md:159` specs `add-section` as inserting "a row with a newly-minted `section_key` (unique within the job; **the key-minting detail and body template are Slice 2**)". But `add-section` ships in Slice 1 — it's Surface 5 in the CD brief and an action in `data-flow.md`. Slice 1 cannot build it without the key format, uniqueness strategy against the `(job_id, section_key)` PK, the starting `position` for an inserted section, and what body a new section starts with.

**1.5 · Notification-email fan-out is completely unspecified. CONFIRMED — nothing in any doc addresses it.**

`update-fields` accepts `fields:[…]` — N fields in one call — and every field/section change "emails the other party." Editing twelve fields in one save produces what: twelve emails, one digest, or a debounced send? Same question for a burst of section edits. This is the kind of omission that ships as a real product bug and then gets patched at 2am.

**1.6 · "Passwordless invite" contradicts the zero-auth-email decision. CONFIRMED ambiguity.**

`data-flow.md` says `open-to-client` "Sends the passwordless invite." Locked decision 3 and IMPLEMENT:1140 say platform emails **never** carry credentials, delivery is out-of-band, and Supabase signups/auth emails are disabled. "Passwordless invite" reads exactly like a Supabase magic link — which would be an auth email, and is off. One sentence pinning the literal URL (a plain link to the login page, no token) closes it. Worth fixing in the packet too, since CD reads that line.

## 2. Slice-1 backend detail that simply doesn't exist yet

None of this is *wrong* — it has just never been written, and it's the bulk of the round.

- **No file inventory, no code.** Every module is named in prose and specced nowhere: `api/jobs.ts` (13 actions), `api/email.ts`, `api/_lib/contract-fields.ts`, `api/_lib/events.ts`, `api/_lib/money.ts`, `api/_lib/email.ts`, `api/_lib/emails/*`, `api/_lib/contract-sections-library.ts`, `api/_lib/ids.ts` (§1.1). Plus the `api/_lib/supa.ts` extensions — `requireAdmin`, `requireJobAccess`, and the `must_change_password` 403 gate — against the real 22-line file that exists today.
- **No canonical error table.** Codes are scattered through `data-flow.md` (400 / 403 / 409 / 422 / 423) and the UI binds to literal strings like `must_review_first`. One table: action × condition × status × error string.
- **The `agree` predicate has no query.** "Agrees must postdate the last content change" means computing `last_change_at` from `events` on every call (the negotiation pass §9 confirms it's recomputed, deliberately uncached). The SQL, the ordering, and whether an index is needed are unwritten.
- **`money` / `schedule_summary` computation is unwritten** — server-side, exact shapes already pinned in `data-flow.md`, code absent.
- **Temp-password minting** — length, charset, entropy source, and the exact `auth.admin.createUser` / `admin.updateUserById` calls.
- **Stripe in `create-client`** — client init, `customers.create` params, idempotency key, and where it sits in the failure ordering (§1.3).
- **Email transport** — Resend's payload/attachment shape is *still on the guide's own execution-time-verifies list*, the three templates (invite, change-review, contract-agreed) don't exist as copy or HTML, and no send specifies its `email_log` write.
- **The Cloudflare Email Worker.** Slice 0's Phase 0.5 states outright: "The Email Worker REPLACES this rule in SLICE 1 (when /api/email exists to POST to)." There is no worker source, no `wrangler deploy`, no `INBOUND_TARGET` wiring, and no removal step for the plain-forward rule it replaces.
- **Tenant scoping is named, never enumerated.** RLS is locked with no policies, so isolation is *entirely* manual per query. The invariant is stated; the per-query checklist that makes it auditable is not.
- **Client-role response filtering is ambiguous, and it's a security boundary.** `brief.md` says admin-only fields are "hidden/read-only" to the client. Does `jobs.get` strip `contractor_legal_name` from a client's response, or send it flagged read-only? "Read-only in the UI" is not isolation.
- **No Slice-1 exit gate, no subagent groupings, no rollback notes** — all three exist for Slice 0 and are part of what makes it executable. The exit gate should be curl-drivable end-to-end with no UI at all (create client → temp password → create job → open-to-client → both parties edit → flags → review → agree → stale-agree invalidation → schedule authoring → cancel), plus negative tests for tenant isolation and `draft` invisibility.

## 3. The template / placeholder layer — the part Sean flagged this morning

`v8_3_0_TEMPLATE_SPEC.md` is strong (678 lines, 21 sections with full bodies, a legacy→v8 mapping, the nested-placeholder ordering rule). But it has **never been gap reviewed**, and it is exactly where Sean's instinct is right: the placeholders must mirror database keys, and a hand-typed `{{client_adress_city}}` renders as literal text in a signed legal contract.

- **§5's placeholder → data-source mapping is the artifact that must byte-match** `contract-fields.catalog.md` + the schema columns, in both directions. That trace has not been run. It is exactly the D-angle contract walk, applied to templates instead of endpoints.
- **Numbering and placement disagree. CONFIRMED contradiction.** §2a renders `{{section_<key>_title}}` as `"<n>. <title>"` where `n` is the ordinal among live sections **sorted by `position`**. But §6 #6 renders every party-added section into the `{{additional_sections}}` appendix **after all 21 slots, regardless of position**. So a section added at position 45 is numbered 5 and prints after clause 21. One of the two rules has to give.
- **`{{payment_schedule}}` has no format.** "One app-generated block, formatted by the app before the replace" — but the layout, currency formatting, date formatting, and what a `trigger_type='manual'` row shows in the date column are all unwritten. It's the money section of a legal contract.
- **Sean's markdown-vs-JSON question is a real open decision.** `contract_sections.body` is `text`. `brief.md` tells CD the bodies are "rich text (a markdown subset)" with `{{placeholders}}` that "must survive editing untouched." `REVERSE_GAPS.md` #4 defers both the supported subset *and* the markdown→Docs translation to Slice 2. Net: Slice 1 is being asked to build a section editor for a subset nobody has pinned, and nothing decides whether the stored form is markdown text or a structured representation. This needs settling before the editor is built — and CD needs the answer for the section-editor surface.
- **Nothing validates that an edit preserved its tokens.** If a client deletes `{{project_scope}}` while rewriting a clause, the signed PDF silently loses the scope. Server-side token-preservation validation is unplanned.
- **`packet/data.js` carries a `terms` section that TEMPLATE_SPEC says is superseded by `payment`** — a live inconsistency inside the packet CD is about to receive.
- **The seven contract-terms answers** (net terms, late fee, revision rates, contractor email, doc-number scheme, pre-signed review copy, `work_end`) are template-static text and sit on Sean's SETUP list. Only `work_end` touches Slice 1: detail against option (a) — the orphan column left unwritten — so (b)/(c) stay a small delta.

## 4. The CC ↔ CD boundary — stated nowhere

- **Who writes the Google Places call?** CD designs the autocomplete input (it's in the brief); CC wires the API. That split isn't written down. Also missing: the `GOOGLE_PLACES_API_KEY` env home in `.example.env` / `.env.reference`, the exact restrictive field-mask string that keeps it in the free Essentials tier, and the session-token flow. The cost invariants are in the catalog; the code isn't anywhere.
- **How CD's `tokens.css` lands.** `assets/css/main.css` already ships a `:root` token block precisely so Slice 1 replaces *values through the block* rather than ripping out CSS (addendum mandate 2). The integration step should say that in one line so nobody re-authors the stylesheet.
- **The handback shape itself** — PORTABLE / SEAM / SANDBOX-ONLY tagging, the line-by-line trap hunt, swapping `data.js`'s mock arrays for real `fetch` calls without touching markup, and disposing every `REVERSE_GAPS.md` entry in writing. Sean's call: the guide carries this integration shape, and no throwaway in-repo UI is ever written.

## 5. Not gaps — do not "fix" these

- `_RATIONALE.md` is absent by design (created at condense, after the gate).
- `{{additional_sections}}` landing in an appendix is a deliberate, priced tradeoff (§6 #6) — the numbering conflict in §3 above is the bug, not the appendix.
- No continuous `discount ≤ total` CHECK and no `position`-reorder migration — both closed on purpose by the payments pass.
- Section deletion riding its event + email rather than a blocking flag — resolved in design; the soft-delete column is a named Slice-2 option, not a Slice-1 miss.
- The packet + `REVERSE_GAPS.md` model itself.
