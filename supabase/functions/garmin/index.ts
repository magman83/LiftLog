// Heart rate from Garmin. Each person connects with their own Garmin Personal API key (read only, made on Garmin Connect).
//   status  is a key saved?          connect  check a key with Garmin and save it encrypted (Vault)
//   off     delete the key           hr       average and max heart rate for the given workouts
// Only heart beats between the start and the end of the workout count, also when the watch ran longer.
// The key goes in here and never comes out again: not to the app, not to the log.
import { createClient } from "jsr:@supabase/supabase-js@2";

const ALLOWED = ["https://magman83.github.io"], HOST = "https://personal.connectapi.garmin.com";
const secret = (() => { try { return JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}").default; } catch { return undefined; } })() ?? Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const db = createClient(Deno.env.get("SUPABASE_URL")!, secret, { auth: { persistSession: false, autoRefreshToken: false } });
class Stop extends Error { constructor(public code: string, public status: number) { super(code); } }

const call = async (path: string, init: RequestInit) => {
  let r: Response;
  try { r = await fetch(HOST + path, { ...init, redirect: "error", signal: AbortSignal.timeout(20000) }); } catch { throw new Stop("garmin", 502); }
  if (r.status === 429) throw new Stop("busy", 429);
  return r;
};
const tokenFor = async (key: string) => {
  const r = await call("/personalapitoken-service/personal-api/personal-api-key/token", { method: "POST", headers: { authorization: "ApiKey " + key } });
  if (r.status >= 500) throw new Stop("garmin", 502);
  const t = (await r.text()).trim().replace(/^"|"$/g, "");
  if (!r.ok || !/^[\w.~+/=-]{20,}$/.test(t)) throw new Stop("key", 400);
  return t;
};
const get = async (token: string, path: string) => {
  const r = await call(path, { headers: { authorization: "Bearer " + token, accept: "application/json" } });
  if (!r.ok) { console.error("garmin", path.split("?")[0], r.status); throw new Stop("garmin", 502); }
  const t = await r.text(); return t ? JSON.parse(t) : null;
};
const fileOf = async (token: string, id: string): Promise<[number, number][]> => {
  const r = await call("/download-service/files/activity/" + id, { headers: { authorization: "Bearer " + token, accept: "application/zip, application/octet-stream" } });
  if (!r.ok) { console.error("garmin file", r.status); return []; }
  try { const z = new Uint8Array(await r.arrayBuffer()), f = z.length > 3e7 ? null : z[0] === 0x50 ? await unzip(z) : z; return f ? beats(f) : []; } catch { console.error("garmin file unreadable"); return []; }
};

type W = { id: string; t: number; end: number; d: string };
type Hr = { a: number; m: number; s: "w" | "d" }; // w: recorded in an activity on the watch, d: from the all-day heart rate
const bpm = (v: unknown) => { const n = Math.round(Number(v)); return n >= 30 && n <= 250 ? n : 0; };
const utc = (s: unknown) => typeof s === "string" ? Date.parse(s.trim().replace(" ", "T").replace(/Z?$/, "Z")) : NaN;

// The activity recorded on the watch during the workout: at least half of the workout, or half of a strength activity.
// "inside" is true when it started and stopped within the workout (a minute to spare): then Garmin's own numbers are exact.
// deno-lint-ignore no-explicit-any
export const match = (w: W, acts: any[]): { hr: Hr; file: string; inside: boolean } | null => {
  let best = null, most = 0;
  for (const x of acts) {
    const a = bpm(x?.averageHR), m = bpm(x?.maxHR), t = Number(x?.beginTimestamp) || utc(x?.startTimeGMT), len = 1000 * (Number(x?.elapsedDuration) || Number(x?.duration) || 0);
    if (!a || !m || !t || !len) continue;
    const both = Math.min(w.end, t + len) - Math.max(w.t, t), strong = /strength/.test(String(x?.activityType?.typeKey ?? "")), score = both * (strong ? 2 : 1);
    if (score > most && (both >= (w.end - w.t) / 2 || strong && both >= Math.min(len, w.end - w.t) / 2)) { most = score; best = { hr: { a, m, s: "w" as const }, file: /^\d+$/.test(String(x?.activityId)) ? String(x.activityId) : "", inside: t >= w.t - 6e4 && t + len <= w.end + 6e4 }; }
  }
  return best;
};
// The .fit file inside the zip that Garmin sends.
export const unzip = async (z: Uint8Array): Promise<Uint8Array | null> => {
  const v = new DataView(z.buffer, z.byteOffset, z.byteLength); let e = z.length - 22;
  while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--; if (e < 0) return null;
  for (let n = v.getUint16(e + 10, true), p = v.getUint32(e + 16, true); n > 0; n--) {
    if (v.getUint32(p, true) !== 0x02014b50) return null;
    const how = v.getUint16(p + 10, true), size = v.getUint32(p + 20, true), full = v.getUint32(p + 24, true), nl = v.getUint16(p + 28, true), at = v.getUint32(p + 42, true), name = new TextDecoder().decode(z.subarray(p + 46, p + 46 + nl));
    if (/\.fit$/i.test(name) && full < 3e7) {
      const from = at + 30 + v.getUint16(at + 26, true) + v.getUint16(at + 28, true), raw = z.slice(from, from + size);
      return how === 0 ? raw : how === 8 ? new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).arrayBuffer()) : null;
    }
    p += 46 + nl + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
  }
  return null;
};
// Time and heart rate of every record in a FIT file. Everything else is skipped.
export const beats = (f: Uint8Array): [number, number][] => {
  const v = new DataView(f.buffer, f.byteOffset, f.byteLength), out: [number, number][] = [], EPOCH = 631065600;
  let p = f[0]; const end = Math.min(f.length, p + v.getUint32(4, true)), defs: { n: number; le: boolean; f: [number, number][]; size: number }[] = []; let last = 0;
  if (new TextDecoder().decode(f.subarray(8, 12)) !== ".FIT") return out;
  while (p < end) {
    const h = f[p++], packed = h & 0x80, l = packed ? (h >> 5) & 3 : h & 15;
    if (!packed && h & 0x40) {
      const le = f[p + 1] === 0, n = v.getUint16(p + 2, le), c = f[p + 4], d = { n, le, f: [] as [number, number][], size: 0 }; p += 5;
      for (let i = 0; i < c; i++, p += 3) { d.f.push([f[p], f[p + 1]]); d.size += f[p + 1]; }
      if (h & 0x20) { const k = f[p++]; for (let i = 0; i < k; i++, p += 3) d.size += f[p + 1]; }
      defs[l] = d; continue;
    }
    const d = defs[l]; if (!d || p + d.size > end) break;
    let q = p, ts = 0, hr = 0;
    for (const [id, size] of d.f) { if (id === 253 && size === 4) ts = v.getUint32(q, d.le); else if (id === 3 && size === 1) hr = f[q]; q += size; }
    if (packed) { const o = h & 31; last += (o - (last & 31) + 32) & 31; ts = last; } else if (ts) last = ts;
    if (d.n === 20 && ts && hr && hr !== 255) out.push([(ts + EPOCH) * 1000, hr]);
    p += d.size;
  }
  return out;
};
export const fromFile = (w: W, l: [number, number][]): Hr | null => {
  const v = l.filter(([t, h]) => bpm(h) && t >= w.t && t <= w.end).sort((a, b) => a[0] - b[0]); if (v.length < 20) return null;
  let s = 0, n = 0, m = 0; v.forEach(([t, h], i) => { const d = Math.min(Math.max((v[i + 1]?.[0] ?? t + 1000) - t, 0), 15000); s += h * d; n += d; m = Math.max(m, h); }); // the watch does not save every second, so each value counts for the time it lasted
  return n ? { a: Math.round(s / n), m, s: "w" } : null;
};
// No activity: the all-day heart rate (a value every couple of minutes) between start and end.
// deno-lint-ignore no-explicit-any
export const fromDay = (w: W, day: any): Hr | null => {
  // deno-lint-ignore no-explicit-any
  const at = (re: RegExp, no: number) => { const i = (day?.heartRateValueDescriptors ?? []).find((o: any) => re.test(String(o?.key)))?.index; return Number.isInteger(i) ? i : no; }, ti = at(/time/i, 0), hi = at(/heart/i, 1);
  // deno-lint-ignore no-explicit-any
  const v = (day?.heartRateValues ?? []).map((r: any) => [Number(r?.[ti]), bpm(r?.[hi])]).filter(([t, h]: number[]) => h && t >= w.t && t <= w.end);
  if (v.length < 5 || v[v.length - 1][0] < w.end - 10 * 60000 || v[0][0] > w.t + 10 * 60000) return null; // the watch was off, or hasn't sent everything yet
  const h = v.map((r: number[]) => r[1]); return { a: Math.round(h.reduce((p: number, c: number) => p + c, 0) / h.length), m: Math.max(...h), s: "d" };
};

