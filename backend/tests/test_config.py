"""
설정 검증 테스트 / Configuration validation tests.
"""
from pathlib import Path
import re

import pytest

from app.core import config


@pytest.mark.parametrize(("market", "count"), [("US", 200), ("KR", 200)])
def test_universe_has_the_documented_number_of_unique_symbols(market: str, count: int) -> None:
    """시장별 고유 종목 수 / Each market contains exactly the documented number of distinct securities."""
    symbols = getattr(config, f"{market}_STOCKS")
    assert len(symbols) == count
    assert len(set(symbols)) == count


def test_smoke_script_expects_the_configured_row_counts() -> None:
    """배포 후 스모크가 기대하는 행 수는 목록과 같다 / The post-deploy smoke test expects the configured row counts."""
    script = (Path(__file__).parents[2] / "scripts" / "smoke.sh").read_text(encoding="utf-8")
    assert f'{{"us": {len(config.US_STOCKS)}, "kr": {len(config.KR_STOCKS)}}}[market]' in script


def test_existing_companies_keep_their_order() -> None:
    """기존 50개 회사의 순서는 접미사 정정 후에도 유지 / Preserve the original company order."""
    assert config.US_STOCKS[:50] == [
        "AAPL", "MSFT", "GOOGL", "AMZN", "NVDA",
        "META", "TSLA", "BRK-B", "JPM", "V",
        "JNJ", "UNH", "WMT", "MA", "PG",
        "HD", "XOM", "CVX", "LLY", "ABBV",
        "PFE", "KO", "PEP", "MRK", "COST",
        "AVGO", "AMD", "ORCL", "CRM", "NFLX",
        "ADBE", "CSCO", "ACN", "TXN", "INTC",
        "QCOM", "INTU", "AMAT", "BKNG", "ISRG",
        "MDLZ", "ADP", "REGN", "VRTX", "GILD",
        "PANW", "LRCX", "MU", "KLAC", "SNPS",
    ]
    assert [symbol[:6] for symbol in config.KR_STOCKS[:50]] == [
        "005930", "000660", "373220", "005380", "000270",
        "207940", "006400", "035420", "035720", "005490",
        "068270", "028260", "105560", "055550", "012330",
        "066570", "003670", "051910", "096770", "034730",
        "000810", "003550", "032830", "009150", "086790",
        "010130", "033780", "011200", "247540", "377300",
        "030200", "017670", "018260", "036570", "316140",
        "003490", "034020", "011170", "024110", "010950",
        "006800", "004020", "000720", "002790", "138040",
        "259960", "326030", "323410", "361610", "352820",
    ]


def test_kr_symbols_have_suffix():
    """한국 종목이 .KS 또는 .KQ 접미사를 가지고 있는지 검증 / Verify KR stocks have .KS or .KQ suffix."""
    assert all(s.endswith((".KS", ".KQ")) for s in config.KR_STOCKS), \
        "All KR stocks must end with .KS or .KQ"
    assert "005930.KS" in config.KR_STOCKS, \
        "Samsung Electronics (005930) should have .KS suffix"
    assert "247540.KQ" in config.KR_STOCKS, \
        "Ecopro BM (247540) should have .KQ suffix"
    # 2025년부터 새 상장 코드에는 영문자가 들어간다 (0126Z0) / Codes listed since 2025 may carry a letter (0126Z0)
    assert all(re.fullmatch(r"\d{4}[0-9A-Z]\d\.K[SQ]", s) for s in config.KR_STOCKS)
    assert len({s[:6] for s in config.KR_STOCKS}) == 200


@pytest.mark.parametrize("market", ["US", "KR"])
def test_market_metadata_covers_exact_universe(market: str) -> None:
    """누락·별칭 잔여 키·빈 이름을 검출 / Reject missing metadata, stale alias keys, and blank names."""
    symbols = set(getattr(config, f"{market}_STOCKS"))
    names = getattr(config, f"{market}_STOCK_NAMES")
    korean_names = getattr(config, f"{market}_STOCK_NAMES_KO")
    sectors = getattr(config, f"{market}_STOCK_SECTORS")
    for mapping in (names, korean_names, sectors):
        assert set(mapping) == symbols
        assert all(isinstance(value, str) and value.strip() == value and value for value in mapping.values())
    assert len(set(names.values())) == len(symbols)
    assert set(sectors.values()) <= config.SECTOR_INDICATOR_MAP.keys()


