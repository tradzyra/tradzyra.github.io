
export async function onRequestPost({ request, env }) {
  const reply = (message, status) =>
    new Response(JSON.stringify({ message }), {
      status,
      headers: { "Content-Type": "application/json" }
    });

  try {
    if (!env.SUPABASE_SECRET_KEY) {
      return reply("SUPABASE_SECRET_KEY is missing", 500);
    }

    const origin = request.headers.get("Origin");

    if (origin && origin !== "https://tradzyra.pages.dev") {
      return reply("Invalid origin", 403);
    }

    let body;

    try {
      body = await request.json();
    } catch {
      return reply("Invalid JSON request", 400);
    }

    const visitorId = String(body.visitor_id || "").slice(0, 100);
    const pagePath = String(body.page_path || "").slice(0, 300);
    const deviceType = String(body.device_type || "").slice(0, 30);
    const referrer = String(body.referrer || "").slice(0, 500);

    if (!visitorId || !pagePath.startsWith("/")) {
      return reply("Invalid visitor data", 400);
    }

    const response = await fetch(
      "https://egvhlkeeryzqjgpkmfpv.supabase.co/rest/v1/site_visits",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "apikey": env.SUPABASE_SECRET_KEY,
          "Prefer": "return=minimal"
        },
        body: JSON.stringify({
          visitor_id: visitorId,
          page_path: pagePath,
          device_type: deviceType,
          referrer
        })
      }
    );

    if (!response.ok) {
      console.error(
        "Supabase insert failed:",
        response.status,
        await response.text()
      );

      return reply("SUPABASE_REJECTED_" + response.status, 502);
    }

    return reply("Visit recorded", 200);

  } catch (error) {
    console.error("Tracking exception:", error.message);
    return reply("SERVER_EXCEPTION", 500);
  }
}
