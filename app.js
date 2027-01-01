{
const $ = s => document.querySelector(s), DAY = 864e5;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const nf = (x, d = 1) => (+x || 0).toLocaleString('en-GB', { maximumFractionDigits: d });
const num = s => { const x = parseFloat(String(s).replace(',', '.')); return isFinite(x) && x >= 0 ? x : null; };
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const dt = (t, o = { weekday: 'short', day: 'numeric', month: 'short' }) => new Date(t).toLocaleDateString('en-GB', o);
const mid = t => new Date(new Date(t).toDateString()).getTime();
const ago = t => { const d = Math.round((mid(Date.now()) - mid(t)) / DAY); return d <= 0 ? 'today' : d === 1 ? 'yesterday' : d < 14 ? d + ' days ago' : d < 70 ? Math.round(d / 7) + ' weeks ago' : Math.round(d / 30.4) + ' months ago'; };
const week0 = t => { const d = new Date(mid(t)); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return d.getTime(); };
const clock = s => (s >= 3600 ? Math.floor(s / 3600) + ':' + String(Math.floor(s / 60) % 60).padStart(2, '0') : Math.floor(s / 60)) + ':' + String(Math.floor(s) % 60).padStart(2, '0');
const ONCB = /^(rp|ba|vg|wb)$/; // hang on a cable
const low = q => /sm|ez|vg/.test(q) ? EQ[q] : EQ[q].toLowerCase();
const sum = a => a.reduce((x, y) => x + y, 0), pl = (n, w) => n + ' ' + w + (n === 1 ? '' : 's');

/* ---------- saved data: phone copy first, online copy after ----------
   S.w  = workouts by id: {id,t,end,day:[muscles],taken:[equipment],x:[{e:exercise,q:equipment,s:[{k:kg,r:reps,rr:right side reps,d:done,w:warm-up}]}],u:updated}
   S.p  = preferences: {ex:{id:{v:{equipment:{h,m}},u,note,clip}},custom:{},bars:{},bw,bwvol,rest,sound,skip:{}} */
let S = { w: {}, p: {}, dirty: {}, del: {}, seen: 0 }, lsOK = true, rev = 0, saveT, flushT, col = null, assets = null, fresh = false, flushing = false, fail = '';
const soc = { why: '', me: null, people: {}, members: {}, talk: {}, prof: {}, feed: null, sent: '', seen: 0 }; // shared part, see "social" below
let ui = { tab: 'train', sel: [], mu: '30', mode: 'pct', wk: 0 };
try { const j = localStorage.getItem('liftlog'); if (j) S = { ...S, ...JSON.parse(j) }; ui.tab = localStorage.getItem('liftlog-tab') || 'train'; if (!['train', 'stats', 'hist', 'social'].includes(ui.tab)) ui.tab = 'train'; ui.mode = localStorage.getItem('liftlog-mode') === 'sets' ? 'sets' : 'pct'; } catch { lsOK = false; }
const writeLS = () => { clearTimeout(saveT); if (window.liftlogGone) return; /* logging out clears this phone */ try { localStorage.setItem('liftlog', JSON.stringify(S)); lsOK = true; } catch { lsOK = false; } };
const touch = id => { rev++; const now = Date.now(); if (id === 'prefs') S.p.u = now; else if (S.w[id]) S.w[id].u = now; S.dirty[id] = now; clearTimeout(saveT); saveT = setTimeout(writeLS, 250); clearTimeout(flushT); flushT = setTimeout(flush, 1200); status(); };
const drop = id => { rev++; delete S.w[id]; delete S.dirty[id]; S.del[id] = Date.now(); writeLS(); clearTimeout(flushT); flushT = setTimeout(flush, 6000); status(); };
addEventListener('pagehide', writeLS); document.addEventListener('visibilitychange', () => { if (document.hidden) { writeLS(); flush(); } });
let saveState = '';
function status() {
  const n = Object.keys(S.dirty).length + Object.keys(S.del).length + Object.values(S.up || {}).filter(v => v === 1).length;
  saveState = col ? (fail ? 'Saved on this phone. ' + fail : n > 3 ? 'Saving online, ' + n + ' left' : n ? 'Saving…' : fresh ? 'Saved online' : 'Connecting…') : lsOK ? 'Saved on this phone' : 'Not being saved here';
  // The Train page stays quiet as long as saving works. Settings always show the full text.
  const y = $('#sync'); if (y) y.textContent = !lsOK ? 'Not being saved here' : col && fail ? (/waits/.test(fail) ? 'No signal' : 'Not saved online') : ''; const f = $('#state'); if (f) f.textContent = saveState;
}
async function flush() {
  if (!col || flushing) return; flushing = true;
  try {
    for (const id of Object.keys(S.del)) { await col.doc(id).delete(); delete S.del[id]; }
    for (const id of Object.keys(S.dirty)) {
      if (id === 'prefs' && !fresh && !S.seen) continue;
      const doc = id === 'prefs' ? S.p : S.w[id]; if (!doc) { delete S.dirty[id]; continue; }
      const u = S.dirty[id]; await col.doc(id).set(JSON.parse(JSON.stringify(doc)));
      if (S.dirty[id] === u) delete S.dirty[id]; status();
    }
    fail = '';
  } catch (e) {
    fail = e?.code === 'invalid_argument' ? 'Not saved online' : e?.code === 'quota_exceeded' ? 'Online storage is full' : 'Online copy waits for signal';
    clearTimeout(flushT); flushT = setTimeout(flush, 15000);
  }
  flushing = false; writeLS(); status(); shareOut();
  if (!fail && Object.keys(S.dirty).some(i => i !== 'prefs' || fresh)) { clearTimeout(flushT); flushT = setTimeout(flush, 1200); }
}
function onRemote(snap) {
  const ok = !snap.metadata.fromCache, got = {}; let ch = false;
  for (const d of snap.docs) {
    const v = JSON.parse(JSON.stringify(d.data())); got[d.id] = 1;
    if (d.id === 'prefs') {
      if (!S.seen && S.dirty.prefs) { S.p = { ...v, ...S.p, ex: { ...v.ex, ...S.p.ex }, custom: { ...v.custom, ...S.p.custom } }; ch = true; }
      else if (!S.dirty.prefs && (v.u || 0) > (S.p.u || 0)) { S.p = v; ch = true; }
      S.seen = 1;
    } else if (!S.del[d.id] && Array.isArray(v.x)) { const l = S.w[d.id]; if (!l || (v.u || 0) > (l.u || 0)) { S.w[d.id] = v; delete S.dirty[d.id]; ch = true; if (ropeOrBar(v)) touch(d.id); } }
  }
  if (ok) {
    for (const id in S.w) if (!got[id] && !S.dirty[id] && Date.now() - (S.w[id].u || 0) > 6e4) { delete S.w[id]; ch = true; }
    fresh = true; S.seen = 1; flush(); setTimeout(gmSync, 1500);
  }
  if (ch) { rev++; writeLS(); if (!/INPUT|SELECT|TEXTAREA/.test(document.activeElement?.tagName) && !$('#dlg').open) render(); }
  status();
}
const waitFresh = q => new Promise((ok, no) => { const un = q.onSnapshot(z => { if (!z.metadata.fromCache) { ok(z); setTimeout(() => un?.()); } }, no); });
(async () => {
  const wait = setTimeout(() => { if (!fresh) { fail = 'Online copy waits for signal'; status(); } }, 10000);
  try {
    assets = await window.claude?.use('assets').catch(() => null) ?? null;
    const db = await window.claude?.use('db'), user = db && await window.claude.use('user'); if (!db || !user) { clearTimeout(wait); soc.why = 'web'; return status(); }
    const me = await user.id(), owner = await user.isOwner(); if (!me) { clearTimeout(wait); soc.why = 'id'; return status(); }
    const mine = db.collection('data/users/' + me);
    // Another account used this browser before: put that log aside, never mix two people.
    if (S.home ? S.home !== me : !owner && S.seen) { let old = null; try { localStorage.setItem('liftlog-' + (S.home || 'old'), JSON.stringify(S)); old = JSON.parse(localStorage.getItem('liftlog-' + me)); } catch {} S = old || { w: {}, p: {}, dirty: {}, del: {}, seen: 0, home: me }; rev++; writeLS(); render(); }
    if (!S.home) { // first time with private areas: bring the log along, once
      const there = (await waitFresh(mine)).docs.find(d => d.id === 'prefs')?.data()?.moved;
      if (!there) {
        if (owner) for (const d of (await waitFresh(db.collection('log'))).docs) { const v = JSON.parse(JSON.stringify(d.data())); if (d.id === 'prefs') { if ((v.u || 0) > (S.p.u || 0)) S.p = v; } else if (Array.isArray(v.x) && !S.del[d.id] && (!S.w[d.id] || (v.u || 0) > (S.w[d.id].u || 0))) S.w[d.id] = v; }
        for (const id in S.w) S.dirty[id] ??= S.w[id].u || 1; S.p.moved = 1; touch('prefs');
      }
      S.home = me; rev++; writeLS(); render();
    }
    col = mine; status();
    col.onSnapshot(z => { if (!z.metadata.fromCache) { clearTimeout(wait); fail = ''; } onRemote(z); }, () => { clearTimeout(wait); col = null; status(); });
    { const g = guessBody; guessBody = owner ? 'm' : 'f'; if (g !== guessBody && !sheets.length) render(); } try { localStorage.setItem('liftlog-body', guessBody); } catch {}
    social(db, user, me, owner);
  } catch { clearTimeout(wait); col = null; status(); }
})();

/* ---------- exercises and maths ---------- */
let memo = {}, memoRev = -1;
const cached = (k, f) => { if (memoRev !== rev) { memo = {}; memoRev = rev; } return k in memo ? memo[k] : (memo[k] = f()); };
// Run f with another person's shared log in place of your own.
// Which body is drawn: the choice in settings, else male for the owner of Lift Log and female for the person invited.
let guessBody = 'm'; try { guessBody = localStorage.getItem('liftlog-body') || 'm'; } catch {}
const bodyOf = () => S.p.body === 'f' || S.p.body === 'm' ? S.p.body : guessBody;
const as = (who, f) => { const o = who && who !== soc.me && soc.people[who]; if (!o) return f(); const k = [S, memo, memoRev, rev]; S = o.S; memo = o.memo; memoRev = rev = o.rev; try { return f(); } finally { o.memo = memo; [S, memo, memoRev, rev] = k; } };
const baseOf = id => LIB.find(e => e.id === id) || (S.p.custom?.[id] && { how: [], al: [], rank: 200, id, mine: true, ...S.p.custom[id] }) || { id, n: 'Removed exercise', m: { ab: 100 }, v: { bw: { h: 1 } }, how: [], al: [], rank: 999 };
// These were logged as cable before rope and bar became separate. A note about the rope tells which it was (with an invisible mark at the end, the note came from the import and goes away).
const ROBA = { straightarm: 'rp', pushdown: 'ba', ohtri: 'rp' };
const ropeOrBar = w => { let n = 0; for (const x of w.x || []) if (x.e === 'seatedrow' && /^(ma|cb)$/.test(x.q)) { if (x.q === 'ma') x.e = 'seatedma'; else x.q = /wide|bred/i.test(x.o || '') ? 'wb' : 'vg'; n = 1; } else if (ROBA[x.e] && x.q === 'cb') { x.q = x.e === 'ohtri' ? /\bbar\b|stang/i.test(x.o || '') ? 'ba' : 'rp' : /rope|tau/i.test(x.o || '') ? 'rp' : 'ba'; if (x.o?.endsWith('\u200b')) x.o = ''; n = 1; } return n; };
const X = id => cached('x' + id, () => { const b = baseOf(id), o = S.p.ex?.[id] || {}, v = {}; for (const q of new Set([...Object.keys(b.v), ...Object.keys(o.v || {}).filter(q => id !== 'seatedrow' || !/^(ma|cb)$/.test(q))])) v[q] = { h: q === 'db' ? 2 : 1, ...b.v[q], ...o.v?.[q] }; return { ...b, v, u: o.u ?? b.u, note: o.note || '', clip: o.clip || '', gif: o.gif }; });
const all = () => cached('all', () => [...LIB.map(e => e.id), ...Object.keys(S.p.custom || {})].map(X));
const uni = (id, q) => X(id).v[q]?.u ?? X(id).u;
// How the work is shared between the muscles. Where the biceps is given without the brachialis, the brachialis gets its part of it.
const braOf = (m, id, q) => { if (m.br === 0) { const { br, ...o } = m; return o; } const b = m.br != null ? 0 : Math.round((m.bi || 0) * (BRA[id + '|' + q] ?? BRA[id] ?? BRA['']) / 100); if (!b) return m; const o = {}; for (const k in m) { o[k] = m[k]; if (k === 'bi') { o.bi -= b; o.br = b; } } return o; };
const split = (id, q) => cached('s' + id + '|' + q, () => { const e = X(id); return braOf(e.v[q]?.m || e.m, id, q); });
// Hardest working muscle first. Biceps and brachialis bend the elbow together, so they are ranked together: a hammer curl is still an upper arm exercise.
const ranked = sp => { const g = k => k === 'bi' || k === 'br' ? (sp.bi || 0) + (sp.br || 0) : sp[k]; return Object.entries(sp).sort((a, b) => g(b[0]) - g(a[0]) || b[1] - a[1]); };
// The split with the parts of chest and biceps added, and sh for the three shoulder muscles together
const NAME = { ...MUS, sh: 'Shoulders', ...Object.fromEntries(Object.entries(PART).map(([k, v]) => [k, v[1]])) }, DELT = ['fd', 'sd', 'rd'];
const full = (id, q) => cached('f' + id + '|' + q, () => { const m = split(id, q), o = { ...m }; for (const g in HEADS) if (m[g]) { const h = HEADS[g][id + '|' + q] || HEADS[g][id] || HEADS[g]['']; Object.keys(PART).filter(k => PART[k][0] === g).forEach((k, i) => o[k] = m[g] * h[i] / 100); } const sh = sum(DELT.map(k => m[k] || 0)); if (sh) o.sh = sh; return o; });
const fhit = ws => { const m = {}; for (const w of ws) for (const x of w.x) { if (isS(x.e)) continue; const n = work(x).length, sp = full(x.e, x.q); for (const k in sp) m[k] = (m[k] || 0) + n * sp[k] / 100; } return m; };
// Whole percentages for the parts that add up to the whole of the group
const partsOf = (id, q, g) => { const f = full(id, q), a = Object.keys(PART).filter(k => PART[k][0] === g).map(k => [k, Math.floor(f[k] || 0), (f[k] || 0) % 1]); let left = Math.round(split(id, q)[g]) - sum(a.map(x => x[1])); for (const x of [...a].sort((p, r) => r[2] - p[2])) if (left-- > 0) x[1]++; return a; };
const headName = k => cap(NAME[k].replace(/^(Bi|Tri)ceps /, '')); // under its own muscle: Long head
const mainOf = e => { if (e.s) return cap(listOf(e.mt.slice(0, 3)).toLowerCase()); const k0 = Object.keys(e.m)[0], sp = braOf(e.m, e.id), k = k0 === 'bi' && sp.br > sp.bi ? 'br' : k0, h = HEADS[k]?.[e.id], i = h ? h.indexOf(Math.max(...h)) : -1; return h && h[i] >= (k === 'ch' ? 50 : 65) ? NAME[Object.keys(PART).filter(p => PART[p][0] === k)[i]] : MUS[k]; };
const musOpts = sel => Object.entries(MUS).map(([k, n]) => [[k, n], ...Object.entries(PART).filter(([, v]) => v[0] === k).map(([p, v]) => [p, '– ' + v[1]])]).flat().map(([k, n]) => `<option value="${k}" ${sel === k ? 'selected' : ''}>${n}</option>`).join('');
const top = (id, q) => ranked(split(id, q))[0][0];
const setEx = (id, f) => { S.p.ex ??= {}; const o = S.p.ex[id] ??= {}; f(o); touch('prefs'); };
const setV = (id, q, o) => setEx(id, x => { x.v ??= {}; x.v[q] = { ...x.v[q], ...o }; });
const load = (q, k) => (k || 0) + (S.p.bars?.[q]?.on ? S.p.bars[q].kg || 0 : 0);
// Volume: both dumbbells and both sides count. Records and progress use the weight as logged.
const vol = (id, q, s) => { const e = X(id); if (e.t || e.s || q === 'bd' || s.w) return 0; const reps = uni(id, q) ? (s.rr != null ? (s.r || 0) + s.rr : 2 * (s.r || 0)) : s.r || 0; const kg = q === 'bw' ? (s.k || 0) + (S.p.bwvol ? S.p.bw || 0 : 0) : load(q, s.k) * (e.v[q]?.h || 1); return kg * reps; };
const e1 = (id, q, s) => { if (X(id).t || X(id).s || q === 'bd' || s.w) return 0; const r = s.rr != null ? Math.min(s.r || 0, s.rr) : s.r || 0; let k = load(q, s.k); if (q === 'bw') { if (!S.p.bw) return 0; k += S.p.bw; } return r < 1 || !k ? 0 : r === 1 ? k : k * (1 + r / 30); };
const done = () => cached('done', () => Object.values(S.w).filter(w => w.end).sort((a, b) => a.t - b.t));
const active = () => Object.values(S.w).find(w => !w.end);
const work = x => x.s.filter(s => s.d && !s.w);
const idx = () => cached('idx', () => { const m = {}; for (const w of done()) for (const x of w.x) { const s = work(x); if (s.length) (m[x.e + '|' + x.q] ??= []).push({ t: w.t, w: w.id, s, all: x.s.filter(s => s.d) }); } return m; });
const ses = (id, q) => idx()[id + '|' + q] || [];
const lastEx = () => cached('last', () => { const m = {}; for (const w of done()) for (const x of w.x) if (work(x).length) m[x.e] = { t: w.t, q: x.q }; return m; });
const hit = (ws) => { const m = {}; for (const w of ws) for (const x of w.x) { if (isS(x.e)) continue; const n = work(x).length, sp = split(x.e, x.q); for (const k in sp) m[k] = (m[k] || 0) + n * sp[k] / 100; } return m; };
// Total sets: every set counts 1 for the main muscle and 0.5 for each muscle that helps (at least 8% of the work).
const setHit = ws => { const m = {}; for (const w of ws) for (const x of w.x) { if (isS(x.e)) continue; const n = work(x).length; ranked(split(x.e, x.q)).forEach(([k, p], i) => { if (!i || p >= 8) m[k] = (m[k] || 0) + (i ? n / 2 : n); }); } return m; };
const wvol = w => sum(w.x.flatMap(x => x.s.filter(s => s.d).map(s => vol(x.e, x.q, s))));
const wsets = w => sum(w.x.map(x => isS(x.e) ? 0 : work(x).length));
const setTxt = (id, q, s) => { const e = X(id), r = s.rr != null ? `${s.r ?? 0}/${s.rr}` : s.r ?? 0; return e.t ? r + ' s' : s.k ? `${nf(s.k, 2)} kg × ${r}` : r + ' reps'; };
const best = a => a.s.reduce((b, s) => (s.k || 0) > (b.k || 0) || ((s.k || 0) === (b.k || 0) && (s.r || 0) > (b.r || 0)) ? s : b);
const dayName = m => { if (!m?.length) return 'Workout'; const left = new Set(m), out = []; for (const d of [...DAYS].sort((a, b) => b.m.length - a.m.length)) if (d.m.every(k => left.has(k))) { out.push(d.n); d.m.forEach(k => left.delete(k)); } return [...out, ...[...left].map(k => MUS[k])].join(', '); };
// For the names of training days the brachialis goes with the biceps
const hitD = ws => { const h = hit(ws); for (const [a, b] of [['br', 'bi'], ['tp', 'ub']]) if (h[a]) { h[b] = (h[b] || 0) + h[a]; delete h[a]; } return h; }; // days are named by the biceps and the upper back
const dayM = w => w.day?.length ? w.day : cached('dm' + w.id, () => { const h = hitD([w]), mx = Math.max(...Object.values(h), 0); return Object.keys(h).filter(k => h[k] >= mx * .3); });

// Stretches are logged like exercises, but have no weight and are left out of everything that measures strength work.
const isS = id => !!X(id).s, onlyS = w => w.x.length > 0 && w.x.every(x => isS(x.e)), nS = w => w.x.filter(x => isS(x.e) && work(x).length).length;
const nStr = w => nS(w) === 1 ? '1 stretch' : nS(w) + ' stretches';
const autoName = w => !w.day?.length && onlyS(w) ? 'Stretching' : dayName(w.day?.length ? w.day : dayM(w));

// Records per exercise version: heaviest weight, best estimated one-rep max, best set volume, or most reps without weight. The first time never counts.
const repsOf = s => s.rr != null ? Math.min(s.r || 0, s.rr) : s.r || 0;
const marks = (e, q, s) => { const t = X(e).t, bd = q === 'bd'; return { 'heaviest weight': t || bd || !repsOf(s) ? 0 : s.k || 0, 'best one-rep max': s.k ? e1(e, q, s) : 0, 'best set volume': s.k ? vol(e, q, s) : 0, [t ? 'longest time' : 'most reps']: s.k ? 0 : repsOf(s) }; };
const beats = (e, q, s, prev) => { if (!prev.length || s.w || isS(e)) return []; const m = marks(e, q, s), b = prev.map(z => marks(e, q, z)), noKg = !prev.some(z => z.k); return Object.keys(m).filter(k => m[k] > Math.max(...b.map(z => z[k] || 0)) + .01 && (!/reps|time/.test(k) || noKg)).map(k => ({ k, v: m[k] })); };
const kindTxt = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a.at(-1);
const markTxt = o => /reps/.test(o.k) ? nf(o.v) + ' reps' : /time/.test(o.k) ? nf(o.v) + ' s' : nf(o.v, /weight/.test(o.k) ? 2 : /volume/.test(o.k) ? 0 : 1) + ' kg';
const before = (w, x) => ses(x.e, x.q).filter(z => z.w !== w.id && z.t < w.t).flatMap(z => z.s);
// Records set by one set of a workout: it must beat earlier workouts and the ticked sets above it.
const setPR = (w, x, j) => { const s = x.s[j], p = before(w, x); return s.d && p.length ? beats(x.e, x.q, s, [...p, ...x.s.slice(0, j).filter(z => z.d && !z.w)]) : []; };
const records = () => cached('rec', () => {
  const out = [];
  for (const k in idx()) { const i = k.lastIndexOf('|'), e = k.slice(0, i), q = k.slice(i + 1), prev = []; for (const z of idx()[k]) { const got = {}; for (const s of z.s) for (const o of beats(e, q, s, prev)) if (!got[o.k] || o.v > got[o.k].v) got[o.k] = { v: o.v, s }; const kinds = Object.keys(marks(e, q, {})).filter(o => got[o]); if (kinds.length) out.push({ e, q, id: e, w: z.w, t: z.t, s: got[kinds[0]].s, kinds }); prev.push(...z.s); } }
  return out.sort((a, b) => b.t - a.t);
});
const recsOf = id => records().filter(r => r.w === id);
const share = w => { const h = hit([w]), t = sum(Object.values(h)) || 1; return Object.entries(h).map(([k, v]) => [k, 100 * v / t]).sort((a, b) => b[1] - a[1]); };
const dur = w => { const m = Math.max(1, Math.round((w.end - w.t) / 6e4)); return m < 60 ? m + ' min' : Math.floor(m / 60) + 'h ' + m % 60 + 'm'; };
const TH = 'squat|sm rdl|bb bss|sm pulldown|cb tbar|ma straightarm|rp straightarm|ba reardelt|ma inclinecurl|db hammer|cb hammer|db incline|db incline|bb incline|sm incline|ma incline|cb dip|bw latraise|cb latraise|db pushdown|rp pushdown|ba ohtri|rp ohtri|ba ohtri|db ohp|bb ohp|db ohp|sm ohp|ma deadlift|bb legpress|ma lyingcurl|ma legext|ma legcurl|ma curl|db curl|bb preacher|ez preachham|db adduct|ma hipthrust|ma bentrow|bb seatedrow|vg seatedrow|wb seatedma|ma skull|ez cgbench|bb facepull|cb behindcurl|cb chinup|bw bench|bb bench|db bench|sm bench|ma fly|cb fly|ma decline|db decline|bb pushup|bw frontraise|db kickback|db arnold|db pullup|bw onerow|db csrow|db shrug|db pullover|db uprow|ez revcurl|bb wrist|db concurl|db calf|ma hack|ma lunge|db seatedcalf|ma abduct|ma sumo|bb goblet|db frontsq|bb stepup|db slrdl|db glutekick|cb goodmorning|bb backext|bw swing|kb hanging|bw cablecrunch|cb crunch|bw plank|bw twist|bw fly|db bench|cb latraise|ma dip|ma cgbench|sm decline|sm decline|ma skull|db skull|bb frontraise|cb frontraise|pl frontraise|bb kickback|cb pulldown|ma pulldown|bd pullup|bd bentrow|db bentrow|sm bentrow|cb onerow|cb onerow|kb onerow|ma curl|ez curl|cb facepull|bd reardelt|db reardelt|cb preacher|ma preacher|db tbar|bb shrug|bb shrug|sm shrug|tb pullover|ma uprow|cb uprow|db uprow|bb revcurl|cb wrist|bb wrist|cb squat|bb squat|bw rdl|kb bss|db bss|bb bss|bw bss|kb lyingcurl|cb lyingcurl|bd hipthrust|bb calf|sm hack|bb lunge|bb lunge|bw lunge|kb abduct|cb abduct|bd deadlift|tb goblet|kb frontsq|sm frontsq|db stepup|bw glutekick|ma backext|ma cablecrunch|ma twist|db'.split(' ');
const TS = STRETCH.flatMap(g => g.l).map(e => e.id), TSR = Math.ceil(TS.length / 10);
const thumb = (e, q) => { const st = TS.indexOf(e); if (st >= 0) return `<span class="th s${bodyOf() === 'f' ? ' f' : ''}" aria-hidden="true" style="background-position:${st % 10 * 100 / 9}% ${Math.floor(st / 10) * 100 / (TSR - 1)}%"></span>`; let i = TH.indexOf(e + '|' + q); if (i < 0) i = TH.findIndex(k => k.startsWith(e + '|')); return i < 0 ? `<span class="th no" aria-hidden="true"><svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">${ICON.train}</svg></span>` : `<span class="th${bodyOf() === 'f' ? ' f' : ''}" aria-hidden="true" style="background-position:${i % 10 * 100 / 9}% ${Math.floor(i / 10) * 100 / 15}%"></span>`; };
// Picture for a list, with the equipment used last
// The picture as a button of its own that opens the exercise, for rows that do something else.
const picBtn = (e, q) => `<button class="thb" data-a="ex" data-e="${esc(e)}" ${q ? `data-q="${q}"` : ''} aria-label="Open ${esc(X(e).n)}">${pic(e, q)}</button>`;
const pic = (e, q) => thumb(e, q || lastEx()[e]?.q || Object.keys(X(e).v)[0]);
const CUP = '<svg class="cup" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="currentColor" d="M7 3h10v2h4v3a5 5 0 0 1-4.600 5A5 5 0 0 1 13 15.900V18h3v3H8v-3h3v-2.100A5 5 0 0 1 7.600 13 5 5 0 0 1 3 8V5h4zm0 4H5v1a3 3 0 0 0 2 2.800zm10 0v3.800A3 3 0 0 0 19 8V7z"/></svg>';
const muscles = w => { const raw = share(w); if (!raw.length) return ''; const a = raw.map(([k, v]) => [k, Math.floor(v)]), by = raw.map(([, v], i) => [v % 1, i]).sort((x, y) => y[0] - x[0]); by.slice(0, 100 - sum(a.map(x => x[1]))).forEach(([, i]) => a[i][1]++); a.sort((x, y) => y[1] - x[1]); while (a.length && !a.at(-1)[1]) a.pop(); const top4 = a.slice(0, 5), rest = a.slice(5); return `<div class="mu"><div>${fig(rel(hit([w])))}</div><div>${top4.map(([k, v]) => `<div class="mb"><span>${MUS[k]}</span><b class="num">${v}%</b><i style="width:${100 * v / a[0][1]}%"></i></div>`).join('')}</div></div>${rest.length ? `<p class="sm dim">Also ${rest.map(([k, v]) => MUS[k].toLowerCase() + ' ' + v + '%').join(', ')}</p>` : ''}`; };
// Heart rate from Garmin, w.hr = {a: average, m: highest, s: w recorded on the watch, d from the all-day heart rate}, only between start and end. Others see these two numbers on shared workouts, unless that is switched off in settings (S.p.hrs).
const hrOf = w => w.hr && nn(w.hr.a) && nn(w.hr.m) ? { a: Math.round(w.hr.a), m: Math.round(w.hr.m), s: w.hr.s } : null;
const BEAT = '<svg class="beat" viewBox="0 0 24 24" width="19" height="19" aria-hidden="true"><path fill="currentColor" d="M12 21S3 15.500 3 9.200A5 5 0 0 1 12 6.200a5 5 0 0 1 9 3C21 15.500 12 21 12 21z"/></svg>';
const facts = w => { const n = recsOf(w.id).length; return `<div class="fx"><div><span>Time</span><b class="num">${dur(w)}</b></div>${onlyS(w) ? `<div><span>Stretches</span><b class="num">${nS(w)}</b></div>` : `<div><span>Volume</span><b class="num">${nf(wvol(w), 0)} kg</b></div><div><span>Sets</span><b class="num">${wsets(w)}</b></div><div><span>Records</span><b class="num">${n ? CUP : ''}${n}</b></div>`}${hrOf(w) ? `<div class="hrr"><div><span>Avg bpm</span><b class="num">${BEAT}${hrOf(w).a}</b></div><div><span>Max bpm</span><b class="num">${BEAT}${hrOf(w).m}</b></div></div>` : ''}</div>`; };
const card = w => {
  const rs = recsOf(w.id);
  const xs = w.x.filter(x => work(x).length), list = (m = 99) => `<div class="xs">${(xs.length > m ? xs.slice(0, m - 1) : xs).map(x => { const n = work(x).length, r = rs.find(z => z.e === x.e && z.q === x.q); return n ? `<div>${picBtn(x.e, x.q)}<span><b>${esc(X(x.e).n)}</b><small>${pl(n, 'set')}, ${isS(x.e) ? '' : low(x.q) + ', best '}${setTxt(x.e, x.q, best({ s: work(x) }))}</small>${r ? `<small class="pr">${CUP}${setTxt(r.e, r.q, r.s)}, ${kindTxt(r.kinds)}</small>` : ''}</span></div>` : ''; }).join('')}${xs.length > m ? `<p class="sm dim">and ${pl(xs.length - m + 1, 'more exercise')}</p>` : ''}</div>`, mm = muscles(w), mus = mm && `<h3>Muscles</h3>${mm}`;
  return `<article class="card tap" data-a="view" data-w="${w.id}"><button class="hd" data-a="view" data-w="${w.id}"><h2>${esc(w.name || autoName(w))}</h2><span class="dim">${dt(w.t)}, ${new Date(w.t).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}</span></button>${w.o ? `<p class="o">${esc(w.o)}</p>` : ''}${facts(w)}${phOf(w).length ? gallery(w, '', '', [list(5), mus].filter(Boolean)) : list() + mus}</article>`;
};

/* ---------- suggestions ---------- */
function suggest(w) {
  const now = Date.now(), today = w.day?.length ? w.day : dayM(w), todayB = [...today, ...(today.includes('bi') ? ['br'] : []), ...(today.includes('ub') ? ['tp'] : [])] /* they come along, see hitD */, tk = w.taken || [], here = w.x.map(x => x.e), last = here[here.length - 1];
  const tr = {}, fr = {}; let tT = 0, fT = 0; const L = lastEx(), h14 = hit(done().filter(p => now - p.t < 14 * DAY)), h0 = {};
  for (const x of w.x) { const sp = full(x.e, x.q); for (const k in sp) h0[k] = (h0[k] || 0) + x.s.length * sp[k] / 100; }
  for (const p of done().slice(-250)) {
    const dec = Math.exp(-(now - p.t) / DAY / 60), dm = dayM(p), a = dm.filter(k => today.includes(k)).length, sim = today.length ? a / (new Set([...dm, ...today]).size || 1) : .5, ids = p.x.map(x => x.e);
    if (sim > 0) { fT += dec * sim; for (const e of new Set(ids)) fr[e] = (fr[e] || 0) + dec * sim; }
    const i = last ? ids.indexOf(last) : -1, nx = ids[i + 1];
    if ((last ? i >= 0 : sim >= .5) && nx) { tT += dec; tr[nx] = (tr[nx] || 0) + dec; }
  }
  const cold = fT < .5, c = [], co = coach(), lo = (co?.all || []).map(x => x.k).filter(k => (h0[k] || 0) < (PART[k] ? 1 : 2)), hi = (co?.high || []).map(x => x.k);
  for (const e of all()) {
    if (e.s || here.includes(e.id)) continue;
    const l = L[e.id], free = Object.keys(e.v).filter(q => !tk.includes(ONCB.test(q) ? 'cb' : q)); if (!free.length) continue;
    const used = free.filter(q => ses(e.id, q).length).sort((a, b) => ses(e.id, b).at(-1).t - ses(e.id, a).at(-1).t), q = l && free.includes(l.q) ? l.q : used[0] || free[0];
    const sp = split(e.id, q), fit = today.length ? sum(todayB.map(k => sp[k] || 0)) / 100 : 1, f = (fr[e.id] || 0) / (fT + .3), t = (tr[e.id] || 0) / (tT + .3), main = top(e.id, q);
    const fu = full(e.id, q), lw = lo.map(k => [k, (fu[k] || 0) * (PART[k] ? 1.5 : 1)]).sort((a, b) => b[1] - a[1])[0], low = (lw?.[1] || 0) / 100, mis = sum(todayB.filter(k => !h0[k]).map(k => sp[k] || 0)) / 100;
    c.push({ e, q, l, main, fit, f, t, mis, low, lw: lw?.[0], on: fit >= .5 || !today.length, s: 4 * t + 3 * f + 1.5 * fit + 1.2 * mis + 1.3 * low - .5 * sum(hi.map(k => fu[k] || 0)) / 100 + (l ? .6 * Math.exp(-(now - l.t) / DAY / 21) : 0) + (cold ? 1 : .25) * (1 - Math.min(e.rank, 70) / 70) });
  }
  const pool = c.filter(o => o.on || (o.f > .35)).sort((a, b) => b.s - a.s), pick = [], cut = {};
  while (pick.length < 4 && pool.length) { pool.sort((a, b) => (b.s - (cut[b.main] || 0)) - (a.s - (cut[a.main] || 0))); const o = pool.shift(); cut[o.main] = (cut[o.main] || 0) + (cold ? .9 : .3); o.why = o.low >= .4 ? NAME[o.lw] + ' low lately' : last && o.t >= .4 ? 'Often after ' + X(last).n.toLowerCase() : o.f >= .45 ? 'Regular on this day' : last && o.mis >= .4 ? 'No ' + MUS[o.main].toLowerCase() + ' yet today' : ''; pick.push(o); }
  // One place for variety: done before, not for three weeks, muscle behind lately, not skipped again and again.
  const sk = S.p.skip || {}, need = o => 1 / (1 + (h14[o.main] || 0)) + o.fit - (sk[o.e.id] || 0) * .25;
  let va = pool.filter(o => o.on && o.l && now - o.l.t >= 21 * DAY).sort((a, b) => need(b) - need(a))[0];
  if (va) va.why = 'For variety, last done ' + ago(va.l.t); else { va = pool.filter(o => o.on && !o.l).sort((a, b) => (need(b) - b.e.rank / 60) - (need(a) - a.e.rank / 60))[0]; if (va) va.why = 'For variety, new to you'; }
  if (va) va.va = 1;
  return { pick: va ? [...pick, va] : pick, more: pool.filter(o => o !== va && o.on), all: c };
}

/* ---------- body map ----------
   map.webp is the 3D body from the front and the back in grey; map-id.webp holds the muscle in red (number x 12), how strongly colour shows in green. The -f files are the female body. Both are drawn by tools/map/make.py from the bodies of the 3D exercises. */
const MID = ['-', 'ch', 'fd', 'sd', 'rd', 'bi', 'tr', 'fo', 'la', 'ub', 'lb', 'ab', 'gl', 'qu', 'ha', 'ca', 'ad', 'br', 'tp'], MW = 1040, MH = 973, painted = new Map();
const maps = {}, mapAsk = {};
function loadMap(who) {
  if (mapAsk[who]) return; mapAsk[who] = 1; const sf = who === 'f' ? '-f' : '';
  (async () => { try {
    const get = async n => { const i = await createImageBitmap(await (await fetch(n)).blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); return sc => { const c = document.createElement('canvas'); c.width = Math.round(MW * sc); c.height = Math.round(MH * sc); const x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingEnabled = !n.includes('-id'); x.imageSmoothingQuality = 'high'; x.drawImage(i, 0, 0, c.width, c.height); return x.getImageData(0, 0, c.width, c.height); }; };
    const [a, b] = await Promise.all([get(`map${sf}.webp`), get(`map-id${sf}.webp`)]); maps[who] = { 1: { g: a(1), m: b(1) }, .5: { g: a(.5), m: b(.5) } }; charts();
  } catch (e) { console.warn('Body map unavailable', e); setTimeout(() => { delete mapAsk[who]; charts(); }, 15000); } })();
}
const fig = vals => `<canvas class="fig" data-b="${bodyOf()}" data-v="${esc(JSON.stringify(vals))}" role="img" aria-label="Body from the front and back. ${Object.entries(vals).filter(x => x[1]).sort((a, b) => b[1] - a[1]).slice(0, 5).map(x => MUS[x[0]]).join(', ') || 'No muscles'} coloured red"></canvas>`;
function drawFig(c) {
  const b = c.dataset.b, bm = maps[b]; if (!bm) return loadMap(b); if (!c.clientWidth) return; const sc = c.clientWidth * (devicePixelRatio || 1) > 620 ? 1 : .5, key = b + sc + c.dataset.v; if (c.dataset.k === key) return; c.dataset.k = key;
  let o = painted.get(key);
  if (!o) {
    const v = JSON.parse(c.dataset.v), { g, m } = bm[sc], w = MID.map(k => v[k] ? .16 + .84 * Math.min(1, v[k]) : 0); o = new ImageData(new Uint8ClampedArray(g.data), g.width, g.height); const d = o.data, q = m.data;
    for (let i = 0; i < d.length; i += 4) { const a = w[Math.round(q[i] / 12)]; if (!a || !d[i + 3]) continue; const k = a * Math.min(1, q[i + 1] / 205), l = d[i], h = (v, t) => v + (t - v) * k; d[i] = h(d[i], l * .98 + 14); d[i + 1] = h(d[i + 1], l * .15); d[i + 2] = h(d[i + 2], l * .19); }
    painted.set(key, o); if (painted.size > 60) painted.delete(painted.keys().next().value);
  }
  c.width = o.width; c.height = o.height; c.getContext('2d').putImageData(o, 0, 0);
}
const rel = h => { const mx = Math.max(...Object.values(h), 0) || 1; return Object.fromEntries(Object.entries(h).map(([k, v]) => [k, v ? .12 + .88 * v / mx : 0])); };

/* ---------- main screens ---------- */
const ICON = { social: '<path stroke-linejoin="round" d="M9 20.500S2 16.300 2 11.400A3.900 3.900 0 0 1 9 9a3.900 3.900 0 0 1 7 2.400c0 4.900-7 9.100-7 9.100z"/><path stroke-linejoin="round" d="M12.600 5.600A2.900 2.900 0 0 1 17.300 4.600a2.900 2.900 0 0 1 4.700 2.200c0 2.500-1.700 4.500-3.300 5.900"/>', train: '<path d="M3 9v6M6.500 6v12M17.500 6v12M21 9v6M6.500 12h11"/>', lib: '<path d="M4 6h16M4 12h16M4 18h10"/>', stats: '<path d="M5 20V11M12 20V4M19 20v-6"/>', hist: '<circle cx="12" cy="12" r="8.500"/><path d="M12 7.500V12l3 2"/>' };
// The same icons filled, for the chosen tab
const ICON_ON = { social: '<path fill="currentColor" stroke-linejoin="round" d="M9 20.500S2 16.300 2 11.400A3.900 3.900 0 0 1 9 9a3.900 3.900 0 0 1 7 2.400c0 4.900-7 9.100-7 9.100z"/><path fill="currentColor" stroke-width="1.6" stroke-linejoin="round" d="M13.200 5.800A2.700 2.700 0 0 1 17.500 4.900a2.700 2.700 0 0 1 4.300 2c0 1.900-1.300 3.700-2.700 5C18.700 8.600 16.200 6.200 13.200 5.800z"/>', train: '<path stroke-width="3.400" d="M6.500 6.200v11.600M17.500 6.200v11.600"/><path stroke-width="2.600" d="M2.600 9.700v4.600M21.400 9.700v4.600M6.500 12h11"/>', stats: '<path stroke-width="4" d="M5 19V12M12 19V5M19 19v-4"/>', hist: '<path fill="currentColor" fill-rule="evenodd" stroke="none" d="M12 2.500a9.500 9.500 0 1 0 0 19 9.500 9.500 0 0 0 0-19zM11 7.500a1 1 0 0 1 2 0v3.970l2.560 1.700a1 1 0 0 1-1.120 1.660l-3-2A1 1 0 0 1 11 12z"/>' };
// The bottom bar, with a glass lens that can be dragged from tab to tab: see glass.js
const TABS = ['train', 'stats', 'hist', 'social'], glass = $('#glass');
const bar = glassBar(glass, { tabs: TABS, icons: Object.fromEntries(TABS.map(k => [k, [ICON[k], ICON_ON[k]]])), pick: k => A.tab({ k }) });
function render() {
  $('#tabs').innerHTML = [['train', 'Train'], ['stats', 'Statistics'], ['hist', 'History'], ['social', 'Social']].map(([k, n]) => `<button data-a="tab" data-k="${k}" ${ui.tab === k ? 'aria-current="page"' : ''}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">${(ui.tab === k ? ICON_ON : ICON)[k]}</svg>${k === 'social' && ui.tab !== k && news() ? '<i class="dot"></i><span class="sr">New. </span>' : ''}${n}</button>`).join('');
  bar.set(TABS.indexOf(ui.tab));
  const w = active(); $('#main').className = ui.tab === 'train' && w ? 'work' : ui.tab; $('#main').innerHTML = ui.tab === 'train' ? (w ? workout(w) : start()) : ui.tab === 'stats' ? stats() : ui.tab === 'social' ? socialTab() : hist(); charts(); photos(); status();
}
// Ready-made workouts live in a person's private preferences (p.plans): [{id, n: name, day: [muscles], x: [{c: [choices], tip}]}].
// Each choice is exercise|equipment, or only the exercise, then all its equipment is offered.
const known = c => all().some(e => e.id === c.split('|')[0]);
const plans = () => (Array.isArray(S.p.plans) ? S.p.plans : []).filter(p => p?.id && Array.isArray(p.x)).map(p => ({ ...p, n: str(p.n, 40) || 'Workout', x: p.x.map(o => ({ ...o, c: (Array.isArray(o?.c) ? o.c : []).map(c => { const [e, q] = String(c).split('|'); return e === 'seatedrow' && q === 'ma' ? 'seatedma|ma' : e === 'seatedrow' && q === 'cb' ? 'seatedrow|vg' : q === 'cb' && ROBA[e] ? e + '|' + ROBA[e] : c; }).filter(c => typeof c === 'string' && known(c)) })) }));
// Sets in a saved workout: o.sets if it was chosen, else as many as last time. Warm-ups come on top.
const planN = o => { const n = Math.min(20, Math.round(nn(o.sets) || 0)); if (n) return n; const u = usual(o); return ses(u.e, u.q).at(-1)?.s.length || (isS(u.e) ? 1 : 3); };
const fitN = (l, n) => { if (!n) return l; l = [...l]; const c = () => l.filter(s => !s.w).length; while (c() > n) l.splice(l.findLastIndex(s => !s.w), 1); while (c() < n) { const { y, w, ...z } = l.findLast(s => !s.w) || l.at(-1) || {}; l.push(structuredClone(z)); } return l; };
// Warm-ups work the same way: o.wu if it was chosen, else as last time. A new one is suggested at 50, 70 and 80 % of the first real set, in grey.
const planW = o => { if (o.wu != null) return Math.min(5, Math.round(nn(o.wu) || 0)); const u = usual(o); return ses(u.e, u.q).at(-1)?.all.filter(s => s.w).length || 0; };
const fitW = (l, m) => { const w = l.filter(s => s.w).slice(0, m), r = l.filter(s => !s.w), z = r[0] || {}; while (w.length < m) { const k = z.k ? Math.round(z.k * [.5, .7, .8][Math.min(2, w.length)] / 2.5) * 2.5 : null; w.push({ ...(k && { k }), ...(z.r != null && { r: z.r }), ...(z.rr != null && { rr: z.rr }), w: 1, g: ['k', 'r', 'rr'] }); } return [...w, ...r]; };
const fitS = (l, o) => { if (o?.sets) l = fitN(l, planN(o)); return o?.wu != null ? fitW(l, planW(o)) : l; };
// Supersets: exercises with the same ss belong together, as long as there are at least two of them. Gives the number of the superset, or -1.
const supers = l => { const n = new Map(); for (const x of l) if (x?.ss) n.set(x.ss, (n.get(x.ss) || 0) + 1); const ids = [...n.keys()].filter(k => n.get(k) > 1); return x => x?.ss ? ids.indexOf(x.ss) : -1; };
const ssTag = i => i < 0 ? '' : `<span class="ss c${i % 4}">Superset</span>`, ORD = '<path d="M8 4v15M4.500 15.500 8 19l3.500-3.500M16 20V5M12.500 8.500 16 5l3.500 3.500"/>', SWP = '<path d="M20 11a8 8 0 0 0-14.300-4L4 9M4 4v5h5M4 13a8 8 0 0 0 14.300 4L20 15M20 20v-5h-5"/>', LINK = '<path d="M10 14a4 4 0 0 0 5.700 0l3-3a4 4 0 0 0-5.700-5.700l-1 1M14 10a4 4 0 0 0-5.700 0l-3 3a4 4 0 0 0 5.700 5.700l1-1"/>';
// Kinds of sets: w is a warm-up and never counts, y: f to failure, d drop set. Both count like any other set.
const KIND = { w: ['Warm-up set', 'Doesn’t count in sets, volume or records'], '': ['Normal set', ''], f: ['Failure set', 'You couldn’t do one more rep'], d: ['Drop set', 'Less weight, straight after the set before'] };
// A warm-up has no number: the first real set is 1. sameSet finds the same set last time, warm-ups against warm-ups.
const setNo = (l, j) => l.slice(0, j + 1).filter(s => !s.w).length, sameSet = (l, j, last) => last?.filter(s => !s.w === !l[j].w)[l.slice(0, j).filter(s => !s.w === !l[j].w).length];
const kindOf = s => s.w ? 'w' : s.y === 'f' || s.y === 'd' ? s.y : '', kindTag = s => kindOf(s) ? `<i class="k${kindOf(s)}" aria-label="${KIND[kindOf(s)][0]}">${kindOf(s).toUpperCase()}</i>` : '';
// The note pinned to an exercise in a saved workout. Ready-made ones have it as tip.
const pinOf = o => str(o?.n ?? o?.tip, 300).trim(), pinned = (w, x) => pinOf(slot(x) || planOf(w.plan)?.x.find(o => o.c.some(c => c.split('|')[0] === x.e)));
const pinLine = t => t ? `<p class="pinl">${svg(PIN)}<span>${esc(t)}</span></p>` : '';
// The last time a saved workout was done: started from it, or logged under the same name.
// The workouts that were this saved one: started from it, or without a saved one but with the same name
const planDone = p => done().filter(w => w.plan === p.id || !w.plan && (w.name || '').trim().toLowerCase() === p.n.trim().toLowerCase()), planLast = p => planDone(p).at(-1);
const planOf = id => plans().find(p => p.id === id), slot = x => { const [p, i] = (x.alt || '').split(':'), o = p ? planOf(p)?.x[i] : null; return o?.c.some(c => c.split('|')[0] === x.e) ? o : null; };
const namesOf = o => [...new Set(o.c.map(c => X(c.split('|')[0]).n))];
// The choice used last time, else the first one.
const usual = o => { const l = o.c.map(c => { const [e, q] = c.split('|'), qs = q ? [q] : Object.keys(X(e).v), a = qs.map(q => ({ e, q, t: ses(e, q).at(-1)?.t || 0 })).sort((a, b) => b.t - a.t)[0]; return a; }); return l.reduce((a, b) => b.t > a.t ? b : a); };
const COG = '<button class="cog" data-a="settings" aria-label="Settings"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="3"/><circle cx="8" cy="17" r="3"/></svg></button>';
$('#main').addEventListener('scroll', e => $('#cap').classList.toggle('on', e.target.scrollTop > 6), { passive: true });
function start() {
  const ps = plans(), pl_ = ps.find(p => p.id === ui.plan), lx = pl_?.x.filter(o => o.c.length), us = lx?.map(usual), col = {}; us?.forEach(o => Object.entries(split(o.e, o.q)).forEach(([k, v]) => col[k] = (col[k] || 0) + v));
  return `<div class="band onblue start"><div class="in stack"><div class="row hero"><h1>What are you training today?</h1><button id="explore" data-a="explore">Explore</button>${COG}</div><p id="sync" role="status"></p>${fig(pl_ ? rel(col) : {})}
  ${ps.length ? `<div class="plans"><div class="days two">${ps.map(p => { const l = planLast(p); return `<button class="chip" data-a="plan" data-p="${esc(p.id)}" aria-pressed="${p === pl_}">${esc(p.n)}<small>${l ? ago(l.t) : 'not yet'}</small></button>`; }).join('')}</div><button class="plus" data-a="pnew" aria-label="New workout">${svg('<path d="M12 5v14M5 12h14"/>')}</button></div>${pl_ ? `<div class="row"><p class="sm grow">${lx.map(o => esc(namesOf(o).slice(0, o.both ? 2 : 1).join(' or '))).join(', ')}</p><button class="lnk" data-a="pedit" data-p="${esc(pl_.id)}">Edit</button></div>` : ''}` : ''}
  <button class="btn go big" data-a="start">${pl_ ? 'Start ' + esc(pl_.n.toLowerCase()) : 'Start empty workout'}</button></div></div>
  <div class="in stack">${coachCard()}${done().length ? `<div><h2>${done().length > 1 ? 'Last workouts' : 'Last workout'}</h2>${done().slice(-3).reverse().map(w => histRow(w)).join('')}</div>` : `<h2>Coming from Hevy?</h2><p>Import your Hevy file and the suggestions and statistics work from today. In Hevy, look for data export in the settings.</p><div><button class="btn" data-a="settings">Import workouts</button></div>`}${ps.length ? '' : `<div class="stack"><h2>Saved workouts</h2><p class="dim">Put together a workout you do often and start it with one tap.</p><div><button class="btn" data-a="pnew">New workout</button></div></div>`}</div>`;
}
// Pick what to do an exercise together with: in the running workout, or in a saved one that is being edited (k is p)
const ssList = k => k === 'p' ? ui.pd.x : cur().x;
const supSheet = (k, i) => () => { const l = ssList(k), sn = supers(l), nm = x => k === 'p' ? namesOf(x).join(' or ') : vname(x.e, x.q); return { t: 'Superset', b: `<p class="dim">Do ${esc(k === 'p' ? namesOf(l[i]).join(' or ') : X(l[i].e).n)} together with:</p><div>${l.map((x, j) => j === i ? '' : `<button class="pick flat od" data-a="ssjoin" data-k="${k || ''}" data-i="${i}" data-j="${j}">${k === 'p' ? pic(...x.c[0].split('|')) : thumb(x.e, x.q)}<i><b>${k === 'p' ? esc(nm(x)) : nm(x)}</b>${ssTag(sn(x))}</i></button>`).join('')}</div>` }; };
// Drag to reorder, in the running workout or in a saved one that is being edited
const ordSheet = k => () => { const l = ssList(k); return { t: 'Reorder', b: `<div id="ord" data-k="${k || ''}">${l.map((x, i) => { const n = k === 'p' ? esc(namesOf(x).join(' or ')) : vname(x.e, x.q); return `<div class="or"><button class="mi" data-a="ordrm" data-k="${k || ''}" data-i="${i}" aria-label="Remove ${n}"><i></i></button>${k === 'p' ? pic(...x.c[0].split('|')) : thumb(x.e, x.q)}<b>${n}</b><button class="hdl" data-i="${i}" aria-label="Move ${n}. Drag, or use the arrow keys">${svg('<path d="M4 7h16M4 12h16M4 17h16"/>')}</button></div>`; }).join('') || '<p class="dim">No exercises left.</p>'}</div><button class="btn go big" data-a="back">Done</button>` }; };
const ordMove = (from, to) => { const k = $('#ord').dataset.k, l = ssList(k), [x] = l.splice(from, 1); l.splice(to, 0, x); if (k !== 'p') touch(cur().id); paint(1); };
const eqRow = (w, i) => { const x = w.x[i], e = X(x.e), o = slot(x), many = o?.c.length > 1, k = many && (o.c.find(c => c === x.e + '|' + x.q) || o.c.find(c => c === x.e)); 
  if (!many) return eqs(w, i); const kinds = new Set(o.c.map(c => c.split('|')[0])).size;
  return `<div class="wrap">${o.c.map(c => { const [a, q] = c.split('|'); return `<button class="chip eq" data-a="alt" data-i="${i}" data-c="${c}" aria-pressed="${c === k}">${q ? EQ[q] : esc(kinds > 1 && a === 'preacher' ? 'Preacher' : X(a).n)}</button>`; }).join('')}</div>${k && !k.includes('|') ? eqs(w, i) : ''}`; };
const eqn = (e, q) => !e.o && ONCB.test(q) ? 'Cable, ' + low(q) : EQ[q];
const eqs = (w, i) => { const x = w.x[i], e = X(x.e); return `<div class="wrap">${Object.keys(e.v).map(q => `<button class="chip eq" data-a="eq" data-i="${i}" data-q="${q}" aria-pressed="${q === x.q}">${eqn(e, q)}</button>`).join('')}${e.o ? '' : `<button class="chip eq" data-a="eqadd" data-i="${i}" aria-label="Add equipment">+</button>`}</div>`; };
function workout(w) {
  const ed = !!w.end;
  return `<div class="in" data-w="${w.id}">${ed ? `<div class="stack" style="margin-bottom:14px">${about(w)}${photoBox(w)}</div>` : `<div class="wt"><div class="grow"><h1>${esc(w.name || dayName(w.day?.length ? w.day : []))}</h1><p class="dim num" id="el">${clock((Date.now() - w.t) / 1000)}</p></div>${COG}<button class="btn go" data-a="finish">Finish</button></div><p id="sync" role="status" style="margin-bottom:14px"></p>`}
  ${ed ? `<label class="f" style="margin-bottom:20px">Date and time<input type="datetime-local" id="when" data-i="when" value="${new Date(w.t - new Date(w.t).getTimezoneOffset() * 6e4).toISOString().slice(0, 16)}"></label>` : ''}
  ${w.x.map((x, i) => { const e = X(x.e), sn = supers(w.x)(x), p = ses(x.e, x.q).filter(s => s.w !== w.id && s.t < w.t).at(-1); const pn = p && S.w[p.w]?.x.find(z => z.e === x.e && z.q === x.q)?.o; return `<section class="ex"><div class="row"><button class="ttl vh grow" data-a="ex" data-e="${esc(x.e)}" data-q="${x.q}">${thumb(x.e, x.q)}<h2>${esc(e.n)}</h2></button><button class="dots" data-a="exmenu" data-i="${i}" aria-label="More for ${esc(e.n)}" aria-haspopup="dialog">${svg(DOTS)}</button></div>
  ${sn < 0 ? '' : `<div>${ssTag(sn)}</div>`}<div class="row"><button class="btn sbtn" data-a="nota" data-i="${i}">${svg(NOTE + '<path d="M17 15v6M14 18h6"/>')}Note</button><button class="btn sbtn" data-a="swap" data-i="${i}">${svg('<path d="M7 4 3.500 7.500 7 11M3.500 7.500H17M17 13l3.500 3.500L17 20M20.500 16.500H7"/>')}Swap</button></div>
  ${ed ? '' : pinLine(pinned(w, x))}${e.s ? '' : eqRow(w, i)}${e.note ? `<p class="sm">${esc(e.note)}</p>` : ''}<p class="sm dim">${p ? 'Last time ' + ago(p.t) : e.s ? 'First time' : 'First time with this equipment'}${uni(x.e, x.q) ? `. ${e.t ? 'Seconds' : 'Reps'} per side` : ''}${e.v[x.q].h === 2 ? '. Weight per ' + (x.q === 'cb' || ONCB.test(x.q) ? 'cable' : low(x.q)) : ''}</p>${pn ? `<p class="sm">Last time you wrote: “${esc(pn)}”</p>` : ''}${x.o || ui.nt === w.id + x.e ? `<label class="nt">${svg(NOTE_)}<span data-v="${esc(x.o || '')}"><textarea rows="1" id="xo${i}" data-i="xo" data-x="${i}" placeholder="Add a note for today" aria-label="Note for ${esc(e.n)}">${esc(x.o || '')}</textarea></span></label>` : ''}
  <div><div class="set hd${e.s ? ' st' : ''}"><span>Set</span><span>Last</span>${e.s ? '' : `<span style="text-align:center">${x.q === 'bw' ? '+ kg' : 'kg'}</span>`}<span style="text-align:center">${e.t ? 'sec' : x.lr ? 'left / right' : 'reps'}</span><span></span></div>
  ${x.s.map((s, j) => { const l = sameSet(x.s, j, p?.all), no = setNo(x.s, j), inp = (f, v, lab) => `<input ${!s.d && s.g?.includes(f) ? 'class="ghost"' : ''} inputmode="${f === 'k' ? 'decimal' : 'numeric'}" id="i${i}-${j}-${f}" data-i="${f}" data-x="${i}" data-j="${j}" value="${v ?? ''}" placeholder="${s.d ? '' : above(x, j, f) ?? ''}" aria-label="${lab}, ${s.w ? 'warm-up' : 'set ' + no}" autocomplete="off">`; const pr = setPR(w, x, j).length; return `<div class="set${s.d ? ' on' : ''}${e.s ? ' st' : ''}"><button class="n" data-a="warm" data-x="${i}" data-j="${j}" aria-label="${s.w ? '' : `Set ${no}, `}${KIND[kindOf(s)][0].toLowerCase()}. ${pr ? 'Record. ' : ''}Tap to change" aria-haspopup="dialog">${s.w ? '' : pr ? CUP : no}${kindTag(s)}</button><span class="sm dim num">${l ? (l.k ? nf(l.k, 2) + '×' : '') + (l.r ?? 0) + (l.rr != null ? '/' + l.rr : '') : '–'}</span>${e.s ? '' : inp('k', s.k, 'Weight')}${x.lr ? `<span class="lr">${inp('r', s.r, 'Left reps')}${inp('rr', s.rr, 'Right reps')}</span>` : inp('r', s.r, e.t ? 'Seconds' : 'Reps')}<button class="tick" data-a="tick" data-x="${i}" data-j="${j}" aria-pressed="${!!s.d}" aria-label="${s.w ? 'Warm-up' : 'Set ' + no} done"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="${s.d ? 'currentColor' : 'var(--dim)'}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.500l5 5L19 7"/></svg></button></div>`; }).join('')}</div>
  <div class="row"><button class="btn grow" data-a="addset" data-i="${i}">Add set</button><button class="btn" data-a="delset" data-i="${i}" ${x.s.length > 1 ? '' : 'disabled'}>Remove set</button></div></section>`; }).join('')}
  <div class="stack" style="margin-top:14px">${w.x.length ? '' : '<p>Your best matches for today come up first, based on what you usually do.</p>'}<button class="btn go big" data-a="add">Add exercise</button>${ed ? '<button class="btn big" data-a="back">Done editing</button>' : '<button class="btn bad" data-a="discard">Discard workout</button>'}</div></div>`;
}
// An empty field stands for the same as the set above. It shows in grey, and a tap on the check mark logs it.
const blank = v => v == null || v === '', above = (x, j, f) => { for (j--; j >= 0; j--) if (!blank(x.s[j][f])) return x.s[j][f]; return null; };
const hints = (x, i) => x.s.forEach((s, j) => { for (const f of ['k', 'r', 'rr']) { const el = $(`#i${i}-${j}-${f}`); if (el) el.placeholder = s.d ? '' : above(x, j, f) ?? ''; } });
// The sets of one day, numbered 1, 2, 3
const why = o => { const l = ses(o.e.id, o.q).at(-1); return `<span>${o.e.s ? mainOf(o.e) : EQ[o.q]}${l ? ', ' + setTxt(o.e.id, o.q, best(l)) + ', ' + ago(l.t) : ''}</span>${o.why ? `<span class="why">${esc(o.why)}</span>` : ''}`; };
// All exercises, opened from the Explore button on the Train page.
/* ---------- compare ----------
   Two exercises side by side: which muscles each one hits more, from the same percentages as on the exercise page. */
const CMPI = '<path d="M7 4 3.500 7.500 7 11M3.500 7.500H14M17 13l3.500 3.500L17 20M20.500 16.500H10"/>';
const PAIRS = [['deadlift|bb', 'rdl|bb'], ['pulldown|cb', 'bentrow|bb'], ['bench|bb', 'incline|db'], ['hammer|db', 'curl|db']], keyOf = k => { const [e, q] = k.split('|'); return { e, q }; };
const alike = (a, b) => { const L = o => Math.hypot(...Object.values(o)), x = split(a.e, a.q), y = split(b.e, b.q); return sum(Object.keys(x).map(k => x[k] * (y[k] || 0))) / L(x) / L(y); };
const cmpText = (a, b) => {
  const [na, nb] = a.e === b.e ? [a, b].map(o => EQ[o.q]) : [a, b].map(o => X(o.e).n), x = full(a.e, a.q), y = full(b.e, b.q), v = (o, k) => o[k] || 0;
  const d = Object.keys({ ...split(a.e, a.q), ...split(b.e, b.q) }).map(k => ({ k, d: Math.round(v(x, k)) - Math.round(v(y, k)) })), say = (n, s) => { const l = d.filter(o => o.d * s >= 5).sort((p, r) => Math.abs(r.d) - Math.abs(p.d)).slice(0, 3); return l.length ? `<p><b>${esc(n)}</b> hits ${listOf(l.map(o => `${mus(o)} (+${Math.abs(o.d)}%)`))} more.</p>` : ''; };
  // Same muscle group, another part of it
  const part = (n, p, o) => [...INNER.slice(1), ['tr', '', ['tl', 'tt', 'tm']]].map(([g, , ks]) => { if (v(p, g) < 25 || v(o, g) < 25) return ''; const m = ks.map(k => ({ k, d: 100 * v(p, k) / v(p, g) - 100 * v(o, k) / v(o, g) })).sort((q, w) => w.d - q.d)[0]; return m.d >= 10 ? `<p>${esc(n)} puts more of its ${MUS[g].toLowerCase()} work on the ${mus(m).replace(/^(bi|tri)ceps /, '')}.</p>` : ''; }).join('');
  const same = d.filter(o => Math.abs(o.d) < 5 && v(x, o.k) >= 15 && v(y, o.k) >= 15), t = say(na, 1) + say(nb, -1);
  // The shares are nearly alike here, but the result isn't: Maeo and others, 2023
  const oh = [a, b].map(o => o.e).sort().join() === 'ohtri,pushdown' ? '<p>In a 12-week study, overhead extensions still built more triceps than pushdowns, in all three heads and most in the long head.</p>' : '';
  return (t || '<p><b>They hit the same muscles by about the same amount.</b></p>') + oh + part(na, x, y) + part(nb, y, x) + (t && same.length ? `<p>Both hit ${listOf(same.map(mus))} about the same.</p>` : '');
};
const cmpSheet = () => {
  const c = ui.cmp, slot = i => { const o = c[i], e = o && X(o.e), qs = o ? Object.keys(e.v) : []; return `<div class="cs1"><button data-a="cmpick" data-i="${i}" aria-label="${o ? 'Change ' + esc(e.n) : 'Choose exercise ' + (i + 1)}">${o ? thumb(o.e, o.q) : `<span class="th no">${svg('<path d="M12 5v14M5 12h14"/>')}</span>`}<b>${o ? esc(e.n) : 'Choose exercise'}</b></button>${qs.length > 1 ? `<select data-i="cmpq" data-n="${i}" aria-label="Equipment for ${esc(e.n)}">${qs.map(q => `<option value="${q}" ${q === o.q ? 'selected' : ''}>${EQ[q]}</option>`).join('')}</select>` : o ? `<span class="sm dim">${EQ[o.q]}</span>` : ''}</div>`; };
  let b = `<div class="cs2">${slot(0)}${slot(1)}</div>`;
  if (c[0] && c[1]) {
    const x = full(c[0].e, c[0].q), y = full(c[1].e, c[1].q), P = o => Object.fromEntries(Object.keys(HEADS).filter(g => split(o.e, o.q)[g]).flatMap(g => partsOf(o.e, o.q, g).map(([k, v]) => [k, v]))), px = P(c[0]), py = P(c[1]);
    const ks = Object.keys(MUS).filter(k => x[k] || y[k]).sort((p, r) => Math.max(x[r] || 0, y[r] || 0) - Math.max(x[p] || 0, y[p] || 0)), mx = Math.max(...ks.map(k => Math.max(x[k] || 0, y[k] || 0))), rel2 = o => Object.fromEntries(ks.map(k => [k, o[k] ? .12 + .88 * o[k] / mx : 0]));
    const row = (k, a, z, sub) => { a = Math.round(a || 0); z = Math.round(z || 0); return `<div class="cr${sub ? ' sub' : ''}"><b class="num${a > z ? ' w' : ''}">${a}%</b><span class="l"><i class="${a > z ? 'w' : ''}" style="width:${100 * a / mx}%"></i></span><span class="n">${sub ? headName(k) : MUS[k]}</span><span><i class="${z > a ? 'w' : ''}" style="width:${100 * z / mx}%"></i></span><b class="num${z > a ? ' w' : ''}">${z}%</b></div>`; };
    b += `<div class="cs2">${fig(rel2(x))}${fig(rel2(y))}</div><div class="stack ct">${cmpText(...c)}</div><div>${ks.map(k => row(k, x[k], y[k]) + (HEADS[k] ? Object.keys(PART).filter(p => PART[p][0] === k && (px[p] || py[p])).map(p => row(p, px[p], py[p], 1)).join('') : '')).join('')}</div><p class="sm dim">How the work of one set is shared between the muscles, estimated. It doesn’t say which exercise is heavier.</p><div class="cs2">${c.map(o => `<button class="btn" data-a="ex" data-e="${esc(o.e)}" data-q="${o.q}">Open ${esc(X(o.e).n)}</button>`).join('')}</div>`;
  } else b += `<section class="sec"><h2>Try one of these</h2><div>${PAIRS.map((p, i) => { const [a, z] = p.map(keyOf); return `<button class="pick flat pr" data-a="cmpair" data-n="${i}">${thumb(a.e, a.q)}${thumb(z.e, z.q)}<i><b>${esc(X(a.e).n)} vs ${esc(X(z.e).n)}</b></i></button>`; }).join('')}</div></section>`;
  return { t: 'Compare', b };
};
const cmpList = i => { const o = ui.cmp[1 - i], t = (ui.cq || '').trim(), l = find(t, '').filter(e => !e.s && e.id !== ui.cmp[i]?.e).map(e => { const q = lastEx()[e.id]?.q in e.v ? lastEx()[e.id].q : Object.keys(e.v)[0]; return { e, q, s: o ? alike(o, { e: e.id, q }) + (e.id === o.e ? -1 : 0) : 0 }; }); if (o && !t) l.sort((a, b) => b.s - a.s); return l.map(x => `<button class="pick flat" data-a="cmset" data-i="${i}" data-e="${esc(x.e.id)}" data-q="${x.q}">${pic(x.e.id, x.q)}<i><b>${esc(x.e.n)}</b><span>${mainOf(x.e)}</span></i></button>`).join('') || '<p>No exercise matches.</p>'; };
const cmpPick = i => () => ({ t: i ? 'Second exercise' : 'First exercise', b: `<input type="search" id="cq" data-i="cq" data-n="${i}" placeholder="Search" aria-label="Search exercises" value="${esc(ui.cq || '')}">${ui.cmp[1 - i] && !ui.cq ? '<p class="sm dim">Most like the other one first.</p>' : ''}<div id="cl">${cmpList(i)}</div>` });
// The stretches, by part of the body. act gives the action of a row.
const strRow = (e, act) => `<button class="pick flat od" ${act ? act(e) : `data-a="ex" data-e="${esc(e.id)}"`}>${pic(e.id, 'bw')}<i><b>${esc(e.n)}</b><span>${mainOf(e)}</span><span>${e.d} ${e.t ? 'seconds' : 'reps'}${e.u ? ' per side' : ''}${lastEx()[e.id] ? ', last ' + ago(lastEx()[e.id].t) : ''}</span></i>${act ? '' : svg('<path d="M9 5l7 7-7 7"/>')}</button>`;
const STRM = Object.keys(SMUS).filter(m => STRETCH.some(g => g.l.some(e => e.mk[m] >= 40))); // muscles to filter by
// With a muscle chosen: the stretches that do most for it first.
const strList = () => { const q = ui.sq?.trim(), m = ui.sm, l = (q ? find(q, '').filter(e => e.s) : STRETCH.flatMap(g => g.l).map(e => X(e.id))).filter(e => !m || e.mk[m] >= 40); if (m) l.sort((a, b) => b.mk[m] - a.mk[m]); return q || m ? l.map(e => strRow(e, ui.sact)).join('') || '<p>No stretch matches.</p>' : STRETCH.map((g, i) => `<h2 class="lh${i ? ' all' : ''}">${g.n}</h2>${g.l.map(e => strRow(X(e.id), ui.sact)).join('')}`).join(''); };
const strBox = act => { ui.sact = act; return `<input type="search" id="sq" data-i="sq" placeholder="Search" aria-label="Search stretches" value="${esc(ui.sq || '')}"><select id="sm" data-i="sm" aria-label="Muscle"><option value="">All muscles</option>${STRM.map(k => `<option value="${k}" ${ui.sm === k ? 'selected' : ''}>${SMUS[k]}</option>`).join('')}</select><div id="sl">${strList()}</div>`; };
// Explore has three pages: the exercises, the stretches and the person's own workouts.
const exploreSheet = () => Object.assign(() => ({ t: 'Explore', b: `<div class="seg">${[['ex', 'Exercises'], ['st', 'Stretching'], ['wo', 'Workouts']].map(([k, n]) => `<button data-a="xpage" data-k="${k}" aria-pressed="${(ui.xp || 'ex') === k}">${n}</button>`).join('')}</div>${ui.xp === 'wo' ? woPage() : ui.xp === 'st' ? strBox() : `<input type="search" id="lq" data-i="lq" placeholder="Search" aria-label="Search exercises" value="${esc(ui.lq || '')}"><select id="lm" data-i="lm" aria-label="Muscle"><option value="">All muscles</option>${musOpts(ui.lm)}</select><button class="btn cmpb" data-a="cmp">${svg(CMPI)}Compare two exercises</button><div id="ll">${libList()}</div><button class="btn" data-a="newex">Create your own exercise</button>`}` }), { explore: 1 });
/* ---------- workouts: overview and compare ----------
   A saved workout (p:id) and a finished one (w:id) are read the same way. A saved one has no sets of its own,
   so it borrows equipment and sets from the last time each exercise was done, else 3 sets. */
const planX = p => p.x.filter(o => o.c.length).map(o => { const u = usual(o), l = ses(u.e, u.q).at(-1); return { e: u.e, q: u.q, s: fitN(l ? l.s.map(z => ({ ...z, d: 1, w: 0 })) : [{ d: 1 }], planN(o)), new: !l, wu: planW(o), pin: pinOf(o), ss: o.ss }; });
const woOf = r => { const id = r.slice(2); if (r[0] === 'p') { const p = planOf(id); return p && { r, p, n: p.n, lb: p.n, x: planX(p) }; } const w = S.w[id]; return w?.end ? { r, w, n: wname(w), lb: `${wname(w)} ${dt(w.t, { day: 'numeric', month: 'short' })}`, x: w.x.filter(x => work(x).length) } : null; };
const woSub = o => o.p ? (l => `Saved, ${l ? 'last ' + ago(l.t) : 'not done yet'}`)(planLast(o.p)) : `${dt(o.w.t)}, ${onlyS(o.w) ? nStr(o.w) : pl(wsets(o.w), 'set')}`;
const woRow = (o, act) => `<button class="pick flat od" ${act}>${o.x[0] ? pic(o.x[0].e, o.x[0].q) : ''}<i><b>${esc(o.n)}</b><span>${woSub(o)}</span><span>${esc(o.x.map(x => X(x.e).n).join(', '))}</span></i>${svg('<path d="M9 5l7 7-7 7"/>')}</button>`;
const woList = (all_, act) => { const ps = plans().map(p => woOf('p:' + p.id)), d = [...done()].reverse(), m = all_ ? d.length : 10;
  return `${ps.length ? `<h2 class="lh">Saved workouts</h2>${ps.map(o => woRow(o, act(o))).join('')}` : ''}${act(null)}${d.length ? `<h2 class="lh all">Finished workouts</h2>${d.slice(0, m).map(w => woOf('w:' + w.id)).map(o => woRow(o, act(o))).join('')}${d.length > m ? `<button class="btn big" style="margin-top:12px" data-a="wall">Show all ${d.length}</button>` : ''}` : ''}`; };
const woPage = () => `${plans().length + done().length > 1 ? `<button class="btn cmpb" data-a="wc">${svg(CMPI)}Compare two workouts</button>` : ''}<div>${woList(ui.wall, o => !o ? '<button class="btn" style="margin-top:12px" data-a="pnew">New workout</button>' : o.p ? `data-a="pview" data-p="${esc(o.p.id)}"` : `data-a="view" data-w="${esc(o.w.id)}"`)}</div>`;
const EST = '<p class="sm dim">The muscle percentages of a saved workout use your equipment from last time and the number of sets in the workout.</p>';
const planView = id => () => { const o = woOf('p:' + id); if (!o) return { t: 'Workout', b: '<p>This workout has been deleted.</p>' };
  return { t: esc(o.n), r: `<button class="dots" data-a="pvmore" data-p="${esc(id)}" aria-label="More" aria-haspopup="dialog">${svg(DOTS)}</button>`, b: `<p class="dim">${woSub(o)}</p><button class="btn go big" data-a="pstart" data-p="${esc(id)}">Start workout</button>${(m => m && `<h3>Muscles</h3>${m}`)(o.x.length ? muscles(o) : '')}<div>${o.x.map(x => `<button class="pick flat od" data-a="ex" data-e="${esc(x.e)}" data-q="${x.q}">${thumb(x.e, x.q)}<i><b>${vname(x.e, x.q)}</b><span>${x.wu ? pl(x.wu, 'warm-up') + ' and ' : ''}${pl(x.s.length, 'set')}, ${x.new ? 'not done yet' : `last time best ${setTxt(x.e, x.q, best(x))}`}</span>${ssTag(supers(o.x)(x))}${x.pin ? `<span class="pinl">${svg(PIN)}<span>${esc(x.pin)}</span></span>` : ''}</i>${svg('<path d="M9 5l7 7-7 7"/>')}</button>`).join('')}</div><h3>Times done</h3><div class="fx" id="often">${(l => [['30', 'Last 30 days'], ['3m', 'Last 3 months'], ['12m', 'Last year']].map(([k, n]) => `<div><span>${n}</span><b class="num">${l.filter(w => w.t >= spanFrom(k)).length}×</b></div>`).join(''))(planDone(o.p))}</div>` }; };
// Sets per muscle, counted as under Total sets in Statistics, with the parts of the chest and biceps.
const woSets = o => { const m = setHit([o]), p = {}; for (const x of o.x) { const n = setHit([{ x: [x] }]), f = full(x.e, x.q); for (const k in PART) { const g = PART[k][0]; if (n[g] && f[g]) p[k] = (p[k] || 0) + n[g] * (f[k] || 0) / f[g]; } } return { m, p }; };
const wcPairs = () => { const out = [], ps = plans(), d = [...done()].reverse(); if (ps.length > 1) out.push(['p:' + ps[0].id, 'p:' + ps[1].id]); const seen = {}; for (const w of d) { const n = wname(w); if (seen[n] === 1) continue; if (seen[n]) { out.push(['w:' + w.id, 'w:' + seen[n]]); seen[n] = 1; } else seen[n] = w.id; if (out.length > 3) break; } return out; };
const wcSheet = () => {
  const c = ui.wc.map(r => r && woOf(r)), slot = i => { const o = c[i]; return `<div class="cs1"><button data-a="wcpick" data-i="${i}" aria-label="${o ? 'Change ' + esc(o.lb) : 'Choose workout ' + (i + 1)}">${o ? `<span class="ths">${o.x.slice(0, 3).map(x => thumb(x.e, x.q)).join('')}</span>` : `<span class="th no">${svg('<path d="M12 5v14M5 12h14"/>')}</span>`}<b>${o ? esc(o.n) : 'Choose workout'}</b>${o ? `<span class="sm dim">${o.p ? 'Saved workout' : dt(o.w.t)}</span>` : ''}</button></div>`; };
  let b = `<div class="cs2">${slot(0)}${slot(1)}</div>`; const [x, y] = c;
  if (!x || !y) { const l = wcPairs(); return { t: 'Compare', b: b + (l.length && !x && !y ? `<section class="sec"><h2>Try one of these</h2><div>${l.map(([p, q]) => { const [m, n] = [p, q].map(woOf); return `<button class="pick flat od" data-a="wcpair" data-x="${esc(p)}" data-y="${esc(q)}">${thumb(m.x[0]?.e, m.x[0]?.q)}<i><b>${esc(m.lb)} vs ${esc(n.lb)}</b></i>${svg('<path d="M9 5l7 7-7 7"/>')}</button>`; }).join('')}</div></section>` : '') }; }
  const [nx, ny] = x.lb === y.lb ? [x.lb + ' (left)', y.lb + ' (right)'] : [x.lb, y.lb], X_ = woSets(x), Y_ = woSets(y), v = (o, k) => o[k] || 0, ks = Object.keys(MUS).filter(k => v(X_.m, k) || v(Y_.m, k)).sort((p, r) => Math.max(v(X_.m, r), v(Y_.m, r)) - Math.max(v(X_.m, p), v(Y_.m, p))), mx = Math.max(...ks.map(k => Math.max(v(X_.m, k), v(Y_.m, k)))) || 1, r1 = z => Math.round((z || 0) * 10) / 10;
  const row = (k, a, z, sub) => { a = r1(a); z = r1(z); return `<div class="cr${sub ? ' sub' : ''}"><b class="num${a > z ? ' w' : ''}">${nf(a)}</b><span class="l"><i class="${a > z ? 'w' : ''}" style="width:${100 * a / mx}%"></i></span><span class="n">${sub ? headName(k) : MUS[k]}</span><span><i class="${z > a ? 'w' : ''}" style="width:${100 * z / mx}%"></i></span><b class="num${z > a ? ' w' : ''}">${nf(z)}</b></div>`; };
  const d = ks.map(k => ({ k, d: r1(X_.m[k]) - r1(Y_.m[k]) })), say = (n, g) => { const l = d.filter(o => o.d * g >= 1).sort((p, q) => Math.abs(q.d) - Math.abs(p.d)).slice(0, 3); return l.length ? `<p><b>${esc(n)}</b> gives more work for ${listOf(l.map(o => `${mus(o)} (+${n1(Math.abs(o.d))} ${Math.abs(o.d) === 1 ? 'set' : 'sets'})`))}.</p>` : ''; }, same = d.filter(o => Math.abs(o.d) < 1 && Math.min(v(X_.m, o.k), v(Y_.m, o.k)) >= 2), txt = say(nx, 1) + say(ny, -1);
  const fact = (n, a, z) => `<div class="wf"><b class="num">${a}</b><span>${n}</span><b class="num">${z}</b></div>`, two = x.w && y.w, line = (n, a) => `<span>${esc(n)}: ${pl(work(a).length, 'set')}${a.new ? '' : ', best ' + setTxt(a.e, a.q, best({ s: work(a) }))}</span>`;
  const only = (n, a, z) => { const l = a.x.filter(o => !z.x.some(p => p.e === o.e)); return l.length ? `<section class="sec"><h2>Only in ${esc(n)}</h2><div>${l.map(o => `<button class="pick flat od" data-a="ex" data-e="${esc(o.e)}" data-q="${o.q}">${thumb(o.e, o.q)}<i><b>${vname(o.e, o.q)}</b><span>${pl(work(o).length, 'set')}</span></i></button>`).join('')}</div></section>` : ''; };
  const both = x.x.filter((o, i) => x.x.findIndex(p => p.e === o.e) === i).map(o => [o, y.x.find(p => p.e === o.e && p.q === o.q) || y.x.find(p => p.e === o.e)]).filter(o => o[1]);
  b += `<div class="cs2">${fig(rel(X_.m))}${fig(rel(Y_.m))}</div><div class="stack ct">${txt || '<p><b>They give about the same work for every muscle.</b></p>'}${txt && same.length ? `<p>About the same for ${listOf(same.map(mus))}.</p>` : ''}</div>
  <div>${fact('Exercises', x.x.length, y.x.length)}${fact('Sets', wsets(x), wsets(y))}${two ? fact('Volume', nf(wvol(x.w), 0) + ' kg', nf(wvol(y.w), 0) + ' kg') + fact('Time', dur(x.w), dur(y.w)) + (hrOf(x.w) && hrOf(y.w) ? fact('Avg bpm', hrOf(x.w).a, hrOf(y.w).a) + fact('Max bpm', hrOf(x.w).m, hrOf(y.w).m) : '') : ''}</div>
  <section class="sec"><h2>Sets per muscle</h2><div>${ks.map(k => row(k, X_.m[k], Y_.m[k]) + (HEADS[k] ? Object.keys(PART).filter(p => PART[p][0] === k && (r1(X_.p[p]) || r1(Y_.p[p]))).map(p => row(p, X_.p[p], Y_.p[p], 1)).join('') : '')).join('')}</div><p class="sm dim">A set counts 1 for the main muscle and 0.5 for each muscle that helps.</p>${x.p || y.p ? EST : ''}</section>
  ${both.length ? `<section class="sec"><h2>In both</h2><div>${both.map(([o, p]) => `<button class="pick flat od" data-a="ex" data-e="${esc(o.e)}" data-q="${o.q}">${thumb(o.e, o.q)}<i><b>${o.q === p.q ? vname(o.e, o.q) : esc(X(o.e).n)}</b>${x.p && y.p && o.q === p.q ? `<span>${pl(work(o).length, 'set')}</span>` : line(nx + (o.q === p.q ? '' : ', ' + low(o.q)), o) + line(ny + (o.q === p.q ? '' : ', ' + low(p.q)), p)}</i></button>`).join('')}</div></section>` : ''}${only(nx, x, y)}${only(ny, y, x)}`;
  return { t: 'Compare', b };
};
const wcPick = i => () => ({ t: i ? 'Second workout' : 'First workout', b: `<div>${woList(ui.wall, o => o ? `data-a="wcset" data-i="${i}" data-r="${esc(o.r)}"${o.r === ui.wc[1 - i] ? ' disabled' : ''}` : '')}</div>` });
// How much an exercise does for one muscle or part of it: the version that does most, and whether the version matters. Same whole percentages as on the exercise page.
const forMus = (id, m) => cached('m' + id + '|' + m, () => { const l = Object.keys(X(id).v).map(q => { const g = PART[m]?.[0]; return { q, p: g ? split(id, q)[g] ? partsOf(id, q, g).find(x => x[0] === m)[1] : 0 : Math.round(full(id, q)[m] || 0), x: full(id, q)[m] || 0 }; }), b = l.reduce((a, z) => z.x > a.x ? z : a); return { ...b, dif: l.some(z => z.p !== b.p) }; });
const find = (q, m) => { const t = norm(q || '').split(' ').filter(Boolean); const hitN = e => t.every(w => norm(e.n).includes(w)); // the name itself before other names for it
  return all().filter(e => (e.s ? !m && t.length : !m || forMus(e.id, m).x >= (PART[m] || m === 'br' ? 15 : 20)) && t.every(w => norm([e.n, ...e.al, ...(e.s ? [...e.mt, 'stretch stretching mobility'] : Object.entries(split(e.id, Object.keys(e.v)[0])).filter(([k, p]) => p >= (k === 'br' || k === 'bi' ? 20 : 30)).map(([k]) => MUS[k])), ...Object.keys(PART).filter(k => full(e.id, Object.keys(e.v)[0])[k] >= 15).map(k => NAME[k])].join(' ')).includes(w))).sort((a, b) => (m ? forMus(b.id, m).p - forMus(a.id, m).p || forMus(b.id, m).x - forMus(a.id, m).x : 0) || !!a.s - !!b.s || (t.length ? hitN(b) - hitN(a) : 0) || a.n.localeCompare(b.n)); };
// Without a search: what was trained last on top, newest workout first and in the order it was done, then every exercise.
const recent = () => { const seen = new Set(), l = []; for (const w of [...done()].reverse()) for (const x of w.x) { const k = x.e + '|' + x.q; if (seen.has(k) || !work(x).length || isS(x.e)) continue; seen.add(k); l.push({ e: X(x.e), q: x.q, t: w.t }); if (l.length === 15) return l; } return l; };
// With a muscle chosen: its percentage on the right, and the equipment when that makes a difference.
const libRow = (e, q, t, f) => `<button class="pick flat od" data-a="ex" data-e="${esc(e.id)}" ${q || f?.dif ? `data-q="${q || f.q}"` : ''}>${pic(e.id, q || f?.dif && f.q)}<i><b>${q ? vname(e.id, q) : esc(e.n)}</b><span>${f?.dif ? 'Most with ' + low(f.q) : mainOf(e)}${t ? ', last ' + ago(t) : ''}</span></i>${f ? `<b class="num mp">${f.p}%</b>` : ''}${svg('<path d="M9 5l7 7-7 7"/>')}</button>`;
const libList = () => { const all_ = find(ui.lq, ui.lm).map(e => libRow(e, '', lastEx()[e.id]?.t, ui.lm && !e.s && forMus(e.id, ui.lm))).join('') || '<p>No exercise matches.</p>', r = ui.lq?.trim() || ui.lm ? [] : recent(); return r.length ? `<h2 class="lh">Recent exercises</h2>${r.map(o => libRow(o.e, o.q, o.t)).join('')}<h2 class="lh all">All exercises</h2>${all_}` : all_; };
const histRow = (w, who) => `<button class="pick flat" data-a="view" data-w="${w.id}" ${who ? `data-p="${esc(who)}"` : ''}><i><b>${esc(w.name || autoName(w))}</b><span>${dt(w.t)}, ${onlyS(w) ? nStr(w) : `${pl(wsets(w), 'set')}, ${nf(wvol(w), 0)} kg`}</span><span>${esc([...new Set(w.x.map(x => X(x.e).n))].slice(0, 4).join(', '))}</span></i></button>`;
const EDIT = '<path d="M4 20h4L19 9a2.100 2.100 0 0 0-4-3.500L4 16.500zM13.500 7l3.500 3.500"/>', DOTS = '<path stroke-width="3" d="M5 12h.01M12 12h.01M19 12h.01"/>', NOTE = '<path d="M11 20.500H7.500a2 2 0 0 1-2-2v-13a2 2 0 0 1 2-2H14l4.500 4.500V12M14 3.500V8h4.500"/>', PIN = '<path d="M9 3.500h6M10 3.500v6L7 13v1.500h10V13l-3-3.500v-6M12 14.500v6"/>', NOTE_ = '<path d="M14 3.500H7.500a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h9a2 2 0 0 0 2-2V8zM14 3.500V8h4.500"/>';
const CALI = '<rect x="3.500" y="5" width="17" height="15.500" rx="3"/><path d="M3.500 10h17M8 3v4M16 3v4M8 14h.01M12 14h.01M16 14h.01M8 17h.01M12 17h.01"/>';
const wname = w => w.name || autoName(w);
// The calendar: every month from the first workout until now, newest at the bottom. Trained days are filled and open the workout.
// What a workout is called when no name is written: the saved workout it came from, else the muscles.
const defName = w => planOf(w.plan)?.n || autoName(w);
const tidy = w => { const n = (w.name || '').trim(); if (n) w.name = n; else if (w.plan && planOf(w.plan)) w.name = planOf(w.plan).n; else delete w.name; if (!w.plan && w.name === defName(w)) delete w.name; if (w.o != null) w.o = w.o.trim(); };
const calSheet = () => {
  const by = {}, key = t => { const d = new Date(t); return d.getFullYear() * 1e4 + d.getMonth() * 100 + d.getDate(); }, l = done(), now = new Date(), today = key(now); for (const w of l) (by[key(w.t)] ??= []).push(w);
  // Average over the last 28 days. Someone who began less than four weeks ago is counted from the first workout.
  const from = mid(Date.now()) - 27 * DAY, n28 = l.filter(w => !onlyS(w) && w.t >= from - 36e5).length, wks = l.length ? Math.min(4, Math.max(1, (Date.now() - mid(l[0].t)) / DAY / 7)) : 4;
  const first = new Date(l.length ? Math.min(l[0].t, now) : now); let out = '';
  for (let y = first.getFullYear(), m = first.getMonth(); y * 12 + m <= now.getFullYear() * 12 + now.getMonth(); m === 11 ? (y++, m = 0) : m++) {
    const days = new Date(y, m + 1, 0).getDate(), off = (new Date(y, m, 1).getDay() + 6) % 7; let n = 0, c = '';
    for (let d = 1; d <= days; d++) { const k = y * 1e4 + m * 100 + d, ws = by[k]; if (ws) n += ws.filter(w => !onlyS(w)).length; const cls = (k === today ? ' now' : '') + (k > today ? ' later' : ''), at = d === 1 && off ? ` style="grid-column:${off + 1}"` : ''; c += ws ? `<button class="on${cls}"${at} data-a="calday" data-w="${ws.map(w => w.id).join(' ')}" aria-label="${dt(ws[0].t, { day: 'numeric', month: 'long' })}, ${esc(ws.map(wname).join(' and '))}"><b>${d}</b><span>${esc(wname(ws[0]))}</span>${ws.length > 1 ? `<span>+${ws.length - 1} more</span>` : ''}</button>` : `<div class="${cls.trim()}"${at}><b>${d}</b></div>`; }
    out += `<section><div class="row"><h3 class="grow">${dt(new Date(y, m, 1), { month: 'long', year: 'numeric' })}</h3><span class="sm dim">${pl(n, 'workout')}</span></div><div class="cg num">${c}</div></section>`;
  }
  return { t: 'Calendar', b: `<div class="cf"><div class="cs"><b class="num">${(n28 / wks).toFixed(1)}</b><span>workouts per week, last 4 weeks</span></div><div class="cw" aria-hidden="true">${['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(d => `<span>${d}</span>`).join('')}</div></div>${out}` };
};
function hist() { const n = ui.hn || 12, d = [...done()].reverse(); let mo = ''; return `<div class="feed"><div class="in stack"><div class="row"><h1 class="grow">History</h1><button class="btn cal" data-a="cal">${svg(CALI)}Calendar</button></div>${d.length ? '' : '<p>Finished workouts show up here as a feed, with time, volume, muscles and records.</p>'}${d.slice(0, n).map(w => { const m = dt(w.t, { month: 'long', year: 'numeric' }), h = m !== mo ? `<h3 class="mo">${m}</h3>` : ''; mo = m; return h + card(w); }).join('')}${d.length > n ? '<button class="btn" data-a="more">Show older</button>' : ''}</div></div>`; }

/* ---------- coach ----------
   Aims for the same amount of work on the major muscle groups of push, pull and legs, measured against the person's own training: sets of the last 4 weeks, shared out by the muscle percentages, against the average of the groups that are followed. The small groups are left out unless they are turned on.
   Then the same inside three groups: front, side and rear delts, the parts of the chest, and the biceps heads. The delts are held to a tighter limit. */
const AREAS = [['Push', ['ch', 'sh', 'tr']], ['Pull', ['la', 'ub', 'bi']], ['Legs', ['qu', 'ha', 'gl']], ['Other', ['ab', 'lb', 'tp', 'br', 'fo', 'ca', 'ad']]];
const INNER = [['sh', 'Shoulders', DELT, .2], ['ch', 'Chest', ['uc', 'mc', 'lc'], .3], ['bi', 'Biceps', ['bl', 'bs'], .3]], owner = k => INNER.find(g => g[2].includes(k))?.[0];
const follows = k => S.p.cof?.[k] ?? !AREAS[3][1].includes(k);
const level = (m, th) => { const av = sum(m.map(x => x.v)) / m.length; for (const x of m) { x.r = av ? x.v / av : 1; x.av = av; x.is = x.r < 1 - th ? 'low' : x.r > 1 + th ? 'high' : 'ok'; } return av; };
const coach = () => cached('coach', () => {
  const l = done(), now = Date.now(), from = now - 28 * DAY, ws = l.filter(w => !onlyS(w) && w.t >= from); if (ws.length < 3 || now - l[0].t < 7 * DAY) return null;
  const wk = Math.min(4, (now - l[0].t) / DAY / 7), h = fhit(ws), o = now - l[0].t >= 56 * DAY ? fhit(l.filter(w => w.t >= from - 28 * DAY && w.t < from)) : null, item = k => ({ k, v: (h[k] || 0) / wk, was: o ? (o[k] || 0) / 4 : null });
  const m = AREAS.flatMap(a => a[1]).filter(follows).map(item), av = level(m, .3); if (!av) return null;
  // Inside a group there is something to compare once it gets a set a week
  const inner = INNER.filter(([k]) => follows(k)).map(([k, n, p, th]) => { const a = p.map(item); return sum(a.map(x => x.v)) >= 1 ? { k, n, a, av: level(a, th), low: a.filter(x => x.is === 'low').sort((x, y) => x.v - y.v), high: a.filter(x => x.is === 'high') } : null; }).filter(Boolean);
  const low = m.filter(x => x.is === 'low').sort((a, b) => a.v - b.v), high = m.filter(x => x.is === 'high').sort((a, b) => b.v - a.v); return { m, av, wk, ws, low, high, inner, all: [...low, ...inner.flatMap(g => g.low)] };
});
const listOf = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a.at(-1), mus = x => NAME[x.k].toLowerCase(), cap = t => t[0].toUpperCase() + t.slice(1), gets = n => /s$/.test(n) ? 'get' : 'gets';
// Exercises that hit this muscle most without adding much to its neighbours or to what is high already; known ones first
const fixes = (k, c) => { const L = lastEx(), own = owner(k), hi = c.high.map(x => x.k).filter(z => z !== own), by = INNER.find(g => g[0] === own)?.[2].filter(z => z !== k) || []; const l = all().filter(e => !e.s).map(e => { const q = L[e.id]?.q in e.v ? L[e.id].q : Object.keys(e.v)[0], sp = full(e.id, q); return { e, q, p: sp[k] || 0, s: (sp[k] || 0) - .8 * sum(hi.map(z => sp[z] || 0)) - .6 * sum(by.map(z => sp[z] || 0)) + (L[e.id] ? 18 : 0) - (e.rank ?? 40) / 12 - (/^(abduct|shrug)$/.test(e.id) ? 60 : 0) /* only a corner of the glutes or the upper back */ }; }).sort((a, b) => b.s - a.s), ok = l.filter(o => o.p >= (PART[k] ? 24 : 35)).slice(0, 2); return ok.length > 1 ? ok : [...ok, ...l.filter(o => o.p >= 18 && !ok.includes(o))].slice(0, 2); };
const from3 = (k, c) => { const m = {}; for (const w of c.ws) for (const x of w.x) m[x.e] = (m[x.e] || 0) + work(x).length * (full(x.e, x.q)[k] || 0) / 100; return Object.entries(m).filter(x => x[1]).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([e]) => esc(X(e).n)); };
const coachCard = () => { const c = coach(); if (!c) return ''; const row = (a, cls, t) => a.length ? `<span class="${cls}"><b>${t}</b> ${a.slice(0, a.length > 5 ? 4 : 5).map(mus).join(', ')}${a.length > 5 ? ` +${a.length - 4}` : ''}</span>` : ''; return `<button class="co" data-a="coach"><i><b>Coach</b>${c.all.length || c.high.length ? row(c.all, 'lo', 'Low') + row(c.high, 'hi', 'High') : '<span>Your muscle groups get about the same amount.</span>'}</i>${svg('<path d="M9 5l7 7-7 7"/>')}</button>`; };
const n1 = v => nf(Math.round(v * 10) / 10);
const cobar = (x, mx, n) => `<div class="bar"><span>${n || NAME[x.k]}</span><span class="t"><i class="${x.is}" style="width:${100 * x.v / mx}%"></i></span><b class="num">${n1(x.v)}</b></div>`;
const cofix = (x, c) => { const f = fixes(x.k, c), own = owner(x.k), swap = own && c.high.some(z => z.k === own), n = f[0] ? Math.max(1, Math.round((x.av - x.v) / (f[0].p / 100))) : 0, was = x.was == null ? '' : `, ${n1(x.was)} in the 4 weeks before`;
  return `<div><h3>${NAME[x.k]}</h3><p>${n1(x.v)} sets a week${was}. ${f[0] ? swap ? `${NAME[own]} as a whole ${/s$/.test(NAME[own]) ? 'are' : 'is'} high, so swap: do ${pl(n, 'set')} of ${esc(f[0].e.n)} a week instead of other ${NAME[own].toLowerCase().replace('shoulders', 'shoulder')} work.` : `${pl(n, 'set')} of ${esc(f[0].e.n)} a week would even it out.` : ''}</p>${f.map(o => `<button class="pick flat" data-a="ex" data-e="${esc(o.e.id)}" data-q="${o.q}">${pic(o.e.id, o.q)}<i><b>${esc(o.e.n)}</b><span>${EQ[o.q]}${lastEx()[o.e.id] ? ', last ' + ago(lastEx()[o.e.id].t) : ', new to you'}</span></i></button>`).join('')}</div>`; };
