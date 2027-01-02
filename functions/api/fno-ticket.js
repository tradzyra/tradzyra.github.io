const SUPABASE_URL = "https://egvhlkeeryzqjgpkmfpv.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_6w3pwH63pEu9BdctZ4WXfQ_prhggAFBY";
const ALLOWED_ORIGIN = /^https:\/\/(?:[a-z0-9-]+\.)*tradzyra\.pages\.dev$/;
const json = (body,status=200) => new Response(JSON.stringify(body),{status,headers:{"Cache-Control":"no-store","Content-Type":"application/json; charset=utf-8"}});
const encoder=new TextEncoder();
const b64url=bytes=>btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
async function sign(value,secret){
 const key=await crypto.subtle.importKey("raw",encoder.encode(secret),{name:"HMAC",hash:"SHA-256"},false,["sign"]);
 return b64url(await crypto.subtle.sign("HMAC",key,encoder.encode(value)));
}

export async function onRequestPost({request,env}) {
 const origin=request.headers.get("Origin");
 if(!origin||!ALLOWED_ORIGIN.test(origin))return json({message:"Origin not allowed."},403);
 if(env.GDF_WEB_DISPLAY_APPROVED!=="true"||env.GDF_SIMULATION_APPROVED!=="true")return json({message:"Written multi-user web display approval and the required exchange approval for simulation use must both be configured before the option-chain stream can be enabled."},403);
 if(!env.GDF_WS_URL||!env.GDF_ACCESS_KEY||!env.FNO_STREAM_SECRET)return json({message:"The authorised NFO WebSocket feed is not configured in Cloudflare Pages."},503);
 const authorization=request.headers.get("Authorization")||"";
 const bearer=authorization.startsWith("Bearer ")?authorization.slice(7):"";
 if(!bearer||bearer.length>5000)return json({message:"Sign in before connecting the option chain."},401);
 try{
  const auth=await fetch(SUPABASE_URL+"/auth/v1/user",{headers:{apikey:SUPABASE_PUBLISHABLE_KEY,Authorization:"Bearer "+bearer}});
  if(!auth.ok)return json({message:"Your session could not be verified. Sign in again."},401);
  const user=await auth.json();if(!user?.id)return json({message:"Your account could not be verified."},401);
  const body=await request.json();
  const products=["NIFTY","BANKNIFTY","FINNIFTY","MIDCPNIFTY"];
  const product=String(body.product||"");
  const expiry=String(body.expiry||"").toUpperCase();
  const strike=Number(body.strike),depth=Number(body.depth);
  if(!products.includes(product)||!/^\d{2}(JAN|FEB|MAR|APR|MAY|JUN|JUL|AUG|SEP|OCT|NOV|DEC)20\d{2}$/.test(expiry)||!(strike>0&&Number.isFinite(strike))||![5,10,15,20].includes(depth))return json({message:"Invalid underlying, expiry, strike or chain depth."},400);
  const payload={sub:user.id,exp:Date.now()+5*60*1000,product,expiry,strike,depth};
  const encoded=b64url(encoder.encode(JSON.stringify(payload)));
  const signature=await sign(encoded,env.FNO_STREAM_SECRET);
  return json({ticket:encoded+"."+signature,expiresIn:300});
 }catch(error){
  console.error("FNO ticket issue failed:",error?.message||"unknown error");
  return json({message:"Could not prepare a secure market-data ticket."},500);
 }
}
