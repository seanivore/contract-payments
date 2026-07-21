# v8.1.3 Gap Review — Block C, pass C3 (Integration — SCOPED confirm of the three C2 residues)

**Reviewer**: fresh peer-agent instance, 2026-07-21. **Read**: `v8_1_3_IMPLEMENT.md` (full header + Phase 0.1 scaffold + Phases 0.3–0.5 in full + the Subagent-groupings/ledger sections), `assets/docs/CONTRACT_PAYMENTS.md` § API Surface (the cross-reference target of residue 3), `v8_1_3_ADDENDUM_DESIGN.md` (sweep predicate only), `v8_1_2_GAP_REVIEW_C.md` (the C2 record — the source of the three residues). Changed nothing. Scope honored exactly as charged: the three residues confirmed/denied as landed, then ONE narrow sweep over Phase 0.3/0.4/0.5 for stale `contract.`-as-CNAME or shared-target language; nothing else re-verified — the C2 confirms (fork resolution, all nine folds, CP/README blast radius) stand.

**Verdict: READY TO BUILD** — all three residues landed in full (no half-landing found), and the narrow sweep is clean. The C lane closes.

**Single most important integration risk** (residual, pre-armed — nothing to fold): the Vercel anchor-IP rollout (`76.76.21.21` → `216.198.79.1` / per-project `*.vercel-dns-01x.com`). The plan already carries the exact right guard at every site — "if `vercel domains verify` rejects the anchor IP, use the dashboard's recommended record for THIS project" (Phase 0.4 resolution note, the command-block comment, and landmine 26 all carry it) — so if the new project is assigned the newer anchor, the executed A-record *content* changes while the A-not-CNAME strategy is unchanged. Carried forward from C2's pre-armed note so the terminal cold-A pass doesn't re-litigate it.

---

## Residue 1 — Phase 0.4 Rollback line (C2-N1 = B2-1): **CONFIRM, fully landed**

**Location**: `assets/docs/archive/v8_1/v8_1_3_IMPLEMENT.md` line 865. **Landed text**: "the new records recreate per landmine 26 — `contract.*` as the **A** record `76.76.21.21`, `dev.contract.*` as the CNAME from `VERCEL_CNAME_TARGET` — with `CLOUDFLARE_ZONE_ID` from `.env.reference`; never recreate `contract.` as a CNAME."

- Every element of the charge is present: `contract.` recreates as the landmine-26 A record from the fixed anchor IP ✓; only `dev.contract.` recreates as the CNAME, sourced from `VERCEL_CNAME_TARGET` ✓; the explicit terminal prohibition ("never recreate `contract.` as a CNAME") forecloses a verbatim rollback-replay re-creating the forbidden record even for a reader who skips the resolution note ✓.
- The verify-reject fallback is not restated inline, but the line routes through "recreate per landmine 26," and the ledger's landmine-26 entry (line 1127), the Phase 0.4 resolution note (line 826), and the command-block comment (lines 834–836) all carry it — the rollback path inherits the fallback through the same reference every other site uses. Not a half-landing.
- Consistency: the rollback line, the resolution note, the A/CNAME command block (A POST at line 845, CNAME POST at 848), and the ledger entry now tell one story with zero contradictions.

## Residue 2 — Phase 0.3 THE_TARGET comment (C2-N2 = B2-2): **CONFIRM, fully landed**

**Location**: `v8_1_3_IMPLEMENT.md` lines 805–808 (the REQUIRED record-step comment in the Phase 0.3 domains block). **Landed text**: "then run this with the real value substituted for THE_TARGET (only dev.contract. consumes the target — contract. is the landmine-26 A record and needs none)."

- The stale "(both subdomains share the one target)" parenthetical is gone; the replacement states the post-resolution model exactly: single consumer (`dev.contract.`), `contract.` explicitly named as the landmine-26 A record needing no target. A fresh executor now holds the correct model from first contact.
- The step's REQUIRED status is intact (Phase 0.4's guard at lines 841–842 still hard-exits on a missing/unsubstituted `VERCEL_CNAME_TARGET`, and the comment says so) — the fix changed rationale only, not mechanics, which is what C2 asked for.
- **One optional sibling not taken (cosmetic, zero-blocking)**: line 1074's Subagent-groupings dependency line still reads "0.4 (DNS) after 0.3 (needs CNAME **targets**)" — plural. C2-N2's fix marked singularizing this "optionally," so its absence is not a half-landing, and the line neither describes `contract.` as a CNAME nor claims a shared target (and it sits outside the swept phases). Flagged, not asserted as a gap: a one-word edit ("needs the CNAME target + zone values") can ride any future touch of that section; equally fine to leave.

## Residue 3 — Phase 0.1 rewrite-map header coverage claim (C2-N3 = D2's flag): **CONFIRM, fully landed** (`lane: B` origin, confirmed here as charged)

