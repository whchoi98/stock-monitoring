"""
시장 데이터 서비스 테스트 - yfinance는 monkeypatch로 대체하여 실제 네트워크 호출 없음
Market data service tests - yfinance is monkeypatched, so no real network calls happen.
"""
import json
import logging
import math

import pandas as pd
import pytest

from app.core import config
from app.services import market_data

LOGGER_NAME = "app.services.market_data"


# ---------------------------------------------------------------------------
# 픽스처 / Fixtures
# ---------------------------------------------------------------------------

@pytest.fixture(autouse=True)
def history_fallback(monkeypatch):
    """This module exercises serial history fallback; the batch contract has its own suite."""
    monkeypatch.setattr(market_data, "_batch_quotes", lambda *args, **kwargs: {})


@pytest.fixture(autouse=True)
def sleeps(monkeypatch) -> list:
    """
    재시도 백오프를 가로챈다 (어떤 테스트도 실제 초를 태우지 않는다).
    Intercept the retry backoff so no test burns real seconds.

    autouse: `fetch_quotes`는 심볼이 빠지면 항상 백오프 후 재시도하므로, 패치를 잊은 테스트가
    스위트에 수 초를 더한다. 지연을 검증하는 테스트는 이 픽스처를 인자로 받아 기록을 읽는다.
    autouse because `fetch_quotes` always backs off before its retry whenever a symbol is missing, so
    an unpatched test silently adds seconds to the suite. Tests that assert on the delay take this
    fixture as an argument and read the recorded values.
    """
    recorded: list = []
    monkeypatch.setattr(market_data.time, "sleep", lambda seconds: recorded.append(seconds))
    return recorded


# ---------------------------------------------------------------------------
# Fake yfinance frames / 가짜 yfinance 프레임
# ---------------------------------------------------------------------------

def fake_download(symbols, **kw):
    """멀티 티커 MultiIndex 프레임 (yfinance group_by="ticker" 형태) / Multi-ticker MultiIndex frame."""
    idx = pd.to_datetime(["2026-07-30", "2026-07-31"])
    if isinstance(symbols, str):
        symbols = [symbols]
    cols = pd.MultiIndex.from_product([symbols, ["Close", "Volume"]])
    df = pd.DataFrame(index=idx, columns=cols, dtype=float)
    for s in symbols:
        df[(s, "Close")] = [100.0, 110.0]
        df[(s, "Volume")] = [1000, 2000]
    return df


def _multi_frame(symbols, closes=None, volumes=None):
    """심볼별 종가/거래량을 지정할 수 있는 MultiIndex 프레임 빌더 / MultiIndex frame builder with overrides."""
    idx = pd.to_datetime(["2026-07-30", "2026-07-31"])
    closes = closes or {}
    volumes = volumes or {}
    cols = pd.MultiIndex.from_product([symbols, ["Close", "Volume"]])
    df = pd.DataFrame(index=idx, columns=cols, dtype=float)
    for s in symbols:
        df[(s, "Close")] = closes.get(s, [100.0, 110.0])
        df[(s, "Volume")] = volumes.get(s, [1000.0, 2000.0])
    return df


def _flat_frame(closes=(100.0, 110.0), volumes=(1000.0, 2000.0)):
    """단일 티커 평면 프레임 (컬럼 레벨 1개) / Single-ticker flat frame (single column level)."""
    idx = pd.to_datetime(["2026-07-30", "2026-07-31"])
    return pd.DataFrame({"Close": list(closes), "Volume": list(volumes)}, index=idx)


def _partial_download(alive):
    """`alive` 심볼만 가격을 주고 나머지는 전부 NaN인 가짜 download / Fake download pricing only `alive`."""
    def download(symbols, **kw):
        symbols = [symbols] if isinstance(symbols, str) else list(symbols)
        closes = {s: [float("nan"), float("nan")] for s in symbols if s not in alive}
        return _multi_frame(symbols, closes=closes)

    return download


def _empty_frame(symbols):
    """전 심볼이 NaN인 프레임 (2026-08-04 장애의 실제 모양) / All-NaN frame, the incident's actual shape."""
    symbols = [symbols] if isinstance(symbols, str) else list(symbols)
    idx = pd.to_datetime(["2026-07-30", "2026-07-31"])
    cols = pd.MultiIndex.from_product([symbols, ["Close", "Volume"]])
    return pd.DataFrame(index=idx, columns=cols, dtype=float)


def _warning_payloads(caplog):
    """경고 로그가 모두 단일 라인 JSON임을 확인하고 파싱 / Assert single-line JSON warnings and parse them."""
    payloads = []
    for record in caplog.records:
        message = record.getMessage()
        assert "\n" not in message  # 단일 라인 JSON / single-line JSON
        payloads.append(json.loads(message))
    return payloads


# ---------------------------------------------------------------------------
# Brief Step 1 tests / 브리프 Step 1 테스트
# ---------------------------------------------------------------------------

def test_fetch_indices_change(monkeypatch):
    monkeypatch.setattr(market_data.yf, "download", fake_download)
    out = market_data.fetch_indices()
    kospi = next(i for i in out if i.symbol == "^KS11")
    assert kospi.value == 110.0 and round(kospi.change_pct, 1) == 10.0


