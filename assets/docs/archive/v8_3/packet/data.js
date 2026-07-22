// data.js — SEAM artifact (Slice 1: Clients & negotiation)
// ---------------------------------------------------------------------------
// Field names match the real /api responses LINE-FOR-LINE (see data-flow.md), so
// these arrays can later swap for real responses without touching markup.
// The RAW arrays below (clients, jobs, contract_fields, contract_sections,
// payments, events) are the ONLY stored state. money, schedule_summary, the
// viewer-relative field state, and agreement status are COMPUTED (helpers below)
// — never stored. All money is integer cents.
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
  { order: 40,  field_key: 'client_email',           label: 'Client email (on contract)', type: 'email',    class: 'identity',   edit: 'either-party', req: true  },
  { order: 50,  field_key: 'client_phone',           label: 'Client phone',               type: 'tel',      class: 'identity',   edit: 'either-party', req: false },
  { order: 60,  field_key: 'client_address_line1',   label: 'Street address',             type: 'text',     class: 'identity',   edit: 'either-party', req: false },
  { order: 70,  field_key: 'client_address_city',    label: 'City',                       type: 'text',     class: 'identity',   edit: 'either-party', req: false },
  { order: 80,  field_key: 'client_address_state',   label: 'State / region',             type: 'text',     class: 'identity',   edit: 'either-party', req: false },
  { order: 90,  field_key: 'client_address_postal',  label: 'Postal code',                type: 'text',     class: 'identity',   edit: 'either-party', req: false },
  { order: 100, field_key: 'client_address_country', label: 'Country',                    type: 'text',     class: 'identity',   edit: 'either-party', req: false },
  { order: 110, field_key: 'contractor_legal_name',  label: 'Contractor legal name',      type: 'text',     class: 'identity',   edit: 'admin-only',   req: true  },
  { order: 120, field_key: 'project_title',          label: 'Project name',               type: 'text',     class: 'stored',     edit: 'either-party', req: true  },
  { order: 130, field_key: 'project_scope_summary',  label: 'Scope summary (one line)',   type: 'text',     class: 'stored',     edit: 'either-party', req: true  },
  { order: 140, field_key: 'project_scope_full',     label: 'Full scope / description',   type: 'textarea', class: 'stored',     edit: 'either-party', req: true  },
  { order: 150, field_key: 'deliverables',           label: 'Deliverables',               type: 'textarea', class: 'stored',     edit: 'either-party', req: true  },
  { order: 160, field_key: 'work_start',             label: 'Work start date',            type: 'date',     class: 'stored',     edit: 'either-party', req: true  },
  { order: 170, field_key: 'work_end',               label: 'Target completion date',     type: 'date',     class: 'stored',     edit: 'either-party', req: false },
  { order: 180, field_key: 'legal_jurisdiction',     label: 'Governing-law jurisdiction', type: 'text',     class: 'stored',     edit: 'either-party', req: true  },
  { order: 200, field_key: 'subtotal',               label: 'Subtotal (gross)',           type: 'money',    class: 'projection', edit: 'read-only',    req: false },
  { order: 210, field_key: 'discount',               label: 'Discount',                   type: 'money',    class: 'projection', edit: 'read-only',    req: false },
  { order: 220, field_key: 'total_due',              label: 'Total due (net owed)',       type: 'money',    class: 'projection', edit: 'read-only',    req: false },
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
    total_cents: 0, discount_cents: 0, work_start: null, work_end: null, legal_jurisdiction: null,
    contractor_legal_name: 'Sean August Horvath', created_at: '2026-07-22T08:00:00Z', updated_at: '2026-07-22T08:00:00Z' },
  // A live negotiation — the demo's centrepiece.
  { id: 'job_ab12cd', client_id: 'cus_ab12cd', title: 'Marketing site build', status: 'negotiating',
    total_cents: 500000, discount_cents: 50000, work_start: null, work_end: null, legal_jurisdiction: null,
    contractor_legal_name: 'Sean August Horvath', created_at: '2026-07-22T06:14:52Z', updated_at: '2026-07-22T06:20:00Z' },
];

