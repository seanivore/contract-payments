# brief.md — Claude Design packet, Slice 1 (Clients & structured contract negotiation)

**Packet v8.4.1.** Every file in this packet carries the same stamp — if any two disagree, you are holding a mixed set and should say so.

## 1. How to use this (for Claude Design)

This packet is your whole world. Design **to** it — do not integrate it, and do not write application/back-end code. There is no repo behind this brief that you should reach for; if something about a surface seems to live "elsewhere," it is a gap in this packet, not a signal to go looking. Everything you need to build every Slice-1 surface — what each screen does, how it should feel, every state it must render, and the exact data it binds — is inside these five files:

- **`brief.md` (this file)** — the thesis, what NOT to build, the complete surface list, and a full functionality + UX + states description per surface. Behavior is decided here; the visual treatment is yours.
- **`data-flow.md`** — the data contract: every entity, every field name, every action (the request/response envelopes). This is the seam. Field names here match the real `/api` line-for-line.
- **`contract-fields.catalog.md`** — the field set: the 29 contract fields the negotiation form renders, each with its label, type, class, editability, required flag, and (for the terms group) its seeded default.
- **`data.js`** — the mock. Realizes the contract as importable arrays + helpers, so your static screens are interactive in your sandbox and later swap to real responses without touching markup.
- **`CHANGES.md`** — what changed between packet versions and what it means for a build already in progress. Read the entry for the version you were last holding; starting fresh, you can skip it.

**Handback tags** — mark every file you return so we both know what is safe to copy into the real project:

- **PORTABLE** — pure front end (`*.html`, `*-app.js`, `portal.js` / `portal.css`). Mechanically safe to drop into the repo after review.
- **SEAM** — `data.js`. We port the field names and any helpers you add; we never overwrite the real data layer with your mock rows.
- **SANDBOX-ONLY** — the fake-backend shim and the commented `<script>` lines that make the static files run in your sandbox. Never ported.

One more expectation, stated up front so it doesn't feel like a failure when it happens: **building this will surface back-end needs nobody speced.** That is the point of building it. When you hit one, log it (see § 9) — it teaches us what the backend actually needs.

## 2. The architecture line

Some things MUST match the real project so your work integrates cleanly. Everything else is deliberately yours.

**MUST match:**

