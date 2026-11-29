/**
 * POST /api/create-checkout-session  { job_id, payment_number: 1 | 2 }
 * Creates an embedded (ui_mode: 'custom') Checkout Session in Stripe TEST mode.
 */
import { stripe, JOBS, notConfigured } from './_stripe.js';

export default async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  if (!stripe) return notConfigured(res);
  // Where the visitor sees the demo, e.g. https://product.august.style/contract-payments/prototype.
  // Behind the portfolio's rewrite the request host is this project's own domain, so it can't be used.
  const base = (process.env.PUBLIC_BASE_URL || '').replace(/\/$/, '');
  if (!base) return res.status(503).json({ error: 'Demo checkout is not configured with PUBLIC_BASE_URL.' });

  const { job_id, payment_number } = req.body || {};
  const job = JOBS[job_id];
  if (!job || ![1, 2].includes(payment_number)) return res.status(400).json({ error: 'Unknown job or payment' });

  const price = payment_number === 1 ? job.price1 : job.price2;
  const discount = payment_number === 1 ? job.coupon?.amount_off || 0 : 0;

  try {
    const session = await stripe.checkout.sessions.create({
      mode: 'payment',
      ui_mode: 'custom',
      customer_email: job.customer.email,
      line_items: [{
        quantity: 1,
        price_data: {
          currency: price.currency,
          unit_amount: Math.max(0, price.unit_amount - discount),
          product_data: { name: `${price.nickname} — ${job.product.name}` },
        },
      }],
      return_url: `${base}/${job_id}?session_id={CHECKOUT_SESSION_ID}`,
      metadata: { job_id, payment_number: String(payment_number), source: 'portfolio-demo' },
    });
    res.status(200).json({ client_secret: session.client_secret });
  } catch (error) {
    console.error('create-checkout-session:', error);
    res.status(500).json({ error: 'Failed to create checkout session' });
  }
};
