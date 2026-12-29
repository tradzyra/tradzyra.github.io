from html.parser import HTMLParser
from pathlib import Path
import subprocess
import xml.etree.ElementTree as ET
import sys
import re

ROOT = Path(__file__).resolve().parents[1]
HTML_FILES = sorted(ROOT.glob("*.html"))
JS_FILES = sorted(ROOT.rglob("*.js"))
FEATURE_KEYS = {
    "markets", "research", "ai_research", "learning",
    "watchlist", "paper_trading", "derivatives",
}

class SiteParser(HTMLParser):
    def __init__(self):
        super().__init__()
        self.scripts = []
        self.current_script = None
        self.links = []
        self.features = []
        self.ids = []
        self.external_scripts = []
        self.body_started = False

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == "body":
            self.body_started = True
        if tag == "script" and attrs.get("src"):
            self.external_scripts.append((attrs["src"], "defer" in attrs, self.body_started))
        if tag == "script":
            self.current_script = [] if not attrs.get("src") else None
        element_id = attrs.get("id")
        if element_id:
            self.ids.append(element_id)
        feature = attrs.get("data-feature")
        if feature:
            self.features.append(feature)
        for attr in ("href", "src"):
            value = attrs.get(attr)
            if value:
                self.links.append(value)

    def handle_data(self, data):
        if self.current_script is not None:
            self.current_script.append(data)

    def handle_endtag(self, tag):
        if tag == "script" and self.current_script is not None:
            self.scripts.append("".join(self.current_script))
            self.current_script = None

errors = []

def check_javascript(source, label):
    result = subprocess.run(
        ["node", "--check", "--input-type=module"],
        input=source,
        capture_output=True,
        text=True,
    )
    if result.returncode:
        errors.append(f"{label}:\n{result.stderr}")

for script_file in JS_FILES:
    check_javascript(script_file.read_text(encoding="utf-8"), str(script_file.relative_to(ROOT)))

