// Login and online storage for Lift Log (Supabase).
// The key below is a publishable key: it is meant to be public. What anyone may read or change is decided by the
// access rules in the database (see supabase/schema.sql), never by this file.
{
  const URL_ = 'https://qiqmsmnnmuxjmutdrpig.supabase.co', KEY = 'sb_publishable_-RgN9BEvegJJKJf4EABwrA_Iavh4H1i', LOGIN = 'liftlog-login';
  const base = URL_, $id = i => document.getElementById(i), store = { get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} } };
  const sb = supabase.createClient(base, KEY, { auth: { storageKey: LOGIN, detectSessionInUrl: false } });
  

  /* ---------- documents ----------
     The app thinks in paths; the table has owner, kind and id. */
  let me = null, people = [], fresh = false, writes = 0, busy = null, again = false;
  const docs = new Map(), subs = new Set(), key = (o, k, i) => o + '/' + k + '/' + i;
  const place = p => { const s = p.split('/'); return s[0] === 'data' ? { owner: s[2], kind: 'log', id: s[3] } : s[0] === 'members' ? { owner: s[1], kind: 'member', id: s[1] && 'me' } : s[0] === 'feed' ? { owner: s[1], kind: 'feed', id: s[3] } : s[0] === 'talk' ? { owner: s[1], kind: 'talk', id: s[3] } : { kind: 'none' }; };
  const snap = c => ({ docs: [...docs.values()].filter(d => d.kind === c.kind && (!c.owner || d.owner === c.owner)).map(d => ({ id: c.kind === 'member' ? d.owner : d.id, exists: true, data: () => structuredClone(d.data) })), metadata: { fromCache: !fresh, hasPendingWrites: false } });
  const tell = kinds => { for (const s of [...subs]) if (!kinds || kinds.has(s.c.kind + '/' + (s.c.owner || '')) || (s.c.kind === 'member' && [...kinds].some(k => k.startsWith('member/')))) s.f(snap(s.c)); keep(); };
  let keepT; const keep = () => { clearTimeout(keepT); keepT = setTimeout(() => store.set('liftlog-shared', { me, d: [...docs.values()].filter(d => d.kind !== 'log') }), 800); }; // so Social opens without signal
  const wrong = e => Object.assign(new Error(e?.message || 'offline'), { code: /^(23|42|22|PGRST1)/.test(e?.code || '') ? 'invalid_argument' : 'unavailable' });

  // Bring the local copy in line: first a light list of what exists, then only what changed.
  async function pull() {
    if (!me) return; if (busy) { again = true; return busy; }
    return busy = (async () => {
      try {
        const w0 = writes, list = [];
        for (let i = 0; ; i += 1000) { const r = await sb.from('docs').select('owner,kind,id,updated_at').order('owner').order('kind').order('id').range(i, i + 999); if (r.error) throw r.error; list.push(...r.data); if (r.data.length < 1000) break; }
        const need = {}, got = [], seen = new Set(), changed = new Set();
        for (const d of list) { const k = key(d.owner, d.kind, d.id); seen.add(k); if (docs.get(k)?.updated_at !== d.updated_at) (need[d.owner + '/' + d.kind] ??= []).push(d.id); }
        for (const g in need) { const [owner, kind] = g.split('/'); for (let i = 0; i < need[g].length; i += 40) { const r = await sb.from('docs').select('owner,kind,id,data,updated_at').eq('owner', owner).eq('kind', kind).in('id', need[g].slice(i, i + 40)); if (r.error) throw r.error; got.push(...r.data); } }
        if (writes !== w0) { again = true; return; } // something was saved meanwhile: look again instead of mixing the two
        for (const d of got) { docs.set(key(d.owner, d.kind, d.id), d); changed.add(d.kind + '/' + d.owner); }
        for (const [k, d] of docs) if (!seen.has(k)) { docs.delete(k); changed.add(d.kind + '/' + d.owner); }
        const first = !fresh; fresh = true; if (first) tell(); else if (changed.size) tell(changed);
      } catch (e) { if (/JWT|PGRST30/.test((e?.message || '') + (e?.code || ''))) sb.auth.getSession(); }
      finally { busy = null; if (again) { again = false; setTimeout(pull, 50); } }
    })();
  }
  const doc = p => { const d = place(p); return {
    async set(data) { writes++; const r = await sb.from('docs').upsert({ owner: d.owner, kind: d.kind, id: d.id, data }, { onConflict: 'owner,kind,id' }).select('updated_at').single(); writes++; if (r.error) throw wrong(r.error); docs.set(key(d.owner, d.kind, d.id), { ...d, data: structuredClone(data), updated_at: r.data.updated_at }); tell(new Set([d.kind + '/' + d.owner])); },
    async delete() { writes++; const r = await sb.from('docs').delete().eq('owner', d.owner).eq('kind', d.kind).eq('id', d.id); writes++; if (r.error) throw wrong(r.error); docs.delete(key(d.owner, d.kind, d.id)); tell(new Set([d.kind + '/' + d.owner])); }
  }; };
  const collection = p => ({ doc: id => doc(p + '/' + id), onSnapshot(f) { const s = { c: place(p), f }; subs.add(s); setTimeout(() => { if (subs.has(s) && (fresh || docs.size)) f(snap(s.c)); }); return () => subs.delete(s); } });
  setInterval(() => { if (!document.hidden && navigator.onLine !== false) pull(); }, 25000);
  addEventListener('online', pull); document.addEventListener('visibilitychange', () => { if (!document.hidden) pull(); });

  /* ---------- who is here ---------- */
  document.documentElement.classList.toggle('out', !store.get('liftlog-me'));
  let open_; const ready = new Promise(r => open_ = r);
  const enter = id => { me = id; store.set('liftlog-me', id); const c = store.get('liftlog-shared'); if (c?.me === id) for (const d of c.d || []) docs.set(key(d.owner, d.kind, d.id), d); document.documentElement.classList.remove('out'); open_(); pull(); };
  const whoIs = async () => { const r = await sb.from('people').select('id,role,name'); if (r.error) throw r.error; if (r.data.length) { people = r.data; store.set('liftlog-people', people); } return r.data; };
  const gate = t => { document.documentElement.classList.add('out'); if (t) $id('lerr').textContent = t; };
  async function start() {
    const { data, error } = await sb.auth.getSession(), u = data?.session?.user?.id, old = store.get('liftlog-me'); people = store.get('liftlog-people') || [];
    if (u) {
      if (people.some(p => p.id === u)) { enter(u); whoIs().catch(() => {}); return; }
      try { if (!(await whoIs()).some(p => p.id === u)) { await sb.auth.signOut(); return gate('This account has no access to Lift Log.'); } return enter(u); } catch { return gate('No connection. Try again when you have signal.'); }
    }
    if (error && old && localStorage.getItem(LOGIN)) return enter(old); // no signal and the login needs renewing: keep working on this phone
    gate();
  }
  sb.auth.onAuthStateChange(e => { if (e === 'SIGNED_OUT' && me) setTimeout(() => location.reload()); if (e === 'TOKEN_REFRESHED') setTimeout(pull); });
  window.liftlogLogout = async () => { await sb.auth.signOut({ scope: 'local' }).catch(() => {}); for (const k of Object.keys(localStorage)) if (k.startsWith('liftlog')) localStorage.removeItem(k); await caches.delete('liftlog-photos').catch(() => {}); me = null; window.liftlogGone = true; location.reload(); };

  // Passwords: the function decides, see supabase/functions/password.
  const SAY = { password: 'Choose a longer or less common password.', same: 'That is already your password.', login: 'Log in again first.' };
  const ask = async (job, more, token) => { const r = await fetch(base + '/functions/v1/password', { method: 'POST', headers: { 'content-type': 'application/json', apikey: KEY, ...(token && { authorization: 'Bearer ' + token }) }, body: JSON.stringify({ job, ...more }) }), a = await r.json().catch(() => ({})); if (!r.ok) throw { say: SAY[a.error] || (a.error === 'code' ? 'That email and recovery code do not match, or the code has been used.' : 'Something went wrong. Try again.') }; return a; };
  const mine = async (job, more) => { const { data } = await sb.auth.getSession(); if (!data?.session) throw Error('offline'); return ask(job, more, data.session.access_token); };
  window.liftlogAccount = {
    email: async () => (await sb.auth.getSession()).data?.session?.user?.email || '',
    status: async () => (await mine('status')).made, code: async () => (await mine('code')).code,
    // A new password ends every login, so this phone logs in again right away.
    async change(password) { const email = await this.email(); await mine('change', { password }); for (let i = 0; i < 3; i++) { const { error } = await sb.auth.signInWithPassword({ email, password }).catch(error => ({ error })); if (!error) return true; await new Promise(f => setTimeout(f, 700)); } return false; }
  };

  // Heart rate from Garmin, see supabase/functions/garmin.
  const GSAY = { key: 'Garmin did not accept that key. Copy the whole key and try again.', expired: 'Your Garmin key has expired. Make a new one.', none: 'Connect Garmin first.', busy: 'Garmin is busy. Try again in a few minutes.', garmin: 'Garmin did not answer. Try again later.', login: 'Log in again first.' };
  window.liftlogGarmin = async (job, more) => { const { data } = await sb.auth.getSession(); if (!data?.session) throw Error('offline'); const r = await fetch(base + '/functions/v1/garmin', { method: 'POST', headers: { 'content-type': 'application/json', apikey: KEY, authorization: 'Bearer ' + data.session.access_token }, body: JSON.stringify({ job, ...more }) }), a = await r.json().catch(() => ({})); if (!r.ok) throw { code: a.error, say: GSAY[a.error] || 'Something went wrong. Try again.' }; return a; };

  // Photos live in private storage, in the folder person/workout. The access rules decide who may open them.
  const box = () => sb.storage.from('photos');
  window.liftlogPhotos = {
    async put(p, b) { await ready; const { error } = await box().upload(p, b, { contentType: 'image/jpeg', cacheControl: '31536000' }); if (error && !/exists/i.test(error.message)) throw error; },
    async get(p) { await ready; const { data, error } = await box().download(p); if (error || !data) throw error || Error('none'); return data; },
    async del(p) { await ready; const { error } = await box().remove([p]); if (error) throw error; }
  };

  // Gymbros: the database decides who sees whom, see the end of supabase/schema.sql.
  const rpc = async (f, a) => { const r = await sb.rpc(f, a); if (r.error) throw r.error; return r.data; };
  window.liftlogBros = {
    list: () => people.filter(p => p.id !== me).map(p => ({ id: p.id, name: p.name })), look: async () => { await whoIs(); await pull(); },
    of: who => rpc('gymbro_list', { who }), code: () => rpc('gymbro_code'), add: async code => { const id = await rpc('gymbro_add', { code }); if (id) { await whoIs().catch(() => {}); pull(); } return id; },
    remove: async id => { await rpc('gymbro_remove', { who: id }); people = people.filter(p => p.id !== id); store.set('liftlog-people', people); pull(); }
  };
  // A link with a code: #gymbro=CODE. It opens the page for new accounts, or the gymbro page for someone who is logged in.
  const linked = /^#gymbro=([A-Z0-9-]{16,24})$/i.exec(location.hash)?.[1]; if (linked) { history.replaceState(null, '', location.pathname + location.search); window.liftlogCode = linked.toUpperCase(); }

  /* ---------- what the app asks for ---------- */
  const save = async ({ filename, data }) => { const b = data instanceof Blob ? data : new Blob([data], { type: 'application/json' }), f = new File([b], filename, { type: b.type }); if (navigator.canShare?.({ files: [f] })) { try { return await navigator.share({ files: [f] }); } catch (e) { if (e?.name === 'AbortError') return; } } const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = filename; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); };
  window.claude = { use: async n => { if (n === 'downloads') return { save }; await ready; return n === 'db' ? { doc, collection } : n === 'user' ? { id: async () => me, isOwner: async () => people.find(p => p.id === me)?.role === 'owner', profiles: async ids => { if (ids.some(i => !people.some(p => p.id === i))) await whoIs().catch(() => {}); return Object.fromEntries(ids.map(i => [i, { id: i, name: people.find(p => p.id === i)?.name || '', avatarUrl: '' }])); } } : null; } };

  /* ---------- login screen ---------- */
  document.addEventListener('DOMContentLoaded', () => {
    const f = $id('login'), err = t => { $id('lerr').textContent = t || ''; }; let join = false, forgot = false;
    const mode = m => {
      join = m === 'join'; forgot = m === 'forgot'; const code = join || forgot;
      $id('lcode').closest('label').hidden = !code; $id('lname').closest('label').hidden = !join; $id('lcode').required = code; $id('lname').required = join; $id('lcode').value = '';
      $id('lcodet').textContent = forgot ? 'Recovery code' : 'Invite code'; $id('lpasst').textContent = forgot ? 'New password' : 'Password'; $id('lpass').autocomplete = code ? 'new-password' : 'current-password'; $id('lpass').value = '';
      $id('lh').textContent = join ? 'Join Lift Log' : forgot ? 'New password' : 'Log in'; $id('lgo').textContent = join ? 'Create account' : forgot ? 'Save and log in' : 'Log in'; $id('lsw').textContent = code ? 'Back to log in' : 'I have an invite code'; $id('lfg').hidden = code; $id('lhelp').hidden = !forgot; err();
    };
    $id('lsw').onclick = () => mode(join || forgot ? '' : 'join'); $id('lfg').onclick = () => mode('forgot');
    f.onsubmit = async e => {
      e.preventDefault(); const email = $id('lmail').value.trim(), password = $id('lpass').value, b = $id('lgo'), was = b.textContent; err();
      if ((join || forgot) && password.length < 10) return err('Use at least 10 characters in the password.');
      b.disabled = true; b.textContent = 'One moment…';
      try {
        if (join) {
          const r = await fetch(base + '/functions/v1/join', { method: 'POST', headers: { 'content-type': 'application/json', apikey: KEY }, body: JSON.stringify({ code: $id('lcode').value, name: $id('lname').value, email, password }) }), a = await r.json().catch(() => ({}));
          if (!r.ok) throw { say: { code: 'That code is not valid, or it has already been used.', email: 'Check the email address.', password: 'Choose a longer or less common password.', name: 'Write your name.', exists: 'There is already an account with that email. Log in instead.' }[a.error] || 'Something went wrong. Try again.' };
        }
        if (forgot) await ask('reset', { email, password, code: $id('lcode').value });
        const { data, error } = await sb.auth.signInWithPassword({ email, password });
        if (error) throw { say: error.status === 400 ? 'Wrong email or password.' : error.status === 429 ? 'Too many tries. Wait a few minutes.' : null };
        if (!(await whoIs()).some(p => p.id === data.user.id)) { await sb.auth.signOut(); throw { say: 'This account has no access to Lift Log.' }; }
        if (join) window.liftlogCode = ''; mode(''); enter(data.user.id);
      } catch (x) { err(x?.say || 'No connection. Try again when you have signal.'); }
      b.disabled = false; if (b.textContent === 'One moment…') b.textContent = was;
    };
    if (window.liftlogCode && !store.get('liftlog-me')) { mode('join'); $id('lcode').value = window.liftlogCode; }
    start();
  });

  /* ---------- true screen height ----------
     Opened from the iPhone home screen, iOS draws the page over the whole screen but reports a height without the clock area.
     It also fades the first points below the clock, so pages start a little lower. */
  const root = document.documentElement.style, fit = () => {
    if (!navigator.standalone) return; root.setProperty('--fade', '0px'); root.setProperty('--h', '100%');
    const clock = parseFloat(getComputedStyle(document.querySelector('#cap')).paddingTop) || 0, phone = Math.min(screen.width, screen.height) < 500, up = innerHeight > innerWidth;
    if (clock > 0) root.setProperty('--fade', '16px'); if (clock > 0 && phone && up) root.setProperty('--h', Math.max(screen.width, screen.height) + 'px');
  };
  fit(); addEventListener('resize', fit); addEventListener('pageshow', fit); addEventListener('load', fit);
  document.addEventListener('focusout', () => setTimeout(() => { if (!/INPUT|SELECT|TEXTAREA/.test(document.activeElement?.tagName)) scrollTo(0, 0); }, 100)); // after the keyboard closes

  /* ---------- offline and updates ---------- */
  if ('serviceWorker' in navigator) {
    const had = !!navigator.serviceWorker.controller; let due = false;
    navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(r => document.addEventListener('visibilitychange', () => { if (!document.hidden) r?.update().catch(() => {}); })).catch(() => {});
    // Fetch the 3D parts in the background once, so the animations also work in a gym without signal.
    ready.then(() => setTimeout(async () => { try { if (!navigator.serviceWorker.controller) return; const f = localStorage.getItem('liftlog-body') === 'f' ? '-f' : '', have = (await (await caches.open('liftlog-files')).keys()).map(r => r.url.split('/').pop()); for (const n of ['three.module.min.js', `body${f}.json`, `body${f}.webp`, `body${f}-n.webp`]) if (!have.includes(n)) await (await fetch(n)).blob(); } catch {} }, 12000));
    const typed = () => document.documentElement.classList.contains('out') && ['lpass', 'lcode'].some(i => $id(i).value); // never clear a half-filled login page
    const go = () => { if (due && !typed() && !/INPUT|SELECT|TEXTAREA/.test(document.activeElement?.tagName)) location.reload(); };
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (had) { due = true; go(); } }); document.addEventListener('focusout', () => setTimeout(go, 400));
  }
}
