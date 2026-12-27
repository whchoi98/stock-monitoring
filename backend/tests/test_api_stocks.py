"""
stocks 라우트 테스트 - 심볼 검증(404), period 검증(422), 시뮬레이션 플래그, 캐시 키.
stocks route tests - symbol validation (404), period validation (422), simulation flag, cache keys.
"""
from __future__ import annotations

import time
from typing import get_args

import pytest

from app.api.stocks import Period, detail_view
from app.core import config
from app.services.simulation import build_order_book
from tests.conftest import (
    DIP_DAY,
    FAKE_DETAIL_PRICE,
    FAKE_QUOTES,
    KR_SYMBOL,
    UNKNOWN_SYMBOL,
    US_SYMBOL,
)

ENVELOPE_KEYS = {"asOf", "marketOpen", "data"}

# quotes 캐시가 들고 있는 실시간 시세 (상세 캐시 가격과 다르다) / The live quote in the quotes cache (differs from the detail price)
LIVE_QUOTE = FAKE_QUOTES["us"][0]


def test_detail_returns_envelope_and_caches_under_symbol_key(client, state):
    """상세는 envelope + detail:{symbol} 키로 캐시 / Detail returns the envelope and caches under detail:{symbol}."""
    response = client.get(f"/api/stocks/{US_SYMBOL}")

    assert response.status_code == 200
    body = response.json()
    assert ENVELOPE_KEYS <= set(body)
    assert body["data"]["symbol"] == US_SYMBOL
    assert body["data"]["returns"]["1w"] == 1.0
    assert state.cache.l1.get(f"detail:{US_SYMBOL}") is not None


def test_detail_overlays_live_quote_price_on_cached_fundamentals(client):
    """
    상세의 가격 계열은 quotes 캐시(45초)에서, 나머지는 상세 캐시(12h)에서 온다.
    Price-like detail fields come from the 45s quotes cache; the rest stays on the 12h detail cache.
    """
    assert client.get("/api/market/quotes", params={"market": "us"}).status_code == 200

    data = client.get(f"/api/stocks/{US_SYMBOL}").json()["data"]

    # 실시간 시세로 덮어쓴 필드 / Fields overlaid from the live quote
    assert LIVE_QUOTE.price != FAKE_DETAIL_PRICE  # 픽스처가 실제로 다른 값인지 / the fixture really differs
    assert data["price"] == LIVE_QUOTE.price
    assert data["change"] == LIVE_QUOTE.change
    assert data["change_pct"] == LIVE_QUOTE.change_pct
    assert data["volume"] == LIVE_QUOTE.volume
    # 미러 필드도 함께 갱신된다 / The mirror fields follow
    assert data["day_change_pct"] == LIVE_QUOTE.change_pct
    # 느린 펀더멘털은 상세 캐시 그대로 / Slow fundamentals stay as cached
    assert (data["pe_ratio"], data["eps"], data["beta"]) == (28.5, 6.1, 1.2)
    assert (data["week52_high"], data["week52_low"]) == (200.0, 150.0)
    assert data["market_cap"] == 3.0e12


def test_detail_falls_back_to_cached_price_without_quotes_cache(client, services):
    """quotes 캐시가 없으면 상세 자체의 가격으로 폴백한다 (오류 아님) / Without a quotes cache the detail price is used (not an error)."""
    response = client.get(f"/api/stocks/{US_SYMBOL}")

    assert response.status_code == 200
    assert response.json()["data"]["price"] == FAKE_DETAIL_PRICE
    # 상세 라우트가 시장 전체 시세 조회를 유발하지 않는다 / The detail route triggers no market-wide quotes fetch
    assert services.calls["fetch_quotes"] == 0


async def test_catalog_corrections_apply_to_warm_detail_without_mutating_cache(state, services):
    symbol = "003490.KS"
    cached = services.fetch_detail(symbol).model_dump(mode="json")
    cached.update(name="Outdated company", name_ko="이전 회사명", sector="Wrong")
    as_of = "2026-09-12T22:00:00+00:00"
    state.cache.l1.set(f"detail:{symbol}", cached, config.FUNDAMENTALS_TTL, as_of)

    detail, returned_as_of = await detail_view(state, symbol)

    assert detail["name"] == config.STOCK_NAMES[symbol]
    assert detail["name_ko"] == config.STOCK_NAMES_KO[symbol]
    assert detail["sector"] == config.STOCK_SECTORS[symbol]
    assert detail["price"] == cached["price"]
    assert returned_as_of == as_of
    assert cached["name"] == "Outdated company"
    assert services.calls["fetch_detail"] == 1
    assert services.calls["fetch_quotes"] == 0


