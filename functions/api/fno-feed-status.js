const noStore = {"Cache-Control":"no-store","Content-Type":"application/json; charset=utf-8"};
const json = (body,status=200) => new Response(JSON.stringify(body),{status,headers:noStore});

export async function onRequestGet({env}) {
  const restConfigured = Boolean(env.GDF_REST_BASE_URL && env.GDF_ACCESS_KEY);
  const streamConfigured = Boolean(env.GDF_WS_URL && env.GDF_ACCESS_KEY && env.FNO_STREAM_SECRET);
  const approved = env.GDF_WEB_DISPLAY_APPROVED === "true";
  return json({
    ready: restConfigured && streamConfigured && approved,
    futuresQuotes: restConfigured && approved,
    optionChain: streamConfigured && approved,
    displayEntitlementApproved: approved,
    provider: "Global Datafeeds · NFO",
    message: !approved
      ? "The provider credentials and explicit web-display entitlement must be configured before exchange data is shown."
      : !restConfigured || !streamConfigured
        ? "The NFO feed is not fully configured. Add the provider REST/WebSocket URLs and access key as Cloudflare secrets."
        : "NFO feed configured."
  });
}