def test_fetch_quotes_kr_currency(monkeypatch):
    monkeypatch.setattr(market_data.yf, "download", fake_download)
    out = market_data.fetch_quotes("kr")
    assert len(out) == len(config.KR_STOCKS) and out[0].currency == "KRW" and out[0].symbol.endswith((".KS", ".KQ"))


# ---------------------------------------------------------------------------
# fetch_indices
# ---------------------------------------------------------------------------

def test_fetch_indices_requests_every_symbol_serially_with_an_explicit_timeout(monkeypatch):
    """
    US+KR 지수를 심볼당 순차 요청 1건으로 조회하고 config 이름을 사용 / One serial request per index symbol.

    `threads=False` 배치도 내부적으로는 심볼당 순차 요청이므로(yfinance/multi.py `_download_one`)
    업스트림이 보는 트래픽은 같지만, 이렇게 하면 요청 사이에서 총 데드라인을 확인할 수 있다.
    A `threads=False` batch is already one sequential request per symbol internally, so upstream sees
    the same traffic; issuing them ourselves is what lets the total deadline be checked between them.
    """
    calls = []

    def recording_download(symbols, **kw):
        calls.append((list(symbols), kw))
        return fake_download(symbols, **kw)

    monkeypatch.setattr(market_data.yf, "download", recording_download)
    out = market_data.fetch_indices()

    requested = list(config.US_INDICES) + list(config.KR_INDICES)
    assert [symbols for symbols, _kwargs in calls] == [[s] for s in requested]
    for _symbols, kwargs in calls:
        assert kwargs["period"] == "5d"
        assert kwargs["group_by"] == "ticker"
        assert kwargs["threads"] is False
        assert kwargs["progress"] is False
        # yfinance 기본값(10s)에 기대지 않고 명시한다 / explicit, never yfinance's 10s default
        assert kwargs["timeout"] == market_data.DOWNLOAD_TIMEOUT

    assert [i.symbol for i in out] == requested
    names = {i.symbol: i.name for i in out}
    assert names["^GSPC"] == config.US_INDICES["^GSPC"]
    assert names["^KQ11"] == config.KR_INDICES["^KQ11"]
    assert all(i.change == pytest.approx(10.0) for i in out)


def test_index_and_indicator_universes_are_public_and_drive_the_fetch(monkeypatch):
    """
    지수·지표의 요청 유니버스를 공개한다 (quotes의 `market_symbols`와 같은 이음새).
    The index/indicator request universes are public, the same seam `market_symbols` gives quotes.

    호출부가 "요청 심볼 수 대비 반환 행 수"를 계산할 수 있어야 데드라인에 잘린 결과가
    `/api/health`에 드러난다. 조회 함수가 같은 목록을 쓰는지도 함께 확인한다 — 두 목록이 갈라지면
    커버리지 판정이 조용히 틀린다.
    Callers need "rows returned over symbols requested" for a deadline-truncated result to reach
    `/api/health`. The fetchers must consume the very same lists, or the coverage judgement silently lies.
    """
    assert market_data.index_symbols() == list(config.US_INDICES) + list(config.KR_INDICES)
    assert market_data.indicator_symbols() == list(config.INDICATORS)

    calls = []

    def recording_download(symbols, **kw):
        calls.append(list(symbols))
        return fake_download(symbols, **kw)

    monkeypatch.setattr(market_data.yf, "download", recording_download)
    market_data.fetch_indices()
    assert calls == [[symbol] for symbol in market_data.index_symbols()]

    calls.clear()
    market_data.fetch_indicators()
    assert calls == [[symbol] for symbol in market_data.indicator_symbols()]


def test_serial_overview_budgets_leave_margin_under_the_origin_ceiling():
    """
    콜드 overview의 4단계 순차 예산 합은 오리진 천장(60s) 아래로 여유를 남겨야 한다.
    The four serial stages of a cold overview must sum to well under the 60s origin ceiling.

    `overview_payload`는 지수 → 지표 → quotes:us → quotes:kr을 **순차로** 조회한다. 합이 천장과
    같으면(이전 4+6+25+25 = 60) 검증·직렬화·ALB·L2 왕복에 쓸 시간이 0이고, 게다가 각 단계가
    진행 중인 요청 1건만큼 예산을 넘길 수 있어(4단계 = 최대 4건) 천장 초과가 상시화된다.
    `overview_payload` fetches indices -> indicators -> quotes:us -> quotes:kr *serially*. A sum equal
    to the ceiling (the previous 4+6+25+25 = 60) leaves nothing for validation, serialization, ALB and
    L2 round-trips, and each stage can overrun by one in-flight request (four stages = up to four).
    """
    stop_issuing = (
        market_data.INDEX_FETCH_DEADLINE
        + market_data.INDICATOR_FETCH_DEADLINE
        + 2 * market_data.QUOTE_FETCH_DEADLINE_MAX
    )
    assert stop_issuing == 48
    # 천장까지 최소 10초는 남긴다 / at least 10s of the ceiling stays unspent
    assert market_data.CLOUDFRONT_ORIGIN_READ_TIMEOUT - stop_issuing >= 10

    # 지수·지표 예산은 요청 1건 상한(8s)보다 작다 — 느린 요청 1건이 남은 행을 삼키는 것은 의도된
    # 트레이드오프다(추가 행 < 천장 여유). 상향하면 위 여유가 사라진다.
    # Both additive budgets sit below the 8s per-request cap: one slow request eating the remaining rows
    # is the deliberate trade-off (additive rows lose to ceiling margin). Raising them spends the margin.
    assert market_data.INDEX_FETCH_DEADLINE < market_data.DOWNLOAD_TIMEOUT
    assert market_data.INDICATOR_FETCH_DEADLINE < market_data.DOWNLOAD_TIMEOUT


