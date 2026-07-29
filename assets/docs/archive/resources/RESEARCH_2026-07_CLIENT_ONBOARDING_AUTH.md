# Research memo — Client onboarding, account self-service & email-event reliability (verified 2026-07-29)

Standing record for the contract-payments v8 client-onboarding design pass (`v8_4_2_DESIGN_PASS_ONBOARDING.md`). Written to be lifted whole by any project on the same stack — **rooted-joy is the named second consumer** (its `RESEARCH_2026-07_AUTH_MENU.md` and `RESEARCH_2026-07_PASSKEY_PROVIDERS.md` are the companion memos; this one covers the *onboarding and recovery* half neither of them does).

**Driven by Sean's 2026-07-29 direction**: the admin should never be the bottleneck on a client getting into the platform, a client must be able to reset their own login while he is asleep, and a link that expires in 24 hours is out of step with how real people answer mail ("I just got an appointment link from the MA DMV and it lasted a week").

---

## 1. The problem shape — name it correctly or you solve the wrong thing. HIGH confidence

In Supabase Auth (and every email-identity system), **the login identity IS the email address**. That single fact generates the whole problem class:

- A mistyped address at account-creation time does not merely bounce a message — it keys the account to an address the human does not own, permanently, with no self-service path back.
- The failure is invisible on the sending side: no bounce arrives for a *valid but wrong* address (a real mailbox belonging to someone else, or a typo that happens to resolve).
- Therefore **the correction path must belong to the person, not to the operator** — the client sets their own address of record once inside, and the admin's typed value is only a starting value.
- Corollary, and the one that saves the most build: if the client owns their address of record, the operator's initial typo stops being a defect class at all. It becomes a delivery problem with a known human fallback (the operator already has a correspondence channel — that is how they got the address in the first place).

**Design consequence adopted:** onboarding delivers a *setup link*, not a credential. The client authenticates once via the link, then chooses their email of record, their password and/or passkey, and completes their profile. Nothing the operator typed is load-bearing.

---

## 2. Supabase auth links — the mechanism and its one hard constraint. HIGH confidence

### 2a. `auth.admin.generateLink()` generates but does NOT send

