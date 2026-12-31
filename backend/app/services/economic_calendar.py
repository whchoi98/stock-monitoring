"""
경제지표 일정 서비스 - 미국·한국의 발표 일정과 결과 (Yahoo 캘린더).
Economic calendar service - US and Korean releases, scheduled and published (Yahoo's calendar).

`yf.Calendars`는 국가 필터가 없어 전 세계 일정(2주에 약 930건)을 받아야 한다. 같은 엔드포인트에 국가 조건을 넣어 직접 묻는다.
`yf.Calendars` has no country filter and would fetch the whole world (about 930 events a fortnight), so the same endpoint is
queried directly with a country condition.

동기 함수다 - 호출부에서 `asyncio.to_thread`로 감쌀 것 / Synchronous: wrap in `asyncio.to_thread`.
"""
from __future__ import annotations

from datetime import date, datetime, timezone
import json
import logging
import math
from typing import Any, Optional

from yfinance.data import YfData

from app.models import EconomicEvent

logger = logging.getLogger(__name__)

URL = "https://query1.finance.yahoo.com/v1/finance/visualization"
FIELDS = (
    "econ_release", "country_code", "startdatetime", "period",
    "after_release_actual", "consensus_estimate", "prior_release_actual",
)
COUNTRIES = ("US", "KR")
REQUEST_TIMEOUT = 10.0
PAGE_SIZE = 100   # Yahoo 상한 / Yahoo's cap
MAX_PAGES = 5

# 주요 지표: Yahoo 이름 -> (한국어 이름, 단위). 단위를 확실히 아는 것만 적는다.
# Major releases: Yahoo's name -> (Korean name, unit). A unit appears only where it is certain.
MAJOR: dict[str, dict[str, tuple[str, str]]] = {
    "US": {
        "FOMC Decision Fed Funds Tgt Rate": ("FOMC 기준금리 결정", "%"),
        "CPI YY, NSA": ("소비자물가지수 (전년 대비)", "%"),
        "CPI MM, SA": ("소비자물가지수 (전월 대비)", "%"),
        "Core CPI YY, NSA": ("근원 소비자물가지수 (전년 대비)", "%"),
        "Core CPI MM, SA": ("근원 소비자물가지수 (전월 대비)", "%"),
        "PCE Price Index YY": ("개인소비지출 물가 (전년 대비)", "%"),
        "Core PCE Price Index YY": ("근원 개인소비지출 물가 (전년 대비)", "%"),
        "Core PCE Price Index MM": ("근원 개인소비지출 물가 (전월 대비)", "%"),
        "PPI Final Demand YY": ("생산자물가지수 (전년 대비)", "%"),
        "PPI Final Demand MM": ("생산자물가지수 (전월 대비)", "%"),
        "Non-Farm Payrolls": ("비농업 고용", "천 명"),
        "Unemployment Rate": ("실업률", "%"),
        "Average Earnings MM": ("평균 시간당 임금 (전월 대비)", "%"),
        "ADP National Employment": ("ADP 민간 고용", "천 명"),
        "Initial Jobless Clm": ("신규 실업수당 청구", "천 명"),
        "GDP Advance": ("국내총생산 속보치 (연율)", "%"),
        "GDP 2nd Estimate": ("국내총생산 수정치 (연율)", "%"),
        "GDP Final": ("국내총생산 확정치 (연율)", "%"),
        "Retail Sales MM": ("소매판매 (전월 대비)", "%"),
        "Industrial Production MM": ("산업생산 (전월 대비)", "%"),
        "Durable Goods": ("내구재 주문 (전월 대비)", "%"),
        "ISM Manufacturing PMI": ("ISM 제조업 지수", ""),
        "ISM N-Mfg PMI": ("ISM 서비스업 지수", ""),
        "Consumer Confidence": ("소비자신뢰지수", ""),
        "U Mich Sentiment Prelim": ("미시간대 소비심리 예비치", ""),
        "U Mich Sentiment Final": ("미시간대 소비심리 확정치", ""),
        "Housing Starts Number": ("주택 착공", "백만 채"),
        "Existing Home Sales": ("기존주택 판매", "백만 채"),
    },
    "KR": {
        "Bank of Korea Base Rate": ("한국은행 기준금리 결정", "%"),
        "CPI Growth YY": ("소비자물가지수 (전년 대비)", "%"),
        "CPI Growth MM": ("소비자물가지수 (전월 대비)", "%"),
        "PPI Growth YY": ("생산자물가지수 (전년 대비)", "%"),
        "GDP Growth YY Advance": ("국내총생산 속보치 (전년 대비)", "%"),
        "GDP Growth QQ Advance": ("국내총생산 속보치 (전기 대비)", "%"),
        "GDP Growth YY Revised": ("국내총생산 수정치 (전년 대비)", "%"),
        "GDP Growth QQ Revised": ("국내총생산 수정치 (전기 대비)", "%"),
        "Export Growth Prelim": ("수출 (전년 대비)", "%"),
        "Import Growth Prelim": ("수입 (전년 대비)", "%"),
        "Trade Balance Prelim": ("무역수지", "십억 달러"),
        "Current Account Bal NSA": ("경상수지", "십억 달러"),
        "Industrial Output YY": ("산업생산 (전년 대비)", "%"),
        "Unemployment Rate": ("실업률", "%"),
        "Consumer Sentiment Ind": ("소비자심리지수", ""),
    },
}