def test_fetch_indices_stops_issuing_requests_when_the_deadline_expires(monkeypatch, caplog):
    """
    데드라인이 만료되면 남은 지수 요청을 내지 않고, 파싱된 행만 반환한다 (예외 없음).
    Once the deadline expires no further index request is issued; the parsed rows are returned as-is.

    지수는 대시보드의 추가 행이지 시장 테이블이 아니므로 부분 결과가 정답이다. 총 데드라인이 없으면
    느린 업스트림에서 지수+지표만으로 16 × DOWNLOAD_TIMEOUT = 128s가 가능해 콜드 overview 한 건이
    CloudFront 오리진 타임아웃(60s)을 넘긴다.
    Indices are additive dashboard rows, not the market table, so a partial result is the right answer.
    Without a total deadline a slow upstream could spend 16 × DOWNLOAD_TIMEOUT = 128s on indices plus
    indicators alone, pushing one cold overview past CloudFront's 60s origin read timeout.
    """
    clock = {"t": 0.0}
    calls = []

    def slow_download(symbols, **kw):
        calls.append(list(symbols))
        # 요청 2건이면 예산을 소진한다 / two requests exhaust the budget
        clock["t"] += market_data.INDEX_FETCH_DEADLINE / 2
        return fake_download(symbols, **kw)

    monkeypatch.setattr(market_data, "_now", lambda: clock["t"])
    monkeypatch.setattr(market_data.yf, "download", slow_download)
    with caplog.at_level(logging.WARNING, logger=LOGGER_NAME):
        out = market_data.fetch_indices()

    assert len(calls) == 2  # 전 심볼이 아니라 예산이 허용한 만큼만 / only what the budget allowed
    assert [i.symbol for i in out] == [symbols[0] for symbols in calls]
    assert "indices_deadline_reached" in {p.get("event") for p in _warning_payloads(caplog)}


def test_fetch_indices_skips_missing_symbol_and_warns(monkeypatch, caplog):
    """프레임에 없는 지수는 skip + 경고 (조용한 실패 금지) / Missing index column is skipped with a warning."""
    present = [s for s in {**config.US_INDICES, **config.KR_INDICES} if s != "^DJI"]

    monkeypatch.setattr(market_data.yf, "download", lambda symbols, **kw: fake_download(present))
    with caplog.at_level(logging.WARNING, logger=LOGGER_NAME):
        out = market_data.fetch_indices()

    assert [i.symbol for i in out] == present
    payloads = _warning_payloads(caplog)
    assert any(p.get("symbol") == "^DJI" for p in payloads)


def test_fetch_indices_download_failure_returns_empty_and_warns(monkeypatch, caplog):
    """모든 심볼 요청이 실패하면 빈 리스트 + 경고 / Every symbol's request failing yields an empty list plus warnings."""
    def boom(symbols, **kw):
        raise RuntimeError("network down")

    monkeypatch.setattr(market_data.yf, "download", boom)
    with caplog.at_level(logging.WARNING, logger=LOGGER_NAME):
        assert market_data.fetch_indices() == []

    payloads = _warning_payloads(caplog)
    assert any("network down" in p.get("error", "") for p in payloads)


# ---------------------------------------------------------------------------
# fetch_indicators
# ---------------------------------------------------------------------------

def test_fetch_indicators_values_and_units(monkeypatch):
    """모든 지표를 config 이름/단위와 함께 반환 / Returns every indicator with config name and unit."""
    calls = []

    def recording_download(symbols, **kw):
        calls.append((list(symbols), kw))
        return fake_download(symbols, **kw)

    monkeypatch.setattr(market_data.yf, "download", recording_download)
    out = market_data.fetch_indicators()

    # 심볼당 요청 1건, config 순서 그대로 / one request per symbol, in config order
    assert [symbols for symbols, _kwargs in calls] == [[s] for s in config.INDICATORS]
    assert all(kwargs["period"] == "1mo" for _symbols, kwargs in calls)
    assert all(kwargs["timeout"] == market_data.DOWNLOAD_TIMEOUT for _symbols, kwargs in calls)

    assert len(out) == len(config.INDICATORS)
    by_symbol = {i.symbol: i for i in out}
    krw = by_symbol["KRW=X"]
    assert krw.name == "USD/KRW" and krw.unit == "W"
    assert krw.value == 110.0 and krw.change == pytest.approx(10.0)
    assert round(krw.change_pct, 1) == 10.0
    assert by_symbol["^TNX"].unit == "%"


def test_fetch_indicators_dropna_uses_last_valid_closes(monkeypatch):
    """NaN 행은 dropna로 제거하고 남은 마지막 2개 종가로 계산 / dropna then last two valid closes."""
    symbols = list(config.INDICATORS)
    closes = {
        "GC=F": [100.0, float("nan")],          # 마지막 행 NaN / trailing NaN row
        "CL=F": [float("nan"), float("nan")],   # 전부 NaN → skip / all NaN -> skipped
    }
    monkeypatch.setattr(
        market_data.yf, "download", lambda s, **kw: _multi_frame(symbols, closes=closes)
    )
    out = market_data.fetch_indicators()

    by_symbol = {i.symbol: i for i in out}
    assert "CL=F" not in by_symbol
    gold = by_symbol["GC=F"]
    assert gold.value == 100.0 and gold.change == 0.0 and gold.change_pct == 0.0


