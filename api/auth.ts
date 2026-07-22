import { requireUser } from './_lib/supa.js';

export default async function handler(req: any, res: any) {
  const action = (req.query._action as string) ?? 'me';
  if (action === 'me') {
    const user = await requireUser(req);
    if (!user) return res.status(401).json({ error: 'unauthorized' });
    return res.status(200).json(user);
  }
  return res.status(400).json({ error: `unknown action: ${action}` });
}