// contract_fields for job_ab12cd (seeded from CATALOG stored+identity classes; a couple carry live review flags).
const contract_fields = [
  f('job_ab12cd', 'client_name', 'Dana Reyes', 'admin', null),
  f('job_ab12cd', 'client_business', 'Reyes Studio', 'client', 'admin'),      // client edited → admin must review
  f('job_ab12cd', 'client_title', 'Owner', 'admin', null),
  f('job_ab12cd', 'client_email', 'dana@reyes.studio', 'admin', null),
  f('job_ab12cd', 'client_phone', '+1 555 0100', 'admin', null),
  f('job_ab12cd', 'client_address_line1', '12 Main St', 'admin', null),
  f('job_ab12cd', 'client_address_city', 'Austin', 'admin', null),
  f('job_ab12cd', 'client_address_state', 'TX', 'admin', null),
  f('job_ab12cd', 'client_address_postal', '78701', 'admin', null),
  f('job_ab12cd', 'client_address_country', 'US', 'admin', null),
  f('job_ab12cd', 'contractor_legal_name', 'Sean August Horvath', 'admin', null),
  f('job_ab12cd', 'project_title', 'Marketing site build', 'admin', null),
  f('job_ab12cd', 'project_scope_summary', 'Design + build a 6-page marketing site', 'admin', 'client'), // admin edited → client reviews
  f('job_ab12cd', 'project_scope_full', '', 'admin', null),
  f('job_ab12cd', 'deliverables', '', 'admin', null),
  f('job_ab12cd', 'work_start', '', 'admin', null),
  f('job_ab12cd', 'work_end', '', 'admin', null),
  f('job_ab12cd', 'legal_jurisdiction', '', 'admin', null),
];

const contract_sections = [
  { job_id: 'job_ab12cd', section_key: 'scope', position: 0, title: 'Scope of Work',
    body: 'The Contractor will deliver {{project_scope_full}}.', is_edited: true, updated_by: 'admin', pending_review_by: 'client', updated_at: '2026-07-22T06:19:00Z' },
  { job_id: 'job_ab12cd', section_key: 'terms', position: 1, title: 'Payment Terms',
    body: 'Total due {{total_due}}, per the schedule below.', is_edited: false, updated_by: 'admin', pending_review_by: null, updated_at: '2026-07-22T06:15:00Z' },
];

const payments = [
  { id: 'pay_9x2k1', job_id: 'job_ab12cd', position: 1, amount_cents: 200000, kind: 'deposit',
    milestone: 'Booking payment', trigger_type: 'manual', due_date: null, status: 'pending',
    stripe_checkout_session_id: null, stripe_payment_intent_id: null, receipt_url: null,
    requested_at: null, paid_at: null, last_reminded_at: null, created_at: '2026-07-22T06:16:00Z', updated_at: '2026-07-22T06:16:00Z' },
  { id: 'pay_7fq3p', job_id: 'job_ab12cd', position: 2, amount_cents: 250000, kind: 'scheduled',
    milestone: 'On first-draft delivery', trigger_type: 'date', due_date: '2026-08-15', status: 'pending',
    stripe_checkout_session_id: null, stripe_payment_intent_id: null, receipt_url: null,
    requested_at: null, paid_at: null, last_reminded_at: null, created_at: '2026-07-22T06:17:00Z', updated_at: '2026-07-22T06:17:00Z' },
];