def test_fetch_indicators_stops_issuing_requests_when_the_deadline_expires(monkeypatch, caplog):
    """
    지표도 같은 데드라인 규율을 따른다 (만료 시 부분 결과 + 경고) / Indicators follow the same deadline discipline.
    """
    clock = {"t": 0.0}
    calls = []

    def slow_download(symbols, **kw):
        calls.append(list(symbols))
        clock["t"] += market_data.INDICATOR_FETCH_DEADLINE / 2
        return fake_download(symbols, **kw)

    monkeypatch.setattr(market_data, "_now", lambda: clock["t"])
    monkeypatch.setattr(market_data.yf, "download", slow_download)
    with caplog.at_level(logging.WARNING, logger=LOGGER_NAME):
        out = market_data.fetch_indicators()

    assert len(calls) == 2  # 11심볼이 아니라 예산이 허용한 만큼만 / only what the budget allowed
    assert [i.symbol for i in out] == [symbols[0] for symbols in calls]
    assert "indicators_deadline_reached" in {p.get("event") for p in _warning_payloads(caplog)}


COMMODITIES = [symbol for symbol in config.INDICATORS if symbol.endswith("=F")]


def test_fetch_indicators_needs_no_retry_when_only_the_short_window_is_empty(monkeypatch, caplog):
    """
    5일 조회만 비는 심볼은 추가 요청 없이 나온다 (2026-12-30 원자재 선물 4종 누락).
    Symbols whose 5-day window alone is empty come back without an extra request (the four commodity
    futures that vanished on 2026-12-30: Yahoo answered `5d` with no rows and `1mo` normally).

    5d를 먼저 물으면 요청이 11건에서 15건이 되어 콜드 스타트에서 5초 예산을 넘기고 뒤의 두 심볼을 잃는다.
    Asking `5d` first turns 11 requests into 15, which overran the 5s budget on a cold start and lost two.
    """
    calls = []

    def download(symbols, **kw):
        calls.append(symbols[0])
        if symbols[0] in COMMODITIES and kw["period"] == "5d":
            return pd.DataFrame()
        return fake_download(symbols, **kw)

    monkeypatch.setattr(market_data.yf, "download", download)
    with caplog.at_level(logging.WARNING, logger=LOGGER_NAME):
        out = market_data.fetch_indicators()

    assert [i.symbol for i in out] == list(config.INDICATORS)
    assert calls == list(config.INDICATORS)
    assert _warning_payloads(caplog) == []


def test_fetch_indicators_retries_empty_symbols_with_the_other_period(monkeypatch, caplog):
    """
    첫 기간이 빈 심볼은 다른 기간으로 한 번 더 조회해 채운다.
    A symbol whose first period is empty is asked once more with the other period.

    재조회는 첫 순회가 끝난 뒤에 한다 — 같은 예산을 쓰므로 먼저 하면 뒤의 환율·금리가 밀려난다.
    Retries wait for the first pass to finish: they share its budget and must not displace later rows.
    """
    calls = []

    def download(symbols, **kw):
        calls.append((symbols[0], kw["period"]))
        if symbols[0] in COMMODITIES and kw["period"] == "1mo":
            return pd.DataFrame()
        return fake_download(symbols, **kw)

    monkeypatch.setattr(market_data.yf, "download", download)
    with caplog.at_level(logging.WARNING, logger=LOGGER_NAME):
        out = market_data.fetch_indicators()

    assert [i.symbol for i in out] == list(config.INDICATORS)  # 화면 순서 유지 / display order kept
    assert all(i.value == 110.0 and i.change == pytest.approx(10.0) for i in out)
    assert calls == [(s, "1mo") for s in config.INDICATORS] + [(s, "5d") for s in COMMODITIES]
    # 복구는 한 줄로 남기고 누락 경고는 내지 않는다 / one line for the recovery, no missing warning
    assert [(p["event"], p["symbols"]) for p in _warning_payloads(caplog)] == [
        ("indicator_period_fallback", COMMODITIES)
    ]


def test_fetch_indicators_warns_once_when_both_periods_are_empty(monkeypatch, caplog):
    """두 기간 모두 비면 심볼당 한 번만 경고하고 뺀다 / Empty for both periods: one warning each, row omitted."""
    monkeypatch.setattr(
        market_data.yf, "download",
        lambda symbols, **kw: _empty_frame(symbols) if symbols[0] in COMMODITIES else fake_download(symbols, **kw),
    )
    with caplog.at_level(logging.WARNING, logger=LOGGER_NAME):
        out = market_data.fetch_indicators()

    assert [i.symbol for i in out] == [s for s in config.INDICATORS if s not in COMMODITIES]
    assert [(p["event"], p["symbol"]) for p in _warning_payloads(caplog)] == [
        ("indicator_data_missing", symbol) for symbol in COMMODITIES
    ]


