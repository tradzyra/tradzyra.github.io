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

export async function onRequestPost({ request, env }) {
  const origin = request.headers.get("Origin");
  if (!origin || !ALLOWED_ORIGIN.test(origin)) return json({ error: "Origin not allowed." }, 403);
  if (!env.OPENAI_API_KEY) return json({ error: "AI research is not configured yet." }, 503);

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

    const featureResponse = await fetch(SUPABASE_URL + "/rest/v1/tz_site_settings?select=value&key=eq.feature_ai_research&limit=1", {
      headers: {
        apikey: SUPABASE_PUBLISHABLE_KEY,
        Authorization: "Bearer " + token
      }
    });
    if (featureResponse.ok) {
      const settings = await featureResponse.json();
      if (settings[0]?.value?.enabled === false) return json({ error: "AI Research is currently disabled by the platform owner." }, 403);
    } else if (featureResponse.status !== 404) {
      return json({ error: "Platform feature settings are unavailable. Please try again later." }, 503);
    }

    const quotaResponse = await fetch(SUPABASE_URL + "/rest/v1/rpc/consume_tz_ai_quota", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        apikey: SUPABASE_PUBLISHABLE_KEY,
        Authorization: "Bearer " + token
      },
      body: "{}"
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
        model: env.OPENAI_MODEL || "gpt-6.2-sol",
        instructions: "You are TradZyra Research, an educational financial-markets research assistant. Use current web sources when the question concerns recent market, company, regulatory or economic information. Explain concepts clearly, distinguish sourced facts from assumptions, identify publication dates and data limitations, and cite sources used. Prefer company filings, exchange notices, regulators, central banks and other primary sources. Do not provide personalised investment advice, buy/sell/hold recommendations, price targets, guaranteed returns, or instructions to trade. Explain uncertainty and material risks. Keep the answer concise and structured. If asked for a specific security recommendation, explain the analytical framework instead of recommending an action.",
        input: question,
        tools: [{ type: "web_search" }],
        tool_choice: "auto",
        max_tool_calls: 2,
        max_output_tokens: 1000,
        store: false
      })
    });

    const result = await aiResponse.json();
    if (!aiResponse.ok) {
      console.error("OpenAI Responses API error:", aiResponse.status, result?.error?.type || "unknown");
      return json({ error: "The research service could not complete this request. Try again later." }, 502);
    }
    const messages = (result.output || []).filter(item => item.type === "message");
    const answer = result.output_text || messages
      .flatMap(item => item.content || [])
      .filter(part => part.type === "output_text")
      .map(part => part.text)
      .join("\n");
    if (!answer) return json({ error: "The research service returned no text. Try again." }, 502);
    const citations = [];
    for (const item of messages) {
      for (const part of item.content || []) {
        for (const annotation of part.annotations || []) {
          if (annotation.type === "url_citation" && annotation.url && !citations.some(source => source.url === annotation.url)) {
            citations.push({ title: annotation.title || annotation.url, url: annotation.url, start_index: annotation.start_index, end_index: annotation.end_index });
          }
        }
      }
    }
    return json({ answer, citations: citations.slice(0, 8) });
  } catch (error) {
    console.error("AI research request failed:", error?.message || "unknown error");
    return json({ error: "Research request failed. Please try again." }, 500);
  }
}
