# Contract Payments — keep-alive production branch

This `main` branch is **infrastructure only**. It exists to run one daily cron (`/api/health`) that keeps the Supabase free-tier database warm through the whole build-and-debug arc — a deliberate day-one keep-alive (per `DEV_RULES` v4.10.0: build-protecting infrastructure activates first, not at its "proper" phase).

- **No application front end ships here.** The full platform lives on `dev` and promotes to `main` at go-live (Slice 4); this deploy carries only the health function, a static landing, and the build config.
- The cron is defined in `vercel.json` (`0 9 * * *`). Vercel fires it on the **production** deployment (crons don't run on preview), auto-sends the `CRON_SECRET` bearer, and `api/health.ts` verifies it before a lightweight DB read — which is what keeps the DB from its ~7-day free-tier freeze.
- Full architecture + current status live on `dev`: `assets/docs/CONTRACT_PAYMENTS.md`.

Nothing else is deployed to production until the Slice-4 go-live, when `main` is force-set to `dev`.
