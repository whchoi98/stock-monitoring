"""
글로벌 자산 서비스 - 세계 지수, 환율, 미국 국채 금리, 원자재, 가상자산, ETF.
Global assets service - world indices, currencies, US Treasury yields, commodities, crypto and ETFs.

등락 계산 규칙은 자산마다 다르다. 2026-12-31에 27개 자산을 일별 이력과 대조한 결과다:
- 지수·환율·금리·ETF: Yahoo의 `regularMarketChange`. `regularMarketPreviousClose`는 항셍·상하이·대만에서 이틀 전 값이었고,
  그대로 계산하면 대만 지수는 방향까지 반대가 된다.
- 원자재 선물: 배치에 등락이 없고 전일 종가도 며칠 전 값일 수 있어 일별 이력으로 계산한다 (상단 스트립과 같은 방법).
- 가상자산: 24시간 거래라 전일 UTC 종가를 기준으로 한다 (상단 스트립과 같은 기준).
The change rule differs by asset, settled on 2026-12-31 by checking 27 assets against daily history: Yahoo's
`regularMarketChange` for indices, currencies, yields and ETFs, because `regularMarketPreviousClose` was two sessions old
for Hang Seng, Shanghai and Taiwan and even flipped Taiwan's sign; daily history for commodity futures, whose batch rows
carry no change; and the previous UTC close for crypto, which trades around the clock.

동기 함수다 - 호출부에서 `asyncio.to_thread`로 감쌀 것 / Synchronous: wrap in `asyncio.to_thread`.
"""
from __future__ import annotations

import json
import logging
import math
from typing import Any, Optional

from app.core import config
from app.models import GlobalAsset
from app.services import market_data
from app.services.stock_metrics import positive

logger = logging.getLogger(__name__)

REQUEST_TIMEOUT = 10.0
MIN_COVERAGE = 0.6


class GlobalMarketsUnavailableError(RuntimeError):
    """글로벌 자산이 쓸 수 없을 만큼 적다 / Too few global assets to be usable."""


def _warn(event: str, **fields: Any) -> None:
    logger.warning(json.dumps({"event": event, **fields}, default=str, ensure_ascii=False))


def asset_symbols() -> list[str]:
    """요청하는 심볼 전체 - 커버리지 판정도 이 목록을 쓴다 / Every requested symbol; coverage is judged against it."""
    return [symbol for items in config.GLOBAL_ASSETS.values() for symbol, _name, _unit in items]


def _value_and_change(group: str, row: dict, closes: Optional[list]) -> Optional[tuple[float, float]]:
    """(현재 값, 등락) - 믿을 수 있는 기준이 없으면 None / (value, change), or None without a trustworthy base."""
    if group == "commodity":
        return (closes[-1], closes[-1] - closes[-2]) if closes is not None and len(closes) > 1 else None
    price = positive(row.get("regularMarketPrice"))
    if price is None:
        return None
    if group == "crypto":
        previous = positive(row.get("regularMarketPreviousClose"))
        return None if previous is None else (price, price - previous)
    change = row.get("regularMarketChange")
    if not isinstance(change, (int, float)) or not math.isfinite(change):
        return None
    return price, float(change)


def _rows(symbols: list[str]) -> dict[str, dict]:
    return {
        row["symbol"]: row
        for row in market_data.fetch_quote_rows(symbols, REQUEST_TIMEOUT)
        if isinstance(row, dict) and isinstance(row.get("symbol"), str)
    }


def fetch_global() -> list[GlobalAsset]:
    """
    전체 자산 (config 순서) / Every asset, in config order.

    값이 없는 자산은 경고 후 빠진다 / Assets without a usable value are dropped with a warning.

    Raises:
        GlobalMarketsUnavailableError: 커버리지가 `MIN_COVERAGE` 미만 / coverage below `MIN_COVERAGE`.
    """
    symbols = asset_symbols()
    rows = _rows(symbols)
    # 한 행이 잠깐 비어서 오는 일이 있다(2026-12-31 원/달러). 빠진 것만 한 번 더 묻는다.
    # A row occasionally comes back empty (the won-dollar rate on 2026-12-31), so only the gaps are asked once more.
    gaps = [
        symbol
        for group, items in config.GLOBAL_ASSETS.items() if group != "commodity"
        for symbol, _name, _unit in items if _value_and_change(group, rows.get(symbol, {}), None) is None
    ]
    if gaps:
        try:
            rows.update(_rows(gaps))
        except Exception as exc:
            _warn("global_retry_failed", symbols=gaps, error=str(exc))
    closes = market_data.fetch_recent_closes([symbol for symbol, _name, _unit in config.GLOBAL_ASSETS["commodity"]])

    assets: list[GlobalAsset] = []
    for group, items in config.GLOBAL_ASSETS.items():
        for symbol, name, unit in items:
            row = rows.get(symbol, {})
            pair = _value_and_change(group, row, closes.get(symbol))
            if pair is None or pair[0] - pair[1] <= 0:
                _warn("global_asset_invalid", symbol=symbol, group=group)
                continue
            value, change = pair
            scale = config.GLOBAL_SCALE.get(symbol, 1)
            high, low = positive(row.get("fiftyTwoWeekHigh")), positive(row.get("fiftyTwoWeekLow"))
            assets.append(GlobalAsset(
                symbol=symbol,
                name=name,
                group=group,
                unit=unit,
                value=value * scale,
                change=change * scale,
                change_pct=change / (value - change) * 100,
                week52_high=None if high is None else high * scale,
                week52_low=None if low is None else low * scale,
            ))
    if len(assets) < len(symbols) * MIN_COVERAGE:
        _warn("global_coverage_low", parsed=len(assets), requested=len(symbols))
        raise GlobalMarketsUnavailableError("global asset coverage too low")
    return assets
