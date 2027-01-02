# TradZyra market-data integration plan

This document defines the source-of-truth rules for market data. A provider must be approved and configured before its data is shown as live or used for calculations.

## Current source coverage

| Asset class | Current source | What the platform can show | What is not currently available |
|---|---|---|---|
| Crypto spot | Binance public REST + WebSocket | Markets market watch tracks 25 selected Binance USDT Spot pairs and displays last/best bid/best ask prices and quantities, 24-hour high/low/change, base/quote volume and trade count; Dashboard snapshot and tracked-pair movers; Market Flow aggregates the 60 highest-turnover eligible USDT pairs; Market Terminal validates active USDT Spot symbols, then provides 24-hour ticker, recent trades, top-20 visible bid/ask depth, historical candles, live kline updates and volume | Full exchange-wide participant identities, private account data, execution |
| Global equities and indices | No native quote/chart feed configured; selected Research widgets only | Research summaries and widgets where provider coverage permits | TradZyra native candlesticks, guaranteed real-time quotes, Level 2 depth or unrestricted redistribution |
| Commodities and FX | No native quote/chart feed configured; selected Research widgets only | Research widgets where provider coverage permits | TradZyra native candlesticks, raw depth, tick-by-tick trade tape or unrestricted redistribution |
| NSE/BSE equities and F&O | No direct licensed feed configured | Embedded chart/widget coverage where the provider supports it | Authoritative live quote, Level 2 depth, order flow, option chain, OI and exchange volume APIs |

## Required capabilities for a full exchange terminal

A production-grade adapter for each exchange/vendor should provide, where licensed:

- Instrument master: exchange, segment, symbol, token, ISIN/contract ID, expiry, strike, option type, lot size, tick size and trading status.
- Quote: last traded price, absolute/percentage change, open, high, low, previous close, VWAP, total traded quantity and traded value.
- Market depth: bid/ask price, quantity and order count per level, plus a documented depth level and exchange timestamp.
- Time & sales: trade price, quantity, exchange timestamp, trade ID where supplied, and aggressor side only when the provider documents a reliable field.
- Derivatives: expiry calendar, strikes, call/put prices, bid/ask, volume, open interest, change in OI, implied volatility and Greeks where supplied or calculated with documented assumptions.
- Historical data: OHLCV bars, adjustment methodology, corporate actions, session boundaries and data completeness.
- Market status: pre-open, open, auction, closed, holiday, circuit/price bands and trading halts.

## Adapter contract

Keep provider-specific payloads out of page components. Normalise each instrument and quote into a common internal shape:

- instrument: id, symbol, displayName, assetClass, exchange, segment, currency, tickSize, lotSize, expiry, strike, optionType.
- quote: last, change, changePercent, open, high, low, previousClose, vwap, volume, turnover, tradeCount, timestamp, source, isDelayed.
- depth: bids[] and asks[], each containing price, quantity, orders when supplied, and timestamp.
- trade: price, quantity, timestamp, aggressorSide only when explicitly provided or safely inferred from a documented maker flag, and source.

Every displayed value must retain its provider, venue, currency, timestamp and delay status. Missing fields remain unavailable; do not fill them with estimates or data from another venue.

## Licensing and operational controls

1. Obtain written market-data entitlements for the intended display, non-display, storage and redistribution use. Real-time Level 1 and Level 2 data may have separate fees and contractual restrictions.
2. Keep API keys and secrets in encrypted Cloudflare environment variables. Never put broker or exchange secrets in browser code or Git.
3. Use a server-side adapter/cache for providers that require signed requests, protect credentials, enforce rate limits and normalise payloads.
4. Record source timestamps and show a visible delayed/live label. Detect stale feeds and stop presenting stale values as live.
5. Respect each provider's rate limits, connection caps, permitted caching duration, attribution requirements and exchange entitlements.
6. Do not scrape authenticated broker terminals or rely on unofficial endpoints for a production data service.
7. Keep the current educational-only, no-order-execution scope unless a separate legal, regulatory, security and broker-integration review is completed.

## Next integration sequence

1. Select the intended Indian market-data provider and confirm its NSE/BSE equity, derivatives, depth and historical-data entitlements.
2. Configure the provider's server-side credentials and approved redirect/network settings.
3. Implement and test the provider adapter against sample payloads and live session timestamps.
4. Add instrument search and exchange/segment mapping before enabling the feed in the UI.
5. Verify stale-feed handling, market holidays, symbol changes, rate limits and failover before enabling public display.

## Dashboard native market panels

The signed-in dashboard uses Binance public Spot ticker data for its native crypto snapshot and tracked-pair screener. The panels refresh on a short polling interval and label the source and last refresh time. They cover the selected Binance USDT pairs only; they are not an NSE/BSE equities screener and must not be presented as Indian exchange data. The dashboard and Markets chart workspaces use the TradZyra native chart engine for supported Binance Spot pairs. It renders OHLC candles, base volume, price scale, interval controls and candle readouts, and updates from a Binance WebSocket stream with bounded reconnect backoff. Non-Binance instruments show an explicit feed-required state; no TradingView chart embed or synthetic prices are substituted. India/global equities and other asset classes remain dependent on provider-supported embedded charts or a separately licensed feed.
