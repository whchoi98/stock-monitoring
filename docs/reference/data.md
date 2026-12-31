# Data / 데이터 구성 상세

[![English](https://img.shields.io/badge/Language-English-blue)](#english)
[![한국어](https://img.shields.io/badge/Language-한국어-red)](#korean)

<a id="english"></a>
## English

### 1. Overview
There is no traditional database: the data layer is a two-tier cache over Yahoo Finance and RSS results — L1 in-memory (per-process) and L2 DynamoDB (`stock-monitoring-cache`, TTL attribute) — orchestrated by `TieredCache` with per-key single-flight locks and an L2 stale fallback. A background scheduler pre-warms the hot keys, and price-like fields are overlaid onto slow fundamentals at request time.

### 2. Components
| Component | Path | Purpose |
|---|---|---|
| `MemoryCache` (L1) | `backend/app/cache/memory.py` | In-memory TTL store on monotonic time; write-triggered sweep every 300s bounds the client-derived keys (`ai:article:{sha1(url)[:16]}` and `ai:stock:{symbol}:q:{sha256(question)[:16]}`) |
| `DynamoCache` (L2) | `backend/app/cache/dynamo.py` | Sync boto3 via `asyncio.to_thread`; item schema `pk(S) / data(S, JSON) / ttl(N, epoch) / asOf(S)`; every failure degrades to a cache miss |
| `TieredCache` | `backend/app/cache/tiered.py` | Lookup order L1 → L2 → fetch → L2-stale; per-key lock so concurrent cold callers trigger one upstream fetch and share its failure; `peek(key, ttl)` is the lock-free L1 → L2 probe the AI routes use before streaming |
| Cache keys | `backend/app/api/deps.py` | Key builders (`quotes:{market}`, `detail:{symbol}`, `chart:{symbol}:{period}`, `news:{symbol}`, `overview`, `news:feed`, and the on-demand `metrics:{market}`, `global`, `calendar:economic`) + `PREWARMED_KEYS`; the AI keys (`ai:stock:{symbol}`, `ai:stock:{symbol}:q:{hash}`, `ai:article:{hash}`) are built in `backend/app/api/ai.py` |
| TTL table | `backend/app/core/config.py` | `CHART_TTL` (`1w` 10m · `1m` 1h · `3m`/`6m` 6h · `1y`/`5y` 24h), `FUNDAMENTALS_TTL` 12h, `AI_TTL` 6h, `COMPANY_NEWS_TTL` 30m (`news:{symbol}`, which no scheduler refreshes), `METRICS_TTL` 10m, `GLOBAL_TTL` 2m, `CALENDAR_TTL` 1h, `L2_TTL` 24h, refresh intervals 45s/120s/600s |
| Scheduler | `backend/app/core/scheduler.py` | Re-writes pre-warmed keys each cycle (quotes/overview/news, with per-symbol L1 cap reuse for 10m); *is* the freshness of those keys |
| DynamoDB table | `infra/stacks/stock_monitoring_stack.py` (§2) | `stock-monitoring-cache`, PAY_PER_REQUEST, TTL attribute `ttl`, `RemovalPolicy.DESTROY` (pure cache) |

### 3. Key Decisions
- **200 US and 200 KR companies, one quote batch per market**: yfinance 1.5.2's authenticated Yahoo quote endpoint returns prices and market caps in one HTTP request per market. Only missing symbols use serial history; both paths share the existing 20-second issue deadline. When the batch fails outright it is asked once more after a jittered backoff, because serial history covers only about 43 symbols in that budget (0.46 s each on 2026-12-31). Coverage below 60% raises into stale fallback; any incomplete accepted result is degraded. Batch caps are retained and missing caps use the scheduler's per-symbol 10-minute L1 cache (including unavailable results); fresh batch caps update only their own entries, without adding DynamoDB writes. See [ADR-004](../decisions/ADR-004-expanded-universe-batch-quotes.md), [ADR-008](../decisions/ADR-008-200-companies-per-market.md) and the [catalog](stock-universe.md).
- **Indicators ask for one month, then five days**: from 2026-12-30 Yahoo answered `5d` for the commodity futures (`=F`) with zero rows while `1mo` stayed normal, so `INDICATOR_PERIOD` is `1mo`. Symbols without a single close are asked once more with `INDICATOR_FALLBACK_PERIOD` (`5d`) after the full pass, inside the same 5-second budget (`indicator_period_fallback` in the log). `indicator_data_missing` therefore means both windows were empty or the budget ran out.
- **Exploration data has its own keys and no scheduler** (ADR-006): `metrics:{market}` comes from the same quote batch as the prices but is cached apart, so the item rewritten every 45 seconds stays small and a failure here cannot reach the quote table. `global` is one batch of 58 assets; symbols missing from it are asked once more. `calendar:economic` queries Yahoo's calendar for the US and Korea only, merges a release repeated over several days into one unconfirmed event, and raises on failure instead of caching an empty calendar.
- **Values stored as a JSON string** in the `data` attribute so nested structures and numbers round-trip unchanged (DynamoDB's native numbers would surface as `Decimal`).
- **App-level TTL re-check on `get`**: DynamoDB's own TTL sweep can lag up to 48h. `get_stale` ignores TTL entirely — it is the upstream-failure fallback (`l2-stale` source).
- **An outage is retried every 30 seconds, not on every request**: a stale value served after a failed fetch stays in L1 for `STALE_RETRY_TTL` (30s) with its original `asOf`. With nothing stale to serve, callers that were waiting on the lock get the same exception instead of repeating the failing fetch in turn; a caller arriving later tries again. Cancellation is not a failure, so the next waiter fetches.
- **A news failure is never cached as an empty list**: `fetch_news` returns `NewsFetch(items, failed)` and raises `NewsUnavailableError` when every feed failed; `fetch_company_news` raises when its feed failed. A partial result is written but marks `rss` degraded (`deps.Partial`). A healthy feed with no items is still an empty list. Feeds: Yahoo markets, CNBC, 매경 경제, 매경 증권; an article carried by two feeds appears once.
- **Price overlay**: `detail:{symbol}` (12h) is trusted for slow fundamentals only; `price/change/change_pct/volume` are overlaid at request time from `quotes:{market}` (45s refresh while open, 600s when both markets are closed) so table, header and order book agree (`stocks.detail_view`). `prev_close` follows that quote's `price - change`, and the `day_change` mirrors follow the quote too. The overlay copies the detail without mutating its cache entry; the response keeps the quote cache's `asOf`.
- **Single-flight per-key locks**: the lock map is bounded by in-flight fetches, not by keys ever seen — this matters because AI keys derive from client-supplied URLs and free-form questions (both hashed; the question is capped at 200 chars and normalised first). The SSE AI routes do not take this lock at all: they `peek` then `put`, and concurrent misses for one key are collapsed by the route's own in-flight registry (`app.state.ai_inflight`).
- **L2 outages never break a request**: every DynamoDB failure is swallowed, logged as single-line JSON, and treated as a miss; the app even boots without L2 (`NullL2` in `main.py`).
- **Symbol universe gate**: cache keys are only built from symbols passing `deps.resolve_symbol` (US 200 + KR 200), keeping key/lock maps finite.

The supplementary `market:caps:{symbol}` entries exist only in L1 and are bounded by the 200-symbol universe. An absent cap can reuse its own last batch value; one symbol's refresh does not renew another's expiry. Catalog names/sectors override older detail-cache metadata without changing the cached fundamentals.

### 4. Code Pointers
- `backend/app/cache/tiered.py` — `TieredCache.get_or_fetch`: the full L1→L2→fetch→stale flow, returns `(value, asOf, source)`
- `backend/app/cache/memory.py` — `SWEEP_INTERVAL_SEC` and the leak rationale in the class comment
- `backend/app/cache/dynamo.py` — `DynamoCache._read`: TTL re-check vs stale read
- `backend/app/api/deps.py` — key builders and `PREWARMED_KEYS` (what `/api/health` reports ages for)
- `backend/app/api/stocks.py` — `live_quote` / `overlay_live_price` / `detail_view`: the price overlay (L1-only read — a detail request must never trigger a 100-symbol fetch)
- `backend/app/core/config.py` — every TTL and refresh-interval constant
- `backend/tests/test_cache_tiered.py`, `backend/tests/test_cache_dynamo.py` — behavioral contracts

### 5. Cross-references
- Related modules: [api.md](api.md) (who reads through the cache), [agent-llm.md](agent-llm.md) (AI result caching), [infrastructure.md](infrastructure.md) (the table resource)
- Related ADRs: none yet — design spec `docs/superpowers/specs/2026-08-01-stock-monitoring-design.md`
- Related runbooks: [quotes-cache-poisoning.md](../runbooks/quotes-cache-poisoning.md) — a fresh-but-empty `quotes:*` entry blanks the stock table; purge the L2 items and, if the task still serves `[]`, replace the task to clear L1

<a id="korean"></a>
## 한국어

### 1. 개요
전통적 데이터베이스는 없다: 데이터 계층은 Yahoo Finance·RSS 결과 위의 2계층 캐시다 — L1 인메모리(프로세스 단위) + L2 DynamoDB(`stock-monitoring-cache`, TTL 속성) — `TieredCache`가 키별 single-flight 락과 L2 stale 폴백으로 오케스트레이션한다. 백그라운드 스케줄러가 핫 키를 선제 갱신하고, 가격 계열 필드는 요청 시점에 느린 펀더멘털 위로 덮어쓴다.

### 2. 구성요소
| 구성요소 | 경로 | 목적 |
|---|---|---|
| `MemoryCache` (L1) | `backend/app/cache/memory.py` | monotonic 시간 기반 TTL 인메모리 저장소. 쓰기 시 300초마다 sweep — 클라이언트 파생 키(`ai:article:{sha1(url)[:16]}`, `ai:stock:{symbol}:q:{sha256(question)[:16]}`)의 누수 방지 |
| `DynamoCache` (L2) | `backend/app/cache/dynamo.py` | 동기 boto3를 `asyncio.to_thread`로 래핑. 항목 스키마 `pk(S) / data(S, JSON) / ttl(N, epoch) / asOf(S)`. 모든 실패는 캐시 미스로 강등 |
| `TieredCache` | `backend/app/cache/tiered.py` | 조회 순서 L1 → L2 → fetch → L2-stale. 키별 락으로 같은 콜드 키의 동시 호출은 업스트림 조회 1회만 하고 실패도 공유한다. `peek(key, ttl)`은 AI 라우트가 스트리밍 전에 쓰는 락 없는 L1 → L2 프로브 |
| 캐시 키 | `backend/app/api/deps.py` | 키 빌더(`quotes:{market}`, `detail:{symbol}`, `chart:{symbol}:{period}`, `news:{symbol}`, `overview`, `news:feed`, 요청할 때만 쓰는 `metrics:{market}`, `global`, `calendar:economic`) + `PREWARMED_KEYS`. AI 키(`ai:stock:{symbol}`, `ai:stock:{symbol}:q:{hash}`, `ai:article:{hash}`)는 `backend/app/api/ai.py`에서 만든다 |
| TTL 표 | `backend/app/core/config.py` | `CHART_TTL`(`1w` 10분 · `1m` 1시간 · `3m`/`6m` 6시간 · `1y`/`5y` 24시간), `FUNDAMENTALS_TTL` 12h, `AI_TTL` 6h, `COMPANY_NEWS_TTL` 30분(`news:{symbol}`, 스케줄러가 갱신하지 않는 키), `METRICS_TTL` 10분, `GLOBAL_TTL` 2분, `CALENDAR_TTL` 1시간, `L2_TTL` 24h, 갱신 주기 45s/120s/600s |
| 스케줄러 | `backend/app/core/scheduler.py` | 선제 갱신 키를 매 사이클 재기록 (quotes/overview/news, 시총은 종목별 L1에서 10분 보존). 이 루프가 곧 해당 키의 신선도 |
| DynamoDB 테이블 | `infra/stacks/stock_monitoring_stack.py` (§2) | `stock-monitoring-cache`, PAY_PER_REQUEST, TTL 속성 `ttl`, `RemovalPolicy.DESTROY` (순수 캐시) |

### 3. 주요 결정
- **미국 200·한국 200기업 배치 조회**: yfinance 1.5.2의 인증된 Yahoo quote 엔드포인트에서 시장별 HTTP 요청 1회로 시세·시총을 받는다. 누락 심볼만 순차 history로 보완하며 전체 경로가 기존 20초 요청 발행 예산을 공유한다. 배치가 통째로 실패하면 지터 백오프 뒤에 한 번만 더 요청한다. 순차 history는 이 예산으로 약 43종목만 받기 때문이다(2026-12-31 측정, 종목당 0.46초). 커버리지 60% 미만은 stale 폴백, 그 이상 부분 결과는 degraded다. 배치 시총은 유지하고 누락분만 스케줄러의 종목별 10분 L1 캐시(조회 불가도 포함)로 채운다. 새 배치 시총은 해당 종목의 캐시만 갱신하며 DynamoDB 쓰기를 늘리지 않는다. [ADR-004](../decisions/ADR-004-expanded-universe-batch-quotes.md), [ADR-008](../decisions/ADR-008-200-companies-per-market.md), [종목 목록](stock-universe.md) 참조.
- **지표는 1개월을 먼저, 비면 5일을 조회한다**: 2026-12-30부터 Yahoo가 원자재 선물(`=F`)의 `5d`에 0행을 주고 `1mo`에는 정상 값을 줘서 `INDICATOR_PERIOD`를 `1mo`로 둔다. 종가가 하나도 없는 심볼은 전체 순회 뒤 같은 5초 예산 안에서 `INDICATOR_FALLBACK_PERIOD`(`5d`)로 한 번 더 조회하고 로그에 `indicator_period_fallback`을 남긴다. 따라서 `indicator_data_missing`은 두 기간이 모두 비었거나 예산이 끝났다는 뜻이다.
- **탐색 데이터는 별도 키를 쓰고 스케줄러가 없다** (ADR-006): `metrics:{market}`은 시세와 같은 배치 응답에서 읽지만 따로 캐시한다. 45초마다 다시 쓰는 항목이 커지지 않고 여기서 생긴 실패가 시세 표로 번지지 않는다. `global`은 자산 58개를 배치 한 번으로 받고 빠진 심볼만 한 번 더 조회한다. `calendar:economic`은 Yahoo 캘린더를 미국과 한국 조건으로 조회하고 여러 날에 되풀이된 발표는 미확정 일정 하나로 합친다. 실패하면 빈 일정을 캐시하지 않고 예외를 낸다.
- **값은 `data` 속성에 JSON 문자열로 저장** — 중첩 구조와 숫자 타입이 그대로 왕복한다 (DynamoDB 네이티브 숫자는 `Decimal`로 나온다).
- **`get`에서 앱 레벨 TTL 재확인**: DynamoDB 자체 TTL sweep은 최대 48시간 지연될 수 있다. `get_stale`은 TTL을 완전히 무시 — 업스트림 실패 폴백(`l2-stale` 소스)이다.
- **장애 중 재시도는 요청마다가 아니라 30초마다 한다**: 조회 실패 후 내보낸 stale 값은 원래 `asOf` 그대로 L1에 `STALE_RETRY_TTL`(30초) 동안 남는다. stale도 없으면 락을 기다리던 호출자는 실패한 조회를 차례로 반복하지 않고 같은 예외를 받으며, 이후에 온 호출은 다시 시도한다. 취소는 실패로 보지 않으므로 다음 대기자가 조회한다.
- **뉴스 실패를 빈 목록으로 캐시하지 않는다**: `fetch_news`는 `NewsFetch(items, failed)`를 반환하고 모든 피드가 실패하면 `NewsUnavailableError`를 던진다. `fetch_company_news`도 피드가 실패하면 던진다. 일부만 실패하면 기사는 저장하고 `rss`를 degraded로 표시한다(`deps.Partial`). 기사가 없는 정상 피드는 그대로 빈 목록이다. 피드는 Yahoo 시장, CNBC, 매경 경제, 매경 증권이며 두 피드에 실린 같은 기사는 한 번만 나온다.
- **가격 오버레이**: `detail:{symbol}`(12h)은 느린 펀더멘털만 신뢰. `price/change/change_pct/volume`은 요청 시점에 `quotes:{market}`(장중 45초, 두 시장 모두 휴장 시 600초 갱신)에서 덮어써 테이블·헤더·호가가 같은 가격을 보인다 (`stocks.detail_view`). `prev_close`도 해당 시세의 `price - change`로 맞추고 `day_change` 미러 필드도 시세를 따른다. 상세 캐시 원본은 변경하지 않고 복사해 덮어쓰며 응답의 `asOf`는 시세 캐시 시각을 유지한다.
- **키별 single-flight 락**: 락 맵은 "본 적 있는 키"가 아니라 진행 중 fetch 수에 비례 — AI 키가 클라이언트 URL과 자유 질의(둘 다 해시, 질문은 200자 상한·정규화 후)에서 파생되므로 중요하다. SSE AI 라우트는 이 락을 타지 않는다: `peek` 후 `put`이며, 같은 키의 동시 미스는 라우트 자체의 진행 중 레지스트리(`app.state.ai_inflight`)가 합친다.
- **L2 장애는 요청을 깨지 않는다**: 모든 DynamoDB 실패는 삼켜지고 단일 라인 JSON으로 기록되며 미스로 취급. L2 없이도 기동한다 (`main.py`의 `NullL2`).
- **심볼 유니버스 게이트**: 캐시 키는 `deps.resolve_symbol`을 통과한 심볼(US 200 + KR 200)로만 생성 — 키/락 맵의 유한성 보장.

보조 `market:caps:{symbol}` 키는 L1에만 있으며 200심볼로 제한된다. 누락 시총은 해당 종목의 직전 배치 값을 재사용하고 다른 종목의 갱신으로 만료 시각이 연장되지 않는다. 이름·업종은 현행 설정으로 상세 응답에 반영하되 캐시된 펀더멘털 원본은 바꾸지 않는다.

### 4. 코드 포인터
- `backend/app/cache/tiered.py` — `TieredCache.get_or_fetch`: L1→L2→fetch→stale 전체 흐름, `(value, asOf, source)` 반환
- `backend/app/cache/memory.py` — `SWEEP_INTERVAL_SEC`와 클래스 주석의 누수 근거
- `backend/app/cache/dynamo.py` — `DynamoCache._read`: TTL 재확인 vs stale 읽기
- `backend/app/api/deps.py` — 키 빌더와 `PREWARMED_KEYS` (`/api/health`가 age를 보고하는 대상)
- `backend/app/api/stocks.py` — `live_quote` / `overlay_live_price` / `detail_view`: 가격 오버레이 (L1만 조회 — 상세 요청이 시장 전체 조회를 유발하면 안 된다)
- `backend/app/core/config.py` — 모든 TTL·갱신 주기 상수
- `backend/tests/test_cache_tiered.py`, `backend/tests/test_cache_dynamo.py` — 동작 계약 테스트

### 5. 상호 참조
- 관련 모듈: [api.md](api.md) (캐시를 경유하는 호출자), [agent-llm.md](agent-llm.md) (AI 결과 캐싱), [infrastructure.md](infrastructure.md) (테이블 리소스)
- 관련 ADR: 아직 없음 — 설계 스펙 `docs/superpowers/specs/2026-08-01-stock-monitoring-design.md`
- 관련 런북: [quotes-cache-poisoning.md](../runbooks/quotes-cache-poisoning.md) — 신선한 빈 `quotes:*` 항목이 종목 테이블을 비우는 장애. L2 항목을 삭제하고, 태스크가 여전히 `[]`를 내면 태스크 교체로 L1을 비운다