- "Generates email links and OTPs to be sent via a custom email provider… **this function will not send links or OTPs to the end user**. This function is for custom admin functionality." ([reference](https://supabase.com/docs/reference/javascript/auth-admin-generatelink))
- Link types: `invite` · `magiclink` · `recovery` · `signup` · `email_change` (two variants: `email_change_current`, `email_change_new`).
- **This is what preserves a "zero platform-mailer emails" posture while still shipping real auth flows** — the link is returned to your server, and *you* decide whether/how to deliver it. Nothing is sent on your behalf.

### 2b. The expiry cap — the constraint that shapes the whole design

- Dashboard maximum for Email OTP expiration is **86 400 s (24 h)**. Above that is "strongly discouraged and can only be set via the Management API" ([discussion](https://github.com/orgs/supabase/discussions/26330)).
- **It is a single global setting.** The same value governs magic links, signup confirmation, password recovery, email change and invitation links alike ([passwordless guide](https://supabase.com/docs/guides/auth/auth-email-passwordless)). There is no per-link-type lifetime.
- So "we need a 12-day setup link" cannot be met by raising the setting: it would also put 12-day **password-reset** links into inboxes, which is a materially worse security posture in exchange for a UX win on a different flow.

### 2c. The composition that resolves it — **the reusable pattern in this memo**

> **Carry the long life in your own token; borrow the platform's link only at the moment of redemption.**

- Issue an application-owned token (random, stored **hashed**, with its own `expires_at`, `used_at`, and an `issued_to` scope). Its lifetime is yours to choose — 7 days, 12 days, whatever the human context needs.
- Put *that* token in the email. It is inert on its own: redeeming it requires hitting your endpoint.
- On redemption, verify the token (plus any second factor — see §5), then call `generateLink({ type: 'magiclink', email })` and hand the browser the returned `action_link`. That platform link lives **seconds**, entirely inside a single request/redirect.
- Result: the 24 h cap never applies to anything a human holds, the global setting stays at a secure default for genuine recovery links, and revocation/re-issue/single-use are all yours to enforce precisely.
- Cost: two additive columns (or one small table) and one redemption endpoint. That is the entire price.

**This pattern applies unchanged to password reset**, which is otherwise the flow most damaged by a 24 h cap (a reset link that dies before the person opens their laptop the next morning is a support ticket, every time).

---

## 3. Multi-method login coexistence — native, no migration. HIGH confidence

Carried forward from `rooted-joy/…/RESEARCH_2026-07_AUTH_MENU.md` (verified 2026-07-21) and re-confirmed against current docs:

- "A user with an email or phone identity will be able to sign in with either a password or passwordless method (e.g. use a one-time password (OTP) or magic link)" — password, magic link and email OTP are **different verbs against the same identity**, not different accounts.
- Magic link and email OTP are the *same* `signInWithOtp({ email })` call; the **email template** decides what the human receives (`{{ .ConfirmationURL }}` = link, `{{ .Token }}` = code; one template can carry both).
- Set **`shouldCreateUser: false`** on every OTP/magic-link call in a closed portal — otherwise a stranger's address silently mints a ghost account.
- Adding methods later is not a migration. Nothing chosen at launch forecloses anything.

---

## 4. Passkeys — real, shipping, and **not** a bootstrap mechanism. HIGH confidence

- Status: **experimental/beta** — "Passkey support is experimental. The API may change without notice." ([guide](https://supabase.com/docs/guides/auth/passkeys))
- Requires `@supabase/supabase-js` **≥ 2.105.0** plus an explicit client flag: `{ auth: { experimental: { passkey: true } } }`.
- Methods: `registerPasskey()` · `signInWithPasskey()` (discoverable credential) · `passkey.list()` / `.update()` / `.delete()`.
- **The constraint that decides architecture:** "Registering a passkey requires an existing, confirmed, non-anonymous user." A passkey can never be how someone first gets in — it is always an enhancement offered *after* a successful sign-in.
- **The RP-ID trap — this is the expensive mistake:** the Relying Party ID is cryptographically bound into every registered credential, and "changing the RP ID makes every existing passkey unusable for sign-in." RP ID is the **bare domain**, no scheme/port/path. Pin it to the final production domain *before a single enrollment*, and never enroll against a staging host that will not survive.
- Conditional UI (passkey autofill) was not yet shipped as of the 2026-07-21 survey; the launch experience is an explicit "Sign in with Face ID / Touch ID" button — arguably clearer for non-technical users anyway.

**Terminology hazard worth pinning in any document that touches both:** a one-time *code* mailed to a user is **not** a passkey. WebAuthn passkeys are device-bound credentials. Keep the words apart in copy, in schema, and in conversation — they collide constantly and the resulting spec is unreadable.

---

## 5. Identity assurance — set the bar where the stack can actually reach. Sean's call, 2026-07-29

Recorded because it is a *decision*, not a finding, and it will otherwise be re-litigated by every reviewer:

- There is **no way to validate a human's real-world identity on this stack** before they have an account. Knowledge-based checks against data already in the record (business name, phone, address) are not secrets — they are usually on the client's public website — and would create the only unauthenticated write path in the system.
- The comparison that settles it: DocuSign mails legally-binding documents to an address someone typed, too. A one-time link plus a light second factor (surname) sent to a business contact is **proportionate to the actual threat**, and the bad-actor payoff is self-defeating — negotiating someone else's contract or paying someone else's invoice.
- Real identity assurance would require either a third-party KYC vendor or wallet-based credentials; neither is on this stack, and neither is warranted at solo-operator scale.
- **The operator is the strongest authenticator available** and already knows their clients personally. Recovery therefore routes through re-issue, not interrogation.

---

## 6. Email events — which signals are trustworthy. MIXED confidence, and the mix is the point

Full Resend webhook catalogue ([event types](https://resend.com/docs/dashboard/webhooks/event-types)):

| Event | Meaning | Trust |
|---|---|---|
| `email.sent` | API accepted, delivery attempted | HIGH |
| `email.delivered` | Recipient's mail server accepted it | HIGH |
| `email.bounced` | Recipient's server **permanently** rejected it | HIGH |
| `email.delivery_delayed` | Temporary failure (full mailbox, server issue) | HIGH |
| `email.failed` | Send failed (invalid recipient, quota) | HIGH |
| `email.complained` | Marked as spam by the recipient | HIGH |
| `email.suppressed` / `suppression.added` / `suppression.removed` | Suppression-list movement | HIGH |
| `email.scheduled` · `email.received` | Scheduling / inbound receipt | HIGH |
| `email.opened` | Tracking pixel fetched | **LOW — see below** |
| `email.clicked` | Tracked link followed | MEDIUM |
| `domain.*` · `contact.*` | Resource lifecycle | HIGH |

**Why `email.opened` must never be a trigger** — it fails in *both* directions:

- **False positives:** Apple Mail Privacy Protection pre-fetches remote images, reporting an open the human never made. Resend's own guidance is to "treat open rates as directional, not exact" ([open & click tracking](https://resend.com/blog/open-and-click-tracking)).
- **False negatives:** any client with images disabled reads the message and reports nothing at all.
- So "not opened after N days" cannot distinguish *never saw it* from *reads mail with images off* — and building an escalation on that distinction produces confident, wrong nudges.

**The rule this yields:** trigger automation on **facts you own in your own database** (did they complete setup?), and use email events as *supporting context* in the operator's view. Delivery and bounce are trustworthy enough to act on directly; opens are decoration.

Operational notes: open/click tracking must be **enabled per sending domain** before those events fire at all; webhook deliveries carry a `svix-id` header that is unique per event delivery — **key your handler's idempotency on it**, because redelivery is normal, not exceptional ([webhooks intro](https://resend.com/docs/dashboard/webhooks/introduction)).

---

## 7. What contract-payments adopted (2026-07-29) — the worked application

- **Setup-link onboarding** replaces the one-time temp-password reveal. The admin receives a link; the platform mails it through the project's own Resend transport (so the standing BCC, in-repo templates and the `email_log` row all apply); the admin may equally paste it into an existing correspondence thread.
- **Application-owned tokens throughout**: setup token **12 days**, reset token **7 days**; both stored hashed, single-use, invalidated on use or re-issue; both redeemed for a seconds-lived `magiclink`. Supabase's global expiry setting stays at a secure default and is never raised.
- **Surname as the second factor at redemption** — light, memorable, and proportionate per §5.
- **The client owns their account**: email of record, password and/or passkey, name, business, EIN and profile are all set by them at setup, with an explicit confirmation that the chosen address receives all future correspondence.
- **Reminder cadence triggers on `setup_completed_at IS NULL`** — day 8 an automatic firmer re-send, day 12 the operator is notified and the token expires (re-issue is one click). A `email.bounced` webhook flags a wrong address to the operator **immediately**, rather than waiting out the cadence.
- **Passkeys** are offered post-login only, per §4, with RP ID pinned to the production apex before any enrollment.

---

## 8. Open probes — flag-don't-assert, each with a named checkpoint

1. **`generateLink` under `disable_signup`** — confirm `type: 'magiclink'` still issues for an *existing* user when signups are disabled. Checkpoint: first live redemption against the dev preview.
2. **`action_link` redirect semantics from a server handler** — confirm handing the browser a server-obtained `action_link` establishes the session cleanly (vs needing `verifyOtp` with `hashed_token` server-side). Checkpoint: the same first redemption; the `verifyOtp` path is the specced fallback.
3. **`last_sign_in_at` availability via `auth.admin.listUsers()`** — the field backing any "has this person ever signed in?" console signal. Checkpoint: first admin list read with a real user.
4. **Per-domain open/click tracking toggle** — must be on before `email.opened`/`email.clicked` fire; verify in the Resend dashboard before relying on either as context.
5. **Passkey API drift** — the surface is explicitly experimental; re-verify method names and the client flag against live docs before writing enrollment code, and pin the supabase-js version.

---

*Sources: [generateLink reference](https://supabase.com/docs/reference/javascript/auth-admin-generatelink) · [passwordless email logins](https://supabase.com/docs/guides/auth/auth-email-passwordless) · [OTP expiry discussion](https://github.com/orgs/supabase/discussions/26330) · [Supabase passkeys guide](https://supabase.com/docs/guides/auth/passkeys) · [Resend webhook event types](https://resend.com/docs/dashboard/webhooks/event-types) · [Resend webhooks introduction](https://resend.com/docs/dashboard/webhooks/introduction) · [Resend open & click tracking](https://resend.com/blog/open-and-click-tracking) · companion memos in `rooted-joy/assets/docs/archive/resources/`.*
