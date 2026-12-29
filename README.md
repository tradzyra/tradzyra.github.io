# TradZyra

TradZyra is an educational financial-markets platform. The development branch includes market exploration, research widgets, a learning centre, paper-trading practice, personal watchlists and an owner-only content studio.

## Project structure

- `index.html` — public landing page.
- `dashboard.html` — signed-in overview with a native Binance Spot snapshot and market-movers table, a native Binance Spot candlestick/volume chart with reconnecting live kline stream, account-scoped watchlist with live quotes for saved USDT pairs and direct Chart/Research/Terminal actions, plus a paper-portfolio summary.
- `account.html` — account session, analytics consent controls and a self-service JSON export of available account/browser data.
- `login.html` — Google sign-in entry and phone OTP verification flow.
- `markets.html` — TradZyra native candlestick charts for Binance Spot (with live WebSocket updates), a 25-pair Binance Spot market watch with last/bid/ask prices and quantities, 24-hour high/low/change, base/quote volume and trade count, direct Terminal links, cloud-synced paper trading, browser price alerts, exportable practice backups, historical strategy testing with an equity-curve comparison against buy-and-hold, single-leg and multi-leg options payoff analysis, and futures P&L calculators.
- `market-flow.html` — crypto market breadth, base/quote-volume leaders and laggards, 24-hour trade counts, aggregate turnover, filters, sorting, completed-candle price/volume structure and one-click watchlist saving.
- `fno.html` — dedicated F&O workspace with a native chart interface for index futures (exchange candles remain feed-gated), a server-side NFO option-chain connector, Greeks modelling and futures risk/P&L tools. The option-chain and NFO quote feed remain disabled until the provider credentials and explicit web-display/exchange approvals are configured.
- `market-terminal.html` — Binance Spot quotes, historical OHLC candlesticks with a live updating kline (5m/15m/1h/4h/1d) with aligned base-volume bars and a line view, 20-level bid/ask depth, cumulative depth profile, best bid/ask prices and quantities, spread, visible bid/ask notional, book imbalance, recent trade tape, buyer-/seller-initiated summaries for the 25 most recent executions and one-click watchlist saving.
- `data-sources.html` — public market-data coverage, source freshness and definitions for order-book and trade-flow metrics.
- `research.html` — company fundamentals, technical summaries, India-equity and crypto heatmaps, economic calendar, market timeline and authenticated AI research with web search and source links.
- `learn.html` — financial-market learning content, an interactive knowledge check and position-sizing, risk/reward and compound-growth calculators.
- `watchlist.html` — authenticated personal watchlists.
- `portfolio.html` — signed-in cloud or browser-local paper portfolio, with 15-second refreshes using only held USDT pair quotes and an explicit partial-equity label when quotes are unavailable.
- `admin.html` — owner-only content editor, platform feature controls and service health dashboard, enforced by Supabase Row Level Security.
- `platform-settings.js` — applies owner-managed module visibility settings stored in Supabase.
- `theme.css` — shared responsive visual polish, keyboard focus states and reduced-motion support.
- `supabase-platform.sql` — database policies and tables for watchlists, paper accounts, managed content, feature settings and AI usage limits.
- `MARKET_DATA.md` — current provider coverage, data-integrity rules, adapter contract and licensed-feed integration sequence.
- `privacy.html` — analytics and third-party service notice.
- `terms.html` — preliminary terms-of-use draft requiring legal review.
- `functions/api/track.js` and `track.js` — existing consent-gated analytics implementation.
- `functions/api/research.js` — authenticated AI research endpoint with a server-side hourly quota.
- `functions/api/admin-status.js` — owner-authenticated readiness checks for Supabase tables, AI key configuration and Binance connectivity.

## Existing services

- Hosting: Cloudflare Pages.
- Authentication and database: Supabase.
- Native candlestick charts: TradZyra-owned SVG/canvas renderer with Binance Spot REST history and WebSocket updates. Research heatmaps, screeners, technical summaries, economic calendar and news widgets: third-party TradingView embeds.
- Selected crypto market quotes and historical candles: Binance public market-data API.
- Indian derivatives: TradZyra native chart interface; actual NFO candles, quotes and option-chain data remain unavailable until the authorised Global Datafeeds REST/WebSocket adapter is configured and approved. See the F&O setup section below.
- AI explanations: OpenAI Responses API, once the server-side key and database migration are configured.

The public Supabase publishable key belongs in the browser configuration. Never place a Supabase service-role key or other privileged secret in frontend files.

## Authentication and preview URLs

Google OAuth redirects back to the same origin that started sign-in. This is important because the production domain and each Cloudflare Pages preview host have separate browser storage origins. In Supabase Authentication → URL Configuration, keep the Site URL set to the production URL and add these allowed Redirect URLs:

- `https://tradzyra.pages.dev/**`
- `https://*.tradzyra.pages.dev/**` for Cloudflare Pages preview subdomains.

Use the production URL as the Site URL fallback. Keep the redirect allowlist restricted to the TradZyra domains; do not add broad wildcards for unrelated hosts.

