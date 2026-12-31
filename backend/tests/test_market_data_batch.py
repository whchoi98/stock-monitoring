"""Batch quotes must cover the expanded universe without per-symbol request bursts."""
import logging

import pandas as pd
import pytest

from app.core import config
from app.services import market_data


def quote_row(symbol, currency="USD", **changes):
    return {
        "symbol": symbol,
        "currency": currency,
        "regularMarketPrice": 110.0,
        "regularMarketPreviousClose": 100.0,
        "regularMarketVolume": 2_000,
        "marketCap": 5_000_000.0,
        **changes,
    }


@pytest.fixture
def batch(monkeypatch):
    calls = []
    payload = {"quoteResponse": {"result": [], "error": None}}

    class FakeData:
        def get_raw_json(self, url, params, timeout):
            calls.append((url, params, timeout))
            if isinstance(payload["quoteResponse"], Exception):
                raise payload["quoteResponse"]
            return payload

    monkeypatch.setattr(market_data, "YfData", FakeData, raising=False)
    monkeypatch.setattr(market_data.time, "sleep", lambda _: None)
    monkeypatch.setattr(
        market_data.yf, "download",
        lambda *args, **kwargs: pytest.fail("complete batch must not fetch per-symbol history"),
    )
    return calls, payload


@pytest.mark.parametrize("market,currency", [("us", "USD"), ("kr", "KRW")])
def test_complete_market_uses_one_request_and_keeps_config_order(batch, market, currency):
    calls, payload = batch
    symbols = market_data.market_symbols(market)
    payload["quoteResponse"]["result"] = [quote_row(s, currency) for s in reversed(symbols)]

    quotes = market_data.fetch_quotes(market)

    assert [q.symbol for q in quotes] == symbols
    assert len(calls) == 1
    url, params, timeout = calls[0]
    assert url == "https://query1.finance.yahoo.com/v7/finance/quote"
    assert params["symbols"].split(",") == symbols
    assert params["formatted"] == "false"
    assert 0 < timeout <= market_data.DOWNLOAD_TIMEOUT
    assert all(q.market == market and q.currency == currency for q in quotes)
    assert quotes[0].name == config.STOCK_NAMES[symbols[0]]
    assert quotes[0].name_ko == config.STOCK_NAMES_KO.get(symbols[0])
    assert quotes[0].change == 10
    assert quotes[0].change_pct == 10
    assert quotes[0].volume == 2_000
    assert quotes[0].market_cap == 5_000_000


def test_missing_batch_symbol_alone_uses_serial_fallback(batch, monkeypatch):
    calls, payload = batch
    symbols = market_data.market_symbols("us")
    missing = symbols[-1]
    payload["quoteResponse"]["result"] = [quote_row(s) for s in symbols[:-1]]
    history_calls = []

    def download(requested, **kwargs):
        history_calls.append((requested, kwargs))
        return pd.DataFrame({"Close": [50.0, 55.0], "Volume": [100, 200]})

    monkeypatch.setattr(market_data.yf, "download", download)
    quotes = market_data.fetch_quotes("us")

    assert len(calls) == 1
    assert [requested for requested, _ in history_calls] == [[missing]]
    assert history_calls[0][1]["threads"] is False
    assert [q.symbol for q in quotes] == symbols
    assert quotes[-1].price == 55
    assert quotes[0].price == 110


@pytest.mark.parametrize("bad", [
    {"regularMarketPrice": 0},
    {"regularMarketPrice": -10},
    {"regularMarketPrice": float("nan")},
    {"regularMarketPrice": float("inf")},
    {"currency": "KRW"},
    {"regularMarketPreviousClose": None},
])
def test_invalid_rows_cannot_displace_good_quotes(batch, monkeypatch, bad, caplog):
    _calls, payload = batch
    symbols = market_data.market_symbols("us")
    payload["quoteResponse"]["result"] = [
        *[quote_row(s) for s in symbols[1:]],
        quote_row(symbols[0], **bad),
        quote_row("NOT-IN-UNIVERSE"),
        None,
    ]
    monkeypatch.setattr(market_data.yf, "download", lambda *args, **kwargs: pd.DataFrame())

    with caplog.at_level(logging.WARNING, logger="app.services.market_data"):
        quotes = market_data.fetch_quotes("us")

    assert [q.symbol for q in quotes] == symbols[1:]
    assert "quotes_partial" in caplog.text
    assert "quote_batch_row_invalid" in caplog.text


