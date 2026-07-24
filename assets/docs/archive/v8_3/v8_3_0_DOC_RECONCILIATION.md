# v8.3.0 — Doc reconciliation fix-list (FIRST TASK of the Slice-1 detailing phase)

> ✅ **EXECUTED (2026-07-24, the v8.3.1 round).** Every item below was worked: the packet fixes landed in `packet/` (B5/B6/E5/D5-seam), the live-doc fixes in `CONTRACT_PAYMENTS.md`/`README.md`/`.example.env`/`.env.reference`/the v8_2 kickoff banner, the guide-level fixes in the new **`v8_3_1_IMPLEMENT.md` + three addenda** (B1 blob cut, C1/C3/C4, D1–D5, E1–E4, F1/F2, G1–G3), and the memory fixes in `v8-locked-decisions`/`v8-build-progress` (A1/A2's full active-doc refresh lands with the round's closing memory update). Three pre-corrections from `INITIAL_MID_BUILD_GAP_REVIEW_PLAN/EXCLUSIVELY_EXECUTABLE_GAPS.md` §0 were honored (no `_RATIONALE.md` hunt; SETUP owned by Sean's companion + the IMPLEMENT block; no default gap-review rounds for reverse gaps). Checkboxes left as-written — this file is now archaeology.

**Why this exists.** A fresh-eyes breadth pass (2026-07-22) swept the whole doc set + memory for drift. It found real contradictions that would mislead a fresh instance. **This list is the first task of the next phase** — reconcile it BEFORE detailing Slice 1, because several items would otherwise be re-opened or built wrong.

Ordering is by *how likely the stale line is to be acted on*, not by severity of wording.

## A. Wrong active-doc pointers (a fresh instance reads these FIRST)

- [ ] **`memory/MEMORY.md`** — the `v8-planning-status` index line says "**active doc = `archive/v8_2/v8_2_0_IMPLEMENT.md`**". The active doc is **`archive/v8_3/v8_3_0_IMPLEMENT.md`**.
- [ ] **`memory/v8-planning-status.md`** — frontmatter + body say "NEXT = a fresh execution orchestrator builds **Slice 0**" and "the ACTIVE build guide is v8_2_0". Slice 0 shipped. Either retire this memory or reframe it as *historical planning record*.
- [ ] **`assets/docs/CONTRACT_PAYMENTS.md:4`** (+ `:106`, `:118`, `:222`, `:295`) — "the active build guide is `archive/v8_2/v8_2_0_IMPLEMENT.md`". Also the masthead still reads **Version: v8.2.0** → v8.3.0.
- [ ] **`README.md`** — "Active roadmap" table row points at `v8_2_0_IMPLEMENT.md`.
- [ ] **`assets/docs/archive/v8_2/BUILD_KICKOFF_PROMPT.md`** — a copy-paste-ready prompt that opens "Time to build. Execute **Slice 0** … gate-certified, all decisions made." Reads as current and safe. **Add a SUPERSEDED banner at the top.**

## B. Superseded content still written in the imperative

- [ ] **`v8_3_0_IMPLEMENT.md` — the Slice-1 blob under `## Later (direction only)`.** ~1,900 words that still pose SIX questions the design passes already closed: stale-agree ("do NOT build the literal rule as-is"), the edit-lock boundary, the `kind` enum mapping, booking-payment-position vs `kind='deposit'` firing, the future-dated first row, and zero-net-owed. All are settled in the "Imminent slice — Slice 1" section. **Biggest process hazard in the corpus** — a fresh instance told to "detail Slice 1" will use this as its scope document and re-open all six. Verify the SUPERSEDED banner is present, unmissable, and immediately above the blob; consider cutting the blob entirely now that the Imminent section carries the settled truth.
- [ ] **`v8_3_0_TEMPLATE_SPEC.md` §7 "What Sean does"** — a 9-item *hand-transcription* checklist ("type the static frame", "for each of the 21 sections … put `{{section_<key>}}` …", "search the doc for `{{`"). Superseded: content is inserted **programmatically via `batchUpdate`**; Sean does **visual design only**. Also `TEMPLATE_SPEC:288` ("exactly what Sean pastes") contradicts `:660`. Rewrite §7 as "what Sean does = design the look; the app inserts the text."
- [ ] **`v8_3_0_TEMPLATE_SPEC.md:22`** — "`GOOGLE_TEMPLATE_BALANCE_ID` **stays permanently empty** in `.example.env` / `.env.reference`". It was **deleted** from both, plus Vercel. Acting on this re-adds a retired var to three scopes.
- [ ] **`v8_3_0_TEMPLATE_SPEC.md:653`** + **`CONTRACT_PAYMENTS.md:200`** — both still say the blank docs get created and the `GOOGLE_TEMPLATE_*` ids "stay empty until Slice 2". **Already DONE** (2026-07-22): both docs exist, ids recorded in `.env.reference` and seeded to all three Vercel scopes.
- [ ] **`packet/data-flow.md`** — "## ID note — **Sean to confirm**". It **was** confirmed 2026-07-22 (`REVERSE_GAPS.md` #1). This file is in the live CD packet.
- [ ] **`packet/brief.md:27`** — "see **§ 3** and **the anchor you receive**". §3 is *Thesis* (nothing aesthetic), and there IS no anchor yet (deferred; it emerges from the CD session). A dangling promise inside the file that declares itself CD's whole world.

## C. Locked-decision blocks carrying superseded facts (worst place for staleness)

- [ ] **`v8_3_0_IMPLEMENT.md` locked decision #5** — "PDFs via Google Docs templates (contract, invoice, **balance**)". Now **two** templates; `balance` retired.
- [ ] **`memory/v8-locked-decisions.md` #5** — same three-template error, PLUS "**reuse existing OAuth client**" which Deviation #2 overturned (a brand-new Google Cloud project was created).
- [ ] **`v8_3_0_IMPLEMENT.md` locked decision #11** + **`memory/v8-locked-decisions.md` #11** — "`mkid --prefix job --family pay` … **shared stem across a job's document set**" (memory says `--family cus,pay`). Superseded by the CONFIRMED fold: **each `payment_requests.id` is a fresh unique `mkid --prefix pay`**; the shared `pay_` family stem is vestigial. (Also: a client id can never share a job's stem — one client, many jobs.)
- [ ] Same stale `--family pay` phrasing at **`v8_3_0_IMPLEMENT.md`** Slice-1 blob and **`v8_3_0_ADDENDUM_DESIGN.md:17`**.

## D. Same-file / cross-file contradictions

- [ ] **SSO at go-live** — `v8_3_0_IMPLEMENT.md:51` (Roadmap) says "preview protection **ON**"; `:1146`, `CONTRACT_PAYMENTS.md:264` and memory all say it **STAYS OFF** until the project is fully complete. Line 51 is the lone survivor and it's in the Roadmap, which skimmers read.
- [ ] **`client_email` class — three live versions.** Authoritative = **read-only projection of `clients.email`** (catalog, `data-flow.md`, `data.js`, IMPLEMENT). Stale: **`memory/v8-build-progress.md`** says "admin-only"; **`v8_3_0_DESIGN_PASS_NEGOTIATION.md`** says "admin-only" in its revision banner, "either-party" in the retained first-cut table, and "decoupled from `clients.email`" in its backend-needs section. The IMPLEMENT tells readers the passes are "the settled logic," so all three are live.
- [ ] **Embed array name** — `payments` (data-flow, data.js, brief, payments pass) vs `payment_requests` (negotiation pass `jobs.get` example). Seam names must match line-for-line; pick `payments` and fix the negotiation pass.
- [ ] **Field count** — 19 everywhere except the negotiation pass's retained 21-row table (same block that carries the wrong `client_email` class).
- [ ] **`work_end`** — dropped from the catalog, but still in `jobs` (live column), `data-flow.md` entity + example, `data.js`, and the negotiation pass's freeze-time canonicalization. Worse: **`v8_3_0_IMPLEMENT.md:79`** folds "`work_*`/`legal_jurisdiction` freeze-time canonicalization" — the `work_*` glob silently re-includes `work_end` and will produce code writing a column nothing populates.
- [ ] **`CONTRACT_PAYMENTS.md:136–147`** — the lifecycle says "all **eight** `jobs.status` values" with no `agreed → negotiating` revert arrow (the settled **ninth** transition), and still calls the first-payment-firing edge case "**pending Slice-1 design pass**" though it's resolved. **Angle C reads the architecture doc first** — it would gap-review Slice 1 against a state machine missing Slice 1's own transition.
- [ ] **`memory/v8-build-progress.md`** — says the CD flagship is "the negotiation form (recommended)" AND, later, Sean's correction to use something simpler. Also says "NEXT: Sean resolves the aesthetic anchor → **then** the gate," which contradicts the two-tracks-in-parallel model (the anchor does NOT block the CC track).
- [ ] **`memory/v8-build-progress.md`** — says the `CLAUDE_DESIGN_COLLAB.md` v1.4.0 edit is "uncommitted." It was committed (`80e3d87`).

## E. Stale cross-references (send a reader to a wrong/missing file)

- [ ] `v8_3_0_IMPLEMENT.md` — "**`_RATIONALE.md` in this directory**" (×2). It does **not** exist in `v8_3/` (it's in `v8_2/`).
- [ ] `v8_3_0_IMPLEMENT.md` — "Design → **`v8_2_0_ADDENDUM_DESIGN.md`** (direction-level)". Active is `v8_3_0_ADDENDUM_DESIGN.md`, no longer direction-level.
- [ ] `v8_3_0_IMPLEMENT.md` — "Method → `.agents/DEV_RULES.md` (**v4.8.0**)". Repo carries **v4.11.0** — the version introducing the SETUP rule the next phase depends on.
- [ ] `v8_3_0_ADDENDUM_DESIGN.md:4` — "per `CLAUDE_DESIGN_COLLAB.md` (**v1.2.0**)". Repo carries **v1.4.0**.
- [ ] `packet/data.js` + `data-flow.md` — mock has client `cus_ab12cd` owning job `job_ab12cd` (**same stem**), impossible since one client has many jobs. Also `data-flow.md` shows `contract_sections.position: 0` while `TEMPLATE_SPEC` library positions start at 10.
- [ ] `.env.reference` carries four keys absent from `.example.env` (`ORDER_NOTIFY_EMAIL`, `PRODUCT_API_KEY`, `RESEND_FROM_EMAIL`, `RESEND_REPLY_TO_EMAIL`) though the architecture doc calls `.example.env` "the complete list". Likely strays from another project — reconcile.

## F. THE BIG GAP — there is no SETUP block

`DEV_RULES` v4.11.0 §SETUP: *"zero 'for the human' items scattered through its phases … anything bigger lands in ONE named SETUP block at the top of the build guide … execution does not open while a SETUP item is outstanding."* It explicitly names **contract-payments v8** as the observed failure case for the renamed-preflight anti-pattern.

`v8_3_0_IMPLEMENT.md` has **no SETUP section**, and its "Open calls for Sean" lists only two — both ✅ resolved. **A fresh instance reading top-to-bottom concludes there are zero open human items. There are at least ten**, currently scattered:

| Human item                                                                                 | Currently hiding in                 |
| ------------------------------------------------------------------------------------------ | ----------------------------------- |
| Google Places: enable billing, enable Places API (New), referrer-restricted key, quota cap | `packet/contract-fields.catalog.md` |
| Stripe webhook `webhook_endpoints create` — test **and** live, written together            | Slice-3 direction paragraph         |
| Net payment terms (draft: 7 days) + late fee (draft: $150) confirmation                    | `TEMPLATE_SPEC` open questions      |
| `jobs.work_end` orphan-column call                                                         | `TEMPLATE_SPEC` open questions      |
| Revision rates ($435/day, $88/hour) confirmation                                           | `TEMPLATE_SPEC` open questions      |
| Which contractor email prints on documents                                                 | `TEMPLATE_SPEC` open questions      |
| Document number scheme (`KON-`/`INV-`)                                                     | `TEMPLATE_SPEC` open questions      |
| Pre-signed review copy — Sean's comfort call                                               | `TEMPLATE_SPEC` open questions      |
| Aesthetic anchor (taste call) + simple flagship pick                                       | memory + IMPLEMENT                  |
| The legacy contract TEXT Sean must supply                                                  | memory                              |

- [ ] **Author a single `## SETUP` block at the top of `v8_3_0_IMPLEMENT.md`** collecting all of the above, each with its 3-minute-rule disposition (agent-runnable now vs. needs Sean at a terminal), to be burned down during planning and **empty by execution kickoff**.
- [ ] **No env home for the Places key** — add `GOOGLE_PLACES_API_KEY` (or the chosen provider's name) to `.example.env` + `.env.reference`.

## G. Route ambiguity for the next phase

- [ ] **Breadth-before-gate is missing from the IMPLEMENT.** `:57` reads "detail → the A/B/C/D gate" with no breadth pass between. `DEV_RULES` requires: fold → **re-run breadth subagents** → *then* the fresh-instance gate, and "**the gate is never the first reviewer**." State it in the IMPLEMENT so it can't be skipped.
- [ ] **Say explicitly which section is the Slice-1 detailing spine** — the 30-line "Imminent slice" summary, or the (superseded) 1,900-word blob. Not currently stated.
- [ ] **Resolve anchor-blocks-gate** — memory implies the gate waits on the aesthetic anchor; the IMPLEMENT says the two tracks run in parallel. The CC track does **not** wait.