for page in HTML_FILES:
    parser = SiteParser()
    page_text = page.read_text(encoding="utf-8")
    parser.feed(page_text)
    if not re.search(r'<link\b(?=[^>]*\brel=["\']icon["\'])(?=[^>]*\bhref=["\']/favicon\.svg(?:\?v=\d+)?["\'])[^>]*>', page_text):
        errors.append(f"{page.name}: TradZyra browser-tab favicon is missing")
    if "data-icon=" in page_text and "icons.js" not in parser.links:
        errors.append(f"{page.name}: icon placeholders require the shared icons.js renderer")

    duplicate_ids = sorted({value for value in parser.ids if parser.ids.count(value) > 1})
    if duplicate_ids:
        errors.append(f"{page.name}: duplicate HTML id values: {', '.join(duplicate_ids)}")

    required_ids = {
        "index.html": ["menu-toggle", "primary-nav"],
        "dashboard.html": ["dashboard-sidebar", "mobile-menu-toggle", "sidebar-backdrop"],
        "fno.html": ["future-select", "future-interval", "future-chart", "toggle-chart-size", "chain-product", "chain-expiry", "chain-strike", "chain-depth", "connect-chain", "disconnect-chain", "chain-status", "chain-rows", "futures-quotes", "bs-spot", "bs-strike", "bs-iv", "bs-rate", "bs-days", "calculate-greeks", "greek-results", "fut-entry", "fut-mark", "fut-contracts", "fut-lot", "calculate-futures", "fut-results"],
        "market-terminal.html": ["pair", "pair-search", "load-pair", "pair-search-status", "depth-chart", "price-candles", "chart-timeframe", "candle-readout", "candle-status", "bestbid", "bestask", "bestbidqty", "bestaskqty", "spread", "bidnotional", "asknotional", "tape-buy-qty", "tape-sell-qty", "tape-count", "save-watchlist", "watchlist-save-status"],
        "market-flow.html": ["pairs", "leaders", "laggards", "river", "price-chart", "total-turnover", "total-trades", "save-detail-watchlist", "detail-watchlist-status"],
        "markets.html": [
            "strategy-spot", "strategy-preset", "strategy-legs", "strategy-summary",
            "strategy-chart", "strategy-scenarios", "save-strategy", "load-strategy", "save-chart-watchlist", "chart-watchlist-status",
            "delete-strategy", "export-strategy", "calculate-strategy",
        ],
        "learn.html": [
            "quiz-questions", "submit-quiz", "account", "risk", "entry", "stop",
            "rr-entry", "rr-stop", "rr-target", "rr-direction", "rr-calculate",
            "compound-start", "compound-rate", "compound-years", "compound-add",
            "compound-calculate",
        ],
        "admin.html": ["feature-controls", "save-features", "system-panel", "system-status", "refresh-system", "slug", "title", "body", "published"],
        "watchlist.html": ["symbol", "label", "add", "items"],
        "research.html": ["symbol", "symbol-status", "load", "save-research-watchlist", "research-watchlist-status", "fundamental", "technical", "equity-heatmap", "crypto-heatmap", "calendar", "timeline", "ai-question", "ask-ai", "ai-status", "ai-answer", "ai-sources"],
    }
    if page.name == "research.html":
        for marker in ("native-chart.js", "TradZyraNativeChart?.mount", "renderCryptoMovers", "renderCryptoMovers();"):
            if marker not in page_text:
                errors.append(f"research.html: missing native research functionality {marker}")
        if "embed-widget" in page_text or "tradingview.com" in page_text.lower():
            errors.append("research.html: research charts and market panels must not load external TradingView embeds")
    missing_ids = sorted(set(required_ids.get(page.name, [])) - set(parser.ids))
    if missing_ids:
        errors.append(f"{page.name}: missing required UI elements: {', '.join(missing_ids)}")

    if page.name == "fno.html":
        for route in ("/api/fno-feed-status", "/api/fno-quotes", "/api/fno-ticket", "/api/fno-stream"):
            if route not in page_text:
                errors.append(f"fno.html: missing live-data integration route {route}")
        for marker in ("native-chart.js", "TradZyra native chart engine", "awaiting authorised NSE/BSE derivatives feed"):
            if marker not in page_text:
                errors.append(f"fno.html: missing chart failure/retry handling {marker}")
        for symbol in ("NSE:NIFTY1!", "NSE:BANKNIFTY1!", "NSE:FINNIFTY1!", "NSE:MIDCPNIFTY1!", "BSE:BSX1!"):
            if symbol not in page_text:
                errors.append(f"fno.html: missing verified continuous-futures chart symbol {symbol}")
    if page.name == "index.html":
        if 'href="markets.html?symbol=BINANCE%3ABTCUSDT#chart"' not in page_text or 'href="fno.html"' not in page_text:
            errors.append("index.html: homepage must expose direct Charts and F&O destinations")
    if page.name == "dashboard.html":
        if 'href="#chart-desk"' not in page_text or 'id="chart-desk"' not in page_text:
            errors.append("dashboard.html: the primary Charts navigation must target a visible chart workspace")
        if '<a class="logo" href="dashboard.html"' not in page_text:
            errors.append("dashboard.html: the TradZyra brand must keep workspace navigation inside the signed-in dashboard")
        if '<section class="card chart-desk" id="chart-desk" data-feature=' in page_text:
            errors.append("dashboard.html: the primary chart must not be hidden by an optional feature flag")
        if 'id="dashboard-interval"' not in page_text or 'id="dashboard-apply-chart"' not in page_text:
            errors.append("dashboard.html: visible chart instrument/timeframe controls are required")
        if 'renderNativeMarketPanel(document.getElementById("dashboard-overview"),"overview")' not in page_text:
            errors.append("dashboard.html: the primary market snapshot must render from the native data panel")
        if 'renderNativeMarketPanel(document.getElementById("dashboard-screener"),"screener")' not in page_text:
            errors.append("dashboard.html: the market movers panel must render from the native data panel")
        for marker in ("DASH_PAIRS=", "ticker/24hr?symbols=", "setInterval(load,15000)", "TradZyraNativeChart?.mount", "native-chart.js"):
            if marker not in page_text:
                errors.append(f"dashboard.html: missing native market-data functionality {marker}")
        if 'dashboardWidget("dashboard-overview"' in page_text or 'dashboardWidget("dashboard-screener"' in page_text:
            errors.append("dashboard.html: primary market panels must not depend on external widget embeds")
        for marker in ("async function loadDashboardWatchlist()", "quoteMap=new Map", "market-terminal.html?pair=", "research.html?symbol=", "markets.html?symbol="):
            if marker not in page_text:
                errors.append(f"dashboard.html: missing actionable watchlist quote feature {marker}")
    if page.name == "index.html":
        if 'id="account-actions"' not in page_text or "Open Workspace" not in page_text:
            errors.append("index.html: signed-in visitors must be shown a direct dashboard action")
    if page.name in ("markets.html", "dashboard.html", "fno.html"):
        if "native-chart.js" not in page_text or "TradZyraNativeChart?.mount" not in page_text:
            errors.append(f"{page.name}: native TradZyra chart engine is not connected")
        if "embed-widget-advanced-chart.js" in page_text:
            errors.append(f"{page.name}: primary chart must not load a TradingView advanced-chart embed")
    if page.name == "markets.html":
        for marker in ("<th>Last price</th>", "<th>Bid qty</th>", "<th>Ask qty</th>", "<th>24h high</th>", "<th>24h low</th>", "<th>Base volume</th>", "<th>Quote turnover</th>", "<th>Trades</th>", "market-terminal.html?pair="):
            if marker not in page_text:
                errors.append(f"markets.html: missing complete crypto market-watch field or terminal action {marker}")
        if "money(t.bidQty)" not in page_text or "money(t.askQty)" not in page_text or "money(t.volume)" not in page_text or "money(t.count,0)" not in page_text:
            errors.append("markets.html: Market Watch must render exchange-supplied quantities, base volume and trade count")
        if "MARKET_PAIRS=" not in page_text or "ticker/24hr?symbols=" not in page_text:
            errors.append("markets.html: the fixed instrument workspace must request only its tracked Binance symbols")
        for marker in ("async function renderNativeScreener()", "renderNativeScreener();", "Native crypto screener unavailable", "market!=='crypto'"):
            if marker not in page_text:
                errors.append(f"markets.html: missing native screener functionality {marker}")
        if "embed-widget" in page_text or "tradingview.com" in page_text.lower():
            errors.append("markets.html: market workspace must not load external TradingView widgets")
        for market_symbol in ("ADAUSDT", "LTCUSDT", "SUIUSDT", "PEPEUSDT", "SHIBUSDT"):
            if market_symbol not in page_text:
                errors.append(f"markets.html: paper trading, alerts and zone scanner must include {market_symbol}")
    if page.name == "market-flow.html":
        for marker in ("baseVolume:Number(p.volume)", "tradeCount:Number(p.count)", "Trades (24h)", "Base volume", "Quote volume"):
            if marker not in page_text:
                errors.append(f"market-flow.html: missing mapped market metric {marker}")
    if page.name == "portfolio.html":
        for marker in ("ticker/bookTicker?symbols=", "setInterval(()=>{if(!document.hidden)load()},15000)", "quoteLoading"):
            if marker not in page_text:
                errors.append(f"portfolio.html: missing efficient automatic portfolio quote refresh {marker}")
        if 'id="equity-label"' not in page_text or "Estimated equity · priced holdings only" not in page_text:
            errors.append("portfolio.html: partial quote coverage must not be presented as complete portfolio equity")
    if page.name == "watchlist.html":
        if "market-terminal.html?pair=" not in page_text or "^[A-Z0-9]{5,20}USDT$" not in page_text:
            errors.append("watchlist.html: saved active USDT pairs must expose the dynamic Market Terminal action")
        if ".eq('user_id',session.user.id)" not in page_text:
            errors.append("watchlist.html: list and delete queries must explicitly scope rows to the signed-in user")
        if "const saveLocal=()=>" not in page_text or "Cloud save unavailable." not in page_text:
            errors.append("watchlist.html: failed cloud writes must preserve a browser-local watchlist fallback")
    if page.name == "dashboard.html" and 'select("symbol,label").eq("user_id",session.user.id)' not in page_text:
        errors.append("dashboard.html: dashboard watchlist retrieval must explicitly scope rows to the signed-in user")
    if page.name == "dashboard.html" and "usingLocalFallback=Boolean(error)" not in page_text:
        errors.append("dashboard.html: empty cloud watchlists must still show saved browser-local fallback items")
    if page.name == "market-terminal.html" and "t.forEach(addTrade)" not in page_text:
        errors.append("market-terminal.html: recent executions must be ingested chronologically so the rolling tape remains newest-first")
    if page.name == "market-terminal.html":
        if "@kline_" not in page_text or "candleBars[candleBars.length-1]=bar" not in page_text:
            errors.append("market-terminal.html: live exchange kline events must update the active candlestick")
        if "live candle updating" not in page_text:
            errors.append("market-terminal.html: active candle status must be disclosed in the chart")
        if "exchangeInfo?symbol=" not in page_text or "quoteAsset!=='USDT'" not in page_text:
            errors.append("market-terminal.html: dynamic pair loading must validate active Binance USDT Spot instruments")
    if page.name == "dashboard.html" and 'localStorage.getItem("tz_paper_v1")' in page_text:
        errors.append("dashboard.html: signed-in portfolio loader must not read shared guest paper storage")
    if page.name == "markets.html":
        if "tz_price_alerts_v1" in page_text:
            errors.append("markets.html: shared price-alert storage key must not be used across accounts")
        if "function lockPriceAlerts" not in page_text or "lockPriceAlerts('Session could not be verified." not in page_text:
            errors.append("markets.html: alert controls must fail closed when the account session cannot be verified")
        for key in ("tz_price_alerts_guest_v1", "tz_price_alerts_user_"):
            if key not in page_text:
                errors.append(f"markets.html: missing isolated price-alert storage key {key}")
    if page.name == "account.html" and "tz_price_alerts_user_" not in page_text:
        errors.append("account.html: price-alert export must use an account-specific local key")

    for feature in parser.features:
        if feature not in FEATURE_KEYS:
            errors.append(f"{page.name}: unknown data-feature value {feature}")
    if parser.features and "platform-settings.js" not in parser.links:
        errors.append(f"{page.name}: data-feature controls require platform-settings.js")
    if parser.features and "supabase-config.js" not in parser.links:
        errors.append(f"{page.name}: data-feature controls require the Supabase client configuration")
    if parser.features:
        script_sources = [item[0] for item in parser.external_scripts]
        cdn_index = next((i for i, src in enumerate(script_sources) if "supabase-js" in src), -1)
        config_index = next((i for i, src in enumerate(script_sources) if src == "supabase-config.js"), -1)
        settings_index = next((i for i, src in enumerate(script_sources) if src == "platform-settings.js"), -1)
        if not (0 <= cdn_index < config_index < settings_index):
            errors.append(f"{page.name}: Supabase CDN, configuration and feature settings scripts must load in order")
        elif not parser.external_scripts[settings_index][1] and not parser.external_scripts[settings_index][2]:
            errors.append(f"{page.name}: platform-settings.js must be deferred or loaded after the body")
        settings_script = (ROOT / "platform-settings.js").read_text(encoding="utf-8")
        if 'db.from("tz_site_settings")' not in settings_script or '"feature_" + element.dataset.feature' not in settings_script:
            errors.append(f"{page.name}: platform feature settings loader is missing or malformed")

    for index, script in enumerate(parser.scripts):
        if script.strip():
            check_javascript(script, f"{page.name}: inline script {index + 1}")

    for raw in parser.links:
        value = raw.strip()
        if not value or value.startswith(("#", "//", "http://", "https://", "mailto:", "tel:", "data:", "javascript:")):
            continue
        target = value.split("#", 1)[0].split("?", 1)[0]
        if not target:
            continue
        path = (ROOT / target.lstrip("/")).resolve()
        if not path.exists():
            errors.append(f"{page.name}: missing local target {value}")

