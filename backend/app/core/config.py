"""
애플리케이션 설정 파일 - 주식 심볼, 지수, 경제 지표, 뉴스 피드 등 전역 설정 정의
Application configuration - defines stock symbols, indices, economic indicators, news feeds, and global settings.
"""
from __future__ import annotations

import os
from datetime import datetime, timezone

# 주식 데이터 갱신 주기 (초) / Stock data refresh interval (seconds)
REFRESH_INTERVAL = 45  # seconds
# 뉴스 데이터 갱신 주기 (초) / News data refresh interval (seconds)
NEWS_REFRESH_INTERVAL = 120  # seconds
# 장 마감 후 갱신 주기 (초) / Refresh interval after market close (seconds)
CLOSED_REFRESH_INTERVAL = 600  # seconds

# 미국 시장 주요 지수 (심볼: 이름) / US market major indices (symbol: name)
US_INDICES = {
    "^GSPC": "S&P 500",
    "^IXIC": "NASDAQ",
    "^DJI": "DOW",
}

# 한국 시장 주요 지수 (yfinance 심볼) / KR market major indices (yfinance symbols)
KR_INDICES = {
    "^KS11": "KOSPI",
    "^KQ11": "KOSDAQ",
}

# 미국 주요 기업 101개 선정 목록 (실시간 시총 순위 아님) / 101 curated US-listed companies, not a live cap ranking.
# 선정 기준·검증 출처 / Selection policy and verification: docs/reference/stock-universe.md (2026-09-13).
US_STOCKS = [
    "AAPL", "MSFT", "GOOGL", "AMZN", "NVDA",
    "META", "TSLA", "BRK-B", "JPM", "V",
    "JNJ", "UNH", "WMT", "MA", "PG",
    "HD", "XOM", "CVX", "LLY", "ABBV",
    "PFE", "KO", "PEP", "MRK", "COST",
    "AVGO", "AMD", "ORCL", "CRM", "NFLX",
    # 추가 20개 종목 / 20 additional stocks
    "ADBE", "CSCO", "ACN", "TXN", "INTC",
    "QCOM", "INTU", "AMAT", "BKNG", "ISRG",
    "MDLZ", "ADP", "REGN", "VRTX", "GILD",
    "PANW", "LRCX", "MU", "KLAC", "SNPS",
    # 기존 50개 뒤에 추가 / Append 50 verified companies after the original entries.
    "BAC", "WFC", "GS", "MS", "C",
    "AXP", "SCHW", "BLK", "BX", "SPGI",
    "CME", "KKR", "GE", "GEV", "CAT",
    "RTX", "UNP", "BA", "HON", "LMT",
    "DE", "ETN", "UPS", "NOC", "TMO",
    "DHR", "ABT", "AMGN", "BSX", "SYK",
    "MDT", "ZTS", "IBM", "NOW", "PLTR",
    "ANET", "CDNS", "CRWD", "APP", "UBER",
    "DIS", "TMUS", "VZ", "MCD", "NKE",
    "LOW", "SBUX", "NEE", "DUK", "SO",
    # 2026-11-19 상장 - 이력이 짧아 긴 기간 수익률은 없다 / Listed 2026-11-19, so longer period returns are missing.
    "ANT",
]