@pytest.mark.parametrize(
    ("price", "change", "change_pct"),
    [(110.0, 10.0, 10.0), (90.0, -10.0, -10.0), (100.0, 0.0, 0.0)],
)
def test_detail_quote_overlay_keeps_previous_close_consistent(
    client, state, price, change, change_pct,
):
    """가격·등락·전일종가는 한 스냅샷이다 / Price, change and previous close share one snapshot."""
    before = client.get(f"/api/stocks/{US_SYMBOL}").json()["data"]
    quote = LIVE_QUOTE.model_dump(mode="json")
    quote.update(price=price, change=change, change_pct=change_pct, volume=2000)
    quote_as_of = "2026-09-11T15:00:00+00:00"
    state.cache.l1.set("quotes:us", [quote], config.L2_TTL, quote_as_of)

    response = client.get(f"/api/stocks/{US_SYMBOL}")

    assert response.status_code == 200
    body = response.json()
    data = body["data"]
    assert data["prev_close"] == 100.0
    assert data["price"] == price
    assert data["change"] == data["day_change"] == change
    assert data["change_pct"] == data["day_change_pct"] == change_pct
    assert data["volume"] == 2000
    assert body["asOf"] == quote_as_of
    # 오버레이가 공유 캐시를 바꾸면 안 된다 / The overlay must not mutate the shared fundamentals cache.
    assert state.cache.l1.get(f"detail:{US_SYMBOL}")[0] == before


@pytest.mark.parametrize(
    ("instant", "us_open", "kr_open"),
    [
        ("2026-09-10T02:00:00+00:00", False, True),
        ("2026-09-10T14:00:00+00:00", True, False),
        ("2026-09-13T02:00:00+00:00", False, False),
    ],
)
def test_stock_routes_report_the_symbols_market_hours(
    client, market_clock, instant, us_open, kr_open,
):
    """다른 시장 개장이 종목의 장중 표시를 켜지 않는다 / Another market opening cannot open this stock's market."""
    market_clock(instant)

    for symbol, expected in ((US_SYMBOL, us_open), (KR_SYMBOL, kr_open)):
        for suffix in ("", "/chart", "/news", "/orderbook", "/investors"):
            response = client.get(f"/api/stocks/{symbol}{suffix}")
            assert response.status_code == 200
            assert response.json()["marketOpen"] is expected, (symbol, suffix)


def test_unknown_symbol_is_404_and_creates_no_cache_key(client, state):
    """유니버스 밖 심볼은 404이며 캐시 키/락을 만들지 않는다 / An off-universe symbol is 404 and creates no cache key or lock."""
    for path in (
        f"/api/stocks/{UNKNOWN_SYMBOL}",
        f"/api/stocks/{UNKNOWN_SYMBOL}/chart",
        f"/api/stocks/{UNKNOWN_SYMBOL}/news",
        f"/api/stocks/{UNKNOWN_SYMBOL}/orderbook",
        f"/api/stocks/{UNKNOWN_SYMBOL}/investors",
    ):
        assert client.get(path).status_code == 404, path

    # 캐시 키는 검증된 심볼 유니버스로 제한된다 (키별 락은 조회 중에만 존재하므로 L1이 관측 지점이다)
    # Cache keys stay bounded by the validated universe (a key lock lives only during a fetch, so L1 is the observable)
    assert not [key for key in state.cache.l1.store if UNKNOWN_SYMBOL in key]


def test_chart_period_choices_match_configured_ttls(client):
    """차트 period 후보는 CHART_TTL 키와 일치해야 한다 / The chart period choices must match the CHART_TTL keys."""
    assert set(get_args(Period)) == set(config.CHART_TTL)


def test_chart_returns_candles_and_rejects_bad_period(client, state):
    """유효 period는 200 + 캔들, 잘못된 period는 422 / A valid period returns candles; an invalid one is 422."""
    response = client.get(f"/api/stocks/{US_SYMBOL}/chart", params={"period": "3m"})

    assert response.status_code == 200
    data = response.json()["data"]
    assert data["period"] == "3m"
    assert len(data["candles"]) == len(data["ma5"]) == len(data["ma20"])
    assert state.cache.l1.get(f"chart:{US_SYMBOL}:3m") is not None

    assert client.get(f"/api/stocks/{US_SYMBOL}/chart", params={"period": "10y"}).status_code == 422


def test_stock_news_failure_is_not_cached_as_an_empty_list(client, services, state):
    """뉴스 조회 실패는 503 + degraded이고, 복구되면 바로 기사가 나온다 / A failure is a 503, and recovery shows items at once."""
    services.errors["fetch_company_news"] = RuntimeError("feed down")
    assert client.get(f"/api/stocks/{KR_SYMBOL}/news").status_code == 503
    assert state.source_status["rss"] == "degraded"

    del services.errors["fetch_company_news"]
    assert client.get(f"/api/stocks/{KR_SYMBOL}/news").json()["data"]
    assert state.source_status["rss"] == "ok"


def test_stock_news_uses_its_own_short_ttl(client, state):
    """종목 뉴스는 선제 갱신이 없으므로 24시간이 아니라 짧은 TTL을 쓴다 / No scheduler refreshes it, so its TTL is short."""
    client.get(f"/api/stocks/{KR_SYMBOL}/news")
    expires_at = state.cache.l1.store[f"news:{KR_SYMBOL}"][2]
    assert expires_at - time.monotonic() <= config.COMPANY_NEWS_TTL == 1800


