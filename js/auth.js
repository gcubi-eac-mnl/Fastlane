/* Registration, login and logout. */

let idleT;

/* Stay signed in when you reload this tab. Only your email, the current screen and the time of your last
   activity are kept, in sessionStorage: it survives a reload but is cleared when the tab is closed, and each
   tab has its own, so two windows can be signed in as different people. The 30 minute inactivity limit still
   applies. No password or password hash is ever stored here. */
function saveSession(touch = true) {
  try {
    if (!me) return;
    const old = JSON.parse(sessionStorage.getItem(SESSION_KEY) || 'null');
    sessionStorage.setItem(
      SESSION_KEY,
      JSON.stringify({ email: me.email, tab, at: touch || !old ? Date.now() : old.at }),
    );
  } catch {}
}
function clearSession() {
  try {
    sessionStorage.removeItem(SESSION_KEY);
  } catch {}
}
function restoreSession() {
  try {
    const s = JSON.parse(sessionStorage.getItem(SESSION_KEY) || 'null'),
      u = s && Date.now() - s.at <= IDLE_MS && db.users.find((x) => x.email === s.email);
    if (!u || u.active === false) return clearSession();
    me = u;
    const allowed = [...NAV[u.role].map((t) => t[0]), 'account'];
    tab = allowed.includes(s.tab) ? s.tab : u.mustChange ? 'account' : NAV[u.role][0][0];
    resetIdle();
  } catch {
    clearSession();
  }
}
/* NFR-011: any click, key press or touch restarts the 30 minute timer */
function resetIdle() {
  clearTimeout(idleT);
  if (!me) return;
  saveSession(); /* a click, key press or touch counts as activity */
  idleT = setTimeout(() => {
    log('Automatic logout (inactive)');
    clearSession();
    me = null;
    draw();
    toast('You were logged out after 30 minutes of inactivity.');
  }, IDLE_MS);
}
['click', 'keydown', 'touchstart'].forEach((ev) => addEventListener(ev, resetIdle));

async function login(e, p) {
  const u = db.users.find((x) => x.email === e.trim().toLowerCase());
  if (!u || !(await checkPw(p, u.pw))) return toast('Email or password is incorrect.');
  if (u.active === false) return toast('This account is deactivated. Ask an administrator.');
  if (isLegacyPw(u.pw)) {
    u.pw = await hashPw(p); /* upgrade an old unsalted hash */
    save();
  }
  me = u;
  authView = 'home';
  resetIdle();
  tab = u.mustChange ? 'account' : NAV[u.role][0][0];
  log('Login');
  draw();
}

async function register() {
  const n = $('#rn').value.trim(),
    e = $('#re').value.trim().toLowerCase(),
    p = $('#rp').value;
  if (!$('#rc').checked) return toast('Tick the data privacy consent first.');
  if (!n || !/^\S+@\S+\.\S+$/.test(e) || p.length < 8)
    return toast('Enter a name, a valid email and a password of 8+ characters.');
  if (db.users.some((x) => x.email === e)) return toast('That email is already registered.');
  db.users.push({ email: e, name: n, role: 'Customer', pw: await hashPw(p) });
  save();
  await login(e, p);
}

const logout = () => {
  clearTimeout(idleT);
  clearSession();
  authView = 'home';
  log('Logout');
  me = null;
  draw();
};