# 미국 종목 티커-회사명 매핑 / US stock ticker-to-company-name mapping
US_STOCK_NAMES = {
    "AAPL": "Apple", "MSFT": "Microsoft", "GOOGL": "Alphabet",
    "AMZN": "Amazon", "NVDA": "Nvidia", "META": "Meta Platforms",
    "TSLA": "Tesla", "BRK-B": "Berkshire Hathaway", "JPM": "JPMorgan Chase",
    "V": "Visa", "JNJ": "Johnson & Johnson", "UNH": "UnitedHealth",
    "WMT": "Walmart", "MA": "Mastercard", "PG": "Procter & Gamble",
    "HD": "Home Depot", "XOM": "Exxon Mobil", "CVX": "Chevron",
    "LLY": "Eli Lilly", "ABBV": "AbbVie", "PFE": "Pfizer",
    "KO": "Coca-Cola", "PEP": "PepsiCo", "MRK": "Merck",
    "COST": "Costco", "AVGO": "Broadcom", "AMD": "AMD",
    "ORCL": "Oracle", "CRM": "Salesforce", "NFLX": "Netflix",
    "ADBE": "Adobe", "CSCO": "Cisco", "ACN": "Accenture",
    "TXN": "Texas Instruments", "INTC": "Intel", "QCOM": "Qualcomm",
    "INTU": "Intuit", "AMAT": "Applied Materials", "BKNG": "Booking Holdings",
    "ISRG": "Intuitive Surgical", "MDLZ": "Mondelez", "ADP": "ADP",
    "REGN": "Regeneron", "VRTX": "Vertex Pharma", "GILD": "Gilead Sciences",
    "PANW": "Palo Alto Networks", "LRCX": "Lam Research", "MU": "Micron",
    "KLAC": "KLA Corp", "SNPS": "Synopsys",
    "BAC": "Bank of America Corporation",
    "WFC": "Wells Fargo & Company",
    "GS": "The Goldman Sachs Group, Inc.",
    "MS": "Morgan Stanley",
    "C": "Citigroup Inc.",
    "AXP": "American Express Company",
    "SCHW": "The Charles Schwab Corporation",
    "BLK": "BlackRock, Inc.",
    "BX": "Blackstone Inc.",
    "SPGI": "S&P Global Inc.",
    "CME": "CME Group Inc.",
    "KKR": "KKR & Co. Inc.",
    "GE": "GE Aerospace",
    "GEV": "GE Vernova Inc.",
    "CAT": "Caterpillar Inc.",
    "RTX": "RTX Corporation",
    "UNP": "Union Pacific Corporation",
    "BA": "The Boeing Company",
    "HON": "Honeywell International Inc.",
    "LMT": "Lockheed Martin Corporation",
    "DE": "Deere & Company",
    "ETN": "Eaton Corporation plc",
    "UPS": "United Parcel Service, Inc.",
    "NOC": "Northrop Grumman Corporation",
    "TMO": "Thermo Fisher Scientific Inc.",
    "DHR": "Danaher Corporation",
    "ABT": "Abbott Laboratories",
    "AMGN": "Amgen Inc.",
    "BSX": "Boston Scientific Corporation",
    "SYK": "Stryker Corporation",
    "MDT": "Medtronic plc",
    "ZTS": "Zoetis Inc.",
    "IBM": "International Business Machines Corporation",
    "NOW": "ServiceNow, Inc.",
    "PLTR": "Palantir Technologies Inc.",
    "ANET": "Arista Networks, Inc.",
    "CDNS": "Cadence Design Systems, Inc.",
    "CRWD": "CrowdStrike Holdings, Inc.",
    "APP": "AppLovin Corporation",
    "UBER": "Uber Technologies, Inc.",
    "DIS": "The Walt Disney Company",
    "TMUS": "T-Mobile US, Inc.",
    "VZ": "Verizon Communications Inc.",
    "MCD": "McDonald's Corporation",
    "NKE": "NIKE, Inc.",
    "LOW": "Lowe's Companies, Inc.",
    "SBUX": "Starbucks Corporation",
    "NEE": "NextEra Energy, Inc.",
    "DUK": "Duke Energy Corporation",
    "SO": "The Southern Company",
    "ANT": "Anthropic, PBC",
}

# 미국 종목 티커-섹터 매핑 / US stock ticker-to-sector mapping
US_STOCK_SECTORS = {
    "AAPL": "Technology", "MSFT": "Technology", "GOOGL": "Technology",
    "AMZN": "Consumer", "NVDA": "Technology", "META": "Technology",
    "TSLA": "Consumer", "BRK-B": "Financial", "JPM": "Financial",
    "V": "Financial", "JNJ": "Healthcare", "UNH": "Healthcare",
    "WMT": "Consumer", "MA": "Financial", "PG": "Consumer",
    "HD": "Consumer", "XOM": "Energy", "CVX": "Energy",
    "LLY": "Healthcare", "ABBV": "Healthcare", "PFE": "Healthcare",
    "KO": "Consumer", "PEP": "Consumer", "MRK": "Healthcare",
    "COST": "Consumer", "AVGO": "Technology", "AMD": "Technology",
    "ORCL": "Technology", "CRM": "Technology", "NFLX": "Communication",
    "ADBE": "Technology", "CSCO": "Technology", "ACN": "Technology",
    "TXN": "Technology", "INTC": "Technology", "QCOM": "Technology",
    "INTU": "Technology", "AMAT": "Technology", "BKNG": "Consumer",
    "ISRG": "Healthcare", "MDLZ": "Consumer", "ADP": "Technology",
    "REGN": "Healthcare", "VRTX": "Healthcare", "GILD": "Healthcare",
    "PANW": "Technology", "LRCX": "Technology", "MU": "Technology",
    "KLAC": "Technology", "SNPS": "Technology",
    "BAC": "Financial", "WFC": "Financial", "GS": "Financial",
    "MS": "Financial", "C": "Financial", "AXP": "Financial",
    "SCHW": "Financial", "BLK": "Financial", "BX": "Financial",
    "SPGI": "Financial", "CME": "Financial", "KKR": "Financial",
    "GE": "Industrial", "GEV": "Industrial", "CAT": "Industrial",
    "RTX": "Industrial", "UNP": "Transportation", "BA": "Industrial",
    "HON": "Industrial", "LMT": "Industrial", "DE": "Industrial",
    "ETN": "Industrial", "UPS": "Transportation", "NOC": "Industrial",
    "TMO": "Healthcare", "DHR": "Healthcare", "ABT": "Healthcare",
    "AMGN": "Healthcare", "BSX": "Healthcare", "SYK": "Healthcare",
    "MDT": "Healthcare", "ZTS": "Healthcare", "IBM": "Technology",
    "NOW": "Technology", "PLTR": "Technology", "ANET": "Technology",
    "CDNS": "Technology", "CRWD": "Technology", "APP": "Technology",
    "UBER": "Transportation", "DIS": "Communication", "TMUS": "Communication",
    "VZ": "Communication", "MCD": "Consumer", "NKE": "Consumer",
    "LOW": "Consumer", "SBUX": "Consumer", "NEE": "Utilities",
    "DUK": "Utilities", "SO": "Utilities", "ANT": "Technology",
}

