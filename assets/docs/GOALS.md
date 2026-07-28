# Contract-Payments — Goals & North Star (the review yardstick)

**What this is**: the durable capture of *why this project exists and what "done" means as a whole product* — the thing every gap review measures the build against. The build documents (`assets/docs/archive/…`) say *how*; this says *what for*. When a reviewer asks "is this done," they measure against THIS, not against the build's own internal consistency. Sourced from the concept document that started the rebuild (`archive/v8_0/PROJECT_UPDATE.md` — the seventeen-step flow Sean wrote out), plus the north stars that surfaced as the plan deepened.

*(This document is never written once and closed. Goals accumulate; each new initiative inside the project adds its own north star from its own concept document — same mechanism, same file. `~/.agents/protocol/GAP_REVIEW.md` covers how reviews use it.)*

---

## Enduring project goals (the why — these outlast any single build)

Every decision in this build — including whether a question even needs to go to Sean — is weighed against these first. A decision that is reversible and consistent with the goals gets **made and flagged**, not surfaced; only genuine forks, irreversibles, and taste calls interrupt the human. **These seven are cited by number across the build guide — never renumber them.**

1. **One polished, self-owned platform** replacing the contract/signature/invoice/payment scatter — boring, documented services underneath; no framework churn; nothing that fights its own architecture.
2. **Negotiation as structured data, not document ping-pong.** Either party edits, the other reviews; the change history is legible; "final" means both parties assented to the exact current state. A signed contract NEVER renders anything the parties didn't jointly assent to.
3. **The client experience sells the freelancer.** Clients are non-technical business owners; every touch — invite email, portal, contract PDF, checkout — must feel professional, effortless, and trustworthy. Nothing that smells like an internal tool leaks to a client.
4. **The admin experience is first-class**, not a bolted-on panel — Sean runs his business through this console every day, and the platform itself is a public showcase piece (portfolio-grade quality is a goal, not a nice-to-have).
5. **Correctness where money and law meet.** The DB is the single source of truth; Stripe is a ledger; placeholders byte-match the data model (a typo'd placeholder renders as literal text in a signed legal PDF); paid rows are never mutated.
6. **Everything negotiable is a starter default, never hardcoded policy** — terms, rates, windows, and schedules are data with legacy-contract starter values, changeable per contract without touching code.
7. **Solo-operator economics**: free tiers, quota caps, and structural cost ceilings (e.g. the Places field-mask + quota cap) — never a surprise bill.

### Constraints that shape everything (non-negotiable)

- **Vanilla front end**, static files, no build step; TypeScript only in the serverless functions. React was tried and dropped — it turned every iterative design change into a debugging session, which is the wrong trade for someone who designs while building.
- **The stack is settled**: Vercel (hosting, functions, env per scope), Supabase Postgres with RLS and raw SQL migrations, Supabase Auth alongside Google OAuth, Cloudflare (DNS, email routing, Workers), Stripe, Resend, Google Docs/Drive as the PDF renderer.
- **The legacy platform is replaced entirely.** No compatibility constraints, no preserved formats. Its one outstanding client second-payment is a deliberate live test of THIS platform at go-live, not a migration obligation.
- **The whole front end is designed with Claude Design**, against a seam pinned before it builds.

---

## This initiative's North Star — the v8 rebuild

Sean creates a client, negotiates a contract with them inside the platform, both parties assent, it gets signed, and the client pays on a flexible schedule — end to end, on one domain, with no document emailed back and forth and nothing retyped. Slice 0 (foundation) has shipped. **Slice 1 — clients and structured contract negotiation — is what the current gate certifies**; Slices 2–4 (documents and signing, checkout and payments, go-live) follow at their own gates.

"Done" for Slice 1 means a client can be created, invited, and can negotiate every term of their contract with Sean through the interface — with each change flagged to the other party, reviewable, rejectable with a reason, and the whole thing reaching a state both parties have explicitly agreed to — without either of them ever opening an email attachment.

## The whole-product intent (the part reviews keep missing)

**This is not a bag of features; it is one loop whose pieces feed each other.** The per-feature work is table stakes. The *goal* is these connections — and "done" means they are **wired**, not merely present side by side:

- **Creating a client seeds the contract.** Identity captured once at client creation flows into the contract's fields and into the Stripe customer, so nothing is retyped and no money conversation starts against a half-built record.
- **Every negotiated value is a row, never prose.** The same data renders the contract PDF, the invoice, the checkout amount, and the reminder emails. A number trapped in a paragraph is a defect, because it can no longer drive anything downstream.
- **Assent unlocks the document.** Both parties agreeing is what makes signing possible; signing produces the signed PDF, the first invoice, and the pay link — delivered together, in one email, so the client never has to assemble the next step themselves.
- **The payment schedule is the spine of everything after.** It drives each invoice, each reminder, the balance the client sees, and when the job is finally complete.
- **Conversation stays attached to the work.** Replies to the platform address associate back to the client and the job, so the record of what was said lives with what was agreed.
- **Notification is per session, not per keystroke.** Changes accumulate into one digest when an editing session ends, because a platform that emails on every edit trains people to ignore it — and then trains their spam filter to.

## The standing mandate: requirements are NOT capped

A gap review's job includes **finding the capabilities and connections the plan does not yet have** — not only verifying that what is written works. Missing functionality and missing valuable interconnections are first-class gaps, especially now, before code exists, when adding them is cheapest.

## How reviews use this document

Every angle reads through this as the **value lens**: *can a user actually do this, with the least friction?* A capability that reads "covered" but is not truly drivable is a real gap. Without these goals a reviewer cannot tell absence from intent — it reads missing functionality as a deliberate choice and reports clean. That is the specific failure this document exists to prevent.

The north star is the primary *functionality* lens, **not a filter on what counts as a gap**: reviewers search the whole build, every element, including the design addendum.

---
*Living document. Update the North Star at each new build or initiative; keep the enduring goals and whole-product intent current as the vision sharpens. Handed to every reviewer.*