def test_indicator_retries_stay_inside_the_shared_deadline(monkeypatch, caplog):
    """
    재조회도 같은 `INDICATOR_FETCH_DEADLINE`을 쓴다 — 예산이 끝나면 요청 없이 누락으로 남긴다.
    Retries spend the same `INDICATOR_FETCH_DEADLINE`; once it is gone they are not issued at all.
    """
    clock = {"t": 0.0}
    calls = []

    def download(symbols, **kw):
        calls.append((symbols[0], kw["period"]))
        # 첫 순회와 재조회 1건이면 예산이 끝난다 / the first pass plus one retry spends the budget
        clock["t"] += market_data.INDICATOR_FETCH_DEADLINE / (len(config.INDICATORS) + 1) + 1e-6
        if symbols[0] in COMMODITIES and kw["period"] == "1mo":
            return pd.DataFrame()
        return fake_download(symbols, **kw)

    monkeypatch.setattr(market_data, "_now", lambda: clock["t"])
    monkeypatch.setattr(market_data.yf, "download", download)
    with caplog.at_level(logging.WARNING, logger=LOGGER_NAME):
        out = market_data.fetch_indicators()

    assert [call for call in calls if call[1] == "5d"] == [(COMMODITIES[0], "5d")]
    assert [i.symbol for i in out] == [s for s in config.INDICATORS if s not in COMMODITIES[1:]]
    payloads = _warning_payloads(caplog)
    assert "indicators_deadline_reached" in {p["event"] for p in payloads}
    assert [p["symbol"] for p in payloads if p["event"] == "indicator_data_missing"] == COMMODITIES[1:]


# ---------------------------------------------------------------------------
# fetch_quotes
# ---------------------------------------------------------------------------

def test_fetch_quotes_us_fields_from_config(monkeypatch):
    """US 시세: name/sector는 config, currency USD, market_cap은 None / US quote field mapping."""
    monkeypatch.setattr(market_data.yf, "download", fake_download)
    out = market_data.fetch_quotes("us")

    assert len(out) == len(config.US_STOCKS)
    aapl = next(q for q in out if q.symbol == "AAPL")
    assert aapl.name == config.US_STOCK_NAMES["AAPL"]
    assert aapl.sector == config.US_STOCK_SECTORS["AAPL"]
    assert aapl.price == 110.0
    assert aapl.change == pytest.approx(10.0)
    assert round(aapl.change_pct, 1) == 10.0
    assert aapl.volume == 2000
    assert aapl.market == "us"
    assert aapl.currency == "USD"
    assert aapl.market_cap is None


def test_fetch_quotes_kr_names_sectors_from_config(monkeypatch):
    """KR 시세도 동일한 yfinance 경로 + config 매핑 / KR quotes use the same yfinance path and config maps."""
    monkeypatch.setattr(market_data.yf, "download", fake_download)
    out = market_data.fetch_quotes("kr")

    samsung = next(q for q in out if q.symbol == "005930.KS")
    assert samsung.name == config.KR_STOCK_NAMES["005930.KS"]
    assert samsung.sector == config.KR_STOCK_SECTORS["005930.KS"]
    assert samsung.market == "kr"
    assert samsung.currency == "KRW"
    kosdaq = next(q for q in out if q.symbol.endswith(".KQ"))
    assert kosdaq.currency == "KRW"


def test_fetch_quotes_requests_every_symbol_serially_with_an_explicit_timeout(monkeypatch):
    """
    심볼당 요청 1건을 순차로 보내고, 요청마다 명시적 타임아웃을 준다.
    One serial request per symbol, each carrying an explicit timeout.

    `yf.download(..., threads=False)`는 배치를 받아도 내부적으로 심볼당 순차 HTTP 요청을 보낸다
    (yfinance/multi.py의 `_download_one` 루프) — "50심볼 배치 = 호출 1회"는 사실이 아니다.
    Yahoo가 스로틀한 것은 배치 크기가 아니라 동시성이었으므로 심볼별로 직접 요청해도 업스트림이
    보는 트래픽은 같고, 그 대신 요청 사이에서 데드라인을 확인할 수 있다.
    `yf.download(..., threads=False)` issues one sequential HTTP request per symbol even for a batch
    (the `_download_one` loop in yfinance/multi.py): "a 50-symbol batch is one call" is false. What
    Yahoo throttled was concurrency, not batch size, so issuing the requests ourselves shows upstream
    the exact same traffic while letting us check the deadline between them.
    """
    calls = []

    def recording_download(symbols, **kw):
        calls.append((list(symbols), kw))
        return fake_download(symbols, **kw)

    monkeypatch.setattr(market_data.yf, "download", recording_download)
    out = market_data.fetch_quotes("us")

    # 심볼당 1건, config 순서 그대로 / one request per symbol, in config order
    assert [symbols for symbols, _kwargs in calls] == [[s] for s in config.US_STOCKS]
    for _symbols, kwargs in calls:
        assert kwargs["period"] == "7d"
        assert kwargs["threads"] is False
        assert kwargs["timeout"] == market_data.DOWNLOAD_TIMEOUT
    assert [q.symbol for q in out] == config.US_STOCKS  # 요청 순서 유지 / request order preserved