# 한국 주요 기업 100개 선정 목록 (실시간 시총 순위 아님) / 100 curated KR companies, not a live cap ranking.
# 6-digit codes from TUI, transformed with .KS/.KQ suffix
_KR_STOCKS_RAW = [
    "005930", "000660", "373220", "005380", "000270",
    "207940", "006400", "035420", "035720", "005490",
    "068270", "028260", "105560", "055550", "012330",
    "066570", "003670", "051910", "096770", "034730",
    "000810", "003550", "032830", "009150", "086790",
    "010130", "033780", "011200", "247540", "377300",
    # 추가 20개 종목 / 20 additional stocks
    "030200", "017670", "018260", "036570", "316140",
    "003490", "034020", "011170", "024110", "010950",
    "006800", "004020", "000720", "002790", "138040",
    "259960", "326030", "323410", "361610", "352820",
    # 기존 50개 뒤에 추가 / Append 50 verified companies after the original entries.
    "009540", "329180", "010140", "042660", "267260",
    "298040", "047810", "012450", "064350", "079550",
    "272210", "010120", "006260", "241560", "000150",
    "267250", "000100", "128940", "008930", "302440",
    "145020", "196170", "141080", "214150", "214450",
    "086520", "348370", "058470", "042700", "039030",
    "240810", "403870", "086280", "028050", "047050",
    "011070", "032640", "402340", "030000", "097950",
    "090430", "071050", "005830", "016360", "039490",
    "078930", "021240", "009830", "035250", "004990",
]

# KOSDAQ codes that need .KQ suffix (rest get .KS)
_KOSDAQ_CODES = {
    "247540", "145020", "196170", "141080", "214150", "214450",
    "086520", "348370", "058470", "039030", "240810", "403870",
}

# 잘못된 옛 접미사를 사용하는 저장 링크용 / Old stored links with incorrect exchange suffixes.
# 별칭은 유니버스·메타데이터에 넣지 않는다 / Aliases are not additional universe or metadata entries.
LEGACY_SYMBOL_ALIASES = {
    "259960.KQ": "259960.KS",
    "326030.KQ": "326030.KS",
    "323410.KQ": "323410.KS",
    "361610.KQ": "361610.KS",
    "352820.KQ": "352820.KS",
}

# Transform KR stock codes with suffix
KR_STOCKS = [
    f"{code}.KQ" if code in _KOSDAQ_CODES else f"{code}.KS"
    for code in _KR_STOCKS_RAW
]

# 한국 종목 코드-회사명 매핑 / KR stock code-to-company-name mapping
_KR_STOCK_NAMES_RAW = {
    "005930": "Samsung Electronics", "000660": "SK Hynix",
    "373220": "LG Energy Solution", "005380": "Hyundai Motor",
    "000270": "Kia", "207940": "Samsung Biologics",
    "006400": "Samsung SDI", "035420": "NAVER",
    "035720": "Kakao", "005490": "POSCO Holdings",
    "068270": "Celltrion", "028260": "Samsung C&T",
    "105560": "KB Financial", "055550": "Shinhan Financial",
    "012330": "Hyundai Mobis", "066570": "LG Electronics",
    "003670": "POSCO Future M", "051910": "LG Chem",
    "096770": "SK Innovation", "034730": "SK",
    "000810": "Samsung Fire", "003550": "LG",
    "032830": "Samsung Life", "009150": "Samsung Electro",
    "086790": "Hana Financial", "010130": "Korea Zinc",
    "033780": "KT&G", "011200": "HMM",
    "247540": "Ecopro BM", "377300": "Kakao Pay",
    "030200": "KT", "017670": "SK Telecom",
    "018260": "Samsung SDS", "036570": "NC Corporation",
    "316140": "Woori Financial", "003490": "Korean Air Lines Co., Ltd.",
    "034020": "Doosan Enerbility", "011170": "Lotte Chemical",
    "024110": "Industrial Bank of Korea", "010950": "S-Oil",
    "006800": "Mirae Asset Securities", "004020": "Hyundai Steel",
    "000720": "Hyundai E&C", "002790": "AMOREPACIFIC Holdings Corporation",
    "138040": "Meritz Financial", "259960": "Krafton",
    "326030": "SK Biopharm", "323410": "Kakao Bank",
    "361610": "SK IE Technology", "352820": "HYBE Co., Ltd.",
    "009540": "HD Korea Shipbuilding & Offshore Engineering Co., Ltd.",
    "329180": "HD Hyundai Heavy Industries Co., Ltd.",
    "010140": "Samsung Heavy Industries Co., Ltd.",
    "042660": "Hanwha Ocean Co., Ltd.",
    "267260": "HD Hyundai Electric Co., Ltd.",
    "298040": "Hyosung Heavy Industries Corporation",
    "047810": "Korea Aerospace Industries, Ltd.",
    "012450": "Hanwha Aerospace Co., Ltd.",
    "064350": "Hyundai Rotem Company",
    "079550": "LIG Defense & Aerospace Co., Ltd.",
    "272210": "Hanwha Systems Co., Ltd.",
    "010120": "LS ELECTRIC Co., Ltd.",
    "006260": "LS Corp.",
    "241560": "Doosan Bobcat Inc.",
    "000150": "Doosan Corporation",
    "267250": "HD Hyundai Co., Ltd.",
    "000100": "Yuhan Corporation",
    "128940": "Hanmi Pharm. Co., Ltd.",
    "008930": "Hanmi Science Co., Ltd.",
    "302440": "SK bioscience Co., Ltd.",
    "145020": "Hugel, Inc.",
    "196170": "ALTEOGEN Inc.",
    "141080": "LigaChem Biosciences Inc.",
    "214150": "CLASSYS Inc.",
    "214450": "PharmaResearch Co., Ltd.",
    "086520": "EcoPro Co., Ltd.",
    "348370": "Enchem Co., Ltd.",
    "058470": "LEENO Industrial Inc.",
    "042700": "HANMI Semiconductor Co., Ltd.",
    "039030": "EO Technics Co., Ltd.",
    "240810": "Wonik IPS Co., Ltd.",
    "403870": "HPSP Co., Ltd.",
    "086280": "Hyundai Glovis Co., Ltd.",
    "028050": "Samsung E&A Co., Ltd.",
    "047050": "POSCO International Corporation",
    "011070": "LG Innotek Co., Ltd.",
    "032640": "LG Uplus Corp.",
    "402340": "SK Square Co., Ltd.",
    "030000": "Cheil Worldwide Inc.",
    "097950": "CJ CheilJedang Corporation",
    "090430": "Amorepacific Corporation",
    "071050": "Korea Investment Holdings Co., Ltd.",
    "005830": "DB Insurance Co., Ltd.",
    "016360": "Samsung Securities Co., Ltd.",
    "039490": "Kiwoom Securities Co., Ltd.",
    "078930": "GS Holdings Corp.",
    "021240": "Coway Co., Ltd.",
    "009830": "Hanwha Solutions Corporation",
    "035250": "Kangwon Land, Inc.",
    "004990": "LOTTE Corporation",
}

