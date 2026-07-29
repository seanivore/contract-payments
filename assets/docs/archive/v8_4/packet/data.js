// data.js — SEAM artifact (Slice 1: Clients & negotiation)
// Packet v8.4.1 — same stamp on every file in this packet.
// ---------------------------------------------------------------------------
// Field names match the real /api responses LINE-FOR-LINE (see data-flow.md), so
// these arrays can later swap for real responses without touching markup.
// The RAW arrays below (clients, jobs, contract_fields, contract_sections,
// payments, events) are the ONLY stored state. money, schedule_summary, the
// viewer-relative field state, and the `agreement` block are COMPUTED (helpers
// below) — never stored. All money is integer cents.
//
// Handback discipline: this file is SEAM. Port the added helpers/field names;
// NEVER overwrite the real data layer with these mock rows. The mock `api`
// mutations exist only to make the static sandbox interactive.
// ---------------------------------------------------------------------------

// The contract-field catalog (see contract-fields.catalog.md) — the form renders from this.
export const CATALOG = [
  { order: 10,  field_key: 'client_name',            label: 'Client full / legal name',  type: 'text',     class: 'identity',   edit: 'either-party', req: true  },
  { order: 20,  field_key: 'client_business',        label: 'Client business name',       type: 'text',     class: 'identity',   edit: 'either-party', req: false },
  { order: 30,  field_key: 'client_title',           label: 'Client title / role',        type: 'text',     class: 'identity',   edit: 'either-party', req: false },
  { order: 40,  field_key: 'client_email',           label: 'Client email (as printed on contract)', type: 'email', class: 'projection', edit: 'read-only', req: true  },
  { order: 50,  field_key: 'client_phone',           label: 'Client phone',               type: 'tel',      class: 'identity',   edit: 'either-party', req: false },
  { order: 60,  field_key: 'client_address_line1',   label: 'Street address',             type: 'text',     class: 'identity',   edit: 'either-party', req: false },
  { order: 70,  field_key: 'client_address_city',    label: 'City',                       type: 'text',     class: 'identity',   edit: 'either-party', req: false },
  { order: 80,  field_key: 'client_address_state',   label: 'State / region',             type: 'text',     class: 'identity',   edit: 'either-party', req: false },
  { order: 90,  field_key: 'client_address_postal',  label: 'Postal code',                type: 'text',     class: 'identity',   edit: 'either-party', req: false },
  { order: 100, field_key: 'client_address_country', label: 'Country',                    type: 'text',     class: 'identity',   edit: 'either-party', req: false },
  { order: 110, field_key: 'contractor_legal_name',  label: 'Contractor legal name',      type: 'text',     class: 'identity',   edit: 'admin-only',   req: true  },
  { order: 120, field_key: 'project_title',          label: 'Project name',               type: 'text',     class: 'projection', edit: 'read-only',    req: true  },
  { order: 130, field_key: 'project_scope',          label: 'Scope of work (client-readable)', type: 'textarea', class: 'stored', edit: 'either-party', req: true  },
  { order: 140, field_key: 'deliverables',           label: 'Deliverables',               type: 'textarea', class: 'stored',     edit: 'either-party', req: true  },
  { order: 160, field_key: 'work_start',             label: 'Work start date',            type: 'date',     class: 'stored',     edit: 'either-party', req: true  },
  { order: 180, field_key: 'legal_jurisdiction',     label: 'Governing-law jurisdiction', type: 'text',     class: 'stored',     edit: 'either-party', req: true  },
  { order: 200, field_key: 'subtotal',               label: 'Subtotal (gross)',           type: 'money',    class: 'projection', edit: 'read-only',    req: false },
  { order: 210, field_key: 'discount',               label: 'Discount',                   type: 'money',    class: 'projection', edit: 'read-only',    req: false },
  { order: 220, field_key: 'total_due',              label: 'Total due (net owed)',       type: 'money',    class: 'projection', edit: 'read-only',    req: false },
  // Terms — the negotiable clause numbers (catalog orders 230–310). The ONLY fields with a seeded
  // starter: they seed WITH their default (value = default at job creation). Defaults are the
  // stored value strings: money = integer cents; number = plain decimal strings ('number' renders
  // as a numeric input; the CONTRACT prints it via legal spell-out, e.g. "seven (7)").
  { order: 230, field_key: 'net_payment_days',        label: 'Net payment window (days)',      type: 'number', class: 'stored', edit: 'either-party', req: true, default: '7'     },
  { order: 240, field_key: 'late_fee',                label: 'Late fee, per repeat window',    type: 'money',  class: 'stored', edit: 'either-party', req: true, default: '15000' },
  { order: 250, field_key: 'revision_day_rate',       label: 'Revision day rate',              type: 'money',  class: 'stored', edit: 'either-party', req: true, default: '43500' },
  { order: 260, field_key: 'revision_hourly_rate',    label: 'Revision hourly rate',           type: 'money',  class: 'stored', edit: 'either-party', req: true, default: '8800'  },
  { order: 270, field_key: 'revision_hours_threshold',label: 'Hourly-rate threshold (hours)',  type: 'number', class: 'stored', edit: 'either-party', req: true, default: '3'     },
  { order: 280, field_key: 'exclusivity_months',      label: 'Exclusivity period (months)',    type: 'number', class: 'stored', edit: 'either-party', req: true, default: '3'     },
  { order: 290, field_key: 'termination_notice_days', label: 'Termination notice (days)',      type: 'number', class: 'stored', edit: 'either-party', req: true, default: '7'     },
  { order: 300, field_key: 'adjustment_window_days',  label: 'Free-adjustment window (days)',  type: 'number', class: 'stored', edit: 'either-party', req: true, default: '30'    },
  { order: 310, field_key: 'revision_window_hours',   label: 'Revision session window (hours)',type: 'number', class: 'stored', edit: 'either-party', req: true, default: '24'    },
];

