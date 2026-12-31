# Stock universe / 주식 유니버스

검증일 / Verification date: **2026-09-13 (UTC)**, `ANT` **2026-12-31**. Source of truth / 설정 원본: `backend/app/core/config.py`.

## Selection policy / 선정 기준

The universe contains **101 US-listed companies and 100 Korean-listed companies**. It is a manually curated selection of established major public companies across sectors, not a dynamically maintained market-cap top 100 or an exchange index. The first 50 companies in each market retain their original order; rows 51–100 below are the 2026-09-13 additions, and `ANT` (US row 101) followed on 2026-12-31. The five incorrect Korean exchange suffixes are corrected without moving their companies.

미국 상장 기업 101개와 한국 상장 기업 100개를 업종별로 선정한 고정 목록이다. 실시간 시가총액 상위 100개나 거래소 지수 구성 종목을 보장하지 않는다. 기존 50개 회사의 순서를 유지하고 각 시장의 51–100번에 신규 50개를 추가했으며, 2026-12-31에 미국 101번으로 `ANT`를 추가했다. 잘못된 한국 거래소 접미사 다섯 개는 회사의 위치를 유지한 채 바로잡았다.

- Include common/ordinary shares of operating companies and listed holding companies. A separately listed parent and subsidiary are distinct issuers; additional share classes of one issuer are excluded. US means the trading market, not incorporation country (for example, Accenture, Eaton and Medtronic).
- Exclude ETFs, ETNs, funds, preferred shares, test securities and duplicate issuer share classes. Keep `GOOGL` only for Alphabet and `BRK-B` only for Berkshire Hathaway; the latter is the Yahoo spelling of the official directory's `BRK.B`.
- Append verified additions rather than replacing the original companies to chase a market-cap ranking. Before a future revision, recheck the current official market master/directory, provider symbol, issuer identity and metadata coverage; mergers, delistings and exchange transfers require explicit review.
- English names for additions use full company names. Korean names use official listed names or customary Korean display names. Existing shortened display names are retained except for the corrections below. Per-market name/sector dictionaries cover every symbol; combined names/sectors cover exactly 201 canonical symbols.
- Preserve the existing Hangul-only `STOCK_NAMES_KO` export: candidates such as `KT`, `LG`, `IBM`, `KKR`, `RTX`, `LS`, `LS ELECTRIC` and `HPSP` are present in the Korean-name candidate maps but intentionally omitted from that export when they contain no Hangul. This preserves the existing optional `name_ko` behavior.

보통주와 상장 지주회사를 대상으로 하며 ETF·ETN·펀드·우선주·테스트 종목·동일 회사의 중복 주식 종류는 제외한다. 별도로 상장된 모회사와 자회사는 서로 다른 발행사로 취급한다. 신규 기업은 영문 회사명과 한글명 후보, 업종을 모두 등록했다. 관용 표기가 라틴 문자뿐인 이름은 후보 맵에는 존재하지만 기존 규약대로 `STOCK_NAMES_KO`에서는 제외한다. 이후 목록 변경도 상장 자료와 공급자 심볼을 다시 확인하는 수동 검토를 거친다.

Sectors are the application's maintained categories, not a claim of official GICS classification. Every sector is supported by `SECTOR_INDICATOR_MAP`. This revision adds `Airlines` and `Transportation` (oil and USD/KRW exposure) and `Utilities` (rates and energy exposure); Korean Air is `Airlines`, and AMOREPACIFIC Holdings is `Holding`. Indicator associations are contextual links, not quantitative correlation or investment claims.

업종은 앱 자체 분류이며 공식 GICS 분류를 뜻하지 않는다. 모든 업종은 `SECTOR_INDICATOR_MAP`에 연결된다. `Airlines`·`Transportation`은 유가와 원/달러, `Utilities`는 금리와 에너지 지표를 연결한다. 대한항공은 항공, 아모레퍼시픽홀딩스는 지주 업종으로 정정했다. 지표 연결은 참고 맥락이며 수익률 상관관계를 검증한 값이 아니다.

## Provenance and verification / 출처와 검증

| ID | Primary source / 공식 출처 | Snapshot / 확인한 자료 | Verified fields / 검증 항목 |
|---|---|---|---|
| NQ | [Nasdaq Trader — Nasdaq-listed symbol directory][NQ] | Footer: `File Creation Time: 0911202621:31` | Ticker, security name, Nasdaq listing, `ETF=N`, `Test Issue=N`, common-share description |
| NY | [Nasdaq Trader — other-listed symbol directory][NY] | Same footer: `0911202621:31` | Ticker, security name, exchange (`N` = NYSE), `ETF=N`, `Test Issue=N`, common/ordinary-share description where supplied |
| KP | [Korea Investment & Securities — KOSPI market master][KP] | ZIP member `kospi_code.mst`, timestamp `2026-09-12 05:58:02` | Six-digit code, ISIN, Korean name, KOSPI membership, security group, preferred-share/trading flags |
| KQ | [Korea Investment & Securities — KOSDAQ market master][KQ] | ZIP member `kosdaq_code.mst`, timestamp `2026-09-12 05:58:04` | Six-digit code, ISIN, Korean name, KOSDAQ membership, security group, preferred-share/trading flags |
| Y | [Yahoo Finance quote service][Y] | Retrieved `2026-09-13`; one final 100-symbol batch per market | Provider symbol, English company name, exchange, currency, equity type, positive price and market capitalization |

Korea Investment & Securities publishes the master URLs and fixed-width layouts in its official [KOSPI parser][KP-PARSER] and [KOSDAQ parser][KQ-PARSER]. The files were parsed as CP949 using those layouts; the external scripts were read, not executed. These are official broker operational market masters, not a successful KRX/KIND download. Source timestamps above are reproduced as supplied; the files do not specify a timezone there.

한국투자증권 공식 저장소의 코스피·코스닥 파서에 명시된 다운로드 주소와 고정폭 레이아웃을 사용해 CP949 자료를 읽었다. 외부 스크립트를 실행하지 않고 구조만 참고했다. 한국 상장의 근거는 증권사 공식 운영 종목 마스터이며 KRX/KIND 파일을 내려받았다는 의미가 아니다. 파일 내부 시각에는 시간대가 명시돼 있지 않아 원문 그대로 기록했다.

