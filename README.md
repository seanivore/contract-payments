# Contract Payments

**A self-hosted contract-and-payments platform: create clients, negotiate contracts, e-sign, and collect milestone payments — all at `contract.august.style`.**

---

## What Makes This Special

  + **Contract negotiation built in** — admin and client edit the same contract details with change tracking and per-party review flags until both agree; no email ping-pong of redlined docs.
  + **Client-grade PDFs from Google Docs templates** — contracts, invoices, and balance statements render from real designed templates, not HTML-to-PDF approximations.
  + **Payments as requested, not as pre-built catalog** — flexible milestone schedule per job; each payment request becomes a Stripe checkout session on demand, with the database as the single source of truth.
  + **One tool, no jumping** — client accounts, contracts, signatures, invoicing emails, and payment tracking all happen inside the platform.

---

## Quick Start

```bash
# Clone the repository
git clone git@github.com:seanivore/contract-payments.git
cd contract-payments

# No build step — vanilla frontend + Vercel functions.
# Verification happens on the deployed dev preview, not localhost (see DEV_RULES).
git checkout dev && git push origin dev   # → Vercel preview deploy
```

---

## Key Features

  + **Admin console** — create clients (their login is provisioned automatically), author contract details, activate signing, request payments, mark projects complete.
  + **Client portal** — log in, fill in missing contract details, review flagged changes, sign the contract, pay through Stripe.
  + **Automated documents** — invoice and signed-contract PDFs generated from Google Docs templates and emailed via Resend from `sean@contract.august.style` (replies received through Cloudflare Email Routing).
  + **Payment lifecycle** — date-triggered reminders and completion-triggered requests; Stripe receipts on payment; balance always computed, never stored stale.

---

## Project Structure

```
contract-payments/
├── api/                  # TypeScript Vercel functions (?_action= consolidated)
├── assets/
│   └── docs/             # CONTRACT_PAYMENTS.md (architecture) + archive/ (versioned planning)
├── public assets (html/css/js)   # Vanilla frontend — admin console + client portal
├── supabase/             # CLI-managed config + SQL migrations
└── vercel.json           # Rewrites, headers, crons
```

**Full documentation**: [assets/docs/CONTRACT_PAYMENTS.md](assets/docs/CONTRACT_PAYMENTS.md)

---

## Documentation

| Document                                                          | Description                                    |
| ----------------------------------------------------------------- | ---------------------------------------------- |
| [Architecture](assets/docs/CONTRACT_PAYMENTS.md)                  | Complete technical reference (living doc)      |
| [Active roadmap](assets/docs/archive/v8_0/v8_0_3_IMPLEMENT.md)    | Current build guide (highest-numbered version) |
| [Agent protocols](.agents/DEV_RULES.md)                           | Cross-project workflow and naming conventions  |

---

## Technology Stack

  + **Frontend**: vanilla HTML/CSS/JS (no framework, no build step)
  + **Backend**: TypeScript Vercel serverless functions (ESM)
  + **Data & auth**: Supabase (Postgres, Auth, Storage)
  + **Payments**: Stripe Elements with Checkout Sessions (`ui_mode: 'elements'`)
  + **Documents**: Google Docs template pipeline → PDF
  + **Email**: Resend (send) + Cloudflare Email Routing (receive) on `contract.august.style`
  + **Infra**: Vercel (dev→preview, main→production) · Cloudflare DNS

---

## Contributing

Solo project — see [.agents/DEV_RULES.md](.agents/DEV_RULES.md) for the working method (exclusively-executable planning, gap-review gate, branch model).

---

## License

All rights reserved.

---

## About

**Contract Payments** was created by *Sean August Horvath* to run client contracts and payments end-to-end from one polished, self-owned tool.

  + [august.style](https://august.style)