const coachSheet = () => { const c = coach();
  const pick = `<section class="sec"><h2>Muscle groups to follow</h2><p class="sm dim">Turn off the ones you don’t want in the balance.</p><div class="wrap">${AREAS.flatMap(a => a[1]).map(k => `<button class="chip" data-a="cofol" data-k="${k}" aria-pressed="${follows(k)}">${NAME[k]}</button>`).join('')}</div></section>`;
  if (!c) return { t: 'Coach', b: `<p>The coach needs at least three workouts in the last 4 weeks, and a week of training in total.</p>${pick}` };
  const mx = Math.max(...c.m.map(x => x.v)), top_ = c.high[0], lw = c.low.slice(0, 3);
  const inner = c.inner.map(g => { const gx = Math.max(...g.a.map(x => x.v)), hi = [...g.a].sort((a, b) => b.v - a.v)[0], names = g.a.map(x => NAME[x.k].toLowerCase().replace(/^biceps | chest$| delts$/, ''));
    return `<section class="sec"><h2>${g.n}</h2><p>${g.low.length || g.high.length ? `${NAME[hi.k]} ${gets(NAME[hi.k])} the most${g.low.length ? `, ${listOf(g.low.map(mus))} too little` : ''}.` : `${cap(listOf(names))} get about the same amount.`}</p><div class="cob" style="--av:${g.av / gx}">${g.a.map(x => cobar(x, gx, cap(NAME[x.k].replace('Biceps ', '')))).join('')}</div>${g.low.map(x => cofix(x, c)).join('')}</section>`; }).join('');
  return { t: 'Coach', b: `<p class="lead">${c.low.length ? `${cap(listOf(lw.map(mus)))} ${lw.length > 1 ? 'get' : gets(NAME[lw[0].k])} the least work.` : 'No muscle group is far behind.'}${top_ ? ` ${NAME[top_.k]} ${gets(NAME[top_.k])} the most, ${n1(top_.r)} times your average.` : ''}</p>
  <div class="cob" style="--av:${c.av / mx}">${AREAS.map(([n, ks]) => { const a = c.m.filter(x => ks.includes(x.k)); return a.length ? `<h3>${n}<b class="num">${n1(sum(a.map(x => x.v)))}</b></h3>${a.map(x => cobar(x, mx)).join('')}` : ''; }).join('')}</div><p class="sm dim">Sets per week, ${c.wk < 4 ? 'since you started' : 'last 4 weeks'}. The line is your average, ${c.av.toFixed(1)}. A set is shared between the muscles it works, with the same percentages as on the exercise page.</p>
  ${c.low.length ? `<section class="sec"><h2 class="lo">Do more</h2>${c.low.slice(0, 5).map(x => cofix(x, c)).join('')}</section>` : ''}
  ${c.high.length ? `<section class="sec"><h2 class="hi">Do less, or wait</h2>${c.high.map(x => `<div><h3>${NAME[x.k]}</h3><p>${n1(x.v)} sets a week${x.was == null ? '' : `, ${n1(x.was)} in the 4 weeks before`}, ${n1(x.r)} times your average. Most of it comes from ${listOf(from3(x.k, c))}.</p></div>`).join('')}</section>` : ''}
  ${inner}${pick}` }; };

