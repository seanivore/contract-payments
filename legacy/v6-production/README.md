# v6: The Code That Ran

This is the client portal that went live on 2026-01-30 and collected a real client's payment through Stripe. It's the final production commit, published as files rather than as a repository.

**Why files and not the repo:** v6 used git as its database. Each client's job record, contract, and signed PDFs were committed to the repo, and GitHub Actions wrote their progress back as commits (48% of the repo's 1,077 commits were bots writing data). The history is client data, so it stays private. Client records, my personal details, and live keys were removed. The code is otherwise exactly as it ran. It's here to read, not to build: the build expects the job data, job manifest, and fonts that were left out.

Keeping private data out of the codebase by design is one of the things the [v8 rebuild](../../README.md) exists to fix. In v8, the database (Supabase, RLS on with zero policies) is reachable only through the API. In v6, a client's job JSON was a static file anyone with the URL could fetch.

## Where to look

- `.github/workflows/` + `.github/scripts/`: the back end. A push runs `admin_push.py`, which syncs a per-job Stripe catalog, renders PDFs from Google Docs, and commits the results. A browser exit event runs `user_exit_events.py`, which writes the client's progress timestamps back into the repo.
- `api/track-event.js`: the bridge from a browser to git. `sendBeacon` batches become a GitHub `workflow_dispatch`.
- `src/App.tsx`: the FluxGate router (it picks the screen from six progress timestamps) and the exit-event buffer.
- `.gitattributes` and `.gitconfig-smart-push.sh`: what it took to share a repo with a bot that commits.
- `assets/docs/uid-xxx-xxx.json`: a blank job record, i.e. one "row".

The [portfolio demo](../portfolio-demo/) is this app with the back end swapped for browser storage, so anyone can click through it. To compare them, run `diff -r v6-production/src portfolio-demo/src` from `legacy/`.