// ---- Raw stored state -------------------------------------------------------

const clients = [
  { id: 'cus_ab12cd', auth_user_id: 'uuid-1', name: 'Dana Reyes', business: 'Reyes Studio', title: 'Owner',
    email: 'dana@reyes.studio', phone: '+1 555 0100',
    address: { line1: '12 Main St', city: 'Austin', state: 'TX', postal_code: '78701', country: 'US' },
    stripe_customer_id: 'cus_stripe_1', created_at: '2026-07-20T10:00:00Z', updated_at: '2026-07-20T10:00:00Z' },
  { id: 'cus_ef34gh', auth_user_id: 'uuid-2', name: 'Marlow Chen', business: 'Northlight', title: 'Founder',
    email: 'marlow@northlight.co', phone: '+1 555 0142',
    address: { line1: '400 Oak Ave', city: 'Portland', state: 'OR', postal_code: '97201', country: 'US' },
    stripe_customer_id: 'cus_stripe_2', created_at: '2026-07-21T09:00:00Z', updated_at: '2026-07-21T09:00:00Z' },
];

const jobs = [
  // A draft — client can't see it yet.
  { id: 'job_zz99xx', client_id: 'cus_ef34gh', title: 'Brand refresh', status: 'draft',
    total_cents: 0, discount_cents: 0, work_start: null, legal_jurisdiction: null,
    contractor_legal_name: 'Sean August Horvath', created_at: '2026-07-22T08:00:00Z', updated_at: '2026-07-22T08:00:00Z' },
  // A live negotiation — the demo's centrepiece.
  { id: 'job_7q4r9t', client_id: 'cus_ab12cd', title: 'Marketing site build', status: 'negotiating',
    total_cents: 500000, discount_cents: 50000, work_start: null, legal_jurisdiction: null,
    contractor_legal_name: 'Sean August Horvath', created_at: '2026-07-22T06:14:52Z', updated_at: '2026-07-22T06:20:00Z' },
];

// contract_fields for job_7q4r9t (seeded from CATALOG stored+identity classes; a couple carry live review flags).
const contract_fields = [
  f('job_7q4r9t', 'client_name', 'Dana Reyes', 'admin', null),
  f('job_7q4r9t', 'client_business', 'Reyes Studio', 'client', 'admin'),      // client edited → admin must review
  f('job_7q4r9t', 'client_title', 'Owner', 'admin', null),
  // client_email is a projection from clients.email (not a seeded row) — the form reads it from the envelope's client.email
  f('job_7q4r9t', 'client_phone', '+1 555 0100', 'admin', null),
  f('job_7q4r9t', 'client_address_line1', '12 Main St', 'admin', null),
  f('job_7q4r9t', 'client_address_city', 'Austin', 'admin', null),
  f('job_7q4r9t', 'client_address_state', 'TX', 'admin', null),
  f('job_7q4r9t', 'client_address_postal', '78701', 'admin', null),
  f('job_7q4r9t', 'client_address_country', 'US', 'admin', null),
  f('job_7q4r9t', 'contractor_legal_name', 'Sean August Horvath', 'admin', null),
  // project_title is a projection from jobs.title (not a seeded row); money + project_title projections are computed.
  f('job_7q4r9t', 'project_scope', 'Design + build a 6-page marketing site', 'admin', 'client'), // admin edited → client reviews
  f('job_7q4r9t', 'deliverables', '', 'admin', null),
  f('job_7q4r9t', 'work_start', '', 'admin', null),
  f('job_7q4r9t', 'legal_jurisdiction', '', 'admin', null),
  // Terms rows seed WITH their catalog default (value = default), seed-settled (both flags null).
  f('job_7q4r9t', 'net_payment_days', '7', null, null),
  f('job_7q4r9t', 'late_fee', '15000', null, null),
  f('job_7q4r9t', 'revision_day_rate', '43500', null, null),
  f('job_7q4r9t', 'revision_hourly_rate', '8800', null, null),
  f('job_7q4r9t', 'revision_hours_threshold', '3', null, null),
  f('job_7q4r9t', 'exclusivity_months', '3', null, null),
  f('job_7q4r9t', 'termination_notice_days', '7', null, null),
  f('job_7q4r9t', 'adjustment_window_days', '30', null, null),
  f('job_7q4r9t', 'revision_window_hours', '24', null, null),
];