- **Vanilla HTML / CSS / JS. No build step, no framework.** No React, Vue, Svelte, Tailwind, JSX, TypeScript, or bundler. Plain `.html`, plain `.css`, plain `.js` (ES modules are fine). If it needs to be compiled or transpiled to run, it is out of bounds.
- **Design tokens as CSS custom properties in a `:root` block** — color, type, space, radius. You choose the *values* (that is the aesthetic call — carried by the aesthetic anchor, the `tokens.css` + `controls.html` system converged in the human-led design session; it travels alongside this packet, not inside it). But the **token names / structure are the integration contract**: the real project already ships a `:root` token block, and Slice 1's system replaces those *values* through the same block rather than scattering hardcoded values below it. Keep hardcoded colors/sizes out of the rules below `:root`; drive them from tokens.
- **The seam file `data.js` — field names untouched.** Read from it, compute with it, add helpers if you need them, but never rename a field. A renamed field is a silent break at integration time. This is the one place "exact, no guessing" applies.
- **The accessibility floor** — a real `prefers-reduced-motion` fallback (not a no-op — motion actually reduces), full keyboard reach (every action operable without a mouse; visible focus), and legible contrast in whatever palette you choose.
- **Inactivity auto-logout + end-session beacon.** Both the console and the portal are required to end idle sessions: after a period of inactivity the session logs out, and leaving or ending a session fires a small "session ended" signal (the `end-session` beacon — its wire contract is in `data-flow.md`'s auth section, the mock realizes it as `api.endSession`, and the real transport wiring arrives at integration). The timeout UX is yours to design — the idle warning, the logged-out state, and a clean return to login. This is load-bearing behavior (it closes editing sessions, which is what triggers the one-per-session digest email — Surface 8), not a nice-to-have.

**Yours (CD-free), as long as it integrates and the PORTABLE files port clean:**

- Markup structure and semantics.
- Internal CSS organization (methodology, file split, naming below the token layer).
- Motion and interaction technique choices — easing, timing, reveal choreography, the whole feel.
- Component vocabulary and layout grammar.

The rule of thumb: precision goes to the seam; looseness goes to the design. We under-spec the look on purpose — dictating the treatment would waste what you are for.

## 3. Thesis

The spine of the product, in a few lines:

**Structured contract negotiation as DATA, not document ping-pong.** A solo contractor (the admin) creates a client, then negotiates the contract with them **field by field, in-platform** — a live, Google-Docs-suggestion-style form where either party edits, the other reviews, and the change history is visible. When both parties have assented to the final state, the job becomes `agreed`; later slices e-sign it and collect milestone payments. There is no emailing of Word docs back and forth, no redlined PDF, no "here's v7_final_FINAL.docx." The contract IS a set of structured fields and sections in a shared surface.

Two audiences, **one polished component system.** The admin console and the client portal are the same surface family with the same care. The admin is a solo operator running their business through this tool every day; their experience is not a stripped-down internal panel bolted onto a pretty client view. Same vocabulary, same finish, both sides.

## 4. KILL list — what NOT to build

- **No framework, no build step.** (See § 2. Repeated here because it is the easiest thing to reach for and the most expensive to unwind.)
- **No document-upload / redlined-document / PDF-markup metaphor** for negotiation. The negotiation surface is a structured field-and-section form, not a document viewer with tracked changes drawn on a page. (A PDF appears only at the signing ceremony, which is Slice 2 — not in this packet.)
- **No rigid turn-taking UI.** Do not build a "your turn / their turn," locked-until-they-respond, ping-pong flow. Either party may edit any either-party field or section at any negotiable time, regardless of who touched it last. The review flags and the notification emails are the *entire* coordination mechanism — there is no enforced ordering to visualize as a baton pass.
- **The admin console is NOT a second-class internal tool.** Do not give it "dashboard-y admin panel" defaults while lavishing the portal. Same system, same polish, both.
- **No per-job Stripe-catalog / e-commerce feel** for the payment schedule. It is a bespoke schedule of milestone collections for one contract — an amount, a discount, a booking payment, and any number of milestone rows — not a product listing, a cart, or a pricing table of SKUs.
- **Never show, print, or ask for a temporary password.** There is no credential in this system before the client chooses one. Onboarding is a link plus a last-name check — anything that looks like "here is your password" is a design error, not a missing feature.
- **Do not invent fields or surfaces.** The field set is exactly the 29 in the catalog; the surface set is exactly the list in § 5. If the UX seems to want more, that is a § 9 reverse-gap entry, not a new field you add.
- **Do not hardcode-and-persist computed values.** Money, the schedule balance, the viewer-relative field states, and the agreement status are all COMPUTED from raw state, never stored (see § 8). Compute them; don't fake a stored number.
- **Never put a password or credential in an email.** (See Surface 8.) Credential delivery is out-of-band, by hand.

## 5. Complete UI build list

Every Slice-1 surface, flat. Nothing is discovered later; this is the whole set.

1. **Admin dashboard** — the console home (client roster + per-client job list; launch point for everything). ADMIN-ONLY.
2. **Create-client + admin recovery** — create a client and mint the 12-day setup link (revealed once, also emailed); re-issue it; send a password reset. **No credential exists anywhere.** ADMIN-ONLY.
3. **Create-job** — start a new `draft` job for a client (may be a lightweight action rather than a full screen). ADMIN-ONLY.
4. **Open-to-client affordance** — the admin's one-way `draft → negotiating` move that first reveals the job and fires the invite. ADMIN-ONLY.
5. **Contract-details / negotiation form** — the field-by-field negotiation surface with the change-flag/review mechanic and the `agree` action. ADMIN + CLIENT (the same surface, role-filtered; the client's view is Surface 7).
6. **Payment-schedule editor** — where the admin authors the money (total, discount, booking + milestone rows) with a live balance meter; job cancellation lives here too. ADMIN-ONLY.
7. **Client portal fill-in view** — the client's role-filtered view of Surface 5, gated behind the mandatory account-setup step (Surface 9). CLIENT-FACING.
8. **Notification email templates** — the NINE transactional HTML emails: four negotiation (invite, change-review digest, contract-agreed to the admin, agreement-complete to the client) and five auth/onboarding (`client_setup`, `client_setup_reminder`, `setup_complete`, `password_reset`, `client_setup_alert`). SYSTEM.
9. **Client onboarding & account** — the setup-link landing + last-name check, the account-setup screen (email of record, password, profile, EIN), the account self-service view, forgot-password, and password reset. CLIENT-FACING.

**Two auth-entry surfaces that feed the above, noted so you skin them consistently** (login already exists as a minimal shell; the account-setup screen is now Surface 9, a numbered build item of its own — it is no longer a *state* of Surface 7): the **login page** (an existing functional-minimal shell that inherits this same `:root` token system — apply the aesthetic so it matches; both admin and client sign in through it) **which now also carries a "Forgot your password?" affordance** (Surface 9's entry point), and **Surface 9 itself**, which the client reaches from their emailed setup link rather than from inside the app.

## 6. Per-surface: functionality + UX

Conventions that hold across every surface below:

- Field names are the `data-flow.md` / `data.js` names, verbatim. Every action is `POST /api/<file>?_action=<name>` except the reads (`jobs.get`, `jobs.list`, and `auth me`). All money is integer **cents**.
- **Viewer-relative field/section state is computed, never stored.** It is a pure function of the row's `pending_review_by` against the current `viewer.role`: `pending_review_by = null` → **settled**; `pending_review_by = viewer` → **needs-my-review** (the *other* party changed it, it's flagged for me); `pending_review_by = other` → **awaiting-their-review** (I changed it, it's flagged for them). Admin and client read opposite states from the SAME row. (`data.js` exposes this as `fieldViewerState(row, viewerRole)`.)
- The admin console and client portal are one component system; the two role views of the negotiation form (Surfaces 5 and 7) are the SAME surface, role-filtered.

---

### Surface 1 — Admin dashboard (ADMIN-ONLY)

**What it does.** The console home: a roster of every client and, for a selected client, that client's jobs. It is the launch point for create-client, create-job, the admin recovery actions (resend-setup-link / send-password-reset), open-to-client, and opening any job's negotiation view.

**What the user experiences.** The admin (Sean) sees every client — name, business, email, and how many jobs each has. Selecting a client reveals that client's jobs, each with its title, status, and total. From here he starts a new client, starts a new job, resets a client's password, or opens a job to work its contract. A just-created client with zero jobs must appear immediately in the roster.

**States it must render:**
- Client list populated.
- Client list empty (no clients yet) — a real empty state, not a blank panel.
- Per-client `job_count`, including zero.
- Per-client job list showing any of the eight `jobs.status` values: `draft` · `negotiating` · `agreed` · `signing` · `signed` · `active` · `complete` · `cancelled`. (Design a clear visual language for status — this is the primary at-a-glance signal across the console.)
- Job list empty (a client with no jobs).
- Each job row carries `status` + `total_cents`.
- List loading.
- List error.

**Data it binds:**
- Reads `list-clients` → `{ clients: [ { id, name, business, email, job_count, created_at } ] }` for the roster.
- Reads `get-client` — request `{ client_id }` → `{ client, jobs: [ { id, title, status, total_cents, updated_at } ] }` for the drill-in job list.
- Row/menu affordances route to: create-client, `create` (job), resend-setup-link, send-password-reset, open-to-client, and `jobs.get` (open the negotiation view). **Rows also carry the computed onboarding signals** — see Surface 2 for the states they render.

---

### Surface 2 — Create-client + admin recovery (ADMIN-ONLY)

**What it does.** Creating a client mints a `clients` row (a server-minted `cus_` id) and a **12-day setup link**, which the platform emails AND returns once so the admin can also paste it into an existing thread. **No credential exists anywhere** — no temporary password is minted, revealed, or spoken. No Stripe Customer is created here either; it arrives later, at the moment both parties agree. Two admin recovery actions sit beside it: **resend-setup-link** (re-issue, invalidating the previous link; optionally to a corrected address; optionally mint-without-sending) and **send-password-reset** (a reset link to the address on file — it reveals nothing and cannot retarget an address).

**What the user experiences.** The admin fills a short form: required `name` + `email`, optional `business` / `title` / `phone` / `address` (the five tokens `line1, city, state, postal_code, country`) / `ein`. On submit the screen becomes a one-time reveal — the **setup URL** with a copy affordance, the expiry date, the sentence *"we emailed this to «address»; you can also paste it into your own thread with them,"* and an explicit *"this URL can't be shown again — we only store its hash. Re-issuing is one click and replaces this link."* From a client's row the admin can re-send, re-issue against a corrected address, or send a password reset. Every re-issue affordance must say plainly that it invalidates the previous link.

> **The reveal cannot be shown twice for a STRUCTURAL reason, not a policy one** — only the hash is stored, so there is nothing left to show. That is worth designing into the copy, because it is more convincing than a rule.

**States it must render:**
- Create form, empty. Required (`name`, `email`) vs optional distinction, visible. Validation error.
- **The one-time setup-URL reveal** — after create AND after re-issue — with its copy affordance and expiry date.
- The "this replaces the previous link" warning on every re-issue affordance.
- The re-issue-with-a-corrected-address variant (available before setup only).
- The send-password-reset confirmation.
- **The per-client onboarding state**: `not_started` · `invited` (with "expires «date»") · `reminded` (with "reminder sent «date»") · `expired` · `completed` (with "set up «date»") — each crossed with a loud **bounced** overlay carrying the address and the reason, and annotated with either `last_sign_in_at` or "Has never signed in."

**Data it binds:**
- create-client — request `{ name, email, business?, title?, phone?, address?{…}, ein? }` → `{ client: { id: "cus_…", …, stripe_customer_id: null }, setup: { url, expires_at, email: { to, template_key: "client_setup", message_id } } }`.
- resend-setup-link — request `{ client_id, email?, send? }` → `{ setup: {…} }`; `409 setup_already_completed` once the client has set up.
- send-password-reset — request `{ client_id }` → `{ ok, expires_at, email }`.
- The onboarding state arrives COMPUTED on `list-clients` rows (`onboarding_state`, `email_delivery`, `last_sign_in_at`, `setup_expires_at`) and as a fuller `onboarding` block on `get-client`. Never store it as an enum.
- After create, the new client surfaces via the dashboard's `list-clients`.

---

### Surface 3 — Create-job (ADMIN-ONLY)

**What it does.** Starts a new job for a chosen client — a `draft` the client cannot yet see. May resolve to a lightweight action (a small "new job" affordance off the dashboard or client detail) rather than a full screen — your call; the behavior is identical either way.

**What the user experiences.** The admin picks a client (the same roster the dashboard shows) and types a job title. A `draft` job is created and lands in that client's job list marked `draft`. The client sees nothing until open-to-client (Surface 4).

**The values-modal wizard step.** Creating the job flows straight into the VALUES MODAL (specified in Surface 5) as the second step of a short wizard: create → the modal opens seeded with the terms group's starter defaults (net-payment days, late fee, revision rates/thresholds, exclusivity months, termination notice, free-adjustment window, revision session window — plus work start and jurisdiction, and the money shown read-only pointing at the payment editor) → the admin adjusts the presets for THIS job → proceed. The job stays `draft`; open-to-client (Surface 4) is still its own explicit move. Confirming submits only the CHANGED values through the normal `update-fields` action — zero changes means zero writes — and the modal stays re-openable any time from the job view.

**States it must render:**
- Client picker populated (the just-created client is present).
- Title entry (required).
- Created → the new `draft` row appears in the job list.
- The wizard's values-modal step — seeded defaults · adjusted values · the confirm-diff summary · zero-change dismiss (all detailed in Surface 5).
- Validation error (no client selected, or no title).

**Data it binds:**
- `create` — request `{ client_id, title }` → `{ job: { …, status: "draft" } }`. (Server mints the `job_` id, seeds the contract fields from the catalog and the prefab sections; you don't render that seeding, just the resulting draft row.)
- The client picker feeds from `list-clients`.

---

### Surface 4 — Open-to-client affordance (ADMIN-ONLY)

**What it does.** The admin's explicit, one-way move that flips a job `draft → negotiating` — the exact moment the client first gains visibility and the passwordless invite email fires. Guarded to `draft` only (any other status is a no-op error).

**What the user experiences.** On a `draft` job's row — or on the contract-details header; the placement is your design call — the admin sees an "open to client" action. Firing it flips the job to `negotiating`, sends the invite, and the affordance is spent. A non-`draft` job shows no such action.

**States it must render:**
- Action available (the job is `draft`).
- Action absent / disabled (the job is already `negotiating` or beyond).
- Post-fire feedback (status is now `negotiating`; the invite was sent — and to whom).
- The two allowed placements (job row OR contract header — pick one and be consistent).

**Data it binds:**
- open-to-client — request `{ job_id }` → `{ ok, job_id, status: "negotiating", email: { to, template_key: "invite", message_id } }`.

---

### Surface 5 — Contract-details / negotiation form (ADMIN + CLIENT, same surface, role-filtered)

This is the heart of the product. Build it with the most care.

**What it does.** Renders the whole contract as an editable 2-tier outline — every field from the catalog, in `order`, woven through the section tree — plus the VALUES MODAL, a second door to the same fields. It is the Google-Docs-suggestion negotiation surface: either party edits a field or section → the other party is flagged to review it → the other **approves, counter-edits (with reasoning), or rejects (with reasoning)** → when both parties are done making edits with nothing unreviewed, the job goes `agreed`. Money fields render read-only here (they change only in the payment editor, Surface 6). This surface also hosts the `agree` ("I'm done making edits") action and the change/event feed.

**The 29 fields it renders** (full detail in `contract-fields.catalog.md`; grouped here so you can lay them out):

- **Counterparty identity** (seeded from the client's account record; two-way editable unless noted): `client_name` (text, required) · `client_business` (text) · `client_title` (text) · `client_email` (email — **read-only projection**, see below; required) · `client_phone` (tel) · `client_address_line1` · `client_address_city` · `client_address_state` · `client_address_postal` · `client_address_country` (all text). The five address keys are structured on purpose (clean contract tokens + a validated legal address). **Design for an address-autocomplete input** — the client types once and the five fields fill. This is a committed decision (it validates that a real legal business address is given), and the provider is being set up separately, so design to the pattern: one lookup input up front, the structured fields populated (and editable) beneath it.
- **Contractor identity**: `contractor_legal_name` (text, **admin-only** — the admin edits it; the client sees it read-only; required).
- **Project**: `project_title` (text — **read-only projection** from the job title; required) · `project_scope` (textarea, two-way, required — a client-readable scope of work, not an internal architecture doc) · `deliverables` (textarea, two-way, required — **render this prominently**; it's the concrete "what you get").
- **Dates & legal**: `work_start` (date input, two-way, required) · `legal_jurisdiction` (text, two-way, required). (There is no work-end field — a completion target is expressed as a milestone payment in Surface 6, not a contract field.)
- **Terms** (the negotiable numbers of the contract's clauses; all two-way, required, and — unlike every other editable field — seeded WITH a starter default): `net_payment_days` (number) · `late_fee` (money) · `revision_day_rate` (money) · `revision_hourly_rate` (money) · `revision_hours_threshold` (number) · `exclusivity_months` (number) · `termination_notice_days` (number) · `adjustment_window_days` (number) · `revision_window_hours` (number). The `number` type is a numeric count/duration — numeric input here; the rendered contract spells it out legally ("seven (7)"). These are the values the VALUES MODAL presents up front; inline they appear as bound value chips inside the section prose.
- **Money** (all **read-only projections**, both parties, never editable here): `subtotal` · `discount` · `total_due`.

**Read-only projections, called out** because they behave differently from every other field: `client_email`, `project_title`, `subtotal`, `discount`, `total_due` are NOT editable in this form and carry no review flag. They display a value computed elsewhere (the account email, the job title, the money). Show them as clearly non-editable, and point the money rows toward the payment editor (Surface 6) as where the numbers actually change.

**What the user experiences.** A form ordered by the catalog and the section tree. Each editable field shows one of the three viewer-relative states; editing a settled field (or one that's mine) flags it to the other party. The money rows are visibly read-only, pointing to the payment editor.

**The contract is a 2-tier outline** — sections with subsections (e.g. "1. Services and
Compensation" → "1.1 Scope of Work"), numbers computed live from structure (never typed, they
renumber on every insert/delete/reorder). Per row, at BOTH tiers: the three viewer-relative review
states. Structure editing: click between rows to insert, X to delete (deleting a section takes its
subsections — confirm loudly), drag to reorder (a reorder IS a contract change and flags the other
party). Sub-points inside a body are list lines, rendered (i)/(ii) — not separate rows.

**Two doors to the variables.** A VALUES MODAL presents every negotiable number up front (terms:
net-payment days, late fee, revision rates/thresholds, exclusivity months, termination notice,
free-adjustment window; plus work start, jurisdiction; money read-only pointing at the payment
editor; the schedule — admin editable, client read-only). Admin: a job-creation wizard step +
re-openable. Client: opens on first contract open + re-openable. Confirm submits only CHANGED
values through the normal update actions — flags/events/digest fire as for any edit; zero changes
= zero writes. Past the modal, the sections view has everything inline: prose editable per row,
each {{value}} a protected chip showing the resolved value, editable in place through the same
actions. Two views, one write path.

**The review flow — approve / edit / reject, reasoning required on edit & reject.** The other
party's edits build your directed review list (also delivered as the one-per-session digest
email). Per change: **Approve** (accept — clears the flag) · **Edit** (counter-propose —
REQUIRES a short reasoning) · **Reject** (refuse — restores the previous text/value, flags it
back to the author, REQUIRES reasoning; a rejected added-section is removed). Reasoning renders
with the change in the list, the feed, and the digest.

**Done making edits.** The party-level state is "I'm done making edits" (the agree action).
After you clear your review list, if you'd been done before the other party's edits, the surface
asks **"Are you still done making edits?"** (default YES; declining keeps you editing). When BOTH
are done with zero pending flags, the job is agreed — show "Both parties are done — ready to
finalize"; BOTH parties are emailed (the admin his finalize to-do; the client an
agreement-complete confirmation of what happens next). Any content edit while agreed (fields,
sections, money, OR schedule rows) reverts to negotiating — both re-confirm; surface the revert
clearly. Binds: the `agreement` block in jobs.get { last_content_change_at, admin_agreed_at,
client_agreed_at, agreed } drives the done/still-done prompts.

**Section bodies are rich text (a markdown subset), not plain text** — they hold real contract prose with bold/lists, plus inline `{{placeholders}}` that must survive editing untouched. So the section editor needs formatting-aware editing, with placeholders shown as intact tokens a user can't half-delete. The stored form is settled (see § 9's resolved entry): a markdown-subset text column — document STRUCTURE lives in the section rows themselves, so bodies stay short formatted prose containing protected tokens. Pressing `agree` while you still hold unreviewed flags is blocked with a "review these first" message that routes you to the outstanding items.

**States it must render:**

*Per field (viewer-relative):*
- **settled** — no outstanding flag. (The event feed and "who last touched it" are the secondary signal for a settled-but-previously-edited field.)
- **needs-my-review** — the other party changed it; make the change legible (old → new via the `events` payload, plus the author's `reasoning` line when present) and offer the three per-change responses: **approve** (`review-change` verb `approve`) · **edit** (counter-propose — the reasoning input is REQUIRED inline) · **reject** (`review-change` verb `reject` — reasoning REQUIRED).
- **awaiting-their-review** — I changed it; it's flagged for them; show it as pending on their side.
- **rejected-back** — the other party rejected my change (it's restored and flagged to me, with their reasoning attached); I can approve the rejection, counter-edit (reasoning required), or reject it back (reasoning required).
- **read-only money projection rows** — `subtotal` / `discount` / `total_due`, never editable here.
- **read-only non-money projections** — `client_email`, `project_title` (display-only, no flag).
- **admin-only field** — `contractor_legal_name`: editable by the admin, read-only to the client.
- **required-vs-optional marking** — from each field's `req` flag; advisory (it is validated only at signing, not continuously — so this is a hint, not a hard block).
- **field-type variants** — text · textarea · email · tel · date · money · number. Design each type's input/display (`number` = numeric count/duration; the contract spells it out legally at render).

*The directed review list:*
- when the viewer holds pending flags, gather them into one reviewable list (fields in catalog order, then sections in tree order), each change legible (old → new + reasoning) with the three responses inline. It is computed from the `jobs.get` envelope — no separate endpoint. Deletions appear as non-blocking history entries.

*The values modal (door 1):*
- **seeded-defaults** (admin first-run, the Surface-3 wizard step) · **first-open** (client, on first open of a negotiating contract) · **re-opened** (persistent "Terms & numbers" affordance, both roles).
- per field inside the modal: the standard three review states (a field flagged for the viewer shows its review state and requires the reasoning input inline) + the read-only money rows pointing at the payment editor + the schedule (admin editable, client read-only).
- **confirm-diff summary** — "3 values will change and flag <other party> for review" — then exactly one `update-fields` batch of the changed entries.
- **zero-change dismiss** — nothing changed → no request, no flags, no phantom review cycle.

*Inline value chips (door 2):*
- chip **settled** / **needs-my-review** / **awaiting-their-review** / **read-only** (projection) — same computation, same write path as the modal.

*Per section (same three review states, plus tree lifecycle):*
- section in **settled / needs-my-review / awaiting-their-review** (same computation as fields), at BOTH tiers.
- section **added** · **edited** · **deleted** · **rejected** (a rejected edit is restored and flagged back; a rejected ADDED section is removed). A delete carries NO blocking review flag — the row is gone; the deletion rides its event + the digest, and it still blocks final agreement (see below). Show a deleted section as a reviewable history entry, not as a stuck flag.
- **insert-between** (click between rows; the request carries `parent_key`/`after_key` intent, never positions) · **drag-reorder** (flags the other party — it IS a content change) · **cascade-delete confirm** (deleting a parent takes its subsections — say so loudly) · **live renumbering** on every structure change.

*Agree outcomes:*
- **assent recorded, still waiting** — the caller is done; render "You're done — waiting on <other party>."
- **agreed** — both parties done with zero pending flags; render "Both parties are done — ready to finalize."
- **blocked: `must_review_first`** — the caller still holds unreviewed flags; the response names the outstanding fields/sections. Route the user to the review list.
- **"Are you still done making edits?"** — shown when the viewer's review list just emptied, they HAVE a prior agree, and it went stale (from the `agreement` block). Default YES → calls `agree` again; declining just keeps editing.

*The revert:*
- **`agreed → negotiating` revert feedback** — after ANY content write (a field, a section, a schedule row, or a money change in Surface 6) while the job was `agreed`, it drops back to `negotiating` and both must re-agree. Surface this so it never looks like a glitch.

*The change/event feed:*
- newest-first, capped (about the last 50 events). It shows field changes (with old → new), reviews, section changes, money changes, agrees, and lifecycle events — the running history of the negotiation.

**Data it binds:**
- Reads `jobs.get` → `job`, `client`, `money { subtotal_cents, discount_cents, total_due_cents }`, `contract_fields [{ field_key, value, updated_by, pending_review_by, updated_at }]`, `contract_sections [{ section_key, parent_key, position, title, body, is_edited, updated_by, pending_review_by, updated_at }]` (the 2-tier tree — `parent_key` null = top level; sibling order = position then section_key within a tier; compute the numbering), `agreement { last_content_change_at, admin_agreed_at, client_agreed_at, agreed }` (drives the done / still-done prompts), `events`, and `viewer.role`. (`client.*` supplies the identity-field defaults and the `client_email` projection value.)
- Writes:
  - **update-fields** — request `{ job_id, fields: [ { field_key, value, reasoning? } ] }`. Server sets `updated_by = caller`, flips `pending_review_by = other`, and appends one `field_changed` event per field (carrying `reasoning` when provided). `reasoning` is REQUIRED per entry when that row is flagged for the caller (a counter-edit) — missing → `422 reasoning_required`, whole batch rejected. Rejects admin-only keys from a client (403) and projection/money keys from anyone (400); at `agreed` it accepts and returns `status: "negotiating"` (the revert); at `signing`+ it hard-rejects (423).
  - **review-change** — approve: `{ job_id, verb: "approve", fields: [field_key], sections: [section_key] }` → clears `pending_review_by` only where it equals the caller; other-party or already-clear rows are silently skipped. Reject: `{ job_id, verb: "reject", target: { kind: "field"|"section", key }, reasoning }` (one target per call; reasoning REQUIRED) → restores the pre-change state, flags the row back to its author, appends a `field_rejected`/`section_rejected` event (a content change — at `agreed` it reverts). Errors: `422 reasoning_required` · `409 no_rejectable_change` · `423 edit_locked`.
  - **agree** — request `{ job_id }` → success `{ ok, status: "agreed", agreed: true, agreed_at }` OR `{ ok, status: "negotiating", agreed: false, awaiting: "other_party" }`; rejected with `409 { error: "must_review_first", pending: { fields, sections } }` if the caller still holds flags.
  - **add-section / update-section / delete-section** — the same flag/review/events mechanic as fields (either party; `pending_review_by` flips to the other). Requests carry `parent_key`/`after_key` INTENT, never raw positions; `update-section` takes `reasoning` (required on a counter-edit); a parent delete cascades to its children (one `section_deleted` event with children snapshots, `deleted_child_keys` in the response; no blocking flag).
- The money rows are read-only projections — changing them is the payment editor's `update` action (Surface 6), never this surface. The values modal writes through these same actions — it is a view, not a second write path.

---

### Surface 6 — Payment-schedule editor (ADMIN-ONLY)

**What it does.** Where the admin authors the money: sets the project `total_cents` and an optional `discount_cents`, and adds/edits/deletes the booking payment + milestone rows, with a live balance meter. Job cancellation lives here too. All edits are order-free and non-blocking during negotiation — the balance is *shown* but only *enforced* at signing-activation (a later slice).

**What the user experiences.** The admin sets the gross total and an optional discount, then builds any number of payment rows — one optional booking payment (which fires at signing) plus milestones, each with an amount, a description, and a date-or-manual trigger. A live balance meter shows scheduled vs. net-owed, with the signed delta and a "balanced" flag; it never blocks a keystroke — an unbalanced schedule saves fine and only blocks later, at signing-activation. Pending rows can be edited or deleted. The job can be cancelled from here (terminal; it voids `pending`/`requested` rows, never touches `paid` rows, and sends no email).

**States it must render:**

*Money inputs:*
- `total_cents` and `discount_cents`, each an integer `≥ 0`. There is NO `discount ≤ total` constraint — both are independent, editable in any order.

*Row editor:*
- **Booking payment** — `kind = 'deposit'`, forced `trigger_type = 'manual'`, no `due_date`, at most one per job. (It fires at signing; that's its trigger.)
- **Milestone** — `kind = 'scheduled'`. Per row: `amount_cents` (integer `> 0`), `milestone` text (what the payment is for), `trigger_type` (date vs. manual), and `due_date` (required when `date`, coerced null when `manual`).
- Add / edit / delete a `pending` row. (A non-`pending` row is not re-authorable here — show it as locked/informational.)

*The live balance meter* (from `schedule_summary`):
- scheduled vs. net-owed, the signed `delta_cents`, and `balanced` (true/false). Informational and non-blocking — an unbalanced schedule is a valid saved state during negotiation. This is a signature moment: a clear, live read on "does the schedule add up to what's owed."
- The balance breakdown fields — `paid_cents` / `void_cents` / `row_count` — are present in the data for later slices' balance view; you may surface or hold them.

*Other states:*
- **Empty-schedule** — total set, zero rows: valid during negotiation, not an error.
- **Display order** — deposit first, then by `position`.
- **Edit-lock** — the whole editor is editable in `{ draft, negotiating, agreed }` and read-only once the job is `signing` or beyond.
- **`agreed → negotiating` revert** — a money edit OR a schedule-row edit (upsert/delete) while `agreed` reverts the job to `negotiating` (mirrors the negotiation form). The schedule prints in the contract, so re-splitting or re-dating rows after agreement is a content change like any other — both parties must re-agree. Surface it.
- **The values-modal cross-reference** — Surface 5's VALUES MODAL shows the money read-only pointing HERE, and (admin) surfaces the schedule rows for editing; those edits route through this editor's same actions (`update` / `upsert-payment` / `delete-payment`), never a parallel write path.
- **Job cancellation** — a destructive/terminal confirm → the job becomes `cancelled`, showing the result (its `pending`/`requested` rows bulk-flip to `void`; `paid` rows are untouched).

**Data it binds:**
- **update** (money) — request `{ job_id, total_cents?, discount_cents? }` (at least one required, each independent, any order) → `{ job, schedule_summary }`.
- **upsert-payment** — request `{ job_id, id?, amount_cents, kind, milestone?, trigger_type, due_date? }` (`id` absent = create, present = edit; `position` is never client-supplied) → `{ payment, status, schedule_summary }` (`status` shows the revert if the job was `agreed`).
- **delete-payment** — request `{ job_id, id }` → `{ ok, deleted_id, status, schedule_summary }`.
- **cancel** — request `{ job_id }` → `{ ok, job_id, status: "cancelled" }`.
- The meter binds `schedule_summary { total_cents, discount_cents, net_owed_cents, scheduled_cents, delta_cents, balanced, paid_cents, void_cents, row_count }` from `jobs.get`.

---

### Surface 7 — Client portal fill-in view (CLIENT-FACING)

**What it does.** The client's view of the SAME negotiation form as Surface 5, role-filtered to `viewer.role = 'client'`: they see only their own non-`draft` jobs, admin-only fields are read-only to them, money stays read-only, and the whole portal is gated behind a mandatory first-login password change.

**What the user experiences.** The client arrives from their emailed setup link and completes account setup (Surface 9). While `setup_required` is true they can reach ONLY their account (`me`) and `complete-setup` — nothing else is navigable, and the server refuses every other action with `403 setup_required`. After the submit they refresh their session and the portal opens.

**States it must render:**
- **The `setup_required` gate** — only the account view (`me`) and `complete-setup` are reachable; everything else is blocked. Make this feel like a clean, required first step, not a lockout error.
- **Account setup completes** (Surface 9) → session refresh → portal unlocks.
- **Tenant-filtered job list** — only the client's own non-`draft` jobs (from the `list` action); empty when they have no open jobs yet.
- **The three viewer-relative field states**, derived from the client's `viewer.role` (a row flagged for the admin reads as *awaiting-their-review* to the client; a row flagged for the client reads as *needs-my-review*).
- **The values modal, client variant** — first-open of a negotiating contract + re-opened; terms/dates editable (flagging the admin, reasoning required on counter-edits); money and schedule rows read-only.
- **Admin-only fields read-only + money and schedule read-only** — the client sees them but cannot edit them.
- **The directed review list + approve/edit/reject + "Are you still done making edits?"** — exactly as Surface 5, from the client's side.
- **Agree / `must_review_first`** — exactly as Surface 5, from the client's side.
- **A `cancelled` job** — visible to the client read-only, as a record.

**Data it binds:**
- **complete-setup** (Surface 9) — → `{ ok: true, setup_required: false, client }`, after which the client MUST refresh their session (the claim lives in the auth token). The account read (`me`) is reachable during the gate; everything else returns `403 setup_required`.
- **list** — request `{}` → `{ jobs: [ { id, title, status, total_cents, updated_at } ] }` — the client's own non-`draft` jobs only (the server tenant-filters; the admin's variant of the same action returns all jobs with `client_id` per row).
- Reads `jobs.get` with `viewer.role = 'client'` (the server excludes `draft` and other-tenant jobs), including the `agreement` block.
- Writes update-fields / review-change / agree / add-section / update-section / delete-section exactly as Surface 5, role-gated (admin-only keys → 403; projection/money keys → 400).

---

### Surface 8 — Notification email templates (SYSTEM)

**What it does.** The transactional HTML emails the platform sends. **Nine in Slice 1.** Four are the negotiation layer: the **invite** (on open-to-client), the **change-review digest** (one per editing session — the out-of-app face of the directed review list), the **contract-agreed** email to the admin, and the **agreement-complete** email to the client (the last two fire together, on the flip to `agreed`). They share the platform's visual language and NEVER carry a password or credential.

**What the user experiences.** The client receives an invite email — a link to log in and review/fill the contract, with no password inside. During negotiation, when the other party's editing session ENDS, the party now on the hook receives ONE digest email covering that session's actions: the content changes (each legible — old → new with real labels and section titles, money formatted as `$1,500.00`, never internal names or cents — plus the author's `reasoning` line when present), a single roll-up line for approvals ("Approved 3 of your changes"), a distinguished notice when the session reopened an already-agreed contract, and — when the closer declared done and it stands — a distinguished "«Name» is done making edits" line with the recipient's next step. One digest per editing session per party — never per keystroke — and a session with no digest-worthy action (edits, approvals, or a done-declaration; reading is not one) sends NOTHING. When both parties are done making edits, BOTH are emailed at once: the admin a "ready to finalize" to-do, the client an "agreement complete — here's what happens next" confirmation. Each is plain, robust HTML consistent with the app's look (design for broad email-client rendering — inline-safe, table-tolerant, no reliance on modern CSS that mail clients drop). Every email links to the app itself (login/portal); no email promises a per-change deep link.

**States it must render:**
- **Invite** (`template_key: "invite"`) — a login/review link, no password.
- **Change-review digest** (`template_key: "change_review"`) — the session's change list (one change and many); the approvals roll-up row; the reasoning line per change; the "reopened" notice variant; the "«Name» is done making edits" closing variant (admin-bound and client-bound next-step copy differ); the approvals-only variant (no content changes at all).
- **Contract-agreed** (`template_key: "contract_agreed"`) — to the admin: both parties are done making edits, ready to activate signing.
- **Agreement-complete** (`template_key: "contract_agreed_client"`) — to the client: terms are settled, nothing needed now, the signature copy arrives by email.
- **`client_setup`** — the 12-day setup link (from create-client and resend-setup-link). Warm, names who invited them, states the expiry plainly.
- **`client_setup_reminder`** — the day-8 re-send. Firmer, never scoldy.
- **`setup_complete`** — the welcome, sent to the address the client CHOSE; its arrival is itself the proof that address works.
- **`password_reset`** — self-service recovery; must carry the "if you didn't ask for this, nothing has changed" reassurance.
- **`client_setup_alert`** — admin-facing, To the operator: expired · bounced · identity-check burned. Each names the ONE action he should take.
- **The shared header / footer / visual language** across all NINE.
- **The load-bearing rule, surfaced as a design constraint:** never a password or credential in any email. The auth emails carry **links**, which is the entire model — a link expires, a password does not.

**Data it binds:**
- Invite fires from open-to-client (`email: { to, template_key: "invite", message_id }`).
- The change-review digest (`template_key: "change_review"`) fires at the END of a party's editing session (session close / idle timeout — see § 2's end-session behavior), covering all of that session's digest-worthy actions; no digest-worthy action → no email.
- The contract-agreed / agreement-complete pair fires from `agree` on the flip to `agreed` (`template_key: "contract_agreed"` to the admin, `"contract_agreed_client"` to the client) — on every flip, whichever party completed it.
- Deliberate absence: `cancel` sends NO automated email (out-of-band by design).

### Surface 9 — Client onboarding & account (CLIENT-FACING)

**What it does.** The whole life of a client's own account: the setup-link landing with its last-name check, the account-setup submit, the account view afterwards, forgot-password, and password reset. **The client arrives holding a link, never a password** — there is no credential in this system until they choose one.

**What the user experiences.** The setup email lands with a link good for 12 days. Clicking it shows a warm, plain landing naming who invited them and asking for **one thing: their last name** — a light second factor proving the right person opened the link, not another secret to remember. A wrong name says so kindly and shows the attempts remaining honestly; the fifth failure burns the link, tells them to ask for a new one, and quietly alerts the admin. The right name goes straight through to account setup: **one page, one submit**, where they choose the **email address they want to use from now on** (pre-filled with the address the invite reached, and editable — because that address may have been a typo, or a colleague's), a password, and their profile including EIN. After submitting, a welcome email arrives at whatever address they chose — which is itself the proof it works — and the portal opens. Later, the same account view lets them change any of it. If they forget their password, the login page carries "Forgot your password?", the confirmation says the same reassuring thing whether or not the address matched, and the reset screen signs them **straight back in** rather than dumping them at a login form.

**States it must render:**
- **Landing** — valid link · wrong surname (showing `attempts_remaining`) · burned after five attempts · expired (12 days passed) · already completed · malformed or bogus token.
- **Account setup** — empty form with the invite address pre-filled · the address edited to a different one · password rules · profile + EIN · validation errors · submitting · success → session refresh → portal.
- **Account view (post-setup)** — read state · editing the email (state the consequence: *this becomes your login*) · editing the password · editing the profile · saved confirmation. *(A Slice-4 placeholder lives here: one dismissible, never-blocking passkey offer — "Sign in faster next time." Design its slot; do not build it.)*
- **Forgot password** — the request form · the **always-identical** "if that address is on file, we've sent a link" confirmation (this sameness is a security posture, not a copy choice — the screen must never reveal whether an account exists) · a throttled re-request that looks exactly like the first.
- **Reset** — valid token → new-password form → signed in · expired · already used.

**Data it binds:**
- **redeem-setup** — request `{ token, surname }` → `{ action_link, token_hash, client }`. **Unauthenticated.** `403 identity_check_failed` carries `{ attempts_remaining }`; `410 auth_link_invalid`; `410 auth_link_expired`.
- **complete-setup** — request `{ email, new_password, name, business?, title?, phone?, address?, ein? }` → `{ ok, setup_required: false, client }`. Then `refreshSession()` is **mandatory** — without it the gate loops.
- **update-account** — request `{ email?, new_password?, …profile }` → `{ ok, client }`. Replaces the retired change-password. Partial; at least one key.
- **request-password-reset** — request `{ email }` → **always** `{ ok: true }`. The screen must never branch on the response.
- **redeem-password-reset** — request `{ token, new_password }` → `{ action_link, token_hash }`. **Unauthenticated.**
- The three unauthenticated actions never redirect on 401 — a 401 on the reset screen would bounce the client off the page they were sent to.

---

## 7. Fixed elements

**For Slice 1: there are NONE.** Every surface in this packet is fully yours to structure and style — there are no third-party mounted or iframe elements you may only style through sanctioned hooks.

Heads-up so a later slice doesn't surprise you: **Stripe's mounted checkout is coming in Slice 3** (the payment screen — not in this packet). When it arrives, its internals are untouchable — styled only through Stripe's Appearance API variables plus the surrounding page — the classic "fixed element" you design *around*, not *into*. Nothing in Slice 1 has that constraint. (If you choose to wire an address-autocomplete widget into the contract form's address fields, note that a third-party lookup widget could become a similar style-through-hooks element — which is a reason to treat plain structured inputs as the safe default and log the widget as a § 9 dependency.)

## 8. The seam, in one paragraph

The data contract is realized in `data.js`: the raw stored arrays (`clients`, `jobs`, `contract_fields`, `contract_sections`, `payments`, `events`) are the only state, and every field name in them matches the real `/api` responses line-for-line — so those arrays later swap for real responses without touching your markup. Four things are **computed, never stored**, and the mock computes them for you: **money** (`{ subtotal_cents, discount_cents, total_due_cents }` from `jobs.total_cents`/`discount_cents`), the **schedule balance** (`schedule_summary` from `payments[]` + `jobs`), the **viewer-relative field/section state** (`fieldViewerState(row, viewerRole)` from `pending_review_by` vs. the viewer), and the **`agreement` block** (`{ last_content_change_at, admin_agreed_at, client_agreed_at, agreed }` from the `events` history — both parties' latest agrees postdating the last content change, with zero live pending flags; it drives the done / still-done prompts). Do not hardcode-and-persist any of these; bind them from the computed helpers. For the exact request/response envelopes and the full field set, read `data-flow.md` and `contract-fields.catalog.md` — they are the authority on shapes; this brief is the authority on behavior and states.

## 9. Reverse gaps

As you build, you will find things the UX needs that the data contract doesn't provide — a state the API doesn't expose, a field that must persist, a trigger the flow implies, a dependency a widget introduces. **That is expected and welcome: the prototype teaches the backend.** It is not a planning failure and not something to design around silently.

When you hit one, add a line to a running list, one row per gap:

- **Surface** — where it came up.
- **What the UX needs** — the concrete thing (a field, a state, a trigger, an endpoint, a template key, a dependency).
- **Why the UX needs it** — the experience reason it can't be faked.

We (Claude Code) then dispose of every line in writing — folded into the backend plan, or declined with a reason. Nothing closes silently. (In the real project this channel is `REVERSE_GAPS.md`; you just keep the running list, and we reconcile it.)

Starter entries already visible from this packet, to show the shape (extend as you build):

- **Contract form (Surface 5) · address autocomplete · RESOLVED — it's adopted** (it validates that a real legal address is given and removes the five-field typing burden). The provider/key is being set up on our side; design the single-lookup-input pattern with the structured fields beneath. Log anything the widget needs from the data contract that isn't there.
- **Email templates (Surface 8) · a `template_key` for the change-review digest · RESOLVED — pinned as `"change_review"`.** All three Slice-1 template keys are now pinned in the seam: `"invite"` · `"change_review"` · `"contract_agreed"`.
- **Section editor (Surface 5) · stored form of section bodies · RESOLVED — the ask is withdrawn (2026-07-28).** The markdown-subset text column stands, because document STRUCTURE now lives in the section ROWS themselves (the 2-tier `parent_key` tree): the structured-blocks candidate's payoff — chunks that move as chunks — is delivered by rows, so bodies stay short formatted prose with protected tokens, and final rendering composes the numbered body programmatically on our side. No weigh-in needed; design the editor for formatted-prose-with-protected-tokens as Surface 5 describes.
