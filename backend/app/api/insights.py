"""
탐색 라우트 - 종목 지표(종목 찾기·비교), 글로벌 자산, 경제지표 일정.
Exploration routes - stock metrics (screener, comparison), global assets, the economic calendar.

스케줄러가 선제 갱신하지 않는다: 화면이 열려 있을 때만 조회하고 TTL이 곧 신선도다.
The scheduler does not pre-warm these: they are fetched only while a screen asks, so the TTL is the freshness.
"""
from __future__ import annotations

import asyncio
from datetime import datetime, timedelta, timezone
from typing import Literal

from fastapi import APIRouter, Depends

from app.api import deps
from app.core import config
from app.models import envelope
from app.services import economic_calendar, global_markets, market_data, stock_metrics
from app.state import AppState

router = APIRouter(prefix="/api/market", tags=["insights"])

KST = timezone(timedelta(hours=9))
# 지난 결과 일주일과 앞으로 3주 / A week of results and three weeks ahead
CALENDAR_PAST_DAYS = 7
CALENDAR_AHEAD_DAYS = 21


def with_strip_values(assets: list, overview: dict | None) -> list:
    """
    상단 스트립에도 있는 자산은 스트립의 값을 쓴다 / Assets also on the market strip take the strip's values.

    두 값은 조회 시각과 계산 기준이 달라 한 화면에서 서로 다른 숫자가 보일 수 있다. 캐시된 목록은 바꾸지 않는다.
    The two are fetched at different times and on different bases, so one screen could show two numbers for one asset.
    The cached list is left untouched.
    """
    if not isinstance(overview, dict):
        return assets
    strip = {row["symbol"]: row for row in [*overview.get("indices", []), *overview.get("indicators", [])]}
    return [
        {**asset, **{name: strip[asset["symbol"]][name] for name in ("value", "change", "change_pct")}}
        if asset["symbol"] in strip else asset
        for asset in assets
    ]


@router.get("/metrics")
async def get_metrics(market: Literal["us", "kr"], state: AppState = Depends(deps.get_state)) -> dict:
    """한 시장의 종목 지표 / One market's stock metrics."""
    async def fetcher():
        items = await asyncio.to_thread(stock_metrics.fetch_metrics, market)
        payload = [item.model_dump(mode="json") for item in items]
        requested = len(market_data.market_symbols(market))
        if len(payload) < requested:
            return deps.Partial(payload, {"market": market, "parsed": len(payload), "requested": requested})
        return payload

    data, as_of = await deps.cached(state, deps.key_metrics(market), config.METRICS_TTL, fetcher, deps.SOURCE_YAHOO)
    return envelope(data, deps.market_open_now(market), as_of)


@router.get("/global")
async def get_global(state: AppState = Depends(deps.get_state)) -> dict:
    """세계 지수·환율·금리·원자재·가상자산·ETF / World indices, currencies, yields, commodities, crypto and ETFs."""
    async def fetcher():
        assets = await asyncio.to_thread(global_markets.fetch_global)
        payload = [asset.model_dump(mode="json") for asset in assets]
        requested = len(global_markets.asset_symbols())
        if len(payload) < requested:
            return deps.Partial(payload, {"parsed": len(payload), "requested": requested})
        return payload

    data, as_of = await deps.cached(state, deps.KEY_GLOBAL, config.GLOBAL_TTL, fetcher, deps.SOURCE_YAHOO)
    overview = state.cache.l1.get(deps.KEY_OVERVIEW)
    return envelope(with_strip_values(data, overview[0] if overview else None), deps.market_open_now(), as_of)


@router.get("/calendar")
async def get_calendar(state: AppState = Depends(deps.get_state)) -> dict:
    """미국·한국 경제지표 일정 / US and Korean economic releases."""
    async def fetcher():
        today = datetime.now(KST).date()
        events = await asyncio.to_thread(
            economic_calendar.fetch_events,
            today - timedelta(days=CALENDAR_PAST_DAYS),
            today + timedelta(days=CALENDAR_AHEAD_DAYS),
        )
        return [event.model_dump(mode="json") for event in events]

    data, as_of = await deps.cached(state, deps.KEY_CALENDAR, config.CALENDAR_TTL, fetcher, deps.SOURCE_YAHOO)
    return envelope(data, deps.market_open_now(), as_of)
