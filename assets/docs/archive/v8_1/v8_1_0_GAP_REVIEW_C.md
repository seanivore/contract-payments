# v8.1.0 Gap Review — Block C (Integration: repo + architecture + web)

**Reviewer**: fresh peer-agent instance, 2026-07-21. **Read in full**: `CONTRACT_PAYMENTS.md`, `v8_1_0_IMPLEMENT.md`, `v8_1_0_ADDENDUM_DESIGN.md`; compared against `~/Development/everlastings-website/vercel.json` + `EVERLASTINGS_STORE.md`; live-verified against Cloudflare/Stripe/Supabase/Vercel/Google docs and live DNS (`dig`) 2026-07-21. Changed nothing.

**Verdict: NEEDS ANOTHER PASS (NARROW)** — one HIGH external-platform collision (C1, a Sean fork) plus a small set of direction-level naming fixes; everything else in the integration surface checked out, often with independent machine confirmation.

**Single most important integration risk**: C1 — the receive half of the email architecture wants MX records at the exact hostname the production website CNAME occupies, and the plan never reconciles the two.

---

## Ranked findings

### C1 — HIGH: Email Routing's MX at `contract.august.style` collides with the production-domain CNAME at the same name

**Location**: Phase 0.4 (CNAME adds) × Phase 0.5 RECEIVE (Routing subdomain add) × locked decision 4/10 × CP § Email Architecture × Slice 0 gate item 4 × Slice 1 inbound worker.

**Issue**: Phase 0.4 creates a DNS-only (gray-cloud) CNAME at `contract.august.style` → the per-project Vercel target. Phase 0.5 then adds the `contract` subdomain to Cloudflare Email Routing, which installs **MX (route1/2/3.mx.cloudflare.net) + an SPF TXT at that same hostname** — Cloudflare's subdomain-routing doc confirms "Cloudflare adds the required DNS records to the subdomain". A CNAME may not coexist with other record types at one label (RFC 1034; Cloudflare's own conflict doc gives the same rationale), and Cloudflare community guidance on this exact pair says an MX can only share the label if the CNAME is **flattened** — via proxying (orange cloud) or the "Flatten all CNAMEs"/per-record Flatten options, which Cloudflare's setup doc marks **paid-plans-only** (free plans flatten at the apex only). The plan's only coexistence note covers SPF-TXT merging, not this. Resend's SEND records are unaffected (its Return-Path lives on the `send` subdomain by default, DKIM at `resend._domainkey.*` — nothing at the bare name), so **sending survives; receiving is the broken half**: gate item 4's reply test, CP's "Receive: Email Routing → Email Worker" architecture, and Slice 1's inbound `email_log` capture all sit on MX-at-`contract`.

One honest caveat, flag-don't-assert: Cloudflare's official records-with-same-name doc enumerates only A/AAAA/CNAME conflicts — it does not name MX/TXT — so whether the dashboard/API **refuses** the combination or **accepts it into a broken/misconfigured state** is not documented. Either outcome breaks Phase 0.5 as written.

**Concrete fix (two parts)**:
1. **Probe before committing** (cheap, decisive, Phase 0.4-time): after adding the `contract` CNAME, POST a disposable MX record at `contract.august.style` via the same API and observe accept/reject; if accepted, `dig MX contract.august.style` + `dig CNAME contract.august.style` against Cloudflare's resolvers to confirm both types actually resolve; delete the probe. (Or invert: do 0.5's dashboard subdomain-add first and then attempt the CNAME.)
2. **Pre-agree the fallback as a Sean fork** — every candidate touches a locked surface, so surface it, don't paper over it: **(a)** proxy (orange-cloud) the `contract` CNAME so it flattens — free, but contradicts landmine 10 / Vercel's DNS-only recommendation and re-opens the Cloudflare-proxy-in-front-of-Vercel cert/verification class; **(b)** point `contract.august.style` with **A record(s)** instead of a CNAME (A + MX coexist cleanly) — but Vercel's current doc prescribes A for **apex** domains and CNAME for subdomains, so the A-for-subdomain path (classic `76.76.21.21`, or whatever the dashboard shows for this project) is needs-verification against Vercel and is a less-documented mechanism; **(c)** receive on a different label (e.g. Routing on a `mail.contract` subdomain + Reply-To, or drop platform inbound capture and lean on the apex forward that already reaches Gmail) — keeps DNS clean but changes the reply identity or forfeits Slice 1's `email_log` inbound association, and any apex-rule variant is barred by landmine 13; **(d)** a paid Cloudflare plan for flatten-all — recurring cost for one record. None is free of trade-offs; the plan currently chooses none of them.

