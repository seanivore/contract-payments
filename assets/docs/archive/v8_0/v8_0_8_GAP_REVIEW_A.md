# v8.0.8 Gap Review — Angle A (cold / out-of-repo), Round 2

**Object**: `v8_0_8_IMPLEMENT.md` (primary) + `v8_0_8_ADDENDUM_DESIGN.md` (in scope) + `CONTRACT_PAYMENTS.md` (cross-consistency).
**Read**: full, end-to-end. No repo, no web. Slice 0 judged for executability; Slices 1–4 for drivable-direction only.
**Bottom line up front**: all seven folds landed; Slice 0 is essentially executable start-to-finish; the two things you asked me to hunt in the SQL — an invariant conflicting with a default, and a transition with two owners — are **both clean**. Two concrete fixes remain (one in the primary object, one cross-doc), plus low-severity notes.

---

    Seven folds: all confirmed closed. No fold half-landed — the shell code is verbatim with a real failed-sign-in branch and a clean :root block, the signup probe is behavioral, the schedule is fully flexible with no live 50/50 reference, section CRUD + pending_review_by are in, the lifecycle carries all eight statuses with triggers, the org guard and hybrid-apex description are accurate, and cancelled/void have owners.

    Fresh hunt — the two you specifically named came back clean. No invariant conflicts with a default (at creation total=discount=0, no rows → 0=0; the dropped discount≤total CHECK is exactly what lets discount>total exist transiently), and no transition has two owners (the IMPLEMENT explicitly guards this — mark-complete never writes complete; only the final paid does).

    Two fixes remain:

    [MEDIUM] Phase 0.2's shell-vars ($SUPABASE_URL/$SUPABASE_PUBLISHABLE_KEY in the probe, process.env in the admin script) aren't tool-call-safe — the identical footgun the packet already fixed for CRON_SECRET, just not applied here. Across separate agent tool-calls they go empty and the load-bearing RLS-lock probe fails for the wrong reason. This is the "if you fix one thing."
    [MEDIUM] CONTRACT_PAYMENTS.md L165 still says discount is "guarded so discount can't exceed total" — a continuous guard the build deliberately dropped. Mixed truth in the read-first doc; a doc-first builder could re-add the CHECK. One-line sync.

    Three LOW notes (an unused publishable-key env seed; the section-delete review path being events-based not a row-flag; section position not uniquely constrained) round it out.

    Verdict: NEEDS ANOTHER PASS (NARROW) — fold #1 and #2, skim the LOWs, then build.

---

## Fold verification (the seven)

1. **Phase 0.1 shell is verbatim-committable, has a failed-sign-in branch and a non-hardcoded `:root` block** — **CONFIRMED**. `index.html` (L208–253), `auth.js` (L255–334), `main.css` (L336–415) are complete. DOM ids match one-for-one across HTML↔JS (`login-form/-email/-password/-submit`, `change-form/-password`, `session/-email/-role`, `signout`, `error`; `view()` toggles all three cards). Failed sign-in is explicit (`if (error) return showError(error.message)`, L309) and the gate exercises a wrong password (L848). `:root` (L341–367) holds every color/space/type value; nothing below it hardcodes one — the only literals below are structural resets (`margin:0`, `box-sizing`, `border:none`, `display:none !important`, `font:inherit`). *Aside (correctness, not a gap): the `!important` on `[hidden]` (L370) is load-bearing — `.card{display:grid}` (L387) is later + same specificity and would otherwise un-hide a `hidden` `.card`. Intentional and right.*
2. **Phase 0.2 verifies `disable_signup` behaviorally** — **CONFIRMED**. Real signup attempt against the publishable key, expect rejection; stray-account cleanup on failure (L445–453); the 200 is never trusted (L443, landmine 21). Gate re-asserts "signup probe was REJECTED" (L630).
3. **Fully flexible schedule; no "default 50/50 pair"** — **CONFIRMED**. Decision 7 (L19) + SQL `payment_requests` (L537–552) with `milestone text` (L543), `amount_cents > 0`, not seeded at creation. "50/50" appears only where the doc records that it was *dropped* (preamble L4, L19) — no live reference.
4. **Section full CRUD by either party; `pending_review_by` exists** — **CONFIRMED**. `contract_sections.pending_review_by` (L512) + `updated_by` (L511); direction covers add/edit/delete flagging the other party (L859). *See LOW #4 — the delete case has a wording wrinkle, not a schema gap.*
5. **CONTRACT_PAYMENTS lifecycle = 8 statuses w/ triggers; Core Innovation + Data Model carry the model** — **CONFIRMED**. Lifecycle (L136–156) names all eight (`draft→negotiating→agreed→signing→signed→active→complete`, `cancelled`) each with its trigger; Core Innovation (L89–95) and Data Model (L164–172) describe flexible payments + section-CRUD.
6. **Pre-flight asserts the Supabase org before 0.2; apex described accurately** — **CONFIRMED**. Org guard `supabase orgs list` must show `tbehcmaddjhffderojlj`, STOP if absent (L50). Apex = iCloud Custom Domain + Cloudflare Routing MX → Gmail hybrid, build never touches it (decision 4 L16, Phase 0.5 L726, landmine 13 L883).
7. **`cancelled`/`void` have owners + triggers** — **CONFIRMED**. Whole-job cancel = Slice 1, admin-only, terminal, bulk-voids `pending`/`requested`, never touches `paid` (L859, decision 13 L25). Single-request void = Slice 3, `pending`/`requested` only (L863).

