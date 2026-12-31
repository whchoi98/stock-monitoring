# Stock universe / 주식 유니버스

검증일 / Verification date: **2026-09-13 (UTC)**, US rows 101–200 and KR rows 101–200 **2026-12-31**. Source of truth / 설정 원본: `backend/app/core/config.py`.

## Selection policy / 선정 기준

The universe contains **200 US-listed companies and 200 Korean-listed companies** (ADR-008). It is a manually curated selection of established major public companies across sectors, not a dynamically maintained market-cap top 200 or an exchange index. The first 50 companies in each market retain their original order; rows 51–100 below are the 2026-09-13 additions, `ANT` (US row 101) followed on 2026-12-31, and rows 102–200 (US) and 101–200 (KR) are the largest remaining companies by market cap on that day under the rules below. The five incorrect Korean exchange suffixes are corrected without moving their companies.

미국 상장 기업 200개와 한국 상장 기업 200개를 선정한 고정 목록이다(ADR-008). 실시간 시가총액 상위 200개나 거래소 지수 구성 종목을 보장하지 않는다. 기존 50개 회사의 순서를 유지하고 각 시장의 51–100번에 신규 50개를 추가했으며, 2026-12-31에 미국 101번으로 `ANT`를 추가했다. 미국 102–200번과 한국 101–200번은 같은 날 아래 기준에 맞는 나머지 기업을 시가총액이 큰 순서로 추가한 것이다. 잘못된 한국 거래소 접미사 다섯 개는 회사의 위치를 유지한 채 바로잡았다.

- Include common/ordinary shares of operating companies and listed holding companies. A separately listed parent and subsidiary are distinct issuers; additional share classes of one issuer are excluded. US means the trading market, not incorporation country (for example, Accenture, Eaton and Medtronic).
- Exclude ETFs, ETNs, funds, preferred shares, test securities and duplicate issuer share classes. Keep `GOOGL` only for Alphabet and `BRK-B` only for Berkshire Hathaway; the latter is the Yahoo spelling of the official directory's `BRK.B`.
- The 2026-12-31 US additions also exclude depositary receipts, partnership units and companies that report in a currency other than USD. Yahoo divides a dollar price by a book value in the reporting currency for those, so its P/B came out as 65 for TSMC, 1,163 for ASML and 64 for SAP. TSMC, ASML, Novartis and Toyota are therefore not in the universe.
- Append verified additions rather than replacing the original companies to chase a market-cap ranking. Before a future revision, recheck the current official market master/directory, provider symbol, issuer identity and metadata coverage; mergers, delistings and exchange transfers require explicit review.
- English names for additions use full company names. Korean names use official listed names or customary Korean display names. Existing shortened display names are retained except for the corrections below. Per-market name/sector dictionaries cover every symbol; combined names/sectors cover exactly 400 canonical symbols.
- Preserve the existing Hangul-only `STOCK_NAMES_KO` export: candidates such as `KT`, `LG`, `IBM`, `KKR`, `RTX`, `LS`, `LS ELECTRIC` and `HPSP` are present in the Korean-name candidate maps but intentionally omitted from that export when they contain no Hangul. This preserves the existing optional `name_ko` behavior.

보통주와 상장 지주회사를 대상으로 하며 ETF·ETN·펀드·우선주·테스트 종목·동일 회사의 중복 주식 종류는 제외한다. 별도로 상장된 모회사와 자회사는 서로 다른 발행사로 취급한다. 신규 기업은 영문 회사명과 한글명 후보, 업종을 모두 등록했다. 2026-12-31에 추가한 미국 기업에서는 예탁증서, 파트너십 지분, 달러가 아닌 통화로 보고하는 회사도 제외했다. Yahoo가 달러 가격을 보고 통화의 장부가로 나눠 PBR이 TSMC 65, ASML 1,163, SAP 64로 나오기 때문이다. 그래서 TSMC, ASML, 노바티스, 도요타는 목록에 없다. 관용 표기가 라틴 문자뿐인 이름은 후보 맵에는 존재하지만 기존 규약대로 `STOCK_NAMES_KO`에서는 제외한다. 이후 목록 변경도 상장 자료와 공급자 심볼을 다시 확인하는 수동 검토를 거친다.

Sectors are the application's maintained categories, not a claim of official GICS classification. Every sector is supported by `SECTOR_INDICATOR_MAP`. This revision adds `Airlines` and `Transportation` (oil and USD/KRW exposure) and `Utilities` (rates and energy exposure); Korean Air is `Airlines`, and AMOREPACIFIC Holdings is `Holding`. The 2026-12-31 revision adds `Real Estate` (US 10-year yield and copper). Indicator associations are contextual links, not quantitative correlation or investment claims.

업종은 앱 자체 분류이며 공식 GICS 분류를 뜻하지 않는다. 모든 업종은 `SECTOR_INDICATOR_MAP`에 연결된다. `Airlines`·`Transportation`은 유가와 원/달러, `Utilities`는 금리와 에너지 지표를 연결한다. 2026-12-31에 `Real Estate`를 추가해 미 국채 10년 금리와 구리를 연결했다. 대한항공은 항공, 아모레퍼시픽홀딩스는 지주 업종으로 정정했다. 지표 연결은 참고 맥락이며 수익률 상관관계를 검증한 값이 아니다.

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