# Transform KR stock names dict with suffix
KR_STOCK_NAMES = {
    (f"{code}.KQ" if code in _KOSDAQ_CODES else f"{code}.KS"): name
    for code, name in _KR_STOCK_NAMES_RAW.items()
}

# 한국 종목 코드-섹터 매핑 / KR stock code-to-sector mapping
_KR_STOCK_SECTORS_RAW = {
    "005930": "Semiconductor", "000660": "Semiconductor",
    "373220": "Battery", "005380": "Auto",
    "000270": "Auto", "207940": "Bio",
    "006400": "Battery", "035420": "Internet",
    "035720": "Internet", "005490": "Steel",
    "068270": "Bio", "028260": "Holding",
    "105560": "Financial", "055550": "Financial",
    "012330": "Auto Parts", "066570": "Electronics",
    "003670": "Materials", "051910": "Chemical",
    "096770": "Energy", "034730": "Holding",
    "000810": "Insurance", "003550": "Holding",
    "032830": "Insurance", "009150": "Components",
    "086790": "Financial", "010130": "Non-Ferrous",
    "033780": "Tobacco", "011200": "Shipping",
    "247540": "Battery", "377300": "Fintech",
    "030200": "Telecom", "017670": "Telecom",
    "018260": "IT Services", "036570": "Gaming",
    "316140": "Financial", "003490": "Airlines",
    "034020": "Industrial", "011170": "Chemical",
    "024110": "Financial", "010950": "Energy",
    "006800": "Securities", "004020": "Steel",
    "000720": "Construction", "002790": "Holding",
    "138040": "Financial", "259960": "Gaming",
    "326030": "Bio", "323410": "Fintech",
    "361610": "Battery", "352820": "Entertainment",
    "009540": "Shipbuilding", "329180": "Shipbuilding", "010140": "Shipbuilding",
    "042660": "Shipbuilding", "267260": "Industrial", "298040": "Industrial",
    "047810": "Industrial", "012450": "Industrial", "064350": "Industrial",
    "079550": "Industrial", "272210": "Industrial", "010120": "Industrial",
    "006260": "Holding", "241560": "Industrial", "000150": "Holding",
    "267250": "Holding", "000100": "Bio", "128940": "Bio",
    "008930": "Holding", "302440": "Bio", "145020": "Bio",
    "196170": "Bio", "141080": "Bio", "214150": "Healthcare",
    "214450": "Bio", "086520": "Holding", "348370": "Battery",
    "058470": "Semiconductor", "042700": "Semiconductor", "039030": "Semiconductor",
    "240810": "Semiconductor", "403870": "Semiconductor", "086280": "Transportation",
    "028050": "Construction", "047050": "Industrial", "011070": "Components",
    "032640": "Telecom", "402340": "Holding", "030000": "Communication",
    "097950": "Consumer", "090430": "Cosmetics", "071050": "Financial",
    "005830": "Insurance", "016360": "Securities", "039490": "Securities",
    "078930": "Holding", "021240": "Consumer", "009830": "Chemical",
    "035250": "Consumer", "004990": "Holding",
}

