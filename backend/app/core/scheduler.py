"""
백그라운드 스케줄러 - 선제 갱신 키(quotes/overview/news)를 주기적으로 다시 캐시에 쓴다.
Background scheduler - periodically re-writes the pre-warmed keys (quotes/overview/news) into the cache.

이 루프가 곧 응답의 신선도다: 해당 키들의 L1 TTL은 L2 보존용으로 24시간이라, 사이클이 멈추면
최대 24시간 묵은 값이 계속 신선한 것처럼 반환된다. 그래서 (1) 실패는 절대 조용히 넘기지 않고
(기존 캐시 유지 + `source_status` degraded + JSON 경고 로그), (2) 한 사이클의 예외가 루프를
죽이지 않는다.
These loops *are* the response freshness: those keys carry a 24h L1 TTL (they exist that long for L2's
sake), so a stalled cycle keeps serving up to 24h-old values as if they were fresh. Hence (1) a failure
is never silent (existing cache kept, `source_status` degraded, single-line JSON warning) and (2) one
iteration's exception never kills the loop.

페이로드는 라우트(B10)와 **같은** 빌더를 통해 만든다 - 스케줄러가 다른 형태를 쓰면 프론트가 깨진다.
Payloads are built through the *same* builders the routes use (B10); a different shape here would break
the frontend. That is why this core module imports from `app.api.market`.
"""
from __future__ import annotations

import asyncio
import json
import logging
import math
from datetime import datetime, timezone
from typing import Any, Awaitable, Callable, Dict, List

from app.api import deps
from app.api import market as market_api
from app.core import config, market_hours
from app.services import market_data
from app.state import AppState, STATUS_DEGRADED, STATUS_OK

logger = logging.getLogger(__name__)

# 갱신 대상 시장 / Markets refreshed every cycle
MARKETS = ("us", "kr")

# 시총은 종목별 L1 보조 캐시(최대 400키)로 보존한다. 배치 값은 즉시 갱신하고 누락분만 보완한다.
# Per-symbol L1 cap cache (at most 400 keys). Remember batch values; supplement only missing caps.
KEY_MARKET_CAPS = "market:caps"
MARKET_CAP_TTL = 600


def _warn(event: str, **fields: Any) -> None:
    """실패를 단일 라인 JSON 경고로 기록 (조용한 실패 금지) / Log a failure as single-line JSON (no silent failures)."""
    payload = {"event": event}
    payload.update(fields)
    logger.warning(json.dumps(payload, default=str, ensure_ascii=False))


def _utc_now() -> datetime:
    """대기 간격 계산용 현재 시각 / Current time, used to pick the wait interval."""
    return datetime.now(timezone.utc)


# ---------------------------------------------------------------------------
# 시가총액 / Market caps
# ---------------------------------------------------------------------------

def _apply_market_caps(quotes: List[dict], caps: Dict[str, float]) -> None:
    """시세 dict에 시가총액을 채운다 (제자리 수정) / Fill market_cap into the quote dicts, in place."""
    for quote in quotes:
        cap = caps.get(quote.get("symbol"))
        if cap and not quote.get("market_cap"):
            quote["market_cap"] = cap


async def _market_caps(state: AppState, quotes: List[dict]) -> Dict[str, float]:
    """
    배치/보조 조회 값을 종목별 10분 L1 캐시로 보존한다. 조회 불가(None)도 같은 기간 캐시한다.
    Keep batch/supplementary caps in a per-symbol 10-minute L1 cache, including unavailable (None).

    전체 맵의 TTL을 갱신하지 않으므로 일부 종목의 배치 성공이 다른 종목의 오래된 시총을
    영구 유지하지 않는다. 종목별 L2 쓰기는 늘리지 않는다. 실패 시 이미 확보한 값은 유지한다.
    Independent expiry prevents a healthy symbol from keeping another's old cap alive forever.
    No per-symbol DynamoDB writes; failures preserve already available caps.
    """
    caps: Dict[str, float] = {}
    missing: List[str] = []

    def remember(symbol: str, cap: Any) -> None:
        value = cap if isinstance(cap, (int, float)) and math.isfinite(cap) and cap > 0 else None
        state.cache.l1.set(f"{KEY_MARKET_CAPS}:{symbol}", value, MARKET_CAP_TTL, _utc_now().isoformat())
        if value is not None:
            caps[symbol] = value

    for quote in quotes:
        symbol = quote["symbol"]
        if quote.get("market_cap"):
            remember(symbol, quote["market_cap"])
            continue
        cached = state.cache.l1.get(f"{KEY_MARKET_CAPS}:{symbol}")
        if cached is None:
            missing.append(symbol)
        elif cached[0] is not None:
            caps[symbol] = cached[0]

    if not missing:
        return caps
    try:
        fetched = await asyncio.to_thread(market_data.fetch_market_caps, missing)
    except Exception as exc:
        _warn("scheduler_market_caps_failed", error=str(exc))
        return caps
    for symbol in missing:
        remember(symbol, fetched.get(symbol))
    return caps


