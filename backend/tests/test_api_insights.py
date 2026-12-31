"""
종목 지표·글로벌·경제지표 일정 라우트 테스트 - envelope, 캐시, 부분 성공, 상단 스트립과 같은 값.
Metrics/global/calendar route tests - envelope, caching, partials, and agreement with the market strip.
"""
from __future__ import annotations

from datetime import datetime, timezone

import pytest

from app.api import deps, insights
from app.core import config
from app.models import EconomicEvent, GlobalAsset, StockMetrics
from app.services import economic_calendar, global_markets, market_data, stock_metrics
from app.state import STATUS_DEGRADED

ASSET_SYMBOLS = [symbol for items in config.GLOBAL_ASSETS.values() for symbol, _name, _unit in items]


def asset(symbol: str) -> GlobalAsset:
    return GlobalAsset(symbol=symbol, name=symbol, group="fx", unit="", value=1.0, change=0.1, change_pct=1.0)


@pytest.fixture
def insight_calls(services, monkeypatch):
    calls: list = []

    def metrics(market):
        calls.append(("metrics", market))
        return [StockMetrics(symbol=symbol) for symbol in market_data.market_symbols(market)]

    def assets():
        calls.append(("global",))
        return [asset(symbol) for symbol in ASSET_SYMBOLS]

    def events(start, end):
        calls.append(("calendar", start, end))
        return [EconomicEvent(name="Unemployment Rate", name_ko="실업률", country="US", at="2027-01-08T13:30:00+00:00", major=True)]

    monkeypatch.setattr(stock_metrics, "fetch_metrics", metrics)
    monkeypatch.setattr(global_markets, "fetch_global", assets)
    monkeypatch.setattr(economic_calendar, "fetch_events", events)
    return calls


@pytest.mark.parametrize("path", [
    "/api/market/metrics?market=us", "/api/market/metrics?market=kr", "/api/market/global", "/api/market/calendar",
])
def test_envelope_and_single_upstream_fetch(client, insight_calls, path):
    first, second = client.get(path), client.get(path)
    assert first.status_code == second.status_code == 200
    assert {"asOf", "marketOpen", "data"} <= set(first.json())
    assert first.json()["data"]
    assert len(insight_calls) == 1


def test_unknown_market_is_rejected_before_any_fetch(client, insight_calls):
    assert client.get("/api/market/metrics?market=jp").status_code == 422
    assert client.get("/api/market/metrics").status_code == 422
    assert insight_calls == []


def test_partial_metrics_are_served_but_degrade_the_source(client, state, insight_calls, monkeypatch):
    monkeypatch.setattr(stock_metrics, "fetch_metrics", lambda market: [StockMetrics(symbol="AAPL")])
    assert client.get("/api/market/metrics?market=us").status_code == 200
    assert state.source_status["yahoo"] == STATUS_DEGRADED


def test_global_repeats_the_market_strip_values(client, state, insight_calls):
    """스트립과 같은 종목은 같은 숫자여야 한다 / A symbol that is also on the strip must show the same number."""
    state.cache.l1.set(deps.KEY_OVERVIEW, {
        "indices": [{"symbol": "^GSPC", "value": 5000.0, "change": 10.0, "change_pct": 0.2}],
        "indicators": [{"symbol": "KRW=X", "value": 1329.99, "change": -0.5, "change_pct": -0.04}],
    }, 60, "2026-12-31T00:00:00+00:00")
    rows = {row["symbol"]: row for row in client.get("/api/market/global").json()["data"]}
    assert (rows["KRW=X"]["value"], rows["KRW=X"]["change_pct"]) == (1329.99, -0.04)
    assert rows["^GSPC"]["value"] == 5000.0
    assert rows["SPY"]["value"] == 1.0


def test_global_overlay_does_not_change_the_cached_value(client, state, insight_calls):
    client.get("/api/market/global")
    state.cache.l1.set(deps.KEY_OVERVIEW, {"indices": [], "indicators": [
        {"symbol": "KRW=X", "value": 9.0, "change": 1.0, "change_pct": 1.0}]}, 60, "2026-12-31T00:00:00+00:00")
    client.get("/api/market/global")
    cached = {row["symbol"]: row for row in state.cache.l1.get(deps.KEY_GLOBAL)[0]}
    assert cached["KRW=X"]["value"] == 1.0


def test_calendar_window_covers_the_past_week_and_the_next_three(client, insight_calls, monkeypatch):
    class Frozen:
        @classmethod
        def now(cls, tz):
            return datetime(2026, 12, 31, 20, 0, tzinfo=timezone.utc).astimezone(tz)

    monkeypatch.setattr(insights, "datetime", Frozen)
    client.get("/api/market/calendar")
    _kind, start, end = insight_calls[0]
    # KST로는 이미 1월 1일이다 / It is already 1 January in Seoul
    assert (start.isoformat(), end.isoformat()) == ("2026-12-25", "2027-01-22")


def test_total_failure_is_a_503_not_an_empty_list(client, insight_calls, monkeypatch):
    def broken(*_args):
        raise RuntimeError("provider down: secret detail")

    monkeypatch.setattr(global_markets, "fetch_global", broken)
    response = client.get("/api/market/global")
    assert response.status_code == 503
    assert "secret" not in response.text
