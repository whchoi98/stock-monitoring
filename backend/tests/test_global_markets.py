"""
글로벌 자산 서비스 테스트 - 등락 계산 규칙은 2026-12-31에 일별 이력과 대조해 정했다.
Global assets tests. The change rules were settled on 2026-12-31 against daily history: Yahoo's `previousClose` was two
sessions old for some Asian indices, and commodity futures carry no `regularMarketChange` at all.
"""
from __future__ import annotations

import json
import logging

import pytest

from app.core import config
from app.services import global_markets, market_data

ALL = [symbol for items in config.GLOBAL_ASSETS.values() for symbol, _name, _unit in items]
COMMODITIES = [symbol for symbol, _name, _unit in config.GLOBAL_ASSETS["commodity"]]


def asset_row(symbol: str, **changes) -> dict:
    return {
        "symbol": symbol,
        "regularMarketPrice": 110.0,
        "regularMarketChange": 10.0,
        "regularMarketPreviousClose": 105.0,
        "fiftyTwoWeekHigh": 200.0,
        "fiftyTwoWeekLow": 50.0,
        **changes,
    }


@pytest.fixture
def upstream(monkeypatch):
    box = {"rows": [asset_row(symbol) for symbol in ALL], "closes": {symbol: [90.0, 99.0] for symbol in COMMODITIES}}
    calls: dict = {"batch": [], "history": []}

    def rows(symbols, timeout):
        calls["batch"].append(list(symbols))
        # 두 번째 요청부터는 `retry`로 답한다 / From the second request on, `retry` answers
        source = box["rows"] if len(calls["batch"]) == 1 else box.get("retry", box["rows"])
        if isinstance(source, Exception):
            raise source
        return [row for row in source if row is None or row["symbol"] in symbols]

    def closes(symbols):
        calls["history"].append(list(symbols))
        return box["closes"]

    monkeypatch.setattr(market_data, "fetch_quote_rows", rows)
    monkeypatch.setattr(market_data, "fetch_recent_closes", closes)
    return calls, box


def by_symbol(items):
    return {item.symbol: item for item in items}


def test_one_batch_covers_every_group_in_config_order(upstream):
    calls, _box = upstream
    items = global_markets.fetch_global()
    assert calls["batch"] == [ALL]
    assert calls["history"] == [COMMODITIES]
    assert [item.symbol for item in items] == ALL
    assert {item.group for item in items} == set(config.GLOBAL_ASSETS)
    json.dumps([item.model_dump(mode="json") for item in items], allow_nan=False)


def test_index_change_comes_from_yahoo_not_from_a_stale_previous_close(upstream):
    """대만 지수: 전일 종가로 계산하면 +0.16%, 실제는 -0.62% / TWII read +0.16% from previousClose; the truth was -0.62%."""
    _calls, box = upstream
    box["rows"] = [
        asset_row("^TWII", regularMarketPrice=38835.27, regularMarketChange=-240.64, regularMarketPreviousClose=38774.4)
        if row["symbol"] == "^TWII" else row for row in box["rows"]
    ]
    taiwan = by_symbol(global_markets.fetch_global())["^TWII"]
    assert taiwan.change == pytest.approx(-240.64)
    assert taiwan.change_pct == pytest.approx(-0.62, abs=0.01)


def test_commodities_use_history_because_the_batch_has_no_change(upstream):
    _calls, box = upstream
    box["rows"] = [asset_row(r["symbol"], regularMarketChange=None) if r["symbol"] in COMMODITIES else r for r in box["rows"]]
    oil = by_symbol(global_markets.fetch_global())["CL=F"]
    assert (oil.value, oil.change) == (99.0, 9.0)
    assert oil.change_pct == pytest.approx(10.0)


def test_crypto_measures_from_the_utc_day_close(upstream):
    """상단 스트립과 같은 기준(전일 UTC 종가) / The same basis as the market strip: the previous UTC close."""
    coin = by_symbol(global_markets.fetch_global())["SOL-USD"]
    assert coin.change == pytest.approx(5.0)


def test_yen_is_quoted_per_hundred_and_zero_lows_are_gaps(upstream):
    _calls, box = upstream
    box["rows"] = [
        asset_row(r["symbol"], fiftyTwoWeekLow=0.0) if r["symbol"] == "^TNX"
        else asset_row(r["symbol"], regularMarketPrice=8.159, regularMarketChange=-0.038, fiftyTwoWeekHigh=9.77, fiftyTwoWeekLow=8.139)
        if r["symbol"] == "JPYKRW=X" else r
        for r in box["rows"]
    ]
    items = by_symbol(global_markets.fetch_global())
    assert items["JPYKRW=X"].value == pytest.approx(815.9)
    assert items["JPYKRW=X"].change == pytest.approx(-3.8)
    assert items["JPYKRW=X"].week52_low == pytest.approx(813.9)
    assert items["JPYKRW=X"].change_pct == pytest.approx(-0.4636, abs=0.001)
    assert items["^TNX"].week52_low is None


def test_a_momentarily_empty_row_is_asked_once_more(upstream):
    """
    2026-12-31: 원/달러 행이 한 번 비어서 왔고 바로 다시 물으면 정상이었다.
    2026-12-31: the won-dollar row came back empty once and was normal when asked again.
    """
    calls, box = upstream
    box["retry"] = box["rows"]
    box["rows"] = [row for row in box["rows"] if row["symbol"] != "KRW=X"]
    items = global_markets.fetch_global()
    assert calls["batch"] == [ALL, ["KRW=X"]]
    assert [item.symbol for item in items] == ALL


def test_a_failed_retry_keeps_the_first_answer(upstream, caplog):
    _calls, box = upstream
    box["retry"] = RuntimeError("provider busy")
    box["rows"] = [row for row in box["rows"] if row["symbol"] != "KRW=X"]
    with caplog.at_level(logging.WARNING, logger="app.services.global_markets"):
        items = global_markets.fetch_global()
    assert len(items) == len(ALL) - 1
    assert "global_retry_failed" in caplog.text


def test_rows_without_a_change_are_dropped_with_a_warning(upstream, caplog):
    _calls, box = upstream
    box["rows"] = [asset_row(r["symbol"], regularMarketChange=None) if r["symbol"] == "^HSI" else r for r in box["rows"]]
    with caplog.at_level(logging.WARNING, logger="app.services.global_markets"):
        items = by_symbol(global_markets.fetch_global())
    assert "^HSI" not in items
    assert "global_asset_invalid" in caplog.text


def test_low_coverage_raises(upstream):
    _calls, box = upstream
    box["rows"] = [asset_row("^GSPC")]
    box["closes"] = {}
    with pytest.raises(global_markets.GlobalMarketsUnavailableError):
        global_markets.fetch_global()