# ---------------------------------------------------------------------------
# 갱신 / Refresh
# ---------------------------------------------------------------------------

async def refresh_market(state: AppState) -> None:
    """
    `quotes:us` / `quotes:kr` / `overview`를 갱신하고 `source_status["yahoo"]`를 반영한다.
    Refresh `quotes:us`, `quotes:kr` and `overview`, then update `source_status["yahoo"]`.

    순서가 중요하다: 시세를 먼저 캐시에 쓴 뒤 overview를 만들어야 overview가 같은 사이클의
    시세를 본다 (`overview_payload`는 시세를 캐시에서 읽는다).
    Order matters: quotes are written first so `overview_payload` (which reads quotes from the cache)
    sees this cycle's numbers.

    시장별로 격리한다: `fetch_quotes`는 커버리지 미달/전체 공백에서 `QuotesUnavailableError`를
    던지므로(2026-08-04 장애 대응), 한 시장의 실패가 다른 시장 쓰기나 overview 갱신까지 건너뛰면
    한 시장의 장애가 화면 전체를 최대 24시간 묵은 값으로 얼려버린다.
    Isolated per market: `fetch_quotes` raises `QuotesUnavailableError` on low coverage or an
    all-empty market (post-2026-08-04), so letting one market's failure skip the other market's write
    or the overview refresh would freeze the whole screen at up to 24h-old values.

    예외는 전파하지 않는다. 실패한 부분은 캐시를 건드리지 않고(=직전 값 유지) degraded로 마킹한다.
    Nothing is raised: whatever failed leaves its cache entry alone (previous values keep serving) and
    the source is marked degraded.
    """
    quotes_by_market: Dict[str, List[dict]] = {}
    degraded = False

    # 1) 시장별 독립 조회 / Fetch each market independently
    for market in MARKETS:
        try:
            quotes = await market_api.quotes_payload(market)
        except Exception as exc:
            degraded = True
            _warn("scheduler_market_quotes_failed", market=market, error=str(exc))
            continue
        quotes_by_market[market] = quotes
        # 부분 성공(커버리지 100% 미달)도 degraded다 — 행은 쓰지만 정상으로 보고하지 않는다.
        # 라우트와 동일한 판정(`market_api.quote_coverage`)을 쓴다.
        # A partial (below full coverage) is degraded too: the rows are written but never reported
        # healthy, using the same judgement as the route (`market_api.quote_coverage`).
        parsed, requested = market_api.quote_coverage(market, quotes)
        if parsed < requested:
            degraded = True
            _warn("scheduler_market_quotes_partial", market=market, parsed=parsed, requested=requested)

    # 2) 배치 시총을 기억하고 누락분만 보완 / Remember batch caps and supplement only missing values
    quotes_for_caps = [quote for quotes in quotes_by_market.values() for quote in quotes]
    caps = await _market_caps(state, quotes_for_caps)

    # 3) 조회에 성공한 시장만 캐시에 쓴다 (실패한 시장의 키는 직전 값 유지)
    #    Write only the markets that succeeded; a failed market's key keeps its previous value
    for market, quotes in quotes_by_market.items():
        try:
            _apply_market_caps(quotes, caps)
            await state.cache.put(deps.key_quotes(market), quotes, config.L2_TTL)
        except Exception as exc:
            degraded = True
            _warn("scheduler_market_write_failed", market=market, error=str(exc))

    # 4) overview는 캐시에 있는 값으로라도 갱신한다 (한 시장이 비어도 나머지는 최신)
    #    Refresh the overview from whatever is cached, so one empty market still leaves the rest fresh
    try:
        overview = await market_api.overview_payload(state)
        # 부분 결과는 `deps.Partial`로 온다 (라우트의 소스 마킹을 고치는 래퍼). 스케줄러는 캐시에
        # 직접 쓰므로 감싼 값을 그대로 넘기면 L2 JSON 직렬화가 깨진다 — 풀어서 쓰고 degraded만 남긴다.
        # 지수·지표가 데드라인에 잘린 경우가 여기로 온다 (시세 결손은 위 1)에서 이미 잡힌다).
        # A partial arrives as `deps.Partial` (the wrapper that fixes the route's source marking). The
        # scheduler writes to the cache directly, so it must unwrap - a wrapped value breaks L2's JSON
        # serialization - and keep only the degraded mark. Deadline-truncated indices/indicators land
        # here; a quote shortfall was already caught in step 1.
        if isinstance(overview, deps.Partial):
            degraded = True
            # 라우트와 같은 병합 규칙을 쓴다 (detail의 임의 키가 예약 필드를 밀어내지 않게)
            # The same merge rule the routes use, so arbitrary detail keys cannot displace reserved fields
            _warn(
                "scheduler_overview_partial",
                **deps.partial_log_fields(deps.KEY_OVERVIEW, deps.SOURCE_YAHOO, overview.detail),
            )
            overview = overview.value
        await state.cache.put(deps.KEY_OVERVIEW, overview, config.L2_TTL)
    except Exception as exc:
        degraded = True
        _warn("scheduler_overview_refresh_failed", error=str(exc))

    state.mark_source(deps.SOURCE_YAHOO, STATUS_DEGRADED if degraded else STATUS_OK)