On 2026-09-13 all **100 US securities** appeared in the official Nasdaq directories (41 Nasdaq, 59 NYSE). All **100 KR securities** appeared in the Korean market masters (88 KOSPI, 12 KOSDAQ), with stock group `ST`, preferred-share flag `0`, trading-halt flag `N` and liquidation-trading flag `N`. All selected Korean ISINs are distinct. Directory/master identities were matched to the selected issuers, not inferred from a guessed ticker or a numeric-code suffix.

2026-09-13에 미국 100개 모두 Nasdaq 공식 디렉터리에서 확인했다(Nasdaq 41, NYSE 59). 한국 100개 모두 공식 마스터에서 확인했다(KOSPI 88, KOSDAQ 12). 한국 종목은 주식 그룹 `ST`, 우선주 구분 `0`, 거래정지 `N`, 정리매매 `N`이고 ISIN도 서로 다르다. 종목코드 모양이나 추정 티커만으로 상장을 판단하지 않았다.

All 50 US additions have explicit common/ordinary-share descriptions in the directory. The existing `V` entry is labeled simply `Visa Inc.`; its NYSE listing, non-ETF/non-test flags and Yahoo equity type were confirmed. 신규 미국 50개는 모두 원자료에 보통주 설명이 명시돼 있다. 기존 `V` 행은 `Visa Inc.`로만 표시돼 NYSE 상장·ETF/테스트 제외 플래그와 Yahoo 주식 유형을 대조했다.

The final Yahoo batch checks returned **100/100 equities with positive prices and market caps for each market**: US in USD with matching NYSE/Nasdaq exchanges, KR in KRW with `KSC` for `.KS` and `KOE` for `.KQ`. Observed batch durations were 0.77 seconds for US and 1.08 seconds for KR; these are verification observations, not performance guarantees. Yahoo is a provider cross-check, not the authority for listing membership. Prices were inspected only for validation and were not copied into application configuration or runtime fallback data by this change.

Yahoo 최종 배치 검증에서도 각 시장 100개 모두 주식 유형, 양수 가격·시가총액과 올바른 통화를 반환했다. 한국은 `.KS`가 `KSC`, `.KQ`가 `KOE`로 일치했다. 확인된 조회 시간은 미국 0.77초, 한국 1.08초이며 성능 보장은 아니다. Yahoo 검증은 공급자 호환성 확인이며 공식 상장 자료를 대체하지 않는다. 검증한 가격을 앱 설정이나 런타임 대체 가격으로 저장하지 않았다.

The SEC exchange ticker file (`https://www.sec.gov/files/company_tickers_exchange.json`) and KRX KIND listing exports (`https://kind.krx.co.kr/corpgeneral/corpList.do?method=download&searchType=13`, including market-specific variants) returned HTTP 403 from this environment. They are recorded as attempted sources and **were not used as successful verification evidence**. Nasdaq's official directories and the broker's official Korean market masters supplied the concrete listing evidence instead.

SEC 거래소 티커 파일과 KRX KIND 상장법인 다운로드는 이 환경에서 HTTP 403을 반환했다. 접근을 시도한 출처로만 기록하며 검증에 성공한 자료로 취급하지 않는다. 실제 검증 근거는 Nasdaq 공식 디렉터리와 한국투자증권 공식 시장별 종목 마스터다.

**2026-12-31, `ANT`:** the Nasdaq-listed directory (footer `File Creation Time: 1231202610:01`) names it `Anthropic, PBC - Class A Common Stock`, market category `Q`, `ETF=N`, `Test Issue=N`. Yahoo returned a USD equity with a positive price and market cap. Trading began on 2026-11-19, so three-month and one-year returns stay empty until the history covers them, and a comparison with it starts on that day.

**2026-12-31, `ANT`:** Nasdaq 상장 디렉터리(footer `File Creation Time: 1231202610:01`)에 `Anthropic, PBC - Class A Common Stock`, 시장 구분 `Q`, `ETF=N`, `Test Issue=N`으로 등록돼 있다. Yahoo는 달러 주식으로 양수 가격과 시가총액을 반환했다. 2026-11-19에 거래를 시작했으므로 3개월과 1년 수익률은 이력이 쌓일 때까지 비어 있고, 이 종목을 포함한 비교는 그날부터 시작한다.

Downloaded-file SHA-256 / 다운로드 자료 식별값:

| Source | SHA-256 |
|---|---|
| NQ | `79425e89a2f6dc25e087f6415fbd04d415c4fd790466e63e1028e8cb4642bdd8` |
| NY | `0c078a812bf8056e37e1dcec42a9532d4b7b908d839c72ac3cacc346eaa12bc0` |
| NQ (2026-12-31) | `aa2af3129a744b6e3922c237f31877672b21e4f1725f02a8487ad4fdca5a8641` |
| KP | `110655b855e276d4e8fc3743a3ac99cf7e79c3031eaaf3bd2a2104d42bdcb95c` |
| KQ | `91c520e2838f4c6eb39379553b62e0210a1d4e2610242ac1ee7c0885729de3c1` |

## Corrections and aliases / 정정 사항과 별칭