**Location**: `v8_1_3_IMPLEMENT.md` line 104 (the `vercel.json` header). **Landed text**: "a STARTING rewrite map — covers every path Slice 0 visits plus the Slice 1–3 shapes detailed so far: `reset-client-password` rides its explicit Slice-1 instruction; the REST of the enumerated actions gain their pretty-path entries as their slices detail — the enumeration in CP § API Surface is the action inventory, this map is deliberately behind it; inert entries for not-yet-existing functions are fine."

- The false "covers the known Slice 1–3 shapes" claim does not survive: "detailed so far" is scoped by the sentence's own gloss ("the REST of the enumerated actions gain their pretty-path entries as their slices detail"), and the deliberately-behind statement names CP § API Surface as the authoritative inventory — precisely the softening C2-N3 offered as the alternative to adding inert entries.
- **The cross-reference is real, not dangling** (checked deliberately — D2's one DENY last round was exactly a claimed-but-absent cross-reference): `assets/docs/CONTRACT_PAYMENTS.md` § API Surface exists (line 178) and enumerates the full action inventory the header defers to, including every action the round-1/round-2 folds added (`open-to-client`, `cancel`, `update`, `upsert-payment`/`delete-payment`, `list-clients`/`get-client`, `request-payment`, `void-payment`, `mark-complete`, `reset-client-password`).
- The map's closing parenthetical (line 126, "A starting map, grown as Slices 1–3 detail") is consistent with the fixed header — the two statements of coverage now agree.

## Narrow sweep — Phase 0.3/0.4/0.5, `contract.`-as-CNAME or shared-target language: **CLEAN**

Every CNAME/target/anchor-IP mention in the three phases was read in context (grep over the full doc, then the phase text read in full, lines 698–952):

- **Phase 0.3**: the domains block (800–810) adds both domains, reads the per-project target, and carries the fixed single-consumer comment; the `$PREVIEW_URL` paragraph (813) correctly calls `dev.contract.`'s record "whose Cloudflare CNAME is a LATER Phase 0.4 job" — the only CNAME attribution in the phase, and it's the right subdomain. Line 802's inspect-on-`contract.` comment ("read the per-project CNAME target here") reads a *project-scoped* value through that domain's inspect output and does not attribute a CNAME record to `contract.` — the value is identical whichever domain is inspected, the in-plan needs-verification note (803–804) already covers the CLI-output uncertainty, and the fixed comment three lines down states who consumes it. No finding.
- **Phase 0.4**: resolution note (826), record-add instruction (828), command block (830–863: A POST for `contract.`, CNAME POST for `dev.contract.`, the "The A record needs no $TARGET" comment at 850–851), verification (864, record-type-agnostic), rollback (865, fixed) — all carry the A/CNAME split correctly; zero stale lines.
- **Phase 0.5**: the coexistence marker (869) correctly says the receive records "coexist with that name's **A record** per the Phase 0.4 resolution … the collision this used to be is resolved"; the Resend "DKIM (TXT or CNAME) rows" mentions (872–873, 878) describe Resend's own returned records at their own names (`send.contract.` / `resend._domainkey.contract.` per the round-1 finding), never a CNAME at the bare label; the coexistence note (948) is MX/SPF-merge language with no record-type claim at `contract.`. Clean.
- **Predicate greps across the full doc set** (IMPLEMENT + CP + addendum): "both subdomains" — zero hits anywhere; shared-target phrasings — zero hits; the only "CNAME targets" plural is line 1074 (outside the swept phases, dispositioned under residue 2 above).

## Ranked system-fit gaps

None. The three residues are fully landed and the sweep found no stale line. The single flag raised (line 1074's optional plural, under residue 2) is cosmetic, outside the swept phases, and explicitly optional per the C2 record — listed as an observation, not a gap.

## Verdict

**READY TO BUILD** — all three C2 residues confirmed as landed with no half-landing; the narrow sweep over Phase 0.3/0.4/0.5 is clean. The C lane closes on this pass.

## Sources

- Repo (all read this pass): `assets/docs/archive/v8_1/v8_1_3_IMPLEMENT.md` (lines 104, 126, 698–960, 1069–1074, 1100–1127) · `assets/docs/CONTRACT_PAYMENTS.md` § API Surface (lines 178–183, 207) · `assets/docs/archive/v8_1/v8_1_3_ADDENDUM_DESIGN.md` (sweep predicate) · `assets/docs/archive/v8_1/v8_1_2_GAP_REVIEW_C.md` (the C2 record defining the three residues)
- No new external fetches this pass — the charge was purely textual (confirm three landings + one text sweep); all external-platform facts stand as live-verified in C2 (Cloudflare same-name conflict doc, Vercel add-a-domain doc, Email Routing subdomain doc, the 2026-07-21 `dig` captures) and are cited in that record.
