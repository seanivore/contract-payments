# v8.4.1 Addendum — Testing (the proof catalog: what "working" means, per slice)

**Lockstep version**: bumps with the same-version IMPLEMENT (`~/.agents/protocol/GAP_REVIEW.md` § The documents). **Always in gap-review scope.**
**Companion**: `v8_4_1_IMPLEMENT.md` — the build guide whose phases this catalog proves. Its per-phase Verification blocks run as you go; its **Phase 1.6 is the Slice-1 exit gate and points here**.
**Status**: no testing addendum existed at any prior version — Slice 0's gate lived inline in its build guide. This doc owns the TEST catalog. The Slice-1 gate below is detailed to Slice-0 density: every step is an exact, copy-runnable command (curl with inline key re-sourcing per landmine 25; no bare placeholders).

**Round status (v8.4.1)**: pre-gate. Slice 0 shipped and gate-passed 2026-07-22. Slice 1 is detailed to executable depth and has been through the orchestrator's self-review and the breadth passes; the A/B/C/D gate has NOT run. **Do not build Slice 1 until every angle returns READY TO BUILD.** No code lands in `api/**` or the frontend this round.

## Method (all slices)

- **Verify by driving the real thing** — curls against the deployed dev preview (`dev.contract.august.style`), CLI reads, real emails in a real inbox; never `vercel dev`/localhost, never assumption. (Slice-0 calibration bar: its 7-item gate was proven this way.)
- **Per-phase Verification blocks** live in the IMPLEMENT next to what they verify (run as you go); **the slice exit gate** lives here (run once, end-to-end, before the slice is called shipped).
- **The API is tested WITHOUT the UI first.** Every Slice-1 behavior must pass as a pure curl sequence — the backend ships gate-proven even while CD's front end is still in its sandbox. Browser flows are a second, additive lap once the UI is wired (Phase 1.5).
- **Negative tests are first-class.** Tenant isolation, role gates, and status guards are only real if a test PROVES the rejection (expect the 4xx, assert the body's error string against the canonical error table).
- **Test data hygiene**: gate runs use disposable clients/jobs created by the run itself (the curl sequence mints its own actors); nothing depends on leftover rows, and the run records the ids it minted so a cleanup pass can void/cancel them. The shared dev DB is not wiped.
- **Email proof**: sends are verified in `email_log` AND at a real inbox (Gmail destination); every send also asserts the BCC-to-`sean@august.style` standing rule once per template kind.

## Slice 1 — exit gate (Phase 1.6 points here)

### §A/§B run conventions (read once; every command below assumes them)

- **Run from the repo root** against the literal base `https://dev.contract.august.style` (landmine 16: never the production domain before go-live). `jq` and `curl` required; every step is ONE chained command (landmine 25a: a fenced block is not an atomicity boundary).
- **Two files, two jobs.** `.env.reference` is the durable key record (landmine 25) and **a run NEVER writes to it** — every lookup below is a READ. Gate-run scratch (JWTs, minted actors, captured ids) is written to **`.gate-scratch`** at the repo root, in strip-then-append UPSERT form; the file is gitignored (`.gate-scratch*`) and deliberately per-run — a re-run mints fresh disposable actors and REPLACES the lines. Cleanup deletes the file. Re-sourcing stays inline in every command regardless, because agent tool-calls do not share shell state.
- **`.env.reference` is scope-prefixed**: Vercel-scoped values carry `DEV_` / `PREVIEW_` / `PROD_`, so no name repeats and no lookup is ambiguous. **The gate runs against the deployed dev preview, which Vercel serves from the PREVIEW scope — so every scoped lookup below is `PREVIEW_`** (`PREVIEW_SUPABASE_URL`, `PREVIEW_SUPABASE_SECRET_KEY`, `PREVIEW_STRIPE_SECRET_KEY`, `PREVIEW_RESEND_API_KEY`, `PREVIEW_EMAIL_INBOUND_SECRET`, `PREVIEW_CRON_SECRET`). **Not `DEV_`** — Vercel's DEVELOPMENT scope belongs to `vercel dev` / localhost, which this project never tests against, so it is the one scope that is never exercised. These commands read the database and Stripe DIRECTLY to assert what the deployed app did; they must therefore hold the same values that deployment holds, or they are checking a different backend than the one under test. The two scopes carry identical values today, which is exactly why the wrong choice would go unnoticed until they diverge. Non-scoped values stay bare (`SUPABASE_PUBLISHABLE_KEY`, `ADMIN_EMAIL`, `ADMIN_PASS`, `CLOUDFLARE_ZONE_ID`). Every lookup keeps its non-empty guard.
- **JSON bodies are built with `jq -n --arg`** — never by interpolating sourced values into a quoted JSON string (a password containing `"` would break the body silently).
- **DB asserts** read PostgREST with the secret key (bypasses locked RLS): `curl "$SUPABASE_URL/rest/v1/<table>?<filter>" -H "apikey: $SK" -H "Authorization: Bearer $SK"`.
- **JWT expiry**: Supabase access tokens live ~1h. Any mid-run `401 unauthorized` on a previously-working actor means re-run that actor's mint step (1, 3c, B1) — not a bug.
- **Two sanctioned JWT styles** (stated once): the IMPLEMENT's per-phase Verification blocks re-mint the admin JWT inline per command; this gate mints once per actor and records under `GATE_`. Both are valid and deliberately different — don't "fix" either to match the other.
- **Every wire shape below is PINNED** — the `jobs list` action and its envelope, the `change_review` template key, the `end-session` beacon's home on `/api/auth`, the `agreement` envelope block, and the inbound worker envelope — and each step asserts the pinned form directly. The ONE execution-time verify left in this catalog is the Cloudflare subdomain routing-rules API path (step 14e).

### A. The no-UI lifecycle run (curl-driven, in order, one narrative)

**1. Admin auth** — sign in as admin (password grant against Supabase), capture the JWT; `auth me` → `role: admin`.

```bash
SUPABASE_URL=$(grep -m1 '^PREVIEW_SUPABASE_URL=' .env.reference | cut -d= -f2-); \
PK=$(grep -m1 '^SUPABASE_PUBLISHABLE_KEY=' .env.reference | cut -d= -f2-); \
AE=$(grep -m1 '^ADMIN_EMAIL=' .env.reference | cut -d= -f2-); \
AP=$(grep -m1 '^ADMIN_PASS=' .env.reference | cut -d= -f2-); \
[ -n "$SUPABASE_URL" ] && [ -n "$PK" ] && [ -n "$AE" ] && [ -n "$AP" ] || { echo "FAIL: missing key(s) in .env.reference"; exit 1; }; \
JWT=$(curl -s "$SUPABASE_URL/auth/v1/token?grant_type=password" -H "apikey: $PK" -H 'Content-Type: application/json' \
  -d "$(jq -n --arg e "$AE" --arg p "$AP" '{email:$e,password:$p}')" | jq -r '.access_token'); \
[ -n "$JWT" ] && [ "$JWT" != null ] || { echo "FAIL: admin JWT mint"; exit 1; }; \
{ grep -v '^GATE_ADMIN_JWT=' .gate-scratch 2>/dev/null || true; printf 'GATE_ADMIN_JWT=%s\n' "$JWT"; } > .gate-scratch.tmp && mv .gate-scratch.tmp .gate-scratch; \
ROLE=$(curl -s "https://dev.contract.august.style/api/auth?_action=me" -H "Authorization: Bearer $JWT" | jq -r '.role'); \
[ "$ROLE" = admin ] && echo "PASS step 1: role=admin" || { echo "FAIL step 1: role=$ROLE"; exit 1; }
```

**2. create-client** — full profile → `cus_` id + one-time `temp_password` + `must_change_password: true`; Stripe Customer exists (CLI read); `clients` row complete.

```bash
JWT=$(grep -m1 '^GATE_ADMIN_JWT=' .gate-scratch | cut -d= -f2-); \
CEMAIL="sean@august.style"; \
RESP=$(curl -s -X POST "https://dev.contract.august.style/api/auth?_action=create-client" \
  -H "Authorization: Bearer $JWT" -H 'Content-Type: application/json' \
  -d "$(jq -n --arg e "$CEMAIL" '{name:"Gate Client A", email:$e, business:"Gate Co", title:"Owner", phone:"+1 555 0100",
        address:{line1:"12 Main St", city:"Austin", state:"TX", postal_code:"78701", country:"US"}}')"); \
CUS=$(printf '%s' "$RESP" | jq -r '.client.id'); TMP=$(printf '%s' "$RESP" | jq -r '.temp_password'); \
MCP=$(printf '%s' "$RESP" | jq -r '.must_change_password'); \
[ -n "$CUS" ] && [ "$CUS" != null ] && [ -n "$TMP" ] && [ "$TMP" != null ] || { echo "FAIL step 2: $RESP"; exit 1; }; \
case "$CUS" in cus_*) ;; *) echo "FAIL step 2: id not cus_-prefixed: $CUS"; exit 1;; esac; \
[ "$MCP" = true ] || { echo "FAIL step 2: must_change_password=$MCP"; exit 1; }; \
{ grep -v -e '^GATE_CLIENT_A_ID=' -e '^GATE_CLIENT_A_EMAIL=' -e '^GATE_CLIENT_A_TMP=' .gate-scratch 2>/dev/null || true; \
  printf 'GATE_CLIENT_A_ID=%s\nGATE_CLIENT_A_EMAIL=%s\nGATE_CLIENT_A_TMP=%s\n' "$CUS" "$CEMAIL" "$TMP"; } > .gate-scratch.tmp \
  && mv .gate-scratch.tmp .gate-scratch; \
echo "PASS step 2 (create): $CUS"
```
```bash
# clients row complete + Stripe Customer exists (the PREVIEW_ scope key is the test key — see conventions)
SUPABASE_URL=$(grep -m1 '^PREVIEW_SUPABASE_URL=' .env.reference | cut -d= -f2-); \
SK=$(grep -m1 '^PREVIEW_SUPABASE_SECRET_KEY=' .env.reference | cut -d= -f2-); \
CUS=$(grep -m1 '^GATE_CLIENT_A_ID=' .gate-scratch | cut -d= -f2-); \
ROW=$(curl -s "$SUPABASE_URL/rest/v1/clients?id=eq.$CUS&select=id,name,business,title,email,phone,address,stripe_customer_id,auth_user_id" \
  -H "apikey: $SK" -H "Authorization: Bearer $SK" | jq '.[0]'); \
printf '%s' "$ROW" | jq -e '.name=="Gate Client A" and .business=="Gate Co" and .title=="Owner"
  and .address.city=="Austin" and (.stripe_customer_id|length)>0 and (.auth_user_id|length)>0' >/dev/null \
  || { echo "FAIL step 2 (row): $ROW"; exit 1; }; \
STK=$(grep -m1 '^PREVIEW_STRIPE_SECRET_KEY=' .env.reference | cut -d= -f2-); \
[ -n "$STK" ] || { echo "FAIL step 2: PREVIEW_STRIPE_SECRET_KEY missing from .env.reference"; exit 1; }; \
SCUS=$(printf '%s' "$ROW" | jq -r '.stripe_customer_id'); \
curl -s "https://api.stripe.com/v1/customers/$SCUS" -u "$STK:" | jq -e --arg e "$(grep -m1 '^GATE_CLIENT_A_EMAIL=' .gate-scratch | cut -d= -f2-)" \
  '.id==$ARGS.positional[0] and .email==$e' --args "$SCUS" >/dev/null \
  && echo "PASS step 2 (Stripe): $SCUS" || { echo "FAIL step 2: Stripe customer missing/mismatched"; exit 1; }
```

**3. must-change-password gate (negative)** — client signs in with the temp password; any action except `me`/`change-password` → **403**; `change-password` → flag clears; client re-auth (the curl equivalent of `refreshSession` — the flag lives in the JWT) → actions open.

```bash
# 3a — temp-password sign-in works; a gated action 403s password_change_required; me stays reachable
SUPABASE_URL=$(grep -m1 '^PREVIEW_SUPABASE_URL=' .env.reference | cut -d= -f2-); \
PK=$(grep -m1 '^SUPABASE_PUBLISHABLE_KEY=' .env.reference | cut -d= -f2-); \
CE=$(grep -m1 '^GATE_CLIENT_A_EMAIL=' .gate-scratch | cut -d= -f2-); \
TMP=$(grep -m1 '^GATE_CLIENT_A_TMP=' .gate-scratch | cut -d= -f2-); \
TJWT=$(curl -s "$SUPABASE_URL/auth/v1/token?grant_type=password" -H "apikey: $PK" -H 'Content-Type: application/json' \
  -d "$(jq -n --arg e "$CE" --arg p "$TMP" '{email:$e,password:$p}')" | jq -r '.access_token'); \
[ -n "$TJWT" ] && [ "$TJWT" != null ] || { echo "FAIL 3a: temp-password grant"; exit 1; }; \
R=$(curl -s -w '\n%{http_code}' "https://dev.contract.august.style/api/jobs?_action=get&job_id=job_00000000000000" -H "Authorization: Bearer $TJWT"); \
[ "$(printf '%s' "$R" | tail -1)" = 403 ] && [ "$(printf '%s' "$R" | head -1 | jq -r '.error')" = password_change_required ] \
  || { echo "FAIL 3a: expected 403 password_change_required, got: $R"; exit 1; }; \
curl -s "https://dev.contract.august.style/api/auth?_action=me" -H "Authorization: Bearer $TJWT" | jq -e '.role=="client"' >/dev/null \
  || { echo "FAIL 3a: me not reachable during gate"; exit 1; }; \
{ grep -v '^GATE_CLIENT_A_TMPJWT=' .gate-scratch 2>/dev/null || true; printf 'GATE_CLIENT_A_TMPJWT=%s\n' "$TJWT"; } > .gate-scratch.tmp \
  && mv .gate-scratch.tmp .gate-scratch; echo "PASS 3a"
```
```bash
# 3b — change-password clears the flag; 3c — re-auth with the NEW password (refreshSession equivalent)
TJWT=$(grep -m1 '^GATE_CLIENT_A_TMPJWT=' .gate-scratch | cut -d= -f2-); \
NEWPW=$(openssl rand -base64 18 | tr -d '/+='); [ ${#NEWPW} -ge 12 ] || { echo "FAIL 3b: password mint"; exit 1; }; \
curl -s -X POST "https://dev.contract.august.style/api/auth?_action=change-password" \
  -H "Authorization: Bearer $TJWT" -H 'Content-Type: application/json' \
  -d "$(jq -n --arg p "$NEWPW" '{new_password:$p}')" | jq -e '.ok==true and .must_change_password==false' >/dev/null \
  || { echo "FAIL 3b: change-password"; exit 1; }; \
SUPABASE_URL=$(grep -m1 '^PREVIEW_SUPABASE_URL=' .env.reference | cut -d= -f2-); \
PK=$(grep -m1 '^SUPABASE_PUBLISHABLE_KEY=' .env.reference | cut -d= -f2-); \
CE=$(grep -m1 '^GATE_CLIENT_A_EMAIL=' .gate-scratch | cut -d= -f2-); \
CJWT=$(curl -s "$SUPABASE_URL/auth/v1/token?grant_type=password" -H "apikey: $PK" -H 'Content-Type: application/json' \
  -d "$(jq -n --arg e "$CE" --arg p "$NEWPW" '{email:$e,password:$p}')" | jq -r '.access_token'); \
[ -n "$CJWT" ] && [ "$CJWT" != null ] || { echo "FAIL 3c: re-auth"; exit 1; }; \
{ grep -v -e '^GATE_CLIENT_A_PASS=' -e '^GATE_CLIENT_A_JWT=' .gate-scratch 2>/dev/null || true; \
  printf 'GATE_CLIENT_A_PASS=%s\nGATE_CLIENT_A_JWT=%s\n' "$NEWPW" "$CJWT"; } > .gate-scratch.tmp && mv .gate-scratch.tmp .gate-scratch; \
R=$(curl -s -w '\n%{http_code}' "https://dev.contract.august.style/api/jobs?_action=get&job_id=job_00000000000000" -H "Authorization: Bearer $CJWT"); \
[ "$(printf '%s' "$R" | tail -1)" = 404 ] && [ "$(printf '%s' "$R" | head -1 | jq -r '.error')" = not_found ] \
  && echo "PASS 3b/3c: gate cleared, actions open (bogus id now 404 not_found, not 403)" \
  || { echo "FAIL 3c: expected 404 not_found, got: $R"; exit 1; }
```

**4. list-clients / get-client** — the zero-job client appears immediately with `job_count: 0`.

```bash
JWT=$(grep -m1 '^GATE_ADMIN_JWT=' .gate-scratch | cut -d= -f2-); \
CUS=$(grep -m1 '^GATE_CLIENT_A_ID=' .gate-scratch | cut -d= -f2-); \
curl -s "https://dev.contract.august.style/api/auth?_action=list-clients" -X POST -H "Authorization: Bearer $JWT" \
  | jq -e --arg c "$CUS" '.clients[] | select(.id==$c) | .job_count==0' >/dev/null || { echo "FAIL step 4: not in list w/ job_count 0"; exit 1; }; \
curl -s -X POST "https://dev.contract.august.style/api/auth?_action=get-client" -H "Authorization: Bearer $JWT" \
  -H 'Content-Type: application/json' -d "$(jq -n --arg c "$CUS" '{client_id:$c}')" \
  | jq -e '.client.business=="Gate Co" and (.jobs|length)==0' >/dev/null \
  && echo "PASS step 4" || { echo "FAIL step 4: get-client"; exit 1; }
```

**5. jobs create** — `job_` id minted server-side; `contract_fields` seeded from the catalog (stored + identity + terms — **23 rows**, terms rows seeded WITH their starter defaults, NO projection rows); all **24** `contract_sections` seeded from the library TREE (count + parent assertions + spot-check vs templates addendum §4); `job_created` event; status `draft`.

```bash
JWT=$(grep -m1 '^GATE_ADMIN_JWT=' .gate-scratch | cut -d= -f2-); \
CUS=$(grep -m1 '^GATE_CLIENT_A_ID=' .gate-scratch | cut -d= -f2-); \
RESP=$(curl -s -X POST "https://dev.contract.august.style/api/jobs?_action=create" -H "Authorization: Bearer $JWT" \
  -H 'Content-Type: application/json' -d "$(jq -n --arg c "$CUS" '{client_id:$c, title:"Gate lifecycle job"}')"); \
JOB=$(printf '%s' "$RESP" | jq -r '.job.id'); \
[ -n "$JOB" ] && [ "$JOB" != null ] || { echo "FAIL step 5: $RESP"; exit 1; }; \
case "$JOB" in job_*) ;; *) echo "FAIL step 5: id not job_-prefixed: $JOB"; exit 1;; esac; \
printf '%s' "$RESP" | jq -e '.job.status=="draft"' >/dev/null || { echo "FAIL step 5: status not draft"; exit 1; }; \
{ grep -v '^GATE_JOB_ID=' .gate-scratch 2>/dev/null || true; printf 'GATE_JOB_ID=%s\n' "$JOB"; } > .gate-scratch.tmp \
  && mv .gate-scratch.tmp .gate-scratch; echo "PASS step 5 (create): $JOB"
```
```bash
# seed asserts: 23 field rows (terms WITH defaults) / zero projection rows / 24 sections in the tree /
# §4 tree spot-checks (parent, split bodies, empty `general`) / job_created event
SUPABASE_URL=$(grep -m1 '^PREVIEW_SUPABASE_URL=' .env.reference | cut -d= -f2-); \
SK=$(grep -m1 '^PREVIEW_SUPABASE_SECRET_KEY=' .env.reference | cut -d= -f2-); \
JOB=$(grep -m1 '^GATE_JOB_ID=' .gate-scratch | cut -d= -f2-); \
FK=$(curl -s "$SUPABASE_URL/rest/v1/contract_fields?job_id=eq.$JOB&select=field_key,value" -H "apikey: $SK" -H "Authorization: Bearer $SK"); \
[ "$(printf '%s' "$FK" | jq 'length')" = 23 ] || { echo "FAIL step 5: field seed count != 23: $FK"; exit 1; }; \
printf '%s' "$FK" | jq -e '[.[].field_key] | any(.=="client_email" or .=="project_title" or .=="subtotal" or .=="discount" or .=="total_due") | not' >/dev/null \
  || { echo "FAIL step 5: a projection key got seeded"; exit 1; }; \
printf '%s' "$FK" | jq -e '([.[] | select(.field_key=="net_payment_days")][0].value=="7")
  and ([.[] | select(.field_key=="adjustment_window_days")][0].value=="30")
  and ([.[] | select(.field_key=="late_fee")][0].value=="15000")
  and ([.[] | select(.field_key=="project_scope")][0].value==null)' >/dev/null \
  || { echo "FAIL step 5: terms defaults not seeded (or non-terms not empty)"; exit 1; }; \
SEC=$(curl -s "$SUPABASE_URL/rest/v1/contract_sections?job_id=eq.$JOB&select=section_key,parent_key,position,title,body" -H "apikey: $SK" -H "Authorization: Bearer $SK"); \
[ "$(printf '%s' "$SEC" | jq 'length')" = 24 ] || { echo "FAIL step 5: section seed count != 24"; exit 1; }; \
printf '%s' "$SEC" | jq -e '([.[] | select(.section_key=="services_compensation")][0]
    | .parent_key==null and .position==10 and (.body|contains("orchestration of services")))
  and ([.[] | select(.section_key=="scope")][0]
    | .parent_key=="services_compensation" and .position==10 and .title=="Scope of Work"
      and (.body|contains("The agreed scope of work is:")) and (.body|contains("{{project_scope}}")))
  and ([.[] | select(.section_key=="general")][0] | .parent_key==null and .body=="")
  and ([.[] | select(.section_key=="severability")][0] | .parent_key=="general")
  and ([.[] | select(.section_key=="revisions")][0] | (.body|contains("{{adjustment_window_days}}")))' >/dev/null \
  || { echo "FAIL step 5: tree/bodies do not match templates addendum §4"; exit 1; }; \
curl -s "$SUPABASE_URL/rest/v1/events?job_id=eq.$JOB&type=eq.job_created&select=id" -H "apikey: $SK" -H "Authorization: Bearer $SK" \
  | jq -e 'length==1' >/dev/null && echo "PASS step 5 (seeds)" || { echo "FAIL step 5: job_created event"; exit 1; }
```

**6. draft invisibility (negative)** — the client's `jobs.get` and job list exclude the `draft` job entirely (tenant misses and drafts read as `404 not_found` — existence-hiding, never 403).

```bash
CJWT=$(grep -m1 '^GATE_CLIENT_A_JWT=' .gate-scratch | cut -d= -f2-); \
JOB=$(grep -m1 '^GATE_JOB_ID=' .gate-scratch | cut -d= -f2-); \
R=$(curl -s -w '\n%{http_code}' "https://dev.contract.august.style/api/jobs?_action=get&job_id=$JOB" -H "Authorization: Bearer $CJWT"); \
[ "$(printf '%s' "$R" | tail -1)" = 404 ] && [ "$(printf '%s' "$R" | head -1 | jq -r '.error')" = not_found ] \
  || { echo "FAIL step 6: draft visible to client: $R"; exit 1; }; \
L=$(curl -s "https://dev.contract.august.style/api/jobs?_action=list" -H "Authorization: Bearer $CJWT"); \
printf '%s' "$L" | jq -e '(keys == ["jobs"]) and (.jobs | type == "array")' >/dev/null \
  || { echo "FAIL step 6: list envelope is not the pinned { jobs: [...] }: $L"; exit 1; }; \
[ "$(printf '%s' "$L" | jq --arg j "$JOB" '[.jobs[] | select(.id==$j)] | length')" = 0 ] \
  && echo "PASS step 6 (get 404 + list: pinned envelope, draft hidden)" || { echo "FAIL step 6: draft leaked into client list: $L"; exit 1; }
# `jobs list` — PINNED envelope `{ jobs: [ { id, title, status, total_cents, updated_at } ] }`, newest-
# updated first; client = OWN NON-DRAFT jobs only, admin = ALL jobs with `client_id` added per row (the
# one role-shaped difference in the seam). The client's list is legitimately EMPTY here — the row shape
# itself is asserted at 7b, the first point where the client has a visible row.
```

**7. open-to-client** — `draft → negotiating`; invite email sent (log + inbox; plain login link, NO credential); re-firing on a non-`draft` job → **409 `must_be_draft`**.

```bash
JWT=$(grep -m1 '^GATE_ADMIN_JWT=' .gate-scratch | cut -d= -f2-); \
JOB=$(grep -m1 '^GATE_JOB_ID=' .gate-scratch | cut -d= -f2-); \
CE=$(grep -m1 '^GATE_CLIENT_A_EMAIL=' .gate-scratch | cut -d= -f2-); \
RESP=$(curl -s -X POST "https://dev.contract.august.style/api/jobs?_action=open-to-client" -H "Authorization: Bearer $JWT" \
  -H 'Content-Type: application/json' -d "$(jq -n --arg j "$JOB" '{job_id:$j}')"); \
printf '%s' "$RESP" | jq -e --arg e "$CE" '.ok==true and .status=="negotiating" and .email.to==$e
  and .email.template_key=="invite" and (.email.message_id|length)>0' >/dev/null \
  || { echo "FAIL step 7: $RESP"; exit 1; }; \
SUPABASE_URL=$(grep -m1 '^PREVIEW_SUPABASE_URL=' .env.reference | cut -d= -f2-); \
SK=$(grep -m1 '^PREVIEW_SUPABASE_SECRET_KEY=' .env.reference | cut -d= -f2-); \
curl -s "$SUPABASE_URL/rest/v1/email_log?job_id=eq.$JOB&template_key=eq.invite&direction=eq.out&select=to_addr,message_id" \
  -H "apikey: $SK" -H "Authorization: Bearer $SK" | jq -e --arg e "$CE" 'length==1 and .[0].to_addr==$e' >/dev/null \
  || { echo "FAIL step 7: invite not in email_log"; exit 1; }; \
R=$(curl -s -w '\n%{http_code}' -X POST "https://dev.contract.august.style/api/jobs?_action=open-to-client" -H "Authorization: Bearer $JWT" \
  -H 'Content-Type: application/json' -d "$(jq -n --arg j "$JOB" '{job_id:$j}')"); \
[ "$(printf '%s' "$R" | tail -1)" = 409 ] && [ "$(printf '%s' "$R" | head -1 | jq -r '.error')" = must_be_draft ] \
  && echo "PASS step 7" || { echo "FAIL step 7: re-fire expected 409 must_be_draft, got: $R"; exit 1; }
# Inbox half (BATCHED Sean checkpoint, once at gate end): the invite arrived at the +cpgate Gmail inbox,
# renders acceptably, carries a plain login link and NO password (the temp password is GATE_CLIENT_A_TMP —
# it must appear nowhere), and the BCC copy landed at sean@august.style (standing transport rule,
# asserted once per template kind per § Method).
```
```bash
# 7b — the list flips with the status: the now-negotiating job appears in the client's list AND the
# admin's, each row carrying the PINNED shape — { id, title, status, total_cents, updated_at }, plus
# `client_id` on admin rows ONLY — and the admin's list ordered newest-updated first.
CJWT=$(grep -m1 '^GATE_CLIENT_A_JWT=' .gate-scratch | cut -d= -f2-); \
JWT=$(grep -m1 '^GATE_ADMIN_JWT=' .gate-scratch | cut -d= -f2-); \
JOB=$(grep -m1 '^GATE_JOB_ID=' .gate-scratch | cut -d= -f2-); \
curl -s "https://dev.contract.august.style/api/jobs?_action=list" -H "Authorization: Bearer $CJWT" \
  | jq -e --arg j "$JOB" '([.jobs[] | select(.id==$j)] | length==1)
    and (([.jobs[] | select(.id==$j)][0] | keys) == ["id","status","title","total_cents","updated_at"])' >/dev/null \
  || { echo "FAIL 7b: negotiating job missing from client list, or the row is not the pinned five keys"; exit 1; }; \
curl -s "https://dev.contract.august.style/api/jobs?_action=list" -H "Authorization: Bearer $JWT" \
  | jq -e --arg j "$JOB" '([.jobs[] | select(.id==$j)] | length==1)
    and (([.jobs[] | select(.id==$j)][0] | keys) == ["client_id","id","status","title","total_cents","updated_at"])
    and ([.jobs[].updated_at] == ([.jobs[].updated_at] | sort | reverse))' >/dev/null \
  && echo "PASS 7b" || { echo "FAIL 7b: job missing from admin list, or row shape/order wrong"; exit 1; }
```

**8. Negotiation, both directions** — client edits either-party fields → flags flip to admin, one `field_changed` event per field; admin counter-edit supersedes (**reasoning REQUIRED on counter-edits** — `422 reasoning_required` without); admin-only key from client → **403 `forbidden_field`**; projection key from anyone → **400 `projection_field`**; section add/edit/delete with the same flag mechanic; bad reparent → **422 `invalid_parent`**. §2g token preservation → **422 `token_syntax` / `unknown_token` / `required_token_missing`** (8i).

```bash
# 8a — client edits two either-party fields → both flagged to admin; one field_changed event each
CJWT=$(grep -m1 '^GATE_CLIENT_A_JWT=' .gate-scratch | cut -d= -f2-); \
JOB=$(grep -m1 '^GATE_JOB_ID=' .gate-scratch | cut -d= -f2-); \
RESP=$(curl -s -X POST "https://dev.contract.august.style/api/jobs?_action=update-fields" -H "Authorization: Bearer $CJWT" \
  -H 'Content-Type: application/json' -d "$(jq -n --arg j "$JOB" '{job_id:$j, fields:[
    {field_key:"client_business", value:"Gate Co Ltd"},
    {field_key:"project_scope",  value:"Design and build the gate-run demo site."}]}')"); \
printf '%s' "$RESP" | jq -e '.ok==true
  and ([.fields[] | select(.updated_by=="client" and .pending_review_by=="admin")] | length)==2
  and ([.events[] | select(.type=="field_changed")] | length)==2' >/dev/null \
  && echo "PASS 8a" || { echo "FAIL 8a: $RESP"; exit 1; }
```
```bash
# 8b — admin counter-edit of a row FLAGGED FOR ADMIN: without reasoning → 422 reasoning_required
# (whole batch rejected); WITH reasoning → supersedes the pending review (flag flips back to client)
# and the field_changed payload carries the reasoning
JWT=$(grep -m1 '^GATE_ADMIN_JWT=' .gate-scratch | cut -d= -f2-); \
JOB=$(grep -m1 '^GATE_JOB_ID=' .gate-scratch | cut -d= -f2-); \
R=$(curl -s -w '\n%{http_code}' -X POST "https://dev.contract.august.style/api/jobs?_action=update-fields" -H "Authorization: Bearer $JWT" \
  -H 'Content-Type: application/json' -d "$(jq -n --arg j "$JOB" '{job_id:$j, fields:[{field_key:"client_business", value:"Gate Company Ltd"}]}')"); \
[ "$(printf '%s' "$R" | tail -1)" = 422 ] && [ "$(printf '%s' "$R" | head -1 | jq -r '.error')" = reasoning_required ] \
  || { echo "FAIL 8b: counter-edit without reasoning accepted: $R"; exit 1; }; \
curl -s -X POST "https://dev.contract.august.style/api/jobs?_action=update-fields" -H "Authorization: Bearer $JWT" \
  -H 'Content-Type: application/json' -d "$(jq -n --arg j "$JOB" '{job_id:$j, fields:[{field_key:"client_business", value:"Gate Company Ltd", reasoning:"Legal name per the registry."}]}')" \
  | jq -e '.fields[0].updated_by=="admin" and .fields[0].pending_review_by=="client"
    and ([.events[] | select(.type=="field_changed")][0].payload.reasoning=="Legal name per the registry.")' >/dev/null \
  && echo "PASS 8b" || { echo "FAIL 8b"; exit 1; }
```
```bash
# 8c — admin-only key from the client → 403 forbidden_field (detail names the key)
CJWT=$(grep -m1 '^GATE_CLIENT_A_JWT=' .gate-scratch | cut -d= -f2-); \
JOB=$(grep -m1 '^GATE_JOB_ID=' .gate-scratch | cut -d= -f2-); \
R=$(curl -s -w '\n%{http_code}' -X POST "https://dev.contract.august.style/api/jobs?_action=update-fields" -H "Authorization: Bearer $CJWT" \
  -H 'Content-Type: application/json' -d "$(jq -n --arg j "$JOB" '{job_id:$j, fields:[{field_key:"contractor_legal_name", value:"Not Sean"}]}')"); \
[ "$(printf '%s' "$R" | tail -1)" = 403 ] && printf '%s' "$R" | head -1 | jq -e '.error=="forbidden_field" and .field_key=="contractor_legal_name"' >/dev/null \
  && echo "PASS 8c" || { echo "FAIL 8c: $R"; exit 1; }
```
```bash
# 8d — projection key from ANYONE (admin here) → 400 projection_field
JWT=$(grep -m1 '^GATE_ADMIN_JWT=' .gate-scratch | cut -d= -f2-); \
JOB=$(grep -m1 '^GATE_JOB_ID=' .gate-scratch | cut -d= -f2-); \
R=$(curl -s -w '\n%{http_code}' -X POST "https://dev.contract.august.style/api/jobs?_action=update-fields" -H "Authorization: Bearer $JWT" \
  -H 'Content-Type: application/json' -d "$(jq -n --arg j "$JOB" '{job_id:$j, fields:[{field_key:"client_email", value:"drift@example.com"}]}')"); \
[ "$(printf '%s' "$R" | tail -1)" = 400 ] && printf '%s' "$R" | head -1 | jq -e '.error=="projection_field" and .field_key=="client_email"' >/dev/null \
  && echo "PASS 8d" || { echo "FAIL 8d: $R"; exit 1; }
```
```bash
# 8e — client add-section → server mints a valid UNIQUE section_key, flagged to admin, section_added event
CJWT=$(grep -m1 '^GATE_CLIENT_A_JWT=' .gate-scratch | cut -d= -f2-); \
JOB=$(grep -m1 '^GATE_JOB_ID=' .gate-scratch | cut -d= -f2-); \
RESP=$(curl -s -X POST "https://dev.contract.august.style/api/jobs?_action=add-section" -H "Authorization: Bearer $CJWT" \
  -H 'Content-Type: application/json' -d "$(jq -n --arg j "$JOB" '{job_id:$j, title:"Gate Special Terms", body:"Client-added clause for the gate run."}')"); \
SKEY=$(printf '%s' "$RESP" | jq -r '.section.section_key'); \
[ -n "$SKEY" ] && [ "$SKEY" != null ] || { echo "FAIL 8e: $RESP"; exit 1; }; \
printf '%s' "$RESP" | jq -e '.section.pending_review_by=="admin" and ([.events[] | select(.type=="section_added")] | length)==1' >/dev/null \
  || { echo "FAIL 8e: flag/event"; exit 1; }; \
SUPABASE_URL=$(grep -m1 '^PREVIEW_SUPABASE_URL=' .env.reference | cut -d= -f2-); \
SK=$(grep -m1 '^PREVIEW_SUPABASE_SECRET_KEY=' .env.reference | cut -d= -f2-); \
[ "$(curl -s "$SUPABASE_URL/rest/v1/contract_sections?job_id=eq.$JOB&section_key=eq.$SKEY&select=section_key" -H "apikey: $SK" -H "Authorization: Bearer $SK" | jq 'length')" = 1 ] \
  || { echo "FAIL 8e: minted key not unique/present"; exit 1; }; \
{ grep -v '^GATE_SECTION_KEY=' .gate-scratch 2>/dev/null || true; printf 'GATE_SECTION_KEY=%s\n' "$SKEY"; } > .gate-scratch.tmp \
  && mv .gate-scratch.tmp .gate-scratch; echo "PASS 8e: $SKEY"
```
```bash
# 8f — admin edits a seeded section (scope) → flagged to client, section_changed event
JWT=$(grep -m1 '^GATE_ADMIN_JWT=' .gate-scratch | cut -d= -f2-); \
JOB=$(grep -m1 '^GATE_JOB_ID=' .gate-scratch | cut -d= -f2-); \
curl -s -X POST "https://dev.contract.august.style/api/jobs?_action=update-section" -H "Authorization: Bearer $JWT" \
  -H 'Content-Type: application/json' -d "$(jq -n --arg j "$JOB" '{job_id:$j, section_key:"scope",
    body:"The agreed scope of work is (amended for the gate run):\n\n{{project_scope}}"}')" \
  | jq -e '.section.pending_review_by=="client" and .section.is_edited==true' >/dev/null \
  && echo "PASS 8f" || { echo "FAIL 8f"; exit 1; }
# (a fresh edit of a settled row — no reasoning needed; the body keeps its §2g required token {{project_scope}})
```
```bash
# 8g — admin delete-section (severability) → row GONE, section_deleted event rides (no stuck flag)
JWT=$(grep -m1 '^GATE_ADMIN_JWT=' .gate-scratch | cut -d= -f2-); \
JOB=$(grep -m1 '^GATE_JOB_ID=' .gate-scratch | cut -d= -f2-); \
curl -s -X POST "https://dev.contract.august.style/api/jobs?_action=delete-section" -H "Authorization: Bearer $JWT" \
  -H 'Content-Type: application/json' -d "$(jq -n --arg j "$JOB" '{job_id:$j, section_key:"severability"}')" \
  | jq -e '.ok==true' >/dev/null || { echo "FAIL 8g: delete"; exit 1; }; \
SUPABASE_URL=$(grep -m1 '^PREVIEW_SUPABASE_URL=' .env.reference | cut -d= -f2-); \
SK=$(grep -m1 '^PREVIEW_SUPABASE_SECRET_KEY=' .env.reference | cut -d= -f2-); \
[ "$(curl -s "$SUPABASE_URL/rest/v1/contract_sections?job_id=eq.$JOB&section_key=eq.severability" -H "apikey: $SK" -H "Authorization: Bearer $SK" | jq 'length')" = 0 ] \
  || { echo "FAIL 8g: row survived"; exit 1; }; \
curl -s "$SUPABASE_URL/rest/v1/events?job_id=eq.$JOB&type=eq.section_deleted&select=payload" -H "apikey: $SK" -H "Authorization: Bearer $SK" \
  | jq -e 'length==1' >/dev/null && echo "PASS 8g" || { echo "FAIL 8g: event"; exit 1; }
# (severability is a CHILDLESS subsection under `general` — its section_deleted payload's children array
# is []; the parent-cascade delete + loud confirm is a §C browser assert, the event shape is proven here)
```
```bash
# 8h — bad reparent: demoting a parent WITH children (`general`) under another parent → 422 invalid_parent;
# nothing changes. The reparent-legality rule: a subsection may be PROMOTED to top level, a CHILDLESS
# top-level section may be DEMOTED under a parent, a top-level section WITH children may not (depth-2).
JWT=$(grep -m1 '^GATE_ADMIN_JWT=' .gate-scratch | cut -d= -f2-); \
JOB=$(grep -m1 '^GATE_JOB_ID=' .gate-scratch | cut -d= -f2-); \
R=$(curl -s -w '\n%{http_code}' -X POST "https://dev.contract.august.style/api/jobs?_action=update-section" -H "Authorization: Bearer $JWT" \
  -H 'Content-Type: application/json' -d "$(jq -n --arg j "$JOB" '{job_id:$j, section_key:"general", parent_key:"services_compensation", after_key:"scope"}')"); \
[ "$(printf '%s' "$R" | tail -1)" = 422 ] && [ "$(printf '%s' "$R" | head -1 | jq -r '.error')" = invalid_parent ] \
  || { echo "FAIL 8h: $R"; exit 1; }; \
SUPABASE_URL=$(grep -m1 '^PREVIEW_SUPABASE_URL=' .env.reference | cut -d= -f2-); \
SK=$(grep -m1 '^PREVIEW_SUPABASE_SECRET_KEY=' .env.reference | cut -d= -f2-); \
curl -s "$SUPABASE_URL/rest/v1/contract_sections?job_id=eq.$JOB&section_key=eq.general&select=parent_key" -H "apikey: $SK" -H "Authorization: Bearer $SK" \
  | jq -e '.[0].parent_key==null' >/dev/null && echo "PASS 8h" || { echo "FAIL 8h: general moved"; exit 1; }
```

```bash
# 8i — §2g token preservation, server-side at write time (the three canonical 422s + one
# nesting-rule negative). deliverables is SETTLED at this point in the run (10b edits it later),
# so no reasoning rides these probes; every one must write NOTHING — the row assert proves it.
JWT=$(grep -m1 '^GATE_ADMIN_JWT=' .gate-scratch | cut -d= -f2-); \
JOB=$(grep -m1 '^GATE_JOB_ID=' .gate-scratch | cut -d= -f2-); \
R=$(curl -s -w '\n%{http_code}' -X POST "https://dev.contract.august.style/api/jobs?_action=update-section" -H "Authorization: Bearer $JWT" \
  -H 'Content-Type: application/json' -d "$(jq -n --arg j "$JOB" '{job_id:$j, section_key:"deliverables", body:"Kept: {{deliverables}} and {{broken"}')"); \
[ "$(printf '%s' "$R" | tail -1)" = 422 ] && [ "$(printf '%s' "$R" | head -1 | jq -r '.error')" = token_syntax ] \
  || { echo "FAIL 8i (syntax): $R"; exit 1; }; \
R=$(curl -s -w '\n%{http_code}' -X POST "https://dev.contract.august.style/api/jobs?_action=update-section" -H "Authorization: Bearer $JWT" \
  -H 'Content-Type: application/json' -d "$(jq -n --arg j "$JOB" '{job_id:$j, section_key:"deliverables", body:"{{deliverables}}\n\n{{not_a_field}}"}')"); \
[ "$(printf '%s' "$R" | tail -1)" = 422 ] && printf '%s' "$R" | head -1 | jq -e '.error=="unknown_token" and (.tokens|index("not_a_field")!=null)' >/dev/null \
  || { echo "FAIL 8i (unknown): $R"; exit 1; }; \
R=$(curl -s -w '\n%{http_code}' -X POST "https://dev.contract.august.style/api/jobs?_action=update-section" -H "Authorization: Bearer $JWT" \
  -H 'Content-Type: application/json' -d "$(jq -n --arg j "$JOB" '{job_id:$j, section_key:"deliverables", body:"The deliverables clause with its token deleted."}')"); \
[ "$(printf '%s' "$R" | tail -1)" = 422 ] && printf '%s' "$R" | head -1 | jq -e '.error=="required_token_missing" and (.missing|index("deliverables")!=null)' >/dev/null \
  || { echo "FAIL 8i (required): $R"; exit 1; }; \
R=$(curl -s -w '\n%{http_code}' -X POST "https://dev.contract.august.style/api/jobs?_action=add-section" -H "Authorization: Bearer $JWT" \
  -H 'Content-Type: application/json' -d "$(jq -n --arg j "$JOB" '{job_id:$j, title:"Nesting probe", body:"See {{payment_schedule}}."}')"); \
[ "$(printf '%s' "$R" | tail -1)" = 422 ] && [ "$(printf '%s' "$R" | head -1 | jq -r '.error')" = unknown_token ] \
  || { echo "FAIL 8i (nesting — a generated-block token is not a field_key): $R"; exit 1; }; \
SUPABASE_URL=$(grep -m1 '^PREVIEW_SUPABASE_URL=' .env.reference | cut -d= -f2-); \
SK=$(grep -m1 '^PREVIEW_SUPABASE_SECRET_KEY=' .env.reference | cut -d= -f2-); \
curl -s "$SUPABASE_URL/rest/v1/contract_sections?job_id=eq.$JOB&section_key=eq.deliverables&select=body,is_edited" \
  -H "apikey: $SK" -H "Authorization: Bearer $SK" \
  | jq -e '.[0].is_edited==false and (.[0].body|contains("{{deliverables}}"))' >/dev/null \
  && echo "PASS 8i (three 422s + nesting rule; nothing written)" || { echo "FAIL 8i: a rejected body reached the row"; exit 1; }
```

*Values-modal write path: the modal has NO API of its own — confirm submits exactly one `update-fields` batch of the CHANGED entries, so a modal-shaped multi-field batch behaves identically to 8a/8b (that IS the §A-provable half); the zero-diff → zero-requests behavior and the inline reasoning demand are §C browser asserts.*

**9. Session-digest notification** — after a party's editing session closes (explicit exit; separately the inactivity path), exactly ONE change-review email covering that session's digest-worthy actions (v8.4.1: content edits, approvals, and the done-declaration — a pure-reading session sends NOTHING) — never one-per-edit.

```bash
# 9a — never one-per-edit: after ALL of step 8's edits, ZERO change-review emails exist yet
# (template_key "change_review" is PINNED — minted by Phase 1.0, consumed by 1.4)
SUPABASE_URL=$(grep -m1 '^PREVIEW_SUPABASE_URL=' .env.reference | cut -d= -f2-); \
SK=$(grep -m1 '^PREVIEW_SUPABASE_SECRET_KEY=' .env.reference | cut -d= -f2-); \
JOB=$(grep -m1 '^GATE_JOB_ID=' .gate-scratch | cut -d= -f2-); \
[ "$(curl -s "$SUPABASE_URL/rest/v1/email_log?job_id=eq.$JOB&template_key=eq.change_review&select=id" -H "apikey: $SK" -H "Authorization: Bearer $SK" | jq 'length')" = 0 ] \
  && echo "PASS 9a: zero per-edit sends" || { echo "FAIL 9a: change-review email fired per-edit"; exit 1; }
```
```bash
# 9b — client closes their session (the end-session beacon) → exactly ONE digest to the admin
# (the beacon's home is PINNED: POST /api/auth?_action=end-session — Phase 1.4 authors it there;
# the digest renders each change WITH its reasoning line)
CJWT=$(grep -m1 '^GATE_CLIENT_A_JWT=' .gate-scratch | cut -d= -f2-); \
curl -s -X POST "https://dev.contract.august.style/api/auth?_action=end-session" -H "Authorization: Bearer $CJWT" \
  | jq -e '.ok==true' >/dev/null || { echo "FAIL 9b: beacon"; exit 1; }; \
SUPABASE_URL=$(grep -m1 '^PREVIEW_SUPABASE_URL=' .env.reference | cut -d= -f2-); \
SK=$(grep -m1 '^PREVIEW_SUPABASE_SECRET_KEY=' .env.reference | cut -d= -f2-); \
JOB=$(grep -m1 '^GATE_JOB_ID=' .gate-scratch | cut -d= -f2-); \
[ "$(curl -s "$SUPABASE_URL/rest/v1/email_log?job_id=eq.$JOB&template_key=eq.change_review&select=id,to_addr" -H "apikey: $SK" -H "Authorization: Bearer $SK" | jq 'length')" = 1 ] \
  && echo "PASS 9b: exactly one digest" || { echo "FAIL 9b: digest count != 1"; exit 1; }
```
```bash
# 9c — a second beacon sends NOTHING new (idempotent close); 9d — the admin's close digests the client
CJWT=$(grep -m1 '^GATE_CLIENT_A_JWT=' .gate-scratch | cut -d= -f2-); \
curl -s -X POST "https://dev.contract.august.style/api/auth?_action=end-session" -H "Authorization: Bearer $CJWT" >/dev/null; \
SUPABASE_URL=$(grep -m1 '^PREVIEW_SUPABASE_URL=' .env.reference | cut -d= -f2-); \
SK=$(grep -m1 '^PREVIEW_SUPABASE_SECRET_KEY=' .env.reference | cut -d= -f2-); \
JOB=$(grep -m1 '^GATE_JOB_ID=' .gate-scratch | cut -d= -f2-); \
[ "$(curl -s "$SUPABASE_URL/rest/v1/email_log?job_id=eq.$JOB&template_key=eq.change_review&select=id" -H "apikey: $SK" -H "Authorization: Bearer $SK" | jq 'length')" = 1 ] \
  || { echo "FAIL 9c: duplicate digest on re-beacon"; exit 1; }; \
JWT=$(grep -m1 '^GATE_ADMIN_JWT=' .gate-scratch | cut -d= -f2-); \
CE=$(grep -m1 '^GATE_CLIENT_A_EMAIL=' .gate-scratch | cut -d= -f2-); \
curl -s -X POST "https://dev.contract.august.style/api/auth?_action=end-session" -H "Authorization: Bearer $JWT" >/dev/null; \
# The recipient is asserted in jq, NOT as a PostgREST filter: the gate address is a plus-tagged Gmail
# alias, and a bare `+` in a query VALUE decodes to a space — `to_addr=eq.…+cpgate…` would silently
# search for an address containing a space, match nothing, and fail this step for a reason that has
# nothing to do with the product. (Percent-encoding it would also work; filtering in jq is simpler and
# is what 9e does.)
curl -s "$SUPABASE_URL/rest/v1/email_log?job_id=eq.$JOB&template_key=eq.change_review&select=id,to_addr" -H "apikey: $SK" -H "Authorization: Bearer $SK" \
  | jq -e --arg e "$CE" '[.[] | select(.to_addr == $e)] | length == 1' >/dev/null && echo "PASS 9c/9d" || { echo "FAIL 9d: admin-session digest to client"; exit 1; }
```
```bash
# 9e — the beaconless death: the daily cron sweep. Server-side the INACTIVITY path is the same beacon
# (the frontend timer fires it — §C proves that in a real browser); the sweep is the belt-and-braces for
# sessions that died without one, and it only fires for sessions presumed DEAD — it skips any job whose
# newest unnotified change is younger than SESSION_IDLE_MINUTES (= 30, Phase 1.4's api/_lib/digest.ts).
# So the send IS assertable: age the change past the gate with a DB poke, exactly as the build guide's
# W5 does, then drive /api/health by hand (the cron gate is just the CRON_SECRET header, so the endpoint
# is directly driveable on the preview even though Vercel crons fire on production only).
# Run on a DEDICATED disposable job so the aging poke cannot disturb the lifecycle job's digest stamps:
# a fresh job has both *_last_notified_at null and exactly ONE admin content event after one edit, which
# makes the covered set — and therefore the age gate — deterministic. The asserts are job-scoped, so
# other jobs in the shared dev DB cannot make them pass or fail.
JWT=$(grep -m1 '^GATE_ADMIN_JWT=' .gate-scratch | cut -d= -f2-); \
CUS=$(grep -m1 '^GATE_CLIENT_A_ID=' .gate-scratch | cut -d= -f2-); \
CE=$(grep -m1 '^GATE_CLIENT_A_EMAIL=' .gate-scratch | cut -d= -f2-); \
SUPABASE_URL=$(grep -m1 '^PREVIEW_SUPABASE_URL=' .env.reference | cut -d= -f2-); \
SK=$(grep -m1 '^PREVIEW_SUPABASE_SECRET_KEY=' .env.reference | cut -d= -f2-); \
CRON=$(grep -m1 '^PREVIEW_CRON_SECRET=' .env.reference | cut -d= -f2-); \
[ -n "$SUPABASE_URL" ] && [ -n "$SK" ] && [ -n "$CRON" ] || { echo "FAIL 9e: missing PREVIEW_ key(s) in .env.reference"; exit 1; }; \
SJOB=$(curl -s -X POST "https://dev.contract.august.style/api/jobs?_action=create" -H "Authorization: Bearer $JWT" \
  -H 'Content-Type: application/json' -d "$(jq -n --arg c "$CUS" '{client_id:$c, title:"Gate sweep job"}')" | jq -r '.job.id'); \
[ -n "$SJOB" ] && [ "$SJOB" != null ] || { echo "FAIL 9e: sweep job create"; exit 1; }; \
{ grep -v '^GATE_SWEEP_JOB=' .gate-scratch 2>/dev/null || true; printf 'GATE_SWEEP_JOB=%s\n' "$SJOB"; } > .gate-scratch.tmp \
  && mv .gate-scratch.tmp .gate-scratch; \
curl -s -X POST "https://dev.contract.august.style/api/jobs?_action=open-to-client" -H "Authorization: Bearer $JWT" \
  -H 'Content-Type: application/json' -d "$(jq -n --arg j "$SJOB" '{job_id:$j}')" | jq -e '.status=="negotiating"' >/dev/null \
  || { echo "FAIL 9e: sweep job open-to-client"; exit 1; }; \
curl -s -X POST "https://dev.contract.august.style/api/jobs?_action=update-fields" -H "Authorization: Bearer $JWT" \
  -H 'Content-Type: application/json' -d "$(jq -n --arg j "$SJOB" '{job_id:$j, fields:[{field_key:"project_scope", value:"beaconless edit"}]}')" \
  | jq -e '.ok==true' >/dev/null || { echo "FAIL 9e: beaconless edit"; exit 1; }; \
EV=$(curl -s "$SUPABASE_URL/rest/v1/events?job_id=eq.$SJOB&type=eq.field_changed&order=created_at.desc&limit=1&select=id" \
  -H "apikey: $SK" -H "Authorization: Bearer $SK" | jq -r '.[0].id'); \
[ -n "$EV" ] && [ "$EV" != null ] || { echo "FAIL 9e: no field_changed event to age"; exit 1; }; \
curl -s -X PATCH "$SUPABASE_URL/rest/v1/events?id=eq.$EV" -H "apikey: $SK" -H "Authorization: Bearer $SK" \
  -H 'Content-Type: application/json' \
  -d "$(jq -n --arg t "$(date -u -v-40M '+%Y-%m-%dT%H:%M:%SZ')" '{created_at:$t}')" >/dev/null; \
curl -s "https://dev.contract.august.style/api/health" -H "Authorization: Bearer $CRON" | jq -e '.ok==true' >/dev/null \
  || { echo "FAIL 9e: sweep call did not return ok"; exit 1; }; \
curl -s "$SUPABASE_URL/rest/v1/email_log?job_id=eq.$SJOB&template_key=eq.change_review&select=id,to_addr" \
  -H "apikey: $SK" -H "Authorization: Bearer $SK" | jq -e --arg e "$CE" 'length==1 and .[0].to_addr==$e' >/dev/null \
  || { echo "FAIL 9e: the sweep sent NO digest for the aged beaconless session"; exit 1; }; \
curl -s "https://dev.contract.august.style/api/health" -H "Authorization: Bearer $CRON" >/dev/null; \
[ "$(curl -s "$SUPABASE_URL/rest/v1/email_log?job_id=eq.$SJOB&template_key=eq.change_review&select=id" -H "apikey: $SK" -H "Authorization: Bearer $SK" | jq 'length')" = 1 ] \
  || { echo "FAIL 9e: a second sweep re-sent — the stamp did not advance"; exit 1; }; \
curl -s -X POST "https://dev.contract.august.style/api/jobs?_action=cancel" -H "Authorization: Bearer $JWT" \
  -H 'Content-Type: application/json' -d "$(jq -n --arg j "$SJOB" '{job_id:$j}')" >/dev/null; \
echo "PASS 9e: the cron sweep digested the beaconless session ONCE, and only once ($SJOB, cancelled)"
```
(`date -u -v-40M` is the macOS form — the gate runs on Sean's machine like every other verification. The poke ages the event 40 minutes into the past, clearing `SESSION_IDLE_MINUTES = 30`. The sweep is global, so it also passes over every other job in the shared dev DB; that is harmless and cannot move these asserts, which read only `$SJOB`'s `email_log`.)

**10. review-change — approve** (replaces `mark-reviewed` on the wire; verb `"approve"`, semantics byte-identical) — clears only the caller's flags; other-party flags silently skipped (assert unchanged).

```bash
# admin approves what's flagged TO admin (project_scope + the client-added section) and ALSO names
# client_business — which is pending CLIENT, so it must be silently skipped, not cleared.
JWT=$(grep -m1 '^GATE_ADMIN_JWT=' .gate-scratch | cut -d= -f2-); \
JOB=$(grep -m1 '^GATE_JOB_ID=' .gate-scratch | cut -d= -f2-); \
SKEY=$(grep -m1 '^GATE_SECTION_KEY=' .gate-scratch | cut -d= -f2-); \
curl -s -X POST "https://dev.contract.august.style/api/jobs?_action=review-change" -H "Authorization: Bearer $JWT" \
  -H 'Content-Type: application/json' -d "$(jq -n --arg j "$JOB" --arg s "$SKEY" '{job_id:$j, verb:"approve", fields:["project_scope","client_business"], sections:[$s]}')" \
  | jq -e '.ok==true' >/dev/null || { echo "FAIL step 10: call"; exit 1; }; \
ENV=$(curl -s "https://dev.contract.august.style/api/jobs?_action=get&job_id=$JOB" -H "Authorization: Bearer $JWT"); \
printf '%s' "$ENV" | jq -e '
  ([.contract_fields[]   | select(.field_key=="project_scope")   | .pending_review_by][0] == null)
  and ([.contract_fields[] | select(.field_key=="client_business") | .pending_review_by][0] == "client")
  and ([.contract_sections[] | select(.section_key==$ARGS.positional[0]) | .pending_review_by][0] == null)' --args "$SKEY" >/dev/null \
  && echo "PASS step 10" || { echo "FAIL step 10: flag state wrong"; exit 1; }
```

**10-d. The pure-approval session digests** (v8.4.1 — the fault-2 regression probe): step 10's approvals are the admin's only actions since 9d's stamp, so the admin's beacon must produce exactly ONE digest to the client carrying the approvals roll-up — approvals are digest-worthy even though they are not content changes.

```bash
JWT=$(grep -m1 '^GATE_ADMIN_JWT=' .gate-scratch | cut -d= -f2-); \
SUPABASE_URL=$(grep -m1 '^PREVIEW_SUPABASE_URL=' .env.reference | cut -d= -f2-); \
SK=$(grep -m1 '^PREVIEW_SUPABASE_SECRET_KEY=' .env.reference | cut -d= -f2-); \
JOB=$(grep -m1 '^GATE_JOB_ID=' .gate-scratch | cut -d= -f2-); \
CE=$(grep -m1 '^GATE_CLIENT_A_EMAIL=' .gate-scratch | cut -d= -f2-); \
N0=$(curl -s "$SUPABASE_URL/rest/v1/email_log?job_id=eq.$JOB&template_key=eq.change_review&select=id" -H "apikey: $SK" -H "Authorization: Bearer $SK" | jq 'length'); \
curl -s -X POST "https://dev.contract.august.style/api/auth?_action=end-session" -H "Authorization: Bearer $JWT" \
  | jq -e '.ok==true and .digests_sent>=1' >/dev/null || { echo "FAIL 10-d: beacon sent nothing — the pure-approval session went silent"; exit 1; }; \
ROWS=$(curl -s "$SUPABASE_URL/rest/v1/email_log?job_id=eq.$JOB&template_key=eq.change_review&select=id,to_addr&order=id.asc" -H "apikey: $SK" -H "Authorization: Bearer $SK"); \
[ "$(printf '%s' "$ROWS" | jq 'length')" = "$((N0+1))" ] || { echo "FAIL 10-d: digest count did not advance by exactly one"; exit 1; }; \
printf '%s' "$ROWS" | jq -e --arg e "$CE" '.[-1].to_addr==$e' >/dev/null \
  && echo "PASS 10-d (the pure-approval digest reached the client)" || { echo "FAIL 10-d: recipient wrong"; exit 1; }
```

**10b. review-change — reject** (the NEW first-class response) — restores the pre-change state from the run-oldest event, flags the row BACK to the author, `field_rejected`/`section_rejected` event (a CONTENT change); reasoning REQUIRED; a reject that cannot apply fails LOUD (`409 no_rejectable_change` — unlike approve's silent skip).

```bash
# 10b-1 — setup: client makes a fresh edit of deliverables (settled row — no reasoning needed) → flagged to admin
CJWT=$(grep -m1 '^GATE_CLIENT_A_JWT=' .gate-scratch | cut -d= -f2-); \
JOB=$(grep -m1 '^GATE_JOB_ID=' .gate-scratch | cut -d= -f2-); \
curl -s -X POST "https://dev.contract.august.style/api/jobs?_action=update-fields" -H "Authorization: Bearer $CJWT" \
  -H 'Content-Type: application/json' -d "$(jq -n --arg j "$JOB" '{job_id:$j, fields:[{field_key:"deliverables", value:"One marketing site, three templates."}]}')" \
  | jq -e '.fields[0].pending_review_by=="admin"' >/dev/null && echo "PASS 10b-1" || { echo "FAIL 10b-1"; exit 1; }
```
```bash
# 10b-2 — reject WITHOUT reasoning → 422 reasoning_required; 10b-3 — reject WITH reasoning → value RESTORED
# to the run-oldest prior state (the seeded empty value), flag flips BACK to the author (client),
# field_rejected event carries the reasoning
JWT=$(grep -m1 '^GATE_ADMIN_JWT=' .gate-scratch | cut -d= -f2-); \
JOB=$(grep -m1 '^GATE_JOB_ID=' .gate-scratch | cut -d= -f2-); \
R=$(curl -s -w '\n%{http_code}' -X POST "https://dev.contract.august.style/api/jobs?_action=review-change" -H "Authorization: Bearer $JWT" \
  -H 'Content-Type: application/json' -d "$(jq -n --arg j "$JOB" '{job_id:$j, verb:"reject", target:{kind:"field", key:"deliverables"}}')"); \
[ "$(printf '%s' "$R" | tail -1)" = 422 ] && [ "$(printf '%s' "$R" | head -1 | jq -r '.error')" = reasoning_required ] \
  || { echo "FAIL 10b-2: reject without reasoning accepted: $R"; exit 1; }; \
curl -s -X POST "https://dev.contract.august.style/api/jobs?_action=review-change" -H "Authorization: Bearer $JWT" \
  -H 'Content-Type: application/json' -d "$(jq -n --arg j "$JOB" '{job_id:$j, verb:"reject", target:{kind:"field", key:"deliverables"},
    reasoning:"Scope was one site only — templates were not discussed."}')" \
  | jq -e '.ok==true and ([.events[] | select(.type=="field_rejected")] | length)==1' >/dev/null \
  || { echo "FAIL 10b-3: reject call"; exit 1; }; \
SUPABASE_URL=$(grep -m1 '^PREVIEW_SUPABASE_URL=' .env.reference | cut -d= -f2-); \
SK=$(grep -m1 '^PREVIEW_SUPABASE_SECRET_KEY=' .env.reference | cut -d= -f2-); \
curl -s "$SUPABASE_URL/rest/v1/contract_fields?job_id=eq.$JOB&field_key=eq.deliverables&select=value,updated_by,pending_review_by" \
  -H "apikey: $SK" -H "Authorization: Bearer $SK" \
  | jq -e '.[0].value==null and .[0].updated_by=="admin" and .[0].pending_review_by=="client"' >/dev/null \
  && echo "PASS 10b-2/10b-3" || { echo "FAIL 10b-3: restore/flag-back wrong"; exit 1; }
```
```bash
# 10b-4 — reject on a row NOT flagged for the caller (deliverables is now pending CLIENT) → 409 no_rejectable_change;
# 10b-5 — the author accepts the rejection: client review-change approve → settled at the restored state
JWT=$(grep -m1 '^GATE_ADMIN_JWT=' .gate-scratch | cut -d= -f2-); \
CJWT=$(grep -m1 '^GATE_CLIENT_A_JWT=' .gate-scratch | cut -d= -f2-); \
JOB=$(grep -m1 '^GATE_JOB_ID=' .gate-scratch | cut -d= -f2-); \
R=$(curl -s -w '\n%{http_code}' -X POST "https://dev.contract.august.style/api/jobs?_action=review-change" -H "Authorization: Bearer $JWT" \
  -H 'Content-Type: application/json' -d "$(jq -n --arg j "$JOB" '{job_id:$j, verb:"reject", target:{kind:"field", key:"deliverables"}, reasoning:"again"}')"); \
[ "$(printf '%s' "$R" | tail -1)" = 409 ] && [ "$(printf '%s' "$R" | head -1 | jq -r '.error')" = no_rejectable_change ] \
  || { echo "FAIL 10b-4: $R"; exit 1; }; \
curl -s -X POST "https://dev.contract.august.style/api/jobs?_action=review-change" -H "Authorization: Bearer $CJWT" \
  -H 'Content-Type: application/json' -d "$(jq -n --arg j "$JOB" '{job_id:$j, verb:"approve", fields:["deliverables"], sections:[]}')" \
  | jq -e '.ok==true' >/dev/null || { echo "FAIL 10b-5: approve"; exit 1; }; \
SUPABASE_URL=$(grep -m1 '^PREVIEW_SUPABASE_URL=' .env.reference | cut -d= -f2-); \
SK=$(grep -m1 '^PREVIEW_SUPABASE_SECRET_KEY=' .env.reference | cut -d= -f2-); \
curl -s "$SUPABASE_URL/rest/v1/contract_fields?job_id=eq.$JOB&field_key=eq.deliverables&select=pending_review_by" \
  -H "apikey: $SK" -H "Authorization: Bearer $SK" | jq -e '.[0].pending_review_by==null' >/dev/null \
  && echo "PASS 10b-4/10b-5" || { echo "FAIL 10b-5: flag not cleared"; exit 1; }
```
```bash
# 10b-6 — the reject must NOT cross a review boundary (v8.4.1: the v_floor bound in
# review_reject_tx). Sequence: client edits deliverables → "Draft A"; admin APPROVES it
# (field_reviewed = the boundary); client edits again → "Draft B"; admin REJECTS.
# The restore target is "Draft A" — the approved value — never the pre-approval state:
# a walk that crossed the approval would restore the run-oldest old_value (null here)
# and silently discard a change the admin already accepted. Ends settled (client
# approves the rejection) so step 11's agree dance starts flag-free, as before.
JWT=$(grep -m1 '^GATE_ADMIN_JWT=' .gate-scratch | cut -d= -f2-); \
CJWT=$(grep -m1 '^GATE_CLIENT_A_JWT=' .gate-scratch | cut -d= -f2-); \
JOB=$(grep -m1 '^GATE_JOB_ID=' .gate-scratch | cut -d= -f2-); \
curl -s -X POST "https://dev.contract.august.style/api/jobs?_action=update-fields" -H "Authorization: Bearer $CJWT" \
  -H 'Content-Type: application/json' -d "$(jq -n --arg j "$JOB" '{job_id:$j, fields:[{field_key:"deliverables", value:"Draft A"}]}')" \
  | jq -e '.ok==true' >/dev/null || { echo "FAIL 10b-6: client edit A"; exit 1; }; \
curl -s -X POST "https://dev.contract.august.style/api/jobs?_action=review-change" -H "Authorization: Bearer $JWT" \
  -H 'Content-Type: application/json' -d "$(jq -n --arg j "$JOB" '{job_id:$j, verb:"approve", fields:["deliverables"], sections:[]}')" \
  | jq -e '.reviewed.fields|index("deliverables")!=null' >/dev/null || { echo "FAIL 10b-6: approve of A"; exit 1; }; \
curl -s -X POST "https://dev.contract.august.style/api/jobs?_action=update-fields" -H "Authorization: Bearer $CJWT" \
  -H 'Content-Type: application/json' -d "$(jq -n --arg j "$JOB" '{job_id:$j, fields:[{field_key:"deliverables", value:"Draft B"}]}')" \
  | jq -e '.ok==true' >/dev/null || { echo "FAIL 10b-6: client edit B"; exit 1; }; \
curl -s -X POST "https://dev.contract.august.style/api/jobs?_action=review-change" -H "Authorization: Bearer $JWT" \
  -H 'Content-Type: application/json' -d "$(jq -n --arg j "$JOB" '{job_id:$j, verb:"reject", target:{kind:"field", key:"deliverables"}, reasoning:"B goes too far; A was what we agreed."}')" \
  | jq -e '.ok==true' >/dev/null || { echo "FAIL 10b-6: reject call"; exit 1; }; \
SUPABASE_URL=$(grep -m1 '^PREVIEW_SUPABASE_URL=' .env.reference | cut -d= -f2-); \
SK=$(grep -m1 '^PREVIEW_SUPABASE_SECRET_KEY=' .env.reference | cut -d= -f2-); \
curl -s "$SUPABASE_URL/rest/v1/contract_fields?job_id=eq.$JOB&field_key=eq.deliverables&select=value,updated_by,pending_review_by" \
  -H "apikey: $SK" -H "Authorization: Bearer $SK" \
  | jq -e '.[0].value=="Draft A" and .[0].updated_by=="admin" and .[0].pending_review_by=="client"' >/dev/null \
  || { echo "FAIL 10b-6: restore crossed the review boundary (expected Draft A)"; exit 1; }; \
curl -s -X POST "https://dev.contract.august.style/api/jobs?_action=review-change" -H "Authorization: Bearer $CJWT" \
  -H 'Content-Type: application/json' -d "$(jq -n --arg j "$JOB" '{job_id:$j, verb:"approve", fields:["deliverables"], sections:[]}')" \
  | jq -e '.ok==true' >/dev/null \
  && echo "PASS 10b-6 (reject bounded at the approval; settled at Draft A)" || { echo "FAIL 10b-6: settling approve"; exit 1; }
```

**11. agree, the full dance** — assent recorded/awaiting → **409 `must_review_first`** naming the holdouts → both agree → `agreed` + `contract_agreed` email; then the stale-agree invalidation (the ninth transition) and the lone-re-agree non-flip.

```bash
# 11a admin agrees (holds no flags) → awaiting other_party;  11b client agrees while holding flags → 409
JWT=$(grep -m1 '^GATE_ADMIN_JWT=' .gate-scratch | cut -d= -f2-); \
CJWT=$(grep -m1 '^GATE_CLIENT_A_JWT=' .gate-scratch | cut -d= -f2-); \
JOB=$(grep -m1 '^GATE_JOB_ID=' .gate-scratch | cut -d= -f2-); \
curl -s -X POST "https://dev.contract.august.style/api/jobs?_action=agree" -H "Authorization: Bearer $JWT" \
  -H 'Content-Type: application/json' -d "$(jq -n --arg j "$JOB" '{job_id:$j}')" \
  | jq -e '.ok==true and .agreed==false and .status=="negotiating" and .awaiting=="other_party"' >/dev/null \
  || { echo "FAIL 11a"; exit 1; }; \
curl -s "https://dev.contract.august.style/api/jobs?_action=get&job_id=$JOB" -H "Authorization: Bearer $JWT" \
  | jq -e '.agreement.agreed==false and (.agreement.admin_agreed_at|length)>0
    and .agreement.client_agreed_at==null and (.agreement.last_content_change_at|length)>0' >/dev/null \
  || { echo "FAIL 11a: agreement envelope block wrong"; exit 1; }; \
R=$(curl -s -w '\n%{http_code}' -X POST "https://dev.contract.august.style/api/jobs?_action=agree" -H "Authorization: Bearer $CJWT" \
  -H 'Content-Type: application/json' -d "$(jq -n --arg j "$JOB" '{job_id:$j}')"); \
[ "$(printf '%s' "$R" | tail -1)" = 409 ] && printf '%s' "$R" | head -1 \
  | jq -e '.error=="must_review_first" and (.pending.fields|index("client_business")!=null) and (.pending.sections|index("scope")!=null)' >/dev/null \
  && echo "PASS 11a/11b" || { echo "FAIL 11b: $R"; exit 1; }
```
```bash
# 11c client approves the holdouts (review-change); 11d client agrees → agreed + the transactional
# PAIR (v8.4.1): contract_agreed to the admin AND contract_agreed_client to the client — on every
# flip, whichever party completed it — plus both digest stamps advanced; the agreement block
# reports agreed:true (drives the "Both parties are done" surface)
CJWT=$(grep -m1 '^GATE_CLIENT_A_JWT=' .gate-scratch | cut -d= -f2-); \
JOB=$(grep -m1 '^GATE_JOB_ID=' .gate-scratch | cut -d= -f2-); \
CE=$(grep -m1 '^GATE_CLIENT_A_EMAIL=' .gate-scratch | cut -d= -f2-); \
curl -s -X POST "https://dev.contract.august.style/api/jobs?_action=review-change" -H "Authorization: Bearer $CJWT" \
  -H 'Content-Type: application/json' -d "$(jq -n --arg j "$JOB" '{job_id:$j, verb:"approve", fields:["client_business"], sections:["scope"]}')" >/dev/null; \
RESP=$(curl -s -X POST "https://dev.contract.august.style/api/jobs?_action=agree" -H "Authorization: Bearer $CJWT" \
  -H 'Content-Type: application/json' -d "$(jq -n --arg j "$JOB" '{job_id:$j}')"); \
printf '%s' "$RESP" | jq -e '.ok==true and .agreed==true and .status=="agreed" and (.agreed_at|length)>0' >/dev/null \
  || { echo "FAIL 11d: $RESP"; exit 1; }; \
curl -s "https://dev.contract.august.style/api/jobs?_action=get&job_id=$JOB" -H "Authorization: Bearer $CJWT" \
  | jq -e '.agreement.agreed==true and (.agreement.client_agreed_at|length)>0' >/dev/null \
  || { echo "FAIL 11d: agreement block not agreed"; exit 1; }; \
SUPABASE_URL=$(grep -m1 '^PREVIEW_SUPABASE_URL=' .env.reference | cut -d= -f2-); \
SK=$(grep -m1 '^PREVIEW_SUPABASE_SECRET_KEY=' .env.reference | cut -d= -f2-); \
curl -s "$SUPABASE_URL/rest/v1/email_log?job_id=eq.$JOB&template_key=eq.contract_agreed&select=id" -H "apikey: $SK" -H "Authorization: Bearer $SK" \
  | jq -e 'length==1' >/dev/null || { echo "FAIL 11d: contract_agreed email"; exit 1; }; \
curl -s "$SUPABASE_URL/rest/v1/email_log?job_id=eq.$JOB&template_key=eq.contract_agreed_client&select=id,to_addr" -H "apikey: $SK" -H "Authorization: Bearer $SK" \
  | jq -e --arg e "$CE" 'length==1 and .[0].to_addr==$e' >/dev/null || { echo "FAIL 11d: contract_agreed_client email"; exit 1; }; \
curl -s "$SUPABASE_URL/rest/v1/jobs?id=eq.$JOB&select=admin_last_notified_at,client_last_notified_at" -H "apikey: $SK" -H "Authorization: Bearer $SK" \
  | jq -e '(.[0].admin_last_notified_at|length)>0 and (.[0].client_last_notified_at|length)>0' >/dev/null \
  && echo "PASS 11c/11d (flip pair sent, both stamps advanced)" || { echo "FAIL 11d: flip stamps missing"; exit 1; }
```
```bash
# 11e stale-agree: one content edit at agreed → status REVERTS to negotiating (transition #4);
# 11f a lone re-agree does NOT flip it back (the other party's old agree predates the change)
# (11f IS the API face of the "Are you still done making edits?" re-confirm — the prompt itself is a
# §C browser assert; its trigger is computable from the `agreement` block asserted in 11a/11d)
JWT=$(grep -m1 '^GATE_ADMIN_JWT=' .gate-scratch | cut -d= -f2-); \
JOB=$(grep -m1 '^GATE_JOB_ID=' .gate-scratch | cut -d= -f2-); \
curl -s -X POST "https://dev.contract.august.style/api/jobs?_action=update-fields" -H "Authorization: Bearer $JWT" \
  -H 'Content-Type: application/json' -d "$(jq -n --arg j "$JOB" '{job_id:$j, fields:[{field_key:"legal_jurisdiction", value:"Travis County, Texas"}]}')" \
  | jq -e '.status=="negotiating"' >/dev/null || { echo "FAIL 11e: no revert"; exit 1; }; \
curl -s -X POST "https://dev.contract.august.style/api/jobs?_action=agree" -H "Authorization: Bearer $JWT" \
  -H 'Content-Type: application/json' -d "$(jq -n --arg j "$JOB" '{job_id:$j}')" \
  | jq -e '.agreed==false and .status=="negotiating" and .awaiting=="other_party"' >/dev/null \
  && echo "PASS 11e/11f" || { echo "FAIL 11f: lone re-agree flipped it"; exit 1; }
```

**12. Schedule authoring** — money `update` (independent, any order; `money_changed`; the revert at `agreed`); `upsert-payment` create/edit (server-minted unique `pay_`, `position = MAX+1`, deposit rules) ; `delete-payment`; `schedule_summary` arithmetic at every step (balanced AND unbalanced both save fine); **schedule edits at `agreed` revert too (E1 — payment events are CONTENT changes, 12k)**.

```bash
# 12a — re-reach agreed (client approves the 11e change + agrees; admin's 11f agree already postdates it)
CJWT=$(grep -m1 '^GATE_CLIENT_A_JWT=' .gate-scratch | cut -d= -f2-); \
JOB=$(grep -m1 '^GATE_JOB_ID=' .gate-scratch | cut -d= -f2-); \
curl -s -X POST "https://dev.contract.august.style/api/jobs?_action=review-change" -H "Authorization: Bearer $CJWT" \
  -H 'Content-Type: application/json' -d "$(jq -n --arg j "$JOB" '{job_id:$j, verb:"approve", fields:["legal_jurisdiction"], sections:[]}')" >/dev/null; \
curl -s -X POST "https://dev.contract.august.style/api/jobs?_action=agree" -H "Authorization: Bearer $CJWT" \
  -H 'Content-Type: application/json' -d "$(jq -n --arg j "$JOB" '{job_id:$j}')" \
  | jq -e '.agreed==true and .status=="agreed"' >/dev/null && echo "PASS 12a" || { echo "FAIL 12a"; exit 1; }
```

*(v8.4.1 note: this re-flip re-sends the `contract_agreed`/`contract_agreed_client` pair and re-stamps both digest columns — expected, each flip is news; 11d pinned the single-flip counts, so repeat counts are not asserted.)*

```bash
# 12b — money at agreed: total then discount (independent, any order); money_changed; the revert
JWT=$(grep -m1 '^GATE_ADMIN_JWT=' .gate-scratch | cut -d= -f2-); \
JOB=$(grep -m1 '^GATE_JOB_ID=' .gate-scratch | cut -d= -f2-); \
curl -s -X POST "https://dev.contract.august.style/api/jobs?_action=update" -H "Authorization: Bearer $JWT" \
  -H 'Content-Type: application/json' -d "$(jq -n --arg j "$JOB" '{job_id:$j, total_cents:500000}')" \
  | jq -e '.job.status=="negotiating" and .schedule_summary.total_cents==500000' >/dev/null \
  || { echo "FAIL 12b: total/revert"; exit 1; }; \
curl -s -X POST "https://dev.contract.august.style/api/jobs?_action=update" -H "Authorization: Bearer $JWT" \
  -H 'Content-Type: application/json' -d "$(jq -n --arg j "$JOB" '{job_id:$j, discount_cents:50000}')" \
  | jq -e '.schedule_summary.discount_cents==50000 and .schedule_summary.net_owed_cents==450000' >/dev/null \
  || { echo "FAIL 12b: discount"; exit 1; }; \
SUPABASE_URL=$(grep -m1 '^PREVIEW_SUPABASE_URL=' .env.reference | cut -d= -f2-); \
SK=$(grep -m1 '^PREVIEW_SUPABASE_SECRET_KEY=' .env.reference | cut -d= -f2-); \
curl -s "$SUPABASE_URL/rest/v1/events?job_id=eq.$JOB&type=eq.money_changed&select=id" -H "apikey: $SK" -H "Authorization: Bearer $SK" \
  | jq -e 'length==2' >/dev/null && echo "PASS 12b" || { echo "FAIL 12b: money_changed events"; exit 1; }
```
```bash
# 12c/12d — deposit rules: server FORCES manual+null even when date+due_date supplied; second deposit 409s
JWT=$(grep -m1 '^GATE_ADMIN_JWT=' .gate-scratch | cut -d= -f2-); \
JOB=$(grep -m1 '^GATE_JOB_ID=' .gate-scratch | cut -d= -f2-); \
RESP=$(curl -s -X POST "https://dev.contract.august.style/api/jobs?_action=upsert-payment" -H "Authorization: Bearer $JWT" \
  -H 'Content-Type: application/json' -d "$(jq -n --arg j "$JOB" '{job_id:$j, amount_cents:100000, kind:"deposit", milestone:"Booking payment", trigger_type:"date", due_date:"2026-08-01"}')"); \
PDEP=$(printf '%s' "$RESP" | jq -r '.payment.id'); \
printf '%s' "$RESP" | jq -e '.payment.kind=="deposit" and .payment.trigger_type=="manual" and .payment.due_date==null and .payment.position==1 and .payment.status=="pending"' >/dev/null \
  || { echo "FAIL 12c: $RESP"; exit 1; }; \
case "$PDEP" in pay_*) ;; *) echo "FAIL 12c: id not pay_-prefixed"; exit 1;; esac; \
{ grep -v '^GATE_PAY_DEP=' .gate-scratch 2>/dev/null || true; printf 'GATE_PAY_DEP=%s\n' "$PDEP"; } > .gate-scratch.tmp && mv .gate-scratch.tmp .gate-scratch; \
R=$(curl -s -w '\n%{http_code}' -X POST "https://dev.contract.august.style/api/jobs?_action=upsert-payment" -H "Authorization: Bearer $JWT" \
  -H 'Content-Type: application/json' -d "$(jq -n --arg j "$JOB" '{job_id:$j, amount_cents:50000, kind:"deposit", trigger_type:"manual"}')"); \
[ "$(printf '%s' "$R" | tail -1)" = 409 ] && [ "$(printf '%s' "$R" | head -1 | jq -r '.error')" = duplicate_deposit ] \
  && echo "PASS 12c/12d" || { echo "FAIL 12d: $R"; exit 1; }
```
```bash
# 12e/12f — milestones: date row REQUIRES due_date (400 without); positions append MAX+1; ids unique;
# balanced arithmetic at 100000+250000+100000 = 450000 net
JWT=$(grep -m1 '^GATE_ADMIN_JWT=' .gate-scratch | cut -d= -f2-); \
JOB=$(grep -m1 '^GATE_JOB_ID=' .gate-scratch | cut -d= -f2-); \
R=$(curl -s -w '\n%{http_code}' -X POST "https://dev.contract.august.style/api/jobs?_action=upsert-payment" -H "Authorization: Bearer $JWT" \
  -H 'Content-Type: application/json' -d "$(jq -n --arg j "$JOB" '{job_id:$j, amount_cents:250000, kind:"scheduled", milestone:"First draft", trigger_type:"date"}')"); \
[ "$(printf '%s' "$R" | tail -1)" = 400 ] && [ "$(printf '%s' "$R" | head -1 | jq -r '.error')" = invalid_input ] \
  || { echo "FAIL 12e: date row w/o due_date accepted: $R"; exit 1; }; \
M1=$(curl -s -X POST "https://dev.contract.august.style/api/jobs?_action=upsert-payment" -H "Authorization: Bearer $JWT" \
  -H 'Content-Type: application/json' -d "$(jq -n --arg j "$JOB" '{job_id:$j, amount_cents:250000, kind:"scheduled", milestone:"First draft", trigger_type:"date", due_date:"2026-09-15"}')"); \
P1=$(printf '%s' "$M1" | jq -r '.payment.id'); printf '%s' "$M1" | jq -e '.payment.position==2' >/dev/null || { echo "FAIL 12e: $M1"; exit 1; }; \
M2=$(curl -s -X POST "https://dev.contract.august.style/api/jobs?_action=upsert-payment" -H "Authorization: Bearer $JWT" \
  -H 'Content-Type: application/json' -d "$(jq -n --arg j "$JOB" '{job_id:$j, amount_cents:100000, kind:"scheduled", milestone:"Launch", trigger_type:"manual"}')"); \
P2=$(printf '%s' "$M2" | jq -r '.payment.id'); \
printf '%s' "$M2" | jq -e '.payment.position==3 and .schedule_summary.scheduled_cents==450000 and .schedule_summary.delta_cents==0 and .schedule_summary.balanced==true and .schedule_summary.row_count==3' >/dev/null \
  || { echo "FAIL 12f: $M2"; exit 1; }; \
DEP=$(grep -m1 '^GATE_PAY_DEP=' .gate-scratch | cut -d= -f2-); \
[ "$P1" != "$P2" ] && [ "$P1" != "$DEP" ] || { echo "FAIL 12f: pay_ ids not unique"; exit 1; }; \
{ grep -v -e '^GATE_PAY_M1=' -e '^GATE_PAY_M2=' .gate-scratch 2>/dev/null || true; printf 'GATE_PAY_M1=%s\nGATE_PAY_M2=%s\n' "$P1" "$P2"; } > .gate-scratch.tmp \
  && mv .gate-scratch.tmp .gate-scratch; echo "PASS 12e/12f"
```
```bash
# 12g/12h — edit a pending row (unbalanced SAVES fine); zero amount → 400 invalid_input
JWT=$(grep -m1 '^GATE_ADMIN_JWT=' .gate-scratch | cut -d= -f2-); \
JOB=$(grep -m1 '^GATE_JOB_ID=' .gate-scratch | cut -d= -f2-); \
P2=$(grep -m1 '^GATE_PAY_M2=' .gate-scratch | cut -d= -f2-); \
curl -s -X POST "https://dev.contract.august.style/api/jobs?_action=upsert-payment" -H "Authorization: Bearer $JWT" \
  -H 'Content-Type: application/json' -d "$(jq -n --arg j "$JOB" --arg i "$P2" '{job_id:$j, id:$i, amount_cents:150000, kind:"scheduled", milestone:"Launch", trigger_type:"manual"}')" \
  | jq -e '.schedule_summary.scheduled_cents==500000 and .schedule_summary.delta_cents==50000 and .schedule_summary.balanced==false' >/dev/null \
  || { echo "FAIL 12g"; exit 1; }; \
R=$(curl -s -w '\n%{http_code}' -X POST "https://dev.contract.august.style/api/jobs?_action=upsert-payment" -H "Authorization: Bearer $JWT" \
  -H 'Content-Type: application/json' -d "$(jq -n --arg j "$JOB" '{job_id:$j, amount_cents:0, kind:"scheduled", trigger_type:"manual"}')"); \
[ "$(printf '%s' "$R" | tail -1)" = 400 ] && [ "$(printf '%s' "$R" | head -1 | jq -r '.error')" = invalid_input ] \
  && echo "PASS 12g/12h" || { echo "FAIL 12h: $R"; exit 1; }
```
```bash
# 12i — 409 row_not_pending. SANCTIONED FIXTURE (the only one in the run): non-pending rows are
# Slice-2/3 flips, unreachable through the Slice-1 API while the job stays editable — so the row is
# PATCHed to 'requested' directly, the guard proven, and the row PATCHed back.
SUPABASE_URL=$(grep -m1 '^PREVIEW_SUPABASE_URL=' .env.reference | cut -d= -f2-); \
SK=$(grep -m1 '^PREVIEW_SUPABASE_SECRET_KEY=' .env.reference | cut -d= -f2-); \
P1=$(grep -m1 '^GATE_PAY_M1=' .gate-scratch | cut -d= -f2-); \
JOB=$(grep -m1 '^GATE_JOB_ID=' .gate-scratch | cut -d= -f2-); \
JWT=$(grep -m1 '^GATE_ADMIN_JWT=' .gate-scratch | cut -d= -f2-); \
curl -s -X PATCH "$SUPABASE_URL/rest/v1/payment_requests?id=eq.$P1" -H "apikey: $SK" -H "Authorization: Bearer $SK" \
  -H 'Content-Type: application/json' -d '{"status":"requested"}' >/dev/null; \
R=$(curl -s -w '\n%{http_code}' -X POST "https://dev.contract.august.style/api/jobs?_action=upsert-payment" -H "Authorization: Bearer $JWT" \
  -H 'Content-Type: application/json' -d "$(jq -n --arg j "$JOB" --arg i "$P1" '{job_id:$j, id:$i, amount_cents:1, kind:"scheduled", trigger_type:"manual"}')"); \
curl -s -X PATCH "$SUPABASE_URL/rest/v1/payment_requests?id=eq.$P1" -H "apikey: $SK" -H "Authorization: Bearer $SK" \
  -H 'Content-Type: application/json' -d '{"status":"pending"}' >/dev/null; \
[ "$(printf '%s' "$R" | tail -1)" = 409 ] && [ "$(printf '%s' "$R" | head -1 | jq -r '.error')" = row_not_pending ] \
  && echo "PASS 12i" || { echo "FAIL 12i: $R"; exit 1; }
```
```bash
# 12j — delete-payment recomputes the summary; payment_deleted event snapshots the row
JWT=$(grep -m1 '^GATE_ADMIN_JWT=' .gate-scratch | cut -d= -f2-); \
JOB=$(grep -m1 '^GATE_JOB_ID=' .gate-scratch | cut -d= -f2-); \
P2=$(grep -m1 '^GATE_PAY_M2=' .gate-scratch | cut -d= -f2-); \
curl -s -X POST "https://dev.contract.august.style/api/jobs?_action=delete-payment" -H "Authorization: Bearer $JWT" \
  -H 'Content-Type: application/json' -d "$(jq -n --arg j "$JOB" --arg i "$P2" '{job_id:$j, id:$i}')" \
  | jq -e --arg i "$P2" '.ok==true and .deleted_id==$i and .schedule_summary.scheduled_cents==350000 and .schedule_summary.balanced==false and .schedule_summary.row_count==2' >/dev/null \
  || { echo "FAIL 12j: delete"; exit 1; }; \
SUPABASE_URL=$(grep -m1 '^PREVIEW_SUPABASE_URL=' .env.reference | cut -d= -f2-); \
SK=$(grep -m1 '^PREVIEW_SUPABASE_SECRET_KEY=' .env.reference | cut -d= -f2-); \
curl -s "$SUPABASE_URL/rest/v1/events?job_id=eq.$JOB&type=eq.payment_deleted&select=id" -H "apikey: $SK" -H "Authorization: Bearer $SK" \
  | jq -e 'length==1' >/dev/null && echo "PASS 12j" || { echo "FAIL 12j: event"; exit 1; }
```
```bash
# 12k — E1: schedule edits ARE content changes. Re-reach agreed (no flags remain; both prior agrees are
# stale after 12's edits), then ONE upsert-payment at agreed → the job reverts to negotiating,
# exactly like fields/sections/money.
JWT=$(grep -m1 '^GATE_ADMIN_JWT=' .gate-scratch | cut -d= -f2-); \
CJWT=$(grep -m1 '^GATE_CLIENT_A_JWT=' .gate-scratch | cut -d= -f2-); \
JOB=$(grep -m1 '^GATE_JOB_ID=' .gate-scratch | cut -d= -f2-); \
curl -s -X POST "https://dev.contract.august.style/api/jobs?_action=agree" -H "Authorization: Bearer $JWT" \
  -H 'Content-Type: application/json' -d "$(jq -n --arg j "$JOB" '{job_id:$j}')" \
  | jq -e '.agreed==false and .awaiting=="other_party"' >/dev/null || { echo "FAIL 12k: admin re-agree"; exit 1; }; \
curl -s -X POST "https://dev.contract.august.style/api/jobs?_action=agree" -H "Authorization: Bearer $CJWT" \
  -H 'Content-Type: application/json' -d "$(jq -n --arg j "$JOB" '{job_id:$j}')" \
  | jq -e '.agreed==true and .status=="agreed"' >/dev/null || { echo "FAIL 12k: client re-agree"; exit 1; }; \
DEP=$(grep -m1 '^GATE_PAY_DEP=' .gate-scratch | cut -d= -f2-); \
curl -s -X POST "https://dev.contract.august.style/api/jobs?_action=upsert-payment" -H "Authorization: Bearer $JWT" \
  -H 'Content-Type: application/json' -d "$(jq -n --arg j "$JOB" --arg i "$DEP" '{job_id:$j, id:$i, amount_cents:120000, kind:"deposit", milestone:"Booking payment", trigger_type:"manual"}')" \
  | jq -e '.ok==true' >/dev/null || { echo "FAIL 12k: upsert at agreed"; exit 1; }; \
SUPABASE_URL=$(grep -m1 '^PREVIEW_SUPABASE_URL=' .env.reference | cut -d= -f2-); \
SK=$(grep -m1 '^PREVIEW_SUPABASE_SECRET_KEY=' .env.reference | cut -d= -f2-); \
curl -s "$SUPABASE_URL/rest/v1/jobs?id=eq.$JOB&select=status" -H "apikey: $SK" -H "Authorization: Bearer $SK" \
  | jq -e '.[0].status=="negotiating"' >/dev/null && echo "PASS 12k (E1 revert)" \
  || { echo "FAIL 12k: schedule edit at agreed did not revert"; exit 1; }
```

*(v8.4.1 note: 12k's interim re-flip also re-sends the `contract_agreed`/`contract_agreed_client` pair and re-stamps both digest columns — expected, each flip is news; 11d pinned the single-flip counts, so repeat counts are not asserted.)*

**13. cancel** — terminal from a live state; every `pending`/`requested` row flips `void`, `paid` untouched; NO email; the client still sees the job read-only; and post-cancel writes are edit-locked (**423**, the pinned every-edit-lock code).

```bash
# 13a fixture: re-mark M1 'requested' so the void sweep is proven over BOTH voidable statuses
# (paid-untouched is asserted structurally: no paid row can exist in Slice 1 — noted, proven in Slice 3's gate)
SUPABASE_URL=$(grep -m1 '^PREVIEW_SUPABASE_URL=' .env.reference | cut -d= -f2-); \
SK=$(grep -m1 '^PREVIEW_SUPABASE_SECRET_KEY=' .env.reference | cut -d= -f2-); \
P1=$(grep -m1 '^GATE_PAY_M1=' .gate-scratch | cut -d= -f2-); \
curl -s -X PATCH "$SUPABASE_URL/rest/v1/payment_requests?id=eq.$P1" -H "apikey: $SK" -H "Authorization: Bearer $SK" \
  -H 'Content-Type: application/json' -d '{"status":"requested"}' >/dev/null; \
JOB=$(grep -m1 '^GATE_JOB_ID=' .gate-scratch | cut -d= -f2-); \
JWT=$(grep -m1 '^GATE_ADMIN_JWT=' .gate-scratch | cut -d= -f2-); \
BEFORE=$(curl -s "$SUPABASE_URL/rest/v1/email_log?job_id=eq.$JOB&select=id" -H "apikey: $SK" -H "Authorization: Bearer $SK" | jq 'length'); \
curl -s -X POST "https://dev.contract.august.style/api/jobs?_action=cancel" -H "Authorization: Bearer $JWT" \
  -H 'Content-Type: application/json' -d "$(jq -n --arg j "$JOB" '{job_id:$j}')" \
  | jq -e '.ok==true and .status=="cancelled"' >/dev/null || { echo "FAIL 13: cancel"; exit 1; }; \
curl -s "$SUPABASE_URL/rest/v1/payment_requests?job_id=eq.$JOB&select=id,status" -H "apikey: $SK" -H "Authorization: Bearer $SK" \
  | jq -e 'all(.[]; .status=="void") and length==2' >/dev/null || { echo "FAIL 13: rows not all void"; exit 1; }; \
AFTER=$(curl -s "$SUPABASE_URL/rest/v1/email_log?job_id=eq.$JOB&select=id" -H "apikey: $SK" -H "Authorization: Bearer $SK" | jq 'length'); \
[ "$BEFORE" = "$AFTER" ] && echo "PASS 13 (cancel + void sweep + NO email)" || { echo "FAIL 13: cancel sent an email"; exit 1; }
```
```bash
# 13b — the client still SEES the cancelled job (read-only record); 13c — post-cancel write → 423 edit_locked
CJWT=$(grep -m1 '^GATE_CLIENT_A_JWT=' .gate-scratch | cut -d= -f2-); \
JWT=$(grep -m1 '^GATE_ADMIN_JWT=' .gate-scratch | cut -d= -f2-); \
JOB=$(grep -m1 '^GATE_JOB_ID=' .gate-scratch | cut -d= -f2-); \
curl -s "https://dev.contract.august.style/api/jobs?_action=get&job_id=$JOB" -H "Authorization: Bearer $CJWT" \
  | jq -e '.job.status=="cancelled"' >/dev/null || { echo "FAIL 13b: client lost read access"; exit 1; }; \
R=$(curl -s -w '\n%{http_code}' -X POST "https://dev.contract.august.style/api/jobs?_action=update-fields" -H "Authorization: Bearer $JWT" \
  -H 'Content-Type: application/json' -d "$(jq -n --arg j "$JOB" '{job_id:$j, fields:[{field_key:"project_scope", value:"post-cancel write"}]}')"); \
[ "$(printf '%s' "$R" | tail -1)" = 423 ] && [ "$(printf '%s' "$R" | head -1 | jq -r '.error')" = edit_locked ] \
  && echo "PASS 13b/13c" || { echo "FAIL 13c: $R"; exit 1; }
```

**14. Inbound email** — the worker → `/api/email?_action=inbound` path (secret verified; wrong secret **401**), `email_log` association (`client_id null` for unknown senders), and the Slice-0 plain-forward rule GONE.

```bash
# 14a wrong secret → 401 unauthorized;  14b known sender associates;  14c unknown sender → client_id null
# The bodies below ARE Phase 1.4's pinned worker envelope, field-for-field: metadata-only JSON carrying
# `from` (envelope MAIL FROM, bare address) · `to` (envelope RCPT TO) · `subject` · `message_id` · `date`
# · `raw_size` · `headers` (the curated five-key subset — subject, message-id, date, in-reply-to,
# references). `from` and `to` are the only REQUIRED members (missing either → 400 invalid_input); the
# whole body lands verbatim in `email_log.payload`. There is no message body: the text lives in Gmail
# via the Worker's forward, so the API never parses MIME.
SEC=$(grep -m1 '^PREVIEW_EMAIL_INBOUND_SECRET=' .env.reference | cut -d= -f2-); \
CE=$(grep -m1 '^GATE_CLIENT_A_EMAIL=' .gate-scratch | cut -d= -f2-); \
R=$(curl -s -w '\n%{http_code}' -X POST "https://dev.contract.august.style/api/email?_action=inbound" -H "x-inbound-secret: wrong-value" \
  -H 'Content-Type: application/json' \
  -d '{"from":"x@example.com","to":"sean@contract.august.style","subject":"nope","message_id":"<gate-14a@test>","date":"Tue, 28 Jul 2026 09:00:00 +0000","raw_size":1,"headers":{"subject":"nope","message-id":"<gate-14a@test>"}}'); \
[ "$(printf '%s' "$R" | tail -1)" = 401 ] && [ "$(printf '%s' "$R" | head -1 | jq -r '.error')" = unauthorized ] || { echo "FAIL 14a: $R"; exit 1; }; \
curl -s -X POST "https://dev.contract.august.style/api/email?_action=inbound" -H "x-inbound-secret: $SEC" -H 'Content-Type: application/json' \
  -d "$(jq -n --arg f "$CE" '{from:$f, to:"sean@contract.august.style", subject:"Gate inbound known", message_id:"<gate-14b@test>",
        date:"Tue, 28 Jul 2026 09:01:00 +0000", raw_size:1,
        headers:{subject:"Gate inbound known", "message-id":"<gate-14b@test>", date:"Tue, 28 Jul 2026 09:01:00 +0000"}}')" \
  | jq -e '.ok==true' >/dev/null || { echo "FAIL 14b: known-sender inbound"; exit 1; }; \
curl -s -X POST "https://dev.contract.august.style/api/email?_action=inbound" -H "x-inbound-secret: $SEC" -H 'Content-Type: application/json' \
  -d '{"from":"stranger@example.com","to":"sean@contract.august.style","subject":"Gate inbound unknown","message_id":"<gate-14c@test>","date":"Tue, 28 Jul 2026 09:02:00 +0000","raw_size":1,"headers":{"subject":"Gate inbound unknown","message-id":"<gate-14c@test>"}}' \
  | jq -e '.ok==true' >/dev/null || { echo "FAIL 14c: unknown-sender inbound"; exit 1; }; \
SUPABASE_URL=$(grep -m1 '^PREVIEW_SUPABASE_URL=' .env.reference | cut -d= -f2-); \
SK=$(grep -m1 '^PREVIEW_SUPABASE_SECRET_KEY=' .env.reference | cut -d= -f2-); \
CID=$(grep -m1 '^GATE_CLIENT_A_ID=' .gate-scratch | cut -d= -f2-); \
curl -s "$SUPABASE_URL/rest/v1/email_log?direction=eq.in&subject=eq.Gate%20inbound%20known&select=client_id" -H "apikey: $SK" -H "Authorization: Bearer $SK" \
  | jq -e --arg c "$CID" '.[0].client_id==$c' >/dev/null || { echo "FAIL 14b: association"; exit 1; }; \
curl -s "$SUPABASE_URL/rest/v1/email_log?direction=eq.in&subject=eq.Gate%20inbound%20unknown&select=client_id" -H "apikey: $SK" -H "Authorization: Bearer $SK" \
  | jq -e '.[0].client_id==null' >/dev/null && echo "PASS 14a/14b/14c" || { echo "FAIL 14c: unknown not null"; exit 1; }
```
```bash
# 14d — REAL end-to-end: an actual message to sean@contract.august.style rides Routing → the Worker → the API
RK=$(grep -m1 '^PREVIEW_RESEND_API_KEY=' .env.reference | cut -d= -f2-); \
STAMP=$(date +%s); \
curl -s -X POST https://api.resend.com/emails -H "Authorization: Bearer $RK" -H 'Content-Type: application/json' \
  -d "$(jq -n --arg s "Gate roundtrip $STAMP" '{from:"sean@contract.august.style", to:["sean@contract.august.style"], subject:$s, text:"gate inbound roundtrip"}')" \
  | jq -e '.id' >/dev/null && { { grep -v '^GATE_INBOUND_STAMP=' .gate-scratch 2>/dev/null || true; printf 'GATE_INBOUND_STAMP=%s\n' "$STAMP"; } > .gate-scratch.tmp && mv .gate-scratch.tmp .gate-scratch; echo "sent — now poll:"; } \
  || { echo "FAIL 14d: Resend send"; exit 1; }
```
```bash
# poll (RE-RUN this command until PASS — routing latency is real, typically under a minute; no sleep loops)
SUPABASE_URL=$(grep -m1 '^PREVIEW_SUPABASE_URL=' .env.reference | cut -d= -f2-); \
SK=$(grep -m1 '^PREVIEW_SUPABASE_SECRET_KEY=' .env.reference | cut -d= -f2-); \
STAMP=$(grep -m1 '^GATE_INBOUND_STAMP=' .gate-scratch | cut -d= -f2-); \
curl -s "$SUPABASE_URL/rest/v1/email_log?direction=eq.in&subject=eq.Gate%20roundtrip%20$STAMP&select=id" -H "apikey: $SK" -H "Authorization: Bearer $SK" \
  | jq -e 'length>=1' >/dev/null && echo "PASS 14d: roundtrip landed" || echo "not yet — re-run"
```
```bash
# 14e — the Slice-0 plain-forward rule is GONE; the matching rule targets the WORKER
# ⚠ needs-verify at execution: the routing-rules API path for a SUBDOMAIN-scoped address
# (zone-level shown; Cloudflare's subdomain Email Routing surface may nest differently — landmine-13 kin).
CLOUDFLARE_ZONE_ID=$(grep -m1 '^CLOUDFLARE_ZONE_ID=' .env.reference | cut -d= -f2-); \
RULES=$(curl -s "https://api.cloudflare.com/client/v4/zones/$CLOUDFLARE_ZONE_ID/email/routing/rules" -H "Authorization: Bearer $CLOUDFLARE_API_TOKEN"); \
printf '%s' "$RULES" | jq -e '[.result[] | select((.matchers[]?.value // "") | contains("contract.august.style"))] as $r
  | ($r | length) > 0 and all($r[]; .actions[0].type=="worker")' >/dev/null \
  && echo "PASS 14e: worker-routed, plain-forward gone" || { echo "FAIL 14e: $RULES"; exit 1; }
```

### B. Tenant-isolation negatives (run as a hostile second client)

```bash
# B1 — mint the hostile actor: create client B, clear the gate, capture GATE_CLIENT_B_JWT (steps 2–3 condensed)
JWT=$(grep -m1 '^GATE_ADMIN_JWT=' .gate-scratch | cut -d= -f2-); \
SUPABASE_URL=$(grep -m1 '^PREVIEW_SUPABASE_URL=' .env.reference | cut -d= -f2-); \
PK=$(grep -m1 '^SUPABASE_PUBLISHABLE_KEY=' .env.reference | cut -d= -f2-); \
BEMAIL="sean@august.style"; \
RESP=$(curl -s -X POST "https://dev.contract.august.style/api/auth?_action=create-client" -H "Authorization: Bearer $JWT" \
  -H 'Content-Type: application/json' -d "$(jq -n --arg e "$BEMAIL" '{name:"Gate Client B", email:$e}')"); \
BCUS=$(printf '%s' "$RESP" | jq -r '.client.id'); BTMP=$(printf '%s' "$RESP" | jq -r '.temp_password'); \
[ -n "$BCUS" ] && [ "$BCUS" != null ] && [ -n "$BTMP" ] && [ "$BTMP" != null ] || { echo "FAIL B1: $RESP"; exit 1; }; \
BTJWT=$(curl -s "$SUPABASE_URL/auth/v1/token?grant_type=password" -H "apikey: $PK" -H 'Content-Type: application/json' \
  -d "$(jq -n --arg e "$BEMAIL" --arg p "$BTMP" '{email:$e,password:$p}')" | jq -r '.access_token'); \
BPW=$(openssl rand -base64 18 | tr -d '/+='); \
curl -s -X POST "https://dev.contract.august.style/api/auth?_action=change-password" -H "Authorization: Bearer $BTJWT" \
  -H 'Content-Type: application/json' -d "$(jq -n --arg p "$BPW" '{new_password:$p}')" | jq -e '.ok==true' >/dev/null || { echo "FAIL B1: change"; exit 1; }; \
BJWT=$(curl -s "$SUPABASE_URL/auth/v1/token?grant_type=password" -H "apikey: $PK" -H 'Content-Type: application/json' \
  -d "$(jq -n --arg e "$BEMAIL" --arg p "$BPW" '{email:$e,password:$p}')" | jq -r '.access_token'); \
[ -n "$BJWT" ] && [ "$BJWT" != null ] || { echo "FAIL B1: B re-auth"; exit 1; }; \
{ grep -v -e '^GATE_CLIENT_B_ID=' -e '^GATE_CLIENT_B_JWT=' .gate-scratch 2>/dev/null || true; \
  printf 'GATE_CLIENT_B_ID=%s\nGATE_CLIENT_B_JWT=%s\n' "$BCUS" "$BJWT"; } > .gate-scratch.tmp && mv .gate-scratch.tmp .gate-scratch; \
echo "PASS B1: $BCUS"
```
```bash
# B2/B3 — B cannot read or write A's job: 404 not_found on get / update-fields / agree, and the
# response is EXACTLY the error envelope — no title, no fields, nothing (existence-hiding)
BJWT=$(grep -m1 '^GATE_CLIENT_B_JWT=' .gate-scratch | cut -d= -f2-); \
JOB=$(grep -m1 '^GATE_JOB_ID=' .gate-scratch | cut -d= -f2-); \
R=$(curl -s -w '\n%{http_code}' "https://dev.contract.august.style/api/jobs?_action=get&job_id=$JOB" -H "Authorization: Bearer $BJWT"); \
[ "$(printf '%s' "$R" | tail -1)" = 404 ] || { echo "FAIL B2: status"; exit 1; }; \
BODY=$(printf '%s' "$R" | head -1); \
[ "$(printf '%s' "$BODY" | jq -c 'keys')" = '["error"]' ] && [ "$(printf '%s' "$BODY" | jq -r '.error')" = not_found ] \
  || { echo "FAIL B2: leaky envelope: $BODY"; exit 1; }; \
printf '%s' "$BODY" | grep -qi "Gate lifecycle" && { echo "FAIL B2: title leaked"; exit 1; }; \
for ACT in update-fields agree; do \
  R=$(curl -s -w '\n%{http_code}' -X POST "https://dev.contract.august.style/api/jobs?_action=$ACT" -H "Authorization: Bearer $BJWT" \
    -H 'Content-Type: application/json' -d "$(jq -n --arg j "$JOB" '{job_id:$j, fields:[{field_key:"project_scope", value:"hostile"}]}')"); \
  [ "$(printf '%s' "$R" | tail -1)" = 404 ] && [ "$(printf '%s' "$R" | head -1 | jq -r '.error')" = not_found ] \
    || { echo "FAIL B3 ($ACT): $R"; exit 1; }; \
done; echo "PASS B2/B3"
```
```bash
# B4 — admin-only actions from a client role → 403 admin_only (get-client, list-clients, upsert-payment, cancel)
BJWT=$(grep -m1 '^GATE_CLIENT_B_JWT=' .gate-scratch | cut -d= -f2-); \
CID=$(grep -m1 '^GATE_CLIENT_A_ID=' .gate-scratch | cut -d= -f2-); \
JOB=$(grep -m1 '^GATE_JOB_ID=' .gate-scratch | cut -d= -f2-); \
for CALL in "auth get-client $(jq -nc --arg c "$CID" '{client_id:$c}')" \
            "auth list-clients {}" \
            "jobs upsert-payment $(jq -nc --arg j "$JOB" '{job_id:$j, amount_cents:1, kind:"scheduled", trigger_type:"manual"}')" \
            "jobs cancel $(jq -nc --arg j "$JOB" '{job_id:$j}')"; do \
  set -- $CALL; FILE=$1; ACT=$2; shift 2; DATA="$*"; \
  R=$(curl -s -w '\n%{http_code}' -X POST "https://dev.contract.august.style/api/$FILE?_action=$ACT" -H "Authorization: Bearer $BJWT" \
    -H 'Content-Type: application/json' -d "$DATA"); \
  [ "$(printf '%s' "$R" | tail -1)" = 403 ] && [ "$(printf '%s' "$R" | head -1 | jq -r '.error')" = admin_only ] \
    || { echo "FAIL B4 ($FILE/$ACT): $R"; exit 1; }; \
done; echo "PASS B4"
```
```bash
# B5 — absent AND garbage JWTs → 401 unauthorized on every gated action sampled across both files
JOB=$(grep -m1 '^GATE_JOB_ID=' .gate-scratch | cut -d= -f2-); \
for AUTHHDR in "" "Authorization: Bearer not-a-real-token"; do \
  for CALL in "auth me GET" "auth list-clients POST" "jobs get GET" "jobs update-fields POST" "jobs agree POST"; do \
    set -- $CALL; FILE=$1; ACT=$2; METHOD=$3; \
    if [ "$METHOD" = GET ]; then URL="https://dev.contract.august.style/api/$FILE?_action=$ACT&job_id=$JOB"; \
      R=$(curl -s -w '\n%{http_code}' ${AUTHHDR:+-H "$AUTHHDR"} "$URL"); \
    else R=$(curl -s -w '\n%{http_code}' -X POST ${AUTHHDR:+-H "$AUTHHDR"} -H 'Content-Type: application/json' \
      -d "$(jq -nc --arg j "$JOB" '{job_id:$j}')" "https://dev.contract.august.style/api/$FILE?_action=$ACT"); fi; \
    [ "$(printf '%s' "$R" | tail -1)" = 401 ] && [ "$(printf '%s' "$R" | head -1 | jq -r '.error')" = unauthorized ] \
      || { echo "FAIL B5 ($FILE/$ACT hdr='$AUTHHDR'): $R"; exit 1; }; \
  done; \
done; echo "PASS B5"
```
```bash
# B6 — machine endpoints reject a missing/wrong secret → 401 unauthorized (email inbound re-asserted; health)
R=$(curl -s -w '\n%{http_code}' -X POST "https://dev.contract.august.style/api/email?_action=inbound" -H 'Content-Type: application/json' -d '{}'); \
[ "$(printf '%s' "$R" | tail -1)" = 401 ] || { echo "FAIL B6: inbound no-secret: $R"; exit 1; }; \
R=$(curl -s -w '\n%{http_code}' -H "Authorization: Bearer wrong-cron-secret" "https://dev.contract.august.style/api/health"); \
[ "$(printf '%s' "$R" | tail -1)" = 401 ] && echo "PASS B6" || { echo "FAIL B6: health wrong-secret: $R"; exit 1; }
```
```bash
# B7 — the ENVELOPE is the boundary. Phase 1.2's behavioral pin: the client's `jobs.get` envelope is
# IDENTICAL to the admin's except `viewer.role`. Nothing is stripped WITHIN objects, because nothing in
# the envelope is admin-internal — it is all the client's own data, jointly-negotiated content, or
# contract-visible money/schedule — and the isolation boundary is JOB-level (404 existence-hiding via
# requireJobAccess), never field-level. So the assert is both halves: the exact pinned top-level key set
# (incl. the agreement block), AND the two roles' key sets being byte-identical with only viewer.role
# differing. (`jobs list` carries the seam's one role-shaped exception — admin rows add `client_id`, 7b;
# `get` has none.) The envelope is an explicit pick-list, never `select *`, so a future admin-internal
# column would have to be added deliberately — and this assert is what catches it if it is.
CJWT=$(grep -m1 '^GATE_CLIENT_A_JWT=' .gate-scratch | cut -d= -f2-); \
JWT=$(grep -m1 '^GATE_ADMIN_JWT=' .gate-scratch | cut -d= -f2-); \
JOB=$(grep -m1 '^GATE_JOB_ID=' .gate-scratch | cut -d= -f2-); \
CENV=$(curl -s "https://dev.contract.august.style/api/jobs?_action=get&job_id=$JOB" -H "Authorization: Bearer $CJWT"); \
AENV=$(curl -s "https://dev.contract.august.style/api/jobs?_action=get&job_id=$JOB" -H "Authorization: Bearer $JWT"); \
CKEYS=$(printf '%s' "$CENV" | jq -c 'keys_unsorted | sort'); AKEYS=$(printf '%s' "$AENV" | jq -c 'keys_unsorted | sort'); \
[ "$CKEYS" = '["agreement","client","contract_fields","contract_sections","events","job","money","payments","schedule_summary","viewer"]' ] \
  || { echo "FAIL B7: client envelope keys are not the pinned set: $CKEYS"; exit 1; }; \
[ "$AKEYS" = "$CKEYS" ] || { echo "FAIL B7: admin and client envelope key sets differ: $AKEYS vs $CKEYS"; exit 1; }; \
printf '%s' "$CENV" | jq -e '.viewer.role=="client"' >/dev/null && printf '%s' "$AENV" | jq -e '.viewer.role=="admin"' >/dev/null \
  && echo "PASS B7: envelope key set exact and role-identical — viewer.role is the only difference" \
  || { echo "FAIL B7: viewer.role wrong for one of the two roles"; exit 1; }
```

### §A/§B cleanup (run last; per § Method the run records what it minted)

```bash
# Both gate jobs are already cancelled (step 13 for the lifecycle job — its rows are a frozen void
# ledger; step 9e cancels the sweep job as its last act). Cleanup is one deletion: the run's scratch
# file. `.env.reference` was never written to, so the durable key record needs no repair. OPTIONAL
# deep-clean (Stripe test customer + auth users + clients rows) is deliberately NOT automated —
# test-mode residue is harmless and the ids stay greppable in this run's terminal log if ever wanted.
rm -f .gate-scratch .gate-scratch.tmp; \
[ ! -e .gate-scratch ] && echo "PASS cleanup: .gate-scratch removed" || { echo "FAIL cleanup: .gate-scratch survived"; exit 1; }
```

**Sean's ONE batched inbox checkpoint (end of the run)**: the invite renders + carries no credential; exactly one change-review digest per closed session (not one per edit), and every digest line is HUMAN — catalog labels and section titles, `$X,XXX.XX` money, no raw `field_key`/`section_key`/cent value anywhere (v8.4.1); the pure-approval digest (10-d) arrived with the approvals roll-up; the agreement-complete PAIR arrived — `contract_agreed` To him, plus the BCC copy of the client's `contract_agreed_client`; repeat flips (12a/12k) re-sent the pair; every send shows the BCC copy at `sean@august.style` (standing transport rule, once per template kind).

### C. Browser flows (the additive lap, after Phase 1.5 wires CD's UI)

- The full §A narrative once more, through the real surfaces: login → dashboard → create-client reveal (one-time; un-recoverable after dismiss) → create-job → open-to-client → both-party negotiation with visible flag states + the revert feedback → schedule editor with the live balance meter → agree → cancelled-job read-only view.
- **The nested-tree editor**: insert-BETWEEN (click between rows, at both tiers) lands the new row exactly there and the computed numbers renumber live; **drag-reorder moves a row and visibly flags the other party** (a reorder IS a contract change); deleting a parent section **confirms LOUDLY that its subsections go with it** (cascade), then both vanish; sub-points render as (i)/(ii) list lines inside a body, never as rows.
- **The values MODAL, both roles**: admin — a job-creation wizard step seeded with the terms starters, re-openable from the job view; client — opens on first open of a negotiating contract, re-openable via the persistent "Terms & numbers" affordance. Confirm submits ONLY changed values through the normal actions (assert in the network log: one `update-fields` batch; **zero changes → zero requests**); a field flagged for the viewer shows its review state and demands its reasoning inline.
- **The review flow as experienced**: the directed review list on session open (catalog-order fields, then tree-order sections, each change legible with its reasoning); per-change **approve / edit (reasoning) / reject (reasoning)**; after clearing the list, the **"Are you still done making edits?"** prompt (default YES; declining keeps editing); "Both parties are done — ready to finalize" at agreed; the revert surfaced clearly on any content edit at agreed (schedule rows included, per E1).
- The client first-login gate as EXPERIENCED: only the change-password screen reachable; after change + refresh the portal opens.
- Address autocomplete: one lookup fills the five structured fields (and the fields stay hand-editable); the request carries the pinned Essentials field mask + a session token (assert in the network log — the cost invariant is a functional requirement).
- `prefers-reduced-motion` honored; keyboard-only pass over every action; the three emails render acceptably in a real client (Gmail).

### D. Slice-1 ship bar

All of §A + §B green as a single scripted sequence (re-runnable; each run self-contained) BEFORE the backend is called done; §C green before Slice 1 as a whole is called shipped. Any failure = stop, fix via the method (a doc bug folds back into the guide; a code bug fixes forward), re-run from the top of the failing section.

## Slices 2–4 — what each will owe this doc (direction; detailed when each slice details)

- **Slice 2**: template skeleton-insert verified by the `documents.get` read-back diff against the FRAME token set + the `{{contract_body}}` anchor (templates addendum §5/§7); a full render pair (review copy — blank contractor block + blank dates — and signed copy) for a real job with the body BUILT from the live tree (computed 1./1.1 numbering, party-added sections in place, no deleted-section residue; assert NO literal `{{` survives in either exported PDF); the VERIFIED signing ceremony end-to-end (client signs → status stays `signing` + admin `signature_review` email → re-sign upsert → `approve-signature` → the one combined email: signed PDF + first invoice + first payment request); effective date stamped ONCE at approve-signature and stable across renders. (The token-preservation negatives are SLICE 1 — §A step 8i; Slice 2 owes only the render-side complement: no literal `{{` survives into an exported PDF, asserted above.)
- **Slice 3**: Stripe test-mode checkout end-to-end (probe the live bundle first — landmine 1); webhook + return-page double-fire idempotency; cron firing + reminder dedupe (`last_reminded_at`); void/cancel expiring open sessions; the completed-but-void branch surfacing.
- **Slice 4**: the go-live gate — live-mode webhook, prod domain serving the app, the legacy client's real outstanding payment collected as the live proof, payments-OFF posture for the dev preview against the shared prod DB.