**Sources**: developers.cloudflare.com/email-routing/setup/subdomains/ · developers.cloudflare.com/email-routing/setup/email-routing-dns-records/ · developers.cloudflare.com/dns/manage-dns-records/troubleshooting/records-with-same-name/ · developers.cloudflare.com/dns/cname-flattening/set-up-cname-flattening/ (per-record/all-CNAME flattening = paid; API field `settings.flatten_cname`) · community.cloudflare.com/t/subdomain-cname-and-mx-conflict/611819 · community.cloudflare.com/t/cname-and-mx-records-on-same-subdomain/478438 · vercel.com/docs/domains/working-with-domains/add-a-domain (subdomain = CNAME, apex = A, per-project targets) · resend.com/docs/dashboard/domains/introduction ("By default, Resend will use the `send` subdomain for the Return-Path address").

### C2 — MEDIUM: three owned state-machine transitions have no enumerated API action

**Location**: CP § API Surface (`jobs` action list) × IMPLEMENT Slice 1/Slice 3 direction × the lifecycle diagram.

**Issue**: the eight-state machine's transitions each have a prose owner, but three never appear in the enumerated endpoint surface: **`draft → negotiating`** ("admin's explicit open-to-client action" — no `open-to-client` action on `jobs` in either doc), **`* → cancelled`** (Slice 1 owns cancellation + the bulk-void transaction, but no `cancel` action is enumerated), and Slice 3's **single-row void** ("Voiding a single payment request is admin-only…" — no `void-payment` action named, though `request-payment`'s text calls itself "the natural home for the paired-adjustment-on-single-void rule"). Same class as the A-round F5/F6 finding (surfaces named ≠ actions enumerated); a builder enumerating endpoints from § API Surface would ship a machine with three orphan transitions. All three are actions on the existing `jobs` file — zero function-count impact.

**Concrete fix**: add `open-to-client` + `cancel` (Slice 1) and `void-payment` (Slice 3) to CP § API Surface's `jobs` list and the IMPLEMENT's Slice-1/3 action inventories; rewrite-map entries when those slices detail. `lane: D` shadow: the addendum's interface-contract trace should pick these up as button-with-no-endpoint surfaces.

### C3 — MEDIUM: `agreed` is not a stable state — nothing owns a post-agree edit

**Location**: lifecycle (CP § How It Actually Works) × Slice 1 stale-agree note × Slice 2 "editable until `agreed`".