No fold half-landed. (One stale *description* adjacent to the payment-model fold survived in the architecture doc — that's GAP #2 below, not a fold reversal.)

---

## Gaps — ranked by likelihood to derail the build

### 1. [MEDIUM] Phase 0.2 shell-vars aren't tool-call-safe — the same footgun the packet already fixed for `CRON_SECRET`, not applied here
**Location**: Phase 0.2 — the signup probe curls `$SUPABASE_URL` / `$SUPABASE_PUBLISHABLE_KEY` (L447–449) with no shown export; the admin-user script reads `process.env.SUPABASE_URL/SECRET_KEY/ADMIN_PASS`, "run locally with the secret key exported" (L616–626); `projects create`/`link` use `$DB_PASS` (L425/427), the auth PATCH uses `$SUPABASE_ACCESS_TOKEN` (L440). The doc's convention is unambiguous — `$FOO` = shell var, `<FOO>` = literal — so these are shell vars that must be exported.
**What's wrong**: the packet establishes (landmine 22; the CRON_SECRET fix at preamble L4 and the inline re-source at the gate, L849) that **agent tool-calls do not share shell state**. That fix was applied to `CRON_SECRET` only. Phase 0.2's env-dependent commands have the identical exposure: if the key-reveal/record step and the probe/admin-create run in *separate* tool-calls, the shell vars / `process.env` are empty → the probe curls an empty host (a curl connection error, not the expected "signups disabled"), and `createClient(undefined, undefined)` throws a confusing error. The probe is the load-bearing RLS-lock check — the doc itself calls a misread here "the whole RLS-is-locked assumption gone, silently" (L445), so it's the worst place to leave a wrong-reason failure.
**Fix**: mirror the CRON_SECRET pattern — inline-assign in the *same* command, e.g. `SUPABASE_URL=<url> SUPABASE_PUBLISHABLE_KEY=<key> curl …` and `SUPABASE_URL=<url> SUPABASE_SECRET_KEY=<key> ADMIN_PASS=<pass> node …`, or re-source `.env.reference` inline per tool-call. Same discipline should extend to `$CLOUDFLARE_API_TOKEN` across the 0.4/0.5 curls (it's assumed "exported in the shell," L48 — also tool-call-volatile for an agent).
**Tag**: needs-verification — only bites if these run across separate tool-calls; the packet's own execution model says they do.

### 2. [MEDIUM] Architecture doc contradicts the IMPLEMENT on the discount guard — mixed truth in the "read-first" doc
**Location**: `CONTRACT_PAYMENTS.md` L165 — "net owed = total − discount, **guarded so discount can't exceed total**" — vs the IMPLEMENT, which *deliberately dropped* the continuous `discount_cents ≤ total_cents` CHECK (preamble L4; SQL comment L476–481; decision 7 L19), enforcing discount≤total only at signing-activation via the schedule-sum invariant.
**What's wrong**: `CONTRACT_PAYMENTS.md` is the "read this first" doc (its L11; IMPLEMENT required-reading L5). It still asserts a *continuous* guard the build no longer has. This is exactly the half-landed-fold shape you flagged: the v8.0.8 payment-model correction removed the CHECK precisely because it "forced total-before-discount, contradicting fill-in-any-order" — but a builder who internalizes "discount can't exceed total (guarded)" from the architecture doc can re-add that CHECK when writing the migration and reintroduce the removed bug. The conflict rule (IMPLEMENT wins) mitigates the *build* if the SQL is copied verbatim, but the stale line is still a defect and a real trap.
**Fix**: edit L165 to — "net owed = total − discount; discount≤total is validated at signing-activation via the schedule-sum invariant, **not a continuous DB CHECK** (the values stay independently editable in any order)." One line, brings the living doc into agreement with the SQL.

### 3. [LOW] `SUPABASE_PUBLISHABLE_KEY` is seeded into Vercel env (×3 scopes) but no function reads it
**Location**: listed in `.example.env` (L146) and seeded across all three scopes (Phase 0.3, L658). Consumers: `supa.ts` uses `SECRET_KEY` (L153); `auth`/`health` go through `serviceClient` (secret); `google` uses none; the browser key is *hardcoded* into `auth.js` (patched from the sentinel, L261). The only other use is the Phase-0.2 probe, which reads it as a shell var from `.env.reference`.
**What's wrong**: it's safe to expose, so this is dead config, not a leak — but it's config with no consumer, which invites a future reader to hunt for one.
**Fix**: drop it from the Vercel env seed (keep it in `.env.reference` for the probe + as the `auth.js` patch source), or add a one-line "seeded for forward use" note. Non-blocking.

### 4. [LOW] Section *delete* can't carry a `pending_review_by` flag — direction wording, not a schema gap
**Location**: direction says every section change, "edit, ADD, or DELETE," flags the other party via `contract_sections.pending_review_by` (L859); but the SQL treats a delete as a real row delete, "negotiation history lives in events" (L502).
**What's wrong**: a hard-deleted row has no `pending_review_by` to set, so the stated flag mechanism doesn't literally apply to deletes. The capability is still *drivable* — the delete lands in `events`, the other party is emailed and reviews via history — and `events` is the only Slice-0 support for this, so **this is not a missing-schema defect**. Flagging it so the Slice-2 review-UX pass pins the deletion-review path to `events` explicitly (or introduces a soft-delete column — which *would* be a schema change) rather than silently assuming a row flag.
**Fix**: none in Slice 0; note it as an input to the Slice-2 section-editing design pass.

### 5. [LOW] `contract_sections.position` isn't uniquely constrained (asymmetric with `payment_requests`)
**Location**: `contract_sections` PK is `(job_id, section_key)` (L514) with `position int not null` and no unique on it (L507); `payment_requests` has `unique (job_id, position)` (L551).
**What's wrong**: two sections could share a position → ambiguous order. Probably intentional (sections want fluid/fractional reordering the UX manages, unlike the strictly-positioned payment rows) but undocumented.
**Fix**: one line in the Slice-2 note confirming the asymmetry is deliberate, or add `unique (job_id, position)` if strict ordering is wanted.

### 6. [LOW / deferred] Slice-2 first-payment selection blends two rules
**Location**: "whichever `payment_request` is first by `position` — the booking payment (`kind='deposit'`) if the admin authored one, otherwise the first milestone" (L861).
**What's wrong**: "first by position" and "deposit-if-authored" can diverge if a deposit is authored at a non-first position. Squarely a Slice-1/2 design-pass decision (authoring UX guarantees deposit-first, or the fire-query prefers `kind='deposit'`); the schema (`position` + `kind`) supports either, so **not a gap** — noted only so the design pass resolves it on purpose rather than by accident.

*Checked and clean (so you don't have to re-walk them): FK creation order (`documents` before the `signatures.document_id` ALTER, L554/562; every FK target precedes its reference); moddatetime triggers exactly cover the five tables with `updated_at` and skip the four without (L595–607); 9 CREATE TABLEs = the claimed count = 9 RLS-enable lines; the storage-bucket insert is isolated in its own migration per landmine 19 (L610–613); the `/api/auth/me` rewrite (L110) matches `auth.js`'s fetch (L281) and `api/auth.ts`'s `_action` default (L179); the Phase 0.3 `401` and `{"ok":true}` verifications match the handlers exactly; `/api/google/callback` rewrite (L118) is present for the OAuth mint; 9 function files sit under the 12-cap; env two-wave + final redeploy (L647/843) lands all late-minted values before the gate; the dev-scope `GOOGLE_REDIRECT_URI` matches the registered dev redirect through the preview environment.*

---

## If you fix one thing

**Gap #1** — make Phase 0.2's shell-vars tool-call-safe the way `CRON_SECRET` already is (inline-assign or inline-source `.env.reference` in the same command). It's the one place a wrong-reason failure lands on the load-bearing RLS-lock probe — the check the doc itself says protects "the whole RLS-is-locked assumption" — and it's the packet's own already-acknowledged footgun left un-applied to this phase.

---

## Verdict

**NEEDS ANOTHER PASS (NARROW)** — all seven folds landed and Slice 0 is otherwise executable end-to-end (invariant-vs-default and two-owner-transition both clean); fold the Phase-0.2 inline-env fix (#1) and the one-line `CONTRACT_PAYMENTS.md` L165 sync (#2), skim the three LOW notes, and it's build-ready.