const contract_sections = [
  // 2-tier tree stored as rows: parent_key null = top-level section, else the parent's section_key.
  // position is scoped WITHIN a tier; sibling order = (position asc, section_key asc). Numbering
  // (1. / 1.1) is COMPUTED from the tree, never stored. (The seeded library is 24 rows; the mock
  // carries a representative parent + two children.)
  { job_id: 'job_7q4r9t', section_key: 'services_compensation', parent_key: null, position: 10, title: 'Services and Compensation',
    body: 'The Company retained the Freelancer. This Agreement ascribes the terms under which the Freelancer will produce the agreed deliverables (the "DELIVERABLES").',
    is_edited: false, updated_by: null, pending_review_by: null, updated_at: '2026-07-22T06:15:00Z' },
  { job_id: 'job_7q4r9t', section_key: 'scope', parent_key: 'services_compensation', position: 10, title: 'Scope of Work',
    body: 'The agreed scope of work is:\n\n{{project_scope}}', is_edited: true, updated_by: 'admin', pending_review_by: 'client', updated_at: '2026-07-22T06:19:00Z' },
  { job_id: 'job_7q4r9t', section_key: 'payment', parent_key: 'services_compensation', position: 40, title: 'Payment',
    body: 'Total due {{total_due}}, per the schedule below.', is_edited: false, updated_by: null, pending_review_by: null, updated_at: '2026-07-22T06:15:00Z' },
];

const payments = [
  { id: 'pay_9x2k1', job_id: 'job_7q4r9t', position: 1, amount_cents: 200000, kind: 'deposit',
    milestone: 'Booking payment', trigger_type: 'manual', due_date: null, status: 'pending',
    stripe_checkout_session_id: null, stripe_payment_intent_id: null, receipt_url: null,
    requested_at: null, paid_at: null, last_reminded_at: null, created_at: '2026-07-22T06:16:00Z', updated_at: '2026-07-22T06:16:00Z' },
  { id: 'pay_7fq3p', job_id: 'job_7q4r9t', position: 2, amount_cents: 250000, kind: 'scheduled',
    milestone: 'On first-draft delivery', trigger_type: 'date', due_date: '2026-08-15', status: 'pending',
    stripe_checkout_session_id: null, stripe_payment_intent_id: null, receipt_url: null,
    requested_at: null, paid_at: null, last_reminded_at: null, created_at: '2026-07-22T06:17:00Z', updated_at: '2026-07-22T06:17:00Z' },
];

let events = [
  ev(124, 'job_7q4r9t', 'client', 'field_changed', { field_key: 'client_business', old_value: 'Reyes Co', new_value: 'Reyes Studio', pending_review_by: 'admin' }, '2026-07-22T06:20:00Z'),
  ev(123, 'job_7q4r9t', 'admin', 'field_changed', { field_key: 'project_scope', old_value: '', new_value: 'Design + build a 6-page marketing site', pending_review_by: 'client' }, '2026-07-22T06:19:00Z'),
  // job_created is written by the create action itself — actor 'admin', payload { client_id, title }.
  ev(120, 'job_7q4r9t', 'admin', 'job_created', { client_id: 'cus_ab12cd', title: 'Marketing site build' }, '2026-07-22T06:14:52Z'),
];

// small field/event constructors
function f(job_id, field_key, value, updated_by, pending_review_by) {
  return { job_id, field_key, value, updated_by, pending_review_by, updated_at: '2026-07-22T06:18:00Z' };
}
function ev(id, job_id, actor, type, payload, created_at) { return { id, job_id, actor, type, payload, created_at }; }

// deterministic mock id minting (no Math.random — stable across reloads)
let _seq = 1000;
const mintId = (prefix) => `${prefix}_${(++_seq).toString(36)}`;
let _eventSeq = 200;

// The error the REAL api client throws on a non-2xx response: status (HTTP), code (the canonical
// error string — bind your copy to THIS), detail (the whole error body, e.g. { error, kind, key }).
// The mock throws it from review-change reject so your catch path matches integration unchanged.
export class ApiError extends Error {
  constructor(status, code, detail) { super(code); this.status = status; this.code = code; this.detail = detail; }
}

// end-session bookkeeping: the highest event id each party's last beacon covered. Lets the mock
// answer digests_sent honestly — one digest per job with your unnotified content changes.
let _lastBeacon = { admin: 0, client: 0 };

// The set of event types that count as a "content change" (invalidates prior agrees; drives the
// session digest). Nine types — schedule edits and rejects change the contract that will be
// signed, so they revert agreed → negotiating like every other content write.
const CONTENT_CHANGE = new Set([
  'field_changed', 'section_added', 'section_changed', 'section_deleted',
  'money_changed', 'payment_upserted', 'payment_deleted',
  'field_rejected', 'section_rejected',
]);

