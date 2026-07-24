# v8.3.1 Addendum — Testing (the proof catalog: what "working" means, per slice)

**Lockstep version**: bumps with the same-version IMPLEMENT (DEV_RULES § Addendums). **Always in gap-review scope.**
**Status**: first authored this round (no testing addendum existed at any prior version — Slice 0's gate lived inline in its IMPLEMENT). This doc owns the TEST catalog; the IMPLEMENT's phases point here (Phase 1.6 = the Slice-1 exit gate). **ROUND WORK:** the Slice-1 gate below is being detailed to Slice-0 density this round — every step becomes an exact, copy-runnable command (curl with inline `.env.reference` re-sourcing per landmine 25; no bare placeholders) before the A/B/C/D gate opens.

## Method (all slices)

- **Verify by driving the real thing** — curls against the deployed dev preview (`dev.contract.august.style`), CLI reads, real emails in a real inbox; never `vercel dev`/localhost, never assumption. (Slice-0 calibration bar: its 7-item gate was proven this way.)
- **Per-phase Verification blocks** live in the IMPLEMENT next to what they verify (run as you go); **the slice exit gate** lives here (run once, end-to-end, before the slice is called shipped).
- **The API is tested WITHOUT the UI first.** Every Slice-1 behavior must pass as a pure curl sequence — the backend ships gate-proven even while CD's front end is still in its sandbox. Browser flows are a second, additive lap once the UI is wired (Phase 1.5).
- **Negative tests are first-class.** Tenant isolation, role gates, and status guards are only real if a test PROVES the rejection (expect the 4xx, assert the body's error string against the canonical error table).
- **Test data hygiene**: gate runs use disposable clients/jobs created by the run itself (the curl sequence mints its own actors); nothing depends on leftover rows, and the run records the ids it minted so a cleanup pass can void/cancel them. The shared dev DB is not wiped.
- **Email proof**: sends are verified in `email_log` AND at a real inbox (Gmail destination); every send also asserts the BCC-to-`sean@august.style` standing rule once per template kind.

## Slice 1 — exit gate (Phase 1.6 points here)

### A. The no-UI lifecycle run (curl-driven, in order, one narrative)

1. **Admin auth** — sign in as admin (password grant against Supabase), capture the JWT; `auth me` → `role: admin`.
2. **create-client** — full profile (name/email/business/title/phone/address) → `cus_` id + one-time `temp_password` + `must_change_password: true`; Stripe Customer exists (CLI read); `clients` row complete.
3. **must-change-password gate (negative)** — client signs in with the temp password; any action except `me`/`change-password` → **403**; `change-password` → flag clears; client `refreshSession` → actions open.
4. **list-clients / get-client** — the zero-job client appears immediately with `job_count: 0`.
5. **jobs create** — `job_` id minted server-side; `contract_fields` seeded from the catalog (stored + identity classes ONLY — assert NO projection rows); all 21 `contract_sections` seeded from the library (assert count + a spot-check body matches `v8_3_1_ADDENDUM_TEMPLATES.md` §4); `job_created` event; status `draft`.
6. **draft invisibility (negative)** — the client's `jobs.get` and job list exclude the `draft` job entirely.
7. **open-to-client** — `draft → negotiating`; invite email sent (log + inbox; a plain login link, NO credential in the body); re-firing on a non-`draft` job → **409**.
8. **Negotiation, both directions** — client edits either-party fields (`update-fields`) → flags flip to admin, one `field_changed` event per field; admin counter-edits → flags flip back (counter-edit supersedes review); admin-only key from the client → **403**; projection key from anyone → **400**; section add/edit/delete by each party with the same flag mechanic (add-section mints a valid unique `section_key`; delete rides its event).
9. **Session-digest notification** — after a party's editing session closes (explicit exit AND separately the inactivity path), exactly ONE change-review email covering that session's changes arrives for the other party — never one-per-edit.
10. **mark-reviewed** — clears only the caller's flags; other-party flags silently skipped (assert unchanged).
11. **agree, the full dance** — party A agrees → `awaiting: other_party`; party B holds flags → `409 must_review_first` naming them; B reviews then agrees → `agreed` + `contract_agreed` email to admin; **stale-agree invalidation**: after both agree, one content edit → status reverts `agreed → negotiating` (the ninth transition) and BOTH must re-agree (assert a lone re-agree does not flip it).
12. **Schedule authoring** — `update` money (each independent, any order; emits `money_changed`; at `agreed` performs the revert); `upsert-payment` create (server-minted unique `pay_` id, `position = MAX+1`, deposit rules enforced: ≤1, forced manual, no due_date) and edit (only `pending` rows — non-pending → **409**); `delete-payment`; `schedule_summary` recomputes correctly at every step (assert the arithmetic incl. `balanced` on an exactly-balanced and an unbalanced schedule — both save fine).
13. **cancel** — terminal from a live state; every `pending`/`requested` row flips `void`, `paid` untouched; NO email sent; the client still sees the cancelled job read-only.
14. **Inbound email** — a real message to `sean@contract.august.style` lands via the Email Worker at `/api/email?_action=inbound` (secret header verified — a wrong secret → **401**), logs to `email_log`, associates by from-addr (and `client_id null` for an unknown sender); the Slice-0 plain-forward rule is GONE (assert the route now targets the worker).

### B. Tenant-isolation negatives (run as a hostile second client)

- Client B (a second minted client) cannot `jobs.get`, edit, or list client A's job — assert the exact status per the error table, and that the response leaks nothing (no title, no fields).
- Client B cannot read client A via `get-client` (admin-only) → **403**.
- An expired/absent JWT on every gated action → **401**; the machine endpoints (`/api/email` inbound, `/api/health`) reject a missing/wrong secret → **401**.
- Client-role response filtering: assert the client's `jobs.get` envelope matches the pinned client-view shape (admin-only visibility rules per the detailed phases) — "read-only in the UI" is not isolation; the ENVELOPE is the boundary.

### C. Browser flows (the additive lap, after Phase 1.5 wires CD's UI)

- The full §A narrative once more, through the real surfaces: login → dashboard → create-client reveal (one-time; un-recoverable after dismiss) → create-job → open-to-client → both-party negotiation with visible flag states + the revert feedback → schedule editor with the live balance meter → agree → cancelled-job read-only view.
- The client first-login gate as EXPERIENCED: only the change-password screen reachable; after change + refresh the portal opens.
- Address autocomplete: one lookup fills the five structured fields (and the fields stay hand-editable); the request carries the pinned Essentials field mask + a session token (assert in the network log — the cost invariant is a functional requirement).
- `prefers-reduced-motion` honored; keyboard-only pass over every action; the three emails render acceptably in a real client (Gmail).

### D. Slice-1 ship bar

All of §A + §B green as a single scripted sequence (re-runnable; each run self-contained) BEFORE the backend is called done; §C green before Slice 1 as a whole is called shipped. Any failure = stop, fix via the method (a doc bug folds back into the guide; a code bug fixes forward), re-run from the top of the failing section.

## Slices 2–4 — what each will owe this doc (direction; detailed when each slice details)

- **Slice 2**: template skeleton-insert verified by the `documents.get` read-back diff against the placeholder catalog (§7 of the templates addendum); a full render pair (review copy — blank contractor block — + signed copy) for a real job with every placeholder resolved (assert NO literal `{{` survives in either exported PDF); the signs-last ceremony end-to-end incl. the one combined email (signed PDF + first invoice + first payment request); effective-date stability across both renders; token-preservation validation rejects an edit that deletes a `{{token}}`; the appendix/numbering behavior as pinned by the round.
- **Slice 3**: Stripe test-mode checkout end-to-end (probe the live bundle first — landmine 1); webhook + return-page double-fire idempotency; cron firing + reminder dedupe (`last_reminded_at`); void/cancel expiring open sessions; the completed-but-void branch surfacing.
- **Slice 4**: the go-live gate — live-mode webhook, prod domain serving the app, the legacy client's real outstanding payment collected as the live proof, payments-OFF posture for the dev preview against the shared prod DB.