def test_batch_error_falls_back_with_warning(batch, monkeypatch, caplog):
    _calls, payload = batch
    payload["quoteResponse"] = RuntimeError("provider unavailable")
    history_calls = []

    def download(symbols, **kwargs):
        history_calls.append(list(symbols))
        return pd.DataFrame({"Close": [50.0, 55.0], "Volume": [100, 200]})

    monkeypatch.setattr(market_data.yf, "download", download)
    with caplog.at_level(logging.WARNING, logger="app.services.market_data"):
        quotes = market_data.fetch_quotes("us")

    assert [q.symbol for q in quotes] == config.US_STOCKS
    assert history_calls == [[s] for s in config.US_STOCKS]
    assert "quote_batch_failed" in caplog.text


def test_failed_batch_is_asked_once_more_before_history(monkeypatch, caplog):
    """
    배치가 통째로 실패하면 배치를 한 번 더 묻는다 - 200종목을 순차로 받으면 예산 안에 하한 60%를 채우지 못한다.
    A failed batch is asked once more: 200 serial requests cannot reach the 60% floor within the budget.

    2026-12-31 운영에서 같은 엔드포인트가 잠깐 401을 돌려준 일을 재현한다 (yfinance의 자체 재시도 뒤에도 남은 실패).
    Reproduces the brief 401 this endpoint gave production on 2026-12-31, after yfinance's own retry.
    """
    calls, sleeps = [], []

    class FlakyData:
        def get_raw_json(self, url, params, timeout):
            calls.append(params["symbols"].split(","))
            if len(calls) == 1:
                raise RuntimeError("HTTP Error 401: ")
            return {"quoteResponse": {"result": [quote_row(s) for s in calls[-1]], "error": None}}

    monkeypatch.setattr(market_data, "YfData", FlakyData)
    monkeypatch.setattr(market_data.time, "sleep", sleeps.append)
    monkeypatch.setattr(market_data.yf, "download", lambda *a, **k: pytest.fail("the retry already returned every symbol"))

    with caplog.at_level(logging.WARNING, logger="app.services.market_data"):
        quotes = market_data.fetch_quotes("us")

    assert [q.symbol for q in quotes] == config.US_STOCKS
    assert calls == [config.US_STOCKS] * 2
    low, high = market_data.QUOTE_RETRY_BACKOFF
    assert len(sleeps) == 1 and low <= sleeps[0] <= high
    assert caplog.text.count("quote_batch_failed") == 1


def test_batch_is_not_retried_after_the_deadline(monkeypatch):
    """예산이 끝나면 배치도 다시 묻지 않는다 / Past the deadline the batch is not asked again."""
    calls, clock = [], {"t": 0.0}

    class SlowFailure:
        def get_raw_json(self, url, params, timeout):
            calls.append(timeout)
            clock["t"] += market_data.QUOTE_FETCH_DEADLINE_MAX
            raise RuntimeError("timed out")

    monkeypatch.setattr(market_data, "YfData", SlowFailure)
    monkeypatch.setattr(market_data, "_now", lambda: clock["t"])
    monkeypatch.setattr(market_data.time, "sleep", lambda _: pytest.fail("no backoff without budget left"))
    with pytest.raises(market_data.QuotesUnavailableError):
        market_data.fetch_quotes("us")
    assert len(calls) == 1


def test_batch_and_fallback_share_one_deadline(batch, monkeypatch, caplog):
    _calls, payload = batch
    symbols = config.US_STOCKS
    # A batch can return a useful partial at the deadline; no second budget is granted.
    payload["quoteResponse"]["result"] = [quote_row(s) for s in symbols[:-1]]
    times = iter([0.0, 0.0, 21.0])
    monkeypatch.setattr(market_data, "_now", lambda: next(times, 21.0))

    with caplog.at_level(logging.WARNING, logger="app.services.market_data"):
        quotes = market_data.fetch_quotes("us")

    assert [q.symbol for q in quotes] == symbols[:-1]
    assert "quotes_partial" in caplog.text


def test_low_batch_coverage_still_raises(batch, monkeypatch):
    _calls, payload = batch
    payload["quoteResponse"]["result"] = [quote_row(config.US_STOCKS[0])]
    monkeypatch.setattr(market_data.yf, "download", lambda *args, **kwargs: pd.DataFrame())

    with pytest.raises(market_data.QuotesUnavailableError):
        market_data.fetch_quotes("us")


def test_optional_bad_volume_and_cap_never_emit_nan_or_negative_numbers(batch):
    _calls, payload = batch
    payload["quoteResponse"]["result"] = [
        quote_row(s, regularMarketVolume=-1, marketCap=float("inf"))
        for s in config.US_STOCKS
    ]
    quotes = market_data.fetch_quotes("us")
    assert all(q.volume == 0 and q.market_cap is None for q in quotes)
