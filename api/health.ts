import { serviceClient } from './_lib/supa.js';

export default async function handler(req: any, res: any) {
  const auth = req.headers['authorization'];
  if (!process.env.CRON_SECRET || auth !== `Bearer ${process.env.CRON_SECRET}`) {
    return res.status(401).json({ ok: false });
  }
  const { error } = await serviceClient().from('events').select('id').limit(1);
  // Slice 3 adds here (same daily invocation): fire due date-trigger payment_requests → requested, + reminder dispatch.
  return res.status(error ? 500 : 200).json({ ok: !error, error: error?.message });
}