# Transform KR stock sectors dict with suffix
KR_STOCK_SECTORS = {
    (f"{code}.KQ" if code in _KOSDAQ_CODES else f"{code}.KS"): sector
    for code, sector in _KR_STOCK_SECTORS_RAW.items()
}

# Combined stock names (US + KR)
STOCK_NAMES = {**US_STOCK_NAMES, **KR_STOCK_NAMES}

# 한글 종목명 — 검색·표시용. 관용적 한글 표기가 없으면 영문 표기를 그대로 둔다 (KT, LG, HMM 등).
# Korean stock names for search and display; where no Korean form is customary the Latin name stands (KT, LG, HMM).
US_STOCK_NAMES_KO = {
    "AAPL": "애플", "MSFT": "마이크로소프트", "GOOGL": "알파벳",
    "AMZN": "아마존", "NVDA": "엔비디아", "META": "메타 플랫폼스",
    "TSLA": "테슬라", "BRK-B": "버크셔 해서웨이", "JPM": "JP모건 체이스",
    "V": "비자", "JNJ": "존슨앤드존슨", "UNH": "유나이티드헬스",
    "WMT": "월마트", "MA": "마스터카드", "PG": "프록터앤드갬블",
    "HD": "홈디포", "XOM": "엑슨모빌", "CVX": "셰브론",
    "LLY": "일라이 릴리", "ABBV": "애브비", "PFE": "화이자",
    "KO": "코카콜라", "PEP": "펩시코", "MRK": "머크",
    "COST": "코스트코", "AVGO": "브로드컴", "AMD": "AMD",
    "ORCL": "오라클", "CRM": "세일즈포스", "NFLX": "넷플릭스",
    "ADBE": "어도비", "CSCO": "시스코", "ACN": "액센츄어",
    "TXN": "텍사스 인스트루먼트", "INTC": "인텔", "QCOM": "퀄컴",
    "INTU": "인튜이트", "AMAT": "어플라이드 머티어리얼즈", "BKNG": "부킹 홀딩스",
    "ISRG": "인튜이티브 서지컬", "MDLZ": "몬델리즈", "ADP": "ADP",
    "REGN": "리제네론", "VRTX": "버텍스 파마슈티컬", "GILD": "길리어드 사이언스",
    "PANW": "팰로앨토 네트웍스", "LRCX": "램리서치", "MU": "마이크론",
    "KLAC": "KLA", "SNPS": "시놉시스",
    "BAC": "뱅크 오브 아메리카", "WFC": "웰스파고", "GS": "골드만삭스 그룹",
    "MS": "모건스탠리", "C": "씨티그룹", "AXP": "아메리칸 익스프레스",
    "SCHW": "찰스 슈왑", "BLK": "블랙록", "BX": "블랙스톤",
    "SPGI": "S&P 글로벌", "CME": "CME 그룹", "KKR": "KKR",
    "GE": "GE 에어로스페이스", "GEV": "GE 버노바", "CAT": "캐터필러",
    "RTX": "RTX", "UNP": "유니언 퍼시픽", "BA": "보잉",
    "HON": "허니웰 인터내셔널", "LMT": "록히드 마틴", "DE": "디어 앤 컴퍼니",
    "ETN": "이튼", "UPS": "유나이티드 파슬 서비스", "NOC": "노스럽 그러먼",
    "TMO": "써모 피셔 사이언티픽", "DHR": "다나허", "ABT": "애보트 래버러토리스",
    "AMGN": "암젠", "BSX": "보스턴 사이언티픽", "SYK": "스트라이커",
    "MDT": "메드트로닉", "ZTS": "조에티스", "IBM": "IBM",
    "NOW": "서비스나우", "PLTR": "팔란티어 테크놀로지스", "ANET": "아리스타 네트웍스",
    "CDNS": "케이던스 디자인 시스템즈", "CRWD": "크라우드스트라이크 홀딩스", "APP": "앱러빈",
    "UBER": "우버 테크놀로지스", "DIS": "월트 디즈니", "TMUS": "티모바일 US",
    "VZ": "버라이즌 커뮤니케이션스", "MCD": "맥도날드", "NKE": "나이키",
    "LOW": "로우스", "SBUX": "스타벅스", "NEE": "넥스테라 에너지",
    "DUK": "듀크 에너지", "SO": "서던 컴퍼니", "ANT": "앤트로픽",
}

