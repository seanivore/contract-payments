import { createClient } from '@supabase/supabase-js';

export function serviceClient() {
  return createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, {
    auth: { autoRefreshToken: false, persistSession: false }
  });
}

// Verifies the caller's Supabase JWT; returns { userId, role, mustChangePassword } or null.
export async function requireUser(req: { headers: Record<string, string | string[] | undefined> }) {
  const h = req.headers['authorization'];
  const token = (Array.isArray(h) ? h[0] : h)?.replace(/^Bearer\s+/i, '');
  if (!token) return null;
  const { data, error } = await serviceClient().auth.getClaims(token);
  if (error || !data) return null;
  const claims: any = data.claims;
  return {
    userId: claims.sub as string,
    role: (claims.app_metadata?.role ?? 'client') as 'admin' | 'client',
    mustChangePassword: claims.app_metadata?.must_change_password === true
  };
}