// ---- Computed, never stored -------------------------------------------------

function computeMoney(job) {
  return { subtotal_cents: job.total_cents, discount_cents: job.discount_cents,
           total_due_cents: job.total_cents - job.discount_cents };
}

function computeScheduleSummary(job) {
  const rows = payments.filter(p => p.job_id === job.id);
  const live = rows.filter(p => p.status !== 'void');
  const net_owed_cents = job.total_cents - job.discount_cents;
  const scheduled_cents = live.reduce((s, p) => s + p.amount_cents, 0);
  return {
    total_cents: job.total_cents, discount_cents: job.discount_cents, net_owed_cents,
    scheduled_cents, delta_cents: scheduled_cents - net_owed_cents,
    balanced: (scheduled_cents - net_owed_cents === 0 && net_owed_cents > 0),
    paid_cents: rows.filter(p => p.status === 'paid').reduce((s, p) => s + p.amount_cents, 0),
    void_cents: rows.filter(p => p.status === 'void').reduce((s, p) => s + p.amount_cents, 0),
    row_count: live.length,
  };
}

// viewer-relative field/section state: 'settled' | 'needs_my_review' | 'awaiting_their_review'
export function fieldViewerState(row, viewerRole) {
  if (!row.pending_review_by) return 'settled';
  return row.pending_review_by === viewerRole ? 'needs_my_review' : 'awaiting_their_review';
}

// last content change timestamp + the `agreement` block (jobs.get envelope shape — a computed
// projection, never stored: *_agreed_at = each party's LATEST 'agreed' event, null if none;
// agreed ⟺ both latest agrees postdate the last content change AND zero live pending flags).
function lastChangeAt(jobId) {
  const ts = events.filter(e => e.job_id === jobId && CONTENT_CHANGE.has(e.type)).map(e => e.created_at);
  return ts.length ? ts.sort().slice(-1)[0] : null;
}
function computeAgreement(jobId) {
  const last = lastChangeAt(jobId);
  const rows = [...contract_fields, ...contract_sections].filter(r => r.job_id === jobId);
  const anyPending = rows.some(r => r.pending_review_by);
  const agrees = events.filter(e => e.job_id === jobId && e.type === 'agreed');
  const latestAgreeAt = (party) =>
    agrees.filter(a => a.actor === party).map(a => a.created_at).sort().slice(-1)[0] || null;
  const admin_agreed_at = latestAgreeAt('admin');
  const client_agreed_at = latestAgreeAt('client');
  const fresh = (t) => !!t && (!last || t > last);
  return { last_content_change_at: last, admin_agreed_at, client_agreed_at,
           agreed: fresh(admin_agreed_at) && fresh(client_agreed_at) && !anyPending };
}

// tree-ordered sections: top tier by (position, section_key), each parent followed by its children.
function sectionsFor(jobId) {
  const rows = contract_sections.filter(r => r.job_id === jobId);
  const tier = (parent) => rows
    .filter(r => (r.parent_key ?? null) === parent)
    .sort((a, b) => a.position - b.position || (a.section_key < b.section_key ? -1 : 1));
  const out = [];
  for (const top of tier(null)) { out.push(top, ...tier(top.section_key)); }
  return out;
}

// simple mock placement within a tier. after_key names the sibling to land after; null = first
// sibling; absent (undefined) = append at the end of the tier. (The real server halves gaps and
// silently re-spaces a tier when a gap runs out — re-spacing is order-preserving, so the mock
// skips it.)
function _placeSection(job_id, parent_key, after_key, excludeKey) {
  const sibs = contract_sections
    .filter(r => r.job_id === job_id && (r.parent_key ?? null) === (parent_key ?? null) && r.section_key !== excludeKey)
    .sort((a, b) => a.position - b.position || (a.section_key < b.section_key ? -1 : 1));
  if (after_key === undefined) return sibs.length ? sibs[sibs.length - 1].position + 10 : 10; // append
  if (after_key === null) return sibs.length ? sibs[0].position - 5 : 10;                     // first sibling
  const i = sibs.findIndex(r => r.section_key === after_key);
  if (i < 0) return sibs.length ? sibs[sibs.length - 1].position + 10 : 10;
  const prev = sibs[i].position;
  const next = i + 1 < sibs.length ? sibs[i + 1].position : prev + 20;
  return Math.floor((prev + next) / 2);
}

// paymentsFor: display order (kind='deposit' first, then position)
function paymentsFor(jobId) {
  return payments.filter(p => p.job_id === jobId)
    .sort((a, b) => (b.kind === 'deposit') - (a.kind === 'deposit') || a.position - b.position);
}

// ---- Mock API (returns the real envelopes; mutates local state for interactivity) ----

