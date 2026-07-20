# v8.0.5 Gap Review — Angle A (cold, out-of-repo)

**Reviewed**: 2026-07-20 · **Packet**: `v8_0_5_IMPLEMENT.md` (618 ln, primary object) + `v8_0_5_ADDENDUM_DESIGN.md` (25 ln, always-in-scope) + `CONTRACT_PAYMENTS.md` (285 ln, supplementary/cross-check) · **Access**: uploaded docs only, read end-to-end — no repo, no web · **Locked decisions, the 20-item landmines ledger, and legacy-migration settledness**: respected, none re-raised below.

---

    Verdict: NEEDS ANOTHER PASS (NARROW) — 7 ranked findings plus a small-items bucket, full end-to-end read of all three docs.

    Top one: the Phase 0.1 frontend shell (index.html/auth.js/main.css) is the only Slice-0 file group still at prose depth — everything else, including google.ts per the v4 revision note, got promoted to verbatim code. That gap also means the design addendum's "CSS custom properties from day one" mandate never lands anywhere concrete.

    Second-highest: disable_signup gets PATCHed with a self-flagged unverified field name, but nothing in Phase 0.2 or the Slice 0 gate ever checks it actually took — a silent-failure risk on a security-relevant step.

    Also flagged: three cross-repo file dependencies (Phase 0.6/0.7), aws/jq missing from the tooling check, and — the one that isn't a Slice 0 issue but is a real mixed-truth defect — CONTRACT_PAYMENTS.md's lifecycle diagram drops the negotiating and active states that IMPLEMENT.md (and the diagram's own Data Model section three sections up) both define.

---

## Verdict: NEEDS ANOTHER PASS (NARROW)

Slice 0's sequencing, env-var lifecycle, schema hardening, and landmine-avoidance are sound — see "Spot-checks that came back clean" at the bottom. But the packet isn't yet at the self-containment bar it holds itself to, and the two living documents (IMPLEMENT + CONTRACT_PAYMENTS) have drifted on job-status truth. Neither issue requires a replan — both are narrow, additive patches.

## If you fix one thing

**Write Phase 0.1's frontend shell out verbatim.** `index.html`/`auth.js`/`main.css` are the only Slice-0 deliverable still described in prose (IMPLEMENT.md:178) — every other file in Phase 0.1–0.7, including `api/google.ts` which the revision note (IMPLEMENT.md:4) specifically flags as *"the last Slice 0 file that was prose-only"*, is given as committable code. That claim is no longer true once you count the frontend. Two concrete consequences: (a) the failed-login state is never specified — nothing says what renders if `signInWithPassword` rejects — and (b) the design addendum's locked mandate that "design tokens as CSS custom properties" apply "from day one" (ADDENDUM_DESIGN.md:9) never gets threaded into the one file spec that would carry it, so the CSS most likely to actually get written is exactly the ad-hoc, thrown-away-later CSS the mandate exists to prevent.

---

## Ranked gap list

### 1. Frontend shell is the one remaining prose-only Slice-0 file group
**Location**: IMPLEMENT.md:178 (Phase 0.1, "Frontend shell" paragraph), cf. IMPLEMENT.md:4 and ADDENDUM_DESIGN.md:9.
**What's missing**: No markup, no DOM ids/selectors, no CSS, and no error path — the paragraph narrates the happy path (`signInWithPassword` → fetch `/api/auth/me` → render role) but never says what happens on a wrong password or a network failure, which is exactly the kind of thing a person actually hits while exercising the verification gate. It also never cross-references the design addendum's custom-properties mandate, so nothing forces the "day one" requirement into what gets built.
**Fix**: Give `index.html`/`auth.js`/`main.css` the same verbatim-code treatment as `api/auth.ts` and `api/health.ts` — they're comparably small. Include a `:root { --... }` custom-property block (even three or four tokens is enough to satisfy "migrate cleanly") and one explicit branch for a failed sign-in.

### 2. `disable_signup` is set but never verified to have taken effect
**Location**: IMPLEMENT.md:200–204 (Phase 0.2 auth-config PATCH) vs. IMPLEMENT.md:356 (Phase 0.2 Verification) and the Slice 0 gate (IMPLEMENT.md:554–562).
**What's missing**: The PATCH to `/v1/projects/<REF>/config/auth` is self-flagged as needs-verification for its field name (correctly carried into the Research log's Supabase open-probes). But Phase 0.2's Verification line checks schema/bucket/admin-user/signing-keys — it never checks that public signup is actually rejected. Neither does the 7-item Slice 0 gate. If the field name is wrong, this fails silently: nothing downstream would catch it, and it's a security-relevant miss (open public signup on a platform whose RLS design assumes it's closed).
**Fix**: Add one line to Phase 0.2 Verification — attempt `supabase.auth.signUp()` against the publishable key and confirm rejection before moving on.

### 3. Three Slice-0 steps require opening a file outside this packet
**Location**: IMPLEMENT.md:475/477 (Phase 0.6, `GOOGLE_CLIENT_ID`/`SECRET` from `~/Development/freelance-payments/.env`); IMPLEMENT.md:530/533 (Phase 0.7, signature PNG from the same repo, plus `R2_ACCOUNT_ID`/`R2_BUCKET_NAME` from `~/Development/360-design/.env`).
**What's missing**: Per the review's own self-containment test, a builder with only this packet — no access to those two sibling repos — cannot complete Slice 0. Each dependency is named precisely (exact path, exact key names, "verified present 2026-07-20"), which keeps the practical risk low for Sean specifically, but it's still a real gap in what "the packet alone" can execute.
**Fix**: Either inline the actual values into `.env.reference`'s Phase-0.8 starting content, or add a short "external dependencies" note to the Pre-flight section listing all three so it's acknowledged once at the top instead of surfacing three separate times mid-phase.

### 4. Pre-flight's tooling check omits two CLIs the phases actually depend on
**Location**: IMPLEMENT.md:46 (Pre-flight "Tooling verified present" line) vs. IMPLEMENT.md:536–543 (Phase 0.7, `aws s3 cp ... --profile r2`) and five separate `jq` calls across Phases 0.2/0.4/0.5/0.6.
**What's missing**: `vercel`/`supabase`/`stripe`/`gh`/`mkid`/`node` are confirmed present, and `wrangler` gets an explicit "Install wrangler" instruction — but `aws` CLI (which also needs a working `~/.aws` "r2" profile, a real precondition) and `jq` are used without either confirmation or install instructions. `jq` is near-universal and low-risk; `aws` + a configured r2 profile is a genuine, unconfirmed precondition.
**Fix**: Add `aws` to the verified-present list (or give it the same explicit treatment `wrangler` gets), and add `jq` for completeness.

### 5. CONTRACT_PAYMENTS.md's lifecycle diagram has drifted from both IMPLEMENT.md and its own Data Model section
**Location**: CONTRACT_PAYMENTS.md:136–145 ("How It Actually Works" diagram) vs. CONTRACT_PAYMENTS.md:154 (Data Model, same doc) and IMPLEMENT.md:568/570/572.
**What's missing**: The diagram's happy path goes `(status draft)` straight into field editing, then `(status agreed)` → `(status signing)` → `(status signed)` → straight to `final payment → status complete`. That's 5 of the 7 non-terminal statuses. It silently skips `negotiating` — which IMPLEMENT.md:568 says is entered only by "admin's explicit 'open to client' action," not automatically — and `active`, which IMPLEMENT.md:570 and :572 both say arrives specifically "when the first payment lands," not at final payment. CONTRACT_PAYMENTS.md's own Data Model line three sections earlier lists the full 8-state enum correctly, so this diagram contradicts its own document, not just IMPLEMENT. Because it's absent, the doc also never says whether contract_fields are client-visible during `draft` or only from `negotiating` on — a real access-control question left open. Per the packet's own conflict rule (CONTRACT_PAYMENTS.md:23, "current IMPLEMENT wins"), this shouldn't misdirect anyone actively cross-checking both docs, and it doesn't touch Slice 0 at all — but CONTRACT_PAYMENTS.md is explicitly billed as what a fresh AI instance reads first, and once IMPLEMENT is eventually archived, this diagram becomes the sole record.
**Fix**: Redraw the diagram to include both states and their exact triggers, and add one sentence on client-side visibility during `draft`.

### 6. Design addendum's Slice 1 surfaces inventory omits the payment-schedule editor
**Location**: ADDENDUM_DESIGN.md:16 (Slice 1 surfaces list) vs. IMPLEMENT.md:568 ("Payment-schedule authoring lives HERE").
**What's missing**: IMPLEMENT.md commits the milestone-schedule admin form (N editable rows — amount/kind/trigger/due-date, with an enforced sum invariant) to Slice 1. The addendum's Slice 1 surfaces list names five things (admin dashboard, create-client flow, contract-details form, client portal fill-in view, notification emails) but not this one. Since the addendum is what gates which surfaces get the "same polish" standing mandate when Slice 1 design work starts, an un-inventoried surface is the one most likely to get bolted on without it.
**Fix**: Add the milestone-schedule editor to the Slice 1 list.

### 7. Two schema states exist with no described trigger anywhere in the roadmap
**Location**: IMPLEMENT.md:224 (`jobs.status` includes `'cancelled'`) and IMPLEMENT.md:277 (`payment_requests.status` includes `'void'`) — confirmed by search, neither term appears anywhere else in either document.
**What's missing**: No phase, no Slice 1–4 paragraph, and no API-surface entry says who can set these, from which prior states, or through which action. Not a Slice 0 blocker — this is a capability the schema promises and the direction never delivers.
**Fix**: One sentence each in the slice where it naturally belongs (job cancellation reads as Slice 1; voiding a payment request reads as Slice 3) — e.g., "admin-only, from any non-terminal state" would close it.

---

## Smaller items (low derail risk, worth a pass when convenient)

- **Email-template location is stated two different ways.** Locked decision #4 (IMPLEMENT.md:16) says sending is "isolated in `api/_lib/email.ts`" (singular file, so "the swap is one file + DNS records"). The addendum's carry-forward note (ADDENDUM_DESIGN.md:22) says "Email templates live under `api/_lib/emails/`" (a directory). Not a contradiction if `email.ts` just imports from `emails/*`, but the boundary isn't pinned down — worth one clarifying line before Slice 1/2.
- **`PROJECT_UPDATE.md` is cited three times** (IMPLEMENT.md:4, ADDENDUM_DESIGN.md:8, ADDENDUM_DESIGN.md:11) as the source of locked decisions and design mandates, but never appears in IMPLEMENT.md's "Required reading first" list (IMPLEMENT.md:5).
- **CONTRACT_PAYMENTS.md's own Notation section is version-stale**: "At v8.0.0 that is everything below" — the doc's header says v8.0.5. The underlying claim (nothing has shipped yet) still holds, so this is cosmetic only.
- **Phase 0.6's `files.list` verification step has no example call**, unlike the folder-create call directly above it (IMPLEMENT.md:518–523 gives the POST; the GET used to verify isn't shown). Trivial to construct from the adjacent example, but every other verification step in Slice 0 gives the literal command.