**2026-12-31, 200 per market:** the 99 US additions (26 Nasdaq, 73 NYSE) are in the same day's directories (footer `File Creation Time: 1231202610:01`) with `ETF=N` and `Test Issue=N`. `T`, `MO`, `NEM` and `TT` are listed by company name only, like `V`, and were confirmed as equities by Yahoo. The 100 KR additions (77 KOSPI, 23 KOSDAQ) come from `kospi_code.mst` (2026-12-29 22:35) and `kosdaq_code.mst` (2026-12-30 20:58): stock group `ST`, preferred-share flag `0`, no trading halt, liquidation trading or administrative designation, no SPAC, ranked by the master's market cap. One Yahoo batch per market returned 200/200 equities with a positive price and market cap in 0.40 seconds (US) and 0.31 seconds (KR). The exchange split is now 68 Nasdaq + 132 NYSE and 165 KOSPI + 35 KOSDAQ.

**2026-12-31, 시장별 200개:** 미국 신규 99개(Nasdaq 26, NYSE 73)는 같은 날 디렉터리(footer `File Creation Time: 1231202610:01`)에 `ETF=N`, `Test Issue=N`으로 있다. `T`, `MO`, `NEM`, `TT`는 `V`처럼 회사명만 적혀 있어 Yahoo의 주식 유형으로 확인했다. 한국 신규 100개(KOSPI 77, KOSDAQ 23)는 `kospi_code.mst`(2026-12-29 22:35)와 `kosdaq_code.mst`(2026-12-30 20:58)에서 주식 그룹 `ST`, 우선주 구분 `0`이고 거래정지, 정리매매, 관리종목, SPAC이 아닌 기업을 마스터의 시가총액 순서로 골랐다. Yahoo 배치 한 번으로 시장마다 200개 모두 양수 가격과 시가총액을 받았다(미국 0.40초, 한국 0.31초). 거래소 구성은 Nasdaq 68개와 NYSE 132개, KOSPI 165개와 KOSDAQ 35개다.

**2026-12-31, `348370.KQ`:** the KOSDAQ master of that day marks 엔켐 (Enchem), listed here since 2026-09-13, as halted and under administrative designation. It stays in the universe; its price does not move while it is halted. / 2026-09-13에 추가한 엔켐은 이날 KOSDAQ 마스터에 거래정지와 관리종목으로 표시돼 있다. 목록에는 그대로 두며 정지된 동안 가격은 바뀌지 않는다.

Downloaded-file SHA-256 / 다운로드 자료 식별값:

| Source | SHA-256 |
|---|---|
| NQ | `79425e89a2f6dc25e087f6415fbd04d415c4fd790466e63e1028e8cb4642bdd8` |
| NY | `0c078a812bf8056e37e1dcec42a9532d4b7b908d839c72ac3cacc346eaa12bc0` |
| NQ (2026-12-31) | `aa2af3129a744b6e3922c237f31877672b21e4f1725f02a8487ad4fdca5a8641` |
| KP | `110655b855e276d4e8fc3743a3ac99cf7e79c3031eaaf3bd2a2104d42bdcb95c` |
| KQ | `91c520e2838f4c6eb39379553b62e0210a1d4e2610242ac1ee7c0885729de3c1` |
| NY (2026-12-31) | `bec3b53889954a5b4a3de9343611828c2c522c24091cb4e540a332fb89fbd497` |
| KP (2026-12-31, ZIP) | `3249668cbaa7d4a56c0da5cd804815eb551d68204b9e9fd23a59f4baa055dd5c` |
| KQ (2026-12-31, ZIP) | `e3b06027b2d48b4487c86c57c821624eb5049aa2c9b838b14b66d3f2891dcafa` |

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

## US — 200 companies / 미국 200개 기업

Rows follow `US_STOCKS`; **51–200 are additions**. Market codes are listings, not headquarters. English/Korean columns show configured display names. Rows 1–100 were verified on 2026-09-13 and rows 101–200 on 2026-12-31, using the directory source plus Yahoo (`Y`).

