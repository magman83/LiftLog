// Creates a Lift log account for someone who has a one-time invite code. This is the only way in:
// an account made any other way is not in the people table, and the database shows it nothing.
// It runs without a login on purpose; the invite code is the check.
import { createClient } from "jsr:@supabase/supabase-js@2";

const ALLOWED = ["https://magman83.github.io"];
const secret = (() => { try { return JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}").default; } catch { return undefined; } })() ?? Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const db = createClient(Deno.env.get("SUPABASE_URL")!, secret, { auth: { persistSession: false, autoRefreshToken: false } });

Deno.serve(async (req) => {
  const origin = req.headers.get("origin") ?? "";
  const head = { "content-type": "application/json", "access-control-allow-origin": ALLOWED.includes(origin) ? origin : ALLOWED[0], "access-control-allow-headers": "content-type, apikey, authorization", "access-control-allow-methods": "POST", vary: "origin" };
  const say = (status: number, error?: string) => new Response(JSON.stringify(error ? { error } : { ok: true }), { status, headers: head });
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: head });
  if (req.method !== "POST") return say(405, "method");

  let b: Record<string, unknown>;
  try { const t = await req.text(); if (t.length > 2000) return say(400, "input"); b = JSON.parse(t); } catch { return say(400, "input"); }
  const code = String(b?.code ?? "").toUpperCase().replace(/[^A-Z0-9]/g, ""), email = String(b?.email ?? "").trim().toLowerCase(), password = String(b?.password ?? ""), name = String(b?.name ?? "").trim().slice(0, 40);
  if (code.length !== 16) return say(403, "code");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 200) return say(400, "email");
  if (password.length < 10 || password.length > 72) return say(400, "password");
  if (!name) return say(400, "name");

  const h = [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(code)))].map((x) => x.toString(16).padStart(2, "0")).join("");
  const taken = await db.rpc("invite_take", { h });
  if (taken.error) { console.error("take", taken.error.code); return say(500, "server"); }
  if (!taken.data) return say(403, "code");

  const made = await db.auth.admin.createUser({ email, password, email_confirm: true });
  if (made.error || !made.data.user) {
    await db.rpc("invite_release", { h });
    const c = made.error?.code ?? "";
    console.error("create", c);
    return say(400, c === "email_exists" ? "exists" : c === "weak_password" ? "password" : c.includes("email") ? "email" : "server");
  }
  const done = await db.rpc("invite_finish", { h, uid: made.data.user.id, who: name });
  if (done.error) {
    console.error("finish", done.error.code);
    await db.auth.admin.deleteUser(made.data.user.id);
    await db.rpc("invite_release", { h });
    return say(500, "server");
  }
  return say(200);
});
