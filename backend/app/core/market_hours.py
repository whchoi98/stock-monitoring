"""
Market hours detection for the KRX and US exchanges: DST, exchange holidays and early closes.

Sessions come from `exchange_calendars` (XKRX, XNYS). Both calendars are built when this module is imported
(about a second in total), because building them on first use would block the event loop.
"""
import json
import logging
from datetime import date, datetime, time
from functools import lru_cache
from typing import Optional, Tuple
from zoneinfo import ZoneInfo

import exchange_calendars

logger = logging.getLogger(__name__)

KST = ZoneInfo("Asia/Seoul")
NY = ZoneInfo("America/New_York")

# Starts before 2026 because dates earlier than the first session count as out of range (Jan 1 is a holiday), and
# runs through the end of next year so a process has at least twelve months of known sessions.
_CALENDAR_RANGE = {"start": "2025-12-01", "end": f"{date.today().year + 1}-12-31"}
_CALENDARS = {name: exchange_calendars.get_calendar(name, **_CALENDAR_RANGE) for name in ("XKRX", "XNYS")}


@lru_cache(maxsize=64)
def _session(name: str, day: date, start: time, end: time, tz: ZoneInfo) -> Optional[Tuple[datetime, datetime]]:
    """
    Open and close of one exchange on one local date, or None when it does not trade that day.

    A date outside the calendar falls back to the regular clock hours (weekdays, `start` to `end`) with a
    warning; the cache keeps that to one line per date.
    """
    calendar = _CALENDARS[name]
    try:
        if not calendar.is_session(day.isoformat()):
            return None
        return (
            calendar.session_open(day.isoformat()).to_pydatetime(),
            calendar.session_close(day.isoformat()).to_pydatetime(),
        )
    except ValueError as exc:
        logger.warning(json.dumps({
            "event": "market_calendar_unavailable", "exchange": name, "day": day.isoformat(), "error": str(exc),
        }))
    if day.weekday() >= 5:
        return None
    return datetime.combine(day, start, tz), datetime.combine(day, end, tz)


def _is_open(now: datetime, name: str, start: time, end: time, tz: ZoneInfo) -> bool:
    session = _session(name, now.astimezone(tz).date(), start, end, tz)
    return session is not None and session[0] <= now <= session[1]


def is_kr_market_open(now: datetime) -> bool:
    return _is_open(now, "XKRX", time(9, 0), time(15, 30), KST)


def is_us_market_open(now: datetime) -> bool:
    return _is_open(now, "XNYS", time(9, 30), time(16, 0), NY)


def any_market_open(now: datetime) -> bool:
    return is_kr_market_open(now) or is_us_market_open(now)


def refresh_interval(now: datetime) -> int:
    return 45 if any_market_open(now) else 600
