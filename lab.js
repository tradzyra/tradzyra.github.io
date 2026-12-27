// Strategy tester. To add a new strategy, add one line to RULES.
// Each rule gets closing prices and a day number, and returns true (hold), false (exit) or null (no change).
const avg = (a, i, n) => a.slice(i - n + 1, i + 1).reduce((x, y) => x + y, 0) / n;
const RULES = {
  "Moving average 10/30": (c, i) => avg(c, i, 10) > avg(c, i, 30),
  "RSI 14 (buy below 30, sell above 70)": (c, i) => {
    let up = 0, down = 0;
    for (let k = i - 13; k <= i; k++) { const d = c[k] - c[k - 1]; d > 0 ? up += d : down -= d; }
    const rsi = 100 * up / (up + down || 1);
    return rsi < 30 ? true : rsi > 70 ? false : null;
  },
  "Breakout 20 days": (c, i) => c[i] > Math.max(...c.slice(i - 20, i)) ? true : c[i] < Math.min(...c.slice(i - 10, i)) ? false : null
};
V.lab = () => '<h2>Strategy tester</h2><p class="m">Tests a rule on up to 1,000 days of real Binance crypto prices. Past results do not predict future results.</p><div class="row"><input id="ls" value="BTCUSDT" aria-label="Pair"><select id="lr" aria-label="Strategy">' + Object.keys(RULES).map(r => "<option>" + r + "</option>").join("") + '</select><label>Fee % <input id="lf" type="number" value="0.1" step="0.05" min="0" style="width:80px"></label><button id="run">Run test</button></div><div id="res" class="card" aria-live="polite">Choose and run.</div>';

async function runTest() {
  const out = $("res"); out.textContent = "Testing...";
  try {
    const rule = RULES[$("lr").value], fee = Math.max(0, +$("lf").value) / 100;
    const r = await fetch(API + "klines?interval=1d&limit=1000&symbol=" + encodeURIComponent($("ls").value.trim().toUpperCase()));
    if (!r.ok) throw 0;
    const k = (await r.json()).slice(0, -1), o = k.map(x => +x[1]), c = k.map(x => +x[4]);
    if (c.length < 60) { out.textContent = "Not enough history for this pair."; return; }
    let cash = 1, units = 0, want = false, entry = 0, trades = 0, wins = 0, peak = 1, dd = 0;
    const eq = [];
    for (let i = 31; i < c.length; i++) {
      // act at today's open on yesterday's signal, so the test cannot see the future
      if (want && !units) { entry = cash; units = cash * (1 - fee) / o[i]; cash = 0; }
      else if (!want && units) { cash = units * o[i] * (1 - fee); units = 0; trades++; if (cash > entry) wins++; }
      const v = cash + units * c[i]; eq.push(v); peak = Math.max(peak, v); dd = Math.max(dd, 1 - v / peak);
      const s = rule(c, i); if (s !== null) want = s;
    }
    const hi = Math.max(...eq), lo = Math.min(...eq), pc = v => ((v - 1) * 100).toFixed(1) + "%";
    const pts = eq.map((v, i) => (i * 600 / (eq.length - 1)) + "," + (190 - (v - lo) / (hi - lo || 1) * 180)).join(" ");
    out.innerHTML = "<p><b>Strategy: " + pc(eq.at(-1)) + "</b> | Buy and hold: " + pc(c.at(-1) / o[31]) + "</p><p>Closed trades: " + trades + " | Winners: " + wins + " | Worst fall: " + (dd * 100).toFixed(1) + '%</p><svg viewBox="0 0 600 200" role="img" aria-label="Account value over time"><polyline fill="none" stroke="#f5b942" stroke-width="2" points="' + pts + '"/></svg>';
  } catch (e) { out.textContent = "Could not get data. Check the pair name."; }
}
$("app").addEventListener("click", e => { if (e.target.id === "run") runTest(); });
const link = document.createElement("a"); link.href = "#lab"; link.textContent = "Lab";
document.querySelector("nav").append(link);
render();
