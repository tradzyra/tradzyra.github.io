const hits = new Map();
export const onRequestGet = ({ env }) => Response.json({ ai: !!env.AI });
export async function onRequestPost({ request, env }) {
  if (!env.AI) return new Response(null, { status: 503 });
  const u = await fetch(env.SUPABASE_URL + "/auth/v1/user", { headers: { apikey: env.SUPABASE_SECRET_KEY, Authorization: request.headers.get("Authorization") || "" } });
  if (!u.ok) return new Response(null, { status: 401 });
  const id = (await u.json()).id, now = Date.now(), recent = (hits.get(id) || []).filter(t => now - t < 60000);
  if (recent.length >= 5) return new Response(null, { status: 429 });
  hits.set(id, [...recent, now]);
  const b = await request.json().catch(() => ({}));
  const messages = [
    { role: "system", content: "You are the TradZyra tutor. Explain markets in simple words (Hindi, Hinglish or English, matching the user), under 120 words. You have no live data or news. Never give buy or sell calls or price predictions." },
    { role: "user", content: String(b.q || "").slice(0, 500) + (b.pair ? " (chart open: " + String(b.pair).slice(0, 20) + ")" : "") }
  ];
  for (const model of [env.AI_MODEL || "@cf/meta/llama-3.3-70b-instruct-fp8-fast", "@cf/meta/llama-3.2-3b-instruct"]) {
    try { const out = await env.AI.run(model, { messages, max_tokens: 350 }); return Response.json({ answer: out.response }); } catch (e) {}
  }
  return new Response(null, { status: 502 });
}
