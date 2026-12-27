import logging
from datetime import datetime
from zoneinfo import ZoneInfo

import pytest

from app.core.market_hours import is_kr_market_open, is_us_market_open, refresh_interval

KST = ZoneInfo("Asia/Seoul")

def test_kr_open_weekday_10am():
    assert is_kr_market_open(datetime(2026, 8, 3, 10, 0, tzinfo=KST))  # 월요일

def test_kr_closed_weekend_and_evening():
    assert not is_kr_market_open(datetime(2026, 8, 1, 10, 0, tzinfo=KST))  # 토요일
    assert not is_kr_market_open(datetime(2026, 8, 3, 15, 31, tzinfo=KST))

def test_us_open_handles_dst():
    # 2026-08-03 10:00 ET(EDT) = 23:00 KST → 미국 장중
    assert is_us_market_open(datetime(2026, 8, 3, 23, 0, tzinfo=KST))
    # 겨울(EST): 2026-01-05 10:00 ET = 2026-01-06 00:00 KST
    assert is_us_market_open(datetime(2026, 1, 6, 0, 0, tzinfo=KST))

def test_refresh_interval():
    assert refresh_interval(datetime(2026, 8, 3, 10, 0, tzinfo=KST)) == 45
    assert refresh_interval(datetime(2026, 8, 2, 3, 0, tzinfo=KST)) == 600  # Sunday 03:00 KST = Saturday 14:00 EDT, both markets closed


NY = ZoneInfo("America/New_York")


@pytest.mark.parametrize("day", [
    (2026, 1, 1),    # 신정 / New Year
    (2026, 9, 25),   # 추석 / Chuseok
    (2026, 12, 25),  # 성탄절 / Christmas
    (2026, 12, 31),  # 연말 휴장 / Year-end closing day
])
def test_kr_closed_on_exchange_holidays(day):
    """평일이어도 KRX 휴장일은 장중이 아니다 / A weekday KRX holiday is not open."""
    assert not is_kr_market_open(datetime(*day, 10, 0, tzinfo=KST))


def test_us_closed_on_exchange_holidays():
    """평일 NYSE 휴장일 (추수감사절, 성탄절) / Weekday NYSE holidays (Thanksgiving, Christmas)."""
    assert not is_us_market_open(datetime(2026, 11, 26, 11, 0, tzinfo=NY))
    assert not is_us_market_open(datetime(2026, 12, 25, 11, 0, tzinfo=NY))


def test_us_early_close():
    """성탄 전야는 13시에 마감한다 / Christmas Eve closes at 13:00 ET."""
    assert is_us_market_open(datetime(2026, 12, 24, 12, 59, tzinfo=NY))
    assert not is_us_market_open(datetime(2026, 12, 24, 13, 1, tzinfo=NY))


def test_holiday_uses_the_closed_refresh_interval():
    """두 시장이 모두 쉬는 날은 휴장 주기로 갱신한다 / A day both markets are closed uses the closed interval."""
    assert refresh_interval(datetime(2026, 12, 25, 10, 0, tzinfo=KST)) == 600
    assert refresh_interval(datetime(2026, 12, 25, 11, 0, tzinfo=NY)) == 600


def test_dates_outside_the_calendar_fall_back_to_clock_hours(caplog):
    """달력 범위 밖 날짜는 요일·시각 규칙으로 판정하고 경고한다 / Out-of-range dates use clock hours, with a warning."""
    with caplog.at_level(logging.WARNING, logger="app.core.market_hours"):
        assert is_kr_market_open(datetime(2019, 8, 5, 10, 0, tzinfo=KST))       # 월요일 / Monday
        assert not is_kr_market_open(datetime(2019, 8, 3, 10, 0, tzinfo=KST))   # 토요일 / Saturday
    assert "market_calendar_unavailable" in caplog.text