def test_names_and_sectors_cover_universe() -> None:
    """합친 메타데이터에도 고유 400개만 포함 / Combined metadata contains exactly the 400 canonical symbols."""
    all_stocks = set(config.US_STOCKS + config.KR_STOCKS)
    assert len(all_stocks) == 400
    assert set(config.STOCK_NAMES) == all_stocks
    assert set(config.STOCK_SECTORS) == all_stocks
    assert set(config.STOCK_SECTORS.values()) <= config.SECTOR_INDICATOR_MAP.keys()


def test_korean_names_cover_universe():
    """
    모든 종목에 한글명 후보가 있고, 내보내는 `STOCK_NAMES_KO`에는 한글 음절이 있는 이름만 남는다.
    Every stock has a Korean-name candidate; the exported `STOCK_NAMES_KO` keeps only names that contain Hangul.
    """
    candidates = {**config.US_STOCK_NAMES_KO, **config.KR_STOCK_NAMES_KO}
    assert set(candidates) == set(config.US_STOCKS + config.KR_STOCKS)
    for symbol in config.US_STOCKS + config.KR_STOCKS:
        assert symbol in candidates, f"Stock {symbol} missing a Korean-name candidate"
        assert candidates[symbol].strip(), f"Stock {symbol} has a blank Korean name"
    assert config.STOCK_NAMES_KO["005930.KS"] == "삼성전자"
    assert config.STOCK_NAMES_KO["247540.KQ"] == "에코프로비엠"
    assert config.STOCK_NAMES_KO["AAPL"] == "애플"
    # 라틴 폴백(KT, LG, KLA…)은 영문명과 중복이라 내보내지 않는다 — 검색은 영문명으로 이미 맞는다
    # Latin fallbacks (KT, LG, KLA…) would duplicate the Latin name and are not exported; search already matches by name
    for symbol in ("030200.KS", "003550.KS", "KLAC", "AMD"):
        assert symbol not in config.STOCK_NAMES_KO, f"{symbol} has no Hangul and must not be exported"
    assert all(any("\uac00" <= ch <= "\ud7a3" for ch in name) for name in config.STOCK_NAMES_KO.values())
    assert set(config.STOCK_NAMES_KO) == {
        symbol for symbol, name in candidates.items()
        if any("\uac00" <= ch <= "\ud7a3" for ch in name)
    }


@pytest.mark.parametrize(
    ("symbol", "name", "name_ko", "sector"),
    [
        ("ANT", "Anthropic, PBC", "앤트로픽", "Technology"),
        ("SPCX", "Space Exploration Technologies Corp.", "스페이스X", "Industrial"),
        ("WELL", "Welltower Inc.", "웰타워", "Real Estate"),
        ("BNY", "The Bank of New York Mellon Corporation", "뱅크 오브 뉴욕 멜론", "Financial"),
        # 이름이 비슷한 다른 회사 / Distinct issuers with similar names
        ("BN", "Brookfield Corporation Ltd.", "브룩필드", "Financial"),
        ("BAM", "Brookfield Asset Management Ltd.", "브룩필드 자산운용", "Financial"),
        ("0126Z0.KS", "Samsung Epis Holdings Co., Ltd.", "삼성에피스홀딩스", "Holding"),
        ("319660.KQ", "PSK Inc.", "피에스케이", "Semiconductor"),
        ("031980.KQ", "PSK Holdings Inc.", "피에스케이홀딩스", "Semiconductor"),
        ("028300.KQ", "HLB Co., Ltd.", "HLB", "Bio"),
        ("003490.KS", "Korean Air Lines Co., Ltd.", "대한항공", "Airlines"),
        ("002790.KS", "AMOREPACIFIC Holdings Corporation", "아모레퍼시픽홀딩스", "Holding"),
        ("352820.KS", "HYBE Co., Ltd.", "하이브", "Entertainment"),
        ("036570.KS", "NC Corporation", "엔씨", "Gaming"),
        (
            "009540.KS",
            "HD Korea Shipbuilding & Offshore Engineering Co., Ltd.",
            "HD한국조선해양",
            "Shipbuilding",
        ),
        ("090430.KS", "Amorepacific Corporation", "아모레퍼시픽", "Cosmetics"),
        (
            "079550.KS",
            "LIG Defense & Aerospace Co., Ltd.",
            "LIG디펜스앤에어로스페이스",
            "Industrial",
        ),
    ],
)
def test_correct_company_identities(
    symbol: str, name: str, name_ko: str, sector: str,
) -> None:
    """항공·조선, 지주사·화장품 구분 및 현 사명 / Distinguish issuers and keep current company names."""
    assert config.STOCK_NAMES.get(symbol) == name
    # 한글이 없는 이름은 내보내지 않는다 / A name without Hangul is not exported
    assert config.STOCK_NAMES_KO.get(symbol, name_ko if name_ko.isascii() else None) == name_ko
    assert config.STOCK_SECTORS.get(symbol) == sector


