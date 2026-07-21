# v8.0.18 Addendum — Design (direction-level)

**Lockstep version**: bumps with the same-version IMPLEMENT (DEV_RULES § Addendums). **Always in gap-review scope.**
**Status**: direction-only by design — Slice 0 ships a functional-minimal login shell; the real design work begins with Slice 1 (admin console + client portal) and this addendum grows to exclusively-executable depth then, through the Claude Design collaboration.

## Standing mandates (locked)

1. **Admin console and client portal share the same polish.** The admin experience is not a second-class internal tool — same component vocabulary, same care (Sean's explicit requirement in PROJECT_UPDATE.md).
2. **Vanilla CSS/JS** — no Tailwind/framework; design tokens as CSS custom properties from day one so the Slice 0 shell's minimal styles migrate cleanly instead of being thrown away. **This now lands somewhere concrete**: the IMPLEMENT's Phase 0.1 writes `assets/css/main.css` with a `:root` token block (color / type / space / radius) and no hardcoded values below it, so Slice 1's system replaces the token *values* through that same block rather than ripping out ad-hoc CSS.
3. **Claude Design collab** per `.agents/_DESIGN/CLAUDE_DESIGN_COLLAB.md`: pin the contract seam early (a `data-flow.md` + `data.js` mock matching the real `/api` response shapes line-for-line); CD builds in its sandbox; PORTABLE/SEAM/SANDBOX-ONLY tags govern the handback.
4. **Aesthetic direction** to be chosen via `.agents/_DESIGN/INTERACTIVE_DESIGN_LANGUAGE.md` vocabulary when Slice 1 detailing begins (Sean taste-call at that point — classic, timeless, hipster edge; sky-high bar). A design funnel (`.agents/_DESIGN/DESIGN_FUNNEL.md`) is available but PROJECT_UPDATE expects we likely won't need one.
5. **Design-correctness gap-review angle (D)** activates once this addendum carries substantive UI spec (per DEV_RULES: until then, B/C prompts must state "the design addendum is always in scope; do not skip it").

## Surfaces inventory (what will need design, by slice)

- **Slice 0**: login page (functional shell only — real treatment arrives with the system; token block established, error state visible).
- **Slice 1**: admin dashboard (client list, job list), create-client flow (incl. the one-time temp-password reveal), contract-details form (the negotiation surface: field states for *mine/theirs/pending-review*, change-flag affordances, AND section-level add/edit/delete with the same review-flag treatment — either party, Google-Docs-suggestion feel), **payment-schedule editor** (project amount, discount, an optional booking payment, and any number of milestone rows — each amount / milestone description / date-or-manual trigger — all editable in any order with the running sum-vs-net-owed shown live; job cancellation lives on this screen's job too. Flexible model per locked decision 7, not a fixed split), client portal fill-in view (same form, role-filtered), notification email templates (HTML — shared visual language with the platform).
- **Slice 2**: contract section editor (**the prefab-library authoring surface — editing the reusable section CONTENT itself, per IMPLEMENT Slice 2; this is distinct from Slice 1's per-job, either-party negotiation-time section add/edit/delete above — two different screens, not one surface listed twice**), contract review + typed-signature ceremony (the moment of the product — deserves weight; the client's PDF **reading experience** — an embedded `pdfjs-dist` reviewer vs. opening the `documents.get` signed URL browser-native — is decided here, see Carry-forward), signing-confirmation modal, invoice/balance PDF templates (Google Docs — designed in Docs, not CSS).
- **Slice 3**: payment screen (digital-invoice feel: amount, remaining balance, discount line), Stripe Payment Element theming (Appearance API within elements), payment confirmation.

## Carry-forward notes

- Legacy `theme:'night'` Stripe appearance variables (`PaymentView.tsx`) are reference-only — v8 theming decided fresh with the design system.
- PDF reading experience for the client's contract-review step is a **Slice-2 design-pass input** (neither architecture doc commits yet — `documents.get` returns only a short-lived signed Storage URL): either embed a `pdfjs-dist` reviewer (inline-annotation feel; its chrome restyled, not ported — legacy config at `src/config/pdfViewer.config.json` for reference) OR open the signed URL browser-native in a new tab. Undetermined until Slice 2 chooses; the pdfjs config is reference-only if the embed path is taken.
- Email templates live under `api/_lib/emails/` (inside the one documented-excluded `_lib` dir — don't mint a second underscore directory on the community-confirmed exclusion) — plain, robust HTML; no framework.