`US_STOCKS` 순서이며 **51–200번이 신규 기업**이다. 영문·한글 열은 설정에 저장된 표시명이고 시장 열은 상장 시장이다. 1–100번은 2026-09-13, 101–200번은 2026-12-31에 표기한 공식 디렉터리 및 Yahoo로 확인했다.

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
| 102 | `SPCX` | US / NASDAQ | Space Exploration Technologies Corp. | 스페이스X | Industrial | [NQ][NQ] + [Y][Y] |
| 103 | `PM` | US / NYSE | Philip Morris International Inc. | 필립모리스 인터내셔널 | Consumer | [NY][NY] + [Y][Y] |
| 104 | `AZN` | US / NYSE | AstraZeneca PLC | 아스트라제네카 | Healthcare | [NY][NY] + [Y][Y] |
| 105 | `LIN` | US / NASDAQ | Linde plc | 린데 | Materials | [NQ][NQ] + [Y][Y] |
| 106 | `DELL` | US / NYSE | Dell Technologies Inc. | 델 테크놀로지스 | Technology | [NY][NY] + [Y][Y] |
| 107 | `SHOP` | US / NASDAQ | Shopify Inc. | 쇼피파이 | Technology | [NQ][NQ] + [Y][Y] |
| 108 | `WELL` | US / NYSE | Welltower Inc. | 웰타워 | Real Estate | [NY][NY] + [Y][Y] |
| 109 | `APH` | US / NYSE | Amphenol Corporation | 암페놀 | Technology | [NY][NY] + [Y][Y] |
| 110 | `TTE` | US / NYSE | TotalEnergies SE | 토탈에너지스 | Energy | [NY][NY] + [Y][Y] |
| 111 | `ADI` | US / NASDAQ | Analog Devices, Inc. | 아날로그 디바이스 | Technology | [NQ][NQ] + [Y][Y] |
| 112 | `COP` | US / NYSE | ConocoPhillips | 코노코필립스 | Energy | [NY][NY] + [Y][Y] |
| 113 | `T` | US / NYSE | AT&T Inc. | AT&T | Communication | [NY][NY] + [Y][Y] |
| 114 | `FTNT` | US / NASDAQ | Fortinet, Inc. | 포티넷 | Technology | [NQ][NQ] + [Y][Y] |
| 115 | `TJX` | US / NYSE | The TJX Companies, Inc. | TJX 컴퍼니스 | Consumer | [NY][NY] + [Y][Y] |
| 116 | `NET` | US / NYSE | Cloudflare, Inc. | 클라우드플레어 | Technology | [NY][NY] + [Y][Y] |
| 117 | `MRVL` | US / NASDAQ | Marvell Technology, Inc. | 마벨 테크놀로지 | Technology | [NQ][NQ] + [Y][Y] |
| 118 | `CB` | US / NYSE | Chubb Limited | 처브 | Financial | [NY][NY] + [Y][Y] |
| 119 | `STX` | US / NASDAQ | Seagate Technology Holdings plc | 시게이트 테크놀로지 | Technology | [NQ][NQ] + [Y][Y] |
| 120 | `PGR` | US / NYSE | The Progressive Corporation | 프로그레시브 | Financial | [NY][NY] + [Y][Y] |
| 121 | `UBS` | US / NYSE | UBS Group AG | UBS 그룹 | Financial | [NY][NY] + [Y][Y] |
| 122 | `WDC` | US / NASDAQ | Western Digital Corporation | 웨스턴 디지털 | Technology | [NQ][NQ] + [Y][Y] |
| 123 | `MO` | US / NYSE | Altria Group, Inc. | 알트리아 그룹 | Consumer | [NY][NY] + [Y][Y] |
| 124 | `SCCO` | US / NYSE | Southern Copper Corporation | 서던 코퍼 | Materials | [NY][NY] + [Y][Y] |
| 125 | `MCK` | US / NYSE | McKesson Corporation | 매케슨 | Healthcare | [NY][NY] + [Y][Y] |
| 126 | `PLD` | US / NYSE | Prologis, Inc. | 프로로지스 | Real Estate | [NY][NY] + [Y][Y] |
| 127 | `PH` | US / NYSE | Parker-Hannifin Corporation | 파커 하니핀 | Industrial | [NY][NY] + [Y][Y] |
| 128 | `BMY` | US / NYSE | Bristol-Myers Squibb Company | 브리스톨 마이어스 스큅 | Healthcare | [NY][NY] + [Y][Y] |
| 129 | `NEM` | US / NYSE | Newmont Corporation | 뉴몬트 | Materials | [NY][NY] + [Y][Y] |
| 130 | `SNOW` | US / NYSE | Snowflake Inc. | 스노우플레이크 | Technology | [NY][NY] + [Y][Y] |
| 131 | `VLO` | US / NYSE | Valero Energy Corporation | 발레로 에너지 | Energy | [NY][NY] + [Y][Y] |
| 132 | `ABNB` | US / NASDAQ | Airbnb, Inc. | 에어비앤비 | Consumer | [NQ][NQ] + [Y][Y] |
| 133 | `HCA` | US / NYSE | HCA Healthcare, Inc. | HCA 헬스케어 | Healthcare | [NY][NY] + [Y][Y] |
| 134 | `EQIX` | US / NASDAQ | Equinix, Inc. | 에퀴닉스 | Real Estate | [NQ][NQ] + [Y][Y] |
| 135 | `MPC` | US / NYSE | Marathon Petroleum Corporation | 마라톤 페트롤리엄 | Energy | [NY][NY] + [Y][Y] |
| 136 | `MRNA` | US / NASDAQ | Moderna, Inc. | 모더나 | Healthcare | [NQ][NQ] + [Y][Y] |
| 137 | `MAR` | US / NASDAQ | Marriott International, Inc. | 메리어트 인터내셔널 | Consumer | [NQ][NQ] + [Y][Y] |
| 138 | `GD` | US / NYSE | General Dynamics Corporation | 제너럴 다이내믹스 | Industrial | [NY][NY] + [Y][Y] |
| 139 | `PSX` | US / NYSE | Phillips 66 | 필립스 66 | Energy | [NY][NY] + [Y][Y] |
| 140 | `CVS` | US / NYSE | CVS Health Corporation | CVS 헬스 | Healthcare | [NY][NY] + [Y][Y] |
| 141 | `MRSH` | US / NYSE | Marsh & McLennan Companies, Inc. | 마쉬 앤 맥레넌 | Financial | [NY][NY] + [Y][Y] |
| 142 | `ICE` | US / NYSE | Intercontinental Exchange, Inc. | 인터콘티넨털 익스체인지 | Financial | [NY][NY] + [Y][Y] |
| 143 | `COF` | US / NYSE | Capital One Financial Corporation | 캐피털 원 | Financial | [NY][NY] + [Y][Y] |
| 144 | `PWR` | US / NYSE | Quanta Services, Inc. | 콴타 서비스 | Industrial | [NY][NY] + [Y][Y] |
| 145 | `SNDK` | US / NASDAQ | Sandisk Corporation | 샌디스크 | Technology | [NQ][NQ] + [Y][Y] |
| 146 | `MMM` | US / NYSE | 3M Company | 3M | Industrial | [NY][NY] + [Y][Y] |
| 147 | `CMCSA` | US / NASDAQ | Comcast Corporation | 컴캐스트 | Communication | [NQ][NQ] + [Y][Y] |
| 148 | `HWM` | US / NYSE | Howmet Aerospace Inc. | 하우멧 에어로스페이스 | Industrial | [NY][NY] + [Y][Y] |
| 149 | `WM` | US / NYSE | Waste Management, Inc. | 웨이스트 매니지먼트 | Industrial | [NY][NY] + [Y][Y] |
| 150 | `CEG` | US / NASDAQ | Constellation Energy Corporation | 컨스텔레이션 에너지 | Utilities | [NQ][NQ] + [Y][Y] |
| 151 | `MSI` | US / NYSE | Motorola Solutions, Inc. | 모토로라 솔루션스 | Technology | [NY][NY] + [Y][Y] |
| 152 | `BNY` | US / NYSE | The Bank of New York Mellon Corporation | 뱅크 오브 뉴욕 멜론 | Financial | [NY][NY] + [Y][Y] |
| 153 | `BN` | US / NYSE | Brookfield Corporation Ltd. | 브룩필드 | Financial | [NY][NY] + [Y][Y] |
| 154 | `WMB` | US / NYSE | The Williams Companies, Inc. | 윌리엄스 컴퍼니스 | Energy | [NY][NY] + [Y][Y] |
| 155 | `AMT` | US / NYSE | American Tower Corporation | 아메리칸 타워 | Real Estate | [NY][NY] + [Y][Y] |
| 156 | `CSX` | US / NASDAQ | CSX Corporation | CSX | Transportation | [NQ][NQ] + [Y][Y] |
| 157 | `CTAS` | US / NASDAQ | Cintas Corporation | 신타스 | Industrial | [NQ][NQ] + [Y][Y] |
| 158 | `EMR` | US / NYSE | Emerson Electric Co. | 에머슨 일렉트릭 | Industrial | [NY][NY] + [Y][Y] |
| 159 | `GLW` | US / NYSE | Corning Incorporated | 코닝 | Technology | [NY][NY] + [Y][Y] |
| 160 | `MNST` | US / NASDAQ | Monster Beverage Corporation | 몬스터 베버리지 | Consumer | [NQ][NQ] + [Y][Y] |
| 161 | `ECL` | US / NYSE | Ecolab Inc. | 이콜랩 | Materials | [NY][NY] + [Y][Y] |
| 162 | `AEM` | US / NYSE | Agnico Eagle Mines Limited | 애그니코 이글 마인스 | Materials | [NY][NY] + [Y][Y] |
| 163 | `ELV` | US / NYSE | Elevance Health, Inc. | 엘리번스 헬스 | Healthcare | [NY][NY] + [Y][Y] |
| 164 | `CVNA` | US / NYSE | Carvana Co. | 카바나 | Consumer | [NY][NY] + [Y][Y] |
| 165 | `TT` | US / NYSE | Trane Technologies plc | 트레인 테크놀로지스 | Industrial | [NY][NY] + [Y][Y] |
| 166 | `JCI` | US / NYSE | Johnson Controls International plc | 존슨 컨트롤즈 | Industrial | [NY][NY] + [Y][Y] |
| 167 | `SPG` | US / NYSE | Simon Property Group, Inc. | 사이먼 프로퍼티 그룹 | Real Estate | [NY][NY] + [Y][Y] |
| 168 | `MCO` | US / NYSE | Moody's Corporation | 무디스 | Financial | [NY][NY] + [Y][Y] |
| 169 | `BAM` | US / NYSE | Brookfield Asset Management Ltd. | 브룩필드 자산운용 | Financial | [NY][NY] + [Y][Y] |
| 170 | `FCX` | US / NYSE | Freeport-McMoRan Inc. | 프리포트 맥모란 | Materials | [NY][NY] + [Y][Y] |
| 171 | `USB` | US / NYSE | U.S. Bancorp | U.S. 뱅코프 | Financial | [NY][NY] + [Y][Y] |
| 172 | `SHW` | US / NYSE | The Sherwin-Williams Company | 셔윈 윌리엄스 | Materials | [NY][NY] + [Y][Y] |
| 173 | `RCL` | US / NYSE | Royal Caribbean Cruises Ltd. | 로열 캐리비안 | Consumer | [NY][NY] + [Y][Y] |
| 174 | `PNC` | US / NYSE | The PNC Financial Services Group, Inc. | PNC 파이낸셜 | Financial | [NY][NY] + [Y][Y] |
| 175 | `TRV` | US / NYSE | The Travelers Companies, Inc. | 트래블러스 | Financial | [NY][NY] + [Y][Y] |
| 176 | `HLT` | US / NASDAQ | Hilton Worldwide Holdings Inc. | 힐튼 월드와이드 | Consumer | [NQ][NQ] + [Y][Y] |
| 177 | `EOG` | US / NYSE | EOG Resources, Inc. | EOG 리소시스 | Energy | [NY][NY] + [Y][Y] |
| 178 | `ITW` | US / NYSE | Illinois Tool Works Inc. | 일리노이 툴 웍스 | Industrial | [NY][NY] + [Y][Y] |
| 179 | `RSG` | US / NYSE | Republic Services, Inc. | 리퍼블릭 서비시스 | Industrial | [NY][NY] + [Y][Y] |
| 180 | `GM` | US / NASDAQ | General Motors Company | 제너럴 모터스 | Consumer | [NQ][NQ] + [Y][Y] |
| 181 | `KMI` | US / NYSE | Kinder Morgan, Inc. | 킨더 모건 | Energy | [NY][NY] + [Y][Y] |
| 182 | `CL` | US / NYSE | Colgate-Palmolive Company | 콜게이트 팜올리브 | Consumer | [NY][NY] + [Y][Y] |
| 183 | `DASH` | US / NASDAQ | DoorDash, Inc. | 도어대시 | Consumer | [NQ][NQ] + [Y][Y] |
| 184 | `DDOG` | US / NASDAQ | Datadog, Inc. | 데이터독 | Technology | [NQ][NQ] + [Y][Y] |
| 185 | `NSC` | US / NYSE | Norfolk Southern Corporation | 노퍽 서던 | Transportation | [NY][NY] + [Y][Y] |
| 186 | `MELI` | US / NASDAQ | MercadoLibre, Inc. | 메르카도리브레 | Consumer | [NQ][NQ] + [Y][Y] |
| 187 | `AJG` | US / NYSE | Arthur J. Gallagher & Co. | 아서 J. 갤러거 | Financial | [NY][NY] + [Y][Y] |
| 188 | `FDX` | US / NYSE | FedEx Corporation | 페덱스 | Transportation | [NY][NY] + [Y][Y] |
| 189 | `ORLY` | US / NASDAQ | O'Reilly Automotive, Inc. | 오라일리 오토모티브 | Consumer | [NQ][NQ] + [Y][Y] |
| 190 | `TGT` | US / NYSE | Target Corporation | 타깃 | Consumer | [NY][NY] + [Y][Y] |
| 191 | `SLB` | US / NYSE | SLB N.V. | 슐럼버거 | Energy | [NY][NY] + [Y][Y] |
| 192 | `CI` | US / NYSE | The Cigna Group | 시그나 그룹 | Healthcare | [NY][NY] + [Y][Y] |
| 193 | `TDG` | US / NYSE | TransDigm Group Incorporated | 트랜스다임 그룹 | Industrial | [NY][NY] + [Y][Y] |
| 194 | `COR` | US / NYSE | Cencora, Inc. | 센코라 | Healthcare | [NY][NY] + [Y][Y] |
| 195 | `AON` | US / NYSE | Aon plc | 에이온 | Financial | [NY][NY] + [Y][Y] |
| 196 | `URI` | US / NYSE | United Rentals, Inc. | 유나이티드 렌탈스 | Industrial | [NY][NY] + [Y][Y] |
| 197 | `VRT` | US / NYSE | Vertiv Holdings Co | 버티브 홀딩스 | Industrial | [NY][NY] + [Y][Y] |
| 198 | `TRGP` | US / NYSE | Targa Resources Corp. | 타르가 리소시스 | Energy | [NY][NY] + [Y][Y] |
| 199 | `MPWR` | US / NASDAQ | Monolithic Power Systems, Inc. | 모놀리식 파워 시스템즈 | Technology | [NQ][NQ] + [Y][Y] |
| 200 | `AEP` | US / NASDAQ | American Electric Power Company, Inc. | 아메리칸 일렉트릭 파워 | Utilities | [NQ][NQ] + [Y][Y] |

