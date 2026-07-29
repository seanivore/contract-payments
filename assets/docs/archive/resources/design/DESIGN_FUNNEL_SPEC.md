# Contract-Payments — Design Funnel Spec (Round 1: Component Sheet)

<!-- Self-contained: every render agent sees ONLY this file. Do not assume anything else is available. -->

## 1. What this is + who it's for

- **Product**: `contract-payments` (contract.august.style) — a self-hosted platform where a solo freelance contractor negotiates contracts with clients field-by-field in-platform, gets them e-signed, and collects flexible milestone payments through Stripe. This round designs Slice 1: client management + structured contract negotiation (not signing or checkout yet).
- **Primary users + context**: TWO audiences sharing ONE component system. (1) The admin (a solo operator) running his business through this console every day on desktop — it is a public portfolio-grade showcase piece for him, not an internal tool. (2) His clients — non-technical business owners — reviewing, negotiating, and filling in their contract, primarily on desktop but must not break on mobile.
- **The job**: make contract negotiation feel like a trustworthy, modern financial product handling money and law — never like an internal admin panel, and never like a document-and-email chain.

## 2. The bar — the design direction to diverge across

- **Archetype**: this product spans two archetypes at once — "Practical dashboard/CMS" (the admin console) and "Single-task/form-flow" (the client's fill-in experience) — unified under ONE component system, ONE token set.
- **Motion budget**: low-and-functional as the floor (state-driven, orientation, never decorative spectacle) — but spend real care on ONE signature moment of delight per direction where it earns its keep (the live payment-balance meter, a review flipping to approved, agreement reached). Never a slideshow, never a particle storm — this is a legal-and-money tool.
- **Axis leanings held deliberately OPEN** for you to set through your own research and the angle you independently find (below) — palette, texture/finish, depth, and type-voice tension are yours to decide. Two leanings ARE fixed for every direction: **interaction model** = OS/dashboard-shell for the admin pieces, Form-flow for the client pieces (same tokens, same components, different chrome-density); **easing character** = weight, not bounce, as the floor — a single restrained playful touch is allowed only if your direction earns it, never as the default character (bounce reads as toy-like for a contract/money tool).
- **Ambition, in Sean's own words**: "find your own hip angle to TACTFULLY, devil in the details, mix into the 'banking' or 'contract' or 'finance' vibe, a cool feeling without going too far." A flat recolor of a generic Bootstrap-style admin panel fails this brief just as much as an overdone, gimmicky experiment would.

### The Mint credibility principles (read before anything else)

Sean's brief, verbatim — this is the WHY every direction answers to, not a look to copy literally (do not reskin this in Mint's teal/green — extract the *thinking*, not the palette):

> Mint's graphic design is smart because it builds deep user trust, turns complex financial data into simple visuals, and eliminates manual data entry friction.
> - **Visual Credibility**: Mint replaced intimidating or sterile financial interfaces with friendly, approachable aesthetics, using secure iconography to make users comfortable sharing sensitive data.
> - **Dimensional Hierarchy**: unlike the flat design trends of its era, Mint used subtle 3D layering to separate key sections, preventing accidental clicks and lowering cognitive load.
> - **Instant Clarity**: financial records transformed into clean, colorful pie and bar charts so users could instantly grasp what matters without reading heavy text.
> - **Seamless Automation**: the layout was built around automated data rather than tedious manual form-filling, keeping focus on high-level financial health.

Background reading (`WebFetch` this and any other Mint retrospective/press you find — this is your PRIMARY inspiration input, not optional): `https://review.firstround.com/head-designer-of-mint-on-why-great-design-isnt-about-making-things-pretty/`

### Find your own angle — no assigned direction, in Sean's own words

His brief, verbatim — read it as your actual instruction, not a paraphrase:

> See if you can find your own hip angle to TACTFULLY, devil in the details, mix into the "banking" or "contract" or "finance" vibe, a cool feeling without going too far, by researching 2026 current web app design styles. This is mostly a desktop app but will need to work on mobile. Find different trends, pick one, and then think: pick one strong but classic element, as a general rule. Not strict, but general rule.

There is no pre-picked lens here, and every one of the 10 agents receives this exact same brief. First, research Mint itself and Mint-adjacent design writing/press (the article above, plus whatever else that search turns up) as your base for the "banking/contract/finance" vibe. Second, separately research 2026 current web app design styles (see sources below) — find different trends, and pick one. Mix your pick in TACTFULLY, devil in the details, for a cool feeling without going too far: pick one strong but classic element, as a general rule — not strict, but a general rule. If what you found fights trust or legibility anywhere on a legal/money surface, that is exactly the "going too far" to pull back from. Nobody is assigning you a lineage, an interaction model, or a palette — that choice, and the research that justifies it, is yours alone. The diversity across the 10 sheets should come from ten independent researchers reaching their own conclusions from the same brief, not from ten different lenses handed out in advance.

**The research is what makes you — spend real, unhurried time on it before you touch a single line of HTML.** Do not treat this as a formality to clear before the "real work" of building. The build is fast and easy; finding a genuinely good angle is the hard part and the entire point of this round. Read multiple sources, actually look at real examples (not just headline trend-list articles), and let your pick emerge from that reading rather than reaching for the first idea that comes to mind. A sheet built on ten minutes of searching will read as generic no matter how polished the HTML is; the ones that stand out will be the ones where the research visibly paid for the choice.

### Where to research (current, tasteful — not template galleries)

Award/curation: Awwwards, The FWA, CSS Design Awards, Godly, SiteInspire, Land-book, Minimal Gallery, Lapa Ninja, Refero. CSS/JS craft: Codrops, CodePen (Picks/Spark, GSAP+ScrollTrigger tags), web.dev, the GSAP/Motion showcases. Mobile: Mobbin, Screenlane, Page Flows. Type/brand: Typewolf, Fonts In Use, Brand New. Search more specifically than "2026 trends" — try your angle's name plus "2026 fintech dashboard", "award-winning dashboard site", "SaaS admin panel redesign", or similar. Cite 3-6 real URLs you actually drew from.

## 3. Hard constraint — the stack

- **Build target**: ONE self-contained vanilla HTML/CSS/JS document per agent. Inline `<style>` and `<script>`, no build step, no framework (no React/Vue/Tailwind/JSX). It must open directly in a browser from disk (a `file://` URL) and look and work finished. If you name a webfont, actually load it (one `@import` or `<link>` is fine) — do not declare a face and silently fall back to the system font.
- **Non-negotiables**: a real `prefers-reduced-motion` fallback (motion actually reduces, not a no-op); full keyboard reach with a visible focus state on every interactive element; legible contrast in whatever palette you choose; genuinely responsive — this is a desktop-primary tool but must reflow cleanly at a phone width, not just "not crash."

## 4. Information architecture / content

The component sheet itself IS the page: one long, clearly-labeled single-page scroll, sectioned to match the checklist in §5 (Foundation → Actions & Inputs → Status Language → Dashboard Pieces → Contract Editor Pieces → Money → Feed → Shell → Signature Moment). Use REAL product language and REAL field names from the catalog below — never lorem ipsum, never invented fields.

**Sample content to render with** (use consistently across the sheet):
- Client: "Jordan Ruiz" · business "Ruiz Creative LLC" · a project "Brand Identity & Web Refresh"
- Money: total ~$4,800.00, an optional discount, a booking payment + 2 milestones
- Section titles: "1. Services and Compensation" / "1.1 Scope of Work" / "2. Payment Terms" (2-tier, numbered live from structure)
- Field labels drawn from the real catalog: `client_name`, `client_business`, `client_email` (read-only), `project_scope`, `deliverables`, `net_payment_days`, `late_fee`, `revision_day_rate`, `exclusivity_months`, `work_start`, `legal_jurisdiction`