def _warn(event: str, **fields: Any) -> None:
    logger.warning(json.dumps({"event": event, **fields}, default=str, ensure_ascii=False))


def _number(value: Any) -> Optional[float]:
    """Yahoo는 숫자를 문자열로 준다 / Yahoo sends the figures as strings."""
    try:
        number = float(value)
    except (TypeError, ValueError):
        return None
    return number if math.isfinite(number) else None


def _query(start: date, end: date) -> dict:
    def condition(operator: str, *operands: Any) -> dict:
        return {"operator": operator, "operands": list(operands)}

    return condition(
        "AND",
        condition("GTE", "startdatetime", start.isoformat()),
        condition("LTE", "startdatetime", end.isoformat()),
        condition("OR", *(condition("EQ", "country_code", country) for country in COUNTRIES)),
    )


def _page(query: dict, offset: int) -> list:
    response = YfData().post(
        URL,
        body={
            "entityIdType": "economic_event",
            "sortField": "startdatetime",
            "sortType": "ASC",
            "includeFields": list(FIELDS),
            "size": PAGE_SIZE,
            "offset": offset,
            "query": query,
        },
        params={"lang": "en-US", "region": "US"},
        timeout=REQUEST_TIMEOUT,
    )
    response.raise_for_status()
    finance = response.json()["finance"]
    if finance.get("error"):
        raise ValueError("economic calendar returned an error")
    rows = finance["result"][0]["documents"][0]["rows"]
    if not isinstance(rows, list):
        raise ValueError("invalid economic calendar response")
    return rows


def _parse(row: Any) -> Optional[EconomicEvent]:
    """한 행 → 일정, 다른 나라면 None / One row to an event; None for another country."""
    raw_name, country, at, period, actual, expected, previous = row
    if country not in COUNTRIES:
        return None
    # 이름 끝의 별표는 Yahoo의 각주 표시다 / The trailing asterisk is Yahoo's footnote mark
    name = raw_name.rstrip(" *")
    when = datetime.fromisoformat(at).astimezone(timezone.utc)
    name_ko, unit = MAJOR[country].get(name, (None, ""))
    return EconomicEvent(
        name=name,
        name_ko=name_ko,
        country=country,
        at=when.isoformat(),
        period=period if isinstance(period, str) and period != "N/A" else "",
        unit=unit,
        actual=_number(actual),
        expected=_number(expected),
        previous=_number(previous),
        major=name_ko is not None,
    )


def _merge_repeats(events: list[EconomicEvent]) -> list[EconomicEvent]:
    """
    같은 발표가 여러 날에 있으면 첫 날짜만 남기고 미확정으로 표시 / Keep the first date of a repeated release, marked unconfirmed.

    대상 기간이 없는 주간 지표는 매주 다른 발표이므로 합치지 않는다.
    A weekly release has no period and is a different one each week, so it is never merged.
    """
    merged: list[EconomicEvent] = []
    seen: dict[tuple[str, str, str], EconomicEvent] = {}
    for event in events:
        key = (event.country, event.name, event.period)
        if event.period and key in seen:
            seen[key].unconfirmed = True
            continue
        seen[key] = event
        merged.append(event)
    return merged


def fetch_events(start: date, end: date) -> list[EconomicEvent]:
    """
    기간 안의 미국·한국 발표 일정 (시간순) / US and Korean releases in the window, by time.

    `MAX_PAGES`를 넘으면 경고하고 받은 만큼만 돌려준다 / Past `MAX_PAGES` it warns and returns what it has.

    Raises:
        Exception: 요청 실패나 형식 오류 - 빈 일정으로 위장하지 않는다 / on any failure; never a fake empty calendar.
    """
    query = _query(start, end)
    rows: list = []
    for page in range(MAX_PAGES):
        batch = _page(query, page * PAGE_SIZE)
        rows.extend(batch)
        if len(batch) < PAGE_SIZE:
            break
    else:
        _warn("economic_calendar_truncated", rows=len(rows), pages=MAX_PAGES)

    events: list[EconomicEvent] = []
    for row in rows:
        try:
            event = _parse(row)
        except (TypeError, ValueError, AttributeError) as exc:
            _warn("economic_event_invalid", error=str(exc))
            continue
        if event is not None:
            events.append(event)
    return _merge_repeats(sorted(events, key=lambda event: event.at))