## KR — 200 companies / 한국 200개 기업

Rows follow `KR_STOCKS`; **51–200 are additions**. `.KS` identifies KOSPI and `.KQ` identifies KOSDAQ. English/Korean columns show configured display names. Rows 1–100 were verified on 2026-09-13 and rows 101–200 on 2026-12-31 using its market master plus Yahoo (`Y`).

`KR_STOCKS` 순서이며 **51–200번이 신규 기업**이다. `.KS`는 KOSPI, `.KQ`는 KOSDAQ이다. 영문·한글 열은 설정에 저장된 표시명이며 1–100번은 2026-09-13, 101–200번은 2026-12-31에 표기한 공식 마스터 및 Yahoo로 확인했다.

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
| 101 | `015760.KS` | KR / KOSPI | Korea Electric Power Corporation | 한국전력 | Utilities | [KP][KP] + [Y][Y] |
| 102 | `307950.KS` | KR / KOSPI | Hyundai Autoever Corporation | 현대오토에버 | IT Services | [KP][KP] + [Y][Y] |
| 103 | `0126Z0.KS` | KR / KOSPI | Samsung Epis Holdings Co., Ltd. | 삼성에피스홀딩스 | Holding | [KP][KP] + [Y][Y] |
| 104 | `180640.KS` | KR / KOSPI | Hanjin Kal | 한진칼 | Holding | [KP][KP] + [Y][Y] |
| 105 | `278470.KS` | KR / KOSPI | APR Co., Ltd. | 에이피알 | Cosmetics | [KP][KP] + [Y][Y] |
| 106 | `277810.KQ` | KR / KOSDAQ | Rainbow Robotics Co., Ltd. | 레인보우로보틱스 | Industrial | [KQ][KQ] + [Y][Y] |
| 107 | `064400.KS` | KR / KOSPI | LG CNS Co., Ltd. | LG씨엔에스 | IT Services | [KP][KP] + [Y][Y] |
| 108 | `005940.KS` | KR / KOSPI | NH Investment & Securities Co., Ltd. | NH투자증권 | Securities | [KP][KP] + [Y][Y] |
| 109 | `443060.KS` | KR / KOSPI | HD Hyundai Marine Solution Co., Ltd. | HD현대마린솔루션 | Shipbuilding | [KP][KP] + [Y][Y] |
| 110 | `003230.KS` | KR / KOSPI | Samyang Foods Co., Ltd. | 삼양식품 | Consumer | [KP][KP] + [Y][Y] |
| 111 | `161390.KS` | KR / KOSPI | Hankook Tire & Technology Co., Ltd. | 한국타이어앤테크놀로지 | Auto Parts | [KP][KP] + [Y][Y] |
| 112 | `000500.KS` | KR / KOSPI | Gaon Cable Co., Ltd. | 가온전선 | Industrial | [KP][KP] + [Y][Y] |
| 113 | `036930.KQ` | KR / KOSDAQ | Jusung Engineering Co., Ltd. | 주성엔지니어링 | Semiconductor | [KQ][KQ] + [Y][Y] |
| 114 | `000250.KQ` | KR / KOSDAQ | Sam Chun Dang Pharm Co., Ltd. | 삼천당제약 | Bio | [KQ][KQ] + [Y][Y] |
| 115 | `007660.KS` | KR / KOSPI | ISU Petasys Co., Ltd. | 이수페타시스 | Components | [KP][KP] + [Y][Y] |
| 116 | `000880.KS` | KR / KOSPI | Hanwha Corporation | 한화 | Holding | [KP][KP] + [Y][Y] |
| 117 | `029780.KS` | KR / KOSPI | Samsung Card Co., Ltd. | 삼성카드 | Financial | [KP][KP] + [Y][Y] |
| 118 | `047040.KS` | KR / KOSPI | Daewoo Engineering & Construction Co., Ltd. | 대우건설 | Construction | [KP][KP] + [Y][Y] |
| 119 | `271560.KS` | KR / KOSPI | Orion Corp. | 오리온 | Consumer | [KP][KP] + [Y][Y] |
| 120 | `310210.KQ` | KR / KOSDAQ | Voronoi, Inc. | 보로노이 | Bio | [KQ][KQ] + [Y][Y] |
| 121 | `175330.KS` | KR / KOSPI | JB Financial Group Co., Ltd. | JB금융지주 | Financial | [KP][KP] + [Y][Y] |
| 122 | `062040.KS` | KR / KOSPI | Sanil Electric Co., Ltd. | 산일전기 | Industrial | [KP][KP] + [Y][Y] |
| 123 | `010060.KS` | KR / KOSPI | OCI Holdings Company Ltd. | OCI홀딩스 | Holding | [KP][KP] + [Y][Y] |
| 124 | `267270.KS` | KR / KOSPI | HD Construction Equipment Co., Ltd. | HD건설기계 | Industrial | [KP][KP] + [Y][Y] |
| 125 | `108490.KQ` | KR / KOSDAQ | ROBOTIS Co., Ltd. | 로보티즈 | Industrial | [KQ][KQ] + [Y][Y] |
| 126 | `053800.KQ` | KR / KOSDAQ | AhnLab, Inc. | 안랩 | IT Services | [KQ][KQ] + [Y][Y] |
| 127 | `138930.KS` | KR / KOSPI | BNK Financial Group Inc. | BNK금융지주 | Financial | [KP][KP] + [Y][Y] |
| 128 | `001440.KS` | KR / KOSPI | Taihan Cable & Solution Co., Ltd. | 대한전선 | Industrial | [KP][KP] + [Y][Y] |
| 129 | `018880.KS` | KR / KOSPI | Hanon Systems | 한온시스템 | Auto Parts | [KP][KP] + [Y][Y] |
| 130 | `222800.KQ` | KR / KOSDAQ | Simmtech Co., Ltd. | 심텍 | Components | [KQ][KQ] + [Y][Y] |
| 131 | `353200.KS` | KR / KOSPI | Daeduck Electronics Co., Ltd. | 대덕전자 | Components | [KP][KP] + [Y][Y] |
| 132 | `028300.KQ` | KR / KOSDAQ | HLB Co., Ltd. | HLB | Bio | [KQ][KQ] + [Y][Y] |
| 133 | `454910.KS` | KR / KOSPI | Doosan Robotics Inc. | 두산로보틱스 | Industrial | [KP][KP] + [Y][Y] |
| 134 | `001450.KS` | KR / KOSPI | Hyundai Marine & Fire Insurance Co., Ltd. | 현대해상 | Insurance | [KP][KP] + [Y][Y] |
| 135 | `002380.KS` | KR / KOSPI | KCC Corporation | KCC | Chemical | [KP][KP] + [Y][Y] |
| 136 | `192820.KS` | KR / KOSPI | Cosmax, Inc. | 코스맥스 | Cosmetics | [KP][KP] + [Y][Y] |
| 137 | `022100.KS` | KR / KOSPI | POSCO DX Company Ltd. | 포스코DX | IT Services | [KP][KP] + [Y][Y] |
| 138 | `001040.KS` | KR / KOSPI | CJ Corporation | CJ | Holding | [KP][KP] + [Y][Y] |
| 139 | `088350.KS` | KR / KOSPI | Hanwha Life Insurance Co., Ltd. | 한화생명 | Insurance | [KP][KP] + [Y][Y] |
| 140 | `051900.KS` | KR / KOSPI | LG H&H Co., Ltd. | LG생활건강 | Cosmetics | [KP][KP] + [Y][Y] |
| 141 | `034220.KS` | KR / KOSPI | LG Display Co., Ltd. | LG디스플레이 | Electronics | [KP][KP] + [Y][Y] |
| 142 | `011790.KS` | KR / KOSPI | SKC Co., Ltd. | SKC | Chemical | [KP][KP] + [Y][Y] |
| 143 | `036460.KS` | KR / KOSPI | Korea Gas Corporation | 한국가스공사 | Utilities | [KP][KP] + [Y][Y] |
| 144 | `012750.KS` | KR / KOSPI | S-1 Corporation | 에스원 | Industrial | [KP][KP] + [Y][Y] |
| 145 | `031980.KQ` | KR / KOSDAQ | PSK Holdings Inc. | 피에스케이홀딩스 | Semiconductor | [KQ][KQ] + [Y][Y] |
| 146 | `009420.KS` | KR / KOSPI | Hanall Biopharma Co., Ltd. | 한올바이오파마 | Bio | [KP][KP] + [Y][Y] |
| 147 | `000990.KS` | KR / KOSPI | DB HiTek Co., Ltd. | DB하이텍 | Semiconductor | [KP][KP] + [Y][Y] |
| 148 | `052690.KS` | KR / KOSPI | KEPCO Engineering & Construction Company, Inc. | 한전기술 | Industrial | [KP][KP] + [Y][Y] |
| 149 | `103590.KS` | KR / KOSPI | Iljin Electric Co., Ltd. | 일진전기 | Industrial | [KP][KP] + [Y][Y] |
| 150 | `111770.KS` | KR / KOSPI | Youngone Corporation | 영원무역 | Consumer | [KP][KP] + [Y][Y] |
| 151 | `066970.KS` | KR / KOSPI | L&F Co., Ltd. | 엘앤에프 | Battery | [KP][KP] + [Y][Y] |
| 152 | `298380.KQ` | KR / KOSDAQ | ABL Bio Inc. | 에이비엘바이오 | Bio | [KQ][KQ] + [Y][Y] |
| 153 | `161890.KS` | KR / KOSPI | Kolmar Korea Co., Ltd. | 한국콜마 | Cosmetics | [KP][KP] + [Y][Y] |
| 154 | `011780.KS` | KR / KOSPI | Kumho Petro Chemical Co., Ltd. | 금호석유화학 | Chemical | [KP][KP] + [Y][Y] |
| 155 | `007340.KS` | KR / KOSPI | DN Automotive Corporation | DN오토모티브 | Auto Parts | [KP][KP] + [Y][Y] |
| 156 | `028670.KS` | KR / KOSPI | Pan Ocean Co., Ltd. | 팬오션 | Shipping | [KP][KP] + [Y][Y] |
| 157 | `006360.KS` | KR / KOSPI | GS Engineering & Construction Corporation | GS건설 | Construction | [KP][KP] + [Y][Y] |
| 158 | `457190.KS` | KR / KOSPI | ISU Specialty Chemical Co., Ltd. | 이수스페셜티케미컬 | Chemical | [KP][KP] + [Y][Y] |
| 159 | `085620.KS` | KR / KOSPI | Mirae Asset Life Insurance Co., Ltd. | 미래에셋생명 | Insurance | [KP][KP] + [Y][Y] |
| 160 | `226950.KQ` | KR / KOSDAQ | OliX Pharmaceuticals, Inc. | 올릭스 | Bio | [KQ][KQ] + [Y][Y] |
| 161 | `087010.KQ` | KR / KOSDAQ | Peptron, Inc. | 펩트론 | Bio | [KQ][KQ] + [Y][Y] |
| 162 | `251270.KS` | KR / KOSPI | Netmarble Corporation | 넷마블 | Gaming | [KP][KP] + [Y][Y] |
| 163 | `437730.KQ` | KR / KOSDAQ | Samhyun Co., Ltd. | 삼현 | Auto Parts | [KQ][KQ] + [Y][Y] |
| 164 | `004170.KS` | KR / KOSPI | Shinsegae Inc. | 신세계 | Consumer | [KP][KP] + [Y][Y] |
| 165 | `004800.KS` | KR / KOSPI | Hyosung Corporation | 효성 | Holding | [KP][KP] + [Y][Y] |
| 166 | `031210.KS` | KR / KOSPI | Seoul Guarantee Insurance Company | 서울보증보험 | Insurance | [KP][KP] + [Y][Y] |
| 167 | `020150.KS` | KR / KOSPI | Lotte Energy Materials Corporation | 롯데에너지머티리얼즈 | Battery | [KP][KP] + [Y][Y] |
| 168 | `181710.KS` | KR / KOSPI | NHN Corporation | NHN | Internet | [KP][KP] + [Y][Y] |
| 169 | `082740.KS` | KR / KOSPI | Hanwha Engine Co., Ltd. | 한화엔진 | Shipbuilding | [KP][KP] + [Y][Y] |
| 170 | `140410.KQ` | KR / KOSDAQ | Mezzion Pharma Co., Ltd. | 메지온 | Bio | [KQ][KQ] + [Y][Y] |
| 171 | `139130.KS` | KR / KOSPI | iM Financial Group Co., Ltd. | iM금융지주 | Financial | [KP][KP] + [Y][Y] |
| 172 | `017800.KS` | KR / KOSPI | Hyundai Elevator Co., Ltd. | 현대엘리베이터 | Industrial | [KP][KP] + [Y][Y] |
| 173 | `058610.KQ` | KR / KOSDAQ | SPG Co., Ltd. | 에스피지 | Industrial | [KQ][KQ] + [Y][Y] |
| 174 | `026960.KS` | KR / KOSPI | Dong Suh Companies Inc. | 동서 | Consumer | [KP][KP] + [Y][Y] |
| 175 | `218410.KQ` | KR / KOSDAQ | RFHIC Corporation | RFHIC | Semiconductor | [KQ][KQ] + [Y][Y] |
| 176 | `005850.KS` | KR / KOSPI | SL Corporation | 에스엘 | Auto Parts | [KP][KP] + [Y][Y] |
| 177 | `319660.KQ` | KR / KOSDAQ | PSK Inc. | 피에스케이 | Semiconductor | [KQ][KQ] + [Y][Y] |
| 178 | `282330.KS` | KR / KOSPI | BGF Retail Co., Ltd. | BGF리테일 | Consumer | [KP][KP] + [Y][Y] |
| 179 | `450080.KS` | KR / KOSPI | Ecopro Materials Co., Ltd. | 에코프로머티 | Battery | [KP][KP] + [Y][Y] |
| 180 | `095340.KQ` | KR / KOSDAQ | ISC Co., Ltd. | ISC | Semiconductor | [KQ][KQ] + [Y][Y] |
| 181 | `009970.KS` | KR / KOSPI | Youngone Holdings Co., Ltd. | 영원무역홀딩스 | Holding | [KP][KP] + [Y][Y] |
| 182 | `030530.KQ` | KR / KOSDAQ | Wonik Holdings Co., Ltd. | 원익홀딩스 | Holding | [KQ][KQ] + [Y][Y] |
| 183 | `489790.KS` | KR / KOSPI | Hanwha Vision Co., Ltd. | 한화비전 | Electronics | [KP][KP] + [Y][Y] |
| 184 | `005440.KS` | KR / KOSPI | Hyundai G.F. Holdings Co., Ltd. | 현대지에프홀딩스 | Holding | [KP][KP] + [Y][Y] |
| 185 | `178320.KQ` | KR / KOSDAQ | Seojin System Co., Ltd. | 서진시스템 | Components | [KQ][KQ] + [Y][Y] |
| 186 | `003690.KS` | KR / KOSPI | Korean Reinsurance Company | 코리안리 | Insurance | [KP][KP] + [Y][Y] |
| 187 | `204320.KS` | KR / KOSPI | HL Mando Corporation | HL만도 | Auto Parts | [KP][KP] + [Y][Y] |
| 188 | `383220.KS` | KR / KOSPI | F&F Co., Ltd. | F&F | Consumer | [KP][KP] + [Y][Y] |
| 189 | `004370.KS` | KR / KOSPI | Nongshim Co., Ltd. | 농심 | Consumer | [KP][KP] + [Y][Y] |
| 190 | `001720.KS` | KR / KOSPI | Shinyoung Securities Co., Ltd. | 신영증권 | Securities | [KP][KP] + [Y][Y] |
| 191 | `010170.KQ` | KR / KOSDAQ | Taihan Fiber Optics Co., Ltd. | 대한광통신 | Components | [KQ][KQ] + [Y][Y] |
| 192 | `319400.KQ` | KR / KOSDAQ | Hyundai Movex Co., Ltd. | 현대무벡스 | Industrial | [KQ][KQ] + [Y][Y] |
| 193 | `023530.KS` | KR / KOSPI | Lotte Shopping Co., Ltd. | 롯데쇼핑 | Consumer | [KP][KP] + [Y][Y] |
| 194 | `089860.KS` | KR / KOSPI | Lotte Rental Co., Ltd. | 롯데렌탈 | Transportation | [KP][KP] + [Y][Y] |
| 195 | `041510.KQ` | KR / KOSDAQ | SM Entertainment Co., Ltd. | 에스엠 | Entertainment | [KQ][KQ] + [Y][Y] |
| 196 | `000240.KS` | KR / KOSPI | Hankook & Company Co., Ltd. | 한국앤컴퍼니 | Holding | [KP][KP] + [Y][Y] |
| 197 | `281820.KS` | KR / KOSPI | KCTech Co., Ltd. | 케이씨텍 | Semiconductor | [KP][KP] + [Y][Y] |
| 198 | `112610.KS` | KR / KOSPI | CS Wind Corporation | 씨에스윈드 | Industrial | [KP][KP] + [Y][Y] |
| 199 | `139480.KS` | KR / KOSPI | E-Mart Inc. | 이마트 | Consumer | [KP][KP] + [Y][Y] |
| 200 | `014680.KS` | KR / KOSPI | Hansol Chemical Co., Ltd. | 한솔케미칼 | Chemical | [KP][KP] + [Y][Y] |

