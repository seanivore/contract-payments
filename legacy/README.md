# Legacy: Contract Payments v1–v7

Before the v8 rebuild in this repo's root, the platform shipped six versions under the name `freelance-payments`. A seventh was planned, reviewed, and deliberately not run. This folder keeps the parts worth seeing. The old repo history stays private, because it held a real client's data. The final code is published in `v6-production/`.

## What's Here

  - `v6-production/`: the code that ran in production; start here. It's the final production commit as files, with client records, personal details, and live keys removed. Its [README](v6-production/README.md) says where to look.
  - `portfolio-demo/`: a working rebuild of the v6 client portal, with a fictional client and Stripe in test mode. Try it at [product.august.style/contract-payments/prototype](https://product.august.style/contract-payments/prototype). Its README explains how it works.
  - `v7-plan/`: the v7 migration plan, its handoff, its review prompts, and its kickoff note, copied as written.
  - The v6 architecture document stays where it was: [`../assets/docs/archive/v6_1/PAYMENTS_PLATFORM.md`](../assets/docs/archive/v6_1/PAYMENTS_PLATFORM.md).

## The Arc

  + **v1–v6 shipped.**
    - A React 19, TypeScript, and Vite client portal where a client signs a contract, reviews an invoice, and pays through embedded Stripe Checkout.
    - Job state lived as JSON in the repo, written back by GitHub Actions on batched exit events. A client's progress was a set of timestamps (the "FluxGate"), so they could leave and resume at any step.
    - Contracts and invoices rendered from Google Docs templates to PDF.
    - A real client signed and paid through it.
  + **v7 was planned and not executed.**
    - It would have migrated off React, git-as-database, GitHub Pages, and two duplicated repos.
    - It locked four decisions: a vanilla rewrite, Supabase Postgres, publishing the Google OAuth app to production, and keeping Google Docs for PDFs.
    - Its first slice was written to executable depth and gap-reviewed, with a 13-entry landmines ledger.
    - It was shelved because a clean rebuild beat a careful migration.
  + **v8 is the rebuild** in the [repo root](../README.md).
    - Version numbers continue from the old platform.

## A Note on Versions

The v6 document says React 18. The code was React 19 (see `portfolio-demo/package.json`). The document is a sealed copy, so it stays as written.
