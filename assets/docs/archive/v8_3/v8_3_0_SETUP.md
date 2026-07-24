# v8.3.0 — SETUP (Sean's list)

**This is the one document addressed to you.** Everything else in `v8_3/` is written for the orchestrating agent. Per `DEV_RULES` v4.11.0 §SETUP: these get burned down during planning and the block is **empty before execution opens** — so no build ever stalls waiting on a terminal.

**Nothing here blocks the agent's current work** (reconciling docs + detailing Slice 1). Each item says what it unblocks and when it actually bites.

---

## 1. Google Places API key — ~5 min
**Unblocks:** address autocomplete. **Bites at:** Slice-1 *build* (not detailing). **Not urgent.**

- [ ] GCP Console → project **`contract-august-style`** → **Billing** → link a billing account
      *(Maps Platform requires billing enabled even though we'll never be charged — see the cap below)*
- [ ] APIs & Services → **Library** → enable **Places API (New)**
- [ ] APIs & Services → **Credentials** → Create credentials → **API key**
- [ ] Restrict it: **Application restrictions** → HTTP referrers → `contract.august.style/*` and `dev.contract.august.style/*` · **API restrictions** → Places API (New)
- [ ] **Safety cap:** APIs & Services → **Quotas** → cap Autocomplete requests (e.g. 200/day) + set a budget alert. This makes exceeding the free tier structurally impossible, not merely unlikely.
- [ ] Send me the key → I seed all three Vercel scopes + `.env.reference` + `.example.env`

*Cost reality: Autocomplete + Place Details are Essentials-tier SKUs with **10,000 free events/month**. Our real volume is a few hundred (each client enters an address once) — roughly 2% of free. The restrictive field mask is what keeps it in that tier; it's pinned in the catalog as a build invariant.*

---

## 2. Contract terms — 7 answers
**Unblocks:** finalizing the two templates. **Bites at:** Slice 2. **Not urgent, but they're quick and only you know them.**

These are things your legacy contract carried that the new data model has no field for. Drafted with your legacy values — confirm or correct:

- [ ] **Net payment terms** — drafted as **7 days**. Right?
- [ ] **Late fee** — drafted as **$150**. Right?
- [ ] **Revision rates** — carried over as **$435/day** and **$88/hour**. Still current?
- [ ] **Contractor email on documents** — which address prints on the contract/invoice?
- [ ] **Document number scheme** — drafted as `KON-<stem>` and `INV-<stem>-<n>`. Keep, or change the prefixes?
- [ ] **Pre-signed review copy** — the contract can render *already carrying your signature* when the client reviews it (they then add theirs). Comfortable with that, or should yours only appear on the final signed copy?
- [ ] **`work_end`** — the catalog dropped it (a completion target is a milestone now), but `jobs.work_end` still exists as an orphan column. Pick one:
      **(a)** Term clause points at the schedule's final milestone *(current draft)* · **(b)** `activate-signing` writes `MAX(due_date)` into the column · **(c)** drop the column in a migration

*Note: if payment terms/late fee should vary **per client** rather than being fixed policy text, that's 2 `jobs` columns + 2 catalog fields — say so and it gets designed in rather than hardcoded.*

---

## 3. Claude Design session
**Unblocks:** the entire CD mockup track. **This is your track — it runs in parallel and blocks nothing on my side.**

- [ ] **Pick a simple flagship** to converge the look on. Your call was right: *not* the negotiation form. Strong option — have CD build a **sample component sheet** (buttons, inputs, field-row states, a card, type scale) that isn't even a shipped surface. Converge the system there, then apply it outward.
- [ ] **Hand CD the packet** — exactly these four files, nothing else: `packet/brief.md`, `packet/data-flow.md`, `packet/contract-fields.catalog.md`, `packet/data.js`
- [ ] That session **produces the aesthetic anchor** (`tokens.css` + `controls.html`) — there's no separate anchor step to do first

---

## 4. Gate kick-offs — later
**Bites at:** once `v8_3_0_REVIEW_PROMPTS.md` is generated (end of the next phase).

- [ ] You paste each round's kick-off prompt (the gate is co-owned — the human starts each round)
- [ ] **Angle A runs external** — a no-repo environment, because a peer agent *can* be told not to look at the repo but only a repo-less tool genuinely can't

---

## Already done — no action needed

- ✅ Blank Google Docs created; ids recorded + seeded to all three Vercel scopes
- ✅ Legacy contract located and its 21 sections extracted into the template spec
- ✅ DB keep-alive live (cron-only prod deploy)
- ✅ SSO — staying off, your standing call, not revisited until the project is fully complete