/* ---------- statistics ---------- */
const trend = (id, q, since = 0) => { const a = ses(id, q).filter(s => s.t >= since).map(s => ({ t: s.t, v: Math.max(...s.s.map(z => e1(id, q, z))) })).filter(p => p.v > 0); if (a.length < 3 || a.at(-1).t - a[0].t < 14 * DAY) return null; const k = Math.min(3, Math.floor(a.length / 2)), av = z => sum(z.map(p => p.v)) / z.length, from = av(a.slice(0, k)), to = av(a.slice(-k)); return { id, q, from, to, pct: 100 * (to / from - 1) }; };
const trends = since => Object.keys(idx()).map(k => { const i = k.lastIndexOf('|'); return trend(k.slice(0, i), k.slice(i + 1), since); }).filter(Boolean);
// A change in percent: green when it went up, red when it went down.
const chg = v => { const r = Math.round(v * 10) / 10 || 0; return `<b class="num ${r > 0 ? 'good' : r < 0 ? 'bad' : ''}">${r > 0 ? '+' : ''}${nf(r)}%</b>`; };
const stalled = () => Object.keys(idx()).map(k => { const i = k.lastIndexOf('|'), id = k.slice(0, i), q = k.slice(i + 1), a = ses(id, q).map(s => ({ t: s.t, v: Math.max(...s.s.map(z => e1(id, q, z))) })).filter(p => p.v), cut = Date.now() - 28 * DAY, n = a.filter(p => p.t >= cut), o = a.filter(p => p.t < cut); return n.length >= 2 && o.length >= 2 && Math.max(...n.map(p => p.v)) <= Math.max(...o.map(p => p.v)) + .01 ? { id, q, b: o.reduce((x, y) => y.v > x.v ? y : x) } : null; }).filter(Boolean);
const seg = (key, opts) => `<div class="seg">${opts.map(([v, n]) => `<button data-a="seg" data-k="${key}" data-v="${v}" aria-pressed="${ui[key] == v}">${n}</button>`).join('')}</div>`;
// How many workouts had each exercise, most often first
const keepY = () => { const y = $('#main').scrollTop; render(); $('#main').scrollTop = y; };
const SPAN = [['30', 'Last 30 days'], ['3m', 'Last 3 months'], ['12m', 'Year'], ['all', 'All time']];
// The muscle map can also show one week at a time, with its days
const spans = f => f === 'mu' ? [['wk', 'Week'], ...SPAN] : f === 'xs' ? SPAN.slice(1) : SPAN;
const spanFrom = p => { const t = new Date(); if (p === '30') t.setDate(t.getDate() - 30); else if (p === 'all') return 0; else t.setMonth(t.getMonth() - parseInt(p)); return t.getTime(); };
const spanD = f => f === 'xs' ? '3m' : '30'; // shown until another period is chosen
const spanBtn = f => `<button class="btn drop" data-a="spmenu" data-f="${f}" aria-haspopup="dialog">${spans(f).find(x => x[0] === (ui[f] || spanD(f)))[1]}${svg('<path d="M6 9.500l6 6 6-6"/>')}</button>`;
const often = p => { const since = spanFrom(p); return Object.entries(idx()).map(([k, a]) => { const i = k.lastIndexOf('|'), b = a.filter(z => z.t >= since); return { id: k.slice(0, i), q: k.slice(i + 1), n: new Set(b.map(z => z.w)).size, t: b.at(-1)?.t || 0 }; }).filter(x => x.n && !isS(x.id)).sort((a, b) => b.n - a.n || b.t - a.t); };
const distr = () => { const p = ui.ed || '30', a = often(p), m = ui.edn ? a.length : 7; return `<section class="sec big1"><h2 class="hh">Exercise distribution</h2>${spanBtn('ed')}${a.length ? `<div>${a.slice(0, m).map(x => `<button class="pick flat od" data-a="ex" data-e="${esc(x.id)}" data-q="${x.q}">${pic(x.id, x.q)}<i><b>${vname(x.id, x.q)}</b><span>${pl(x.n, 'time')}</span></i>${svg('<path d="M9 5l7 7-7 7"/>')}</button>`).join('')}</div>${a.length > 7 ? `<button class="btn" data-a="edall">${ui.edn ? 'Show fewer' : `Show all ${a.length}`}</button>` : ''}` : '<p>No exercises in this period.</p>'}</section>`; };
const vname = (id, q) => isS(id) ? esc(X(id).n) : `${esc(X(id).n)}, ${low(q)}`;
function stats() {
  if (!done().length) return `<div class="in stack"><h1>Statistics</h1><h2 class="hh">Muscle distribution</h2>${fig({})}<p>After your first workout this body fills with colour: the more sets a muscle gets, the redder it turns. Progress needs at least three sessions of an exercise over two weeks.</p><div><button class="btn" data-a="settings">Import from Hevy</button></div></div>`;
  const wk = ui.mu === 'wk', a = wk ? new Date(week0(Date.now())) : null; if (a) a.setDate(a.getDate() + 7 * ui.wk); const since = wk ? a.getTime() : spanFrom(ui.mu), z = wk ? new Date(a) : null; if (z) z.setDate(z.getDate() + 7); const ws = done().filter(w => !onlyS(w) && w.t >= since && (!z || w.t < z.getTime()));
  const sets = ui.mode === 'sets', h = sets ? setHit(ws) : hit(ws), tot = sum(Object.values(h)), r = Object.keys(MUS).map(k => [k, h[k] || 0]).sort((a, b) => b[1] - a[1]), mx = r[0][1] || 1;
  const days = wk ? [...Array(7)].map((_, i) => { const d = new Date(a); d.setDate(d.getDate() + i); return { d, w: ws.find(w => mid(w.t) === d.getTime()) }; }) : [], last = wk && days[6].d;
  const ts = trends(spanFrom(ui.pr || '30')), st = stalled(), rc = records().slice(0, 8);
  return `<div class="in stack"><h1>Statistics</h1>${coachCard()}<h2 class="hh">Muscle distribution</h2>${spanBtn('mu')}
  ${wk ? `<div class="wk"><button data-a="wk" data-by="-1" aria-label="Week before">‹</button><b>${a.getMonth() === last.getMonth() ? a.getDate() : dt(a, { day: 'numeric', month: 'short' })}–${dt(last, { day: 'numeric', month: 'long', year: 'numeric' })}</b><button data-a="wk" data-by="1" aria-label="Week after" ${ui.wk < 0 ? '' : 'disabled'}>›</button></div><div class="wd">${days.map(({ d, w }) => `<button ${w ? `data-a="view" data-w="${w.id}" class="on"` : 'disabled'} aria-label="${dt(d)}${w ? ', open workout' : ', no workout'}"><span>${dt(d, { weekday: 'narrow' })}</span><b class="num">${d.getDate()}</b></button>`).join('')}</div>` : ''}
  <div class="seg"><button data-a="mode" data-v="sets" aria-pressed="${sets}">Total sets</button><button data-a="mode" data-v="pct" aria-pressed="${!sets}">Percentages</button></div>
  ${ws.length ? '' : '<p>No workouts in this period.</p>'}<div class="bm">${fig(rel(h))}</div>
  <div class="facts"><div><b class="num">${ws.length}</b>workout${ws.length === 1 ? '' : 's'}</div><div><b class="num">${sum(ws.map(wsets))}</b>working sets</div><div><b class="num">${nf(sum(ws.map(wvol)) / 1000)}</b>tonnes lifted</div></div>
  <div>${sets ? `<div class="bar tot"><span>Total</span><span></span><b class="num">${nf(tot)}</b></div>` : ''}${r.map(([k, v]) => `<div class="bar"><span>${MUS[k]}</span><i style="width:${100 * v / mx}%"></i><b class="num">${sets ? nf(v) : nf(tot ? 100 * v / tot : 0) + '%'}</b></div>`).join('')}<p class="sm dim" style="margin-top:8px">${sets ? 'Each set counts as 1 for the main muscle and 0.5 for every muscle that helps, so the total is higher than your ' + sum(ws.map(wsets)) + ' working sets.' : 'Share of all your work. Each set is divided by the estimated muscle percentages of the version you did.'}</p></div>
  ${distr()}
  <section class="sec"><h2>Exercise progress</h2>${spanBtn('pr')}
  ${ts.length ? `<div>${ts.sort((a, b) => b.pct - a.pct).slice(0, 12).map(t => `<button class="li" style="width:100%;text-align:left" data-a="ex" data-e="${esc(t.id)}" data-q="${t.q}">${pic(t.id, t.q)}<span>${vname(t.id, t.q)}</span>${chg(t.pct)}</button>`).join('')}</div><p class="sm dim">It compares your estimated one-rep max in your first workouts of the period with your latest ones.${S.p.bw ? '' : ' Add your body weight in settings to include bodyweight exercises.'}</p>` : '<p>Nothing to compare here yet. An exercise shows up when you have done it at least three times over two weeks in this period.</p>'}</section>
  ${st.length ? `<section class="sec"><h2>No progress for 4 weeks</h2><div>${st.map(s => `<button class="li" style="width:100%;text-align:left" data-a="ex" data-e="${esc(s.id)}" data-q="${s.q}">${pic(s.id, s.q)}<span>${vname(s.id, s.q)}</span><b>best ${dt(s.b.t, { day: 'numeric', month: 'short' })}</b></button>`).join('')}</div></section>` : ''}
  ${rc.length ? `<section class="sec"><h2 class="hc">${CUP}Latest records</h2><div>${rc.map(x => `<button class="li" style="width:100%;text-align:left" data-a="ex" data-e="${esc(x.id)}" data-q="${x.q}">${pic(x.id, x.q)}<span>${vname(x.id, x.q)}<br><span class="sm dim">${dt(x.t)}, ${kindTxt(x.kinds)}</span></span><b class="num">${setTxt(x.id, x.q, x.s)}</b></button>`).join('')}</div></section>` : ''}</div>`;
}
// The numbers an exercise can show: name, what it reads from one set, unit
const MET = {
  kg: ['Heaviest weight', (e, q, s) => q === 'bd' ? 0 : s.k || 0, ' kg'], rm: ['One-rep max', e1, ' kg'], vol: ['Best set volume', vol, ' kg'], all: ['Session volume', vol, ' kg'],
  reps: ['Most reps', (e, q, s) => repsOf(s), ' reps'], t: ['Longest time', (e, q, s) => repsOf(s), ' s'] };