export const api = {
  listClients() {
    return { clients: clients.map(c => ({ id: c.id, name: c.name, business: c.business, email: c.email,
      job_count: jobs.filter(j => j.client_id === c.id).length, created_at: c.created_at })) };
  },
  getClient(client_id) {
    const client = clients.find(c => c.id === client_id);
    return { client, jobs: jobs.filter(j => j.client_id === client_id)
      .map(j => ({ id: j.id, title: j.title, status: j.status, total_cents: j.total_cents, updated_at: j.updated_at })) };
  },
  createClient(input) {
    const id = mintId('cus');
    const client = { id, auth_user_id: mintId('uuid'), name: input.name, business: input.business || null,
      title: input.title || null, email: input.email, phone: input.phone || null,
      address: input.address || { line1: null, city: null, state: null, postal_code: null, country: null },
      stripe_customer_id: mintId('cus_stripe'), created_at: new Date().toISOString(), updated_at: new Date().toISOString() };
    clients.push(client);
    return { client: { id, name: client.name, email: client.email }, temp_password: 'Tmp-' + id.slice(-4) + '-once', must_change_password: true };
  },

  // jobs?_action=list — a client gets ONLY their own non-draft jobs; the admin gets ALL jobs,
  // with client_id added per row.
  listJobs(viewerRole = 'admin', client_id) {
    if (viewerRole === 'admin') {
      return { jobs: jobs.map(j => ({ id: j.id, client_id: j.client_id, title: j.title,
        status: j.status, total_cents: j.total_cents, updated_at: j.updated_at })) };
    }
    return { jobs: jobs.filter(j => j.client_id === client_id && j.status !== 'draft')
      .map(j => ({ id: j.id, title: j.title, status: j.status, total_cents: j.total_cents, updated_at: j.updated_at })) };
  },

  // The negotiation surface — one call returns the whole envelope.
  getJob(job_id, viewerRole = 'admin') {
    const job = jobs.find(j => j.id === job_id);
    const client = clients.find(c => c.id === job.client_id);
    return {
      job,
      client: { id: client.id, name: client.name, business: client.business, title: client.title,
        email: client.email, phone: client.phone, address: client.address },
      money: computeMoney(job),
      contract_fields: contract_fields.filter(r => r.job_id === job_id),
      contract_sections: sectionsFor(job_id),
      payments: paymentsFor(job_id),
      schedule_summary: computeScheduleSummary(job),
      agreement: computeAgreement(job_id),
      events: events.filter(e => e.job_id === job_id).sort((a, b) => b.created_at.localeCompare(a.created_at) || b.id - a.id).slice(0, 50),
      viewer: { role: viewerRole },
    };
  },

  updateMoney(job_id, { total_cents, discount_cents }, callerRole = 'admin') {
    const job = jobs.find(j => j.id === job_id);
    const old = { total_cents: job.total_cents, discount_cents: job.discount_cents };
    if (total_cents != null) job.total_cents = total_cents;
    if (discount_cents != null) job.discount_cents = discount_cents;
    const changed = job.total_cents !== old.total_cents || job.discount_cents !== old.discount_cents;
    if (changed) {
      // money_changed payload: { old: {…}, new: {…} } — both sides, nested. A same-values save
      // writes NOTHING (no event, no revert) — exactly like the real API.
      _pushEvent(job_id, callerRole, 'money_changed',
        { old, new: { total_cents: job.total_cents, discount_cents: job.discount_cents } });
      if (job.status === 'agreed') job.status = 'negotiating'; // the revert
    }
    return { job: { id: job.id, status: job.status, total_cents: job.total_cents, discount_cents: job.discount_cents, updated_at: new Date().toISOString() },
      schedule_summary: computeScheduleSummary(job) };
  },
  upsertPayment(job_id, row) {
    const job = jobs.find(j => j.id === job_id);
    let payment;
    let before = null;   // payment_upserted payload carries full row snapshots: before/after
    let created = false;
    if (row.id) {
      payment = payments.find(p => p.id === row.id);
      before = { ...payment };
      Object.assign(payment, { amount_cents: row.amount_cents, kind: row.kind, milestone: row.milestone ?? payment.milestone,
        trigger_type: row.trigger_type, due_date: row.trigger_type === 'manual' ? null : row.due_date });
      const same = ['amount_cents', 'kind', 'milestone', 'trigger_type', 'due_date'].every(k => payment[k] === before[k]);
      if (same) {
        // A no-op edit writes NOTHING — no event, no revert (exactly like the real API).
        return { payment, status: job.status, schedule_summary: computeScheduleSummary(job) };
      }
      payment.updated_at = new Date().toISOString();
    } else {
      created = true;
      const position = Math.max(0, ...payments.filter(p => p.job_id === job_id).map(p => p.position)) + 1;
      payment = { id: mintId('pay'), job_id, position, amount_cents: row.amount_cents, kind: row.kind,
        milestone: row.milestone || null, trigger_type: row.trigger_type,
        due_date: row.trigger_type === 'manual' ? null : row.due_date, status: 'pending',
        stripe_checkout_session_id: null, stripe_payment_intent_id: null, receipt_url: null,
        requested_at: null, paid_at: null, last_reminded_at: null, created_at: new Date().toISOString(), updated_at: new Date().toISOString() };
      payments.push(payment);
    }
    // Schedule edits ARE content changes (the schedule prints in the contract).
    // payment_upserted payload: { payment_id, created, before, after } — before null on create.
    _pushEvent(job_id, 'admin', 'payment_upserted',
      { payment_id: payment.id, created, before, after: { ...payment } });
    if (job.status === 'agreed') job.status = 'negotiating'; // the revert
    return { payment, status: job.status, schedule_summary: computeScheduleSummary(job) };
  },
  deletePayment(job_id, id) {
    const job = jobs.find(j => j.id === job_id);
    const i = payments.findIndex(p => p.id === id);
    const removed = i >= 0 ? payments[i] : null;
    if (i >= 0) payments.splice(i, 1);
    // payment_deleted payload: { payment_id, row } — the ENTIRE deleted row, snapshotted.
    // The snapshot is what makes the hard delete history-safe.
    _pushEvent(job_id, 'admin', 'payment_deleted', { payment_id: id, row: removed ? { ...removed } : null }); // a content change, like upsert
    if (job.status === 'agreed') job.status = 'negotiating'; // the revert
    return { ok: true, deleted_id: id, status: job.status, schedule_summary: computeScheduleSummary(job) };
  },

  updateFields(job_id, fields, callerRole = 'admin') {
    const job = jobs.find(j => j.id === job_id);
    const other = callerRole === 'admin' ? 'client' : 'admin';
    const out = [];
    const evts = [];
    // Per-entry `reasoning` is OPTIONAL here but the REAL server REQUIRES it when the entry is a
    // counter-edit (the row was flagged for the caller at write time) — 422 reasoning_required,
    // whole batch rejected. The UI must demand the reasoning input inline in that state.
    for (const { field_key, value, reasoning } of fields) {
      const row = contract_fields.find(r => r.job_id === job_id && r.field_key === field_key);
      const old_value = row ? row.value : null;
      if (row) Object.assign(row, { value, updated_by: callerRole, pending_review_by: other, updated_at: new Date().toISOString() });
      evts.push(_pushEvent(job_id, callerRole, 'field_changed',
        { field_key, old_value, new_value: value, pending_review_by: other, ...(reasoning ? { reasoning } : {}) }));
      out.push(row);
    }
    if (job.status === 'agreed') job.status = 'negotiating'; // the revert
    return { ok: true, job_id, status: job.status, fields: out, events: evts };
  },
  // review-change (replaces mark-reviewed): verb 'approve' (batch; silent skips — byte-identical
  // semantics to the old mark-reviewed) or verb 'reject' (ONE target per call; reasoning REQUIRED;
  // restores the pre-change state and flags the row back to its author — a CONTENT change).
  reviewChange(job_id, payload, callerRole = 'admin') {
    const other = callerRole === 'admin' ? 'client' : 'admin';
    if (payload.verb === 'approve') {
      const { fields = [], sections = [] } = payload;
      const clearedFields = [];
      const clearedSections = [];
      const evts = [];
      for (const key of fields) {
        const row = contract_fields.find(r => r.job_id === job_id && r.field_key === key);
        if (row && row.pending_review_by === callerRole) {
          row.pending_review_by = null;
          evts.push(_pushEvent(job_id, callerRole, 'field_reviewed',
            { field_key: key, reviewed_change_by: row.updated_by, value: row.value }));
          clearedFields.push(key);
        }
      }
      for (const key of sections) {
        const row = contract_sections.find(r => r.job_id === job_id && r.section_key === key);
        if (row && row.pending_review_by === callerRole) {
          row.pending_review_by = null;
          evts.push(_pushEvent(job_id, callerRole, 'section_reviewed',
            { section_key: key, reviewed_change_by: row.updated_by, title: row.title }));
          clearedSections.push(key);
        }
      }
      // `reviewed` lists the keys ACTUALLY cleared — not an echo of the request. Other-party
      // flags, already-clear rows, and unknown keys are silently skipped and do NOT appear here;
      // marking the requested keys as reviewed would mark the other party's flags by mistake.
      return { ok: true, job_id, reviewed: { fields: clearedFields, sections: clearedSections }, events: evts };
    }
    // verb 'reject'. Errors THROW an ApiError (status/code/detail) — exactly what the real api
    // client does on a non-2xx response — so wrap reject calls in try/catch and bind to e.code.
    // Mock simplification: restore from the NEWEST matching event's old values.
    // The REAL server (review_reject_tx) restores from the OLDEST event of the author's full
    // pending run — the last state the rejecter actually stood on.
    const { target, reasoning } = payload;
    if (!reasoning || !reasoning.trim()) {
      throw new ApiError(422, 'reasoning_required', { error: 'reasoning_required', kind: target.kind, key: target.key });
    }
    const job = jobs.find(j => j.id === job_id);
    const newestFirst = [...events].sort((a, b) => b.id - a.id);
    if (target.kind === 'field') {
      const row = contract_fields.find(r => r.job_id === job_id && r.field_key === target.key);
      if (!row || row.pending_review_by !== callerRole) {
        throw new ApiError(409, 'no_rejectable_change', { error: 'no_rejectable_change', kind: 'field', key: target.key });
      }
      const src = newestFirst.find(e => e.job_id === job_id && e.type === 'field_changed' && e.payload.field_key === target.key);
      const rejected_value = row.value;
      const restored_value = src && 'old_value' in src.payload ? src.payload.old_value : row.value;
      Object.assign(row, { value: restored_value, updated_by: callerRole, pending_review_by: other, updated_at: new Date().toISOString() });
      const e = _pushEvent(job_id, callerRole, 'field_rejected',
        { field_key: target.key, rejected_value, restored_value, reasoning, rejected_change_by: other });
      if (job.status === 'agreed') job.status = 'negotiating'; // rejects are content changes
      return { ok: true, job_id, status: job.status, target, restored: row, events: [e] };
    }
    const row = contract_sections.find(r => r.job_id === job_id && r.section_key === target.key);
    if (!row || row.pending_review_by !== callerRole) {
      throw new ApiError(409, 'no_rejectable_change', { error: 'no_rejectable_change', kind: 'section', key: target.key });
    }
    const src = newestFirst.find(e => e.job_id === job_id
      && (e.type === 'section_changed' || e.type === 'section_added') && e.payload.section_key === target.key);
    if (src && src.type === 'section_added') {
      // Rejecting an ADDED section restores "it didn't exist": the row is deleted (snapshotted in the event).
      contract_sections.splice(contract_sections.indexOf(row), 1);
      const e = _pushEvent(job_id, callerRole, 'section_rejected',
        { section_key: target.key, title: row.title, reasoning, rejected_change_by: other, restored: null, deleted: true, body_snapshot: row.body });
      if (job.status === 'agreed') job.status = 'negotiating';
      return { ok: true, job_id, status: job.status, target, restored: null, deleted_section_key: target.key, events: [e] };
    }
    const p = src ? src.payload : {};
    Object.assign(row, {
      title: p.old_title !== undefined ? p.old_title : row.title,
      body: p.old_body !== undefined ? p.old_body : row.body,
      position: p.old_position !== undefined ? p.old_position : row.position,
      parent_key: p.old_parent_key !== undefined ? p.old_parent_key : row.parent_key,
      updated_by: callerRole, pending_review_by: other, updated_at: new Date().toISOString(),
    });
    const e = _pushEvent(job_id, callerRole, 'section_rejected', { section_key: target.key, title: row.title, reasoning, rejected_change_by: other,
      restored: { title: row.title, body: row.body, position: row.position, parent_key: row.parent_key }, deleted: false });
    if (job.status === 'agreed') job.status = 'negotiating';
    return { ok: true, job_id, status: job.status, target, restored: row, events: [e] };
  },

  // Section CRUD — nested tree. Requests carry INTENT (parent_key / after_key), never raw
  // positions: after_key names the sibling to land after; null = first sibling; absent = append.
  addSection(job_id, { title, body, parent_key = null, after_key }, callerRole = 'admin') {
    const job = jobs.find(j => j.id === job_id);
    const other = callerRole === 'admin' ? 'client' : 'admin';
    const section = { job_id, section_key: mintId('sec'), parent_key,
      position: _placeSection(job_id, parent_key, after_key), title, body,
      is_edited: true, updated_by: callerRole, pending_review_by: other, updated_at: new Date().toISOString() };
    contract_sections.push(section);
    const e = _pushEvent(job_id, callerRole, 'section_added',
      { section_key: section.section_key, parent_key, position: section.position, title, pending_review_by: other });
    if (job.status === 'agreed') job.status = 'negotiating'; // the revert
    return { ok: true, job_id, status: job.status, section, events: [e] };
  },
  updateSection(job_id, section_key, { title, body, parent_key, after_key, reasoning } = {}, callerRole = 'admin') {
    const job = jobs.find(j => j.id === job_id);
    const other = callerRole === 'admin' ? 'client' : 'admin';
    const row = contract_sections.find(r => r.job_id === job_id && r.section_key === section_key);
    // Counter-edit rule: reasoning REQUIRED when the row is flagged for the caller.
    if (row.pending_review_by === callerRole && !(reasoning && reasoning.trim())) return { ok: false, error: 'reasoning_required' };
    const old = { title: row.title, body: row.body, position: row.position, parent_key: row.parent_key };
    if (parent_key !== undefined || after_key !== undefined) {
      const nextParent = parent_key !== undefined ? parent_key : row.parent_key;
      row.parent_key = nextParent;
      row.position = _placeSection(job_id, nextParent, after_key, section_key);
    }
    if (title !== undefined) row.title = title;
    if (body !== undefined) row.body = body;
    const changed = old.title !== row.title || old.body !== row.body
      || old.position !== row.position || old.parent_key !== row.parent_key;
    if (!changed) return { ok: true, job_id, status: job.status, section: row, events: [] }; // no-change write
    Object.assign(row, { is_edited: true, updated_by: callerRole, pending_review_by: other, updated_at: new Date().toISOString() });
    const e = _pushEvent(job_id, callerRole, 'section_changed', { section_key,
      title: row.title,
      old_title: old.title, new_title: row.title, old_body: old.body, new_body: row.body,
      old_position: old.position, new_position: row.position,
      old_parent_key: old.parent_key, new_parent_key: row.parent_key,
      pending_review_by: other, ...(reasoning ? { reasoning } : {}) });
    if (job.status === 'agreed') job.status = 'negotiating'; // the revert
    return { ok: true, job_id, status: job.status, section: row, events: [e] };
  },
  deleteSection(job_id, section_key, callerRole = 'admin') {
    const job = jobs.find(j => j.id === job_id);
    const row = contract_sections.find(r => r.job_id === job_id && r.section_key === section_key);
    const children = contract_sections.filter(r => r.job_id === job_id && r.parent_key === section_key);
    const deleted_child_keys = children.map(c => c.section_key);
    for (const gone of [...children, row]) contract_sections.splice(contract_sections.indexOf(gone), 1);
    // A parent delete cascades — ONE event for the whole cascade, children snapshotted inside it.
    const e = _pushEvent(job_id, callerRole, 'section_deleted', { section_key, parent_key: row.parent_key,
      title: row.title, position: row.position, body_snapshot: row.body,
      children: children.map(c => ({ section_key: c.section_key, position: c.position, title: c.title, body: c.body })) });
    if (job.status === 'agreed') job.status = 'negotiating'; // the revert
    return { ok: true, job_id, status: job.status, deleted_section_key: section_key, deleted_child_keys, events: [e] };
  },
  agree(job_id, callerRole = 'admin') {
    const job = jobs.find(j => j.id === job_id);
    const pendingForCaller = [...contract_fields, ...contract_sections]
      .filter(r => r.job_id === job_id && r.pending_review_by === callerRole);
    if (pendingForCaller.length) {
      return { ok: false, error: 'must_review_first',
        pending: { fields: pendingForCaller.filter(r => r.field_key).map(r => r.field_key),
                   sections: pendingForCaller.filter(r => r.section_key).map(r => r.section_key) } };
    }
    const e = _pushEvent(job_id, callerRole, 'agreed', {});
    const a = computeAgreement(job_id);
    if (a.agreed) { job.status = 'agreed'; return { ok: true, job_id, status: 'agreed', agreed: true, agreed_at: e.created_at }; }
    return { ok: true, job_id, status: 'negotiating', agreed: false, awaiting: 'other_party' };
  },
  openToClient(job_id) {
    const job = jobs.find(j => j.id === job_id);
    // Canonical guard code: 409 must_be_draft (the real client surfaces it as a thrown error;
    // like agree's must_review_first, the mock returns it — adapt the catch at integration).
    if (job.status !== 'draft') return { ok: false, error: 'must_be_draft' };
    job.status = 'negotiating';
    _pushEvent(job_id, 'admin', 'opened_to_client', {});
    const client = clients.find(c => c.id === job.client_id);
    return { ok: true, job_id, status: 'negotiating', email: { to: client.email, template_key: 'invite', message_id: mintId('msg') } };
  },
  cancel(job_id) {
    const job = jobs.find(j => j.id === job_id);
    payments.filter(p => p.job_id === job_id && (p.status === 'pending' || p.status === 'requested')).forEach(p => p.status = 'void');
    job.status = 'cancelled';
    return { ok: true, job_id, status: 'cancelled' };
  },

  // auth?_action=end-session — the session-close beacon (either role). Request {} → response
  // { ok, digests_sent }. The shell fires it on explicit sign-out AND on the inactivity
  // auto-logout, BEFORE auth is cleared (the call needs the JWT). On the wire it is
  // fetch('/api/auth?_action=end-session', { method: 'POST', keepalive: true,
  //   headers: { Authorization: 'Bearer <access_token>' } })
  // — keepalive survives the page unload; navigator.sendBeacon is NOT usable (it cannot carry
  // the Authorization header). Closing your session is what sends the OTHER party their one
  // digest email; no content changes since your last close → digests_sent 0 and no email.
  endSession(callerRole = 'admin') {
    const cutoff = _lastBeacon[callerRole] ?? 0;
    const jobIds = new Set(events
      .filter(e => e.id > cutoff && e.actor === callerRole && CONTENT_CHANGE.has(e.type))
      .map(e => e.job_id));
    let digests_sent = 0;
    for (const id of jobIds) {
      const j = jobs.find(x => x.id === id);
      if (j && j.status !== 'draft') digests_sent++;   // a draft job never digests — the other party can't see it yet
    }
    _lastBeacon[callerRole] = _eventSeq;
    return { ok: true, digests_sent };
  },
};

function _pushEvent(job_id, actor, type, payload) {
  const e = ev(++_eventSeq, job_id, actor, type, payload, new Date().toISOString());
  events.push(e);
  return e;
}