_KR_STOCK_NAMES_KO_RAW = {
    "005930": "삼성전자", "000660": "SK하이닉스",
    "373220": "LG에너지솔루션", "005380": "현대차",
    "000270": "기아", "207940": "삼성바이오로직스",
    "006400": "삼성SDI", "035420": "네이버",
    "035720": "카카오", "005490": "POSCO홀딩스",
    "068270": "셀트리온", "028260": "삼성물산",
    "105560": "KB금융", "055550": "신한지주",
    "012330": "현대모비스", "066570": "LG전자",
    "003670": "포스코퓨처엠", "051910": "LG화학",
    "096770": "SK이노베이션", "034730": "SK",
    "000810": "삼성화재", "003550": "LG",
    "032830": "삼성생명", "009150": "삼성전기",
    "086790": "하나금융지주", "010130": "고려아연",
    "033780": "KT&G", "011200": "HMM",
    "247540": "에코프로비엠", "377300": "카카오페이",
    "030200": "KT", "017670": "SK텔레콤",
    "018260": "삼성에스디에스", "036570": "엔씨",
    "316140": "우리금융지주", "003490": "대한항공",
    "034020": "두산에너빌리티", "011170": "롯데케미칼",
    "024110": "기업은행", "010950": "S-Oil",
    "006800": "미래에셋증권", "004020": "현대제철",
    "000720": "현대건설", "002790": "아모레퍼시픽홀딩스",
    "138040": "메리츠금융지주", "259960": "크래프톤",
    "326030": "SK바이오팜", "323410": "카카오뱅크",
    "361610": "SK아이이테크놀로지", "352820": "하이브",
    "009540": "HD한국조선해양", "329180": "HD현대중공업", "010140": "삼성중공업",
    "042660": "한화오션", "267260": "HD현대일렉트릭", "298040": "효성중공업",
    "047810": "한국항공우주", "012450": "한화에어로스페이스", "064350": "현대로템",
    "079550": "LIG디펜스앤에어로스페이스", "272210": "한화시스템", "010120": "LS ELECTRIC",
    "006260": "LS", "241560": "두산밥캣", "000150": "두산",
    "267250": "HD현대", "000100": "유한양행", "128940": "한미약품",
    "008930": "한미사이언스", "302440": "SK바이오사이언스", "145020": "휴젤",
    "196170": "알테오젠", "141080": "리가켐바이오", "214150": "클래시스",
    "214450": "파마리서치", "086520": "에코프로", "348370": "엔켐",
    "058470": "리노공업", "042700": "한미반도체", "039030": "이오테크닉스",
    "240810": "원익IPS", "403870": "HPSP", "086280": "현대글로비스",
    "028050": "삼성E&A", "047050": "포스코인터내셔널", "011070": "LG이노텍",
    "032640": "LG유플러스", "402340": "SK스퀘어", "030000": "제일기획",
    "097950": "CJ제일제당", "090430": "아모레퍼시픽", "071050": "한국금융지주",
    "005830": "DB손해보험", "016360": "삼성증권", "039490": "키움증권",
    "078930": "GS", "021240": "코웨이", "009830": "한화솔루션",
    "035250": "강원랜드", "004990": "롯데지주",
}

KR_STOCK_NAMES_KO = {
    (f"{code}.KQ" if code in _KOSDAQ_CODES else f"{code}.KS"): name
    for code, name in _KR_STOCK_NAMES_KO_RAW.items()
}



def _has_hangul(text: str) -> bool:
    """완성형 한글 음절이 하나라도 있는가 / Whether the text holds at least one precomposed Hangul syllable."""
    return any("\uac00" <= ch <= "\ud7a3" for ch in text)


# 한글 음절이 있는 이름만 내보낸다 — 라틴 폴백(KT, LG, KLA…)은 영문명과 중복 표기될 뿐이라 `name_ko`를 비운다 (리뷰 발견)
# Only names with Hangul are exported; a Latin fallback (KT, LG, KLA…) would merely duplicate the Latin name, so `name_ko`
# stays empty for those (review finding)
STOCK_NAMES_KO = {
    symbol: name
    for symbol, name in {**US_STOCK_NAMES_KO, **KR_STOCK_NAMES_KO}.items()
    if _has_hangul(name)
}

# Combined stock sectors (US + KR)
STOCK_SECTORS = {**US_STOCK_SECTORS, **KR_STOCK_SECTORS}

# 경제 지표 (yfinance 심볼): 심볼 -> (이름, 단위) / Economic indicators (yfinance symbols): symbol -> (name, unit)
INDICATORS = {
    "CL=F": ("WTI Oil", "$"),
    "GC=F": ("Gold", "$"),
    "SI=F": ("Silver", "$"),
    "HG=F": ("Copper", "$"),
    "EURUSD=X": ("EUR/USD", ""),
    "KRW=X": ("USD/KRW", "W"),
    "JPY=X": ("USD/JPY", ""),
    "CNY=X": ("USD/CNY", ""),
    "^TNX": ("US 10Y", "%"),
    "BTC-USD": ("Bitcoin", "$"),
    "ETH-USD": ("Ethereum", "$"),
}

