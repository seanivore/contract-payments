import Stripe from 'stripe';
import { createRequire } from 'module';

const require = createRequire(import.meta.url);

/** Job registry. Amounts are read here, server-side; the browser only names a job and a payment. */
export const JOBS = { 'uid-dmo-101': require('../assets/jobs/uid-dmo-101.json') };

const key = process.env.STRIPE_SECRET_KEY || '';

// Hard guard: the public prototype can only ever reach a Stripe test account.
export const stripe = key.startsWith('sk_test_')
  ? new Stripe(key, { apiVersion: '2025-03-31.basil' }) // basil: required for ui_mode 'custom'
  : null;

export const notConfigured = res =>
  res.status(503).json({ error: 'Demo checkout is not configured with a Stripe test key.' });
