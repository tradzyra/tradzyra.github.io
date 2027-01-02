const SUPABASE_URL = "https://egvhlkeeryzqjgpkmfpv.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_6w3pwH63pEu9BdctZ4WXfQ_prhggAFBY";
const ALLOWED_ORIGIN = /^https:\/\/([a-z0-9-]+\.)?tradzyra\.pages\.dev$/;

const json = (body, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "Vary": "Origin"
  }
});

export async function onRequestGet({ request, env }) {
  const origin = request.headers.get("Origin");
  if (origin && !ALLOWED_ORIGIN.test(origin)) return json({ error: "Origin not allowed." }, 403);

  const authorization = request.headers.get("Authorization") || "";
  const token = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
  if (!token || token.length > 5000) return json({ error: "Sign in as an administrator." }, 401);

  try {
    const authResponse = await fetch(SUPABASE_URL + "/auth/v1/user", {
      headers: {
        apikey: SUPABASE_PUBLISHABLE_KEY,
        Authorization: "Bearer " + token
      }
    });
    if (!authResponse.ok) return json({ error: "Your session could not be verified." }, 401);
    const user = await authResponse.json();
    if (!user?.id || user.app_metadata?.role !== "admin") return json({ error: "Administrator access required." }, 403);

    const headers = { apikey: SUPABASE_PUBLISHABLE_KEY, Authorization: "Bearer " + token };
    const safeFetch = async (url, options) => {
      try { return await fetch(url, options); } catch { return null; }
    };
    const [settingsResponse, paperResponse, watchlistResponse, contentResponse, binanceResponse] = await Promise.all([
      safeFetch(SUPABASE_URL + "/rest/v1/tz_site_settings?select=key&limit=1", { headers }),
      safeFetch(SUPABASE_URL + "/rest/v1/tz_paper_accounts?select=user_id&limit=1", { headers }),
      safeFetch(SUPABASE_URL + "/rest/v1/tz_watchlists?select=symbol&limit=1", { headers }),
      safeFetch(SUPABASE_URL + "/rest/v1/tz_content?select=slug&limit=1", { headers }),
      safeFetch("https://data-api.binance.vision/api/v3/ping")
    ]);

    const databaseReady = Boolean(settingsResponse?.ok && paperResponse?.ok && watchlistResponse?.ok && contentResponse?.ok);
    return json({
      checkedAt: new Date().toISOString(),
      services: {
        supabaseAuth: { status: "ready" },
        platformDatabase: { status: databaseReady ? "ready" : "not_ready" },
        aiResearch: { status: env.OPENAI_API_KEY ? "configured" : "not_configured" },
        cryptoMarketData: { status: binanceResponse?.ok ? "reachable" : "unavailable" }
      },
      notes: {
        platformDatabase: databaseReady ? null : "Run supabase-platform.sql and verify table permissions.",
        aiResearch: env.OPENAI_API_KEY ? null : "Add OPENAI_API_KEY as a Cloudflare Pages secret for the required environments.",
        cryptoMarketData: binanceResponse?.ok ? null : "The Binance public market-data ping failed; check network access or provider availability."
      }
    });
  } catch (error) {
    console.error("Admin status check failed:", error?.message || "unknown error");
    return json({ error: "System status could not be checked. Try again later." }, 500);
  }
}