# Catch common migration-edit regressions before a database migration is handed to the owner.
sql_file = ROOT / "supabase-platform.sql"
if sql_file.exists():
    sql = sql_file.read_text(encoding="utf-8")
    required_sql_objects = [
        "public.tz_watchlists",
        "tz_watchlists_user_created_idx",
        "public.tz_paper_accounts",
        "public.tz_content",
        "public.tz_site_settings",
        "public.tz_ai_usage",
        "public.consume_tz_ai_quota()",
    ]
    for object_name in required_sql_objects:
        if object_name not in sql:
            errors.append(f"supabase-platform.sql: missing required object {object_name}")
    if sql.count("$$") % 2:
        errors.append("supabase-platform.sql: unbalanced PL/pgSQL dollar-quote delimiters")
    expected_constraint = "key text primary key check (key ~ '^[a-z0-9_-]{1,80}" + "$" + "')"
    if expected_constraint not in sql:
        errors.append("supabase-platform.sql: site-settings key constraint is missing or malformed")
    if "YOUR_AUTH_USER_UUID" not in sql:
        errors.append("supabase-platform.sql: owner-role grant instructions are missing")
    if "create policy" not in sql.lower():
        errors.append("supabase-platform.sql: row-level security policies are missing")

sitemap_file = ROOT / "sitemap.xml"
if sitemap_file.exists():
    try:
        sitemap = ET.parse(sitemap_file).getroot()
        namespace = "{http://www.sitemaps.org/schemas/sitemap/0.9}"
        for entry in sitemap.findall(namespace + "url"):
            location = entry.findtext(namespace + "loc", "")
            if not location.startswith("https://tradzyra.pages.dev/"):
                errors.append(f"sitemap.xml: unexpected or non-HTTPS canonical URL {location}")
            else:
                local_path = location.removeprefix("https://tradzyra.pages.dev/").split("#", 1)[0].split("?", 1)[0]
                if local_path and not (ROOT / local_path).exists():
                    errors.append(f"sitemap.xml: URL does not resolve to a local page {location}")
    except ET.ParseError as error:
        errors.append(f"sitemap.xml: invalid XML: {error}")