| Previous entry / 이전 값 | Canonical entry / 정정 값 | Reason / 근거 |
|---|---|---|
| `259960.KQ` | `259960.KS` — KRAFTON / 크래프톤 | KOSPI in KP; Yahoo `KSC` |
| `326030.KQ` | `326030.KS` — SK Biopharmaceuticals / SK바이오팜 | KOSPI in KP; Yahoo `KSC` |
| `323410.KQ` | `323410.KS` — KakaoBank / 카카오뱅크 | KOSPI in KP; Yahoo `KSC` |
| `361610.KQ` | `361610.KS` — SK IE Technology / SK아이이테크놀로지 | KOSPI in KP; Yahoo `KSC` |
| `352820.KQ`, English name `Hive` | `352820.KS` — HYBE Co., Ltd. / 하이브 | KOSPI in KP; Yahoo `KSC`, English name `HYBE Co., Ltd.` |
| `247540.KQ` | Retained / 유지 — EcoPro BM / 에코프로비엠 | KOSDAQ in KQ; Yahoo `KOE` |
| `003490.KS` — Korea Shipbuilding / HD한국조선해양 / `Shipbuilding` | Korean Air Lines Co., Ltd. / 대한항공 / `Airlines` | KP identifies 대한항공; Yahoo identifies the airline |
| `002790.KS` — Amore Pacific / 아모레퍼시픽 / `Cosmetics` | AMOREPACIFIC Holdings Corporation / 아모레퍼시픽홀딩스 / `Holding` | Current KP/Yahoo identity of the holding company formerly known as AmoreG / 아모레G; separate from `090430` |
| `036570.KS` — NCsoft / 엔씨소프트 | NC Corporation / 엔씨 | Current KP listed name `NC`; Yahoo `NC Corporation`; Hangul display name retained for search |
| New / 신규 `009540.KS` | HD Korea Shipbuilding & Offshore Engineering Co., Ltd. / HD한국조선해양 | Actual shipbuilding issuer in KP and Yahoo; distinct from `003490` |
| New / 신규 `090430.KS` | Amorepacific Corporation / 아모레퍼시픽 | Actual cosmetics operating company in KP and Yahoo; distinct from `002790` |
| New / 신규 `079550.KS` | LIG Defense & Aerospace Co., Ltd. / LIG디펜스앤에어로스페이스 | Current KP/Yahoo name; formerly LIG Nex1 |
| New / 신규 `042700.KS` | HANMI Semiconductor Co., Ltd. / 한미반도체 | KOSPI in KP and Yahoo `KSC`; it does not receive `.KQ` |

`LEGACY_SYMBOL_ALIASES` exports exactly the five old `.KQ` → canonical `.KS` mappings above for consumers that normalize saved links, API inputs or browser state. Alias keys are excluded from `US_STOCKS`, `KR_STOCKS` and all canonical metadata maps; aliases do not increase the universe size. This constant alone does not implement redirects or migrate browser storage. Quote ingestion, API/frontend normalization and integration tests are handled separately from this catalog change.

`LEGACY_SYMBOL_ALIASES`는 잘못된 옛 `.KQ` 다섯 개를 현재 `.KS`로 연결하는 상수다. 저장 링크·API 입력·브라우저 상태를 정규화하는 쪽에서 사용할 수 있다. 별칭 키는 종목 목록과 메타데이터에 추가하지 않으므로 종목 수가 늘지 않는다. 상수 선언 자체가 리다이렉트나 브라우저 저장소 이전을 실행하지 않는다. 시세 수집과 API·프론트엔드 통합은 이 목록 변경과 별도로 반영한다.

## US — 101 companies / 미국 101개 기업

Rows follow `US_STOCKS`; **51–101 are additions**. Market codes are listings, not headquarters. English/Korean columns show configured display names. Rows 1–100 were verified on 2026-09-13 and row 101 on 2026-12-31, using the directory source plus Yahoo (`Y`).

`US_STOCKS` 순서이며 **51–101번이 신규 기업**이다. 영문·한글 열은 설정에 저장된 표시명이고 시장 열은 상장 시장이다. 1–100번은 2026-09-13, 101번은 2026-12-31에 표기한 공식 디렉터리 및 Yahoo로 확인했다.