def test_fetch_quotes_retries_only_the_missing_symbols(monkeypatch, caplog, sleeps):
    """
    재시도는 빠진 심볼만 다시 요청한다 (전체 재실행 금지) / The retry re-requests only the missing symbols.

    전체를 다시 돌리면 이미 받은 심볼까지 두 번 때려 스로틀을 자극한다. 재시도 앞에는 고정 지연
    열차가 아니라 지터 백오프 1회만 넣는다.
    Re-running everything would hit the already-parsed symbols twice and poke the throttle. The retry
    is preceded by a single jittered backoff, not a train of fixed delays.
    """
    missing = list(config.US_STOCKS[:3])
    primary_calls = len(config.US_STOCKS)
    calls = []

    def flaky_download(symbols, **kw):
        symbols = list(symbols)
        calls.append(symbols)
        # 1차 패스에서만 실패하고 재시도에서는 성공 / fails in the primary pass, succeeds on retry
        if len(calls) <= primary_calls and set(symbols) & set(missing):
            raise RuntimeError("symbol boom")
        return fake_download(symbols, **kw)

    monkeypatch.setattr(market_data.yf, "download", flaky_download)
    with caplog.at_level(logging.WARNING, logger=LOGGER_NAME):
        out = market_data.fetch_quotes("us")

    assert [q.symbol for q in out] == config.US_STOCKS  # 재시도로 전량 복구 / the retry restores the full set
    assert calls[:primary_calls] == [[s] for s in config.US_STOCKS]
    assert calls[primary_calls:] == [[s] for s in missing]  # 빠진 심볼만 / only the missing ones
    low, high = market_data.QUOTE_RETRY_BACKOFF
    # 배치 재시도 앞과 누락분 재시도 앞에 한 번씩 / once before the batch retry and once before the missing-only retry
    assert len(sleeps) == 2 and all(low <= delay <= high for delay in sleeps)
    assert any(p.get("event") == "quote_download_failed" for p in _warning_payloads(caplog))


def test_fetch_quotes_retries_and_raises_when_the_primary_pass_is_all_empty(monkeypatch, caplog, sleeps):
    """
    예외 없이 "전부 빈 프레임"으로 온 1차 패스도 재시도 대상이고, 그래도 비면 예외다.
    An all-empty primary pass (no exception thrown) is retried too, and still raises when empty.

    2026-08-04 장애의 실제 모양이 이것이었다: 예외가 아니라 빈 프레임이었고, 그래서 빈 리스트가
    "성공"으로 캐시에 저장돼 마지막 정상 시세를 밀어냈다.
    This was the incident's actual shape: not an exception but empty frames, which is how the empty
    list got cached as "success" and evicted the last good quotes.
    """
    calls = []

    def empty_download(symbols, **kw):
        calls.append(list(symbols))
        return _empty_frame(symbols)

    monkeypatch.setattr(market_data.yf, "download", empty_download)
    with caplog.at_level(logging.WARNING, logger=LOGGER_NAME):
        with pytest.raises(market_data.QuotesUnavailableError):
            market_data.fetch_quotes("us")

    # 1차 패스 + 빠진 전 심볼 재시도 / the primary pass plus a retry of every missing symbol
    assert calls == [[s] for s in config.US_STOCKS] * 2
    assert len(sleeps) == 2  # 배치 재시도와 누락분 재시도 / the batch retry and the missing-only retry
    assert "quotes_empty" in {p.get("event") for p in _warning_payloads(caplog)}


def test_quote_budget_scales_with_symbol_count_and_clamps_to_the_ceiling():
    """
    예산 = 심볼 수 × 심볼당 예산, 60s/45s 천장이 정한 상한에서 클램프된다.
    Budget = symbol count × per-symbol budget, clamped at the ceiling the 60s/45s limits dictate.

    고정 상수는 심볼 수가 바뀌면 의미가 바뀐다 (50심볼에서 20s = 0.4s/심볼 = 실측 0.3s/심볼의
    1.33배뿐). 심볼당으로 쓰면 유니버스가 커질 때 예산도 함께 자라고, 상한에 걸리는 지점이 명시된다.
    A flat constant silently changes meaning with the symbol count (20s over 50 symbols is 0.4s each,
    only 1.33× the measured 0.3s). A per-symbol budget grows with the universe and makes the point where
    the ceiling binds explicit.
    """
    assert market_data._quote_budget(10) == pytest.approx(market_data.QUOTE_BUDGET_PER_SYMBOL * 10)
    # 현재 유니버스에서는 상한이 유효하다 — 그 한계는 60s/45s 천장이 정한 것이다
    # At the current universe the clamp binds; that limit is set by the 60s/45s ceilings
    universe = len(config.US_STOCKS)
    assert market_data.QUOTE_BUDGET_PER_SYMBOL * universe > market_data.QUOTE_FETCH_DEADLINE_MAX
    assert market_data._quote_budget(universe) == market_data.QUOTE_FETCH_DEADLINE_MAX


def test_fetch_quotes_deadline_scales_down_for_a_small_universe(monkeypatch, caplog):
    """
    작은 시장은 50심볼용 상한(20s)을 받지 않는다 — 예산이 심볼 수에 비례해 더 빨리 포기한다.
    A small market does not get the 50-symbol ceiling: the budget scales down, so it gives up sooner.
    """
    symbols = list(config.US_STOCKS[:5])
    monkeypatch.setattr(config, "US_STOCKS", symbols)
    budget = market_data._quote_budget(len(symbols))
    assert budget < market_data.QUOTE_FETCH_DEADLINE_MAX  # 상한 미적용 / the clamp does not bind here

    clock = {"t": 0.0}
    calls = []

    def slow_download(requested, **kw):
        calls.append(list(requested))
        clock["t"] += budget / 2.25  # 요청 3건이면 예산 초과 / three requests overrun the budget
        return fake_download(requested, **kw)

    monkeypatch.setattr(market_data, "_now", lambda: clock["t"])
    monkeypatch.setattr(market_data.yf, "download", slow_download)
    with caplog.at_level(logging.WARNING, logger=LOGGER_NAME):
        out = market_data.fetch_quotes("us")

    assert len(calls) == 3 and len(out) == 3  # 5심볼 전부가 아니라 예산이 허용한 만큼만
    events = {p.get("event") for p in _warning_payloads(caplog)}
    assert {"quote_deadline_reached", "quote_retry_skipped"} <= events


