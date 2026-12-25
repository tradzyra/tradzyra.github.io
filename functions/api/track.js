export async function onRequestPost({ request, env }) {
  try {
    const origin = request.headers.get("Origin");

    if (origin && origin !== "https://tradzyra.pages.dev") {
      return new Response("Forbidden", { status: 403 });
    }

    const body = await request.json();

    const visitorId = String(body.visitor_id || "").slice(0, 100);
    const pagePath = String(body.page_path || "").slice(0, 300);
    const deviceType = String(body.device_type || "").slice(0, 30);
    const referrer = String(body.referrer || "").slice(0, 500);

    if (!visitorId || !pagePath.startsWith("/")) {
      return new Response("Invalid data", { status: 400 });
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
          referrer: referrer
        })
      }
    );

    if (!response.ok) {
      console.error("Supabase tracking error:", await response.text());
      return new Response("Tracking failed", { status: 502 });
    }

    return new Response("Recorded", { status: 200 });

  } catch (error) {
    console.error("Tracking error:", error);
    return new Response("Server error", { status: 500 });
  }
}
