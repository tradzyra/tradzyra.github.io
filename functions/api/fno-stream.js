const ALLOWED_ORIGIN = /^https:\/\/(?:[a-z0-9-]+\.)*tradzyra\.pages\.dev$/;
const encoder=new TextEncoder();
const b64url=bytes=>btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
function decodeB64url(value){const raw=value.replace(/-/g,"+").replace(/_/g,"/");return Uint8Array.from(atob(raw+"=".repeat((4-raw.length%4)%4)),c=>c.charCodeAt(0))}
async function sign(value,secret){
 const key=await crypto.subtle.importKey("raw",encoder.encode(secret),{name:"HMAC",hash:"SHA-256"},false,["sign"]);
 return b64url(await crypto.subtle.sign("HMAC",key,encoder.encode(value)));
}
async function verifyTicket(token,secret){
 const parts=String(token||"").split(".");if(parts.length!==2)return null;
 const expected=await sign(parts[0],secret);
 if(expected!==parts[1])return null;
 try{const payload=JSON.parse(new TextDecoder().decode(decodeB64url(parts[0])));return payload&&payload.sub&&payload.exp>Date.now()?payload:null}catch{return null}
}
const status=(server,ok,message)=>{try{server.send(JSON.stringify({type:"status",ok,message}))}catch{}};

export async function onRequest({request,env}) {
 if(request.headers.get("Upgrade")?.toLowerCase()!=="websocket")return new Response("WebSocket upgrade required.",{status:426});
 const origin=request.headers.get("Origin");
 if(!origin||!ALLOWED_ORIGIN.test(origin))return new Response("Origin not allowed.",{status:403});
 if(env.GDF_WEB_DISPLAY_APPROVED!=="true"||env.GDF_SIMULATION_APPROVED!=="true"||!env.GDF_WS_URL||!env.GDF_ACCESS_KEY||!env.FNO_STREAM_SECRET)return new Response("Licensed NFO stream and required display/simulation approvals are not configured.",{status:503});
 const url=new URL(request.url),ticket=await verifyTicket(url.searchParams.get("ticket"),env.FNO_STREAM_SECRET);
 if(!ticket)return new Response("Invalid or expired feed ticket.",{status:401});
 const product=url.searchParams.get("product"),expiry=url.searchParams.get("expiry")?.toUpperCase(),strike=Number(url.searchParams.get("strike")),depth=Number(url.searchParams.get("depth"));
 if(product!==ticket.product||expiry!==ticket.expiry||strike!==ticket.strike||depth!==ticket.depth||!["NIFTY","BANKNIFTY","FINNIFTY","MIDCPNIFTY"].includes(product))return new Response("Feed ticket does not match the requested option chain.",{status:400});
 let upstreamUrl;
 try{upstreamUrl=new URL(env.GDF_WS_URL);if(upstreamUrl.protocol!=="wss:")throw Error("Use a secure wss:// provider endpoint.")}catch{return new Response("The configured vendor WebSocket URL is invalid.",{status:503})}
 try{
  const [client,server]=Object.values(new WebSocketPair());
  server.accept();
  const upstream=new WebSocket(upstreamUrl.toString());
  let subscribed=false,closed=false;
  const safeClose=(socket,code,reason)=>{try{if(socket.readyState===WebSocket.OPEN||socket.readyState===WebSocket.CONNECTING)socket.close(code,reason)}catch{}};
  const heartbeat=setTimeout(()=>{if(!subscribed){status(server,false,"Provider authentication timed out. Verify the WebSocket URL and access key.");safeClose(server,1011,"Provider authentication timeout");safeClose(upstream,1011,"Provider authentication timeout")}},12000);
  upstream.addEventListener("open",()=>{
    upstream.send(JSON.stringify({MessageType:"Authenticate",Password:env.GDF_ACCESS_KEY}));
  });
  upstream.addEventListener("message",event=>{
    let data;try{data=JSON.parse(event.data)}catch{return}
    if(data.MessageType==="AuthenticateResult"){
      if(data.Complete===true){
        subscribed=true;clearTimeout(heartbeat);
        status(server,true,"Authenticated · NFO option-chain stream active for "+product+" "+expiry+".");
        upstream.send(JSON.stringify({MessageType:"SubscribeOptionChain",Exchange:"NFO",Product:product,Expiry:expiry,StrikePrice:strike,Depth:depth}));
      }else{
        status(server,false,"The NFO provider rejected the access key.");
        safeClose(server,1008,"Provider authentication failed");safeClose(upstream,1008,"Provider authentication failed");
      }
      return;
    }
    if(subscribed){try{server.send(JSON.stringify({type:"data",data}))}catch{}}
  });
  upstream.addEventListener("error",()=>{status(server,false,"The upstream data connection failed.");safeClose(server,1011,"Upstream connection failed")});
  upstream.addEventListener("close",()=>{if(!closed){closed=true;status(server,false,"The provider stream closed.");safeClose(server,1000,"Provider stream closed")}});
  server.addEventListener("close",()=>{closed=true;clearTimeout(heartbeat);safeClose(upstream,1000,"Browser disconnected")});
  server.addEventListener("message",event=>{
    try{const message=JSON.parse(event.data);if(message.type==="unsubscribe"&&subscribed){upstream.send(JSON.stringify({MessageType:"SubscribeOptionChain",Exchange:"NFO",Product:product,Expiry:expiry,StrikePrice:strike,Depth:depth,Unsubscribe:true}));safeClose(upstream,1000,"Unsubscribed")}}catch{}
  });
  return new Response(null,{status:101,webSocket:client,headers:{"Cache-Control":"no-store"}});
 }catch(error){
  console.error("NFO stream proxy failed:",error?.message||"unknown error");
  return new Response("The NFO provider stream could not be opened.",{status:502});
 }
}