**Issue**: fields and sections are editable by either party "at any time," and the named stale-agree design-pass input only covers agrees that predate later changes **during `negotiating`**. Nothing answers: a field/section changes while status is already `agreed` (or `signing`). Either edits lock at `agreed` (contradicting "at any time," and Slice 2's "editable until `agreed`" implies exactly this lock without saying who enforces it) or the job must revert `agreed → negotiating` — a ninth transition with no owner. Also unpinned: whether the invoice/contract PDFs generated at `activate-signing` could go stale against a mid-`signing` edit (the `signatures.document_id` + sha256 pins what was signed, but the edit-lock boundary before that is unstated).

**Concrete fix**: extend the existing stale-agree Slice-1 design-pass input to explicitly include (a) the edit-lock boundary (which statuses accept field/section writes — the server gate, not just UI), and (b) if post-agree edits are allowed, the `agreed → negotiating` reversion as an owned transition. One sentence in the Slice-1 direction naming these two as inputs closes it.

### C4 — MEDIUM: the client-ownership scoping invariant is never stated — role checks alone are not tenant isolation

**Location**: CP § API Surface ("verifies JWT + role per request") × Slice 1 "client portal fill-in view (same form, role-filtered)" × the RLS-locked/no-policies design.

**Issue**: with RLS enabled and zero policies, every read/write runs under the secret key — per-request scoping in the functions is the **entire** tenant boundary. Both docs consistently say "verify JWT + check role" and never "check ownership": a literal implementation passes any authenticated client through to any job by id (`jobs get`, `update-fields`, `sign`, `documents get`, `checkout create-session` with someone else's `pr`). The schema supports the check (`clients.auth_user_id` → `client_id` → `jobs.client_id`); the contract just never demands it. Related and equally unstated: `checkout create-session` validating the row's **status** (a `void`/`paid`/`pending` row must not mint a session — a stale payment-email link after a cancellation is the live path to this).

**Concrete fix**: one sentence in CP § API Surface + the Slice-1 direction: every client-role request resolves `auth_user_id → client_id` and scopes all reads/writes to that client's rows (a shared `api/_lib` helper, e.g. `requireJobAccess`), and `checkout create-session` additionally requires the payment_request to be its client's AND in a payable status. `lane: D` shadow for the exact request/response shapes.

### C5 — MEDIUM: the must-change-password "API gate" half has no named owner

**Location**: locked decision 3 / landmine 12 ("app_metadata flag + **API gate**") × Slice 1 auth direction × Phase 0.1 shell.

**Issue**: the flag's only stated consumers are client-side (the shell's view router; Slice 1's refreshSession-after-clear note — which is correct and complete on the JWT-staleness point). No text says data endpoints **reject** a flagged user, so the "forced" change is enforceable only by the browser: a client (or their tooling) calling `/api/jobs` directly with the temp-password session skips the ceremony entirely. `requireUser` already returns `mustChangePassword`, so the gate is one conditional — but nothing assigns it.

**Concrete fix**: Slice-1 direction names the server-side gate: every JWT-gated action except `auth me`/`change-password` returns 403 while `mustChangePassword` is true. One line; closes the gap between "gate" as designed and as owned.

### C6 — MEDIUM: two ledger-integrity edges in the Slice 3/4 direction — open sessions on void/cancel, and post-go-live test-mode writes to the production DB

**Location**: Slice 3 (checkout/webhook/void) + Slice 4 (go-live) direction; locked decision 13.

**Issue (a)**: a Checkout Session already minted for a row that then gets voided (single void or whole-job cancel) stays payable up to its expiry — default **24h** (landmine 2). The webhook would then deliver `checkout.session.completed` for a `void` row; the direction defines idempotent mark-paid but not its behavior on a void row, and nothing expires open sessions at void/cancel time.
**Issue (b)**: preview and production share ONE Supabase project, but Slice 4 splits Stripe modes (live in production, the Slice-3 **test**-mode webhook still registered at `dev.contract.august.style`). After go-live, any test payment exercised on the dev preview marks **real** `payment_requests` rows paid in the production ledger. Preview protection ON gates strangers, not Sean/agents doing a well-meaning post-live regression run.

**Concrete fix**: name both as inputs at Slice-3/4 detailing: (a) void/cancel calls `checkout.sessions.expire` on any open session ref, and mark-paid defines the completed-but-void branch (log + surface, refund conversation — never silent `paid`); (b) a one-line post-go-live rule — disable/delete the test-mode webhook endpoint at promotion, or declare the dev preview payments-off against the shared DB. **Sources**: docs.stripe.com/api/checkout/sessions/expire · docs.stripe.com/api/checkout/sessions/create (expiry bounds, in-plan as landmine 2).

### C7 — LOW: completion is unreachable for zero-net-owed jobs; the single-payment job is the go-live case

**Location**: lifecycle (`complete` owned solely by the final `paid` transition) × schema (`amount_cents > 0`) × Slice 4 migration job.

**Issue**: a 100%-discounted / $0 job satisfies the signing invariant with zero rows → no `paid` event can ever fire → stuck in `signed` forever (`mark-complete` deliberately doesn't set `complete`). Separately, a one-row schedule makes first-paid = final-paid — `signed → active → complete` collapses into one event, and the Slice-4 legacy-client migration job is **exactly** this shape, so the mark-paid ordering (all-paid-wins → `complete`, else `active`) should be stated rather than discovered at go-live.

**Concrete fix**: add both as named Slice-1/3 design-pass inputs (either forbid zero-net-owed at signing-activation, or give `complete` a second owner for the zero-row case; and state all-paid-wins).

### C8 — LOW: `.example.env` (and repo config files) are publicly fetchable on the protection-OFF preview

**Location**: Phase 0.1 `.vercelignore` vs landmine 24's own rationale.

**Issue**: the ignore list covers the planning corpus but not `.example.env` — the complete env-key inventory becomes a public URL on the dev preview (names only, no values; `package.json`/`tsconfig.json` also served, which is conventional). Minor posture leak by the same logic that shipped `.vercelignore` at all.

**Concrete fix**: add `.example.env` to `.vercelignore` (it is documentation, not a runtime file).

### C9 — LOW: `reset-client-password` missing from the Phase 0.1 starting rewrite map

**Location**: Phase 0.1 `vercel.json` vs its own coverage rule ("every path Slice 0 visits plus the known Slice 1–3 shapes").

**Issue**: the map carries the other Slice-1 auth shapes (`create-client`, `change-password`) but not the newly-inventoried `reset-client-password`, which is equally known now (addendum + Slice 1 both name it; Slice 1's text does instruct the later add, so this is consistency polish, not a functional gap).

**Concrete fix**: add `{ "source": "/api/auth/reset-client-password", "destination": "/api/auth?_action=reset-client-password" }` to the 0.1 map.

---

## Notes (no action required, or pre-armed context)

- **`wrangler email routing …` commands are real but absent from the main wrangler commands index** — verified via Cloudflare's own skills reference (`wrangler email routing enable/dns get/rules/addresses`, plus `wrangler email sending`); developers.cloudflare.com/workers/wrangler/commands/ does not list the `email` group. Pre-arming this so a future reviewer doesn't "correct" Phase 0.5 against the index page. Landmine 13 holds.
- **moddatetime citation is stale, failure is loud**: the in-migration comment cites the Postgres-triggers guide, which no longer mentions moddatetime, and the extensions doc doesn't enumerate it. The extension almost certainly ships (long-standing Supabase bundle), and a miss fails the `db push` loudly at the right moment; optional belt: `select 1 from pg_available_extensions where name='moddatetime'` before push. `lane: B`.
- **Parallel subagent groupings vs the orchestrator-owned `.env.reference`**: Phases 0.2 ∥ 0.7-upload both embed `.env.reference` writes, and concurrent strip-then-append rewrites can lose lines (read-modify-write race). The groupings note already reserves `.env.reference` contents to the orchestrator — honoring that means splitting those phases' command blocks between agent and orchestrator at execution; worth remembering, not re-writing. `lane: B`.
- **Hobby cron precision is ±59 minutes** (documented "Per-hour" precision) — `0 9 * * *` fires 09:00–09:59 UTC; harmless for keepalive/firing. Hobby now allows 100 cron jobs (count was never a constraint). The dev-phase pause risk stands as the plan states it: crons hit only the production deployment URL, keepalive inert until Slice 4's first promotion, weekly manual pings + documented dashboard restore are the accepted mitigation.
- **CP file-tree comment still shows `archive/v8_0/` as the planning dir** while the active packet is `v8_1`; the § Related Documentation pointer is already correct. Cosmetic sync at next CP touch.

## Verified clean (integration lenses that checked out)

- **Auth end-to-end (Slice 0)**: the shell's `loadSession` contract matches `requireUser`'s response shape (`userId/role/mustChangePassword`) exactly; failed-sign-in and API-broken branches render errors; `getClaims` + service client is the documented pattern; health's empty-secret guard is correct; the Phase 0.6 ungated mint window is documented with mitigation. Recovery path (zero-auth-email, admin reset, out-of-band delivery) is coherent end-to-end modulo C5/C9.
- **State machine**: all eight states reachable; cancellation's bulk-void is consistent with the signing-time invariant (bulk-void explicitly exempt; `paid` untouched) modulo C2/C3/C6/C7.
- **Flexible-payment schema support**: `payment_requests` + `jobs` carry amount/discount/booking(`deposit`)/milestone/trigger with no contradiction; the position-uniqueness reorder cost, kind-enum mapping, and deposit-fire-rule divergence are already named in-plan as design-pass inputs.
- **Slice 0 phase graph**: no cycles; every consumed value has a producing phase (`SUPABASE_REF`/`SUPABASE_URL` 0.2, `VERCEL_CNAME_TARGET`/`PREVIEW_URL` 0.3, zone/account ids 0.4/0.5, tokens 0.5–0.7), each with capture-guard-record chaining; **confirmed `supabase/config.toml` has zero consumers** — the auth PATCH and the 0.2 rollback both re-source `$REF` from `.env.reference`; `config.toml` is CLI-internal only (and `.vercelignore`d).
- **Function count**: 9 files (auth, jobs, sign, documents, checkout, webhook, email, health, google) — every later addition in the direction text is an `?_action=` on an existing file (incl. C2's three); email-worker is Cloudflare-side; `_lib` excluded with the verify-on-first-deploy guard. Hobby's 12-function cap for framework-less `api/` re-confirmed current (vercel.com/docs/functions/runtimes#functions-created-per-deployment); 4.5MB body cap re-confirmed (vercel.com/docs/functions/limitations).
- **Stripe Slice-3 direction**: `ui_mode:'elements'` rename (old values fail) re-confirmed at docs.stripe.com/changelog/dahlia/2026-03-25/updates-available-checkout-session-ui-modes; current build guide shows `stripe.initCheckoutElementsSdk({clientSecret})` AND `line_items[].price_data` in the same elements example (docs.stripe.com/payments/accept-a-payment?payment-ui=elements&api-integration=checkout) — landmines 1/2 hold; probe-first stays binding per the fleet guide's own rule.
- **Email claims vs reality**: apex hybrid confirmed byte-for-byte by live `dig` (MX route1/2/3.mx.cloudflare.net; `apple-domain=…`, `google-site-verification=…`, SPF `include:_spf.mx.cloudflare.net` TXTs) — landmine 13's starting condition is real; subdomain-routing add confirmed dashboard-only; Routing's 30-domain/zone limit is roomy; `contract.*` currently has no records (clean slate); C1 is the one unreconciled piece.
- **Google plan**: `drive.file` re-confirmed non-sensitive/recommended (developers.google.com/workspace/drive/api/guides/api-specific-auth); app-created-files-only consequence and Production-publish requirement consistent; mint flow's `access_type=offline&prompt=consent` is the refresh-token-forcing form.
- **Supabase claims**: `disable_signup` (boolean) confirmed present in the Management API OpenAPI spec (api.supabase.com/api/v1-json) — behavioral probe per landmine 21 still correctly in place; free-tier pause after ~7 days of low activity confirmed (supabase.com/docs/guides/platform/free-project-pausing); `supabase projects delete` exists on CLI 2.100.0 (rollback valid — verified locally, as were `vercel project protection/inspect` and `domains verify/inspect` on CLI 56.4.0).
- **DNS cutover**: `payments.*`/`dev.payments.*` records confirmed live (GitHub Pages targets) so 0.4's list-confirm-delete has real targets; deletion-before-replacement is the documented deliberate retirement (landmine 20); no takeover exposure (targets are Sean's own gh-pages).
- **Everlastings pattern parity**: `vercel.json` shape matches the proven store (cleanUrls, `?_action=` rewrites, bare cron path); the store doc independently documents the 11/12 function-cap discipline and the empty-`CRON_SECRET`-cron-never-ran incident that landmine 8 encodes.

## Sources

- https://developers.cloudflare.com/email-routing/setup/subdomains/
- https://developers.cloudflare.com/email-routing/setup/email-routing-dns-records/
- https://developers.cloudflare.com/dns/manage-dns-records/troubleshooting/records-with-same-name/
- https://developers.cloudflare.com/dns/cname-flattening/set-up-cname-flattening/
- https://developers.cloudflare.com/dns/troubleshooting/email-issues/
- https://community.cloudflare.com/t/subdomain-cname-and-mx-conflict/611819
- https://community.cloudflare.com/t/cname-and-mx-records-on-same-subdomain/478438
- https://github.com/cloudflare/skills/blob/main/skills/cloudflare-email-service/references/cli-and-mcp.md
- https://developers.cloudflare.com/workers/wrangler/commands/
- https://vercel.com/docs/domains/working-with-domains/add-a-domain
- https://vercel.com/docs/cron-jobs
- https://vercel.com/docs/cron-jobs/usage-and-pricing
- https://vercel.com/docs/functions/runtimes
- https://vercel.com/docs/functions/limitations
- https://docs.stripe.com/changelog/dahlia/2026-03-25/updates-available-checkout-session-ui-modes
- https://docs.stripe.com/payments/accept-a-payment?payment-ui=elements&api-integration=checkout
- https://docs.stripe.com/api/checkout/sessions/expire
- https://api.supabase.com/api/v1-json (OpenAPI spec — `disable_signup` boolean)
- https://supabase.com/docs/guides/platform/free-project-pausing
- https://supabase.com/docs/guides/api/api-keys
- https://developers.google.com/workspace/drive/api/guides/api-specific-auth
- https://resend.com/docs/dashboard/domains/introduction
- Live `dig` (2026-07-21): `august.style` MX/TXT · `contract.august.style` (empty) · `payments.august.style` / `dev.payments.august.style` (GitHub Pages)
- Local: `vercel` 56.4.0 `--help` surfaces · `supabase` 2.100.0 `projects --help` · `~/Development/everlastings-website/vercel.json` + `assets/docs/EVERLASTINGS_STORE.md` · `.agents/STRIPE_CUSTOM_CHECKOUT_GUIDE.md` (dahlia section present as claimed)
