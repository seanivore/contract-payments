# v8_3 — SEALED. The live build guide is `../v8_4/`.

**Nothing in this directory is current.** It is the complete record of the v8.3 mid-build planning round: the round that backed the build up after Slice 0 shipped, re-detailed Slice 1 to executable depth, and folded two functionality-design passes into the guide. It is kept because the reasoning is here, and because the pre-transformation copies of the build documents are the diff you would want if a later question is "what changed, and why".

**Where to go instead:** `../v8_4/` holds the live set — `v8_4_0_IMPLEMENT.md`, its three lockstep addenda, `v8_4_0_REVIEW_PROMPTS.md`, the reverse-gap channel, and the Claude Design packet.

---

## What is in here

**The build documents as they stood at v8.3.1** — `v8_3_1_IMPLEMENT.md` and the three `v8_3_1_ADDENDUM_*.md`, plus `packet/`. These are the pre-transformation copies of what became the v8.4.0 set. Superseded, kept diffable.

**The design records** — `v8_3_0_DESIGN_PASS_NEGOTIATION.md`, `v8_3_0_DESIGN_PASS_PAYMENTS.md`, and `v8_3_1_DESIGN_PASS_NEGOTIATION_2.md`. These designed the negotiation model, the payment-schedule authoring model, and then the nested sections, the done-making-edits flow, two-door variable editing, and the maximalist terms extraction. Their conclusions were folded into the build guide, which is now self-contained — **so these are rationale, not required reading.** Read them to understand *why* something works the way it does.

**The round records** — `v8_3_1_ASSEMBLY_LEDGER.md` (worked to zero; how six parallel authors' work was reconciled), `v8_3_1_TEMPLATES_ROUNDWORK.md` (the template-layer proposals and their dispositions), `v8_3_0_DOC_RECONCILIATION.md` (the executed drift burn-down), `v8_3_0_MID_BUILD_GAP_REVIEWS.md` (why the round happened), and `INITIAL_MID_BUILD_GAP_REVIEW_PLAN/` (the plan that opened it).

**Superseded, and banner-marked as such** — `v8_3_0_IMPLEMENT.md`, `v8_3_0_ADDENDUM_DESIGN.md`, `v8_3_0_TEMPLATE_SPEC.md`, `v8_3_0_SETUP.md`.

## Two things to know before quoting anything from here

**Paths are as-written at the time.** The legacy contract and invoice moved to `../resources/OLD_BUILD_TEMPLATES/`, and the method documents that were once at `.agents/DEV_RULES.md` and `.agents/_DESIGN/` now live at `~/.agents/`. References to the old locations survive throughout this directory and were deliberately not rewritten — rewriting a sealed record produces a document that is neither what was written nor what is true.

**Counts and decisions moved after these were written.** The catalog is 28 fields; the section library is a 24-row two-tier tree; document numbering is `CONTRACT-<stem>` / `INVOICE-<stem>-<n>`. Where a document here disagrees with `../v8_4/`, the v8_4 set wins — that is the whole point of the version number.
