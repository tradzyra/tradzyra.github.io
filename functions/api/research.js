const SUPABASE_URL = "https://egvhlkeeryzqjgpkmfpv.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_6w3pwH63pEu9BdctZ4WXfQ_prhggAFBY";
const ALLOWED_ORIGINS = new Set([
  "https://tradzyra.pages.dev",
  "https://feature-platform-build.tradzyra.pages.dev"
]);

const json = (body, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "Vary": "Origin"
  }
});

export async function onRequestPost({ request, env }) {
  const origin = request.headers.get("Origin");
  if (!origin || !ALLOWED_ORIGINS.has(origin)) return json({ error: "Origin not allowed." }, 403);
  if (!env.OPENAI_API_KEY) return json({ error: "AI research is not configured yet." }, 503);
  if (!env.SUPABASE_SECRET_KEY) return json({ error: "Server authentication is not configured." }, 503);

  const authorization = request.headers.get("Authorization") || "";
  const token = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
  if (!token || token.length > 5000) return json({ error: "Sign in to use AI Research." }, 401);

  let question;
  try {
    const body = await request.json();
    question = typeof body.question === "string" ? body.question.trim() : "";
  } catch {
    return json({ error: "Invalid request body." }, 400);
  }
  if (!question || question.length > 2000) return json({ error: "Enter a question of up to 2,000 characters." }, 400);

  try {
    const userResponse = await fetch(SUPABASE_URL + "/auth/v1/user", {
      headers: {
        apikey: SUPABASE_PUBLISHABLE_KEY,
        Authorization: "Bearer " + token
      }
    });
    if (!userResponse.ok) return json({ error: "Your session could not be verified. Sign in again." }, 401);
    const user = await userResponse.json();
    if (!user?.id) return json({ error: "Your session could not be verified." }, 401);

    const quotaResponse = await fetch(SUPABASE_URL + "/rest/v1/rpc/consume_tz_ai_quota", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        apikey: env.SUPABASE_SECRET_KEY,
        Authorization: "Bearer " + env.SUPABASE_SECRET_KEY
      },
      body: JSON.stringify({
        p_user_id: user.id,
        p_limit: 10,
        p_window_seconds: 3600
      })
    });
    if (!quotaResponse.ok) {
      console.error("AI quota check failed:", quotaResponse.status);
      return json({ error: "AI usage control is unavailable. Please try again later." }, 503);
    }
    const allowed = await quotaResponse.json();
    if (allowed !== true) return json({ error: "Hourly AI question limit reached. Try again later." }, 429);

    const aiResponse = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + env.OPENAI_API_KEY
      },
      body: JSON.stringify({
        model: env.OPENAI_MODEL || "gpt-6.3-astra",
        instructions: "You are TradZyra Research, an educational financial-markets explainer. Explain concepts clearly and distinguish facts from assumptions. Do not provide personalised investment advice, buy/sell/hold recommendations, price targets, guaranteed returns, or instructions to trade. Do not claim to have live prices, current filings, or news unless the user supplies the data in the prompt. Encourage verification against primary sources. Explain uncertainty and material risks. Keep the answer concise and structured. If asked for a specific security recommendation, explain the analytical framework instead of recommending an action.",
        input: question,
        max_output_tokens: 800,
        store: false
      })
    });

    const result = await aiResponse.json();
    if (!aiResponse.ok) {
      console.error("OpenAI Responses API error:", aiResponse.status, result?.error?.type || "unknown");
      return json({ error: "The research service could not complete this request. Try again later." }, 502);
    }
    const answer = result.output_text || (result.output || [])
      .filter(item => item.type === "message")
      .flatMap(item => item.content || [])
      .filter(part => part.type === "output_text")
      .map(part => part.text)
      .join("\n");
    if (!answer) return json({ error: "The research service returned no text. Try again." }, 502);
    return json({ answer });
  } catch (error) {
    console.error("AI research request failed:", error?.message || "unknown error");
    return json({ error: "Research request failed. Please try again." }, 500);
  }
}
