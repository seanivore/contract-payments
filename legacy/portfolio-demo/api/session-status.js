/** GET /api/session-status?session_id=cs_test_… — confirms a payment after Stripe redirects back. */
import { stripe, notConfigured } from './_stripe.js';

export default async (req, res) => {
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });
  if (!stripe) return notConfigured(res);

  const { session_id } = req.query;
  if (!session_id) return res.status(400).json({ error: 'session_id is required' });

  try {
    const s = await stripe.checkout.sessions.retrieve(session_id);
    res.status(200).json({ status: s.status, payment_status: s.payment_status, metadata: s.metadata || {} });
  } catch (error) {
    console.error('session-status:', error);
    res.status(500).json({ error: 'Failed to retrieve session' });
  }
};
