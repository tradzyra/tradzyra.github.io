(() => {
  "use strict";
  const API = "https://data-api.binance.vision/api/v3";
  const intervals = ["1m","5m","15m","1h","4h","1d","1w","1M"];
  const fmt = (n, d=2) => Number(n).toLocaleString("en-US",{maximumFractionDigits:d});
  const safePair = value => {
    const raw=String(value||"").trim().toUpperCase().replace(/^BINANCE:/,"");
    return /^[A-Z0-9]{5,20}USDT$/.test(raw) ? raw : null;
  };
  function mount(host, options={}) {
    if(!host) return;
    host._tzNativeDispose?.();
    let pair=safePair(options.symbol), interval=intervals.includes(options.interval)?options.interval:"1d";
    let candles=[], socket=null, reconnect=null, retry=1200, disposed=false, loading=false, activeIndex=null;
    const visibleEma=new Set();
    host.replaceChildren();
    const shell=document.createElement("section");
    shell.className="tz-native-chart";
    shell.style.cssText="background:#0b1421;color:#e8f0fb;border:1px solid #243247;border-radius:12px;padding:14px;min-height:390px";
    const top=document.createElement("div");
    top.style.cssText="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap";
    const identity=document.createElement("div");
    const title=document.createElement("strong");title.style.cssText="font:700 15px system-ui";
    const subtitle=document.createElement("div");subtitle.style.cssText="font:10px system-ui;color:#91a0b5;margin-top:4px";
    identity.append(title,subtitle);
    const tools=document.createElement("div");tools.style.cssText="display:flex;gap:5px;flex-wrap:wrap";
    const status=document.createElement("div");status.style.cssText="font:11px system-ui;color:#91a0b5;padding:10px 0";
    const readout=document.createElement("div");readout.style.cssText="font:11px ui-monospace,monospace;color:#c8d6e8;padding:8px 0;min-height:30px";
    const canvas=document.createElement("canvas");canvas.setAttribute("role","img");canvas.setAttribute("aria-label","TradZyra native candlestick and volume chart");canvas.style.cssText="display:block;width:100%;height:330px;touch-action:pan-y";
    const footer=document.createElement("div");footer.style.cssText="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;color:#8290a5;font:10px system-ui;margin-top:6px";
    const source=document.createElement("span");source.textContent="TradZyra Chart Engine · Binance Spot";
    const count=document.createElement("span");footer.append(source,count);
    top.append(identity,tools);shell.append(top,status,readout,canvas,footer);host.append(shell);
    function stopStream(){if(socket){socket.onclose=null;socket.close();socket=null}if(reconnect){clearTimeout(reconnect);reconnect=null}}
    function setStatus(message,color="#91a0b5"){status.textContent=message;status.style.color=color}
    function unsupported(){
      title.textContent=String(options.symbol||"Select instrument");
      subtitle.textContent="TradZyra native chart";
      setStatus("Native chart data is not configured for this instrument. Live NSE/BSE/F&O charts require an authorised exchange-data feed. No TradingView embed or simulated prices are used.","#e9bb69");
      canvas.height=1;canvas.style.height="1px";count.textContent="Feed not configured";
      tools.replaceChildren();
    }
    function draw(){
      const w=Math.max(320,Math.floor(canvas.clientWidth||900)),h=330,dpr=Math.min(2,window.devicePixelRatio||1);
      canvas.width=w*dpr;canvas.height=h*dpr;const c=canvas.getContext("2d");c.scale(dpr,dpr);
      c.fillStyle="#0b1421";c.fillRect(0,0,w,h);
      if(!candles.length)return;
      const left=10,right=78,topY=14,priceBottom=242,volTop=264,volBottom=310;
      const min=Math.min(...candles.map(x=>x.low)),max=Math.max(...candles.map(x=>x.high)),range=max-min||Math.max(1,max*.001);
      const x=i=>left+(i+.5)*(w-left-right)/candles.length;
      const y=p=>topY+(max-p)*(priceBottom-topY)/range;
      c.font="10px system-ui";c.textBaseline="middle";
      for(let i=0;i<5;i++){const yy=topY+i*(priceBottom-topY)/4,price=max-i*range/4;c.strokeStyle="#253348";c.setLineDash([3,5]);c.beginPath();c.moveTo(left,yy);c.lineTo(w-right,yy);c.stroke();c.setLineDash([]);c.fillStyle="#8290a5";c.fillText(fmt(price,price<1?6:2),w-right+7,yy)}
      const maxVol=Math.max(1,...candles.map(x=>x.volume)),step=(w-left-right)/candles.length,bw=Math.max(2,Math.min(11,step*.66));
      candles.forEach((v,i)=>{const xx=x(i),up=v.close>=v.open,col=up?"#28d69b":"#ff647c";c.strokeStyle=col;c.lineWidth=1;c.beginPath();c.moveTo(xx,y(v.high));c.lineTo(xx,y(v.low));c.stroke();c.fillStyle=col;const yy=Math.min(y(v.open),y(v.close)),bh=Math.max(1.4,Math.abs(y(v.open)-y(v.close)));c.fillRect(xx-bw/2,yy,bw,bh);const vh=v.volume/maxVol*(volBottom-volTop);c.globalAlpha=.65;c.fillRect(xx-bw/2,volBottom-vh,bw,vh);c.globalAlpha=1});
      function movingAverage(period){
        if(candles.length<period)return [];
        const alpha=2/(period+1);let value=candles[0].close;const values=[value];
        for(let i=1;i<candles.length;i++){value=candles[i].close*alpha+value*(1-alpha);values.push(value)}
        return values;
      }
      function drawAverage(period,color){
        const values=movingAverage(period);if(!values.length)return;
        c.beginPath();c.strokeStyle=color;c.lineWidth=1.7;c.lineJoin="round";
        values.forEach((value,index)=>{const xx=x(index),yy=y(value);if(index===0)c.moveTo(xx,yy);else c.lineTo(xx,yy)});
        c.stroke();
      }
      if(visibleEma.has(20))drawAverage(20,"#f1c46a");
      if(visibleEma.has(50))drawAverage(50,"#8db6ff");
      if(activeIndex!==null&&candles[activeIndex]){
        const selected=candles[activeIndex],xx=x(activeIndex),yy=y(selected.close);
        c.strokeStyle="#9fb0c4";c.lineWidth=1;c.setLineDash([3,4]);c.beginPath();c.moveTo(xx,topY);c.lineTo(xx,volBottom);c.moveTo(left,yy);c.lineTo(w-right,yy);c.stroke();c.setLineDash([]);
        c.fillStyle="#dce8f7";c.beginPath();c.arc(xx,yy,3,0,Math.PI*2);c.fill();
      }
      const last=candles[candles.length-1],prev=candles[Math.max(0,candles.length-2)];
      c.strokeStyle=last.close>=last.open?"#28d69b":"#ff647c";c.setLineDash([4,4]);c.beginPath();c.moveTo(left,y(last.close));c.lineTo(w-right,y(last.close));c.stroke();c.setLineDash([]);
      const change=last.close-prev.close,pct=prev.close?change/prev.close*100:0;
      title.textContent=pair+" · "+fmt(last.close,last.close<1?6:4);
      subtitle.textContent=(change>=0?"+":"")+fmt(change,last.close<1?6:4)+" ("+(pct>=0?"+":"")+pct.toFixed(2)+"%) · "+interval;
      count.textContent=candles.length+" candles · "+new Date(last.time).toLocaleString();
      readout.textContent="Latest · O "+fmt(last.open,4)+"  H "+fmt(last.high,4)+"  L "+fmt(last.low,4)+"  C "+fmt(last.close,4)+"  Vol "+fmt(last.volume,2);
    }
    function connect(){
      if(disposed||!pair)return;
      try{socket=new WebSocket("wss://stream.binance.com:9443/ws/"+pair.toLowerCase()+"@kline_"+interval)}catch{schedule();return}
      socket.onopen=()=>{retry=1200;setStatus("Live WebSocket connected · Binance Spot","#28d69b")};
      socket.onmessage=e=>{try{const k=JSON.parse(e.data).k;if(!k)return;const row={time:+k.t,open:+k.o,high:+k.h,low:+k.l,close:+k.c,volume:+k.v};if(candles.length&&candles[candles.length-1].time===row.time)candles[candles.length-1]=row;else candles.push(row);if(candles.length>180)candles.shift();draw()}catch{}};
      socket.onerror=()=>setStatus("Live stream interrupted · reconnecting…","#e9bb69");
      socket.onclose=()=>schedule();
    }
    function schedule(){if(disposed||reconnect)return;reconnect=setTimeout(()=>{reconnect=null;connect()},retry);retry=Math.min(30000,retry*2)}
    async function load(){
      if(!pair){unsupported();return}
      loading=true;stopStream();setStatus("Loading historical candles from Binance Spot…");
      try{
        const response=await fetch(API+"/klines?symbol="+encodeURIComponent(pair)+"&interval="+interval+"&limit=180",{cache:"no-store"});
        if(!response.ok)throw new Error("Data request returned "+response.status);
        const rows=await response.json();if(disposed)return;
        candles=rows.map(r=>({time:+r[0],open:+r[1],high:+r[2],low:+r[3],close:+r[4],volume:+r[5]})).filter(r=>Object.values(r).every(Number.isFinite));
        if(candles.length<2)throw new Error("Insufficient candle history");
        draw();setStatus("Historical data loaded · connecting live stream…");connect();
      }catch(error){setStatus("Chart data unavailable: "+error.message,"#ff647c")}
      finally{loading=false}
    }
    function styleToggle(button,active){button.style.background=active?"#173329":"#111d2c";button.style.color=active?"#8ff0c7":"#aab8ca";button.style.borderColor=active?"#4b8b6f":"#2b3a50";button.setAttribute("aria-pressed",String(active))}
    for(const value of intervals){const b=document.createElement("button");b.type="button";b.textContent=value;b.setAttribute("aria-pressed",String(value===interval));b.style.cssText="border:1px solid #2b3a50;background:"+(value===interval?"#173329":"#111d2c")+";color:"+(value===interval?"#8ff0c7":"#aab8ca")+";border-radius:6px;padding:7px 9px;font:600 10px system-ui;cursor:pointer";b.onclick=()=>{interval=value;[...tools.children].filter(x=>intervals.includes(x.textContent)).forEach(x=>styleToggle(x,x===b));load()};tools.append(b)}
    const separator=document.createElement("span");separator.textContent="Indicators";separator.style.cssText="align-self:center;color:#8290a5;font:10px system-ui;margin:0 3px 0 7px";tools.append(separator);
    [[20,"EMA 20","#f1c46a"],[50,"EMA 50","#8db6ff"]].forEach(([period,label,color])=>{const b=document.createElement("button");b.type="button";b.textContent=label;b.setAttribute("aria-label","Toggle "+label);b.setAttribute("aria-pressed","false");b.style.cssText="border:1px solid #2b3a50;background:#111d2c;color:"+color+";border-radius:6px;padding:7px 9px;font:600 10px system-ui;cursor:pointer";b.addEventListener("click",()=>{if(visibleEma.has(period))visibleEma.delete(period);else visibleEma.add(period);styleToggle(b,visibleEma.has(period));draw()});tools.append(b)});
    canvas.addEventListener("pointermove",event=>{if(!candles.length)return;const rect=canvas.getBoundingClientRect(),index=Math.max(0,Math.min(candles.length-1,Math.floor((event.clientX-rect.left)/rect.width*candles.length))),v=candles[index];activeIndex=index;readout.textContent=new Date(v.time).toLocaleString()+" · O "+fmt(v.open,4)+" · H "+fmt(v.high,4)+" · L "+fmt(v.low,4)+" · C "+fmt(v.close,4)+" · Vol "+fmt(v.volume,2);draw()});
    canvas.addEventListener("pointerleave",()=>{activeIndex=null;draw()});
    const resize=()=>draw();window.addEventListener("resize",resize);
    host._tzNativeDispose=()=>{disposed=true;stopStream();window.removeEventListener("resize",resize)};
    load();
  }
  window.TradZyraNativeChart={mount};
})();