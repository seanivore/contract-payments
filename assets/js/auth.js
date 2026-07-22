import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';

// Patched with real values at the end of Phase 0.2 (they don't exist until the project is created).
const SUPABASE_URL = 'https://pmjynysgocwzeebojoja.supabase.co';
const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_aPaj36-AMFhk0E1KCQWsAQ_kvKvQn2O';

const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);
const $ = (id) => document.getElementById(id);

function showError(message) { $('error').textContent = message; $('error').hidden = false; }
function clearError() { $('error').textContent = ''; $('error').hidden = true; }
function view(name) {
  $('login-form').hidden = name !== 'login';
  $('change-form').hidden = name !== 'change';
  $('session').hidden = name !== 'session';
}

// Renders /api/auth/me — this render IS the Slice 0 verification gate.
async function loadSession() {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) return view('login');

  let me;
  try {
    const r = await fetch('/api/auth/me', {
      headers: { Authorization: `Bearer ${session.access_token}` }
    });
    if (!r.ok) throw new Error(`/api/auth/me returned ${r.status}`);
    me = await r.json();
  } catch (err) {
    // Signed in with Supabase but the function/rewrite/env is broken — say so, don't show a blank page.
    showError(`Signed in, but the API did not confirm the session: ${err.message}`);
    return view('login');
  }

  if (me.mustChangePassword) return view('change');
  $('session-email').textContent = session.user.email;
  $('session-role').textContent = me.role;
  clearError();
  view('session');
}

$('login-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  clearError();
  $('login-submit').disabled = true;
  try {
    const { error } = await supabase.auth.signInWithPassword({
      email: $('login-email').value.trim(),
      password: $('login-password').value
    });
    // FAILED SIGN-IN — wrong password, unknown user, rate limit: all arrive here as `error`.
    if (error) return showError(error.message);
    $('login-password').value = '';
    await loadSession();
  } catch (err) {
    showError(`Could not reach the auth service: ${err.message}`);   // network / CDN failure
  } finally {
    $('login-submit').disabled = false;
  }
});

$('change-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  clearError();
  const { error } = await supabase.auth.updateUser({ password: $('change-password').value });
  if (error) return showError(error.message);
  // Slice 1 adds the server-side flag clear via /api/auth/change-password.
  await loadSession();
});

$('signout').addEventListener('click', async () => {
  await supabase.auth.signOut();
  view('login');
});

loadSession();
