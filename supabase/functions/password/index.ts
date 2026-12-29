// Passwords in Lift Log. Three jobs:
//   change  a logged-in person picks a new password
//   code    a logged-in person gets a new personal recovery code (the old one stops working); "status" tells if there is one
//   reset   someone who is logged out picks a new password with email + recovery code; the code works once
// It checks the login or the code itself, so it runs without the platform's login check. Only a hash of a code is stored.
import { createClient } from "jsr:@supabase/supabase-js@2";

const ALLOWED = ["https://magman83.github.io"];
const secret = (() => { try { return JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}").default; } catch { return undefined; } })() ?? Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const db = createClient(Deno.env.get("SUPABASE_URL")!, secret, { auth: { persistSession: false, autoRefreshToken: false } });
const LETTERS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; // no 0, O, 1, I or L: easy to mix up
const newCode = () => { let s = ""; while (s.length < 16) for (const x of crypto.getRandomValues(new Uint8Array(32))) if (x < 248 && s.length < 16) s += LETTERS[x % 31]; return s; };
const hash = async (t: string) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t)))].map((x) => x.toString(16).padStart(2, "0")).join("");

Deno.serve(async (req) => {
  const origin = req.headers.get("origin") ?? "";
  const head = { "content-type": "application/json", "cache-control": "no-store", "access-control-allow-origin": ALLOWED.includes(origin) ? origin : ALLOWED[0], "access-control-allow-headers": "content-type, apikey, authorization", "access-control-allow-methods": "POST", vary: "origin" };
  const say = (status: number, body: Record<string, unknown>) => new Response(JSON.stringify(body), { status, headers: head });
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: head });
  if (req.method !== "POST") return say(405, { error: "method" });

  let b: Record<string, unknown>;
  try { const t = await req.text(); if (t.length > 2000) return say(400, { error: "input" }); b = JSON.parse(t); } catch { return say(400, { error: "input" }); }
  const job = String(b?.job ?? ""), password = String(b?.password ?? "");
  if ((job === "change" || job === "reset") && (password.length < 10 || new TextEncoder().encode(password).length > 72)) return say(400, { error: "password" });
  const setPassword = async (id: string) => { const { error } = await db.auth.admin.updateUserById(id, { password }); if (error) console.error(job, error.code ?? error.status); return error ? (error.code === "weak_password" ? "password" : error.code === "same_password" ? "same" : "server") : ""; };

  if (job === "reset") {
    const code = String(b?.code ?? "").toUpperCase().replace(/[^A-Z0-9]/g, ""), email = String(b?.email ?? "").trim().toLowerCase();
    if (code.length !== 16 || !email) return say(403, { error: "code" });
    const h = await hash(code), taken = await db.rpc("recovery_take", { h, mail: email });
    if (taken.error) { console.error("take", taken.error.code); return say(500, { error: "server" }); }
    if (!taken.data) return say(403, { error: "code" });
    const bad = await setPassword(taken.data);
    if (bad) { await db.rpc("recovery_release", { h }); return say(bad === "server" ? 500 : 400, { error: bad }); }
    return say(200, { ok: true });
  }

  const token = (req.headers.get("authorization") ?? "").replace(/^Bearer /i, "");
  const { data } = token ? await db.auth.getUser(token) : { data: null }, id = data?.user?.id;
  if (!id) return say(401, { error: "login" });
  const who = await db.from("people").select("id").eq("id", id).maybeSingle();
  if (who.error) return say(500, { error: "server" });
  if (!who.data) return say(403, { error: "login" });

  if (job === "change") { const bad = await setPassword(id); return bad ? say(bad === "server" ? 500 : 400, { error: bad }) : say(200, { ok: true }); }
  if (job === "status") { const r = await db.rpc("recovery_made", { who: id }); return r.error ? say(500, { error: "server" }) : say(200, { made: r.data ?? null }); }
  if (job === "code") {
    const code = newCode(), r = await db.rpc("recovery_set", { who: id, h: await hash(code) });
    if (r.error) { console.error("code", r.error.code); return say(500, { error: "server" }); }
    return say(200, { code: code.replace(/(.{4})(?=.)/g, "$1-") });
  }
  return say(400, { error: "input" });
});