market_data_doc = ROOT / "MARKET_DATA.md"
if not market_data_doc.exists():
    errors.append("MARKET_DATA.md: market-data source and licensing documentation is missing")
else:
    market_data_text = market_data_doc.read_text(encoding="utf-8")
    for required_heading in ["Current source coverage", "Adapter contract", "Licensing and operational controls"]:
        if required_heading not in market_data_text:
            errors.append(f"MARKET_DATA.md: missing required section {required_heading}")

# OAuth must return to the current origin; each preview host has separate browser storage.
auth_file = ROOT / "auth.js"
supabase_config_file = ROOT / "supabase-config.js"
if auth_file.exists():
    auth_source = auth_file.read_text(encoding="utf-8")
    login_source = (ROOT / "login.html").read_text(encoding="utf-8")
    dashboard_source = (ROOT / "dashboard.html").read_text(encoding="utf-8")
    if "oauth_description" not in login_source or "location.replace('dashboard.html')" not in login_source:
        errors.append("login.html: OAuth failures must be explained and successful sign-ins must open the dashboard")
    if 'href="research.html#ai-research"' not in dashboard_source:
        errors.append("dashboard.html: AI Research must have a direct signed-in navigation entry")
    if 'redirectTo: appUrl("/dashboard.html")' not in auth_source or "window.location.origin" not in auth_source:
        errors.append("auth.js: OAuth callback must use the origin that started sign-in and return to dashboard")
    if "forwardOAuthError()" not in auth_source:
        errors.append("auth.js: OAuth provider errors must be preserved for the user")
    if "https://tradzyra.pages.dev/dashboard.html" in auth_source or "https://tradzyra.pages.dev/" in auth_source:
        errors.append("auth.js: production-host redirects can lose sessions on preview domains")