| # | Symbol / 심볼 | Market / 시장 | English name / 영문명 | Korean name / 한글명 후보 | Sector / 업종 | Sources / 출처 |
|---|---|---|---|---|---|---|
| 1 | `AAPL` | US / NASDAQ | Apple | 애플 | Technology | [NQ][NQ] + [Y][Y] |
| 2 | `MSFT` | US / NASDAQ | Microsoft | 마이크로소프트 | Technology | [NQ][NQ] + [Y][Y] |
| 3 | `GOOGL` | US / NASDAQ | Alphabet | 알파벳 | Technology | [NQ][NQ] + [Y][Y] |
| 4 | `AMZN` | US / NASDAQ | Amazon | 아마존 | Consumer | [NQ][NQ] + [Y][Y] |
| 5 | `NVDA` | US / NASDAQ | Nvidia | 엔비디아 | Technology | [NQ][NQ] + [Y][Y] |
| 6 | `META` | US / NASDAQ | Meta Platforms | 메타 플랫폼스 | Technology | [NQ][NQ] + [Y][Y] |
| 7 | `TSLA` | US / NASDAQ | Tesla | 테슬라 | Consumer | [NQ][NQ] + [Y][Y] |
| 8 | `BRK-B` | US / NYSE | Berkshire Hathaway | 버크셔 해서웨이 | Financial | [NY][NY] + [Y][Y] |
| 9 | `JPM` | US / NYSE | JPMorgan Chase | JP모건 체이스 | Financial | [NY][NY] + [Y][Y] |
| 10 | `V` | US / NYSE | Visa | 비자 | Financial | [NY][NY] + [Y][Y] |
| 11 | `JNJ` | US / NYSE | Johnson & Johnson | 존슨앤드존슨 | Healthcare | [NY][NY] + [Y][Y] |
| 12 | `UNH` | US / NYSE | UnitedHealth | 유나이티드헬스 | Healthcare | [NY][NY] + [Y][Y] |
| 13 | `WMT` | US / NASDAQ | Walmart | 월마트 | Consumer | [NQ][NQ] + [Y][Y] |
| 14 | `MA` | US / NYSE | Mastercard | 마스터카드 | Financial | [NY][NY] + [Y][Y] |
| 15 | `PG` | US / NYSE | Procter & Gamble | 프록터앤드갬블 | Consumer | [NY][NY] + [Y][Y] |
| 16 | `HD` | US / NYSE | Home Depot | 홈디포 | Consumer | [NY][NY] + [Y][Y] |
| 17 | `XOM` | US / NYSE | Exxon Mobil | 엑슨모빌 | Energy | [NY][NY] + [Y][Y] |
| 18 | `CVX` | US / NYSE | Chevron | 셰브론 | Energy | [NY][NY] + [Y][Y] |
| 19 | `LLY` | US / NYSE | Eli Lilly | 일라이 릴리 | Healthcare | [NY][NY] + [Y][Y] |
| 20 | `ABBV` | US / NYSE | AbbVie | 애브비 | Healthcare | [NY][NY] + [Y][Y] |
| 21 | `PFE` | US / NYSE | Pfizer | 화이자 | Healthcare | [NY][NY] + [Y][Y] |
| 22 | `KO` | US / NYSE | Coca-Cola | 코카콜라 | Consumer | [NY][NY] + [Y][Y] |
| 23 | `PEP` | US / NASDAQ | PepsiCo | 펩시코 | Consumer | [NQ][NQ] + [Y][Y] |
| 24 | `MRK` | US / NYSE | Merck | 머크 | Healthcare | [NY][NY] + [Y][Y] |
| 25 | `COST` | US / NASDAQ | Costco | 코스트코 | Consumer | [NQ][NQ] + [Y][Y] |
| 26 | `AVGO` | US / NASDAQ | Broadcom | 브로드컴 | Technology | [NQ][NQ] + [Y][Y] |
| 27 | `AMD` | US / NASDAQ | AMD | AMD | Technology | [NQ][NQ] + [Y][Y] |
| 28 | `ORCL` | US / NYSE | Oracle | 오라클 | Technology | [NY][NY] + [Y][Y] |
| 29 | `CRM` | US / NYSE | Salesforce | 세일즈포스 | Technology | [NY][NY] + [Y][Y] |
| 30 | `NFLX` | US / NASDAQ | Netflix | 넷플릭스 | Communication | [NQ][NQ] + [Y][Y] |
| 31 | `ADBE` | US / NASDAQ | Adobe | 어도비 | Technology | [NQ][NQ] + [Y][Y] |
| 32 | `CSCO` | US / NASDAQ | Cisco | 시스코 | Technology | [NQ][NQ] + [Y][Y] |
| 33 | `ACN` | US / NYSE | Accenture | 액센츄어 | Technology | [NY][NY] + [Y][Y] |
| 34 | `TXN` | US / NASDAQ | Texas Instruments | 텍사스 인스트루먼트 | Technology | [NQ][NQ] + [Y][Y] |
| 35 | `INTC` | US / NASDAQ | Intel | 인텔 | Technology | [NQ][NQ] + [Y][Y] |
| 36 | `QCOM` | US / NASDAQ | Qualcomm | 퀄컴 | Technology | [NQ][NQ] + [Y][Y] |
| 37 | `INTU` | US / NASDAQ | Intuit | 인튜이트 | Technology | [NQ][NQ] + [Y][Y] |
| 38 | `AMAT` | US / NASDAQ | Applied Materials | 어플라이드 머티어리얼즈 | Technology | [NQ][NQ] + [Y][Y] |
| 39 | `BKNG` | US / NASDAQ | Booking Holdings | 부킹 홀딩스 | Consumer | [NQ][NQ] + [Y][Y] |
| 40 | `ISRG` | US / NASDAQ | Intuitive Surgical | 인튜이티브 서지컬 | Healthcare | [NQ][NQ] + [Y][Y] |
| 41 | `MDLZ` | US / NASDAQ | Mondelez | 몬델리즈 | Consumer | [NQ][NQ] + [Y][Y] |
| 42 | `ADP` | US / NASDAQ | ADP | ADP | Technology | [NQ][NQ] + [Y][Y] |
| 43 | `REGN` | US / NASDAQ | Regeneron | 리제네론 | Healthcare | [NQ][NQ] + [Y][Y] |
| 44 | `VRTX` | US / NASDAQ | Vertex Pharma | 버텍스 파마슈티컬 | Healthcare | [NQ][NQ] + [Y][Y] |
| 45 | `GILD` | US / NASDAQ | Gilead Sciences | 길리어드 사이언스 | Healthcare | [NQ][NQ] + [Y][Y] |
| 46 | `PANW` | US / NASDAQ | Palo Alto Networks | 팰로앨토 네트웍스 | Technology | [NQ][NQ] + [Y][Y] |
| 47 | `LRCX` | US / NASDAQ | Lam Research | 램리서치 | Technology | [NQ][NQ] + [Y][Y] |
| 48 | `MU` | US / NASDAQ | Micron | 마이크론 | Technology | [NQ][NQ] + [Y][Y] |
| 49 | `KLAC` | US / NASDAQ | KLA Corp | KLA | Technology | [NQ][NQ] + [Y][Y] |
| 50 | `SNPS` | US / NASDAQ | Synopsys | 시놉시스 | Technology | [NQ][NQ] + [Y][Y] |
| 51 | `BAC` | US / NYSE | Bank of America Corporation | 뱅크 오브 아메리카 | Financial | [NY][NY] + [Y][Y] |
| 52 | `WFC` | US / NYSE | Wells Fargo & Company | 웰스파고 | Financial | [NY][NY] + [Y][Y] |
| 53 | `GS` | US / NYSE | The Goldman Sachs Group, Inc. | 골드만삭스 그룹 | Financial | [NY][NY] + [Y][Y] |
| 54 | `MS` | US / NYSE | Morgan Stanley | 모건스탠리 | Financial | [NY][NY] + [Y][Y] |
| 55 | `C` | US / NYSE | Citigroup Inc. | 씨티그룹 | Financial | [NY][NY] + [Y][Y] |
| 56 | `AXP` | US / NYSE | American Express Company | 아메리칸 익스프레스 | Financial | [NY][NY] + [Y][Y] |
| 57 | `SCHW` | US / NYSE | The Charles Schwab Corporation | 찰스 슈왑 | Financial | [NY][NY] + [Y][Y] |
| 58 | `BLK` | US / NYSE | BlackRock, Inc. | 블랙록 | Financial | [NY][NY] + [Y][Y] |
| 59 | `BX` | US / NYSE | Blackstone Inc. | 블랙스톤 | Financial | [NY][NY] + [Y][Y] |
| 60 | `SPGI` | US / NYSE | S&P Global Inc. | S&P 글로벌 | Financial | [NY][NY] + [Y][Y] |
| 61 | `CME` | US / NASDAQ | CME Group Inc. | CME 그룹 | Financial | [NQ][NQ] + [Y][Y] |
| 62 | `KKR` | US / NYSE | KKR & Co. Inc. | KKR | Financial | [NY][NY] + [Y][Y] |
| 63 | `GE` | US / NYSE | GE Aerospace | GE 에어로스페이스 | Industrial | [NY][NY] + [Y][Y] |
| 64 | `GEV` | US / NYSE | GE Vernova Inc. | GE 버노바 | Industrial | [NY][NY] + [Y][Y] |
| 65 | `CAT` | US / NYSE | Caterpillar Inc. | 캐터필러 | Industrial | [NY][NY] + [Y][Y] |
| 66 | `RTX` | US / NYSE | RTX Corporation | RTX | Industrial | [NY][NY] + [Y][Y] |
| 67 | `UNP` | US / NYSE | Union Pacific Corporation | 유니언 퍼시픽 | Transportation | [NY][NY] + [Y][Y] |
| 68 | `BA` | US / NYSE | The Boeing Company | 보잉 | Industrial | [NY][NY] + [Y][Y] |
| 69 | `HON` | US / NASDAQ | Honeywell International Inc. | 허니웰 인터내셔널 | Industrial | [NQ][NQ] + [Y][Y] |
| 70 | `LMT` | US / NYSE | Lockheed Martin Corporation | 록히드 마틴 | Industrial | [NY][NY] + [Y][Y] |
| 71 | `DE` | US / NYSE | Deere & Company | 디어 앤 컴퍼니 | Industrial | [NY][NY] + [Y][Y] |
| 72 | `ETN` | US / NYSE | Eaton Corporation plc | 이튼 | Industrial | [NY][NY] + [Y][Y] |
| 73 | `UPS` | US / NYSE | United Parcel Service, Inc. | 유나이티드 파슬 서비스 | Transportation | [NY][NY] + [Y][Y] |
| 74 | `NOC` | US / NYSE | Northrop Grumman Corporation | 노스럽 그러먼 | Industrial | [NY][NY] + [Y][Y] |
| 75 | `TMO` | US / NYSE | Thermo Fisher Scientific Inc. | 써모 피셔 사이언티픽 | Healthcare | [NY][NY] + [Y][Y] |
| 76 | `DHR` | US / NYSE | Danaher Corporation | 다나허 | Healthcare | [NY][NY] + [Y][Y] |
| 77 | `ABT` | US / NYSE | Abbott Laboratories | 애보트 래버러토리스 | Healthcare | [NY][NY] + [Y][Y] |
| 78 | `AMGN` | US / NASDAQ | Amgen Inc. | 암젠 | Healthcare | [NQ][NQ] + [Y][Y] |
| 79 | `BSX` | US / NYSE | Boston Scientific Corporation | 보스턴 사이언티픽 | Healthcare | [NY][NY] + [Y][Y] |
| 80 | `SYK` | US / NYSE | Stryker Corporation | 스트라이커 | Healthcare | [NY][NY] + [Y][Y] |
| 81 | `MDT` | US / NYSE | Medtronic plc | 메드트로닉 | Healthcare | [NY][NY] + [Y][Y] |
| 82 | `ZTS` | US / NYSE | Zoetis Inc. | 조에티스 | Healthcare | [NY][NY] + [Y][Y] |
| 83 | `IBM` | US / NYSE | International Business Machines Corporation | IBM | Technology | [NY][NY] + [Y][Y] |
| 84 | `NOW` | US / NYSE | ServiceNow, Inc. | 서비스나우 | Technology | [NY][NY] + [Y][Y] |
| 85 | `PLTR` | US / NASDAQ | Palantir Technologies Inc. | 팔란티어 테크놀로지스 | Technology | [NQ][NQ] + [Y][Y] |
| 86 | `ANET` | US / NYSE | Arista Networks, Inc. | 아리스타 네트웍스 | Technology | [NY][NY] + [Y][Y] |
| 87 | `CDNS` | US / NASDAQ | Cadence Design Systems, Inc. | 케이던스 디자인 시스템즈 | Technology | [NQ][NQ] + [Y][Y] |
| 88 | `CRWD` | US / NASDAQ | CrowdStrike Holdings, Inc. | 크라우드스트라이크 홀딩스 | Technology | [NQ][NQ] + [Y][Y] |
| 89 | `APP` | US / NASDAQ | AppLovin Corporation | 앱러빈 | Technology | [NQ][NQ] + [Y][Y] |
| 90 | `UBER` | US / NYSE | Uber Technologies, Inc. | 우버 테크놀로지스 | Transportation | [NY][NY] + [Y][Y] |
| 91 | `DIS` | US / NYSE | The Walt Disney Company | 월트 디즈니 | Communication | [NY][NY] + [Y][Y] |
| 92 | `TMUS` | US / NASDAQ | T-Mobile US, Inc. | 티모바일 US | Communication | [NQ][NQ] + [Y][Y] |
| 93 | `VZ` | US / NYSE | Verizon Communications Inc. | 버라이즌 커뮤니케이션스 | Communication | [NY][NY] + [Y][Y] |
| 94 | `MCD` | US / NYSE | McDonald's Corporation | 맥도날드 | Consumer | [NY][NY] + [Y][Y] |
| 95 | `NKE` | US / NYSE | NIKE, Inc. | 나이키 | Consumer | [NY][NY] + [Y][Y] |
| 96 | `LOW` | US / NYSE | Lowe's Companies, Inc. | 로우스 | Consumer | [NY][NY] + [Y][Y] |
| 97 | `SBUX` | US / NASDAQ | Starbucks Corporation | 스타벅스 | Consumer | [NQ][NQ] + [Y][Y] |
| 98 | `NEE` | US / NYSE | NextEra Energy, Inc. | 넥스테라 에너지 | Utilities | [NY][NY] + [Y][Y] |
| 99 | `DUK` | US / NYSE | Duke Energy Corporation | 듀크 에너지 | Utilities | [NY][NY] + [Y][Y] |
| 100 | `SO` | US / NYSE | The Southern Company | 서던 컴퍼니 | Utilities | [NY][NY] + [Y][Y] |
| 101 | `ANT` | US / NASDAQ | Anthropic, PBC | 앤트로픽 | Technology | [NQ][NQ] + [Y][Y] |