## Authentication setup

Google sign-in uses the existing Supabase OAuth configuration. Phone OTP is implemented in `login.html` using Supabase Auth's SMS OTP flow. To activate it:

1. In Supabase Authentication, enable the Phone provider.
2. Configure a supported SMS provider and its credentials in Supabase; do not put SMS provider secrets in frontend files.
3. Configure phone number verification, SMS rate limits and provider-side abuse controls. Do not enable a CAPTCHA requirement until the corresponding CAPTCHA token flow is added to `login.html`.
4. Test with an approved test number before enabling public signup. SMS delivery and cost depend on the provider and destination country.

The frontend validates international E.164 phone format and verifies the returned six-digit code. Provider configuration is required; code alone cannot send SMS.

## Supabase setup for new platform features

1. Open the Supabase project SQL Editor.
2. Review and run `supabase-platform.sql`.
3. Sign in to TradZyra with the intended owner account.
4. In the Supabase SQL Editor, identify the exact owner account by its email or verified phone:
   `select id, email, phone from auth.users\n   where email = 'YOUR_ADMIN_EMAIL' or phone = '+919876543210';`
5. Use the exact UUID returned by that query in the role-grant statement at the bottom of `supabase-platform.sql` to set the server-managed `app_metadata.role = admin` claim. Do not grant the role based on a broad or partial match.
6. Sign out and sign in again so the new JWT includes the role claim.
7. Add `OPENAI_API_KEY` as an encrypted Cloudflare Pages secret for both Production and Preview environments so the AI Research endpoint works on the live site and branch previews. Optionally set `OPENAI_MODEL`; the default is `gpt-6.2-sol`. Never add these secrets to frontend files.

Do not set the admin role through browser code or user-editable metadata. The Admin Studio checks the claim for its interface, while database Row Level Security independently enforces read/write access. After the migration and owner-role grant, use Admin Studio → Platform feature controls to enable or hide supported modules across the public site; modules default to enabled until explicitly disabled.

## F&O / NFO feed configuration

The code includes a Global Datafeeds NFO adapter, but a normal single-subscriber API key is not enough to show that feed to other TradZyra users. The provider's published terms also restrict virtual-trading/simulation use unless the required exchange approval is obtained. Do not activate this feed until the provider and exchange have explicitly approved the intended multi-user website display and the platform's simulation context.

After obtaining written permissions, add these encrypted Cloudflare Pages secrets for the required environments:

- `GDF_REST_BASE_URL` — HTTPS REST API base URL provided by the vendor.
- `GDF_WS_URL` — vendor's secure `wss://` WebSocket endpoint.
- `GDF_ACCESS_KEY` — vendor API key.
- `FNO_STREAM_SECRET` — independently generated secret of at least 32 random bytes.
- `GDF_WEB_DISPLAY_APPROVED` — set to the exact string `true` only after written multi-user website display/redistribution approval.
- `GDF_SIMULATION_APPROVED` — set to `true` only after the required exchange approval for simulation use.

The feed status endpoint remains read-only and never returns secrets. The REST and WebSocket endpoints reject requests until both approval flags and required credentials are present. No live NFO data is fabricated when the connection is not configured.

## Data and simulation limitations

- TradingView widgets are third-party embeds. Available symbols, exchange coverage, delays and usage rights depend on TradingView and the relevant exchange agreements.
- Binance endpoints provide public crypto market data; availability and rate limits are controlled by Binance. The terminal's 20-level order book is the displayed top-of-book depth, not the entire exchange book. Buyer-/seller-initiated summaries describe only the most recent 25 executions and use Binance's maker flag; they do not identify individual traders or represent full-day buy/sell volume.
- The paper-trading balance, holdings, trade history and journal in `markets.html` are browser-local for guests and stored under a user-scoped browser key for signed-in users; they sync to the signed-in account after the `tz_paper_accounts` migration is applied. Signed-in pages do not hydrate accounts from the shared guest key. They are simulated, not brokerage positions. Price alerts remain browser-local and are stored under an account-specific key for signed-in users; guest alerts use a separate browser key.
- The strategy tester is a simplified historical simulation. It is not a predictive model and does not fully model slippage, taxes, liquidity, funding or corporate actions.
- Watchlists are stored in Supabase per authenticated user after the SQL migration is applied.
- The content editor manages rows in `tz_content`; published entries are rendered in the Learning Centre.
- AI Research requires the OpenAI API key and quota migration. The endpoint requires a signed-in Supabase user, limits each account to 10 requests per hour, and caps web-search tool calls at two per request. OpenAI model tokens and web-search usage are billed to the configured API account. No real-money order execution is connected.

## Deployment

The repository is structured to serve static pages from its root, with Cloudflare Pages Functions under `functions/`. Preserve the existing project build settings and secrets. Test changes in a Cloudflare preview deployment before merging them into `main`.

## Safety and compliance

TradZyra is intended for informational and educational use. It does not place real orders or provide personalised investment recommendations. Market-data redistribution may require commercial licensing. Review provider terms, privacy obligations and applicable financial-services requirements before public launch.