async def refresh_news(state: AppState) -> None:
    """
    `news:feed`를 갱신하고 `source_status["rss"]`를 반영한다 / Refresh `news:feed` and update `source_status["rss"]`.

    `refresh_market`과 동일한 실패 규약: 예외 미전파 + 기존 캐시 유지 + degraded 마킹.
    Same failure contract as `refresh_market`: nothing raised, existing cache kept, source degraded.
    일부 피드만 실패하면 `deps.Partial`로 온다 - 풀어서 쓰고 degraded만 남긴다 (overview와 같은 처리).
    When only some feeds failed a `deps.Partial` arrives: it is unwrapped, written and marked degraded, as for the overview.
    """
    status = STATUS_OK
    try:
        feed = await market_api.news_payload()
        if isinstance(feed, deps.Partial):
            status = STATUS_DEGRADED
            _warn("scheduler_news_partial", **deps.partial_log_fields(deps.KEY_NEWS_FEED, deps.SOURCE_RSS, feed.detail))
            feed = feed.value
        await state.cache.put(deps.KEY_NEWS_FEED, feed, config.L2_TTL)
    except Exception as exc:
        state.mark_source(deps.SOURCE_RSS, STATUS_DEGRADED)
        _warn("scheduler_news_refresh_failed", error=str(exc))
        return

    state.mark_source(deps.SOURCE_RSS, status)


# ---------------------------------------------------------------------------
# 루프 / Loops
# ---------------------------------------------------------------------------

def news_interval(now: datetime) -> int:
    """뉴스 루프 대기(초): 장중 120, 휴장 600 / News loop wait in seconds: 120 while open, 600 when closed."""
    if market_hours.any_market_open(now):
        return config.NEWS_REFRESH_INTERVAL
    return config.CLOSED_REFRESH_INTERVAL


async def _sleep_or_stop(stop: asyncio.Event, delay: float) -> None:
    """
    delay초 대기하되 stop이 세팅되면 즉시 깨어난다 / Wait `delay` seconds, waking at once if stop is set.

    `asyncio.sleep`을 쓰면 종료가 최대 한 주기(600초)까지 늦어진다.
    A plain `asyncio.sleep` would delay shutdown by up to a full cycle (600s).
    """
    try:
        await asyncio.wait_for(stop.wait(), timeout=delay)
    except asyncio.TimeoutError:
        pass


async def _loop(
    name: str,
    state: AppState,
    stop: asyncio.Event,
    refresh: Callable[[AppState], Awaitable[None]],
    interval: Callable[[datetime], float],
) -> None:
    """
    한 루프: 갱신 → 대기 → 반복 (stop까지) / One loop: refresh, wait, repeat until stop.

    `refresh`는 이미 자체적으로 예외를 삼키지만, 여기서 한 번 더 막는다 - 루프가 죽으면
    최대 24시간 묵은 캐시가 계속 신선한 것처럼 반환된다.
    `refresh` already swallows its own exceptions; this is the second guard, because a dead loop
    means up to 24h-stale cache being served as fresh.
    """
    while not stop.is_set():
        try:
            await refresh(state)
        except Exception as exc:
            _warn("scheduler_iteration_failed", loop=name, error=str(exc))
        await _sleep_or_stop(stop, interval(_utc_now()))


async def run_loops(state: AppState, stop: asyncio.Event) -> None:
    """
    market/news 두 루프를 함께 실행 / Run the market and news loops together.

    Args:
        state: 앱 컨텍스트 (캐시 + 소스 상태) / App context (cache and source status).
        stop: 종료 신호 - 실행 중인 이벤트 루프 안에서 생성해야 한다 (py3.9 loop 바인딩).
            Shutdown signal; it must be created inside the running event loop (py3.9 loop binding).
    """
    await asyncio.gather(
        _loop("market", state, stop, refresh_market, market_hours.refresh_interval),
        _loop("news", state, stop, refresh_news, news_interval),
    )