def test_fetch_quotes_stops_issuing_requests_when_the_deadline_expires(monkeypatch, caplog):
    """
    총 데드라인이 만료되면 새 요청을 내지 않고 가진 것으로 판정한다.
    Once the total deadline expires, no new request is issued and what we have is evaluated.

    `fetch_quotes`는 `asyncio.to_thread`(공용 기본 executor)에서 돈다 — 느린 업스트림에 심볼 수 ×
    요청 타임아웃만큼 워커를 붙잡아두면 안 된다 (50×8s = 400s).
    `fetch_quotes` runs on `asyncio.to_thread`'s shared default executor, so a slow upstream must not
    hold a worker for symbols × per-request timeout (50 × 8s = 400s).
    """
    clock = {"t": 0.0}
    calls = []
    budget = market_data._quote_budget(len(config.US_STOCKS))

    def slow_download(symbols, **kw):
        calls.append(list(symbols))
        # 요청 2건이면 예산을 소진한다 / two requests exhaust the budget
        clock["t"] += budget / 2
        return fake_download(symbols, **kw)

    monkeypatch.setattr(market_data, "_now", lambda: clock["t"])
    monkeypatch.setattr(market_data.yf, "download", slow_download)
    with caplog.at_level(logging.WARNING, logger=LOGGER_NAME):
        with pytest.raises(market_data.QuotesUnavailableError):
            market_data.fetch_quotes("us")

    assert len(calls) == 2  # 50심볼이 아니라 예산이 허용한 만큼만 / only what the budget allowed
    events = {p.get("event") for p in _warning_payloads(caplog)}
    assert "quote_deadline_reached" in events
    assert "quotes_coverage_too_low" in events


def test_fetch_quotes_returns_a_partial_result_at_the_coverage_floor(monkeypatch, caplog):
    """
    커버리지가 하한(60%)이면 부분 결과를 반환하고 누락 수를 경고한다.
    At the coverage floor (60%) a partial result is returned, with the missing count warned.
    """
    floor = math.ceil(len(config.US_STOCKS) * market_data.QUOTE_MIN_COVERAGE)
    alive = set(config.US_STOCKS[:floor])

    monkeypatch.setattr(market_data.yf, "download", _partial_download(alive))
    with caplog.at_level(logging.WARNING, logger=LOGGER_NAME):
        out = market_data.fetch_quotes("us")

    assert [q.symbol for q in out] == config.US_STOCKS[:floor]
    partial = next(p for p in _warning_payloads(caplog) if p.get("event") == "quotes_partial")
    assert partial["missing"] == len(config.US_STOCKS) - floor
    assert partial["parsed"] == floor


def test_fetch_quotes_raises_just_below_the_coverage_floor(monkeypatch, caplog):
    """
    하한에서 한 종목만 모자라도 예외다 — 심하게 빈 결과가 마지막 정상 시세를 밀어내지 못하게 한다.
    One symbol below the floor raises, so a severely partial result cannot evict the last
    good quotes from the cache.
    """
    floor = math.ceil(len(config.US_STOCKS) * market_data.QUOTE_MIN_COVERAGE)
    alive = set(config.US_STOCKS[:floor - 1])

    monkeypatch.setattr(market_data.yf, "download", _partial_download(alive))
    with caplog.at_level(logging.WARNING, logger=LOGGER_NAME):
        with pytest.raises(market_data.QuotesUnavailableError):
            market_data.fetch_quotes("us")

    too_low = next(p for p in _warning_payloads(caplog) if p.get("event") == "quotes_coverage_too_low")
    assert too_low["parsed"] == floor - 1
    assert too_low["requested"] == len(config.US_STOCKS)


def test_fetch_quotes_raises_when_no_symbol_yields_a_price(monkeypatch, caplog):
    """
    전 심볼 빈 결과는 성공이 아니라 실패다 / An all-empty result is a failure, not a success.

    빈 리스트가 캐시에 "성공"으로 저장되면 마지막 정상 데이터를 밀어내고 stale-while-error가
    무력화된다 (2026-08-04 라이브 장애의 2차 원인 — US 목록이 빈 화면이 됐다). 예외로 승격하면
    `deps.cached`의 stale 폴백이 마지막 정상 시세를 계속 서빙한다.
    An empty list cached as "success" evicts the last good data and disarms stale-while-error (the
    incident's second cause — the US table went blank). Raising instead lets `deps.cached`'s stale
    fallback keep serving the last good quotes.
    """
    monkeypatch.setattr(market_data.yf, "download", lambda symbols, **kw: _empty_frame(symbols))
    with caplog.at_level(logging.WARNING, logger=LOGGER_NAME):
        with pytest.raises(market_data.QuotesUnavailableError):
            market_data.fetch_quotes("us")

    assert any(p.get("event") == "quotes_empty" for p in _warning_payloads(caplog))