Deno.serve(async (req) => {
  const origin = req.headers.get("origin") ?? "";
  const head = { "content-type": "application/json", "cache-control": "no-store", "access-control-allow-origin": ALLOWED.includes(origin) ? origin : ALLOWED[0], "access-control-allow-headers": "content-type, apikey, authorization", "access-control-allow-methods": "POST", vary: "origin" };
  const say = (status: number, body: Record<string, unknown>) => new Response(JSON.stringify(body), { status, headers: head });
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: head });
  if (req.method !== "POST") return say(405, { error: "method" });
  try {
    let b: Record<string, unknown>;
    try { const t = await req.text(); if (t.length > 20000) return say(400, { error: "input" }); b = JSON.parse(t); } catch { return say(400, { error: "input" }); }
    const login = (req.headers.get("authorization") ?? "").replace(/^Bearer /i, "");
    const { data } = login ? await db.auth.getUser(login) : { data: null }, id = data?.user?.id;
    if (!id) return say(401, { error: "login" });
    const who = await db.from("people").select("id").eq("id", id).maybeSingle();
    if (who.error) return say(500, { error: "server" });
    if (!who.data) return say(403, { error: "login" });
    const rpc = async (f: string, more = {}) => { const r = await db.rpc(f, { who: id, ...more }); if (r.error) { console.error(f, r.error.code); throw new Stop("server", 500); } return r.data; };

    if (b.job === "status") return say(200, { added: await rpc("garmin_added") ?? null });
    if (b.job === "off") { await rpc("garmin_off"); return say(200, { ok: true }); }
    if (b.job === "connect") {
      const key = String(b.key ?? "").trim();
      if (!/^[\x21-\x7e]{16,4000}$/.test(key)) return say(400, { error: "key" });
      await tokenFor(key); await rpc("garmin_set", { k: key }); return say(200, { ok: true });
    }
    if (b.job === "hr") {
      const ws = (Array.isArray(b.w) ? b.w : []).slice(0, 40).filter((w): w is W => typeof w?.id === "string" && w.id.length <= 40 && Number.isFinite(w.t) && Number.isFinite(w.end) && w.end > w.t && w.end - w.t < 864e5 && /^\d{4}-\d\d-\d\d$/.test(w.d));
      if (!ws.length) return say(200, { hr: {}, seen: [] });
      const key = await rpc("garmin_key"); if (!key) return say(409, { error: "none" });
      let token: string; try { token = await tokenFor(key); } catch (e) { if (e instanceof Stop && e.code === "key") return say(409, { error: "expired" }); throw e; }
      const days = ws.map((w) => w.d).sort(), from = new Date(Date.parse(days[0]) - 864e5).toISOString().slice(0, 10), acts = [], hr: Record<string, Hr> = {}, seen: string[] = [];
      for (let i = 0; i < 12; i++) { const p = await get(token, `/activitylist-service/activities/search/activities?start=${acts.length}&limit=99&startDate=${from}&endDate=${days[days.length - 1]}`); if (!Array.isArray(p) || !p.length) break; acts.push(...p); }
      const cache: Record<string, unknown> = {}; let files = 0;
      for (const w of ws) {
        const x = match(w, acts); let r: Hr | null = x?.inside ? x.hr : null;
        try {
          if (x && !r && x.file) { if (++files > 12) break; r = await fileOf(token, x.file).then((l) => fromFile(w, l)); } // the rest comes next time
          if (!r) { cache[w.d] ??= await get(token, "/wellness-service/wellness/dailyHeartRate?date=" + w.d) ?? {}; r = fromDay(w, cache[w.d]); }
        } catch (e) { if (e instanceof Stop && e.code === "busy") break; continue; }
        seen.push(w.id); if (r) hr[w.id] = r;
      }
      return say(200, { hr, seen });
    }
    return say(400, { error: "input" });
  } catch (e) { if (e instanceof Stop) return say(e.status, { error: e.code }); console.error("garmin", (e as Error)?.name); return say(500, { error: "server" }); }
});
