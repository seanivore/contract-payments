# Packet changes

What changed between packet versions, and what it means for your build. Read the entry for whatever version you were last holding; if you are starting fresh, you can skip this file entirely.

---

## v8.4.1 — from v8.4.0

**Structural changes this time — read this if you have already built against v8.4.0.** One action was added to the seam, several mock event payloads and error behaviours were corrected to match the real API, and two field labels changed. No surface was added or removed, and no field *name* changed anywhere.

**One new action: `end-session`.** The end-session beacon the brief has always required (§ 2's inactivity auto-logout) now has its wire contract in the packet instead of arriving later: request `{}` → response `{ ok, digests_sent }`, on `/api/auth`. Fire it on explicit sign-out AND on the inactivity auto-logout, **before** you clear auth — and send it as a `fetch` with `keepalive: true` carrying the Authorization header, because `navigator.sendBeacon` cannot carry that header. The full entry is in `data-flow.md`'s auth section, and the mock now realizes it as `api.endSession(role)`. If you built the logout flow against a stub of your own, swap it for this call.

**Five event payloads corrected in the mock.** The v8.4.0 `data.js` emitted simplified payloads for some event types; they now match what the real API writes, key for key. If your feed, review list, or history rendering reads `event.payload`, re-check these five:

- `money_changed` — now `{ old: { total_cents, discount_cents }, new: { … } }` (both sides, nested), not a flat single snapshot. A same-values save now emits nothing at all.
- `payment_upserted` — now `{ payment_id, created, before, after }` with full row snapshots (`before` is `null` on a create). A no-change edit now emits nothing.
- `payment_deleted` — now `{ payment_id, row }` where `row` is the entire deleted row, snapshotted.
- `field_reviewed` — now carries `{ field_key, reviewed_change_by, value }`, not just the key. (`section_reviewed` gained the matching `{ section_key, reviewed_change_by, title }`.)
- `job_created` — now `{ client_id, title }` with actor `admin`, not an empty payload from `system`.

**Three error behaviours corrected.**

- **`review-change` approve now returns the keys ACTUALLY cleared.** The `reviewed` lists are no longer an echo of what you sent: a key that was not flagged for the caller is silently skipped and does not appear. Mark only the returned keys as reviewed — the v8.4.0 mock would have let a UI mark the *other* party's flags as reviewed. The response also now carries `job_id`.
- **`open-to-client`'s guard error is `must_be_draft`.** The v8.4.0 mock returned a `not_draft` code that does not exist in the real API. If you bound copy or logic to `not_draft`, rebind it to `must_be_draft` (it is a 409 on the wire).
- **`review-change` reject now THROWS on failure**, exactly like the real API client: an `ApiError` with `status` (HTTP), `code` (`reasoning_required` or `no_rejectable_change`), and `detail` (`{ kind, key }`). Wrap reject calls in try/catch and bind messages to `e.code`; the v8.4.0 mock returned `{ ok: false, error }` objects that the real client will never produce. (The `agree` action still returns its `{ ok: false, error: "must_review_first", pending }` shape rather than throwing — that one is a known mock simplification, adapted at integration.)

**Two labels aligned to the catalog** (the catalog was always right; the mock had drifted): `client_email` is "Client email (as printed on contract)" and `project_scope` is "Scope of work (client-readable)". If you rendered the mock's shorter strings, take the catalog's — these labels also print in the digest emails.

**Housekeeping:** the packet is five files (this file joined in v8.4.0; the brief's file list said four — now fixed), and every file's stamp is now `Packet v8.4.1`.

---

## v8.4.0 — from v8.3.1

**Nothing structural changed. No surface, endpoint, field name, envelope, or state was added, removed, or renamed.** If you already started building against v8.3.1, keep going — nothing you have built is invalidated.

Three corrections, all of them clarity:

- **The address field entry contradicted itself.** The catalog's summary section said the address-autocomplete decision was deferred, while the field's own entry — forty lines above — recorded it as adopted and dated. Adopted is correct: structured address fields stay, the form uses an autocomplete/lookup input, and the provider is Google Places (New). The summary line now agrees with the entry.
- **A stale console path and an already-done step.** The cost-invariants note asked for a quota cap that has since been set (100/day, 30/min) and named a console location that does not exist. Corrected, and marked done — the key is also website-restricted to the two app hosts and API-restricted to two APIs, so the free tier cannot be exceeded.
- **Two pointers to things you cannot open.** The catalog cited a design document outside this packet as its origin, and the seam document carried an internal line-number reference. Both removed. The packet is meant to be complete on its own; if you ever find yourself needing a file you were not given, that is our failure to distill, not yours to work around — say so.

One clarification worth knowing if you are building the payment editor: the seam lists four values the `kind` column accepts, but **only `deposit` and `scheduled` are ever authorable from the UI** — the other two are set server-side in later slices. The brief already said this in Surface 6; the seam now says it too, so you cannot read one and miss the other.

**New in this version:** every file now carries a `Packet v8.4.0` stamp in its header. If two files in a packet ever disagree about their version, you are holding a mixed set — tell us rather than guessing which is right.