## Focused validation / 설정 검증

Run from the repository root / 저장소 루트에서 실행:

```bash
cd backend
.venv/bin/python -m pytest tests/test_config.py -q -p no:cacheprovider
```

The 44 focused config cases cover exact 200/200 counts, the same counts in the smoke test, unique symbols, preservation of the original company order, complete canonical metadata, supported sectors, Hangul-only exports, verified exchange suffixes, the five aliases, and corrected issuer identities. These tests are offline contracts; repeat the source/provider checks above when changing the actual catalog.

설정 테스트 44개는 시장별 정확한 종목 수(200개씩)·스모크 테스트의 기대값·중복 방지·기존 회사 순서·메타데이터 완전성·지원 업종·한글 내보내기·거래소 접미사·별칭 다섯 개·회사명 정정을 검증한다. 테스트는 오프라인 계약 검증이므로 실제 목록을 바꿀 때는 공식 자료와 공급자를 다시 확인해야 한다.

[NQ]: https://www.nasdaqtrader.com/dynamic/SymDir/nasdaqlisted.txt
[NY]: https://www.nasdaqtrader.com/dynamic/SymDir/otherlisted.txt
[KP]: https://new.real.download.dws.co.kr/common/master/kospi_code.mst.zip
[KQ]: https://new.real.download.dws.co.kr/common/master/kosdaq_code.mst.zip
[KP-PARSER]: https://github.com/koreainvestment/open-trading-api/blob/main/stocks_info/kis_kospi_code_mst.py
[KQ-PARSER]: https://github.com/koreainvestment/open-trading-api/blob/main/stocks_info/kis_kosdaq_code_mst.py
[Y]: https://query1.finance.yahoo.com/v7/finance/quote