def test_stock_news_returns_company_items(client):
    """종목 뉴스는 해당 심볼 기사 리스트 / Per-symbol news returns that symbol's items."""
    response = client.get(f"/api/stocks/{KR_SYMBOL}/news")

    assert response.status_code == 200
    data = response.json()["data"]
    assert data[0]["title"] == f"{KR_SYMBOL} update"


def test_orderbook_is_flagged_simulated_with_ten_levels_per_side(client):
    """호가는 simulated=true + 매도/매수 각 10단계 / The order book is flagged simulated with 10 levels per side."""
    response = client.get(f"/api/stocks/{US_SYMBOL}/orderbook")

    assert response.status_code == 200
    data = response.json()["data"]
    assert data["simulated"] is True
    entries = data["entries"]
    assert sum(1 for entry in entries if entry["side"] == "ask") == 10
    assert sum(1 for entry in entries if entry["side"] == "bid") == 10


def test_orderbook_seeds_from_the_live_price(client):
    """
    호가는 실시간 가격에서 파생된다 (12시간 캐시된 상세 가격이 아니다).
    The order book derives from the live price, not the 12h-cached detail price.
    """
    assert client.get("/api/market/quotes", params={"market": "us"}).status_code == 200

    data = client.get(f"/api/stocks/{US_SYMBOL}/orderbook").json()["data"]

    live_price = LIVE_QUOTE.price
    expected = [
        entry.model_dump(mode="json")
        for entry in build_order_book(live_price, "us", int(live_price * 100))
    ]
    stale = [
        entry.model_dump(mode="json")
        for entry in build_order_book(FAKE_DETAIL_PRICE, "us", int(FAKE_DETAIL_PRICE * 100))
    ]
    assert data["price"] == live_price
    assert data["entries"] == expected
    assert data["entries"] != stale


def test_investors_is_flagged_simulated_with_ten_days(client):
    """수급은 simulated=true + 최근 10일 / Investor flows are flagged simulated and cover the last 10 days."""
    response = client.get(f"/api/stocks/{KR_SYMBOL}/investors")

    assert response.status_code == 200
    data = response.json()["data"]
    assert data["simulated"] is True
    assert len(data["rows"]) == 10
    assert {"date", "individual", "foreign", "institution"} == set(data["rows"][0])

    # 첫 행도 전일 종가와 비교된다 (11일치를 넣고 첫 행을 버린 결과): 하락일이면 기관 순매도·개인 순매수
    # The first row is compared against a real previous close (11 rows in, first dropped): on a down day
    # institutions are net sellers and individuals net buyers.
    first = data["rows"][0]
    assert first["date"] == f"2026-07-{DIP_DAY:02d}"
    assert first["institution"] < 0
    assert first["individual"] > 0


def test_symbol_is_normalized_to_the_universe_form(client, state, services):
    """소문자 심볼은 정규화되어 같은 캐시 키를 쓴다 / A lowercase symbol is normalized onto the same cache key."""
    assert client.get(f"/api/stocks/{US_SYMBOL.lower()}").status_code == 200
    assert client.get(f"/api/stocks/{US_SYMBOL}").status_code == 200

    assert services.calls["fetch_detail"] == 1
    assert list(state.cache.l1.store) == [f"detail:{US_SYMBOL}"]


@pytest.mark.parametrize("symbol", ["SO", "009540.KS"])
def test_new_companies_work_across_stock_routes(client, state, symbol):
    for suffix in ("", "/chart", "/news", "/orderbook", "/investors"):
        response = client.get(f"/api/stocks/{symbol}{suffix}")
        assert response.status_code == 200, (symbol, suffix)
    assert state.cache.l1.get(f"detail:{symbol}") is not None


@pytest.mark.parametrize("code", ["259960", "326030", "323410", "361610", "352820"])
def test_legacy_exchange_alias_reuses_canonical_stock_cache(client, state, services, code):
    old, canonical = f"{code}.KQ", f"{code}.KS"
    response = client.get(f"/api/stocks/{old.lower()}")
    assert response.status_code == 200
    assert response.json()["data"]["symbol"] == canonical
    assert client.get(f"/api/stocks/{canonical}").status_code == 200
    assert services.calls["fetch_detail"] == 1
    assert state.cache.l1.get(f"detail:{canonical}") is not None
    assert state.cache.l1.get(f"detail:{old}") is None


def test_unknown_exchange_alias_is_not_guessed(client):
    assert client.get("/api/stocks/005930.KQ").status_code == 404


def test_detail_carries_the_korean_name(client):
    """상세 응답에 한글 종목명이 실린다 — 검색·헤더가 이 필드를 읽는다 / The detail carries the Korean name the search and header read."""
    body = client.get("/api/stocks/AAPL").json()
    assert body["data"]["name_ko"] == "애플"
