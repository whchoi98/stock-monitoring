# Frontend / Frontend 구현 상세

[![English](https://img.shields.io/badge/Language-English-blue)](#english)
[![한국어](https://img.shields.io/badge/Language-한국어-red)](#korean)

<a id="english"></a>
## English

### 1. Overview
A React 19 + React Router 7.18.8 + TypeScript (strict) SPA built with Vite 8, laid out as a **terminal workspace** (ADR-001). Eight pages — Dashboard (market workspace), StockDetail (stock workspace with a watchlist rail), the five exploration screens (Screener, Compare, GlobalMarkets, Calendar, Portfolio; ADR-006) and ArticleAnalysis — share an app shell: a sticky top block (command bar with brand, nav, ⌘K symbol search and theme toggle; a market strip of index cells and an indicator crawl), the page via `Outlet`, and a sticky bottom status bar (market state, source, polling cadence, as-of, KST clock). All server state flows through TanStack Query hooks that unwrap the backend envelope, the two AI endpoints excepted: they stream SSE and are consumed by `api/aiStream.ts` (§3). Polling uses exactly two constants. In development Vite proxies `/api` to `:8000`; in production the same-origin paths are served by CloudFront.

### 2. Components
| Component | Path | Purpose |
|---|---|---|
| Entry + routes | `frontend/src/main.tsx` | `RouterProvider` and the route table (routes deliberately not in `App.tsx` — oxlint `react/only-export-components` preserves HMR) |
| App shell | `frontend/src/App.tsx` | Command bar (brand, nav, `SymbolSearch`, `ThemeToggle`) + `MarketStrip` in one sticky block / `Outlet` / `StatusBar`, plus `NotFound` (child `*` route) and `RouteError` (shell `errorElement`) so one dead link never sinks the app |
| HTTP client | `frontend/src/api/client.ts` | Same-origin `/api/...` paths (no base URL); `ApiError { status, detail }`; network failures propagate unwrapped |
| Query hooks | `frontend/src/api/queries.ts` | Envelope unwrapping; every hook returns `{data, asOf, marketOpen, isLoading, isFetching, error}`; `QUOTE_POLL_MS` 45 000, `NEWS_POLL_MS` 120 000 — GET data only, no AI. `useSymbolUniverse(enabled)` feeds the search from both markets' quotes on the shared `['quotes', market]` keys, gated by `enabled` and without its own polling |
| AI streaming hooks | `frontend/src/api/aiStream.ts` | `useStockAIStream(symbol)` / `useArticleAIStream()`; the two AI endpoints are SSE, so this file (and only this file) calls fetch directly — see §3 |
| API types | `frontend/src/api/types.ts` | `Envelope<T>` and every payload type |
| Pages | `frontend/src/pages/` | `Dashboard.tsx`, `StockDetail.tsx`, `Screener.tsx`, `Compare.tsx`, `GlobalMarkets.tsx`, `Calendar.tsx`, `Portfolio.tsx`, `ArticleAnalysis.tsx` |
| Components | `frontend/src/components/` | `common/` (Panel — collapsible by `id`, Stat, MarketStrip, SymbolSearch, StatusBar, MarketStatus, Clock, ScopeTabs, StarButton, NewsList, AlertsWatcher — toasts, UpdateToast — service-worker toasts (new version / offline ready), ChangeText, ThemeToggle, badges, ConnectionNotice, DataNotice, PanelError, ErrorCard, Spinner), `market/` (MarketPulse, MarketMap, SectorBars, MacroPanel, StockTable, NewsFeed), `stock/` (Watchlist, StockHeader, AlertForm, PriceChart, CandleTable, OrderBook, InvestorPanel, FundamentalCards, ReturnsRow, StockNews, AIPanel, Week52Bar) |
| Utilities | `frontend/src/lib/` | `format.ts` (number/price formatting), `clock.ts` (HH:MM / KST HH:MM:SS), `search.ts` (`searchSymbols` ranking: exact symbol > symbol prefix > name prefix — Latin, or Korean `name_ko` via `hangul.ts`'s `matchHangul`: syllables, initials (ㅅㅅㅈㅈ) and the mixed forms an IME emits mid-composition (삼ㅅ), spaces ignored on both sides — > substring; KR codes match without `.KS/.KQ`), `markets.ts` (market labels, `QuoteScope` = market or `watch`), `scopedQuotes.ts` (`useScopedQuotes`: one market's quotes or the starred symbols from both), `newsFilter.ts` (`filterNews`: language tab + title keyword), `localStore.ts` + `watchlistStore.ts` / `alertsStore.ts` / `panelStore.ts` (browser-only user state on `useSyncExternalStore`; `evaluateAlerts` is pure), `online.ts` (`useOnline`: `navigator.onLine` on `useSyncExternalStore`, the status bar's offline badge), `stickyOffsets.ts` (`observeStickyOffsets`: the sticky top block's and status bar's measured heights as `--sticky-top-h` / `--sticky-bottom-h`, the toast anchors — the tokens are desktop values and both blocks wrap on narrow screens), `aiMessages.ts` (AI error → user wording + `phase` labels), `articleLink.ts` (news-link fork: analysis screen vs. source in a new tab), `sse.ts` (incremental SSE frame parser) |
| Chart maths | `frontend/src/components/stock/chartData.ts`, `indicators.ts` | Pure, tested transforms: candles/lines/markers/time keys; `bollingerBands` (20, 2σ, population), `rsi` (14, Wilder), `ema`/`macd` (12, 26, 9) and `summarizeCandle` for the OHLC legend and the candle table |
| Build config | `frontend/vite.config.ts` | Dev proxy `/api → http://localhost:8000`; vitest jsdom + `globals: true` (testing-library auto-cleanup needs a global `afterEach`); `VitePWA` (ADR-002): manifest + workbox `generateSW`, prompt-mode updates, `/api/` denylisted from the navigate fallback, fonts runtime-cached |

### 3. Key Decisions
- **No base URL**: paths are always same-origin absolute (`/api/...`) — the Vite proxy covers development, CloudFront covers production; there is nothing to configure per environment.
- **Envelope unwrapping happens only in query hooks** so `asOf`/`marketOpen` are never dropped; the UI shows data freshness via `AsOfBadge`.
- **`marketOpen` is never faked**: it is undefined before the first response. Refetch errors retain the last snapshot, but session indicators explicitly show unknown while failed/offline.
- **Polling only via the two exported constants** (45s quotes / 120s news); hand-rolled `setInterval` is forbidden.
- **UI branches on `ApiError.status`/`detail`** (429 `rate_limited`, 503 `ai_unavailable`, 500 `ai_failed`, 502 `article_unavailable`); `readDetail` never throws even on HTML error bodies from ALB/CloudFront.
- **Deploy build goes into the backend**: `npm run build:deploy` outputs to `backend/static`, which FastAPI serves (`make build` wraps this).
- **Tests colocated** as `.test.tsx`/`.test.ts` next to the code (vitest, 730 tests); lint is oxlint.
- **Symbol search loads nothing until focused**: `SymbolSearch` calls `useSymbolUniverse(focused)`; `⌘K`/`Ctrl+K`/`/` focus it, ↑↓ select, Enter navigates to `/stocks/:symbol`. It is an ARIA 1.2 combobox (input `combobox`, list `listbox`, `aria-activedescendant`).
- **The watchlist rail follows the detail's `market`**, never a guess from the symbol suffix; `StockDetail` mounts it only once the detail has arrived and remounts it (`key={market}`) on a cross-market switch.
- **Legacy KR bookmarks and browser state:** `lib/symbols.ts` provides `canonicalSymbol` with exactly five corrections: `259960.KQ → 259960.KS`, `326030.KQ → 326030.KS`, `323410.KQ → 323410.KS`, `361610.KQ → 361610.KS`, and `352820.KQ → 352820.KS`. Watchlist loading resolves aliases and deduplicates in first-seen order; membership checks and toggles use the same mapping. Alert loading changes only `symbol`, preserving IDs, targets, directions and firing history; new alerts also use canonical symbols. `StockDetail` resolves its route parameter before passing it to data hooks and widgets, so old URLs remain usable and saved alerts stay visible. Unlisted symbols, including `247540.KQ`, remain unchanged; this map never infers market or currency.
- **The chart's overlay toggles flip `visible`**, never recreate a series; the OHLC legend is fed by `subscribeCrosshairMove` through a time→index map and falls back to the last candle off-chart. **Volume/RSI/MACD are separate charts** (lightweight-charts v4 is single-pane; the volume left the main pane and the candle series clamps its autoscale floor at 0 with price-unit padding, so the price axis never runs below zero — the old pixel band printed negative labels on 5Y; pane fills run with the time-scale link muted and before `fitContent`, because a pane's `setData` fires its logical range synchronously and would otherwise override the main chart's queued fit on a cached period switch) linked two ways via `subscribeVisibleLogicalRangeChange` with a re-entrancy guard and an equal `rightPriceScale.minimumWidth` so the x axes coincide; the table view (`CandleTable`) unmounts the canvas entirely. Reference levels (`levels` prop: previous close, 52-week high/low) are price lines; 0 sentinels are skipped.
- **User state lives only in the browser**: watchlist, price alerts, collapsed panels and quote density use `localStore`. Watch mode and the shell alert watcher explicitly poll shared US/KR quote keys when needed; search is passive. Concurrent requests share the same cache keys.
- **The AI panel asks or analyses**: an empty question calls `analyze()` (default analysis, body-less POST); a typed question or preset calls `analyze({ question })`, which the backend caches under its own key and echoes back as `data.question` so even a cache hit shows what was answered. Retry re-sends the same question.
- **Sub-pane crosshairs are one crosshair**: `PriceChart.broadcastCrosshair` relays `subscribeCrosshairMove` from whichever chart moved (main, volume, RSI, MACD) to the others via `setCrosshairPosition` (horizontal line on that chart's series value at the same time) with a re-entrancy guard, and clears them all when the pointer leaves; the legend follows the same index.
- **The service worker owns the app shell only (ADR-002)**: `VitePWA` in `vite.config.ts` precaches the build output, falls SPA routes back to `index.html` (`/api/` denylisted) and caches fonts `CacheFirst` on first use; `/api/*` has no worker route, so quotes, news and AI always hit the network; offline, TanStack Query (`networkMode: 'online'`) pauses the polls and keeps the last data while `StatusBar` shows an offline badge (an offline first fetch waits for connectivity) (`lib/online.ts`, `navigator.onLine` via `useSyncExternalStore`). Updates are `prompt`-mode: `UpdateToast` (`virtual:pwa-register/react`) offers "새로 고침", which posts `SKIP_WAITING`; nothing reloads by itself.
- **Alerts poll on every screen**: `AlertsWatcher` activates both shared `useQuotes` observers only while a pending alert exists, so article pages and other-market views keep monitoring. Removing or firing the last pending alert disables those polls.
- **Alerts fire once**: the shell's `AlertsWatcher` evaluates on every quote poll, records `triggeredAt` before toasting, and only asks for `Notification` permission when the user creates an alert.


#### Quality upgrade (2026-09-13, ADR-003)

- **Market navigation:** `Dashboard` owns `?market=us|kr&watch=1`, keeping the underlying market when watch is selected. One toolbar changes the workspace and manually invalidates active quote, overview and news keys. Returning from a stock preserves the selected scope.
- **Quote workbench:** `quoteFilter.ts` combines unlimited symbol/Korean/initial search, sector and movement filters, preserving source order before sorting and keeping null/non-finite values last. `quoteCsv.ts` exports the displayed order, original values and currencies with a UTF-8 BOM, CSV escaping and spreadsheet text guards. `quotePreferences.ts` remembers density via `localStore`; filters/sort reset on scope changes. Phones provide core columns plus a full-column toggle.
- **Aligned breadth:** `MarketPulse` reads `useQuotes(market)` and `marketSummary.ts`, including unchanged quotes and labelling the tracked count. Leader lists include only the appropriate direction and link to the stock page.
- **Market map (2026-12-27):** `MarketMap` draws the market's symbols as a treemap sized by market cap and coloured by the day's move, grouped by sector (sectors under 2% fold into "기타"). It reads `useQuotes(market)`, the table's own key, so it adds no request. The layout is recomputed from the measured size (`ResizeObserver`). The map is 560px high: at 200 stocks that shows a name on 62 US and 38 KR tiles at desktop width, more than the former 360px did for 100. Tiles are outside the tab order because the table below carries the same values as text. Symbols without a cap are left out and counted.
- **Recovery states:** `DataNotice` accompanies usable retained data after a failed refresh. A failed first load renders `PanelError` inside the panel's own frame, including a failed watchlist whose returned array is empty; `ErrorCard` stays for the AI screens, whose retry is a paid call. When the shell's `overview` query fails, `lib/connection.ts` classifies the cause (offline, unreachable, timeout, server status) and `ConnectionNotice` explains it once above the page with a retry and a link to `/api/health`; through `ShellStatusContext` the panels then drop their own retry buttons and notices. A query paused offline counts as loading (`isAwaiting`), never as empty. The stock screen keeps its watchlist when the detail fails, taking the market from the symbol suffix. Global search waits while any market fetch is pending before reporting no matches. Keyboard Enter respects IME composition, including legacy key code 229.
- **Read lifecycle:** `apiGet(path, signal?)` has a 30-second per-attempt deadline through body consumption and cleans up its timer/listener. Query functions forward their AbortSignal. `useQuotes(market, {enabled?})` enables both watch-market polls on existing keys; `useSymbolUniverse` remains passive. Watch timestamps use the oldest contributing market timestamp.
- **Article entry:** `/articles` without a usable URL renders `ArticleStart`. HTTP(S), credentials and length are checked before submission; server SSRF guards remain authoritative. Opening the form sends no AI request. Submitting it or clicking a news link passes `RUN_ANALYSIS` as router state and starts the SSE analysis; an address opened without that state waits for the "AI 분석 시작" button (ADR-005).
- **Time and accessibility:** strip/news/footer times use KST; fundamentals and returns use `last_updated` ahead of the overlaid price timestamp. Panels have named regions and stable `aria-controls` targets. The shell has a skip link, and stored themes apply before first paint.
- **Verification:** strict TypeScript covers app, config and browser tests. `npm run test:e2e` builds the app and launches a dedicated port 4317 server without reuse (`E2E_PORT` changes the port; 4317 is also the OTLP default). Thirty-five Chromium tests use snapshots (synthetic AI, no Yahoo/AWS calls) across 360/390/768/1440px, both themes, filters/export, storage, errors, offline recovery, keyboard, charts and article input. CI saves screenshots and failure traces.

#### Exploration menus (2026-12-31, ADR-006)

- **Shell:** `MENU` in `App.tsx` lists seven entries and `main.tsx` loads the five new pages lazily. Below 1200px the brand text is hidden, below 900px the menu takes its own row, and at 360px all seven still fit without scrolling.
- **Queries:** `useMetrics(market)`, `useGlobalMarkets()` and `useEconomicCalendar()` poll with `NEWS_POLL_MS`; the server's TTL decides when a poll reaches Yahoo. `useStocks` and `useCharts` read several symbols through `useQueries` on the stock screen's own keys, so a comparison reuses what is already loaded.
- **Screener:** `lib/screener.ts` joins quotes and metrics and holds the presets. Market and preset live in the address (`?market=kr&p=dividend`). A pending metric shows "…", a missing one "—", and a failed lookup is announced under every preset. The checkbox hands up to five stocks to the comparison.
- **Comparison:** `lib/compare.ts` keeps the symbols in the address (`?s=NVDA,005930.KS&period=1y`), rebases every series to 0% at the first common date and joins the two markets' calendars. A stock keeps its colour slot when another is removed. `MAX_COMPARE` (5) equals the number of `--series-*` tokens, checked by a test. A recent listing moves the common start for everyone, so `lateStarters` names it under the chart.
- **Comparison themes:** `lib/compareThemes.ts` holds 92 themes in nine groups, three to five stocks each. The start screen lists them (`ThemePicker`), and the chosen group is in the address (`?theme=finance`). `compareThemes.test.ts` reads `config.py` and fails when a theme names a stock outside the catalog or its short name does not start the catalog's Korean name.
- **Global:** `AssetList` drops the 52-week column when no asset in the group has a range (US Treasuries). Panels flow in CSS columns.
- **Calendar:** `lib/calendar.ts` groups earnings and releases by the date in Seoul. `formatReading` spells scaled units out (181 thousand reads "181,000명").
- **Portfolio:** `portfolioStore.ts` keeps `{symbol, quantity, avgPrice}` in `localStorage` (`stock-monitoring:portfolio`). `valuate` totals in won with the strip's `KRW=X` rate, or per currency when the rate is missing. Deleting a holding can be undone.
- **Stylesheet order:** `main.tsx` imports `styles/menus.css` after `global.css`, because it adapts shared rules such as `.stat-grid`; imported earlier, rules of equal specificity lose.

#### AI streaming (SSE)
The two AI endpoints answer with `text/event-stream` instead of the envelope, so `frontend/src/api/aiStream.ts` is the **one** file that calls fetch directly — a deliberate, bounded exception to "server state lives in react-query", which caches a single settled result per key and has nowhere to hold a response that grows. Everything else stays in query hooks.

| Event | Payload | Handling in the hook |
|---|---|---|
| `phase` | `{"phase": "fetching" \| "analyzing" \| "waiting"}` | Latest wins (`waiting` heartbeats interleave and `analyzing` can repeat); wording comes from `lib/aiMessages.ts`. `waiting` means *queued* — it covers a follower wait **and** a Bedrock/fetch permit queue, so its label stays neutral about the cause |
| `delta` | `{"text": "…"}` | Appended to `streamText` and rendered as markdown while it grows; the settled `data.analysis` takes over once `final` lands |
| `final` | the envelope, or `{"error", "status"}` | Settles the hook into `data`+`asOf` or an `ApiError`. The backend emits one on **every** path, so its absence is a lost stream: the hook settles such a stream as `stream_incomplete` rather than spinning forever |

- **Failures before the stream starts stay JSON** (429 rate limit with `Retry-After`, 422, 404) and become `ApiError` through `client.ts`'s exported `readDetail` — one detail rule for both paths, HTML 5xx fallback included.
- **`error` is always `ApiError`**: a rejected fetch has no HTTP status, so it is wrapped as status 0 / `network_error`, which keeps the UI free of a second error type.
- **`lib/sse.ts` parses frames incrementally**: a chunk can split a frame, and the body is decoded with `TextDecoder(…, {stream: true})` so a Korean character straddling two chunks is not mangled.
- **A re-run or an unmount discards the in-flight attempt** (abort the fetch, cancel the reader, bump a run counter), so a superseded stream can never write to state.

### 4. Code Pointers
- `frontend/src/main.tsx` — route table, query client, theme bootstrapping
- `frontend/src/api/queries.ts` — `useEnvelopeQuery` / `unwrap`: the shared GET+poll+unwrap path (data routes only; the AI endpoints are not here)
- `frontend/src/api/aiStream.ts` — `useAiStream`: the SSE consume loop, the stale-update guard, and why this file may call fetch
- `frontend/src/lib/sse.ts` — frame parser (chunk boundaries, `\n\n` framing)
- `frontend/src/api/client.ts` — `ApiError` and the `readDetail` fallback rules (shared with the SSE path)
- `frontend/src/lib/articleLink.ts` — `isAnalyzable`: which news links reach `/articles`, and why an empty link is one of them; `RUN_ANALYSIS`: the router state that starts an analysis
- `frontend/src/lib/compareThemes.ts` — `THEME_GROUPS`, `COMPARE_THEMES`, `themeStocks`: the comparison themes
- `frontend/src/lib/marketMap.ts` — `squarify`, `layoutMarketMap`, `heatPercent`: the market map's layout and colour strength
- `frontend/src/App.tsx` — shell layout; `NotFound`/`RouteError` rationale (spec 7: no total collapse)
- `frontend/src/components/stock/chartData.ts` — candle/MA transforms for lightweight-charts
- `frontend/vite.config.ts` — proxy + vitest `globals` rationale; the `VitePWA` block and its comment (worker scope = app shell only)

### 5. Cross-references
- Related modules: [api.md](api.md) (the envelope contract this consumes), [ui.md](ui.md) (tokens/theme the components must use), [agent-llm.md](agent-llm.md) (AI panel behavior)
- Related ADRs: [ADR-001](../decisions/ADR-001-terminal-design-language.md) (terminal design language), [ADR-002](../decisions/ADR-002-pwa-app-shell.md) (PWA app-shell worker) — design spec `docs/superpowers/specs/2026-08-01-stock-monitoring-design.md`
- Related runbooks: none yet

<a id="korean"></a>
## 한국어

### 1. 개요
React 19 + React Router 7.18.8 + TypeScript(strict) SPA, Vite 8 빌드, **터미널 워크스페이스** 레이아웃(ADR-001). 여덟 페이지 — Dashboard(시장 워크스페이스), StockDetail(워치리스트 레일이 있는 종목 워크스페이스), 탐색 화면 다섯 개(Screener, Compare, GlobalMarkets, Calendar, Portfolio, ADR-006), ArticleAnalysis — 가 앱 셸을 공유한다: 상단 sticky 블록(브랜드·네비·⌘K 종목 검색·테마 토글의 커맨드 바, 지수 셀 + 지표 크롤의 마켓 스트립), `Outlet`의 페이지, 하단 sticky 상태 바(장 상태·출처·폴링 주기·기준 시각·KST 시계). 서버 상태는 전부 envelope을 언래핑하는 TanStack Query 훅을 거친다 — 단 두 AI 엔드포인트는 예외로, SSE로 흘러오며 `api/aiStream.ts`가 소비한다(§3). 폴링은 상수 두 개만 쓴다. 개발에서는 Vite가 `/api`를 `:8000`으로 프록시하고, 운영에서는 같은 오리진 경로를 CloudFront가 서빙한다.

### 2. 구성요소
| 구성요소 | 경로 | 목적 |
|---|---|---|
| 엔트리 + 라우트 | `frontend/src/main.tsx` | `RouterProvider`와 라우트 테이블 (의도적으로 `App.tsx`에 두지 않음 — oxlint `react/only-export-components`가 HMR 보존) |
| 앱 셸 | `frontend/src/App.tsx` | 커맨드 바(브랜드·네비·`SymbolSearch`·`ThemeToggle`) + `MarketStrip`을 한 sticky 블록에 / `Outlet` / `StatusBar` + `NotFound`(`*` 자식 라우트)·`RouteError`(셸 `errorElement`) — 죽은 링크 하나가 앱 전체를 내려앉히지 않는다 |
| HTTP 클라이언트 | `frontend/src/api/client.ts` | 같은 오리진 `/api/...` 경로(base URL 없음). `ApiError { status, detail }`. 네트워크 실패는 감싸지 않고 전파 |
| 쿼리 훅 | `frontend/src/api/queries.ts` | envelope 언래핑. 모든 훅이 `{data, asOf, marketOpen, isLoading, isFetching, error}` 반환. `QUOTE_POLL_MS` 45 000, `NEWS_POLL_MS` 120 000 — GET 데이터 전용(AI 없음). `useSymbolUniverse(enabled)`는 두 시장 시세를 공유 키 `['quotes', market]`로 검색에 공급하며 `enabled` 게이트·자체 폴링 없음 |
| AI 스트리밍 훅 | `frontend/src/api/aiStream.ts` | `useStockAIStream(symbol)` / `useArticleAIStream()`. 두 AI 엔드포인트가 SSE라 이 파일만 fetch를 직접 쓴다 — §3 참조 |
| API 타입 | `frontend/src/api/types.ts` | `Envelope<T>`와 모든 페이로드 타입 |
| 페이지 | `frontend/src/pages/` | `Dashboard.tsx`, `StockDetail.tsx`, `Screener.tsx`, `Compare.tsx`, `GlobalMarkets.tsx`, `Calendar.tsx`, `Portfolio.tsx`, `ArticleAnalysis.tsx` |
| 컴포넌트 | `frontend/src/components/` | `common/`(Panel — `id`로 접기, Stat, MarketStrip, SymbolSearch, StatusBar, MarketStatus, Clock, ScopeTabs, StarButton, NewsList, AlertsWatcher — 토스트, UpdateToast — 서비스 워커 토스트(새 버전 / 오프라인 준비), ChangeText, ThemeToggle, 배지, ConnectionNotice, DataNotice, PanelError, ErrorCard, Spinner), `market/`(MarketPulse, MarketMap, SectorBars, MacroPanel, StockTable, NewsFeed), `stock/`(Watchlist, StockHeader, AlertForm, PriceChart, CandleTable, OrderBook, InvestorPanel, FundamentalCards, ReturnsRow, StockNews, AIPanel, Week52Bar) |
| 유틸리티 | `frontend/src/lib/` | `format.ts`(숫자/가격 포맷), `clock.ts`(HH:MM / KST HH:MM:SS), `search.ts`(`searchSymbols` 순위: 심볼 정확 > 심볼 접두 > 종목명 접두 — 영문, 또는 `hangul.ts`의 `matchHangul`로 맞춘 한글 `name_ko`(음절·초성 ㅅㅅㅈㅈ·IME 조합 중 혼합 삼ㅅ, 공백은 양쪽 무시) — > 포함. KR 코드는 `.KS/.KQ` 없이도 매칭), `markets.ts`(시장 라벨, `QuoteScope` = 시장 또는 `watch`), `scopedQuotes.ts`(`useScopedQuotes`: 한 시장 시세 또는 두 시장의 ★ 종목), `newsFilter.ts`(`filterNews`: 언어 탭 + 제목 키워드), `localStore.ts` + `watchlistStore.ts` / `alertsStore.ts` / `panelStore.ts`(`useSyncExternalStore` 위의 브라우저 전용 사용자 상태. `evaluateAlerts`는 순수), `online.ts`(`useOnline`: `useSyncExternalStore` 위의 `navigator.onLine`, 상태 바 오프라인 배지), `stickyOffsets.ts`(`observeStickyOffsets`: 상단 고정 블록·상태 바의 실측 높이를 `--sticky-top-h` / `--sticky-bottom-h`로 — 토스트 앵커. 토큰은 데스크톱 값이고 두 블록은 좁은 화면에서 줄바꿈한다), `aiMessages.ts`(AI 오류 → 사용자 문구 + `phase` 라벨), `articleLink.ts`(뉴스 링크 분기 — 분석 화면 vs 원문 새 탭), `sse.ts`(SSE 프레임 파서) |
| 차트 계산 | `frontend/src/components/stock/chartData.ts`, `indicators.ts` | 순수·테스트된 변환: 캔들/라인/마커/시각 키. `bollingerBands`(20, 2σ, 모집단), `rsi`(14, Wilder), `ema`/`macd`(12, 26, 9), OHLC 레전드·데이터 표용 `summarizeCandle` |
| 빌드 설정 | `frontend/vite.config.ts` | dev 프록시 `/api → http://localhost:8000`. vitest jsdom + `globals: true` (testing-library 자동 cleanup은 전역 `afterEach` 필요). `VitePWA`(ADR-002): 매니페스트 + workbox `generateSW`, prompt 방식 업데이트, navigate fallback에서 `/api/` 제외, 폰트 런타임 캐시 |

### 3. 주요 결정
- **base URL 없음**: 경로는 항상 같은 오리진 절대 경로(`/api/...`) — 개발은 Vite 프록시, 운영은 CloudFront. 환경별 설정이 필요 없다.
- **envelope 언래핑은 쿼리 훅에서만** — `asOf`/`marketOpen`을 잃지 않는다. 데이터 신선도는 `AsOfBadge`로 노출.
- **`marketOpen`을 꾸미지 않는다**: 첫 응답 전에는 `undefined`다. 갱신 실패는 마지막 스냅샷을 유지하되 장 상태 표시는 오류·오프라인 중 확인 중으로 구분한다.
- **폴링은 export된 상수 두 개만** (시세 45초 / 뉴스 120초). 수동 `setInterval` 금지.
- **화면은 `ApiError.status`/`detail`로 분기** (429 `rate_limited`, 503 `ai_unavailable`, 500 `ai_failed`, 502 `article_unavailable`). `readDetail`은 ALB/CloudFront의 HTML 오류 본문에서도 절대 throw하지 않는다.
- **배포 빌드는 백엔드로**: `npm run build:deploy`가 `backend/static`에 출력, FastAPI가 서빙 (`make build`가 래핑).
- **테스트는 colocated** `.test.tsx`/`.test.ts` (vitest, 730개). 린트는 oxlint.
- **종목 검색은 포커스 전까지 아무것도 요청하지 않는다**: `SymbolSearch`가 `useSymbolUniverse(focused)`를 부른다. `⌘K`/`Ctrl+K`/`/`로 포커스, ↑↓ 선택, Enter로 `/stocks/:symbol` 이동. ARIA 1.2 콤보박스(입력 `combobox`, 목록 `listbox`, `aria-activedescendant`).
- **워치리스트 레일은 상세의 `market`을 따른다** — 심볼 접미사로 추측하지 않는다. `StockDetail`은 상세가 도착한 뒤에만 레일을 마운트하고, 시장이 바뀌는 전환에는 `key={market}`으로 다시 마운트한다.
- **이전 한국 종목 URL과 브라우저 저장값:** `lib/symbols.ts`의 `canonicalSymbol`은 `259960.KQ → 259960.KS`, `326030.KQ → 326030.KS`, `323410.KQ → 323410.KS`, `361610.KQ → 361610.KS`, `352820.KQ → 352820.KS` 다섯 건만 정정한다. 관심 목록을 읽을 때 별칭을 합치고 처음 추가한 순서대로 중복을 제거하며, 포함 여부 확인과 토글에도 같은 매핑을 쓴다. 알림은 읽을 때 `symbol`만 바꿔 ID·목표가·방향·발동 이력을 보존하고 새 알림도 정정된 심볼로 만든다. `StockDetail`은 데이터 훅과 위젯에 넘기기 전에 라우트 심볼을 정정하므로 이전 URL과 저장된 알림을 계속 사용할 수 있다. `247540.KQ` 등 목록 밖 심볼은 그대로 두며 시장·통화를 추측하지 않는다.
- **차트 오버레이 토글은 `visible`만 바꾼다** — 시리즈를 다시 만들지 않는다. OHLC 레전드는 `subscribeCrosshairMove`가 시각→인덱스 맵을 거쳐 채우고, 차트 밖에서는 마지막 캔들로 되돌아간다. **거래량/RSI/MACD는 별도 차트**다(lightweight-charts v4는 단일 패널. 거래량을 메인에서 빼내고 캔들 시리즈가 autoscale 바닥을 0에서 클램프해(아래 여백은 가격 단위) 가격축이 0 아래로 내려가지 않는다 — 옛 픽셀 띠가 5Y에서 음수 라벨을 만들었다. 패널 채우기는 시간축 링크를 끊은 채 `fitContent` 앞에서 한다 — 패널의 `setData`가 논리 범위를 동기 발화해 캐시 히트 기간 전환 시 메인의 맞춤을 덮어쓰기 때문) — `subscribeVisibleLogicalRangeChange`로 양방향 동기화(재진입 가드)하고 `rightPriceScale.minimumWidth`를 같게 두어 x축을 맞춘다. 표 뷰(`CandleTable`)는 캔버스를 통째로 언마운트한다. 기준선(`levels` 프롭: 전일종가·52주 고/저)은 가격선이며 0 센티널은 건너뛴다.
- **사용자 상태는 브라우저에만 산다**: 관심 종목·가격 알림·패널 접힘·표 밀도는 `localStore`를 사용한다. 관심 모드와 셸 알림 감시는 필요할 때 미국·한국 공유 키를 명시적으로 폴링하고, 검색은 수동 관찰자로 남는다. 같은 키의 진행 중 요청은 공유된다.
- **AI 패널은 묻거나 분석한다**: 질문이 비어 있으면 `analyze()`(기본 분석, 본문 없는 POST), 질문·프리셋이면 `analyze({ question })` — 백엔드가 자기 키로 캐시하고 `data.question`으로 되돌려 캐시 히트에서도 무엇에 대한 답인지 보인다. 재시도는 같은 질문을 다시 보낸다.
- **보조 패널의 크로스헤어는 하나다**: `PriceChart.broadcastCrosshair`가 움직인 차트(메인·거래량·RSI·MACD)의 `subscribeCrosshairMove`를 나머지 차트의 `setCrosshairPosition`으로 중계하고(가로선은 그 차트 시리즈의 같은 시각 값), 재진입 가드로 되울림을 막으며, 포인터가 나가면 모두 지운다. 레전드도 같은 인덱스를 따른다.
- **서비스 워커는 앱 셸만 담당한다 (ADR-002)**: `vite.config.ts`의 `VitePWA`가 빌드 산출물을 프리캐시하고 SPA 경로를 `index.html`로 돌리며(`/api/` 제외) 폰트는 첫 사용 시 `CacheFirst`로 담는다. `/api/*`에는 워커 라우트가 없어 시세·뉴스·AI는 항상 네트워크로 가고, 오프라인이면 TanStack Query(`networkMode: 'online'`)가 폴링을 멈춰 마지막 데이터가 남고 `StatusBar`가 오프라인 배지를 보인다(오프라인 최초 조회는 연결 복구 후 진행)(`lib/online.ts`, `useSyncExternalStore` 위의 `navigator.onLine`). 업데이트는 `prompt` 방식 — `UpdateToast`(`virtual:pwa-register/react`)가 "새로 고침"을 제공하고 `SKIP_WAITING`을 보낸다. 저절로 다시 읽는 것은 없다.
- **어느 화면에서도 가격을 감시한다**: `AlertsWatcher`가 대기 알림이 있을 때만 양 시장의 `useQuotes` 폴링을 켠다. 기사 화면·다른 시장 화면에서도 감시하고 마지막 대기 알림이 사라지면 중지한다.
- **알림은 한 번만 울린다**: 셸의 `AlertsWatcher`가 시세 폴링마다 판정하고, 토스트 전에 `triggeredAt`을 기록하며, `Notification` 권한은 사용자가 알림을 만들 때만 묻는다.


#### 품질 개선 (2026-09-13, ADR-003)

- **시장 탐색:** `Dashboard`가 `?market=us|kr&watch=1`을 소유한다. 관심 선택 시 기준 시장을 보존하며 상단 도구 모음의 새로고침은 현재 시세·개요·뉴스 키를 갱신한다. 종목 상세에서 돌아오면 스코프가 복원된다.
- **시세 탐색 도구:** `quoteFilter.ts`의 한글·초성·영문·심볼 검색, 섹터·등락 필터, 결측값 마지막 정렬을 조합한다. `quoteCsv.ts`는 화면 순서·원본 수치·통화를 보존하고 BOM·CSV 인용·텍스트 수식 방어를 적용한다. 밀도만 `quotePreferences.ts`와 `localStore`에 기억하고 필터·정렬은 스코프 전환 시 초기화한다. 모바일에서도 전체 열을 펼칠 수 있다.
- **일치하는 집계:** `MarketPulse`는 표와 같은 `useQuotes(market)`을 읽고 `marketSummary.ts`에서 보합 포함 집계와 방향별 순위를 만든다. 추적 종목 범위를 명시하고 각 순위 행은 종목 상세로 연결된다.
- **시장 지도(2026-12-27):** `MarketMap`은 한 시장의 종목을 시가총액 면적과 등락률 색의 트리맵으로 그리고 업종별로 묶는다(비중 2% 미만 업종은 "기타"). 시세 표와 같은 `useQuotes(market)` 키를 읽어 추가 요청이 없다. 배치는 `ResizeObserver`로 잰 실제 크기로 다시 계산한다. 높이는 560px이다. 200종목일 때 데스크톱 폭에서 이름이 보이는 칸이 미국 62개, 한국 38개로 100종목을 360px에 그릴 때보다 많다. 같은 값이 아래 표에 글자로 있으므로 타일은 Tab 순서에서 뺀다. 시가총액이 없는 종목은 제외하고 개수를 표시한다.
- **복구 상태:** 사용 가능한 데이터를 유지한 갱신 실패만 `DataNotice`로 표시한다. 첫 조회 실패는 패널 틀 안의 `PanelError`로 표시하고 빈 배열로 끝난 관심 종목 조회 실패도 같다. `ErrorCard`는 재시도가 유료 호출인 AI 화면에만 남긴다. 셸의 `overview` 조회가 실패하면 `lib/connection.ts`가 원인(오프라인, 연결 불가, 시간 초과, 서버 상태 코드)을 구분하고 `ConnectionNotice`가 본문 위에서 한 번만 안내한다. 이때 재시도와 `/api/health` 링크를 함께 주며 패널은 `ShellStatusContext`를 읽어 자기 재시도 버튼과 안내를 숨긴다. 오프라인으로 멈춘 조회는 빈 결과가 아닌 로딩으로 본다(`isAwaiting`). 종목 상세가 실패해도 심볼 접미사로 시장을 정해 워치리스트를 유지한다. 검색은 다른 시장의 요청이 끝나기 전 일치 없음으로 단정하지 않는다. 한글 조합 확정 Enter와 Safari의 229 키 경로를 이동으로 소비하지 않는다.
- **조회 수명:** `apiGet(path, signal?)`은 본문 읽기를 포함한 요청별 30초 제한시간과 취소를 지원한다. 쿼리 함수가 AbortSignal을 전달하고, `useQuotes(market, {enabled?})`로 관심 목록의 양 시장을 기존 공유 키에서 폴링한다. 검색 유니버스 자체는 폴링하지 않는다. 관심 시각은 실제 행을 제공한 시장 중 가장 오래된 값이다.
- **기사 진입:** 사용 가능한 URL 없는 `/articles`는 `ArticleStart` 입력 화면이다. 제출 전에는 AI를 호출하지 않으며 HTTP(S)·인증정보·길이를 검사한다. 서버 SSRF 검증을 대체하지 않는다. 입력 제출과 뉴스 클릭은 라우터 state `RUN_ANALYSIS`를 전달해 SSE 분석을 시작하고, 이 표식 없이 열린 주소는 "AI 분석 시작" 버튼을 기다린다(ADR-005).
- **시각·접근성:** 스트립·뉴스·상태 바는 KST. 재무/기간수익률은 가격 오버레이 시각 대신 `last_updated`를 우선한다. 패널의 제목·본문 제어 관계, 본문 바로가기, 첫 페인트 이전 테마 복원을 제공한다.
- **검증:** 앱·설정·브라우저 테스트에 strict TypeScript를 적용한다. `npm run test:e2e`는 빌드 후 전용 4317 포트에서 실행하며 다른 서버를 재사용하지 않는다(`E2E_PORT`로 변경, 4317은 OTLP 기본 포트이기도 하다). 36개 Chromium 테스트가 네 해상도·양 테마·탐색·내보내기·저장·오류·오프라인·키보드·차트·기사 입력을 검증한다. 스냅샷과 테스트 AI 응답만 사용하며 CI는 캡처·실패 추적을 저장한다.

#### 탐색 메뉴 (2026-12-31, ADR-006)

- **셸:** `App.tsx`의 `MENU`에 메뉴 일곱 개가 있고 `main.tsx`가 새 화면 다섯 개를 지연 로딩한다. 1200px 아래에서는 브랜드 글자를 숨기고 900px 아래에서는 메뉴가 한 줄을 따로 쓴다. 360px에서도 일곱 개가 스크롤 없이 보인다.
- **쿼리:** `useMetrics(market)`, `useGlobalMarkets()`, `useEconomicCalendar()`는 `NEWS_POLL_MS`로 폴링하고 Yahoo까지 조회할지는 서버 TTL이 정한다. `useStocks`와 `useCharts`는 `useQueries`로 여러 종목을 종목 화면과 같은 키에서 읽으므로 이미 받은 데이터를 다시 요청하지 않는다.
- **종목 찾기:** `lib/screener.ts`가 시세와 지표를 합치고 조건을 정의한다. 시장과 조건은 주소(`?market=kr&p=dividend`)에 있다. 아직 받지 못한 지표는 "…", 없는 값은 "—"로 구분하고 조회 실패는 어떤 조건에서도 알린다. 체크박스로 고른 종목을 다섯 개까지 비교 화면으로 넘긴다.
- **비교:** `lib/compare.ts`가 종목을 주소(`?s=NVDA,005930.KS&period=1y`)에 두고 모든 곡선을 첫 공통 날짜의 0%로 맞추며 두 시장의 거래일을 합친다. 종목 하나를 빼도 나머지 종목의 색은 바뀌지 않는다. `MAX_COMPARE`(5)는 `--series-*` 토큰 수와 같고 테스트로 검사한다. 상장한 지 얼마 안 된 종목은 모두의 시작일을 늦추므로 `lateStarters`가 찾아 차트 아래에 이름을 밝힌다.
- **비교 테마:** `lib/compareThemes.ts`에 묶음 9개, 테마 92개가 있고 테마마다 종목이 3개에서 5개다. 시작 화면의 `ThemePicker`가 목록을 보여 주고 고른 묶음은 주소(`?theme=finance`)에 남는다. `compareThemes.test.ts`가 `config.py`를 읽어 목록에 없는 종목이나 한글 이름이 다른 종목이 테마에 있으면 실패한다.
- **글로벌:** `AssetList`는 묶음 전체에 52주 범위가 없으면(미국 국채) 그 칸을 만들지 않는다. 패널은 CSS 다단으로 배치한다.
- **캘린더:** `lib/calendar.ts`가 실적과 경제지표를 한국 날짜로 묶는다. `formatReading`은 배율 단위를 풀어 쓴다(181천 명은 "181,000명").
- **포트폴리오:** `portfolioStore.ts`가 `{symbol, quantity, avgPrice}`를 `localStorage`의 `stock-monitoring:portfolio`에 둔다. `valuate`는 스트립의 `KRW=X` 환율로 원화 합계를 내고 환율이 없으면 통화별로 나눈다. 삭제는 되돌릴 수 있다.
- **스타일 순서:** `main.tsx`가 `styles/menus.css`를 `global.css` 다음에 불러온다. `.stat-grid` 같은 공용 규칙을 화면별로 바꾸므로 먼저 불러오면 같은 특정성의 규칙에 진다.

#### AI 스트리밍 (SSE)
두 AI 엔드포인트는 envelope 대신 `text/event-stream`으로 답한다. 그래서 `frontend/src/api/aiStream.ts`가 fetch를 직접 쓰는 **유일한** 파일이다 — "서버 상태는 react-query로만"의 의도적이고 좁은 예외다(react-query는 키마다 완결된 결과 하나를 캐시하므로 자라나는 응답을 담을 자리가 없다). 그 밖의 서버 상태는 전부 쿼리 훅에 남는다.

| 이벤트 | 페이로드 | 훅의 처리 |
|---|---|---|
| `phase` | `{"phase": "fetching" \| "analyzing" \| "waiting"}` | 최신 값이 이긴다(`waiting` 하트비트가 섞이고 `analyzing`이 두 번 올 수 있다). 문구는 `lib/aiMessages.ts`. `waiting`은 **줄 서 있다**는 뜻으로 팔로워 대기와 Bedrock/fetch permit 대기를 모두 덮으므로 라벨은 원인에 중립이다 |
| `delta` | `{"text": "…"}` | `streamText`에 이어 붙이고 자라는 동안 마크다운으로 렌더. `final` 도착 후에는 완결된 `data.analysis`가 우선한다 |
| `final` | envelope 또는 `{"error", "status"}` | 훅을 `data`+`asOf` 또는 `ApiError`로 마감한다. 백엔드가 **모든** 경로에서 하나를 내므로 없이 끝난 스트림은 유실이며, 훅은 그것을 `stream_incomplete` 오류로 마감한다(스피너가 영원히 돌지 않는다) |

- **스트림 시작 전 실패는 그대로 JSON이다**(429 + `Retry-After`, 422, 404). `client.ts`가 export한 `readDetail`을 거쳐 `ApiError`가 된다 — ALB/CloudFront의 HTML 5xx 폴백까지 두 경로가 같은 규칙을 쓴다.
- **`error`는 언제나 `ApiError`**: reject된 fetch에는 HTTP 상태가 없으므로 status 0 / `network_error`로 감싼다 — 화면에 두 번째 오류 타입이 생기지 않는다.
- **`lib/sse.ts`는 프레임을 점진적으로 파싱한다**: 청크가 프레임을 가를 수 있고, 본문은 `TextDecoder(…, {stream: true})`로 디코딩해 청크 경계에 걸친 한글이 깨지지 않게 한다.
- **재실행·언마운트는 진행 중 시도를 폐기한다**(fetch abort + reader cancel + 실행 번호 증가) — 밀려난 스트림이 상태를 쓰는 경로가 없다.

### 4. 코드 포인터
- `frontend/src/main.tsx` — 라우트 테이블, 쿼리 클라이언트, 테마 부트스트랩
- `frontend/src/api/queries.ts` — `useEnvelopeQuery` / `unwrap`: 공통 GET+폴링+언래핑 경로 (데이터 라우트 전용 — AI 엔드포인트는 여기 없다)
- `frontend/src/api/aiStream.ts` — `useAiStream`: SSE 소비 루프, 낡은 갱신 차단 장치, 이 파일이 fetch를 직접 쓰는 근거
- `frontend/src/lib/sse.ts` — 프레임 파서 (청크 경계, `\n\n` 프레이밍)
- `frontend/src/api/client.ts` — `ApiError`와 `readDetail` 폴백 규칙 (SSE 경로와 공유)
- `frontend/src/lib/articleLink.ts` — `isAnalyzable`: 어떤 뉴스 링크가 `/articles`로 가는지, 빈 링크가 왜 그중 하나인지. `RUN_ANALYSIS`: 분석을 시작하는 라우터 state
- `frontend/src/lib/compareThemes.ts` — `THEME_GROUPS`, `COMPARE_THEMES`, `themeStocks`: 비교 테마
- `frontend/src/lib/marketMap.ts` — `squarify`, `layoutMarketMap`, `heatPercent`: 시장 지도의 배치와 색 농도
- `frontend/src/App.tsx` — 셸 레이아웃, `NotFound`/`RouteError` 근거 (스펙 7: 전체 붕괴 방지)
- `frontend/src/components/stock/chartData.ts` — lightweight-charts용 캔들/MA 변환
- `frontend/vite.config.ts` — 프록시 + vitest `globals` 근거. `VitePWA` 블록과 주석(워커 범위 = 앱 셸만)

### 5. 상호 참조
- 관련 모듈: [api.md](api.md) (소비하는 envelope 계약), [ui.md](ui.md) (컴포넌트가 써야 하는 토큰/테마), [agent-llm.md](agent-llm.md) (AI 패널 동작)
- 관련 ADR: [ADR-001](../decisions/ADR-001-terminal-design-language.md)(터미널 디자인 언어), [ADR-002](../decisions/ADR-002-pwa-app-shell.md)(PWA 앱 셸 워커) — 설계 스펙 `docs/superpowers/specs/2026-08-01-stock-monitoring-design.md`
- 관련 런북: 아직 없음
