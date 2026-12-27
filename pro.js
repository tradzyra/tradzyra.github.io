// Pro tools: watchlist, price alerts, position size, technical meter, heatmaps, calendar.
let T = { watch: ["BTCUSDT", "ETHUSDT"], alerts: [] };
try { const x = JSON.parse(localStorage.getItem("tz_tools")); if (x && x.watch && x.alerts) T = x; } catch (e) {}
const keep = () => { try { localStorage.setItem("tz_tools", JSON.stringify(T)); } catch (e) {} };
const price = s => { const c = coins.find(c => c.symbol === s); return c ? +c.lastPrice : null; };
const field = (id, label, value = "") => '<label>' + label + ' <input id="' + id + '" value="' + value + '" style="width:120px"></label>';

V.tools = () => '<h2>Trader tools</h2><div class="two"><div class="card"><h3>Watchlist and alerts</h3><div class="row">' + field("ws", "Pair", "SOLUSDT") + '<button id="wadd">Watch</button></div><div id="wl">Loading prices...</div><div class="row">' + field("ap", "Alert at price") + '<button id="aadd">Set alert for this pair</button></div><p class="m">Crypto only. Alerts work while this page is open.</p><p id="am2" role="status"></p></div><div class="card"><h3>Position size calculator</h3><div class="row">' + field("cap", "Capital", 100000) + field("rp", "Risk %", 1) + field("en", "Entry", 500) + field("sl", "Stop-loss", 480) + '</div><p id="calc" aria-live="polite"></p></div></div><div id="ta"></div>';
V.heat = () => '<h2>Heatmaps</h2><div id="h1w"></div><div id="h2w"></div>';
V.calendar = () => '<h2>Economic calendar</h2><div id="ev"></div>';

function drawWatch() {
  if (!$("wl")) return;
  $("wl").innerHTML = T.watch.map(s => '<div class="row"><b>' + esc(s) + '</b><span>' + (price(s) === null ? "-" : n(price(s))) + '</span><button data-rm="' + esc(s) + '">Remove</button></div>').join("");
}
function calc() {
  if (!$("calc")) return;
  const [c, r, e, s] = ["cap", "rp", "en", "sl"].map(i => +$(i).value), gap = Math.abs(e - s);
  if (!(c > 0 && r > 0 && e > 0 && s > 0 && gap > 0)) { $("calc").textContent = "Fill all four with positive numbers."; return; }
  const qty = Math.floor(Math.min(c * r / 100 / gap, c / e) * 1e4) / 1e4;
  $("calc").textContent = "Quantity: " + n(qty) + " | Position value: " + n(qty * e) + " | Loss at stop: " + n(qty * gap) + " (before fees and price gaps)";
}
const baseRender = render;
render = function () {
  baseRender();
  const p = page();
  if (p === "tools") { drawWatch(); calc(); widget($("ta"), "technical-analysis", { symbol: "BINANCE:BTCUSDT", interval: "1D", height: 420 }); }
  if (p === "heat") {
    widget($("h1w"), "stock-heatmap", { dataSource: "SENSEX", grouping: "sector", blockSize: "market_cap_basic", blockColor: "change", height: 500 });
    widget($("h2w"), "crypto-coins-heatmap", { dataSource: "Crypto", blockSize: "market_cap_calc", blockColor: "24h_close_change|5", height: 500 });
  }
  if (p === "calendar") widget($("ev"), "events", { countryFilter: "in,us,gb,jp,cn,sg", importanceFilter: "0,1" });
};
onhashchange = render;
[["tools", "Tools"], ["heat", "Heatmap"], ["calendar", "Calendar"]].forEach(([h, t]) => {
  const a = document.createElement("a"); a.href = "#" + h; a.textContent = t; document.querySelector("nav").append(a);
});
$("app").addEventListener("input", calc);
$("app").addEventListener("click", e => {
  const t = e.target;
  if (t.id === "wadd") { const s = $("ws").value.trim().toUpperCase(); if (price(s) === null) $("am2").textContent = "Pair not found."; else if (!T.watch.includes(s)) T.watch.push(s); }
  else if (t.id === "aadd") {
    const s = $("ws").value.trim().toUpperCase(), at = +$("ap").value, now = price(s);
    if (now === null || !(at > 0)) { $("am2").textContent = "Enter a valid pair and price."; return; }
    T.alerts.push({ s, at, up: at > now }); $("am2").textContent = "Alert set for " + s + " at " + n(at);
  } else if (t.dataset.rm) T.watch = T.watch.filter(s => s !== t.dataset.rm);
  else return;
  keep(); drawWatch();
});
setInterval(() => {
  drawWatch();
  T.alerts = T.alerts.filter(a => {
    const v = price(a.s);
    if (v === null || (a.up ? v < a.at : v > a.at)) return true;
    const box = document.createElement("div"); box.className = "card"; box.role = "alert";
    box.textContent = "Alert: " + a.s + " reached " + n(v); $("app").before(box); setTimeout(() => box.remove(), 15000);
    return false;
  });
  keep();
}, 5000);
render();
