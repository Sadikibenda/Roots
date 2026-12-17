// Call once on each protected page, immediately after creating the Supabase client.
export async function enableIdleSignOut(db) {
  const timeoutMs = 15 * 60 * 1000;
  const project = new URL(db.supabaseUrl).hostname.split('.')[0];
  const authKey = 'sb-' + project + '-auth-token';
  const idleKey = 'roots-idle:' + project;
  let identity = '';
  let deadline = 0;
  let timer;
  let locked = false;

  async function expire() {
    locked = true;
    clearTimeout(timer);
    document.documentElement.style.visibility = 'hidden';
    // Bound the wait when a phone loses its connection.
    const fallback = setTimeout(leave, 3000);
    function leave() {
      clearTimeout(fallback);
      sessionStorage.removeItem(authKey);
      sessionStorage.removeItem(idleKey);
      location.replace('dashboard.html');
    }
    try {
      await db.auth.signOut({ scope: 'local' });
    } finally {
      leave();
    }
  }

  function check(event) {
    if (!identity || locked) return;
    const remaining = deadline - Date.now();
    if (remaining <= 0) {
      event?.preventDefault();
      event?.stopImmediatePropagation();
      void expire().catch(console.error);
      return;
    }
    clearTimeout(timer);
    timer = setTimeout(check, remaining);
  }

  function interact(event) {
    if (!identity || locked || !event.isTrusted) return;
    if (Date.now() >= deadline) return check(event);
    deadline = Date.now() + timeoutMs;
    sessionStorage.setItem(idleKey, JSON.stringify({ identity, deadline }));
    check();
  }

  function useSession(session) {
    if (locked) return;
    if (!session) {
      identity = '';
      clearTimeout(timer);
      sessionStorage.removeItem(idleKey);
      return;
    }
    const nextIdentity = session.user.id + ':' + session.user.last_sign_in_at;
    if (nextIdentity === identity) return;
    identity = nextIdentity;
    let saved;
    try { saved = JSON.parse(sessionStorage.getItem(idleKey)); } catch { /* Start a new timer. */ }
    deadline = saved?.identity === identity && Number.isFinite(saved.deadline)
      ? saved.deadline : Date.now() + timeoutMs;
    sessionStorage.setItem(idleKey, JSON.stringify({ identity, deadline }));
    check();
  }

  const { data, error } = await db.auth.getSession();
  if (error) throw error;
  useSession(data.session);
  if (locked) return false;
  db.auth.onAuthStateChange((_event, session) => {
    // Run outside Supabase's auth callback lock.
    setTimeout(() => useSession(session), 0);
  });
  for (const event of ['pointerdown', 'click', 'keydown', 'input', 'wheel', 'touchmove']) {
    window.addEventListener(event, interact, { capture: true, passive: false });
  }
  window.addEventListener('pageshow', check);
  window.addEventListener('focus', check);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) check();
  });
  return true;
}