# 글로벌 화면의 자산: 묶음 -> (yfinance 심볼, 화면 이름, 단위). 배치 요청 한 번으로 조회한다.
# Assets on the global screen: group -> (yfinance symbol, display name, unit), read in one batch request.
GLOBAL_ASSETS: dict[str, tuple[tuple[str, str, str], ...]] = {
    "americas": (
        ("^GSPC", "S&P 500", ""), ("^IXIC", "나스닥 종합", ""), ("^DJI", "다우존스", ""),
        ("^RUT", "러셀 2000", ""), ("^SOX", "필라델피아 반도체", ""), ("^VIX", "VIX 변동성", ""),
    ),
    "asia": (
        ("^KS11", "코스피", ""), ("^KQ11", "코스닥", ""), ("^N225", "닛케이 225", ""),
        ("^HSI", "항셍", ""), ("000001.SS", "상하이 종합", ""), ("^TWII", "대만 가권", ""),
    ),
    "europe": (
        ("^STOXX50E", "유로 스톡스 50", ""), ("^GDAXI", "독일 DAX", ""),
        ("^FTSE", "영국 FTSE 100", ""), ("^FCHI", "프랑스 CAC 40", ""),
    ),
    "fx": (
        ("KRW=X", "원/달러", "KRW"), ("JPYKRW=X", "원/100엔", "KRW"), ("EURKRW=X", "원/유로", "KRW"),
        ("CNYKRW=X", "원/위안", "KRW"), ("EURUSD=X", "달러/유로", "USD"), ("JPY=X", "엔/달러", "JPY"),
        ("DX-Y.NYB", "달러 인덱스", ""),
    ),
    "rates": (
        ("^IRX", "13주", "%"), ("^FVX", "5년", "%"), ("^TNX", "10년", "%"), ("^TYX", "30년", "%"),
    ),
    "commodity": (
        ("CL=F", "WTI 원유", "USD"), ("BZ=F", "브렌트유", "USD"), ("NG=F", "천연가스", "USD"),
        ("GC=F", "금", "USD"), ("SI=F", "은", "USD"), ("HG=F", "구리", "USD"),
    ),
    "crypto": (
        ("BTC-USD", "비트코인", "USD"), ("ETH-USD", "이더리움", "USD"), ("SOL-USD", "솔라나", "USD"),
        ("XRP-USD", "리플", "USD"), ("BNB-USD", "비앤비", "USD"),
    ),
    "etf_us": (
        ("SPY", "S&P 500", "USD"), ("QQQ", "나스닥 100", "USD"), ("IWM", "러셀 2000", "USD"),
        ("SCHD", "미국 배당주", "USD"), ("SOXX", "반도체", "USD"), ("XLK", "기술", "USD"),
        ("XLF", "금융", "USD"), ("XLE", "에너지", "USD"), ("XLV", "헬스케어", "USD"),
        ("TLT", "미국 장기국채", "USD"), ("GLD", "금", "USD"),
    ),
    "etf_kr": (
        ("069500.KS", "KODEX 200", "KRW"), ("229200.KS", "KODEX 코스닥150", "KRW"),
        ("360750.KS", "TIGER 미국S&P500", "KRW"), ("133690.KS", "TIGER 미국나스닥100", "KRW"),
        ("458730.KS", "TIGER 미국배당다우존스", "KRW"), ("091160.KS", "KODEX 반도체", "KRW"),
        ("305720.KS", "KODEX 2차전지산업", "KRW"), ("122630.KS", "KODEX 레버리지", "KRW"),
        ("114800.KS", "KODEX 인버스", "KRW"),
    ),
}

# 원화 대비 엔은 100엔 단위로 읽는다 / The yen is read per 100 against the won
GLOBAL_SCALE = {"JPYKRW=X": 100}

# 섹터별 관련 경제 지표 매핑: 종목 섹터를 관련 경제 지표 심볼에 연결
# Sector-to-related-economic-indicators mapping: maps stock sectors to relevant indicator symbols
SECTOR_INDICATOR_MAP = {
    "Technology": ["^IXIC", "BTC-USD"],
    "Semiconductor": ["^IXIC", "BTC-USD"],
    "Internet": ["^IXIC", "BTC-USD"],
    "IT Services": ["^IXIC", "BTC-USD"],
    "Communication": ["^IXIC", "BTC-USD"],
    "Gaming": ["^IXIC", "BTC-USD"],
    "Energy": ["CL=F", "HG=F"],
    "Chemical": ["CL=F", "HG=F"],
    "Materials": ["CL=F", "HG=F"],
    "Financial": ["^TNX", "EURUSD=X"],
    "Insurance": ["^TNX", "EURUSD=X"],
    "Securities": ["^TNX", "EURUSD=X"],
    "Fintech": ["^TNX", "BTC-USD"],
    "Consumer": ["GC=F", "EURUSD=X"],
    "Cosmetics": ["GC=F", "JPY=X"],
    "Entertainment": ["GC=F", "EURUSD=X"],
    "Auto": ["KRW=X", "CL=F"],
    "Auto Parts": ["KRW=X", "CL=F"],
    "Healthcare": ["GC=F", "^TNX"],
    "Bio": ["GC=F", "^TNX"],
    "Battery": ["HG=F", "SI=F"],
    "Steel": ["HG=F", "CNY=X"],
    "Non-Ferrous": ["HG=F", "GC=F"],
    "Shipbuilding": ["CL=F", "KRW=X"],
    "Shipping": ["CL=F", "KRW=X"],
    "Airlines": ["CL=F", "KRW=X"],
    "Transportation": ["CL=F", "KRW=X"],
    "Utilities": ["^TNX", "CL=F"],
    "Construction": ["HG=F", "^TNX"],
    "Industrial": ["CL=F", "HG=F"],
    "Telecom": ["^TNX", "KRW=X"],
    "Tobacco": ["GC=F", "KRW=X"],
    "Holding": ["^TNX", "KRW=X"],
    "Electronics": ["^IXIC", "KRW=X"],
    "Components": ["^IXIC", "KRW=X"],
}

