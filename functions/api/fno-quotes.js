const SUPABASE_URL = "https://egvhlkeeryzqjgpkmfpv.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_6w3pwH63pEu9BdctZ4WXfQ_prhggAFBY";
const ALLOWED_ORIGIN = /^https:\/\/(?:[a-z0-9-]+\.)*tradzyra\.pages\.dev$/;
const noStore = {"Cache-Control":"no-store","Content-Type":"application/json; charset=utf-8"};
const json = (body,status=200) => new Response(JSON.stringify(body),{status,headers:noStore});

export async function onRequestGet({request,env}) {
  const origin = request.headers.get("Origin");
  if (origin && !ALLOWED_ORIGIN.test(origin)) return json({message:"Origin not allowed."},403);
  if ((env.GDF_WEB_DISPLAY_APPROVED !== "true" || env.GDF_SIMULATION_APPROVED !== "true")) {
    return json({code:"DISPLAY_ENTITLEMENT_REQUIRED",message:"Written multi-user web display approval and the required exchange approval for simulation use must both be configured before NFO data can be served."},403);
  }
  if (!env.GDF_REST_BASE_URL || !env.GDF_ACCESS_KEY) {
    return json({code:"FEED_NOT_CONFIGURED",message:"Configure GDF_REST_BASE_URL and GDF_ACCESS_KEY as encrypted Cloudflare Pages secrets."},503);
  }
  const authorization=request.headers.get("Authorization")||"";
  const token=authorization.startsWith("Bearer ")?authorization.slice(7):"";
  if(!token||token.length>5000)return json({message:"Sign in to access your personal F&O data session."},401);
  try {
    const authResponse=await fetch(SUPABASE_URL+"/auth/v1/user",{headers:{apikey:SUPABASE_PUBLISHABLE_KEY,Authorization:"Bearer "+token}});
    if(!authResponse.ok)return json({message:"Your session could not be verified. Sign in again."},401);
    const user=await authResponse.json();
    if(!user?.id)return json({message:"Your account could not be verified."},401);
    const base=new URL(env.GDF_REST_BASE_URL);
    if(base.protocol!=="https:")return json({message:"The provider REST endpoint must use HTTPS."},503);
    const endpoint=new URL("GetLastQuoteArrayShortWithClose/",base.toString().endsWith("/")?base.toString():base.toString()+"/");
    endpoint.searchParams.set("accessKey",env.GDF_ACCESS_KEY);
    endpoint.searchParams.set("exchange","NFO");
    endpoint.searchParams.set("instrumentIdentifiers","NIFTY-I+BANKNIFTY-I+FINNIFTY-I+MIDCPNIFTY-I");
    endpoint.searchParams.set("isShortIdentifiers","true");
    const controller=new AbortController();
    const timeout=setTimeout(()=>controller.abort(),9000);
    let response;
    try { response=await fetch(endpoint.toString(),{headers:{Accept:"application/json"},signal:controller.signal,redirect:"error"}); }
    finally { clearTimeout(timeout); }
    if(!response.ok) {
      console.error("NFO provider quote request failed:",response.status);
      return json({message:"The licensed NFO provider could not return a quote snapshot."},502);
    }
    const payload=await response.json();
    const rows=Array.isArray(payload)?payload:(Array.isArray(payload?.data)?payload.data:[]);
    const quotes=rows.map(row=>({
      symbol:row.INSTRUMENTIDENTIFIER??row.InstrumentIdentifier??row.symbol??null,
      last:row.LASTTRADEPRICE??row.LastTradePrice??null,
      bid:row.BUYPRICE??row.BuyPrice??null,
      ask:row.SELLPRICE??row.SellPrice??null,
      close:row.CLOSE??row.Close??null,
      timestamp:row.LASTTRADETIME??row.LastTradeTime??null
    })).filter(row=>row.symbol);
    return json({provider:"Global Datafeeds · NFO",sourceTimestamp: new Date().toISOString(),quotes});
  } catch(error) {
    console.error("NFO quote adapter failed:",error?.message||"unknown error");
    return json({message:"NFO provider request failed. Verify the vendor endpoint, access key and network allowlist."},502);
  }
}