## KR — 100 companies / 한국 100개 기업

Rows follow `KR_STOCKS`; **51–100 are additions**. `.KS` identifies KOSPI and `.KQ` identifies KOSDAQ. English/Korean columns show configured display names. Every row was verified on 2026-09-13 using its market master plus Yahoo (`Y`).

`KR_STOCKS` 순서이며 **51–100번이 신규 기업**이다. `.KS`는 KOSPI, `.KQ`는 KOSDAQ이다. 영문·한글 열은 설정에 저장된 표시명이며 각 행은 2026-09-13에 표기한 공식 마스터 및 Yahoo로 확인했다.

| # | Symbol / 심볼 | Market / 시장 | English name / 영문명 | Korean name / 한글명 후보 | Sector / 업종 | Sources / 출처 |
|---|---|---|---|---|---|---|
| 1 | `005930.KS` | KR / KOSPI | Samsung Electronics | 삼성전자 | Semiconductor | [KP][KP] + [Y][Y] |
| 2 | `000660.KS` | KR / KOSPI | SK Hynix | SK하이닉스 | Semiconductor | [KP][KP] + [Y][Y] |
| 3 | `373220.KS` | KR / KOSPI | LG Energy Solution | LG에너지솔루션 | Battery | [KP][KP] + [Y][Y] |
| 4 | `005380.KS` | KR / KOSPI | Hyundai Motor | 현대차 | Auto | [KP][KP] + [Y][Y] |
| 5 | `000270.KS` | KR / KOSPI | Kia | 기아 | Auto | [KP][KP] + [Y][Y] |
| 6 | `207940.KS` | KR / KOSPI | Samsung Biologics | 삼성바이오로직스 | Bio | [KP][KP] + [Y][Y] |
| 7 | `006400.KS` | KR / KOSPI | Samsung SDI | 삼성SDI | Battery | [KP][KP] + [Y][Y] |
| 8 | `035420.KS` | KR / KOSPI | NAVER | 네이버 | Internet | [KP][KP] + [Y][Y] |
| 9 | `035720.KS` | KR / KOSPI | Kakao | 카카오 | Internet | [KP][KP] + [Y][Y] |
| 10 | `005490.KS` | KR / KOSPI | POSCO Holdings | POSCO홀딩스 | Steel | [KP][KP] + [Y][Y] |
| 11 | `068270.KS` | KR / KOSPI | Celltrion | 셀트리온 | Bio | [KP][KP] + [Y][Y] |
| 12 | `028260.KS` | KR / KOSPI | Samsung C&T | 삼성물산 | Holding | [KP][KP] + [Y][Y] |
| 13 | `105560.KS` | KR / KOSPI | KB Financial | KB금융 | Financial | [KP][KP] + [Y][Y] |
| 14 | `055550.KS` | KR / KOSPI | Shinhan Financial | 신한지주 | Financial | [KP][KP] + [Y][Y] |
| 15 | `012330.KS` | KR / KOSPI | Hyundai Mobis | 현대모비스 | Auto Parts | [KP][KP] + [Y][Y] |
| 16 | `066570.KS` | KR / KOSPI | LG Electronics | LG전자 | Electronics | [KP][KP] + [Y][Y] |
| 17 | `003670.KS` | KR / KOSPI | POSCO Future M | 포스코퓨처엠 | Materials | [KP][KP] + [Y][Y] |
| 18 | `051910.KS` | KR / KOSPI | LG Chem | LG화학 | Chemical | [KP][KP] + [Y][Y] |
| 19 | `096770.KS` | KR / KOSPI | SK Innovation | SK이노베이션 | Energy | [KP][KP] + [Y][Y] |
| 20 | `034730.KS` | KR / KOSPI | SK | SK | Holding | [KP][KP] + [Y][Y] |
| 21 | `000810.KS` | KR / KOSPI | Samsung Fire | 삼성화재 | Insurance | [KP][KP] + [Y][Y] |
| 22 | `003550.KS` | KR / KOSPI | LG | LG | Holding | [KP][KP] + [Y][Y] |
| 23 | `032830.KS` | KR / KOSPI | Samsung Life | 삼성생명 | Insurance | [KP][KP] + [Y][Y] |
| 24 | `009150.KS` | KR / KOSPI | Samsung Electro | 삼성전기 | Components | [KP][KP] + [Y][Y] |
| 25 | `086790.KS` | KR / KOSPI | Hana Financial | 하나금융지주 | Financial | [KP][KP] + [Y][Y] |
| 26 | `010130.KS` | KR / KOSPI | Korea Zinc | 고려아연 | Non-Ferrous | [KP][KP] + [Y][Y] |
| 27 | `033780.KS` | KR / KOSPI | KT&G | KT&G | Tobacco | [KP][KP] + [Y][Y] |
| 28 | `011200.KS` | KR / KOSPI | HMM | HMM | Shipping | [KP][KP] + [Y][Y] |
| 29 | `247540.KQ` | KR / KOSDAQ | Ecopro BM | 에코프로비엠 | Battery | [KQ][KQ] + [Y][Y] |
| 30 | `377300.KS` | KR / KOSPI | Kakao Pay | 카카오페이 | Fintech | [KP][KP] + [Y][Y] |
| 31 | `030200.KS` | KR / KOSPI | KT | KT | Telecom | [KP][KP] + [Y][Y] |
| 32 | `017670.KS` | KR / KOSPI | SK Telecom | SK텔레콤 | Telecom | [KP][KP] + [Y][Y] |
| 33 | `018260.KS` | KR / KOSPI | Samsung SDS | 삼성에스디에스 | IT Services | [KP][KP] + [Y][Y] |
| 34 | `036570.KS` | KR / KOSPI | NC Corporation | 엔씨 | Gaming | [KP][KP] + [Y][Y] |
| 35 | `316140.KS` | KR / KOSPI | Woori Financial | 우리금융지주 | Financial | [KP][KP] + [Y][Y] |
| 36 | `003490.KS` | KR / KOSPI | Korean Air Lines Co., Ltd. | 대한항공 | Airlines | [KP][KP] + [Y][Y] |
| 37 | `034020.KS` | KR / KOSPI | Doosan Enerbility | 두산에너빌리티 | Industrial | [KP][KP] + [Y][Y] |
| 38 | `011170.KS` | KR / KOSPI | Lotte Chemical | 롯데케미칼 | Chemical | [KP][KP] + [Y][Y] |
| 39 | `024110.KS` | KR / KOSPI | Industrial Bank of Korea | 기업은행 | Financial | [KP][KP] + [Y][Y] |
| 40 | `010950.KS` | KR / KOSPI | S-Oil | S-Oil | Energy | [KP][KP] + [Y][Y] |
| 41 | `006800.KS` | KR / KOSPI | Mirae Asset Securities | 미래에셋증권 | Securities | [KP][KP] + [Y][Y] |
| 42 | `004020.KS` | KR / KOSPI | Hyundai Steel | 현대제철 | Steel | [KP][KP] + [Y][Y] |
| 43 | `000720.KS` | KR / KOSPI | Hyundai E&C | 현대건설 | Construction | [KP][KP] + [Y][Y] |
| 44 | `002790.KS` | KR / KOSPI | AMOREPACIFIC Holdings Corporation | 아모레퍼시픽홀딩스 | Holding | [KP][KP] + [Y][Y] |
| 45 | `138040.KS` | KR / KOSPI | Meritz Financial | 메리츠금융지주 | Financial | [KP][KP] + [Y][Y] |
| 46 | `259960.KS` | KR / KOSPI | Krafton | 크래프톤 | Gaming | [KP][KP] + [Y][Y] |
| 47 | `326030.KS` | KR / KOSPI | SK Biopharm | SK바이오팜 | Bio | [KP][KP] + [Y][Y] |
| 48 | `323410.KS` | KR / KOSPI | Kakao Bank | 카카오뱅크 | Fintech | [KP][KP] + [Y][Y] |
| 49 | `361610.KS` | KR / KOSPI | SK IE Technology | SK아이이테크놀로지 | Battery | [KP][KP] + [Y][Y] |
| 50 | `352820.KS` | KR / KOSPI | HYBE Co., Ltd. | 하이브 | Entertainment | [KP][KP] + [Y][Y] |
| 51 | `009540.KS` | KR / KOSPI | HD Korea Shipbuilding & Offshore Engineering Co., Ltd. | HD한국조선해양 | Shipbuilding | [KP][KP] + [Y][Y] |
| 52 | `329180.KS` | KR / KOSPI | HD Hyundai Heavy Industries Co., Ltd. | HD현대중공업 | Shipbuilding | [KP][KP] + [Y][Y] |
| 53 | `010140.KS` | KR / KOSPI | Samsung Heavy Industries Co., Ltd. | 삼성중공업 | Shipbuilding | [KP][KP] + [Y][Y] |
| 54 | `042660.KS` | KR / KOSPI | Hanwha Ocean Co., Ltd. | 한화오션 | Shipbuilding | [KP][KP] + [Y][Y] |
| 55 | `267260.KS` | KR / KOSPI | HD Hyundai Electric Co., Ltd. | HD현대일렉트릭 | Industrial | [KP][KP] + [Y][Y] |
| 56 | `298040.KS` | KR / KOSPI | Hyosung Heavy Industries Corporation | 효성중공업 | Industrial | [KP][KP] + [Y][Y] |
| 57 | `047810.KS` | KR / KOSPI | Korea Aerospace Industries, Ltd. | 한국항공우주 | Industrial | [KP][KP] + [Y][Y] |
| 58 | `012450.KS` | KR / KOSPI | Hanwha Aerospace Co., Ltd. | 한화에어로스페이스 | Industrial | [KP][KP] + [Y][Y] |
| 59 | `064350.KS` | KR / KOSPI | Hyundai Rotem Company | 현대로템 | Industrial | [KP][KP] + [Y][Y] |
| 60 | `079550.KS` | KR / KOSPI | LIG Defense & Aerospace Co., Ltd. | LIG디펜스앤에어로스페이스 | Industrial | [KP][KP] + [Y][Y] |
| 61 | `272210.KS` | KR / KOSPI | Hanwha Systems Co., Ltd. | 한화시스템 | Industrial | [KP][KP] + [Y][Y] |
| 62 | `010120.KS` | KR / KOSPI | LS ELECTRIC Co., Ltd. | LS ELECTRIC | Industrial | [KP][KP] + [Y][Y] |
| 63 | `006260.KS` | KR / KOSPI | LS Corp. | LS | Holding | [KP][KP] + [Y][Y] |
| 64 | `241560.KS` | KR / KOSPI | Doosan Bobcat Inc. | 두산밥캣 | Industrial | [KP][KP] + [Y][Y] |
| 65 | `000150.KS` | KR / KOSPI | Doosan Corporation | 두산 | Holding | [KP][KP] + [Y][Y] |
| 66 | `267250.KS` | KR / KOSPI | HD Hyundai Co., Ltd. | HD현대 | Holding | [KP][KP] + [Y][Y] |
| 67 | `000100.KS` | KR / KOSPI | Yuhan Corporation | 유한양행 | Bio | [KP][KP] + [Y][Y] |
| 68 | `128940.KS` | KR / KOSPI | Hanmi Pharm. Co., Ltd. | 한미약품 | Bio | [KP][KP] + [Y][Y] |
| 69 | `008930.KS` | KR / KOSPI | Hanmi Science Co., Ltd. | 한미사이언스 | Holding | [KP][KP] + [Y][Y] |
| 70 | `302440.KS` | KR / KOSPI | SK bioscience Co., Ltd. | SK바이오사이언스 | Bio | [KP][KP] + [Y][Y] |
| 71 | `145020.KQ` | KR / KOSDAQ | Hugel, Inc. | 휴젤 | Bio | [KQ][KQ] + [Y][Y] |
| 72 | `196170.KQ` | KR / KOSDAQ | ALTEOGEN Inc. | 알테오젠 | Bio | [KQ][KQ] + [Y][Y] |
| 73 | `141080.KQ` | KR / KOSDAQ | LigaChem Biosciences Inc. | 리가켐바이오 | Bio | [KQ][KQ] + [Y][Y] |
| 74 | `214150.KQ` | KR / KOSDAQ | CLASSYS Inc. | 클래시스 | Healthcare | [KQ][KQ] + [Y][Y] |
| 75 | `214450.KQ` | KR / KOSDAQ | PharmaResearch Co., Ltd. | 파마리서치 | Bio | [KQ][KQ] + [Y][Y] |
| 76 | `086520.KQ` | KR / KOSDAQ | EcoPro Co., Ltd. | 에코프로 | Holding | [KQ][KQ] + [Y][Y] |
| 77 | `348370.KQ` | KR / KOSDAQ | Enchem Co., Ltd. | 엔켐 | Battery | [KQ][KQ] + [Y][Y] |
| 78 | `058470.KQ` | KR / KOSDAQ | LEENO Industrial Inc. | 리노공업 | Semiconductor | [KQ][KQ] + [Y][Y] |
| 79 | `042700.KS` | KR / KOSPI | HANMI Semiconductor Co., Ltd. | 한미반도체 | Semiconductor | [KP][KP] + [Y][Y] |
| 80 | `039030.KQ` | KR / KOSDAQ | EO Technics Co., Ltd. | 이오테크닉스 | Semiconductor | [KQ][KQ] + [Y][Y] |
| 81 | `240810.KQ` | KR / KOSDAQ | Wonik IPS Co., Ltd. | 원익IPS | Semiconductor | [KQ][KQ] + [Y][Y] |
| 82 | `403870.KQ` | KR / KOSDAQ | HPSP Co., Ltd. | HPSP | Semiconductor | [KQ][KQ] + [Y][Y] |
| 83 | `086280.KS` | KR / KOSPI | Hyundai Glovis Co., Ltd. | 현대글로비스 | Transportation | [KP][KP] + [Y][Y] |
| 84 | `028050.KS` | KR / KOSPI | Samsung E&A Co., Ltd. | 삼성E&A | Construction | [KP][KP] + [Y][Y] |
| 85 | `047050.KS` | KR / KOSPI | POSCO International Corporation | 포스코인터내셔널 | Industrial | [KP][KP] + [Y][Y] |
| 86 | `011070.KS` | KR / KOSPI | LG Innotek Co., Ltd. | LG이노텍 | Components | [KP][KP] + [Y][Y] |
| 87 | `032640.KS` | KR / KOSPI | LG Uplus Corp. | LG유플러스 | Telecom | [KP][KP] + [Y][Y] |
| 88 | `402340.KS` | KR / KOSPI | SK Square Co., Ltd. | SK스퀘어 | Holding | [KP][KP] + [Y][Y] |
| 89 | `030000.KS` | KR / KOSPI | Cheil Worldwide Inc. | 제일기획 | Communication | [KP][KP] + [Y][Y] |
| 90 | `097950.KS` | KR / KOSPI | CJ CheilJedang Corporation | CJ제일제당 | Consumer | [KP][KP] + [Y][Y] |
| 91 | `090430.KS` | KR / KOSPI | Amorepacific Corporation | 아모레퍼시픽 | Cosmetics | [KP][KP] + [Y][Y] |
| 92 | `071050.KS` | KR / KOSPI | Korea Investment Holdings Co., Ltd. | 한국금융지주 | Financial | [KP][KP] + [Y][Y] |
| 93 | `005830.KS` | KR / KOSPI | DB Insurance Co., Ltd. | DB손해보험 | Insurance | [KP][KP] + [Y][Y] |
| 94 | `016360.KS` | KR / KOSPI | Samsung Securities Co., Ltd. | 삼성증권 | Securities | [KP][KP] + [Y][Y] |
| 95 | `039490.KS` | KR / KOSPI | Kiwoom Securities Co., Ltd. | 키움증권 | Securities | [KP][KP] + [Y][Y] |
| 96 | `078930.KS` | KR / KOSPI | GS Holdings Corp. | GS | Holding | [KP][KP] + [Y][Y] |
| 97 | `021240.KS` | KR / KOSPI | Coway Co., Ltd. | 코웨이 | Consumer | [KP][KP] + [Y][Y] |
| 98 | `009830.KS` | KR / KOSPI | Hanwha Solutions Corporation | 한화솔루션 | Chemical | [KP][KP] + [Y][Y] |
| 99 | `035250.KS` | KR / KOSPI | Kangwon Land, Inc. | 강원랜드 | Consumer | [KP][KP] + [Y][Y] |
| 100 | `004990.KS` | KR / KOSPI | LOTTE Corporation | 롯데지주 | Holding | [KP][KP] + [Y][Y] |

