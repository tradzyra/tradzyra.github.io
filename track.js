const hits = new Map(); // simple per-server rate limit
export async function onRequestPost({ request, env }) {
  const who = request.headers.get("CF-Connecting-IP") || "?", now = Date.now();
  const recent = (hits.get(who) || []).filter(t => now - t < 60000);
  if (recent.length >= 30) return new Response(null, { status: 429 });
  if (hits.size > 5000) hits.clear();
  hits.set(who, [...recent, now]);
  if (request.headers.get("Origin") !== new URL(request.url).origin) return new Response(null, { status: 403 });
  const raw = await request.text();
  if (raw.length > 2000) return new Response(null, { status: 413 });
  let b; try { b = JSON.parse(raw); } catch { return new Response(null, { status: 400 }); }
  const cut = (v, n = 300) => (typeof v === "string" ? v.slice(0, n) : null);

  let user = null;
  const token = (request.headers.get("Authorization") || "").replace("Bearer ", "");
  if (token) {
    const r = await fetch(env.SUPABASE_URL + "/auth/v1/user", { headers: { apikey: env.SUPABASE_SECRET_KEY, Authorization: "Bearer " + token } });
    if (r.ok) user = await r.json();
  }
  const consent = b.consent === true;
  const row = {
    event: cut(b.event, 30), path: cut(b.path, 120),
    user_id: user?.id || null, email: user?.email || null,
    phone: user?.phone || (consent ? cut(b.phone, 20) : null),
    name: cut(user?.user_metadata?.full_name, 100),
    ip: consent ? request.headers.get("CF-Connecting-IP") : null,
    city: request.cf?.city || null, country: request.cf?.country || null,
    device: cut(request.headers.get("User-Agent"))
  };
  const headers = { apikey: env.SUPABASE_SECRET_KEY, "Content-Type": "application/json" };
  if (env.SUPABASE_SECRET_KEY.startsWith("eyJ")) headers.Authorization = "Bearer " + env.SUPABASE_SECRET_KEY;
  const r = await fetch(env.SUPABASE_URL + "/rest/v1/tz_visits", { method: "POST", headers, body: JSON.stringify(row) });
  return new Response(null, { status: r.ok ? 204 : 500 });
}
