"""
경제지표 일정 테스트 - 미국·한국만, 주요 지표는 한국어 이름, 페이지 상한.
Economic calendar tests - US and Korea only, Korean names for the major releases, a bounded page count.
"""
from __future__ import annotations

from datetime import date
import logging

import pytest

from app.services import economic_calendar

COLUMNS = [{"id": name} for name in (
    "econ_release", "country_code", "startdatetime", "period",
    "after_release_actual", "consensus_estimate", "prior_release_actual",
)]


class FakeResponse:
    def __init__(self, payload, status=200):
        self.payload, self.status = payload, status

    def raise_for_status(self):
        if self.status >= 400:
            raise RuntimeError(f"HTTP {self.status}")

    def json(self):
        return self.payload


@pytest.fixture
def yahoo(monkeypatch):
    calls: list = []
    box = {"pages": [[]], "status": 200, "payload": None}

    class FakeData:
        def post(self, url, body, params, timeout):
            calls.append(body)
            if box["payload"] is not None:
                return FakeResponse(box["payload"], box["status"])
            page = box["pages"][body["offset"] // body["size"]]
            return FakeResponse({"finance": {"error": None, "result": [{"documents": [{"columns": COLUMNS, "rows": page}]}]}}, box["status"])

    monkeypatch.setattr(economic_calendar, "YfData", FakeData)
    return calls, box


def row(name, country="US", at="2027-01-08T13:30:00.000Z", period="Dec", actual=None, expected=None, previous="4"):
    return [name, country, at, period, actual, expected, previous]


def fetch():
    return economic_calendar.fetch_events(date(2026, 12, 28), date(2027, 1, 21))


def test_major_releases_get_a_korean_name_and_unit(yahoo):
    calls, box = yahoo
    box["pages"] = [[row("Unemployment Rate"), row("CPI Growth YY", "KR", actual="2.1"), row("Philly Fed Capex Index*")]]

    events = fetch()

    assert calls[0]["query"]["operands"][0]["operands"] == ["startdatetime", "2026-12-28"]
    assert [(e.name, e.name_ko, e.major, e.unit) for e in events] == [
        ("Unemployment Rate", "실업률", True, "%"),
        ("CPI Growth YY", "소비자물가지수 (전년 대비)", True, "%"),
        ("Philly Fed Capex Index", None, False, ""),
    ]
    assert events[0].at == "2027-01-08T13:30:00+00:00"
    assert (events[0].actual, events[0].previous, events[1].actual) == (None, 4.0, 2.1)


@pytest.mark.parametrize(("country", "name", "unit"), [
    ("US", "Housing Starts Number", "백만 채"),
    ("US", "Existing Home Sales", "백만 채"),
    ("KR", "Trade Balance Prelim", "십억 달러"),
    ("KR", "Current Account Bal NSA", "십억 달러"),
    ("US", "ISM Manufacturing PMI", ""),
])
def test_amounts_carry_their_scale_and_indices_carry_none(yahoo, country, name, unit):
    _calls, box = yahoo
    box["pages"] = [[row(name, country)]]
    assert [e.unit for e in fetch()] == [unit]


def test_reads_every_page_and_sorts_by_time(yahoo):
    calls, box = yahoo
    late = row("Late", at="2027-01-20T00:00:00.000Z")
    box["pages"] = [[[f"Late {n}", *late[1:]] for n in range(100)], [row("Early", at="2027-01-01T00:00:00.000Z")]]
    events = fetch()
    assert [body["offset"] for body in calls] == [0, 100]
    assert len(events) == 101
    assert events[0].name == "Early"


def test_page_count_is_bounded_and_the_cut_is_logged(yahoo, caplog):
    calls, box = yahoo
    box["pages"] = [[row("Event")] * 100] * 20
    with caplog.at_level(logging.WARNING, logger="app.services.economic_calendar"):
        fetch()
    assert len(calls) == economic_calendar.MAX_PAGES
    assert "economic_calendar_truncated" in caplog.text


def test_bad_rows_are_skipped_and_other_countries_ignored(yahoo, caplog):
    _calls, box = yahoo
    box["pages"] = [[row("Unemployment Rate"), row("Broken", at="soon"), None, row("CPI YY*", "SA"), row("GDP Final", previous="n/a")]]
    with caplog.at_level(logging.WARNING, logger="app.services.economic_calendar"):
        events = fetch()
    assert [e.name for e in events] == ["Unemployment Rate", "GDP Final"]
    assert events[1].previous is None
    assert "economic_event_invalid" in caplog.text


def test_a_release_listed_on_several_days_becomes_one_unconfirmed_event(yahoo):
    """
    Yahoo는 날짜가 확정되지 않은 발표를 며칠에 걸쳐 되풀이한다. 기간이 없는 주간 지표는 합치지 않는다.
    Yahoo repeats a release across days while its date is open. Weekly releases carry no period and stay separate.
    """
    _calls, box = yahoo
    box["pages"] = [[
        *(row("GDP Growth YY Advance", "KR", at=f"2027-01-{day}T00:00:00.000Z", period="Q4") for day in (18, 19, 20)),
        row("Initial Jobless Clm *", at="2027-01-07T13:30:00.000Z", period="N/A"),
        row("Initial Jobless Clm *", at="2027-01-14T13:30:00.000Z", period="N/A"),
        row("Unemployment Rate"),
    ]]
    events = fetch()
    growth = [e for e in events if e.country == "KR"]
    assert [(e.at[:10], e.unconfirmed) for e in growth] == [("2027-01-18", True)]
    assert [e.unconfirmed for e in events if e.name == "Initial Jobless Clm"] == [False, False]
    assert next(e for e in events if e.name == "Unemployment Rate").unconfirmed is False


@pytest.mark.parametrize("payload,status", [
    ({"finance": {"error": {"code": "x"}, "result": None}}, 200),
    ({"unexpected": True}, 200),
    ({}, 500),
])
def test_provider_errors_raise(yahoo, payload, status):
    _calls, box = yahoo
    box["payload"], box["status"] = payload, status
    with pytest.raises(Exception):
        fetch()