def test_legacy_symbol_aliases_point_to_canonical_kospi_symbols() -> None:
    """옛 .KQ 링크 다섯 개만 실제 .KS 종목으로 연결 / Expose the five old suffixes for parent integration."""
    expected = {
        "259960.KQ": "259960.KS",
        "326030.KQ": "326030.KS",
        "323410.KQ": "323410.KS",
        "361610.KQ": "361610.KS",
        "352820.KQ": "352820.KS",
    }
    assert getattr(config, "LEGACY_SYMBOL_ALIASES", None) == expected
    for old, canonical in expected.items():
        assert old not in config.KR_STOCKS
        assert canonical in config.KR_STOCKS
        for mapping in (config.STOCK_NAMES, config.STOCK_NAMES_KO, config.STOCK_SECTORS):
            assert old not in mapping
            assert canonical in mapping


@pytest.mark.parametrize(
    ("symbol", "sector"),
    [
        ("NEE", "Utilities"), ("DUK", "Utilities"), ("SO", "Utilities"),
        ("UNP", "Transportation"), ("UPS", "Transportation"), ("UBER", "Transportation"),
        ("086280.KS", "Transportation"),
        ("CEG", "Utilities"), ("015760.KS", "Utilities"), ("FDX", "Transportation"),
        ("PLD", "Real Estate"), ("AMT", "Real Estate"),
    ],
)
def test_transport_and_utility_sectors_are_supported(symbol: str, sector: str) -> None:
    """운송·전력·부동산 업종이 의미 있는 지표에 연결 / Transport, utility and real-estate companies have supported sectors."""
    assert config.STOCK_SECTORS.get(symbol) == sector
    assert config.SECTOR_INDICATOR_MAP.get(sector)
    indicators = config.INDICATORS.keys() | config.US_INDICES.keys() | config.KR_INDICES.keys()
    assert set(config.SECTOR_INDICATOR_MAP[sector]) <= indicators


def test_constants_present():
    """모든 필수 상수가 설정되어 있는지 검증 / Verify all required constants are present."""
    assert hasattr(config, "REFRESH_INTERVAL"), "REFRESH_INTERVAL not found"
    assert config.REFRESH_INTERVAL == 45, "REFRESH_INTERVAL should be 45"

    assert hasattr(config, "NEWS_REFRESH_INTERVAL"), "NEWS_REFRESH_INTERVAL not found"
    assert config.NEWS_REFRESH_INTERVAL == 120, "NEWS_REFRESH_INTERVAL should be 120"

    assert hasattr(config, "CLOSED_REFRESH_INTERVAL"), "CLOSED_REFRESH_INTERVAL not found"
    assert config.CLOSED_REFRESH_INTERVAL == 600, "CLOSED_REFRESH_INTERVAL should be 600"

    assert hasattr(config, "CHART_TTL"), "CHART_TTL not found"
    assert isinstance(config.CHART_TTL, dict), "CHART_TTL should be a dict"
    assert config.CHART_TTL["1w"] == 600, "1w TTL should be 600"
    assert config.CHART_TTL["1m"] == 3600, "1m TTL should be 3600"

    assert hasattr(config, "FUNDAMENTALS_TTL"), "FUNDAMENTALS_TTL not found"
    assert config.FUNDAMENTALS_TTL == 43200, "FUNDAMENTALS_TTL should be 43200"

    assert hasattr(config, "AI_TTL"), "AI_TTL not found"
    assert config.AI_TTL == 21600, "AI_TTL should be 21600"

    assert hasattr(config, "L2_TTL"), "L2_TTL not found"
    assert config.L2_TTL == 86400, "L2_TTL should be 86400"

    assert hasattr(config, "AI_RATE_PER_MIN"), "AI_RATE_PER_MIN not found"
    assert config.AI_RATE_PER_MIN == 3, "AI_RATE_PER_MIN should be 3"

    assert hasattr(config, "AI_GLOBAL_CONCURRENCY"), "AI_GLOBAL_CONCURRENCY not found"
    assert config.AI_GLOBAL_CONCURRENCY == 2, "AI_GLOBAL_CONCURRENCY should be 2"


