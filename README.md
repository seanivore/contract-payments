# Contract Payments

A contract-and-payments platform for freelance work: negotiate a contract as structured data, sign it, and collect milestone payments through Stripe. This repo holds the current rebuild (v8). Its `legacy/` folder holds the code of the version that shipped before it, and a working demo of it.

  - **Try the demo**: [product.august.style/contract-payments/prototype](https://product.august.style/contract-payments/prototype). Stripe runs in test mode, and the test cards are shown on the page.
  - **Status**: v8's foundation (Slice 0) is shipped. Slices 1–4, the product features, are specified and not built.

## What's Built

  + **v1–v6** (shipped, retired)
    - A React client portal where a client signs a contract and pays. A real client used it.
    - The code that ran in production: [`legacy/v6-production/`](legacy/v6-production/).
    - A working demo with a fictional client: [`legacy/portfolio-demo/`](legacy/portfolio-demo/).
  + **v8, this rebuild** (in progress)
    - Live: infrastructure, auth, the database schema, deployment, email sending and receiving, and Google OAuth. Admin login works at `dev.contract.august.style`.
    - Specified, not built: negotiation, document signing, payments, and go-live.

## The Arc

  - **v1–v6** stored each job as JSON in git and moved state through GitHub Actions. It worked, and it was clear early that git as a database wouldn't scale.
  - **v7** was a plan to migrate off those patterns in place. It was written and gap-reviewed, then deliberately not run, because a clean rebuild beat a careful migration. See [`legacy/`](legacy/).
  - **v8** is that rebuild: a vanilla front end with no build step, TypeScript Vercel functions, and Supabase. React was dropped because it turned every iterative design change into a debugging session.

## How v8 Is Designed

  - **Negotiation as data.** Every contract term is a field. Either party can change one, and each change waits for the other to approve, counter, or reject. Approve is a bare click.
  - **A revert transition.** Eight job states and nine transitions. The ninth sends a job back to negotiating when anything changes after both parties agreed, so a signed contract always reflects joint assent.
  - **Locked-down data.** Supabase Postgres with row-level security on and zero policies. Every read and write goes through `/api` with the secret key, after the caller's token is verified.
  - **A cron-only production branch.** `main` deploys only a health endpoint and a landing page. Vercel runs crons only on production, and the daily call keeps the free-tier database from pausing.

## Repo Layout

```
contract-payments/
├── api/              # TypeScript Vercel functions
├── assets/
│   ├── css/, js/     # Vanilla front end
│   └── docs/         # Architecture, goals, and the versioned planning archive
├── supabase/         # Config and SQL migrations
├── legacy/           # v1–v7: the code that ran, the demo, the v7 plan, and the story
│   ├── v6-production/  # The v6 code that ran in production
│   ├── portfolio-demo/ # A working v6 demo with a fictional client
│   └── v7-plan/        # The v7 plan, written and not run
├── index.html
└── vercel.json       # Rewrites and the health cron
```

## Running It

  - **v8** has no build step. `npm ci && npx tsc --noEmit` type-checks the functions. It runs on Vercel against Supabase, Stripe, Google, and Resend credentials, so it is verified on the deployed dev preview, not on localhost.
  - **The demo** runs locally with Stripe test keys. See [`legacy/portfolio-demo/README.md`](legacy/portfolio-demo/README.md).

## Documentation

| Document                                                          | What it is                        |
| ----------------------------------------------------------------- | --------------------------------- |
| [Architecture](assets/docs/CONTRACT_PAYMENTS.md)                  | The living technical reference    |
| [Goals](assets/docs/GOALS.md)                                     | What the build is for             |
| [Slice 0 build report](assets/docs/archive/v8_2/v8_2_0_SLICE0_BUILD_REPORT.md) | What shipped, as built |
| [Design funnel, round 1](assets/docs/archive/resources/design/funnel_round1/) | Ten component sheets |

## License

All rights reserved.

## About

Contract Payments is built by Sean August Horvath ([august.style](https://august.style)) to run client contracts and payments from one self-owned tool.
