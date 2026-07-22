-- clients: profile; auth link. Admin is an auth user with app_metadata.role='admin', not a row here.
create table clients (
  id text primary key,                       -- cus_<stem> from mkid
  auth_user_id uuid unique references auth.users(id) on delete restrict,
  name text not null, business text, title text,
  email text not null unique,                -- unique: Slice 1 associates inbound mail by from-addr
  phone text, address jsonb,
  stripe_customer_id text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
-- jobs: one engagement; status is the single state machine (replaces legacy FluxGate timestamps)
create table jobs (
  id text primary key,                       -- job_<stem> from mkid (family stem shared with pay_)
  client_id text not null references clients(id) on delete restrict,
  title text not null,
  status text not null default 'draft'
    check (status in ('draft','negotiating','agreed','signing','signed','active','complete','cancelled')),
  -- Money is negotiated, not known at creation: total defaults 0 and is set/updated during
  -- negotiation (possibly more than once), in ANY order relative to the discount (Sean: values are
  -- filled freely, nothing locked until finalization). So discount<=total is NOT a continuous CHECK
  -- (that would force total-before-discount) — it's validated at signing-activation, where the
  -- schedule-sum invariant (sum(positive rows) = total - discount) already makes discount>total
  -- unsatisfiable and catches it. Net owed = total_cents - discount_cents.
  total_cents int not null default 0 check (total_cents >= 0),      -- GROSS contract value (pre-discount)
  discount_cents int not null default 0 check (discount_cents >= 0),

  work_start date, work_end date, legal_jurisdiction text,
  contractor_legal_name text not null default 'Sean August Horvath',
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
-- contract_fields: one row per {{placeholder}} value; the negotiation surface
create table contract_fields (
  job_id text not null references jobs(id) on delete cascade,
  field_key text not null,
  value text,
  updated_by text check (updated_by in ('admin','client')),
  pending_review_by text check (pending_review_by in ('admin','client')),
  updated_at timestamptz not null default now(),
  primary key (job_id, field_key)
);
-- contract_sections: contract body, seeded from a prefab library but fully CRUD by EITHER party
-- during negotiation (add / edit / delete — so a marketing contract can drop the web-design
-- boilerplate and add its own). Same review-flag mechanic as contract_fields: an edit flags the
-- other party. Rows are position-ordered; `position` is deliberately NOT unique (unlike
-- payment_requests, where position is load-bearing for first-payment firing) — section order is
-- presentational and UX-managed, and a unique constraint would make reorder swaps painful; the
-- Slice-2 design pass may tighten it. A delete is a real row delete (negotiation history lives
-- in events). Exact placeholder decomposition + the add/delete UX are a Slice-2 design-pass output.
create table contract_sections (
  job_id text not null references jobs(id) on delete cascade,
  section_key text not null,
  position int not null,
  title text not null,
  body text not null,                        -- contains {{placeholders}}
  is_edited boolean not null default false,
  updated_by text check (updated_by in ('admin','client')),
  pending_review_by text check (pending_review_by in ('admin','client')),
  updated_at timestamptz not null default now(),
  primary key (job_id, section_key)
);
-- signatures: legal record; contractor row automated, client row from typed name+date.
-- Audit columns (ip/user_agent, populated at sign time in Slice 2) + document_id FK added
-- via ALTER after documents exists (creation order) — the exact contract PDF signed, sha256 in documents.
create table signatures (
  id bigserial primary key,
  job_id text not null references jobs(id) on delete cascade,
  party text not null check (party in ('contractor','client')),
  legal_name text not null, signed_date timestamptz not null,
  signature_image_url text,
  ip text, user_agent text,
  created_at timestamptz not null default now(),
  unique (job_id, party)
);
-- payment_requests: the flexible payment schedule; balance is ALWAYS computed, never stored.
-- Model (Sean 2026-07-20): a project amount, an optional discount, an optional booking payment
-- (kind='deposit', due on signing), and any number of milestone payments each carrying its own
-- `milestone` description + trigger. Filled/edited in ANY order during negotiation (no forced
-- sequence); no fixed count, no default split. Stripe never sees the schedule — only a single
-- row's amount at checkout time, as ad-hoc price_data. Rows are NOT seeded at job creation;
-- they're authored during Slice 1's negotiation flow and must exist (summing to net owed) before
-- signing is activated. Authoring UX + enforcement point = Slice-1 design-pass output.
-- `position` HERE is load-bearing (first-by-position fires the booking/first payment at signing), so
-- unlike contract_sections it carries `unique(job_id, position)` below. Consequence for the Slice-1
-- editor: IF it lets the admin reorder milestone rows, a naive two-step position swap transiently
-- violates that unique constraint — do it as a deferred-constraint or temp-offset swap; if positions
-- are creation-order-only (never user-reordered), no special handling is needed. The two options do NOT
-- cost the same: this INLINE `unique(...)` is NOT DEFERRABLE by default, so the deferred-constraint path
-- first needs a constraint-recreating migration (drop + re-add ... deferrable initially immediate), while
-- temp-offset costs nothing — the design pass should price both. Which one is a Slice-1 design-pass
-- input (the same pass that owns the authoring UX).
create table payment_requests (
  id text primary key,                       -- pay_<stem> (same stem as its job)
  job_id text not null references jobs(id) on delete cascade,
  position int not null,
  amount_cents int not null check (amount_cents > 0),
  kind text not null check (kind in ('deposit','scheduled','completion','final')),
  milestone text,                            -- what this payment is FOR (e.g. "on first draft delivery"); shown on invoices
  trigger_type text not null check (trigger_type in ('date','manual')),
  due_date date,
  status text not null default 'pending'
    check (status in ('pending','requested','paid','void')),
  stripe_checkout_session_id text, stripe_payment_intent_id text, receipt_url text,
  requested_at timestamptz, paid_at timestamptz, last_reminded_at timestamptz,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique (job_id, position)
);
-- documents: generated-PDF metadata; files live in the private Storage bucket
create table documents (
  id bigserial primary key,
  job_id text not null references jobs(id) on delete cascade,
  payment_request_id text references payment_requests(id) on delete set null,
  kind text not null check (kind in ('contract','signed_contract','invoice','balance')),
  gdoc_file_id text, storage_path text not null, sha256 text not null,
  created_at timestamptz not null default now()
);
alter table signatures add column document_id bigint references documents(id) on delete set null;
-- events: append-only activity log (field-change history, agreements, payments, sends)
create table events (
  id bigserial primary key,
  job_id text references jobs(id) on delete cascade,
  actor text check (actor in ('admin','client','system')),
  type text not null, payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
-- email_log: every send + receive
create table email_log (
  id bigserial primary key,
  job_id text references jobs(id) on delete set null,
  client_id text references clients(id) on delete set null,
  direction text not null check (direction in ('in','out')),
  from_addr text not null, to_addr text not null, subject text,
  template_key text, message_id text, status text,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
-- RLS: enabled everywhere, NO policies — all access via /api with the secret key after JWT verification.
-- NOTE (needs-verification): the storage.buckets insert below may be rejected on newer projects
-- (storage schema owned by supabase_storage_admin). If `db push` refuses it, remove it from the
-- migration and create the bucket once via Dashboard → Storage (private, name "documents").
alter table clients enable row level security;
alter table jobs enable row level security;
alter table contract_fields enable row level security;
alter table contract_sections enable row level security;
alter table signatures enable row level security;
alter table payment_requests enable row level security;
alter table documents enable row level security;
alter table events enable row level security;
alter table email_log enable row level security;
-- updated_at maintenance: moddatetime trigger per table that carries the column
-- (extension ships with Supabase; supabase.com/docs/guides/database/postgres/triggers)
create extension if not exists moddatetime schema extensions;
create trigger set_updated_at before update on clients
  for each row execute procedure extensions.moddatetime(updated_at);
create trigger set_updated_at before update on jobs
  for each row execute procedure extensions.moddatetime(updated_at);
create trigger set_updated_at before update on contract_fields
  for each row execute procedure extensions.moddatetime(updated_at);
create trigger set_updated_at before update on contract_sections
  for each row execute procedure extensions.moddatetime(updated_at);
create trigger set_updated_at before update on payment_requests
  for each row execute procedure extensions.moddatetime(updated_at);
