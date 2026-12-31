"""
종목 지표 서비스 - Yahoo quote 배치 1건에 이미 들어 있는 52주 범위, 평균 거래량, 배당, 실적 예정일을 읽는다.
Stock metrics service - reads the 52-week range, average volume, dividend and earnings date that one Yahoo quote batch
already carries.

시세(`quotes:{market}`)와 요청은 같지만 캐시 키를 나눈다: 이 값들은 느리게 변하고, 여기서 생긴 실패가 시세 표까지
번지면 안 된다. Yahoo의 52주 등락률은 일별 이력과 최대 10%포인트 달라(2026-12-31 확인) 쓰지 않는다.
The request matches the quotes', but the cache key is separate: these values move slowly, and a failure here must
never spread to the quote table. Yahoo's 52-week change is left out: it differed from daily history by up to 10
percentage points (checked 2026-12-31).

동기 함수다 - 호출부에서 `asyncio.to_thread`로 감쌀 것 / Synchronous: wrap in `asyncio.to_thread`.
"""
from __future__ import annotations

from datetime import datetime, timezone
import json
import logging
import math
from typing import Any, Literal, Optional

from app.models import StockMetrics
from app.services import market_data

logger = logging.getLogger(__name__)

REQUEST_TIMEOUT = 10.0
# 이보다 적게 오면 실패로 본다 (시세와 같은 하한) / Below this the fetch counts as failed (the quotes' floor)
MIN_COVERAGE = 0.6


class MetricsUnavailableError(RuntimeError):
    """지표가 쓸 수 없을 만큼 적다 / Too few metrics to be usable."""


def _warn(event: str, **fields: Any) -> None:
    logger.warning(json.dumps({"event": event, **fields}, default=str, ensure_ascii=False))


def _number(value: Any) -> Optional[float]:
    """유한한 숫자만, 나머지는 None / A finite number, or None."""
    if value is None or isinstance(value, bool):
        return None
    try:
        number = float(value)
    except (TypeError, ValueError):
        return None
    return number if math.isfinite(number) else None


def positive(value: Any) -> Optional[float]:
    """0보다 큰 숫자만 - Yahoo는 모르는 가격을 0으로 준다 / Positive only: Yahoo sends 0 for a price it does not know."""
    number = _number(value)
    return number if number is not None and number > 0 else None


def _rating(value: Any) -> Optional[float]:
    """`"2.2 - Buy"`에서 숫자만 / The number in `"2.2 - Buy"`."""
    number = _number(str(value).split(" ", 1)[0]) if isinstance(value, str) else None
    return number if number is not None and 1 <= number <= 5 else None


def _timestamp(value: Any) -> Optional[str]:
    seconds = positive(value)
    if seconds is None:
        return None
    try:
        return datetime.fromtimestamp(seconds, timezone.utc).isoformat()
    except (OverflowError, OSError, ValueError):
        return None


def _parse(symbol: str, row: dict) -> StockMetrics:
    volume = positive(row.get("averageDailyVolume3Month"))
    earnings_at = _timestamp(row.get("earningsTimestampStart"))
    return StockMetrics(
        symbol=symbol,
        week52_high=positive(row.get("fiftyTwoWeekHigh")),
        week52_low=positive(row.get("fiftyTwoWeekLow")),
        ma50=positive(row.get("fiftyDayAverage")),
        ma200=positive(row.get("twoHundredDayAverage")),
        avg_volume=None if volume is None else int(volume),
        pe_ratio=_number(row.get("trailingPE")),
        forward_pe=_number(row.get("forwardPE")),
        pbr=_number(row.get("priceToBook")),
        # Yahoo는 마지막 배당에 연간 횟수를 곱한다. 특별배당 뒤에는 부풀려진다 (2026-12-31 삼성전자 10.45%, 실제 1년 3.36%)
        # Yahoo multiplies the last dividend by its yearly count, so a special one inflates it (Samsung: 10.45% against 3.36% paid)
        dividend_yield=_number(row.get("dividendYield")),
        analyst_rating=_rating(row.get("averageAnalystRating")),
        earnings_at=earnings_at,
        earnings_estimated=earnings_at is not None and row.get("isEarningsDateEstimate") is True,
    )


def fetch_metrics(market: Literal["us", "kr"]) -> list[StockMetrics]:
    """
    한 시장의 종목 지표 (config 순서) / One market's stock metrics, in config order.

    Raises:
        MetricsUnavailableError: 커버리지가 `MIN_COVERAGE` 미만 - 캐시가 직전 값을 계속 서빙한다.
        MetricsUnavailableError: coverage below `MIN_COVERAGE`, so the cache keeps serving the previous value.
    """
    symbols = market_data.market_symbols(market)
    wanted = set(symbols)
    parsed: dict[str, StockMetrics] = {}
    for row in market_data.fetch_quote_rows(symbols, REQUEST_TIMEOUT):
        symbol = row.get("symbol") if isinstance(row, dict) else None
        if isinstance(symbol, str) and symbol in wanted:
            parsed[symbol] = _parse(symbol, row)
    if len(parsed) < len(symbols) * MIN_COVERAGE:
        _warn("metrics_coverage_low", market=market, parsed=len(parsed), requested=len(symbols))
        raise MetricsUnavailableError(f"metrics coverage too low for {market}")
    return [parsed[symbol] for symbol in symbols if symbol in parsed]