---

## Spot-checks that came back clean

- **Schema hardening** (clients.email unique, moddatetime triggers, signature audit columns) is fully present and correctly scoped: triggers exist on exactly the 5 tables that carry `updated_at` (clients, jobs, contract_fields, contract_sections, payment_requests) and are correctly absent from the 4 that don't.
- **The 7-item Slice 0 gate covers all 8 phases** (0.1–0.8) with no orphaned phase and no phase left untested.
- **Phase 0.3's two-wave env seeding accounts for all 16 of the 19 `.example.env` keys** Slice 0 actually needs; the 3 `GOOGLE_TEMPLATE_*` holdouts are explicitly and correctly deferred to Slice 2, and no Slice-0 code path references them early.
- **The 9-function API surface count is consistent** everywhere it's stated (landmine #6, CONTRACT_PAYMENTS.md's API Surface table), and the email-worker is explicitly called out as not counting toward the Vercel Hobby cap.
- **Domain sequencing checks out**: every Slice 0 verification step correctly targets `dev.contract.august.style`, never the production domain, consistent with "production serves nothing until Slice 4."
- **The `vercel.json` rewrite map is honestly scoped as partial** ("inert entries... are fine"), and Phase 0.3's `/api/auth/me` 401 + `/api/health` 200 checks exercise exactly the two functions that exist at that point in the build — no premature verification claims.
