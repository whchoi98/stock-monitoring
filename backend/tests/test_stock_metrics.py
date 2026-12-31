"""
종목 지표 서비스 테스트 - 배치 한 번으로 52주·평균 거래량·배당·실적 예정일을 읽고 결측은 None으로 남긴다.
Stock metrics tests - one batch supplies 52-week, average volume, dividend and earnings data; gaps stay None.
"""
from __future__ import annotations

import json
import logging

import pytest

from app.core import config
from app.services import market_data, stock_metrics


def metric_row(symbol: str, **changes) -> dict:
    return {
        "symbol": symbol,
        "fiftyTwoWeekHigh": 200.0,
        "fiftyTwoWeekLow": 100.0,
        "fiftyDayAverage": 150.0,
        "twoHundredDayAverage": 140.0,
        "averageDailyVolume3Month": 1_000,
        "trailingPE": 30.0,
        "forwardPE": 25.0,
        "priceToBook": 5.0,
        "dividendYield": 0.32,
        "averageAnalystRating": "2.2 - Buy",
        "earningsTimestampStart": 1_801_170_000,
        "isEarningsDateEstimate": True,
        **changes,
    }


@pytest.fixture
def rows(monkeypatch):
    calls: list = []
    box = {"rows": []}

    def fake(symbols, timeout):
        calls.append(list(symbols))
        if isinstance(box["rows"], Exception):
            raise box["rows"]
        return box["rows"]

    monkeypatch.setattr(market_data, "fetch_quote_rows", fake)
    return calls, box


@pytest.mark.parametrize("market", ["us", "kr"])
def test_one_request_covers_the_market_in_config_order(rows, market):
    calls, box = rows
    symbols = market_data.market_symbols(market)
    box["rows"] = [metric_row(symbol) for symbol in reversed(symbols)]

    result = stock_metrics.fetch_metrics(market)

    assert calls == [symbols]
    assert [item.symbol for item in result] == symbols
    first = result[0]
    assert (first.week52_high, first.week52_low) == (200.0, 100.0)
    assert (first.ma50, first.ma200, first.avg_volume) == (150.0, 140.0, 1_000)
    assert (first.pe_ratio, first.forward_pe, first.pbr, first.dividend_yield) == (30.0, 25.0, 5.0, 0.32)
    assert first.analyst_rating == 2.2
    assert first.earnings_at == "2027-01-28T21:00:00+00:00"
    assert first.earnings_estimated is True


def test_missing_and_impossible_values_become_none(rows):
    """한국 종목은 PER·PBR이 없고, 0 이하의 가격 기준값은 결측이다 / KR rows carry no ratios; non-positive levels are gaps."""
    _calls, box = rows
    broken = metric_row(
        config.KR_STOCKS[0],
        fiftyTwoWeekLow=0.0, fiftyTwoWeekHigh=float("nan"), fiftyDayAverage=-1, twoHundredDayAverage=None,
        averageDailyVolume3Month=0, trailingPE=None, forwardPE=float("inf"), priceToBook="n/a",
        dividendYield=None, averageAnalystRating="unrated", earningsTimestampStart=None,
        isEarningsDateEstimate=None,
    )
    box["rows"] = [broken] + [metric_row(symbol) for symbol in config.KR_STOCKS[1:]]

    first = stock_metrics.fetch_metrics("kr")[0]

    values = first.model_dump()
    assert values.pop("symbol") == config.KR_STOCKS[0]
    assert values.pop("earnings_estimated") is False
    assert set(values.values()) == {None}
    json.dumps(first.model_dump(mode="json"), allow_nan=False)


def test_zero_dividend_and_negative_pe_are_kept(rows):
    """무배당 0과 적자의 음수 PER은 결측이 아니다 / A zero yield and a negative PE are facts, not gaps."""
    _calls, box = rows
    box["rows"] = [metric_row(symbol, dividendYield=0, trailingPE=-12.0) for symbol in config.US_STOCKS]
    first = stock_metrics.fetch_metrics("us")[0]
    assert first.dividend_yield == 0
    assert first.pe_ratio == -12.0


def test_low_coverage_raises_so_the_cache_keeps_the_last_good_value(rows, caplog):
    _calls, box = rows
    box["rows"] = [metric_row(config.US_STOCKS[0]), None, {"symbol": "NOT-IN-UNIVERSE"}]
    with caplog.at_level(logging.WARNING, logger="app.services.stock_metrics"):
        with pytest.raises(stock_metrics.MetricsUnavailableError):
            stock_metrics.fetch_metrics("us")
    assert "metrics_coverage_low" in caplog.text


def test_provider_failure_is_not_hidden(rows):
    _calls, box = rows
    box["rows"] = RuntimeError("provider down")
    with pytest.raises(RuntimeError):
        stock_metrics.fetch_metrics("us")