## Focused validation / 설정 검증

Run from the repository root / 저장소 루트에서 실행:

```bash
cd backend
.venv/bin/python -m pytest tests/test_config.py -q -p no:cacheprovider
```

The 30 focused config cases cover exact 101/100 counts, the same counts in the smoke test, unique symbols, preservation of the original company order, complete canonical metadata, supported sectors, Hangul-only exports, verified exchange suffixes, the five aliases, and corrected issuer identities. These tests are offline contracts; repeat the source/provider checks above when changing the actual catalog.

설정 테스트 30개는 시장별 정확한 종목 수(101개, 100개)·스모크 테스트의 기대값·중복 방지·기존 회사 순서·메타데이터 완전성·지원 업종·한글 내보내기·거래소 접미사·별칭 다섯 개·회사명 정정을 검증한다. 테스트는 오프라인 계약 검증이므로 실제 목록을 바꿀 때는 공식 자료와 공급자를 다시 확인해야 한다.

[NQ]: https://www.nasdaqtrader.com/dynamic/SymDir/nasdaqlisted.txt
[NY]: https://www.nasdaqtrader.com/dynamic/SymDir/otherlisted.txt
[KP]: https://new.real.download.dws.co.kr/common/master/kospi_code.mst.zip
[KQ]: https://new.real.download.dws.co.kr/common/master/kosdaq_code.mst.zip
[KP-PARSER]: https://github.com/koreainvestment/open-trading-api/blob/main/stocks_info/kis_kospi_code_mst.py
[KQ-PARSER]: https://github.com/koreainvestment/open-trading-api/blob/main/stocks_info/kis_kosdaq_code_mst.py
[Y]: https://query1.finance.yahoo.com/v7/finance/quote