def test_indices_defined():
    """지수 설정이 정의되어 있는지 검증 / Verify indices are defined."""
    assert len(config.US_INDICES) > 0, "US_INDICES should not be empty"
    assert "^GSPC" in config.US_INDICES, "^GSPC (S&P 500) should be in US_INDICES"

    assert len(config.KR_INDICES) > 0, "KR_INDICES should not be empty"
    assert "^KS11" in config.KR_INDICES, "^KS11 (KOSPI) should be in KR_INDICES"


def test_indicators_and_feeds_defined():
    """경제 지표와 뉴스 피드가 정의되어 있는지 검증 / Verify indicators and news feeds are defined."""
    assert len(config.INDICATORS) > 0, "INDICATORS should not be empty"
    assert len(config.SECTOR_INDICATOR_MAP) > 0, "SECTOR_INDICATOR_MAP should not be empty"
    assert len(config.NEWS_FEEDS) > 0, "NEWS_FEEDS should not be empty"


def test_kosdaq_symbols_correctly_tagged():
    """KOSDAQ 종목이 올바르게 .KQ로 태그되어 있는지 검증 / Verify KOSDAQ symbols are correctly tagged with .KQ."""
    # 한국투자증권 공식 종목 마스터(2026-09-12, 추가분 2026-12-30)로 독립 검증 / Independently verified against the KIS master.
    kosdaq_codes = {
        "247540", "145020", "196170", "141080", "214150", "214450",
        "086520", "348370", "058470", "039030", "240810", "403870",
        "277810", "036930", "000250", "310210", "108490", "053800",
        "222800", "028300", "031980", "298380", "226950", "087010",
        "437730", "140410", "058610", "218410", "319660", "095340",
        "030530", "178320", "010170", "319400", "041510",
    }
    assert {s[:6] for s in config.KR_STOCKS if s.endswith(".KQ")} == kosdaq_codes

    for symbol in config.KR_STOCKS:
        code = symbol.split(".")[0]
        suffix = symbol.split(".")[1]

        if code in kosdaq_codes:
            assert suffix == "KQ", f"KOSDAQ code {code} should have .KQ suffix, got .{suffix}"
        else:
            assert suffix == "KS", f"KOSPI code {code} should have .KS suffix, got .{suffix}"


def test_environment_variables():
    """환경 변수 기본값이 설정되어 있는지 검증 / Verify environment variables have defaults."""
    assert hasattr(config, "CACHE_TABLE"), "CACHE_TABLE not found"
    assert config.CACHE_TABLE == "stock-monitoring-cache", \
        f"CACHE_TABLE default should be 'stock-monitoring-cache', got '{config.CACHE_TABLE}'"

    # `global.` 접두사가 계약이다 — `ap-northeast-2`에 `us.` sonnet-5-6 프로필이 없어서 기본값을 그것으로
    # 되돌리면 AI 두 엔드포인트가 ValidationException으로 죽는다 (2026-12-26 확인).
    # The `global.` prefix is the contract: `ap-northeast-2` has no `us.` sonnet-5-6 profile, so reverting the
    # default would kill both AI endpoints with a ValidationException (verified 2026-12-26).
    assert hasattr(config, "BEDROCK_MODEL_ID"), "BEDROCK_MODEL_ID not found"
    assert config.BEDROCK_MODEL_ID == "global.anthropic.claude-sonnet-5-6", \
        f"BEDROCK_MODEL_ID default incorrect, got '{config.BEDROCK_MODEL_ID}'"

    assert hasattr(config, "BEDROCK_REGION"), "BEDROCK_REGION not found"
    assert config.BEDROCK_REGION == "ap-northeast-2", \
        f"BEDROCK_REGION default should be 'ap-northeast-2', got '{config.BEDROCK_REGION}'"
