// Market Flow: live Binance crypto data, practice levels, Ctrl/Cmd+K search.
const UPC = "#3ee6b0", DNC = "#ff5d7a";
const skip = /^(USDC|FDUSD|TUSD|USDP|DAI|EUR|USD1|RLUSD|USDE|XUSD|BFUSD)USDT$/;
let flow = [], stamp = 0, busy = false, picked = "";
const candles = async (s, tf = "15m", lim = 96) => {
  const r = await fetch(API + "klines?symbol=" + s + "&interval=" + tf + "&limit=" + lim);
  if (!r.ok) throw 0;
  return (await r.json()).map(k => ({ o: +k[1], h: +k[2], l: +k[3], c: +k[4] }));
};
function levels(k) {
  const up = k.at(-1).c >= k[0].o, recent = k.slice(-32);
  const s1 = Math.min(...recent.map(x => x.l)), r1 = Math.max(...recent.map(x => x.h)), p = k.at(-1).c;
  let z = null, best = 0;
  for (let i = 0; i < k.length - 4; i++) {
    const move = (k[i + 3].c / k[i].c - 1) * (up ? 1 : -1);
    if ((up ? k[i].c < k[i].o : k[i].c > k[i].o) && move > best) { best = move; z = k[i]; }
  }
  const risk = z ? (up ? p - z.l : z.h - p) : 0, reward = up ? r1 - p : p - s1;
  return { up, p, s1, r1, z, rr: risk > 0 && reward > 0 ? "1:" + (reward / risk).toFixed(1) : "n/a", ch: (p / k[0].o - 1) * 100 };
}
const path = (v, w, h, lo, hi) => v.map((y, i) => (i ? "L" : "M") + (i * w / (v.length - 1)).toFixed(1) + " " + (h - 6 - (y - lo) / (hi - lo || 1) * (h - 12)).toFixed(1)).join("");
function river() {
  const lines = flow.map(f => f.k.map(x => (x.c / f.k[0].o - 1) * 100)), all = lines.flat();
  const lo = Math.min(0, ...all), hi = Math.max(0, ...all), zero = 334 - (0 - lo) / (hi - lo || 1) * 328;
  return '<svg class="river" viewBox="0 0 900 340" role="img" aria-label="Percentage change of the strongest and weakest pairs over 24 hours"><path d="M0 ' + zero + 'H900" stroke="#94a3c4" stroke-dasharray="3 6"/>' +
    lines.map((v, i) => '<path class="ln" pathLength="1" data-d="' + flow[i].s + '" d="' + path(v, 900, 340, lo, hi) + '" fill="none" stroke="' + (flow[i].up ? UPC : DNC) + '" style="animation-delay:' + i * 60 + 'ms"><title>' + flow[i].s + " " + flow[i].ch.toFixed(2) + "%</title></path>").join("") + "</svg>";
}
function card(f) {
  const c = f.k.map(x => x.c), col = f.up ? UPC : DNC;
  return '<button class="sig ' + (f.up ? "bull" : "bear") + '" data-d="' + f.s + '"><span><b>' + f.s + "</b><em>" + (f.up ? "BULLISH" : "BEARISH") + "</em></span><span><strong>" + n(f.p) + '</strong><i style="color:' + col + '">' + f.ch.toFixed(2) + '%</i></span><svg viewBox="0 0 200 50"><path d="' + path(c, 200, 50, Math.min(...c), Math.max(...c)) + '" fill="none" stroke="' + col + '" stroke-width="2"/></svg><small>ZONE ' + (f.z ? n(f.z.l) + " to " + n(f.z.h) : "none") + "<br>S1 " + n(f.s1) + " · R1 " + n(f.r1) + " · R:R " + f.rr + "</small></button>";
}
function drawFlow() {
  if (!$("flow")) return;
  const side = up => flow.filter(f => f.up === up).sort((a, b) => up ? b.ch - a.ch : a.ch - b.ch).slice(0, 4);
  const bulls = flow.filter(f => f.up).length;
  $("flow").innerHTML = '<div class="meter" title="Bullish share of tracked pairs"><i style="width:' + 100 * bulls / flow.length + '%"></i></div><p><b class="up">▲ ' + bulls + ' bullish</b> · <b class="dn">▼ ' + (flow.length - bulls) + ' bearish</b> <span class="m">updated ' + new Date(stamp).toLocaleTimeString() + '</span></p><div class="flowgrid"><div class="card">' + river() + '<div id="detail" class="m">Tap a line or a card for its candle chart.</div></div><div>' + side(true).map(card).join("") + side(false).map(card).join("") + "</div></div>";
  if (picked) detail(picked);
}
async function loadFlow() {
  if (busy || !coins.length) return;
  busy = true;
  try {
    const top = coins.filter(c => !skip.test(c.symbol)).slice(0, 60).sort((a, b) => b.priceChangePercent - a.priceChangePercent);
    const set = [...top.slice(0, 8), ...top.slice(-8)];
    flow = await Promise.all(set.map(async c => { const k = await candles(c.symbol); return { s: c.symbol, k, ...levels(k) }; }));
    stamp = Date.now(); drawFlow();
  } catch (e) { if ($("flow")) $("flow").textContent = "Live data unavailable. Retrying shortly."; }
  busy = false;
}
async function detail(s, tf = "15m") {
  picked = s;
  try {
    const k = await candles(s, tf, 80), f = levels(k), box = $("detail");
    if (!box) return;
    const lo = Math.min(...k.map(x => x.l)), hi = Math.max(...k.map(x => x.h)), y = v => 250 - (v - lo) / (hi - lo || 1) * 240;
    const line = (v, t, c) => '<path d="M0 ' + y(v) + 'H800" stroke="' + c + '" stroke-dasharray="6 5"/><text x="796" y="' + (y(v) + (t === "S1" ? -4 : 12)) + '" text-anchor="end" fill="' + c + '" font-size="12">' + t + " " + n(v) + "</text>";
    box.innerHTML = '<div class="row"><b>' + esc(s) + "</b>" + ["5m", "15m", "1h", "4h", "1d"].map(t => '<button data-tf="' + t + '"' + (t === tf ? ' class="sel"' : "") + ">" + t + "</button>").join("") + '</div><svg viewBox="0 0 800 260" role="img" aria-label="Candlestick chart">' +
      (f.z ? '<rect x="0" width="800" y="' + y(f.z.h) + '" height="' + Math.max(2, y(f.z.l) - y(f.z.h)) + '" fill="#8b7cff33"/>' : "") +
      k.map((x, i) => { const c = x.c >= x.o ? UPC : DNC, px = i * 10 + 5; return '<path d="M' + px + " " + y(x.h) + "V" + y(x.l) + '" stroke="' + c + '"/><rect x="' + (px - 3.5) + '" width="7" y="' + y(Math.max(x.o, x.c)) + '" height="' + Math.max(1, Math.abs(y(x.o) - y(x.c))) + '" fill="' + c + '"/>'; }).join("") +
      line(f.r1, "R1", DNC) + line(f.s1, "S1", UPC) + "</svg><small>Purple band: order block candidate. Practice levels from a simple rule, not trading signals.</small>";
  } catch (e) { if ($("detail")) $("detail").textContent = "Could not load this chart."; }
}
V.flow = () => '<h2>Market Flow <span class="live">LIVE CRYPTO</span></h2><button id="find2" class="search">Search a pair… <kbd>⌘K</kbd></button><div id="flow">Loading live data…</div>';
const prevRender = render;
render = function () { prevRender(); if (page() === "flow") flow.length ? drawFlow() : loadFlow(); };
onhashchange = render;
const fa = document.createElement("a"); fa.href = "#flow"; fa.textContent = "⚡ Market Flow";
document.querySelector("nav b").after(fa);