if supabase_config_file.exists():
    supabase_source = supabase_config_file.read_text(encoding="utf-8")
    for auth_option in ('flowType: "pkce"', "autoRefreshToken: true", "persistSession: true", "detectSessionInUrl: true"):
        if auth_option not in supabase_source:
            errors.append(f"supabase-config.js: required session option is missing: {auth_option}")

settings_loader_file = ROOT / "platform-settings.js"
admin_page_file = ROOT / "admin.html"
if settings_loader_file.exists() and admin_page_file.exists():
    settings_loader = settings_loader_file.read_text(encoding="utf-8")
    admin_page = admin_page_file.read_text(encoding="utf-8")
    if "value.owner_confirmed === true" not in settings_loader:
        errors.append("platform-settings.js: legacy feature records must fail open until explicitly confirmed")
    if "owner_confirmed:true" not in admin_page:
        errors.append("admin.html: saved feature changes must record explicit owner confirmation")

# F&O data remains disabled until the vendor display and exchange simulation approvals exist.
for endpoint in ("fno-quotes.js", "fno-ticket.js", "fno-stream.js"):
    path = ROOT / "functions" / "api" / endpoint
    if not path.exists():
        errors.append(f"functions/api/{endpoint}: F&O data endpoint is missing")
        continue
    source = path.read_text(encoding="utf-8")
    if "GDF_WEB_DISPLAY_APPROVED" not in source or "GDF_SIMULATION_APPROVED" not in source:
        errors.append(f"functions/api/{endpoint}: missing explicit NFO display/simulation approval gates")
admin_status_file = ROOT / "functions" / "api" / "admin-status.js"
if not admin_status_file.exists():
    errors.append("functions/api/admin-status.js: authenticated admin health endpoint is missing")
else:
    admin_status = admin_status_file.read_text(encoding="utf-8")
    if 'user.app_metadata?.role !== "admin"' not in admin_status:
        errors.append("functions/api/admin-status.js: administrator role verification is missing")
    if '"Cache-Control": "no-store"' not in admin_status:
        errors.append("functions/api/admin-status.js: health responses must not be cached")

robots_file = ROOT / "robots.txt"
if robots_file.exists():
    robots = robots_file.read_text(encoding="utf-8")
    if "Sitemap: https://tradzyra.pages.dev/sitemap.xml" not in robots:
        errors.append("robots.txt: sitemap declaration is missing")

if errors:
    print("\n\n".join(errors))
    sys.exit(1)

print(f"Validated {len(HTML_FILES)} HTML pages, {len(JS_FILES)} JavaScript files, inline scripts, local links, feature controls and Supabase migration structure.")