# 뉴스 RSS 피드 URL (미국/한국 금융 뉴스) / News RSS feed URLs (US/KR financial news)
# 2026-12 교체: Yahoo rssindex는 404, 한경은 403을 계속 반환했다
# Replaced in 2026-12: Yahoo's rssindex kept returning 404 and Hankyung 403
NEWS_FEEDS = {
    "yahoo_markets": "https://feeds.finance.yahoo.com/rss/2.0/headline?s=^GSPC&region=US&lang=en-US",
    "cnbc": "https://www.cnbc.com/id/15839069/device/rss/rss.html",
    "mk": "https://www.mk.co.kr/rss/30100041/",
    "mk_stock": "https://www.mk.co.kr/rss/50200011/",
}

# 캐시 TTL (초) / Cache TTL (seconds)
CHART_TTL = {
    "1w": 600,      # 1주: 10분 / 1 week: 10 minutes
    "1m": 3600,     # 1개월: 1시간 / 1 month: 1 hour
    "3m": 21600,    # 3개월: 6시간 / 3 months: 6 hours
    "6m": 21600,    # 6개월: 6시간 / 6 months: 6 hours
    "1y": 86400,    # 1년: 24시간 / 1 year: 24 hours
    "5y": 86400,    # 5년(주봉): 24시간 / 5 years (weekly): 24 hours
}

FUNDAMENTALS_TTL = 43200     # 12시간 / 12 hours
AI_TTL = 21600               # 6시간 / 6 hours
# 종목 뉴스는 스케줄러가 갱신하지 않으므로 TTL이 곧 신선도다 / No scheduler refreshes per-symbol news, so this TTL is its freshness
COMPANY_NEWS_TTL = 1800      # 30분 / 30 minutes
L2_TTL = 86400               # 24시간 / 24 hours
# 아래 셋은 화면이 열려 있을 때만 조회한다 / These three are fetched only while a screen asks for them
METRICS_TTL = 600            # 종목 지표 10분 / stock metrics: 10 minutes
GLOBAL_TTL = 120             # 글로벌 자산 2분 / global assets: 2 minutes
CALENDAR_TTL = 3600          # 경제지표 일정 1시간 / economic calendar: 1 hour

# 환경변수 설정 (기본값 포함) / Environment variable settings (with defaults)
CACHE_TABLE = os.environ.get("CACHE_TABLE", "stock-monitoring-cache")
# 모델 ID는 **크로스리전 추론 프로필**이다 — 접두사가 곧 라우팅 범위이고, 프로필은 리전마다 존재 여부가
# 다르다. `ap-northeast-2`에는 `us.` 접두사의 sonnet-5-6이 없어(2026-12-26 실측: list-inference-profiles에
# 미존재) 호출이 `ValidationException: The provided model identifier is invalid`로 죽는다. 이 리전에서
# 유효한 sonnet-5-6은 `global.` 프로필뿐이라 그것을 기본값으로 쓴다 (같은 날 converse 실호출로 확인).
# The model id is a **cross-region inference profile**: the prefix is the routing scope, and a profile's
# existence differs per region. `ap-northeast-2` has no `us.`-prefixed sonnet-5-6 (verified 2026-12-26 against
# list-inference-profiles), so such a call dies with `ValidationException: The provided model identifier is
# invalid`. The only sonnet-5-6 profile valid in this region is the `global.` one, confirmed the same day with
# a live converse call, so that is the default.
BEDROCK_MODEL_ID = os.environ.get("BEDROCK_MODEL_ID", "global.anthropic.claude-sonnet-5-6")
BEDROCK_REGION = os.environ.get("BEDROCK_REGION", "ap-northeast-2")

# AI rate limiting 설정 / AI rate limiting settings
AI_RATE_PER_MIN = 3           # IP당 분당 요청 수 / Requests per minute per IP
AI_GLOBAL_CONCURRENCY = 2     # 전역 동시 요청 수 / Global concurrent requests
# 기사 본문 fetch 전용 동시 실행 상한 — Bedrock 세마포어와 분리한다 (2026-08-03 보안 리뷰):
# 같은 세마포어를 쓰면 느린 fetch(최대 FETCH_TOTAL_DEADLINE=20s 점유) 2건이 Bedrock 예산을
# 잠식해 IP 2개로 AI 기능 전체가 대기열에 갇힌다. 분리하면 fetch 폭주는 fetch만 늦춘다.
# Concurrency cap dedicated to article-body fetches, separate from the Bedrock semaphore
# (security review 2026-08-03): sharing one semaphore lets two slow fetches (holding up to
# FETCH_TOTAL_DEADLINE=20s each) starve the Bedrock budget — two IPs would queue-lock all AI
# features. Separated, a fetch flood slows only fetches.
AI_FETCH_CONCURRENCY = 2