const metOf = (e, q) => { const l = ses(e, q).flatMap(z => z.s); return (X(e).t ? ['t'] : [...(l.some(z => MET.kg[1](e, q, z)) ? ['kg'] : ['reps']), 'rm', 'vol', 'all']).filter(m => l.some(z => MET[m][1](e, q, z))); };
// The best set of every session, or for session volume all its sets together, oldest first
const ptsOf = (e, q, m) => ses(e, q).map(z => { let v = 0, b = null; for (const y of z.s) { const n = MET[m][1](e, q, y); if (m === 'all') v += n; else if (n > v) { v = n; b = y; } } return { t: z.t, v, s: b }; }).filter(p => p.v);
const metV = (m, v) => nf(v, m === 'kg' ? 2 : 1) + MET[m][2], dy = t => dt(t, { day: 'numeric', month: 'short', ...(new Date(t).getFullYear() !== new Date().getFullYear() && { year: 'numeric' }) });
const gHead = (m, p) => `<b class="num">${metV(m, p.v)}</b><span>${dy(p.t)}</span>`;
let chP = [];
function drawCh(s, _, __, at) {
  const { p, e, q, m, f } = s.dataset, W = s.clientWidth || 340, H = 200; s.setAttribute('viewBox', `0 0 ${W} ${H}`);
  const a = as(p, () => ptsOf(e, q, m)).filter(z => z.t >= +f); if (!a.length) return;
  let lo = Math.min(...a.map(z => z.v)), hi = Math.max(...a.map(z => z.v)); if (hi - lo < 1e-6) { lo = Math.max(0, lo - 1); hi += 1; }
  const r = (hi - lo) / 3, d = 10 ** Math.floor(Math.log10(r)), st = [1, 2, 2.5, 5, 10].map(k => k * d).find(k => k >= r - 1e-9), y0 = Math.floor(lo / st + 1e-9) * st, y1 = Math.ceil(hi / st - 1e-9) * st, tk = []; for (let v = y0; v <= y1 + st / 9; v += st) tk.push(v);
  const u = m === 'reps' ? '' : MET[m][2], L = 12 + 7.4 * Math.max(...tk.map(v => (nf(v, 2) + u).length)), R = W - 12, t0 = a[0].t, t1 = a.at(-1).t, x = t => t1 > t0 ? L + (R - L) * (t - t0) / (t1 - t0) : (L + R) / 2, y = v => 168 - 154 * (v - y0) / (y1 - y0);
  chP = a.map(z => ({ ...z, x: x(z.t) })); const c = chP[at ?? a.length - 1];
  s.innerHTML = `${tk.map(v => `<path class="g" d="M${L} ${y(v)}H${R}"/><text x="${L - 8}" y="${y(v) + 4.5}" text-anchor="end">${nf(v, 2)}${u}</text>`).join('')}<path class="c" d="M${c.x} 14V168"/>${a.length > 1 ? `<path class="l" d="M${a.map(z => x(z.t).toFixed(1) + ' ' + y(z.v).toFixed(1)).join('L')}"/>` : ''}${a.map(z => `<circle cx="${x(z.t).toFixed(1)}" cy="${y(z.v).toFixed(1)}" r="${a.length > 40 ? 0 : 3.5}"/>`).join('')}<circle class="h" cx="${c.x}" cy="${y(c.v)}" r="9"/><circle cx="${c.x}" cy="${y(c.v)}" r="5"/>${t1 > t0 ? `<text x="${L}" y="192">${dy(t0)}</text><text x="${R}" y="192" text-anchor="end">${dy(t1)}</text>` : `<text x="${x(t0)}" y="192" text-anchor="middle">${dy(t0)}</text>`}`;
  $('#gv').innerHTML = gHead(m, c);
}
function charts() {
  avDraw();
  document.querySelectorAll('canvas.fig').forEach(drawFig);
  document.querySelectorAll('svg.ch').forEach(drawCh);
}