const pal = document.createElement("dialog");
pal.innerHTML = '<input id="pq" placeholder="Type BTC, ETH, SOL…" aria-label="Search pair"><div id="pr"></div>';
document.body.append(pal);
const openPal = () => { pal.showModal(); $("pq").value = ""; hits(); };
const hits = () => ($("pr").innerHTML = coins.filter(c => c.symbol.includes($("pq").value.toUpperCase())).slice(0, 8).map(c => '<button data-go="' + c.symbol + '">' + c.symbol + " <span>" + n(c.lastPrice) + "</span></button>").join("") || "No match");
addEventListener("keydown", e => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); openPal(); } });
pal.oninput = hits;
pal.onclick = e => { const b = e.target.closest("[data-go]"); if (b) { picked = b.dataset.go; location.hash = "flow"; detail(picked); } if (b || e.target === pal) pal.close(); };
$("app").addEventListener("click", e => {
  const d = e.target.closest("[data-d]"), tf = e.target.closest("[data-tf]");
  if (e.target.closest("#find2")) openPal();
  else if (tf) detail(picked, tf.dataset.tf);
  else if (d) { detail(d.dataset.d); setTimeout(() => $("detail")?.scrollIntoView({ behavior: "smooth", block: "nearest" }), 300); }
});

// AI assistant (needs the Cloudflare AI binding); falls back to the built-in glossary.
const glossary = $("q").onkeydown;
$("q").placeholder = "Ask anything about markets, press Enter";
$("q").onkeydown = async e => {
  if (e.key !== "Enter" || !e.target.value.trim()) return;
  const q = e.target.value.trim(); $("ans").textContent = "Thinking…";
  try {
    const s = (await window.pzdb.auth.getSession()).data.session;
    const r = await fetch("/api/ask", { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + s.access_token }, body: JSON.stringify({ q, pair: picked }) });
    if (!r.ok) throw 0;
    $("ans").textContent = (await r.json()).answer;
  } catch (x) { glossary(e); }
};
setInterval(() => { if (page() === "flow" && Date.now() - stamp > 60000 && !document.hidden) loadFlow(); }, 3000);
const prevRows = rows;
rows = function () { prevRows(); if (page() === "flow" && !stamp) loadFlow(); };
if (!location.hash) location.hash = "flow";
render();
