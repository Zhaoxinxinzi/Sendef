// Shared, local-only demo sign-in. No real credentials or remote services.
(function () {
  const key = 'sendef.platform.user';
  const guestKey = 'sendef.platform.guests';
  const read = (k, fallback) => {
    try { return JSON.parse(localStorage.getItem(k)) ?? fallback; }
    catch { return fallback; }
  };
  function guests() { return read(guestKey, ['viewer']); }
  function profile(user) {
    if (user === 'admin') return {user, name:'管理员', role:'管理员'};
    if (guests().includes(user)) return {user, name:user, role:'访客'};
    return null;
  }
  function get() { return profile(read(key, null)); }
  function requireLogin() {
    const session = get();
    if (!session) location.replace('login.html');
    return session;
  }
  window.FedAuth = {
    get, guests, require:requireLogin,
    setGuests(names) {
      if (get()?.role === '管理员') localStorage.setItem(guestKey,JSON.stringify(names));
    },
    login(user,password) {
      const session = profile(user.trim());
      if (!session || password !== (session.user === 'admin' ? 'admin123' : 'demo123')) return null;
      localStorage.setItem(key, JSON.stringify(session.user));
      return session;
    },
    logout() {
      localStorage.removeItem(key);
      sessionStorage.removeItem('sendef.timeline');
      location.replace('login.html');
    },
    redirectIfAuthed() { if (get()) location.replace('systems.html'); },
    enter() { location.replace('systems.html'); }
  };
  window.addEventListener('pageshow', event => {
    if (!event.persisted) return;
    if (location.pathname.endsWith('/login.html')) FedAuth.redirectIfAuthed();
    else location.reload();
  });
  window.addEventListener('storage', event => {
    if(event.key === key || event.key === guestKey) location.reload();
  });
})();