def test_fetch_quotes_single_symbol_flat_frame(monkeypatch):
    """단일 심볼 평면 프레임(컬럼 레벨 1개)도 파싱 / Single-ticker flat frame is parsed too."""
    monkeypatch.setattr(config, "US_STOCKS", ["AAPL"])
    monkeypatch.setattr(market_data.yf, "download", lambda symbols, **kw: _flat_frame())

    out = market_data.fetch_quotes("us")
    assert len(out) == 1
    assert out[0].symbol == "AAPL" and out[0].price == 110.0 and out[0].volume == 2000


def test_fetch_quotes_single_symbol_multiindex_frame(monkeypatch):
    """단일 심볼이라도 yfinance가 MultiIndex를 주면 그대로 파싱 / Single-ticker MultiIndex frame is parsed."""
    monkeypatch.setattr(config, "US_STOCKS", ["MSFT"])
    monkeypatch.setattr(market_data.yf, "download", fake_download)

    out = market_data.fetch_quotes("us")
    assert len(out) == 1 and out[0].symbol == "MSFT" and out[0].price == 110.0


def test_fetch_quotes_skips_nan_price_rows(monkeypatch, caplog):
    """최신 종가가 NaN인 종목은 skip, 나머지는 정상 반환 / NaN latest close is skipped, rest survive."""
    closes = {"AAPL": [100.0, float("nan")], "MSFT": [float("nan"), float("nan")]}

    def download(symbols, **kw):
        return _multi_frame(list(symbols), closes=closes)

    monkeypatch.setattr(market_data.yf, "download", download)
    with caplog.at_level(logging.WARNING, logger=LOGGER_NAME):
        out = market_data.fetch_quotes("us")

    symbols = {q.symbol for q in out}
    assert "AAPL" not in symbols and "MSFT" not in symbols
    assert len(out) == len(config.US_STOCKS) - 2
    warned = {p.get("symbol") for p in _warning_payloads(caplog)}
    assert {"AAPL", "MSFT"} <= warned


def test_fetch_quotes_symbol_failure_does_not_kill_the_pass(monkeypatch, caplog):
    """
    한 심볼의 요청 예외가 남은 심볼 조회를 죽이지 않는다 / One symbol's exception must not kill the pass.

    40/50 = 80% ≥ QUOTE_MIN_COVERAGE 이므로 부분 결과를 반환한다.
    40/50 = 80% is at or above QUOTE_MIN_COVERAGE, so the partial result is returned.
    """
    dead = set(config.US_STOCKS[:10])

    def flaky_download(symbols, **kw):
        if dead & set(symbols):
            raise RuntimeError("symbol boom")
        return fake_download(symbols, **kw)

    monkeypatch.setattr(market_data.yf, "download", flaky_download)
    with caplog.at_level(logging.WARNING, logger=LOGGER_NAME):
        out = market_data.fetch_quotes("us")

    assert len(out) == len(config.US_STOCKS) - 10
    assert not (dead & {q.symbol for q in out})
    payloads = _warning_payloads(caplog)
    assert any("symbol boom" in p.get("error", "") for p in payloads)


def test_fetch_quotes_rejects_unknown_market(monkeypatch):
    """지원하지 않는 market 인자는 ValueError / Unsupported market argument raises ValueError."""
    monkeypatch.setattr(market_data.yf, "download", fake_download)
    with pytest.raises(ValueError):
        market_data.fetch_quotes("jp")


# ---------------------------------------------------------------------------
# fetch_market_caps
# ---------------------------------------------------------------------------

class _MappingFastInfo:
    """dict 스타일 fast_info / dict-style fast_info."""

    def __init__(self, cap):
        self._cap = cap

    def __getitem__(self, key):
        if key != "market_cap":
            raise KeyError(key)
        return self._cap


class _AttrFastInfo:
    """속성 스타일 fast_info / attribute-style fast_info."""

    def __init__(self, cap):
        self.market_cap = cap


def test_fetch_market_caps_returns_caps_and_skips_failures(monkeypatch, caplog):
    """실패 심볼은 skip + 경고, 성공 심볼만 dict에 담김 / Failures are skipped with a warning."""
    class FakeTicker:
        def __init__(self, symbol):
            self.symbol = symbol

        @property
        def fast_info(self):
            if self.symbol == "BOOM":
                raise RuntimeError("ticker boom")
            if self.symbol == "NONE":
                return _MappingFastInfo(None)
            if self.symbol == "ATTR":
                return _AttrFastInfo(3.0e12)
            return _MappingFastInfo(1.5e12)

    monkeypatch.setattr(market_data.yf, "Ticker", FakeTicker)
    with caplog.at_level(logging.WARNING, logger=LOGGER_NAME):
        caps = market_data.fetch_market_caps(["AAPL", "ATTR", "BOOM", "NONE"])

    assert caps == {"AAPL": 1.5e12, "ATTR": 3.0e12}
    assert all(isinstance(v, float) for v in caps.values())
    payloads = _warning_payloads(caplog)
    assert any("ticker boom" in p.get("error", "") for p in payloads)


def test_fetch_market_caps_empty_input(monkeypatch):
    """빈 입력은 빈 dict, download/Ticker 호출 없음 / Empty input returns empty dict with no calls."""
    def boom(*args, **kwargs):
        raise AssertionError("must not be called")

    monkeypatch.setattr(market_data.yf, "Ticker", boom)
    assert market_data.fetch_market_caps([]) == {}
