// Heart rate from Garmin. Each person connects with their own Garmin Personal API key (read only, made on Garmin Connect).
//   status  is a key saved?          connect  check a key with Garmin and save it encrypted (Vault)
//   off     delete the key           hr       average and max heart rate for the given workouts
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

type W = { id: string; t: number; end: number; d: string };
type Hr = { a: number; m: number; s: "g" | "d" };
const bpm = (v: unknown) => { const n = Math.round(Number(v)); return n >= 30 && n <= 250 ? n : 0; };
const utc = (s: unknown) => typeof s === "string" ? Date.parse(s.trim().replace(" ", "T").replace(/Z?$/, "Z")) : NaN;

// The activity recorded on the watch during the workout: at least half of the workout, or half of a strength activity.
// deno-lint-ignore no-explicit-any
export const match = (w: W, acts: any[]): Hr | null => {
  let best: Hr | null = null, most = 0;
  for (const x of acts) {
    const a = bpm(x?.averageHR), m = bpm(x?.maxHR), t = Number(x?.beginTimestamp) || utc(x?.startTimeGMT), len = 1000 * (Number(x?.elapsedDuration) || Number(x?.duration) || 0);
    if (!a || !m || !t || !len) continue;
    const both = Math.min(w.end, t + len) - Math.max(w.t, t), strong = /strength/.test(String(x?.activityType?.typeKey ?? ""));
    if (both >= (w.end - w.t) / 2 || strong && both >= Math.min(len, w.end - w.t) / 2) { const score = both * (strong ? 2 : 1); if (score > most) { most = score; best = { a, m, s: "g" }; } }
  }
  return best;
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
      const cache: Record<string, unknown> = {};
      for (const w of ws) {
        let r = match(w, acts);
        if (!r) try { cache[w.d] ??= await get(token, "/wellness-service/wellness/dailyHeartRate?date=" + w.d) ?? {}; r = fromDay(w, cache[w.d]); } catch (e) { if (e instanceof Stop && e.code === "busy") break; continue; }
        seen.push(w.id); if (r) hr[w.id] = r;
      }
      return say(200, { hr, seen });
    }
    return say(400, { error: "input" });
  } catch (e) { if (e instanceof Stop) return say(e.status, { error: e.code }); console.error("garmin", (e as Error)?.name); return say(500, { error: "server" }); }
});
