# v8.4.2 — Functionality Design Pass: Client onboarding & account self-service (one mechanism, both humans, every state)

**Date**: 2026-07-29 · **Status**: DESIGN PASS — feeds the v8.4.2 fold. Written against the v8.4.1 set (the guide + the three lockstep addenda + `packet/` + `REVERSE_GAPS.md` as assembled at `dev @ 6bfaa4e`); nothing here is code — every change lands through §3's ripple map. Platform facts obey `../resources/RESEARCH_2026-07_CLIENT_ONBOARDING_AUTH.md` (verified 2026-07-29) and the live-doc checks recorded in §5.

**What this pass resolves.** Onboarding was one sentence in a locked decision — "temp password shown once in admin UI + a `must_change_password` gate + forced in-app change" — and that sentence hides an entire product. It makes the operator the bottleneck (nobody gets in until Sean reads a password aloud), it makes the operator's typo permanent (the login identity IS the address he typed, with no self-service path back), it has no recovery path that does not route through him while he is asleep, it has no way to know whether the client ever received anything, and it hands a non-technical business owner a 19-character credential as their first impression of the platform that is supposed to sell the freelancer. This pass designs onboarding and account self-service as ONE mechanism, end to end, for both humans, in every state: a setup LINK that the client redeems behind a light identity check, an account the client then owns (address of record, password, profile, EIN, and later a passkey), a self-service reset that works at 3am, a reminder cadence that triggers on facts we own, a bounce webhook that tells the operator immediately when an address is wrong, and a console that shows the operator exactly where every client stands.

**What it amends.**

- **Locked decision 3** (Supabase Auth / client onboarding) — the temp-password reveal is REPLACED by a setup link. The "zero auth emails" posture is *preserved in the sense that matters*: no Supabase-platform mailer is ever enabled, no Supabase email template is ever configured, and Supabase's global email-OTP expiry setting is never raised. Every auth-flow message ships through the project's own Resend transport (`api/_lib/email.ts`), so the standing BCC to `sean@august.style` and the `email_log` row apply to all of them.
- **Locked decision 6** (Stripe) — the one Stripe Customer per client is now created at the `agree` flip, not at client creation. No other part of decision 6 moves.
- **Notification design pass `N1`** ("Slice 1 sends exactly four template kinds… no fifth channel exists") — the count becomes **nine**, and the "no fifth channel" clause is restated as what it always meant: no in-app notification centre, no badge, no additional cadence beyond the session digest and the onboarding cadence. See **N16** and **R35**.
- **Notification design pass `§4`** ("Forgot-password / auth emails… The zero-auth-email design is locked (decision 3); the recovery path is `reset-client-password`, out-of-band by design") — that bullet is now false in every clause and is rewritten by **R35**.
- **`must_change_password`** — the claim, the `AuthedUser` field, and the `403 password_change_required` error code are all RENAMED (**N4**). This is the one change in this pass that touches shipped code (`api/_lib/supa.ts`, `assets/js/auth.js`, `index.html`).

**Lockstep version**: `v8.4.2`. The IMPLEMENT, all three addenda, and all five packet files bump together (**R1**); the packet's `CHANGES.md` carries the CD-facing account of it (**R32**).

**What stands unchanged (the foundation this builds on).** Every locked decision except 3 and 6's timing clause. The negotiation loop in full — flags, review, reasoning, the ninth transition, the agree predicate. The whole notification mechanism — the session digest, the beacon/cron transport, `DIGEST_EVENTS`, the flip pair, E9's no-action-no-email law. The transport rules — standing BCC, `ADMIN_NOTIFY_EMAIL`, `email_log` on every send, `requestBaseUrl(req)` as the link base, `sendEmail` never throwing. The error envelope `{ error: "<code>", ...detail }`, integer cents everywhere, explicit `.js` extensions on relative `api/**` imports, and the canonical-table rule that a new need lands in the table first. The `events` vocabulary counts **15 / 9 / 13** are untouched — see **N17**.

---

## §1 The design

### N1 — Onboarding delivers a setup LINK, never a credential; nothing the operator types is load-bearing

`create-client` mints a **setup token** (12 days, application-owned, stored hashed), mails the setup URL to the address the admin typed through the project's own Resend transport, and returns the same URL to the admin so he can paste it into an existing thread with the client. There is no temp password anywhere in the system: the GoTrue user is created with a **discarded random password** — 32 CSPRNG bytes, never revealed to anyone, never returned, never logged, unrecoverable by construction — so the account is protected by a secret nobody holds until the client chooses their own at setup. The `mintTempPassword` helper, the `temp_password` response key, and the one-time-reveal UI all cease to exist.

*Rationale.* The research memo's §1 is the whole argument: in an email-identity system the operator's typo does not merely bounce — it permanently keys the account to an address the human does not own, and no bounce arrives for a *valid but wrong* address. The correction path must therefore belong to the person. Once it does, the operator's typo stops being a defect class and becomes a delivery problem with a known human fallback. The discarded-random-password construction (rather than a password-less GoTrue user) is chosen deliberately: it removes an unverified platform behaviour from the critical path, it keeps `signInWithPassword` structurally impossible before setup, and it makes the self-service reset path work from the first second the account exists. *(Goals 3 — the client's first touch is a link, not a credential recital; 4 — the admin stops being the bottleneck; 1 — one boring mechanism.)*

### N2 — The token layer: hashed columns on `clients`, one live token per kind, single-use enforced by a conditional UPDATE, redeemed for a seconds-lived magic link

The pattern is the research memo's §2c, applied twice. Two token kinds — **setup (12 days)** and **password reset (7 days)** — each stored as a `sha256` hex digest in a column pair on `clients` (`setup_token_hash` / `setup_token_expires_at`, `reset_token_hash` / `reset_token_expires_at`). Redemption verifies the hash, then calls `auth.admin.generateLink({ type: 'magiclink', email })` and hands the browser the returned `action_link`, which lives seconds inside one request/redirect. **Supabase's global email-OTP expiry setting is never raised, ever** — it is a single setting governing magic links, recovery, signup confirmation and email change alike, so raising it to buy a 12-day setup link would put 12-day *password-reset* links into inboxes.

Four mechanics are pinned:

- **Storage is a fast deterministic hash, not bcrypt/argon.** The token is 256 bits of CSPRNG — there is no dictionary to attack — and the redemption path must *look the row up by hash*, which a salted adaptive hash structurally cannot do without scanning every client.
- **Single-use is a conditional UPDATE, not a read-then-write.** Redemption burns the token with `update clients set setup_token_hash = null, setup_attempts = null where id = $1 and setup_token_hash = $2` and treats a zero-row result as `410 auth_link_invalid`. A concurrent second redemption loses the CAS. **The burn happens BEFORE `generateLink`** — a `generateLink` failure after a successful burn strands the client in a state whose recovery already exists (one-click re-issue, or self-service reset), whereas a double-redemption is a security hole with no recovery.
- **One live token per kind per client, by construction.** Re-issue overwrites the pair and NULLs the cadence stamps; there is no history to keep, which is exactly why these are columns on `clients` rather than a table — a token table would model a one-to-many cardinality that cannot occur, and would put the console's onboarding-state read behind a join. Two partial unique indexes (`where … is not null`) serve the lookup and make "one token maps to at most one client" a database fact.
- **The token never lingers in the URL.** The `/setup` and `/reset` pages read `?t=` into memory on first paint and immediately `history.replaceState` it away, and both pages carry `<meta name="referrer" content="no-referrer">` — so no third-party resource (Google Places on the profile step, most concretely) ever receives the token in a `Referer` header.

*(Goals 5 — correctness where the account boundary is; 7 — two column pairs and one endpoint is the entire price.)*

### N3 — A surname challenge at redemption: the light second factor, its matching rule, and five attempts then burn

Redeeming a setup link requires the client's **last name** alongside the token. Matching is deliberately generous: both sides are normalised (NFKD, combining marks stripped, lowercased, everything outside `[a-z0-9 ]` removed, whitespace collapsed) and the submitted value passes if it equals the last token of the normalised `clients.name`, OR is a token-boundary suffix of the whole normalised name, OR equals the whole normalised name. That accepts `Reyes`, `reyes`, `Reyes Jr`, `van der Berg`, and `Dana Reyes` for a client stored as `Dana Reyes Jr.`, and accepts `Cher` for a client stored as `Cher`; it rejects a forename alone, which is the discrimination that matters.

**Five failed attempts burn the token** (hash nulled), fire the `client_setup_alert` email to the admin with `reason: "identity_check_burned"`, and every subsequent request returns `410 auth_link_invalid`. There is no time-window counter, no `429`, and no artificial delay: the counter is a `setup_attempts` column decremented against a constant, and a burn is recoverable by one admin click. An attacker who could burn a token already has the link — which arrived in the client's own inbox — so the denial surface is negligible and the failure mode is loud rather than silent.

*Rationale.* Research §5 settles the bar: there is no way to validate a human's real-world identity on this stack before they have an account, knowledge-based checks against data on the client's public website are not secrets, and the bad-actor payoff (negotiating someone else's contract, paying someone else's invoice) is self-defeating. A one-time link plus a memorable second factor is proportionate; anything heavier would be theatre, and anything lighter would make a forwarded email an account. *(Goals 3 — one memorable field, not an interrogation; 5.)*

### N4 — `must_change_password` is RENAMED, not redefined: the claim becomes `setup_required` and the error code becomes `403 setup_required`

The shipped claim `app_metadata.must_change_password`, the `AuthedUser.mustChangePassword` field, and the canonical `403 password_change_required` all rename to `setup_required` / `setupRequired` / `403 setup_required`. The gate's *meaning* changes from "this password must be changed" to "this account's setup is not complete," and the name follows the meaning.

*Rationale — and this is the decision a reviewer will push back on.* Keeping the old name with a new meaning is cheaper by exactly one commit and leaves a **known-wrong fact permanently beside the right one**: a builder reading `must_change_password` implements a password-change screen, and a UI binding copy to `password_change_required` writes "you must change your password" to a client who has never had one. The rename's cost is bounded and knowable because **the claim has zero production data behind it** — Slice 0 shipped only the *read* (`requireUser`); `create-client` is unbuilt, no client account has ever existed, and Sean's admin user has never carried the claim (an absent claim fails the `=== true` test). So this is a documents-and-code rename with no migration and no live account to reconcile. The full consequence is carried in **R8** (`supa.ts`), **R14** (`auth.ts`), **R18** (every gate table), **R21** (`assets/js/auth.js` + `index.html`), **R22** (`api-client.js`'s redirect target), **R25** (the gate's step 3), and **R28/R29/R34** (the packet and the architecture doc).

The gate's exempt set also changes: **`me` and `complete-setup`** are the only JWT-gated actions that pass while `setup_required` is true. `change-password` — the old second exemption — no longer exists (**N9**). *(Goals 1, 5; AGENTS.md § "no mixed truth".)*

### N5 — One account-setup screen, one submit: the client chooses their email of record, their password, and their profile in a single atomic act

Past redemption the client lands on the account-setup screen with a live Supabase session and the setup gate still armed. The screen is **one page with three groups and one submit**, not a three-step wizard: a non-technical business owner given three round-trips has three chances to abandon, and the form is short.

- **Your sign-in email** — pre-filled with `clients.email`, with the explicit statement that *this address receives every message about their contracts, invoices and payments from now on*. A **retype-to-confirm field appears only when the value differs from the pre-filled one** — the typo guard belongs exactly where a typo re-keys the account, and nowhere else.
- **Your password** — minimum 12 characters (the one shipped number, unchanged), with a show-password toggle rather than a retype field.
- **Your details** — pre-filled from `clients`: name (required), business, title, phone, the address group behind the Places autocomplete lookup, and **EIN** (optional).

There is **no email-confirmation round-trip on the new address**, and that is a decision, not an omission: the client is already authenticated by a link that reached the old address, and demanding a confirmation click at the *new* address before setup can complete would strand them on exactly the typo the whole design exists to remove. The proof that the chosen address works is the **`setup_complete` email sent to it** the moment setup lands — if it is wrong, the Resend bounce webhook (**N12**) flags the admin within seconds, which is strictly better than a confirmation click because it works even for a client who never opens mail.

The submit is **idempotent by construction**, which is why it needs no compensation story: one `clients` UPDATE carrying email + profile + `setup_completed_at` (the unique index on `clients.email` is what can fail, and it fails first, before anything external moves), then one `auth.admin.updateUserById` carrying the new email + the new password + `app_metadata: { role: 'client', setup_required: false }` (role restated, merge-vs-replace-proof), then the send. A failure between the two leaves a client who can simply submit again with the same values. A GoTrue failure after the `clients` write reverts the `clients` email and returns `500 internal`.