## 5. Functional / content requirements — the complete component checklist

Every sheet must render ALL of the following, working (not just visually mocked — hover/focus/click states must actually respond):

1. **Foundation** — a palette swatch set (named tokens: background / surface / ink / muted / one structural accent, plus whatever small semantic set your status language in #3 needs) and a type scale (display/heading/body, plus a mono "instrument" voice for money and ids).
2. **Buttons** — primary, secondary, destructive (e.g. "Cancel job"), ghost/text — default/hover/focus/disabled states visibly distinct.
3. **Status badges — all 8 job statuses**, one clear visual language: `draft` · `negotiating` · `agreed` · `signing` · `signed` · `active` · `complete` · `cancelled`.
4. **Field-review state chips — all 4**: `settled` · `needs-my-review` · `awaiting-their-review` · `rejected-back`, plus an `admin-only` variant and a `read-only projection` variant (e.g. `client_email`, `project_title`, money rows).
5. **Inputs — all 7 field types**: text, textarea (with a resize corner), email, tel, date, money (currency-formatted), number — plus one validation-error state and a required-vs-optional visual distinction.
6. **The field-review row** (the single most important component) — a field showing old → new value, the author's required reasoning text, and inline approve / edit / reject controls.
7. **Client roster / job list row** — the admin dashboard piece: client name, business, job count; a job row showing status + total.
8. **One-time credential reveal** — the create-client / reset-password moment: a temp password shown once, with an unmistakable "won't be shown again, deliver by hand" notice.
9. **Contract outline row** — 2-tier (a section + a subsection), a drag handle, an insert-between affordance, live clause numbering (1. / 1.1).
10. **The values modal** — a panel/dialog mockup presenting several negotiable terms at once (net-payment days, late fee, work start, jurisdiction) with the same review-state chips.
11. **Payment schedule row + the live balance meter** (a signature moment) — a booking-payment row, a milestone row, and a meter showing scheduled vs. net-owed, the delta, and a "balanced" flag.
12. **Address-autocomplete pattern** — one lookup input with the five structured fields (line1/city/state/postal/country) revealed beneath it.
13. **Change/event feed entry** — a newest-first list item (a field change, a review, an agree).
14. **Empty state** — e.g. "No clients yet."
15. **Shell chrome** — a nav/sidebar (or topbar) tying the admin pieces together, plus a login-page treatment in the same visual language.
16. **Your signature interactive/motion moment** — the one place the angle you found gets to shine hardest, restrained per House Taste.

## 6. The concepts the design must make feel obvious

- **"As trustworthy as a bank, not as cold as one."** Money and legal states must never read as ambiguous.
- **"Negotiation is a living conversation, not a battle."** The review/diff/reasoning UI should feel collaborative — avoid red-alert-everywhere; a rejection is a counter-offer, not an error.
- **"Nothing is hidden."** The 8 job statuses + 4 field-review states are the product's real visual language — they must read as ONE coherent system at a glance, not ad hoc tags bolted on per surface.

## 7. The deliverable

Return, per the schema you're given: your angle name, a rationale (your research + why this angle earns its place against the Mint principles + what you deliberately held back), 3-6 real source URLs, and the complete HTML document.

## 8. Success criteria

- The rationale shows real research — specific sources, specific examples looked at, a pick that emerges from that reading — not a generic justification bolted on after the fact.
- Genuinely distinct from the other 9 sheets (a real different angle, not a recolor).
- Instantly legible as `contract-payments`, not a generic admin-dashboard demo.
- Every checklist item in §5 present and actually interactive.
- Passes the craft bar in `~/.agents/design/INTERACTIVE_DESIGN_LANGUAGE.md` (a reason for every element, one structural accent, real texture/depth, restraint, accessible, jank-free).
- Real product language throughout — no lorem ipsum, no placeholder-brand mismatches.
