const noStore = {"Cache-Control":"no-store","Content-Type":"application/json; charset=utf-8"};
const json = (body,status=200) => new Response(JSON.stringify(body),{status,headers:noStore});

export async function onRequestGet({env}) {
  const restConfigured = Boolean(env.GDF_REST_BASE_URL && env.GDF_ACCESS_KEY);
  const streamConfigured = Boolean(env.GDF_WS_URL && env.GDF_ACCESS_KEY && env.FNO_STREAM_SECRET);
  const displayApproved = env.GDF_WEB_DISPLAY_APPROVED === "true";
  const simulationApproved = env.GDF_SIMULATION_APPROVED === "true";
  const approved = displayApproved && simulationApproved;
  return json({
    ready: restConfigured && streamConfigured && approved,
    futuresQuotes: restConfigured && approved,
    optionChain: streamConfigured && approved,
    displayEntitlementApproved: displayApproved,
    exchangeSimulationApproval: simulationApproved,
    provider: "Global Datafeeds · NFO",
    message: !displayApproved
      ? "A standard single-subscriber API key is not enough. Written multi-user website display/redistribution approval is required before NFO data can be shown."
      : !simulationApproved
        ? "Because the platform includes simulated trading features, the required exchange approval for simulation use must also be in place."
        : !approved
          ? "The provider credentials and approvals must be configured before exchange data is shown."
      : !restConfigured || !streamConfigured
        ? "The NFO feed is not fully configured. Add the provider REST/WebSocket URLs and access key as Cloudflare secrets."
        : "NFO feed configured."
  });
}
