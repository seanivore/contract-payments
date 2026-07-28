# Packet changes

What changed between packet versions, and what it means for your build. Read the entry for whatever version you were last holding; if you are starting fresh, you can skip this file entirely.

---

## v8.4.0 — from v8.3.1

**Nothing structural changed. No surface, endpoint, field name, envelope, or state was added, removed, or renamed.** If you already started building against v8.3.1, keep going — nothing you have built is invalidated.

Three corrections, all of them clarity:

- **The address field entry contradicted itself.** The catalog's summary section said the address-autocomplete decision was deferred, while the field's own entry — forty lines above — recorded it as adopted and dated. Adopted is correct: structured address fields stay, the form uses an autocomplete/lookup input, and the provider is Google Places (New). The summary line now agrees with the entry.
- **A stale console path and an already-done step.** The cost-invariants note asked for a quota cap that has since been set (100/day, 30/min) and named a console location that does not exist. Corrected, and marked done — the key is also website-restricted to the two app hosts and API-restricted to two APIs, so the free tier cannot be exceeded.
- **Two pointers to things you cannot open.** The catalog cited a design document outside this packet as its origin, and the seam document carried an internal line-number reference. Both removed. The packet is meant to be complete on its own; if you ever find yourself needing a file you were not given, that is our failure to distill, not yours to work around — say so.

One clarification worth knowing if you are building the payment editor: the seam lists four values the `kind` column accepts, but **only `deposit` and `scheduled` are ever authorable from the UI** — the other two are set server-side in later slices. The brief already said this in Surface 6; the seam now says it too, so you cannot read one and miss the other.

**New in this version:** every file now carries a `Packet v8.4.0` stamp in its header. If two files in a packet ever disagree about their version, you are holding a mixed set — tell us rather than guessing which is right.