let events = [
  ev(124, 'job_ab12cd', 'client', 'field_changed', { field_key: 'client_business', old_value: 'Reyes Co', new_value: 'Reyes Studio', pending_review_by: 'admin' }, '2026-07-22T06:20:00Z'),
  ev(123, 'job_ab12cd', 'admin', 'field_changed', { field_key: 'project_scope_summary', old_value: '', new_value: 'Design + build a 6-page marketing site', pending_review_by: 'client' }, '2026-07-22T06:19:00Z'),
  ev(120, 'job_ab12cd', 'system', 'job_created', {}, '2026-07-22T06:14:52Z'),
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

// The set of event types that count as a "content change" (invalidates prior agrees).
const CONTENT_CHANGE = new Set(['field_changed', 'section_added', 'section_changed', 'section_deleted', 'money_changed']);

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

// last content change timestamp + agreement computation
function lastChangeAt(jobId) {
  const ts = events.filter(e => e.job_id === jobId && CONTENT_CHANGE.has(e.type)).map(e => e.created_at);
  return ts.length ? ts.sort().slice(-1)[0] : null;
}
function computeAgreement(jobId) {
  const last = lastChangeAt(jobId);
  const rows = [...contract_fields, ...contract_sections].filter(r => r.job_id === jobId);
  const anyPending = rows.some(r => r.pending_review_by);
  const agrees = events.filter(e => e.job_id === jobId && e.type === 'agreed');
  const parties = ['admin', 'client'];
  const bothPostdate = parties.every(p =>
    agrees.some(a => a.actor === p && (!last || a.created_at > last)));
  return { agreed: bothPostdate && !anyPending, agreed_at: bothPostdate && !anyPending ? new Date().toISOString() : null };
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
      contract_sections: contract_sections.filter(r => r.job_id === job_id).sort((a, b) => a.position - b.position),
      payments: paymentsFor(job_id),
      schedule_summary: computeScheduleSummary(job),
      events: events.filter(e => e.job_id === job_id).sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 50),
      viewer: { role: viewerRole },
    };
  },

  updateMoney(job_id, { total_cents, discount_cents }, callerRole = 'admin') {
    const job = jobs.find(j => j.id === job_id);
    if (total_cents != null) job.total_cents = total_cents;
    if (discount_cents != null) job.discount_cents = discount_cents;
    _pushEvent(job_id, callerRole, 'money_changed', { total_cents: job.total_cents, discount_cents: job.discount_cents });
    if (job.status === 'agreed') job.status = 'negotiating'; // the revert
    return { job: { id: job.id, status: job.status, total_cents: job.total_cents, discount_cents: job.discount_cents, updated_at: new Date().toISOString() },
      schedule_summary: computeScheduleSummary(job) };
  },
  upsertPayment(job_id, row) {
    const job = jobs.find(j => j.id === job_id);
    let payment;
    if (row.id) {
      payment = payments.find(p => p.id === row.id);
      Object.assign(payment, { amount_cents: row.amount_cents, kind: row.kind, milestone: row.milestone ?? payment.milestone,
        trigger_type: row.trigger_type, due_date: row.trigger_type === 'manual' ? null : row.due_date, updated_at: new Date().toISOString() });
    } else {
      const position = Math.max(0, ...payments.filter(p => p.job_id === job_id).map(p => p.position)) + 1;
      payment = { id: mintId('pay'), job_id, position, amount_cents: row.amount_cents, kind: row.kind,
        milestone: row.milestone || null, trigger_type: row.trigger_type,
        due_date: row.trigger_type === 'manual' ? null : row.due_date, status: 'pending',
        stripe_checkout_session_id: null, stripe_payment_intent_id: null, receipt_url: null,
        requested_at: null, paid_at: null, last_reminded_at: null, created_at: new Date().toISOString(), updated_at: new Date().toISOString() };
      payments.push(payment);
    }
    return { payment, schedule_summary: computeScheduleSummary(job) };
  },
  deletePayment(job_id, id) {
    const job = jobs.find(j => j.id === job_id);
    const i = payments.findIndex(p => p.id === id);
    if (i >= 0) payments.splice(i, 1);
    return { ok: true, deleted_id: id, schedule_summary: computeScheduleSummary(job) };
  },

  updateFields(job_id, fields, callerRole = 'admin') {
    const job = jobs.find(j => j.id === job_id);
    const other = callerRole === 'admin' ? 'client' : 'admin';
    const out = [];
    for (const { field_key, value } of fields) {
      const row = contract_fields.find(r => r.job_id === job_id && r.field_key === field_key);
      const old_value = row ? row.value : null;
      if (row) Object.assign(row, { value, updated_by: callerRole, pending_review_by: other, updated_at: new Date().toISOString() });
      _pushEvent(job_id, callerRole, 'field_changed', { field_key, old_value, new_value: value, pending_review_by: other });
      out.push(row);
    }
    if (job.status === 'agreed') job.status = 'negotiating'; // the revert
    return { ok: true, job_id, status: job.status, fields: out };
  },
  markReviewed(job_id, { fields = [], sections = [] }, callerRole = 'admin') {
    for (const key of fields) {
      const row = contract_fields.find(r => r.job_id === job_id && r.field_key === key);
      if (row && row.pending_review_by === callerRole) { row.pending_review_by = null; _pushEvent(job_id, callerRole, 'field_reviewed', { field_key: key }); }
    }
    for (const key of sections) {
      const row = contract_sections.find(r => r.job_id === job_id && r.section_key === key);
      if (row && row.pending_review_by === callerRole) { row.pending_review_by = null; }
    }
    return { ok: true, reviewed: { fields, sections } };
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
    _pushEvent(job_id, callerRole, 'agreed', {});
    const a = computeAgreement(job_id);
    if (a.agreed) { job.status = 'agreed'; return { ok: true, job_id, status: 'agreed', agreed: true, agreed_at: a.agreed_at }; }
    return { ok: true, job_id, status: 'negotiating', agreed: false, awaiting: 'other_party' };
  },
  openToClient(job_id) {
    const job = jobs.find(j => j.id === job_id);
    if (job.status !== 'draft') return { ok: false, error: 'not_draft' };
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
};

function _pushEvent(job_id, actor, type, payload) {
  events.push(ev(++_eventSeq, job_id, actor, type, payload, new Date().toISOString()));
}