*(Goals 3 — the client's first real interaction is filling in their own details, not decoding a credential; 4 — the profile the client types is what seeds the contract.)*

### N6 — EIN lives in BOTH homes: a `clients.ein` column AND a 29th catalog field `client_ein`; the catalog goes 28 → 29 and the seed 23 → 24

**`clients.ein`** is the reusable profile value the client sets at setup. **`client_ein`** joins the contract-field catalog at **order 105** (between `client_address_country` 100 and `contractor_legal_name` 110), `type: 'text'`, `class: 'identity'`, `edit: 'either-party'`, `req: false`.

*Justification against the existing 28.* The catalog's `identity` class is defined as "a `contract_fields` row *seeded from the `clients` row* at job creation, a per-job legal snapshot," and every other counterparty identity attribute — name, business, title, phone, all five address parts — is exactly that. EIN is the same kind of thing and more legally load-bearing than most of them: it is a counterparty identifier that can change mid-engagement (a sole proprietor incorporates), that a signed contract must reflect *as it stood at signing*, and that the client is the sole authority on. Making it the one identity attribute that lives only on `clients` and never snapshots would break the per-job-snapshot invariant precisely where it matters most. `req: false` because sole proprietors legitimately have none, and a required EIN would block `activate-signing` for them.

Mechanical consequences: `CONTRACT_FIELD_CATALOG.length` 28 → **29**; `seedRows` 23 → **24**; the projection set is **unchanged at 5**; `ALLOWED_BODY_TOKENS` gains `client_ein` for free (it is derived from the catalog array), so `{{client_ein}}` becomes a legal — and currently unused — section-body token with **zero generator impact** (`REQUIRED_TOKENS` is derived from the library bodies, none of which reference it). Whether the Slice-2 contract frame *prints* `{{client_ein}}` in the identity block is a named Slice-2 template input, not a Slice-1 decision. *(Goals 2, 5, 6.)*

### N7 — What changing `clients.email` does downstream: the projection follows instantly, the per-job snapshots never re-seed, and the inbound match moves with it

Four consumers, four answers, stated so no reviewer has to infer any of them:

- **GoTrue identity** — updated in the same handler via `auth.admin.updateUserById(authUserId, { email, email_confirm: true })`. The user id does not change, so the live session survives and no claim we read is affected; the `refreshSession()` the setup flow already requires (for the `setup_required` clear) covers the token refresh regardless.
- **`clients.email`** — updated first, because it carries the unique index and is therefore the write that can fail on a collision (`409 email_in_use`, the existing code, reused).
- **Inbound-mail association** (`api/email.ts`'s escaped case-insensitive `ilike` on `clients.email`) — follows automatically, because it reads the live column. Replies from the NEW address associate; replies from the OLD address stop associating and log with `client_id: null`. That is correct and intended.
- **The `client_email` contract PROJECTION** — follows instantly on every existing and future job, because it is a `projection`-class key with **no row seeded**, rendered from `clients.email` at read time. **No re-seed is needed, none is possible, and none is wanted** — the catalog's own words are "it's never separately editable, so it can't drift."
- **Existing per-job identity `contract_fields` snapshots** (`client_name`, `client_business`, `client_title`, `client_phone`, the five address keys, and now `client_ein`) — **they do NOT re-seed, ever.** A snapshot that silently rewrote itself would change the text of a contract under negotiation, and at `agreed` would change a contract both parties had assented to, without either party's assent and without a review flag — a direct violation of goal 2 and of the edit-lock. The designed correction path for a live contract's identity is `update-fields` on the negotiation surface, where it flags the other party like any other change.

One console consequence follows and is designed rather than discovered: because seeding happens at job creation, **`jobs create` on a client whose `setup_completed_at IS NULL` seeds from the admin's typed values**, so the console shows an inline notice on the create-job step — "this client hasn't completed setup, so the contract will seed from the details you typed" — and the normal, better sequence (create-client → client completes setup → create job) needs no enforcement, only visibility. *(Goals 2, 5.)*

### N8 — Self-service password reset ships: unauthenticated, enumeration-silent, throttled without a counter, seven days, no knowledge check

A **"Forgot your password?"** link on the login page opens a one-field screen. `request-password-reset` req `{ email }` is the design's **only unauthenticated write path**, and it is scoped to the minimum that can be scoped: it matches a `clients` row by lowercased email and writes exactly two columns on it.

- **Account-enumeration posture: it always returns `200 { ok: true }`** — for a matching address, a non-matching address, a throttled re-request, and a failed send alike. The screen says "If that address belongs to an account, we've sent a reset link." There is no 404 and no timing branch worth the name. (The deliberate asymmetry with `create-client`'s `409 email_in_use` is fine: that action is admin-gated, so enumeration through it is moot.)
- **Throttled with zero extra state.** A re-request while a live reset token exists that was issued less than **15 minutes** ago returns the same success envelope and sends nothing. "Issued at" is derived exactly, not stored: `reset_token_expires_at − RESET_TOKEN_TTL_DAYS`. This bounds a mailbomb against a known client to four messages an hour and bounds the total abuse surface to the size of the client book, which protects Resend's 100/day free ceiling (goal 7).
- **Client rows only.** The admin has no `clients` row, so the unauthenticated path cannot touch his account at all; **Sean's own recovery is the Supabase dashboard he owns.** That is a deliberate reduction of the unauthenticated attack surface, not an oversight.
- **No knowledge-based identity check** (locked). The token went to the address of record — the client's own — so a second factor would be asking someone to prove they are themselves to their own inbox.

Redemption at `/reset?t=…` takes a new password, CAS-burns the token, writes the password, and **then** calls `generateLink` — that order matters, because if an admin-API password update revokes existing sessions (an open probe), a link minted *after* the write survives. The client lands signed in rather than being sent back to type the password they just chose. A client who abandoned setup mid-flow and used this path lands signed in with the setup gate still armed and goes straight to the setup screen — which is precisely the designed recovery for that state. *(Goals 3, 4 — Sean is asleep and the client is unblocked; 7.)*

### N9 — The client owns the account AFTER setup too: `update-account` replaces `change-password` for both roles

`change-password` is **deleted**. `update-account` (JWT-gated, **not** setup-gate-exempt, either role) takes `{ email?, new_password?, name?, business?, title?, phone?, address?, ein? }` with at least one key present, and runs the same validation and the same email-change ordering the setup submit runs — one shared internal helper, one home. An **admin** caller may pass only `new_password` (he has no `clients` row, so the profile keys have nowhere to land and are rejected `400 invalid_input`); his login email stays a dashboard concern.

*Why this is required by the design rather than nice to have.* If the address of record can only be set during a one-time setup window, then it becomes immutable forever: `resend-setup-link`'s address change is gated to pre-setup (**N10**), `send-password-reset` deliberately cannot retarget an address, and `update-client` is a named Slice-2 deferral. "The client owns their account" is an empty claim if ownership expires at the end of the first session. *Why not one action instead of two.* `complete-setup` is legal only while the gate is armed and **requires** the full set (it must produce a complete account); `update-account` is legal only after and takes partial updates. Collapsing them yields one action whose required-field set depends on a flag — exactly the mode-dependent contract that produces bugs.

This is also where **the Account view** comes from — the client-facing surface that hosts email-of-record, password, profile, and (Slice 4) the passkey offer. *(Goals 3, 4.)*

### N10 — The invite carries a setup link when and only when setup is incomplete

`open-to-client` reads `setup_completed_at`. When it is non-null the invite is unchanged: a plain link to the login page. When it is **null**, the handler mints a fresh setup token (resetting the cadence stamps) and the invite's button becomes "Set up your account and review the contract," pointing at the setup URL. One template, one send, one email, correct in both states; the response gains `setup_issued: boolean`.

*Rationale.* A client who has not set up **cannot sign in** — the account's password is the discarded random secret — so an invite pointing at the login page would be a dead end at the exact moment the platform is asking them to do something. Minting a fresh token here is not a side effect to apologise for: a job invitation is a fresh ask, so restarting the reminder clock is the correct behaviour, and the newly-issued link invalidating an older unused one is the standing single-live-token rule doing its job. The invite's "no password is ever included in email" line stays true and now stays trivially true. *(Goals 3, 4.)*

### N11 — The 8/12-day cadence rides the existing daily cron, triggers on `setup_completed_at IS NULL`, and never doubles a send

The cadence lives in `api/_lib/onboarding.ts`'s `runOnboardingSweep(baseUrl)`, called from `api/health.ts` beside `runDigestSweep` under the same `CRON_SECRET` gate. Its query:

```
select … from clients
 where setup_completed_at is null
   and setup_token_hash is not null
   and (setup_reminder_sent_at is null or setup_expiry_notified_at is null)
```

Two branches per row, against `setup_token_expires_at`:

- **`now() >= expires_at − SETUP_REMINDER_BEFORE_EXPIRY_DAYS (4)` and not yet expired and `setup_reminder_sent_at IS NULL`** → send `client_setup_reminder` to the client (a firmer, shorter re-send that names the deadline), then stamp `setup_reminder_sent_at`. With the 12-day TTL this is day 8 exactly, as locked; expressing it as "four days before the deadline" keeps it sensible if the TTL is ever tuned and removes a second copy of the number 12.
- **`now() >= expires_at` and `setup_expiry_notified_at IS NULL`** → send `client_setup_alert` to `ADMIN_NOTIFY_EMAIL` with `reason: "expired"`, then stamp `setup_expiry_notified_at`. **The token is not nulled at expiry** — it stays as a tombstone so redemption can distinguish `410 auth_link_expired` (better copy: "ask for a new link") from `410 auth_link_invalid`, which means expiry is computed in exactly one place.

**Triggering is on facts we own, never on email opens.** Research §6 is explicit and the failure is bidirectional: Apple Mail Privacy Protection pre-fetches images and reports opens the human never made, and any client with images off reads the message and reports nothing — so "not opened after N days" cannot distinguish *never saw it* from *reads mail with images off*, and an escalation built on that distinction is confidently wrong. `setup_completed_at IS NULL` is a fact in our own database.

**Three no-double-send guarantees, each named:** (1) every step has its own stamp column, checked in the `WHERE` and written after the send — send-then-stamp, at-least-once, the same posture as the digest, because a duplicate reminder is benign and a lost one is not; (2) **re-issue NULLs both stamps** along with the new token, so a fresh cadence can never inherit a spent stamp and an old cadence can never fire against a new token; (3) `setup_completed_at IS NOT NULL` removes the row from the query entirely, so a client who finishes on day 9 never receives the day-12 notice.

**Dev-phase testability, pinned exactly as E9 pins the digest's:** Vercel crons are production-only and production is the frozen keep-alive deploy, so through Slices 1–3 the onboarding sweep runs nowhere automatically, **by design**; the endpoint is **directly testable during dev** by driving `/api/health` by hand against the preview with the `CRON_SECRET` bearer, and the day-8/day-12 thresholds are exercised by back-dating `setup_token_expires_at` with a service-key `PATCH` — the same fixture pattern the digest's W5 uses. At go-live the sweep **rides the EXISTING daily keep-alive cron**: no new infrastructure, no new cron entry, no `main` push during dev. `/api/health`'s response gains an `onboarding: { reminded, expired_notified, errors }` block beside `digests`. *(Goals 4, 7; E9's cron-reality pin.)*

### N12 — The Resend webhook: ONE event, its own raw-body function file, `svix-id` idempotency enforced by a unique index

**Which events: `email.bounced`, and only that.** It is the only HIGH-trust signal that changes what the operator should *do*: `email.sent` is already in our own `email_log`, `email.delivered` is confirmation without a decision attached, and `email.opened` is decoration that must never be a trigger. `email.complained` is the obvious future addition and is named in §4, not built.

**Where it lives: `api/webhook.ts`, NEW, one action `resend`** (`POST /api/webhook?_action=resend`), authored in Slice 1 and joined by Slice 3's `stripe` action in the same file. The Vercel function count after Slice 1 becomes **6 of 12** (`auth`, `jobs`, `email`, `health`, `google`, `webhook`).

**The file uses Vercel's Web-standard `fetch` export** — `export default { async fetch(request: Request) { const raw = await request.text(); … } }` — rather than the project's `(req, res)` convention. This is a deliberate, documented, per-file deviation with one justification: signature verification requires a **byte-exact raw body**, Vercel's Node helpers populate `request.body` through a getter with no per-file opt-out, and the only documented opt-out (`NODEJS_HELPERS=0`) is a **project-wide environment variable** that would strip `req.body`/`req.query` from all five other handlers. The Web-standard signature gives the raw body and `request.headers.get(…)` with no configuration, no dependency, and no blast radius. Slice 3's Stripe webhook inherits the same shape for the same reason, which is recorded here so Slice 3 does not rediscover it. The canonical error envelope is unchanged; only its emitter is (`Response.json({ error }, { status })`).

**Signature verification is manual HMAC**, honouring the zero-new-dependencies rule, per Svix's documented scheme: signed content = `` `${svix-id}.${svix-timestamp}.${rawBody}` ``; the secret has its `whsec_` prefix stripped and is base64-decoded to bytes; HMAC-SHA256 over the signed content, base64-encoded; the `svix-signature` header is space-delimited `v1,<sig>` entries, each compared with `crypto.timingSafeEqual` after stripping the `v1,` prefix; a `svix-timestamp` more than **five minutes** from now is rejected. Failure → `401 unauthorized` (the canonical code, matching every other machine-called gate). A new env var `RESEND_WEBHOOK_SECRET` is required in all three Vercel scopes.

**Idempotency is a database constraint, not a check-then-act.** `email_log` gains a `svix_id text` column and a partial unique index; the handler INSERTs its `email_log` row (`direction: 'in'`, `status: 'bounced'`, `payload` = the verified body, `svix_id` = the header) and treats a `23505` on that index as "already processed" → `200 { ok: true, duplicate: true }`. Redelivery is normal rather than exceptional (research §6), and an idempotency key that no constraint enforces is a race wearing a guarantee's clothes.

**What the admin sees.** The handler joins the payload's `data.email_id` to `email_log.message_id` (the id Resend's send API returned, which we already store) to recover `client_id`, then stamps `clients.email_bounce_at = now()`. The console renders a loud **Bounced** state with the address and the bounce reason — read from the `email_log` row the handler just wrote, which is why the reason needs no column of its own. Pre-setup, the offered action is "re-issue the setup link to a corrected address" (**N13**'s pre-setup boundary). Post-setup the honest answer is out-of-band (§4). *(Goals 4 — the operator learns immediately rather than at the next silence; 7 — one event, one column, one index.)*

### N13 — `resend-setup-link` and `send-password-reset`: the two admin recovery actions, and the boundary between them

- **`resend-setup-link`** (admin) — req `{ client_id, email?, send? }` → `{ setup: { url, expires_at, email } }`. Mints a fresh token (invalidating any prior), NULLs both cadence stamps, and reveals the URL exactly once. `email` present ALSO corrects `clients.email` and the GoTrue identity — the wrong-address fix, admin-side. `send` defaults `true`; `false` mints and reveals without sending, for the admin who would rather paste the link into his own thread. **Legal ONLY while `setup_completed_at IS NULL`**, else `409 setup_already_completed` — after setup the client owns the address, and an admin action that could re-key a live account by handing out a fresh entry link is precisely the thing not to build.
- **`send-password-reset`** (admin, renamed from `reset-client-password`) — req `{ client_id }` → `{ ok: true, expires_at, email }`. Sends the same `password_reset` link the self-service path sends, to the address of record, revealing nothing. It cannot retarget an address. It exists because "my client can't find the email" is a real operator moment and the operator is the strongest authenticator available (research §5).

The old name has to go: the action no longer resets a password, so keeping `reset-client-password` would mean shipping a name that lies about what the endpoint does. *(Goals 4, 5.)*

### N14 — Console states are COMPUTED, never stored: `onboarding_state` and `email_delivery` are orthogonal, and `has_signed_in` comes from GoTrue

`list-clients` rows and `get-client`'s client block gain a derived onboarding view — the same "computed, never stored" discipline the viewer-relative field state and the `agreement` block already follow.

- **`onboarding_state`**, evaluated top-down: `completed` (`setup_completed_at` set) → `expired` (`setup_token_expires_at <= now()`) → `reminded` (`setup_reminder_sent_at` set) → `invited` (a live token) → `not_started` (no token ever issued).
- **`email_delivery`** ∈ `{ ok, bounced }` from `email_bounce_at`, kept **separate** on purpose: onboarding progress and deliverability are different questions, and folding them into one enum would make a completed-then-bounced client look fine.
- **`last_sign_in_at`** — the "has this person ever signed in?" signal, from GoTrue (`auth.admin.listUsers` for the roster, `getUserById` for the detail). `null` renders as "Has never signed in," which is a real and useful state for a client who completed setup and never returned.
- **`setup_expires_at`** on the roster row, so the console can say "expires in 3 days" without a second read.

`get-client` additionally returns an `onboarding` block carrying the stamps and, when `email_delivery` is `bounced`, `{ at, reason }` read from the newest bounced `email_log` row. The roster's one extra `listUsers` call per dashboard load is accepted at solo-operator scale and stated rather than hidden.

Per-state affordances (the design constraint CD builds against): `not_started` → **Send setup link** · `invited` → "Sent · expires <date>" + **Re-send email** / **Re-issue & copy link**, both of which must say plainly that they replace the previous link · `reminded` → the same, plus "Reminder sent <date>" · `expired` → "Expired <date>" + **Re-issue** · `completed` → "Set up <date>" + the sign-in line · and `bounced` overlaying any of them with the address, the reason, and the corrected-address re-issue. *(Goals 4 — the console answers "where is this client stuck?" without a query; 3.)*

### N15 — Stripe Customer creation moves to the `agree` flip as an idempotent `ensureStripeCustomer`, and `stripe_customer_id: null` is normal until then

`create-client` performs **no Stripe call at all**, which deletes the entire step-3 compensation branch — the most complex failure path in Phase 1.1 — along with its Stripe-delete best-effort, its residue accounting, and half its error prose. The cross-system sequence collapses from three steps to two (auth user → `clients` row), and its only compensation is the existing "a step-2 failure deletes the auth user."

`ensureStripeCustomer(supa, client)` runs inside `agree`, after the CAS flip and the post-flip stale re-check and **before** the two flip emails. It returns immediately if `stripe_customer_id` is set; otherwise it creates the Customer with `idempotencyKey: 'ensure-stripe-customer:' + client.id` and writes back with a CAS (`.is('stripe_customer_id', null)`). Because the key is scoped to the stable client id and the payload derives only from client-row fields, two concurrent flips on two jobs of the same client receive **the same Stripe customer**, so the CAS loser strands nothing; a `409 idempotency_error` (possible if the client edited their profile between attempts) is caught and resolved by re-reading the row.

**A Stripe failure must never fail the flip.** The flip is a bilateral change to a legal instrument and the DB is the source of truth while Stripe is a ledger (goal 5), so `ensureStripeCustomer` is wrapped: on failure it logs, leaves the column null, and `agree` returns its normal `agreed` envelope. The **Slice-3 checkout-session backstop** calls the same function, and only a failure *there* — where money actually moves — is blocking.

**What `stripe_customer_id: null` means at each stage**, stated because the old meaning inverts: after `create-client` it is **normal and expected**, not a half-created row; through `draft` and `negotiating` it is normal; at the flip to `agreed` it should become non-null and a null there means `ensureStripeCustomer` failed, which the console surfaces on the client detail (the full row is already returned — zero new anything) and the Slice-3 backstop repairs; at `signing`/`signed` it is still harmless because no money has moved. **The residual-orphan probe inverts accordingly**: its "HALF-CREATED clients row (no Stripe ledger entry)" check must be REMOVED — it would now flag every pre-agreement client — while its "orphan Stripe customer with no clients row pointing at it" check stands and becomes the whole probe. The plan creates **zero Stripe Products and zero Prices** (ad-hoc `line_items[].price_data`), so the Customer is the only Stripe object at stake in this relocation. *(Goals 5, 7; locked decision 6's timing clause.)*

### N16 — The complete Slice-1 notification surface is NINE template kinds; this amends notification `N1`

| # | `template_key` | To | Fired by | New? |
|---|---|---|---|---|
| 1 | `invite` | client | `open-to-client` | amended (**N10**) |
| 2 | `change_review` | either | the digest sweep | unchanged |
| 3 | `contract_agreed` | admin | the `agree` flip | unchanged |
| 4 | `contract_agreed_client` | client | the `agree` flip | unchanged |
| 5 | `client_setup` | client | `create-client` · `resend-setup-link` | **NEW** |
| 6 | `client_setup_reminder` | client | the onboarding sweep, 4 days pre-expiry | **NEW** |
| 7 | `setup_complete` | client | `complete-setup` | **NEW** |
| 8 | `password_reset` | client | `request-password-reset` · `send-password-reset` | **NEW** |
| 9 | `client_setup_alert` | admin | expiry · bounce · surname burn | **NEW** |

Notification `N1`'s "no fifth channel" clause is preserved as what it always meant and is restated in **R35**: no in-app notification centre, no unread badge, no toast stack, and no recurring cadence beyond the per-session digest and the onboarding cadence — the brief's KILL list is untouched. Each new key earns its row in one sentence: **`client_setup`** is the entire onboarding mechanism; **`client_setup_reminder`** is a separately-keyed message because the console's "reminded" state and the sweep's no-double-send assertion both need to see it distinctly in `email_log`; **`setup_complete`** is the only proof that the address the client CHOSE actually receives mail, and it doubles as the welcome that states what that address will now carry; **`password_reset`** is the self-service recovery; **`client_setup_alert`** carries the three admin-actionable facts (expired, bounced, identity-check burned) that the standing BCC cannot deliver, because they are non-events.

The standing transport rules apply to every one of them without exception: the BCC to `sean@august.style`, the `email_log` row on success and failure, `ADMIN_NOTIFY_EMAIL` as the To for admin-facing sends with the duplicate BCC suppressed, and **no credential in any email** — trivially satisfied, because no credential exists.

### N17 — No new event types: `EVENT_TYPES` stays at 15, `CONTENT_CHANGE` at 9, `DIGEST_EVENTS` at 13, and onboarding's honest home is columns plus `email_log`

`events.job_id` is nullable, so client-account events *could* live there. They must not.

Every consumer of `events` is job-scoped by construction: the agree predicate filters `.eq('job_id', …)`, the change feed is capped at 50 rows *per job*, and the digest sweep queries per job and per actor. Client-account events would therefore either pollute a job's feed with account noise or accumulate as `job_id: null` rows that nothing ever reads — a write-only table masquerading as history. Meanwhile the three counts are hard-asserted in the §1.0.9 `node` guard (`EVENT_TYPES.length !== 15 || CONTENT_CHANGE.length !== 9 || DIGEST_EVENTS.length !== 13`) and restated in prose in two more places, so adding a type is a four-site change for a feed nobody reads.

**The honest home is what already exists**: every onboarding *state* is a timestamp column on `clients`, and every onboarding *communication* is an `email_log` row with a `template_key`. The console composes both, the sweep queries both, and the operator's whole picture comes from a client-scoped read of client-scoped data. `15 / 9 / 13` stand unchanged, and the notification pass's guards are untouched by this fold. *(Goals 1, 5.)*

### N18 — Onboarding becomes a NUMBERED surface: Surface 9, five screens, one family

The design addendum records that there is deliberately no numbered login surface, and the packet lists the change-password screen as "a *state* of Surface 7." That framing was right when onboarding was a modal that revealed a password. It is wrong now.

**Surface 9 — Client onboarding & account (CLIENT-FACING)** covers five screens with a shared component vocabulary: (1) the setup-link landing + surname challenge at `/setup`, (2) the account-setup screen, (3) the account self-service view, (4) the forgot-password request screen, (5) the password-reset screen at `/reset`. The **login page** stays where it is — an existing shell inheriting the same token system — and gains the "Forgot your password?" affordance.

*Rationale.* This flow is now five screens with eleven distinct failure states, and it is the client's **first** touch with the platform — goal 3 says that touch sells the freelancer. An unnumbered "it's just a state of Surface 7" is exactly how a surface falls into the seam and gets built without care, which is the specific failure GOALS.md's whole-product section exists to prevent. Surfaces 1, 2, 7 and 8 all change in consequence, and the packet's build list goes 8 → 9. *(Goals 3, 4.)*

---

## §2 The flows

Every state and transition, both humans, including failure paths and copy intent. Copy shown is **intent**, not final wording — CD owns the voice; the meaning each line must carry is what is pinned.

### 2.1 The happy path, end to end

| # | Actor | Act | System effect |
|---|---|---|---|
| 1 | admin | `create-client` with name + email (+ optional profile) | auth user (discarded random password) · `clients` row · setup token (12d) · `client_setup` mailed · URL revealed once |
| 2 | client | opens the email, clicks **Set up your account** | lands `/setup?t=…`; token read to memory, stripped from the URL |
| 3 | client | types last name, submits | `redeem-setup` → CAS-burn → `generateLink` → browser navigates the `action_link` → live session, gate armed |
| 4 | client | fills email / password / profile / EIN, submits | `complete-setup` → one `clients` UPDATE → one GoTrue update → gate cleared → `setup_complete` mailed |
| 5 | client | `refreshSession()` | new claims; the portal opens |
| 6 | admin | sees `completed` + "Last signed in <date>" | console reads the computed onboarding block |
| 7 | admin | `jobs create` + `open-to-client` | identity fields seed from the client's own profile; invite is a plain login link (**N10**) |
| 8 | both | negotiate → both done → the flip | `ensureStripeCustomer` runs here; the flip pair mails; both digest stamps advance |

### 2.2 `create-client` — exactly what changes

**Request** — unchanged shape plus one optional key: `{ name, email, business?, title?, phone?, address?{line1,city,state,postal_code,country}, ein? }`. `name` and a syntactically valid `email` remain required; `email` is lowercased once, here, as today. `ein` is accepted because the admin may already know it and rejecting a fact he holds serves nobody; it is a starting value like every other, and the client owns the final one.

**Response**:

```json
{
  "client": { "id": "cus_…", "name": "…", "email": "…", "ein": null, "stripe_customer_id": null, "…": "…" },
  "setup": {
    "url": "https://dev.contract.august.style/setup?t=<43-char token>",
    "expires_at": "2026-08-10T14:22:05Z",
    "email": { "to": "dana@reyes.studio", "template_key": "client_setup", "message_id": "…" }
  }
}
```

**What it no longer does**: no temp password is minted, returned, stored, or spoken; no Stripe call is made and `stripe_customer_id` comes back `null` (**N15**); `must_change_password` does not appear anywhere (**N4**). **What the admin sees**: a confirmation panel carrying the setup URL with a copy affordance, the sentence "we emailed this to <address> — you can also paste it into your own thread with them," the expiry date, and the same one-time weight the temp-password reveal used to carry, for a different reason: *the URL cannot be shown again, because we store only its hash; re-issuing is one click and replaces this link.*

**Failure paths**: duplicate email (GoTrue or the `clients` unique index) → `409 email_in_use`, with the auth user compensated away so a retry is clean; a `clients` insert failure → the auth user is deleted and `500 internal` is returned; a **send** failure does not fail the action — the response carries `email.message_id: null`, `email_log` records the failure, and the admin still holds the URL.

### 2.3 Redemption — the four failure modes and the two exchanges

`POST /api/auth?_action=redeem-setup` (**unauthenticated**) req `{ token, surname }`:

| condition | response |
|---|---|
| missing/malformed `token` or `surname` | `400 invalid_input` `{message}` |
| hash matches no row · already redeemed · superseded by a re-issue | `410 auth_link_invalid` |
| hash matches but `setup_token_expires_at <= now()` | `410 auth_link_expired` |
| surname mismatch, attempts remain | `403 identity_check_failed` `{ attempts_remaining }` |
| surname mismatch, 5th failure | `403 identity_check_failed` `{ attempts_remaining: 0 }`; token burned; admin alerted |
| ok | `200 { action_link, token_hash }` |

`token_hash` is `generateLink`'s `properties.hashed_token`, returned alongside `action_link` as the **explicitly non-browser exchange**: the browser navigates `action_link`; a server-side or curl caller exchanges the hash via `POST /auth/v1/verify { type: 'magiclink', token_hash }` for a JSON token pair. That second path is what makes the curl gate scriptable, and it is the same fallback research probe 2 already names if handing a browser a server-obtained `action_link` proves not to establish the session cleanly.

**Copy intent per failure**: `auth_link_invalid` → "This setup link has already been used, or a newer one replaced it. Ask Sean for a fresh link — it takes him one click." `auth_link_expired` → "This setup link expired. Sean has been told; ask him for a fresh one." `identity_check_failed` with attempts left → "That doesn't match the name we have. Try the last name exactly as your business contact would have it — <n> tries left." At zero → "For your security this link is now closed. Ask Sean for a new one." Never name the expected value, never hint at its length or shape.

### 2.4 The account-setup screen — states and copy intent

**States it must render**: loading/redeeming · the surname challenge (empty · error-with-attempts · burned) · the three-group form (pre-filled · dirty · submitting) · the retype-confirm field appearing when the email is edited · per-field validation errors · `409 email_in_use` bound to the email field ("That address already belongs to another account here") · a submit failure that is safely retryable ("Nothing was lost — press Save again") · success → session refresh → portal.

**Copy intent**, group by group. *Email* — "This is where everything about your contracts, invoices and payments will go from now on. If it's wrong, change it here." *Password* — "You'll use this with the address above to sign in. At least 12 characters." *Details* — "These print on your contract, so use the legal versions." *EIN* — "Your business's EIN, if you have one. Leave it blank if you're a sole proprietor." The submit reads **"Save and open my contract"**, not "Submit" — the button names the destination, because the client's question at that moment is what happens next.

**What the submit does, in order**: validate everything (nothing external moves before the last check passes) → one `clients` UPDATE carrying email + profile + `ein` + `setup_completed_at` + `setup_token_hash = null` + `setup_attempts = null` → one `auth.admin.updateUserById` carrying the new email (when changed) + `email_confirm: true` + the password + `app_metadata: { role: 'client', setup_required: false }` → send `setup_complete`. Response `{ ok: true, setup_required: false, client: {…} }`, and the client MUST `refreshSession()` — the same seam rule the old change-password path carried, for the same reason: the gate lives in the JWT claims.

### 2.5 Forgot password — both entry points

**Client-initiated**: login page → "Forgot your password?" → one email field → `request-password-reset` → **always** `200 { ok: true }` → "If that address belongs to an account, we've sent a reset link. Check your inbox — the link works for a week." → `password_reset` mailed (unless throttled) → `/reset?t=…` → new password → `redeem-password-reset` → CAS-burn → password write → `generateLink` → signed in.

**Admin-initiated**: client detail → "Send password reset" → `send-password-reset` → the same email to the address of record → `{ ok: true, expires_at, email }` and a console confirmation naming the address and the expiry. Nothing is revealed.

**Reset-screen failures**: `410 auth_link_invalid` → "This reset link has already been used, or a newer one replaced it." · `410 auth_link_expired` → "This reset link expired. Request a new one." · `400 invalid_input` on a short password, bound to the field.

**Session handling**: the password write precedes `generateLink`, so the returned link is minted after any session revocation the admin API may perform; the client lands signed in on the device they requested from, and any other live session's fate is the open probe in §5, not a behaviour this design depends on.

### 2.6 The cadence, as the two humans experience it

**Day 0** — client receives `client_setup`. Warm, short, one button. Names the business Sean is working with, states that the link works until <date>, foreshadows the check ("we'll ask for your last name so we know it's you"), and — the terminology pin — calls it **"your setup link,"** never a passkey, never a code, never a password.

**Day 8** — if `setup_completed_at` is still null, `client_setup_reminder` arrives: firmer, shorter, deadline-forward. Intent: "Your contract with Sean is waiting on one small step. This link closes on <date>." One button. No guilt, no "we noticed you haven't opened this" — we do not know that and must not pretend to.

**Day 12** — the token is dead by its own `expires_at` and `client_setup_alert` reaches Sean: "<Client> never finished setting up — the link has expired. Re-issue in one click." The client receives nothing on day 12; a message telling someone a link they never used has expired is noise, and the operator is the right recipient of a stalled onboarding.

**Any day, seconds after a send** — a permanent bounce fires `client_setup_alert` with `reason: "bounced"`, carrying the address and the bounce reason, and the console lights up. This is the path that catches the operator's typo before twelve days of silence do.

### 2.7 Passkey enrollment — where it sits

**Designed here, placed on the Account view (Surface 9, mode 3), shipped in Slice 4.**

Post-login only, because Supabase's API requires an existing confirmed non-anonymous user — a passkey can never bootstrap. The offer is an explicit affordance ("Sign in faster next time — use Face ID or Touch ID"), never a modal, never blocking, always dismissible, always re-openable from the same Account view; conditional-UI autofill is not yet shipped on this stack, so the launch experience is a button, which is arguably clearer for a non-technical audience anyway.

**Why Slice 4 and not Slice 1.** The RP ID is cryptographically bound into every credential and changing it strands all of them. `contract.august.style` is a valid RP ID from *both* the production host and the `dev.contract.august.style` preview (a subdomain), so enrolling against the dev preview with the RP ID pinned to `contract.august.style` would be safe — **if** the RP ID is settable rather than derived from the browser origin, which is an unverified assumption on an API the vendor labels experimental and reserves the right to change without notice. Slice 1 is gated on the negotiation loop; hanging an irreversible cryptographic pin off an unverified experimental surface, inside the slice whose gate is about something else, is the wrong trade. **Slice 1 builds nothing for passkeys and leaves no dead code** — the Account view exists because post-setup email/password self-service requires it (**N9**), and Slice 4 adds one row to it, with the RP-ID probe and the supabase-js version pin as its named preconditions. Nothing chosen now forecloses it; adding methods later is not a migration.

### 2.8 The eleven states the admin console must render

`not_started` · `invited` · `reminded` · `expired` · `completed` — crossed with `email_delivery: bounced`, and annotated with `last_sign_in_at` (present / never). Plus the three transient console states every action already needs: pending, error, and the one-time URL reveal. **`has-this-person-ever-signed-in` is a first-class signal, not a footnote**: a client who completed setup and never returned is a different problem from one who never set up, and only `last_sign_in_at` distinguishes them.

---

## §3 The ripple map

Every file and section this fold touches. Apply the R-blocks below with Edit calls; each carries paste-ready replacement text and names its anchor. Old text quoted in the R-blocks is byte-exact from the current documents.

| # | Target (file § section) | What changes |
|---|---|---|
| 1 | All nine set files — filenames + header stamps | v8.4.1 → v8.4.2 rename + stamps → **R1** |
| 2 | IMPLEMENT § Locked decisions 3 + 6 | Setup-link onboarding; Stripe timing → **R2** |
| 3 | IMPLEMENT § Roadmap + § Imminent slice bullets | Slice-1 blurb, catalog 29, backend-needs fold → **R3** |
| 4 | IMPLEMENT § Skeleton file inventory | Function count 6, auth 12 actions, `_lib`, migration → **R4** |
| 5 | IMPLEMENT § Skeleton canonical error table | 4 new codes, 1 rename → **R5** |
| 6 | IMPLEMENT § Skeleton helper contracts + NEW ¶ | Onboarding mechanism paragraph → **R6** |
| 7 | IMPLEMENT Phase 1.0 intro + files table | Nine templates, two new `_lib` modules → **R7** |
| 8 | IMPLEMENT §1.0.1 `supa.ts` | The `setup_required` rename, in full → **R8** |
| 9 | IMPLEMENT §1.0.3 `contract-fields.ts` | `client_ein` at order 105; 29 / 24 → **R9** |
| 10 | IMPLEMENT §1.0.6 `email.ts` | `TemplateKey` union → nine → **R10** |
| 11 | IMPLEMENT §1.0.7 `emails/` | `invite` gains `setup_url`; five NEW modules → **R11** |
| 12 | IMPLEMENT §1.0.9 Verification | Counts, credential grep, commit count → **R12** |
| 13 | IMPLEMENT NEW §1.0.10 `auth-tokens.ts` | The shared token/surname module → **R13** |
| 14 | IMPLEMENT Phase 1.1 `api/auth.ts` | FULL replacement — 12 actions → **R14** |
| 15 | IMPLEMENT §1.2.0 migration SQL | 11 columns + 3 indexes + rollback → **R15** |
| 16 | IMPLEMENT §1.2.5 `open-to-client` | Conditional setup link in the invite → **R16** |
| 17 | IMPLEMENT §1.2.6 `agree` | `ensureStripeCustomer` at the flip → **R17** |
| 18 | IMPLEMENT — every gate table row | `password_change_required` → `setup_required` → **R18** |
| 19 | IMPLEMENT §1.4.e + `health.ts` + NEW `onboarding.ts` | The cadence sweep → **R19** |
| 20 | IMPLEMENT NEW §1.4.h `api/webhook.ts` | The Resend bounce webhook → **R20** |
| 21 | IMPLEMENT §1.4.f companions | `auth.js` + `index.html` shipped-code edits → **R21** |
| 22 | IMPLEMENT §1.5.2 swap map + `api-client.js` | `callPublic`, redirect target, new rows → **R22** |
| 23 | IMPLEMENT § Later | Slice-2 item 3 trigger; Slice-4 passkeys → **R23** |
| 24 | IMPLEMENT § Execution-time verifies | Probes 27–34 → **R24** |
| 25 | `v8_4_1_ADDENDUM_TESTING.md` §A/§B | Steps 2/3 rebuilt; new steps; B1 → **R25** |
| 26 | `v8_4_1_ADDENDUM_TEMPLATES.md` §0 / §2g | Catalog count 28 → 29 → **R26** |
| 27 | `v8_4_1_ADDENDUM_DESIGN.md` Surfaces | 1 / 2 / 7 / 8 + NEW Surface 9 → **R27** |
| 28 | `packet/brief.md` | §5 list, Surfaces 2/7/8, NEW Surface 9 → **R28** |
| 29 | `packet/data-flow.md` | Auth action set, entities, server rules → **R29** |
| 30 | `packet/contract-fields.catalog.md` | `client_ein` row; net 29 → **R30** |
| 31 | `packet/data.js` | CATALOG + `api.*` auth mock parity → **R31** |
| 32 | `packet/CHANGES.md` | The v8.4.2 CD-facing entry → **R32** |
| 33 | `REVERSE_GAPS.md` | Entry #3 gains the bounce trigger → **R33** |
| 34 | `assets/docs/CONTRACT_PAYMENTS.md` | Decisions, API surface, email, pitfalls → **R34** |
| 35 | `v8_4_1_DESIGN_PASS_NOTIFICATIONS.md` `N1` + `§4` | The mandated amendments → **R35** |

---

### R1 — The lockstep rename and the packet stamps

Rename, on `dev`, in one commit (`git mv` preserves history; the generator's `DOC` constant in §1.0.8 must move with it — see the second half of this block):

```bash
cd ~/Development/contract-payments/assets/docs/archive/v8_4
git mv v8_4_1_IMPLEMENT.md            v8_4_2_IMPLEMENT.md
git mv v8_4_1_ADDENDUM_TEMPLATES.md   v8_4_2_ADDENDUM_TEMPLATES.md
git mv v8_4_1_ADDENDUM_TESTING.md     v8_4_2_ADDENDUM_TESTING.md
git mv v8_4_1_ADDENDUM_DESIGN.md      v8_4_2_ADDENDUM_DESIGN.md
```

`v8_4_1_DESIGN_PASS_NOTIFICATIONS.md` and this file keep their names — a design pass is stamped with the version it *produced*, and both remain provenance for the v8.4.2 set.

Then, mechanically across the whole set: every `v8_4_1_` path reference becomes `v8_4_2_`, every `**Packet v8.4.1**` stamp in the five packet files becomes `**Packet v8.4.2**`, and every `(v8.4.1)` / `v8.4.1` version label in the four set files becomes `v8.4.2`. **Two byte-exact anchors that a blind find-replace would break and must be handled by hand:**

- `scripts/gen-sections-library.mjs`'s `const DOC = 'assets/docs/archive/v8_4/v8_4_1_ADDENDUM_TEMPLATES.md';` and the generated module's `// Source of truth:` header line both carry the filename. The generator source is quoted in IMPLEMENT §1.0.8; update it there, and note in the same block that the FIRST build-order step becomes "update `DOC`, regenerate, `--check`."
- IMPLEMENT §1.0.8's prose `assets/docs/archive/v8_4/v8_4_1_ADDENDUM_TEMPLATES.md §4 (the gate-reviewable artifact)` and every other §4 citation.

### R2 — IMPLEMENT § Locked decisions 3 and 6

(a) Replace locked decision 3 in full:

```markdown
3. **Supabase Auth**: admin (Sean, `app_metadata.role='admin'`) + client accounts created **in-platform** via server-side `auth.admin.createUser` (`email_confirm:true` — no Supabase-platform mailer is ever enabled and no Supabase email template is ever configured; every auth-flow message ships through our own Resend transport, so the standing BCC and the `email_log` row apply to all of them). **Client onboarding = a SETUP LINK, never a credential** (design pass v8.4.2): the GoTrue user is created with a discarded random password nobody ever sees; `create-client` mints an application-owned **setup token — 12 days, stored hashed, single-use** — mails the setup URL and also returns it once so the admin can paste it into an existing thread; redemption asks for the client's **last name** as a light second factor (5 attempts, then the token burns), then exchanges the token for a **seconds-lived `magiclink`** via `auth.admin.generateLink`. Supabase's GLOBAL email-OTP expiry setting is never raised. At setup the client chooses their **email of record**, sets a password, and completes their profile including **EIN**. **Self-service password reset ships** (7-day application-owned token, same pattern, no knowledge check, enumeration-silent). The first-login gate is `app_metadata.setup_required` (RENAMED from `must_change_password`) → `403 setup_required` on every JWT-gated action except `me` / `complete-setup`. Passkeys are a post-login enhancement only and ship in Slice 4 (RP ID pinned to `contract.august.style` before any enrollment).
```

(b) In locked decision 6, replace `**No per-job Products/Prices/Coupons**: one Stripe Customer per client;` with:

```markdown
**No per-job Products/Prices/Coupons**: one Stripe Customer per client, created at the **`agree` flip** via an idempotent `ensureStripeCustomer` — never at client creation (design pass v8.4.2), with a backstop call at Slice-3 checkout-session creation; a null `clients.stripe_customer_id` before agreement is NORMAL, not a half-created row;
```

### R3 — IMPLEMENT § Roadmap + § Imminent slice

(a) In the Roadmap's Slice-1 bullet, replace `create client (auth user + temp password + `cus_` id + Stripe Customer)` with:

```markdown
create client (auth user + `cus_` id + a mailed 12-day setup link; the Stripe Customer is created at the `agree` flip)
```

(b) Replace the settled-decisions catalog bullet beginning `- **Contract-field catalog**: **28 keys**` with:

```markdown
- **Contract-field catalog**: **29 keys** (19 original + the 9 terms rows, orders 230–310 + `client_ein` at order 105, design pass v8.4.2) in three classes — `stored` / `identity` (seeded from `clients`) / `projection` (read-only, no row seeded: money from `jobs`, `project_title`←`jobs.title`, `client_email`←`clients.email`). Terms rows carry a `default` column and seed WITH their starter value; the catalog gains the `number` field type. `packet/contract-fields.catalog.md` is authoritative. Seed = **24 rows** (29 minus the 5 projections).
```

(c) In the backend-needs-folds paragraph, replace `` `create-client` captures `business`/`title`/`phone`/`address` for seed defaults. `` with:

```markdown
`create-client` captures `business`/`title`/`phone`/`address`/`ein` as STARTING values for seed defaults, and the client's own `complete-setup` submit is what makes them authoritative (design pass v8.4.2); profile changes never back-propagate into an existing job's identity snapshots — a live contract's identity is corrected through `update-fields`, with the flag/review mechanic.
```

(d) Append a new settled-decisions bullet immediately after the notification fan-out bullet:

```markdown
- **Client onboarding & account self-service (design pass v8.4.2): one mechanism, both humans.** `create-client` mails a 12-day hashed single-use **setup link** (no credential exists anywhere); redemption asks for the client's last name (5 attempts then burn) and exchanges the token for a seconds-lived `magiclink`; the client then chooses their **email of record**, a password, and their profile incl. **EIN** in one submit, which clears the `setup_required` gate. **Self-service password reset ships** (7-day token, enumeration-silent, 15-minute re-issue throttle, client rows only). The **8/12-day cadence** rides the existing daily `/api/health` cron and triggers on `setup_completed_at IS NULL` — never on email opens. A **Resend `email.bounced` webhook** (`api/webhook.ts`, svix-verified, svix-id idempotent) flags a wrong address to the admin immediately. The console's onboarding state is COMPUTED (`onboarding_state` · `email_delivery` · `last_sign_in_at`). **NO new event types** — onboarding's home is columns on `clients` plus `email_log`; `EVENT_TYPES`/`CONTENT_CHANGE`/`DIGEST_EVENTS` stay 15/9/13.
```

### R4 — IMPLEMENT § Slice-1 PINNED SKELETON, the file inventory

(a) Replace the inventory heading line:

```markdown
**File inventory (the Slice-1 delta; Vercel function count after Slice 1: 6 of 12 — `auth`, `jobs`, `email`, `health`, `google`, `webhook`):**
```

(b) Replace the `api/auth.ts` row in full:

```markdown
- `api/auth.ts` — EXTENDED; **12 actions**: `me` (shipped; now also embeds the caller's `clients` row for client-role callers) · `create-client` · `list-clients` · `get-client` · `resend-setup-link` · `send-password-reset` (RENAMED from `reset-client-password`) · `redeem-setup` (unauthenticated) · `complete-setup` (JWT, setup-gate-EXEMPT) · `update-account` (JWT, gated, either role — REPLACES `change-password`) · `request-password-reset` (unauthenticated) · `redeem-password-reset` (unauthenticated) · `end-session` (the session-close beacon — ratified home, Phase 1.4.e).
```

(c) Replace the `api/_lib/` row in full:

```markdown
- `api/_lib/` — `supa.ts` EXTENDED (`requireAdmin`, `requireClient`, `requireJobAccess`; the `setup_required` 403 gate) · NEW: `ids.ts`, `contract-fields.ts`, `contract-sections-library.ts`, `events.ts`, `money.ts`, `email.ts` (transport), `auth-tokens.ts` (setup/reset token mint · sha256 hash · CAS-burn · surname normalisation · the TTL constants — shared by `auth.ts` + `onboarding.ts`), `digest.ts` (the session-digest sweep — shared by `auth.ts` + `health.ts`), `onboarding.ts` (the 8/12-day setup cadence sweep — called by `health.ts`), `emails/` (`invite`, `change-review`, `contract-agreed`, `contract-agreed-client`, `client-setup`, `client-setup-reminder`, `setup-complete`, `password-reset`, `client-setup-alert`).
```

(d) Insert a new inventory row immediately after the `api/health.ts` row:

```markdown
- `api/webhook.ts` — NEW (Phase 1.4.h); 1 action: `resend` (the Resend `email.bounced` webhook — machine-called, svix-signature-gated). **Authored with Vercel's Web-standard `fetch` export**, not the `(req, res)` convention, because signature verification needs a byte-exact raw body and the only documented Node-helper opt-out (`NODEJS_HELPERS=0`) is project-wide. Slice 3 adds its `stripe` action to this same file for the same reason.
```

(e) Replace the migration clause in the `vercel.json` row:

```markdown
`vercel.json` — REWRITTEN (decision below). `supabase/migrations/` — ONE additive Slice-1 migration (SQL functions for the transaction story + the session-digest tracking columns + the onboarding/auth-token columns; **table shape changes are exactly fourteen additive nullable columns** — `jobs.admin_last_notified_at`, `jobs.client_last_notified_at`, `contract_sections.parent_key` with its two constraints, **ten on `clients`** (`ein`, `setup_token_hash`, `setup_token_expires_at`, `setup_attempts`, `setup_reminder_sent_at`, `setup_expiry_notified_at`, `setup_completed_at`, `reset_token_hash`, `reset_token_expires_at`, `email_bounce_at`) and **one on `email_log`** (`svix_id`) — plus **three partial unique indexes** on the two token hashes and `svix_id`).
```

(f) Append to the frontend-integration-modules row:

```markdown
The onboarding pages `setup.html` and `reset.html` (Surface 9) are CD deliverables ported at Phase 1.5; `api-client.js` gains a token-free `callPublic(file, action, body)` for the three unauthenticated actions (§1.5.2).
```

### R5 — IMPLEMENT § Skeleton, the canonical error table

(a) Replace the `403` line in full:

```markdown
- **403 `admin_only`** — client calls an admin action · **403 `setup_required`** — `app_metadata.setup_required` true on anything except `me`/`complete-setup` (RENAMED from `password_change_required`, design pass v8.4.2 — the claim, the `AuthedUser` field and the code all moved together because the gate now means "setup incomplete", not "password must change") · **403 `forbidden_field`** — client writes an admin-only key (detail: `{field_key}`) · **403 `identity_check_failed`** — wrong surname at `redeem-setup` (detail: `{attempts_remaining}`; at 0 the token is burned and every later attempt is `410 auth_link_invalid`).
```

(b) Append to the `409` line, after the `no_rejectable_change` entry:

```markdown
 · **409 `setup_already_completed`** (`resend-setup-link` on a client whose `setup_completed_at` is set — after setup the client owns the address, so an admin-minted entry link must fail loud rather than re-key a live account).
```

(c) Replace the `410` line in full:

```markdown
- **410 `mint_window_closed`** — `/api/google` (`auth` OR `callback`) while `GOOGLE_REFRESH_TOKEN` is already set in the serving scope (the self-closing mint window, §1.4.g; detail `{message}` — operator-facing, never UI-bound) · **410 `auth_link_invalid`** — a setup/reset token that matches no row, was already redeemed, or was superseded by a re-issue · **410 `auth_link_expired`** — a token found but past its `*_expires_at`. **ONE pair for BOTH flows**: the redeeming page knows which flow it is and supplies the copy, so the code does not carry it. Producers: `redeem-setup`, `redeem-password-reset`.
```

(d) Append to the table notes:

```markdown
`request-password-reset` NEVER errors on a miss — it returns `200 {ok:true}` for a matching address, a non-matching address, a throttled re-request, and a failed send alike (the account-enumeration posture, design pass v8.4.2 N8). `409 email_in_use` is REUSED by `complete-setup` and `update-account` when the chosen address belongs to another client — no new code.
```

### R6 — IMPLEMENT § Skeleton, helper contracts + the new mechanism paragraph

(a) In the helper-contracts paragraph, replace `` `requireClient` = `requireUser` + `auth_user_id → clients` resolution + the `must_change_password` gate; `` with:

```markdown
`requireClient` = `requireUser` + `auth_user_id → clients` resolution + the `setup_required` gate; `mintAuthToken()` / `hashAuthToken(t)` / `normaliseSurname(s)` / `surnameMatches(name, submitted)` in `auth-tokens.ts` (ONE definition, imported by `auth.ts` + `onboarding.ts`); `ensureStripeCustomer(supa, client)` in `api/jobs.ts` (idempotent, CAS write-back, never fails the flip);
```

(b) Insert a new paragraph immediately after the session-digest-mechanism paragraph:

```markdown
**Client-onboarding mechanism (design pass v8.4.2 — this paragraph mirrors Phase 1.1 + §1.4.h):** onboarding is a **setup LINK**, never a credential. `create-client` creates the GoTrue user with a **discarded random password** (32 CSPRNG bytes, never revealed/stored/logged), mints a **12-day application-owned setup token** stored as a `sha256` hex digest in `clients.setup_token_hash`, mails `client_setup` through our own transport, and returns the URL ONCE. Redemption (`redeem-setup`, unauthenticated) verifies the hash, checks the **surname** (5 attempts then burn + an admin alert), **CAS-burns the token BEFORE calling `generateLink`** (single-use must be unbreakable; a `generateLink` failure after a burn has a one-click recovery, a double-redemption does not), and returns the seconds-lived `action_link` (+ its `hashed_token` for the non-browser exchange). `complete-setup` (setup-gate-EXEMPT) takes email-of-record + password + profile + `ein` in ONE idempotent submit and clears `app_metadata.setup_required`. **Self-service reset** rides the identical pattern at 7 days, unauthenticated, enumeration-silent, throttled 15 minutes off `reset_token_expires_at − TTL`, client rows only (the admin recovers via the Supabase dashboard he owns). The **8/12-day cadence** lives in `onboarding.ts`, rides the EXISTING daily `/api/health` cron, triggers on `setup_completed_at IS NULL` — **never on email opens, which fail in both directions** — and never doubles a send (per-step stamp columns; re-issue NULLs them; completion removes the row from the query). A **Resend `email.bounced` webhook** (`api/webhook.ts`, manual svix HMAC, `svix_id` unique-index idempotency) stamps `clients.email_bounce_at` and lights the console immediately. **No new event types** — onboarding state is columns on `clients`, onboarding communication is `email_log`, and `EVENT_TYPES`/`CONTENT_CHANGE`/`DIGEST_EVENTS` stay **15/9/13**.
```

### R7 — IMPLEMENT Phase 1.0 intro + files table

(a) In the Phase 1.0 opening paragraph, replace `the Resend transport, the four Slice-1 email templates` with `the Resend transport, the auth-token helpers, the nine Slice-1 email templates`.

(b) Insert after the `api/_lib/emails/contract-agreed-client.ts` row:

```markdown
| `api/_lib/auth-tokens.ts` | NEW | `feat(slice1): auth-tokens.ts — setup/reset token mint + sha256 hash + surname matching + TTL constants [phase 1.0]` |
| `api/_lib/emails/client-setup.ts` | NEW | `feat(slice1): client-setup template — the 12-day setup link, credential-free by construction [phase 1.0]` |
| `api/_lib/emails/client-setup-reminder.ts` | NEW | `feat(slice1): client-setup-reminder template — the day-8 firmer re-send [phase 1.0]` |
| `api/_lib/emails/setup-complete.ts` | NEW | `feat(slice1): setup-complete template — the welcome + address-of-record proof [phase 1.0]` |
| `api/_lib/emails/password-reset.ts` | NEW | `feat(slice1): password-reset template — the 7-day self-service reset link [phase 1.0]` |
| `api/_lib/emails/client-setup-alert.ts` | NEW | `feat(slice1): client-setup-alert template — admin notice: expired / bounced / identity-check burned [phase 1.0]` |
```

(The per-file commit count in §1.0.9 step 7 becomes **19**; `onboarding.ts` lands with its owner phase, 1.4.e.)

### R8 — IMPLEMENT §1.0.1 `api/_lib/supa.ts` — the rename, in full

(a) Replace the first design-point bullet:

```markdown
- **`setup_required` gate**: while the JWT claim `app_metadata.setup_required` is true, every gated action 403s `setup_required`. The two exemptions are structural, not flag-checked here: `me` and `complete-setup` compose the shipped `requireUser` directly (Phase 1.1 — `complete-setup` is the action that CLEARS the gate, so it cannot be behind it, and `me` is the shell's identity read). The gate reads the **claim** — after `complete-setup` the client must `refreshSession()` (seam rule, `data-flow.md`), so a stale token keeps 403ing by design. `requireAdmin` enforces the same gate uniformly (admin accounts never carry the claim in practice; enforcing it keeps the rule literal). **RENAMED from `must_change_password` by design pass v8.4.2** — the gate now means "this account's setup is not complete," and redefining the old name in place would leave a builder implementing a password-change screen for a client who has never had a password. The rename is safe because the claim has ZERO production data behind it: Slice 0 shipped only the READ, `create-client` is unbuilt, and an absent claim fails the `=== true` test.
```

(b) In the code block, five byte-exact edits:

- `  mustChangePassword: boolean;` → `  setupRequired: boolean;`
- `  error: 'unauthorized' | 'admin_only' | 'password_change_required'` → `  error: 'unauthorized' | 'admin_only' | 'setup_required'`
- `// Verifies the caller's Supabase JWT; returns { userId, role, mustChangePassword } or null.` → `// Verifies the caller's Supabase JWT; returns { userId, role, setupRequired } or null.`
- `    mustChangePassword: claims.app_metadata?.must_change_password === true` → `    setupRequired: claims.app_metadata?.setup_required === true`
- `  if (user.mustChangePassword) return fail(403, 'password_change_required');` → `  if (user.setupRequired) return fail(403, 'setup_required');` — **three occurrences** (`requireAdmin`, `requireClient`, `requireJobAccess`); use `replace_all`.

(c) Replace the two comment blocks that name the old flag: `// admin gate = requireUser + the blanket must_change_password PRE-GATE + role.` → `// admin gate = requireUser + the blanket setup_required PRE-GATE + role.`; `// 403 password_change_required, not admin_only (the more actionable signal; the` → `// 403 setup_required, not admin_only (the more actionable signal; the`; and in the `requireClient` header comment `// must_change_password 403, always enforced (the flag-exempt actions —` → `// setup_required 403, always enforced (the flag-exempt actions —` with the following line's `// me/change-password — compose requireUser directly and never come here;` → `// me/complete-setup — compose requireUser directly and never come here;`.

(d) Append to `ClientRow` (after `stripe_customer_id`), so the gates and `me` carry the new columns:

```ts
  ein: string | null;
  setup_token_hash: string | null;
  setup_token_expires_at: string | null;
  setup_attempts: number | null;
  setup_reminder_sent_at: string | null;
  setup_expiry_notified_at: string | null;
  setup_completed_at: string | null;
  reset_token_hash: string | null;
  reset_token_expires_at: string | null;
  email_bounce_at: string | null;
```

### R9 — IMPLEMENT §1.0.3 `contract-fields.ts`

(a) Replace `**28 entries** = the original 19 + the 9 terms rows at orders 230–310` with `**29 entries** = the original 19 + the 9 terms rows at orders 230–310 + `client_ein` at order 105 (design pass v8.4.2)`.

(b) Insert into `CONTRACT_FIELD_CATALOG`, between the `client_address_country` and `contractor_legal_name` rows:

```ts
  { order: 105, field_key: 'client_ein',             label: 'Client EIN / tax id',                     type: 'text',     class: 'identity',   edit: 'either-party', req: false },
```

(c) In `seedRows`'s `identity` map, insert after `client_address_country`:

```ts
    client_ein:             client.ein ?? null,
```

(d) Replace `one row per **stored + identity** entry (**23 rows**)` with `one row per **stored + identity** entry (**24 rows**)`, and in the code comment `// jsonb array): one row per stored + identity entry — 23 rows (13 identity/` → `// jsonb array): one row per stored + identity entry — 24 rows (14 identity/`.

(e) Extend `ClientSeedSource`:

```ts
type ClientSeedSource = Pick<ClientRow, 'name' | 'business' | 'title' | 'phone' | 'address' | 'ein'>;
```

(f) Append to the header comment block, after the `default =` sentence:

```ts
// client_ein (order 105, identity, optional) is the counterparty's tax id: the
// reusable value lives on clients.ein (the client sets it at setup) and the
// per-job row is the legal snapshot, like every other identity attribute.
// {{client_ein}} therefore becomes a legal body token for free (ALLOWED_BODY_TOKENS
// is derived from this array); no library body uses it, so REQUIRED_TOKENS is
// unaffected and the generator is untouched. Whether the Slice-2 contract FRAME
// prints it is a Slice-2 template decision, not a Slice-1 one.
```

### R10 — IMPLEMENT §1.0.6 `email.ts`

Replace the `TemplateKey` union:

```ts
// Slice-1 keys (nine — design pass v8.4.2 added the five auth-flow kinds);
// later slices extend this union (payment_request, receipt, …).
export type TemplateKey =
  | 'invite' | 'change_review' | 'contract_agreed' | 'contract_agreed_client'
  | 'client_setup' | 'client_setup_reminder' | 'setup_complete'
  | 'password_reset' | 'client_setup_alert';
```

### R11 — IMPLEMENT §1.0.7 — the templates

(a) Heading + intro: `#### 1.0.7 api/_lib/emails/ — the four Slice-1 template modules (full contents)` → `#### 1.0.7 api/_lib/emails/ — the nine Slice-1 template modules (full contents)`, and `the pinned file inventory names exactly four modules` → `the pinned file inventory names exactly nine modules`.

(b) Replace the shared-characteristics bullet about credentials:

```markdown
- **No template accepts a password-shaped parameter** — the credential-free rule is enforced by the type signatures (and the Verification grep). Under design pass v8.4.2 the rule is trivially satisfied: **no credential exists anywhere in the system**, so there is nothing to leak. The only templates that may contain the WORD "password" are `password-reset.ts` ("Reset your password", "choose a new password") and `setup-complete.ts` ("the password you just chose") — both describe an act the recipient performs, never a value; §1.0.9's grep allowlist names those exact phrases.
```

(c) Replace the `invite.ts` intro paragraph and its `InviteParams`:

```markdown
**`api/_lib/emails/invite.ts`** — sent by `open-to-client` (Phase 1.2) to `clients.email`. **Two states, one template (design pass v8.4.2 N10):** when the client has completed setup it is a plain link to the login page; when `setup_completed_at IS NULL` the caller has minted a fresh setup token and passes `setup_url`, so the button becomes "Set up your account and review the contract" — because a client who has not set up CANNOT sign in (the account's password is the discarded random secret), and an invite pointing at the login page would be a dead end. No token, no credential either way (locked decision 3).
```

```ts
export interface InviteParams {
  client_name: string;
  job_title: string;
  login_url: string;            // `${requestBaseUrl(req)}/` — the login page
  setup_url: string | null;     // non-null ⟺ setup_completed_at IS NULL (N10)
}
```

…and in `inviteEmail`, the button + the muted line become conditional on `p.setup_url`: `${button(p.setup_url ?? p.login_url, p.setup_url ? 'Set up your account and review the contract' : 'Review the contract')}`, with the sign-in sentence replaced when `setup_url` is present by *"This link both sets up your account and opens the contract — we'll ask for your last name to confirm it's you."* The standing "no password is ever included in email" line stays in both states.

(d) **Five NEW template modules.** Each follows the pinned shape exactly — one exported pure builder returning `{ subject, html, text }`, the same `esc`/`button`/`shell` locals, the same palette constants, table-based 600px inline-styled HTML, a complete text fallback, and no imports. Their parameter shapes and copy intent:

```ts
// client-setup.ts (template_key 'client_setup') — the 12-day setup link.
export interface ClientSetupParams {
  client_name: string;
  contractor_name: string;     // jobs are not in scope yet; this is the platform's voice
  setup_url: string;
  expires_human: string;       // '%B %d, %Y' — the composer formats; the template renders
}
// Subject: `Set up your account — <contractor_name>`
// Body intent: warm and short. Sean is setting up your contract; this link opens
// your account. It works until <expires_human>. We'll ask for your last name so we
// know it's you. ONE button: "Set up your account". Fallback plain URL beneath.
// TERMINOLOGY PIN: call it "your setup link" — never a passkey, never a code,
// never a password (WebAuthn passkeys are the separate Slice-4 enrollment).
```

```ts
// client-setup-reminder.ts (template_key 'client_setup_reminder') — the day-8 re-send.
export interface ClientSetupReminderParams {
  client_name: string;
  contractor_name: string;
  setup_url: string;
  expires_human: string;
}
// Subject: `Your setup link closes <expires_human>`
// Body intent: firmer, shorter, deadline-forward. "Your contract with <contractor>
// is waiting on one small step." NO "we noticed you haven't opened this" — we do
// not know that (opens are unreliable in both directions) and must not pretend to.
```

```ts
// setup-complete.ts (template_key 'setup_complete') — the welcome + address proof.
export interface SetupCompleteParams {
  client_name: string;
  contractor_name: string;
  email_of_record: string;
  email_changed: boolean;      // true ⟹ state the change explicitly
  portal_url: string;
}
// Subject: `Your account is ready`
// Body intent: you're set. From now on everything about your contracts, invoices
// and payments comes to <email_of_record> — and when email_changed, say so in one
// plain sentence. Sign in with that address and the password you just chose.
// ONE button: "Open your contracts". This send is ALSO the proof that the chosen
// address receives mail: a permanent bounce on it fires the admin alert (§1.4.h).
```

```ts
// password-reset.ts (template_key 'password_reset') — the 7-day reset link.
export interface PasswordResetParams {
  client_name: string;
  reset_url: string;
  expires_human: string;
}
// Subject: `Reset your password`
// Body intent: three lines. Use this to choose a new password; it works until
// <expires_human>; if you didn't ask for this you can ignore it — nothing has
// changed. ONE button: "Choose a new password".
```

```ts
// client-setup-alert.ts (template_key 'client_setup_alert') — admin-facing, three reasons.
export type SetupAlertReason = 'expired' | 'bounced' | 'identity_check_burned';
export interface ClientSetupAlertParams {
  reason: SetupAlertReason;
  client_name: string;
  client_email: string;
  detail: string | null;       // the bounce reason, or null
  console_url: string;         // the app root
}
// Subjects: expired → `<client_name> never finished setting up`
//           bounced → `Delivery failed for <client_name>`
//           identity_check_burned → `Setup link closed for <client_name>`
// Body intent, per reason: expired — the link expired, re-issue is one click.
// bounced — we could not deliver to <client_email>: <detail>; the address is
// probably wrong, re-issue to a corrected one. identity_check_burned — someone
// failed the last-name check five times on <client_name>'s setup link, so it is
// closed; re-issue if that was them. To == ADMIN_NOTIFY_EMAIL (the duplicate BCC
// is suppressed transport-side).
```

### R12 — IMPLEMENT §1.0.9 Verification

(a) In step 4's catalog/events/library probe, three replacements:

- `if (CONTRACT_FIELD_CATALOG.length !== 28) { console.error('catalog != 28'); process.exit(1); }` → `if (CONTRACT_FIELD_CATALOG.length !== 29) { console.error('catalog != 29'); process.exit(1); }`
- `if (rows.length !== 23) { console.error('seed rows != 23'); process.exit(1); }` → `if (rows.length !== 24) { console.error('seed rows != 24'); process.exit(1); }`
- in the `seedRows(...)` call, add `ein: '12-3456789'` to the client literal, and add the assert:

```js
if (rows.find((r) => r.field_key === 'client_ein').value !== '12-3456789') { console.error('client_ein seed broken'); process.exit(1); }
if (!ALLOWED_BODY_TOKENS.has('client_ein')) { console.error('§2g: client_ein must be an allowed body token'); process.exit(1); }
```

The three event-count asserts (`EVENT_TYPES.length !== 15 || CONTENT_CHANGE.length !== 9 || DIGEST_EVENTS.length !== 13`) are **UNCHANGED** — design pass v8.4.2 adds no event type (N17).

(b) Replace step 5 in full:

```bash
grep -rn -i 'temp_password\|password:' api/_lib/emails/ && echo 'FAIL: a template touches a password value' || echo 'OK: no password-shaped parameter in any template'
grep -rn -i 'password' api/_lib/emails/ | grep -v 'no password is ever included\|Reset your password\|choose a new password\|Choose a new password\|the password you just chose' && echo 'REVIEW the lines above' || echo 'OK: only the sanctioned act-describing copy mentions passwords'
```

(The v8.4.2 allowlist replaces v8.4.1's `provided to you directly`, which described a credential that no longer exists.)

(c) Add step 4d, a behavioural probe of the new module:

```bash
node --experimental-strip-types --input-type=module -e "
const { mintAuthToken, hashAuthToken, surnameMatches, SETUP_TOKEN_TTL_DAYS, RESET_TOKEN_TTL_DAYS, SETUP_SURNAME_MAX_ATTEMPTS } = await import('./api/_lib/auth-tokens.ts');
if (SETUP_TOKEN_TTL_DAYS !== 12 || RESET_TOKEN_TTL_DAYS !== 7 || SETUP_SURNAME_MAX_ATTEMPTS !== 5) { console.error('TTL/attempt constants drift'); process.exit(1); }
const seen = new Set();
for (let i = 0; i < 500; i++) { const t = mintAuthToken(); if (t.length < 40) { console.error('token too short'); process.exit(1); } seen.add(t); }
if (seen.size !== 500) { console.error('token collision — CSPRNG wiring broken'); process.exit(1); }
const t = mintAuthToken();
if (!/^[0-9a-f]{64}\$/.test(hashAuthToken(t))) { console.error('hash is not sha256 hex'); process.exit(1); }
if (hashAuthToken(t) !== hashAuthToken(t)) { console.error('hash is not deterministic — lookup by hash would break'); process.exit(1); }
for (const [name, sub] of [['Dana Reyes','Reyes'],['Dana Reyes','reyes'],['Dana Reyes Jr.','Reyes Jr'],['Dana Reyes','Dana Reyes'],['Cher','Cher'],['Ana van der Berg','van der Berg'],['José Núñez','nunez']])
  if (!surnameMatches(name, sub)) { console.error('surname false negative: ' + name + ' / ' + sub); process.exit(1); }
for (const [name, sub] of [['Dana Reyes','Dana'],['Dana Reyes','Smith'],['Dana Reyes','']])
  if (surnameMatches(name, sub)) { console.error('surname false positive: ' + name + ' / ' + sub); process.exit(1); }
console.log('auth-tokens OK');
"
```

(d) Step 6 becomes `ls api/*.ts   # expect exactly: api/auth.ts api/google.ts api/health.ts` — unchanged, because `webhook.ts` lands in Phase 1.4.h, not here. Step 7's commit count becomes **19**.

### R13 — IMPLEMENT, NEW §1.0.10 `api/_lib/auth-tokens.ts`

Insert a new sub-section immediately after §1.0.8 (renumbering Verification to §1.0.10 and Rollback to §1.0.11):

```ts
import { randomBytes, createHash } from 'node:crypto';

// ————————————————————————————————————————————————————————————————————————————
// THE auth-token layer (design pass v8.4.2): the setup link and the password-reset
// link are APPLICATION-OWNED tokens, so their lifetimes are ours to choose and
// Supabase's GLOBAL email-OTP expiry setting is never raised (research memo §2b/2c:
// that setting governs magic links, recovery, signup confirmation and email change
// ALIKE, so buying a 12-day setup link there would put 12-day RESET links in
// inboxes). Redemption exchanges our token for a seconds-lived platform magiclink.
// Shared by api/auth.ts (issue + redeem) and api/_lib/onboarding.ts (the cadence).
// NO credential is ever minted here — a token is not a password and is never
// called one; WebAuthn passkeys are the separate Slice-4 enrollment.
// ————————————————————————————————————————————————————————————————————————————

export const SETUP_TOKEN_TTL_DAYS = 12;              // Sean's call: real people answer mail in days
export const RESET_TOKEN_TTL_DAYS = 7;
export const SETUP_REMINDER_BEFORE_EXPIRY_DAYS = 4;  // ⇒ day 8 at a 12-day TTL, and stable if the TTL moves
export const SETUP_SURNAME_MAX_ATTEMPTS = 5;
export const RESET_REISSUE_THROTTLE_MINUTES = 15;

// 32 CSPRNG bytes, base64url — 43 URL-safe chars, 256 bits. Never stored raw.
export function mintAuthToken(): string {
  return randomBytes(32).toString('base64url');
}

// sha256 hex — DELIBERATELY a fast deterministic hash, not bcrypt/argon: the token
// is 256 bits of CSPRNG (no dictionary to attack) and redemption must LOOK THE ROW
// UP BY HASH, which a salted adaptive hash cannot do without scanning every client.
export function hashAuthToken(token: string): string {
  return createHash('sha256').update(token, 'utf8').digest('hex');
}

export function tokenExpiry(days: number): string {
  return new Date(Date.now() + days * 86_400_000).toISOString();
}

// The discarded password create-client gives the GoTrue user: 32 CSPRNG bytes,
// returned to NOBODY, stored NOWHERE, logged NEVER. It exists so the account is
// password-protected by an unguessable secret until the client chooses their own,
// and so the self-service reset path works from the first second (recovery does
// not care what the current password is). Chosen over a password-less GoTrue user
// deliberately: it removes an unverified platform behaviour from the critical path.
export function mintUnusablePassword(): string {
  return randomBytes(32).toString('base64url');
}

// Surname normalisation: NFKD, combining marks stripped, lowercased, everything
// outside [a-z0-9 ] removed, whitespace collapsed. Deliberately generous — the
// TOKEN is the secret; the surname is a light second factor (research memo §5).
export function normaliseSurname(v: string): string {
  return v.normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase()
    .replace(/[^a-z0-9 ]+/g, ' ').trim().replace(/\s+/g, ' ');
}

// Accepts: the last token of the name · a token-boundary suffix of the whole name ·
// the whole name. Rejects a forename alone, which is the discrimination that matters.
export function surnameMatches(fullName: string, submitted: string): boolean {
  const name = normaliseSurname(fullName ?? '');
  const sub = normaliseSurname(submitted ?? '');
  if (!name || !sub) return false;
  if (sub === name) return true;
  const parts = name.split(' ');
  if (sub === parts[parts.length - 1]) return true;
  return name.endsWith(' ' + sub);
}
```

### R14 — IMPLEMENT Phase 1.1 `api/auth.ts` — FULL replacement

**This is the largest single block of the fold: Phase 1.1 is rewritten end to end.** The executing session replaces everything from `### Phase 1.1 — \`api/auth.ts\` (client accounts + the password lifecycle)` through the line immediately before `### Phase 1.2 — \`api/jobs.ts\`, negotiation half (+ the Slice-1 migration)`. The replacement's structure mirrors the current one exactly — intro · seam consumption · Stripe note · token spec · compensation order · gate-ordering pin · complete file · commit · role/gate table · V1–V9 verification · rollback · doc impact · pins · needs-verify — with these contents:

- **Heading**: `### Phase 1.1 — \`api/auth.ts\` (client accounts, onboarding & account self-service)`.
- **Intro**: twelve actions (**R4**b's list). Depends on Phase 1.0 (`ids.ts`'s `mintId`, `auth-tokens.ts`, `email.ts` + the five new templates, `supa.ts`'s renamed gate). **The Stripe import and every Stripe call are DELETED from this file** (N15) — the `stripeClient()` lazy singleton, the `import Stripe from 'stripe'` line, the whole step-3 block and its compensation branch, and the Stripe half of the residual-orphan probe. `STRIPE_SECRET_KEY` is no longer read here. **This phase now SENDS email** (it did not before): `client_setup`, `client_setup_reminder` is the sweep's, `setup_complete`, `password_reset`, `client_setup_alert` — so `sendEmail` + `requestBaseUrl` join its imports, and the standing BCC/`email_log` rules apply.
- **Delete outright**: the "Temp-password minting spec" block, `TEMP_PW_ALPHABET`, `mintTempPassword`, `actionChangePassword`, `actionResetClientPassword`, and the `temp_password`/`must_change_password` response keys.
- **The compensation order shortens to two steps** and its paragraph is replaced by: *step 1 `auth.admin.createUser` with `mintUnusablePassword()` → step 2 `clients` row insert carrying the setup-token hash and expiry in the SAME insert (so a created client always has a live token, and a client row can never exist without one). A step-2 failure deletes the auth user, so the unique email is never orphan-locked and a retry is always clean. There is no step 3: Stripe moved to the `agree` flip (design pass v8.4.2 N15), which deletes the plan's most complex failure path — no cross-system compensation, no Stripe residue class, no lost-response orphan.*
- **The gate-ordering pin** is restated with the new names: the `setup_required` check is a blanket pre-gate before the role gate; the exempt set is `me` / `complete-setup`; the three unauthenticated actions never reach a gate at all.
- **`me`** gains, for client-role callers only, an additive `client` key carrying the `CLIENT_KEYS` pick-list plus `ein` and the computed `onboarding` block — the setup screen's own profile read, obtained without a new endpoint. Admin callers see the envelope unchanged plus the renamed `setupRequired`. This is additive: the Slice-0 shell reads `role` and the gate flag, both of which are still present.
- **`create-client`** per §2.2, including `ein`, the token mint, the `client_setup` send, and the `setup` response block.
- **`resend-setup-link`** / **`send-password-reset`** per **N13**.
- **`redeem-setup`** per §2.3 — unauthenticated; hash lookup; expiry check; surname check with the attempt burn-down and the burn alert; CAS-burn; `generateLink`; `{ action_link, token_hash }`.
- **`complete-setup`** per §2.4 — `requireUser` + a `clients` resolution, setup-gate-EXEMPT, one `clients` UPDATE then one `updateUserById`, then the `setup_complete` send.
- **`update-account`** per **N9** — gated, either role, partial updates, the shared email-change helper, `400 invalid_input` when an admin passes profile keys.
- **`request-password-reset`** / **`redeem-password-reset`** per **N8** — unauthenticated; always-200 on request; password write BEFORE `generateLink` on redeem.
- **`list-clients` / `get-client`** gain the computed onboarding view per **N14** (including the `listUsers`/`getUserById` read and the newest-bounced `email_log` lookup).
- **The role/gate table** is rebuilt with twelve rows; the three unauthenticated actions carry `gate: none (unauthenticated — the ONLY such actions in the system)` and their canonical codes.
- **Verification V1–V9** rebuilt: V1 the deploy probe; V2 create-client → capture `setup.url`'s `t=` param; V3 redeem-setup negatives (bad token 410 · wrong surname 403 with `attempts_remaining` · fifth attempt burns · burned token 410); V4 redeem-setup happy path → exchange `token_hash` at `POST $SUPABASE_URL/auth/v1/verify` for a client JWT; V5 the gate walk (`me` shows `setupRequired: true`; a gated action 403s `setup_required`; `complete-setup` clears it; re-auth with the chosen password opens actions and exposes `admin_only`); V6 `update-account` (password change, then email change, then the `409 email_in_use` collision against client B); V7 the reset round trip (`request-password-reset` returns 200 for a bogus address AND a real one; the real one produces exactly one `password_reset` row in `email_log`; a second request inside 15 minutes produces NO second row; `redeem-password-reset` signs in); V8 the console read (`list-clients` shows `onboarding_state` moving `invited → completed`, `last_sign_in_at` non-null after V4); V9 the residual-orphan probe **with its Stripe half removed** (see below). **The `SLICE1_TEST_TEMP_PW` scratch key is replaced by `SLICE1_TEST_SETUP_TOKEN` and `SLICE1_TEST_CLIENT_PW`.**
- **V9 / the residual-orphan probe**: DELETE the `HALF-CREATED clients row (no Stripe ledger entry)` block entirely — under N15 a null `stripe_customer_id` before agreement is the normal state and that check would flag every client. The orphan-Stripe-customer sweep and the orphan-auth-user sweep both STAND, and the probe gains one new class: **identity drift** — an `auth.users.email` that differs from its `clients.email` (the one residue the setup/account email-change compensation cannot fully prevent).
- **Doc impact** changes from "none structural" to: **the Slice-1 migration gains eleven columns and three indexes (§1.2.0), `CONTRACT_PAYMENTS.md`'s API surface and Key Architectural Decisions both change (R34), and `assets/js/auth.js` + `index.html` carry shipped-code edits (R21).**

### R15 — IMPLEMENT §1.2.0, the Slice-1 migration SQL

Insert immediately after the two `alter table jobs add column …_last_notified_at timestamptz;` lines:

```sql
-- Client onboarding & account self-service (design pass v8.4.2). All additive and
-- nullable. The two token pairs are APPLICATION-OWNED (research memo §2c): their
-- lifetimes are ours, so Supabase's GLOBAL email-OTP expiry setting stays at a
-- secure default and is never raised. Hashes are sha256 hex — a FAST deterministic
-- hash on purpose: the token is 256 bits of CSPRNG (no dictionary to attack) and
-- redemption must look the row up BY HASH, which a salted adaptive hash cannot do.
-- ONE live token per kind per client by design (re-issue overwrites), which is why
-- these are columns rather than a table: a token table would model a one-to-many
-- that cannot occur and would put the console's state read behind a join.
alter table clients add column ein text;                          -- catalog client_ein's reusable home
alter table clients add column setup_token_hash text;             -- sha256 hex; null = no live setup token
alter table clients add column setup_token_expires_at timestamptz;-- 12 days; the ONE expiry authority
alter table clients add column setup_attempts smallint;           -- surname burn-down; 5 then the token dies
alter table clients add column setup_reminder_sent_at timestamptz;-- day-8 no-double-send stamp
alter table clients add column setup_expiry_notified_at timestamptz; -- day-12 admin-notice stamp
alter table clients add column setup_completed_at timestamptz;    -- THE cadence trigger (null = not done)
alter table clients add column reset_token_hash text;             -- sha256 hex; null = no live reset token
alter table clients add column reset_token_expires_at timestamptz;-- 7 days; issued_at is DERIVED (= this − TTL)
alter table clients add column email_bounce_at timestamptz;       -- last permanent bounce; detail lives in email_log

-- Partial unique indexes: the redemption lookup's index AND the structural
-- guarantee that a token maps to at most one client.
create unique index clients_setup_token_hash_key on clients (setup_token_hash)
  where setup_token_hash is not null;
create unique index clients_reset_token_hash_key on clients (reset_token_hash)
  where reset_token_hash is not null;

-- Webhook idempotency, enforced by the DATABASE rather than a check-then-act:
-- svix redelivery is normal, not exceptional, and an idempotency key no constraint
-- enforces is a race wearing a guarantee's clothes. The handler INSERTs and treats
-- a 23505 here as "already processed" (§1.4.h).
alter table email_log add column svix_id text;
create unique index email_log_svix_id_key on email_log (svix_id) where svix_id is not null;
```

Append to the rollback SQL:

```sql
drop index if exists clients_setup_token_hash_key;
drop index if exists clients_reset_token_hash_key;
drop index if exists email_log_svix_id_key;
alter table email_log drop column if exists svix_id;
alter table clients drop column if exists ein;
alter table clients drop column if exists setup_token_hash;
alter table clients drop column if exists setup_token_expires_at;
alter table clients drop column if exists setup_attempts;
alter table clients drop column if exists setup_reminder_sent_at;
alter table clients drop column if exists setup_expiry_notified_at;
alter table clients drop column if exists setup_completed_at;
alter table clients drop column if exists reset_token_hash;
alter table clients drop column if exists reset_token_expires_at;
alter table clients drop column if exists email_bounce_at;
```

And extend the migration commit message with `+ clients onboarding/auth-token columns + email_log.svix_id + 3 partial unique indexes [v8.4.2]`.

### R16 — IMPLEMENT §1.2.5 `open-to-client`

(a) In the prose, replace `— the invite body is a **plain link to the login page** (`https://dev.contract.august.style/` until Slice-4 promotes; the URL constant lives in the Phase-1.0 `emails/invite` template, not here) — NO token, NO credential (locked decision 3).` with:

```markdown
— the invite body is a **plain link to the login page** when the client has completed setup, and carries a **freshly-minted setup link** when `setup_completed_at IS NULL` (design pass v8.4.2 N10: a client who has not set up cannot sign in, so a login-page link would be a dead end at the exact moment we are asking them to act; minting here also NULLs the two cadence stamps, because a job invitation is a fresh ask and the reminder clock should restart). NO credential either way (locked decision 3).
```

(b) In the code, before the `inviteEmail(...)` call, insert the conditional mint (reading `setup_completed_at` off the client select, which widens to `'id, email, name, setup_completed_at'`), pass `setup_url`, and add `setup_issued` to the response envelope:

```ts
  let setup_url: string | null = null;
  if (!clientQ.data.setup_completed_at) {
    const token = mintAuthToken();
    const { error: tErr } = await sb.from('clients').update({
      setup_token_hash: hashAuthToken(token),
      setup_token_expires_at: tokenExpiry(SETUP_TOKEN_TTL_DAYS),
      setup_attempts: SETUP_SURNAME_MAX_ATTEMPTS,
      setup_reminder_sent_at: null,
      setup_expiry_notified_at: null
    }).eq('id', clientQ.data.id);
    throwIfError(tErr);
    setup_url = `${requestBaseUrl(req)}/setup?t=${token}`;
  }
```

…with `setup_issued: setup_url !== null` added to the returned `email` sibling keys, and `mintAuthToken`/`hashAuthToken`/`tokenExpiry`/`SETUP_TOKEN_TTL_DAYS`/`SETUP_SURNAME_MAX_ATTEMPTS` added to `jobs.ts`'s import line from `./_lib/auth-tokens.js`.

(c) The gate/error table's `ok` row becomes `200 { ok, job_id, status:"negotiating", email:{ to, template_key:"invite", message_id }, setup_issued }`.

### R17 — IMPLEMENT §1.2.6 `agree` — the Stripe relocation

(a) Insert `ensureStripeCustomer` into `api/jobs.ts` (it belongs here, not in `_lib`, for the same reason Phase 1.1's tail pin 6 kept the Stripe client inline — the pinned `_lib` inventory has no `stripe.ts`, and Slice 3 hoists it):

```ts
// Stripe Customer creation — MOVED here from create-client (design pass v8.4.2 N15).
// Idempotent by two mechanisms: the early return, and an idempotency key scoped to
// the STABLE client id, so two concurrent flips on two jobs of the same client
// receive the SAME customer and the CAS loser strands nothing. A 409
// idempotency_error (possible if the client edited their profile between attempts)
// resolves by re-reading the row the winner wrote.
// NEVER fails the flip: the flip is a bilateral change to a legal instrument and
// the DB is truth while Stripe is a ledger (GOALS #5). A failure logs, leaves the
// column null, and the Slice-3 checkout backstop — where money actually moves — is
// the blocking call. The console surfaces a null id on the client detail.
async function ensureStripeCustomer(sb: any, client: any): Promise<string | null> {
  if (client.stripe_customer_id) return client.stripe_customer_id;
  try {
    const addr = client.address
      ? Object.fromEntries(Object.entries(client.address).filter(([, v]) => v != null))
      : null;
    const customer = await stripeClient().customers.create(
      {
        email: client.email, name: client.name,
        ...(client.phone ? { phone: client.phone } : {}),
        ...(addr && Object.keys(addr).length ? { address: addr as Record<string, string> } : {}),
        metadata: { client_id: client.id }
      },
      { idempotencyKey: `ensure-stripe-customer:${client.id}` }
    );
    const { data } = await sb.from('clients').update({ stripe_customer_id: customer.id })
      .eq('id', client.id).is('stripe_customer_id', null)     // CAS: never overwrite a live id
      .select('stripe_customer_id').maybeSingle();
    if (data?.stripe_customer_id) return data.stripe_customer_id;
    const { data: fresh } = await sb.from('clients')
      .select('stripe_customer_id').eq('id', client.id).single();
    return fresh?.stripe_customer_id ?? customer.id;          // a concurrent flip won; same customer
  } catch (e) {
    console.error('ensureStripeCustomer failed (non-blocking; Slice-3 checkout retries)', client.id, e);
    return null;
  }
}
```

(b) In `agree`, the `clientQ` select widens from `'name, email'` to `'*'`, and `await ensureStripeCustomer(sb, clientQ.data);` is called **after** the post-flip stale re-check and **before** the two sends. `api/jobs.ts` gains `import Stripe from 'stripe';` and the `stripeClient()` lazy singleton that Phase 1.1 is deleting — moved, not duplicated.

(c) The gate/error table's completing-assent row gains `+ ensureStripeCustomer (non-blocking)`.

### R18 — IMPLEMENT, every gate table row (mechanical, `replace_all`)

The row `| client with \`must_change_password\` | 403 \`password_change_required\` |` appears **six** times (Phase 1.2's `get`, `update-fields`, `review-change`, `agree`, the section actions, and Phase 1.4's tables). Replace all with:

```markdown
| client with `setup_required` | 403 `setup_required` |
```

The `list` table's row `| \`must_change_password\` (either role) | 403 \`password_change_required\` |` → `| \`setup_required\` (either role) | 403 \`setup_required\` |`. Phase 1.3's `| client role | 403 \`admin_only\` (\`password_change_required\` where the flag gate fires first) |` → `| client role | 403 \`admin_only\` (\`setup_required\` where the flag gate fires first) |`. §1.2.1's import-contract comment `// Internal ordering (the pin): 401 unauthorized → 403 password_change_required` → `// Internal ordering (the pin): 401 unauthorized → 403 setup_required`. §1.4.e's `endSession` code block: `if (user.mustChangePassword) {` → `if (user.setupRequired) {` and `return res.status(403).json({ error: 'password_change_required' });` → `return res.status(403).json({ error: 'setup_required' });`, with its comment `// The standing gate (everything except me/change-password). Harmless here: a` → `// The standing gate (everything except me/complete-setup). Harmless here: a` and the following line's `must-change client` → `setup-incomplete client`. Phase 1.2's tail pin 3 (`the gate-ordering pin is ENCODED in Phase 1.0's requireAdmin`) swaps both code names identically.

### R19 — IMPLEMENT §1.4.e + `health.ts` + the NEW `api/_lib/onboarding.ts`

(a) Insert a new sub-section **§1.4.e.2 — the client-onboarding cadence sweep** immediately after §1.4.e, carrying: the mechanism prose from **N11** verbatim; the complete `api/_lib/onboarding.ts` file exporting `runOnboardingSweep(baseUrl): Promise<{ reminded: number; expired_notified: number; errors: number }>` with the query, the two branches, and send-then-stamp per branch; and the E9-parallel dev-testability pin.

(b) In the rewritten `api/health.ts`, insert after the digest block and extend the response:

```ts
  let onboarding = { reminded: 0, expired_notified: 0, errors: 0 };
  try { onboarding = await runOnboardingSweep(requestBaseUrl(req)); } catch (e) {
    console.error('onboarding sweep failed', e); onboarding.errors = 1;
  }
```

```ts
  return res.status(error ? 500 : 200).json({ ok: !error, error: error?.message, digests, onboarding });
```

…plus `import { runOnboardingSweep } from './_lib/onboarding.js';` at the head. The `CRON_SECRET` gate, the keep-alive read, and the Slice-3 comment anchor are untouched.

(c) Add the new module to §1.4's files-touched table with commit message `feat(slice1): onboarding.ts — the 8/12-day setup cadence sweep (day-8 reminder, day-12 admin notice) [phase 1.4.e]`.

### R20 — IMPLEMENT, NEW §1.4.h — `api/webhook.ts` (the Resend bounce webhook)

Insert a new sub-section after §1.4.g, carrying **N12**'s prose in full plus the complete file. Its load-bearing shape:

```ts
// api/webhook.ts — Slice 1: the Resend email.bounced webhook. Slice 3 adds `stripe`.
// WEB-STANDARD fetch export, NOT the (req,res) convention: signature verification
// needs a byte-exact RAW body, Vercel's Node helpers populate request.body through
// a getter with no per-file opt-out, and the only documented opt-out
// (NODEJS_HELPERS=0) is a PROJECT-WIDE env var that would strip req.body/req.query
// from all five other handlers. Verified against Vercel's Node.js runtime docs
// 2026-07-29. Machine-called: no JWT — the svix signature is the entire gate.
import { createHmac, timingSafeEqual } from 'node:crypto';
import { serviceClient } from './_lib/supa.js';

const TOLERANCE_SECONDS = 300;   // Svix's own default replay window

function verify(raw: string, id: string, ts: string, sigHeader: string, secret: string): boolean {
  const age = Math.abs(Math.floor(Date.now() / 1000) - Number(ts));
  if (!Number.isFinite(age) || age > TOLERANCE_SECONDS) return false;
  const key = Buffer.from(secret.replace(/^whsec_/, ''), 'base64');
  const expected = createHmac('sha256', key).update(`${id}.${ts}.${raw}`).digest();
  for (const part of sigHeader.split(' ')) {
    const [v, sig] = part.split(',');
    if (v !== 'v1' || !sig) continue;
    const got = Buffer.from(sig, 'base64');
    if (got.length === expected.length && timingSafeEqual(got, expected)) return true;
  }
  return false;
}

export default {
  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    if (url.searchParams.get('_action') !== 'resend') {
      return Response.json({ error: 'invalid_input', message: 'unknown action' }, { status: 400 });
    }
    const raw = await request.text();                        // RAW — never JSON.stringify(parsed)
    const id = request.headers.get('svix-id') ?? '';
    const ts = request.headers.get('svix-timestamp') ?? '';
    const sig = request.headers.get('svix-signature') ?? '';
    const secret = process.env.RESEND_WEBHOOK_SECRET;
    if (!secret || !id || !ts || !sig || !verify(raw, id, ts, sig, secret)) {
      return Response.json({ error: 'unauthorized' }, { status: 401 });   // canonical envelope
    }
    let body: any;
    try { body = JSON.parse(raw); } catch {
      return Response.json({ error: 'invalid_input', message: 'malformed body' }, { status: 400 });
    }
    if (body?.type !== 'email.bounced') return Response.json({ ok: true, ignored: body?.type ?? null });

    const supa = serviceClient();
    const emailId = body?.data?.email_id ?? null;
    const to = Array.isArray(body?.data?.to) ? body.data.to[0] : (body?.data?.to ?? '');
    // Recover the client via the id Resend returned at send time (email_log.message_id).
    let client_id: string | null = null; let job_id: string | null = null;
    if (emailId) {
      const { data } = await supa.from('email_log')
        .select('client_id, job_id').eq('message_id', emailId).maybeSingle();
      client_id = data?.client_id ?? null; job_id = data?.job_id ?? null;
    }
    // Idempotency is the DATABASE's job: 23505 on email_log_svix_id_key == already processed.
    const { error: insErr } = await supa.from('email_log').insert({
      job_id, client_id, direction: 'in',
      from_addr: body?.data?.from ?? '', to_addr: to,
      subject: body?.data?.subject ?? null,
      message_id: emailId, status: 'bounced', svix_id: id, payload: body
    });
    if (insErr?.code === '23505') return Response.json({ ok: true, duplicate: true });
    if (insErr) return Response.json({ error: 'internal' }, { status: 500 });

    if (client_id) {
      await supa.from('clients').update({ email_bounce_at: new Date().toISOString() }).eq('id', client_id);
      // The admin alert (client_setup_alert, reason 'bounced') is composed + sent here;
      // the bounce REASON comes from body.data.bounce.{type,subType,message}.
    }
    return Response.json({ ok: true, client_id });
  }
};
```

The sub-section also carries: the **SETUP note** that `RESEND_WEBHOOK_SECRET` must be minted in the Resend dashboard and seeded to all three Vercel scopes + `.env.reference` (a human-hands item — it belongs in § SETUP, not a phase); the endpoint registration (`https://dev.contract.august.style/api/webhook?_action=resend`, subscribed to `email.bounced` only, with the production URL registered at Slice 4 alongside the Stripe live endpoint); the `.example.env` row; and a Verification block (a hand-crafted signed POST proving 200, a tampered body proving 401, and a replayed `svix-id` proving `duplicate: true`).

### R21 — IMPLEMENT §1.4.f — the shipped-code companions

Extend the existing ⚠ REQUIRED EDIT block. It already carries one `assets/js/auth.js` line; it now carries three edits across two shipped files, and they MUST ride the same commit and deploy:

```js
// assets/js/auth.js line 25 — was: const r = await fetch('/api/auth/me', {
    const r = await fetch('/api/auth?_action=me', {
```

```js
// assets/js/auth.js — was: if (me.mustChangePassword) return view('change');
  if (me.setupRequired) return location.assign('/setup');
```

**And the `change-form` dies in both files.** `index.html`'s `<!-- Forced password change: Slice 1 wires the server side; the Slice 0 admin has no flag. -->` block through its closing `</form>`, `auth.js`'s `$('change-form').addEventListener(…)` handler, and `view()`'s `$('change-form').hidden = name !== 'change';` line are all REMOVED. *Rationale, stated so a reviewer does not read it as scope creep:* the form is wired to a claim that no longer exists and to an action (`change-password`) that this fold deletes, so leaving it is the known-wrong-fact-beside-the-right-one the method forbids — and Phase 1.5 replaces the shell with CD's Surface 9 regardless. W7's browser assert covers the change for free: the shell still signing in, with no `change` view reachable, proves it.

### R22 — IMPLEMENT §1.5.2 — the swap map and `api-client.js`

(a) In `api-client.js`, replace the `password_change_required` redirect and add the public path:

```js
  // 403 setup_required → the setup gate: route to the account-setup screen (Surface 9).
  // The flag lives in the JWT (data-flow: the client MUST refreshSession after complete-setup).
  if (r.status === 403 && payload.error === 'setup_required') { location.assign('/setup'); }
```

```js
// The THREE unauthenticated actions (redeem-setup, request-password-reset,
// redeem-password-reset) use this: no token, no session check, and NO 401 redirect —
// a 401 on a public action is a bug to surface, not a dead session to recover from.
export async function callPublic(file, action, body) {
  const r = await fetch(`/api/${file}?_action=${action}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body ?? {}),
  });
  const payload = await r.json().catch(() => ({}));
  if (r.ok) return payload;
  throw new ApiError(r.status, payload.error ?? 'invalid_input', payload);
}
```

…and posture pin (c) is rewritten to name `/setup` as the concrete route rather than "however CD's shell names that view."

(b) In the per-surface swap map table, replace the two auth rows and add six:

```markdown
| 2 reset | *(mock lacks it)* | `call('auth','send-password-reset',{client_id})` |
| 2 re-issue | *(mock lacks it)* | `call('auth','resend-setup-link',{client_id, email?, send?})` |
| 9 redeem | *(mock lacks it)* | `callPublic('auth','redeem-setup',{token,surname})` → navigate `action_link` |
| 9 setup | *(mock lacks it)* | `call('auth','complete-setup',{…})` then `await supabase.auth.refreshSession()` — the refresh is MANDATORY (the gate lives in the JWT) |
| 9 account | *(mock lacks it)* | `call('auth','update-account',{…})` — REPLACES `change-password` |
| 9 forgot | *(mock lacks it)* | `callPublic('auth','request-password-reset',{email})` — ALWAYS 200 |
| 9 reset | *(mock lacks it)* | `callPublic('auth','redeem-password-reset',{token,new_password})` → navigate `action_link` |
```

…and DELETE the row `| 7 gate | *(mock lacks it)* | \`call('auth','change-password',{new_password})\` then \`await supabase.auth.refreshSession()\` …`.

(c) Add to §1.5.1's Step-2 trap-hunt "String-contract bindings" bullet: `the pinned template-key set is now nine (invite · change_review · contract_agreed · contract_agreed_client · client_setup · client_setup_reminder · setup_complete · password_reset · client_setup_alert); the gate error string is \`setup_required\`, NEVER \`password_change_required\`.`

### R23 — IMPLEMENT § Later

(a) Extend Slice-2 deferred item 3:

```markdown
3. **`update-client`** (admin-only, `/api/auth`) — post-create correction of the reusable client profile and its Stripe customer. `create-client` captures the full profile and the client's own `complete-setup` makes it authoritative, and per-job identity drift is covered by identity `contract_fields`, but the reusable `clients` row has no admin post-create write path. Sources: `REVERSE_GAPS.md` #3 **and design pass v8.4.2 N12** — it now has TWO named triggers: the first time a profile needs correcting after creation, and a **post-setup bounce** (`resend-setup-link` is gated to pre-setup by design, so an admin cannot retarget a completed account's address; the Slice-1 interim is deliberately out-of-band — the operator has the client's phone, and the platform's job is to TELL him immediately, which the bounce webhook now does). Owner is whoever details Slice 2.
```

(b) Add to the Slice-4 paragraph:

```markdown
**Passkey enrollment lands here (design pass v8.4.2 N15/§2.7)** — one row on the Surface-9 Account view the client portal already ships, offered post-login only ("Sign in faster next time — use Face ID or Touch ID"), never blocking, always dismissible. Preconditions, both hard: **RP ID pinned to `contract.august.style`** (the bare production domain — valid from the `dev.contract.august.style` preview too, since it is a subdomain; changing an RP ID strands every enrolled credential) and **`@supabase/supabase-js` version-pinned ≥ 2.105.0 with `{ auth: { experimental: { passkey: true } } }`**. Both probes are in § Execution-time verifies. Slice 1 builds NOTHING for passkeys and leaves no dead code.
```

### R24 — IMPLEMENT § Execution-time verifies

Change the roster headline count from **26** to **34** and append a new group:

```markdown
*Onboarding & auth — design pass v8.4.2 (27–34)*
27. **`generateLink({type:'magiclink'})` for an existing user under `disable_signup`** — confirm it still issues when signups are disabled. **Checkpoint: Phase 1.1's V4, the first live redemption.**
28. **`action_link` establishing a session from a server-obtained link** — confirm handing the browser the returned `action_link` lands a live session. The specced fallback is already built: `redeem-*` also returns `token_hash` for `POST /auth/v1/verify {type:'magiclink', token_hash}`. **Checkpoint: the same V4, and §C's browser lap.**
29. **`updateUserById({ email, email_confirm: true })` changing the address with no confirmation round-trip** — the docs say "changes are applied directly without confirmation flows" but do not state the combination. Fallback: a follow-up `updateUserById(id, { email_confirm: true })`. **Checkpoint: Phase 1.1's V6 email change.**
30. **`last_sign_in_at` availability via `auth.admin.listUsers()` / `getUserById()`** — the field backing the console's has-ever-signed-in signal. **Checkpoint: Phase 1.1's V8.**
31. **Vercel's Web-standard `fetch` export coexisting with `(req,res)` handlers in the same `api/` tree, and `request.text()` returning the byte-exact raw body.** **Checkpoint: §1.4.h's signed-POST verification, before any live webhook is registered.**
32. **Resend's `data.email_id` equalling the `id` its send API returns** (the join that recovers `client_id` from `email_log.message_id`). **Checkpoint: the first real bounce, or a deliberate send to a known-invalid address at §1.4.h.**
33. **Passkey API drift** — the surface is explicitly experimental; re-verify `registerPasskey`/`signInWithPasskey`/`passkey.list` and the client flag against live docs, and pin the supabase-js version. **Checkpoint: Slice-4 detailing.**
34. **Whether the passkey RP ID is settable or derived from the browser origin** — the decisive fact for whether enrollment may ever happen on a preview host. **Checkpoint: Slice-4 detailing, BEFORE a single enrollment.**
```

Also move probe 12 (`whether an admin-API password update revokes existing refresh tokens`) into this group's orbit by appending to it: `— design pass v8.4.2 makes this harmless by ordering the reset's password write BEFORE its \`generateLink\`, so the returned link is minted after any revocation; the probe now only decides whether OTHER live sessions survive.`

### R25 — `ADDENDUM_TESTING.md` §A/§B

(a) Replace step 2's headline and its two fenced blocks: the create-client assert changes from `temp_password` + `must_change_password` to `.setup.url` (matching `^https://dev\.contract\.august\.style/setup\?t=.{40,}$`), `.setup.expires_at` non-empty, and `.client.stripe_customer_id == null`; `GATE_CLIENT_A_TMP` becomes `GATE_CLIENT_A_SETUP_TOKEN` (the `t=` param, extracted with `sed 's/.*t=//'`); and **the Stripe half of the second block is DELETED** (a null id is now the correct post-create state — the Stripe assert moves to step 11d, after the flip).

(b) Replace step 3 in full — it is now the **redemption + setup** step, not the must-change-password gate:

```markdown
**3. Setup-link redemption + account setup (the identity walk)** — the setup token redeems only with the right surname; a wrong surname 403s with a decrementing `attempts_remaining`; the fifth failure BURNS the token and every later attempt is `410 auth_link_invalid`; a fresh re-issue then redeems; the client's own email + password + profile + EIN land in one `complete-setup`; the `setup_required` gate clears and the portal's actions open.
```

…with sub-blocks 3a (negatives: bogus token → 410 `auth_link_invalid`; wrong surname → 403 `identity_check_failed` with `attempts_remaining`), 3b (burn: four more wrong surnames, assert the fifth returns `attempts_remaining: 0`, assert the sixth returns 410, assert one `client_setup_alert` row in `email_log`), 3c (`resend-setup-link` → a fresh URL, cadence stamps NULLed), 3d (happy redeem → `token_hash` → `POST $SUPABASE_URL/auth/v1/verify` → `GATE_CLIENT_A_JWT`; assert `me` shows `setupRequired: true` and a gated action 403s **`setup_required`**), 3e (`complete-setup` with a CHANGED email + password + `ein` → assert `ok`, then re-auth with the new address and password, assert `me` shows `setupRequired: false`, assert `clients.email`/`ein`/`setup_completed_at` in the DB, assert exactly one `setup_complete` row in `email_log` addressed to the NEW address, and assert the GoTrue identity moved by signing in with the new address).

(c) **NEW step 3f — the projection follows, the snapshots do not.** After 3e's email change, assert that a job created BEFORE the change still carries its original `client_name`/`client_business` snapshot rows unchanged, while `jobs.get`'s rendered `client_email` projection reads the NEW address. This is the single most reviewer-visible consequence of N7 and it must be proven, not asserted.

(d) **NEW step 4b — self-service reset.** `request-password-reset` with a bogus address → `200 {ok:true}` and ZERO `email_log` rows; with the real address → `200` and exactly ONE `password_reset` row; a second request inside 15 minutes → `200` and STILL one row (the throttle); then extract the token, `redeem-password-reset` with a new password, exchange the `token_hash`, and assert the new password signs in.

(e) **NEW step 4c — the console's onboarding view.** `list-clients` shows the probe client's `onboarding_state` as `completed`, `email_delivery` as `ok`, and `last_sign_in_at` non-null; a second freshly-created client shows `invited` with a `setup_expires_at` ~12 days out.

(f) **NEW step 9f — the cadence sweep.** Back-date `setup_token_expires_at` on a purpose-made client with a service-key `PATCH` to `now + 3 days` (inside the 4-day reminder window), drive `/api/health` with the `CRON_SECRET` bearer, assert `onboarding.reminded == 1` and exactly one `client_setup_reminder` row; drive it again and assert `reminded == 0` (the stamp held). Then back-date to `now - 1 minute`, drive again, assert `expired_notified == 1` and one `client_setup_alert` row To `sean@august.style`; drive again and assert `0`.

(g) **NEW step 14b — the Resend webhook.** A hand-signed POST (constructing the svix signature with `openssl dgst -sha256 -hmac` over `id.ts.body` with the base64-decoded secret) → `200 {ok:true}`; the same POST replayed → `200 {duplicate:true}`; a body byte changed → `401 unauthorized`; a timestamp six minutes old → `401`.

(h) In step 11d, ADD the Stripe assert that step 2 lost: after the flip to `agreed`, `clients.stripe_customer_id` is non-null and the Stripe customer exists with `metadata.client_id` equal to our `cus_` id (the N15 relocation, proven at its new home).

(i) In §B's B1 block, replace the temp-password actor mint with the setup-link mint: `.setup.url` → token → `redeem-setup` with `"Gate Client B"`'s surname (`B`) → `token_hash` → verify → `complete-setup` → `GATE_CLIENT_B_JWT`. The `change-password` call is deleted.

(j) Replace the Sean's-checkpoint paragraph, appending after the existing v8.4.1 clauses:

```markdown
 — and (v8.4.2) the **setup link** arrived, renders warmly, names the expiry, and carries NO credential of any kind; the **day-8 reminder** arrived on the back-dated fixture and reads firmer, not scoldy; the **setup-complete** welcome arrived at the address the client CHOSE and states plainly what that address will now receive; the **password-reset** link arrived and its "if you didn't ask for this, nothing has changed" line is present; and the **admin alerts** (expired · bounced · identity-check burned) each arrived To `sean@august.style` and each name the one action he should take.
```

### R26 — `ADDENDUM_TEMPLATES.md`

(a) Replace `a \`field_key\` in \`packet/contract-fields.catalog.md\` (the **28** fields, incl. the v8.3.1 terms group)` with:

```markdown
a `field_key` in `packet/contract-fields.catalog.md` (the **29** fields, incl. the v8.3.1 terms group and `client_ein` at order 105 — design pass v8.4.2)
```

(b) Append to §2g item 2, after the sentence ending `signature/date tokens, …).`:

```markdown
Design pass v8.4.2's `client_ein` joins this set automatically (the vocabulary is derived from the catalog array), so `{{client_ein}}` is a LEGAL body token from the moment the catalog lands; no library body uses it, so `REQUIRED_TOKENS` and the generator are untouched. Whether the contract FRAME prints the counterparty's EIN in its identity block is a Slice-2 template decision, named here and deliberately not made.
```

(c) The **Seventeen** placeholders sentence in §2a is UNCHANGED — `client_ein` appears in no library body.

### R27 — `ADDENDUM_DESIGN.md`

(a) In the Slice-1 surfaces-inventory bullet, replace `create-client flow (incl. the one-time temp-password reveal), its **reset-client-password sibling** (same admin-gated one-time-reveal pattern — re-sets \`must_change_password\`, own rewrite-map entry; where it surfaces is the design's call)` with:

```markdown
create-client flow (incl. the **one-time setup-link reveal** — the URL is shown once because only its hash is stored), its **admin recovery siblings** (`resend-setup-link` — re-issue, optionally to a corrected address, optionally without sending; and `send-password-reset` — a reset link to the address of record, revealing nothing; where each surfaces is the design's call), **the client onboarding & account surface (NEW Surface 9)** — setup-link landing + surname challenge, the account-setup screen, the account self-service view, forgot-password, and password reset
```

(b) Replace Surface 2 in full:

```markdown
### 2. Create-client + admin recovery — ADMIN-ONLY

- **What it does** — Creating a client mints a `clients` row (server-minted `cus_` id) and a **12-day setup link**, which the platform emails AND returns once so Sean can paste it into an existing thread. **No credential exists** — no temp password is minted, revealed, or spoken (design pass v8.4.2). No Stripe Customer is created here; it arrives at the `agree` flip. Two admin recovery actions sit beside it: **`resend-setup-link`** (re-issue, invalidating the prior link; optionally to a corrected address; optionally mint-without-send) and **`send-password-reset`** (a reset link to the address of record — reveals nothing, cannot retarget an address).
- **What the user experiences** — Sean fills a short form: required `name` + `email`, optional `business` / `title` / `phone` / `address` (**design for the address-autocomplete pattern**) / `ein`. On submit the screen becomes a one-time reveal — the setup URL with a copy affordance, the expiry date, the sentence "we emailed this to <address>; you can also paste it into your own thread with them," and an explicit "this URL can't be shown again — we only store its hash; re-issuing is one click and replaces this link." From a client row he can re-send, re-issue (with an editable address), or send a password reset — and every re-issue affordance must say plainly that it invalidates the previous link.
- **States it must render** — create form empty · required vs optional distinction · validation error · the one-time setup-URL reveal (after create AND after re-issue) with its copy affordance and expiry · the "replaces the previous link" warning on every re-issue · the re-issue-with-corrected-address variant (pre-setup only) · the send-password-reset confirmation · **the per-client onboarding state**: `not_started` · `invited` (with "expires <date>") · `reminded` (with "reminder sent <date>") · `expired` · `completed` (with "set up <date>") — crossed with a loud `bounced` overlay carrying the address and reason, and annotated with `last_sign_in_at` present or "Has never signed in".
- **Binds** — create-client req `{ name, email, business?, title?, phone?, address?{…}, ein? }` → `{ client: {id:"cus_…", …, stripe_customer_id: null}, setup: { url, expires_at, email:{ to, template_key:"client_setup", message_id } } }`; resend-setup-link req `{ client_id, email?, send? }` → `{ setup: {…} }` (`409 setup_already_completed` after setup); send-password-reset req `{ client_id }` → `{ ok, expires_at, email }`. The onboarding state comes computed on `list-clients` rows (`onboarding_state`, `email_delivery`, `last_sign_in_at`, `setup_expires_at`) and as a fuller `onboarding` block on `get-client`.
```

(c) In Surface 7, replace the first-login-gate clauses so they point at Surface 9: `It is gated behind a mandatory first-login password change.` → `It is gated behind the mandatory account-setup step (Surface 9).`; the "What the user experiences" sentence about `must_change_password` → `On first entry the client arrives from their setup link and completes account setup (Surface 9); while \`setup_required\` is true the only reachable surfaces are \`me\` and \`complete-setup\`, and the server 403s \`setup_required\` on everything else. After the submit the client \`refreshSession()\`s and the portal opens.`; and the Binds row's `change-password req { new_password } → { ok: true, must_change_password: false }` → `complete-setup (Surface 9) → \`{ ok: true, setup_required: false, client }\`, after which the client MUST \`supabase.auth.refreshSession()\``.

(d) Replace Surface 8's first two bullets to say **nine** templates, listing the five new kinds with their triggers per **N16**, and append to its Binds bullet: `the five auth-flow kinds fire from \`create-client\`/\`resend-setup-link\` (\`client_setup\`), the onboarding sweep (\`client_setup_reminder\`), \`complete-setup\` (\`setup_complete\`), \`request-password-reset\`/\`send-password-reset\` (\`password_reset\`), and the sweep/webhook/burn paths (\`client_setup_alert\`, To \`sean@august.style\`).`

(e) **Insert NEW Surface 9** after Surface 8, mirroring **N18** and §2.3–§2.5: What it does · What the user experiences · States it must render (the eleven onboarding/failure states above, plus the three account-view modes) · Binds (`redeem-setup`, `complete-setup`, `update-account`, `request-password-reset`, `redeem-password-reset`, and the `me` client block), closing with the note that **the passkey offer is a Slice-4 row on this surface's account mode, designed and placed here, built there**.

### R28 — `packet/brief.md`

(a) §5 item 2: `2. **Create-client + reset-client-password** — mint or rotate a client's credentials, with a one-time password reveal. ADMIN-ONLY.` →

```markdown
2. **Create-client + admin recovery** — create a client and mint the 12-day setup link (revealed once, also emailed); re-issue it; send a password reset. **No credential exists anywhere.** ADMIN-ONLY.
```

(b) §5 item 8's "four" → "nine", listing the kinds; and **append item 9**:

```markdown
9. **Client onboarding & account** — the setup-link landing + last-name check, the account-setup screen (email of record, password, profile, EIN), the account self-service view, forgot-password, and password reset. CLIENT-FACING.
```

(c) Replace the two-auth-entry-surfaces paragraph: the change-password screen is no longer a state of Surface 7 — it is gone, replaced by Surface 9's account-setup screen; the login page keeps its note and **gains the "Forgot your password?" affordance**.

(d) Replace **Surface 2** in full with the **R27**(b) text adapted to the brief's voice, and **Surface 7**'s gate paragraphs per **R27**(c), and **Surface 8**'s nine kinds per **R27**(d), and **insert Surface 9** per **R27**(e).

(e) §4 KILL list — add one bullet:

```markdown
- **Never show, print, or ask for a temporary password.** There is no credential in this system before the client chooses one. Onboarding is a link plus a last-name check; anything that looks like "here is your password" is a design error, not a missing feature.
```

(f) §6's conventions bullet on field names — add `The catalog is **29** fields (design pass v8.4.2 added \`client_ein\`).` And Surface 5's "**The 28 fields it renders**" → "**The 29 fields it renders**", with `client_ein` added to the Counterparty-identity group as `\`client_ein\` (text, optional — the client's EIN / tax id, set by the client at account setup)`.

### R29 — `packet/data-flow.md`

(a) Replace the entire `### Client accounts — \`/api/auth\` (admin console)` section with the twelve-action list: `create-client` (new response with `setup`), `list-clients` (+ `onboarding_state`, `email_delivery`, `last_sign_in_at`, `setup_expires_at` per row), `get-client` (+ the `onboarding` block), `resend-setup-link`, `send-password-reset`, `redeem-setup` (**unauthenticated**), `complete-setup` (**setup-gate-exempt**), `update-account` (replaces `change-password`), `request-password-reset` (**unauthenticated, ALWAYS 200**), `redeem-password-reset` (**unauthenticated**), `me` (+ the client block), `end-session` (unchanged). Each with its exact request/response envelope and its canonical errors.

(b) In the **clients** entity line, append the new columns: `\`ein\`, \`setup_token_expires_at\`, \`setup_completed_at\`, \`email_bounce_at\` (the console's onboarding view is COMPUTED from these — \`onboarding_state\` · \`email_delivery\` · \`last_sign_in_at\`; the token HASHES and cadence stamps are server-internal and never cross the seam).`

(c) Replace the **Passwordless onboarding** server rule in full:

```markdown
- **Setup-link onboarding** — the client receives a **setup link** (12 days, single-use), redeems it with their **last name** as a light second factor, then chooses their **email of record**, a password, and their profile including **EIN** in one submit. There is no temp password anywhere. Until that submit lands, `app_metadata.setup_required` is true and the ONLY reachable surfaces are `me` and `complete-setup` — every other JWT-gated action returns **403 `setup_required`**. After it lands the client MUST `supabase.auth.refreshSession()` (the gate lives in the JWT). **Self-service password reset ships**: a "Forgot your password?" link, a 7-day token, and a screen that signs the client straight back in; the request endpoint ALWAYS returns `200 { ok: true }` regardless of whether the address matches an account.
```

(d) Add a **Computed, never stored** entry: `**\`onboarding_state\` / \`email_delivery\` / \`last_sign_in_at\`** — the console's per-client onboarding view, derived from the \`clients\` timestamps and GoTrue's \`last_sign_in_at\`; never stored as an enum.`

(e) In the `agree` action line, append: `The client's Stripe Customer is created HERE (idempotently) if it does not exist yet — a null \`stripe_customer_id\` before this point is normal.`

(f) In the `open-to-client` line, replace the invite parenthetical with: `Sends the invite email — a **plain login-page link** when the client has completed account setup, or a **freshly-minted setup link** when they have not (a client who has not set up cannot sign in). Response gains \`setup_issued\`.`

### R30 — `packet/contract-fields.catalog.md`

(a) Insert into the Counterparty-identity table, between the `client_address_country` and the section end:

```markdown
| 105 | `client_ein` | Client EIN / tax id | text | identity | either-party | no |
```

…placed in `order` position (105 sorts between 100 and 110; the table is ordered, so it goes after row 100).

(b) Append a paragraph under that table:

```markdown
**`client_ein` — added by design pass v8.4.2.** The counterparty's tax id. The reusable value lives on `clients.ein` and is set **by the client** at account setup (the same submit where they choose their email of record); the per-job row is the legal snapshot, exactly like every other identity attribute — which is precisely why it is `identity` and not a `clients`-only column: EIN can change mid-engagement (a sole proprietor incorporates) and a signed contract must reflect it as it stood at signing. `req: no`, because sole proprietors legitimately have none and a required EIN would block `activate-signing` for them. `{{client_ein}}` is a legal section-body token from the moment this row lands; whether the contract FRAME prints it is a Slice-2 template decision.
```

(c) Replace the closing line: `Net: **28 fields** (19 as revised 2026-07-22, + the 9 terms fields 2026-07-28).` →

```markdown
Net: **29 fields** (19 as revised 2026-07-22, + the 9 terms fields 2026-07-28, + `client_ein` 2026-07-29). Job creation seeds **24** rows (29 minus the 5 projections).
```

(d) Add to Sean's-calls: `- **Added (design pass, 2026-07-29)** — \`client_ein\` (order 105, identity, optional): the client supplies it at account setup, and it snapshots per job like every other identity field.`

### R31 — `packet/data.js`

(a) Insert into `CATALOG`, after the `client_address_country` row:

```js
  { order: 105, field_key: 'client_ein',             label: 'Client EIN / tax id',        type: 'text',     class: 'identity',   edit: 'either-party', req: false },
```

(b) Add `ein` to both mock `clients` rows (`ein: '84-1234567'` and `ein: null` — the design must render both states) and add a `contract_fields` seed row `f('job_7q4r9t', 'client_ein', '84-1234567', 'admin', null),` after `client_address_country`.

(c) Replace `createClient`'s return in full — the mock must stop teaching a credential:

```js
    return { client: { id, name: client.name, email: client.email, stripe_customer_id: null },
      setup: { url: 'https://example.invalid/setup?t=' + mintId('tok'),
               expires_at: new Date(Date.now() + 12 * 86400000).toISOString(),
               email: { to: client.email, template_key: 'client_setup', message_id: mintId('msg') } } };
```

(d) Add `onboarding_state`, `email_delivery`, `last_sign_in_at` and `setup_expires_at` to `listClients()`'s row shape (one mock client `completed`/`ok`/a date, one `invited`/`ok`/`null`, so both console states render), and an `onboarding` block to `getClient()`.

(e) Add mock `api.resendSetupLink`, `api.sendPasswordReset`, `api.redeemSetup(token, surname)` (throwing `ApiError(403,'identity_check_failed',{attempts_remaining})` on a wrong surname and `ApiError(410,'auth_link_invalid')` on a spent one), `api.completeSetup(input)`, `api.updateAccount(input)`, `api.requestPasswordReset(email)` (**always** `{ ok: true }`) and `api.redeemPasswordReset(token, new_password)`. Every failure THROWS an `ApiError`, matching the real client — the v8.4.0→v8.4.1 correction that taught the mock to throw applies to all of these from birth.

(f) `stripe_customer_id` on the mock clients stays populated (they are past agreement) but `createClient` returns `null`, so the console's "not yet created" state is renderable.

### R32 — `packet/CHANGES.md`

Prepend a `## v8.4.2 — from v8.4.1` entry, ahead of the existing v8.4.1 section. It must carry, in CD's voice: **a NEW Surface 9** (client onboarding & account) and a rewritten **Surface 2**; **the temp password is gone entirely** — if you built a one-time-password reveal, that screen is replaced by a one-time setup-**URL** reveal with different copy and a different warning; **the change-password screen is gone** and is replaced by Surface 9's account-setup screen, so any Surface-7 state you built for it moves; **the gate's error string is now `setup_required`, not `password_change_required`** (rebind any copy); **eight new actions** on `/api/auth` with three of them **unauthenticated** (they need a token-free fetch path — the real client exposes `callPublic`); **`reset-client-password` is renamed `send-password-reset`** and no longer reveals anything; **the catalog is 29 fields** — `client_ein` at order 105, in the counterparty-identity group; **`create-client` no longer returns a Stripe customer id** (null before agreement is normal, and the console should show that state honestly); **nine template kinds** on Surface 8, not four; and **the login page gains a "Forgot your password?" affordance**. Close with the standing line: if two files in a packet disagree about their version, you are holding a mixed set — say so.

### R33 — `REVERSE_GAPS.md`

Extend entry #3's Disposition cell:

```markdown
**FOLD → three places.** Profile capture landed in Slice 1 (`create-client` takes the full profile incl. `ein`). **Design pass v8.4.2** made the client the authority on their own profile and email of record (`complete-setup` / `update-account`), which closes the *client-side* half of this gap entirely. The remaining ADMIN post-create write path is **FOLD → `v8_4_2_IMPLEMENT.md` § Later, "Slice-2 migration — deferred schema carried from Slice 1", item 3** — `update-client`, admin-only on `/api/auth`, now with TWO named triggers: the first post-create profile correction, and a **post-setup bounce** (the admin cannot retarget a completed account's address by design, so the Slice-1 interim is deliberately out-of-band while the bounce webhook tells him immediately).
```

### R34 — `assets/docs/CONTRACT_PAYMENTS.md`

(a) Key Architectural Decisions item 2 — append: `Client onboarding is a **setup link**, never a credential (design pass v8.4.2): an application-owned 12-day hashed single-use token, a last-name check at redemption, then a seconds-lived Supabase magiclink; the client then owns their email of record, password, profile and EIN. Supabase's global email-OTP expiry is never raised.`

(b) Key Architectural Decisions item 3 — replace `one Customer per client;` with `one Customer per client, created at the \`agree\` flip (not at client creation);`.

(c) Data Model — the **clients** bullet gains: `plus the onboarding/auth-token columns (\`ein\`, the two hashed token pairs, the cadence stamps, \`setup_completed_at\`, \`email_bounce_at\`) — the console's onboarding state is COMPUTED from them, never stored`; the **email_log** bullet gains `\`svix_id\` (webhook idempotency, unique-indexed)`.

(d) API Surface — `Nine function files` → `Ten function files`; the `auth` bullet is replaced with the twelve-action list; a new `webhook` bullet is added noting it is authored in Slice 1 for Resend and joined by Stripe in Slice 3, using Vercel's Web-standard `fetch` export for raw-body access; and the tenant-scoping paragraph gains `Three actions are deliberately UNAUTHENTICATED — \`redeem-setup\`, \`request-password-reset\`, \`redeem-password-reset\` — each writing at most two columns on a row matched by an unguessable token or an email, with \`request-password-reset\` returning \`200 {ok:true}\` unconditionally (account-enumeration posture).`

(e) Email Architecture "Sends in the flow" — insert at the head of the list: `the client setup link + its day-8 reminder + the setup-complete welcome, the password-reset link, and the admin's onboarding alerts (expired · bounced · identity-check burned),`.

(f) The two as-built lines Phase 1.4 already owns (line 194's "pretty REST paths rewrite to `?_action=`" and line 196's "full 10-route rewrite table") keep their existing correction; add to the same commit that line 196's `three of the nine files exist so far` becomes `three of the ten files exist so far`.

(g) Things That Look Like Bugs But Aren't — append: `3. A client with \`stripe_customer_id: null\` is NOT a half-created row — the Stripe Customer is created at the \`agree\` flip, so null is the correct state for every client before agreement (design pass v8.4.2).`

### R35 — `v8_4_1_DESIGN_PASS_NOTIFICATIONS.md` — the two mandated amendments

(a) Replace `N1`'s body (the paragraph beginning `Slice 1 sends exactly four template kinds:`) with:

```markdown
Slice 1 sends **nine** template kinds. Four are the negotiation layer designed in this pass: **`invite`** (transactional, on `open-to-client`), **`change_review`** (the per-session digest — the only recurring negotiation email), **`contract_agreed`** (transactional, to the admin, on the flip to `agreed`), and **`contract_agreed_client`** (transactional, to the client, on the same flip). Five are the auth/onboarding layer added by **design pass v8.4.2**, which AMENDS this decision: **`client_setup`** (the 12-day setup link), **`client_setup_reminder`** (the day-8 firmer re-send), **`setup_complete`** (the welcome that proves the client's chosen address receives mail), **`password_reset`** (self-service recovery), and **`client_setup_alert`** (admin-facing: expired · bounced · identity-check burned). **The "no fifth channel" rule stands and always meant this**: there is no in-app notification centre, no unread badge, no toast stack, and no recurring cadence beyond the per-session digest and the onboarding cadence — the brief's KILL list is untouched. *Rationale*: goal 1 (one polished platform, boring underneath) and the brief's own line that flags + email are the entire coordination mechanism — coordination gaps are closed by making these emails say the right things at the right moments, never by inventing a channel. *(Goals 1, 3.)*
```

(b) Replace the `§4` bullet `- **Forgot-password / auth emails.** The zero-auth-email design is locked (decision 3); the recovery path is \`reset-client-password\`, out-of-band by design.` with:

```markdown
- **Forgot-password / auth emails — SUPERSEDED by design pass v8.4.2, which designs them in full.** This bullet was written against locked decision 3's temp-password onboarding; that decision is amended, the temp password is gone, and self-service password reset ships. The five auth-flow templates (`client_setup`, `client_setup_reminder`, `setup_complete`, `password_reset`, `client_setup_alert`) are specified in `v8_4_2_DESIGN_PASS_ONBOARDING.md` §1 N16 and §2. Nothing in the notification mechanism changes as a result: they are transactional sends through the same transport, they never join `DIGEST_EVENTS`, and the digest's own counts (15/9/13) are untouched.
```

---

## §4 Explicitly out of scope — deliberately not designed here, with reasons

- **`update-client` (the admin's post-create profile write path).** Named, tracked, and deferred to Slice 2 with two triggers (**R23**a). This pass makes the *client* the authority on their own profile, which closes the half that was actually blocking; the admin's half has a real but narrow trigger (a post-setup bounce), a working out-of-band answer (the operator has the phone, and the webhook tells him within seconds), and a schema-free implementation, so folding it now would grow this pass's surface for a case the design already surfaces loudly.
- **Passkey enrollment as built code.** Designed and placed (**N15**, §2.7); shipped in Slice 4 behind two hard preconditions. Slice 1 leaves no dead code and no feature flag — the surface that will host it exists for independent reasons.
- **SMS/phone OTP, magic-link-only sign-in, and a login METHOD menu.** All three are natively addable later against the same identity with no migration (`signInWithOtp` is a different verb, not a different account), and none is needed for a closed two-party portal. Adding a method costs a per-channel provider setup and, for SMS, ~6¢ per login against a goal-7 free-tier posture.
- **`email.complained`, `email.delivered`, and every other Resend event.** One event, one handler, one column. `complained` is the obvious second (a spam complaint is a deliverability fact worth acting on) and is named here so its later addition is a fold rather than a discovery; `delivered` changes no decision the admin makes; `opened` must never be wired to anything (research §6).
- **Rate-limiting `request-password-reset` per source IP.** The per-client 15-minute throttle bounds the mailbomb, the client book bounds the aggregate, and an IP counter needs state this design deliberately does not create. If Resend's quota is ever actually approached, the fold is one column, not a redesign.
- **Admin self-service password reset.** Sean owns the Supabase dashboard; keeping the unauthenticated path scoped to `clients` rows is a real reduction in attack surface, not an omission.
- **Multi-user client organisations** (several people at the client's company with their own logins). One `clients` row is one login by construction today; changing that touches tenancy, the review flags' two-party model, and the signature record. It is a genuine future initiative, not a gap in this one.
- **Deep links in the auth emails** (straight to a specific job). Same disposition as the notification pass's `§4`: every email here links to `/setup`, `/reset`, or the app root, and no copy promises more.
- **Deleting or deactivating a client.** No path exists today and none is designed here; `clients.auth_user_id` and `jobs.client_id` are both `on delete restrict`, so the question is a real one with real ledger consequences and it belongs to whichever slice first needs it.

---

## §5 Needs-verify probes — flag-don't-assert, each with a named live checkpoint

1. **`generateLink({ type: 'magiclink', email })` issuing for an existing user while `disable_signup` is on.** Documented as generating rather than sending; the interaction with disabled signups is not stated. **Checkpoint: Phase 1.1's V4, the first live redemption against the dev preview.** Fallback: if it refuses, `type: 'recovery'` produces an equally usable seconds-lived link for an existing user.
2. **`action_link` establishing a session when handed to the browser from a server handler.** **Checkpoint: the same V4, plus §C's browser lap.** Fallback is already built into the response shape: `redeem-*` also returns `token_hash` for `POST /auth/v1/verify { type: 'magiclink', token_hash }`.
3. **`updateUserById({ email, email_confirm: true })` applying the address change with no confirmation round-trip.** The reference says "Changes are applied directly without confirmation flows" but does not state the combination. **Checkpoint: Phase 1.1's V6 email change — assert the new address signs in and `auth.users.email` moved.** Fallback: a follow-up `updateUserById(id, { email_confirm: true })`.
4. **`last_sign_in_at` present on `auth.admin.listUsers()` rows and `getUserById()`.** **Checkpoint: Phase 1.1's V8 console read, with a real user who has signed in.** Fallback: the console renders "sign-in history unavailable" rather than a wrong claim.
5. **Vercel's Web-standard `fetch` export coexisting with `(req, res)` handlers in the same `api/` tree, and `request.text()` returning a byte-exact raw body.** Both forms are documented per-file; the coexistence and the byte-exactness are what must be seen. **Checkpoint: §1.4.h's hand-signed POST, BEFORE any live webhook endpoint is registered.** Fallback, in order: move `webhook.ts` to a `Request`-signature `export function POST`, or verify against a canonicalised body with Resend's own SDK (which would cost the zero-dependency rule and must be a deliberate call, not a drift).
6. **Resend's webhook `data.email_id` equalling the `id` its send API returns.** This join is what recovers `client_id`, so a mismatch silently degrades every bounce to an unattributed log row. **Checkpoint: §1.4.h — a deliberate send to a known-invalid address, then read the resulting `email_log` row.**
7. **The `svix-signature` header format and the five-minute tolerance in Resend's actual deliveries.** The scheme is documented by Svix; what Resend emits is what must be seen once. **Checkpoint: the first live delivery — log the raw headers once, then remove the logging.**
8. **Whether an admin-API password update revokes existing refresh tokens.** Already probe 12 in the roster; this design orders the reset's password write BEFORE `generateLink` so the returned link survives either answer. **Checkpoint: §C's browser lap — sign in on a second browser profile, run a reset, observe.**
9. **Whether `auth.admin.createUser` accepts `email_confirm: true` with an ordinary password and no other side effects at scale.** Shipped behaviour is assumed from the Slice-0 landmine ledger; the new thing is only that the password is discarded. **Checkpoint: Phase 1.1's V2 — assert the created user is confirmed and that `signInWithPassword` with any guess fails.**
10. **Passkey API drift** — method names, the client flag, and the supabase-js floor, on an API the vendor labels experimental. **Checkpoint: Slice-4 detailing, against live docs.**
11. **Whether the passkey RP ID is settable or derived from the browser origin.** The decisive fact for whether enrollment may ever happen on a preview host; getting it wrong strands every credential. **Checkpoint: Slice-4 detailing, BEFORE a single enrollment.**
12. **Google Places' `Referer` behaviour on the setup page.** The design strips the token from the URL before the profile step renders and sets `no-referrer`; that both belt and braces hold is one browser observation. **Checkpoint: §C's browser lap, network panel, one address lookup.**

---

**Exit check**: every item in the charge has a designed answer with no TBD and no either/or — (1) `create-client` → N1 · §2.2 · R14; (2) token issue/storage/expiry/single-use/re-issue/revocation → N2 · R13 · R15; (3) the setup email and the copy-the-link affordance → N16 · R11 · R27b; (4) redemption, the URL shape, the surname challenge, all four failure modes, the guess limit, and the magic-link exchange → N2 · N3 · §2.3 · R14; (5) the account-setup screen, email-of-record semantics, password, profile, EIN's home justified against the catalog, and all five `clients.email` downstream consequences stated explicitly including the no-re-seed rule → N5 · N6 · N7 · §2.4 · R9 · R30; (6) forgot-password end to end with its enumeration posture, throttle, token, email, screen and session handling → N8 · §2.5 · R14; (7) passkeys as a post-login offer and their placement relative to Slice 1's gate → N15 · §2.7 · R23b; (8) the 8/12-day cadence, where it runs, what it queries, its three no-double-send guarantees and its E9-parallel dev-testability posture → N11 · R19; (9) the Resend webhook — events, home, `svix-id` idempotency, signature verification, and what the admin sees → N12 · R20; (10) `must_change_password` decided as a rename with the full consequence carried → N4 · R8 · R18 · R21 · R22 · R25; (11) the Stripe relocation and what a null `stripe_customer_id` means at every stage → N15 · R17 · R14's probe change; (12) every console state including has-ever-signed-in → N14 · §2.8 · R27b. Every new error string is in the canonical error table with a status and a live producer (R5); every new template has a `template_key` in the pinned set and N1 is amended with the new total (N16 · R35); no new event type is introduced and the counts 15/9/13 are explicitly preserved (N17); the four action inventories end up naming the same twelve `/api/auth` actions (R4b · R14 · R29a · R31e). Nothing above is deferred without a named reason in §4, and no alternative is left open anywhere in this document.