/* ---------- sheets ---------- */
const ppIc = p => `<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true">${p ? '<path d="M8 5.500v13l10.500-6.500z"/>' : '<rect x="6.500" y="5" width="3.800" height="14" rx="1"/><rect x="13.700" y="5" width="3.800" height="14" rx="1"/>'}</svg>`;
let view3 = null; const dlg = $('#dlg');
// 3D animation of the exercise. The code and the body model load the first time an exercise page needs them.
async function show3() {
  const el = dlg.querySelector('.v3'); if (!el) return; const { e, q, p } = el.dataset, x = as(p, () => X(e)), sp = as(p, () => split(e, q)), body = as(p, bodyOf);
  try {
    const m = await import('./anim3d.js'); if (!el.isConnected) return;
    const k = m.has(e + '|' + q) ? q : Object.keys(x.v).find(z => m.has(e + '|' + z)); if (!k) return;
    el.hidden = false; el.innerHTML = '<p class="ld">Loading the 3D animation…</p>';
    const v = await m.mount(el, e + '|' + k, sp, { ...window.liftlog3d, body }); if (!v || !el.isConnected) return;
    view3 = v; el.setAttribute('role', 'group'); el.setAttribute('aria-label', '3D animation of ' + x.n);
    el.querySelector('.ld').remove(); const paused = matchMedia('(prefers-reduced-motion:reduce)').matches;
    el.insertAdjacentHTML('beforeend', `<div class="v3b"><button data-a="v3slow" aria-pressed="false">Slow</button><button data-a="v3play" class="pp" aria-label="${paused ? 'Play' : 'Pause'}">${ppIc(paused)}</button></div>`);
    v.note = k !== q ? 'Shown with ' + low(k) + '. ' : ''; v.how = x.s ? 'Drag sideways to turn, or hold and drag in any direction. The coloured muscles are stretched or used.' : 'Drag sideways to turn, or hold and drag in any direction. The stronger the colour, the harder the muscle works.'; el.insertAdjacentHTML('afterend', '<div class="stack v3f"></div>'); form3(null);
  } catch (err) { console.warn('3D view unavailable', err); el.remove(); }
}
// Under the animation: the correct form with its tip, or the common mistakes. n is the number of the mistake, null for the correct form.
const form3 = n => {
  const v = view3, el = dlg.querySelector('.v3f'); if (!v || !el) return; const bad = n !== null; if (bad || v.bad) v.form(n); v.bad = bad;
  el.innerHTML = `<div class="seg"><button data-a="v3form" class="yes" aria-pressed="${!bad}">Correct form</button><button data-a="v3form" data-n="0" class="no" aria-pressed="${bad}">Wrong form</button></div>${bad ? `<div class="wrap">${v.mistakes.map((m, i) => `<button class="chip no" data-a="v3form" data-n="${i}" aria-pressed="${i === n}">${esc(m)}</button>`).join('')}</div>` : v.tip ? `<p><b>${esc(v.tip)}</b></p>` : ''}<p class="sm dim">${v.note}${bad ? 'Red marks where to look.' : v.how}</p>`;
}; let sheets = [];
const paint = keep => { view3 = null; const y = dlg.scrollTop, s = sheets.at(-1); if (!s) { if (dlg.open) dlg.close(); dlg.innerHTML = ''; $('#main').inert = false; return; } const o = s(); dlg.innerHTML = `<div class="top"><button class="dots" data-a="close" aria-label="Back">${svg('<path d="M19.500 12h-15M11 5.500 4.500 12l6.500 6.500"/>')}</button><h2>${o.t}</h2>${o.r || ''}${o.tabs || ''}</div><div class="in stack">${o.b}</div>${o.f || ''}`; dlg.classList.toggle('ft', !!o.f); if (!dlg.open) { dlg.show(); dlg.focus({ preventScroll: true }); $('#main').inert = true; } /* not modal, so the tabs stay in use */ dlg.scrollTop = keep ? y : 0; charts(); photos(); show3(); };
const open = f => { const o = sheets.at(-1); if (o) o.y = dlg.scrollTop; sheets.push(f); paint(); }, back = () => { sheets.pop(); paint(); const o = sheets.at(-1); if (o?.y) dlg.scrollTop = o.y; if (!sheets.length) render(); }, closeAll = () => { sheets = []; paint(); render(); };
addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'msg' && !e.isComposing) return $('[data-a=send]').click(); if (e.key !== 'Escape') return; if (!menu.hidden) closeMenu(); else if (sheets.length) A.close(); });
// The menu behind the three dots: slides up from the bottom, closes with a tap outside or a drag down.
const svg = p => `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
const menu = $('#menu'), pane = menu.lastElementChild; let menuFrom = null, menuT;
const openMenu = (from, items) => { clearTimeout(menuT); menuFrom = from; pane.style.transform = ''; pane.lastElementChild.innerHTML = items; menu.hidden = false; menu.offsetWidth; menu.className = 'up'; dlg.inert = $('nav').inert = true; pane.focus({ preventScroll: true }); };
const closeMenu = () => { if (menu.hidden) return; pane.style.transform = ''; menu.className = ''; dlg.inert = $('nav').inert = false; if (menuFrom?.isConnected) menuFrom.focus({ preventScroll: true }); menuT = setTimeout(() => { menu.hidden = true; }, 260); };
{ let id = null, y0 = 0, moved = 0;
  menu.addEventListener('pointerdown', () => { moved = 0; }, true); pane.addEventListener('pointerdown', e => { if (id !== null) return; id = e.pointerId; y0 = e.clientY; });
  pane.addEventListener('pointermove', e => { if (e.pointerId !== id) return; moved = Math.max(0, e.clientY - y0); if (moved > 6 && !pane.hasPointerCapture(id)) { pane.setPointerCapture(id); menu.classList.add('drag'); } if (menu.classList.contains('drag')) pane.style.transform = `translateY(${moved}px)`; });
  const end = e => { if (e.pointerId !== id) return; id = null; if (!menu.classList.contains('drag')) return; menu.classList.remove('drag'); if (moved > 70) closeMenu(); else pane.style.transform = ''; };
  pane.addEventListener('pointerup', end); pane.addEventListener('pointercancel', end);
  menu.addEventListener('click', e => { if (moved > 6) { moved = 0; e.stopPropagation(); return; } if (e.target === menu.firstElementChild || e.target.closest('[data-a]')) closeMenu(); }, true); }
let toastT; const toast = (m, act, f) => { const t = $('#toast') || document.body.appendChild(Object.assign(document.createElement('div'), { id: 'toast', className: 'toast' })); document.body.append(t); t.innerHTML = `<span>${esc(m)}</span>${act ? `<button>${act}</button>` : ''}`; t.hidden = false; if (act) t.lastChild.onclick = () => { t.hidden = true; f(); }; clearTimeout(toastT); toastT = setTimeout(() => t.hidden = true, act ? 5500 : 3000); };

const cur = () => ui.edit ? S.w[ui.edit] : active();
function newEntry(id, q, w) { const l = ses(id, q).filter(s => s.w !== w.id && s.t <= w.t).at(-1), s = l ? l.all.map(({ k, r, rr, w, y }) => ({ k, r, g: ['k', 'r', 'rr'], ...(rr != null && { rr }), ...(w && { w }), ...(y === 'd' && { y }) })) : isS(id) ? [{ r: X(id).d, g: ['r'] }] : [{}, {}, {}]; return { e: id, q, s, ...(s.some(z => z.rr != null) && { lr: 1 }) }; }
let sg = null;
const picker = () => { const w = cur(); sg = suggest(w); const row = (o, f) => `<button class="pick ${f || ''}${o.va ? ' var' : ''}" data-a="choose" data-e="${esc(o.e.id)}" data-q="${o.q}">${pic(o.e.id, o.q)}<i><b>${esc(o.e.n)}</b>${why(o)}</i></button>`;
  ui.row = row; return { t: 'Add exercise', b: `<div><p class="sm dim" style="margin-bottom:6px">Tap equipment that is taken</p><div class="wrap">${['bb', 'db', 'sm', 'ma', 'cb', 'ez'].map(q => `<button class="chip ${w.taken?.includes(q) ? 'x' : ''}" data-a="taken" data-q="${q}" aria-pressed="false">${EQ[q]}</button>`).join('')}</div></div><div class="stack" style="gap:8px" id="sug">${sg.pick.map(o => row(o)).join('')}</div><button class="btn" data-a="strpick">Stretching and mobility</button><input type="search" id="pq" data-i="pq" placeholder="Search all exercises" aria-label="Search all exercises" autocomplete="off"><div id="pl">${pickList('')}</div>` }; };
const pickList = q => { if (!q.trim()) return sg.more.length ? `<h3 style="margin:4px 0">More for today</h3>${sg.more.slice(0, 30).map(o => ui.row(o, 'flat')).join('')}<p class="sm dim" style="margin-top:10px">Search to see every exercise.</p>` : ''; const f = find(q).map(e => sg.all.find(o => o.e.id === e.id) || { e, q: Object.keys(e.v)[0] }).sort((a, b) => (b.s || 0) - (a.s || 0)); return f.map(o => ui.row(o, 'flat')).join('') + `<button class="btn" style="margin-top:12px" data-a="newex" data-n="${esc(q)}">Create “${esc(q)}”</button>`; };
const swapper = i => () => { const w = cur(), x = w.x[i], a = split(x.e, x.q), L = o => Math.hypot(...Object.values(o)), here = w.x.map(z => z.e), c = []; for (const e of all()) for (const q in e.v) { if (!!e.s !== isS(x.e) || e.id === x.e ? q === x.q : here.includes(e.id) || w.taken?.includes(ONCB.test(q) ? 'cb' : q)) continue; const b = split(e.id, q), cs = sum(Object.keys(a).map(k => a[k] * (b[k] || 0))) / L(a) / L(b); c.push({ e, q, s: cs + (ses(e.id, q).length ? .08 : 0) + (e.id === x.e ? 1 : 0), cs }); } const seen = {}; const r = c.filter(o => o.cs > .7).sort((a, b) => b.s - a.s).filter(o => o.e.id === x.e || !(o.e.id in seen) && (seen[o.e.id] = 1)).slice(0, 18); return { t: 'Swap ' + esc(X(x.e).n.toLowerCase()), b: `<p class="dim">These train the same muscles.</p><div>${r.map(o => `<button class="pick flat" data-a="swapto" data-i="${i}" data-e="${esc(o.e.id)}" data-q="${o.q}">${pic(o.e.id, o.q)}<i><b>${esc(o.e.n)}</b>${why(o)}</i></button>`).join('')}</div>` }; };
const eqSheet = (id, then) => () => ({ t: 'Add equipment', b: `<p class="dim">${esc(X(id).n)} gets its own weights, records and muscle split for each one.</p><div class="stack" style="gap:8px">${Object.keys(EQ).filter(q => !X(id).v[q]).map(q => `<button class="btn" data-a="eqnew" data-e="${esc(id)}" data-q="${q}" data-then="${then ?? ''}">${EQ[q]}</button>`).join('')}</div>` });
// The page of an exercise: overview, numbers and history. u: opened from this person's workout, only: an exercise that only they have.
const exSheet = (id, q0, u, only) => {
  if (u === soc.me) u = ''; const st = { q: q0 || as(u && only ? u : '', () => lastEx()[id]?.q || Object.keys(X(id).v)[0]), t: 'o', w: u || '', m: '' };
  return () => as(only ? u : '', () => {
    ui.ex = st; const e = X(id), q = st.q = e.v[st.q] ? st.q : Object.keys(e.v)[0], T = [['o', 'Overview'], ['n', u ? 'Numbers' : 'Your numbers'], ['h', 'History']];
    /* numbers and history only offer equipment that has sets */ const kq = Object.keys(e.v).filter(k => st.t === 'o' || k === q || as(st.w, () => ses(id, k).length));
    const eq = e.s ? '' : `<div class="wrap">${kq.map(k => `<button class="chip eq" data-a="exeq" data-q="${k}" aria-pressed="${k === q}">${eqn(e, k)}</button>`).join('')}${e.o || only || st.t !== 'o' ? '' : `<button class="chip eq" data-a="exeqadd" data-e="${esc(id)}">+ Add</button>`}</div>`;
    const by = u && !only && st.t !== 'o' ? `<div class="seg">${[[u, who(u)], ['', 'You']].map(([k, n]) => `<button data-a="exwho" data-k="${esc(k)}" aria-pressed="${st.w === k}">${esc(n)}</button>`).join('')}</div>` : '';
    return { t: esc(e.n), r: only ? '' : `<button class="dots" data-a="exmore" data-e="${esc(id)}" aria-label="More" aria-haspopup="dialog">${svg(DOTS)}</button>`,
      tabs: `<div class="xt" role="tablist">${T.map(([k, n]) => `<button role="tab" data-a="extab" data-k="${k}" aria-selected="${st.t === k}">${n}</button>`).join('')}</div>`,
      b: by + eq + (st.t === 'o' ? exOver(id, q) : as(st.w, () => st.t === 'n' ? exNums(id, q, st) : exHist(id, q, st.w))) };
  }); };
const exOver = (id, q) => { const e = X(id), sp = Object.entries(split(id, q)).sort((a, b) => b[1] - a[1]); return `<div class="v3" data-e="${esc(id)}" data-q="${q}" hidden></div>${!e.clip ? '' : e.gif ? `<img class="clip" src="/_blob/${esc(e.clip)}" alt="${esc(e.n)} animation">` : `<video class="clip" src="/_blob/${esc(e.clip)}" autoplay loop muted playsinline aria-label="${esc(e.n)} animation"></video>`}
  <section class="sec"><h2>${e.s ? 'Muscles' : 'Muscles, estimated'}</h2>${fig(rel(Object.fromEntries(sp)))}${e.s ? `<p>${cap(listOf(e.mt).toLowerCase())}</p><p class="sm dim">Usually ${e.d} ${e.t ? 'seconds' : 'reps'}${e.u ? ' on each side' : ''}. Stretches don’t count in your muscle statistics.</p>` : `<div>${sp.map(([k, p]) => `<div class="bar"><span>${MUS[k]}</span><i style="width:${p}%"></i><b class="num">${p}%</b></div>${HEADS[k] ? partsOf(id, q, k).filter(x => x[1]).map(([h, v]) => `<div class="bar sub"><span>${headName(h)}</span><i style="width:${v}%"></i><b class="num">${v}%</b></div>`).join('') : ''}`).join('')}</div>`}</section>
  ${e.how.length ? `<section class="sec"><h2>How to do it</h2><ol>${e.how.map(h => `<li>${esc(h)}</li>`).join('')}</ol></section>` : ''}`; };
const exNone = (id, q) => `<p class="dim">${isS(id) ? 'Not logged yet.' : 'No sets logged with ' + low(q) + ' yet.'}</p>`;
const exNums = (id, q, st) => { const ms = metOf(id, q); if (!ms.length) return exNone(id, q); const m = ms.includes(st.m) ? st.m : ms[0], f = spanFrom(ui.xs || spanD('xs')), all = ptsOf(id, q, m), a = all.filter(p => p.t >= f), both = X(id).v[q].h > 1 ? (q === 'cb' ? ', both cables' : ', both ' + low(q) + 's') : uni(id, q) ? ', both sides' : '';
  return `<div class="gh"><div id="gv">${a.length ? gHead(m, a.at(-1)) : ''}</div>${spanBtn('xs')}</div>${a.length ? `<svg class="ch" data-p="${esc(st.w)}" data-e="${esc(id)}" data-q="${q}" data-m="${m}" data-f="${f}" role="img" aria-label="${MET[m][0]}, ${pl(a.length, 'session')}, from ${metV(m, a[0].v)} to ${metV(m, a.at(-1).v)}"></svg>` : `<p class="dim gn">Nothing logged in this period. Last time was ${dt(all.at(-1).t, { day: 'numeric', month: 'long', year: 'numeric' })}.</p>`}
  ${ms.length > 1 ? `<div class="seg g3${ms.length > 3 ? ' g4' : ''}">${ms.map(k => `<button data-a="exmet" data-k="${k}" aria-pressed="${k === m}">${MET[k][0]}</button>`).join('')}</div>` : ''}
  <section class="sec"><h2 class="hc">${CUP}Personal records</h2><div>${ms.map(k => { const p = ptsOf(id, q, k).reduce((x, y) => y.v > x.v ? y : x); return `<div class="li"><span>${k === 'all' ? 'Best session volume' : MET[k][0]}<br><span class="sm dim">${k === 'rm' ? 'Estimated from ' + setTxt(id, q, p.s) + ', ' : k === 'vol' ? setTxt(id, q, p.s) + both + ', ' : k === 'all' ? 'All sets together' + both + ', ' : ''}${dy(p.t)}</span></span><b class="num">${metV(k, p.v)}</b></div>`; }).join('')}</div></section>`; };
// The sets of one exercise as a table. Warm-ups are marked W.
const setTab = (e, q, l) => { return `<table><thead><tr><th scope="col">Set</th><th scope="col">${X(e).t ? 'Time' : isS(e) ? 'Reps' : 'Weight and reps'}</th></tr></thead><tbody class="num">${l.map((s, j) => `<tr><td>${s.w ? '' : setNo(l, j)}${kindTag(s)}</td><td>${setTxt(e, q, s)}</td></tr>`).join('')}</tbody></table>`; };
const exHist = (id, q, p) => [...ses(id, q)].reverse().map(z => { const w = S.w[z.w], o = w.x.find(x => x.e === id && x.q === q)?.o; return `<section class="vx"><button class="hh1" data-a="view" data-w="${esc(z.w)}" ${p ? `data-p="${esc(p)}"` : ''}><span><b>${esc(wname(w))}</b><small>${dt(z.t, { day: 'numeric', month: 'short', year: 'numeric' })}, ${new Date(z.t).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}</small></span>${svg('<path d="M9 5l7 7-7 7"/>')}</button>${o ? `<p class="sm o">${esc(o)}</p>` : ''}${recsOf(z.w).filter(r => r.e === id && r.q === q).map(r => `<p class="sm pr">${CUP}${kindTxt(r.kinds)}</p>`).join('')}${setTab(id, q, z.all)}</section>`; }).join('') || exNone(id, q);
const exSet = id => () => { const e = X(id), q = ui.ex.q, v = e.v[q], n = sum(ses(id, q).map(z => z.s.length)); return { t: 'Settings', b: `<p class="dim">${isS(id) ? esc(e.n) : vname(id, q)}</p><label class="f">Your note<input id="note" data-i="note" data-e="${esc(id)}" value="${esc(e.note)}" placeholder="Seat height 4, elbows in" autocomplete="off"></label>
  <label class="chk"><input type="checkbox" id="uni" data-i="uni" data-e="${esc(id)}" data-q="${q}" ${uni(id, q) ? 'checked' : ''}>One arm or leg at a time, ${e.t ? 'seconds' : 'reps'} per side</label>
  ${/db|kb|cb/.test(q) ? `<label class="chk"><input type="checkbox" id="two" data-i="two" data-e="${esc(id)}" data-q="${q}" ${v.h === 2 ? 'checked' : ''}>${q === 'cb' ? 'Two cables, weight logged for each' : 'Two ' + low(q) + 's, weight logged for each'}</label>` : ''}
  ${n && Object.keys(e.v).length > 1 ? `<label class="f">Logged with the wrong equipment?<select id="mv" data-i="mv" data-e="${esc(id)}" data-q="${q}"><option value="">Move ${pl(n, 'set')} from ${low(q)} to…</option>${Object.keys(e.v).filter(k => k !== q).map(k => `<option value="${k}">${EQ[k]}</option>`).join('')}</select></label>` : ''}
  ${assets ? `<label class="f">Animation clip<small>MP4, WebM or GIF that you have the right to use</small><input type="file" id="clip" data-i="clip" data-e="${esc(id)}" accept="video/mp4,video/webm,image/gif" style="padding:8px"></label>${e.clip ? `<button class="btn" data-a="unclip" data-e="${esc(id)}">Remove clip</button>` : ''}` : ''}
  ${e.mine && !Object.keys(idx()).some(k => k.startsWith(id + '|')) ? `<button class="btn bad" data-a="delex" data-e="${esc(id)}">Delete exercise</button>` : ''}` }; };
// Dragging in the Reorder page
{ let g = null; const rows = () => [...document.querySelectorAll('#ord .or')];
  dlg.addEventListener('pointerdown', e => { const h = e.target.closest('.hdl'); if (!h || g) return; e.preventDefault(); const r = rows(), i = +h.dataset.i; g = { id: e.pointerId, h, r, i, to: i, y: e.clientY + dlg.scrollTop, m: r.map(o => o.offsetTop + o.offsetHeight / 2), t: r[i].offsetHeight }; h.setPointerCapture(e.pointerId); r[i].classList.add('up'); });
  dlg.addEventListener('pointermove', e => { if (e.pointerId !== g?.id) return; const v = dlg.getBoundingClientRect(); if (e.clientY < v.top + 130) dlg.scrollTop -= 7; else if (e.clientY > v.bottom - 130) dlg.scrollTop += 7; const d = e.clientY + dlg.scrollTop - g.y, at = g.m[g.i] + d; g.to = g.m.filter((m, j) => j !== g.i && at > m + (j < g.i ? .5 : -.5) * g.t).length; g.r.forEach((o, j) => { o.style.transform = j === g.i ? `translateY(${d}px)` : j > g.i && j <= g.to ? `translateY(${-g.t}px)` : j < g.i && j >= g.to ? `translateY(${g.t}px)` : ''; }); });
  const end = e => { if (e.pointerId !== g?.id) return; const { i, to, r } = g; g = null; r.forEach(o => { o.style.transform = ''; o.classList.remove('up'); }); if (e.type === 'pointerup' && to !== i) ordMove(i, to); };
  dlg.addEventListener('pointerup', end); dlg.addEventListener('pointercancel', end);
  dlg.addEventListener('keydown', e => { const h = e.target.closest?.('.hdl'), by = { ArrowUp: -1, ArrowDown: 1 }[e.key]; if (!h || !by) return; e.preventDefault(); const i = +h.dataset.i, to = i + by; if (to < 0 || to >= rows().length) return; ordMove(i, to); rows()[to].querySelector('.hdl').focus(); }); }
// Reading the graph with a finger
{ const pick = e => { const s = e.target.closest?.('svg.ch'); if (!s || !chP.length) return; const r = s.getBoundingClientRect(), x = e.clientX - r.left; let b = 0; chP.forEach((p, i) => { if (Math.abs(p.x - x) < Math.abs(chP[b].x - x)) b = i; }); drawCh(s, 0, 0, b); };
  dlg.addEventListener('pointerdown', pick); dlg.addEventListener('pointermove', e => { if (e.pointerType !== 'mouse' || e.buttons) pick(e); }); }
const splitSheet = (id, q) => () => { const s = split(id, q); return { t: 'Muscle percentages', b: `<p>${vname(id, q)}. Give each muscle a share. Saving scales them to 100%.</p><div>${Object.entries(MUS).sort((a, b) => (s[b[0]] || 0) - (s[a[0]] || 0)).map(([k, n]) => `<label class="row" style="padding:4px 0"><span class="grow">${n}</span><input style="width:96px;text-align:center" inputmode="numeric" id="sp-${k}" class="sp" data-m="${k}" value="${s[k] || ''}" placeholder="0" autocomplete="off"></label>`).join('')}</div><button class="btn go big" data-a="splitsave" data-e="${esc(id)}" data-q="${q}">Save percentages</button>${S.p.ex?.[id]?.v?.[q]?.m ? `<button class="btn" data-a="splitreset" data-e="${esc(id)}" data-q="${q}">Use the standard estimate</button>` : ''}` }; };
const musSel = (id, v, none) => `<select id="${id}">${none ? '<option value="">None</option>' : ''}${Object.entries(MUS).map(([k, n]) => `<option value="${k}" ${k === v ? 'selected' : ''}>${n}</option>`).join('')}</select>`;
const newSheet = n => () => ({ t: 'New exercise', b: `<label class="f">Name<input id="nn" value="${esc(n || '')}" autocomplete="off"></label><label class="f">Equipment<select id="nq">${Object.entries(EQ).map(([k, x]) => `<option value="${k}">${x}</option>`).join('')}</select></label><label class="f">Main muscle${musSel('nm', guess(n || '') || 'ch')}</label><label class="f">Also works${musSel('n2', '', 1)}</label><label class="chk"><input type="checkbox" id="nu">One arm or leg at a time</label><button class="btn go big" data-a="newsave">Save exercise</button><p class="sm dim">It starts at 70% main and 30% second muscle. You can change that afterwards.</p>` });
const viewSheet = (id, who) => () => as(who, () => { const w = S.w[id]; if (!w) return { t: '', b: '' }; const sup = supers(w.x.filter(x => x.s.some(s => s.d))); return { t: esc(w.name || autoName(w)), b: `<p class="dim">${dt(w.t, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</p>${w.o ? `<p class="o">${esc(w.o)}</p>` : ''}${facts(w)}${hrOf(w)?.s === 'd' ? '<p class="sm dim">From all-day heart rate. Max can be a bit low.</p>' : ''}${gallery(w, who, `data-a="phv" data-w="${id}" data-p="${esc(who || '')}"`)}${(m => m && `<h3>Muscles</h3>${m}`)(muscles(w))}${w.x.map(x => { const l = x.s.filter(s => s.d); if (!l.length) return ''; const mine = !who || who === soc.me, h = `${thumb(x.e, x.q)}<span><b>${esc(X(x.e).n)}</b><small>${isS(x.e) ? mainOf(X(x.e)) : EQ[x.q]}</small></span>`; return `<section class="vx">${mine ? `<button class="vh" data-a="ex" data-e="${esc(x.e)}" data-q="${x.q}">${h}</button>` : `<button class="vh" data-a="pex" data-p="${esc(who)}" data-e="${esc(x.e)}" data-q="${x.q}">${h}</button>`}${sup(x) < 0 ? '' : `<div>${ssTag(sup(x))}</div>`}${x.o ? `<p class="sm o">${esc(x.o)}</p>` : ''}${recsOf(id).filter(r => r.e === x.e && r.q === x.q).map(r => `<p class="sm pr">${CUP}${kindTxt(r.kinds)}</p>`).join('')}${setTab(x.e, x.q, l)}</section>`; }).join('')}${soc.me && !w.hide ? talkBox(who || soc.me, id) : ''}${who && who !== soc.me ? `<button class="btn go big" data-a="again" data-w="${id}" data-p="${esc(who)}">Do this workout</button>` : ''}`, r: who && who !== soc.me ? '' : `<button class="dots" data-a="wmenu" data-w="${id}" aria-label="More" aria-haspopup="dialog">${svg(DOTS)}</button>` }; });
/* ---------- saved workouts: make and change ---------- */
const planSheet = () => { const d = ui.pd, n = d.x.length, sup = supers(d.x); return { t: d.id ? 'Edit workout' : 'New workout', r: n ? '<button class="btn go" data-a="psave">Save</button>' : '', b: `<label class="f">Name<input id="pn" data-i="pn" value="${esc(d.n)}" maxlength="40" placeholder="For example Legs" autocomplete="off"></label>
  ${n ? `<div>${d.x.map((o, i) => `<div class="prow">${o.c.length ? picBtn(...o.c[0].split('|')) : ''}<span><b>${esc(namesOf(o).join(' or '))}</b>${ssTag(sup(o))}</span><button class="dots" data-a="pmenu" data-i="${i}" aria-label="More for ${esc(namesOf(o)[0])}" aria-haspopup="dialog">${svg(DOTS)}</button><div class="stp"><button data-a="pset" data-i="${i}" data-by="-1" ${planN(o) > 1 ? '' : 'disabled'} aria-label="One set less of ${esc(namesOf(o)[0])}">−</button><b class="num">${pl(planN(o), 'set')}</b><button data-a="pset" data-i="${i}" data-by="1" aria-label="One set more of ${esc(namesOf(o)[0])}">+</button></div>${isS(o.c[0].split('|')[0]) ? '' : planW(o) ? `<div class="stp wu"><button data-a="pwu" data-i="${i}" data-by="-1" aria-label="One warm-up less of ${esc(namesOf(o)[0])}">−</button><b class="num">${planW(o)} <i class="kw" aria-label="${planW(o) > 1 ? 'warm-ups' : 'warm-up'}">W</i></b><button data-a="pwu" data-i="${i}" data-by="1" ${planW(o) < 5 ? '' : 'disabled'} aria-label="One warm-up more of ${esc(namesOf(o)[0])}">+</button></div>` : `<button class="awu" data-a="pwu" data-i="${i}" data-by="1" aria-label="Add a warm-up to ${esc(namesOf(o)[0])}">+ Warm-up</button>`}<label class="nt">${svg(PIN)}<span data-v="${esc(o.n ?? o.tip ?? '')}"><textarea rows="1" id="pno${i}" data-i="pno" data-x="${i}" maxlength="300" placeholder="Add a pinned note" aria-label="Pinned note for ${esc(namesOf(o)[0])}">${esc(o.n ?? o.tip ?? '')}</textarea></span></label></div>`).join('')}</div>` : '<p class="dim">Pick the exercises in the order you do them. You choose equipment and weights during the workout. Weights from last time are filled in.</p>'}
  <button class="btn big${n ? '' : ' go'}" data-a="padd">Add exercises</button>${d.id ? '<button class="btn bad" data-a="pdel">Delete saved workout</button><p class="sm dim">Workouts you have logged are not affected.</p>' : ''}` }; };
const inPlan = e => ui.pd.x.findIndex(o => o.c.some(c => c.split('|')[0] === e));
// ui.pr: the place in the workout that gets another exercise
const padList = () => (ui.pm === 'st' ? (ui.pq?.trim() ? find(ui.pq, '').filter(e => e.s) : STRETCH.flatMap(g => g.l).map(e => X(e.id))) : find(ui.pq, ui.pm)).map(e => { const i = inPlan(e.id); return `<button class="pick flat" data-a="ptog" data-e="${esc(e.id)}" ${ui.pr != null ? i >= 0 ? 'disabled' : '' : `aria-pressed="${i >= 0}"`}>${pic(e.id)}<i><b>${esc(e.n)}</b><span>${mainOf(e)}${lastEx()[e.id] ? ', last ' + ago(lastEx()[e.id].t) : ''}</span></i>${ui.pm && !e.s ? `<b class="num mp">${forMus(e.id, ui.pm).p}%</b>` : ''}${ui.pr != null ? '' : `<em class="${i >= 0 ? 'on' : ''}">${i >= 0 ? i + 1 : '+'}</em>`}</button>`; }).join('') || '<p>No exercise matches.</p>';
const padSheet = () => ({ t: ui.pr != null ? 'Replace ' + esc(namesOf(ui.pd.x[ui.pr])[0].toLowerCase()) : 'Add exercises', r: ui.pr != null ? '' : '<button class="btn go" data-a="back">Done</button>', b: `<input type="search" id="pq2" data-i="pq2" placeholder="Search" aria-label="Search exercises" value="${esc(ui.pq || '')}"><select id="pm" data-i="pm" aria-label="Muscle"><option value="">All muscles</option><option value="st" ${ui.pm === 'st' ? 'selected' : ''}>Stretching and mobility</option>${musOpts(ui.pm)}</select><div id="pal">${padList()}</div>` });
const dayFor = x => { const h = {}; for (const o of x) for (const [k, v] of Object.entries(((u) => isS(u.e) ? {} : split(u.e, u.q))(usual(o)))) h[k] = (h[k] || 0) + v; const mx = Math.max(...Object.values(h)); return Object.keys(h).filter(k => h[k] >= mx * .2); };
const editSheet = () => ({ t: 'Edit workout', b: workout(S.w[ui.edit]).replace('class="in"', 'class="ed"') });
/* ---------- name, note and photos ----------
   A photo is made smaller on the phone, which also removes where it was taken. It is kept there and sent to private storage
   when there is signal. S.up holds what is still to be sent (1) or deleted ({d: when, p: was it still to be sent}). */
const about = w => `<div class="wn"><input id="wn" data-i="wn" maxlength="60" value="${esc(w.name ?? defName(w))}" placeholder="${esc(defName(w))}" aria-label="Workout name" autocomplete="off" enterkeyhint="done"><button data-a="wnx" aria-label="Clear the name">${svg('<path d="M8 8l8 8M16 8l-8 8"/>')}</button></div><label class="nt wo"><span data-v="${esc(w.o || '')}"><textarea rows="1" id="wo" data-i="wo" maxlength="1000" placeholder="How did the workout go?" aria-label="Note about the workout">${esc(w.o || '')}</textarea></span></label>`;
const MAXP = 6, phPath = (w, id, u) => `${u || soc.me || S.home}/${w.id}/${id}`, phUrl = new Map(), phOf = w => (Array.isArray(w.ph) ? w.ph : []).filter(i => /^\w+$/.test(i));
const phImg = (w, id, u, more = '') => { const p = phPath(w, id, u); return `<img data-ph="${esc(p)}" ${phUrl.has(p) ? `src="${phUrl.get(p)}"` : ''} alt="Photo from the workout" ${more}>`; };
const photoBox = w => { const l = phOf(w); return `<div class="pb${l.length ? ' has' : ''}">${l.map(id => `<div>${phImg(w, id)}<button data-a="phx" data-w="${w.id}" data-k="${id}" aria-label="Remove photo">${svg('<path d="M7 7l10 10M17 7 7 17"/>')}</button></div>`).join('')}${l.length < MAXP ? `<label>${svg('<path d="M12.500 4H6a2.500 2.500 0 0 0-2.500 2.500v11A2.500 2.500 0 0 0 6 20h11a2.500 2.500 0 0 0 2.500-2.500V11M18.500 2.500v6M15.500 5.500h6M4 17l5-5 4 4 2.500-2.500 4 4"/><circle cx="8.500" cy="8.500" r="1.200"/>')}<span>${l.length ? 'Add' : 'Add a photo'}</span><input class="sr" type="file" accept="image/*" multiple data-i="ph" data-w="${w.id}"></label>` : ''}</div>`; };
// With a photo, a card becomes pages to slide between: the photos, then the exercises and the muscles (more).
const gallery = (w, u, act, more = []) => { const l = phOf(w), n = l.length + more.length; return l.length ? `<div class="ga tap" ${act}><div class="gs">${l.map(id => phImg(w, id, u)).join('')}${more.map(h => `<div class="sl">${h}</div>`).join('')}</div>${n > 1 ? `<div class="gd" aria-hidden="true">${Array.from({ length: n }, (_, i) => `<i${i ? '' : ' class="on"'}></i>`).join('')}</div>` : ''}</div>` : ''; };
document.addEventListener('scroll', e => { const g = e.target; if (!g.classList?.contains('gs')) return; const n = Math.round(g.scrollLeft / g.clientWidth); g.nextElementSibling?.querySelectorAll('i').forEach((d, i) => d.classList.toggle('on', i === n)); }, { capture: true, passive: true });
const phBox = () => caches.open('liftlog-photos'), phReq = p => new URL('photo/' + p, location.href).href;
const phShow = (p, b) => { if (!phUrl.has(p)) phUrl.set(p, URL.createObjectURL(b)); return phUrl.get(p); };
const phBusy = new Map(); let phT;
const phLoad = p => { if (!phBusy.has(p)) phBusy.set(p, (async () => { let b = null; try { b = await (await (await phBox()).match(phReq(p)))?.blob(); } catch {} if (!b) { b = await window.liftlogPhotos.get(p); try { await (await phBox()).put(phReq(p), new Response(b)); } catch {} } return phShow(p, b); })().finally(() => phBusy.delete(p))); return phBusy.get(p); };
// Fill in the photos on the page. One that is not here yet is tried again a little later.
function photos() { for (const e of document.querySelectorAll('img[data-ph]:not([src])')) phLoad(e.dataset.ph).then(u => { e.src = u; }, () => { clearTimeout(phT); phT = setTimeout(photos, 15000); }); }
const shrink = async f => { const u = URL.createObjectURL(f); try { const m = new Image(); m.src = u; await m.decode(); const k = Math.min(1, 1600 / Math.max(m.naturalWidth, m.naturalHeight)), c = document.createElement('canvas'); c.width = Math.round(m.naturalWidth * k); c.height = Math.round(m.naturalHeight * k); const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(m, 0, 0, c.width, c.height); let b; for (const q of [.82, .65, .45]) { b = await new Promise(r => c.toBlob(r, 'image/jpeg', q)); if (b && b.size < 2.5e6) break; } if (!b) throw 0; return b; } finally { URL.revokeObjectURL(u); } };
let upBusy = false, upT;
async function sendPhotos() {
  if (upBusy || !window.liftlogPhotos || !S.up) return; upBusy = true; let next = 0;
  const own = S.up;
  for (const p of Object.keys(own)) { const v = own[p]; try {
    if (v === 1) { const b = await (await (await phBox()).match(phReq(p)))?.blob(); if (b) await window.liftlogPhotos.put(p, b); if (own[p] === 1) delete own[p]; else if (own[p]) own[p].p = 0; }
    else if (v.d > Date.now()) next = 15000;
    else { if (!v.p) await window.liftlogPhotos.del(p); delete own[p]; phUrl.delete(p); try { await (await phBox()).delete(phReq(p)); } catch {} }
  } catch { next = 20000; } }
  upBusy = false; writeLS(); status(); clearTimeout(upT); if (next) upT = setTimeout(sendPhotos, next);
}
addEventListener('online', () => sendPhotos()); document.addEventListener('visibilitychange', () => { if (!document.hidden) sendPhotos(); });
// Photos go a little after the workout, so Undo can bring them back.
const phDrop = (w, ids = phOf(w)) => { S.up ??= {}; for (const id of ids) { const p = phPath(w, id); S.up[p] = { d: Date.now() + 12000, p: S.up[p] === 1 ? 1 : 0 }; } clearTimeout(upT); upT = setTimeout(sendPhotos, 13000); };
const phBack = (w, ids = phOf(w)) => { for (const id of ids) { const p = phPath(w, id), v = S.up?.[p]; if (v?.p) S.up[p] = 1; else if (S.up) delete S.up[p]; } sendPhotos(); };
const repaint = () => sheets.length ? paint(1) : render();
const phSheet = (id, u) => () => as(u, () => { const w = S.w[id]; return { t: 'Photos', b: w ? `<div class="pl">${phOf(w).map(k => phImg(w, k, u)).join('')}</div>` : '' }; });
const finSheet = () => { const w = active(), un = sum(w.x.map(x => x.s.filter(s => !s.d && !s.w).length)), rc = w.x.map(x => { const g = {}; x.s.forEach((s, j) => setPR(w, x, j).forEach(o => { if (!g[o.k] || o.v > g[o.k].v) g[o.k] = { ...o, s }; })); const a = Object.keys(marks(x.e, x.q, {})).filter(k => g[k]).map(k => g[k]); return a.length ? `<button class="li" style="width:100%;text-align:left" data-a="ex" data-e="${esc(x.e)}" data-q="${x.q}">${pic(x.e, x.q)}<span>${vname(x.e, x.q)}<br><small class="pr">${CUP}${kindTxt(a.map(o => o.k))}</small></span><b class="num">${setTxt(x.e, x.q, a[0].s)}</b></button>` : ''; }).join(''); return { t: 'Save workout', r: '<button class="btn go" data-a="save">Save</button>', b: `${about(w)}<div class="fx fin"><div><span>Time</span><b class="num">${dur({ t: w.t, end: Date.now() })}</b></div>${onlyS(w) ? `<div><span>Stretches</span><b class="num">${nS(w)}</b></div>` : `<div><span>Volume</span><b class="num">${nf(wvol(w), 0)} kg</b></div><div><span>Sets</span><b class="num">${wsets(w)}</b></div>`}</div>${photoBox(w)}${soc.me && S.p.share !== false ? `<label class="chk"><input type="checkbox" id="wsh" data-i="wsh" data-w="${w.id}" ${w.hide ? '' : 'checked'}>Show this workout in Social</label>` : ''}${un ? `<p>${pl(un, 'set')} without a tick will be left out.</p>` : ''}${rc ? `<div><h2 class="hc">${CUP}New records</h2>${rc}</div>` : ''}${onlyS(w) ? '' : fig(rel(hit([w])))}` }; };
// Password and recovery code. Neither is ever stored in the app: they live in these sheets only, until the sheet closes.
const pwSheet = mail => { let v = '', see = false; I.npw = (d, x) => { v = x; }; C.npwsee = (d, x, el) => { see = el.checked; $('#npw').type = see ? 'text' : 'password'; }; ui.pw = () => v;
  return () => ({ t: 'Change password', b: `<form id="pwf" class="stack"><label class="f">Email<input type="email" autocomplete="username" value="${esc(mail)}" readonly></label><label class="f">New password<small>At least 10 characters</small><input id="npw" data-i="npw" type="${see ? 'text' : 'password'}" autocomplete="new-password" autocapitalize="off" spellcheck="false" value="${esc(v)}"></label><label class="chk"><input type="checkbox" data-i="npwsee" ${see ? 'checked' : ''}>Show password</label><p id="pwe" role="alert"></p><button class="btn go big">Save password</button></form><p class="dim">Other phones that are logged in will have to log in again.</p>` }); };
const rcSheet = o => () => ({ t: 'Recovery code', b: o.code ? `<p>This is your code. It is shown only now, so save it before you close.</p><p class="rcode num">${esc(o.code)}</p><button class="btn go big" data-a="rccopy" data-c="${esc(o.code)}">Copy code</button><p class="dim">Keep it in Notes or your password app. It works once, with your email, under “Forgot password?” on the login page.</p>`
  : `<p>With this code you can choose a new password if you forget the old one. Keep it private: anyone with the code and your email can get into your account.</p><p class="dim">${o.made ? 'You made a code on ' + dt(+new Date(o.made)) + '. A new one replaces it.' : o.made === null ? 'You have no recovery code yet.' : ''}</p><button class="btn go big" data-a="rcmake">${o.made ? 'Make a new code' : 'Make a code'}</button>` });
/* ---------- Garmin ----------
   The key is typed here, checked with Garmin and kept encrypted online (supabase/functions/garmin). It is never stored on the phone. */
const GMURL = 'https://connect.garmin.com/app/settings/personalApiToken';
const gmWants = force => done().filter(w => { const new_ = Date.now() - w.end < 2 * DAY; return w.end - w.t >= 6e5 && (!hrOf(w) || w.hr.s === 'd' && new_) && (force || new_ || !S.gm?.tried?.[w.id]); }).slice(-40);
let gmAt = 0, gmBusy = 0;
async function gmSync(force) {
  if (!S.p.gm || !window.liftlogGarmin || !col || gmBusy || !force && (Date.now() - gmAt < 18e4 || S.gm?.err === 'expired')) return null;
  const l = gmWants(force); if (!l.length) return 0; gmBusy = 1; gmAt = Date.now(); let n = 0;
  try {
    const a = await window.liftlogGarmin('hr', { w: l.map(w => ({ id: w.id, t: w.t, end: w.end, d: new Date(w.t).toLocaleDateString('sv-SE') })) }); S.gm = { tried: { ...S.gm?.tried } };
    for (const id of a.seen || []) S.gm.tried[id] = 1;
    for (const [id, h] of Object.entries(a.hr || {})) { const w = S.w[id]; if (!w?.end || !nn(h?.a) || !nn(h?.m) || w.hr && w.hr.a === h.a && w.hr.m === h.m && w.hr.s === h.s) continue; w.hr = { a: h.a, m: h.m, s: h.s === 'd' ? 'd' : 'w' }; touch(id); n++; }
    writeLS(); if (n && !active()) repaint();
  } catch (e) {
    if (e?.code === 'expired' && S.gm?.err !== 'expired') { S.gm = { ...S.gm, err: 'expired' }; writeLS(); toast('Your Garmin key has expired. Make a new one in Settings.'); }
    if (e?.code === 'none') { delete S.p.gm; touch('prefs'); }
    if (force) { gmBusy = 0; throw e; }
  }
  gmBusy = 0; return n;
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) setTimeout(gmSync, 2500); }); setInterval(() => { if (!document.hidden) gmSync(); }, 6e4);
const hrSay = () => S.p.share === false || S.p.hrs === false ? 'Only you see your heart rate.' : 'Average and max heart rate also show on your workouts in Social. You can switch that off in Settings.';
const gmSheet = () => { const on = S.p.gm && S.gm?.err !== 'expired', n = done().filter(hrOf).length; return { t: 'Garmin', b: on ? `<p>Connected. ${n ? `${pl(n, 'workout')} ${n === 1 ? 'has' : 'have'} heart rate.` : 'No workout has heart rate yet.'}</p><button class="btn go big" data-a="gmnow">Get heart rate now</button><p class="dim">Wear the watch when you lift. Start a strength activity on it for exact numbers. Only the time between start and finish in Lift Log counts. If you forget, Lift Log uses the watch’s all-day heart rate.</p><p class="dim">${hrSay()} Garmin emails you about a week before the key expires.</p><div><button class="btn" data-a="gmoff">Disconnect</button></div>`
  : `<ol class="steps"><li>Open Garmin Connect and log in. It is easiest on a computer.</li><li>Tap <b>Create Key</b>, accept the terms and choose <b>one year</b>.</li><li>Copy the key. Garmin shows it only once.</li><li>Paste it here.</li></ol><a class="btn big" href="${GMURL}" target="_blank" rel="noopener noreferrer">Open Garmin Connect</a><form id="gmf" class="stack"><label class="f">Garmin key<input id="gmk" type="password" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false"></label><p id="gme" role="alert"></p><button class="btn go big">Connect</button></form><p class="dim">The key can only read your Garmin data. It is stored encrypted online, not on this phone. ${hrSay()}</p>` }; };
const setSheet = () => { const p = S.p; return { t: 'Settings', b: `<label class="f">Body weight, kg<small>Used for progress on pull-ups, dips and other bodyweight exercises</small><input id="bw" data-i="bw" inputmode="decimal" value="${p.bw ?? ''}" autocomplete="off"></label><label class="chk"><input type="checkbox" id="bwvol" data-i="bwvol" ${p.bwvol ? 'checked' : ''}>Count body weight in weight lifted</label>
  <fieldset class="seg2"><legend>Body shown in Lift Log</legend>${[['f', 'Female'], ['m', 'Male']].map(([k, n]) => `<label class="chk"><input type="radio" name="body" id="body-${k}" data-i="body" value="${k}" ${bodyOf() === k ? 'checked' : ''}>${n}</label>`).join('')}</fieldset>
  ${soc.me ? `<section class="sec"><h2>Social</h2><div class="row">${face(soc.me, 1)}${avPick()}</div><label class="chk"><input type="checkbox" id="shr" data-i="shr" ${p.share === false ? '' : 'checked'}>Share my workouts</label><p class="dim">The other person sees your finished workouts with notes, your records and your progress. Your body weight and any workout you have hidden are never shown.</p><label class="chk"><input type="checkbox" id="hrs" data-i="hrs" ${p.hrs === false ? '' : 'checked'}>Show my heart rate</label><label class="f">Name shown to others<small>Leave empty to use the name you joined with</small><input id="nick" data-i="nick" value="${esc(p.nick || '')}" maxlength="30" autocomplete="off"></label></section>` : ''}
  ${soc.me ? `<section class="sec"><h2>Garmin</h2><p class="dim">${p.gm ? S.gm?.err === 'expired' ? '<b class="bad">Your Garmin key has expired. Make a new one to get heart rate again.</b>' : 'Connected. Average and max heart rate come in by themselves after a workout, when your watch has synced.' : 'Get average and max heart rate on each workout.'}</p><div><button class="btn" data-a="gmopen">${p.gm ? 'Garmin settings' : 'Connect Garmin'}</button></div></section>` : ''}
  <section class="sec"><h2>Bar weight</h2><p class="dim">Switch on for a bar if you log only the plates. The app then adds the bar to weight lifted and progress.</p>${[['bb', 20], ['sm', 15], ['ez', 10]].map(([q, d]) => `<div class="row"><label class="chk grow"><input type="checkbox" id="bo-${q}" data-i="baron" data-q="${q}" ${p.bars?.[q]?.on ? 'checked' : ''}>${EQ[q]}, plates only</label><input style="width:92px;text-align:center" id="bk-${q}" data-i="barkg" data-q="${q}" inputmode="decimal" aria-label="${EQ[q]} weight in kg" value="${p.bars?.[q]?.kg ?? d}" autocomplete="off"><span>kg</span></div>`).join('')}<p class="sm dim">The Smith bar is a guess, as it varies between gyms.</p></section>
  <section class="sec"><h2>Import</h2><p class="dim">Choose the CSV file from Hevy, or a backup from this app. You can check everything before it is added.</p><input type="file" id="imp" data-i="imp" accept=".csv,.json,text/csv,application/json" aria-label="File to import" style="padding:8px"></section>
  <section class="sec" id="bk" ${ui.dl ? '' : 'hidden'}><h2>Backup</h2><button class="btn" data-a="backup">Download all my data</button><p class="dim">Photos are not part of the file.</p></section>${soc.me ? `<section class="sec"><h2>Account</h2><p id="state">${esc(saveState)}</p><div class="wrap"><button class="btn" data-a="pwopen">Change password</button><button class="btn" data-a="rcopen">Recovery code</button></div><p class="dim">Logging out removes your log from this phone. It stays saved online.</p><div><button class="btn" data-a="logout">Log out</button></div></section>` : ''}<section class="sec"><h2>Credits</h2><p class="sm dim">The 3D body is based on MakeHuman (CC0). Its muscle shapes are adapted from BodyParts3D, Copyright 2008 Life Science Integrated Database Center, licensed under <a class="lnk" href="https://creativecommons.org/licenses/by-sa/2.1/jp/deed.en">CC BY-SA 2.1 Japan</a>. The adapted body model is shared under the same license.</p></section>` }; };

/* ---------- social ----------
   Your full log is private: data/users/<you>. Others only get copies of finished workouts you share.
   members/<person>      = {j:joined,share,nick,av:picture,p:{custom exercises, muscle splits, body}}
   feed/<person>/w/<id>  = shared copy of a workout
   talk/<person>/r/<owner>~<workout> = that person's like and comments on it */
const flat = o => o && typeof o === 'object' ? Array.isArray(o) ? '[' + o.map(flat) + ']' : '{' + Object.keys(o).sort().filter(k => o[k] !== undefined).map(k => k + ':' + flat(o[k])) + '}' : JSON.stringify(o);
const nn = x => typeof x === 'number' && isFinite(x) ? Math.max(0, x) : null, str = (x, n = 300) => typeof x === 'string' ? x.slice(0, n) : '';
const cleanW = (id, w) => (ropeOrBar(w), { id, t: nn(w.t) || 0, end: nn(w.end) || nn(w.t) || 1, name: str(w.name, 80), o: str(w.o, 1000), ph: phOf(w), ...(hrOf(w) && { hr: { a: Math.min(250, hrOf(w).a), m: Math.min(250, hrOf(w).m), s: w.hr.s === 'd' ? 'd' : 'w' } }), day: (Array.isArray(w.day) ? w.day : []).filter(k => MUS[k]), x: w.x.filter(x => x && Array.isArray(x.s)).map(x => ({ e: str(x.e, 60), q: EQ[x.q] ? x.q : 'ma', o: str(x.o), ...(str(x.ss, 24) && { ss: str(x.ss, 24) }), s: x.s.filter(Boolean).map(z => ({ k: nn(z.k), r: nn(z.r), d: 1, ...(nn(z.rr) != null && { rr: nn(z.rr) }), ...(z.w && { w: 1 }), ...(/^[fd]$/.test(z.y) && { y: z.y }) })) })) });
const cleanM = m => Object.fromEntries(Object.entries(m || {}).filter(([k, v]) => MUS[k] && (nn(v) || k === 'br' && v === 0)));
const cleanV = v => Object.fromEntries(Object.entries(v || {}).filter(([q]) => EQ[q]).map(([q, o]) => { const m = cleanM(o?.m); return [q, { ...(nn(o?.h) && { h: nn(o.h) }), ...(o?.u != null && { u: !!o.u }), ...(Object.keys(m).length && { m }) }]; }));
const cleanP = p => ({ ...((p?.body === 'f' || p?.body === 'm') && { body: p.body }), custom: Object.fromEntries(Object.entries(p?.custom || {}).map(([id, c]) => { const m = cleanM(c?.m), v = cleanV(c?.v); return [id, { n: str(c?.n, 80) || 'Exercise', m: Object.keys(m).length ? m : { ab: 100 }, v: Object.keys(v).length ? v : { ma: { h: 1 } }, u: !!c?.u, t: !!c?.t }]; })), ex: Object.fromEntries(Object.entries(p?.ex || {}).map(([id, o]) => [id, { v: cleanV(o?.v) }])) });
const others = () => Object.keys(soc.members).filter(u => u !== soc.me).sort((a, b) => (soc.members[a].j || 0) - (soc.members[b].j || 0));
const who = u => u === soc.me ? 'You' : str(soc.members[u]?.nick, 30) || (soc.prof[u]?.name || '').split(' ')[0] || 'Training partner';
// Profile picture: a small square JPEG kept as text in the settings (S.p.av) and in the member document, so it also shows without signal.
const avOk = v => typeof v === 'string' && v.length < 90000 && /^data:image\/jpeg;base64,[\w+/=]+$/.test(v) ? v : '';
const avOf = u => avOk(u === soc.me && !Object.values(soc.people).some(o => o.S === S) ? S.p.av : soc.members[u]?.av);
const face = (u, big) => { const a = avOf(u); return `<span class="face${big ? ' lg' : ''}">${a ? `<img src="${a}" alt="">` : esc((soc.prof[u]?.name || who(u))[0])}</span>`; };
const avPick = () => `<div class="wrap"><label class="btn">${S.p.av ? 'Change picture' : 'Add profile picture'}<input class="sr" type="file" accept="image/*" data-i="avpick"></label>${S.p.av ? '<button class="btn" data-a="avx">Remove</button>' : ''}</div>`;
// Move and zoom the photo inside the circle before it is saved. x and y are the middle of the circle in the photo, z is the zoom.
const avBox = o => { const s = Math.min(o.w, o.h) / o.z; o.x = Math.min(o.w - s / 2, Math.max(s / 2, o.x)); o.y = Math.min(o.h - s / 2, Math.max(s / 2, o.y)); return s; };
const avPaint = (c, n) => { const o = ui.av, s = avBox(o), x = c.getContext('2d'); c.width = c.height = n; x.fillStyle = '#fff'; x.fillRect(0, 0, n, n); x.imageSmoothingQuality = 'high'; x.drawImage(o.m, o.x - s / 2, o.y - s / 2, s, s, 0, 0, n, n); return c; };
const avDraw = () => { const c = $('#avc'); if (c && ui.av) avPaint(c, 560); };
const avSheet = () => ({ t: 'Profile picture', r: '<button class="btn go" data-a="avsave">Save</button>', b: `<canvas id="avc" role="img" aria-label="Your picture in a circle"></canvas><label class="f">Zoom<input type="range" id="avz" data-i="avz" min="1" max="5" step="0.01" value="${ui.av.z}"></label><p class="dim">Drag the picture to move it.</p>` });
{ const on = new Map(), at = e => [e.clientX, e.clientY], gap = () => { const [a, b] = [...on.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]); };
  const end = e => on.delete(e.pointerId);
  dlg.addEventListener('pointerdown', e => { if (e.target.id !== 'avc') return; if (on.size > 1) on.clear(); on.set(e.pointerId, at(e)); try { e.target.setPointerCapture(e.pointerId); } catch {} });
  dlg.addEventListener('pointermove', e => { const p = on.get(e.pointerId), o = ui.av, c = $('#avc'); if (!p || !o || !c) return; const was = on.size > 1 ? gap() : 0, k = avBox(o) / c.clientWidth / on.size; o.x -= (e.clientX - p[0]) * k; o.y -= (e.clientY - p[1]) * k; on.set(e.pointerId, at(e)); if (was) { o.z = Math.min(5, Math.max(1, o.z * gap() / was)); $('#avz').value = o.z; } avDraw(); });
  dlg.addEventListener('pointerup', end); dlg.addEventListener('pointercancel', end); }
const shared = u => u === soc.me ? S.p.share === false ? [] : done().filter(w => !w.hide) : as(u, done);
const talkOf = (u, id) => { const key = u + '~' + id, like = [], c = [], cl = {}; for (const by in soc.talk) { const o = soc.talk[by][key]; if (!o) continue; if (o.like) like.push(by); for (const k in o.cl || {}) if (o.cl[k]) (cl[k] ??= []).push(by); for (const m of Array.isArray(o.c) ? o.c : []) c.push({ by, id: str(m?.id, 40), t: nn(m?.t) || 0, x: str(m?.x), r: str(m?.r, 40) }); } c.sort((a, b) => a.t - b.t); for (const m of c) m.like = cl[m.id] || []; return { like, c }; };
const news = () => others().some(u => as(u, done).some(w => w.end > soc.seen) || Object.values(soc.talk[u] || {}).some(o => (nn(o.like) || 0) > soc.seen || (Array.isArray(o.c) ? o.c : []).some(m => (nn(m?.t) || 0) > soc.seen)));
let socT; const socChange = () => { clearTimeout(socT); socT = setTimeout(async () => { try { soc.prof = { ...soc.prof, ...await soc.user.profiles(Object.keys(soc.members)) }; } catch {} if (/INPUT|SELECT|TEXTAREA/.test(document.activeElement?.tagName) || $('#msg')?.value) { const l = $('#talk'); if (l) l.innerHTML = talkList(l.dataset.p, l.dataset.w); return; } if (sheets.at(-1)?.live) paint(1); else if (!sheets.length && !active()) { const y = $('#main').scrollTop; render(); $('#main').scrollTop = y; } else $('#tabs') && !sheets.length && ui.tab === 'social' && render(); }, 150); };

// Tells whether a shared copy is up to date: when the workout was changed, and whether it carries heart rate
const hrOut = w => S.p.hrs !== false ? hrOf(w) : null, mark = c => (c.u || 1) + (c.hr ? 'h' : ''), markOf = w => (w.u || 1) + (hrOut(w) ? 'h' : '');
function social(db, user, me, owner) {
  Object.assign(soc, { db, user, me, owner }); try { soc.seen = +localStorage.getItem('liftlog-soc') || Date.now(); } catch {}
  const subs = {}, dead = () => { soc.why = 'no'; socChange(); }, copy = d => JSON.parse(JSON.stringify(d.data()));
  const talkSub = u => db.collection(`talk/${u}/r`).onSnapshot(z => { if (u === me && soc.busy) return; soc.talk[u] = Object.fromEntries(z.docs.map(d => [d.id, copy(d)])); socChange(); }, dead);
  db.collection(`feed/${me}/w`).onSnapshot(z => { if (!z.metadata.fromCache) { soc.feed = Object.fromEntries(z.docs.map(d => [d.id, mark(d.data())])); shareOut(); } }, dead); talkSub(me);
  db.collection('members').onSnapshot(z => {
    soc.members = Object.fromEntries(z.docs.map(d => [d.id, copy(d)])); if (!z.metadata.fromCache) soc.known = 1;
    for (const u of others()) {
      const o = soc.people[u] ??= { S: { w: {}, p: {} }, memo: {}, rev: 1 }; o.S.p = cleanP(soc.members[u].p); o.S.p.body ??= owner ? 'f' : 'm'; o.memo = {}; o.rev++;
      if (!subs[u]) { subs[u] = 1; talkSub(u); db.collection(`feed/${u}/w`).onSnapshot(f => { o.S.w = Object.fromEntries(f.docs.map(d => [d.id, copy(d)]).filter(([, w]) => Array.isArray(w.x)).map(([id, w]) => [id, cleanW(id, w)])); o.memo = {}; o.rev++; o.ready = 1; socChange(); }, dead); }
    }
    socChange(); shareOut();
  }, dead);
}
// Bring the shared copies in line with your own log: new, changed, hidden and deleted workouts.
async function shareOut() {
  if (!soc.feed || !soc.known || soc.out || soc.why) return; soc.out = 1; const { db, me } = soc;
  try {
    const on = S.p.share !== false, ex = Object.fromEntries(Object.entries(S.p.ex || {}).filter(([, o]) => o.v).map(([id, o]) => [id, { v: o.v }])), m = JSON.parse(JSON.stringify({ j: soc.members[me]?.j || Date.now(), share: on, nick: S.p.nick || '', ...(avOk(S.p.av) && { av: S.p.av }), p: { custom: S.p.custom || {}, ex, body: bodyOf() } }));
    if (flat(m) !== flat(soc.members[me])) { await db.doc('members/' + me).set(m); soc.members[me] = m; }
    for (const w of done()) if (on && !w.hide && soc.feed[w.id] !== markOf(w)) { const c = JSON.parse(JSON.stringify({ t: w.t, end: w.end, name: w.name || '', o: w.o || '', ph: phOf(w), day: w.day || [], u: w.u || 1, ...(hrOut(w) && { hr: hrOut(w) }), x: w.x.map(({ e, q, o, s, ss }) => ({ e, q, o: o || '', ...(ss && { ss }), s: s.filter(z => z.d) })) })); await db.doc(`feed/${me}/w/${w.id}`).set(c); soc.feed[w.id] = mark(c); }
    for (const id of Object.keys(soc.feed)) { const w = S.w[id]; if (!w?.end || w.hide || !on) { await db.doc(`feed/${me}/w/${id}`).delete(); delete soc.feed[id]; } }
  } catch (e) { if (e?.code === 'invalid_argument') { soc.why = 'no'; socChange(); } else setTimeout(shareOut, 20000); }
  soc.out = 0;
}
let sayQ = Promise.resolve();
function say(u, id, f) {
  const key = u + '~' + id, mine = soc.talk[soc.me] ??= {}, old = mine[key], o = JSON.parse(JSON.stringify(old || {})); f(o); mine[key] = o; soc.busy = 1;
  const y = $('#main').scrollTop; if (sheets.length) paint(1); else { render(); $('#main').scrollTop = y; }
  sayQ = sayQ.then(() => soc.db.doc(`talk/${soc.me}/r/${key}`).set(o)).catch(() => { if (old) mine[key] = old; else delete mine[key]; toast('That was not sent. Try again when you have signal.'); if (sheets.length) paint(1); else render(); }).finally(() => { soc.busy = 0; });
}
const HEART = '<svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"><path d="M12 20.500S3.500 15.300 3.500 9.300A4.700 4.700 0 0 1 12 6.500a4.700 4.700 0 0 1 8.500 2.800c0 6-8.500 11.200-8.500 11.200z" fill="var(--hf,none)" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>', BUBBLE = '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M12 4a8 8 0 1 1-3.600 15.100L4 20l1-4.200A8 8 0 0 1 12 4z"/></svg>';
const names = a => kindTxt([...a].sort((x, y) => (y === soc.me) - (x === soc.me)).map(u => esc(who(u))));
const reactions = (u, id) => { const t = talkOf(u, id), on = t.like.includes(soc.me), at = `data-p="${esc(u)}" data-w="${id}"`; return `<div class="rx"><button data-a="like" ${at} aria-pressed="${on}" aria-label="Like, ${t.like.length}">${HEART}${t.like.length || ''}</button><button data-a="talk" ${at} data-f="1" aria-label="Comment, ${t.c.length}">${BUBBLE}${t.c.length || ''}</button></div>${t.like.length ? `<p class="sm lk">${t.like.slice(0, 2).map(u => face(u)).join('')}Liked by ${names(t.like).replace('You', 'you')}</p>` : ''}`; };
const agoS = t => { const m = Math.max(0, Math.floor((Date.now() - t) / 6e4)); return m < 1 ? 'now' : m < 60 ? m + 'm' : m < 1440 ? Math.floor(m / 60) + 'h' : m < 10080 ? Math.floor(m / 1440) + 'd' : Math.floor(m / 10080) + 'w'; };
// Under a workout: only the latest comment, and a line that opens the comments page ready to write.
const lastSaid = (u, id) => { const m = talkOf(u, id).c.at(-1), at = `data-p="${esc(u)}" data-w="${id}"`, on = m?.like.includes(soc.me); return m ? `<div class="ls"><div class="msg"><button class="mo2" data-a="talk" ${at}>${face(m.by)}<span><b>${esc(who(m.by))}</b> <span class="sm dim">${agoS(m.t)}</span><span class="tn">${esc(m.x)}</span></span></button><button class="ml" data-a="clike" ${at} data-c="${esc(m.id)}" aria-pressed="${on}" aria-label="Like this comment, ${m.like.length}">${HEART}${m.like.length || ''}</button></div></div>` : ''; };
// One comment on the comments page: with like, reply and, for your own, delete. Replies stand under the comment they answer.
const note1 = (m, u, id, root) => { const at = `data-p="${esc(u)}" data-w="${id}" data-c="${esc(m.id)}"`, on = m.like.includes(soc.me); return `<div class="msg${root ? ' re' : ''}">${face(m.by)}<div><b>${esc(who(m.by))}</b> <span class="sm dim">${agoS(m.t)}</span><p>${esc(m.x)}</p><div class="ma"><button data-a="reply" data-c="${esc(root || m.id)}" data-n="${esc(who(m.by))}">Reply</button>${m.by === soc.me ? `<button data-a="unsay" ${at}>Delete</button>` : ''}</div></div><button class="ml" data-a="clike" ${at} aria-pressed="${on}" aria-label="Like this comment, ${m.like.length}">${HEART}${m.like.length || ''}</button></div>`; };
const talkList = (u, id) => { const c = talkOf(u, id).c, has = new Set(c.filter(m => !m.r).map(m => m.id)); return c.filter(m => !m.r || !has.has(m.r)).map(m => note1(m, u, id) + c.filter(z => z.r === m.id && has.has(m.id)).map(z => note1(z, u, id, m.id)).join('')).join('') || '<p class="dim">No comments yet.</p>'; };
const talkBox = (u, id) => `<section class="sec"><h3>Comments</h3>${reactions(u, id)}${lastSaid(u, id)}</section>`;
const SENDI = '<path stroke-width="2.2" d="M12 19V5.500M6 11l6-6 6 6"/>';
const live = f => Object.assign(f, { live: 1 });
const talkSheet = (u, id) => live(() => { const w = as(u, () => S.w[id]), t = talkOf(u, id), at = `data-p="${esc(u)}" data-w="${id}"`, on = t.like.includes(soc.me); if (!w) return { t: 'Comments', b: '' }; return { t: 'Comments',
  b: `<div class="per">${face(u)}<span><b>${esc(who(u))}</b><small>${dt(w.t, { weekday: 'long', day: 'numeric', month: 'long' })}</small></span></div><button class="tw" data-a="view" ${at}><span><b>${esc(as(u, () => wname(w)))}</b>${w.o ? `<span class="tn">${esc(w.o)}</span>` : ''}</span>${svg('<path d="M9 5l7 7-7 7"/>')}</button>
  <div class="tl"><button data-a="like" ${at} aria-pressed="${on}" aria-label="Like">${HEART}</button><span class="dim">${pl(t.like.length, 'like')}</span><span class="dim">${pl(t.c.length, 'comment')}</span></div><div id="talk" ${at}>${talkList(u, id)}</div>`,
  f: `<div class="cb"><p id="ret" class="sm dim" ${ui.re?.w === id ? '' : 'hidden'}><span>Replying to ${esc(ui.re?.n || '')}</span><button data-a="unreply" aria-label="Stop replying">${svg('<path d="M8 8l8 8M16 8l-8 8"/>')}</button></p><div class="row"><input id="msg" maxlength="300" placeholder="Add a comment…" aria-label="Add a comment" autocomplete="off" enterkeyhint="send"><button data-a="send" ${at} aria-label="Send">${svg(SENDI)}</button></div></div>` }; });
const scard = (u, w) => as(u, () => {
  const xs = w.x.filter(x => work(x).length), rs = recsOf(w.id), top3 = share(w).slice(0, 3), at = `data-p="${esc(u)}" data-w="${w.id}"`;
  const list = `<div class="xs">${xs.slice(0, 3).map(x => { const r = rs.find(z => z.e === x.e && z.q === x.q); return `<button data-a="pex" data-p="${esc(u)}" data-e="${esc(x.e)}" data-q="${x.q}">${thumb(x.e, x.q)}<span><b>${esc(X(x.e).n)}</b><small>${pl(work(x).length, 'set')}, ${low(x.q)}, best ${setTxt(x.e, x.q, best({ s: work(x) }))}</small>${r ? `<small class="pr">${CUP}${setTxt(r.e, r.q, r.s)}, ${kindTxt(r.kinds)}</small>` : ''}</span></button>`; }).join('')}${xs.length > 3 ? `<button class="lnk" data-a="view" ${at}>See ${pl(xs.length - 3, 'more exercise')}</button>` : ''}</div>`;
  return `<article class="card"><button class="per" data-a="prof" data-p="${esc(u)}">${face(u)}<span><b>${esc(who(u))}</b><small>${dt(w.t)}, ${new Date(w.t).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}</small></span></button><button class="hd" data-a="view" ${at}><h2>${esc(w.name || autoName(w))}</h2></button>${w.o ? `<p class="o">${esc(w.o)}</p>` : ''}${facts(w)}${phOf(w).length ? gallery(w, u, `data-a="view" ${at}`, [list, `<h3>Muscles</h3>${muscles(w)}`]) : list + `<div class="mini">${fig(rel(hit([w])))}<p>${top3.map(([k, v]) => `<b>${MUS[k]}</b> ${Math.round(v)}%`).join('<br>')}</p></div>`}${reactions(u, w.id)}${lastSaid(u, w.id)}</article>`;
});
const weekOf = u => as(u, () => { const ws = shared(u).filter(w => w.t >= week0(Date.now())); return [ws.length, sum(ws.map(wsets)), sum(ws.map(wvol)), sum(ws.map(w => recsOf(w.id).length))]; });
function socialTab() {
  const wrap = b => `<div class="feed"><div class="in stack"><h1>Social</h1>${b}</div></div>`;
  if (!soc.me) return wrap(`<div class="card"><p>Connecting…</p></div>`);
  if (soc.why === 'no') return wrap('<div class="card"><p>Lift Log could not save online. Log out in settings and log in again.</p></div>');
  const o = others(), all_ = [soc.me, ...o], items = all_.flatMap(u => shared(u).map(w => ({ u, w }))).sort((a, b) => b.w.t - a.w.t), n = ui.sn || 10;
  const invite = '<div class="card"><h2>Train together</h2><p>When the other person has joined with their invite code, you see each other\'s workouts, records and progress here.</p></div>';
  const wk = o.length ? all_.map(u => [u, weekOf(u)]) : [], M = ['Workouts', 'Sets', 'Weight lifted', 'Records'];
  return wrap(`${o.length ? `<div class="card"><h2>This week</h2>${M.map((m, i) => { const mx = Math.max(...wk.map(x => x[1][i])) || 1; return `<div class="vs"><span>${m}</span>${wk.map(([u, v]) => `<div><small>${esc(who(u))}</small><i class="${u === soc.me ? 'me' : ''}" style="width:${100 * v[i] / mx}%${v[i] ? '' : ';min-width:0'}"></i><b class="num">${i === 2 ? nf(v[i], 0) + ' kg' : v[i]}</b></div>`).join('')}</div>`; }).join('')}<div class="wrap">${o.map(u => `<button class="btn" data-a="prof" data-p="${esc(u)}">See ${esc(who(u))}'s progress</button>`).join('')}</div>${o.filter(u => soc.members[u].share === false).map(u => `<p class="sm dim">${esc(who(u))} is not sharing workouts right now.</p>`).join('')}</div>` : soc.owner ? invite : ''}
  ${S.p.share === false ? '<div class="card"><p>You are not sharing your workouts. You can turn it on in settings.</p></div>' : ''}
  ${items.slice(0, n).map(x => scard(x.u, x.w)).join('') || '<p>Finished workouts show up here.</p>'}${items.length > n ? '<button class="btn" data-a="smore">Show older</button>' : ''}`);
}
const profSheet = u => live(() => as(u, () => {
  const all_ = shared(u), h = hit(all_.filter(w => w.t >= Date.now() - 28 * DAY)), mx = Math.max(...Object.values(h), 0) || 1, r = Object.entries(h).sort((a, b) => b[1] - a[1]).slice(0, 8), tot = sum(Object.values(h)) || 1, ts = trends(0).sort((a, b) => b.pct - a.pct), rc = records().slice(0, 6), P = `data-p="${esc(u)}"`;
  return { t: u === soc.me ? 'Your profile' : esc(who(u)), b: `<div class="row">${face(u, 1)}<div><h1>${u === soc.me ? 'You' : esc(soc.prof[u]?.name || who(u))}</h1><p class="dim">${pl(all_.length, 'workout')}${all_.length ? ', last ' + ago(all_.at(-1).t) : ''}</p></div></div>${u === soc.me ? avPick() : ''}
  ${all_.length ? `<h2>Last 4 weeks</h2>${fig(rel(h))}<div>${r.map(([k, v]) => `<div class="bar"><span>${MUS[k]}</span><i style="width:${100 * v / mx}%"></i><b class="num">${nf(100 * v / tot)}%</b></div>`).join('')}</div>
  <section class="sec"><h2>Progress</h2>${ts.length ? `<div>${ts.slice(0, 12).map(t => `<button class="li" style="width:100%;text-align:left" data-a="pex" ${P} data-e="${esc(t.id)}" data-q="${t.q}">${pic(t.id, t.q)}<span>${vname(t.id, t.q)}</span>${chg(t.pct)}</button>`).join('')}</div><p class="sm dim">Estimated one-rep max, first workouts compared with the latest ones.</p>` : '<p>Shows up after an exercise has been done three times over two weeks.</p>'}</section>
  ${rc.length ? `<section class="sec"><h2 class="hc">${CUP}Latest records</h2><div>${rc.map(x => `<button class="li" style="width:100%;text-align:left" data-a="pex" ${P} data-e="${esc(x.id)}" data-q="${x.q}">${pic(x.id, x.q)}<span>${vname(x.id, x.q)}<br><span class="sm dim">${dt(x.t)}, ${kindTxt(x.kinds)}</span></span><b class="num">${setTxt(x.id, x.q, x.s)}</b></button>`).join('')}</div></section>` : ''}
  <section class="sec"><h2>Workouts</h2><div>${[...all_].reverse().slice(0, 25).map(w => histRow(w, u)).join('')}</div></section>` : '<p>No shared workouts yet.</p>'}` };
}));
/* ---------- import from Hevy ---------- */
const norm = s => s.toLowerCase().replace(/\(.*?\)/g, ' ').replace(/[^\p{L}\p{N}]+/gu, ' ').trim().split(' ').map(w => w.length > 3 && !/ss$/.test(w) ? w.replace(/s$/, '') : w).join(' ');
const guess = n => { n = n.toLowerCase(); for (const [r, k] of [[/tricep/, 'tr'], [/wrist|forearm|grip/, 'fo'], [/leg curl|hamstring|nordic/, 'ha'], [/calf|calves/, 'ca'], [/curl|bicep/, 'bi'], [/rear delt/, 'rd'], [/lateral|side raise/, 'sd'], [/shoulder|overhead|military/, 'fd'], [/chest|bench|fly|push.?up/, 'ch'], [/pull.?down|pull.?up|lat /, 'la'], [/shrug|trap(?!.?bar)/, 'tp'], [/row/, 'ub'], [/glute|hip|bridge/, 'gl'], [/deadlift/, 'ha'], [/squat|leg|lunge|quad/, 'qu'], [/crunch|ab |abs|core|plank|sit.?up|twist|knee raise/, 'ab'], [/back|hyper/, 'lb']]) if (r.test(n)) return k; return ''; };
const csv = t => { t = t.replace(/^\uFEFF/, ''); const h = t.split('\n')[0], sep = h.split(';').length > h.split(',').length ? ';' : ',', out = [[]]; let c = '', q = false; for (let i = 0; i < t.length; i++) { const ch = t[i]; if (q) { if (ch === '"') { if (t[i + 1] === '"') { c += '"'; i++; } else q = false; } else c += ch; } else if (ch === '"') q = true; else if (ch === sep) { out.at(-1).push(c); c = ''; } else if (ch === '\n') { out.at(-1).push(c.replace(/\r$/, '')); c = ''; out.push([]); } else c += ch; } if (c || out.at(-1).length) out.at(-1).push(c); const [hd, ...rows] = out.filter(r => r.length > 1); return rows.map(r => Object.fromEntries(hd.map((k, i) => [k.trim(), r[i] ?? '']))); };
const when = s => { const m = /(\d{1,2})\.?\s+(\p{L}{3})\p{L}*\.?\s+(\d{4}),?\s+(\d{1,2}):(\d{2})\s*([AP]M)?/iu.exec(s); if (m) { const mo = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'].indexOf({ mai: 'may', okt: 'oct', des: 'dec' }[m[2].toLowerCase()] || m[2].toLowerCase()); let h = +m[4]; if (m[6]) h = h % 12 + (/p/i.test(m[6]) ? 12 : 0); return mo < 0 ? NaN : new Date(+m[3], mo, +m[1], h, +m[5]).getTime(); } return new Date(s.trim().replace(' ', 'T')).getTime(); };
function match(title, hint = '') {
  const n = norm(title + (hint === 'preacher' ? ' preacher' : '')), par = (/\(([^)]*)\)/.exec(title)?.[1] || title).toLowerCase(); let b = null, bs = 0;
  for (const e of all()) for (const a of [e.n, ...e.al]) { const m = norm(a), s = m === n ? 1 : (() => { const A = new Set(m.split(' ')), B = new Set(n.split(' ')), i = [...A].filter(x => B.has(x)).length; return .95 * i / (A.size + B.size - i); })(); if (s > bs) { bs = s; b = e; } }
  const ok = bs >= .7, q = hint === 'smith' ? 'sm' : hint === 'ez' ? 'ez' : /smith/.test(par) ? 'sm' : /trap|hex/.test(par) ? 'tb' : /ez/.test(par) ? 'ez' : /barbell/.test(par) ? 'bb' : /dumbbell/.test(par) ? 'db' : /kettle/.test(par) ? 'kb' : /cable/.test(par) ? 'cb' : /band|assist/.test(par) ? 'bd' : /machine|pec deck/.test(par) ? 'ma' : /weighted|bodyweight/.test(par) ? 'bw' : ok ? Object.keys(b.v)[0] : 'ma';
  if (ok && /^seated(row|ma)$/.test(b.id)) return q === 'ma' ? { e: 'seatedma', q, m: 'ub', sure: bs === 1 } : { e: 'seatedrow', q: /wide|bar/i.test(title) ? 'wb' : 'vg', m: 'ub', sure: bs === 1 };
  if (ok && ROBA[b.id] && (q === 'cb' || !b.v[q])) return { e: b.id, q: b.id === 'ohtri' || /rope/i.test(title) ? 'rp' : 'ba', m: guess(title) || 'la', sure: bs === 1 };
  return { e: ok ? b.id : '', q, m: guess(title) || 'ch', sure: bs === 1 };
}
function readHevy(text) {
  const rows = csv(text); if (!rows.length || !('exercise_title' in rows[0])) throw 0;
  const W = {}, T = {};
  for (const r of rows) {
    const t = when(r.start_time); if (!t) continue; const id = 'h' + t, w = W[id] ??= { id, t, end: when(r.end_time) || t + 36e5, name: r.title, ...(r.description && { o: r.description }), x: [] }, nt = r.exercise_notes || '', hint = (/smith/i.test(nt) && !/smith/i.test(r.exercise_title) ? 'smith' : /\bez\b/i.test(nt) ? 'ez' : /preacher/i.test(nt) && !/preacher/i.test(r.exercise_title) ? 'preacher' : ''), key = r.exercise_title + (hint ? ', noted as ' + { smith: 'Smith machine', ez: 'EZ bar' , preacher: 'preacher' }[hint] : '');
    const reps = num(r.reps), sec = num(r.duration_seconds), kg = 'weight_kg' in r ? num(r.weight_kg) : num(r.weight_lbs) == null ? null : Math.round(num(r.weight_lbs) * 4.5359237) / 10;
    if (!reps && !sec) continue; let x = w.x.at(-1); if (!x || x.h !== key) w.x.push(x = { h: key, s: [], ...(nt && { o: nt }) });
    x.s.push({ k: kg, r: reps || 0, sec, d: 1, ...(/warm/i.test(r.set_type) && { w: 1 }), ...(/fail/i.test(r.set_type) && { y: 'f' }), ...(/drop/i.test(r.set_type) && { y: 'd' }) }); (T[key] ??= { n: 0, ...match(r.exercise_title, hint), rp: 0, mx: 0 }).n++; if (reps) T[key].rp++; T[key].mx = Math.max(T[key].mx, kg || 0);
  }
  return { W, T, half: Object.values(T).some(o => o.q === 'db' && o.mx >= 50) };
}
const impSheet = () => { const { W, T } = ui.imp, n = Object.keys(W).filter(i => !S.w[i]).length, names = Object.keys(T).sort((a, b) => T[a].sure - T[b].sure || T[b].n - T[a].n), opts = [...all()].sort((a, b) => a.n.localeCompare(b.n)); return { t: 'Check the import', b: `<p>${pl(n, 'new workout')} with ${pl(names.length, 'exercise')}. The ones the app was unsure about come first. Change anything that looks wrong.</p><label class="chk"><input type="checkbox" id="half" data-i="half" ${ui.imp.half ? 'checked' : ''}><span>Dumbbell weights in this file are both dumbbells added together<br><span class="sm dim" style="font-weight:400">60 kg is then saved as 30 kg per dumbbell</span></span></label><button class="btn go big" data-a="impgo" ${n ? '' : 'disabled'}>Import ${pl(n, 'workout')}</button><div>${names.map((h, i) => { const o = T[h]; return `<div class="map"><b>${esc(h)} <span class="sm dim">${pl(o.n, 'set')}</span></b><div class="row"><select class="grow" id="im-${i}" data-i="im" data-f="e" data-h="${esc(h)}" aria-label="Exercise for ${esc(h)}"><option value="">Add as new exercise</option>${opts.map(e => `<option value="${esc(e.id)}" ${e.id === o.e ? 'selected' : ''}>${esc(e.n)}</option>`).join('')}</select><select class="grow" id="iq-${i}" data-i="im" data-f="q" data-h="${esc(h)}" aria-label="Equipment for ${esc(h)}">${Object.entries(EQ).map(([k, x]) => `<option value="${k}" ${k === o.q ? 'selected' : ''}>${x}</option>`).join('')}</select></div>${o.e ? '' : `<select id="iu-${i}" data-i="im" data-f="m" data-h="${esc(h)}" aria-label="Main muscle for ${esc(h)}">${Object.entries(MUS).map(([k, x]) => `<option value="${k}" ${k === o.m ? 'selected' : ''}>Main muscle: ${x}</option>`).join('')}</select>`}</div>`; }).join('')}</div>` }; };
function doImport() {
  const { W, T, half } = ui.imp; let n = 0;
  for (const h in T) { const o = T[h]; if (!o.e) { o.e = 'c' + uid(); (S.p.custom ??= {})[o.e] = { n: h.replace(/\s*\(.*\)/, ''), m: { [o.m]: 100 }, v: { [o.q]: { h: o.q === 'db' ? 2 : 1 } }, u: /single|one.?(arm|leg)/i.test(h), t: !o.rp }; } else if (!X(o.e).v[o.q]) setV(o.e, o.q, { h: o.q === 'db' ? 2 : 1 }); rev++; }
  touch('prefs');
  for (const id in W) if (!S.w[id] && W[id].x.length) { const w = W[id]; w.x = w.x.map(x => { const o = T[x.h], tm = X(o.e).t; const hv = half && o.q === 'db' && X(o.e).v.db.h === 2; return { e: o.e, q: o.q, ...(x.o && { o: x.o }), s: x.s.map(({ sec, ...s }) => ({ ...s, k: /assist/i.test(x.h) ? null : hv && s.k ? s.k / 2 : s.k, r: tm ? sec || s.r : s.r })).filter(s => s.r) }; }).filter(x => x.s.length); if (w.x.length) { S.w[id] = w; touch(id); n++; } }
  ui.imp = null; writeLS(); sheets = []; ui.tab = 'stats'; ui.mu = 'all'; paint(); render(); $('#main').scrollTop = 0; toast(pl(n, 'workout') + ' imported');
}

/* ---------- clock ---------- */
setInterval(() => { const w = active(), el = $('#main #el'); if (el && w && ui.tab === 'train') el.textContent = clock((Date.now() - w.t) / 1000); }, 1000);

/* ---------- record animation: a trophy pops up, then opens to show what you beat ---------- */
let prT = [], prX = null;
const hush = x => { if (x && x !== prX) return; prT.forEach(clearTimeout); prT = []; prX = null; $('#pr').className = ''; };
function cheer(x, list) {
  hush(); window.liftlogBuzz?.('pr'); prX = x; const el = $('#pr'), at = (f, t) => prT.push(setTimeout(f, t)), line = o => { $('#prk').textContent = o.k[0].toUpperCase() + o.k.slice(1) + ', ' + markTxt(o); };
  $('#prt').innerHTML = thumb(x.e, x.q); $('#prn').textContent = X(x.e).n; line(list[0]); void el.offsetWidth; el.className = 'pop'; at(() => el.className = 'pop open', 650);
  const step = 1700; list.slice(1).forEach((o, i) => at(() => { line(o); const k = $('#prk'); k.classList.remove('sw'); void k.offsetWidth; k.classList.add('sw'); }, 650 + step * (i + 1)));
  const end = 650 + Math.max(2600, step * list.length + 500); at(() => el.className = 'pop', end); at(() => el.className = 'pop out', end + 320); at(() => hush(), end + 700);
}

/* ---------- actions ---------- */
// In a superset: after a tick, show the next set of the next exercise in it, if it is not on the screen already
const nextUp = (w, i) => { const sn = supers(w.x), g = sn(w.x[i]); if (g < 0) return; const n = w.x.length; for (let t = 1; t < n; t++) { const k = (i + t) % n; if (sn(w.x[k]) !== g) continue; const j = w.x[k].s.findIndex(s => !s.d); if (j < 0) continue; const el = $(`#i${k}-${j}-r`)?.closest('.set'); if (!el) return; const r = el.getBoundingClientRect(), top = $('.wt')?.getBoundingClientRect().bottom || 0, low = $('nav').getBoundingClientRect().top; if (r.top < top || r.bottom > low) el.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); return; } };
const redraw = () => ui.edit ? paint(1) : render();
const leaveEdit = () => { const w = S.w[ui.edit]; ui.edit = null; if (w) { w.x = w.x.map(x => ({ ...x, s: x.s.filter(s => s.d) })).filter(x => x.s.length); tidy(w); touch(w.id); } };
const begin = x => { const w = { id: uid(), t: Date.now(), end: null, day: ui.sel, taken: [], x: x || [] }; S.w[w.id] = w; touch(w.id); ui.sel = []; ui.tab = 'train'; return w; };
const A = {
  tab: d => { if (d.k === 'social') { soc.seen = Date.now(); try { localStorage.setItem('liftlog-soc', soc.seen); } catch {} } if (sheets.length) { if (ui.edit) leaveEdit(); sheets = []; paint(); } ui.tab = d.k; try { localStorage.setItem('liftlog-tab', d.k); } catch {} render(); $('#main').scrollTop = 0; },
  gmopen: () => open(gmSheet),
  gmsave: async b => { const k = $('#gmk').value.trim(), say = x => { const p = $('#gme'); if (p) p.textContent = x; else toast(x); }; if (!k) return say('Paste the key first.'); b.disabled = true; say('');
    try { await window.liftlogGarmin('connect', { key: k }); $('#gmk') && ($('#gmk').value = ''); S.p.gm = 1; S.gm = {}; touch('prefs'); if ($('#gmf')) paint(); toast('Connected to Garmin'); A.gmnow({}, null); } catch (e) { b.disabled = false; say(e?.say || 'No connection. Try again when you have signal.'); } },
  gmnow: async (d, b) => { if (b) { b.disabled = true; b.textContent = 'Asking Garmin…'; } try { const n = await gmSync(1); toast(n ? `Heart rate added to ${pl(n, 'workout')}` : n === null ? 'Try again in a moment' : 'Nothing new from Garmin yet'); } catch (e) { toast(e?.say || 'No connection. Try again when you have signal.'); } if (sheets.at(-1) === gmSheet) paint(1); },
  gmoff: async (d, b) => { b.disabled = true; try { await window.liftlogGarmin('off'); delete S.p.gm; S.gm = {}; touch('prefs'); paint(); toast('Disconnected. Heart rate already on your workouts stays.'); } catch (e) { b.disabled = false; toast(e?.say || 'No connection. Try again when you have signal.'); } },
  pwopen: async () => { if (active()) return toast('Finish your workout first'); open(pwSheet(await window.liftlogAccount.email())); },
  pwsave: async b => { const v = ui.pw(), say = t => { const p = $('#pwe'); if (p) p.textContent = t; else toast(t); }; if (v.length < 10) return say('Use at least 10 characters.'); b.disabled = true; say('');
    try { await flush(); const ok = await window.liftlogAccount.change(v); if ($('#pwf')) back(); toast(ok ? 'Password changed' : 'Password changed. Log in again with the new one.'); } catch (e) { b.disabled = false; say(e?.say || 'No connection. Try again when you have signal.'); } },
  rcopen: async () => { const o = {}; ui.rc = o; open(rcSheet(o)); try { o.made = await window.liftlogAccount.status(); if (ui.rc === o && !o.code && $('[data-a=rcmake]')) paint(1); } catch {} },
  rcmake: async (d, b) => { const o = ui.rc; b.disabled = true; try { o.code = await window.liftlogAccount.code(); if ($('[data-a=rcmake]')) paint(); } catch (e) { b.disabled = false; toast(e?.say || 'No connection. Try again when you have signal.'); } },
  rccopy: async d => { try { await navigator.clipboard.writeText(d.c); toast('Code copied'); } catch { toast('Hold your finger on the code to copy it'); } },
  logout: async () => { if (active()) return toast('Finish your workout first'); await flush(); await sendPhotos(); if (Object.values(S.up || {}).includes(1) || Object.keys(S.dirty).length + Object.keys(S.del).length) return toast('Not everything is saved online yet. Try again when you have signal.'); await window.liftlogLogout(); },
  plan: d => { ui.plan = ui.plan === d.p ? null : d.p; ui.sel = []; render(); },
  pnew: () => { if (!ui.pd || ui.pd.id) ui.pd = { n: '', x: [] }; open(planSheet); },
  pedit: d => { const p = planOf(d.p); if (!p) return; ui.pd = { id: p.id, n: p.n, x: structuredClone(p.x.filter(o => o.c.length)) }; open(planSheet); },
  pfrom: d => { const w = S.w[d.w]; ui.pd = { n: w.name || autoName(w), x: [...new Set(w.x.map(x => x.e))].filter(known).map(e => ({ c: [e], sets: sum(w.x.filter(x => x.e === e).map(x => work(x).length)) || undefined, wu: sum(w.x.filter(x => x.e === e).map(x => x.s.filter(s => s.d && s.w).length)), ...(g => g && { ss: g })(w.x.find(x => x.e === e && x.ss)?.ss) })) }; open(planSheet); },
  padd: () => { ui.pr = null; ui.pq = ui.pm = ''; open(padSheet); },
  prep: d => { ui.pr = +d.i; ui.pq = ui.pm = ''; open(padSheet); },
  ptog: d => { if (ui.pr != null) { const { tip, ...o } = ui.pd.x[ui.pr]; ui.pd.x[ui.pr] = { ...o, c: [d.e] }; ui.pr = null; back(); return; } const i = inPlan(d.e); if (i >= 0) ui.pd.x.splice(i, 1); else ui.pd.x.push({ c: [d.e] }); $('#pal').innerHTML = padList(); },
  pwu: d => { const o = ui.pd.x[d.i]; o.wu = Math.min(5, Math.max(0, planW(o) + +d.by)); paint(1); },
  pset: d => { const o = ui.pd.x[d.i]; o.sets = Math.min(20, Math.max(1, planN(o) + +d.by)); paint(1); },
  prm: d => { const l = ui.pd.x, [o] = l.splice(+d.i, 1); paint(1); toast('Exercise removed', 'Undo', () => { l.splice(+d.i, 0, o); if (ui.pd?.x === l) paint(1); }); },
  pmenu: (d, b) => { const l = ui.pd.x, it = (a, t, p, more = '') => `<button data-a="${a}" data-k="p" data-i="${d.i}" ${more}>${svg(p)}${t}</button>`; openMenu(b, (l.length > 1 ? it('order', 'Reorder exercises', ORD) : '') + it('prep', 'Replace exercise', SWP) + (supers(l)(l[d.i]) >= 0 ? it('ssout', 'Remove from superset', LINK) : l.length > 1 ? it('ssadd', 'Add to superset', LINK) : '') + it('prm', 'Remove exercise', '<path d="M6 6l12 12M18 6 6 18"/>', 'class="bad"')); },
  order: d => open(ordSheet(d.k)),
  ordrm: d => { const l = ssList(d.k), w = d.k === 'p' ? null : cur(), [x] = l.splice(+d.i, 1), say = () => { if (w) touch(w.id); if (sheets.length) paint(1); else render(); }; say(); toast('Exercise removed', 'Undo', () => { l.splice(+d.i, 0, x); say(); }); },
  psave: () => { const d = ui.pd, n = d.n.trim(); if (!n) { toast('Give the workout a name'); $('#pn').focus(); return; } const p = { id: d.id || 'p' + uid(), n, day: dayFor(d.x), x: d.x.map(({ n, tip, ...o }) => { const t = pinOf({ n, tip }); return t ? { ...o, n: t } : o; }) }, l = Array.isArray(S.p.plans) ? S.p.plans : []; S.p.plans = l.some(o => o?.id === p.id) ? l.map(o => o?.id === p.id ? p : o) : [...l, p]; touch('prefs'); ui.pd = null; ui.plan = active() ? null : p.id; ui.sel = []; ui.tab = 'train'; closeAll(); $('#main').scrollTop = 0; toast('Workout saved'); },
  pdel: () => { const l = S.p.plans, i = l.findIndex(o => o?.id === ui.pd.id), o = l[i]; S.p.plans = l.filter(x => x !== o); touch('prefs'); ui.pd = ui.plan = null; closeAll(); toast(str(o?.n, 40) + ' deleted', 'Undo', () => { S.p.plans = [...S.p.plans.slice(0, i), o, ...S.p.plans.slice(i)]; touch('prefs'); render(); }); },
  start: () => { const p = plans().find(p => p.id === ui.plan); ui.plan = null; if (p) { ui.sel = [...(p.day || [])]; const w = begin(); w.plan = p.id; w.name = p.n; p.x.forEach((o, i) => { if (!o.c.length) return; const u = usual(o), x = newEntry(u.e, u.q, w); x.s = fitS(x.s, o); w.x.push({ ...x, alt: p.id + ':' + i, ...(o.ss && { ss: o.ss }) }); }); touch(w.id); render(); $('#main').scrollTop = 0; return; } begin(); render(); $('#main').scrollTop = 0; open(picker); },
  alt: d => { const w = cur(), i = +d.i, x = w.x[i], [e, q0] = d.c.split('|'); if (x.e === e) { if (q0) A.eq({ i, q: q0 }); return; } const u = usual({ c: [d.c] }), n = { ...newEntry(u.e, u.q, w), alt: x.alt, ...(x.ss && { ss: x.ss }) }; n.s = fitS(n.s, slot(x)); if (x.s.some(s => s.d)) { x.s = x.s.filter(s => s.d); delete x.alt; w.x.splice(i + 1, 0, n); } else w.x[i] = n; touch(w.id); redraw(); }, add: () => open(picker),
  taken: d => { const w = cur(); w.taken ??= []; w.taken = w.taken.includes(d.q) ? w.taken.filter(q => q !== d.q) : [...w.taken, d.q]; touch(w.id); paint(1); },
  strpick: () => { ui.sq = ui.sm = ''; open(() => ({ t: 'Stretching', b: strBox(e => `data-a="choose" data-e="${esc(e.id)}" data-q="bw" data-up="1"`) })); },
  choose: d => { const w = cur(), va = sg?.pick.find(o => o.va); if (va) { S.p.skip ??= {}; if (va.e.id === d.e) delete S.p.skip[d.e]; else S.p.skip[va.e.id] = (S.p.skip[va.e.id] || 0) + 1; touch('prefs'); } w.x.push(newEntry(d.e, d.q, w)); touch(w.id); if (d.up) sheets.pop(); back(); if (!ui.edit) $('#main').scrollTop = w.x.length > 1 ? 1e6 : 0; else dlg.scrollTop = 1e6; },
  eq: d => { const w = cur(), x = w.x[d.i]; if (x.q === d.q) return; const n = newEntry(x.e, d.q, w), tk = x.s.filter(s => s.d); n.s = fitS(n.s, slot(x)); x.q = d.q; x.s = tk.length ? [...tk, ...n.s.slice(tk.length)] : n.s; touch(w.id); redraw(); },
  eqadd: d => open(eqSheet(cur().x[d.i].e, d.i)), exeqadd: d => open(eqSheet(d.e)),
  eqnew: d => { setV(d.e, d.q, { h: d.q === 'db' ? 2 : 1 }); if (ui.ex) ui.ex.q = d.q; if (d.then !== '') A.eq({ i: d.then, q: d.q }); back(); },
  warm: (d, b) => { const l = cur().x[d.x].s, k = kindOf(l[d.j]), at = `data-x="${d.x}" data-j="${d.j}"`; openMenu(b, Object.entries(KIND).map(([c, [t, sub]]) => `<button data-a="kind" ${at} data-k="${c}" aria-pressed="${c === k}"><b class="kl${c ? ' k' + c : ''}">${c.toUpperCase() || setNo(l, +d.j) + (l[d.j].w ? 1 : 0)}</b><span class="grow">${t}${sub ? `<small>${sub}</small>` : ''}</span>${c === k ? svg('<path d="M5 12.500l5 5L19 7"/>') : ''}</button>`).join('') + (l.length > 1 ? `<button data-a="rmset" ${at} class="bad"><b class="kl">✕</b>Remove set</button>` : '')); },
  kind: d => { const w = cur(), x = w.x[d.x], s = x.s[d.j]; s.w = d.k === 'w' ? 1 : 0; if (/^[fd]$/.test(d.k)) s.y = d.k; else delete s.y; touch(w.id); redraw(); hush(x); },
  rmset: d => { const w = cur(), x = w.x[d.x], j = +d.j, [s] = x.s.splice(j, 1); touch(w.id); redraw(); toast('Set removed', 'Undo', () => { x.s.splice(j, 0, s); touch(w.id); redraw(); }); },
  ssadd: d => open(supSheet(d.k, +d.i)),
  ssjoin: d => { const l = ssList(d.k), a = l[d.i], b = l[d.j], sn = supers(l), g = sn(b) >= 0 ? b.ss : sn(a) >= 0 ? a.ss : uid(); a.ss = b.ss = g; if (d.k !== 'p') touch(cur().id); back(); },
  ssout: d => { const l = ssList(d.k); delete l[d.i].ss; if (d.k === 'p') paint(1); else { touch(cur().id); redraw(); } },
  tick: d => { const w = cur(), x = w.x[d.x], s = x.s[d.j]; if (!s.d) for (const f of x.lr ? ['k', 'r', 'rr'] : ['k', 'r']) if (blank(s[f])) { const v = above(x, +d.j, f); if (v != null) s[f] = v; } if (!s.d && !(s.r > 0) && !(s.rr > 0)) { toast(X(x.e).t ? 'Enter the seconds first' : 'Enter the reps first'); $(`#i${d.x}-${d.j}-r`)?.focus(); return; } s.d = s.d ? 0 : 1; delete s.g;
    const pr = !w.end ? setPR(w, x, +d.j) : []; touch(w.id); redraw(); if (pr.length) cheer(x, pr); else hush(x); if (s.d && !w.end) nextUp(w, +d.x); },
  addset: d => { const w = cur(), x = w.x[d.i], l = x.s.at(-1) || {}; x.s.push({ k: l.k, r: l.r, g: ['k', 'r', 'rr'], ...(l.rr != null && { rr: l.rr }) }); touch(w.id); redraw(); },
  delset: d => { const w = cur(), x = w.x[d.i], s = x.s.pop(); touch(w.id); redraw(); if (s.d) toast('Set removed', 'Undo', () => { x.s.push(s); touch(w.id); redraw(); }); },
  swap: d => open(swapper(+d.i)),
  swapto: d => { const w = cur(), n = newEntry(d.e, d.q, w), x = w.x[d.i]; if (x.ss) n.ss = x.ss; if (x.s.some(s => s.d)) { x.s = x.s.filter(s => s.d); w.x.splice(+d.i + 1, 0, n); } else w.x[d.i] = n; touch(w.id); back(); },
  // The note opens as a field right in the exercise. Focus comes straight away, or the iPhone doesn't show the keyboard.
  nota: d => { const w = cur(), x = w.x[d.i]; ui.nt = w.id + x.e; let f = $('#xo' + d.i); if (!f) { redraw(); f = $('#xo' + d.i); } f.focus({ preventScroll: true }); f.setSelectionRange(f.value.length, f.value.length); f.scrollIntoView({ block: 'nearest' }); },
  exmenu: (d, b) => { const w = cur(), i = +d.i, x = w.x[i], it = (a, t, p, more = '') => `<button data-a="${a}" data-i="${i}" ${more}>${svg(p)}${t}</button>`; openMenu(b, (w.x.length > 1 ? it('order', 'Reorder exercises', ORD) : '') + (uni(x.e, x.q) ? it('lr', x.lr ? 'Log both sides together' : 'Log left and right separately', '<path d="M12 4v16M8 8l-4 4 4 4M16 8l4 4-4 4"/>') : '') + (supers(w.x)(x) >= 0 ? it('ssout', 'Remove from superset', LINK) : w.x.length > 1 ? it('ssadd', 'Add to superset', LINK) : '') + it('rmx', 'Remove exercise', '<path d="M6 6l12 12M18 6 6 18"/>', 'class="bad"')); },
  lr: d => { const w = cur(), x = w.x[d.i]; x.lr = x.lr ? 0 : 1; for (const s of x.s) if (x.lr) s.rr ??= s.r ?? null; else delete s.rr; touch(w.id); redraw(); },
  rmx: d => { const w = cur(), i = +d.i, [x] = w.x.splice(i, 1); touch(w.id); redraw(); toast('Exercise removed', 'Undo', () => { w.x.splice(i, 0, x); touch(w.id); redraw(); }); },
  finish: () => { if (!active().x.some(x => work(x).length)) return toast('Tick at least one set first'); open(finSheet); },
  save: () => { const w = active(); w.x = w.x.map(x => ({ ...x, s: x.s.filter(s => s.d) })).filter(x => x.s.length); w.end = Date.now(); delete w.taken; tidy(w); touch(w.id); writeLS(); ui.tab = onlyS(w) ? 'hist' : 'stats'; ui.mu = 'wk'; ui.wk = 0; closeAll(); $('#main').scrollTop = 0; toast('Workout saved'); },
  discard: () => { const w = active(); phDrop(w); drop(w.id); render(); toast('Workout discarded', 'Undo', () => { delete S.del[w.id]; S.w[w.id] = w; phBack(w); touch(w.id); render(); }); },
  cal: () => { open(calSheet); dlg.scrollTop = 1e6; },
  calday: (d, b) => { const ids = d.w.split(' ').filter(i => S.w[i]); if (ids.length < 2) return ids[0] && A.view({ w: ids[0] }); openMenu(b, ids.map(i => `<button data-a="view" data-w="${esc(i)}">${svg(ICON.train)}<span>${esc(wname(S.w[i]))}, ${new Date(S.w[i].t).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}</span></button>`).join('')); },
  wnx: () => { const w = cur(); w.name = ''; touch(w.id); const f = $('#dlg #wn'); f.value = ''; f.focus(); },
  phv: d => open(phSheet(d.w, d.p)),
  phx: d => { const w = S.w[d.w], i = w.ph.indexOf(d.k); w.ph = w.ph.filter(k => k !== d.k); phDrop(w, [d.k]); touch(w.id); repaint(); toast('Photo removed', 'Undo', () => { w.ph.splice(i, 0, d.k); phBack(w, [d.k]); touch(w.id); repaint(); }); },
  wmenu: (d, b) => openMenu(b, [['pfrom', 'Save as routine', '<path d="M12 4v11M7.500 10.500 12 15l4.500-4.500M4 15v3.500A1.500 1.500 0 0 0 5.500 20h13a1.500 1.500 0 0 0 1.500-1.500V15"/>'], ['wc', 'Compare', CMPI], ['edit', 'Edit workout', '<path d="M4 20l1-4.500L16.500 4a1.500 1.500 0 0 1 2.100 0L20 5.400a1.500 1.500 0 0 1 0 2.100L8.500 19zM14.500 6l3.500 3.500"/>'], ['delw', 'Delete workout', '<path d="M6 6l12 12M18 6 6 18"/>']].map(([a, t, p]) => `<button data-a="${a}" data-w="${esc(d.w)}" data-r="w:${esc(d.w)}"${a === 'delw' ? ' class="bad"' : ''}>${svg(p)}${t}</button>`).join('')),
  view: d => open(live(viewSheet(d.w, d.p))), edit: d => { ui.edit = d.w; open(editSheet); }, back: () => back(),
  again: d => { if (active()) return toast('Finish your current workout first'); const o = d.p && d.p !== soc.me ? soc.people[d.p] : null, w = (o ? o.S : S).w[d.w], day = as(d.p, () => [...(w.day?.length ? w.day : dayM(w))]); if (o) for (const x of w.x) if (o.S.p.custom[x.e] && !S.p.custom?.[x.e]) { (S.p.custom ??= {})[x.e] = o.S.p.custom[x.e]; touch('prefs'); } for (const x of w.x) if (!X(x.e).v[x.q]) setV(x.e, x.q, { h: x.q === 'db' ? 2 : 1 }); ui.sel = day; const n = begin(); n.x = w.x.map(x => ({ ...newEntry(x.e, x.q, n), ...(!o && x.alt && { alt: x.alt }), ...(x.ss && { ss: x.ss }) })); if (!o && planOf(w.plan)) { n.plan = w.plan; n.name = planOf(w.plan).n; } else if (w.name) n.name = w.name; touch(n.id); closeAll(); $('#main').scrollTop = 0; },
  delw: d => { const w = S.w[d.w]; phDrop(w); drop(d.w); closeAll(); toast('Workout deleted', 'Undo', () => { delete S.del[w.id]; S.w[w.id] = w; phBack(w); touch(w.id); render(); }); },
  avx: () => { const was = S.p.av; delete S.p.av; touch('prefs'); repaint(); toast('Picture removed', 'Undo', () => { S.p.av = was; touch('prefs'); repaint(); }); },
  avsave: () => { let v; for (const q of [.85, .7, .5]) { v = avPaint(document.createElement('canvas'), 256).toDataURL('image/jpeg', q); if (avOk(v)) break; } if (!avOk(v)) return toast('That picture could not be saved'); S.p.av = v; ui.av = null; touch('prefs'); back(); toast('Picture saved'); },
  prof: d => open(profSheet(d.p)), pex: d => open(exSheet(d.e, d.q, d.p, !all().some(e => e.id === d.e))), talk: d => { ui.re = null; open(talkSheet(d.p, d.w)); if (d.f) $('#msg')?.focus({ preventScroll: true }); }, smore: () => { ui.sn = (ui.sn || 10) + 15; const y = $('#main').scrollTop; render(); $('#main').scrollTop = y; },
  like: d => say(d.p, d.w, o => { o.like = o.like ? 0 : Date.now(); }), send: d => { const i = $('#msg'), x = i.value.trim().slice(0, 300); if (!x) return i.focus(); i.value = ''; const re = ui.re?.w === d.w ? ui.re.c : ''; ui.re = null; say(d.p, d.w, o => { o.c = [...(o.c || []), { id: uid(), t: Date.now(), x, ...(re && { r: re }) }]; }); if (!re) dlg.scrollTop = 1e6; },
  reply: d => { ui.re = { w: $('#talk').dataset.w, c: d.c, n: d.n }; const e = $('#ret'); e.hidden = false; e.firstElementChild.textContent = 'Replying to ' + d.n; $('#msg').focus(); }, unreply: () => { ui.re = null; $('#ret').hidden = true; },
  clike: d => say(d.p, d.w, o => { o.cl = { ...o.cl }; if (o.cl[d.c]) delete o.cl[d.c]; else o.cl[d.c] = Date.now(); }), unsay: d => say(d.p, d.w, o => { o.c = (o.c || []).filter(c => c.id !== d.c); }),
  mode: d => { ui.mode = d.v; try { localStorage.setItem('liftlog-mode', d.v); } catch {} const y = $('#main').scrollTop; render(); $('#main').scrollTop = y; }, wk: d => { ui.wk = Math.min(0, ui.wk + +d.by); const y = $('#main').scrollTop; render(); $('#main').scrollTop = y; },
  spmenu: (d, b) => { const now = ui[d.f] || spanD(d.f); openMenu(b, spans(d.f).map(([k, n]) => `<button data-a="span" data-f="${d.f}" data-k="${k}" aria-pressed="${now === k}"><span class="grow">${n}</span>${now === k ? svg('<path d="M5 12.500l5 5L19 7"/>') : ''}</button>`).join('')); },
  span: d => { ui[d.f] = d.k; if (d.f === 'mu') ui.wk = 0; d.f === 'xs' ? paint(1) : keepY(); }, edall: () => { ui.edn = !ui.edn; keepY(); },
  more: () => { ui.hn = (ui.hn || 12) + 20; render(); },
  ex: d => open(exSheet(d.e, d.q)), exeq: d => { ui.ex.q = d.q; paint(1); }, extab: d => { ui.ex.t = d.k; paint(); $(`.xt [data-k=${d.k}]`).focus({ preventScroll: true }); }, exwho: d => { ui.ex.w = d.k; paint(1); }, exmet: d => { ui.ex.m = d.k; paint(1); }, exset: d => open(exSet(d.e)),
  exmore: (d, b) => { const q = ui.ex.q; openMenu(b, [['cmp', 'Compare', CMPI], ['split', 'Change muscle percentages', '<path d="M5 20V11M12 20V4M19 20v-6"/>'], ['exset', 'Settings', '<path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="2.500"/><circle cx="8" cy="17" r="2.500"/>']].filter(x => !isS(d.e) || x[0] === 'exset').map(([a, t, p]) => `<button data-a="${a}" data-e="${esc(d.e)}" data-q="${q}">${svg(p)}${t}</button>`).join('')); }, close: () => back(), settings: () => open(setSheet),
  split: d => open(splitSheet(d.e, d.q)), splitreset: d => { setEx(d.e, o => { delete o.v[d.q].m; }); back(); },
  splitsave: d => { const m = {}; document.querySelectorAll('.sp').forEach(i => { const v = num(i.value); if (v) m[i.dataset.m] = v; }); const t = sum(Object.values(m)); if (!t) return toast('Give at least one muscle a share'); const ks = Object.keys(m).sort((a, b) => m[b] - m[a]); for (const k of ks) m[k] = Math.round(100 * m[k] / t); m[ks[0]] += 100 - sum(Object.values(m)); for (const k of ks) if (!m[k]) delete m[k]; if (m.bi && !m.br) m.br = 0; /* chosen: nothing for the brachialis */ setV(d.e, d.q, { m }); back(); toast('Percentages saved'); },
  coach: () => open(coachSheet), cofol: d => { const on = follows(d.k); if (on && AREAS.flatMap(a => a[1]).filter(follows).length <= 4) return toast('Keep at least four muscle groups'); (S.p.cof ??= {})[d.k] = !on; delete S.p.coff; touch('prefs'); paint(1); },
  cmp: d => { ui.cmp = d.e ? [{ e: d.e, q: d.q }, null] : [null, null]; open(cmpSheet); if (d.e) { ui.cq = ''; open(cmpPick(1)); } },
  cmpick: d => { ui.cq = ''; open(cmpPick(+d.i)); }, cmset: d => { ui.cmp[+d.i] = { e: d.e, q: d.q }; back(); dlg.scrollTop = 0; }, cmpair: d => { ui.cmp = PAIRS[d.n].map(keyOf); paint(); },
  xpage: d => { ui.xp = d.k; paint(); }, wall: () => { ui.wall = 1; paint(1); }, pview: d => open(planView(d.p)), pvmore: (d, b) => openMenu(b, `<button data-a="pedit" data-p="${esc(d.p)}">${svg(EDIT)}Edit</button><button data-a="wc" data-r="p:${esc(d.p)}">${svg(CMPI)}Compare</button>`),
  pstart: d => { if (active()) return toast('Finish your current workout first'); if (!planOf(d.p)) return; ui.plan = d.p; ui.tab = 'train'; closeAll(); A.start(); },
  wc: d => { ui.wc = [d.r || null, null]; open(wcSheet); if (d.r) open(wcPick(1)); }, wcpick: d => open(wcPick(+d.i)), wcset: d => { ui.wc[+d.i] = d.r; back(); dlg.scrollTop = 0; }, wcpair: d => { ui.wc = [d.x, d.y]; paint(); },
  explore: () => { ui.wall = 0; open(exploreSheet()); }, newex: d => open(newSheet(d.n)), newsave: () => { const n = $('#nn').value.trim(), a = $('#nm').value, b = $('#n2').value, q = $('#nq').value; if (!n) return toast('Give it a name'); const id = 'c' + uid(); (S.p.custom ??= {})[id] = { n, m: b && b !== a ? { [a]: 70, [b]: 30 } : { [a]: 100 }, v: { [q]: { h: q === 'db' ? 2 : 1 } }, u: $('#nu').checked, t: false }; touch('prefs'); sheets.pop(); if (sheets.length && cur() && !sheets.some(f => f.explore)) A.choose({ e: id, q }); else { paint(); render(); toast(n + ' added'); } },
  delex: d => { delete S.p.custom[d.e]; touch('prefs'); closeAll(); }, impgo: doImport,
  unclip: d => { const id = X(d.e).clip; setEx(d.e, o => { delete o.clip; }); paint(1); assets?.delete(id).catch(() => {}); },
  backup: async () => { try { await ui.dl.save({ filename: 'lift-log-backup.json', data: new Blob([JSON.stringify({ app: 'liftlog', w: S.w, p: S.p })], { type: 'application/json' }) }); } catch { toast('The download did not finish'); } },
  v3play: (d, el) => { if (!view3) return; const on = view3.toggle(); el.innerHTML = ppIc(!on); el.setAttribute('aria-label', on ? 'Pause' : 'Play'); }, v3slow: (d, el) => { if (view3) el.setAttribute('aria-pressed', view3.slow()); }, v3form: d => { const n = d.n === undefined ? null : +d.n; form3(n); dlg.querySelector(`.v3f [data-a=v3form][aria-pressed=true]`)?.focus({ preventScroll: true }); },
};
const back0 = back; A.close = A.back = () => { if (ui.edit && sheets.at(-1) === editSheet) leaveEdit(); back0(); };
document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b && !b.disabled) A[b.dataset.a]({ ...b.dataset }, b, e); });
const typed = f => (d, v, el) => { const s = cur().x[d.x].s[d.j]; s[f] = num(v); if (s.g) s.g = s.g.filter(z => z !== f); el.classList.remove('ghost'); hints(cur().x[d.x], d.x); touch(cur().id); };
const I = {
  k: typed('k'), r: typed('r'), rr: typed('rr'),
  pn: (d, v) => { ui.pd.n = v; }, pno: (d, v, el) => { el.parentNode.dataset.v = v; ui.pd.x[d.x].n = v; }, pq2: (d, v) => { ui.pq = v; $('#pal').innerHTML = padList(); }, pm: (d, v) => { ui.pm = v; $('#pal').innerHTML = padList(); },
  cq: (d, v) => { ui.cq = v; $('#cl').innerHTML = cmpList(+d.n); }, cmpq: (d, v) => { ui.cmp[+d.n].q = v; paint(1); },
  sq: (d, v) => { ui.sq = v; $('#sl').innerHTML = strList(); }, sm: (d, v) => { ui.sm = v; $('#sl').innerHTML = strList(); }, lq: (d, v) => { ui.lq = v; $('#ll').innerHTML = libList(); }, lm: (d, v) => { ui.lm = v; $('#ll').innerHTML = libList(); }, pq: (d, v) => { $('#pl').innerHTML = pickList(v); $('#sug').hidden = !!v.trim(); },
  wn: (d, v) => { const w = cur(); w.name = v; touch(w.id); }, wo: (d, v, el) => { const w = cur(); el.parentNode.dataset.v = v; w.o = v; touch(w.id); },
  xo: (d, v, el) => { el.parentNode.dataset.v = v; cur().x[d.x].o = v; touch(cur().id); }, note: (d, v) => setEx(d.e, o => { o.note = v; }), uni: (d, v, el) => setV(d.e, d.q, { u: el.checked }), two: (d, v, el) => setV(d.e, d.q, { h: el.checked ? 2 : 1 }),
  body: (d, v) => { S.p.body = v; touch('prefs'); render(); },
  bw: (d, v) => { S.p.bw = num(v); touch('prefs'); }, bwvol: (d, v, el) => { S.p.bwvol = el.checked; touch('prefs'); },
  hrs: (d, v, el) => { S.p.hrs = el.checked; touch('prefs'); }, shr: (d, v, el) => { S.p.share = el.checked; touch('prefs'); }, nick: (d, v) => { S.p.nick = v.trim(); touch('prefs'); }, wsh: (d, v, el) => { S.w[d.w].hide = el.checked ? 0 : 1; touch(d.w); },
  baron: (d, v, el) => { S.p.bars ??= {}; S.p.bars[d.q] = { on: el.checked, kg: num($('#bk-' + d.q).value) || 0 }; touch('prefs'); }, barkg: (d, v) => { S.p.bars ??= {}; S.p.bars[d.q] = { on: $('#bo-' + d.q).checked, kg: num(v) || 0 }; touch('prefs'); },
  avz: (d, v) => { if (ui.av) { ui.av.z = +v || 1; avDraw(); } }, half: (d, v, el) => { ui.imp.half = el.checked; }, im: (d, v) => { ui.imp.T[d.h][d.f] = v; if (d.f === 'e') paint(1); }
};
const C = {
  avpick: async (d, v, el) => { const f = el.files[0]; el.value = ''; if (!f) return; const u = URL.createObjectURL(f); try { const m = new Image(); m.src = u; await m.decode(); const w = m.naturalWidth, h = m.naturalHeight, k = Math.min(1, 1600 / Math.max(w, h)), c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(h * k); c.getContext('2d').drawImage(m, 0, 0, c.width, c.height); ui.av = { m: c, w: c.width, h: c.height, x: c.width / 2, y: c.height / 2, z: 1 }; open(avSheet); } catch { toast('That picture could not be opened'); } finally { URL.revokeObjectURL(u); } },
  ph: async (d, v, el) => { let w = S.w[d.w]; const l = [...el.files]; if (!w || !l.length) return; toast('Adding…'); let bad = 0;
    for (const f of l) { if (phOf(w).length >= MAXP) { toast(`Up to ${MAXP} photos in a workout`); break; } try { const b = await shrink(f), id = uid(), p = phPath(w, id); await (await phBox()).put(phReq(p), new Response(b)); phShow(p, b); (S.up ??= {})[p] = 1; w = S.w[d.w] || w; w.ph = [...phOf(w), id]; touch(w.id); } catch { bad++; } }
    if (bad) toast('That photo could not be added'); else if (phOf(w).length < MAXP || l.length === 1) $('#toast').hidden = true; if (S.w[w.id]) repaint(); sendPhotos(); },
  when: (d, v) => { const t = new Date(v).getTime(), w = cur(); if (!t) return; w.end += t - w.t; w.t = t; delete w.hr; delete S.gm?.tried?.[w.id]; touch(w.id); },
  mv: (d, v) => { if (!v) return; let n = 0; const ch = []; for (const w of done()) for (const x of w.x) if (x.e === d.e && x.q === d.q) { x.q = v; ch.push([w, x]); n += work(x).length; } ch.forEach(([w]) => touch(w.id)); ui.ex.q = v; paint(); toast(pl(n, 'set') + ' moved to ' + low(v), 'Undo', () => { ch.forEach(([w, x]) => { x.q = d.q; touch(w.id); }); ui.ex.q = d.q; paint(); }); },
  clip: async (d, v, el) => { const f = el.files[0]; if (!f) return; toast('Uploading clip…'); try { const r = await assets.upload(f); setEx(d.e, o => { o.clip = r.id; o.gif = f.type === 'image/gif'; }); paint(1); toast('Clip added'); } catch (e) { toast(e?.code === 'too_large' ? 'The clip is over 32 MB' : e?.code === 'unsupported_type' ? 'Use an MP4, WebM or GIF file' : 'The clip could not be uploaded'); } },
  imp: async (d, v, el) => { const f = el.files[0]; if (!f) return; try { const t = await f.text(); if (t.trim()[0] === '{') { const j = JSON.parse(t); if (j.app !== 'liftlog') throw 0; let n = 0; for (const id in j.w) if (!S.w[id] && Array.isArray(j.w[id].x)) { S.w[id] = j.w[id]; delete S.del[id]; touch(id); n++; } S.p = { ...j.p, ...S.p, ex: { ...j.p.ex, ...S.p.ex }, custom: { ...j.p.custom, ...S.p.custom } }; touch('prefs'); closeAll(); toast(pl(n, 'workout') + ' restored'); } else { ui.imp = readHevy(t); open(impSheet); } } catch (err) { toast('That file is not a Hevy export or a backup from this app'); el.value = ''; } }
};
document.addEventListener('submit', e => { if (e.target.id === 'gmf') { e.preventDefault(); A.gmsave(e.target.querySelector('button')); } if (e.target.id === 'pwf') { e.preventDefault(); A.pwsave(e.target.querySelector('button')); } });
document.addEventListener('input', e => { const i = e.target.dataset?.i; if (i && I[i]) I[i](e.target.dataset, e.target.value, e.target); });
document.addEventListener('change', e => { const i = e.target.dataset?.i; if (i && C[i]) C[i](e.target.dataset, e.target.value, e.target); });
document.addEventListener('focusin', e => { if (e.target.matches('.set input')) e.target.select(); });
addEventListener('resize', charts);
window.claude?.use?.('downloads').then(d => { ui.dl = d; const b = $('#bk'); if (b && d) b.hidden = false; }).catch(() => {});
for (const id in S.w) if (ropeOrBar(S.w[id])) touch(id);
render();
window.liftlog = { get S() { return S; }, soc, setHit, hit, done, vol, e1, suggest, X };
}
