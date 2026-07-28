# ⚠️ RETIRED — v8.3 — SETUP (Sean's list)

> **Retired 2026-07-28 along with the round it served.** Every item on this list is closed: the Google Places key was minted, restricted, quota-capped, recorded, and seeded to all three Vercel scopes; the CD packet is final and in Sean's hands. What remains — starting each formal review round, and the Slice-2 Google Docs design steps plus the Slice-3 Stripe webhook creation — lives in the SETUP block at the top of `../v8_4/v8_4_0_IMPLEMENT.md`, which is now the ONE home. Kept as the record of how the list was burned down.

**This is the one document addressed to you.** Everything else in `v8_3/` is written for the orchestrating agent. Per `DEV_RULES` v4.11.0 §SETUP: these get burned down during planning and the block is **empty before execution opens** — so no build ever stalls waiting on a terminal.

**The canonical copy of this list is the `## SETUP` block at the top of `v8_3_1_IMPLEMENT.md`** — the two update together; this file is your readable companion with the click-paths.

**Nothing here blocks the agent's current work** (detailing Slice 1 + the gate). Each item says what it unblocks and when it actually bites.

---

## 1. Google Places API key — ~5 min

**Unblocks:** address autocomplete. **Bites at:** before the B/C/D gate loop closes (Phase 1.5 wires it). **Not urgent, but quick.**

- [ ] GCP Console → project **`contract-august-style`** → **Billing** → link a billing account
      *(Maps Platform requires billing enabled even though we'll never be charged — see the cap below)*
- [ ] APIs & Services → **Library** → enable **Places API (New)**
- [ ] APIs & Services → **Credentials** → Create credentials → **API key**
- [ ] Restrict it: **Application restrictions** → HTTP referrers → `contract.august.style/*` and `dev.contract.august.style/*` · **API restrictions** → Places API (New)
- [ ] **Safety cap:** APIs & Services → **Quotas** → cap Autocomplete requests (e.g. 200/day) + set a budget alert. This makes exceeding the free tier structurally impossible, not merely unlikely.
- [ ] Send me the key → I seed all three Vercel scopes + `.env.reference` (name rows already exist in `.example.env` + `.env.reference`)

*Cost reality: Autocomplete + Place Details are Essentials-tier SKUs with **10,000 free events/month**. Our real volume is a few hundred (each client enters an address once) — roughly 2% of free. The restrictive field mask is what keeps it in that tier; it's pinned in the catalog as a build invariant.*

---

## 2. Claude Design track

**Unblocks:** the CD mockup track. **This is your track — it runs in parallel and blocks nothing on my side.**

- [ ] **Aesthetic session first** (already your plan): converge the look on a **simple flagship** — the sample component sheet (buttons, inputs, field-row states, a card, type scale) that isn't even a shipped surface. That session **produces the aesthetic anchor** (`tokens.css` + `controls.html`).
- [ ] **When real surfaces begin, hand CD the packet** — exactly these four files, nothing else: `packet/brief.md`, `packet/data-flow.md`, `packet/contract-fields.catalog.md`, `packet/data.js`. ✅ **The packet is CD-READY as of 2026-07-24** (drift fixed — safe to hand over any time).
- [ ] **Relay CD's section-editor answer**: `brief.md` §9 carries a written "weigh in" ask — how section prose should be STORED (markdown subset vs structured blocks). Whatever CD prefers, send it back — **due before the B/C/D gate loop closes**.

---

## 3. Gate kick-offs — later

**Bites at:** once `v8_3_1_REVIEW_PROMPTS.md` is generated (end of the deepening phase).

- [ ] You paste each round's kick-off prompt (the gate is co-owned — the human starts each round)
- [ ] **Angle A runs external** — your own no-repo Claude.ai run (a peer agent *can* be told not to look at the repo; only a repo-less tool genuinely can't)
- [ ] Before the B/C/D loop: **set the session effort to MAX** (peer reviewers inherit the orchestrator's effort)

---

## 4. Stripe webhook endpoints — later (Slice 3)

**Bites at:** Slice-3 detailing/build. The exact `stripe webhook_endpoints create` invocations (test AND live, written together) will be in the guide — running them is one authenticated sitting. Listed so it lives in one place; nothing to do now.

---

## Already done — no action needed

- ✅ **Contract-terms answers (2026-07-24)** — legacy starter defaults across the board (7-day net · $150 late fee · $435/day + $88/hr revisions · `KON-`/`INV-` numbering), all negotiable per contract; `work_end` = a milestone; **contractor signs LAST**; contractor email on docs = `sean@contract.august.style`; every platform email BCCs `sean@august.style`; change notifications = one digest per editing session
- ✅ Legacy contract + invoice supplied → `OLD_BUILD_TEMPLATES/` (2026-07-24)
- ✅ Blank Google Docs created; ids recorded + seeded to all three Vercel scopes
- ✅ Legacy contract located and its 21 sections extracted into the template addendum
- ✅ DB keep-alive live (cron-only prod deploy)
- ✅ SSO — staying off, your standing call, not revisited until the project is fully complete
