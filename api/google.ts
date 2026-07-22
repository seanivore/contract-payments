export default async function handler(req: any, res: any) {
  const action = (req.query._action as string) ?? '';
  const clientId = process.env.GOOGLE_CLIENT_ID!;
  const redirectUri = process.env.GOOGLE_REDIRECT_URI!;
  if (action === 'auth') {
    const url = 'https://accounts.google.com/o/oauth2/v2/auth'
      + '?client_id=' + encodeURIComponent(clientId)
      + '&redirect_uri=' + encodeURIComponent(redirectUri)
      + '&response_type=code'
      + '&scope=' + encodeURIComponent('https://www.googleapis.com/auth/drive.file')
      + '&access_type=offline&prompt=consent';
    return res.redirect(302, url);
  }
  if (action === 'callback') {
    const code = req.query.code as string | undefined;
    if (!code) return res.status(400).json({ error: 'missing code' });
    const r = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code, client_id: clientId, client_secret: process.env.GOOGLE_CLIENT_SECRET!,
        redirect_uri: redirectUri, grant_type: 'authorization_code'
      })
    });
    const tok: any = await r.json();
    if (!r.ok) return res.status(502).json({ error: tok.error ?? 'token exchange failed' });
    return res.status(200).setHeader('Content-Type', 'text/plain')
      .send('refresh_token: ' + (tok.refresh_token ?? 'MISSING — re-run /api/google/auth (prompt=consent forces re-issue)'));
  }
  return res.status(400).json({ error: `unknown action: ${action}` });
}
